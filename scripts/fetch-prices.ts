/**
 * Price snapshot: reads the lowest online sell / highest online buy price (and 48h / 90 days averages)
 * of every tradable item of warframe.market (sets, parts, relics, mods, arcanes…), and writes one compact JSON file
 * with the catalog (names, max ranks) used by the Buy list search. Ranked items get rank 0 and max rank prices.
 *
 * Runs in GitHub Actions (warframe.market blocks browsers and Cloudflare Workers, but not GitHub runners).
 * Usage: tsx scripts/fetch-prices.ts <output.json> [--limit N] [--only slug1,slug2]  (--only: test run on a few items)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { WfDb } from '../src/games/warframe/data/types'
import { parseStats, parseTop } from '../src/games/warframe/logic/market'
import type { CatalogKind, PriceSnapshot } from '../src/games/warframe/logic/snapshot'

const API = 'https://api.warframe.market'
const INTERVAL = 360 // ms between requests (API limit: 3 per second)
const HEADERS = { Accept: 'application/json', Platform: 'pc', Language: 'en', 'User-Agent': 'game-tracker-price-snapshot/1.0' }

const out = process.argv[2] ?? 'prices/warframe-prices.json'
const limitArg = process.argv.indexOf('--limit')
const limit = limitArg > 0 ? Number(process.argv[limitArg + 1]) : Infinity
const onlyArg = process.argv.indexOf('--only')
const only = onlyArg > 0 ? process.argv[onlyArg + 1].split(',').filter(Boolean) : null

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
interface CatalogItem {
  slug: string
  gameRef?: string
  tags?: string[]
  maxRank?: number
  i18n?: { en?: { name?: string } }
}
const catalog = (await get('/v2/items')) as { data: CatalogItem[] }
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

// 2. Catalog of everything tradable (Rivens excluded: their price depends on the roll)
const kindOf = (tags: string[]): CatalogKind =>
  tags.includes('arcane_enhancement')
    ? 'arcane'
    : tags.includes('mod')
      ? 'mod'
      : tags.includes('set')
        ? 'set'
        : tags.includes('relic')
          ? 'relic'
          : tags.includes('component') || tags.includes('blueprint')
            ? 'part'
            : 'other'
const cat: NonNullable<PriceSnapshot['c']> = {}
for (const i of catalog.data) {
  const tags = i.tags ?? []
  if (tags.includes('riven_mod') || i.slug.includes('riven_mod')) continue
  cat[i.slug] = [i.i18n?.en?.name ?? i.slug, i.maxRank ?? 0, kindOf(tags)]
}
console.log(`catalog kept: ${Object.keys(cat).length}, ranked: ${Object.values(cat).filter((c) => c[1] > 0).length}`)
console.log('sample:', JSON.stringify(catalog.data.slice(0, 2)))

// 3. Prices: our equipment and relics first (most used), then the rest of the catalog
const order = (only ?? [...new Set([...equipment, ...relics, ...Object.keys(cat)])]).filter((s) => validSlugs.has(s) && cat[s]).slice(0, limit)
const prices: PriceSnapshot['p'] = {}
let done = 0
for (const slug of order) {
  const maxRank = cat[slug][1]
  const stats = await get(`/v1/items/${slug}/statistics`)
  if (maxRank > 0) {
    const r0 = parseTop(await get(`/v2/orders/item/${slug}/top?rank=0`), 0)
    const rm = parseTop(await get(`/v2/orders/item/${slug}/top?rank=${maxRank}`), maxRank)
    const s0 = stats ? parseStats(stats, 0) : null
    const sm = stats ? parseStats(stats, maxRank) : null
    prices[slug] = [r0.sell, r0.buy, s0?.avg48h ?? null, s0?.avg90d ?? null, rm.sell, sm?.avg48h ?? null]
  } else {
    const top = parseTop(await get(`/v2/orders/item/${slug}/top`))
    const st = stats ? parseStats(stats) : null
    prices[slug] = [top.sell, top.buy, st?.avg48h ?? null, st?.avg90d ?? null]
  }
  if (++done % 200 === 0) console.log(`${done}/${order.length}`)
}
if (only || limit < Infinity) for (const slug of order.slice(0, 40)) console.log(slug, cat[slug], JSON.stringify(prices[slug]))

const snapshot: PriceSnapshot = { v: 1, at: new Date().toISOString(), platform: 'pc', ids, p: prices, c: cat }
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(snapshot))
console.log(`wrote ${Object.keys(prices).length} prices to ${out}`)
