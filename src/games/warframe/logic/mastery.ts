import type { Category, WfItem } from '../data/types'
import type { ItemState } from '../store/types'

/** Total mastery needed to reach a rank (Legendary ranks after 30). */
export function masteryForRank(rank: number): number {
  if (rank <= 30) return 2500 * rank * rank
  return 2500 * 900 + (rank - 30) * 147500
}

export function rankForMastery(xp: number): number {
  let r = 0
  while (masteryForRank(r + 1) <= xp) r++
  return r
}

export function rankLabel(rank: number): string {
  return rank > 30 ? `Legendary ${rank - 30}` : `MR ${rank}`
}

export interface MasteryStats {
  total: number
  done: number
  byCat: Map<Category, { total: number; done: number; count: number; mastered: number }>
}

export function masteryStats(items: WfItem[], state: Record<string, ItemState>): MasteryStats {
  const byCat: MasteryStats['byCat'] = new Map()
  let total = 0
  let done = 0
  for (const i of items) {
    const c = byCat.get(i.cat) ?? { total: 0, done: 0, count: 0, mastered: 0 }
    c.total += i.xp
    c.count++
    total += i.xp
    if (state[i.id]?.mastered) {
      c.done += i.xp
      c.mastered++
      done += i.xp
    }
    byCat.set(i.cat, c)
  }
  return { total, done, byCat }
}
