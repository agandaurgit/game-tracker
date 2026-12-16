/**
 * warframe.market client.
 * - v2 "top orders" endpoint for live prices (online sellers / buyers).
 * - v1 statistics endpoint for 48h / 90 days averages.
 * Calls go directly to the API, or through a proxy (Cloudflare Worker) when one is configured.
 * Requests are queued (~3 per second, the API limit) and cached in localStorage.
 */
import { STORAGE_PREFIX } from '../../../shared/storage'
import { currentSnapshot, loadSnapshot } from './snapshot'

export const MARKET_API = 'https://api.warframe.market'
/** Proxy set at build time (repository variable WFM_PROXY_URL). The URL saved in Settings wins. */
export const DEFAULT_PROXY: string = (import.meta.env?.VITE_WFM_PROXY as string | undefined) ?? ''
export const effectiveProxy = (saved: string) => saved || DEFAULT_PROXY
/** True when the error means the browser could not reach the API at all (usually CORS). */
export const isBlockedError = (e: unknown) => e instanceof MarketError && e.kind === 'network'
const CACHE_KEY = `${STORAGE_PREFIX}cache:wfm`
const PRICE_TTL = 15 * 60 * 1000
const STATS_TTL = 24 * 60 * 60 * 1000
const MIN_INTERVAL = 350

export interface TopPrice {
  /** Lowest price of an online seller */
  sell: number | null
  /** Highest price of an online buyer */
  buy: number | null
  sellers: number
  at: number
  /** live: read now through the proxy; snapshot: from the periodic price snapshot */
  source?: 'live' | 'snapshot'
  /** Averages of closed trades (from the snapshot) */
  avg48h?: number | null
  avg90d?: number | null
  /** Ranked items (mods, arcanes): lowest sell and 48h average at max rank; the fields above are rank 0 */
  sellMax?: number | null
  avg48hMax?: number | null
}

export interface PriceStats {
  avg48h: number | null
  avg90d: number | null
  volume48h: number
  volume90d: number
  at: number
  source?: 'live' | 'snapshot'
}

// ---------- Parsing (pure) ----------

interface V2Order {
  type?: 'sell' | 'buy'
  platinum: number
  rank?: number
  user?: { status?: string }
}

/** Lowest online sell / highest online buy. With `rank`, only orders at that rank (mods, arcanes). */
export function parseTop(json: unknown, rank?: number): Omit<TopPrice, 'at'> {
  const data = (json as { data?: { sell?: V2Order[]; buy?: V2Order[] } })?.data ?? {}
  const online = (o: V2Order) => (!o.user?.status || o.user.status !== 'offline') && (rank == null || o.rank == null || o.rank === rank)
  const sell = (data.sell ?? []).filter(online).map((o) => o.platinum)
  const buy = (data.buy ?? []).filter(online).map((o) => o.platinum)
  return {
    sell: sell.length ? Math.min(...sell) : null,
    buy: buy.length ? Math.max(...buy) : null,
    sellers: sell.length,
  }
}

interface StatRow {
  volume: number
  avg_price: number
  mod_rank?: number
  median?: number
  order_type?: string
}

const weightedAvg = (rows: StatRow[]) => {
  const vol = rows.reduce((a, r) => a + (r.volume ?? 0), 0)
  if (!vol) return { avg: null, vol: 0 }
  return { avg: Math.round((rows.reduce((a, r) => a + r.avg_price * r.volume, 0) / vol) * 10) / 10, vol }
}

/** Volume-weighted averages of closed trades. Ranked items: only rows at `rank` (rank 0 by default). */
export function parseStats(json: unknown, rank?: number): Omit<PriceStats, 'at'> {
  const closed = (json as { payload?: { statistics_closed?: Record<string, StatRow[]> } })?.payload?.statistics_closed ?? {}
  const pick = (rows: StatRow[]) => (rows.some((r) => r.mod_rank != null) ? rows.filter((r) => r.mod_rank === (rank ?? 0)) : rows)
  const h48 = weightedAvg(pick(closed['48hours'] ?? []))
  const d90 = weightedAvg(pick(closed['90days'] ?? []))
  return { avg48h: h48.avg, avg90d: d90.avg, volume48h: h48.vol, volume90d: d90.vol }
}

