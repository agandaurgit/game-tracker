/**
 * Price snapshot published by GitHub Actions (scripts/fetch-prices.ts) on the `prices` branch.
 * Used by default: browsers cannot call warframe.market directly.
 */
export interface PriceSnapshot {
  v: 1
  at: string
  platform: string
  /** Game id (blueprint / part) -> warframe.market slug, from the market catalog */
  ids: Record<string, string>
  /**
   * slug -> [lowest online sell, highest online buy, 48h average, 90 days average, (ranked items:) lowest sell at max rank, 48h average at max rank].
   * For ranked items (mods, arcanes) the first four values are for rank 0.
   */
  p: Record<string, Array<number | null>>
  /** Whole tradable catalog: slug -> [English name, max rank (0 = not ranked), kind] */
  c?: Record<string, [string, number, CatalogKind]>
}

export type CatalogKind = 'arcane' | 'mod' | 'set' | 'part' | 'relic' | 'other'

export interface CatalogEntry {
  slug: string
  name: string
  maxRank: number
  kind: CatalogKind
}

let catalogCache: { snap: PriceSnapshot; list: CatalogEntry[] } | null = null
/** Tradable items of the loaded snapshot, sorted by name (empty before it loads). */
export function catalog(): CatalogEntry[] {
  const snap = loaded
  if (!snap?.c) return []
  if (catalogCache?.snap !== snap) {
    const list = Object.entries(snap.c).map(([slug, [name, maxRank, kind]]) => ({ slug, name, maxRank, kind }))
    list.sort((a, b) => a.name.localeCompare(b.name))
    catalogCache = { snap, list }
  }
  return catalogCache.list
}

export const PRICES_URL: string =
  (import.meta.env?.VITE_PRICES_URL as string | undefined) ||
  'https://raw.githubusercontent.com/agandaurgit/game-tracker/prices/warframe-prices.json'

let pending: Promise<PriceSnapshot | null> | null = null
let loaded: PriceSnapshot | null = null

export function loadSnapshot(timeoutMs = 6000): Promise<PriceSnapshot | null> {
  if (!pending) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    pending = fetch(PRICES_URL, { signal: ctrl.signal, cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<PriceSnapshot>) : null))
      .then((s) => (loaded = s && s.v === 1 ? s : null))
      .catch(() => null)
      .finally(() => clearTimeout(timer))
      .then((s) => {
        if (!s) pending = null // retry on next call
        return s
      })
  }
  return pending
}

/** Snapshot already loaded (synchronous), or null. */
export const currentSnapshot = () => loaded

/** For tests. */
export function setSnapshotForTests(s: PriceSnapshot | null) {
  loaded = s
  pending = Promise.resolve(s)
}
