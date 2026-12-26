/**
 * Cloudflare Pages Function: /api/standings
 *
 * DeepPredictBet Dynamic League & Tournament Standings Intelligence API
 *  - GET  /api/standings?slug=eng.1[&season=2026][&includeStats=1][&includeLeaders=1]
 *  - GET  /api/standings?league=39[&country=England][&season=2026]  (100% backward compatible!)
 *  - GET  /api/standings?mode=registry   (Central competition catalog + live provider coverage)
 *  - GET  /api/standings?mode=health     (Provider health & background cron sync telemetry)
 *  - GET  /api/standings?mode=multi&slugs=eng.1,esp.1,ita.1,ger.1,fra.1  (Multi-competition snapshot)
 *  - POST /api/standings                 (Admin-only manual refresh / batch sync)
 *
 * ZERO fabricated standings: returns honest unavailable state when providers do not supply standings.
 */

import {
  fetchStandingsIntelligence,
  getMasterCompetitionCatalog,
  getStandingsProviderHealth,
  runScheduledStandingsSync,
  STANDINGS_KV_KEYS
} from './standings/_standingsEngine.js';
import { verifyAdminAuthorization } from './integrations/telegram/_adminAuth.js';

function jsonResponse(payload, { status = 200, cacheControl = 'public, max-age=180, s-maxage=180' } = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': cacheControl,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key'
    }
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key'
      }
    });
  }

  const url = new URL(request.url);

  // ── ADMIN-ONLY MANUAL REFRESH / BATCH SYNC (POST /api/standings) ─────────
  if (method === 'POST') {
    const auth = await verifyAdminAuthorization(context);
    if (!auth.authorized) {
      return jsonResponse(
        { success: false, error: auth.error || 'Administrator privileges required.' },
        { status: auth.statusCode || 401, cacheControl: 'no-store' }
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch (e) {}

    const action = String(body.action || 'refresh').toLowerCase();
    if (action === 'sync_batch') {
      const batchSize = Math.min(6, Math.max(1, Number(body.batchSize) || 3));
      const syncRes = await runScheduledStandingsSync(env, { trigger: 'ADMIN_MANUAL', batchSize });
      return jsonResponse({ success: syncRes.ok, action: 'sync_batch', ...syncRes }, { cacheControl: 'no-store' });
    }

    const refreshed = await fetchStandingsIntelligence(env, {
      slug: body.slug || url.searchParams.get('slug') || '',
      league: body.league || url.searchParams.get('league') || '',
      country: body.country || url.searchParams.get('country') || '',
      name: body.name || '',
      season: body.season || url.searchParams.get('season') || null,
      includeStats: body.includeStats !== false,
      includeLeaders: body.includeLeaders !== false,
      refresh: true
    });
    return jsonResponse({ ...refreshed, adminRefreshed: true }, { cacheControl: 'no-store' });
  }

  // ── GET ROUTES ───────────────────────────────────────────────────────────
  const mode = String(url.searchParams.get('mode') || '').toLowerCase().trim();

  // 1. Registry & Live Coverage Catalog
  if (mode === 'registry' || mode === 'catalog') {
    const catalog = getMasterCompetitionCatalog();
    const health = await getStandingsProviderHealth(env);
    let syncedEntries = {};
    if (env && env.USERS_KV) {
      try {
        const idx = await env.USERS_KV.get(STANDINGS_KV_KEYS.REGISTRY_INDEX, { type: 'json' });
        if (idx && idx.entries) syncedEntries = idx.entries;
      } catch (e) {}
    }

    const competitions = catalog.map(c => {
      const synced = syncedEntries[c.id] || null;
      return {
        ...c,
        synced: synced ? {
          standingsAvailable: synced.standingsAvailable,
          availabilityStatus: synced.availabilityStatus,
          format: synced.format,
          season: synced.season,
          seasonDisplay: synced.seasonDisplay,
          teamCount: synced.teamCount,
          groupCount: synced.groupCount,
          hasLeaders: synced.hasLeaders,
          provider: synced.provider,
          lastSyncedAt: synced.lastSyncedAt
        } : null
      };
    });

    return jsonResponse({
      success: true,
      mode: 'registry',
      totalCompetitions: competitions.length,
      espnLiveMappedCount: competitions.filter(c => c.espnSlug).length,
      apiOnlyMappedCount: competitions.filter(c => !c.espnSlug && c.apiId).length,
      competitions,
      providerHealth: health
    }, { cacheControl: 'public, max-age=300, s-maxage=300' });
  }

  // 2. Provider Health & Sync Diagnostics
  if (mode === 'health') {
    const health = await getStandingsProviderHealth(env);
    return jsonResponse({ success: true, mode: 'health', ...health }, { cacheControl: 'no-cache' });
  }

  // 3. Multi-Competition Standings Summary (for Multi-Competition Standings Social Graphics)
  if (mode === 'multi') {
    const rawSlugs = String(url.searchParams.get('slugs') || 'eng.1,esp.1,ita.1,ger.1,fra.1')
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 6);
    const limitPerLeague = Math.min(10, Math.max(3, Number(url.searchParams.get('top')) || 5));

    const results = await Promise.all(rawSlugs.map(async (sl) => {
      const data = await fetchStandingsIntelligence(env, {
        slug: sl,
        includeStats: false,
        includeLeaders: false
      });
      return {
        slug: sl,
        standingsAvailable: Boolean(data.standingsAvailable),
        competition: data.competition,
        seasonDisplay: data.seasonDisplay,
        matchweek: data.matchweek,
        format: data.format,
        standings: (data.standings || []).slice(0, limitPerLeague),
        syncMeta: data.syncMeta
      };
    }));

    return jsonResponse({
      success: results.some(r => r.standingsAvailable),
      mode: 'multi',
      count: results.length,
      competitions: results
    }, { cacheControl: 'public, max-age=300, s-maxage=300' });
  }

  // 4. Primary Competition Standings Intelligence Lookup
  const slug = url.searchParams.get('slug') || '';
  const league = url.searchParams.get('league') || '';
  const country = url.searchParams.get('country') || '';
  const name = url.searchParams.get('name') || '';
  const season = url.searchParams.get('season') || null;
  const includeStats = url.searchParams.get('includeStats') !== '0';
  const includeLeaders = url.searchParams.get('includeLeaders') !== '0';

  // Edge Cache lookup (when not requesting forced bypass)
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  if (cache && url.searchParams.get('nocache') !== '1') {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    } catch (e) {}
  }

  const data = await fetchStandingsIntelligence(env, {
    slug,
    league,
    country,
    name,
    season,
    includeStats,
    includeLeaders,
    refresh: false
  });

  const maxAge = data.standingsAvailable && !data.syncMeta?.isStale
    ? Math.min(600, Math.max(120, Number(data.syncMeta?.ttlSeconds) || 300))
    : 60;

  const response = jsonResponse(data, {
    status: 200,
    cacheControl: data.standingsAvailable && !data.syncMeta?.isStale
      ? `public, max-age=${maxAge}, s-maxage=${maxAge}`
      : 'no-cache'
  });

  if (cache && data.standingsAvailable && !data.syncMeta?.isStale && context.waitUntil) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return response;
}
