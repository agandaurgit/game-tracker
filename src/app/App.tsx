import { Suspense } from 'react'
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import { GAMES } from './games'
import { SettingsPage } from './SettingsPage'

export function App() {
  return (
    <HashRouter>
      <div className="min-h-screen">
        <header className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2">
            <Link to="/" className="font-bold text-zinc-100 hover:no-underline">
              🎮 Game Tracker
            </Link>
            <nav className="flex gap-1">
              {GAMES.map((g) => (
                <NavLink
                  key={g.id}
                  to={`/${g.id}`}
                  className={({ isActive }) =>
                    `rounded px-2 py-1 text-sm hover:no-underline ${isActive ? 'bg-amber-500 text-black' : 'text-zinc-300 hover:bg-zinc-800'}`
                  }
                >
                  {g.name}
                </NavLink>
              ))}
            </nav>
            <NavLink to="/settings" className="ml-auto text-sm text-zinc-400">
              ⚙ Settings
            </NavLink>
          </div>
        </header>
        <Suspense fallback={<div className="p-8 text-zinc-400">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/settings" element={<SettingsPage />} />
            {GAMES.map((g) => (
              <Route key={g.id} path={`/${g.id}/*`} element={<g.Routes />} />
            ))}
            <Route path="*" element={<div className="p-8">Page not found.</div>} />
          </Routes>
        </Suspense>
      </div>
    </HashRouter>
  )
}

function Home() {
  return (
    <main className="mx-auto max-w-7xl p-4">
      <h1 className="mb-4 text-2xl font-semibold">Your trackers</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((g) => (
          <Link key={g.id} to={`/${g.id}`} className="card block hover:border-amber-500 hover:no-underline">
            <div className="text-lg font-semibold text-zinc-100">{g.name}</div>
            <div className="text-sm text-zinc-400">{g.tagline}</div>
          </Link>
        ))}
        <div className="card border-dashed text-sm text-zinc-500">More games coming…</div>
      </div>
      <p className="mt-6 text-xs text-zinc-500">
        Your data is stored in this browser only. Use Settings → Export to back it up or move it to another device.
      </p>
    </main>
  )
}
