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
  /** slug -> [lowest online sell, highest online buy, 48h average, 90 days average] */
  p: Record<string, [number | null, number | null, number | null, number | null]>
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
