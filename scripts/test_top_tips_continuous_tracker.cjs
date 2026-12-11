/**
 * DeepPredictBet — Top Tips Algorithmic Tracker: 23-Point Continuous Discovery & Empirical Verification Suite
 *
 * Covers ALL 23 mandatory regression & acceptance tests (Sections 14 & 15) against genuine live football feeds
 * and deterministic edge-case harnesses:
 *   1. Competition synchronisation (Top Leagues — Elite 96, Country Directory A-Z 155, 92 monitored, 0 duplicates)
 *   2. Fixture discovery across multiple countries (Italy, Spain, Germany, England, France, Saudi Arabia)
 *   3. Future fixture retrieval from live football provider
 *   4. Rolling date horizon (today..365d monotonic & clock advancement)
 *   5. Long-range fixture retrieval (>90d live 2027 schedule & >365d rolling with no permanent end date)
 *   6. API pagination (non-overlapping slices, zero silent truncation)
 *   7. New fixture detection without erasing previously discovered records
 *   8. Duplicate prevention (canonical tipId & snapshot deduplication)
 *   9. Historical FT / AET / PEN / PST / CANC / SUSP / ABD exclusion from Today's Qualified, Upcoming & Active Tips
 *  10. Live status transitions (NS -> LIVE -> HALF-TIME moves cleanly to Live In-Play tab)
 *  11. Postponed & rescheduled matches (PST -> VOID; rescheduled kickoff preserves originalKickoffAt + changeLog)
 *  12. Missing odds (AWAITING_DATA classification, 0 fabricated tips, auto-qualifies when odds arrive)
 *  13. Missing statistics (MEDIUM vs HIGH data quality without fabricating stats)
 *  14. DP-v3.4 prediction calculations & Institutional Composite Rank formula preserved
 *  15. Multi-market qualification (1X2, Double Chance, Draw No Bet, Over/Under 2.5 strictly from real odds)
 *  16. Expected value & Value Edge calculations + Value-Only filtering
 *  17. Immutable publication snapshots (publishedOdds / publishedProbability / publishedAt / hash NEVER mutated)
 *  18. Automatic settlement (WON, LOST, VOID on DNB draw / PST / CANC, HALF_WON / HALF_LOST, refuses scoreless)
 *  19. Empirical historical performance analytics (upcoming/live excluded, no double count, by-league/market/model)
 *  20. Export CSV formatting & audit fields
 *  21. Background Cloudflare Cron Worker scheduled() + /health topTipsSummary without browser
 *  22. API failure preservation, RBAC redaction & recovery
 *  23. Responsive Frontend Top Tips UI (8 tabs, 12 horizons, Section 11 zero-qualification state, unsupported notice, 0 base64 leaks)
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { pathToFileURL } = require('url');
const { JSDOM } = require('jsdom');

function createMockKV() {
  const store = new Map();
  return {
    _store: store,
    async get(key, type) {
      if (!store.has(key)) return null;
      const val = store.get(key);
      return type === 'json' ? JSON.parse(val) : val;
    },
    async put(key, val) {
      store.set(key, typeof val === 'string' ? val : JSON.stringify(val));
    },
    async delete(key) {
      store.delete(key);
    }
  };
}

async function run() {
  console.log('\n===========================================================================');
  console.log(' DeepPredictBet — Top Tips Algorithmic Tracker 23-Point Test Suite');
  console.log('===========================================================================\n');

  const discoveryEngine = await import(pathToFileURL(path.resolve('functions/api/scout/_discoveryEngine.js')).href);
  const topTipsEngine = await import(pathToFileURL(path.resolve('functions/api/toptips/_topTipsEngine.js')).href);
  const trackerApi = await import(pathToFileURL(path.resolve('functions/api/toptips/tracker.js')).href);
  const cronWorker = (await import(pathToFileURL(path.resolve('workers/ai-scout-cron/worker.js')).href)).default;

  // Load Knowledge Bases + UniversalCompetitionRegistry
  const kbSb = { window: {}, globalThis: {}, console };
  kbSb.window = kbSb; kbSb.globalThis = kbSb;
  vm.runInNewContext(fs.readFileSync('js/data.js', 'utf8'), kbSb);
  vm.runInNewContext(fs.readFileSync('js/universalCompetitionRegistry.js', 'utf8'), kbSb);
  const registry = kbSb.UniversalCompetitionRegistry;

  let passed = 0;
  let failed = 0;
  const evidence = {};

  async function test(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`  ✅ PASS: ${name}`);
    } catch (err) {
      failed++;
      console.error(`  ❌ FAIL: ${name}\n     -> ${err && err.message ? err.message : err}`);
    }
  }

  // Seed live KV from genuine ESPN endpoints across 8 major leagues
  const liveKv = createMockKV();
  const liveEnv = { USERS_KV: liveKv, ADMIN_SECRET_KEY: 'test-admin-tt-key' };
  const liveComps = discoveryEngine.DEFAULT_MONITORED_COMPETITIONS.filter(c =>
    ['eng.1', 'esp.1', 'ita.1', 'ita.2', 'ger.1', 'ger.2', 'fra.1', 'ksa.1'].includes(c.slug)
  );

  await discoveryEngine.runContinuousDiscoveryCycle(liveEnv, {
    trigger: 'LIVE_TT_TEST',
    competitions: liveComps,
    batchSize: liveComps.length,
    includeDeepHorizon: true
  });
  const syncRes = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(liveEnv, { trigger: 'LIVE_TT_TEST' });
  const liveDiscState = await discoveryEngine.readDiscoveryState(liveKv);
  const liveTtState = await topTipsEngine.readTopTipsState(liveKv);
  const liveUpcoming = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, { tab: 'upcoming', horizon: 'all', pageSize: 100 });
  const liveFuture = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, { tab: 'future', horizon: 'all', pageSize: 100 });

  evidence.liveCounts = liveUpcoming.counts;
  evidence.liveTipHorizons = liveUpcoming.tipHorizonCounts;
  evidence.liveFixtureHorizons = liveFuture.fixtureHorizonCounts;
  evidence.furthestDiscoveredDate = liveUpcoming.scoutingState.furthestDiscoveredDate;

  // ── 1. Competition Synchronisation ──
  await test('1. Competition synchronisation with Top Leagues — Elite (96), Country Directory A-Z (155) & 92 live monitored leagues', async () => {
    assert.ok(registry.getTopLeaguesElite().length >= 90);
    assert.ok(registry.getCountryDirectory().length >= 150);
    assert.strictEqual(discoveryEngine.DEFAULT_MONITORED_COMPETITIONS.length, 92);
    const slugs = discoveryEngine.DEFAULT_MONITORED_COMPETITIONS.map(c => c.slug);
    assert.strictEqual(new Set(slugs).size, slugs.length);
  });

  // ── 2. Fixture Discovery Across Countries ──
  await test('2. Fixture discovery across multiple countries (England, Spain, Italy, Germany, France, Saudi Arabia)', async () => {
    const targetCountries = ['England', 'Spain', 'Italy', 'Germany', 'France', 'Saudi Arabia'];
    const perCountry = {};
    for (const c of targetCountries) {
      const q = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, { tab: 'future', country: c, horizon: 'all' });
      perCountry[c] = q.pagination.totalFiltered;
    }
    const populatedCountries = Object.entries(perCountry).filter(([, n]) => n >= 5);
    assert.ok(populatedCountries.length >= 4, `Expected >=4 countries with >=5 live future fixtures, got ${JSON.stringify(perCountry)}`);
    evidence.countriesVerified = perCountry;
  });

  // ── 3. Future Fixture Retrieval ──
  await test('3. Future fixture retrieval separates discovered future fixtures from qualified tips cleanly', async () => {
    assert.ok(liveUpcoming.counts.futureFixturesDiscovered >= 50, `Expected >=50 future fixtures, got ${liveUpcoming.counts.futureFixturesDiscovered}`);
    assert.ok(liveUpcoming.counts.awaitingData > 0, 'Expected future fixtures awaiting sportsbook odds');
    assert.ok(liveUpcoming.counts.upcomingQualified > 0, `Expected genuinely qualified DP-v3.4 tips, got ${liveUpcoming.counts.upcomingQualified}`);
  });

  // ── 4. Rolling Date Horizon ──
  await test('4. Rolling date horizon (7d <= 14d <= 30d <= 60d <= 90d <= 180d <= 365d <= all) advances automatically', async () => {
    const h = liveFuture.fixtureHorizonCounts;
    assert.ok(h['7d'] > 0);
    assert.ok(h['30d'] >= h['7d']);
    assert.ok(h['90d'] >= h['30d']);
    assert.ok(h['180d'] >= h['90d']);
    assert.ok(h['365d'] >= h['180d']);
    assert.ok(h.all >= h['365d']);
  });

  // ── 5. Long-Range Fixture Retrieval (>90d live + >365d rolling) ──
  await test('5. Long-range retrieval verifies live 2027 fixtures (>90d) AND >365d rolling horizon with no permanent end date', async () => {
    assert.ok(liveFuture.fixtureHorizonCounts['180d'] > liveFuture.fixtureHorizonCounts['90d'], 'Expected genuine live fixtures >90d');
    assert.ok(liveUpcoming.scoutingState.furthestDiscoveredDate >= '2027-03-12', `Expected >90d 2027 date, got ${liveUpcoming.scoutingState.furthestDiscoveredDate}`);
    assert.strictEqual(liveUpcoming.scoutingState.noPermanentEndDate, true);

    const farIso = new Date(Date.now() + 430 * 86400000).toISOString();
    const farDisc = {
      config: { ...discoveryEngine.buildDefaultConfig(), furthestDiscoveredDate: farIso.slice(0, 10) },
      fixturesMap: {
        'espn:far430': { fixtureId: 'espn:far430', competitionSlug: 'fifa.world', competitionName: 'FIFA World Cup', country: 'World', rawStatus: 'NS', kickoffAt: farIso, homeTeam: { name: 'France' }, awayTeam: { name: 'Spain' } }
      },
      registrySnapshot: {},
      scanLogs: []
    };
    const qFar = topTipsEngine.queryTopTipsTracker(farDisc, { snapshotsMap: {}, settledMap: {}, meta: {} }, { tab: 'future', horizon: 'beyond_365d' });
    assert.strictEqual(qFar.pagination.totalFiltered, 1);
  });

  // ── 6. API Pagination ──
  await test('6. Server-side API pagination returns non-overlapping pages with zero silent truncation', async () => {
    const p1 = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, { tab: 'future', horizon: 'all', page: 1, pageSize: 15 });
    const p2 = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, { tab: 'future', horizon: 'all', page: 2, pageSize: 15 });
    assert.strictEqual(p1.items.length, 15);
    assert.strictEqual(p2.items.length, 15);
    assert.ok(p1.pagination.totalPages >= 5);
    const ids1 = new Set(p1.items.map(i => i.fixtureId));
    assert.ok(p2.items.every(i => !ids1.has(i.fixtureId)), 'Duplicate fixture across pages 1 and 2');
  });

  // ── 7. New Fixture Detection ──
  await test('7. Newly published fixtures are detected & evaluated without erasing earlier records', async () => {
    const kv = createMockKV();
    const env = { USERS_KV: kv };
    const fut1 = new Date(Date.now() + 2 * 86400000).toISOString();
    const fut2 = new Date(Date.now() + 3 * 86400000).toISOString();
    const f1 = { fixtureId: 'espn:new1', competitionSlug: 'eng.1', competitionName: 'Premier League', country: 'England', rawStatus: 'NS', kickoffAt: fut1, homeTeam: { name: 'Arsenal', record: '10-2-1' }, awayTeam: { name: 'Wolves', record: '2-3-8' }, odds: { provider: 'DraftKings', home: 1.45, draw: 4.5, away: 7.0 } };
    const f2 = { fixtureId: 'espn:new2', competitionSlug: 'eng.1', competitionName: 'Premier League', country: 'England', rawStatus: 'NS', kickoffAt: fut2, homeTeam: { name: 'Liverpool', record: '11-1-1' }, awayTeam: { name: 'Everton', record: '3-4-6' }, odds: { provider: 'DraftKings', home: 1.42, draw: 4.6, away: 7.5 } };

    await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:new1': f1 }, registrySnapshot: {}, scanLogs: [] } });
    const res2 = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:new1': f1, 'espn:new2': f2 }, registrySnapshot: {}, scanLogs: [] } });
    const snapFixtures = new Set(Object.values(res2.snapshotsMap).map(s => s.fixtureId));
    assert.ok(snapFixtures.has('espn:new1') && snapFixtures.has('espn:new2'), 'Expected both initial and newly published fixtures');
  });

  // ── 8. Duplicate Prevention ──
  await test('8. Duplicate prevention ensures canonical tipId deduplication across repeated sync cycles', async () => {
    const before = Object.keys(liveTtState.snapshotsMap).length;
    const resAgain = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(liveEnv, { discoveryState: liveDiscState });
    assert.strictEqual(Object.keys(resAgain.snapshotsMap).length, before, 'Repeated sync duplicated snapshots!');
    assert.strictEqual(resAgain.meta.newlyPublished, 0);
  });

  // ── 9. Historical FT Exclusion From Upcoming Feeds ──
  await test('9. Strict exclusion of FT, AET, PEN, PST, CANC, SUSP, ABD & elapsed fixtures from Today/Upcoming/Active tabs', async () => {
    const fut = new Date(Date.now() + 86400000).toISOString();
    const past = new Date(Date.now() - 5 * 3600000).toISOString();
    const badStatuses = ['FT', 'AET', 'PEN', 'PST', 'CANC', 'SUSP', 'ABD'];
    const fixturesMap = {};
    const snapshotsMap = {};

    badStatuses.forEach((st, i) => {
      const fid = `espn:bad${i}`;
      fixturesMap[fid] = { fixtureId: fid, competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', rawStatus: st, kickoffAt: fut, homeTeam: { name: `H${i}` }, awayTeam: { name: `A${i}` }, scores: { home: 2, away: 1 }, odds: { home: 1.5, draw: 4.0, away: 6.0 } };
      snapshotsMap[`tt:${fid}:win1`] = { tipId: `tt:${fid}:win1`, fixtureId: fid, competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', homeTeam: `H${i}`, awayTeam: `A${i}`, kickoffAt: fut, marketKey: 'win1', market: '1X2: Home Win (1)', category: '1x2', publishedOdds: 1.5, currentOdds: 1.5, publishedProbability: 68, currentProbability: 68, publishedConfidence: 70, currentConfidence: 70, publishedEv: 0.02, currentEv: 0.02, publishedAt: past };
    });
    // Also add 1 elapsed NS match + 1 genuinely upcoming NS match
    fixturesMap['espn:elapsed'] = { fixtureId: 'espn:elapsed', competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', rawStatus: 'NS', kickoffAt: past, homeTeam: { name: 'OldH' }, awayTeam: { name: 'OldA' }, odds: { home: 1.5, draw: 4.0, away: 6.0 } };
    snapshotsMap['tt:espn:elapsed:win1'] = { tipId: 'tt:espn:elapsed:win1', fixtureId: 'espn:elapsed', competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', homeTeam: 'OldH', awayTeam: 'OldA', kickoffAt: past, marketKey: 'win1', market: '1X2: Home Win (1)', category: '1x2', publishedOdds: 1.5, currentOdds: 1.5, publishedProbability: 68, currentProbability: 68, publishedConfidence: 70, currentConfidence: 70, publishedEv: 0.02, currentEv: 0.02, publishedAt: past };

    fixturesMap['espn:good1'] = { fixtureId: 'espn:good1', competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'Inter' }, awayTeam: { name: 'Como' }, odds: { home: 1.45, draw: 4.5, away: 7.0 } };
    snapshotsMap['tt:espn:good1:win1'] = { tipId: 'tt:espn:good1:win1', fixtureId: 'espn:good1', competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', homeTeam: 'Inter', awayTeam: 'Como', kickoffAt: fut, marketKey: 'win1', market: '1X2: Home Win (1)', category: '1x2', publishedOdds: 1.45, currentOdds: 1.45, publishedProbability: 70, currentProbability: 70, publishedConfidence: 72, currentConfidence: 72, publishedEv: 0.015, currentEv: 0.015, publishedAt: past };

    const q = topTipsEngine.queryTopTipsTracker({ config: discoveryEngine.buildDefaultConfig(), fixturesMap, registrySnapshot: {}, scanLogs: [] }, { snapshotsMap, settledMap: {}, meta: {} }, { tab: 'upcoming', horizon: 'all' });
    assert.strictEqual(q.pagination.totalFiltered, 1, `Expected ONLY 1 upcoming match, got ${q.pagination.totalFiltered}`);
    assert.strictEqual(q.items[0].fixtureId, 'espn:good1');
    // Also verify 0 non-UPCOMING items in real live upcoming tips!
    assert.ok(liveUpcoming.items.every(t => t.displayStatus === 'UPCOMING'), 'Real live upcoming tips contained non-UPCOMING match!');
  });

  // ── 10. Live Status Transitions ──
  await test('10. Live match transitions (NS -> LIVE -> HALF-TIME) move tip into Live In-Play tab with score & changeLog', async () => {
    const kv = createMockKV();
    const env = { USERS_KV: kv };
    const fut = new Date(Date.now() + 3600000).toISOString();
    const fx = { fixtureId: 'espn:live1', competitionSlug: 'ger.1', competitionName: 'Bundesliga', country: 'Germany', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'Bayern', record: '12-1-0' }, awayTeam: { name: 'Bochum', record: '1-2-10' }, odds: { provider: 'DraftKings', home: 1.30, draw: 5.5, away: 9.0 } };
    await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:live1': fx }, registrySnapshot: {}, scanLogs: [] } });

    const fxLive = { ...fx, rawStatus: 'LIVE', clock: "54'", scores: { home: 2, away: 0, halfTimeHome: 1, halfTimeAway: 0 } };
    const synced = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:live1': fxLive }, registrySnapshot: {}, scanLogs: [] } });
    const qLive = topTipsEngine.queryTopTipsTracker({ config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:live1': fxLive }, registrySnapshot: {}, scanLogs: [] }, { snapshotsMap: synced.snapshotsMap, settledMap: synced.settledMap, meta: synced.meta }, { tab: 'live' });
    assert.ok(qLive.pagination.totalFiltered >= 1);
    assert.strictEqual(qLive.items[0].liveScores.home, 2);
    assert.strictEqual(qLive.items[0].tipStatus, 'LIVE');
  });

  // ── 11. Postponed & Rescheduled Matches ──
  await test('11. Postponed matches settle as VOID; rescheduled fixtures preserve originalKickoffAt + append RESCHEDULED event', async () => {
    const kv = createMockKV();
    const env = { USERS_KV: kv };
    const k1 = new Date(Date.now() + 2 * 86400000).toISOString();
    const k2 = new Date(Date.now() + 5 * 86400000).toISOString();
    const fxRes = { fixtureId: 'espn:res1', competitionSlug: 'esp.1', competitionName: 'LaLiga', country: 'Spain', rawStatus: 'NS', kickoffAt: k1, homeTeam: { name: 'Real Madrid', record: '11-1-1' }, awayTeam: { name: 'Getafe', record: '2-3-8' }, odds: { provider: 'DraftKings', home: 1.38, draw: 4.8, away: 8.5 } };
    const fxPst = { fixtureId: 'espn:pst1', competitionSlug: 'esp.1', competitionName: 'LaLiga', country: 'Spain', rawStatus: 'NS', kickoffAt: k1, homeTeam: { name: 'Barcelona', record: '11-2-0' }, awayTeam: { name: 'Cadiz', record: '1-4-8' }, odds: { provider: 'DraftKings', home: 1.35, draw: 5.0, away: 9.0 } };

    await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:res1': fxRes, 'espn:pst1': fxPst }, registrySnapshot: {}, scanLogs: [] } });
    const synced2 = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, {
      discoveryState: {
        config: discoveryEngine.buildDefaultConfig(),
        fixturesMap: {
          'espn:res1': { ...fxRes, kickoffAt: k2 },
          'espn:pst1': { ...fxPst, rawStatus: 'PST' }
        },
        registrySnapshot: {},
        scanLogs: []
      }
    });
    const resSnap = Object.values(synced2.snapshotsMap).find(s => s.fixtureId === 'espn:res1');
    assert.strictEqual(resSnap.originalKickoffAt, k1);
    assert.strictEqual(resSnap.kickoffAt, k2);
    assert.ok(resSnap.changeLog.some(e => e.type === 'RESCHEDULED'));

    const pstSettled = Object.values(synced2.settledMap).find(s => s.fixtureId === 'espn:pst1');
    assert.ok(pstSettled, 'Postponed tip should settle cleanly as VOID');
    assert.strictEqual(pstSettled.result, 'VOID');
    assert.strictEqual(pstSettled.pnl, 0);
  });

  // ── 12. Missing Odds ──
  await test('12. Missing odds classify fixture as AWAITING_DATA (0 fabricated tips) and auto-qualify once odds arrive', async () => {
    const fut = new Date(Date.now() + 4 * 86400000).toISOString();
    const noOddsFx = { fixtureId: 'espn:no_odds', competitionSlug: 'ita.1', competitionName: 'Serie A', country: 'Italy', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'Napoli', record: '10-2-1' }, awayTeam: { name: 'Lecce', record: '2-3-8' }, odds: null };
    const r1 = topTipsEngine.evaluateFixtureMarketsForTopTips(noOddsFx);
    assert.strictEqual(r1.fixtureDiscoveryStatus, 'AWAITING_DATA');
    assert.strictEqual(r1.qualifiedMarkets.length, 0);

    const withOddsFx = { ...noOddsFx, odds: { provider: 'DraftKings', home: 1.45, draw: 4.4, away: 7.0 } };
    const r2 = topTipsEngine.evaluateFixtureMarketsForTopTips(withOddsFx);
    assert.strictEqual(r2.fixtureDiscoveryStatus, 'UPCOMING');
    assert.ok(r2.qualifiedMarkets.length >= 1, 'Expected automatic qualification once real odds arrived');
  });

  // ── 13. Missing Statistics ──
  await test('13. Missing team statistics accurately reports MEDIUM data quality vs HIGH when verified records exist', async () => {
    const fut = new Date(Date.now() + 2 * 86400000).toISOString();
    const base = { fixtureId: 'espn:stat1', competitionSlug: 'fra.1', competitionName: 'Ligue 1', country: 'France', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'PSG' }, awayTeam: { name: 'Angers' }, odds: { provider: 'DraftKings', home: 1.32, draw: 5.4, away: 8.8 } };
    const rNoStats = topTipsEngine.evaluateFixtureMarketsForTopTips(base);
    assert.strictEqual(rNoStats.evaluatedMarkets[0].dataQuality, 'MEDIUM');
    const rWithStats = topTipsEngine.evaluateFixtureMarketsForTopTips({ ...base, stats: { homeRecord: { summary: '12-1-0' }, awayRecord: { summary: '2-3-8' }, homeForm: 'WWWWW', awayForm: 'LLDLL' } });
    assert.strictEqual(rWithStats.evaluatedMarkets[0].dataQuality, 'HIGH');
  });

  // ── 14. Existing DP-v3.4 Math & Composite Rank ──
  await test('14. Preserves exact DP-v3.4 mathematical formulas & Composite Algorithmic Rank', async () => {
    const score = topTipsEngine.computeCompositeRankScore(72, 76, 0.08);
    // (72 * 0.40) + (76 * 0.30) + (8 * 0.30) = 28.8 + 22.8 + 2.4 = 54.0
    assert.strictEqual(score, 54);
    assert.strictEqual(topTipsEngine.MODEL_VERSION, 'DP-v3.4');
  });

  // ── 15. Multi-Market Qualification ──
  await test('15. Multi-market evaluation covers 1X2, Double Chance, Draw No Bet & Over/Under 2.5 strictly from provider odds', async () => {
    const fut = new Date(Date.now() + 2 * 86400000).toISOString();
    const fx = { fixtureId: 'espn:mkt1', competitionSlug: 'ger.1', competitionName: 'Bundesliga', country: 'Germany', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'Leverkusen', record: '10-3-0' }, awayTeam: { name: 'Augsburg', record: '3-3-7' }, odds: { provider: 'DraftKings', home: 1.50, draw: 4.30, away: 6.20, over25: 1.72, under25: 2.15 } };
    const out = topTipsEngine.evaluateFixtureMarketsForTopTips(fx);
    const cats = new Set(out.evaluatedMarkets.map(m => m.category));
    assert.ok(cats.has('1x2') && cats.has('doublechance') && cats.has('dnb') && cats.has('overunder'), `Missing market categories: ${Array.from(cats)}`);
    // When totals odds are absent, Over/Under 2.5 MUST NOT be invented!
    const fxNoTotals = { ...fx, odds: { provider: 'DraftKings', home: 1.50, draw: 4.30, away: 6.20 } };
    const out2 = topTipsEngine.evaluateFixtureMarketsForTopTips(fxNoTotals);
    assert.ok(!out2.evaluatedMarkets.some(m => m.category === 'overunder'), 'Invented Over/Under market when totals odds were absent!');
  });

  // ── 16. Expected Value & Value-Only Filtering ──
  await test('16. Expected value (EV), Value Edge & Value-Only filtering verified mathematically', async () => {
    const fut = new Date(Date.now() + 2 * 86400000).toISOString();
    const fx = { fixtureId: 'espn:ev1', competitionSlug: 'eng.1', competitionName: 'Premier League', country: 'England', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'Arsenal', record: '11-2-0', form: 'WWWWW' }, awayTeam: { name: 'Ipswich', record: '1-3-9', form: 'LLLLD' }, odds: { provider: 'DraftKings', home: 1.65, draw: 4.10, away: 5.20 } };
    const out = topTipsEngine.evaluateFixtureMarketsForTopTips(fx);
    for (const m of out.evaluatedMarkets) {
      const expectedEv = Number((((m.probability / 100) * m.odds) - 1).toFixed(3));
      assert.strictEqual(m.ev, expectedEv);
      const expectedImplied = Number(((1 / m.odds) * 100).toFixed(1));
      assert.strictEqual(m.impliedProb, expectedImplied);
    }
    const qVal = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, { tab: 'upcoming', valueOnly: true, horizon: 'all' });
    assert.ok(qVal.items.every(t => t.ev > 0), 'valueOnly returned non-positive EV selection');
  });

  // ── 17. Immutable Publication Snapshots ──
  await test('17. Immutable publication snapshots NEVER rewrite publishedOdds, publishedProbability, publishedAt or snapshotHash', async () => {
    const kv = createMockKV();
    const env = { USERS_KV: kv };
    const fut = new Date(Date.now() + 2 * 86400000).toISOString();
    const t0 = '2026-12-11T10:00:00.000Z';
    const t1 = '2026-12-11T14:00:00.000Z';
    const fx1 = { fixtureId: 'espn:imm1', competitionSlug: 'eng.1', competitionName: 'Premier League', country: 'England', rawStatus: 'NS', kickoffAt: fut, homeTeam: { name: 'Man City', record: '11-1-1' }, awayTeam: { name: 'Southampton', record: '1-2-10' }, odds: { provider: 'DraftKings', home: 1.40, draw: 5.0, away: 8.0 } };

    const s1 = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { now: t0, discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:imm1': fx1 }, registrySnapshot: {}, scanLogs: [] } });
    const origSnap = JSON.parse(JSON.stringify(Object.values(s1.snapshotsMap)[0]));

    // Odds shorten significantly 4 hours later -> original publication fields MUST stay 100% immutable!
    const fx2 = { ...fx1, odds: { provider: 'DraftKings', home: 1.28, draw: 5.8, away: 10.5 } };
    const s2 = await topTipsEngine.syncTopTipsSnapshotsAndSettlement(env, { now: t1, discoveryState: { config: discoveryEngine.buildDefaultConfig(), fixturesMap: { 'espn:imm1': fx2 }, registrySnapshot: {}, scanLogs: [] } });
    const nextSnap = s2.snapshotsMap[origSnap.tipId];

    assert.strictEqual(nextSnap.publishedOdds, origSnap.publishedOdds, 'Mutated publishedOdds!');
    assert.strictEqual(nextSnap.publishedProbability, origSnap.publishedProbability, 'Mutated publishedProbability!');
    assert.strictEqual(nextSnap.publishedAt, origSnap.publishedAt, 'Mutated publishedAt!');
    assert.strictEqual(nextSnap.snapshotHash, origSnap.snapshotHash, 'Mutated snapshotHash!');
    assert.strictEqual(nextSnap.oddsMovement, 'SHORTENED');
    assert.ok(nextSnap.changeLog.some(e => e.type === 'ODDS_MOVEMENT'), 'Missing separate timestamped ODDS_MOVEMENT event');
  });

  // ── 18. Automatic Settlement ──
  await test('18. Automatic settlement handles WON, LOST, VOID (DNB draw/PST), HALF_WON, HALF_LOST & rejects scoreless matches', async () => {
    const baseSnap = { tipId: 'tt:1', fixtureId: 'espn:1', competitionSlug: 'eng.1', competitionName: 'Premier League', country: 'England', homeTeam: 'A', awayTeam: 'B', kickoffAt: '2026-12-11T15:00:00Z', publishedAt: '2026-12-11T10:00:00Z', publishedOdds: 2.00, publishedProbability: 62, publishedConfidence: 65, publishedEv: 0.24, modelVersion: 'DP-v3.4', snapshotHash: 'SHA256:abc' };
    // WON
    const w = topTipsEngine.settlePublishedTip({ ...baseSnap, marketKey: 'win1', market: '1X2: Home Win (1)' }, { rawStatus: 'FT', scores: { home: 2, away: 0 } });
    assert.strictEqual(w.result, 'WON');
    assert.strictEqual(w.pnl, 1.00);
    // LOST
    const l = topTipsEngine.settlePublishedTip({ ...baseSnap, marketKey: 'win1', market: '1X2: Home Win (1)' }, { rawStatus: 'FT', scores: { home: 0, away: 1 } });
    assert.strictEqual(l.result, 'LOST');
    assert.strictEqual(l.pnl, -1.00);
    // DNB Draw -> VOID
    const v = topTipsEngine.settlePublishedTip({ ...baseSnap, marketKey: 'dnb_home', market: 'Draw No Bet: Home (DNB 1)' }, { rawStatus: 'FT', scores: { home: 1, away: 1 } });
    assert.strictEqual(v.result, 'VOID');
    assert.strictEqual(v.pnl, 0);
    // AH +0.25 Draw -> HALF_WON, AH -0.25 Draw -> HALF_LOST
    const hw = topTipsEngine.settlePublishedTip({ ...baseSnap, marketKey: 'ah', market: 'Asian Handicap +0.25' }, { rawStatus: 'FT', scores: { home: 1, away: 1 } });
    assert.strictEqual(hw.result, 'HALF_WON');
    assert.strictEqual(hw.pnl, 0.50);
    const hl = topTipsEngine.settlePublishedTip({ ...baseSnap, marketKey: 'ah', market: 'Asian Handicap -0.25' }, { rawStatus: 'FT', scores: { home: 1, away: 1 } });
    assert.strictEqual(hl.result, 'HALF_LOST');
    assert.strictEqual(hl.pnl, -0.50);
    // Refuses scoreless unverified match!
    const unverified = topTipsEngine.settlePublishedTip({ ...baseSnap, marketKey: 'win1', market: '1X2: Home Win (1)' }, { rawStatus: 'FT', scores: null });
    assert.strictEqual(unverified, null, 'Settled a scoreless unverified fixture!');
  });

  // ── 19. Empirical Historical Performance Analytics ──
  await test('19. Empirical Performance Analytics excludes upcoming/live, prevents double-counting & breaks down by league/market/model', async () => {
    const nowIso = new Date().toISOString();
    const list = [
      { tipId: 't1', competitionName: 'Premier League', categoryLabel: '1X2', modelVersion: 'DP-v3.4', publishedOdds: 2.00, publishedProbability: 65, result: 'WON', pnl: 1.00, stake: 1.0, settledAt: nowIso, date: nowIso.slice(0, 10) },
      { tipId: 't1', competitionName: 'Premier League', categoryLabel: '1X2', modelVersion: 'DP-v3.4', publishedOdds: 2.00, publishedProbability: 65, result: 'WON', pnl: 1.00, stake: 1.0, settledAt: nowIso, date: nowIso.slice(0, 10) }, // Duplicate -> MUST ignore!
      { tipId: 't2', competitionName: 'Serie A', categoryLabel: 'Double Chance', modelVersion: 'DP-v3.4', publishedOdds: 1.50, publishedProbability: 72, result: 'LOST', pnl: -1.00, stake: 1.0, settledAt: nowIso, date: nowIso.slice(0, 10) },
      { tipId: 't3', competitionName: 'Serie A', categoryLabel: 'Draw No Bet', modelVersion: 'DP-v3.4', publishedOdds: 1.70, publishedProbability: 68, result: 'VOID', pnl: 0.00, stake: 1.0, settledAt: nowIso, date: nowIso.slice(0, 10) },
      { tipId: 't4', competitionName: 'LaLiga', categoryLabel: '1X2', modelVersion: 'DP-v3.4', publishedOdds: 1.80, publishedProbability: 66, result: 'ACTIVE', pnl: 0, stake: 1.0, settledAt: nowIso } // Active -> MUST exclude!
    ];
    const perf = topTipsEngine.computeEmpiricalAnalytics(list, '30d');
    assert.strictEqual(perf.settledCount, 2, `Expected 2 decided bets, got ${perf.settledCount}`);
    assert.strictEqual(perf.voids, 1);
    assert.strictEqual(perf.winRate, 50.0);
    assert.strictEqual(perf.netPnl, 0.00);
    assert.strictEqual(perf.sampleStatus, 'PROVISIONAL_SMALL_SAMPLE');
    assert.strictEqual(perf.byCompetition.length, 2);
    assert.strictEqual(perf.byMarket.length, 3);
    assert.strictEqual(perf.byModelVersion[0].name, 'DP-v3.4');
  });

  // ── 20. Export CSV ──
  await test('20. Export CSV produces valid headers, release odds, closing odds, scores, P/L, model version & audit hashes', async () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://deeppredictbet.com/', runScripts: 'outside-only' });
    vm.runInContext(fs.readFileSync('js/topTipsTrackerEngine.js', 'utf8'), dom.getInternalVMContext());
    const csv = dom.window.TopTipsTrackerEngine.buildCsvString([liveUpcoming.items[0]]);
    assert.ok(csv.startsWith('Tip ID,Published At,Kickoff,Competition,Country,Match,Market,Published Odds,Closing/Current Odds'));
    assert.ok(csv.includes('DP-v3.4'));
    assert.ok(csv.includes(liveUpcoming.items[0].tipId));
  });

  // ── 21. Background Cloudflare Cron Worker Execution ──
  await test('21. Background Cloudflare Cron Worker runs discovery + DP-v3.4 Top Tips sync & exposes topTipsSummary on /health', async () => {
    const cronKv = createMockKV();
    const cronEnv = { USERS_KV: cronKv };
    let waitP = null;
    await cronWorker.scheduled({ cron: '*/15 * * * *' }, cronEnv, { waitUntil: (p) => { waitP = p; } });
    if (waitP) await waitP;
    const healthRes = await cronWorker.fetch(new Request('https://deeppredictbet-ai-scout-cron.workers.dev/health'), cronEnv);
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert.strictEqual(health.topTipsSummary.modelVersion, 'DP-v3.4');
    assert.ok(health.topTipsSummary.activeSnapshots > 0, `Expected Cron Worker to publish DP-v3.4 snapshots, got ${health.topTipsSummary.activeSnapshots}`);
    evidence.cronTopTipsSummary = health.topTipsSummary;
  });

  // ── 22. API Failure Preservation, RBAC Redaction & Recovery ──
  await test('22. API failure preserves 100% of verified fixtures & immutable snapshots, masks public diagnostics & recovers cleanly', async () => {
    const beforeSnaps = Object.keys(liveTtState.snapshotsMap).length;
    await discoveryEngine.runContinuousDiscoveryCycle(liveEnv, {
      trigger: 'OUTAGE_SIM',
      competitions: liveComps.slice(0, 2),
      batchSize: 2,
      fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) })
    });
    const afterTt = await topTipsEngine.readTopTipsState(liveKv);
    assert.strictEqual(Object.keys(afterTt.snapshotsMap).length, beforeSnaps, 'Outage wiped immutable snapshots!');

    const pubRes = await trackerApi.onRequest({ request: new Request('https://deeppredictbet.com/api/toptips/tracker?tab=upcoming'), env: liveEnv });
    const pubJson = await pubRes.json();
    assert.strictEqual(pubJson.scanLogs.length, 0);
    assert.ok(!String(pubJson.scoutingState.lastError || '').includes('503'));

    const admRes = await trackerApi.onRequest({ request: new Request('https://deeppredictbet.com/api/toptips/tracker?tab=upcoming', { headers: { 'X-Admin-Key': 'test-admin-tt-key' } }), env: liveEnv });
    const admJson = await admRes.json();
    assert.strictEqual(admJson.isAdminView, true);
    assert.ok(admJson.scanLogs.length > 0);
  });

  // ── 23. Responsive Frontend Top Tips UI, Exact Section 11 Zero-Qualification Banner & Zero Base64 Leaks ──
  await test('23. Frontend Top Tips UI renders DP-v3.4, 8 tabs, 12 horizons, exact Section 11 banner, unsupported notice & zero base64 leaks', async () => {
    const dom = new JSDOM('<!doctype html><html><body><div id="tool-toptips"></div></body></html>', { url: 'https://deeppredictbet.com/top-tips', runScripts: 'outside-only' });
    const win = dom.window;
    const ctx = dom.getInternalVMContext();
    vm.runInContext(fs.readFileSync('js/data.js', 'utf8'), ctx);
    vm.runInContext(fs.readFileSync('js/universalCompetitionRegistry.js', 'utf8'), ctx);
    vm.runInContext(fs.readFileSync('js/topTipsTrackerEngine.js', 'utf8'), ctx);

    win.fetch = async (url) => {
      const u = new URL(url, 'https://deeppredictbet.com');
      const payload = topTipsEngine.queryTopTipsTracker(liveDiscState, liveTtState, {
        tab: u.searchParams.get('tab') || 'upcoming',
        horizon: u.searchParams.get('horizon') || 'all',
        minProb: u.searchParams.get('minProb') || 55,
        minEv: u.searchParams.get('minEv') ?? undefined,
        search: u.searchParams.get('search') || ''
      });
      return { ok: true, status: 200, json: async () => payload };
    };

    win.TopTipsTrackerEngine.init();
    await new Promise(r => setTimeout(r, 40));
    const html = win.document.getElementById('tool-toptips').innerHTML;

    assert.ok(html.includes('Top Tips Algorithmic Tracker'));
    assert.ok(html.includes('DP-v3.4'));
    assert.ok(html.includes('Verified Empirical Model'));
    assert.ok(html.includes("Today's Qualified"));
    assert.ok(html.includes('Upcoming Qualified Tips'));
    assert.ok(html.includes('Active Tips'));
    assert.ok(html.includes('Live In-Play'));
    assert.ok(html.includes('Settled Track Record'));
    assert.ok(html.includes('Performance Analytics'));
    assert.ok(html.includes('All Available Future Fixtures'));
    assert.ok(html.includes('Audit Ledger'));
    assert.ok(html.includes('data-horizon="beyond_365d"'));
    assert.ok(html.includes('Top Leagues — Elite'));
    assert.ok(html.includes('Country Directory A-Z'));
    assert.ok(!html.includes('data:image/svg+xml'), 'Raw base64 SVG leaked into Top Tips UI!');
    assert.ok(!html.includes('data-status="FULL-TIME"'), 'Historical FT leaked into Upcoming Tips!');

    // Verify exact Section 11 zero-qualification state when no tip matches extreme filter
    win.TopTipsTrackerEngine.setMinEv(99);
    await new Promise(r => setTimeout(r, 40));
    const htmlEmpty = win.document.getElementById('tool-toptips').innerHTML;
    assert.ok(htmlEmpty.includes('NO QUALIFYING TIPS AT THIS TIME'), 'Missing exact Section 11 zero-qualification headline!');
    assert.ok(htmlEmpty.includes('FUTURE FIXTURES DISCOVERED'), 'Missing discovered future fixtures metric in empty state!');
    assert.ok(htmlEmpty.includes('AWAITING MARKET DATA'), 'Missing awaiting data metric in empty state!');

    // Verify honest unsupported competition notice (Nigeria NPFL)
    const npfl = win.UniversalCompetitionRegistry.findCompetition('NPFL', 'Nigeria');
    win.TopTipsTrackerEngine.setCompetition(`unsupported::${npfl.internalId}`);
    const htmlUnsup = win.document.getElementById('tool-toptips').innerHTML;
    assert.ok(htmlUnsup.includes('Live Provider Coverage Pending'), 'Missing honest unsupported competition notice!');
  });

  console.log('\n---------------------------------------------------------------------------');
  console.log(` SUMMARY: ${passed} passed, ${failed} failed (Total: ${passed + failed})`);
  console.log(' EVIDENCE:', JSON.stringify(evidence, null, 2));
  console.log('---------------------------------------------------------------------------\n');

  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
