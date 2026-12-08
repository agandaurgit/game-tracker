import { createContext, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Db } from '../data/db'
import { imageUrl, marketUrl } from '../data/db'
import type { WfItem } from '../data/types'
import { cachedStats, cachedTop, fetchStats, fetchTop, type PriceStats, type TopPrice } from '../logic/market'
import { useWf } from '../store/store'

export const DbContext = createContext<Db | null>(null)
export const useDbCtx = () => {
  const db = useContext(DbContext)
  if (!db) throw new Error('Database not loaded')
  return db
}

export const itemPath = (id: string) => `/warframe/item/${encodeURIComponent(id)}`

export function ItemIcon({ item, size = 32 }: { item: { img?: string; name: string }; size?: number }) {
  const [err, setErr] = useState(false)
  const src = imageUrl(item.img)
  if (!src || err) return <div style={{ width: size, height: size }} className="shrink-0 rounded bg-zinc-800" />
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      width={size}
      height={size}
      onError={() => setErr(true)}
      className="shrink-0 rounded bg-zinc-800 object-contain"
      style={{ width: size, height: size }}
    />
  )
}

export function ItemLink({ item }: { item: WfItem }) {
  return (
    <Link to={itemPath(item.id)} className="inline-flex items-center gap-2 text-zinc-100">
      <ItemIcon item={item} size={24} />
      <span>{item.name}</span>
    </Link>
  )
}

const POL_STYLE: Record<string, [string, string]> = {
  madurai: ['V', 'text-red-300'],
  vazarin: ['D', 'text-sky-300'],
  naramon: ['—', 'text-yellow-200'],
  zenurik: ['=', 'text-cyan-300'],
  unairu: ['Ψ', 'text-orange-300'],
  penjaga: ['P', 'text-emerald-300'],
  umbra: ['U', 'text-zinc-100'],
  universal: ['★', 'text-amber-300'],
  any: ['★', 'text-amber-300'],
}

export function Pol({ p, title }: { p?: string; title?: string }) {
  if (!p) return <span className="inline-block w-5 text-center text-zinc-600" title="No polarity">·</span>
  const [sym, cls] = POL_STYLE[p] ?? ['?', 'text-zinc-400']
  return (
    <span className={`inline-block w-5 rounded bg-zinc-800 text-center font-bold ${cls}`} title={title ?? p}>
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
export function usePrice(slug: string | undefined, enabled: boolean) {
  const proxy = useWf((s) => s.settings.proxyUrl)
  const [top, setTop] = useState<TopPrice | undefined>(() => (slug ? cachedTop(slug) : undefined))
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!slug) return
    setTop(cachedTop(slug))
    if (!enabled) return
    let alive = true
    fetchTop(slug, proxy).then(
      (t) => alive && (setTop(t), setError(null)),
      (e) => alive && setError((e as Error).message),
    )
    return () => {
      alive = false
    }
  }, [slug, enabled, proxy])
  return { top, error }
}

export function useStats(slug: string | undefined, enabled: boolean) {
  const proxy = useWf((s) => s.settings.proxyUrl)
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
  if (value === null || value === undefined) return <span className="text-zinc-500">—</span>
  return <span className="tabular-nums text-sky-300">{value.toLocaleString()} p</span>
}

/** Price cell: lowest online sell price, with a link to the market. */
export function PriceCell({ slug, enabled, showStats = false }: { slug?: string; enabled: boolean; showStats?: boolean }) {
  const { top, error } = usePrice(slug, enabled)
  const { stats } = useStats(slug, enabled && showStats)
  if (!slug) return <span className="text-xs text-zinc-600">not tradable</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {error ? (
        <span className="text-xs text-red-400" title={error}>
          error
        </span>
      ) : (
        <Plat value={top?.sell} />
      )}
      {showStats && stats && (
        <span className="text-xs text-zinc-400" title="Average of closed trades">
          48h {stats.avg48h ?? '—'} · 90d {stats.avg90d ?? '—'}
        </span>
      )}
      <MarketLink slug={slug}>↗</MarketLink>
    </span>
  )
}

/** Prices for many slugs, fetched one by one (queued) once `enabled`. */
export function usePrices(slugs: string[], enabled: boolean) {
  const proxy = useWf((s) => s.settings.proxyUrl)
  const key = [...new Set(slugs)].sort().join(',')
  const [prices, setPrices] = useState<Map<string, TopPrice>>(() => {
    const m = new Map<string, TopPrice>()
    for (const s of slugs) {
      const c = cachedTop(s)
      if (c) m.set(s, c)
    }
    return m
  })
  const [pending, setPending] = useState(0)
  const [errors, setErrors] = useState(0)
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
    for (const s of list) {
      fetchTop(s, proxy)
        .then((t) => alive && setPrices((prev) => new Map(prev).set(s, t)))
        .catch(() => alive && setErrors((e) => e + 1))
        .finally(() => alive && setPending((p) => p - 1))
    }
    return () => {
      alive = false
    }
  }, [key, enabled, proxy])
  return { prices, pending, errors }
}
