import type { WfDb, WfItem } from '../data/types'
import type { WfState } from '../store/types'

type Db = Pick<WfDb, 'recipes' | 'parts' | 'resources'> & { itemById: Map<string, WfItem> }

/** What one target still needs, once the user's stock has been applied. */
export interface ItemNeeds {
  id: string
  /** Blueprints to obtain (recipe id -> count) */
  blueprints: Map<string, number>
  /** Parts with no recipe to obtain directly (weapon prime parts...) */
  parts: Map<string, number>
  /** Equipment needed as ingredient and not owned (ex. Bronco Prime for Akbronco Prime) */
  items: Map<string, number>
  /** Resources consumed by the remaining crafting steps */
  resources: Map<string, number>
  credits: number
  /** Longest chain of build times, in seconds (parts are built in parallel) */
  time: number
  /** No recipe exists (Kuva/Tenet weapons, companions, quest rewards...) */
  notCraftable: boolean
  /** Everything owned and enough resources: can be built right now */
  readyToBuild: boolean
}

export interface NeedsSummary {
  perItem: ItemNeeds[]
  resources: Map<string, { need: number; have: number; missing: number }>
  blueprints: Map<string, number>
  parts: Map<string, number>
  credits: number
}

const inc = (m: Map<string, number>, k: string, n: number) => {
  if (n > 0) m.set(k, (m.get(k) ?? 0) + n)
}

/** Takes up to `n` from a pool and returns how many were missing. */
const take = (pool: Map<string, number>, k: string, n: number) => {
  const have = pool.get(k) ?? 0
  const used = Math.min(have, n)
  pool.set(k, have - used)
  return n - used
}

const toPool = (rec: Record<string, number>) => new Map(Object.entries(rec))

/**
 * Computes what is missing to build every target, in order.
 * Stock (blueprints, parts, owned items) is shared between targets: the first target in the list is served first.
 */
export function computeNeeds(db: Db, state: WfState, targets: string[]): NeedsSummary {
  const bpPool = toPool(state.bps)
  const partPool = toPool(state.parts)
  const ownedPool = new Map<string, number>()
  for (const [id, s] of Object.entries(state.items)) if (s.owned) ownedPool.set(id, 1)
  // A target itself is never consumed to build something else.
  for (const t of targets) ownedPool.delete(t)

  const perItem: ItemNeeds[] = []
  for (const id of targets) {
    const needs: ItemNeeds = {
      id,
      blueprints: new Map(),
      parts: new Map(),
      items: new Map(),
      resources: new Map(),
      credits: 0,
      time: 0,
      notCraftable: false,
      readyToBuild: false,
    }
    needs.time = needItem(id, 1, needs, 0)
    perItem.push(needs)
  }

  function needItem(id: string, qty: number, acc: ItemNeeds, depth: number): number {
    const item = db.itemById.get(id)
    const recipe = item?.bp ? db.recipes[item.bp] : undefined
    if (!item || !recipe || depth > 5) {
      if (depth === 0) acc.notCraftable = true
      else inc(acc.items, id, qty)
      return 0
    }
    const times = Math.ceil(qty / (recipe.num || 1))
    inc(acc.blueprints, item.bp!, take(bpPool, item.bp!, times))
    acc.credits += recipe.credits * times
    let longest = 0
    for (const [ing, count] of recipe.ing) {
      const n = count * times
      if (db.itemById.has(ing)) {
        const missing = take(ownedPool, ing, n)
        if (missing > 0) {
          inc(acc.items, ing, missing)
          longest = Math.max(longest, needItem(ing, missing, acc, depth + 1))
        }
      } else if (db.parts[ing]) {
        longest = Math.max(longest, needPart(ing, n, acc))
      } else {
        inc(acc.resources, ing, n)
      }
    }
    return longest + recipe.time
  }

  function needPart(id: string, n: number, acc: ItemNeeds): number {
    const missing = take(partPool, id, n)
    if (missing === 0) return 0
    const part = db.parts[id]
    const recipe = part.bp ? db.recipes[part.bp] : undefined
    if (!recipe) {
      inc(acc.parts, id, missing)
      return 0
    }
    const times = Math.ceil(missing / (recipe.num || 1))
    inc(acc.blueprints, part.bp!, take(bpPool, part.bp!, times))
    acc.credits += recipe.credits * times
    for (const [ing, count] of recipe.ing) {
      if (db.parts[ing]) needPart(ing, count * times, acc)
      else inc(acc.resources, ing, count * times)
    }
    return recipe.time
  }

  // Resources: allocate stock in target order to know which targets are ready.
  const resPool = toPool(state.resources)
  const totals = new Map<string, { need: number; have: number; missing: number }>()
  const blueprints = new Map<string, number>()
  const parts = new Map<string, number>()
  let credits = 0
  for (const needs of perItem) {
    let enough = true
    for (const [res, n] of needs.resources) {
      const t = totals.get(res) ?? { need: 0, have: state.resources[res] ?? 0, missing: 0 }
      t.need += n
      t.missing = Math.max(0, t.need - t.have)
      totals.set(res, t)
      if (take(resPool, res, n) > 0) enough = false
    }
    for (const [k, v] of needs.blueprints) inc(blueprints, k, v)
    for (const [k, v] of needs.parts) inc(parts, k, v)
    credits += needs.credits
    needs.readyToBuild =
      !needs.notCraftable && enough && needs.blueprints.size === 0 && needs.parts.size === 0 && needs.items.size === 0
  }
  return { perItem, resources: totals, blueprints, parts, credits }
}

export interface Surplus {
  id: string
  kind: 'bp' | 'part'
  count: number
}

/**
 * Blueprints and parts owned beyond what the items not yet owned would use.
 * Parts used only by items already owned are entirely surplus.
 */
export function computeSurplus(db: Db & { usedBy: Map<string, string[]> }, state: WfState): Surplus[] {
  const out: Surplus[] = []
  const reserved = (key: string, perItem: (itemId: string) => number) => {
    let r = 0
    for (const itemId of db.usedBy.get(key) ?? []) {
      if (state.items[itemId]?.owned || state.items[itemId]?.mastered) continue
      r += perItem(itemId)
    }
    return r
  }
  const countIn = (itemId: string, ing: string) => {
    const item = db.itemById.get(itemId)
    const recipe = item?.bp ? db.recipes[item.bp] : undefined
    return recipe?.ing.filter(([x]) => x === ing).reduce((a, [, c]) => a + c, 0) ?? 0
  }
  for (const [bp, n] of Object.entries(state.bps)) {
    const r = reserved(bp, (itemId) => {
      const item = db.itemById.get(itemId)!
      if (item.bp === bp) return 1
      // sub-part blueprint: one per part still to build
      const recipe = item.bp ? db.recipes[item.bp] : undefined
      // (a part already built does not need its blueprint any more)
      return (
        recipe?.ing
          .filter(([x]) => db.parts[x]?.bp === bp)
          .reduce((a, [x, c]) => a + Math.max(0, c - (state.parts[x] ?? 0)), 0) ?? 0
      )
    })
    if (n - r > 0) out.push({ id: bp, kind: 'bp', count: n - r })
  }
  for (const [part, n] of Object.entries(state.parts)) {
    const r = reserved(part, (itemId) => countIn(itemId, part))
    if (n - r > 0) out.push({ id: part, kind: 'part', count: n - r })
  }
  return out
}