// ---------- Cache ----------

type CacheEntry = { top?: TopPrice; stats?: PriceStats }
let memCache: Record<string, CacheEntry> | null = null

function cache(): Record<string, CacheEntry> {
  if (!memCache) {
    try {
      memCache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}')
    } catch {
      memCache = {}
    }
  }
  return memCache!
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
function persist() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(memCache))
    } catch {
      /* quota: ignore */
    }
  }, 500)
}

export function cachedTop(slug: string): TopPrice | undefined {
  return cache()[slug]?.top
}

/** Snapshot price, synchronously, when the snapshot is already loaded. */
export function snapshotTopSync(slug: string, snap: { at: string; p: Record<string, Array<number | null>> } | null): TopPrice | undefined {
  const row = snap?.p[slug]
  if (!snap || !row) return undefined
  return {
    sell: row[0] ?? null,
    buy: row[1] ?? null,
    sellers: row[0] != null ? 1 : 0,
    at: Date.parse(snap.at),
    source: 'snapshot',
    avg48h: row[2] ?? null,
    avg90d: row[3] ?? null,
    sellMax: row[4] ?? null,
    avg48hMax: row[5] ?? null,
  }
}
export function cachedStats(slug: string): PriceStats | undefined {
  return cache()[slug]?.stats
}
export function clearMarketCache() {
  memCache = {}
  localStorage.removeItem(CACHE_KEY)
}

// ---------- Queue ----------

let last = 0
let chain: Promise<unknown> = Promise.resolve()
function queued<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = last + MIN_INTERVAL - Date.now()
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    last = Date.now()
    return fn()
  })
  chain = run.catch(() => undefined)
  return run
}

const inflight = new Map<string, Promise<unknown>>()

export class MarketError extends Error {
  constructor(
    message: string,
    public readonly kind: 'network' | 'http' | 'notfound',
  ) {
    super(message)
  }
}

/** Turns a failed answer (from the API or from the proxy) into a readable message. */
export async function describeHttpError(res: Response, viaProxy: boolean): Promise<string> {
  let detail = ''
  try {
    const text = await res.text()
    try {
      const body = JSON.parse(text) as { error?: unknown }
      if (typeof body.error === 'string') detail = body.error
    } catch {
      if (/cloudflare|cf-ray|attention required|you have been blocked/i.test(text)) detail = 'blocked by Cloudflare'
    }
  } catch {
    /* no body */
  }
  if (res.status === 404 && !detail) return 'Item not found on warframe.market'
  if (viaProxy && res.status === 403) {
    return `Proxy reached, but warframe.market refuses it (HTTP 403${detail ? `: ${detail}` : ''}). A Cloudflare Worker cannot be used: deploy the Deno proxy instead (see the guide).`
  }
  return `HTTP ${res.status}${detail ? `: ${detail}` : ''}`
}

async function getJson(base: string, path: string): Promise<unknown> {
  const url = `${(base || MARKET_API).replace(/\/+$/, '')}${path}`
  let res: Response
  try {
    // No custom headers: keeps the request "simple" (no CORS preflight). PC is the default platform.
    res = await fetch(url, { signal: AbortSignal.timeout(8000) })
  } catch (e) {
    throw new MarketError(`Network, CORS error or timeout: ${String(e)}`, 'network')
  }
  if (!res.ok) throw new MarketError(await describeHttpError(res, !!base), res.status === 404 ? 'notfound' : 'http')
  return res.json()
}

function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const p = inflight.get(key) as Promise<T> | undefined
  if (p) return p
  const np = queued(fn).finally(() => inflight.delete(key))
  inflight.set(key, np)
  return np
}

async function topFromSnapshot(slug: string): Promise<TopPrice> {
  const snap = await loadSnapshot()
  if (!snap) throw new MarketError('Price snapshot unavailable (network error)', 'network')
  return snapshotTopSync(slug, snap) ?? { sell: null, buy: null, sellers: 0, at: Date.parse(snap.at), source: 'snapshot', avg48h: null, avg90d: null }
}

/**
 * Circuit breaker: once the proxy fails (blocked, unreachable, timeout), stop calling it for 10 minutes
 * and use the snapshot, so pages do not wait on a dead proxy.
 */
