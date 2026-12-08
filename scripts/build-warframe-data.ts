/**
 * Builds the compact Warframe database used by the app.
 *
 * Sources (npm packages, refreshed by the daily CI build):
 *  - @wfcd/items: item list, categories, polarities, vaulted status, relics, ducats, mods.
 *  - warframe-public-export-plus: full recipe graph (including component recipes) and names.
 *
 * Output: public/data/warframe/db.json and public/data/warframe/mods.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { WfDb, WfItem, WfRecipe, WfPart, WfResource, WfRelic, WfMod, Category } from '../src/games/warframe/data/types'
import { slugify } from '../src/games/warframe/logic/slug'
import { isMasterableOverride, RANK_40_OVERRIDES } from './warframe-overrides'

const nodeModules = join(process.cwd(), 'node_modules')
const wfcdRoot = join(nodeModules, '@wfcd', 'items')
const wfcdDir = join(wfcdRoot, 'data', 'json')
const peDir = join(nodeModules, 'warframe-public-export-plus')
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const wfcd = (f: string): any[] => readJson(join(wfcdDir, `${f}.json`))
const pe = (f: string): Record<string, any> => readJson(join(peDir, `${f}.json`))

const IMG = (name?: string) => (name ? name : undefined)

const recipes = pe('ExportRecipes')
const peResources = pe('ExportResources')
const dict: Record<string, string> = pe('dict.en')
const peName = (id: string): string | undefined => {
  const key = peResources[id]?.name
  const raw = key ? dict[key] : undefined
  return raw?.replace(/<[^>]+>\s*/g, '').trim()
}

// Recipes keyed by result. Skip cosmetic / alternate conversion recipes.
const recipeByResult = new Map<string, string>()
for (const [bp, r] of Object.entries(recipes)) {
  if (/\/(Helmets|OperatorArmour|Conversion)/.test(bp)) continue
  if (!recipeByResult.has(r.resultType)) recipeByResult.set(r.resultType, bp)
}

// ---------- Items ----------
const SOURCES: Array<[string, (i: any) => Category | null]> = [
  ['Warframes', (i) => (i.type === 'Necramech' ? 'Necramechs' : i.productCategory === 'Suits' ? 'Warframes' : null)],
  ['Primary', (i) => (i.productCategory === 'SentinelWeapons' ? 'Companion Weapons' : i.productCategory === 'OperatorAmps' ? 'Modular' : 'Primary')],
  ['Secondary', () => 'Secondary'],
  ['Melee', (i) => (i.type === 'Zaw Component' ? 'Modular' : 'Melee')],
  ['SentinelWeapons', () => 'Companion Weapons'],
  ['Sentinels', () => 'Companions'],
  ['Pets', (i) => (i.type === 'Pets' ? 'Companions' : null)],
  ['Archwing', () => 'Archwing'],
  ['Arch-Gun', () => 'Arch-Gun'],
  ['Arch-Melee', () => 'Arch-Melee'],
  ['Misc', (i) => (['Kitgun Component', 'K-Drive Component', 'Amp', 'Pistol'].includes(i.type) ? 'Modular' : null)],
]

const BIG_XP: Category[] = ['Warframes', 'Necramechs', 'Companions', 'Archwing']

const items: WfItem[] = []
const seen = new Set<string>()
for (const [file, catOf] of SOURCES) {
  for (const i of wfcd(file)) {
    const cat = catOf(i)
    if (!cat || seen.has(i.uniqueName)) continue
    const masterable = isMasterableOverride(i.uniqueName) ?? i.masterable
    if (!masterable) continue
    seen.add(i.uniqueName)
    const rank = RANK_40_OVERRIDES.has(i.uniqueName) || i.maxLevelCap === 40 || cat === 'Necramechs' ? 40 : 30
    const isKDrive = i.type === 'K-Drive Component'
    const perRank = BIG_XP.includes(cat) || isKDrive ? 200 : 100
    const bp = recipeByResult.get(i.uniqueName)
    const item: WfItem = {
      id: i.uniqueName,
      name: i.name,
      cat,
      type: modularType(i) ?? i.type,
      mr: i.masteryReq ?? 0,
      rank,
      xp: perRank * rank,
      prime: !!i.isPrime,
      vaulted: i.vaulted || undefined,
      tradable: !!i.tradable,
      img: IMG(i.imageName),
      wiki: i.wikiaUrl,
      pol: i.polarities?.length ? i.polarities : undefined,
      aura: i.aura,
      stance: i.stancePolarity,
      exilus: i.exilusPolarity,
      bp,
      released: i.releaseDate,
    }
    items.push(item)
  }
}

function modularType(i: any): string | undefined {
  if (i.type === 'Zaw Component') return 'Zaw Strike'
  if (i.type === 'Kitgun Component' || (i.type === 'Pistol' && /Barrel/.test(i.uniqueName))) return 'Kitgun Chamber'
  if (i.type === 'K-Drive Component') return 'K-Drive Deck'
  if (i.type === 'Amp' || i.productCategory === 'OperatorAmps') return 'Amp Prism'
  return undefined
}

const itemIds = new Set(items.map((i) => i.id))

