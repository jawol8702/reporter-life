import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize, readRound, request, SourceError } from '../scripts/genrank.mjs'

const week = '2026-12-27'
const slug = 'history'
function result(extended = false) {
  const names = ['ChatGPT','네이버 AI 브리핑','Claude','Gemini','구글 AI 개요','네이버 AI탭']
  if (extended) names.push('Grok', 'Perplexity')
  const models = names.map((name, i) => ({ name, model_id: 'm' + i }))
  const date = extended ? '2027-01-10' : week
  const item = { id: '01', slug: '김구', name: '김구', rank: 1, role: 'answer' }
  return {
    meta: { language: 'ko', scope: 'national', region_id: null },
    week_start: date, methodology_version: extended ? '8.0' : '7.3',
    question: { slug, text: '누구?', region_id: null, categories: ['people'] },
    models, responses: models.map(({ model_id }) => ({
      model_id, week_start: date, status: 'ok', response_text: '비공개 원문',
      entities: [{ ...item }, { ...item }, { ...item, id: '02', slug: '김구-독립운동가', rank: 2 }]
    })).reverse()
  }
}

test('실제 모델 ID로 순서를 고정하고 한 답변 안의 중복 ID만 제거한다', () => {
  const raw = result()
  const round = normalize(raw)
  assert.ok(!('serviceCount' in round))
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

test('질문 화면에서 쓰인 모델 표시명도 기존 6개 서비스를 유지한다', () => {
  const raw=result()
  raw.models[0].name='GPT-6 Luna'
  raw.models[2].name='Claude Haiku 5.5'
  raw.models[3].name='Gemini 3.5 Flash-Lite'
  assert.deepEqual(normalize(raw),normalize(result()))
  raw.models[3].name='Gemini 실험용'
  assert.throws(()=>normalize(raw),SourceError)
})

test('원본 ID와 주소가 일치하면 응답별 호칭 대신 정식 항목 이름을 사용한다', () => {
  const raw=result()
  raw.entities=[{id:'01',name:'김구',slug:'김구'},{id:'02',name:'김구',slug:'김구-독립운동가'}]
  raw.responses[2].entities[0].name='백범 김구 선생'
  assert.deepEqual(normalize(raw),normalize(result()))
  raw.responses.reverse()
  assert.deepEqual(normalize(raw),normalize(result()))
  raw.responses[0].entities[0].slug='다른-페이지'
  assert.throws(()=>normalize(raw),SourceError)
})

test('같은 ID의 중복 정식 목록과 누락된 주소는 검산할 수 없다', () => {
  const raw=result()
  raw.entities=[{id:'01',name:'김구',slug:'김구'}]
  assert.throws(()=>normalize(raw),SourceError)
  raw.entities.push({id:'02',name:'김구',slug:'김구-독립운동가'},raw.entities[0])
  assert.throws(()=>normalize(raw),SourceError)
})

test('응답 목록 순서만 바뀐 경우에는 새 판을 만들지 않는다',()=>{
  const raw=result()
  const expected=normalize(raw)
  raw.responses[0].entities.reverse()
  assert.deepEqual(normalize(raw),expected)
  for(const item of raw.responses[0].entities)item.rank=1
  assert.deepEqual(normalize(raw),expected)
})

test('8개 서비스 중 기존 6개만 모델 ID로 연결하고 전체 서비스 수를 보존한다', () => {
  const raw = result(true)
  raw.methodology_version = 'v8.0'
  raw.models[1].name = 'Naver AI Briefing'
  raw.models[4].name = 'Google AI Overviews'
  raw.models[5].name = 'Naver AI Tab'
  raw.responses[0].entities = []
  raw.responses[0].status = 'empty'
  const round = normalize(raw)
  assert.equal(round.serviceCount, 8)
  assert.deepEqual(round.pages.map(p => p.modelId), ['m0','m1','m2','m3','m4','m5'])
  assert.doesNotMatch(JSON.stringify(round), /Grok|Perplexity|비공개 원문/)
})

for (const [name, change] of Object.entries({
  '기존 버전의 8개 응답': r => r.methodology_version = '7.3',
  '추가 응답 누락': r => r.responses.shift(),
  '추가 응답 중복': r => r.responses[0] = r.responses[1],
  '추가 응답의 다른 주차': r => r.responses[0].week_start = week,
  '미등록 모델 ID': r => r.responses[0].model_id = 'missing',
  '필수 서비스 누락': r => r.models[0].name = 'Other',
  '필수 서비스의 다른 표기 중복': r => r.models[7].name = 'Naver AI Tab',
  '필수 서비스 실패': r => r.responses[7].status = 'failed',
})) test('확장판 ' + name + ' 거부', () => {
  const raw = result(true)
  change(raw)
  assert.throws(() => normalize(raw), SourceError)
})

for (const [name, change] of Object.entries({
  '한국어 외 지수': r => r.meta.language = 'ja',
  '필수 메타데이터 누락': r => delete r.meta,
  '메타데이터의 다른 주차': r => r.meta.week_start = '2026-12-20',
  '메타데이터의 다른 버전': r => r.meta.api_version = 'v1',
  '지역 지수': r => r.meta.scope = 'regional',
  '지역 메타데이터': r => r.meta.region_id = 'seoul',
  '확장판 응답 6개': r => r.methodology_version = '8.0',
  '중복 서비스': r => r.models[0].name = 'Claude',
  '중복 응답': r => r.responses[1] = r.responses[0],
  '표본 부족': r => r.responses.pop(),
  '실패한 응답': r => r.responses[1].status = 'failed',
  '빈 원문': r => r.responses[1].response_text = ' ',
  '빈 목록': r => r.responses[1].entities = [],
  '누락 ID': r => delete r.responses[1].entities[0].id,
  '항목 주소 없음': r => r.responses[1].entities[0].slug = null,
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

test('오래된 회차 응답은 1분 후 다시 읽고 Retry-After가 있으면 그 지시를 따른다', async () => {
  const waits = []
  const stale = { 'X-GenRank-Stale': '2026-12-27T00:00:00Z' }
  const replies = [Response.json({}, { headers: stale }),
    Response.json({}, { headers: { ...stale, 'Retry-After': '7' } }), Response.json({ runs: [] })]
  const fresh = await request('/runs?scope=national&weeks=26', {
    key: 'test', fetch: async () => replies.shift(), sleep: async ms => waits.push(ms)
  })
  assert.deepEqual(waits, [60000, 7000])
  assert.deepEqual(fresh, { runs: [] })
})

test('요청한 질문과 주차를 검증한다', async () => {
  const get = async () => result()
  await assert.rejects(readRound('other', week, get))
  await assert.rejects(readRound(slug, '2026-12-20', get))
  assert.equal((await readRound(slug, week, get)).week, week)
})