let proxyDownUntil = 0
let proxyError = ''
export const proxyFailure = () => (Date.now() < proxyDownUntil ? proxyError : null)
export function resetProxyFailure() {
  proxyDownUntil = 0
  proxyError = ''
}

/**
 * Lowest sell / highest buy price.
 * Without a proxy: from the snapshot. With a proxy: live, falling back to the snapshot if the proxy fails.
 */
export async function fetchTop(slug: string, base = '', force = false): Promise<TopPrice> {
  if (!base || (!force && proxyFailure())) return topFromSnapshot(slug)
  const c = cache()[slug]?.top
  if (!force && c && Date.now() - c.at < PRICE_TTL) return c
  try {
    return await once(`top:${slug}`, async () => {
      const avg = snapshotTopSync(slug, currentSnapshot())
      const top: TopPrice = {
        ...parseTop(await getJson(base, `/v2/orders/item/${slug}/top`)),
        at: Date.now(),
        source: 'live',
        avg48h: avg?.avg48h ?? null,
        avg90d: avg?.avg90d ?? null,
        sellMax: avg?.sellMax ?? null,
        avg48hMax: avg?.avg48hMax ?? null,
      }
      cache()[slug] = { ...cache()[slug], top }
      persist()
      return top
    })
  } catch (e) {
    if (force) throw e
    if (!(e instanceof MarketError && e.kind === 'notfound')) {
      proxyDownUntil = Date.now() + 10 * 60 * 1000
      proxyError = (e as Error).message
    }
    return topFromSnapshot(slug).catch(() => {
      throw e
    })
  }
}

async function statsFromSnapshot(slug: string): Promise<PriceStats> {
  const snap = await loadSnapshot()
  if (!snap) throw new MarketError('Price snapshot unavailable (network error)', 'network')
  const row = snap.p[slug]
  return { avg48h: row?.[2] ?? null, avg90d: row?.[3] ?? null, volume48h: 0, volume90d: 0, at: Date.parse(snap.at), source: 'snapshot' }
}

export async function fetchStats(slug: string, base = '', force = false): Promise<PriceStats> {
  if (!base || (!force && proxyFailure())) return statsFromSnapshot(slug)
  const c = cache()[slug]?.stats
  if (!force && c && Date.now() - c.at < STATS_TTL) return c
  try {
    return await once(`stats:${slug}`, async () => {
      const stats: PriceStats = { ...parseStats(await getJson(base, `/v1/items/${slug}/statistics`)), at: Date.now(), source: 'live' }
      cache()[slug] = { ...cache()[slug], stats }
      persist()
      return stats
    })
  } catch (e) {
    return statsFromSnapshot(slug).catch(() => {
      throw e
    })
  }
}

/** Quick connectivity check used by the settings page. */
export async function testConnection(base: string): Promise<{ ok: boolean; message: string }> {
  try {
    if (!base) {
      const top = await fetchTop('ash_prime_set')
      return { ok: true, message: `Snapshot OK (${new Date(top.at).toLocaleString()}) — Ash Prime Set: ${top.sell ?? '?'} platinum` }
    }
    const top = await fetchTop('ash_prime_set', base, true)
    return { ok: true, message: `Live prices OK — Ash Prime Set: ${top.sell ?? '?'} platinum` }
  } catch (e) {
    return { ok: false, message: (e as Error).message }
  }
}

// ---------- Prime Resurgence (warframestat.us) ----------

export async function fetchResurgence(): Promise<string[]> {
  const key = `${STORAGE_PREFIX}cache:resurgence`
  try {
    const c = JSON.parse(localStorage.getItem(key) ?? 'null') as { at: number; names: string[] } | null
    if (c && Date.now() - c.at < 6 * 3600 * 1000) return c.names
  } catch {
    /* ignore */
  }
  const res = await fetch('https://api.warframestat.us/pc/vaultTrader/?language=en')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = (await res.json()) as { inventory?: Array<{ item?: string; uniqueName?: string }> }
  const names = (json.inventory ?? []).map((i) => i.item ?? '').filter(Boolean)
  localStorage.setItem(key, JSON.stringify({ at: Date.now(), names }))
  return names
}
