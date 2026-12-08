import { Link } from 'react-router-dom'
import { Empty, formatDuration, Stat } from '../../../shared/ui'
import { CharLink, MatIcon, StatusBadge, useGameDay, useGiDbCtx, usePlanning } from '../components/common'
import { DAYS } from '../data/types'
import { availableOn, secondsToReset, SERVER_LABEL } from '../logic/calendar'
import { entriesNeeding } from '../logic/planner'
import { resinOptions } from '../logic/resin'
import { useGi } from '../store/store'
import { charOf } from '../store/types'

export function Dashboard() {
  const db = useGiDbCtx()
  const store = useGi()
  const p = usePlanning()
  const { day, now, server } = useGameDay()
  const owned = db.chars.filter((c) => charOf(store, c.id).owned).length
  const tracked = p.entries.filter((e) => e.status === 'tracked')
  const interested = p.entries.filter((e) => e.status === 'interested')
  const best = resinOptions(db, p, day)
    .filter((o) => o.kind !== 'weekly')
    .slice(0, 3)
  const today = Object.values(db.families)
    .map((fam) => ({ fam, low: db.materials[fam[0]], chars: entriesNeeding(p, fam) }))
    .filter((r) => r.low.days?.length && r.chars.length && availableOn(r.low.days, day))

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Characters owned" value={`${owned} / ${db.chars.length}`} />
        <Stat label="Tracked" value={tracked.length} hint={`${interested.length} interested`} />
        <Stat label="Game day" value={DAYS[day]} hint={SERVER_LABEL[server]} />
        <Stat label="Daily reset in" value={formatDuration(secondsToReset(now, server))} />
      </div>
      {!p.entries.length ? (
        <Empty>
          Start on the <Link to="/genshin/characters">Characters</Link> page: tick the ones you own and mark those you want to build as Tracked (or Interested).
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card space-y-2">
            <h2 className="font-semibold">Farm today ({DAYS[day]})</h2>
            {!today.length && <p className="text-sm text-oro-400">No talent book or weapon material needed today.</p>}
            <ul className="space-y-1.5 text-sm">
              {today.map(({ fam, low, chars }) => (
                <li key={fam[0]} className="flex flex-wrap items-center gap-2">
                  <MatIcon id={fam[fam.length - 1]} size={22} />
                  <span>{low.name.replace(/^(Teachings of|Guide to) /, '')}</span>
                  <span className="text-xs text-oro-500">{low.source}</span>
                  <span className="text-xs text-oro-400">— {chars.map((e) => e.name).join(', ')}</span>
                </li>
              ))}
            </ul>
            <h3 className="pt-2 text-sm font-semibold">Best resin spending today</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {best.map((o) => (
                <li key={o.id}>
                  <span className="font-semibold">{o.name}</span> <span className="text-xs text-oro-400">({o.detail})</span>{' '}
                  <span className="text-xs text-oro-500">for {o.helps.map((e) => e.name).join(', ')}</span>
                </li>
              ))}
            </ol>
            <Link to="/genshin/resin" className="text-sm">
              Full resin plan →
            </Link>
          </section>
          <section className="card space-y-2">
            <h2 className="font-semibold">Planned characters</h2>
            <ul className="space-y-1.5 text-sm">
              {p.entries.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2">
                  <CharLink id={e.id} />
                  <StatusBadge status={e.status} />
                  <span className="text-xs text-oro-500">
                    Lv {e.state.level} → {e.state.target.level} · talents {e.state.talents.join('/')} → {e.state.target.talents.join('/')}
                  </span>
                  <span className="text-xs text-oro-400">{[...e.needs.keys()].filter((id) => p.missingAll.has(id)).length} materials missing</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
