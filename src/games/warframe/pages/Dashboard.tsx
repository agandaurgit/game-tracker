import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Badge, ProgressBar, Stat } from '../../../shared/ui'
import { ItemLink, Plat, useDbCtx, usePrices } from '../components/common'
import { CHECKLIST } from '../data/checklist'
import { buyTotals } from '../logic/buylist'
import { isDone, useNow } from './Todo'
import { CATEGORIES } from '../data/types'
import { computeNeeds } from '../logic/crafting'
import { masteryForRank, masteryStats, rankForMastery, rankLabel } from '../logic/mastery'
import { useWf, wfSnapshot } from '../store/store'
import { useResurgence } from './Wishlist'

export function Dashboard() {
  const db = useDbCtx()
  const store = useWf()
  const resurgence = useResurgence()
  const stats = useMemo(() => masteryStats(db.items, store.items), [db.items, store.items])
  const owned = db.items.filter((i) => store.items[i.id]?.owned).length
  const rank = rankForMastery(stats.done)

  // Owned but not mastered: free mastery.
  const toLevel = db.items.filter((i) => store.items[i.id]?.owned && !store.items[i.id]?.mastered).sort((a, b) => b.xp - a.xp)

  // Not owned, not mastered and craftable now / missing only resources.
  const craft = useMemo(() => {
    const targets = db.items.filter((i) => i.bp && !store.items[i.id]?.owned && !store.items[i.id]?.mastered).map((i) => i.id)
    const s = wfSnapshot(store)
    return targets
      .map((id) => computeNeeds(db, s, [id]).perItem[0])
      .filter((n) => n.blueprints.size === 0 && n.parts.size === 0 && n.items.size === 0)
  }, [db, store.items, store.bps, store.parts, store.resources])

  const now = useNow(60_000)
  const pending = (reset: 'daily' | 'weekly') =>
    CHECKLIST.filter((t) => t.reset === reset && !store.checklist.hidden.includes(t.id) && !isDone(store.checklist.done, t, now)).length
  const { prices: buyPrices } = usePrices(store.buyList.map((l) => l.slug))
  const buy = buyTotals(store.buyList, buyPrices)

  const resurgenceItems = db.items.filter((i) => i.prime && resurgence.some((r) => r.startsWith(i.name)) && !store.items[i.id]?.mastered)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Items owned" value={`${owned} / ${db.items.length}`} />
        <Stat label="Items mastered" value={`${db.items.filter((i) => store.items[i.id]?.mastered).length} / ${db.items.length}`} />
        <Stat
          label="Mastery from items"
          value={stats.done.toLocaleString()}
          hint={`${(stats.total - stats.done).toLocaleString()} XP still available`}
        />
        <Stat
          label="Equivalent rank (items only)"
          value={rankLabel(rank)}
          hint={`${(masteryForRank(rank + 1) - stats.done).toLocaleString()} XP to next rank · star chart, intrinsics and other sources not counted`}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Link to="/warframe/todo" className="block hover:no-underline">
          <Stat label="Dailies left" value={pending('daily')} hint="To-Do · resets at 00:00 UTC" />
        </Link>
        <Link to="/warframe/todo" className="block hover:no-underline">
          <Stat label="Weeklies left" value={pending('weekly')} hint="To-Do · resets Monday 00:00 UTC" />
        </Link>
        <Link to="/warframe/buy" className="block hover:no-underline">
          <Stat
            label="Buy list"
            value={<Plat value={store.buyList.length ? buy.sell : null} />}
            hint={`${store.buyList.length} line(s)${buy.unknownSell ? ` · ${buy.unknownSell} price(s) unknown` : ''}`}
          />
        </Link>
      </div>

      <section className="card space-y-3">
        <h2 className="font-semibold">Mastery by category</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {CATEGORIES.map((c) => {
            const s = stats.byCat.get(c)
            if (!s) return null
            return (
              <Link key={c} to={`/warframe/collection?cat=${encodeURIComponent(c)}`} className="block text-oro-200 hover:no-underline">
                <ProgressBar label={`${c} — ${s.mastered}/${s.count} items`} value={s.done} max={s.total} />
              </Link>
            )
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card space-y-2">
          <h2 className="font-semibold">Owned, not mastered ({toLevel.length})</h2>
          <p className="text-xs text-oro-500">Free mastery: just level them up.</p>
          <ul className="space-y-1 text-sm">
            {toLevel.slice(0, 15).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2">
                <ItemLink item={i} /> <span className="text-xs text-oro-500">{i.xp} XP</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card space-y-2">
          <h2 className="font-semibold">All parts in hand ({craft.length})</h2>
          <p className="text-xs text-oro-500">Not owned yet and every blueprint/part is owned.</p>
          <ul className="space-y-1 text-sm">
            {craft.slice(0, 15).map((n) => (
              <li key={n.id} className="flex items-center justify-between gap-2">
                <ItemLink item={db.itemById.get(n.id)!} />
                {n.readyToBuild ? <Badge tone="green">Ready</Badge> : <Badge tone="red">Resources</Badge>}
              </li>
            ))}
          </ul>
        </section>
        <section className="card space-y-2">
          <h2 className="font-semibold">Wishlist</h2>
          <ul className="space-y-1 text-sm">
            {store.wishlist.slice(0, 8).map((id) => {
              const i = db.itemById.get(id)
              return i ? (
                <li key={id}>
                  <ItemLink item={i} />
                </li>
              ) : null
            })}
          </ul>
          <Link to="/warframe/wishlist" className="text-xs">
            Open wishlist →
          </Link>
          {resurgenceItems.length > 0 && (
            <>
              <h2 className="pt-3 font-semibold">In Prime Resurgence now</h2>
              <ul className="space-y-1 text-sm">
                {resurgenceItems.map((i) => (
                  <li key={i.id}>
                    <ItemLink item={i} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
