import { NavLink, Route, Routes } from 'react-router-dom'
import { useDb } from './data/db'
import { DbContext } from './components/common'
import { Dashboard } from './pages/Dashboard'
import { Collection } from './pages/Collection'
import { ItemDetail } from './pages/ItemDetail'
import { Wishlist } from './pages/Wishlist'
import { Resources } from './pages/Resources'
import { Relics } from './pages/Relics'
import { Market } from './pages/Market'
import { Builder } from './pages/Builder'

const TABS: Array<[string, string]> = [
  ['', 'Dashboard'],
  ['collection', 'Collection'],
  ['wishlist', 'Wishlist'],
  ['resources', 'Resources'],
  ['relics', 'Relics'],
  ['market', 'Market'],
  ['builder', 'Builder'],
]

export default function WarframeRoutes() {
  const { db, error } = useDb()
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16">
      <nav className="-mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-zinc-800 px-4 py-2">
        {TABS.map(([path, label]) => (
          <NavLink
            key={path}
            end={path === ''}
            to={`/warframe/${path}`}
            className={({ isActive }) =>
              `whitespace-nowrap rounded px-3 py-1 text-sm hover:no-underline ${isActive ? 'bg-zinc-800 text-amber-300' : 'text-zinc-400 hover:text-zinc-100'}`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      {error && <div className="card text-red-300">Could not load the Warframe database: {error}</div>}
      {!db && !error && <div className="p-8 text-zinc-400">Loading Warframe data…</div>}
      {db && (
        <DbContext.Provider value={db}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="collection" element={<Collection />} />
            <Route path="item/:id" element={<ItemDetail />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="resources" element={<Resources />} />
            <Route path="relics" element={<Relics />} />
            <Route path="market" element={<Market />} />
            <Route path="builder" element={<Builder />} />
            <Route path="builder/:buildId" element={<Builder />} />
          </Routes>
          <p className="mt-10 text-xs text-zinc-600">
            Data: WFCD warframe-items {db.version} and warframe-public-export-plus, built {new Date(db.generatedAt).toLocaleDateString()}. Prices:
            warframe.market (PC). Not affiliated with Digital Extremes.
          </p>
        </DbContext.Provider>
      )}
    </div>
  )
}
