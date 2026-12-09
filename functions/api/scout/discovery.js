/**
 * DeepPredictBet — AI Scout Continuous Future Fixtures Discovery API
 * Endpoint: /api/scout/discovery
 *
 * GET  /api/scout/discovery
 *   - Returns persistent KV-backed discovered future fixtures across any horizon:
 *     today | tomorrow | 24h | 7d | 14d | 30d | 60d | 90d | 180d | 365d | beyond_365d | all
 *   - Supports filters: status, competition, country, search, date, sort, page, pageSize.
 *   - Auto-hydrates incrementally if KV is cold or stale past refresh interval (while enabled).
 *   - Exposes detailed scan diagnostics ONLY to verified administrators (strict RBAC).
 *
 * POST /api/scout/discovery
 *   - Actions:
 *     - SCAN_NOW: Safe cooldown-guarded manual discovery & evaluation cycle (immediate for admins).
 *     - DEEP_DISCOVER (Admin): Expands long-range calendar discovery across next batch of competitions.
 *     - START / RESUME (Admin): Activates continuous background scouting and triggers an immediate scan.
 *     - PAUSE (Admin): Pauses automatic scouting while preserving 100% of discovered fixtures in KV.
 *     - UPDATE_CONFIG (Admin): Updates refresh interval (5-120 min) safely.
 */

