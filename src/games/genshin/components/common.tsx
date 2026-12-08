import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CHAR_XP, DAYS, MORA, WEAPON_XP } from '../data/types'
import { wikiUrl } from '../data/db'
import { gameDate, gameDay } from '../logic/calendar'
import { buildPlanning, type Indexed, type Planning } from '../logic/planner'
import { formatXp } from '../logic/todo'
import { giSnapshot, useGi } from '../store/store'
import type { CharStatus } from '../store/types'

export const GiDbContext = createContext<Indexed | null>(null)
export const useGiDbCtx = () => {
  const db = useContext(GiDbContext)
  if (!db) throw new Error('Database not loaded')
  return db
}

export const charPath = (id: string) => `/genshin/character/${id}`

/** Planning (needs, missing) recomputed when characters or inventory change. */
export function usePlanning(): Planning {
  const db = useGiDbCtx()
  const chars = useGi((s) => s.chars)
  const inventory = useGi((s) => s.inventory)
  return useMemo(() => buildPlanning(db, giSnapshot({ ...useGi.getState(), chars, inventory })), [db, chars, inventory])
}

/** Current game day (0 = Monday) and date, refreshed every minute. */
export function useGameDay() {
  const server = useGi((s) => s.settings.server)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return { day: gameDay(now, server), date: gameDate(now, server), now, server }
}

const RARITY_BG: Record<number, string> = {
  5: 'from-amber-300/70 to-amber-500/60',
  4: 'from-violet-300/70 to-violet-500/60',
  3: 'from-sky-300/70 to-sky-500/60',
  2: 'from-emerald-300/70 to-emerald-500/60',
  1: 'from-zinc-300/70 to-zinc-400/60',
}

export function GiIcon({ src, rarity = 1, size = 32, title }: { src?: string; rarity?: number; size?: number; title?: string }) {
  const [err, setErr] = useState(false)
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded border border-gold-500/40 bg-gradient-to-br ${RARITY_BG[rarity] ?? RARITY_BG[1]}`}
      style={{ width: size, height: size }}
    >
      {src && !err && <img src={src} alt="" loading="lazy" width={size} height={size} onError={() => setErr(true)} className="h-full w-full object-contain" />}
    </span>
  )
}

const ELEMENT_STYLE: Record<string, string> = {
  Pyro: 'border-red-300 bg-red-50 text-red-800',
  Hydro: 'border-sky-300 bg-sky-50 text-sky-800',
  Anemo: 'border-teal-300 bg-teal-50 text-teal-800',
  Electro: 'border-violet-300 bg-violet-50 text-violet-800',
  Dendro: 'border-lime-300 bg-lime-50 text-lime-800',
  Cryo: 'border-cyan-300 bg-cyan-50 text-cyan-800',
  Geo: 'border-amber-300 bg-amber-50 text-amber-800',
}
export const ElementBadge = ({ element }: { element: string }) =>
  element && element !== 'None' ? <span className={`badge ${ELEMENT_STYLE[element] ?? 'border-oro-700 bg-oro-800 text-oro-300'}`}>{element}</span> : null

export const STATUS_LABEL: Record<CharStatus, string> = { none: '—', tracked: 'Tracked', interested: 'Interested' }
export function StatusBadge({ status }: { status: CharStatus }) {
  if (status === 'none') return null
  return (
    <span className={`badge ${status === 'tracked' ? 'border-gold-500 bg-gold-200 text-gold-800' : 'border-void-500/50 bg-void-300/25 text-void-700'}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}

export function StatusSelect({ value, onChange, label }: { value: CharStatus; onChange: (s: CharStatus) => void; label?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as CharStatus)} aria-label={label ?? 'status'} className="text-xs">
      <option value="none">Not planned</option>
      <option value="tracked">Tracked</option>
      <option value="interested">Interested</option>
    </select>
  )
}

export function CharLink({ id, size = 24, children }: { id: string; size?: number; children?: ReactNode }) {
  const db = useGiDbCtx()
  const c = db.charById.get(id)
  if (!c) return <span>{id}</span>
  return (
    <Link to={charPath(id)} className="inline-flex items-center gap-1.5 text-oro-100">
      <GiIcon src={c.icon} rarity={c.rarity} size={size} />
      <span>{children ?? c.name}</span>
    </Link>
  )
}

/** Name of a material, including pseudo XP ids. */
export function matName(db: Indexed, id: number) {
  if (id === CHAR_XP) return 'Character EXP'
  if (id === WEAPON_XP) return 'Weapon EXP'
  if (id === MORA) return 'Mora'
  return db.materials[id]?.name ?? String(id)
}

export function formatAmount(id: number, n: number) {
  if (id === CHAR_XP) return formatXp(n, 'char')
  if (id === WEAPON_XP) return formatXp(n, 'weapon')
  return n.toLocaleString('en-US')
}

export function MatIcon({ id, size = 24 }: { id: number; size?: number }) {
  const db = useGiDbCtx()
  const m = db.materials[id]
  const src = id === CHAR_XP ? db.materials[104003]?.icon : id === WEAPON_XP ? db.materials[104013]?.icon : m?.icon
  return <GiIcon src={src} rarity={m?.rarity ?? 3} size={size} title={matName(db, id)} />
}

export function DayChips({ days, today }: { days?: number[]; today: number }) {
  if (!days?.length) return null
  const all = [...new Set([...days, 6])].sort()
  return (
    <span className="inline-flex gap-0.5">
      {all.map((d) => (
        <span
          key={d}
          className={`rounded-sm border px-1 text-[10px] font-semibold ${d === today ? 'border-void-500 bg-void-300/40 text-void-800' : 'border-oro-700 text-oro-400'}`}
        >
          {DAYS[d]}
        </span>
      ))}
    </span>
  )
}

export const WikiLink = ({ name, children }: { name: string; children?: ReactNode }) => (
  <a href={wikiUrl(name)} target="_blank" rel="noreferrer" className="text-xs">
    {children ?? 'wiki ↗'}
  </a>
)
