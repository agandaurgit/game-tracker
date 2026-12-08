import { useMemo, useState } from 'react'
import { Empty } from '../../../shared/ui'
import { BlockedHint, MarketLink, Plat, PriceCell, useDbCtx, usePrices, PriceSourceNote, useLivePrices } from '../components/common'
import { computeSurplus } from '../logic/crafting'
import { useWf, wfSnapshot } from '../store/store'

export function Market() {
  const db = useDbCtx()
  const store = useWf()
  const live = useLivePrices()
  const [on, setOn] = useState(!live)
  const [query, setQuery] = useState('')
  const [checked, setChecked] = useState<string | null>(null)

  const surplus = useMemo(
    () => computeSurplus(db, wfSnapshot(store)),
    [db, store.bps, store.parts, store.items],
  )
  const rows = surplus.map((s) => {
    const r = s.kind === 'bp' ? db.recipes[s.id] : db.parts[s.id]
    return { ...s, name: r?.name ?? s.id, slug: r?.slug, ducats: r?.ducats ?? 0 }
  })
  const { prices, pending, errors, blocked } = usePrices(rows.flatMap((r) => (r.slug ? [r.slug] : [])), on)
  const totalPlat = rows.reduce((a, r) => a + (r.slug ? (prices.get(r.slug)?.sell ?? 0) * r.count : 0), 0)
  const totalDucats = rows.reduce((a, r) => a + r.ducats * r.count, 0)

  const tradables = useMemo(() => {
    const out: Array<[string, string]> = []
    for (const i of db.items) if (i.slug) out.push([i.name + ' Set', i.slug])
    for (const r of Object.values(db.recipes)) if (r.slug) out.push([r.name, r.slug])
    for (const p of Object.values(db.parts)) if (p.slug) out.push([p.name, p.slug])
    for (const [n, r] of Object.entries(db.relics)) if (r.slug) out.push([`${n} Relic`, r.slug])
    return [...new Map(out.map(([n, s]) => [s, n])).entries()].map(([s, n]) => ({ slug: s, name: n }))
  }, [db])
  const hits = query.trim().length >= 2 ? tradables.filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 15) : []

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h1 className="text-xl font-semibold">Price check</h1>
        <input placeholder="Search a set, part, blueprint or relic…" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full max-w-md" />
        <ul className="space-y-1 text-sm">
          {hits.map((h) => (
            <li key={h.slug} className="flex flex-wrap items-center gap-3">
              <span className="min-w-64">{h.name}</span>
              {checked === h.slug || !live ? (
                <PriceCell slug={h.slug} enabled showStats />
              ) : (
                <button className="btn btn-sm" onClick={() => setChecked(h.slug)}>
                  Check price
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">What you can sell</h2>
          {live ? (
            <button className="btn btn-sm" onClick={() => setOn(true)} disabled={on || !rows.length}>
            {on ? (pending > 0 ? `Loading… (${pending})` : 'Prices loaded') : 'Load market prices'}
          </button>
          ) : (
            <PriceSourceNote />
          )}
        </div>
        <p className="text-sm text-oro-400">
          Blueprints and parts you own beyond what your not-yet-owned items need (an item you own or mastered no longer needs its parts).
        </p>
        {blocked ? (
          <p className="card">
            <BlockedHint long />
          </p>
        ) : (
          errors > 0 && <p className="text-sm text-red-700">{errors} price request(s) failed. Try again in a minute.</p>
        )}
        {!rows.length ? (
          <Empty>No surplus found. Record your blueprints and parts on item pages.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85 shadow-sm">
            <table className="w-full min-w-[560px]">
              <thead className="bg-oro-800/70">
                <tr>
                  <th className="th">Item</th>
                  <th className="th text-right">Qty</th>
                  <th className="th text-right">Ducats</th>
                  <th className="th text-right">Lowest sell</th>
                  <th className="th text-right">Highest buy</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-oro-800">
                    <td className="td">{r.name}</td>
                    <td className="td text-right">{r.count}</td>
                    <td className="td text-right text-gold-700">{r.ducats ? r.ducats * r.count : '—'}</td>
                    <td className="td text-right">
                      <Plat value={r.slug ? prices.get(r.slug)?.sell : null} />
                    </td>
                    <td className="td text-right">
                      <Plat value={r.slug ? prices.get(r.slug)?.buy : null} />
                    </td>
                    <td className="td">
                      <MarketLink slug={r.slug} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-oro-700 font-semibold">
                  <td className="td">Total</td>
                  <td className="td" />
                  <td className="td text-right text-gold-700">{totalDucats}</td>
                  <td className="td text-right">
                    <Plat value={on ? totalPlat : null} />
                  </td>
                  <td className="td" colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
