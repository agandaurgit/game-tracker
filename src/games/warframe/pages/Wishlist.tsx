import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Empty, formatDuration } from '../../../shared/ui'
import { BlockedHint, ItemLink, MarketLink, Plat, useDbCtx, usePrices, PriceSourceNote, useLivePrices } from '../components/common'
import { computeNeeds, type ItemNeeds } from '../logic/crafting'
import { fetchResurgence } from '../logic/market'
import { useWf, wfSnapshot } from '../store/store'
import type { Db } from '../data/db'

/** Market slugs of what is missing (blueprints and parts), with counts. */
export function missingSlugs(db: Db, n: ItemNeeds): Array<[string, number]> {
  const out: Array<[string, number]> = []
  for (const [id, c] of n.blueprints) if (db.recipes[id]?.slug) out.push([db.recipes[id].slug!, c])
  for (const [id, c] of n.parts) if (db.parts[id]?.slug) out.push([db.parts[id].slug!, c])
  return out
}

export function useResurgence() {
  const [names, setNames] = useState<string[]>([])
  useEffect(() => {
    fetchResurgence().then(setNames, () => setNames([]))
  }, [])
  return names
}

export function Wishlist() {
  const db = useDbCtx()
  const store = useWf()
  const live = useLivePrices()
  const [prices, setPricesOn] = useState(!live)
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const resurgence = useResurgence()

  const targets = store.wishlist.filter((id) => !store.items[id]?.owned)
  const summary = useMemo(
    () => computeNeeds(db, wfSnapshot(store), targets),
    [db, store.wishlist, store.items, store.bps, store.parts, store.resources],
  )
  const byId = new Map(summary.perItem.map((n) => [n.id, n]))
  const allSlugs = summary.perItem.flatMap((n) => missingSlugs(db, n).map(([s]) => s))
  const { prices: priceMap, pending, blocked } = usePrices(allSlugs, prices)
  const platFor = (n: ItemNeeds) => {
    let total = 0
    let known = true
    for (const [slug, c] of missingSlugs(db, n)) {
      const p = priceMap.get(slug)?.sell
      if (p == null) known = false
      else total += p * c
    }
    return { total, known }
  }
  const totalPlat = summary.perItem.reduce((a, n) => a + platFor(n).total, 0)
  const missingRes = [...summary.resources].filter(([, r]) => r.missing > 0).sort((a, b) => b[1].missing - a[1].missing)

  if (!store.wishlist.length)
    return (
      <Empty>
        Your wishlist is empty. Add items from the <Link to="/warframe/collection">collection</Link> (♡) or from an item page.
      </Empty>
    )

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">Wishlist</h1>
          {live ? (
            <button className="btn btn-sm" onClick={() => setPricesOn(true)} disabled={prices}>
            {prices ? (pending > 0 ? `Loading prices… (${pending})` : 'Prices loaded') : 'Load market prices'}
          </button>
          ) : (
            <PriceSourceNote />
          )}
        </div>
        {blocked && (
          <p className="card">
            <BlockedHint long />
          </p>
        )}
        <p className="text-xs text-oro-500">Drag rows (or use ▲▼) to set priorities. Parts you own go to the highest item first.</p>
        {store.wishlist.map((id, idx) => {
          const item = db.itemById.get(id)
          if (!item) return null
          const owned = store.items[id]?.owned
          const n = byId.get(id)
          const plat = n ? platFor(n) : null
          const inResurgence = resurgence.some((r) => r.startsWith(item.name))
          return (
            <div
              key={id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) store.moveWish(dragIdx, idx)
                setDragIdx(null)
              }}
              className={`card flex flex-wrap items-center gap-3 ${owned ? 'opacity-50' : ''}`}
              data-testid="wish-row"
            >
              <span className="cursor-grab text-oro-600">⋮⋮</span>
              <span className="w-6 text-oro-500">{idx + 1}</span>
              <div className="min-w-48 flex-1">
                <ItemLink item={item} />
                <div className="mt-1 flex flex-wrap gap-1">
                  {owned && <Badge tone="green">Owned</Badge>}
                  {item.vaulted && <Badge tone="violet">Vaulted</Badge>}
                  {inResurgence && <Badge tone="amber">Prime Resurgence</Badge>}
                  {n?.readyToBuild && <Badge tone="green">Ready to build</Badge>}
                  {n?.notCraftable && <Badge>No blueprint</Badge>}
                </div>
              </div>
              {n && !n.notCraftable && (
                <div className="text-xs text-oro-400">
                  <div>
                    {n.blueprints.size + n.parts.size + n.items.size} part(s) to get · {n.credits.toLocaleString()} cr · {formatDuration(n.time)}
                  </div>
                  <div>
                    {[...n.blueprints.keys()].map((b) => db.recipes[b]?.name).join(', ')}
                    {n.parts.size > 0 && ', '}
                    {[...n.parts.keys()].map((p) => db.parts[p]?.name).join(', ')}
                  </div>
                  {prices && plat && (
                    <div>
                      Buy missing parts: <Plat value={plat.total || null} />
                      {!plat.known && ' (some prices unknown)'}
                      {item.slug && (
                        <>
                          {' '}
                          · <MarketLink slug={item.slug}>set ↗</MarketLink>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-1">
                <button className="btn btn-sm" onClick={() => store.moveWish(idx, idx - 1)} disabled={idx === 0} aria-label="Move up">
                  ▲
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => store.moveWish(idx, idx + 1)}
                  disabled={idx === store.wishlist.length - 1}
                  aria-label="Move down"
                >
                  ▼
                </button>
                <button className="btn btn-sm" onClick={() => store.removeWish(id)} aria-label="Remove">
                  ✕
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <aside className="space-y-4">
        <div className="card text-sm">
          <h2 className="mb-2 font-semibold">Totals</h2>
          <div>{summary.credits.toLocaleString()} credits</div>
          <div>
            {summary.blueprints.size} blueprint(s), {summary.parts.size} part(s) to obtain
          </div>
          {prices && (
            <div>
              Buying them all: <Plat value={totalPlat || null} />
            </div>
          )}
        </div>
        <div className="card text-sm" data-testid="missing-resources">
          <h2 className="mb-2 font-semibold">Missing resources</h2>
          {!missingRes.length && <p className="text-emerald-700">You have every resource needed.</p>}
          <ul className="space-y-0.5">
            {missingRes.map(([id, r]) => (
              <li key={id} className="flex justify-between gap-2">
                <span>{db.resources[id]?.name ?? id}</span>
                <span className="tabular-nums text-red-700">−{r.missing.toLocaleString()}</span>
              </li>
            ))}
          </ul>
          <Link to="/warframe/resources" className="mt-2 inline-block text-xs">
            Update my stock →
          </Link>
        </div>
      </aside>
    </div>
  )
}
