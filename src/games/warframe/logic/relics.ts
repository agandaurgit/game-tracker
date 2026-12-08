import type { WfDb } from '../data/types'

export const REFINEMENTS = ['Intact', 'Exceptional', 'Flawless', 'Radiant'] as const
export type Refinement = (typeof REFINEMENTS)[number]

/** Chance (%) of each rarity per refinement, for one relic opened alone. */
export const RARITY_CHANCE: Record<Refinement, Record<string, number>> = {
  Intact: { Common: 25.33, Uncommon: 11, Rare: 2 },
  Exceptional: { Common: 23.33, Uncommon: 13, Rare: 4 },
  Flawless: { Common: 20, Uncommon: 17, Rare: 6 },
  Radiant: { Common: 16.67, Uncommon: 20, Rare: 10 },
}

export const relicKey = (name: string, ref: Refinement) => `${name}|${ref}`

export interface RelicTarget {
  relic: string
  vaulted: boolean
  /** wanted rewards in this relic */
  wanted: Array<{ id: string; rarity: string }>
  owned: number
  /** Sum of the drop chances of wanted rewards at Intact */
  score: number
}

/**
 * Relics that contain at least one of the wanted drop ids (blueprints / parts), best first.
 * Owned relics come first, then unvaulted ones.
 */
export function relicsFor(db: Pick<WfDb, 'relics'>, wanted: Set<string>, owned: Record<string, number>): RelicTarget[] {
  const out: RelicTarget[] = []
  for (const [relic, r] of Object.entries(db.relics)) {
    const hits = r.rewards.filter(([id]) => wanted.has(id)).map(([id, rarity]) => ({ id, rarity }))
    if (!hits.length) continue
    const ownedCount = REFINEMENTS.reduce((a, ref) => a + (owned[relicKey(relic, ref)] ?? 0), 0)
    const score = hits.reduce((a, h) => a + (RARITY_CHANCE.Intact[h.rarity] ?? 0), 0)
    out.push({ relic, vaulted: r.vaulted, wanted: hits, owned: ownedCount, score })
  }
  return out.sort(
    (a, b) => Number(b.owned > 0) - Number(a.owned > 0) || Number(a.vaulted) - Number(b.vaulted) || b.score - a.score,
  )
}
