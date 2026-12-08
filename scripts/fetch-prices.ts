/**
 * Price snapshot: reads the lowest online sell / highest online buy price (and 48h / 90 days averages)
 * of every tradable set, part, blueprint and relic from warframe.market, and writes one compact JSON file.
 *
 * Runs in GitHub Actions (warframe.market blocks browsers and Cloudflare Workers, but not GitHub runners).
 * Usage: tsx scripts/fetch-prices.ts <output.json> [--limit N]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { WfDb } from '../src/games/warframe/data/types'
import { parseStats, parseTop } from '../src/games/warframe/logic/market'
import type { PriceSnapshot } from '../src/games/warframe/logic/snapshot'

const API = 'https://api.warframe.market'
const INTERVAL = 360 // ms between requests (API limit: 3 per second)
const HEADERS = { Accept: 'application/json', Platform: 'pc', Language: 'en', 'User-Agent': 'game-tracker-price-snapshot/1.0' }

const out = process.argv[2] ?? 'prices/warframe-prices.json'
const limitArg = process.argv.indexOf('--limit')
const limit = limitArg > 0 ? Number(process.argv[limitArg + 1]) : Infinity

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let last = 0
async function get(path: string): Promise<unknown | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + INTERVAL - Date.now()
    if (wait > 0) await sleep(wait)
    last = Date.now()
    try {
      const res = await fetch(API + path, { headers: HEADERS })
      if (res.status === 404) return null
      if (res.status === 429 || res.status >= 500) {
        await sleep(2000 * (attempt + 1))
        continue
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`)
      return await res.json()
    } catch (e) {
      if (attempt === 3) throw e
      await sleep(2000 * (attempt + 1))
    }
  }
  return null
}

const db: WfDb = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'warframe', 'db.json'), 'utf8'))

// 1. Catalog: valid slugs, and game ids -> slugs (fixes names that do not follow the usual pattern)
const catalog = (await get('/v2/items')) as { data: Array<{ slug: string; gameRef?: string }> }
const validSlugs = new Set(catalog.data.map((i) => i.slug))
const slugByGameRef = new Map(catalog.data.filter((i) => i.gameRef).map((i) => [i.gameRef!, i.slug]))
console.log(`catalog: ${validSlugs.size} items`)

const ids: Record<string, string> = {}
for (const id of [...Object.keys(db.recipes), ...Object.keys(db.parts)]) {
  const slug = slugByGameRef.get(id)
  const current = db.recipes[id]?.slug ?? db.parts[id]?.slug
  if (slug && slug !== current) ids[id] = slug
}
console.log(`slug corrections from catalog: ${Object.keys(ids).length}`)

const equipment = new Set<string>()
for (const i of db.items) if (i.slug) equipment.add(i.slug)
for (const [id, r] of Object.entries(db.recipes)) if (ids[id] ?? r.slug) equipment.add(ids[id] ?? r.slug!)
for (const [id, p] of Object.entries(db.parts)) if (ids[id] ?? p.slug) equipment.add(ids[id] ?? p.slug!)
const relics = new Set(Object.values(db.relics).flatMap((r) => (r.slug ? [r.slug] : [])))

const unknown = [...equipment, ...relics].filter((s) => !validSlugs.has(s))
if (unknown.length) console.log(`not on warframe.market (${unknown.length}): ${unknown.slice(0, 30).join(', ')}`)

// 2. Prices
const prices: PriceSnapshot['p'] = {}
const todo = [...[...equipment].map((s) => [s, true] as const), ...[...relics].map((s) => [s, false] as const)]
  .filter(([s]) => validSlugs.has(s))
  .slice(0, limit)
let done = 0
for (const [slug, withStats] of todo) {
  const top = parseTop(await get(`/v2/orders/item/${slug}/top`))
  let avg48: number | null = null
  let avg90: number | null = null
  if (withStats) {
    const stats = await get(`/v1/items/${slug}/statistics`)
    if (stats) ({ avg48h: avg48, avg90d: avg90 } = parseStats(stats))
  }
  prices[slug] = [top.sell, top.buy, avg48, avg90]
  if (++done % 100 === 0) console.log(`${done}/${todo.length}`)
}

const snapshot: PriceSnapshot = { v: 1, at: new Date().toISOString(), platform: 'pc', ids, p: prices }
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(snapshot))
console.log(`wrote ${Object.keys(prices).length} prices to ${out}`)
