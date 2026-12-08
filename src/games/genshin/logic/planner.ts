import type { GiChar, GiDb, GiWeapon } from '../data/types'
import { RECOMMENDED_SETS } from '../data/recommended-sets'
import { charOf, type CharState, type CharStatus, type GiState } from '../store/types'
import { mergeNeeds, planNeeds, type Needs } from './costs'
import { resolveMissing } from './inventory'

export const WEIGHT: Record<CharStatus, number> = { tracked: 1, interested: 0.5, none: 0 }

export interface Indexed extends GiDb {
  charById: Map<string, GiChar>
  weaponById: Map<string, GiWeapon>
}

export const indexDb = (db: GiDb): Indexed => ({
  ...db,
  charById: new Map(db.chars.map((c) => [c.id, c])),
  weaponById: new Map(db.weapons.map((w) => [w.id, w])),
})

export interface PlanEntry {
  id: string
  name: string
  status: Exclude<CharStatus, 'none'>
  state: CharState
  char: GiChar
  needs: Needs
  sets: string[]
}

export interface Planning {
  entries: PlanEntry[]
  needsTracked: Needs
  needsAll: Needs
  /** missing after inventory, tracked characters only */
  missingTracked: Needs
  /** missing after inventory, tracked + interested (inventory goes to tracked first) */
  missingAll: Needs
}

export const wantedSets = (id: string, c: CharState) => c.sets ?? RECOMMENDED_SETS[id] ?? []

/** Talent costs of a character (the Traveler's depend on the chosen element). */
export function talentTable(char: GiChar, c: CharState) {
  if (char.travelerTalents) return char.travelerTalents[c.element ?? ''] ?? Object.values(char.travelerTalents)[0] ?? null
  return char.talent
}

export function charNeeds(db: Indexed, id: string, c: CharState): Needs {
  const char = db.charById.get(id)
  if (!char) return new Map()
  const targetWeaponId = c.target.weaponId ?? c.weapon?.id
  const weapon = targetWeaponId ? db.weaponById.get(targetWeaponId) : undefined
  const sameWeapon = !!c.weapon && c.weapon.id === targetWeaponId
  return planNeeds({
    char,
    level: { level: c.level, ascended: c.ascended },
    targetLevel: { level: c.target.level, ascended: c.target.ascended },
    talents: c.talents,
    targetTalents: c.target.talents,
    talentCosts: talentTable(char, c),
    weapon: weapon
      ? {
          weapon,
          from: sameWeapon ? { level: c.weapon!.level, ascended: c.weapon!.ascended } : { level: 1, ascended: false },
          to: { level: c.target.weaponLevel, ascended: c.target.weaponAscended },
        }
      : undefined,
  })
}

export function buildPlanning(db: Indexed, s: GiState): Planning {
  const entries: PlanEntry[] = []
  for (const id of Object.keys(s.chars)) {
    const c = charOf(s, id)
    const char = db.charById.get(id)
    if (!char || c.status === 'none') continue
    entries.push({ id, name: char.name, status: c.status, state: c, char, needs: charNeeds(db, id, c), sets: wantedSets(id, c) })
  }
  entries.sort((a, b) => WEIGHT[b.status] - WEIGHT[a.status] || a.name.localeCompare(b.name))
  const needsTracked: Needs = new Map()
  const needsAll: Needs = new Map()
  for (const e of entries) {
    if (e.status === 'tracked') mergeNeeds(needsTracked, e.needs)
    mergeNeeds(needsAll, e.needs)
  }
  return {
    entries,
    needsTracked,
    needsAll,
    missingTracked: resolveMissing(needsTracked, s.inventory, db),
    missingAll: resolveMissing(needsAll, s.inventory, db),
  }
}

/** Characters (tracked or interested) that need one of these materials, while it is still missing overall. */
export function entriesNeeding(p: Planning, ids: number[]): PlanEntry[] {
  if (!ids.some((id) => p.missingAll.has(id))) return []
  return p.entries.filter((e) => ids.some((id) => e.needs.has(id)))
}
