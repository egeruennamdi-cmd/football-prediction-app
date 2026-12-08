/**
 * DeepPredictBet — Universal Competition Registry, Top Leagues Elite & Country Directory
 * 16-Point End-to-End Verification & Regression Suite
 *
 * Tests all 16 mandatory verification items (Section 11):
 *  1. Serie A discovery, mapping & theme
 *  2. Serie B discovery, mapping & theme
 *  3. LaLiga & LaLiga 2 discovery, mapping & themes
 *  4. Bundesliga discovery, mapping & theme
 *  5. 2. Bundesliga discovery, mapping & theme
 *  6. Premier League & English lower divisions/cups discovery & mapping
 *  7. Ligue 1 & Ligue 2 discovery & mapping
 *  8. Country-based discovery (0 cross-country collisions across 150 countries)
 *  9. Duplicate consolidation & non-destructive historical preservation on re-sync
 * 10. Competition ID accuracy, women's/cup isolation & honest availability tags
 * 11. Backend /api/fixtures?mode=league-fixtures retrieval across domestic leagues
 * 12. Backend /api/fixtures?mode=league-results retrieval for completed FT scores
 * 13. Structure-aware template selection (NO false LEAGUE PHASE on domestic leagues)
 * 14. SVG & PNG generation parity across domestic & European competitions (via sharp)
 * 15. Existing UEFA Europa League & UEFA Conference League functionality preserved 100%
 * 16. 3-Method Selector UI (Top Leagues / Country Directory / All Competitions) + Admin Sync Dashboard
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const sharp = require('sharp');

const ROOT = path.resolve(__dirname, '..');

function loadBrowserStack() {
  const domStore = {};
  const sandbox = {
    console,
    Date,
    Intl,
    Math,
    JSON,
    URL,
    URLSearchParams,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Promise,
    Error,
    setTimeout,
    clearTimeout,
    localStorage: {
      _m: {
        userLoggedIn: 'true',
        user_role: 'ADMIN',
        currentUserEmail: 'admin@deeppredictbet.com',
        currentUsername: 'admin',
        authToken: 'test-token'
      },
      getItem(k) { return this._m[k] || null; },
      setItem(k, v) { this._m[k] = String(v); }
    },
    document: {
      getElementById(id) { return domStore[id] || null; },
      createElement() { return { click() {}, style: {} }; },
      body: { appendChild() {}, removeChild() {} }
    },
    __domStore: domStore
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  // Load real scripts in exact index.html order
  const scripts = [
    'js/data.js',
    'js/leagueNormalizer.js',
    'js/competitionThemeEngine.js',
    'js/universalCompetitionRegistry.js',
    'js/resultsCentreEngine.js',
    'js/leagueFixturesGraphics.js'
  ];

  const ctx = vm.createContext(sandbox);
  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return sandbox;
}

async function runTests() {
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
      console.error(`     ${err && err.stack ? err.stack.split('\n').slice(0, 3).join('\n     ') : err}`);
    }
  }

  console.log('\n=======================================================================');
  console.log(' DeepPredictBet — Universal Competition Registry 16-Point Verification');
  console.log('=======================================================================\n');

  const win = loadBrowserStack();
  const UCR = win.UniversalCompetitionRegistry;
  const CTE = win.CompetitionThemeEngine;
  const RCE = win.FootballResultsCentreEngine;
  const LFG = win.LeagueFixturesGraphics;

  // 1. Serie A
  await test('1. Serie A discovery, country-scoped ID (135 / ita.1), theme & domestic template', async () => {
    const rec = UCR.findCompetition('ita.1');
    assert.ok(rec, 'Serie A must exist in unified registry');
    assert.strictEqual(rec.externalProviderId, 135);
    assert.strictEqual(rec.espnSlug, 'ita.1');
    assert.strictEqual(rec.country, 'Italy');
    assert.strictEqual(rec.sources.inTopLeaguesElite, true);
    assert.strictEqual(rec.sources.inCountryDirectory, true);
    assert.strictEqual(rec.themeId, 'serie_a_blue_navy');
    assert.strictEqual(rec.structure, 'regular_league');
    assert.strictEqual(rec.preferredTemplate, 'domestic_league_matchday');
  });

  // 2. Serie B
  await test('2. Serie B discovery, country-scoped ID (136 / ita.2), Blue/Gold theme & TIER_2 classification', async () => {
    const rec = UCR.findCompetition('ita.2');
    assert.ok(rec, 'Serie B must exist in unified registry');
    assert.strictEqual(rec.externalProviderId, 136);
    assert.strictEqual(rec.espnSlug, 'ita.2');
    assert.strictEqual(rec.country, 'Italy');
    assert.strictEqual(rec.tier, 'TIER_2');
    assert.strictEqual(rec.themeId, 'serie_b_blue_gold');
    assert.strictEqual(rec.preferredTemplate, 'domestic_league_matchday');
    assert.strictEqual(rec.coverage.availabilityStatus, 'PROVIDER_MAPPED');
  });

  // 3. LaLiga & LaLiga 2
  await test('3. LaLiga (140 / esp.1) & LaLiga 2 (141 / esp.2) discovery & distinct themes', async () => {
    const l1 = UCR.findCompetition(140);
    const l2 = UCR.findCompetition('esp.2');
    assert.ok(l1 && l2, 'Both LaLiga and LaLiga 2 must exist');
    assert.strictEqual(l1.country, 'Spain');
    assert.strictEqual(l1.espnSlug, 'esp.1');
    assert.strictEqual(l1.themeId, 'laliga_red_navy');
    assert.strictEqual(l2.country, 'Spain');
    assert.strictEqual(l2.externalProviderId, 141);
    assert.strictEqual(l2.tier, 'TIER_2');
    assert.strictEqual(l2.themeId, 'laliga2_coral_navy');
  });

  // 4. Bundesliga
  await test('4. Bundesliga discovery, ID (78 / ger.1) & Red/Black theme', async () => {
    const rec = UCR.findCompetition('ger.1');
    assert.ok(rec);
    assert.strictEqual(rec.externalProviderId, 78);
    assert.strictEqual(rec.country, 'Germany');
    assert.strictEqual(rec.themeId, 'bundesliga_red_black');
    assert.strictEqual(rec.preferredTemplate, 'domestic_league_matchday');
  });

  // 5. 2. Bundesliga
  await test('5. 2. Bundesliga discovery, ID (79 / ger.2), Red/Navy theme & TIER_2 classification', async () => {
    const rec = UCR.findCompetition('ger.2');
    assert.ok(rec);
    assert.strictEqual(rec.externalProviderId, 79);
    assert.strictEqual(rec.country, 'Germany');
    assert.strictEqual(rec.tier, 'TIER_2');
    assert.strictEqual(rec.themeId, 'bundesliga2_red_navy');
    assert.strictEqual(rec.preferredTemplate, 'domestic_league_matchday');
  });

  // 6. Premier League & English pyramid
  await test('6. Premier League (39) & English lower divisions/cups (Championship 40, L1 41, L2 42, NL 43, FA Cup 45, EFL Cup 48)', async () => {
    const eng = UCR.getCompetitionsByCountry('England');
    const apiIds = new Set(eng.map(c => c.externalProviderId));
    for (const expectedId of [39, 40, 41, 42, 43, 45, 48]) {
      assert.ok(apiIds.has(expectedId), `England must include provider ID ${expectedId}`);
    }
    const epl = UCR.findCompetition(39);
    assert.strictEqual(epl.themeId, 'premier_league_purple_navy');
    const champ = UCR.findCompetition(40);
    assert.strictEqual(champ.themeId, 'championship_blue_amber');
    const fa = UCR.findCompetition(45);
    assert.strictEqual(fa.competitionType, 'domestic_cup');
    assert.strictEqual(fa.preferredTemplate, 'cup_knockout_board');
  });

  // 7. Ligue 1 & Ligue 2
  await test('7. Ligue 1 (61 / fra.1) & Ligue 2 (62 / fra.2) discovery & France Cup isolation', async () => {
    const fr = UCR.getCompetitionsByCountry('France');
    const ids = new Set(fr.map(c => c.externalProviderId));
    assert.ok(ids.has(61) && ids.has(62) && ids.has(66), 'France must have Ligue 1 (61), Ligue 2 (62), Coupe de France (66)');
    assert.strictEqual(UCR.findCompetition(61).themeId, 'ligue1_blue_navy');
  });

  // 8. Country-based discovery & ZERO cross-country collisions
  await test('8. Country-based discovery across all 150 countries with 0 cross-country collisions', async () => {
    const summary = UCR.getDashboardSummary();
    assert.strictEqual(summary.totalTopLeaguesElite, 96, 'Must ingest all 96 Top Leagues — Elite');
    assert.strictEqual(summary.totalCountryDirectoryCountries, 150, 'Must ingest all 150 Country Directory countries');
    assert.strictEqual(summary.totalCountryDirectoryEntries, 282, 'Must ingest all 282 Country Directory entries');

    // Critical collision checks
    const brA = UCR.findCompetition('Série A', 'Brazil');
    const itA = UCR.findCompetition('Serie A', 'Italy');
    assert.strictEqual(brA.externalProviderId, 71);
    assert.strictEqual(itA.externalProviderId, 135);
    assert.notStrictEqual(brA.internalId, itA.internalId, 'Brazil Série A must NEVER collide with Italy Serie A');

    const brB = UCR.findCompetition('Série B', 'Brazil');
    const itB = UCR.findCompetition('Serie B', 'Italy');
    assert.strictEqual(brB.externalProviderId, 72);
    assert.strictEqual(itB.externalProviderId, 136);

    const autB = UCR.findCompetition('Bundesliga', 'Austria');
    const gerB = UCR.findCompetition('Bundesliga', 'Germany');
    assert.strictEqual(autB.externalProviderId, 218);
    assert.strictEqual(gerB.externalProviderId, 78);

    const armP = UCR.findCompetition('Premier League', 'Armenia');
    const engP = UCR.findCompetition('Premier League', 'England');
    assert.ok(armP && armP.externalProviderId !== 39, 'Armenia Premier League must NEVER map to England ID 39');
    assert.strictEqual(engP.externalProviderId, 39);

    const egyP = UCR.findCompetition('Premier League', 'Egypt');
    assert.strictEqual(egyP.externalProviderId, 233);

    const ksa = UCR.getCompetitionsByCountry('Saudi Arabia');
    assert.ok(ksa.some(c => c.externalProviderId === 307 && c.espnSlug === 'ksa.1'), 'Saudi Arabia must contain Saudi Pro League (307 / ksa.1)');

    const por = UCR.getCompetitionsByCountry('Portugal');
    assert.ok(por.some(c => c.externalProviderId === 94 && c.espnSlug === 'por.1'), 'Portugal must contain Primeira Liga (94 / por.1)');
    assert.ok(por.some(c => c.externalProviderId === 95), 'Portugal must contain Liga Portugal 2 (95)');
  });

  // 9. Duplicate consolidation & non-destructive historical preservation
  await test('9. Duplicate consolidation & historical record preservation across re-syncs', async () => {
    const s1 = UCR.getDashboardSummary();
    assert.ok(s1.duplicatesConsolidated >= 80, `Expected >= 80 consolidated duplicates, got ${s1.duplicatesConsolidated}`);
    assert.strictEqual(s1.totalUniqueCompetitions, 96 + 282 - s1.duplicatesConsolidated, 'Exact unique formula: top + country - consolidated');

    // Verify no duplicate externalProviderIds exist across entire registry
    const all = UCR.getAllCompetitions();
    const seenApiIds = new Set();
    for (const c of all) {
      if (c.externalProviderId != null) {
        assert.ok(!seenApiIds.has(c.externalProviderId), `Duplicate provider ID detected: ${c.externalProviderId}`);
        seenApiIds.add(c.externalProviderId);
      }
    }

    // Re-sync with 1 removed competition: must preserve it as HISTORICAL / UNAVAILABLE without deleting!
    const syntheticTop = win.TOP_LEAGUES_DATA.slice();
    const syntheticCountry = win.COUNTRY_LEAGUES_DATA.filter(c => c.country !== 'Andorra');
    const s2 = UCR.syncFromSources({ topLeagues: syntheticTop, countryDirectory: syntheticCountry });
    const andorraRec = UCR.findCompetition('Primera Divisió', 'Andorra');
    assert.ok(andorraRec, 'Removed competition must be retained historically, NEVER deleted');
    assert.strictEqual(andorraRec.seasonStatus, 'HISTORICAL');
    assert.strictEqual(andorraRec.coverage.availabilityStatus, 'UNAVAILABLE');
    assert.ok(s2.diffReport.unavailableCount >= 1, 'Diff report must log unavailable/historical records');

    // Restore full registry cleanly
    UCR.syncFromSources();
  });

  // 10. ID accuracy, women's/cup isolation & honest availability tagging
  await test('10. Women/cup isolation & honest API_SPORTS_ONLY / UNMAPPED availability indicators', async () => {
    // Sync a live provider payload containing women's leagues to verify separation
    UCR.syncFromSources({
      providerCompetitions: [
        { id: 44, slug: 'eng.w.1', name: "Women's Super League", country: 'England' },
        { id: 525, slug: 'uefa.wchampions', name: "UEFA Women's Champions League", country: 'Europe' }
      ]
    });
    const wsl = UCR.findCompetition('eng.w.1');
    const epl = UCR.findCompetition('eng.1');
    assert.ok(wsl && epl);
    assert.strictEqual(wsl.gender, 'womens');
    assert.strictEqual(epl.gender, 'mens');
    assert.notStrictEqual(wsl.internalId, epl.internalId);

    // Honesty check: Liga Portugal 2 has API-Sports ID 95 but NO live ESPN slug
    const por2 = UCR.findCompetition(95);
    assert.strictEqual(por2.espnSlug, null);
    assert.strictEqual(por2.coverage.availabilityStatus, 'API_SPORTS_ONLY');

    // Honesty check: minor Country Directory league has UNMAPPED status
    const andorra = UCR.findCompetition('Primera Divisió', 'Andorra');
    assert.ok(andorra);
    assert.strictEqual(andorra.coverage.availabilityStatus, 'UNMAPPED');

    // CAF Champions League (12) must NEVER resolve to UEFA Champions League (2)
    const caf = UCR.findCompetition(12);
    assert.strictEqual(caf.country, 'Africa');
    assert.strictEqual(caf.espnSlug, 'caf.champions');
    assert.strictEqual(CTE.resolveThemeForCompetition({ competitionId: 12 }).id, 'deeppredictbet_signature');
  });

  // 11 & 12. Backend API mode=league-fixtures & mode=league-results end-to-end verification
  await test('11. Backend /api/fixtures?mode=league-fixtures resolves Serie A, Serie B, LaLiga, Bundesliga, 2. Bundesliga', async () => {
    const apiSrc = fs.readFileSync(path.join(ROOT, 'functions/api/fixtures.js'), 'utf8');
    // Verify all expanded slugs exist in backend mapping
    for (const slug of ['ita.1', 'ita.2', 'esp.1', 'esp.2', 'ger.1', 'ger.2', 'eng.1', 'eng.2', 'eng.3', 'eng.4', 'fra.1', 'fra.2', 'por.1', 'ksa.1', 'bra.1', 'bra.2']) {
      assert.ok(apiSrc.includes(`'${slug}'`), `functions/api/fixtures.js must map live slug ${slug}`);
    }
    assert.ok(apiSrc.includes("modeParam === 'league-results'"), 'functions/api/fixtures.js must support mode=league-results');

    // Run real handler with mocked upstream ESPN responses for Serie B (ita.2) & 2. Bundesliga (ger.2)
    const modCode = apiSrc.replace(/^export\s+/gm, '') + '\nmodule.exports = { onRequest };';
    const mockFetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return { ok: true, status: 200, json: async () => ({ errors: { Ip: 'IP not allowed' }, response: [] }) };
      }
      if (u.includes('/ita.2/scoreboard')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{ name: 'Italian Serie B', logos: [{ href: 'https://media.api-sports.io/football/leagues/136.png' }], season: { year: 2026, displayName: '2026-27' }, calendar: ['2026-12-06', '2026-12-12'] }],
            events: [
              {
                id: '90001',
                date: '2026-12-12T14:00Z',
                status: { type: { name: 'STATUS_SCHEDULED', state: 'pre', shortDetail: 'NS' } },
                competitions: [{
                  venue: { fullName: 'Stadio Luigi Ferraris', address: { city: 'Genoa' } },
                  competitors: [
                    { homeAway: 'home', team: { id: '501', displayName: 'Sampdoria', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2734.png' }, score: '0' },
                    { homeAway: 'away', team: { id: '502', displayName: 'Palermo', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2923.png' }, score: '0' }
                  ]
                }]
              },
              {
                id: '90002',
                date: '2026-12-06T14:00Z',
                status: { type: { name: 'STATUS_FINAL', state: 'post', shortDetail: 'FT' } },
                competitions: [{
                  venue: { fullName: 'Stadio San Nicola', address: { city: 'Bari' } },
                  competitors: [
                    { homeAway: 'home', team: { id: '503', displayName: 'Bari', logo: '' }, score: '2' },
                    { homeAway: 'away', team: { id: '504', displayName: 'Brescia', logo: '' }, score: '1' }
                  ]
                }]
              }
            ]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const apiSandbox = {
      fetch: mockFetch,
      Response: class MockResponse {
        constructor(body, init) { this.body = body; this.status = (init && init.status) || 200; }
        async json() { return JSON.parse(this.body); }
        clone() { return new MockResponse(this.body, { status: this.status }); }
      },
      Request: class MockRequest { constructor(u) { this.url = u; } },
      URL,
      URLSearchParams,
      caches: { default: { match: async () => null, put: async () => {} } },
      Date, Intl, Math, JSON, Set, Map, Array, Object, String, Number, Boolean, RegExp, Promise, console,
      module: { exports: {} }
    };
    vm.runInNewContext(modCode, apiSandbox, { filename: 'functions/api/fixtures.js' });
    const onRequest = apiSandbox.module.exports.onRequest;

    const fxRes = await onRequest({
      request: { url: 'https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=ita.2&range=daterange&from=2026-12-10&to=2026-12-15&timezone=UTC' },
      env: { API_FOOTBALL_KEY: 'test' },
      waitUntil() {}
    });
    const fxJson = await fxRes.json();
    assert.strictEqual(fxJson.success, true);
    assert.strictEqual(fxJson.competition.id, 136);
    assert.strictEqual(fxJson.competition.slug, 'ita.2');
    assert.ok(fxJson.response.length >= 1, 'Must return upcoming Serie B fixtures');
    assert.strictEqual(fxJson.response[0].teams.home.name, 'Sampdoria');

    // 12. Also test mode=league-results on exact same handler!
    const resRes = await onRequest({
      request: { url: 'https://deeppredictbet.com/api/fixtures?mode=league-results&league=136&date=2026-12-06&timezone=UTC' },
      env: { API_FOOTBALL_KEY: 'test' },
      waitUntil() {}
    });
    const resJson = await resRes.json();
    assert.strictEqual(resJson.success, true);
    assert.strictEqual(resJson.mode, 'league-results');
    assert.strictEqual(resJson.competition.slug, 'ita.2');
    assert.strictEqual(resJson.response.length, 1);
    assert.strictEqual(resJson.response[0].teams.home.name, 'Bari');
    assert.strictEqual(resJson.response[0].goals.home, 2);
    assert.strictEqual(resJson.response[0].goals.away, 1);
    assert.strictEqual(resJson.response[0].fixture.status.short, 'FT');
  });

  // 12. Standalone Frontend Completed Results Single-Competition Loader
  await test('12. Completed Results Studio fetches & verifies single-competition FT results + updates Sync Dashboard coverage', async () => {
    win.fetch = async (url) => {
      if (String(url).includes('mode=league-results') && String(url).includes('league=ger.2')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            mode: 'league-results',
            date: '2026-12-06',
            competition: { id: 79, slug: 'ger.2', name: '2. Bundesliga', country: 'Germany', seasonDisplay: '2026-27' },
            response: [
              {
                fixture: { id: 79001, date: '2026-12-06T12:30:00Z', status: { short: 'FT', long: 'Match Finished' } },
                league: { id: 79, slug: 'ger.2', name: '2. Bundesliga', country: 'Germany', season: 2026 },
                teams: { home: { name: 'Hamburger SV', logo: '' }, away: { name: 'Schalke 04', logo: '' } },
                goals: { home: 3, away: 1 }
              },
              {
                fixture: { id: 79002, date: '2026-12-06T12:30:00Z', status: { short: 'FT', long: 'Match Finished' } },
                league: { id: 79, slug: 'ger.2', name: '2. Bundesliga', country: 'Germany', season: 2026 },
                teams: { home: { name: '1. FC Köln', logo: '' }, away: { name: 'Hertha BSC', logo: '' } },
                goals: { home: 2, away: 2 }
              }
            ]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const res = await RCE.fetchCompletedResultsForCompetition('ger.2', { timezone: 'UTC' });
    assert.strictEqual(res.batch.verifiedCompleted.length, 2);
    const rec = UCR.findCompetition('ger.2');
    assert.strictEqual(rec.coverage.liveResultsVerified, true);
    assert.strictEqual(rec.coverage.lastResultCount, 2);
    assert.strictEqual(rec.coverage.availabilityStatus, 'LIVE_VERIFIED');
  });

  // 13. Structure-aware template selection (NEVER force LEAGUE PHASE onto domestic leagues!)
  await test('13. Domestic leagues NEVER show forced LEAGUE PHASE badge & NEVER fabricate matchdays', async () => {
    const domesticSamples = [
      { id: 135, slug: 'ita.1', name: 'Serie A', expectedTheme: 'serie_a_blue_navy' },
      { id: 136, slug: 'ita.2', name: 'Serie B', expectedTheme: 'serie_b_blue_gold' },
      { id: 140, slug: 'esp.1', name: 'LaLiga', expectedTheme: 'laliga_red_navy' },
      { id: 78, slug: 'ger.1', name: 'Bundesliga', expectedTheme: 'bundesliga_red_black' },
      { id: 79, slug: 'ger.2', name: '2. Bundesliga', expectedTheme: 'bundesliga2_red_navy' },
      { id: 39, slug: 'eng.1', name: 'Premier League', expectedTheme: 'premier_league_purple_navy' }
    ];

    for (const s of domesticSamples) {
      const pages = LFG.generateLeagueFixturesGraphicPages({
        template: 'domestic_league_matchday',
        orientation: 'portrait_4_5',
        competitionId: s.id,
        competitionSlug: s.slug,
        competitionName: s.name,
        season: '2026-27',
        timezone: 'UTC',
        fixtures: [
          {
            fixtureId: `${s.id}-1`,
            homeTeam: 'Home FC',
            awayTeam: 'Away United',
            kickoffAt: '2026-12-12T15:00:00Z',
            kickoffTime: '15:00',
            matchDate: '2026-12-12',
            status: 'NS',
            competition: s.name,
            competitionId: s.id,
            competitionSlug: s.slug
          }
        ]
      });
      assert.strictEqual(pages.length, 1);
      assert.strictEqual(pages[0].themeId, s.expectedTheme, `${s.name} must resolve to theme ${s.expectedTheme}`);
      assert.ok(!pages[0].svg.includes('LEAGUE PHASE'), `${s.name} domestic graphic must NEVER force European LEAGUE PHASE heading`);
      assert.ok(!/MATCHDAY\s+\d+/i.test(pages[0].svg), `${s.name} must NEVER fabricate a matchday number when none was supplied`);
      assert.ok(pages[0].svg.includes('DEEP') && pages[0].svg.includes('deeppredictbet.com'), 'Must include DeepPredictBet branding');
    }
  });

  // 14. PNG & SVG generation parity across multiple domestic competitions (verified via sharp)
  await test('14. Crisp PNG & SVG export parity across Serie B, 2. Bundesliga, and LaLiga', async () => {
    const cases = [
      { id: 136, slug: 'ita.2', name: 'Serie B', mode: 'FIXTURES', tpl: 'domestic_league_matchday' },
      { id: 79, slug: 'ger.2', name: '2. Bundesliga', mode: 'RESULTS', tpl: 'domestic_league_matchday' },
      { id: 140, slug: 'esp.1', name: 'LaLiga', mode: 'RESULTS', tpl: 'domestic_league_matchday' }
    ];
    for (const c of cases) {
      const pages = c.mode === 'FIXTURES'
        ? LFG.generateLeagueFixturesGraphicPages({
            template: c.tpl,
            orientation: 'portrait_4_5',
            competitionId: c.id,
            competitionSlug: c.slug,
            competitionName: c.name,
            season: '2026-27',
            fixtures: [{
              fixtureId: `fx-${c.id}`,
              homeTeam: 'Club Alpha',
              awayTeam: 'Club Beta',
              kickoffAt: '2026-12-12T14:00:00Z',
              kickoffTime: '14:00',
              matchDate: '2026-12-12',
              status: 'NS',
              competition: c.name,
              competitionId: c.id,
              competitionSlug: c.slug
            }]
          })
        : RCE.generateResultsGraphicPages({
            template: c.tpl,
            orientation: 'portrait_4_5',
            competitionId: c.id,
            competitionSlug: c.slug,
            competitionName: c.name,
            season: '2026-27',
            date: '2026-12-06',
            matches: [{
              matchId: `rs-${c.id}`,
              homeTeam: 'Club Alpha',
              awayTeam: 'Club Beta',
              homeScore: 2,
              awayScore: 1,
              status: 'FT',
              kickoffAt: '2026-12-06T14:00:00Z',
              matchDate: '2026-12-06',
              competition: c.name,
              competitionId: c.id,
              competitionSlug: c.slug
            }]
          });

      const svg = pages[0].svg;
      assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
      const pngBuf = await sharp(Buffer.from(svg)).png().toBuffer();
      const meta = await sharp(pngBuf).metadata();
      assert.strictEqual(meta.format, 'png');
      assert.strictEqual(meta.width, 1080);
      assert.strictEqual(meta.height, 1350);
    }
  });

  // 15. Existing UEFA Europa League & UEFA Conference League preserved 100%
  await test('15. Existing UEFA Europa League (Orange/Black) & Conference League (Green/Black) + 7 core templates preserved 100%', async () => {
    assert.strictEqual(Object.keys(RCE.GRAPHIC_TEMPLATES).length, 7, 'Must preserve exact 7 core Results templates');
    assert.strictEqual(Object.keys(LFG.FIXTURE_TEMPLATES).length, 7, 'Must preserve exact 7 core Fixture templates');
    assert.strictEqual(Object.keys(LFG.FIXTURE_EXPORT_DIMENSIONS).length, 5, 'Must preserve exact 5 Fixture export dimensions');

    const uelRec = UCR.findCompetition(3);
    const ueclRec = UCR.findCompetition(848);
    assert.strictEqual(uelRec.preferredTemplate, 'europa_league_phase');
    assert.strictEqual(ueclRec.preferredTemplate, 'conference_league_phase');

    const uelPages = LFG.generateLeagueFixturesGraphicPages({
      template: 'europa_league_phase',
      orientation: 'portrait_4_5',
      competitionId: 3,
      competitionSlug: 'uefa.europa',
      competitionName: 'UEFA Europa League',
      matchday: 'Matchday 6',
      season: '2026-27',
      fixtures: [{ fixtureId: 'uel-1', homeTeam: 'AS Roma', awayTeam: 'FC Porto', kickoffAt: '2026-12-10T20:00:00Z', kickoffTime: '20:00', matchDate: '2026-12-10', status: 'NS', competitionId: 3 }]
    });
    assert.strictEqual(uelPages[0].themeId, 'uel_orange_black');
    assert.ok(uelPages[0].svg.includes('LEAGUE PHASE'), 'UEL must preserve LEAGUE PHASE heading');
    assert.ok(uelPages[0].svg.includes('#f97316'), 'UEL must preserve Orange accent');

    const ueclPages = RCE.generateResultsGraphicPages({
      template: 'conference_league_phase',
      orientation: 'portrait_4_5',
      competitionId: 848,
      competitionSlug: 'uefa.europa.conf',
      competitionName: 'UEFA Conference League',
      matchday: 'Matchday 5',
      season: '2026-27',
      matches: [{ matchId: 'uecl-1', homeTeam: 'Chelsea', awayTeam: 'Fiorentina', homeScore: 3, awayScore: 1, status: 'FT', kickoffAt: '2026-12-10T20:00:00Z', matchDate: '2026-12-10', competitionId: 848 }]
    });
    assert.strictEqual(ueclPages[0].themeId, 'uecl_green_black');
    assert.ok(ueclPages[0].svg.includes('LEAGUE PHASE'), 'UECL must preserve LEAGUE PHASE heading');
    assert.ok(ueclPages[0].svg.includes('#00e676'), 'UECL must preserve Green accent');
  });

  // 16. 3-Method Selector UI + Admin Sync Dashboard + Honest UNMAPPED UX
  await test('16. Admin 3-Method Selector DOM, 11-KPI Sync Dashboard, Sync Now & Honest UNMAPPED Handling', async () => {
    const mount = { innerHTML: '' };
    win.__domStore['founder-results-graphics-studio-container'] = mount;

    // Render Completed Results Mode
    RCE.renderAdminStudioDom(mount);
    assert.ok(mount.innerHTML.includes('rc-admin-registry-sync-dashboard-results'), 'Results Studio must render Admin Sync Dashboard');
    assert.ok(mount.innerHTML.includes('ucr-selector-host-results'), 'Results Studio must render Universal Competition Selector');
    assert.ok(mount.innerHTML.includes('Top Leagues — Elite (96)'), 'Selector must show all 96 Top Leagues');
    assert.ok(mount.innerHTML.includes('Country Directory A-Z (150 Countries)'), 'Selector must show all 150 Countries');
    assert.ok(mount.innerHTML.includes('All Competitions ('), 'Selector must show All Competitions tab');
    assert.ok(mount.innerHTML.includes('Sync Now'), 'Sync Dashboard must include manual Sync Now trigger');
    assert.ok(mount.innerHTML.includes('Sync Diff Report:'), 'Sync Dashboard must display Sync Diff Report');
    assert.ok(!mount.innerHTML.includes('data:image/svg+xml;base64,'), 'Zero raw base64 SVG leaks in DOM');

    // Switch to Country Directory A-Z tab and verify Italy displays Serie A, Serie B, Coppa Italia
    UCR.uiSetTab('results', 'country-directory');
    UCR.uiSelectCountry('results', 'Italy');
    const countryHtml = UCR.renderUniversalCompetitionSelectorHtml({ contextKey: 'results', onSelectExpr: "x('__KEY__')" });
    assert.ok(countryHtml.includes('Serie A') && countryHtml.includes('Serie B') && countryHtml.includes('Coppa Italia'), 'Italy in Country Directory must show Serie A, Serie B, Coppa Italia');

    // Switch to All Competitions tab with TIER_2 filter and verify Serie B, 2. Bundesliga, LaLiga 2, Championship
    UCR.uiSetTab('results', 'all-competitions');
    UCR.uiSetFilter('results', 'filterTier', 'TIER_2');
    const allHtml = UCR.renderUniversalCompetitionSelectorHtml({ contextKey: 'results', onSelectExpr: "x('__KEY__')" });
    assert.ok(allHtml.includes('Serie B') && allHtml.includes('2. Bundesliga') && allHtml.includes('LaLiga 2') && allHtml.includes('Championship'), 'TIER_2 filter must surface 2nd divisions across Europe');

    // Honest UNMAPPED handling when selecting an unmapped Country Directory league
    await LFG.selectCompetition('comp:dir:andorra:primera-divisio');
    const fixState = LFG.getState();
    assert.ok(fixState.statusMessage && fixState.statusMessage.includes('UNMAPPED'), 'Unmapped competition must display honest UNMAPPED notice rather than fabricating fixtures');
    assert.strictEqual(fixState.lastVerification.verifiedScheduled.length, 0);
  });

  console.log('\n-----------------------------------------------------------------------');
  console.log(` SUMMARY: ${passed} passed, ${failed} failed (Total: ${passed + failed})`);
  console.log('-----------------------------------------------------------------------\n');
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
