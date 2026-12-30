// The API and the archive use different IDs. Match sources by their stable page URLs.
export function sameSources(board, archive) {
  if (!archive?.pages || archive.week !== board.week || archive.slug !== board.slug) return false
  const signature = page => JSON.stringify([page.service, page.items.map(item => item.slug).sort()])
  const saved = new Map(archive.pages.map(page => [page.letter, signature(page)]))
  return saved.size === board.pages.length && board.pages.every(page => saved.get(page.letter) === signature(page))
}

export function currentIndices(boards) {
  const latest = new Map()
  boards.forEach((b, i) => latest.set(b.week + '/' + b.slug, i))
  return [...latest.values()]
}

export function explain(round, pair, aliases = new Map()) {
  const sources = new Map()
  for (const { letter, items } of round.pages) {
    for (const { id } of items) {
      const key = aliases.get(id) ?? id
      if (!sources.has(key)) sources.set(key, [])
      const letters = sources.get(key)
      if (!letters.includes(letter)) letters.push(letter)
    }
  }
  const kept = [], missing = []
  for (const [id, letters] of sources) {
    letters.sort()
    if (letters.some(letter => pair.includes(letter))) kept.push(id)
    else missing.push(id)
  }
  return { kept, missing, sources: Object.fromEntries(sources) }
}

export function solve(round, aliases = new Map()) {
  const letters = round.pages.map(page => page.letter).sort()
  const sources = Object.values(explain(round, '', aliases).sources)
  const total = sources.length
  let minPages = letters.length
  const scores = {}
  // Six pages give 63 nonempty subsets, including all 15 pairs.
  for (let mask = 1; mask < 2 ** letters.length; mask++) {
    const selected = letters.filter((_, i) => mask & (1 << i))
    const score = sources.filter(group => group.some(letter => selected.includes(letter))).length
    if (score === total) minPages = Math.min(minPages, selected.length)
    if (selected.length === 2) scores[selected.join('')] = score
  }
  const best = Math.max(...Object.values(scores))
  const pairs = Object.keys(scores).filter(pair => scores[pair] === best).sort()
  return { total, best, pairs, scores, minPages }
}

export function singlePage(round,id) {
  const sizes=round.pages.map(p=>new Set(p.items.map(x=>x.id)))
  const best=Math.max(...sizes.map(s=>s.size))
  const protectedBest=Math.max(...sizes.filter(s=>s.has(id)).map(s=>s.size))
  return Number.isFinite(protectedBest)?{best,protectedBest,cost:best-protectedBest}:null
}

export function pledge(round, pair, id, aliases = new Map()) {
  const current = explain(round, pair, aliases)
  const key = aliases.get(id) ?? id
  if (!Object.hasOwn(current.sources, key)) return null

  const { best: maximum, scores } = solve(round, aliases)
  const eligible = Object.keys(scores).filter(p =>
    current.sources[key].some(letter => p.includes(letter))
  )
  if (!eligible.length) return null

  const best = Math.max(...eligible.map(p => scores[p]))
  const pairs = eligible.filter(p => scores[p] === best).sort()
  const distance = p => [...p].filter(letter => !pair.includes(letter)).length
  const example = pairs.reduce((a, b) => distance(b) < distance(a) ? b : a)
  const next = explain(round, example, aliases)

  return {
    best,
    pairs,
    cost: maximum - best,
    kept: current.kept.includes(key),
    gain: next.kept.filter(id => !current.kept.includes(id)),
    loss: current.kept.filter(id => !next.kept.includes(id)),
    example
  }
}

export function spotlight(board) {
  const { pairs } = solve(board)
  const names = new Map(board.pages.flatMap(page =>
    page.items.map(({ id, name }) => [id, name])
  ))
  const seen = new Set()
  let winner = null
  let rarity = Infinity

  for (const free of pairs) {
    const { missing, sources } = explain(board, free)
    for (const id of (missing.length ? missing : [...names.keys()]).sort()) {
      if (seen.has(id)) continue
      seen.add(id)

      const one = singlePage(board, id)
      const two = pledge(board, free, id)
      if (!one || !two) continue

      const oneCost = one.cost
      const twoCost = two.cost
      const count = sources[id].length

      if (
        !winner ||
        twoCost > winner.twoCost ||
        (twoCost === winner.twoCost && oneCost > winner.oneCost) ||
        (twoCost === winner.twoCost && oneCost === winner.oneCost && count < rarity)
      ) {
        rarity = count
        winner = {
          id,
          name: names.get(id) ?? id,
          oneCost,
          twoCost,
          free,
          protectedPair: two.example,
          gain: two.gain,
          loss: two.loss
        }
      }
    }
  }

  return winner
}
