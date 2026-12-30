import test from 'node:test'
import assert from 'node:assert/strict'
import history from './fixtures/history.json' with { type: 'json' }
import { solve, explain } from '../src/round.mjs'

// 검산표의 ①②는 별개 상세 페이지를 가리키는 로컬 ID다.
const [early, late] = history.map(({ week, records }) => ({
  week,
  pages: Object.entries(records).map(([letter, ids]) => ({
    letter, items: ids.map(id => ({ id, name: id.replace(/[①②]/, '') }))
  }))
}))
const merged = new Map([['김구②', '김구①'], ['김대중②', '김대중①']])
const keys = 'AB AC AD AE AF BC BD BE BF CD CE CF DE DF EF'.split(' ')

test('검산표 두 주의 기록별 길이와 고유 항목 수', () => {
  for (const [round, lengths, total] of [
    [early, [2, 5, 5, 5, 7, 4], 10],
    [late, [2, 4, 9, 5, 8, 5], 14]
  ]) {
    assert.deepEqual(round.pages.map(p => p.items.length), lengths)
    assert.equal(new Set(round.pages.flatMap(p => p.items.map(item => item.id))).size, total)
  }
})

for (const [round, aliases, total, best, pair, minPages, values] of [
  [early, undefined, 10, 10, 'BE', 2, [5, 5, 5, 7, 4, 8, 8, 10, 7, 5, 7, 5, 7, 5, 7]],
  [late, undefined, 14, 13, 'CE', 3, [4, 9, 5, 8, 5, 9, 7, 9, 5, 12, 13, 10, 9, 7, 9]],
  [late, merged, 12, 12, 'CD', 2, [4, 9, 5, 8, 5, 9, 7, 8, 5, 12, 11, 10, 9, 7, 8]]
]) {
  test(`${round.week} ${aliases ? '묶음' : '원본'} 15쌍과 최소 장수는 기록 순서에 무관하다`, () => {
    const scores = Object.fromEntries(keys.map((key, i) => [key, values[i]]))
    const expected = { total, best, pairs: [pair], scores, minPages }
    assert.deepEqual(solve(round, aliases), expected)
    const reversed = { ...round, pages: round.pages.toReversed() }
    assert.deepEqual(solve(reversed, aliases), expected)
    for (const key of keys) assert.equal(explain(round, key, aliases).kept.length, scores[key])
  })
}

test('표시명이 같아도 ID가 다르면 구분하고 최적 동점 9쌍을 모두 인정한다', () => {
  const pages = early.pages.map(({ letter }, i) => ({ letter, items: [{ id: 'ABCAAA'[i], name: '동명' }] }))
  assert.deepEqual(solve({ pages }).pairs, ['AB', 'AC', 'BC', 'BD', 'BE', 'BF', 'CD', 'CE', 'CF'])
})

test('CE에서 정약용이 있는 D를 복구하고 원본 기준으로 되돌릴 수 있다', () => {
  for (const aliases of [undefined, merged, undefined]) {
    const result = explain(late, 'EC', aliases)
    assert.deepEqual(result.missing, ['정약용'])
    assert.deepEqual(result.sources['정약용'], ['D'])
    assert.equal(result.kept.length, aliases ? 11 : 13)
    assert.deepEqual(explain(late, 'CDE', aliases).missing, [])
  }
  assert.equal(explain(early, 'CD').missing.length, 5)
  assert.deepEqual(explain(late, '').kept, [])
})

test('하나로 묶은 ID가 같은 페이지에 반복돼도 출처는 한 번만 기록한다', () => {
  const round = { pages: [{ letter: 'A', items: [{ id: '김구①' }, { id: '김구②' }] }] }
  assert.deepEqual(explain(round, 'A', merged).sources, { '김구①': ['A'] })
})
