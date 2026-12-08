/**
 * NOTE: warframe.market blocks requests coming from Cloudflare Workers (HTTP 403). Use deno-proxy.ts instead.
 * Optional Cloudflare Worker: forwards read-only requests to the warframe.market API
 * and adds the CORS headers browsers need. Only needed if direct calls are blocked.
 *
 * Optional variable ALLOWED_ORIGIN (e.g. https://<user>.github.io) restricts which site may use it.
 */
const API = 'https://api.warframe.market'

export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || '*'
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors })

    const url = new URL(request.url)
    if (!/^\/v[12]\//.test(url.pathname)) return new Response('Not found', { status: 404, headers: cors })

    let upstream
    try {
      upstream = await fetch(API + url.pathname + url.search, {
        headers: { Accept: 'application/json', Platform: 'pc', Language: 'en', 'User-Agent': 'game-tracker-proxy' },
        cf: { cacheTtl: 60, cacheEverything: true },
      })
    } catch (e) {
      return new Response(JSON.stringify({ error: `warframe.market unreachable: ${e}` }), {
        status: 502,
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }
    const headers = new Headers(cors)
    headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/json')
    headers.set('Cache-Control', 'public, max-age=60')
    return new Response(upstream.body, { status: upstream.status, headers })
  },
}
