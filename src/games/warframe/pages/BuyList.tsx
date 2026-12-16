import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty } from '../../../shared/ui'
import { AddToBuy, searchTradables, useTradables } from '../components/buy'
import { BlockedHint, MarketLink, Plat, PriceSourceNote, useDbCtx, usePrices } from '../components/common'
import { buyTotals, unitPrice } from '../logic/buylist'
import { useWf } from '../store/store'

export function BuyList() {
  const db = useDbCtx()
  const buyList = useWf((s) => s.buyList)
  const { updateBuy, removeBuy, markBought } = useWf.getState()
  const tradables = useTradables()
  const [query, setQuery] = useState('')
  const hits = searchTradables(tradables, query)
  const { prices, blocked } = usePrices(buyList.map((l) => l.slug))
  const totals = buyTotals(buyList, prices)
  const maxRankOf = (slug: string) => tradables.find((t) => t.slug === slug)?.maxRank ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold">Buy list</h1>
        <PriceSourceNote />
      </div>

      <section className="card space-y-2">
        <h2 className="font-semibold">Add an item</h2>
        <input
          placeholder="Search any tradable item: arcane, mod, set, part, relic…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-md"
          aria-label="search tradable items"
        />
        <ul className="space-y-1 text-sm">
          {hits.map((h) => (
            <li key={h.slug} className="flex flex-wrap items-center gap-3" data-testid="buy-hit">
              <span className="min-w-56">{h.name}</span>
              <span className="text-xs text-oro-500">{h.kind}</span>
              <AddToBuy slug={h.slug} name={h.name} maxRank={h.maxRank} />
            </li>
          ))}
        </ul>
        <p className="text-xs text-oro-500">
          Items from your <Link to="/warframe/wishlist">Wishlist</Link> are added there (missing parts or the full set).
        </p>
      </section>

      {blocked && (
        <p className="card">
          <BlockedHint long />
        </p>
      )}

      {!buyList.length ? (
        <Empty>Your buy list is empty.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85">
          <table className="w-full min-w-[800px]" data-testid="buy-table">
            <thead className="bg-oro-800/70">
              <tr>
                <th className="th">Item</th>
                <th className="th">Qty</th>
                <th className="th">Rank</th>
                <th className="th text-right">Lowest sell</th>
                <th className="th text-right">48h avg</th>
                <th className="th text-right">Total (sell)</th>
                <th className="th text-right">Total (48h)</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody>
              {buyList.map((l) => {
                const u = unitPrice(l, prices.get(l.slug))
                const maxRank = maxRankOf(l.slug)
                const forItem = l.from ? db.itemById.get(l.from.itemId) : undefined
                return (
                  <tr key={l.id} className="border-t border-oro-800" data-testid="buy-line">
                    <td className="td">
                      <div>{l.name}</div>
                      {forItem && (
                        <div className="text-xs text-oro-500">
                          for {forItem.name} ({l.from!.mode === 'set' ? 'full set' : 'missing parts'})
                        </div>
                      )}
                    </td>
                    <td className="td">
                      <input
                        type="number"
                        min={1}
                        value={l.qty}
                        onChange={(e) => updateBuy(l.id, { qty: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-16 py-0"
                        aria-label={`quantity ${l.name}`}
                      />
                    </td>
                    <td className="td text-sm">
                      {maxRank > 0 || l.rank ? (
                        <select value={l.rank ?? 'r0'} onChange={(e) => updateBuy(l.id, { rank: e.target.value as 'r0' | 'max' })} className="py-0 text-xs" aria-label={`rank ${l.name}`}>
                          <option value="r0">Unranked</option>
                          <option value="max">Max rank{maxRank ? ` (${maxRank})` : ''}</option>
                        </select>
                      ) : (
                        <span className="text-oro-600">—</span>
                      )}
                    </td>
                    <td className="td text-right">
                      <Plat value={u.sell} />
                    </td>
                    <td className="td text-right">
                      <Plat value={u.avg} />
                    </td>
                    <td className="td text-right font-semibold">
                      <Plat value={u.sell != null ? u.sell * l.qty : null} />
                    </td>
                    <td className="td text-right">
                      <Plat value={u.avg != null ? Math.round(u.avg * l.qty) : null} />
                    </td>
                    <td className="td whitespace-nowrap text-right">
                      <MarketLink slug={l.slug}>↗</MarketLink>{' '}
                      <button
                        className="btn btn-sm"
                        title={l.credit?.length ? 'Bought: adds it to your collection and removes the line' : 'Bought: removes the line'}
                        aria-label={`bought ${l.name}`}
                        onClick={() => markBought(l.id)}
                      >
                        ✓ Bought
                      </button>{' '}
                      <button className="btn btn-sm" aria-label={`remove ${l.name}`} onClick={() => removeBuy(l.id)}>
                        ✕
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-oro-700 font-semibold">
                <td className="td" colSpan={5}>
                  Total
                </td>
                <td className="td text-right" data-testid="total-sell">
                  <Plat value={totals.sell} />
                </td>
                <td className="td text-right" data-testid="total-avg">
                  <Plat value={totals.avg} />
                </td>
                <td className="td" />
              </tr>
            </tfoot>
          </table>
          {(totals.unknownSell > 0 || totals.unknownAvg > 0) && (
            <p className="px-2 py-1 text-xs text-oro-500">
              {totals.unknownSell > 0 && `${totals.unknownSell} line(s) without a sell price. `}
              {totals.unknownAvg > 0 && `${totals.unknownAvg} line(s) without a 48h average.`} Totals leave them out.
            </p>
          )}
        </div>
      )}
      <p className="text-xs text-oro-500">
        Unit prices: lowest online sell and average of trades over 48 hours (warframe.market, PC). For mods and arcanes, the price follows the chosen rank. "Bought"
        adds parts and blueprints to your collection, and a set marks the item as owned.
      </p>
    </div>
  )
}
