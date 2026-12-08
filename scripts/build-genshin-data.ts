/**
 * Builds the compact Genshin Impact database used by the app.
 *
 * Source: the genshin-db npm package (game data plus fandom wiki), refreshed by the daily CI build.
 * Output: public/data/genshin/db.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import type { Cost, GiBoss, GiChar, GiDb, GiDomain, GiMaterial, GiSet, GiWeapon, MatType } from '../src/games/genshin/data/types'
import { giSlug } from '../src/games/genshin/logic/slug'
import { RECOMMENDED_SETS } from '../src/games/genshin/data/recommended-sets'

const require = createRequire(import.meta.url)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g: any = require('genshin-db')
const O = { matchCategories: true, verboseCategories: true }
const names = (folder: string): string[] => g[folder]('names', { matchCategories: true }) ?? []
const DAY_INDEX: Record<string, number> = { Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6 }
const XP_BOOKS = new Set([104001, 104002, 104003])
const XP_ORES = new Set([104011, 104012, 104013])
const ENKA = (f?: string) => (f ? `https://enka.network/ui/${f}.png` : '')

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toCosts = (list: any[] | undefined): Cost[] => (list ?? []).filter((c) => c.count).map((c) => [c.id, c.count])
const used = new Set<number>([...XP_BOOKS, ...XP_ORES])
const markUsed = (phases: Cost[][]) => phases.forEach((p) => p.forEach(([id]) => used.add(id)))

// ---------- characters ----------
const chars: GiChar[] = []
const travelerTalents: Record<string, Cost[][]> = {}
for (const n of names('talents')) {
  const m = /^Traveler \((\w+)\)$/.exec(n)
  if (!m) continue
  const t = g.talents(n, O)
  const lv = Array.from({ length: 9 }, (_, i) => toCosts(t?.costs?.[`lvl${i + 2}`]))
  if (lv.every((x) => x.length)) {
    travelerTalents[m[1]] = lv
    markUsed(lv)
  }
}
for (const n of names('characters')) {
  if (n === 'Lumine') continue // one Traveler entry (Aether)
  const c = g.characters(n, O)
  if (!c) continue
  const isTraveler = n === 'Aether'
  const asc = Array.from({ length: 6 }, (_, i) => toCosts(c.costs?.[`ascend${i + 1}`]))
  const t = isTraveler ? null : g.talents(n, O)
  const talent = t?.costs ? Array.from({ length: 9 }, (_, i) => toCosts(t.costs[`lvl${i + 2}`])) : null
  markUsed(asc)
  if (talent) markUsed(talent)
  chars.push({
    id: isTraveler ? 'traveler' : giSlug(n),
    name: isTraveler ? 'Traveler' : n,
    rarity: c.rarity,
    element: isTraveler ? 'None' : c.elementText,
    weapon: c.weaponText,
    region: c.region || '',
    icon: c.images?.mihoyo_icon || ENKA(c.images?.filename_icon),
    asc,
    talent,
    ...(isTraveler ? { travelerTalents } : {}),
    version: c.version || undefined,
  })
}
chars.sort((a, b) => a.name.localeCompare(b.name))

// ---------- weapons ----------
const weapons: GiWeapon[] = []
for (const n of names('weapons')) {
  const w = g.weapons(n, O)
  if (!w || w.rarity < 3) continue
  const phases = Object.keys(w.costs ?? {}).length
  const asc = Array.from({ length: phases }, (_, i) => toCosts(w.costs[`ascend${i + 1}`]))
  markUsed(asc)
  weapons.push({ id: giSlug(n), name: n, rarity: w.rarity, type: w.weaponText, icon: w.images?.mihoyo_icon || ENKA(w.images?.filename_icon), asc })
}
weapons.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name))

// ---------- bosses (decide which materials are weekly / world boss drops) ----------
const gemFamilyName = (name: string) => name.replace(/ (Sliver|Fragment|Chunk|Gemstone)$/, '')
const bossRaw: Array<{ name: string; drops: number[]; gems: string[]; weekly: boolean }> = []
for (const n of names('enemies')) {
  const e = g.enemies(n, O)
  if (e?.enemyType !== 'BOSS') continue
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rewards: any[] = e.rewardPreview ?? []
  const drops = rewards.filter((r) => used.has(r.id) && r.id !== 202 && !XP_BOOKS.has(r.id) && !XP_ORES.has(r.id) && !/ (Sliver|Fragment|Chunk|Gemstone)$/.test(r.name)).map((r) => r.id as number)
  const gems = [...new Set(rewards.filter((r) => / (Sliver|Fragment|Chunk|Gemstone)$/.test(r.name)).map((r) => gemFamilyName(r.name)))]
  // weekly boss materials are 5★, world boss materials 4★
  const weekly = drops.some((id) => rewards.some((r) => r.id === id && g.materials(r.name, O)?.rarity === 5))
  if (drops.length) bossRaw.push({ name: n, drops: [...new Set(drops)], gems, weekly })
}
const weeklyMats = new Set(bossRaw.filter((b) => b.weekly).flatMap((b) => b.drops))
const worldMats = new Set(bossRaw.filter((b) => !b.weekly).flatMap((b) => b.drops))
const dropSource = new Map<number, string>()
for (const b of bossRaw) for (const d of b.drops) if (!dropSource.has(d)) dropSource.set(d, b.name)

// ---------- materials ----------
const materials: Record<number, GiMaterial> = {}
for (const n of names('materials')) {
  const m = g.materials(n, O)
  if (!m || !used.has(m.id) || m.id === 202) continue
  const tt: string = m.typeText ?? ''
  let type: MatType = 'other'
  if (XP_BOOKS.has(m.id)) type = 'charXp'
  else if (XP_ORES.has(m.id)) type = 'weaponXp'
  else if (weeklyMats.has(m.id)) type = 'weekly'
  else if (worldMats.has(m.id)) type = 'boss'
  else if (m.name === 'Crown of Insight') type = 'crown'
  else if (tt === 'Character Talent Material') type = 'book'
  else if (tt === 'Character Ascension Material') type = 'gem'
  else if (tt === 'Weapon Ascension Material') type = 'weaponMat'
  else if (tt.startsWith('Local Specialty')) type = 'local'
  else if (tt === 'Character and Weapon Enhancement Material') type = 'common'
  materials[m.id] = {
    id: m.id,
    name: m.name,
    rarity: m.rarity ?? 1,
    type,
    typeText: tt,
    icon: ENKA(m.images?.filename_icon),
    days: m.daysOfWeek?.map((d: string) => DAY_INDEX[d]).filter((d: number | undefined) => d != null),
    source: dropSource.get(m.id),
    sort: m.sortRank ?? 0,
  }
}
materials[202] = { id: 202, name: 'Mora', rarity: 3, type: 'mora', typeText: 'Currency', icon: ENKA('UI_ItemIcon_202'), sort: 0 }

// crafting families: consecutive ids, same type, rarity +1 each step
const families: Record<string, number[]> = {}
const tiered: MatType[] = ['gem', 'book', 'weaponMat', 'common']
const ids = Object.values(materials)
  .filter((m) => tiered.includes(m.type))
  .map((m) => m.id)
  .sort((a, b) => a - b)
let cur: number[] = []
const flush = () => {
  if (cur.length >= 2) {
    families[String(cur[0])] = cur
    cur.forEach((id, i) => ((materials[id].family = String(cur[0])), (materials[id].tier = i)))
  }
  cur = []
}
for (const id of ids) {
  const prev = cur[cur.length - 1]
  if (prev != null && id === prev + 1 && materials[id].type === materials[prev].type && materials[id].rarity === materials[prev].rarity + 1) cur.push(id)
  else {
    flush()
    cur = [id]
  }
}
flush()

// ---------- artifact sets ----------
const sets: GiSet[] = []
for (const n of names('artifacts')) {
  const a = g.artifacts(n, O)
  if (!a?.rarityList?.includes(5)) continue
  sets.push({ id: giSlug(n), name: n, icon: a.images?.flower || a.images?.circlet, bonus2: a.effect2Pc ?? '', bonus4: a.effect4Pc ?? '' })
}
sets.sort((a, b) => a.name.localeCompare(b.name))
const setIds = new Set(sets.map((s) => s.id))

// ---------- domains ----------
const domainMap = new Map<string, GiDomain>()
for (const n of names('domains')) {
  const d = g.domains(n, O)
  if (!d?.entranceName) continue
  const kind = d.domainType === 'UI_ABYSSUS_RELIC' ? 'artifact' : d.domainType === 'UI_ABYSSUS_WEAPON_PROMOTE' ? 'weapon' : d.domainType === 'UI_ABYSSUS_AVATAR_PROUD' ? 'talent' : null
  if (!kind) continue
  const key = `${kind}:${d.entranceName}`
  const dom: GiDomain = domainMap.get(key) ?? { id: giSlug(`${kind} ${d.entranceName}`), name: d.entranceName, kind, region: d.regionName ?? '', mats: [], sets: [] }
  domainMap.set(key, dom)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const r of (d.rewardPreview ?? []) as any[]) {
    if (kind === 'artifact') {
      const sid = giSlug(r.name)
      if (r.rarity === 5 && setIds.has(sid) && !dom.sets!.includes(sid)) dom.sets!.push(sid)
    } else {
      const m = materials[r.id]
      if (m?.family && m.days?.length && !dom.mats!.some((x) => x.family === m.family)) {
        dom.mats!.push({ family: m.family, days: m.days })
        for (const fid of families[m.family]) materials[fid].source ??= d.entranceName
      }
    }
  }
}
const domains = [...domainMap.values()]
  .filter((d) => (d.kind === 'artifact' ? d.sets!.length : d.mats!.length))
  .map((d) => (d.kind === 'artifact' ? { ...d, mats: undefined } : { ...d, sets: undefined }))

const bosses: GiBoss[] = bossRaw.map((b) => ({ id: giSlug(b.name), name: b.name, kind: b.weekly ? 'weekly' : 'world', drops: b.drops, gems: b.gems }))

// ---------- checks ----------
for (const [cid, list] of Object.entries(RECOMMENDED_SETS)) {
  if (!chars.some((c) => c.id === cid)) console.warn(`recommended-sets: unknown character ${cid}`)
  for (const s of list) if (!setIds.has(s)) console.warn(`recommended-sets: unknown set ${s} (${cid})`)
}
const pkg = JSON.parse(readFileSync(join(process.cwd(), 'node_modules', 'genshin-db', 'package.json'), 'utf8'))
const dataVersion = /v(\d+\.\d+)/.exec(pkg.description ?? '')?.[1] ?? '?'

const db: GiDb = {
  version: `${dataVersion} (genshin-db ${pkg.version})`,
  generatedAt: new Date().toISOString(),
  chars,
  weapons,
  materials,
  families,
  domains,
  bosses,
  sets,
}
const outDir = join(process.cwd(), 'public', 'data', 'genshin')
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'db.json'), JSON.stringify(db))
console.log(
  `Genshin: ${chars.length} characters, ${weapons.length} weapons, ${Object.keys(materials).length} materials, ${Object.keys(families).length} families, ${domains.length} domains, ${bosses.length} bosses, ${sets.length} sets`,
)
