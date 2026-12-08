import { NavLink, Route, Routes } from 'react-router-dom'
import { useGiDb } from './data/db'
import { GiDbContext } from './components/common'
import { Dashboard } from './pages/Dashboard'
import { Characters } from './pages/Characters'
import { CharacterDetail } from './pages/CharacterDetail'
import { Inventory } from './pages/Inventory'
import { Todo } from './pages/Todo'
import { Calendar } from './pages/Calendar'
import { Resin } from './pages/Resin'

const TABS: Array<[string, string]> = [
  ['', 'Dashboard'],
  ['characters', 'Characters'],
  ['todo', 'To-Do'],
  ['calendar', 'Calendar'],
  ['resin', 'Resin'],
  ['inventory', 'Inventory'],
]

export default function GenshinRoutes() {
  const { db, error } = useGiDb()
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16">
      <nav className="-mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-gold-500/30 px-4 py-2">
        {TABS.map(([path, label]) => (
          <NavLink
            key={path}
            end={path === ''}
            to={path ? `/genshin/${path}` : '/genshin'}
            className={({ isActive }) =>
              `whitespace-nowrap px-3 py-1 font-display text-[13px] font-semibold uppercase tracking-[0.14em] hover:no-underline ${isActive ? 'tab-active' : 'text-oro-400 hover:text-void-700'}`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      {error && <div className="card text-red-700">Could not load the Genshin database: {error}</div>}
      {!db && !error && <div className="p-8 text-oro-400">Loading Genshin data…</div>}
      {db && (
        <GiDbContext.Provider value={db}>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="characters" element={<Characters />} />
            <Route path="character/:id" element={<CharacterDetail />} />
            <Route path="todo" element={<Todo />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="resin" element={<Resin />} />
            <Route path="inventory" element={<Inventory />} />
          </Routes>
          <p className="mt-10 text-xs text-oro-600">
            Data: genshin-db, game version {db.version}, built {new Date(db.generatedAt).toLocaleDateString()}. Not affiliated with HoYoverse.
          </p>
        </GiDbContext.Provider>
      )}
    </div>
  )
}
