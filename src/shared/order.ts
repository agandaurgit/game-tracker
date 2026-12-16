/** Applies a user order: known keys first in that order, new items after in their given order. */
export function applyOrder<T extends { key: string }>(items: T[], order: string[]): T[] {
  const pos = new Map(order.map((k, i) => [k, i]))
  const known = items.filter((t) => pos.has(t.key)).sort((a, b) => pos.get(a.key)! - pos.get(b.key)!)
  return [...known, ...items.filter((t) => !pos.has(t.key))]
}

/** Moves a key one step up or down in a full list of keys. */
export function moveKey(keys: string[], key: string, dir: -1 | 1): string[] {
  const next = [...keys]
  const i = next.indexOf(key)
  const j = i + dir
  if (i < 0 || j < 0 || j >= next.length) return next
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}
