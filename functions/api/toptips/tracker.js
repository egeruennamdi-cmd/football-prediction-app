/**
 * DeepPredictBet — Top Tips Algorithmic Tracker Continuous API
 * Endpoint: /api/toptips/tracker
 *
 * Integrates directly with the shared USERS_KV discovery ledger & 15-minute Cloudflare
 * Scheduled Cron Worker, executing DP-v3.4 Verified Empirical Model qualification,
 * immutable publication snapshot persistence, automatic verified settlement, and
 * server-side paginated querying with strict RBAC protection.
 */

import {
  readDiscoveryState,
  runContinuousDiscoveryCycle
} from '../scout/_discoveryEngine.js';
import {
  readTopTipsState,
  syncTopTipsSnapshotsAndSettlement,
  queryTopTipsTracker
} from './_topTipsEngine.js';
import { verifyAdminAuthorization } from '../integrations/telegram/_adminAuth.js';

function jsonHeaders(cacheSeconds = 0) {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
    'Cache-Control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-cache, no-store, must-revalidate'
  };
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: jsonHeaders(0) });
  }

  const kv = env && env.USERS_KV ? env.USERS_KV : null;

  let isAdmin = false;
  if (request.headers.get('Authorization') || request.headers.get('X-Admin-Key')) {
    try {
      const auth = await verifyAdminAuthorization(context);
      isAdmin = Boolean(auth && auth.authorized);
    } catch (e) {
      isAdmin = false;
    }
  }

  // --------------------------------------------------------------------------
  // GET: Paginated DP-v3.4 Top Tips, Future Fixtures, Settled Track Record & Analytics
  // --------------------------------------------------------------------------
  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      let discoveryState = await readDiscoveryState(kv);

      // Cold-start or stale discovery hydration while enabled
      const fixtureCount = Object.keys(discoveryState.fixturesMap || {}).length;
      const lastScanMs = discoveryState.config.lastScanAt ? Date.parse(discoveryState.config.lastScanAt) : 0;
      const refreshMs = Math.max(5, Number(discoveryState.config.refreshIntervalMinutes || 15)) * 60000;
      const isCold = fixtureCount === 0 && !discoveryState.config.lastSuccessfulScanAt;
      const isStale = discoveryState.config.enabled && (!lastScanMs || (Date.now() - lastScanMs) > refreshMs);

      if (discoveryState.config.enabled && (isCold || isStale)) {
        await runContinuousDiscoveryCycle(env, {
          trigger: isCold ? 'TOPTIPS_COLD_START' : 'TOPTIPS_STALE_REFRESH',
          includeDeepHorizon: true,
          batchSize: isCold ? 12 : 10,
          prioritySlug: url.searchParams.get('competition') || undefined
        });
        discoveryState = await readDiscoveryState(kv);
      }

      let topTipsState = await readTopTipsState(kv);

      // Auto-sync Top Tips snapshots & settlements whenever discovery ledger is newer than last Top Tips sync
      const discScanMs = discoveryState.config.lastSuccessfulScanAt ? Date.parse(discoveryState.config.lastSuccessfulScanAt) : 0;
      const ttSyncMs = topTipsState.meta?.lastSyncedAt ? Date.parse(topTipsState.meta.lastSyncedAt) : 0;
      if (!ttSyncMs || (discScanMs > ttSyncMs) || (Object.keys(topTipsState.snapshotsMap || {}).length === 0 && fixtureCount > 0)) {
        const synced = await syncTopTipsSnapshotsAndSettlement(env, {
          discoveryState,
          trigger: 'AUTO_SYNC_ON_READ'
        });
        topTipsState = {
          snapshotsMap: synced.snapshotsMap,
          settledMap: synced.settledMap,
          meta: synced.meta
        };
      }

      const payload = queryTopTipsTracker(discoveryState, topTipsState, {
        tab: url.searchParams.get('tab') || 'today',
        horizon: url.searchParams.get('horizon') || 'all',
        source: url.searchParams.get('source') || 'ALL',
        country: url.searchParams.get('country') || 'ALL',
        competition: url.searchParams.get('competition') || 'ALL',
        market: url.searchParams.get('market') || 'all',
        minProb: url.searchParams.get('minProb') ?? undefined,
        minEv: url.searchParams.get('minEv') ?? undefined,
        minOdds: url.searchParams.get('minOdds') ?? undefined,
        maxOdds: url.searchParams.get('maxOdds') ?? undefined,
        valueOnly: url.searchParams.get('valueOnly') || 'false',
        search: url.searchParams.get('search') || '',
        sort: url.searchParams.get('sort') || 'rank',
        period: url.searchParams.get('period') || '30d',
        timezone: url.searchParams.get('timezone') || 'UTC',
        page: url.searchParams.get('page') || '1',
        pageSize: url.searchParams.get('pageSize') || '25'
      });

      if (!isAdmin) {
        payload.scanLogs = [];
        payload.scoutingState.lastError = payload.scoutingState.consecutiveFailures > 0
          ? 'Provider feed temporarily delayed; displaying preserved verified selections.'
          : null;
      }
      payload.isAdminView = isAdmin;

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: jsonHeaders(0)
      });
    } catch (err) {
      return new Response(JSON.stringify({
        success: false,
        error: isAdmin ? (err && err.message ? err.message : 'Top Tips query error') : 'Unable to load Top Tips right now.'
      }), {
        status: 500,
        headers: jsonHeaders(0)
      });
    }
  }

  // --------------------------------------------------------------------------
  // POST: Manual Refresh / Priority Competition Sync / Admin Deep Discover
  // --------------------------------------------------------------------------
  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid JSON request body.' }), {
        status: 400,
        headers: jsonHeaders(0)
      });
    }

    const action = String(body.action || 'REFRESH').toUpperCase().trim();
    const adminOnly = ['DEEP_DISCOVER', 'SYNC_NOW'];

    if (adminOnly.includes(action)) {
      const authCheck = await verifyAdminAuthorization(context);
      if (!authCheck.authorized) {
        return new Response(JSON.stringify({
          success: false,
          error: authCheck.error || 'Administrator authorization required.'
        }), { status: authCheck.statusCode || 403, headers: jsonHeaders(0) });
      }
      isAdmin = true;
    }

    const discoveryState = await readDiscoveryState(kv);

    if (['REFRESH', 'SCAN_NOW', 'DEEP_DISCOVER', 'SYNC_NOW'].includes(action)) {
      const lastScanMs = discoveryState.config.lastScanAt ? Date.parse(discoveryState.config.lastScanAt) : 0;
      const prioritySlug = body.competition && body.competition !== 'ALL' ? String(body.competition) : undefined;

      if (!isAdmin && !prioritySlug && lastScanMs && (Date.now() - lastScanMs) < 60000) {
        const topTipsState = await readTopTipsState(kv);
        const payload = queryTopTipsTracker(discoveryState, topTipsState, {
          tab: body.tab || 'upcoming',
          horizon: body.horizon || 'all',
          timezone: body.timezone || 'UTC'
        });
        payload.scanLogs = [];
        payload.cooldownApplied = true;
        payload.message = 'Latest verified DP-v3.4 snapshot returned (synced less than 60 seconds ago).';
        return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
      }

      if (action !== 'SYNC_NOW') {
        await runContinuousDiscoveryCycle(env, {
          trigger: action === 'DEEP_DISCOVER' ? 'TOPTIPS_DEEP_DISCOVER' : 'TOPTIPS_REFRESH',
          includeDeepHorizon: true,
          forceEvenIfPaused: isAdmin,
          batchSize: action === 'DEEP_DISCOVER' ? 14 : 10,
          prioritySlug
        });
      }

      const freshDiscovery = await readDiscoveryState(kv);
      const synced = await syncTopTipsSnapshotsAndSettlement(env, {
        discoveryState: freshDiscovery,
        trigger: action
      });

      const payload = queryTopTipsTracker(freshDiscovery, {
        snapshotsMap: synced.snapshotsMap,
        settledMap: synced.settledMap,
        meta: synced.meta
      }, {
        tab: body.tab || 'upcoming',
        horizon: body.horizon || 'all',
        source: body.source || 'ALL',
        country: body.country || 'ALL',
        competition: body.competition || 'ALL',
        timezone: body.timezone || 'UTC',
        page: body.page || 1,
        pageSize: body.pageSize || 25
      });

      if (!isAdmin) payload.scanLogs = [];
      payload.actionPerformed = action;
      payload.syncMeta = synced.meta;
      payload.message = `Top Tips DP-v3.4 synchronised: ${payload.counts.upcomingQualified} qualified tips (${payload.counts.todayQualified} today), ${payload.counts.settledTotal} settled, ${payload.counts.futureFixturesDiscovered} future fixtures monitored.`;
      return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
    }

    return new Response(JSON.stringify({ success: false, error: `Unsupported action: ${action}` }), {
      status: 400,
      headers: jsonHeaders(0)
    });
  }

  return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
    status: 405,
    headers: jsonHeaders(0)
  });
}
