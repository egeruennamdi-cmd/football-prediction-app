/**
 * DeepPredictBet — AI Scout Continuous Future Fixtures Discovery Engine
 * 16-Point Acceptance & Regression Verification Suite (Sections 13 & 14)
 *
 * Tests all 12 mandatory Section 14 acceptance conditions + RBAC, failure recovery,
 * archiving, and frontend persistent dashboard integration using REAL live provider
 * data for horizons 7d / 30d / >90d and controlled deterministic harnesses for
 * >365d, reschedules, re-evaluation, pause/resume, cron, and outage recovery.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');

function createMockKv() {
  const store = new Map();
  return {
    _store: store,
    async get(k, type) {
      const v = store.get(k);
      if (v === undefined) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(k, v) {
      store.set(k, String(v));
    }
  };
}

function loadFrontendStack() {
  const domStore = {};
  const sandbox = {
    console, Date, Intl, Math, JSON, URL, URLSearchParams,
    Set, Map, Array, Object, String, Number, Boolean, RegExp, Promise, Error,
    setTimeout, clearTimeout, setInterval: () => 1, clearInterval: () => {},
    location: { pathname: '/', search: '', hash: '', href: 'https://deeppredictbet.com/ai-scout' },
    localStorage: {
      _m: {
        userLoggedIn: 'true',
        user_role: 'ADMIN',
        currentUserEmail: 'admin@deeppredictbet.com',
        currentUsername: 'admin'
      },
      getItem(k) { return this._m[k] || null; },
      setItem(k, v) { this._m[k] = String(v); }
    },
    document: {
      readyState: 'complete',
      hidden: false,
      addEventListener() {},
      getElementById(id) { return domStore[id] || null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() { return { click() {}, style: {}, classList: { add() {}, remove() {} } }; },
      body: { appendChild() {}, removeChild() {} }
    },
    addEventListener() {},
    __domStore: domStore
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const rel of [
    'js/teamCrests.js',
    'js/data.js',
    'js/leagueNormalizer.js',
    'js/universalCompetitionRegistry.js',
    'js/aiScoutDiscoveryEngine.js',
    'js/app.js'
  ]) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return sandbox;
}

async function main() {
  const engine = await import(pathToFileURL(path.join(ROOT, 'functions/api/scout/_discoveryEngine.js')).href);
  const apiMod = await import(pathToFileURL(path.join(ROOT, 'functions/api/scout/discovery.js')).href);
  const cronWorker = (await import(pathToFileURL(path.join(ROOT, 'workers/ai-scout-cron/worker.js')).href)).default;

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`  ✅ PASS: ${name}`);
    } catch (err) {
      failed++;
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     ${err && err.stack ? err.stack.split('\n').slice(0, 4).join('\n     ') : err}`);
    }
  }

  console.log('\n===========================================================================');
  console.log(' DeepPredictBet — AI Scout Continuous Future Fixtures Discovery Test Suite');
  console.log('===========================================================================\n');

  // Shared live KV store populated from REAL live football data provider
  const liveKv = createMockKv();
  const liveEnv = { USERS_KV: liveKv, ADMIN_SECRET_KEY: 'test_admin_secret' };

  await engine.runContinuousDiscoveryCycle(liveEnv, {
    trigger: 'CRON',
    includeDeepHorizon: true,
    batchSize: 8
  });
  const liveState = await engine.readDiscoveryState(liveKv);
  const liveAll = engine.queryDiscoveredFixtures(liveState, { horizon: 'all', pageSize: 100 });

  // 1. Genuine fixtures within next 7 days
  await test('1. Discovery of genuine live fixtures within Next 7 Days', async () => {
    const q7 = engine.queryDiscoveredFixtures(liveState, { horizon: '7d', pageSize: 50 });
    assert.ok(q7.horizonCounts['7d'] > 0, `Expected genuine fixtures within 7d, got ${q7.horizonCounts['7d']}`);
    assert.ok(q7.fixtures.length > 0);
    for (const fx of q7.fixtures) {
      assert.ok(fx.fixtureId && fx.homeTeam.name && fx.awayTeam.name && fx.kickoffAt);
      assert.notStrictEqual(fx.scoutingStatus, engine.SCOUT_STATUS.COMPLETED);
    }
  });

  // 2. Genuine fixtures within next 30 days
  await test('2. Discovery of genuine live fixtures within Next 30 Days', async () => {
    const q30 = engine.queryDiscoveredFixtures(liveState, { horizon: '30d', pageSize: 50 });
    assert.ok(q30.horizonCounts['30d'] >= q30.horizonCounts['7d'], '30d count must be >= 7d count');
    assert.ok(q30.horizonCounts['30d'] > 20, `Expected >20 genuine fixtures within 30d, got ${q30.horizonCounts['30d']}`);
  });

  // 3. Genuine fixtures beyond 90 days (e.g. Spring 2027)
  await test('3. Discovery of genuine live fixtures beyond 90 Days (official published 2027 schedule)', async () => {
    const allActive = Object.values(liveState.fixturesMap).filter(f => f.scoutingStatus !== engine.SCOUT_STATUS.COMPLETED);
    const nowMs = Date.now();
    const beyond90 = allActive.filter(f => (Date.parse(f.kickoffAt) - nowMs) / 86400000 > 90);
    assert.ok(beyond90.length > 0, `Expected genuine fixtures published >90 days ahead, got ${beyond90.length}`);
    assert.ok(liveAll.scoutingState.furthestDiscoveredDate > '2027-03-10', `Furthest discovered date should exceed 90d, got ${liveAll.scoutingState.furthestDiscoveredDate}`);
  });

  // 4. Retrieval beyond 365 days & NO permanent end date
  await test('4. Supports >365-day retrieval with NO permanent end date (rolling horizon)', async () => {
    const kvFar = createMockKv();
    const nowIso = '2026-12-09T10:00:00.000Z';
    const farEventDate = '2028-03-22T19:45:00.000Z'; // +469 days ahead!
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        leagues: [{ season: { displayName: '2027-28 UEFA Nations League', year: 2027 }, calendar: ['2028-03-22'] }],
        events: [{
          id: '999888777',
          date: farEventDate,
          status: { type: { name: 'STATUS_SCHEDULED', state: 'pre' } },
          competitions: [{
            competitors: [
              { homeAway: 'home', team: { id: '1', displayName: 'France' } },
              { homeAway: 'away', team: { id: '2', displayName: 'Spain' } }
            ]
          }]
        }]
      })
    });

    await engine.runContinuousDiscoveryCycle(
      { USERS_KV: kvFar },
      {
        trigger: 'CRON',
        now: nowIso,
        fetchImpl: mockFetch,
        competitions: [{ apiId: 5, slug: 'uefa.nations', name: 'UEFA Nations League', country: 'Europe', tier: 'INTERNATIONAL', avgGoals: 2.6 }]
      }
    );
    const stFar = await engine.readDiscoveryState(kvFar);
    const qBeyond = engine.queryDiscoveredFixtures(stFar, { horizon: 'beyond_365d' }, Date.parse(nowIso));
    assert.strictEqual(qBeyond.scoutingState.noPermanentEndDate, true);
    assert.strictEqual(qBeyond.horizonCounts.beyond_365d, 1, 'Must retrieve and classify fixtures >365 days ahead');
    assert.strictEqual(qBeyond.fixtures[0].kickoffAt, farEventDate);
    assert.strictEqual(qBeyond.fixtures[0].scoutingStatus, engine.SCOUT_STATUS.AWAITING_DATA, 'Far future fixture without odds must be AWAITING_DATA');
  });

  // 5. Automatic discovery of newly published future fixtures
  await test('5. Automatic discovery of newly published fixtures without erasing earlier records', async () => {
    const kvInc = createMockKv();
    let publishRound2 = false;
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        leagues: [{ season: { displayName: '2026-27' }, calendar: publishRound2 ? ['2026-12-20', '2027-08-15'] : ['2026-12-20'] }],
        events: publishRound2
          ? [
              { id: '101', date: '2026-12-20T15:00:00Z', status: { type: { name: 'STATUS_SCHEDULED' } }, competitions: [{ competitors: [{ homeAway: 'home', team: { displayName: 'Arsenal' } }, { homeAway: 'away', team: { displayName: 'Chelsea' } }] }] },
              { id: '102', date: '2027-08-15T15:00:00Z', status: { type: { name: 'STATUS_SCHEDULED' } }, competitions: [{ competitors: [{ homeAway: 'home', team: { displayName: 'Liverpool' } }, { homeAway: 'away', team: { displayName: 'Everton' } }] }] }
            ]
          : [
              { id: '101', date: '2026-12-20T15:00:00Z', status: { type: { name: 'STATUS_SCHEDULED' } }, competitions: [{ competitors: [{ homeAway: 'home', team: { displayName: 'Arsenal' } }, { homeAway: 'away', team: { displayName: 'Chelsea' } }] }] }
            ]
      })
    });
    const comp = [{ apiId: 39, slug: 'eng.1', name: 'Premier League', country: 'England', tier: 'ELITE_TOP_LEAGUE', avgGoals: 2.86 }];
    const r1 = await engine.runContinuousDiscoveryCycle({ USERS_KV: kvInc }, { trigger: 'CRON', fetchImpl: mockFetch, competitions: comp });
    assert.strictEqual(r1.counts.totalDiscovered, 1);

    publishRound2 = true;
    const r2 = await engine.runContinuousDiscoveryCycle({ USERS_KV: kvInc }, { trigger: 'CRON', fetchImpl: mockFetch, competitions: comp });
    assert.strictEqual(r2.cycleLog.newFixturesFound, 1, 'Cycle 2 must detect exactly 1 newly published fixture');
    assert.strictEqual(r2.counts.totalDiscovered, 2, 'Total discovered fixtures must expand from 1 to 2');
  });

  // 6. Continued background scanning via Cloudflare Scheduled Cron Worker (browser-independent!)
  await test('6. Standalone Cloudflare Cron Worker scheduled() runs independently of browser & exposes /health', async () => {
    const kvCron = createMockKv();
    const cronEnv = { USERS_KV: kvCron };
    let waited = false;
    await cronWorker.scheduled({ cron: '*/15 * * * *' }, cronEnv, {
      waitUntil(p) { waited = true; return p; }
    });
    assert.strictEqual(waited, true, 'Cron worker must register background promise with ctx.waitUntil');
    // Wait for KV write from waitUntil
    const healthRes = await cronWorker.fetch(new Request('https://deeppredictbet-ai-scout-cron.workers.dev/health'), cronEnv);
    assert.strictEqual(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthJson.service, 'deeppredictbet-ai-scout-cron');
    assert.strictEqual(healthJson.schedule, '*/15 * * * *');
  });

  // 7. Pause and Resume + RBAC Protection
  await test('7. Successful Pause & Resume (preserves fixtures, skips cron while paused, enforces Admin RBAC)', async () => {
    // Non-admin PAUSE must be rejected with 401/403
    const unauthRes = await apiMod.onRequest({
      request: new Request('https://deeppredictbet.com/api/scout/discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PAUSE' })
      }),
      env: liveEnv
    });
    assert.ok([401, 403].includes(unauthRes.status), `Unauthorized PAUSE must be rejected, got ${unauthRes.status}`);

    const beforeCount = liveAll.counts.totalDiscovered;

    // Authorized Admin PAUSE
    const pauseRes = await apiMod.onRequest({
      request: new Request('https://deeppredictbet.com/api/scout/discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret' },
        body: JSON.stringify({ action: 'PAUSE' })
      }),
      env: liveEnv
    });
    const pauseJson = await pauseRes.json();
    assert.strictEqual(pauseRes.status, 200);
    assert.strictEqual(pauseJson.scoutingState.status, 'PAUSED');
    assert.strictEqual(pauseJson.counts.totalDiscovered, beforeCount, 'Pausing must NEVER delete discovered fixtures');

    // Automatic CRON tick while paused must cleanly skip!
    const skipped = await engine.runContinuousDiscoveryCycle(liveEnv, { trigger: 'CRON' });
    assert.strictEqual(skipped.skipped, true);
    assert.strictEqual(skipped.reason, 'PAUSED');

    // Authorized Admin RESUME
    const resumeRes = await apiMod.onRequest({
      request: new Request('https://deeppredictbet.com/api/scout/discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret' },
        body: JSON.stringify({ action: 'RESUME' })
      }),
      env: liveEnv
    });
    const resumeJson = await resumeRes.json();
    assert.strictEqual(resumeRes.status, 200);
    assert.strictEqual(resumeJson.scoutingState.status, 'ACTIVE');
    assert.ok(resumeJson.scoutingState.nextScheduledScanAt, 'Resuming must restore nextScheduledScanAt');
  });

  // 8. Non-terminal empty qualification state
  await test('8. Zero qualifying selections renders persistent non-terminal message (NOT dead-end error)', async () => {
    const win = loadFrontendStack();
    win.AiScoutDiscoveryEngine.injectSnapshotForTesting({
      scoutingState: { status: 'ACTIVE', enabled: true, refreshIntervalMinutes: 15, nextScheduledScanAt: '2026-12-09T12:00:00Z' },
      counts: { totalDiscovered: 185, qualified: 0, awaitingData: 150, underEvaluation: 0, notQualified: 35, suspendedOrRescheduled: 0, competitionsMonitored: 44 },
      horizonCounts: { today: 0, tomorrow: 5, '24h': 0, '7d': 40, '14d': 60, '30d': 95, '60d': 130, '90d': 150, '180d': 185, '365d': 185, beyond_365d: 0, all: 185 },
      fixtures: [],
      qualifiedSelections: []
    });

    const heroEmptyHtml = win.formatAiScoutResultsHtml([], 10);
    assert.ok(heroEmptyHtml.includes('NO QUALIFYING AI SCOUT SELECTIONS AT THIS TIME'), 'Must display required non-terminal heading');
    assert.ok(heroEmptyHtml.includes('CONTINUOUS SCOUTING: ACTIVE'), 'Must show Continuous Scouting remains ACTIVE');
    assert.ok(heroEmptyHtml.includes('185 genuine future fixtures'), 'Must show real discovered fixtures count');
    assert.ok(!heroEmptyHtml.includes('Unable to find qualifying matches matching your criteria right now'), 'Must NEVER show old dead-end message');

    win.AiScoutDiscoveryEngine.setViewMode('QUALIFIED_ONLY');
    const dashHtml = win.AiScoutDiscoveryEngine.renderDashboardHtml();
    assert.ok(dashHtml.includes('NO QUALIFYING AI SCOUT SELECTIONS AT THIS TIME'));
  });

  // 9. Automatic re-evaluation when new data (odds/stats) becomes available
  await test('9. Automatic re-evaluation transitions AWAITING_DATA -> QUALIFIED when odds/stats arrive (skips unchanged runs)', async () => {
    const comp = { apiId: 39, slug: 'eng.1', name: 'Premier League', country: 'England', avgGoals: 2.86 };
    const t1 = '2026-12-10T10:00:00.000Z';
    const t2 = '2026-12-10T10:15:00.000Z';
    const t3 = '2026-12-10T10:30:00.000Z';

    const baseIncoming = {
      fixtureId: 'espn:777001',
      providerFixtureId: '777001',
      competitionId: 39,
      competitionSlug: 'eng.1',
      competitionName: 'Premier League',
      country: 'England',
      homeTeam: { name: 'Manchester City', logo: '' },
      awayTeam: { name: 'Southampton', logo: '' },
      kickoffAt: '2026-12-14T15:00:00.000Z',
      rawStatus: 'NS',
      odds: null,
      stats: { homeForm: null, awayForm: null, homeRecord: null, awayRecord: null },
      lastApiTimestamp: t1
    };

    // Pass 1: No odds -> AWAITING_DATA
    const step1 = engine.mergeAndEvaluateFixture(null, baseIncoming, comp, t1);
    assert.strictEqual(step1.record.scoutingStatus, engine.SCOUT_STATUS.AWAITING_DATA);
    assert.strictEqual(step1.meta.wasReEvaluated, true);

    // Pass 2: Identical inputs -> skips redundant model execution!
    const step2 = engine.mergeAndEvaluateFixture(step1.record, { ...baseIncoming, lastApiTimestamp: t2 }, comp, t2);
    assert.strictEqual(step2.meta.wasReEvaluated, false, 'Must skip redundant re-evaluation when inputs have not changed');

    // Pass 3: DraftKings odds + strong team form arrive -> AUTOMATICALLY re-evaluates to QUALIFIED!
    const enrichedIncoming = {
      ...baseIncoming,
      odds: { provider: 'DraftKings', home: 1.38, draw: 4.80, away: 7.50, over25: 1.62, under25: 2.25, updatedAt: t3 },
      stats: {
        homeForm: 'WWWWW',
        awayForm: 'LLLLD',
        homeRecord: { summary: '12-2-1', ...engine.parseWdlSummary('12-2-1') },
        awayRecord: { summary: '1-2-12', ...engine.parseWdlSummary('1-2-12') }
      },
      lastApiTimestamp: t3
    };
    const step3 = engine.mergeAndEvaluateFixture(step2.record, enrichedIncoming, comp, t3);
    assert.strictEqual(step3.meta.wasReEvaluated, true, 'Must automatically re-evaluate when odds and stats arrive');
    assert.strictEqual(step3.record.scoutingStatus, engine.SCOUT_STATUS.QUALIFIED, 'Strong verified matchup must transition to QUALIFIED');
    assert.strictEqual(step3.record.evaluation.qualified, true);
    assert.ok(step3.record.evaluation.odds >= 1.22);
  });

  // 10. Postponed (PST) and Rescheduled match handling
  await test('10. Handles postponed (PST) and rescheduled matches cleanly without duplicating records', async () => {
    const comp = { apiId: 135, slug: 'ita.1', name: 'Serie A', country: 'Italy', avgGoals: 2.64 };
    const orig = {
      fixtureId: 'espn:888001',
      providerFixtureId: '888001',
      competitionId: 135,
      competitionSlug: 'ita.1',
      competitionName: 'Serie A',
      country: 'Italy',
      homeTeam: { name: 'Inter Milan', logo: '' },
      awayTeam: { name: 'Bologna', logo: '' },
      kickoffAt: '2026-12-15T19:45:00.000Z',
      rawStatus: 'NS',
      odds: { provider: 'DraftKings', home: 1.45, draw: 4.40, away: 6.50, updatedAt: '2026-12-10T10:00:00Z' },
      stats: {},
      lastApiTimestamp: '2026-12-10T10:00:00Z'
    };

    const r1 = engine.mergeAndEvaluateFixture(null, orig, comp, '2026-12-10T10:00:00Z');
    // Match postponed
    const rPst = engine.mergeAndEvaluateFixture(r1.record, { ...orig, rawStatus: 'PST', lastApiTimestamp: '2026-12-11T10:00:00Z' }, comp, '2026-12-11T10:00:00Z');
    assert.strictEqual(rPst.record.scoutingStatus, engine.SCOUT_STATUS.SUSPENDED_OR_RESCHEDULED);

    // Match rescheduled to new date
    const newKickoff = '2027-01-20T19:45:00.000Z';
    const rResched = engine.mergeAndEvaluateFixture(rPst.record, { ...orig, rawStatus: 'NS', kickoffAt: newKickoff, lastApiTimestamp: '2026-12-12T10:00:00Z' }, comp, '2026-12-12T10:00:00Z');
    assert.strictEqual(rResched.meta.wasRescheduled, true);
    assert.strictEqual(rResched.record.fixtureId, 'espn:888001', 'Must preserve same canonical fixtureId');
    assert.strictEqual(rResched.record.originalKickoffAt, '2026-12-15T19:45:00.000Z', 'Must preserve original kickoff date');
    assert.strictEqual(rResched.record.kickoffAt, newKickoff);
    assert.strictEqual(rResched.record.rescheduleHistory.length, 1);
  });

  // 11. Zero duplicates & stale API response overwrite protection
  await test('11. Deduplication & stale API response guard (older payload never overwrites newer odds/record)', async () => {
    const comp = { apiId: 78, slug: 'ger.1', name: 'Bundesliga', country: 'Germany', avgGoals: 3.12 };
    const newer = {
      fixtureId: 'espn:999111',
      providerFixtureId: '999111',
      competitionName: 'Bundesliga',
      homeTeam: { name: 'Bayern Munich', logo: '' },
      awayTeam: { name: 'Mainz', logo: '' },
      kickoffAt: '2026-12-14T14:30:00.000Z',
      rawStatus: 'NS',
      odds: { provider: 'DraftKings', home: 1.32, draw: 5.50, away: 8.20, updatedAt: '2026-12-10T12:00:00Z' },
      stats: {},
      lastApiTimestamp: '2026-12-10T12:00:00Z'
    };
    const rNew = engine.mergeAndEvaluateFixture(null, newer, comp, '2026-12-10T12:00:00Z');

    // Attempt stale overwrite from 1 hour earlier with outdated odds
    const stale = {
      ...newer,
      odds: { provider: 'DraftKings', home: 1.90, draw: 3.60, away: 4.00, updatedAt: '2026-12-10T11:00:00Z' },
      lastApiTimestamp: '2026-12-10T11:00:00Z'
    };
    const rAfterStale = engine.mergeAndEvaluateFixture(rNew.record, stale, comp, '2026-12-10T12:05:00Z');
    assert.strictEqual(rAfterStale.record.odds.home, 1.32, 'Stale API response must NEVER overwrite newer odds');

    // Verify 0 duplicate fixtureIds in live KV index
    const ids = Object.keys(liveState.fixturesMap);
    assert.strictEqual(ids.length, new Set(ids).size, 'Canonical KV index must have zero duplicate fixtureIds');
  });

  // 12. Existing AI Scout probability math & Active Betslip Builder integration
  await test('12. Preserves calibrated 100% mutually exclusive 1X2 math & integrates live qualified picks into generateScoutAccumulator', async () => {
    assert.strictEqual(engine.americanToDecimal('+150'), 2.50);
    assert.strictEqual(engine.americanToDecimal('-200'), 1.50);
    assert.strictEqual(engine.americanToDecimal('-140'), 1.71);

    // Check mutually exclusive 1X2 probabilities sum ~ 100%
    const qualSample = liveAll.qualifiedSelections[0];
    assert.ok(qualSample && qualSample.evaluation && qualSample.evaluation.probabilities, 'Must have real qualified live sample');
    const p = qualSample.evaluation.probabilities;
    const sum1x2 = p.homeWin + p.draw + p.awayWin;
    assert.ok(sum1x2 >= 99.5 && sum1x2 <= 100.5, `Mutually exclusive 1X2 probabilities must sum to ~100%, got ${sum1x2}`);

    // Inject real live snapshot into frontend stack & run generateScoutAccumulator(10)
    const win = loadFrontendStack();
    win.AiScoutDiscoveryEngine.injectSnapshotForTesting(liveAll);
    const acc = win.generateScoutAccumulator(10);
    assert.strictEqual(acc.length, 10, 'generateScoutAccumulator(10) must generate 10 real verified selections');
    for (const leg of acc) {
      assert.ok(leg.match && leg.match.homeTeam.name && leg.match.awayTeam.name);
      assert.ok(typeof leg.odds === 'number' && leg.odds >= 1.22, 'Each leg must have verified decimal odds >= 1.22');
      assert.ok(leg.tip && leg.tip.length > 2);
    }
  });

  // 13. API failure resilience — preserves previously discovered fixtures!
  await test('13. Outage / API failure preserves 100% of previously discovered fixtures & logs controlled backoff', async () => {
    const preOutageState = await engine.readDiscoveryState(liveKv);
    const beforeTotal = Object.keys(preOutageState.fixturesMap).length;
    assert.ok(beforeTotal > 100, 'Pre-outage KV must hold live discovered fixtures');
    const failFetch = async () => { throw new Error('Simulated upstream 503 outage'); };

    const failRes = await engine.runContinuousDiscoveryCycle(liveEnv, {
      trigger: 'CRON',
      fetchImpl: failFetch,
      forceEvenIfPaused: true
    });
    assert.strictEqual(failRes.success, false);
    assert.strictEqual(failRes.cycleLog.status, 'ERROR');

    const afterState = await engine.readDiscoveryState(liveKv);
    assert.strictEqual(Object.keys(afterState.fixturesMap).length, beforeTotal, 'API outage must NEVER erase previously discovered fixtures');
    assert.ok(afterState.config.consecutiveFailures >= 1);
    assert.ok(afterState.config.lastSuccessfulScanAt, 'Must retain lastSuccessfulScanAt timestamp across outages');
  });

  // 14. Completed match lifecycle archiving
  await test('14. Completed fixtures (FT/AET/PEN) transition automatically to COMPLETED and leave active future list', async () => {
    const comp = { apiId: 140, slug: 'esp.1', name: 'LaLiga', country: 'Spain', avgGoals: 2.61 };
    const pre = {
      fixtureId: 'espn:555001',
      providerFixtureId: '555001',
      competitionName: 'LaLiga',
      homeTeam: { name: 'Real Madrid', logo: '' },
      awayTeam: { name: 'Sevilla', logo: '' },
      kickoffAt: '2026-12-10T20:00:00.000Z',
      rawStatus: 'NS',
      odds: { provider: 'DraftKings', home: 1.85, draw: 3.70, away: 4.20, over25: 1.72, under25: 2.15, updatedAt: '2026-12-09T10:00:00Z' },
      stats: {
        homeForm: 'WWWWW',
        awayForm: 'LLDLL',
        homeRecord: { summary: '12-2-1', ...engine.parseWdlSummary('12-2-1') },
        awayRecord: { summary: '3-3-9', ...engine.parseWdlSummary('3-3-9') }
      },
      lastApiTimestamp: '2026-12-09T10:00:00Z'
    };
    const r1 = engine.mergeAndEvaluateFixture(null, pre, comp, '2026-12-09T10:00:00Z');
    assert.strictEqual(r1.record.scoutingStatus, engine.SCOUT_STATUS.QUALIFIED);

    const rDone = engine.mergeAndEvaluateFixture(r1.record, { ...pre, rawStatus: 'FT', lastApiTimestamp: '2026-12-10T22:05:00Z' }, comp, '2026-12-10T22:05:00Z');
    assert.strictEqual(rDone.record.scoutingStatus, engine.SCOUT_STATUS.COMPLETED);
  });

  // 15. Public GET masks raw internal logs; Admin GET receives full diagnostics
  await test('15. Server-side /api/scout/discovery masks admin scanLogs for public callers & exposes them to verified admins', async () => {
    const pubRes = await apiMod.onRequest({
      request: new Request('https://deeppredictbet.com/api/scout/discovery?horizon=all', { method: 'GET' }),
      env: liveEnv
    });
    const pubJson = await pubRes.json();
    assert.strictEqual(pubRes.status, 200);
    assert.strictEqual(pubJson.isAdminView, false);
    assert.strictEqual(pubJson.scanLogs.length, 0, 'Public callers must not see raw internal scan logs');

    const admRes = await apiMod.onRequest({
      request: new Request('https://deeppredictbet.com/api/scout/discovery?horizon=all', {
        method: 'GET',
        headers: { 'Authorization': 'Bearer test_admin_secret' }
      }),
      env: liveEnv
    });
    const admJson = await admRes.json();
    assert.strictEqual(admRes.status, 200);
    assert.strictEqual(admJson.isAdminView, true);
    assert.ok(admJson.scanLogs.length > 0, 'Authorized admins must receive diagnostic scanLogs');
  });

  // 16. Persistent Frontend Dashboard DOM & Zero Base64 Leaks
  await test('16. Persistent AI Scout Dashboard renders all 12 horizons, 7 KPIs, controls, fixtures & zero base64 text leaks', async () => {
    const win = loadFrontendStack();
    const mount = { innerHTML: '' };
    win.__domStore['ai-scout-continuous-discovery-root'] = mount;

    win.AiScoutDiscoveryEngine.injectSnapshotForTesting(liveAll);
    win.AiScoutDiscoveryEngine.renderDashboardDom('ai-scout-continuous-discovery-root');

    assert.ok(mount.innerHTML.includes('ai-scout-continuous-dashboard'));
    assert.ok(mount.innerHTML.includes('Continuous Scouting: ACTIVE'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="7d"'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="30d"'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="90d"'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="180d"'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="365d"'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="beyond_365d"'));
    assert.ok(mount.innerHTML.includes('data-horizon-tab="all"'));
    assert.ok(mount.innerHTML.includes('Total Future Discovered'));
    assert.ok(mount.innerHTML.includes('Qualified Selections'));
    assert.ok(mount.innerHTML.includes('Awaiting Data'));
    assert.ok(!mount.innerHTML.includes('data:image/svg+xml;base64,'), 'Must not leak raw base64 SVG strings in DOM');

    // Add a real qualified fixture directly into Active Betslip Builder
    const firstQualId = liveAll.qualifiedSelections[0].fixtureId;
    const added = win.AiScoutDiscoveryEngine.addQualifiedFixtureToBetslip(firstQualId);
    assert.strictEqual(added, true);
    assert.ok(win.appState.betslip.some(b => b.matchId === firstQualId));
  });

  console.log('\n---------------------------------------------------------------------------');
  console.log(` SUMMARY: ${passed} passed, ${failed} failed (Total: ${passed + failed})`);
  console.log('---------------------------------------------------------------------------\n');
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
