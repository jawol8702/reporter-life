export function initial(duo = false) {
  return { removed: '', duo, sealed: false }
}

const pageLetters = [...'ABCDEF']

export function remaining(state) {
  return pageLetters.filter(letter => !state.removed.includes(letter)).join('')
}

export function currentPlayer(state) {
  return state.duo ? state.removed.length % 2 + 1 : 1
}

export function step(state, action) {
  const { removed, duo, sealed } = state
  if (action === 'reset') return initial(duo)
  if (sealed) return state
  if (action === 'undo' && removed) return { ...state, removed: removed.slice(0, -1) }
  if (removed.length === 4) return action === 'seal' ? { ...state, sealed: true } : state
  if (!pageLetters.includes(action) || removed.includes(action)) return state
  return { ...state, removed: removed + action }
}
