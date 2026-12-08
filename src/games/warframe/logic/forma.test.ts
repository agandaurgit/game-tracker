import { describe, expect, it } from 'vitest'
import { auraBonus, capacityFn, optimizeFormas, slotCost } from './forma'

const empty8 = () => Array(8).fill('')

describe('slotCost', () => {
  it('halves matching, raises mismatching, rounds up', () => {
    expect(slotCost({ pol: 'madurai', cost: 15 }, 'madurai')).toBe(8)
    expect(slotCost({ pol: 'madurai', cost: 15 }, '')).toBe(15)
    expect(slotCost({ pol: 'madurai', cost: 15 }, 'vazarin')).toBe(19)
    expect(slotCost({ pol: 'madurai', cost: 15 }, 'universal')).toBe(8)
  })
  it('aura bonus', () => {
    expect(auraBonus(9, 'madurai', 'madurai')).toBe(18)
    expect(auraBonus(9, 'madurai', '')).toBe(9)
    expect(auraBonus(9, 'madurai', 'naramon')).toBe(7)
  })
})

describe('optimizeFormas', () => {
  it('needs no forma when everything fits', () => {
    const r = optimizeFormas({ slots: empty8(), mods: Array(8).fill({ pol: 'madurai', cost: 7 }), capacity: capacityFn(30, true, false) })
    expect(r.feasible).toBe(true)
    expect(r.formas).toBe(0)
    expect(r.used).toBe(56)
    expect(r.free).toBe(4)
  })

  it('needs exactly 2 formas', () => {
    // 8 mods of 9 = 72 > 60. Each forma saves 9 - 5 = 4. Need 12 saved -> 3? 72-60 = 12 -> 3 formas.
    // Use 7 mods of 9 + 1 of 6 = 69 -> 9 over -> 3 formas (4 each = 12 >= 9)... pick a 2-forma case instead:
    // 6 mods of 10 + 2 of 2 = 64 -> 4 over; one forma saves 5 -> 1 forma.
    const one = optimizeFormas({
      slots: empty8(),
      mods: [...Array(6).fill({ pol: 'madurai', cost: 10 }), ...Array(2).fill({ pol: 'vazarin', cost: 2 })],
      capacity: capacityFn(30, true, false),
    })
    expect(one.formas).toBe(1)
    // 8 mods of 10 = 80 -> 20 over; one forma saves 5 -> 4 formas
    const four = optimizeFormas({ slots: empty8(), mods: Array(8).fill({ pol: 'madurai', cost: 10 }), capacity: capacityFn(30, true, false) })
    expect(four.formas).toBe(4)
    expect(four.feasible).toBe(true)
    expect(four.slots.filter((s) => s.to === 'madurai').length).toBe(4)
    // 2 formas: 70 total -> 10 over -> 2 formas
    const two = optimizeFormas({
      slots: empty8(),
      mods: [...Array(6).fill({ pol: 'madurai', cost: 10 }), ...Array(2).fill({ pol: 'naramon', cost: 5 })],
      capacity: capacityFn(30, true, false),
    })
    expect(two.formas).toBe(2)
  })

  it('uses existing polarities and moves mods to them', () => {
    const slots = ['madurai', 'vazarin', '', '', '', '', '', '']
    const mods = [...Array(7).fill({ pol: 'madurai', cost: 10 }), { pol: 'vazarin', cost: 10 }]
    // innate: one madurai slot (10->5), one vazarin (10->5): 80 - 10 = 70 -> need 2 more formas
    const r = optimizeFormas({ slots, mods, capacity: capacityFn(30, true, false) })
    expect(r.formas).toBe(2)
    expect(r.slots[1].mod).not.toBeNull()
    expect(mods[r.slots[1].mod!].pol).toBe('vazarin')
  })

  it('counts aura bonus and aura forma', () => {
    const mods = Array(8).fill({ pol: 'madurai', cost: 10 }) // 80
    const r = optimizeFormas({
      slots: empty8(),
      mods,
      special: { slotPol: 'naramon', mod: { pol: 'madurai', base: 9 } },
      capacity: capacityFn(30, true, false),
    })
    // without aura forma: 60 + 7 = 67 -> 13 over -> 3 formas (15). With aura forma: 60 + 18 = 78 -> 2 over -> 1 + 1 = 2
    expect(r.formas).toBe(2)
    expect(r.special?.to).toBe('madurai')
  })

  it('reports infeasible builds', () => {
    const r = optimizeFormas({ slots: empty8(), mods: Array(8).fill({ pol: 'madurai', cost: 16 }), capacity: capacityFn(30, false, false) })
    expect(r.feasible).toBe(false)
  })

  it('forma-gated rank 40 weapons gain capacity per forma', () => {
    const cap = capacityFn(40, true, true)
    expect(cap(0)).toBe(60)
    expect(cap(5)).toBe(80)
    expect(cap(9)).toBe(80)
    // 8 mods of 9 = 72 -> 12 over at 60. 2 formas: 64 cap, saves 8 -> 64 used: fits
    const r = optimizeFormas({ slots: empty8(), mods: Array(8).fill({ pol: 'madurai', cost: 9 }), capacity: cap })
    expect(r.formas).toBe(2)
    expect(r.feasible).toBe(true)
  })
})
