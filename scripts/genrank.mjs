import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

const services = ['ChatGPT', '네이버 AI 브리핑', 'Claude', 'Gemini', '구글 AI 개요', '네이버 AI탭']
const labels = new Map([
  ['naveraibriefing', 1], ['googleaioverview', 4], ['googleaioverviews', 4], ['naveraitab', 5],
  ['gpt-6luna', 0], ['claudehaiku5.5', 2], ['gemini3.5flash-lite', 3],
  ...services.map((name, index) => [compact(name), index])
])
function compact(name) {
  return name.toLowerCase().replaceAll(/\s/g, '')
}
const present = value => typeof value === 'string' && !!value.trim()
const safeSlug = value => present(value) && /^[\p{L}\p{N}_-]+$/u.test(value)

export function isWeek(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return date.getUTCDay() === 0 && date.toISOString().slice(0, 10) === value
}

export class SourceError extends Error {}
function check(condition) {
  if (!condition) throw new SourceError('질문이나 응답의 형식이 맞지 않습니다.')
}

export function normalize(raw, seed = {}) {
  check(raw && typeof raw === 'object')
  const { question, week_start: week, methodology_version: method, responses, models, meta } = raw
  check(meta?.language === 'ko' && meta.scope === 'national' && meta.region_id === null)
  check((meta.api_version===undefined || meta.api_version==='v2') &&
    (meta.week_start==null || meta.week_start===week))
  check(isWeek(week) && present(method) && !question?.region_id && safeSlug(question?.slug))
  check(present(question.text) && Array.isArray(question.categories))
  const category = seed.category ?? question.categories[0]
  check(safeSlug(category) && question.categories.includes(category))
  const serviceCount = Number(method.replace(/^v/i, '').split('.')[0]) >= 8 ? 8 : services.length
  check(Array.isArray(models) && Array.isArray(responses) && responses.length === serviceCount)
  const byId = new Map(models.map(m => {
    check(present(m?.name) && present(m.model_id))
    return [m.model_id, compact(m.name)]
  }))
  check(byId.size === models.length)
  const seen = new Set()
  const pages = []
  const entities = new Map()
  const official = raw.entities !== undefined
  check(!official || Array.isArray(raw.entities))
  for (const entity of raw.entities ?? []) {
    check(entity && typeof entity === 'object')
    const { id, name, slug } = entity
    check(present(id) && present(name) && safeSlug(slug) && !entities.has(id))
    entities.set(id, { id, name, slug })
  }
  for (const answer of responses) {
    check(answer && typeof answer === 'object')
    const { model_id: modelId, status, response_text, entities: list } = answer
    const name = byId.get(modelId)
    check(name && !seen.has(name) && answer.week_start === week)
    seen.add(name)
    const i = labels.get(name)
    if (i === undefined) continue
    check(!pages[i] && status === 'ok' && present(response_text))
    check(Array.isArray(list) && list.length)
    const items = new Map()
    // API order may change without a change in rank. Stable ties also keep shared links intact.
    const ordered = list.toSorted((a,b) => ((a?.rank ?? Infinity) - (b?.rank ?? Infinity)) ||
      (a?.id < b?.id ? -1 : a?.id > b?.id ? 1 : 0))
    for (const entity of ordered) {
      check(entity && typeof entity === 'object')
      const { id, name, slug } = entity
      check(present(id) && present(name) && safeSlug(slug))
      const prior = entities.get(id)
      check(prior ? prior.slug === slug && (official || prior.name === name) : !official)
      const item = prior ?? { id, name, slug }
      entities.set(id, item)
      items.set(id, item)
    }
    pages[i] = { letter: 'ABCDEF'[i], service: services[i], modelId, items: [...items.values()] }
  }
  check(services.every((_, i) => pages[i]))
  const round = { slug: question.slug, question: question.text, week, method, category,
    categoryName: seed.categoryName ?? category, pages }
  if (serviceCount > services.length) round.serviceCount = serviceCount
  round.revision = 'api-' + createHash('sha256').update(JSON.stringify(round)).digest('hex').slice(0, 12)
  return round
}

export async function request(path, { key = process.env.GENRANK_API_KEY, fetch = globalThis.fetch, sleep = wait } = {}) {
  if (!key?.trim()) throw new SourceError('비공개 API 인증 설정이 없습니다.')
  const url = new URL('https://www.genrank.com/api/v2' + path)
  url.searchParams.set('language', 'ko')
  for (let attempt = 0; ; attempt++) {
    let response
    try {
      response = await fetch(url, { headers: { Authorization: 'Bearer ' + key }, redirect: 'error',
        signal: AbortSignal.timeout(10000) })
      if (response.ok && !response.headers.has('X-GenRank-Stale')) return await response.json()
      await response.body?.cancel()
    } catch {
      response = undefined
    }
    const status = response?.status
    const retry = response?.headers.get('Retry-After')
    const staleRun = url.pathname === '/api/v2/runs' && response?.headers.has('X-GenRank-Stale')
    const delay = retry && /^\d+$/.test(retry) ? Number(retry) : staleRun ? 60 : 2 ** attempt
    if (attempt >= 2 || delay > 60 || (status && !response.ok && status < 500 && status !== 429)) {
      throw new SourceError(status && !response.ok ? 'GenRank 요청 실패 (HTTP ' + status + ').' : 'GenRank 응답을 확인할 수 없습니다.')
    }
    await sleep(delay * 1000)
  }
}

export async function readRound(slug, week, get = request, seed) {
  check(safeSlug(slug) && isWeek(week))
  const raw = await get('/questions/' + encodeURIComponent(slug) + '/results?week=' + week)
  check(raw?.question?.slug === slug && raw.week_start === week)
  return normalize(raw, seed)
}
