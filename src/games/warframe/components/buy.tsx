import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plat, useDbCtx } from './common'
import type { ItemNeeds } from '../logic/crafting'
import { buyTotals, wishlistBuy } from '../logic/buylist'
import type { TopPrice } from '../logic/market'
import { catalog } from '../logic/snapshot'
import { useWf } from '../store/store'
import type { BuyLine } from '../store/types'

/** Quantity (and rank for mods / arcanes) then "Add to buy list". */
export function AddToBuy({ slug, name, maxRank = 0, compact = false }: { slug: string; name: string; maxRank?: number; compact?: boolean }) {
  const addBuy = useWf((s) => s.addBuy)
  const [qty, setQty] = useState(1)
  const [rank, setRank] = useState<'r0' | 'max'>('r0')
  const [added, setAdded] = useState(false)
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <input
        type="number"
        min={1}
        value={qty}
        onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
        className="w-16 py-0 text-xs"
        aria-label={`quantity ${name}`}
      />
      {maxRank > 0 && (
        <select value={rank} onChange={(e) => setRank(e.target.value as 'r0' | 'max')} className="py-0 text-xs" aria-label={`rank ${name}`}>
          <option value="r0">Unranked</option>
          <option value="max">Max rank ({maxRank})</option>
        </select>
      )}
      <button
        className="btn btn-sm"
        aria-label={`add ${name} to buy list`}
        onClick={() => {
          addBuy([{ slug, name, qty, ...(maxRank > 0 ? { rank } : {}) }])
          setAdded(true)
          setTimeout(() => setAdded(false), 1500)
        }}
      >
        {added ? '✓ Added' : compact ? '+ Buy list' : '+ Add to buy list'}
      </button>
    </span>
  )
}

/** On a wishlist row: add the missing parts or the whole set, whichever you choose. */
export function WishBuy({ itemId, needs, prices }: { itemId: string; needs?: ItemNeeds; prices: Map<string, TopPrice> }) {
  const db = useDbCtx()
  const buyList = useWf((s) => s.buyList)
  const addBuy = useWf((s) => s.addBuy)
  const [open, setOpen] = useState(false)
  const opt = wishlistBuy(db, itemId, needs)
  const inList = buyList.some((l) => l.from?.itemId === itemId)
  if (!opt.parts.length && !opt.set) return null
  const cost = (lines: Array<Omit<BuyLine, 'id'>>) => buyTotals(lines.map((l, i) => ({ ...l, id: String(i) })), prices)
  const parts = opt.parts.length ? cost(opt.parts) : null
  const set = opt.set ? cost([opt.set]) : null
  const partsKnown = parts && !parts.unknownSell
  const setKnown = set && !set.unknownSell
  const cheaper = partsKnown && setKnown ? (parts!.sell <= set!.sell ? 'parts' : 'set') : null
  if (inList)
    return (
      <Link to="/warframe/buy" className="text-xs">
        ✓ In buy list
      </Link>
    )
  if (!open)
    return (
      <button className="btn btn-sm" onClick={() => setOpen(true)} aria-label="add to buy list">
        + Buy list
      </button>
    )
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs" data-testid="wish-buy">
      {parts && (
        <button className={`btn btn-sm ${cheaper === 'parts' ? 'btn-primary' : ''}`} onClick={() => addBuy(opt.parts)}>
          Missing parts ({opt.parts.length}): <Plat value={parts.sell || null} />
          {parts.unknownSell > 0 && ' +?'}
        </button>
      )}
      {set && opt.set && (
        <button className={`btn btn-sm ${cheaper === 'set' ? 'btn-primary' : ''}`} onClick={() => addBuy([opt.set!])}>
          Full set: <Plat value={set.sell || null} />
        </button>
      )}
      {cheaper && <span className="text-oro-500">highlighted = cheaper</span>}
      {opt.notBuyable.length > 0 && <span className="text-oro-500">Not buyable: {opt.notBuyable.join(', ')}</span>}
      <button className="btn btn-sm" onClick={() => setOpen(false)} aria-label="cancel">
        ✕
      </button>
    </div>
  )
}

export interface Tradable {
  slug: string
  name: string
  maxRank: number
  kind: string
}

/** Everything that can be bought: the whole warframe.market catalog (from the snapshot) plus our own items. */
export function useTradables(): Tradable[] {
  const db = useDbCtx()
  return useMemo(() => {
    const map = new Map<string, Tradable>()
    for (const c of catalog()) map.set(c.slug, { slug: c.slug, name: c.name, maxRank: c.maxRank, kind: c.kind })
    const add = (slug: string | undefined, name: string, kind: string) => {
      if (slug && !map.has(slug)) map.set(slug, { slug, name, maxRank: 0, kind })
    }
    for (const i of db.items) add(i.slug, `${i.name} Set`, 'set')
    for (const r of Object.values(db.recipes)) add(r.slug, r.name, 'part')
    for (const p of Object.values(db.parts)) add(p.slug, p.name, 'part')
    for (const [n, r] of Object.entries(db.relics)) add(r.slug, `${n} Relic`, 'relic')
    return [...map.values()]
  }, [db])
}

export function searchTradables(list: Tradable[], query: string, max = 20): Tradable[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const words = q.split(/\s+/)
  return list
    .filter((t) => words.every((w) => t.name.toLowerCase().includes(w)))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) || a.name.length - b.name.length)
    .slice(0, max)
}
