import { createContext, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Db } from '../data/db'
import { imageUrl, marketUrl } from '../data/db'
import type { WfItem } from '../data/types'
import { cachedStats, cachedTop, effectiveProxy, fetchStats, fetchTop, isBlockedError, snapshotTopSync, type PriceStats, type TopPrice } from '../logic/market'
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
export function usePrice(slug: string | undefined, wanted: boolean) {
  const proxy = useProxy()
  const enabled = wanted || !proxy
  const [top, setTop] = useState<TopPrice | undefined>(() => (slug ? (cachedTop(slug) ?? snapshotTopSync(slug, currentSnapshot())) : undefined))
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!slug) return
    setTop(cachedTop(slug))
    if (!enabled) return
    let alive = true
    fetchTop(slug, proxy).then(
      (t) => alive && (setTop(t), setError(null), setBlocked(false)),
      (e) => alive && (setError((e as Error).message), setBlocked(isBlockedError(e))),
    )
    return () => {
      alive = false
    }
  }, [slug, enabled, proxy])
  return { top, error, blocked }
}

export function useStats(slug: string | undefined, wanted: boolean) {
  const proxy = useProxy()
  const enabled = wanted || !proxy
  const [stats, setStats] = useState<PriceStats | undefined>(() => (slug ? cachedStats(slug) : undefined))
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!slug || !enabled) return
    let alive = true
    fetchStats(slug, proxy).then(
      (t) => alive && (setStats(t), setError(null)),
      (e) => alive && setError((e as Error).message),
    )
    return () => {
      alive = false
    }
  }, [slug, enabled, proxy])
  return { stats, error }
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
  if (live) return <span className="text-xs text-oro-500">Live prices through your proxy (snapshot used as fallback).</span>
  if (failed) return <span className="text-xs text-red-700">Price snapshot unavailable right now.</span>
  if (!at) return <span className="text-xs text-oro-500">Loading prices…</span>
  return (
    <span className="text-xs text-oro-500" title={new Date(at).toLocaleString()}>
      warframe.market prices (PC), updated {ago(at)}
    </span>
  )
}

/** Price cell: lowest online sell price, with a link to the market. */
export function PriceCell({ slug, enabled, showStats = false }: { slug?: string; enabled: boolean; showStats?: boolean }) {
  const { top, error, blocked } = usePrice(slug, enabled)
  const { stats } = useStats(slug, enabled && showStats)
  if (!slug) return <span className="text-xs text-oro-600">not tradable</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {blocked ? (
        <BlockedHint />
      ) : error ? (
        <span className="text-xs text-red-700" title={error}>
          {error}
        </span>
      ) : (
        <Plat value={top?.sell} />
      )}
      {showStats && stats && (
        <span className="text-xs text-oro-400" title="Average of closed trades">
          48h {stats.avg48h ?? '—'} · 90d {stats.avg90d ?? '—'}
        </span>
      )}
      <MarketLink slug={slug}>↗</MarketLink>
    </span>
  )
}

/** Prices for many slugs, fetched one by one (queued) once `enabled`. */
export function usePrices(slugs: string[], wanted: boolean) {
  const proxy = useProxy()
  const enabled = wanted || !proxy
  const key = [...new Set(slugs)].sort().join(',')
  const [prices, setPrices] = useState<Map<string, TopPrice>>(() => {
    const m = new Map<string, TopPrice>()
    for (const s of slugs) {
      const c = cachedTop(s) ?? snapshotTopSync(s, currentSnapshot())
      if (c) m.set(s, c)
    }
    return m
  })
  const [pending, setPending] = useState(0)
  const [errors, setErrors] = useState(0)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const list = key ? key.split(',') : []
    setPrices((prev) => {
      const m = new Map(prev)
      for (const s of list) {
        const c = cachedTop(s)
        if (c) m.set(s, c)
      }
      return m
    })
    if (!enabled || !list.length) return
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
  }, [key, enabled, proxy])
  return { prices, pending, errors, blocked }
}

/** Shown when warframe.market cannot be reached from the browser. */
export function BlockedHint({ long = false }: { long?: boolean }) {
  return (
    <span className="text-xs text-red-700" title="warframe.market refuses requests coming straight from a web page (CORS).">
      {long ? 'warframe.market blocks requests from the browser. ' : 'Prices blocked — '}
      <Link to="/settings">{long ? 'Set up the free price proxy in Settings (5 min).' : 'set up the proxy'}</Link>
    </span>
  )
}
