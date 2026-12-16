import { createContext, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Db } from '../data/db'
import { imageUrl, marketUrl } from '../data/db'
import type { WfItem } from '../data/types'
import { cachedTop, effectiveProxy, fetchTop, proxyFailure, isBlockedError, snapshotTopSync, type TopPrice } from '../logic/market'
import { currentSnapshot, loadSnapshot } from '../logic/snapshot'
import { useWf } from '../store/store'

export const DbContext = createContext<Db | null>(null)
export const useDbCtx = () => {
  const db = useContext(DbContext)
  if (!db) throw new Error('Database not loaded')
  return db
}

export const useProxy = () => effectiveProxy(useWf((s) => s.settings.proxyUrl))

export const itemPath = (id: string) => `/warframe/item/${encodeURIComponent(id)}`

export function ItemIcon({ item, size = 32 }: { item: { img?: string; name: string }; size?: number }) {
  const [err, setErr] = useState(false)
  const src = imageUrl(item.img)
  if (!src || err) return <div style={{ width: size, height: size }} className="shrink-0 rotate-45 scale-[0.55] rounded-sm border border-gold-500/60 bg-oro-800" />
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      width={size}
      height={size}
      onError={() => setErr(true)}
      className="shrink-0 rounded border border-gold-500/30 bg-oro-800 object-contain"
      style={{ width: size, height: size }}
    />
  )
}

export function ItemLink({ item }: { item: WfItem }) {
  return (
    <Link to={itemPath(item.id)} className="inline-flex items-center gap-2 text-oro-100">
      <ItemIcon item={item} size={24} />
      <span>{item.name}</span>
    </Link>
  )
}

const POL_STYLE: Record<string, [string, string]> = {
  madurai: ['V', 'text-red-700'],
  vazarin: ['D', 'text-sky-700'],
  naramon: ['—', 'text-gold-700'],
  zenurik: ['=', 'text-void-700'],
  unairu: ['Ψ', 'text-orange-700'],
  penjaga: ['P', 'text-emerald-700'],
  umbra: ['U', 'text-oro-200'],
  universal: ['★', 'text-gold-600'],
  any: ['★', 'text-gold-600'],
}

export function Pol({ p, title }: { p?: string; title?: string }) {
  if (!p) return <span className="inline-block w-5 text-center text-oro-600" title="No polarity">·</span>
  const [sym, cls] = POL_STYLE[p] ?? ['?', 'text-oro-400']
  return (
    <span className={`inline-block w-5 rounded-sm border border-gold-500/60 bg-oro-900 text-center font-bold ${cls}`} title={title ?? p}>
      {sym}
    </span>
  )
}

export function MarketLink({ slug, children }: { slug?: string; children?: React.ReactNode }) {
  if (!slug) return null
  return (
    <a href={marketUrl(slug)} target="_blank" rel="noreferrer" title="Open on warframe.market" className="text-xs">
      {children ?? 'market ↗'}
    </a>
  )
}

/** Live price for one slug. Fetches only when `enabled`. */
export function usePrice(slug: string | undefined) {
  const proxy = useProxy()
  const initial = () => (slug ? (cachedTop(slug) ?? snapshotTopSync(slug, currentSnapshot())) : undefined)
  const [top, setTop] = useState<TopPrice | undefined>(initial)
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!slug) return
    const start = cachedTop(slug) ?? snapshotTopSync(slug, currentSnapshot())
    if (start) setTop(start)
    let alive = true
    fetchTop(slug, proxy).then(
      (t) => alive && (setTop(t), setError(null), setBlocked(false)),
      (e) => alive && (setError((e as Error).message), setBlocked(isBlockedError(e))),
    )
    return () => {
      alive = false
    }
  }, [slug, proxy])
  return { top, error, blocked }
}


