import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { solve } from '../src/round.mjs'
import { isWeek, readRound, request, SourceError } from './genrank.mjs'

async function save(file, data, commit = rename) {
  const temp = file + '.' + process.pid + '.tmp'
  try {
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flush: true })
    await commit(temp, file)
  } finally {
    await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
}

async function load(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'))
    if (!Array.isArray(data)) throw new Error()
    return data
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

function eligible(round) {
  const { total, pairs, best, scores } = solve(round)
  return total >= 6 && total <= 18 && pairs.length >= 1 && pairs.length <= 3 &&
    best - Math.min(...Object.values(scores)) >= 2
}

export async function refresh({ dir = 'data', week, get = request, commit } = {}) {
  const file = join(dir, 'live.json')
  const saved = []
  let state = 'updated', reason
  try {
    const results = await Promise.allSettled([load(join(dir, 'boards.json')), load(file)])
    for (const result of results) {
      if (result.status === 'fulfilled') saved.push(...result.value)
    }
    const failed = results.find(result => result.status === 'rejected')
    if (failed) throw failed.reason
    const [boards, live] = results.map(result => result.value)
    const seeds = new Map(boards.filter(b => !week || b.week === week).map(b => [b.slug, b]))
    if (!seeds.size) throw new SourceError('승인된 질문이 없습니다.')
    const { runs } = await get('/runs?scope=national&weeks=26')
    const date = runs.filter(r => r.status === 'completed' && r.language === 'ko' && r.scope === 'national' &&
      isWeek(r.week_start) && (!week || week === r.week_start)).map(r => r.week_start).sort().at(-1)
    if (!date) throw new SourceError('완료된 한국 전국 회차가 없습니다.')
    const added = []
    const failures = []
    for (const seed of seeds.values()) {
      let round, received = false
      try {
        round = await readRound(seed.slug, date, async path => {
          const raw = await get(path)
          received = true
          return raw
        }, seed)
      } catch (error) {
        if (!received || !(error instanceof SourceError)) throw error
        failures.push(error)
        continue
      }
      if (eligible(round) && !saved.some(b => b.slug === round.slug && b.week === date && b.revision === round.revision)) {
        added.push(round)
      }
    }
    if (!added.length) throw failures[0] ?? new SourceError('기준을 통과한 새 판이 없습니다.')
    await save(file, [...live, ...added], commit)
    saved.push(...added)
    reason = date + ' 기준 ' + added.length + '판을 추가했습니다.'
    if (failures.length) reason += ' 질문 ' + failures.length + '건 실패.'
  } catch (error) {
    state = saved.length ? 'retained' : 'unavailable'
    reason = error instanceof SourceError ? error.message : '자료를 확인하거나 저장할 수 없습니다.'
  }
  const latest = saved.map(b => b.week).sort().at(-1) ?? null
  const message = state === 'updated' ? reason : reason + (latest ? ' ' + latest + ' 보관판을 유지합니다.' :
    ' 이용할 수 있는 판이 없습니다. 잠시 뒤 다시 시도하세요.')
  const status = { state, week: latest, message }
  await save(join(dir, 'status.json'), status)
  return status
}

if (import.meta.main) {
  try {
    const status = await refresh({ week: process.argv[2] })
    console.log(status.message)
    if (status.state === 'unavailable') process.exitCode = 1
  } catch {
    console.error('갱신 상태 기록 실패. 데이터 디렉터리를 확인하세요.')
    process.exitCode = 1
  }
}
