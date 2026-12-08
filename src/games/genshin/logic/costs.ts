import { CHAR_XP, MORA, WEAPON_XP, type Cost, type GiChar, type GiWeapon } from '../data/types'

export type Needs = Map<number, number>

/** Level caps where an ascension is required. */
export const ASC_LEVELS = [20, 40, 50, 60, 70, 80]
export const maxLevel = (phases: number) => (phases >= 6 ? 90 : 70)

/** Cumulative character XP from level 1 (exact at ascension caps, linear in between). */
const CHAR_XP_CUM: Array<[number, number]> = [
  [1, 0],
  [20, 120_175],
  [40, 698_500],
  [50, 1_195_925],
  [60, 1_866_575],
  [70, 2_771_725],
  [80, 4_087_975],
  [90, 8_362_650],
]
/** Total weapon XP from level 1 to 90, by rarity (curve shape approximated from the character one). */
const WEAPON_XP_TOTAL: Record<number, number> = { 5: 9_064_450, 4: 6_042_650, 3: 3_988_200 }

export const XP_VALUES: Record<number, number> = {
  104001: 1_000, // Wanderer's Advice
  104002: 5_000, // Adventurer's Experience
  104003: 20_000, // Hero's Wit
  104011: 400, // Enhancement Ore
  104012: 2_000, // Fine Enhancement Ore
  104013: 10_000, // Mystic Enhancement Ore
}
export const CHAR_BOOKS = [104003, 104002, 104001]
export const WEAPON_ORES = [104013, 104012, 104011]
/** Mora spent per XP point when leveling. */
const MORA_PER_CHAR_XP = 1 / 5
const MORA_PER_WEAPON_XP = 1 / 10

export function charXpAt(level: number): number {
  const lv = Math.max(1, Math.min(90, Math.round(level)))
  for (let i = 1; i < CHAR_XP_CUM.length; i++) {
    const [l1, x1] = CHAR_XP_CUM[i]
    if (lv <= l1) {
      const [l0, x0] = CHAR_XP_CUM[i - 1]
      return Math.round(x0 + ((x1 - x0) * (lv - l0)) / (l1 - l0))
    }
  }
  return CHAR_XP_CUM[CHAR_XP_CUM.length - 1][1]
}

export function weaponXpAt(level: number, rarity: number): number {
  const total = WEAPON_XP_TOTAL[rarity] ?? WEAPON_XP_TOTAL[3]
  return Math.round((charXpAt(level) / CHAR_XP_CUM[CHAR_XP_CUM.length - 1][1]) * total)
}

/** Ascension phase (0-6) reached at this level; `ascended` matters only at a level cap. */
export function ascPhase(level: number, ascended: boolean): number {
  return ASC_LEVELS.filter((l) => l < level).length + (ASC_LEVELS.includes(level) && ascended ? 1 : 0)
}

/** Highest level allowed by an ascension phase. */
export const levelCap = (phase: number) => (phase >= 6 ? 90 : ASC_LEVELS[phase])

export function addCosts(needs: Needs, costs: Cost[], times = 1) {
  for (const [id, n] of costs) needs.set(id, (needs.get(id) ?? 0) + n * times)
}

export interface LevelState {
  level: number
  ascended: boolean
}

/** Ascension materials, XP and Mora from one level state to another. */
export function levelCosts(asc: Cost[][], from: LevelState, to: LevelState, kind: 'char' | 'weapon', rarity = 5): Needs {
  const needs: Needs = new Map()
  const maxPhase = asc.length
  const a0 = Math.min(maxPhase, ascPhase(from.level, from.ascended))
  const a1 = Math.min(maxPhase, ascPhase(to.level, to.ascended))
  for (let p = a0; p < a1; p++) addCosts(needs, asc[p] ?? [])
  const top = maxLevel(maxPhase)
  const l0 = Math.min(top, from.level)
  const l1 = Math.min(top, to.level)
  if (l1 > l0) {
    const xp = kind === 'char' ? charXpAt(l1) - charXpAt(l0) : weaponXpAt(l1, rarity) - weaponXpAt(l0, rarity)
    needs.set(kind === 'char' ? CHAR_XP : WEAPON_XP, xp)
    needs.set(MORA, (needs.get(MORA) ?? 0) + Math.round(xp * (kind === 'char' ? MORA_PER_CHAR_XP : MORA_PER_WEAPON_XP)))
  }
  return needs
}

/** Talent materials from level `from` to `to` (1-10). */
export function talentCosts(costs: Cost[][] | null, from: number, to: number): Needs {
  const needs: Needs = new Map()
  if (!costs) return needs
  for (let lv = Math.max(1, from); lv < Math.min(10, to); lv++) addCosts(needs, costs[lv - 1] ?? [])
  return needs
}

export function mergeNeeds(target: Needs, add: Needs) {
  for (const [id, n] of add) target.set(id, (target.get(id) ?? 0) + n)
  return target
}

/** Everything a character still needs to reach its targets. */
export interface CharPlan {
  char: GiChar
  level: LevelState
  targetLevel: LevelState
  talents: number[]
  targetTalents: number[]
  talentCosts: Cost[][] | null
  weapon?: { weapon: GiWeapon; from: LevelState; to: LevelState }
}

export function planNeeds(p: CharPlan): Needs {
  const needs: Needs = new Map()
  const tl = p.targetLevel.level > p.level.level || ascPhase(p.targetLevel.level, p.targetLevel.ascended) > ascPhase(p.level.level, p.level.ascended)
  if (tl) mergeNeeds(needs, levelCosts(p.char.asc, p.level, p.targetLevel, 'char'))
  for (let i = 0; i < 3; i++) mergeNeeds(needs, talentCosts(p.talentCosts, p.talents[i] ?? 1, p.targetTalents[i] ?? 1))
  if (p.weapon) mergeNeeds(needs, levelCosts(p.weapon.weapon.asc, p.weapon.from, p.weapon.to, 'weapon', p.weapon.weapon.rarity))
  for (const [id, n] of needs) if (n <= 0) needs.delete(id)
  return needs
}
