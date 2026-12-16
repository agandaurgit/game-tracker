import type { BuyCredit, BuyLine } from '../store/types'
import type { ItemNeeds } from './crafting'
import type { TopPrice } from './market'

type Prices = Pick<TopPrice, 'sell' | 'avg48h' | 'sellMax' | 'avg48hMax'>

/** Unit price of a line: lowest sell and 48h average, at the chosen rank. */
export function unitPrice(line: Pick<BuyLine, 'rank'>, p: Prices | undefined): { sell: number | null; avg: number | null } {
  if (!p) return { sell: null, avg: null }
  return line.rank === 'max' ? { sell: p.sellMax ?? null, avg: p.avg48hMax ?? null } : { sell: p.sell ?? null, avg: p.avg48h ?? null }
}

export interface BuyTotals {
  sell: number
  avg: number
  /** lines without a lowest sell price / without a 48h average */
  unknownSell: number
  unknownAvg: number
}

export function buyTotals(lines: BuyLine[], prices: Map<string, Prices>): BuyTotals {
  const t: BuyTotals = { sell: 0, avg: 0, unknownSell: 0, unknownAvg: 0 }
  for (const l of lines) {
    const u = unitPrice(l, prices.get(l.slug))
    if (u.sell != null) t.sell += u.sell * l.qty
    else t.unknownSell++
    if (u.avg != null) t.avg += u.avg * l.qty
    else t.unknownAvg++
  }
  t.avg = Math.round(t.avg)
  return t
}

interface SlugDb {
  recipes: Record<string, { name: string; slug?: string }>
  parts: Record<string, { name: string; slug?: string }>
  itemById: Map<string, { name: string; slug?: string }>
}

/** The two ways to buy a wishlist item: only what is missing, or the whole set. */
export interface WishlistBuy {
  parts: Array<Omit<BuyLine, 'id'>>
  /** missing things that cannot be bought on warframe.market */
  notBuyable: string[]
  set?: Omit<BuyLine, 'id'>
}

export function wishlistBuy(db: SlugDb, itemId: string, needs: ItemNeeds | undefined): WishlistBuy {
  const item = db.itemById.get(itemId)
  const out: WishlistBuy = { parts: [], notBuyable: [] }
  if (item?.slug) out.set = { slug: item.slug, name: `${item.name} Set`, qty: 1, from: { itemId, mode: 'set' }, credit: [{ kind: 'item', id: itemId, count: 1 }] }
  if (!needs) return out
  const add = (kind: BuyCredit['kind'], id: string, n: number, entry: { name: string; slug?: string } | undefined) => {
    if (!entry) return
    if (!entry.slug) {
      out.notBuyable.push(n > 1 ? `${entry.name} ×${n}` : entry.name)
      return
    }
    out.parts.push({ slug: entry.slug, name: entry.name, qty: n, from: { itemId, mode: 'parts' }, credit: [{ kind, id, count: n }] })
  }
  for (const [id, n] of needs.blueprints) add('bp', id, n, db.recipes[id])
  for (const [id, n] of needs.parts) add('part', id, n, db.parts[id])
  for (const [id, n] of needs.items) {
    const it = db.itemById.get(id)
    if (!it) continue
    if (it.slug) out.parts.push({ slug: it.slug, name: `${it.name} Set`, qty: n, from: { itemId, mode: 'parts' }, credit: [{ kind: 'item', id, count: 1 }] })
    else out.notBuyable.push(it.name)
  }
  return out
}
