import { Suspense } from 'react'
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import { GAMES } from './games'
import { SettingsPage } from './SettingsPage'

export function App() {
  return (
    <HashRouter>
      <div className="min-h-screen">
        <header className="sticky top-0 z-20 bg-oro-900/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:gap-4">
            <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-[0.18em] text-oro-100 hover:text-oro-100 hover:no-underline">
              <span className="inline-block h-3 w-3 rotate-45 border border-gold-600 bg-gradient-to-br from-gold-300 to-gold-600 shadow-[0_0_6px_rgb(95_227_240/0.8)]" />
              <span className="hidden sm:inline">Game Tracker</span>
            </Link>
            <nav className="flex min-w-0 gap-1 overflow-x-auto">
              {GAMES.map((g) => (
                <NavLink
                  key={g.id}
                  to={`/${g.id}`}
                  className={({ isActive }) =>
                    `rounded-sm border px-3 py-1 font-display text-sm font-semibold uppercase tracking-widest hover:no-underline ${isActive ? 'border-gold-600 bg-gradient-to-b from-gold-300 to-gold-500 text-oro-50 shadow-[0_0_10px_rgb(95_227_240/0.5)]' : 'border-transparent text-oro-300 hover:border-gold-500/60 hover:text-void-700'}`
                  }
                >
                  {g.name}
                </NavLink>
              ))}
            </nav>
            <NavLink to="/settings" className="ml-auto shrink-0 font-display text-sm uppercase tracking-widest text-oro-400 hover:text-void-700" aria-label="Settings">
              ⚙<span className="hidden sm:inline"> Settings</span>
            </NavLink>
          </div>
          <div className="oro-rule" />
        </header>
        <Suspense fallback={<div className="p-8 text-oro-400">Loading…</div>}>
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
          <Link key={g.id} to={`/${g.id}`} className="card block transition hover:no-underline hover:shadow-[0_0_14px_rgb(95_227_240/0.45)]">
            <div className="font-display text-lg font-semibold uppercase tracking-widest text-oro-100">{g.name}</div>
            <div className="text-sm text-oro-400">{g.tagline}</div>
          </Link>
        ))}
        <div className="card border-dashed text-sm text-oro-500">More games coming…</div>
      </div>
      <p className="mt-6 text-xs text-oro-500">
        Your data is stored in this browser only. Use Settings → Export to back it up or move it to another device.
      </p>
    </main>
  )
}
