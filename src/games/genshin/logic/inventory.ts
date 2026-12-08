import { CHAR_XP, WEAPON_XP, type GiDb } from '../data/types'
import { CHAR_BOOKS, WEAPON_ORES, XP_VALUES, type Needs } from './costs'

export type Inventory = Record<number, number>

/**
 * What is still missing once the inventory is used:
 *  - crafting families: leftovers of a lower tier are converted 3 → 1 into the next tier;
 *  - XP: books and ores are counted by their XP value.
 */
export function resolveMissing(needs: Needs, inv: Inventory, db: Pick<GiDb, 'materials' | 'families'>): Needs {
  const missing: Needs = new Map()
  const doneFamilies = new Set<string>()
  for (const [id, need] of needs) {
    if (id === CHAR_XP || id === WEAPON_XP) {
      const items = id === CHAR_XP ? CHAR_BOOKS : WEAPON_ORES
      const have = items.reduce((a, b) => a + (inv[b] ?? 0) * XP_VALUES[b], 0)
      if (need > have) missing.set(id, need - have)
      continue
    }
    const fam = db.materials[id]?.family
    if (fam) {
      if (doneFamilies.has(fam)) continue
      doneFamilies.add(fam)
      let carry = 0
      for (const mid of db.families[fam]) {
        const avail = (inv[mid] ?? 0) + carry
        const req = needs.get(mid) ?? 0
        if (req > avail) missing.set(mid, req - avail)
        carry = Math.floor(Math.max(0, avail - req) / 3)
      }
      continue
    }
    const have = inv[id] ?? 0
    if (need > have) missing.set(id, need - have)
  }
  return missing
}

/** Missing amount of a family counted in its lowest tier (1 tier n = 3^n lowest). */
export function familyDeficit(missing: Needs, family: number[]): number {
  return family.reduce((a, id, tier) => a + (missing.get(id) ?? 0) * 3 ** tier, 0)
}

/** Ids of materials that are missing for a family, or the material itself. */
export const familyOf = (db: Pick<GiDb, 'materials' | 'families'>, id: number): number[] => {
  const fam = db.materials[id]?.family
  return fam ? db.families[fam] : [id]
}
