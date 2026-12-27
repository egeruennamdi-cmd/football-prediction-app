/**
 * Cloudflare Pages Function: /api/media/crest-proxy
 *
 * Same-origin CORS-safe official club crest & competition logo proxy for
 * DeepPredictBet Standings Tables, SVG Graphics & Canvas PNG Exports.
 *
 * Security:
 *  - Strictly allowlists verified football data provider CDN hostnames only
 *    (prevents SSRF / open-proxy abuse).
 *  - Validates response Content-Type is image/* only.
 *  - Caches at Cloudflare Edge for 24 hours for instant zero-latency logo loads.
 */

const ALLOWED_CREST_HOSTS = new Set([
  'a.espncdn.com',
  'a1.espncdn.com',
  'a2.espncdn.com',
  'a3.espncdn.com',
  'a4.espncdn.com',
  's.espncdn.com',
  'media.api-sports.io',
  'media-1.api-sports.io',
  'media-2.api-sports.io',
  'media-3.api-sports.io',
  'media-4.api-sports.io',
  'upload.wikimedia.org'
]);

const ALLOWED_PATH_PREFIXES = [
  '/i/teamlogos/soccer/',
  '/i/leaguelogos/soccer/',
  '/combiner/i',
  '/football/teams/',
  '/football/leagues/',
  '/wikipedia/'
];

export function isAllowedCrestUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_CREST_HOSTS.has(host)) return false;
    if (!ALLOWED_PATH_PREFIXES.some(p => parsed.pathname.startsWith(p))) return false;
    return true;
  } catch (e) {
    return false;
  }
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  }

  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }

  const reqUrl = new URL(request.url);
  const target = reqUrl.searchParams.get('url') || '';
  if (!isAllowedCrestUrl(target)) {
    return new Response(JSON.stringify({ error: 'Blocked: logo URL is not on an approved football provider CDN.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }

  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const cacheKey = new Request(reqUrl.toString(), { method: 'GET' });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    } catch (e) {}
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        'User-Agent': 'DeepPredictBet-CrestProxy/1.0',
        'Accept': 'image/png,image/webp,image/svg+xml,image/*;q=0.8'
      }
    });
    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: `Upstream logo HTTP ${upstream.status}` }), {
        status: upstream.status === 404 ? 404 : 502,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const ct = String(upstream.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('image/')) {
      return new Response(JSON.stringify({ error: 'Upstream response is not an image' }), {
        status: 415,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const body = await upstream.arrayBuffer();
    const res = new Response(body, {
      status: 200,
      headers: {
        'Content-Type': ct,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, immutable',
        'Access-Control-Allow-Origin': '*',
        'X-Crest-Verified': '1'
      }
    });

    if (cache && context.waitUntil) {
      context.waitUntil(cache.put(cacheKey, res.clone()));
    }
    return res;
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Crest fetch failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }
}
