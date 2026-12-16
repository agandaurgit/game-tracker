import { describe, expect, it } from 'vitest'
import { CHECKLIST } from '../data/checklist'
import { buyTotals, unitPrice, wishlistBuy } from './buylist'
import { parseStats, parseTop } from './market'
import { periodKey, secondsToReset } from './resets'
import type { ItemNeeds } from './crafting'

describe('resets', () => {
  it('daily key changes at 00:00 UTC, weekly on Monday', () => {
    expect(periodKey('daily', new Date('2026-12-16T23:59:59Z'))).toBe('d:2026-12-16')
    expect(periodKey('daily', new Date('2026-12-17T00:00:00Z'))).toBe('d:2026-12-17')
    // 2026-12-14 is a Monday
    expect(periodKey('weekly', new Date('2026-12-20T23:00:00Z'))).toBe('w:2026-12-14')
    expect(periodKey('weekly', new Date('2026-12-21T00:00:00Z'))).toBe('w:2026-12-21')
    expect(periodKey('other', new Date())).toBe('manual')
  })
  it('countdowns', () => {
    expect(secondsToReset('daily', new Date('2026-12-16T23:00:00Z'))).toBe(3600)
    expect(secondsToReset('weekly', new Date('2026-12-20T23:00:00Z'))).toBe(3600)
    expect(secondsToReset('weekly', new Date('2026-12-21T00:00:00Z'))).toBe(7 * 86400)
  })
  it('has the 30 checklist tasks with unique ids', () => {
    expect(CHECKLIST).toHaveLength(30)
    expect(new Set(CHECKLIST.map((t) => t.id)).size).toBe(30)
    expect(CHECKLIST.filter((t) => t.reset === 'daily')).toHaveLength(8)
    expect(CHECKLIST.filter((t) => t.reset === 'weekly')).toHaveLength(18)
  })
})

describe('ranked prices', () => {
  const orders = {
    data: {
      sell: [
        { platinum: 5, rank: 0, user: { status: 'ingame' } },
        { platinum: 120, rank: 5, user: { status: 'ingame' } },
        { platinum: 3, rank: 0, user: { status: 'offline' } },
      ],
      buy: [{ platinum: 100, rank: 5, user: { status: 'online' } }],
    },
  }
  it('parseTop filters by rank', () => {
    expect(parseTop(orders, 0)).toMatchObject({ sell: 5, buy: null })
    expect(parseTop(orders, 5)).toMatchObject({ sell: 120, buy: 100 })
    expect(parseTop(orders).sell).toBe(5)
  })
  it('parseStats keeps one rank (rank 0 by default)', () => {
    const stats = {
      payload: {
        statistics_closed: {
          '48hours': [
            { volume: 10, avg_price: 6, mod_rank: 0 },
            { volume: 2, avg_price: 118, mod_rank: 5 },
          ],
          '90days': [],
        },
      },
    }
    expect(parseStats(stats).avg48h).toBe(6)
    expect(parseStats(stats, 5).avg48h).toBe(118)
  })
})

describe('buy list', () => {
  const prices = new Map([
    ['arcane_energize', { sell: 5, avg48h: 7.5, sellMax: 120, avg48hMax: 118.2 }],
    ['ash_prime_set', { sell: 40, avg48h: 40.7 }],
  ])
  it('unit price follows the rank', () => {
    expect(unitPrice({ rank: 'max' }, prices.get('arcane_energize'))).toEqual({ sell: 120, avg: 118.2 })
    expect(unitPrice({}, prices.get('arcane_energize'))).toEqual({ sell: 5, avg: 7.5 })
  })
  it('totals with quantities, ranks and unknown prices', () => {
    const t = buyTotals(
      [
        { id: 'a', slug: 'arcane_energize', name: 'Arcane Energize', qty: 21, rank: 'r0' },
        { id: 'b', slug: 'arcane_energize', name: 'Arcane Energize', qty: 1, rank: 'max' },
        { id: 'c', slug: 'ash_prime_set', name: 'Ash Prime Set', qty: 2 },
        { id: 'd', slug: 'unknown_item', name: '?', qty: 1 },
      ],
      prices,
    )
    expect(t.sell).toBe(21 * 5 + 120 + 80)
    expect(t.avg).toBe(Math.round(21 * 7.5 + 118.2 + 81.4))
    expect(t.unknownSell).toBe(1)
    expect(t.unknownAvg).toBe(1)
  })
  it('wishlist item: missing parts or full set, with what buying credits', () => {
    const db = {
      recipes: { bpChassis: { name: 'Ash Prime Chassis Blueprint', slug: 'ash_prime_chassis_blueprint' }, bpMain: { name: 'Ash Prime Blueprint' } },
      parts: { barrel: { name: 'Braton Prime Barrel', slug: 'braton_prime_barrel' } },
      itemById: new Map([['ash', { name: 'Ash Prime', slug: 'ash_prime_set' }]]),
    }
    const needs = {
      blueprints: new Map([
        ['bpChassis', 1],
        ['bpMain', 1],
      ]),
      parts: new Map([['barrel', 2]]),
      items: new Map(),
    } as unknown as ItemNeeds
    const w = wishlistBuy(db, 'ash', needs)
    expect(w.parts.map((p) => [p.slug, p.qty])).toEqual([
      ['ash_prime_chassis_blueprint', 1],
      ['braton_prime_barrel', 2],
    ])
    expect(w.parts[1].credit).toEqual([{ kind: 'part', id: 'barrel', count: 2 }])
    expect(w.notBuyable).toEqual(['Ash Prime Blueprint'])
    expect(w.set).toMatchObject({ slug: 'ash_prime_set', credit: [{ kind: 'item', id: 'ash', count: 1 }] })
  })
})
