import { useMemo, useState } from 'react'
import { useDbCtx } from '../components/common'
import { computeNeeds } from '../logic/crafting'
import { useWf, wfSnapshot } from '../store/store'
import { ItemIcon } from '../components/common'

export function Resources() {
  const db = useDbCtx()
  const store = useWf()
  const [scope, setScope] = useState<'needed' | 'all' | 'stock'>('needed')
  const [search, setSearch] = useState('')
  const targets = store.wishlist.filter((id) => !store.items[id]?.owned)
  const summary = useMemo(
    () => computeNeeds(db, wfSnapshot(store), targets),
    [db, store.wishlist, store.items, store.bps, store.parts, store.resources],
  )

  const rows = Object.entries(db.resources)
    .map(([id, r]) => {
      const t = summary.resources.get(id)
      return { id, name: r.name, img: r.img, have: store.resources[id] ?? 0, need: t?.need ?? 0, missing: t?.missing ?? 0 }
    })
    .filter((r) => (scope === 'needed' ? r.need > 0 : scope === 'stock' ? r.have > 0 : true))
    .filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.missing - a.missing || b.need - a.need || a.name.localeCompare(b.name))

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Resources</h1>
      <p className="text-sm text-oro-400">
        Enter your stock. “Needed” is the total for the items of your wishlist that you do not own yet (parts already built are not counted).
      </p>
      <div className="flex flex-wrap gap-2">
        <select value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} aria-label="Scope">
          <option value="needed">Needed by wishlist</option>
          <option value="stock">In my stock</option>
          <option value="all">All crafting resources</option>
        </select>
        <input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85 shadow-sm">
        <table className="w-full min-w-[480px]">
          <thead className="bg-oro-800/70">
            <tr>
              <th className="th">Resource</th>
              <th className="th">My stock</th>
              <th className="th text-right">Needed</th>
              <th className="th text-right">Missing</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-oro-800">
                <td className="td">
                  <span className="inline-flex items-center gap-2">
                    <ItemIcon item={r} size={22} />
                    {r.name}
                  </span>
                </td>
                <td className="td">
                  <input
                    type="number"
                    min={0}
                    className="w-28"
                    value={r.have}
                    aria-label={`${r.name} stock`}
                    onChange={(e) => store.setResource(r.id, Math.max(0, Number(e.target.value) || 0))}
                  />
                </td>
                <td className="td text-right tabular-nums">{r.need ? r.need.toLocaleString() : '—'}</td>
                <td className={`td text-right tabular-nums ${r.missing ? 'text-red-700' : 'text-emerald-700'}`}>
                  {r.need ? (r.missing ? `−${r.missing.toLocaleString()}` : '✓') : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-4 text-sm text-oro-500">Nothing to show. Add items to your wishlist or switch the filter.</p>}
      </div>
    </div>
  )
}
