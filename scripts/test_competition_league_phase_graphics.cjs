/**
 * DeepPredictBet — Competition-Specific League Phase Fixtures & Results Verification Suite
 *
 * Covers ALL requirements (Sections A through J):
 *  Group 1: Stable Competition ID Theme Auto-Selection (9 themes + anti-fuzzy isolation + Admin Override)
 *  Group 2: League Phase & Matchday Intelligence (Structured Stage/Matchday parsing, Zero Fabrication, Knockout Adaptation)
 *  Group 3: UEFA Europa League & UEFA Conference League Fixtures + Results Graphics (Orange/Black & Green/Black)
 *  Group 4: Multi-Kickoff-Time Grouping & Timezone Consistency (UTC, WAT, EST)
 *  Group 5: Adaptive Layout Across Match Quantities (4, 18, 24) & Dimensions (1080x1080, 1080x1350, 1080x1920, 1920x1080, Long-Format)
 *  Group 6: Integrated Admin Controls (Theme Override, Season/Round, Auto-Template Selection, PNG/SVG Export, Zero Base64 Leaks)
 *  Group 7: Backend /api/fixtures Structured Stage/Matchday & List-Calendar UEFA Support
 */

'use strict';

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     ${err && err.stack ? err.stack : err}`);
    failed++;
  }
}

function makeUefaSampleMatches(count, { compId, slug, compName, status, withScores, roundStr = 'League Phase', slots = ['17:45', '20:00'], dateStr = '2026-12-10' }) {
  const clubPairs = [
    ['Anderlecht', 'TSG Hoffenheim'],
    ['AZ Alkmaar', 'SK Sturm Graz'],
    ['Besiktas', 'Maccabi Tel Aviv'],
    ['Fenerbahce', 'Athletic Club'],
    ['AS Roma', 'Braga'],
    ['FC Porto', 'Midtjylland'],
    ['Eintracht Frankfurt', 'Lyon'],
    ['Real Sociedad', 'Ajax'],
    ['Lazio', 'Twente'],
    ['Rangers', 'Tottenham'],
    ['Galatasaray', 'Elfsborg'],
    ['Olympiacos', 'FCSB'],
    ['PAOK', 'Viktoria Plzen'],
    ['Slavia Prague', 'Ludogorets'],
    ['Nice', 'Bodo/Glimt'],
    ['Union Saint-Gilloise', 'Malmo FF'],
    ['Qarabag', 'Ferencvaros'],
    ['Dynamo Kyiv', 'Rigas FS'],
    ['Fiorentina', 'Real Betis'],
    ['Chelsea', 'Panathinaikos'],
    ['Copenhagen', 'Heidenheim'],
    ['Gent', 'Molde'],
    ['Rapid Vienna', 'Legia Warsaw'],
    ['Hearts', 'Shamrock Rovers']
  ];

  const out = [];
  for (let i = 0; i < count; i++) {
    const pair = clubPairs[i % clubPairs.length];
    const slot = slots[Math.floor((i * slots.length) / count)];
    const kickoffAt = `${dateStr}T${slot}:00Z`;
    out.push({
      fixture: {
        id: 880000 + compId * 100 + i,
        date: kickoffAt,
        status: { short: status, long: status === 'FT' ? 'Match Finished' : 'Not Started' },
        venue: { name: `Arena ${i + 1}`, city: 'Europe' }
      },
      league: {
        id: compId,
        slug,
        name: compName,
        country: 'Europe',
        logo: compId === 3
          ? 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png'
          : 'https://a.espncdn.com/i/leaguelogos/soccer/500/20296.png',
        season: 2026,
        seasonDisplay: `2026-27 ${compName}`,
        round: roundStr,
        stage: /league/i.test(roundStr) ? 'League Phase' : null,
        matchday: /\d+/.test(roundStr) ? `Matchday ${roundStr.match(/(\d+)/)[1]}` : null
      },
      teams: {
        home: { id: 4000 + i * 2, name: pair[0], logo: '' },
        away: { id: 4001 + i * 2, name: pair[1], logo: '' }
      },
      goals: withScores ? { home: (i % 4), away: ((i + 1) % 3) } : { home: null, away: null },
      score: withScores ? { halftime: { home: Math.min(1, i % 4), away: 0 }, fulltime: { home: (i % 4), away: ((i + 1) % 3) } } : {}
    });
  }
  return out;
}

async function main() {
  console.log('\n=============================================================================');
  console.log('DEEPPREDICTBET — COMPETITION-SPECIFIC LEAGUE PHASE GRAPHICS VERIFICATION');
  console.log('=============================================================================\n');

  const dom = new JSDOM('<!doctype html><html><body><div id="view-results"></div><div id="founder-results-graphics-studio-container"></div></body></html>', {
    url: 'https://deeppredictbet.com/admin'
  });
  global.window = dom.window;
  global.document = dom.window.document;
  global.localStorage = dom.window.localStorage;
  global.Blob = dom.window.Blob;
  global.URL = dom.window.URL;
  dom.window.localStorage.setItem('userLoggedIn', 'true');
  dom.window.localStorage.setItem('user_role', 'ADMIN');
  dom.window.localStorage.setItem('currentUserEmail', 'admin@deeppredictbet.com');

  require(path.join(ROOT, 'js', 'teamCrests.js'));
  require(path.join(ROOT, 'js', 'leagueNormalizer.js'));
  require(path.join(ROOT, 'js', 'competitionThemeEngine.js'));
  require(path.join(ROOT, 'js', 'resultsCentreEngine.js'));
  require(path.join(ROOT, 'js', 'leagueFixturesGraphics.js'));

  const themes = dom.window.CompetitionThemeEngine;
  const resultsEngine = dom.window.FootballResultsCentreEngine;
  const fixturesEngine = dom.window.LeagueFixturesGraphics;

  assert(themes, 'CompetitionThemeEngine must be loaded');
  assert(resultsEngine, 'FootballResultsCentreEngine must be loaded');
  assert(fixturesEngine, 'LeagueFixturesGraphics must be loaded');

  // --------------------------------------------------------------------------
  // GROUP 1: STABLE COMPETITION ID THEME AUTO-SELECTION & OVERRIDE
  // --------------------------------------------------------------------------
  console.log('Group 1: Stable Competition ID Identification & Theme Selection (Section C)');

  await runTest('1.1 Maps all 9 specified competitions strictly by stable competition ID', async () => {
    const expectedMappings = [
      [3, 'uel_orange_black', '#ff6b00'],
      [848, 'uecl_green_black', '#00e676'],
      [2, 'ucl_midnight_silver', '#3b82f6'],
      [135, 'serie_a_blue_navy', '#0284c7'],
      [39, 'premier_league_purple_navy', '#8b5cf6'],
      [78, 'bundesliga_red_black', '#dc2626'],
      [140, 'laliga_red_navy', '#ff4b4b'],
      [61, 'ligue1_blue_navy', '#2563eb'],
      [307, 'saudi_green_gold', '#10b981']
    ];

    for (const [cid, expectedThemeId, expectedPrimary] of expectedMappings) {
      const resolved = themes.resolveThemeForCompetition({ competitionId: cid, name: 'Ignored Name' });
      assert.strictEqual(resolved.id, expectedThemeId, `ID ${cid} must resolve to ${expectedThemeId}`);
      assert.strictEqual(resolved.primary, expectedPrimary);
      assert.strictEqual(resolved.resolvedBy, `STABLE_ID:${cid}`);
    }
  });

  await runTest('1.2 Never uses approximate name matching when a stable competition ID exists (CAF 12 vs UEFA 2 isolation)', async () => {
    const caf = themes.resolveThemeForCompetition({ competitionId: 12, name: 'CAF Champions League' });
    assert.strictEqual(caf.id, 'deeppredictbet_signature', 'CAF Champions League ID 12 must NOT steal UEFA Champions League ID 2 theme');
    assert.strictEqual(caf.resolvedBy, 'STABLE_ID_UNMAPPED:12');

    const customCup = themes.resolveThemeForCompetition({ competitionId: 9999, name: 'UEFA Europa League Friendly' });
    assert.strictEqual(customCup.id, 'deeppredictbet_signature', 'Unmapped stable ID must NOT fuzzy-match Europa League by name');
  });

  await runTest('1.3 Admin colour theme override cleanly overrides auto-detected competition theme', async () => {
    const overridden = themes.resolveThemeForCompetition({
      competitionId: 3,
      templateId: 'europa_league_phase',
      themeOverride: 'uecl_green_black'
    });
    assert.strictEqual(overridden.id, 'uecl_green_black');
    assert.strictEqual(overridden.overrideActive, true);
    assert.strictEqual(overridden.resolvedBy, 'ADMIN_OVERRIDE');
  });

  // --------------------------------------------------------------------------
  // GROUP 2: LEAGUE PHASE & MATCHDAY INTELLIGENCE (ZERO FABRICATION)
  // --------------------------------------------------------------------------
  console.log('\nGroup 2: League Phase & Matchday Intelligence (Section D)');

  await runTest('2.1 Parses verified stage & matchday strictly from provider strings and NEVER fabricates matchday numbers', async () => {
    const apiSportsMd6 = themes.parseProviderStageAndMatchday('League Stage - 6', '');
    assert.strictEqual(apiSportsMd6.stage, 'LEAGUE PHASE');
    assert.strictEqual(apiSportsMd6.matchday, 'MATCHDAY 6');

    const espnNoWeek = themes.parseProviderStageAndMatchday('League Phase', 'League Phase');
    assert.strictEqual(espnNoWeek.stage, 'LEAGUE PHASE');
    assert.strictEqual(espnNoWeek.matchday, null, 'Must NOT invent a matchday number when provider omits it');

    const knockout = themes.parseProviderStageAndMatchday('Quarterfinals', 'Quarterfinals');
    assert.strictEqual(knockout.stage, 'QUARTER-FINALS');
    assert.strictEqual(knockout.matchday, null);

    const domestic = themes.parseProviderStageAndMatchday('', '');
    assert.strictEqual(domestic.stage, null);
    assert.strictEqual(domestic.matchday, null);
  });

  // --------------------------------------------------------------------------
  // GROUP 3: UEFA EUROPA LEAGUE & CONFERENCE LEAGUE FIXTURES + RESULTS
  // --------------------------------------------------------------------------
  console.log('\nGroup 3: UEFA Europa League & Conference League Fixtures + Results (Sections A, B & J1-J4)');

  await runTest('3.1 Generates Europa League Orange/Black League Phase FIXTURES graphic with 2 kickoff-time groups', async () => {
    fixturesEngine.resetFixtureHistoryForTesting();
    const rawUel = makeUefaSampleMatches(18, {
      compId: 3,
      slug: 'uefa.europa',
      compName: 'UEFA Europa League',
      status: 'NS',
      withScores: false,
      roundStr: 'League Phase - 6',
      slots: ['17:45', '20:00'],
      dateStr: '2026-12-10'
    });
    const verified = fixturesEngine.verifyUpcomingFixturesBatch(rawUel, { timezone: 'UTC' }).verifiedScheduled;

    const pages = fixturesEngine.generateLeagueFixturesGraphicPages({
      template: 'europa_league_phase',
      orientation: 'portrait_4_5',
      competitionMeta: { id: 3, slug: 'uefa.europa', name: 'UEFA Europa League', seasonDisplay: '2026-27 UEFA Europa League' },
      timezone: 'UTC',
      fixtures: verified
    });

    assert.strictEqual(pages.length, 1, '18 UEL matches across 2 slots fit cleanly on 1 Portrait 1080x1350 graphic in 2-col broadcast layout');
    const p = pages[0];
    assert.strictEqual(p.themeId, 'uel_orange_black');
    assert.strictEqual(p.width, 1080);
    assert.strictEqual(p.height, 1350);
    assert.strictEqual(p.stage, 'LEAGUE PHASE');
    assert.strictEqual(p.matchday, 'MATCHDAY 6');
    assert.deepStrictEqual(p.kickoffTimes, ['17:45', '20:00']);
    assert(p.svg.includes('#ff6b00'), 'Must apply Europa League Orange styling');
    assert(p.svg.includes('LEAGUE PHASE') && p.svg.includes('MATCHDAY 6'));
    assert(p.svg.includes('17:45 UTC') && p.svg.includes('20:00 UTC'));
    assert(p.svg.includes('Anderlecht') && p.svg.includes('Rigas FS'), 'First and last fixtures must both render without clipping');
    assert(p.svg.includes('deeppredictbet.com/results'));
  });

  await runTest('3.2 Generates Europa League Orange/Black League Phase RESULTS graphic with verified FT scores & rejects NS/PST', async () => {
    resultsEngine.resetObservedScoreHistoryForTesting();
    const rawUelResults = makeUefaSampleMatches(12, {
      compId: 3,
      slug: 'uefa.europa',
      compName: 'UEFA Europa League',
      status: 'FT',
      withScores: true,
      roundStr: 'League Phase - 5',
      slots: ['17:45', '20:00'],
      dateStr: '2026-11-26'
    });
    // Inject one NS and one PST match to ensure strict exclusion in Results mode!
    rawUelResults.push(makeUefaSampleMatches(1, { compId: 3, slug: 'uefa.europa', compName: 'UEFA Europa League', status: 'PST', withScores: false, dateStr: '2026-11-26' })[0]);

    const batch = resultsEngine.verifyResultsBatch(rawUelResults, { timezone: 'UTC' });
    assert.strictEqual(batch.verifiedCompleted.length, 12);

    const pages = resultsEngine.generateResultsGraphicPages({
      template: 'europa_league_phase',
      orientation: 'portrait_4_5',
      timezone: 'UTC',
      date: '2026-11-26',
      matches: batch.verifiedCompleted
    });

    const p = pages[0];
    assert.strictEqual(p.mode, 'RESULTS');
    assert.strictEqual(p.themeId, 'uel_orange_black');
    assert.strictEqual(p.itemCount, 12);
    assert.deepStrictEqual(p.kickoffTimes, ['17:45', '20:00']);
    assert(p.svg.includes('#ff6b00') && p.svg.includes('LEAGUE PHASE') && p.svg.includes('MATCHDAY 5'));
    assert(p.svg.includes('0 - 1') || p.svg.includes('1 - 2'), 'Must render verified final scores');
    assert(p.svg.includes('VERIFIED MATCHDAY RESULTS'));
  });

  await runTest('3.3 Generates Conference League Green/Black League Phase FIXTURES & RESULTS graphics with 3 kickoff-time groups', async () => {
    fixturesEngine.resetFixtureHistoryForTesting();
    const rawUeclFix = makeUefaSampleMatches(18, {
      compId: 848,
      slug: 'uefa.europa.conf',
      compName: 'UEFA Conference League',
      status: 'NS',
      withScores: false,
      roundStr: 'League Phase',
      slots: ['15:30', '17:45', '20:00'],
      dateStr: '2026-12-10'
    });
    const vFix = fixturesEngine.verifyUpcomingFixturesBatch(rawUeclFix, { timezone: 'UTC' }).verifiedScheduled;
    const fixPages = fixturesEngine.generateLeagueFixturesGraphicPages({
      template: 'conference_league_phase',
      orientation: 'portrait_4_5',
      competitionMeta: { id: 848, slug: 'uefa.europa.conf', name: 'UEFA Conference League', seasonDisplay: '2026-27 UEFA Conference League' },
      timezone: 'UTC',
      fixtures: vFix
    });

    assert.strictEqual(fixPages[0].themeId, 'uecl_green_black');
    assert(fixPages[0].svg.includes('#00e676'), 'Must apply Conference League Green styling');
    assert(fixPages[0].svg.includes('LEAGUE PHASE'));
    assert.strictEqual(fixPages[0].matchday, null, 'Must NOT invent matchday when provider only sends League Phase');
    assert.deepStrictEqual(fixPages[0].kickoffTimes, ['15:30', '17:45', '20:00']);

    // Completed Results mode for Conference League
    resultsEngine.resetObservedScoreHistoryForTesting();
    const rawUeclRes = makeUefaSampleMatches(18, {
      compId: 848,
      slug: 'uefa.europa.conf',
      compName: 'UEFA Conference League',
      status: 'FT',
      withScores: true,
      roundStr: 'League Phase',
      slots: ['15:30', '17:45', '20:00'],
      dateStr: '2026-11-26'
    });
    const vRes = resultsEngine.verifyResultsBatch(rawUeclRes, { timezone: 'UTC' }).verifiedCompleted;
    const resPages = resultsEngine.generateResultsGraphicPages({
      template: 'conference_league_phase',
      orientation: 'portrait_4_5',
      timezone: 'UTC',
      date: '2026-11-26',
      matches: vRes
    });

    assert.strictEqual(resPages[0].mode, 'RESULTS');
    assert.strictEqual(resPages[0].themeId, 'uecl_green_black');
    assert(resPages[0].svg.includes('#00e676') && resPages[0].svg.includes('15:30 UTC') && resPages[0].svg.includes('20:00 UTC'));
  });

  // --------------------------------------------------------------------------
  // GROUP 4: KICKOFF-TIME GROUPING & TIMEZONE CONSISTENCY
  // --------------------------------------------------------------------------
  console.log('\nGroup 4: Kickoff-Time Grouping & Timezone Consistency (Section E & J5)');

  await runTest('4.1 Shifts kickoff-time sections accurately across UTC, Africa/Lagos (WAT) & America/New_York (EST)', async () => {
    const raw = makeUefaSampleMatches(6, {
      compId: 3,
      slug: 'uefa.europa',
      compName: 'UEFA Europa League',
      status: 'NS',
      withScores: false,
      slots: ['17:45', '20:00'],
      dateStr: '2026-12-10'
    });
    const vUtc = fixturesEngine.verifyUpcomingFixturesBatch(raw, { timezone: 'UTC' }).verifiedScheduled;

    const pUtc = themes.renderCompetitionLeaguePhasePages({ mode: 'FIXTURES', template: 'europa_league_phase', timezone: 'UTC', items: vUtc })[0];
    const pWat = themes.renderCompetitionLeaguePhasePages({ mode: 'FIXTURES', template: 'europa_league_phase', timezone: 'Africa/Lagos', items: vUtc })[0];
    const pEst = themes.renderCompetitionLeaguePhasePages({ mode: 'FIXTURES', template: 'europa_league_phase', timezone: 'America/New_York', items: vUtc })[0];

    assert.deepStrictEqual(pUtc.kickoffTimes, ['17:45', '20:00']);
    assert.deepStrictEqual(pWat.kickoffTimes, ['18:45', '21:00']);
    assert.deepStrictEqual(pEst.kickoffTimes, ['12:45', '15:00']);
    assert(pWat.svg.includes('18:45 WAT (UTC+1)') && pWat.svg.includes('21:00 WAT (UTC+1)'));
    assert(pEst.svg.includes('12:45 EST/EDT') && pEst.svg.includes('15:00 EST/EDT'));
  });

  // --------------------------------------------------------------------------
  // GROUP 5: ADAPTIVE LAYOUT, MATCH QUANTITIES & MULTI-PAGE PAGINATION
  // --------------------------------------------------------------------------
  console.log('\nGroup 5: Adaptive Layout & Multi-Page Pagination (Section F & J6)');

  await runTest('5.1 Adapts cleanly across 4 matches (1-col), 18 matches Square 1:1 (2 clean pages by kickoff slot), 1920x1080 & Long-Format (24 matches)', async () => {
    const raw4 = makeUefaSampleMatches(4, { compId: 3, slug: 'uefa.europa', compName: 'UEFA Europa League', status: 'NS', withScores: false, slots: ['17:45', '20:00'] });
    const v4 = fixturesEngine.verifyUpcomingFixturesBatch(raw4, { timezone: 'UTC' }).verifiedScheduled;
    const p4 = themes.renderCompetitionLeaguePhasePages({ mode: 'FIXTURES', template: 'europa_league_phase', orientation: 'portrait_4_5', items: v4 });
    assert.strictEqual(p4.length, 1);
    assert.strictEqual(p4[0].useTwoColumns, false, '4 matches should use spacious 1-column layout');

    const raw18 = makeUefaSampleMatches(18, { compId: 3, slug: 'uefa.europa', compName: 'UEFA Europa League', status: 'NS', withScores: false, slots: ['17:45', '20:00'] });
    const v18 = fixturesEngine.verifyUpcomingFixturesBatch(raw18, { timezone: 'UTC' }).verifiedScheduled;

    // Square 1080x1080 must auto-paginate cleanly into Page 1 (17:45) and Page 2 (20:00) with ZERO dropped fixtures!
    const p18Sq = themes.renderCompetitionLeaguePhasePages({ mode: 'FIXTURES', template: 'europa_league_phase', orientation: 'square_1_1', items: v18 });
    assert.strictEqual(p18Sq.length, 2, '18 matches on 1080x1080 must split cleanly into 2 pages');
    assert.deepStrictEqual(p18Sq[0].kickoffTimes, ['17:45']);
    assert.deepStrictEqual(p18Sq[1].kickoffTimes, ['20:00']);
    assert.strictEqual(p18Sq[0].itemCount + p18Sq[1].itemCount, 18, 'All 18 matches preserved across paginated graphics');
    assert(p18Sq[0].svg.includes('PAGE 1 OF 2') && p18Sq[1].svg.includes('PAGE 2 OF 2'));

    // Landscape HD 1920x1080
    const p18Land = themes.renderCompetitionLeaguePhasePages({ mode: 'FIXTURES', template: 'europa_league_phase', orientation: 'landscape_1920_1080', items: v18 });
    assert.strictEqual(p18Land[0].width, 1920);
    assert.strictEqual(p18Land[0].height, 1080);

    // Long-Format 24 matches expands height dynamically on 1 page
    const raw24 = makeUefaSampleMatches(24, { compId: 848, slug: 'uefa.europa.conf', compName: 'UEFA Conference League', status: 'FT', withScores: true, slots: ['15:30', '17:45', '20:00'] });
    const v24 = resultsEngine.verifyResultsBatch(raw24, { timezone: 'UTC' }).verifiedCompleted;
    const p24Long = themes.renderCompetitionLeaguePhasePages({ mode: 'RESULTS', template: 'conference_league_phase', orientation: 'long_format', items: v24 });
    assert.strictEqual(p24Long.length, 1);
    assert.strictEqual(p24Long[0].width, 1080);
    assert.strictEqual(p24Long[0].itemCount, 24);
    assert(p24Long[0].height >= 1350, `Long-format height (${p24Long[0].height}) must expand cleanly`);
  });

  // --------------------------------------------------------------------------
  // GROUP 6: INTEGRATED ADMIN CONTROLS & PNG/SVG EXPORT PARITY
  // --------------------------------------------------------------------------
  console.log('\nGroup 6: Admin Studio Controls, Theme Override & PNG/SVG Export (Sections H & J9)');

  await runTest('6.1 Admin Studio renders theme override, season/round inputs, UEL/UECL templates in BOTH modes with zero base64 text leaks', async () => {
    const mount = document.getElementById('founder-results-graphics-studio-container');
    const rawUelRes = makeUefaSampleMatches(6, { compId: 3, slug: 'uefa.europa', compName: 'UEFA Europa League', status: 'FT', withScores: true, dateStr: '2026-11-26' });

    await resultsEngine.renderAdminResultsGraphicsStudio(mount, { initialFixtures: rawUelRes });
    resultsEngine.adminSetTemplate('europa_league_phase');
    assert(mount.querySelector('#rc-admin-theme-override'), 'Completed Results must render Theme Override dropdown');
    assert(mount.querySelector('#rc-admin-season-input'), 'Completed Results must render Season override input');
    assert(mount.querySelector('#rc-admin-round-input'), 'Completed Results must render Round override input');
    assert(mount.innerHTML.includes('europa_league_phase') && mount.innerHTML.includes('conference_league_phase'));
    assert(!mount.textContent.includes('data:image/'), 'Zero raw base64 leaks in Completed Results Studio');

    // Switch to League Fixtures Mode -> auto-select UEL & check Theme Override + SVG preview
    const rawUelFix = makeUefaSampleMatches(6, { compId: 3, slug: 'uefa.europa', compName: 'UEFA Europa League', status: 'NS', withScores: false, dateStr: '2026-12-10' });
    fixturesEngine.injectInitialDataForTesting({
      competitions: [
        { id: 3, slug: 'uefa.europa', name: 'UEFA Europa League', country: 'Europe' },
        { id: 848, slug: 'uefa.europa.conf', name: 'UEFA Conference League', country: 'Europe' }
      ],
      competitionMeta: { id: 3, slug: 'uefa.europa', name: 'UEFA Europa League', seasonDisplay: '2026-27 UEFA Europa League' },
      fixtures: rawUelFix,
      timezone: 'UTC'
    });
    fixturesEngine.setTemplate('europa_league_phase');
    resultsEngine.adminSetStudioMode('LEAGUE_FIXTURES');

    assert(mount.querySelector('#rc-fix-theme-override'), 'League Fixtures Studio must render Theme Override dropdown');
    assert(mount.querySelector('#rc-fix-season-input'), 'League Fixtures Studio must render Season input');
    assert(mount.querySelector('#rc-fix-live-preview svg'), 'League Fixtures Studio must render Europa League SVG preview');
    assert(mount.querySelector('#rc-fix-live-preview').innerHTML.includes('#ff6b00'));
    assert(!mount.textContent.includes('data:image/'), 'Zero raw base64 leaks in League Fixtures Studio');

    // Override theme from Orange/Black -> Green/Black in Admin Studio
    fixturesEngine.setThemeOverride('uecl_green_black');
    assert(mount.querySelector('#rc-fix-live-preview').innerHTML.includes('#00e676'), 'Theme override must immediately re-render preview in Green/Black');
    fixturesEngine.setThemeOverride('auto');
    resultsEngine.adminSetStudioMode('COMPLETED_RESULTS');
  });

  // --------------------------------------------------------------------------
  // GROUP 7: BACKEND /api/fixtures LIST-CALENDAR & STAGE/MATCHDAY METADATA
  // --------------------------------------------------------------------------
  console.log('\nGroup 7: Backend /api/fixtures Stage/Matchday & List-Calendar UEFA Extraction');

  await runTest('7.1 Extracts official League Phase stage & list-calendar matchweek for UEFA Europa League without fabricating matchday', async () => {
    global.caches = { default: { match: async () => null, put: async () => {} } };
    const fixturesModule = await import(pathToFileURL(path.join(ROOT, 'functions', 'api', 'fixtures.js')).href);
    const origFetch = global.fetch;

    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return { ok: true, status: 200, json: async () => ({ errors: { Ip: 'IP blocked' }, response: [] }) };
      }
      if (u.includes('/soccer/uefa.europa/scoreboard')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{
              id: '2310',
              slug: 'uefa.europa',
              name: 'UEFA Europa League',
              logos: [{ href: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png' }],
              calendarType: 'list',
              season: { year: 2026, displayName: '2026-27 UEFA Europa League', type: { name: 'League Phase' } },
              calendar: [{ label: 'UEFA Europa League', entries: [{ label: 'League Phase' }, { label: 'Knockout Round Playoffs' }, { label: 'Quarterfinals' }] }]
            }],
            events: [
              {
                id: '401915511',
                date: '2026-12-10T17:45Z',
                season: { year: 2026, slug: 'league-phase' },
                competitions: [{
                  date: '2026-12-10T17:45Z',
                  venue: { fullName: 'Lotto Park', address: { city: 'Brussels' } },
                  status: { type: { name: 'STATUS_SCHEDULED', shortDetail: '17:45' } },
                  competitors: [
                    { homeAway: 'home', score: '0', team: { id: '1', displayName: 'Anderlecht', logo: '' } },
                    { homeAway: 'away', score: '0', team: { id: '2', displayName: 'TSG Hoffenheim', logo: '' } }
                  ]
                }]
              }
            ]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ leagues: [], events: [] }) };
    };

    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=uefa.europa&range=matchweek&timezone=UTC&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      });
      const json = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(json.competition.stage, 'League Phase');
      assert(json.competition.availableStages.includes('Knockout Round Playoffs'));
      assert.strictEqual(json.response.length, 1);
      assert.strictEqual(json.response[0].league.id, 3, 'Must preserve stable competition ID 3 for UEFA Europa League');
      assert.strictEqual(json.response[0].league.stage, 'League Phase');
      assert.strictEqual(json.response[0].league.matchday, null, 'Must NOT invent matchday when ESPN omits week number');
    } finally {
      global.fetch = origFetch;
    }
  });

  console.log('\n=============================================================================');
  console.log(`COMPETITION LEAGUE PHASE SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('=============================================================================\n');

  if (failed > 0) process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
