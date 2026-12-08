import { useEffect, useState } from 'react'
import type { GiDb } from './types'
import { indexDb, type Indexed } from '../logic/planner'

let cache: Promise<Indexed> | null = null

export function loadGiDb(): Promise<Indexed> {
  if (!cache) {
    cache = fetch(`${import.meta.env.BASE_URL}data/genshin/db.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`db.json: HTTP ${r.status}`)
        return r.json() as Promise<GiDb>
      })
      .then(indexDb)
    cache.catch(() => (cache = null))
  }
  return cache
}

export function useGiDb() {
  const [db, setDb] = useState<Indexed | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadGiDb().then(setDb, (e) => setError((e as Error).message))
  }, [])
  return { db, error }
}

export const wikiUrl = (name: string) => `https://genshin-impact.fandom.com/wiki/${encodeURIComponent(name.replace(/ /g, '_'))}`
