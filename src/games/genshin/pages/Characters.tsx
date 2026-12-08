import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ELEMENTS, WEAPON_TYPES } from '../data/types'
import { charPath, ElementBadge, GiIcon, StatusBadge, StatusSelect, useGiDbCtx } from '../components/common'
import { charOf, type CharStatus } from '../store/types'
import { useGi } from '../store/store'

type OwnedFilter = 'all' | 'owned' | 'missing' | 'planned'

export function Characters() {
  const db = useGiDbCtx()
  const store = useGi()
  const [q, setQ] = useState('')
  const [element, setElement] = useState('')
  const [weapon, setWeapon] = useState('')
  const [rarity, setRarity] = useState(0)
  const [owned, setOwned] = useState<OwnedFilter>('all')

  const list = useMemo(
    () =>
      db.chars.filter((c) => {
        const s = charOf(store, c.id)
        if (q && !c.name.toLowerCase().includes(q.toLowerCase())) return false
        if (element && c.element !== element) return false
        if (weapon && c.weapon !== weapon) return false
        if (rarity && c.rarity !== rarity) return false
        if (owned === 'owned' && !s.owned) return false
        if (owned === 'missing' && s.owned) return false
        if (owned === 'planned' && s.status === 'none') return false
        return true
      }),
    [db, store, q, element, weapon, rarity, owned],
  )
  const ownedCount = db.chars.filter((c) => charOf(store, c.id).owned).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold">Characters</h1>
        <span className="text-sm text-oro-400">
          {ownedCount} / {db.chars.length} owned
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="w-44" />
        <select value={element} onChange={(e) => setElement(e.target.value)} aria-label="element">
          <option value="">All elements</option>
          {ELEMENTS.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </select>
        <select value={weapon} onChange={(e) => setWeapon(e.target.value)} aria-label="weapon type">
          <option value="">All weapons</option>
          {WEAPON_TYPES.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
        <select value={rarity} onChange={(e) => setRarity(Number(e.target.value))} aria-label="rarity">
          <option value={0}>All rarities</option>
          <option value={5}>5★</option>
          <option value={4}>4★</option>
        </select>
        <select value={owned} onChange={(e) => setOwned(e.target.value as OwnedFilter)} aria-label="owned filter">
          <option value="all">All</option>
          <option value="owned">Owned</option>
          <option value="missing">Not owned</option>
          <option value="planned">Tracked or interested</option>
        </select>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((c) => {
          const s = charOf(store, c.id)
          return (
            <div key={c.id} data-testid={`char-${c.id}`} className={`card flex gap-3 p-2 ${s.owned ? '' : 'opacity-75'}`}>
              <Link to={charPath(c.id)} className="shrink-0">
                <GiIcon src={c.icon} rarity={c.rarity} size={56} />
              </Link>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <Link to={charPath(c.id)} className="truncate font-semibold text-oro-100">
                    {c.name}
                  </Link>
                  <ElementBadge element={c.element} />
                  <StatusBadge status={s.status} />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="inline-flex items-center gap-1">
                    <input type="checkbox" checked={s.owned} onChange={(e) => store.setChar(c.id, { owned: e.target.checked })} aria-label={`${c.name} owned`} />
                    Owned
                  </label>
                  {s.owned && (
                    <>
                      <label className="inline-flex items-center gap-1">
                        Lv
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={s.level}
                          onChange={(e) => store.setChar(c.id, { level: Math.max(1, Math.min(90, Number(e.target.value) || 1)) })}
                          className="w-14 py-0 text-xs"
                          aria-label={`${c.name} level`}
                        />
                      </label>
                      <label className="inline-flex items-center gap-1">
                        C
                        <select value={s.cons} onChange={(e) => store.setChar(c.id, { cons: Number(e.target.value) })} className="py-0 text-xs" aria-label={`${c.name} constellations`}>
                          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  <StatusSelect value={s.status} onChange={(status: CharStatus) => store.setChar(c.id, { status })} label={`${c.name} status`} />
                </div>
                <div className="text-[11px] text-oro-500">
                  {c.rarity}★ {c.weapon}
                  {s.owned && ` · talents ${s.talents.join('/')}`}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