export function Plat({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="text-oro-500">—</span>
  return <span className="tabular-nums font-medium text-void-700">{value.toLocaleString()} p</span>
}

/** True when live prices are available (a proxy is configured). */
export const useLivePrices = () => !!useProxy()

const ago = (iso: string) => {
  const h = Math.round((Date.now() - Date.parse(iso)) / 3600000)
  return h < 1 ? 'less than an hour ago' : h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

/** Where prices come from, with the snapshot age. */
export function PriceSourceNote() {
  const live = useLivePrices()
  const [at, setAt] = useState<string | null>(() => currentSnapshot()?.at ?? null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    loadSnapshot().then((s) => (s ? setAt(s.at) : setFailed(true)))
  }, [])
  const down = proxyFailure()
  if (live && !down) return <span className="text-xs text-oro-500">Live prices through your proxy (snapshot used as fallback).</span>
  const proxyNote = live && down ? ' — your proxy failed, using the snapshot (you can clear it in Settings → Advanced)' : ''
  if (failed) return <span className="text-xs text-red-700">Price snapshot unavailable right now.</span>
  if (!at) return <span className="text-xs text-oro-500">Loading prices…</span>
  return (
    <span className="text-xs text-oro-500" title={new Date(at).toLocaleString()}>
      warframe.market prices (PC), updated {ago(at)}
      {proxyNote}
    </span>
  )
}

/** Price cell: lowest online sell price, with a link to the market. */
export function PriceCell({ slug, showStats = false }: { slug?: string; showStats?: boolean }) {
  const { top, error, blocked } = usePrice(slug)
  if (!slug) return <span className="text-xs text-oro-600">not tradable</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {blocked ? (
        <BlockedHint />
      ) : error ? (
        <span className="text-xs text-red-700" title={error}>
          {error}
        </span>
      ) : (
        <span title={top?.buy != null ? `Highest buy: ${top.buy} p` : undefined}>
          <Plat value={top?.sell} />
        </span>
      )}
      {top?.sellMax != null && (
        <span className="text-xs text-oro-400" title="Lowest sell at max rank">
          max rank <Plat value={top.sellMax} />
        </span>
      )}
      {showStats && top && (top.avg48h != null || top.avg90d != null) && (
        <span className="text-xs text-oro-400" title="Average price of closed trades">
          avg 48h {top.avg48h ?? '—'} · 90d {top.avg90d ?? '—'}
        </span>
      )}
      <MarketLink slug={slug}>↗</MarketLink>
    </span>
  )
}

/** Prices for many slugs, fetched one by one (queued) once `enabled`. */
export function usePrices(slugs: string[]) {
  const proxy = useProxy()
  const key = [...new Set(slugs)].sort().join(',')
  const fromCache = (list: string[], base?: Map<string, TopPrice>) => {
    const m = new Map(base)
    for (const s of list) {
      const c = cachedTop(s) ?? snapshotTopSync(s, currentSnapshot())
      if (c && !m.has(s)) m.set(s, c)
    }
    return m
  }
  const [prices, setPrices] = useState<Map<string, TopPrice>>(() => fromCache(slugs))
  const [pending, setPending] = useState(0)
  const [errors, setErrors] = useState(0)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const list = key ? key.split(',') : []
    setPrices((prev) => fromCache(list, prev))
    if (!list.length) return
    let alive = true
    setPending(list.length)
    setErrors(0)
    setBlocked(false)
    for (const s of list) {
      fetchTop(s, proxy)
        .then((t) => alive && setPrices((prev) => new Map(prev).set(s, t)))
        .catch((err) => {
          if (!alive) return
          setErrors((e) => e + 1)
          if (isBlockedError(err)) setBlocked(true)
        })
        .finally(() => alive && setPending((p) => p - 1))
    }
    return () => {
      alive = false
    }
  }, [key, proxy])
  return { prices, pending, errors, blocked }
}

/** Shown when warframe.market cannot be reached from the browser. */
export function BlockedHint({ long = false }: { long?: boolean }) {
  return (
    <span className="text-xs text-red-700" title="warframe.market refuses requests coming straight from a web page (CORS).">
      {long ? 'Prices are unavailable right now (proxy blocked and no snapshot). ' : 'Prices unavailable — '}
      <Link to="/settings">{long ? 'See Settings.' : 'see Settings'}</Link>
    </span>
  )
}
