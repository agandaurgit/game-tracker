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

describe('price snapshot', () => {
  const snap = { v: 1 as const, at: '2026-12-08T12:00:00Z', platform: 'pc', ids: {}, p: { ash_prime_set: [49, 45, 52.5, 55] as [number, number, number, number] } }

  it('serves prices from the snapshot when no proxy is set', async () => {
    const { setSnapshotForTests } = await import('./snapshot')
    const { fetchTop, fetchStats } = await import('./market')
    setSnapshotForTests(snap)
    const top = await fetchTop('ash_prime_set')
    expect(top).toMatchObject({ sell: 49, buy: 45, source: 'snapshot' })
    expect(await fetchStats('ash_prime_set')).toMatchObject({ avg48h: 52.5, avg90d: 55 })
    expect((await fetchTop('unknown_item')).sell).toBeNull()
  })

  it('falls back to the snapshot when the proxy fails', async () => {
    const { setSnapshotForTests } = await import('./snapshot')
    const { fetchTop } = await import('./market')
    setSnapshotForTests(snap)
    const orig = globalThis.fetch
    globalThis.fetch = (() => Promise.resolve(new Response('blocked', { status: 403 }))) as typeof fetch
    try {
      expect(await fetchTop('ash_prime_set', 'https://proxy.example')).toMatchObject({ sell: 49, source: 'snapshot', avg48h: 52.5, avg90d: 55 })
    } finally {
      globalThis.fetch = orig
      setSnapshotForTests(null)
    }
  })
})

describe('proxy circuit breaker', () => {
  it('stops calling a failing proxy and serves the snapshot with averages', async () => {
    const { setSnapshotForTests } = await import('./snapshot')
    const { fetchTop, proxyFailure, resetProxyFailure } = await import('./market')
    setSnapshotForTests({ v: 1, at: '2026-12-08T12:00:00Z', platform: 'pc', ids: {}, p: { a_set: [10, 8, 11, 12], b_set: [20, 18, 21, 22] } })
    resetProxyFailure()
    let calls = 0
    const orig = globalThis.fetch
    globalThis.fetch = (() => (calls++, Promise.resolve(new Response('blocked', { status: 403 })))) as typeof fetch
    try {
      expect(await fetchTop('a_set', 'https://proxy.example')).toMatchObject({ sell: 10, avg48h: 11, avg90d: 12 })
      expect(proxyFailure()).toBeTruthy()
      const before = calls
      expect(await fetchTop('b_set', 'https://proxy.example')).toMatchObject({ sell: 20, buy: 18, avg90d: 22 })
      expect(calls).toBe(before)
    } finally {
      globalThis.fetch = orig
      resetProxyFailure()
      setSnapshotForTests(null)
    }
  })
})

describe('applySlugFixes', () => {
  it('replaces slugs with the market catalog ones', async () => {
    const { applySlugFixes } = await import('../data/db')
    const raw = {
      version: '', generatedAt: '', items: [], resources: {}, relics: {},
      recipes: { R: { result: 'X', name: 'X Blueprint', num: 1, credits: 0, time: 0, ing: [], tradable: true, slug: 'wrong' } },
      parts: { P: { name: 'X Part', tradable: true } },
    }
    applySlugFixes(raw, { v: 1, at: '', platform: 'pc', ids: { R: 'x_blueprint', P: 'x_part' }, p: {} })
    expect(raw.recipes.R.slug).toBe('x_blueprint')
    expect((raw.parts.P as { slug?: string }).slug).toBe('x_part')
  })
})
