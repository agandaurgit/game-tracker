/**
 * Mod capacity and forma optimizer.
 *
 * Rules (Warframe):
 *  - A mod costs `baseDrain + rank`.
 *  - In a slot of the same polarity (or a universal "Aura Forma" slot) the cost is halved, rounded up.
 *  - In a slot of another polarity the cost is increased by 25%, rounded up.
 *  - Aura and stance mods add capacity (`|baseDrain| + rank`): doubled when the polarity matches,
 *    reduced by 25% when it does not.
 *  - Mods can be moved freely between normal slots, so only the multiset of slot polarities matters.
 *  - One Forma changes the polarity of one slot.
 */

export const POLARITIES = ['madurai', 'vazarin', 'naramon', 'zenurik', 'unairu', 'penjaga', 'umbra'] as const

export interface ModCost {
  pol: string
  /** Drain at the chosen rank (positive) */
  cost: number
}

export function slotCost(mod: ModCost, slotPol: string): number {
  if (!slotPol) return mod.cost
  if (slotPol === 'universal' || slotPol === mod.pol) return Math.ceil(mod.cost / 2)
  return Math.ceil(mod.cost * 1.25)
}

/** Capacity given by an aura/stance mod with base value `base`. */
export function auraBonus(base: number, modPol: string, slotPol: string): number {
  if (!slotPol) return base
  if (slotPol === 'universal' || slotPol === modPol) return base * 2
  return Math.round(base * 0.75)
}

export interface FormaInput {
  /** Current polarity of each normal slot ('' when none) */
  slots: string[]
  /** Mods in normal slots */
  mods: ModCost[]
  /** Aura (frames) or stance (melee) */
  special?: { slotPol: string; mod?: { pol: string; base: number } }
  exilus?: { slotPol: string; mod?: ModCost }
  /** Capacity for a given total number of formas (handles catalyst and forma-gated rank 40) */
  capacity: (formas: number) => number
  /** Formas beyond this are not explored */
  maxFormas?: number
}

export interface SlotPlan {
  /** index in input.mods, or null for an empty slot */
  mod: number | null
  from: string
  to: string
  cost: number
}

export interface FormaResult {
  feasible: boolean
  formas: number
  polarizations: number
  capacity: number
  used: number
  free: number
  slots: SlotPlan[]
  special?: { from: string; to: string; bonus: number }
  exilus?: { from: string; to: string; cost: number }
}

interface NormalTable {
  /** best[f] = min cost of all normal mods using at most f repolarizations (Infinity when impossible) */
  best: number[]
  plan: (f: number) => SlotPlan[]
}

function solveNormal(slots: string[], mods: ModCost[]): NormalTable {
  const n = slots.length
  const m = mods.length
  const full = (1 << m) - 1
  const F = n + 1
  const INF = Number.POSITIVE_INFINITY
  // layers[j] = dp after processing j slots; size (1<<m)*F
  const layers: Float64Array[] = []
  const choice: Int16Array[] = [] // encodes mod index * 2 + repol, or -1 empty
  let cur = new Float64Array((full + 1) * F).fill(INF)
  cur[0] = 0
  layers.push(cur)
  for (let j = 0; j < n; j++) {
    const next = new Float64Array((full + 1) * F).fill(INF)
    const ch = new Int16Array((full + 1) * F).fill(-2)
    for (let mask = 0; mask <= full; mask++) {
      for (let f = 0; f < F; f++) {
        const v = cur[mask * F + f]
        if (v === INF) continue
        // leave slot empty
        const idxE = mask * F + f
        if (v < next[idxE]) {
          next[idxE] = v
          ch[idxE] = -1
        }
        for (let i = 0; i < m; i++) {
          if (mask & (1 << i)) continue
          const nm = mask | (1 << i)
          // keep slot polarity
          const keep = v + slotCost(mods[i], slots[j])
          const idxK = nm * F + f
          if (keep < next[idxK]) {
            next[idxK] = keep
            ch[idxK] = i * 2
          }
          // repolarize slot to the mod polarity
          if (f + 1 < F && slots[j] !== mods[i].pol && slots[j] !== 'universal') {
            const repol = v + Math.ceil(mods[i].cost / 2)
            const idxR = nm * F + f + 1
            if (repol < next[idxR]) {
              next[idxR] = repol
              ch[idxR] = i * 2 + 1
            }
          }
        }
      }
    }
    layers.push(next)
    choice.push(ch)
    cur = next
  }
  const exact: number[] = []
  for (let f = 0; f < F; f++) exact.push(cur[full * F + f])
  const best: number[] = []
  const bestF: number[] = []
  for (let f = 0; f < F; f++) {
    const prev = f > 0 ? best[f - 1] : INF
    if (exact[f] < prev) {
      best.push(exact[f])
      bestF.push(f)
    } else {
      best.push(prev)
      bestF.push(f > 0 ? bestF[f - 1] : 0)
    }
  }
  const plan = (fMax: number): SlotPlan[] => {
    let f = bestF[Math.min(fMax, F - 1)]
    let mask = full
    const out: SlotPlan[] = new Array(n)
    for (let j = n - 1; j >= 0; j--) {
      const c = choice[j][mask * F + f]
      if (c === -1 || c === -2) {
        out[j] = { mod: null, from: slots[j], to: slots[j], cost: 0 }
        continue
      }
      const i = c >> 1
      const repol = c & 1
      const to = repol ? mods[i].pol : slots[j]
      out[j] = { mod: i, from: slots[j], to, cost: repol ? Math.ceil(mods[i].cost / 2) : slotCost(mods[i], slots[j]) }
      mask &= ~(1 << i)
      if (repol) f--
    }
    return out
  }
  return { best, plan }
}

