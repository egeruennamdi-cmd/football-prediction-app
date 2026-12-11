/**
 * DeepPredictBet — Match Discovery & Live Calendar Continuous Discovery API
 * Endpoint: /api/calendar/discovery
 *
 * Shares the unified persistent USERS_KV discovery ledger and 15-minute Cloudflare
 * Scheduled Cron Worker with AI Scout — ZERO duplicated databases or polling loops.
 *
 * GET  /api/calendar/discovery
 *   - ?fixtureId=<id> : Resolves a single verified fixture for Match Intel (/match/:id).
 *   - Otherwise queries the unified calendar with strict status isolation:
 *       tab=UPCOMING  (NS/TBD future fixtures ONLY — zero FT/PST/CANC leakage)
 *       tab=LIVE      (LIVE / HALF-TIME only)
 *       tab=COMPLETED (FULL-TIME / AFTER EXTRA TIME / PENALTIES)
 *       tab=ALL       (All verified statuses including disrupted)
 *   - Supports: horizon (today|tomorrow|24h|7d|14d|30d|60d|90d|180d|365d|beyond_365d|all),
 *     source (ALL|TOP_LEAGUES_ELITE|COUNTRY_DIRECTORY), country, competition,
 *     date, dateFrom, dateTo, season, round, status, search, timezone, page, pageSize.
 *
 * POST /api/calendar/discovery
 *   - REFRESH / SCAN_NOW : Cooldown-guarded live discovery sync (supports prioritySlug).
 *   - DEEP_DISCOVER / SYNC_NOW (Admin) : Multi-league deep rolling calendar expansion.
 */

import {
  readDiscoveryState,
  runContinuousDiscoveryCycle,
  queryCalendarFixtures,
  getFixtureById
} from '../scout/_discoveryEngine.js';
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

  // Non-blocking admin authorization check (strict RBAC: raw scan logs & diagnostics are admin-only)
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
  // GET: Single Fixture Lookup (Match Intel) OR Paginated Calendar Query
  // --------------------------------------------------------------------------
  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      let state = await readDiscoveryState(kv);

      const singleId = url.searchParams.get('fixtureId');
      if (singleId) {
        const fixture = getFixtureById(state, singleId);
        if (!fixture) {
          return new Response(JSON.stringify({
            success: false,
            fixture: null,
            error: 'Verified fixture record was not found in the active calendar ledger.'
          }), { status: 404, headers: jsonHeaders(0) });
        }
        return new Response(JSON.stringify({
          success: true,
          fixture,
          lastSuccessfulScanAt: state.config.lastSuccessfulScanAt
        }), { status: 200, headers: jsonHeaders(15) });
      }

      // Auto-hydrate if KV is cold or stale past refresh interval (only while continuous discovery is enabled)
      const totalCount = Object.keys(state.fixturesMap || {}).length;
      const lastScanMs = state.config.lastScanAt ? Date.parse(state.config.lastScanAt) : 0;
      const refreshMs = Math.max(5, Number(state.config.refreshIntervalMinutes || 15)) * 60000;
      const isCold = totalCount === 0 && !state.config.lastSuccessfulScanAt;
      const isStale = state.config.enabled && (!lastScanMs || (Date.now() - lastScanMs) > refreshMs);

      if (state.config.enabled && (isCold || isStale)) {
        await runContinuousDiscoveryCycle(env, {
          trigger: isCold ? 'CALENDAR_COLD_START' : 'CALENDAR_STALE_REFRESH',
          includeDeepHorizon: true,
          batchSize: isCold ? 12 : 10,
          prioritySlug: url.searchParams.get('competition') || undefined
        });
        state = await readDiscoveryState(kv);
      }

      const payload = queryCalendarFixtures(state, {
        tab: url.searchParams.get('tab') || 'UPCOMING',
        horizon: url.searchParams.get('horizon') || 'all',
        source: url.searchParams.get('source') || 'ALL',
        country: url.searchParams.get('country') || 'ALL',
        competition: url.searchParams.get('competition') || 'ALL',
        date: url.searchParams.get('date') || '',
        dateFrom: url.searchParams.get('dateFrom') || '',
        dateTo: url.searchParams.get('dateTo') || '',
        season: url.searchParams.get('season') || 'ALL',
        round: url.searchParams.get('round') || 'ALL',
        status: url.searchParams.get('status') || 'ALL',
        search: url.searchParams.get('search') || '',
        timezone: url.searchParams.get('timezone') || 'UTC',
        page: url.searchParams.get('page') || '1',
        pageSize: url.searchParams.get('pageSize') || '24'
      });

      if (!isAdmin) {
        payload.scanLogs = [];
        payload.calendarState.lastError = payload.calendarState.consecutiveFailures > 0
          ? 'Provider feed temporarily delayed; displaying preserved verified fixtures.'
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
        error: isAdmin ? (err && err.message ? err.message : 'Calendar query error') : 'Unable to load calendar fixtures right now.'
      }), {
        status: 500,
        headers: jsonHeaders(0)
      });
    }
  }

  // --------------------------------------------------------------------------
  // POST: Manual Refresh / Priority Competition Sync / Admin Deep Discovery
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

    const state = await readDiscoveryState(kv);

    if (action === 'REFRESH' || action === 'SCAN_NOW' || action === 'DEEP_DISCOVER' || action === 'SYNC_NOW') {
      const lastScanMs = state.config.lastScanAt ? Date.parse(state.config.lastScanAt) : 0;
      const prioritySlug = body.competition && body.competition !== 'ALL' ? String(body.competition) : undefined;

      // Cooldown guard for non-admin manual refresh (unless requesting a specific competition scan not recently scanned)
      if (!isAdmin && !prioritySlug && lastScanMs && (Date.now() - lastScanMs) < 60000) {
        const payload = queryCalendarFixtures(state, {
          tab: body.tab || 'UPCOMING',
          horizon: body.horizon || 'all',
          timezone: body.timezone || 'UTC'
        });
        payload.scanLogs = [];
        payload.cooldownApplied = true;
        payload.message = 'Latest verified calendar snapshot returned (synced less than 60 seconds ago).';
        return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
      }

      const cycleResult = await runContinuousDiscoveryCycle(env, {
        trigger: action === 'DEEP_DISCOVER' ? 'CALENDAR_DEEP_DISCOVER' : 'CALENDAR_REFRESH',
        includeDeepHorizon: true,
        forceEvenIfPaused: isAdmin,
        batchSize: action === 'DEEP_DISCOVER' ? 14 : 10,
        prioritySlug
      });

      const updatedState = await readDiscoveryState(kv);
      const payload = queryCalendarFixtures(updatedState, {
        tab: body.tab || 'UPCOMING',
        horizon: body.horizon || 'all',
        source: body.source || 'ALL',
        country: body.country || 'ALL',
        competition: body.competition || 'ALL',
        timezone: body.timezone || 'UTC',
        page: body.page || 1,
        pageSize: body.pageSize || 24
      });
      if (!isAdmin) payload.scanLogs = [];
      payload.actionPerformed = action;
      payload.cycleLog = isAdmin ? cycleResult.cycleLog : {
        status: cycleResult.cycleLog.status,
        newFixturesFound: cycleResult.cycleLog.newFixturesFound,
        updatedFixtures: cycleResult.cycleLog.updatedFixtures
      };
      payload.message = `Calendar synchronised: ${payload.tabCounts.upcoming} upcoming, ${payload.tabCounts.live} live, ${payload.tabCounts.completed} completed fixtures.`;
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
