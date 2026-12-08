import { useEffect, useState } from 'react'
import type { WfDb, WfItem, WfMod } from './types'
import { loadSnapshot, type PriceSnapshot } from '../logic/snapshot'

/** Database plus lookup indexes built once after loading. */
export interface Db extends WfDb {
  itemById: Map<string, WfItem>
  /** part or blueprint id -> item ids that use it (directly or through a sub-part) */
  usedBy: Map<string, string[]>
  mods: WfMod[]
}

let cache: Promise<Db> | null = null

/** Uses the warframe.market catalog ids carried by the price snapshot to correct market slugs. */
export function applySlugFixes(raw: WfDb, snap: PriceSnapshot | null): WfDb {
  if (!snap?.ids) return raw
  for (const [id, slug] of Object.entries(snap.ids)) {
    if (raw.recipes[id]) raw.recipes[id].slug = slug
    if (raw.parts[id]) raw.parts[id].slug = slug
  }
  return raw
}

export function buildIndexes(raw: WfDb, mods: WfMod[]): Db {
  const itemById = new Map(raw.items.map((i) => [i.id, i]))
  const usedBy = new Map<string, string[]>()
  const add = (key: string, itemId: string) => {
    const list = usedBy.get(key) ?? []
    if (!list.includes(itemId)) list.push(itemId)
    usedBy.set(key, list)
  }
  for (const item of raw.items) {
    if (!item.bp) continue
    add(item.bp, item.id)
    const recipe = raw.recipes[item.bp]
    for (const [ing] of recipe?.ing ?? []) {
      const part = raw.parts[ing]
      if (!part) continue
      add(ing, item.id)
      if (part.bp) add(part.bp, item.id)
    }
  }
  return { ...raw, itemById, usedBy, mods }
}

export function loadDb(): Promise<Db> {
  if (!cache) {
    const base = import.meta.env.BASE_URL
    cache = Promise.all([
      fetch(`${base}data/warframe/db.json`).then((r) => {
        if (!r.ok) throw new Error(`db.json: HTTP ${r.status}`)
        return r.json() as Promise<WfDb>
      }),
      fetch(`${base}data/warframe/mods.json`).then((r) => (r.ok ? (r.json() as Promise<WfMod[]>) : [])),
      loadSnapshot(),
    ]).then(([raw, mods, snap]) => buildIndexes(applySlugFixes(raw, snap), mods))
    cache.catch(() => (cache = null))
  }
  return cache
}

export function useDb(): { db: Db | null; error: string | null } {
  const [db, setDb] = useState<Db | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadDb().then(setDb, (e) => setError(String(e)))
  }, [])
  return { db, error }
}

export const imageUrl = (img?: string) => (img ? `https://cdn.warframestat.us/img/${img}` : undefined)
export const marketUrl = (slug: string) => `https://warframe.market/items/${slug}`