import {
  readDiscoveryState,
  writeDiscoveryState,
  runContinuousDiscoveryCycle,
  queryDiscoveredFixtures
} from './_discoveryEngine.js';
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

  // Check optional admin authorization cleanly without blocking public GET requests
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
  // GET: Query persistent discovered future fixtures & live scouting telemetry
  // --------------------------------------------------------------------------
  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      let state = await readDiscoveryState(kv);

      // Cold-start or stale auto-hydration (ONLY when scouting is enabled!)
      const activeCount = Object.values(state.fixturesMap || {}).filter(f => f && f.scoutingStatus !== 'COMPLETED').length;
      const lastScanMs = state.config.lastScanAt ? Date.parse(state.config.lastScanAt) : 0;
      const refreshMs = Math.max(5, Number(state.config.refreshIntervalMinutes || 15)) * 60000;
      const isCold = activeCount === 0 && !state.config.lastSuccessfulScanAt;
      const isStale = state.config.enabled && (!lastScanMs || (Date.now() - lastScanMs) > refreshMs);

      if (state.config.enabled && (isCold || isStale)) {
        await runContinuousDiscoveryCycle(env, {
          trigger: isCold ? 'AUTO_COLD_START' : 'AUTO_STALE_REFRESH',
          includeDeepHorizon: true,
          batchSize: isCold ? 12 : 8
        });
        state = await readDiscoveryState(kv);
      }

      const payload = queryDiscoveredFixtures(state, {
        horizon: url.searchParams.get('horizon') || 'all',
        status: url.searchParams.get('status') || 'ALL',
        competition: url.searchParams.get('competition') || 'ALL',
        country: url.searchParams.get('country') || 'ALL',
        search: url.searchParams.get('search') || '',
        date: url.searchParams.get('date') || '',
        sort: url.searchParams.get('sort') || 'chronological',
        page: url.searchParams.get('page') || '1',
        pageSize: url.searchParams.get('pageSize') || '24'
      });

      // Public security guard: never leak raw internal KV/provider logs to non-admin callers
      if (!isAdmin) {
        payload.scanLogs = [];
        payload.scoutingState.lastError = payload.scoutingState.consecutiveFailures > 0
          ? 'Provider feed temporarily delayed; showing preserved verified fixtures.'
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
        error: isAdmin ? (err && err.message ? err.message : 'Discovery query error') : 'Unable to load scouting fixtures right now.'
      }), {
        status: 500,
        headers: jsonHeaders(0)
      });
    }
  }

  // --------------------------------------------------------------------------
  // POST: Start / Pause / Resume / Manual Refresh / Deep Horizon / Config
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

    const action = String(body.action || '').toUpperCase().trim();
    const adminOnlyActions = ['PAUSE', 'START', 'RESUME', 'DEEP_DISCOVER', 'UPDATE_CONFIG'];

    if (adminOnlyActions.includes(action)) {
      const authCheck = await verifyAdminAuthorization(context);
      if (!authCheck.authorized) {
        return new Response(JSON.stringify({
          success: false,
          error: authCheck.error || 'Administrator authorization required for global scouting controls.'
        }), {
          status: authCheck.statusCode || 403,
          headers: jsonHeaders(0)
        });
      }
      isAdmin = true;
    }

    const state = await readDiscoveryState(kv);
    const nowIso = new Date().toISOString();

    if (action === 'PAUSE') {
      state.config.enabled = false;
      state.config.nextScheduledScanAt = null;
      state.config.updatedAt = nowIso;
      await writeDiscoveryState(kv, { config: state.config });
      const payload = queryDiscoveredFixtures(state, { horizon: 'all' });
      payload.actionPerformed = 'PAUSE';
      payload.message = 'Continuous scouting paused. All discovered future fixtures remain safely preserved.';
      return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
    }

    if (action === 'START' || action === 'RESUME') {
      state.config.enabled = true;
      state.config.updatedAt = nowIso;
      await writeDiscoveryState(kv, { config: state.config });
      const cycleResult = await runContinuousDiscoveryCycle(env, {
        trigger: action === 'START' ? 'MANUAL_START' : 'MANUAL_RESUME',
        includeDeepHorizon: true,
        forceEvenIfPaused: true,
        batchSize: 10
      });
      const updatedState = await readDiscoveryState(kv);
      const payload = queryDiscoveredFixtures(updatedState, { horizon: 'all' });
      payload.actionPerformed = action;
      payload.cycleLog = cycleResult.cycleLog;
      payload.message = `Continuous scouting active. Scan completed (${cycleResult.cycleLog.newFixturesFound} new, ${cycleResult.cycleLog.reEvaluatedCount} evaluated).`;
      return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
    }

    if (action === 'UPDATE_CONFIG') {
      const mins = parseInt(body.refreshIntervalMinutes, 10);
      if (!Number.isFinite(mins) || mins < 5 || mins > 120) {
        return new Response(JSON.stringify({ success: false, error: 'refreshIntervalMinutes must be between 5 and 120.' }), {
          status: 400,
          headers: jsonHeaders(0)
        });
      }
      state.config.refreshIntervalMinutes = mins;
      state.config.nextScheduledScanAt = state.config.enabled
        ? new Date(Date.now() + mins * 60000).toISOString()
        : null;
      state.config.updatedAt = nowIso;
      await writeDiscoveryState(kv, { config: state.config });
      const payload = queryDiscoveredFixtures(state, { horizon: 'all' });
      payload.actionPerformed = 'UPDATE_CONFIG';
      payload.message = `Continuous refresh interval updated to every ${mins} minutes.`;
      return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
    }

    if (action === 'SCAN_NOW' || action === 'DEEP_DISCOVER') {
      // Rate-limit guard for non-admin manual refresh (60-second cooldown)
      const lastScanMs = state.config.lastScanAt ? Date.parse(state.config.lastScanAt) : 0;
      if (!isAdmin && lastScanMs && (Date.now() - lastScanMs) < 60000) {
        const payload = queryDiscoveredFixtures(state, { horizon: body.horizon || 'all' });
        payload.scanLogs = [];
        payload.cooldownApplied = true;
        payload.message = 'Latest verified discovery snapshot returned (scanned less than 60 seconds ago).';
        return new Response(JSON.stringify(payload), { status: 200, headers: jsonHeaders(0) });
      }

      const cycleResult = await runContinuousDiscoveryCycle(env, {
        trigger: action === 'DEEP_DISCOVER' ? 'DEEP_DISCOVER' : 'MANUAL_REFRESH',
        includeDeepHorizon: true,
        forceEvenIfPaused: isAdmin,
        batchSize: action === 'DEEP_DISCOVER' ? 12 : 8
      });
      const updatedState = await readDiscoveryState(kv);
      const payload = queryDiscoveredFixtures(updatedState, { horizon: body.horizon || 'all' });
      if (!isAdmin) payload.scanLogs = [];
      payload.actionPerformed = action;
      payload.cycleLog = isAdmin ? cycleResult.cycleLog : {
        status: cycleResult.cycleLog.status,
        newFixturesFound: cycleResult.cycleLog.newFixturesFound,
        reEvaluatedCount: cycleResult.cycleLog.reEvaluatedCount
      };
      payload.message = `Scan complete: ${payload.counts.totalDiscovered} future fixtures tracked (${payload.counts.qualified} qualified, ${payload.counts.awaitingData} awaiting data).`;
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
