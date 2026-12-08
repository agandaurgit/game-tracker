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

describe('fetchTop errors', () => {
  it('reports a blocked (network/CORS) error', async () => {
    const { fetchTop, isBlockedError } = await import('./market')
    const orig = globalThis.fetch
    globalThis.fetch = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch
    try {
      await expect(fetchTop('blocked_test_item', '', true)).rejects.toSatisfy(isBlockedError)
    } finally {
      globalThis.fetch = orig
    }
  })
  it('uses the proxy base URL when given', async () => {
    const { fetchTop } = await import('./market')
    const orig = globalThis.fetch
    const calls: string[] = []
    globalThis.fetch = ((url: string) => {
      calls.push(url)
      return Promise.resolve(new Response(JSON.stringify({ data: { sell: [{ platinum: 7 }], buy: [] } })))
    }) as typeof fetch
    try {
      const top = await fetchTop('proxy_test_item', 'https://p.example.dev/', true)
      expect(top.sell).toBe(7)
      expect(calls[0]).toBe('https://p.example.dev/v2/orders/item/proxy_test_item/top')
    } finally {
      globalThis.fetch = orig
    }
  })
})

describe('describeHttpError', () => {
  it('explains a proxy blocked by warframe.market', async () => {
    const { describeHttpError } = await import('./market')
    const html = new Response('<html><title>Attention Required! | Cloudflare</title></html>', { status: 403 })
    expect(await describeHttpError(html, true)).toMatch(/Proxy reached, but warframe.market refuses it \(HTTP 403: blocked by Cloudflare\)/)
    const proxied = new Response(JSON.stringify({ error: 'blocked by warframe.market (HTTP 403)' }), { status: 403 })
    expect(await describeHttpError(proxied, true)).toMatch(/blocked by warframe.market/)
    expect(await describeHttpError(new Response('', { status: 404 }), false)).toBe('Item not found on warframe.market')
    expect(await describeHttpError(new Response('{"error":"x"}', { status: 500 }), true)).toBe('HTTP 500: x')
  })
})
