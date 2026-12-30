import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request } from '../scripts/genrank.mjs'
import { refresh } from '../scripts/refresh.mjs'

const week = '2026-12-27', old = '2026-12-20'
const seed = { slug: 'history', week: old, category: 'people', categoryName: '인물', revision: 'original' }
const run = { status: 'completed', language: 'ko', scope: 'national', week_start: week }
function api(path) {
  if (path.startsWith('/runs')) return { runs: [run, { ...run, week_start: old },
    { ...run, status: 'running', week_start: '2027-01-03' }] }
  const models = ['ChatGPT','네이버 AI 브리핑','Claude','Gemini','구글 AI 개요','네이버 AI탭']
    .map((name, i) => ({ name, model_id: 'm' + i }))
  const date = path.includes(old) ? old : week
  return {
    week_start: date, methodology_version: '7.3',
    question: { slug: 'history', text: '누구?', region_id: null, categories: ['people'] },
    models, responses: models.map(({ model_id }, i) => ({
      model_id, week_start: date, status: 'ok', response_text: '제외할 원문',
      entities: [...['123','456','1','2','3','4'][i]].map(id => ({ id, slug: '인물-' + id, name: '인물' + id }))
    }))
  }
}

for (const [status, expected] of [[401,1],[503,3],['timeout',3],['stale',3]]) {
  test(status + ' 응답을 제한적으로 처리한다', async () => {
    let calls = 0
    const fetch = async () => {
      calls++
      if (status === 'timeout') throw new DOMException('timeout', 'TimeoutError')
      if (status === 'stale') return Response.json({}, { headers: { 'X-GenRank-Stale': '1' } })
      return new Response('제외할 원문', { status })
    }
    await assert.rejects(request('/runs', { key:'test', fetch, sleep: async () => {} }), e => !e.message.includes('제외할 원문'))
    assert.equal(calls, expected)
  })
}

test('429에서 Retry-After를 기다린 뒤 재시도하고 URL에 키를 남기지 않는다', async () => {
  const waits = []
  const fetch = async (url, options) => {
    assert.equal(String(url), 'https://www.genrank.com/api/v2/runs?language=ko')
    assert.equal(options.headers.Authorization, 'Bearer test')
    return waits.length ? Response.json({ runs:[run] }) : new Response(null, { status:429, headers:{ 'Retry-After':'7' } })
  }
  const result = await request('/runs', { key:'test', fetch, sleep: async ms => waits.push(ms) })
  assert.deepEqual(waits, [7000])
  assert.deepEqual(result.runs, [run])
})

async function setup(t, boards = [seed]) {
  const dir = await mkdtemp(join(tmpdir(), 'genrank-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(join(dir, 'boards.json'), JSON.stringify(boards))
  return { dir, get: api }
}
const read = (dir, name = 'live') => readFile(join(dir, name+'.json'), 'utf8').then(JSON.parse)

test('완료된 한국 전국 회차만 추가하고 중복 실행 및 과거판 조회 시 기존 판을 보존한다', async t => {
  const opts = await setup(t)
  assert.equal((await refresh(opts)).state, 'updated')
  await refresh(opts)
  await refresh({ ...opts, week: old })
  const live = await read(opts.dir)
  assert.deepEqual(live.map(r => r.week), [week, old])
  assert.equal(live[0].categoryName, '인물')
  assert.deepEqual(await read(opts.dir, 'boards'), [seed])
  assert.doesNotMatch(JSON.stringify(live), /제외할 원문/)
})

test('회차 미완료, 후보 미달, 쓰기 중단 시 기존 판과 날짜를 지킨다', async t => {
  const opts = await setup(t)
  await refresh(opts)
  const before = await read(opts.dir)
  for (const change of [
    { week: '2027-01-03' },
    { get: () => ({ runs:[{ ...run, language:'en' }, { ...run, scope:'regional' }] }) },
    { get: path => {
      const raw = api(path)
      for (const page of raw.responses ?? []) page.entities = raw.responses[0].entities
      return raw
    } },
    { week: old, commit: async () => { throw new Error('제외할 원문') } }
  ]) {
    await refresh({ ...opts, ...change })
    const status = await read(opts.dir, 'status')
    assert.equal(status.state, 'retained')
    assert.match(status.message, /2026-12-27/)
    assert.doesNotMatch(status.message, /제외할 원문/)
    assert.deepEqual(await read(opts.dir), before)
  }
})

test('직전 판이 없으면 이용 불가와 재시도를 안내한다', async t => {
  const opts = await setup(t, [])
  const status = await refresh(opts)
  assert.equal(status.state, 'unavailable')
  assert.match(status.message, /다시/)
  await assert.rejects(read(opts.dir), { code:'ENOENT' })
})

const bad = { ...seed, slug: 'bad' }
function incomplete(path) {
  const raw = api(path)
  if (path.includes('/bad/')) {
    raw.question.slug = bad.slug
    raw.responses[0].status = 'failed'
  }
  return raw
}

for (const boards of [[seed, bad], [bad, seed]]) {
  test(boards[0].slug + ' 먼저 조회해도 정상 판만 추가한다', async t => {
    const opts = await setup(t, boards)
    const status = await refresh({ ...opts, get: incomplete })
    assert.equal(status.state, 'updated')
    assert.match(status.message, /1건 실패/)
    assert.deepEqual((await read(opts.dir)).map(b => b.slug), [seed.slug])
    const next = await refresh({ ...opts, get: incomplete })
    assert.equal(next.state, 'retained')
    assert.match(next.message, /형식/)
  })
}

for (const failure of [401, 429, 'network']) {
  test(failure + ' 요청 실패 시 다음 질문과 부분 저장을 중단한다', async t => {
    const opts = await setup(t, [seed, bad, { ...seed, slug: 'last' }])
    const paths = []
    const status = await refresh({ ...opts, get: path => {
      paths.push(path)
      if (!path.includes('/bad/')) return api(path)
      return request(path, { key: 'test', sleep: async () => {}, fetch: async () => {
        if (failure === 'network') throw new TypeError()
        return new Response(null, { status: failure })
      } })
    } })
    assert.equal(paths.length, 3)
    assert.equal(status.state, 'retained')
    await assert.rejects(read(opts.dir), { code: 'ENOENT' })
  })
}

test('승인 목록 손상 시 직전 판과 주차를 유지한다', async t => {
  const opts = await setup(t)
  await refresh(opts)
  const file = join(opts.dir, 'live.json')
  const before = await readFile(file)
  await writeFile(join(opts.dir, 'boards.json'), '{')
  await refresh(opts)
  const status = await read(opts.dir, 'status')
  assert.equal(status.state, 'retained')
  assert.equal(status.week, week)
  assert.deepEqual(await readFile(file), before)
})
