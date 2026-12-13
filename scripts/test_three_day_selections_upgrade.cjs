/**
 * DeepPredictBet — Three-Day Football Selections Graphic Upgrade Regression Suite
 *
 * Verifies all 12 mandatory Section 7 regression items:
 *  1. Correct third-day date calculation (including year/month rollover & anchor date).
 *  2. Correct timezone conversion across midnight boundaries (WAT, GMT, EAT, UTC).
 *  3. Correct three-day matchday grouping (Today / Tomorrow / Next Tomorrow + empty day honesty).
 *  4. Independent daily odds calculations (never combined across days).
 *  5. Official club crest resolution & transparent inline caching.
 *  6. Correct team-to-crest mapping & cross-club/flag/competition-logo rejection.
 *  7. Neutral missing crest fallback (zero circular initials placeholders!).
 *  8. Official DeepPredictBet three-colour wordmark (#16A34A / #2563EB / #DC2626).
 *  9. Mobile readability & multi-page auto-pagination.
 * 10. Real Sharp PNG & SVG export with embedded official club crests.
 * 11. Existing Two-Day Football Selections functionality preserved 100%.
 * 12. Existing Omni-Channel Social Publishing & snapshot immutability preserved 100%.
 */

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const sharp = require('sharp');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ [${passed}] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ❌ FAIL: ${name}\n     -> ${err.message}`);
  }
}

function createMockKV() {
  const store = new Map();
  return {
    async get(k, t) {
      if (!store.has(k)) return null;
      const v = store.get(k);
      return t === 'json' ? JSON.parse(v) : v;
    },
    async put(k, v) { store.set(k, typeof v === 'string' ? v : JSON.stringify(v)); }
  };
}

// 1x1 transparent PNG data URI for deterministic unit tests (plus live ESPN crest test in test 5 & 10)
const VALID_SAMPLE_PNG_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function run() {
  console.log('\n=======================================================================');
  console.log('🎬 DeepPredictBet — Three-Day Selections, Official Crests & Brand Suite');
  console.log('=======================================================================\n');

  const mediaApi = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/admin/media-studio.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/teamCrests.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/competitionThemeEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/selectionsMediaStudioEngine.js')).href);
  const studio = globalThis.SelectionsMediaStudioEngine;

  // Sunday, 13 Dec 2026 11:00 UTC (12:00 WAT)
  const sunNowMs = Date.parse('2026-12-13T11:00:00Z');

  const fixturesMap = {
    'espn:ita.1:101': {
      fixtureId: 'espn:ita.1:101',
      competitionId: 135,
      competitionSlug: 'ita.1',
      competitionName: 'Serie A',
      country: 'Italy',
      homeTeam: { id: '112', name: 'Lazio', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png' },
      awayTeam: { id: '104', name: 'AS Roma', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png' },
      kickoffAt: '2026-12-13T16:30:00Z', // 17:30 WAT (Sunday Dec 13)
      statusShort: 'NS',
      odds: { home: 2.30, draw: 3.25, away: 3.15, provider: 'DraftKings' }
    },
    'espn:eng.1:102': {
      fixtureId: 'espn:eng.1:102',
      competitionId: 39,
      competitionSlug: 'eng.1',
      competitionName: 'Premier League',
      country: 'England',
      homeTeam: { id: '359', name: 'Arsenal', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' },
      awayTeam: { id: '363', name: 'Chelsea', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' },
      kickoffAt: '2026-12-13T19:00:00Z', // 20:00 WAT (Sunday Dec 13)
      statusShort: 'NS',
      odds: { home: 1.75, draw: 3.70, away: 4.50, provider: 'DraftKings' }
    },
    'espn:esp.1:201': {
      fixtureId: 'espn:esp.1:201',
      competitionId: 140,
      competitionSlug: 'esp.1',
      competitionName: 'LaLiga',
      country: 'Spain',
      homeTeam: { id: '86', name: 'Real Madrid', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png' },
      awayTeam: { id: '83', name: 'Barcelona', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png' },
      kickoffAt: '2026-12-14T19:00:00Z', // 20:00 WAT (Monday Dec 14)
      statusShort: 'NS',
      odds: { home: 1.95, draw: 3.60, away: 3.70, provider: 'DraftKings' }
    },
    'espn:ger.1:202': {
      fixtureId: 'espn:ger.1:202',
      competitionId: 78,
      competitionSlug: 'ger.1',
      competitionName: 'Bundesliga',
      country: 'Germany',
      homeTeam: { id: '132', name: 'Bayern Munich', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png' },
      awayTeam: { id: '124', name: 'Borussia Dortmund', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png' },
      kickoffAt: '2026-12-14T17:30:00Z', // 18:30 WAT (Monday Dec 14)
      statusShort: 'NS',
      odds: { home: 1.48, draw: 4.60, away: 6.10, provider: 'DraftKings' }
    },
    'espn:ksa.1:301': {
      fixtureId: 'espn:ksa.1:301',
      competitionId: 307,
      competitionSlug: 'ksa.1',
      competitionName: 'Saudi Pro League',
      country: 'Saudi Arabia',
      homeTeam: { id: '929', name: 'Al Ahli', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/929.png' },
      awayTeam: { id: '928', name: 'Al Ettifaq', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/928.png' },
      kickoffAt: '2026-12-15T17:30:00Z', // 18:30 WAT (Tuesday Dec 15 — Next Tomorrow!)
      statusShort: 'NS',
      odds: { home: 1.55, draw: 4.10, away: 5.50, provider: 'DraftKings' }
    },
    'espn:fra.1:302': {
      fixtureId: 'espn:fra.1:302',
      competitionId: 61,
      competitionSlug: 'fra.1',
      competitionName: 'Ligue 1',
      country: 'France',
      homeTeam: { id: '160', name: 'Paris Saint-Germain', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png' },
      awayTeam: { id: '176', name: 'Marseille', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png' },
      kickoffAt: '2026-12-15T20:00:00Z', // 21:00 WAT (Tuesday Dec 15 — Next Tomorrow!)
      statusShort: 'NS',
      odds: { home: 1.62, draw: 4.00, away: 5.20, provider: 'DraftKings' }
    },
    // Midnight UTC boundary fixture (23:30 UTC Dec 14 = 00:30 WAT Dec 15!)
    'espn:usa.1:303': {
      fixtureId: 'espn:usa.1:303',
      competitionId: 253,
      competitionSlug: 'usa.1',
      competitionName: 'MLS',
      country: 'USA',
      homeTeam: { id: null, name: 'Unknown FC Alpha', logo: '' },
      awayTeam: { id: null, name: 'Unknown FC Beta', logo: '' },
      kickoffAt: '2026-12-14T23:30:00Z', // 23:30 GMT Dec 14 vs 00:30 WAT Dec 15!
      statusShort: 'NS',
      odds: { home: 2.00, draw: 3.30, away: 3.60, provider: 'DraftKings' }
    }
  };

  const discoveryState = { config: { enabled: true }, fixturesMap, registrySnapshot: {}, scanLogs: [] };
  const topTipsState = { snapshotsMap: {}, settledMap: {}, meta: {} };

  // 1. Third-day date calculation (including year rollover & anchor baseDate)
  await test('1. Correct third-day date calculation (Dec 13 -> 14 -> 15 & Dec 30 -> Dec 31 -> Jan 1)', async () => {
    const feed = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { timezone: 'WAT', horizon: 'three_day' }, sunNowMs);
    assert.strictEqual(feed.todayIso, '2026-12-13');
    assert.strictEqual(feed.tomorrowIso, '2026-12-14');
    assert.strictEqual(feed.nextTomorrowIso, '2026-12-15');
    assert.strictEqual(feed.counts.today, 2);
    assert.strictEqual(feed.counts.tomorrow, 2);
    assert.strictEqual(feed.counts.nextTomorrow, 3); // Includes 23:30 UTC Dec 14 = 00:30 WAT Dec 15!

    // Year rollover check via baseDate
    const rollover = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { timezone: 'WAT', baseDate: '2026-12-30' }, sunNowMs);
    assert.strictEqual(rollover.todayIso, '2026-12-30');
    assert.strictEqual(rollover.tomorrowIso, '2026-12-31');
    assert.strictEqual(rollover.nextTomorrowIso, '2027-01-01');
    assert.strictEqual(studio.shiftIsoDateClient('2026-12-30', 2), '2027-01-01');
  });

  // 2. Timezone conversion across midnight boundary (GMT vs WAT vs EAT)
  await test('2. Correct timezone conversion shifts 23:30Z Dec 14 into Dec 14 (GMT) vs Dec 15 (WAT/EAT)', async () => {
    const gmtFeed = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { timezone: 'GMT', horizon: 'three_day' }, sunNowMs);
    const watFeed = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { timezone: 'WAT', horizon: 'three_day' }, sunNowMs);

    const gmtBoundary = gmtFeed.upcomingCandidates.find(c => c.fixtureId === 'espn:usa.1:303');
    const watBoundary = watFeed.upcomingCandidates.find(c => c.fixtureId === 'espn:usa.1:303');
    assert.strictEqual(gmtBoundary.dateIso, '2026-12-14');
    assert.strictEqual(gmtBoundary.timeLabel, '23:30');
    assert.strictEqual(gmtBoundary.dayBucket, 'TOMORROW');

    assert.strictEqual(watBoundary.dateIso, '2026-12-15');
    assert.strictEqual(watBoundary.timeLabel, '00:30');
    assert.strictEqual(watBoundary.dayBucket, 'NEXT_TOMORROW');
  });

  // 3. Three-Day Matchday Grouping & Honest Empty Day Message
  await test("3. Three-Day layout renders TODAY'S, TOMORROW'S & NEXT TOMORROW'S sections independently + honest empty-day message", async () => {
    const feed = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { timezone: 'WAT', horizon: 'three_day' }, sunNowMs);
    const toSel = (c) => ({ ...c, marketId: c.recommended.marketId, marketLabel: c.recommended.marketLabel, marketShortLabel: c.recommended.marketShortLabel, odds: c.recommended.odds, source: 'TOP_TIPS_DP_V34' });
    // Leave Tomorrow intentionally empty to verify empty-day message
    const sels = [...feed.todayCandidates.map(toSel), ...feed.nextTomorrowCandidates.slice(0, 2).map(toSel)];

    const out = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      timezone: 'WAT',
      dimensions: '1080x1720',
      todayIso: '2026-12-13',
      tomorrowIso: '2026-12-14',
      nextTomorrowIso: '2026-12-15',
      selections: sels
    });
    const svg = out.pages[0].svg;
    assert.ok(svg.includes("TODAY&#39;S MATCHES"), "Contains TODAY'S MATCHES");
    assert.ok(svg.includes("TOMORROW&#39;S MATCHES"), "Contains TOMORROW'S MATCHES");
    assert.ok(svg.includes("NEXT TOMORROW&#39;S MATCHES"), "Contains NEXT TOMORROW'S MATCHES");
    assert.ok(svg.includes('SUN, 13 DEC 2026'), 'Today date rendered');
    assert.ok(svg.includes('MON, 14 DEC 2026'), 'Tomorrow date rendered');
    assert.ok(svg.includes('TUE, 15 DEC 2026'), 'Next Tomorrow date rendered');
    assert.ok(svg.includes('NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.'), 'Honest empty-day message for empty Tomorrow');
  });

  // 4. Independent Daily Combined Odds Across All 3 Days (Never Cross-Day!)
  await test('4. Independent daily combined decimal odds calculated per day & NEVER multiplied across 3 days', async () => {
    const sels = [
      { fixtureId: 'd1a', competitionName: 'Serie A', country: 'Italy', homeTeam: 'Lazio', awayTeam: 'AS Roma', kickoffAt: '2026-12-13T16:30:00Z', dateIso: '2026-12-13', marketShortLabel: '1X', odds: 1.50, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'd1b', competitionName: 'Premier League', country: 'England', homeTeam: 'Arsenal', awayTeam: 'Chelsea', kickoffAt: '2026-12-13T19:00:00Z', dateIso: '2026-12-13', marketShortLabel: 'Home Win', odds: 1.80, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'd2a', competitionName: 'LaLiga', country: 'Spain', homeTeam: 'Real Madrid', awayTeam: 'Barcelona', kickoffAt: '2026-12-14T19:00:00Z', dateIso: '2026-12-14', marketShortLabel: 'Home Win', odds: 2.00, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'd2b', competitionName: 'Bundesliga', country: 'Germany', homeTeam: 'Bayern Munich', awayTeam: 'Borussia Dortmund', kickoffAt: '2026-12-14T17:30:00Z', dateIso: '2026-12-14', marketShortLabel: 'Home Win', odds: 1.50, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'd3a', competitionName: 'Saudi Pro League', country: 'Saudi Arabia', homeTeam: 'Al Ahli', awayTeam: 'Al Ettifaq', kickoffAt: '2026-12-15T17:30:00Z', dateIso: '2026-12-15', marketShortLabel: 'Home Win', odds: 1.60, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'd3b', competitionName: 'Ligue 1', country: 'France', homeTeam: 'Paris Saint-Germain', awayTeam: 'Marseille', kickoffAt: '2026-12-15T20:00:00Z', dateIso: '2026-12-15', marketShortLabel: 'Home Win', odds: 1.75, source: 'TOP_TIPS_DP_V34' }
    ];

    const out = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      timezone: 'WAT',
      dimensions: '1080x1720',
      todayIso: '2026-12-13',
      tomorrowIso: '2026-12-14',
      nextTomorrowIso: '2026-12-15',
      selections: sels
    });
    const dOdds = out.pages[0].dailyCombinedOdds;
    assert.strictEqual(dOdds.today.totalOdds, 2.70);         // 1.50 * 1.80 = 2.70
    assert.strictEqual(dOdds.tomorrow.totalOdds, 3.00);      // 2.00 * 1.50 = 3.00
    assert.strictEqual(dOdds.nextTomorrow.totalOdds, 2.80);  // 1.60 * 1.75 = 2.80
    const svg = out.pages[0].svg;
    assert.ok(svg.includes('@ 2.70') && svg.includes('@ 3.00') && svg.includes('@ 2.80'));
    assert.ok(!svg.includes('@ 22.68'), 'Never multiplies odds across all 3 days');
  });

  // 5. Official Club Crest Resolution & Transparent Inline Preloading
  await test('5. Official club crests resolve from verified football CDN & embed as preserveAspectRatio="xMidYMid meet" <image>', async () => {
    const sampleSels = [
      {
        fixtureId: 'espn:ita.1:101',
        competitionName: 'Serie A',
        country: 'Italy',
        homeTeamId: '112',
        awayTeamId: '104',
        homeTeam: 'Lazio',
        awayTeam: 'AS Roma',
        homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png',
        awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png',
        kickoffAt: '2026-12-13T16:30:00Z',
        dateIso: '2026-12-13',
        marketShortLabel: '1X',
        odds: 1.55,
        source: 'TOP_TIPS_DP_V34'
      }
    ];

    const crestMap = await studio.preloadOfficialCrests(sampleSels, { useServerProxy: false });
    assert.ok(crestMap['id:112|lazio'] && crestMap['id:112|lazio'].startsWith('data:image/png;base64,'), 'Lazio official PNG crest resolved');
    assert.ok(crestMap['id:104|as roma'] && crestMap['id:104|as roma'].startsWith('data:image/png;base64,'), 'AS Roma official PNG crest resolved');
    assert.notStrictEqual(crestMap['id:112|lazio'], crestMap['id:104|as roma'], 'Distinct official PNG bytes per club');

    const out = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      timezone: 'WAT',
      todayIso: '2026-12-13',
      selections: sampleSels,
      inlineCrestMap: crestMap
    });
    const svg = out.pages[0].svg;
    assert.ok(svg.includes('data-crest-status="official" data-team="Lazio"'), 'Lazio rendered with official crest');
    assert.ok(svg.includes('data-crest-status="official" data-team="AS Roma"'), 'AS Roma rendered with official crest');
    assert.ok(svg.includes('preserveAspectRatio="xMidYMid meet"'), 'Aspect ratio preserved with zero distortion');
    assert.ok(!svg.includes('>LAZ</text>') && !svg.includes('>AR</text>'), 'Old circular initials placeholders completely removed');
  });

  // 6. Cross-Club Misassignment, Flag & Competition Logo Rejection
  await test('6. Automated crest guard blocks cross-club ID mismatch, duplicate opponent crest, country flags & league logos', async () => {
    // Lazio teamId 112 given Roma crest 104.png -> MUST BE BLOCKED!
    const mismatchServer = mediaApi.validateOfficialClubCrestUrl({
      teamId: '112',
      teamName: 'Lazio',
      logoUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png'
    });
    assert.strictEqual(mismatchServer.valid, false, 'Backend blocks cross-club numeric teamId mismatch');

    const mismatchClient = studio.validateOfficialClubCrestClient({
      teamId: '112',
      teamName: 'Lazio',
      logoUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png'
    });
    assert.strictEqual(mismatchClient.valid, false, 'Frontend blocks cross-club numeric teamId mismatch');

    // Country flag rejected
    assert.strictEqual(studio.validateOfficialClubCrestClient({ teamName: 'Lazio', logoUrl: 'https://flagcdn.com/w80/it.png' }).valid, false);
    // Competition logo rejected
    assert.strictEqual(studio.validateOfficialClubCrestClient({ teamName: 'Lazio', logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png' }).valid, false);
    assert.strictEqual(mediaApi.validateOfficialClubCrestUrl({ teamName: 'Lazio', logoUrl: 'https://media.api-sports.io/football/leagues/135.png' }).valid, false);

    // Identical crest assigned to opposing clubs -> MUST BE BLOCKED!
    const dupPair = mediaApi.validateFixtureCrestPair(
      { id: null, name: 'Lazio', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png' },
      { id: null, name: 'AS Roma', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png' }
    );
    assert.strictEqual(dupPair.home.valid, false);
    assert.strictEqual(dupPair.away.valid, false);
  });

  // 7. Missing Crest Neutral Fallback (Zero Initials Placeholders!)
  await test('7. Unavailable club crest renders clean neutral shield fallback (NEVER initials like UF/LAZ or wrong crest)', async () => {
    const out = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      timezone: 'WAT',
      todayIso: '2026-12-13',
      selections: [{
        fixtureId: 'missing_crest_1',
        competitionName: 'Domestic Cup',
        country: 'England',
        homeTeam: 'Unknown FC Alpha',
        awayTeam: 'Unknown FC Beta',
        homeLogo: '',
        awayLogo: '',
        kickoffAt: '2026-12-13T15:00:00Z',
        dateIso: '2026-12-13',
        marketShortLabel: '1X',
        odds: 1.45,
        source: 'BET_GENERATOR'
      }]
    });
    const svg = out.pages[0].svg;
    assert.ok(svg.includes('data-crest-status="neutral-fallback" data-team="Unknown FC Alpha"'));
    assert.ok(svg.includes('data-crest-status="neutral-fallback" data-team="Unknown FC Beta"'));
    assert.ok(!svg.includes('>UF</text>') && !svg.includes('>UFA</text>'), 'Zero initials circles rendered');
  });

  // 8. Official DeepPredictBet Three-Colour Wordmark (#16A34A / #2563EB / #DC2626)
  await test('8. Restored official DeepPredictBet brand wordmark renders DEEP (#16A34A) + PREDICT (#2563EB) + BET (#DC2626)', async () => {
    assert.strictEqual(studio.OFFICIAL_BRAND_COLORS.DEEP, '#16A34A');
    assert.strictEqual(studio.OFFICIAL_BRAND_COLORS.PREDICT, '#2563EB');
    assert.strictEqual(studio.OFFICIAL_BRAND_COLORS.BET, '#DC2626');

    const out = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      timezone: 'WAT',
      todayIso: '2026-12-13',
      selections: []
    });
    const svg = out.pages[0].svg;
    const triPattern = '<tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan>';
    const matches = svg.split(triPattern).length - 1;
    assert.ok(matches >= 2, `Expected 3-colour wordmark in both header & footer, found ${matches}`);
    assert.ok(!svg.includes('fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="22" letter-spacing="1.2">DEEPPREDICTBET'), 'Old all-white wordmark completely removed');
  });

  // 9. Mobile Graphic Readability & Automatic Multi-Page Pagination
  await test('9. Large three-day fixture volume auto-paginates cleanly into numbered readable slides rather than shrinking text', async () => {
    const many = [];
    for (let i = 0; i < 6; i++) {
      many.push({ fixtureId: `t_${i}`, competitionName: 'Premier League', country: 'England', homeTeam: `Home T${i}`, awayTeam: `Away T${i}`, kickoffAt: '2026-12-13T15:00:00Z', dateIso: '2026-12-13', marketShortLabel: '1X', odds: 1.35, source: 'TOP_TIPS_DP_V34' });
      many.push({ fixtureId: `m_${i}`, competitionName: 'LaLiga', country: 'Spain', homeTeam: `Home M${i}`, awayTeam: `Away M${i}`, kickoffAt: '2026-12-14T18:00:00Z', dateIso: '2026-12-14', marketShortLabel: 'Home Win', odds: 1.65, source: 'TOP_TIPS_DP_V34' });
      many.push({ fixtureId: `n_${i}`, competitionName: 'Serie A', country: 'Italy', homeTeam: `Home N${i}`, awayTeam: `Away N${i}`, kickoffAt: '2026-12-15T19:00:00Z', dateIso: '2026-12-15', marketShortLabel: 'Over 2.5', odds: 1.78, source: 'TOP_TIPS_DP_V34' });
    }
    const paged = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      dimensions: '1080x1720',
      timezone: 'WAT',
      todayIso: '2026-12-13',
      tomorrowIso: '2026-12-14',
      nextTomorrowIso: '2026-12-15',
      selections: many
    });
    assert.strictEqual(paged.totalPages, 2, '6 picks/day (max 4/section on 1080x1720) cleanly splits into 2 readable slides');
    assert.ok(paged.pages[0].svg.includes('PAGE 1 / 2') && paged.pages[1].svg.includes('PAGE 2 / 2'));
    assert.strictEqual(paged.pages[0].width, 1080);
  });

  // 10. Real Sharp PNG & SVG Exports With Embedded Official Club Crests
  await test('10. Real Sharp PNG & SVG exports rasterize embedded transparent official club crests cleanly at 1080x1720', async () => {
    const sels = [
      { fixtureId: 'r1', competitionName: 'Serie A', country: 'Italy', homeTeamId: '112', awayTeamId: '104', homeTeam: 'Lazio', awayTeam: 'AS Roma', homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png', awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png', kickoffAt: '2026-12-13T16:30:00Z', dateIso: '2026-12-13', marketShortLabel: '1X', odds: 1.45, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'r2', competitionName: 'LaLiga', country: 'Spain', homeTeamId: '86', awayTeamId: '83', homeTeam: 'Real Madrid', awayTeam: 'Barcelona', homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png', awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png', kickoffAt: '2026-12-14T19:00:00Z', dateIso: '2026-12-14', marketShortLabel: 'Over 2.5', odds: 1.68, source: 'TOP_TIPS_DP_V34' },
      { fixtureId: 'r3', competitionName: 'Ligue 1', country: 'France', homeTeamId: '160', awayTeamId: '176', homeTeam: 'Paris Saint-Germain', awayTeam: 'Marseille', homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png', awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png', kickoffAt: '2026-12-15T20:00:00Z', dateIso: '2026-12-15', marketShortLabel: 'Home Win', odds: 1.58, source: 'TOP_TIPS_DP_V34' }
    ];
    const inlineCrestMap = await studio.preloadOfficialCrests(sels, { useServerProxy: false });
    const out = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      dimensions: '1080x1720',
      timezone: 'WAT',
      todayIso: '2026-12-13',
      tomorrowIso: '2026-12-14',
      nextTomorrowIso: '2026-12-15',
      selections: sels,
      inlineCrestMap
    });
    const page = out.pages[0];
    const pngBuf = await sharp(Buffer.from(page.svg, 'utf8')).png().toBuffer();
    const meta = await sharp(pngBuf).metadata();
    assert.strictEqual(meta.format, 'png');
    assert.strictEqual(meta.width, 1080);
    assert.ok(meta.height >= 1720);
    assert.ok(pngBuf.length > 50000, `Rich rendered PNG (${pngBuf.length} bytes)`);
  });

  // 11. Existing Two-Day Football Selections Preserved 100%
  await test('11. Existing Two-Day Football Selections template preserved 100% (with official crests & tri-colour brand)', async () => {
    const out = studio.renderStudioGraphicPages({
      template: 'two_day_selections',
      dimensions: '1080x1350',
      timezone: 'WAT',
      todayIso: '2026-12-13',
      tomorrowIso: '2026-12-14',
      selections: [
        { fixtureId: 'td1', competitionName: 'Serie A', country: 'Italy', homeTeamId: '112', awayTeamId: '104', homeTeam: 'Lazio', awayTeam: 'AS Roma', homeLogo: VALID_SAMPLE_PNG_URI, awayLogo: VALID_SAMPLE_PNG_URI, kickoffAt: '2026-12-13T16:30:00Z', dateIso: '2026-12-13', marketShortLabel: '1X', odds: 1.45, source: 'TOP_TIPS_DP_V34' }
      ],
      inlineCrestMap: { 'id:112|lazio': VALID_SAMPLE_PNG_URI, 'id:104|as roma': VALID_SAMPLE_PNG_URI }
    });
    const svg = out.pages[0].svg;
    assert.ok(svg.includes("TODAY&#39;S MATCHES"));
    assert.ok(svg.includes("TOMORROW&#39;S MATCHES"));
    assert.ok(!svg.includes("NEXT TOMORROW&#39;S MATCHES"), 'Two-Day template stays strictly 2 days');
    assert.ok(svg.includes('<tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan>'));
  });

  // 12. Existing Social Publishing & Immutable Snapshots Preserved 100%
  await test('12. Omni-Channel social publishing, caption generation & immutable snapshots work cleanly for Three-Day graphics', async () => {
    const kv = createMockKV();
    const env = { USERS_KV: kv };
    const pub = await mediaApi.executeMediaStudioPublish(env, {
      template: 'three_day_selections',
      headline: 'THREE-DAY FOOTBALL SELECTIONS',
      timezone: 'WAT',
      dimensions: '1080x1720',
      selections: [
        { fixtureId: 'espn:ita.1:101', competitionName: 'Serie A', homeTeamId: '112', awayTeamId: '104', homeTeam: 'Lazio', awayTeam: 'AS Roma', homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png', awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png', kickoffAt: '2026-12-13T16:30:00Z', statusShort: 'NS', marketId: 'dc1x', marketLabel: 'Double Chance 1X', marketShortLabel: '1X', odds: 1.45, source: 'TOP_TIPS_DP_V34' },
        { fixtureId: 'espn:esp.1:201', competitionName: 'LaLiga', homeTeamId: '86', awayTeamId: '83', homeTeam: 'Real Madrid', awayTeam: 'Barcelona', homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png', awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png', kickoffAt: '2026-12-14T19:00:00Z', statusShort: 'NS', marketId: 'win1', marketLabel: 'Home Win', marketShortLabel: 'Home Win', odds: 1.95, source: 'TOP_TIPS_DP_V34' },
        { fixtureId: 'espn:fra.1:302', competitionName: 'Ligue 1', homeTeamId: '160', awayTeamId: '176', homeTeam: 'Paris Saint-Germain', awayTeam: 'Marseille', homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png', awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png', kickoffAt: '2026-12-15T20:00:00Z', statusShort: 'NS', marketId: 'win1', marketLabel: 'Home Win', marketShortLabel: 'Home Win', odds: 1.62, source: 'TOP_TIPS_DP_V34' }
      ],
      channels: ['telegram', 'facebook'],
      customDispatcher: async (ch) => ({ status: 'SUCCESS', platform: ch, externalPostId: `ext_3d_${ch}`, dispatchedAt: new Date().toISOString() })
    });

    assert.strictEqual(pub.success, true);
    assert.strictEqual(pub.record.overallStatus, 'PUBLISHED');
    assert.strictEqual(pub.record.selectionsSnapshot.length, 3);
    assert.strictEqual(pub.record.selectionsSnapshot[0].homeTeamId, '112');
    assert.ok(pub.record.captionsSnapshot.x.length <= 280);
    assert.ok(pub.record.captionsSnapshot.telegram.includes('2026-12-13') && pub.record.captionsSnapshot.telegram.includes('2026-12-15'));
  });

  console.log('\n-----------------------------------------------------------------------');
  console.log(`📊 THREE-DAY UPGRADE SUITE SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('-----------------------------------------------------------------------\n');
  if (failed > 0) process.exit(1);
}

run().catch(err => { console.error(err); process.exit(1); });
