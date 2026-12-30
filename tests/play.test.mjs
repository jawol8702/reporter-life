import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, step, remaining, currentPlayer } from '../src/play.mjs'

test('두 장일 때만 봉인할 수 있고 봉인 후에는 재시작만 허용한다', () => {
  let state = initial()
  assert.deepEqual(state, { removed: '', duo: false, sealed: false })
  for (const letter of 'DBFA') {
    assert.equal(step(state, 'seal').sealed, false)
    state = step(state, letter)
    assert.equal(currentPlayer(state), 1)
  }
  assert.equal(state.removed, 'DBFA')
  assert.equal(remaining(state), 'CE')
  assert.equal(remaining(step(state, 'E')), 'CE')
  const sealed = step(state, 'seal')
  assert.equal(sealed.sealed, true)
  assert.equal(state.sealed, false)
  for (const action of ['C', 'undo', 'seal']) assert.deepEqual(step(sealed, action), sealed)
  assert.deepEqual(step(sealed, 'reset'), initial())
})

test('중복 탭과 잘못된 입력에서는 차례가 바뀌지 않는다', () => {
  const first = initial(true)
  assert.equal(remaining(first), 'ABCDEF')
  assert.deepEqual(step(first, 'undo'), first)
  const second = step(first, 'A')
  for (const action of ['A', 'X', '', 'BC', 'seal']) {
    const result = step(second, action)
    assert.equal(result.removed, 'A')
    assert.equal(currentPlayer(result), 2)
  }
  assert.equal(first.removed, '')
})

test('협동에서 취소하면 마지막 제외와 차례를 복원하고 초기화해도 협동을 유지한다', () => {
  const done = [...'ABCD'].reduce(step, initial(true))
  const restored = step(done, 'undo')
  assert.equal(restored.removed, 'ABC')
  assert.equal(currentPlayer(restored), 2)
  assert.equal(remaining(step(restored, 'F')), 'DE')
  assert.deepEqual(step(restored, 'reset'), initial(true))
  assert.equal(currentPlayer(initial(true)), 1)
})
