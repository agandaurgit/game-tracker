import { Empty } from '../../../shared/ui'
import { CharLink, MatIcon, useGameDay, useGiDbCtx, usePlanning } from '../components/common'
import { DAYS } from '../data/types'
import { availableOn } from '../logic/calendar'
import { entriesNeeding } from '../logic/planner'

export function Calendar() {
  const db = useGiDbCtx()
  const p = usePlanning()
  const { day } = useGameDay()

  // day-gated families (talent books, weapon materials) needed by tracked / interested characters
  const rows = Object.entries(db.families)
    .map(([fid, fam]) => ({ fid, fam, low: db.materials[fam[0]], chars: entriesNeeding(p, fam) }))
    .filter((r) => r.low.days?.length && r.chars.length)
    .sort((a, b) => (a.low.type === b.low.type ? (a.low.days![0] ?? 0) - (b.low.days![0] ?? 0) : a.low.type === 'book' ? -1 : 1))

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Farming calendar</h1>
      <p className="text-xs text-oro-500">
        Talent books and weapon materials of your tracked and interested characters (and their planned weapons). Sunday has every domain. Days follow your server's 04:00
        reset (Settings).
      </p>
      {!rows.length ? (
        <Empty>No day-limited material to farm. Mark characters as Tracked or Interested.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85">
          <table className="w-full min-w-[760px]" data-testid="calendar">
            <thead className="bg-oro-800/70">
              <tr>
                <th className="th">Material</th>
                {DAYS.map((d, i) => (
                  <th key={d} className={`th text-center ${i === day ? 'bg-void-300/40 text-void-800' : ''}`}>
                    {d}
                    {i === day && <div className="text-[9px]">today</div>}
                  </th>
                ))}
                <th className="th">For</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ fid, fam, low, chars }) => (
                <tr key={fid} className="border-t border-oro-800">
                  <td className="td">
                    <span className="inline-flex items-center gap-2">
                      <MatIcon id={fam[fam.length - 1]} />
                      <span>
                        <span className="block">{low.name.replace(/^(Teachings of|Guide to) /, '')}</span>
                        <span className="block text-[11px] text-oro-500">
                          {low.type === 'book' ? 'Talent' : 'Weapon'} · {low.source}
                        </span>
                      </span>
                    </span>
                  </td>
                  {DAYS.map((d, i) => {
                    const on = availableOn(low.days, i)
                    return (
                      <td key={d} className={`td text-center ${i === day ? 'bg-void-300/20' : ''}`}>
                        {on && <span className="inline-block h-3 w-3 rotate-45 border border-gold-600 bg-gold-400" title="available" aria-label="available" />}
                      </td>
                    )
                  })}
                  <td className="td">
                    <span className="flex flex-wrap gap-1.5 text-xs">
                      {chars.map((e) => (
                        <span key={e.id} className={e.status === 'tracked' ? 'font-semibold' : 'opacity-80'}>
                          <CharLink id={e.id} size={18} />
                        </span>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
