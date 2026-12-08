import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, ProgressBar } from '../../../shared/ui'
import { ItemLink, useDbCtx } from '../components/common'
import { CATEGORIES, type Category } from '../data/types'
import { useWf } from '../store/store'

type Status = 'all' | 'owned' | 'notOwned' | 'mastered' | 'notMastered' | 'fav' | 'wish'
type Kind = 'all' | 'prime' | 'nonPrime' | 'vaulted'

export function Collection() {
  const db = useDbCtx()
  const [params, setParams] = useSearchParams()
  const cat = (params.get('cat') ?? 'Warframes') as Category | 'All'
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const [kind, setKind] = useState<Kind>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const states = useWf((s) => s.items)
  const wishlist = useWf((s) => s.wishlist)
  const setItem = useWf((s) => s.setItem)
  const setItems = useWf((s) => s.setItems)
  const addWish = useWf((s) => s.addWish)
  const removeWish = useWf((s) => s.removeWish)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return db.items.filter((i) => {
      if (cat !== 'All' && i.cat !== cat) return false
      if (q && !i.name.toLowerCase().includes(q) && !i.type.toLowerCase().includes(q)) return false
      const s = states[i.id] ?? {}
      switch (status) {
        case 'owned':
          if (!s.owned) return false
          break
        case 'notOwned':
          if (s.owned) return false
          break
        case 'mastered':
          if (!s.mastered) return false
          break
        case 'notMastered':
          if (s.mastered) return false
          break
        case 'fav':
          if (!s.fav) return false
          break
        case 'wish':
          if (!wishlist.includes(i.id)) return false
      }
      if (kind === 'prime' && !i.prime) return false
      if (kind === 'nonPrime' && i.prime) return false
      if (kind === 'vaulted' && !i.vaulted) return false
      return true
    })
  }, [db.items, cat, search, status, kind, states, wishlist])

  const counts = useMemo(() => {
    const scope = cat === 'All' ? db.items : db.items.filter((i) => i.cat === cat)
    return {
      total: scope.length,
      owned: scope.filter((i) => states[i.id]?.owned).length,
      mastered: scope.filter((i) => states[i.id]?.mastered).length,
    }
  }, [db.items, cat, states])

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const bulk = (patch: Parameters<typeof setItems>[1]) => {
    setItems([...selected], patch)
    setSelected(new Set())
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1">
        {(['All', ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            className={`btn btn-sm ${c === cat ? 'btn-primary' : ''}`}
            onClick={() => {
              setParams({ cat: c })
              setSelected(new Set())
            }}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ProgressBar label="Owned" value={counts.owned} max={counts.total} />
        <ProgressBar label="Mastered" value={counts.mastered} max={counts.total} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input placeholder="Search name or type…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
        <select value={status} onChange={(e) => setStatus(e.target.value as Status)} aria-label="Status filter">
          <option value="all">All statuses</option>
          <option value="owned">Owned</option>
          <option value="notOwned">Not owned</option>
          <option value="mastered">Mastered</option>
          <option value="notMastered">Not mastered</option>
          <option value="fav">Favorites</option>
          <option value="wish">In wishlist</option>
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} aria-label="Kind filter">
          <option value="all">Prime and normal</option>
          <option value="prime">Prime only</option>
          <option value="nonPrime">Non-prime only</option>
          <option value="vaulted">Vaulted primes</option>
        </select>
        <span className="text-sm text-zinc-500">{rows.length} items</span>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-12 z-10 flex flex-wrap items-center gap-2 rounded border border-amber-600 bg-zinc-900 p-2 text-sm">
          <span>{selected.size} selected:</span>
          <button className="btn btn-sm" onClick={() => bulk({ owned: true })}>
            Mark owned
          </button>
          <button className="btn btn-sm" onClick={() => bulk({ owned: true, mastered: true })}>
            Mark owned + mastered
          </button>
          <button className="btn btn-sm" onClick={() => bulk({ mastered: true })}>
            Mark mastered (sold)
          </button>
          <button className="btn btn-sm" onClick={() => bulk({ owned: false })}>
            Mark not owned
          </button>
          <button className="btn btn-sm" onClick={() => bulk({ mastered: false })}>
            Mark not mastered
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              selected.forEach((id) => addWish(id))
              setSelected(new Set())
            }}
          >
            Add to wishlist
          </button>
          <button className="btn btn-sm" onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded border border-zinc-800">
        <table className="w-full sm:min-w-[640px]">
          <thead className="bg-zinc-900">
            <tr>
              <th className="th w-8">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
              </th>
              <th className="th">Name</th>
              <th className="th hidden sm:table-cell">Type</th>
              <th className="th hidden text-center sm:table-cell">MR</th>
              <th className="th text-center">Own</th>
              <th className="th text-center">Mast.</th>
              <th className="th text-center">Fav</th>
              <th className="th text-center">Wish</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => {
              const s = states[i.id] ?? {}
              const wished = wishlist.includes(i.id)
              return (
                <tr key={i.id} className="border-t border-zinc-800 hover:bg-zinc-900/60" data-testid="item-row">
                  <td className="td">
                    <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} aria-label={`Select ${i.name}`} />
                  </td>
                  <td className="td">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <ItemLink item={i} />
                      {i.prime && <Badge tone="amber">Prime</Badge>}
                      {i.vaulted && <Badge tone="violet">Vaulted</Badge>}
                      {s.subsumed && <Badge tone="green">Helminth</Badge>}
                      {i.rank === 40 && <Badge tone="blue">R40</Badge>}
                    </span>
                  </td>
                  <td className="td hidden text-zinc-400 sm:table-cell">{i.type}</td>
                  <td className="td hidden text-center text-zinc-400 sm:table-cell">{i.mr}</td>
                  <td className="td text-center">
                    <input type="checkbox" checked={!!s.owned} onChange={(e) => setItem(i.id, { owned: e.target.checked })} aria-label={`${i.name} owned`} />
                  </td>
                  <td className="td text-center">
                    <input
                      type="checkbox"
                      checked={!!s.mastered}
                      onChange={(e) => setItem(i.id, { mastered: e.target.checked })}
                      aria-label={`${i.name} mastered`}
                    />
                  </td>
                  <td className="td text-center">
                    <button className={s.fav ? 'text-amber-400' : 'text-zinc-600'} onClick={() => setItem(i.id, { fav: !s.fav })} aria-label={`${i.name} favorite`}>
                      ★
                    </button>
                  </td>
                  <td className="td text-center">
                    <button
                      className={wished ? 'text-amber-400' : 'text-zinc-600'}
                      onClick={() => (wished ? removeWish(i.id) : addWish(i.id))}
                      aria-label={`${i.name} wishlist`}
                      title={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                    >
                      {wished ? '♥' : '♡'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
