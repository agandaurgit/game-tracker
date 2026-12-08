import { useMemo, useState } from 'react'
import { Badge, Stepper } from '../../../shared/ui'
import { MarketLink, useDbCtx } from '../components/common'
import { computeNeeds } from '../logic/crafting'
import { REFINEMENTS, relicKey, relicsFor } from '../logic/relics'
import { useWf, wfSnapshot } from '../store/store'

export function Relics() {
  const db = useDbCtx()
  const store = useWf()
  const [scope, setScope] = useState<'wishlist' | 'all'>('wishlist')
  const [showVaulted, setShowVaulted] = useState(false)
  const [search, setSearch] = useState('')

  const wanted = useMemo(() => {
    const targets =
      scope === 'wishlist'
        ? store.wishlist.filter((id) => !store.items[id]?.owned)
        : db.items.filter((i) => i.prime && !store.items[i.id]?.owned && !store.items[i.id]?.mastered).map((i) => i.id)
    const s = computeNeeds(db, wfSnapshot(store), targets)
    return new Set([...s.blueprints.keys(), ...s.parts.keys()])
  }, [db, scope, store.wishlist, store.items, store.bps, store.parts])

  const targets = relicsFor(db, wanted, store.relics).filter((r) => showVaulted || !r.vaulted || r.owned > 0)
  const nameOf = (id: string) => db.recipes[id]?.name ?? db.parts[id]?.name ?? id

  const ownedRelics = Object.keys(db.relics).filter((name) => REFINEMENTS.some((ref) => store.relics[relicKey(name, ref)]))
  const searchHits = search.trim()
    ? Object.keys(db.relics)
        .filter((n) => n.toLowerCase().includes(search.trim().toLowerCase()))
        .slice(0, 12)
    : []

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-3">
        <h1 className="text-xl font-semibold">Relics to open</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <select value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} aria-label="Scope">
            <option value="wishlist">Parts missing for my wishlist</option>
            <option value="all">Parts missing for every prime I don't own</option>
          </select>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showVaulted} onChange={(e) => setShowVaulted(e.target.checked)} /> show vaulted relics I don't own
          </label>
        </div>
        <p className="text-xs text-zinc-500">Relics you own come first, then farmable ones. R/U/C = rare/uncommon/common.</p>
        {!targets.length && <p className="text-sm text-zinc-500">No relic drops a missing part (or every one is vaulted).</p>}
        <div className="space-y-2">
          {targets.slice(0, 80).map((t) => (
            <div key={t.relic} className="card py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <b>{t.relic}</b>
                {t.vaulted ? <Badge tone="violet">Vaulted</Badge> : <Badge tone="green">Farmable</Badge>}
                {t.owned > 0 && <Badge tone="amber">You own {t.owned}</Badge>}
                <MarketLink slug={db.relics[t.relic]?.slug} />
              </div>
              <ul className="mt-1 text-zinc-300">
                {t.wanted.map((w) => (
                  <li key={w.id}>
                    {nameOf(w.id)} <span className="text-xs text-zinc-500">({w.rarity})</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">My relics</h2>
        <input placeholder="Search a relic to add (e.g. Axi B1)…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full" />
        {[...new Set([...searchHits, ...ownedRelics])].map((name) => (
          <div key={name} className="card py-2 text-sm">
            <div className="mb-1 flex items-center gap-2">
              <b>{name}</b>
              {db.relics[name].vaulted && <Badge tone="violet">Vaulted</Badge>}
              <span className="text-xs text-zinc-500">
                {db.relics[name].rewards.map(([id, r]) => `${nameOf(id)} (${r[0]})`).join(' · ')}
              </span>
            </div>
            <div className="flex flex-wrap gap-3">
              {REFINEMENTS.map((ref) => (
                <span key={ref} className="flex items-center gap-1 text-xs text-zinc-400">
                  {ref}
                  <Stepper value={store.relics[relicKey(name, ref)] ?? 0} onChange={(v) => store.setRelic(relicKey(name, ref), v)} label={`${name} ${ref}`} />
                </span>
              ))}
            </div>
          </div>
        ))}
        {!ownedRelics.length && !searchHits.length && <p className="text-sm text-zinc-500">No relic recorded yet.</p>}
      </section>
    </div>
  )
}
