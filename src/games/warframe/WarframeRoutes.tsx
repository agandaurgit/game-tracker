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
import { Todo } from './pages/Todo'
import { BuyList } from './pages/BuyList'

const TABS: Array<[string, string]> = [
  ['', 'Dashboard'],
  ['todo', 'To-Do'],
  ['collection', 'Collection'],
  ['wishlist', 'Wishlist'],
  ['buy', 'Buy list'],
  ['resources', 'Resources'],
  ['relics', 'Relics'],
  ['market', 'Market'],
  ['builder', 'Builder'],
]

export default function WarframeRoutes() {
  const { db, error } = useDb()
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16">
      <nav className="-mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-gold-500/30 px-4 py-2">
        {TABS.map(([path, label]) => (
          <NavLink
            key={path}
            end={path === ''}
            to={path ? `/warframe/${path}` : "/warframe"}
            className={({ isActive }) =>
              `whitespace-nowrap px-3 py-1 font-display text-[13px] font-semibold uppercase tracking-[0.14em] hover:no-underline ${isActive ? 'tab-active' : 'text-oro-400 hover:text-void-700'}`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      {error && <div className="card text-red-700">Could not load the Warframe database: {error}</div>}
      {!db && !error && <div className="p-8 text-oro-400">Loading Warframe data…</div>}
      {db && (
        <DbContext.Provider value={db}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="collection" element={<Collection />} />
            <Route path="item/:id" element={<ItemDetail />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="todo" element={<Todo />} />
            <Route path="buy" element={<BuyList />} />
            <Route path="resources" element={<Resources />} />
            <Route path="relics" element={<Relics />} />
            <Route path="market" element={<Market />} />
            <Route path="builder" element={<Builder />} />
            <Route path="builder/:buildId" element={<Builder />} />
          </Routes>
          <p className="mt-10 text-xs text-oro-600">
            Data: WFCD warframe-items {db.version} and warframe-public-export-plus, built {new Date(db.generatedAt).toLocaleDateString()}. Prices:
            warframe.market (PC). Not affiliated with Digital Extremes.
          </p>
        </DbContext.Provider>
      )}
    </div>
  )
}
