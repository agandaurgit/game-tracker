import { CHAR_XP, MORA, WEAPON_XP } from '../data/types'
import { availableOn } from './calendar'
import { familyDeficit } from './inventory'
import { entriesNeeding, WEIGHT, type Indexed, type PlanEntry, type Planning } from './planner'

/**
 * Average drops per run (max domain level, world level 8), approximate community figures.
 * Talent/weapon domains are counted in lowest-tier equivalents (1 blue = 3 green…).
 */
export const DROPS = {
  talentDomain: 2.2 + 1.97 * 3 + 0.23 * 9, // ≈ 10.2 green books
  weaponDomain: 2.2 + 2.0 * 3 + 0.67 * 9 + 0.07 * 27, // ≈ 16 green materials
  worldBoss: 2.6, // boss materials
  weeklyBoss: 2 / 3, // one specific weekly material (≈ 2 weekly materials per run, 3 kinds)
  leyXp: 100_000, // character XP (≈ 5 Hero's Wit)
  leyMora: 60_000,
}
/** XP and Mora are needed by everyone and come from many other sources (events, quests, chests): they count a quarter. */
const LEY_FACTOR = 0.25

export type OptionKind = 'talent' | 'weapon' | 'world' | 'weekly' | 'artifact' | 'ley-xp' | 'ley-mora'
const KIND_ORDER: Record<OptionKind, number> = { talent: 0, weapon: 0, world: 1, weekly: 2, artifact: 3, 'ley-xp': 4, 'ley-mora': 5 }

export interface ResinOption {
  id: string
  kind: OptionKind
  name: string
  resin: number
  /** characters helped by a run */
  helps: PlanEntry[]
  /** weighted characters helped per 20 resin: tracked = 1, interested = 0.5 */
  score: number
  /** estimated runs to cover what is missing (materials only) */
  runs?: number
  /** what you get, e.g. "Teachings of Justice" or set names */
  detail: string
  /** days the option is available, undefined = every day */
  days?: number[]
}

const weightOf = (helps: PlanEntry[]) => helps.reduce((a, e) => a + WEIGHT[e.status], 0)
const score = (helps: PlanEntry[], resin: number, factor = 1) => (weightOf(helps) * 20 * factor) / resin

/** Every option worth spending resin on, on a given game day (0 = Monday). */
export function resinOptions(db: Indexed, p: Planning, day: number): ResinOption[] {
  const out: ResinOption[] = []
  for (const d of db.domains) {
    if (d.kind === 'artifact') {
      const helps = p.entries.filter((e) => !e.state.artifactsDone && e.sets.some((s) => d.sets!.includes(s)))
      if (!helps.length) continue
      const setNames = d.sets!.map((s) => db.sets.find((x) => x.id === s)?.name ?? s)
      out.push({ id: d.id, kind: 'artifact', name: d.name, resin: 20, helps, score: score(helps, 20), detail: setNames.join(' / ') })
      continue
    }
    const todays = d.mats!.filter((m) => availableOn(m.days, day))
    const helps = new Set<PlanEntry>()
    let deficit = 0
    const names: string[] = []
    for (const m of todays) {
      const fam = db.families[m.family]
      const h = entriesNeeding(p, fam)
      if (!h.length) continue
      h.forEach((e) => helps.add(e))
      deficit += familyDeficit(p.missingAll, fam)
      names.push(db.materials[fam[0]]?.name ?? '?')
    }
    if (!helps.size) continue
    const list = [...helps]
    const kind = d.kind
    out.push({
      id: d.id,
      kind,
      name: d.name,
      resin: 20,
      helps: list,
      score: score(list, 20),
      runs: Math.ceil(deficit / (kind === 'talent' ? DROPS.talentDomain : DROPS.weaponDomain)),
      detail: names.join(', '),
      days: [...new Set(d.mats!.flatMap((m) => m.days))].sort(),
    })
  }
  for (const b of db.bosses) {
    const resin = b.kind === 'weekly' ? 30 : 40
    const helps = entriesNeeding(p, b.drops)
    if (!helps.length) continue
    const missing = b.drops.filter((id) => p.missingAll.has(id))
    const per = b.kind === 'weekly' ? DROPS.weeklyBoss : DROPS.worldBoss
    const runs = Math.max(...missing.map((id) => Math.ceil((p.missingAll.get(id) ?? 0) / per)))
    out.push({
      id: b.id,
      kind: b.kind,
      name: b.name,
      resin,
      helps,
      score: score(helps, resin),
      runs,
      detail: missing.map((id) => db.materials[id]?.name ?? '?').join(', '),
    })
  }
  const xpHelps = entriesNeeding(p, [CHAR_XP, WEAPON_XP])
  if (xpHelps.length) {
    const xp = (p.missingAll.get(CHAR_XP) ?? 0) + (p.missingAll.get(WEAPON_XP) ?? 0)
    out.push({
      id: 'ley-xp',
      kind: 'ley-xp',
      name: 'Blossom of Revelation (ley line)',
      resin: 20,
      helps: xpHelps,
      score: score(xpHelps, 20, LEY_FACTOR),
      runs: Math.ceil(xp / DROPS.leyXp),
      detail: 'Character EXP',
    })
  }
  const moraHelps = entriesNeeding(p, [MORA])
  if (moraHelps.length) {
    out.push({
      id: 'ley-mora',
      kind: 'ley-mora',
      name: 'Blossom of Wealth (ley line)',
      resin: 20,
      helps: moraHelps,
      score: score(moraHelps, 20, LEY_FACTOR),
      runs: Math.ceil((p.missingAll.get(MORA) ?? 0) / DROPS.leyMora),
      detail: 'Mora',
    })
  }
  return out.sort((a, b) => b.score - a.score || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (b.runs ?? 0) - (a.runs ?? 0) || a.name.localeCompare(b.name))
}

export interface DayPlan {
  /** best day-limited option (talent or weapon domain) */
  domain?: ResinOption
  /** best option overall that day (weekly bosses aside) */
  best?: ResinOption
}

/** For each day of the week: the best talent/weapon domain and the best option overall. */
export function weeklyPlan(db: Indexed, p: Planning): DayPlan[] {
  return Array.from({ length: 7 }, (_, day) => {
    const opts = resinOptions(db, p, day)
    return { domain: opts.find((o) => o.kind === 'talent' || o.kind === 'weapon'), best: opts.find((o) => o.kind !== 'weekly') }
  })
}