// ---------- Relics ----------
const relics: Record<string, WfRelic> = {}
const partRelics = new Map<string, Array<[string, string]>>()
const marketSlugById = new Map<string, string>()
for (const r of wfcd('Relics')) {
  if (!r.name.endsWith(' Intact')) continue
  const name = r.name.replace(/ Intact$/, '')
  relics[name] = {
    vaulted: !!r.vaulted,
    slug: r.marketInfo?.urlName,
    rewards: (r.rewards ?? []).map((w: any) => {
      const id = w.item.uniqueName
      if (w.item.warframeMarket?.urlName) marketSlugById.set(id, w.item.warframeMarket.urlName)
      const list = partRelics.get(id) ?? []
      list.push([name, w.rarity])
      partRelics.set(id, list)
      return [id, w.rarity] as [string, string]
    }),
  }
}

// ---------- Recipes, parts, resources (walk graph from items) ----------
const outRecipes: Record<string, WfRecipe> = {}
const parts: Record<string, WfPart> = {}
const resources: Record<string, WfResource> = {}
const wfcdComponents = new Map(wfcd('Components').map((c: any) => [c.uniqueName, c]))
const wfcdResources = new Map(
  [...wfcd('Resources'), ...wfcd('Misc')].map((c: any) => [c.uniqueName, c]),
)

function nameOf(id: string): string {
  return peName(id) ?? wfcdResources.get(id)?.name ?? wfcdComponents.get(id)?.name ?? id.split('/').pop()!
}

function addRecipe(bp: string, resultName: string) {
  if (outRecipes[bp]) return
  const r = recipes[bp]
  if (!r) return
  const ing: Array<[string, number]> = r.ingredients.map((g: any) => [g.ItemType, g.ItemCount])
  const bpName = `${resultName} Blueprint`
  outRecipes[bp] = {
    result: r.resultType,
    name: bpName,
    num: r.num ?? 1,
    credits: r.buildPrice ?? 0,
    time: r.buildTime ?? 0,
    ing,
    tradable: !!r.tradable,
    ducats: r.primeSellingPrice,
    slug: marketSlugById.get(bp),
    relics: partRelics.get(bp),
  }
  for (const [id] of ing) visitIngredient(id)
}

function visitIngredient(id: string) {
  if (itemIds.has(id)) return // equipment used as ingredient (ex. Bronco Prime)
  if (id.includes('/Recipes/')) {
    if (parts[id]) return
    const comp = wfcdComponents.get(id) as any
    const name = nameOf(id)
    const sub = recipeByResult.get(id)
    parts[id] = {
      name,
      ducats: comp?.ducats ?? recipes[sub ?? '']?.primeSellingPrice,
      tradable: !!comp?.tradable,
      slug: marketSlugById.get(id) ?? (sub ? marketSlugById.get(sub) : undefined),
      relics: partRelics.get(id),
      bp: sub,
      img: IMG(comp?.imageName),
    }
    if (sub) addRecipe(sub, name)
    return
  }
  if (!resources[id]) {
    const res = wfcdResources.get(id) as any
    resources[id] = { name: nameOf(id), img: IMG(res?.imageName) }
  }
}

for (const item of items) {
  if (item.bp) {
    addRecipe(item.bp, item.name)
  }
  if (item.prime && item.tradable) item.slug = `${slugify(item.name)}_set`
  else if (item.prime) item.slug = marketSlugById.get(item.bp ?? '') ? `${slugify(item.name)}_set` : undefined
}

// ---------- Mods ----------
const MOD_TYPES = new Set([
  'Warframe Mod', 'Primary Mod', 'Shotgun Mod', 'Secondary Mod', 'Melee Mod', 'Stance Mod',
  'Companion Mod', 'Archwing Mod', 'Arch-Gun Mod', 'Arch-Melee Mod', 'Necramech Mod',
])
const mods: WfMod[] = []
const modNames = new Set<string>()
for (const m of wfcd('Mods')) {
  if (!MOD_TYPES.has(m.type) || m.baseDrain === undefined || !m.polarity) continue
  if (/Riven|Flawed /.test(m.name) || m.name.startsWith('Flawed')) continue
  const key = `${m.name}|${m.type}`
  if (modNames.has(key)) continue
  modNames.add(key)
  mods.push({
    id: m.uniqueName,
    name: m.name,
    pol: m.polarity,
    drain: m.baseDrain,
    max: m.fusionLimit ?? 0,
    type: m.type,
    compat: m.compatName,
    exilus: m.isExilus || m.isUtility || undefined,
    aura: m.compatName === 'AURA' || undefined,
    stance: m.type === 'Stance Mod' || undefined,
    rarity: m.rarity,
    tradable: !!m.tradable,
  })
}

// ---------- Write ----------
const pkg = readJson(join(wfcdRoot, 'package.json'))
const db: WfDb = {
  version: pkg.version,
  generatedAt: new Date().toISOString(),
  items: items.sort((a, b) => a.name.localeCompare(b.name)),
  recipes: outRecipes,
  parts,
  resources,
  relics,
}
const outDir = join(process.cwd(), 'public', 'data', 'warframe')
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'db.json'), JSON.stringify(db))
writeFileSync(join(outDir, 'mods.json'), JSON.stringify(mods))
const counts: Record<string, number> = {}
for (const i of items) counts[i.cat] = (counts[i.cat] ?? 0) + 1
console.log(`items=${items.length}`, counts)
console.log(`recipes=${Object.keys(outRecipes).length} parts=${Object.keys(parts).length} resources=${Object.keys(resources).length} relics=${Object.keys(relics).length} mods=${mods.length}`)
