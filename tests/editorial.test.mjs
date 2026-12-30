import test from 'node:test'
import assert from 'node:assert/strict'
import boards from '../data/boards.json' with { type: 'json' }
import editorial from '../data/editorial.json' with { type: 'json' }
import { solve, explain } from '../src/round.mjs'

test('한국사 두 표기 묶음은 12월 27일에만 지정되며 원본은 바뀌지 않는다', () => {
  const history = boards.filter(board => board.slug === 'historical-best-general')
  const early = history.find(board => board.week === '2026-12-20')
  const late = history.find(board => board.week === '2026-12-27')
  const before = structuredClone(late)
  assert.deepEqual(Object.keys(early.aliases ?? {}), [])
  assert.deepEqual(solve(early).pairs, ['BE'])
  const review = editorial[late.week]
  assert.equal(review.slug, late.slug)
  assert.equal(review.revision, late.revision)
  assert.deepEqual(review.aliases, late.aliases)
  assert.deepEqual(review.aliases, { 김구: '김구-독립운동가', 김대중: '김대중-전-대통령' })
  const aliases = new Map(Object.entries(late.aliases))
  const items = late.pages.flatMap(page => page.items)
  const url = id => 'https://www.genrank.com/ko-kr/e/' + items.find(item => item.id === id).slug
  assert.deepEqual(review.sources, [...aliases].map(pair => pair.map(url)))
  const original = solve(late)
  assert.deepEqual(original.pairs, ['CE'])
  assert.deepEqual([original.total, original.scores.CE, original.scores.CD], [14, 13, 12])
  const merged = solve(late, aliases)
  assert.deepEqual(merged.pairs, ['CD'])
  assert.deepEqual([merged.total, merged.scores.CE, merged.scores.CD], [12, 11, 12])
  assert.deepEqual(explain(late, 'CD', aliases).missing, [])
  assert.deepEqual(solve(late), original)
  assert.deepEqual(late, before)
})
