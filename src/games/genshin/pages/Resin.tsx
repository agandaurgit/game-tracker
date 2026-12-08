import { useMemo, useState } from 'react'
import { Empty } from '../../../shared/ui'
import { CharLink, DayChips, useGameDay, useGiDbCtx, usePlanning } from '../components/common'
import { DAYS } from '../data/types'
import { resinOptions, weeklyPlan, type OptionKind, type ResinOption } from '../logic/resin'

const KIND_LABEL: Record<OptionKind, string> = {
  talent: 'Talent domain',
  weapon: 'Weapon domain',
  artifact: 'Artifact domain',
  world: 'World boss',
  weekly: 'Weekly boss',
  'ley-xp': 'Ley line',
  'ley-mora': 'Ley line',
}

function OptionRow({ o, rank, today }: { o: ResinOption; rank?: number; today: number }) {
  return (
    <tr className="border-t border-oro-800 align-top" data-testid="resin-option">
      {rank != null && <td className="td text-right font-display text-gold-700">{rank}</td>}
      <td className="td">
        <div className="font-semibold">{o.name}</div>
        <div className="text-xs text-oro-500">
          {KIND_LABEL[o.kind]} · {o.resin} resin
        </div>
      </td>
      <td className="td text-sm">
        <div>{o.detail}</div>
        {o.days && <DayChips days={o.days} today={today} />}
      </td>
      <td className="td">
        <span className="flex flex-wrap gap-1.5 text-xs">
          {o.helps.map((e) => (
            <span key={e.id} className={e.status === 'tracked' ? 'font-semibold' : 'opacity-80'} title={e.status}>
              <CharLink id={e.id} size={18} />
            </span>
          ))}
        </span>
      </td>
      <td className="td text-right tabular-nums">{o.score.toFixed(2)}</td>
      <td className="td text-right tabular-nums text-oro-400">{o.runs != null ? `≈ ${o.runs}` : '—'}</td>
    </tr>
  )
}

const Head = ({ rank }: { rank?: boolean }) => (
  <thead className="bg-oro-800/70">
    <tr>
      {rank && <th className="th text-right">#</th>}
      <th className="th">Spend on</th>
      <th className="th">Drops</th>
      <th className="th">Helps</th>
      <th className="th text-right" title="Characters helped per 20 resin: tracked = 1, interested = 0.5">
        Score
      </th>
      <th className="th text-right" title="Estimated runs to get everything still missing">
        Runs
      </th>
    </tr>
  </thead>
)

export function Resin() {
  const db = useGiDbCtx()
  const p = usePlanning()
  const { day: today } = useGameDay()
  const [day, setDay] = useState(today)
  const options = useMemo(() => resinOptions(db, p, day), [db, p, day])
  const plan = useMemo(() => weeklyPlan(db, p), [db, p])
  const daily = options.filter((o) => o.kind !== 'weekly')
  const weekly = options.filter((o) => o.kind === 'weekly')

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">Resin optimizer</h1>
        <p className="text-sm text-oro-400">
          Where one run helps the most of your planned characters. Score = characters helped per 20 resin (tracked = 1, interested = 0.5), so a domain that serves a
          tracked and an interested character beats one that serves only one. On a tie, material domains (limited by days) come before artifacts.
        </p>
        <div className="flex flex-wrap gap-1">
          {DAYS.map((d, i) => (
            <button key={d} className={`btn btn-sm ${i === day ? 'btn-primary' : ''}`} onClick={() => setDay(i)}>
              {d}
              {i === today && ' (today)'}
            </button>
          ))}
        </div>
      </div>

      {!options.length ? (
        <Empty>Nothing to farm. Mark characters as Tracked or Interested, set their targets and artifact sets.</Empty>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="font-semibold">Best daily resin on {DAYS[day]}</h2>
            <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85">
              <table className="w-full min-w-[760px]">
                <Head rank />
                <tbody>
                  {daily.map((o, i) => (
                    <OptionRow key={o.id} o={o} rank={i + 1} today={today} />
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {weekly.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-semibold">Weekly bosses</h2>
              <p className="text-xs text-oro-500">The first 3 weekly bosses of the week cost 30 resin, then 60. Best ones first.</p>
              <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85">
                <table className="w-full min-w-[760px]">
                  <Head rank />
                  <tbody>
                    {weekly.map((o, i) => (
                      <OptionRow key={o.id} o={o} rank={i + 1} today={today} />
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="font-semibold">Week plan</h2>
            <p className="text-xs text-oro-500">Talent books and weapon materials depend on the day: the best domain for each day, and the best spending overall.</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {plan.map(({ domain, best }, i) => (
                <div key={i} className={`card space-y-1 p-2 text-sm ${i === today ? 'shadow-[0_0_12px_rgb(95_227_240/0.5)]' : ''}`}>
                  <div className="font-display text-xs font-semibold uppercase tracking-widest text-gold-700">
                    {DAYS[i]}
                    {i === today && ' · today'}
                  </div>
                  {domain ? (
                    <div>
                      <div className="font-semibold">{domain.name}</div>
                      <div className="text-xs text-oro-400">{domain.detail}</div>
                      <div className="text-xs text-oro-500">{domain.helps.map((e) => e.name).join(', ')}</div>
                    </div>
                  ) : (
                    <div className="text-xs text-oro-500">No material domain needed</div>
                  )}
                  {best && best !== domain && (
                    <div className="border-t border-oro-700 pt-1 text-xs text-oro-400">
                      Best overall: <span className="font-semibold text-oro-200">{best.name}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
          <p className="text-xs text-oro-500">
            Run estimates use average drops at the highest domain level and world level 8. Gladiator's Finale and Wanderer's Troupe only come from bosses and are not
            counted.
          </p>
        </>
      )}
    </div>
  )
}
