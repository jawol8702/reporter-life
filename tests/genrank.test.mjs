import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize, readRound, SourceError } from '../scripts/genrank.mjs'

const week = '2026-12-27'
const slug = 'history'
function result() {
  const models = ['ChatGPT','네이버 AI 브리핑','Claude','Gemini','구글 AI 개요','네이버 AI탭']
    .map((name, i) => ({ name, model_id: 'm' + i }))
  const item = { id: '01', slug: '김구', name: '김구', rank: 1, role: 'answer' }
  return {
    week_start: week, methodology_version: '7.3',
    question: { slug, text: '누구?', region_id: null, categories: ['people'] },
    models, responses: models.map(({ model_id }) => ({
      model_id, week_start: week, status: 'ok', response_text: '비공개 원문',
      entities: [{ ...item }, { ...item }, { ...item, id: '02', slug: '김구-독립운동가', rank: 2 }]
    })).reverse()
  }
}

test('실제 모델 ID로 순서를 고정하고 한 답변 안의 중복 ID만 제거한다', () => {
  const raw = result()
  const round = normalize(raw)
  assert.equal(round.pages.map(p => p.letter).join(''), 'ABCDEF')
  assert.equal(round.pages[0].modelId, 'm0')
  for (const page of round.pages) assert.deepEqual(page.items.map(i => i.id), ['01','02'])
  assert.deepEqual(round.pages[0].items[0], { id: '01', slug: '김구', name: '김구' })
  assert.doesNotMatch(JSON.stringify(round), /비공개 원문/)
  raw.models.reverse()
  raw.responses.reverse()
  assert.equal(normalize(raw).revision, round.revision)
  raw.responses[0].entities.pop()
  assert.notEqual(normalize(raw).revision, round.revision)
})

for (const [name, change] of Object.entries({
  '중복 서비스': r => r.models[0].name = 'Claude',
  '중복 응답': r => r.responses[1] = r.responses[0],
  '표본 부족': r => r.responses.pop(),
  '실패한 응답': r => r.responses[1].status = 'failed',
  '빈 원문': r => r.responses[1].response_text = ' ',
  '빈 목록': r => r.responses[1].entities = [],
  '누락 ID': r => delete r.responses[1].entities[0].id,
  '잘못된 링크': r => r.responses[1].entities[0].slug = '../x',
  '다른 주차': r => r.responses[1].week_start = '2026-12-20',
  '지역 질문': r => r.question.region_id = 'seoul',
  '비어 있는 서비스': r => r.models[0] = null,
  '서비스명 누락': r => delete r.models[0].name,
  '비어 있는 답변': r => r.responses[0] = null,
  '비어 있는 항목': r => r.responses[0].entities[0] = null,
})) test(name + ' 거부', () => {
  const raw = result()
  change(raw)
  assert.throws(() => normalize(raw), SourceError)
})

test('요청한 질문과 주차를 검증한다', async () => {
  const get = async () => result()
  await assert.rejects(readRound('other', week, get))
  await assert.rejects(readRound(slug, '2026-12-20', get))
  assert.equal((await readRound(slug, week, get)).week, week)
})
