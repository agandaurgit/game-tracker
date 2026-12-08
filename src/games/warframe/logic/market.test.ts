import { describe, expect, it } from 'vitest'
import { parseStats, parseTop } from './market'
import { slugify } from './slug'

describe('parseTop', () => {
  it('takes the lowest online sell and highest online buy', () => {
    const json = {
      apiVersion: '0.1',
      data: {
        sell: [
          { platinum: 52, quantity: 1, user: { status: 'ingame' } },
          { platinum: 50, quantity: 1, user: { status: 'online' } },
          { platinum: 10, quantity: 1, user: { status: 'offline' } },
        ],
        buy: [
          { platinum: 40, user: { status: 'ingame' } },
          { platinum: 45, user: { status: 'online' } },
        ],
      },
    }
    expect(parseTop(json)).toEqual({ sell: 50, buy: 45, sellers: 2 })
  })
  it('handles empty answers', () => {
    expect(parseTop({ data: { sell: [], buy: [] } })).toEqual({ sell: null, buy: null, sellers: 0 })
    expect(parseTop(null)).toEqual({ sell: null, buy: null, sellers: 0 })
  })
})

describe('parseStats', () => {
  it('computes volume-weighted averages', () => {
    const json = {
      payload: {
        statistics_closed: {
          '48hours': [
            { volume: 10, avg_price: 50 },
            { volume: 30, avg_price: 54 },
          ],
          '90days': [{ volume: 100, avg_price: 60 }],
        },
      },
    }
    expect(parseStats(json)).toEqual({ avg48h: 53, avg90d: 60, volume48h: 40, volume90d: 100 })
  })
})

describe('slugify', () => {
  it('matches warframe.market url names', () => {
    expect(slugify('Ash Prime Set')).toBe('ash_prime_set')
    expect(slugify("Nikana Prime")).toBe('nikana_prime')
    expect(slugify('Ack & Brunt')).toBe('ack_and_brunt')
    expect(slugify("Kavasa Prime Kubrow Collar")).toBe('kavasa_prime_kubrow_collar')
  })
})
