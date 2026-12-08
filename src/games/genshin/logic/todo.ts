import { CHAR_XP, MORA, WEAPON_XP, type GiMaterial } from '../data/types'
import { availableOn } from './calendar'
import { entriesNeeding, type Indexed, type PlanEntry, type Planning } from './planner'

export type TaskKind = 'domain' | 'boss' | 'weekly' | 'gem' | 'common' | 'local' | 'xp' | 'artifact' | 'other'

export interface AutoTask {
  key: string
  kind: TaskKind
  title: string
  /** "Teachings of Justice ×3, Guide to Justice ×12" */
  items: string
  where?: string
  /** days available (talent books, weapon materials) */
  days?: number[]
  priority: 'tracked' | 'interested'
  chars: PlanEntry[]
}

const KIND_ORDER: Record<TaskKind, number> = { domain: 0, boss: 1, weekly: 2, gem: 3, artifact: 4, local: 5, common: 6, xp: 7, other: 8 }

const fmt = (n: number) => n.toLocaleString('en-US')
export const formatXp = (xp: number, kind: 'char' | 'weapon') =>
  kind === 'char' ? `≈ ${fmt(Math.ceil(xp / 20_000))} Hero's Wit` : `≈ ${fmt(Math.ceil(xp / 10_000))} Mystic Enhancement Ore`

export function buildTasks(db: Indexed, p: Planning): AutoTask[] {
  const tasks: AutoTask[] = []
  const seen = new Set<number>()
  const list = (ids: number[]) =>
    ids
      .filter((id) => p.missingAll.has(id))
      .map((id) => `${db.materials[id]?.name ?? id} ×${fmt(p.missingAll.get(id)!)}`)
      .join(', ')
  const prio = (ids: number[]): 'tracked' | 'interested' => (ids.some((id) => p.missingTracked.has(id)) ? 'tracked' : 'interested')
  const push = (key: string, kind: TaskKind, title: string, ids: number[], extra: Partial<AutoTask> = {}) => {
    const chars = entriesNeeding(p, ids)
    if (!chars.length) return
    ids.forEach((id) => seen.add(id))
    tasks.push({ key, kind, title, items: list(ids), priority: prio(ids), chars, ...extra })
  }

  // grouped sources
  for (const [fid, fam] of Object.entries(db.families)) {
    if (!fam.some((id) => p.missingAll.has(id))) continue
    const low: GiMaterial = db.materials[fam[0]]
    if (low.type === 'book' || low.type === 'weaponMat')
      push(`fam:${fid}`, 'domain', low.source ?? 'Domain', fam, { where: low.type === 'book' ? 'Talent domain' : 'Weapon domain', days: low.days })
    else if (low.type === 'gem') push(`fam:${fid}`, 'gem', low.name.replace(/ Sliver$/, ''), fam, { where: 'World bosses / Stardust' })
    else push(`fam:${fid}`, 'common', low.name, fam, { where: 'Enemies' })
  }
  for (const b of db.bosses) {
    const ids = b.drops.filter((id) => p.missingAll.has(id) && !seen.has(id))
    if (ids.length) push(`${b.kind}:${b.id}`, b.kind === 'weekly' ? 'weekly' : 'boss', b.name, ids, { where: b.kind === 'weekly' ? 'Weekly boss' : 'World boss' })
  }
  for (const id of p.missingAll.keys()) {
    if (seen.has(id) || id === CHAR_XP || id === WEAPON_XP || id === MORA) continue
    const m = db.materials[id]
    if (!m) continue
    if (m.type === 'local') push(`local:${id}`, 'local', `Collect ${m.name}`, [id], { where: m.typeText.replace('Local Specialty ', '') })
    else push(`mat:${id}`, 'other', m.name, [id], { where: m.typeText })
  }
  // XP and Mora
  const cx = p.missingAll.get(CHAR_XP)
  if (cx) {
    const t = { key: 'xp:char', kind: 'xp' as const, title: 'Character EXP', items: formatXp(cx, 'char'), priority: prio([CHAR_XP]), chars: entriesNeeding(p, [CHAR_XP]) }
    tasks.push(t)
  }
  const wx = p.missingAll.get(WEAPON_XP)
  if (wx) tasks.push({ key: 'xp:weapon', kind: 'xp', title: 'Weapon EXP', items: formatXp(wx, 'weapon'), priority: prio([WEAPON_XP]), chars: entriesNeeding(p, [WEAPON_XP]) })
  const mora = p.missingAll.get(MORA)
  if (mora) tasks.push({ key: 'mora', kind: 'xp', title: 'Mora', items: `${fmt(mora)} Mora`, priority: prio([MORA]), chars: entriesNeeding(p, [MORA]) })
  // artifacts
  for (const d of db.domains) {
    if (d.kind !== 'artifact') continue
    const chars = p.entries.filter((e) => !e.state.artifactsDone && e.sets.some((s) => d.sets!.includes(s)))
    if (!chars.length) continue
    const sets = d.sets!.filter((s) => chars.some((e) => e.sets.includes(s))).map((s) => db.sets.find((x) => x.id === s)?.name ?? s)
    tasks.push({
      key: `art:${d.id}`,
      kind: 'artifact',
      title: d.name,
      items: sets.join(' / '),
      where: 'Artifact domain',
      priority: chars.some((e) => e.status === 'tracked') ? 'tracked' : 'interested',
      chars,
    })
  }
  return tasks
}

/** Default order: tracked first, then what can be farmed today, then by kind. */
export function defaultSort(tasks: AutoTask[], day: number): AutoTask[] {
  return [...tasks].sort(
    (a, b) =>
      (a.priority === 'tracked' ? 0 : 1) - (b.priority === 'tracked' ? 0 : 1) ||
      (a.days && !availableOn(a.days, day) ? 1 : 0) - (b.days && !availableOn(b.days, day) ? 1 : 0) ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      b.chars.length - a.chars.length ||
      a.title.localeCompare(b.title),
  )
}

/** Applies the user's order: known keys first in that order, new tasks after in default order. */
export function applyOrder<T extends { key: string }>(items: T[], order: string[]): T[] {
  const pos = new Map(order.map((k, i) => [k, i]))
  const known = items.filter((t) => pos.has(t.key)).sort((a, b) => pos.get(a.key)! - pos.get(b.key)!)
  return [...known, ...items.filter((t) => !pos.has(t.key))]
}
