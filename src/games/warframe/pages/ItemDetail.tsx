import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Stepper, formatDuration } from '../../../shared/ui'
import { ItemIcon, MarketLink, Pol, PriceCell, itemPath, useDbCtx, PriceSourceNote, useLivePrices } from '../components/common'
import type { Db } from '../data/db'
import { computeNeeds } from '../logic/crafting'
import { REFINEMENTS, relicKey } from '../logic/relics'
import { useWf, wfSnapshot } from '../store/store'

export function ItemDetail() {
  const db = useDbCtx()
  const { id = '' } = useParams()
  const item = db.itemById.get(decodeURIComponent(id))
  const store = useWf()
  const live = useLivePrices()
  const [prices, setPrices] = useState(!live)

  const needs = useMemo(
    () => (item ? computeNeeds(db, wfSnapshot(store), [item.id]).perItem[0] : null),
    [db, item, store.bps, store.parts, store.items, store.resources],
  )

  if (!item) return <div className="card">Item not found.</div>
  const s = store.items[item.id] ?? {}
  const recipe = item.bp ? db.recipes[item.bp] : undefined
  const wished = store.wishlist.includes(item.id)

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-start gap-4">
        <ItemIcon item={item} size={96} />
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
            {item.name}
            {item.prime && <Badge tone="amber">Prime</Badge>}
            {item.vaulted && <Badge tone="violet">Vaulted</Badge>}
          </h1>
          <div className="text-sm text-oro-400">
            {item.cat} · {item.type} · MR {item.mr} · rank {item.rank} · {item.xp.toLocaleString()} mastery XP
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            <span className="text-oro-400">Polarities:</span>
            {item.aura && <Pol p={item.aura} title={`Aura: ${item.aura}`} />}
            {item.stance && <Pol p={item.stance} title={`Stance: ${item.stance}`} />}
            {item.exilus && <Pol p={item.exilus} title={`Exilus: ${item.exilus}`} />}
            {(item.pol ?? []).map((p, i) => (
              <Pol key={i} p={p} />
            ))}
            {!item.pol?.length && !item.aura && !item.stance && <span className="text-oro-500">none</span>}
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            {item.wiki && (
              <a href={item.wiki} target="_blank" rel="noreferrer">
                Wiki ↗
              </a>
            )}
            {item.slug && (
              <span className="inline-flex items-center gap-1">
                Set: <PriceCell slug={item.slug} enabled={prices} showStats />
              </span>
            )}
          </div>
        </div>
        <div className="grid w-full gap-2 text-sm sm:w-auto">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!s.owned} onChange={(e) => store.setItem(item.id, { owned: e.target.checked })} /> Owned
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!s.mastered} onChange={(e) => store.setItem(item.id, { mastered: e.target.checked })} /> Mastered
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!s.fav} onChange={(e) => store.setItem(item.id, { fav: e.target.checked })} /> Favorite
          </label>
          {item.cat === 'Warframes' && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!!s.subsumed} onChange={(e) => store.setItem(item.id, { subsumed: e.target.checked })} /> Subsumed (Helminth)
            </label>
          )}
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!s.potato} onChange={(e) => store.setItem(item.id, { potato: e.target.checked })} />
            {item.cat === 'Warframes' || item.cat === 'Companions' || item.cat === 'Archwing' || item.cat === 'Necramechs' ? 'Orokin Reactor' : 'Orokin Catalyst'}
          </label>
          <span className="flex items-center gap-2">
            Formas <Stepper value={s.formas ?? 0} onChange={(v) => store.setItem(item.id, { formas: v })} label="formas" />
          </span>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-sm" onClick={() => (wished ? store.removeWish(item.id) : store.addWish(item.id))}>
              {wished ? '♥ In wishlist' : '♡ Add to wishlist'}
            </button>
            <Link className="btn btn-sm hover:no-underline" to={`/warframe/builder?item=${encodeURIComponent(item.id)}`}>
              🛠 Plan a build
            </Link>
          </div>
        </div>
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Crafting</h2>
          {live ? (
            <button className="btn btn-sm" onClick={() => setPrices(true)} disabled={prices}>
            {prices ? 'Prices loaded' : 'Load market prices'}
          </button>
          ) : (
            <PriceSourceNote />
          )}
        </div>
        {!recipe && (
          <p className="text-sm text-oro-400">
            No blueprint for this item (obtained from a quest, a Lich/Sister, a vendor, breeding…). See the wiki for how to get it.
          </p>
        )}
        {recipe && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr>
                  <th className="th">Component</th>
                  <th className="th">Blueprint owned</th>
                  <th className="th">Built / owned</th>
                  <th className="th">Price</th>
                  <th className="th">Ducats</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-oro-800">
                  <td className="td">
                    {recipe.name}
                    <RelicList db={db} id={item.bp!} />
                  </td>
                  <td className="td">
                    <Stepper value={store.bps[item.bp!] ?? 0} onChange={(v) => store.setBp(item.bp!, v)} label={recipe.name} />
                  </td>
                  <td className="td text-xs text-oro-500">
                    {formatDuration(recipe.time)} · {recipe.credits.toLocaleString()} cr
                  </td>
                  <td className="td">{recipe.slug ? <PriceCell slug={recipe.slug} enabled={prices} /> : <span className="text-xs text-oro-600">—</span>}</td>
                  <td className="td text-oro-400">{recipe.ducats ?? ''}</td>
                </tr>
                {recipe.ing.map(([ing, count], idx) => (
                  <IngredientRow key={`${ing}-${idx}`} db={db} id={ing} count={count} prices={prices} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {needs && recipe && !s.owned && (
        <div className="card space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            Still needed {needs.readyToBuild && <Badge tone="green">Ready to build</Badge>}
          </h2>
          <NeedsView db={db} needs={needs} resources={store.resources} />
        </div>
      )}
    </div>
  )
}

function IngredientRow({ db, id, count, prices }: { db: Db; id: string; count: number; prices: boolean }) {
  const store = useWf()
  const subItem = db.itemById.get(id)
  if (subItem) {
    const owned = !!store.items[id]?.owned
    return (
      <tr className="border-t border-oro-800">
        <td className="td">
          <Link to={itemPath(id)}>{subItem.name}</Link> ×{count}
        </td>
        <td className="td" colSpan={2}>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={owned} onChange={(e) => store.setItem(id, { owned: e.target.checked })} /> owned
          </label>
        </td>
        <td className="td">{subItem.slug && <PriceCell slug={subItem.slug} enabled={prices} />}</td>
        <td className="td" />
      </tr>
    )
  }
  const part = db.parts[id]
  if (part) {
    const sub = part.bp ? db.recipes[part.bp] : undefined
    return (
      <tr className="border-t border-oro-800 align-top">
        <td className="td">
          <div>
            {part.name} {count > 1 && `×${count}`}
          </div>
          <RelicList db={db} id={part.bp ?? id} />
          {sub && (
            <div className="text-xs text-oro-500">
              {sub.ing.map(([r, c]) => `${(db.resources[r] ?? db.parts[r])?.name ?? r} ×${c.toLocaleString()}`).join(', ')}
            </div>
          )}
        </td>
        <td className="td">
          {part.bp ? (
            <Stepper value={store.bps[part.bp] ?? 0} onChange={(v) => store.setBp(part.bp!, v)} label={`${part.name} blueprint`} />
          ) : (
            <span className="text-xs text-oro-600">—</span>
          )}
        </td>
        <td className="td">
          <Stepper value={store.parts[id] ?? 0} onChange={(v) => store.setPart(id, v)} label={`${part.name} built`} />
        </td>
        <td className="td">{part.slug ? <PriceCell slug={part.slug} enabled={prices} /> : <span className="text-xs text-oro-600">—</span>}</td>
        <td className="td text-oro-400">{part.ducats ?? ''}</td>
      </tr>
    )
  }
  const res = db.resources[id]
  const have = store.resources[id] ?? 0
  return (
    <tr className="border-t border-oro-800">
      <td className="td">
        {res?.name ?? id} ×{count.toLocaleString()}
      </td>
      <td className="td text-xs text-oro-500">resource</td>
      <td className="td">
        <span className="inline-flex items-center gap-2 text-sm">
          stock:
          <input
            type="number"
            min={0}
            className="w-24"
            value={have}
            onChange={(e) => store.setResource(id, Math.max(0, Number(e.target.value) || 0))}
            aria-label={`${res?.name ?? id} stock`}
          />
          {have >= count ? <span className="text-emerald-700">✓</span> : <span className="text-red-700">−{(count - have).toLocaleString()}</span>}
        </span>
      </td>
      <td className="td" />
      <td className="td" />
    </tr>
  )
}

export function RelicList({ db, id }: { db: Db; id: string }) {
  const relics = db.recipes[id]?.relics ?? db.parts[id]?.relics
  const owned = useWf((s) => s.relics)
  if (!relics?.length) return null
  const sorted = [...relics].sort((a, b) => Number(db.relics[a[0]]?.vaulted) - Number(db.relics[b[0]]?.vaulted))
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {sorted.map(([name, rarity]) => {
        const r = db.relics[name]
        const have = REFINEMENTS.reduce((a, ref) => a + (owned[relicKey(name, ref)] ?? 0), 0)
        return (
          <span
            key={name}
            className={`rounded px-1.5 py-0.5 text-[11px] ${r?.vaulted ? 'bg-oro-800 text-oro-500' : 'bg-emerald-100 text-emerald-700'}`}
            title={`${rarity}${r?.vaulted ? ' · vaulted' : ' · farmable'}${have ? ` · you own ${have}` : ''}`}
          >
            {name} <span className="opacity-70">{rarity[0]}</span>
            {have > 0 && <b className="ml-1 text-gold-700">×{have}</b>}
          </span>
        )
      })}
    </div>
  )
}

export function NeedsView({
  db,
  needs,
  resources,
}: {
  db: Db
  needs: ReturnType<typeof computeNeeds>['perItem'][number]
  resources: Record<string, number>
}) {
  const nameOf = (id: string) => db.recipes[id]?.name ?? db.parts[id]?.name ?? db.itemById.get(id)?.name ?? db.resources[id]?.name ?? id
  if (needs.notCraftable) return <p className="text-sm text-oro-400">Not craftable from a blueprint.</p>
  return (
    <div className="grid gap-4 text-sm md:grid-cols-3">
      <div>
        <h3 className="mb-1 font-medium text-oro-300">To obtain</h3>
        {needs.blueprints.size + needs.parts.size + needs.items.size === 0 && <p className="text-emerald-700">Nothing — all parts owned.</p>}
        <ul className="space-y-0.5">
          {[...needs.blueprints].map(([id, n]) => (
            <li key={id}>
              {nameOf(id)} {n > 1 && `×${n}`} <MarketLink slug={db.recipes[id]?.slug} />
            </li>
          ))}
          {[...needs.parts].map(([id, n]) => (
            <li key={id}>
              {nameOf(id)} {n > 1 && `×${n}`} <MarketLink slug={db.parts[id]?.slug} />
            </li>
          ))}
          {[...needs.items].map(([id, n]) => (
            <li key={id}>
              <Link to={itemPath(id)}>{nameOf(id)}</Link> {n > 1 && `×${n}`}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-1 font-medium text-oro-300">Resources</h3>
        <ul className="space-y-0.5">
          {[...needs.resources].map(([id, n]) => {
            const have = resources[id] ?? 0
            return (
              <li key={id} className="flex justify-between gap-2">
                <span>{nameOf(id)}</span>
                <span className={have >= n ? 'text-emerald-700' : 'text-red-700'}>
                  {have.toLocaleString()} / {n.toLocaleString()}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <div>
        <h3 className="mb-1 font-medium text-oro-300">Cost</h3>
        <div>{needs.credits.toLocaleString()} credits</div>
        <div>~{formatDuration(needs.time)} of foundry time</div>
      </div>
    </div>
  )
}
