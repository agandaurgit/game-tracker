/**
 * warframe.market proxy for Deno Deploy (https://dash.deno.com).
 * Forwards read-only requests to the warframe.market API and adds the CORS headers browsers need.
 *
 * Optional environment variable ALLOWED_ORIGIN (e.g. https://<user>.github.io) restricts which site may use it.
 */
const API = 'https://api.warframe.market'

Deno.serve(async (request: Request) => {
  const origin = Deno.env.get('ALLOWED_ORIGIN') || '*'
  const cors: Record<string, string> = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  }
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'GET') return json(405, { error: 'Method not allowed' })

  const url = new URL(request.url)
  if (url.pathname === '/' || url.pathname === '') return json(200, { ok: true, proxy: 'warframe.market' })
  if (!/^\/v[12]\//.test(url.pathname)) return json(404, { error: 'Not found' })

  let upstream: Response
  try {
    upstream = await fetch(API + url.pathname + url.search, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
        Platform: 'pc',
        Language: 'en',
        'User-Agent': 'Mozilla/5.0 (compatible; game-tracker-proxy/1.0)',
      },
    })
  } catch (e) {
    return json(502, { error: `warframe.market unreachable: ${e}` })
  }

  const type = upstream.headers.get('Content-Type') || ''
  if (!upstream.ok && !type.includes('application/json')) {
    // Cloudflare challenge / block page instead of an API answer
    await upstream.body?.cancel()
    const blocked = upstream.status === 403 || upstream.status === 503
    return json(upstream.status, {
      error: blocked ? `blocked by warframe.market (HTTP ${upstream.status})` : `warframe.market answered HTTP ${upstream.status}`,
    })
  }

  const headers = new Headers(cors)
  headers.set('Content-Type', type || 'application/json')
  headers.set('Cache-Control', 'public, max-age=60')
  return new Response(upstream.body, { status: upstream.status, headers })
})
