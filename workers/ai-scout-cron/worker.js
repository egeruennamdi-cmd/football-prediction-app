/**
 * DeepPredictBet — Persistent Background Cloudflare Scheduled Cron Worker
 * Worker Name: deeppredictbet-ai-scout-cron
 * Schedule:    Every 15 minutes (0/15 * * * *) — 100% independent of any open browser tab!
 *
 * Bound directly to the shared DeepPredictBet USERS_KV namespace (c24f3ae03abd42788257bec2f7d3c065)
 * so every background discovery & re-evaluation cycle is immediately visible on
 * https://deeppredictbet.com/api/scout/discovery and /ai-scout.
 */

import {
  runContinuousDiscoveryCycle,
  readDiscoveryState,
  computeDiscoveryCounts,
  computeCalendarTabCounts
} from '../../functions/api/scout/_discoveryEngine.js';
import {
  syncTopTipsSnapshotsAndSettlement,
  readTopTipsState
} from '../../functions/api/toptips/_topTipsEngine.js';
import {
  runScheduledStandingsSync,
  getStandingsProviderHealth
} from '../../functions/api/standings/_standingsEngine.js';

export default {
  /**
   * Persistent Cloudflare Cron Trigger (runs every 15 minutes 24/7 with zero browser dependency)
   * Continuously synchronises AI Scout, Match Discovery & Live Calendar, AND Top Tips Algorithmic Tracker
   * (DP-v3.4 qualification, immutable publication snapshots, and automatic verified settlement) across 92+ competitions.
   */
  async scheduled(event, env, ctx) {
    const work = runContinuousDiscoveryCycle(env, {
      trigger: 'CRON',
      includeDeepHorizon: true,
      batchSize: 12
    }).then(async (res) => {
      let ttMeta = null;
      if (!res.skipped) {
        const ttSync = await syncTopTipsSnapshotsAndSettlement(env, { trigger: 'CRON' });
        ttMeta = ttSync.meta;
      }
      const stSync = await runScheduledStandingsSync(env, { trigger: 'CRON', batchSize: 3 }).catch(err => ({
        ok: false,
        error: err && err.message ? err.message : 'Standings sync error'
      }));
      console.log('[AI Scout Cron]', JSON.stringify({
        cron: event && event.cron ? event.cron : '*/15 * * * *',
        skipped: Boolean(res.skipped),
        status: res.cycleLog && res.cycleLog.status,
        totalDiscovered: res.counts && res.counts.totalDiscovered,
        qualified: res.counts && res.counts.qualified,
        awaitingData: res.counts && res.counts.awaitingData,
        furthestDiscoveredDate: res.config && res.config.furthestDiscoveredDate,
        topTipsSync: ttMeta ? {
          newlyPublished: ttMeta.newlyPublished,
          newlySettled: ttMeta.newlySettled,
          totalSettled: ttMeta.totalSettledEver
        } : null,
        standingsSync: {
          ok: Boolean(stSync && stSync.ok),
          syncedBatch: stSync && Array.isArray(stSync.results) ? stSync.results.map(r => `${r.id}:${r.ok ? r.count : 'err'}`) : []
        }
      }));
    }).catch(err => {
      console.error('[AI Scout Cron] Cycle error:', err && err.message ? err.message : err);
    });

    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(work);
    } else {
      await work;
    }
  },

  /**
   * Lightweight health endpoint for operational monitoring (read-only status; no secrets exposed)
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health' || url.pathname === '/') {
      const [state, ttState, stHealth] = await Promise.all([
        readDiscoveryState(env && env.USERS_KV ? env.USERS_KV : null),
        readTopTipsState(env && env.USERS_KV ? env.USERS_KV : null),
        getStandingsProviderHealth(env)
      ]);
      const counts = computeDiscoveryCounts(state.fixturesMap, state.registrySnapshot);
      const tabCounts = computeCalendarTabCounts(state.fixturesMap);
      return new Response(JSON.stringify({
        service: 'deeppredictbet-ai-scout-cron',
        schedule: '*/15 * * * *',
        status: state.config.enabled ? 'ACTIVE' : 'PAUSED',
        lastSuccessfulScanAt: state.config.lastSuccessfulScanAt,
        nextScheduledScanAt: state.config.nextScheduledScanAt,
        totalCyclesCompleted: state.config.totalCyclesCompleted,
        furthestDiscoveredDate: state.config.furthestDiscoveredDate,
        furthestCalendarDate: state.config.furthestCalendarDate,
        counts,
        tabCounts,
        topTipsSummary: {
          modelVersion: 'DP-v3.4',
          activeSnapshots: Object.keys(ttState.snapshotsMap || {}).length,
          settledTotal: Object.keys(ttState.settledMap || {}).length,
          lastSyncedAt: ttState.meta?.lastSyncedAt || null
        },
        standingsSummary: {
          status: stHealth.status,
          cachedCompetitionsCount: stHealth.cachedCompetitionsCount,
          lastSuccessfulSyncAt: stHealth.syncState?.lastSuccessfulSyncAt || null,
          nextScheduledSyncAt: stHealth.syncState?.nextScheduledSyncAt || null,
          totalCycles: stHealth.syncState?.totalCycles || 0
        }
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }
      });
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