export function optimizeFormas(input: FormaInput): FormaResult {
  const { slots, mods } = input
  if (mods.length > slots.length) throw new Error('More mods than slots')
  const normal = solveNormal(slots, mods)

  // Options for the special (aura/stance) slot: [formasUsed, bonus, newPol]
  const specialOpts: Array<[number, number, string]> = []
  if (input.special) {
    const { slotPol, mod } = input.special
    if (!mod) specialOpts.push([0, 0, slotPol])
    else {
      specialOpts.push([0, auraBonus(mod.base, mod.pol, slotPol), slotPol])
      if (slotPol !== mod.pol && slotPol !== 'universal') specialOpts.push([1, mod.base * 2, mod.pol])
    }
  } else specialOpts.push([0, 0, ''])

  const exilusOpts: Array<[number, number, string]> = []
  if (input.exilus) {
    const { slotPol, mod } = input.exilus
    if (!mod) exilusOpts.push([0, 0, slotPol])
    else {
      exilusOpts.push([0, slotCost(mod, slotPol), slotPol])
      if (slotPol !== mod.pol && slotPol !== 'universal') exilusOpts.push([1, Math.ceil(mod.cost / 2), mod.pol])
    }
  } else exilusOpts.push([0, 0, ''])

  const maxF = input.maxFormas ?? slots.length + 2 + 10
  let fallback: FormaResult | null = null
  for (let F = 0; F <= maxF; F++) {
    const cap = input.capacity(F)
    let best: { free: number; k: number; s: (typeof specialOpts)[number]; e: (typeof exilusOpts)[number] } | null = null
    for (const s of specialOpts) {
      for (const e of exilusOpts) {
        const k = F - s[0] - e[0]
        if (k < 0) continue
        const nc = normal.best[Math.min(k, normal.best.length - 1)]
        if (!Number.isFinite(nc)) continue
        const free = cap + s[1] - e[1] - nc
        if (!best || free > best.free) best = { free, k, s, e }
      }
    }
    if (!best) continue
    const plan = normal.plan(best.k)
    const result: FormaResult = {
      feasible: best.free >= 0,
      formas: F,
      polarizations: plan.filter((p) => p.from !== p.to).length + best.s[0] + best.e[0],
      capacity: cap + best.s[1],
      used: cap + best.s[1] - best.free,
      free: best.free,
      slots: plan,
      special: input.special ? { from: input.special.slotPol, to: best.s[2], bonus: best.s[1] } : undefined,
      exilus: input.exilus ? { from: input.exilus.slotPol, to: best.e[2], cost: best.e[1] } : undefined,
    }
    if (result.feasible) return { ...result, formas: Math.max(F, result.polarizations) }
    if (!fallback || result.free > fallback.free) fallback = result
  }
  return fallback ?? {
    feasible: false,
    formas: 0,
    polarizations: 0,
    capacity: input.capacity(0),
    used: 0,
    free: input.capacity(0),
    slots: [],
  }
}

/** Slot layout by category. */
export function slotLayout(cat: string): { normal: number; special: 'aura' | 'stance' | null; exilus: boolean } {
  switch (cat) {
    case 'Warframes':
      return { normal: 8, special: 'aura', exilus: true }
    case 'Melee':
      return { normal: 8, special: 'stance', exilus: true }
    case 'Primary':
    case 'Secondary':
      return { normal: 8, special: null, exilus: true }
    case 'Companions':
      return { normal: 10, special: null, exilus: false }
    case 'Necramechs':
      return { normal: 12, special: null, exilus: false }
    default:
      return { normal: 8, special: null, exilus: false }
  }
}

/**
 * Capacity for `formas` formas.
 * Weapons with rank 40 (Kuva, Tenet, Coda...) gain 2 ranks per forma, from 30 up to 40.
 */
export function capacityFn(rank: number, potato: boolean, formaGated: boolean) {
  const mult = potato ? 2 : 1
  return (formas: number) => mult * (formaGated ? Math.min(rank, 30 + 2 * formas) : rank)
}
