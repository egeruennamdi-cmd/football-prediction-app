/**
 * DeepPredictBet — Dynamic League & Tournament Standings Intelligence Centre
 * End-to-End Live API, Data Integrity, Tournament Format, Social Graphics & Regression Suite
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

async function run() {
  console.log('\n================================================================================');
  console.log('🏆 DeepPredictBet — Standings Intelligence Centre Comprehensive Verification');
  console.log('================================================================================\n');

  // Minimal DOM mock for frontend modules
  global.window = global;
  global.document = {
    readyState: 'complete',
    addEventListener: () => {},
    getElementById: () => null,
    createElement: () => ({ style: {}, classList: { add: () => {}, remove: () => {} }, appendChild: () => {}, addEventListener: () => {} }),
    body: { appendChild: () => {} }
  };

  await import(pathToFileURL(path.resolve(__dirname, '../js/data.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/teamCrests.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/templateBrandIdentity.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/competitionThemeEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/universalCompetitionRegistry.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/standingsGraphicsRenderer.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/standingsIntelligenceEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/resultsCentreEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/selectionsMediaStudioEngine.js')).href);

  const serverEngine = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/standings/_standingsEngine.js')).href);
  const standingsEndpoint = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/standings.js')).href);
  const graphicEndpoint = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/results/graphic.js')).href);

  const SGR = globalThis.StandingsGraphicsRenderer;
  const SIC = globalThis.StandingsIntelligenceCentre;
  const RCE = globalThis.FootballResultsCentreEngine;
  const SMS = globalThis.SelectionsMediaStudioEngine;

  let liveEpl = null;
  let liveUcl = null;
  let liveAfcon = null;
  let liveWc = null;
  let liveFa = null;
  let multiTop5 = null;

  // ── 1. Central Competition Registry & Zero Country Collisions ─────────────
  await test('1. Central Competition Registry unifies Top Leagues Elite + Country Directory A-Z with strict country isolation', () => {
    const catalog = serverEngine.getMasterCompetitionCatalog();
    assert(catalog.length >= 115, `Expected >=115 registered competitions, got ${catalog.length}`);

    // Verify strict country isolation for identical league names
    const itaSerieA = serverEngine.resolveCompetitionDescriptor({ league: 'Serie A', country: 'Italy' });
    const braSerieA = serverEngine.resolveCompetitionDescriptor({ league: 'Serie A', country: 'Brazil' });
    assert.strictEqual(itaSerieA.espnSlug, 'ita.1');
    assert.strictEqual(braSerieA.espnSlug, 'bra.1');
    assert.notStrictEqual(itaSerieA.apiId, braSerieA.apiId, 'Italy Serie A and Brazil Série A must NEVER collide');

    const gerBuli = serverEngine.resolveCompetitionDescriptor({ league: 'Bundesliga', country: 'Germany' });
    const autBuli = serverEngine.resolveCompetitionDescriptor({ league: 'Bundesliga', country: 'Austria' });
    assert.strictEqual(gerBuli.espnSlug, 'ger.1');
    assert.strictEqual(autBuli.espnSlug, 'aut.1');

    const engPl = serverEngine.resolveCompetitionDescriptor({ league: 'Premier League', country: 'England' });
    const rusPl = serverEngine.resolveCompetitionDescriptor({ league: 'Premier League', country: 'Russia' });
    const egyPl = serverEngine.resolveCompetitionDescriptor({ league: 'Premier League', country: 'Egypt' });
    assert.strictEqual(engPl.espnSlug, 'eng.1');
    assert.strictEqual(rusPl.espnSlug, 'rus.1');
    assert.strictEqual(egyPl.apiId, 233);

    // Dynamic future pass-through slug works without hardcoding
    const futureDyn = serverEngine.resolveCompetitionDescriptor({ slug: 'jpn.2', name: 'J2 League', country: 'Japan' });
    assert.strictEqual(futureDyn.espnSlug, 'jpn.2');

    // Frontend unified list pulls directly from UniversalCompetitionRegistry
    const uiList = SIC.getUnifiedCompetitionsList();
    assert(uiList.length >= 150, `UI unified competition list should cover >=150 competitions, got ${uiList.length}`);
  });

  // ── 2. Live Verified Domestic League (EPL) + Advanced Statistical Intelligence ──
  await test('2. Live Domestic League (Premier League): Official table, crests, zones, form, clean sheets, home/away & leaders', async () => {
    liveEpl = await serverEngine.fetchStandingsIntelligence(null, { slug: 'eng.1', includeStats: true, includeLeaders: true });
    assert.strictEqual(liveEpl.standingsAvailable, true);
    assert.strictEqual(liveEpl.format, 'DOMESTIC_LEAGUE');
    assert.strictEqual(liveEpl.standings.length, 20, 'Premier League must have 20 clubs');
    assert(liveEpl.availableSeasons.length >= 3, 'Must expose historical seasons');

    for (const r of liveEpl.standings) {
      assert(r.rank >= 1 && r.rank <= 20);
      assert(r.teamId && r.name);
      assert(r.logo && /^https?:\/\//.test(r.logo), `Missing official logo for ${r.name}`);
      assert.strictEqual(r.matchesPlayed, r.wins + r.draws + r.losses, `P=W+D+L mismatch for ${r.name}`);
      assert.strictEqual(r.goalDiff, r.goalsFor - r.goalsAgainst, `GD=GF-GA mismatch for ${r.name}`);
    }

    assert(liveEpl.standings.some(r => r.zoneLabel && /champions league/i.test(r.zoneLabel)), 'Official UCL qualification zone preserved');
    assert(liveEpl.standings.some(r => r.zone === 'relegation'), 'Official relegation zone preserved');
    assert(liveEpl.advancedStats.cleanSheetsRanking.length >= 10, 'Match-derived Clean Sheets ranking computed');
    assert(liveEpl.advancedStats.homePerformance.length === 20, 'Full Home Performance table computed');
    assert(liveEpl.advancedStats.awayPerformance.length === 20, 'Full Away Performance table computed');
    assert(liveEpl.advancedStats.currentFormRanking.length === 20, 'Last-5 Form table computed');
    assert(liveEpl.topScorers.length >= 5, 'Official Top Goal Scorers retrieved');
    assert(liveEpl.topAssists.length >= 5, 'Official Top Assist Providers retrieved');
    assert(liveEpl.syncMeta.subrequestsUsed <= 40, `Subrequests (${liveEpl.syncMeta.subrequestsUsed}) must stay strictly under Cloudflare 50 limit`);
  });

  // ── 3. Live Historical Season Retrieval ───────────────────────────────────
  await test('3. Historical Season Retrieval (Premier League 2025-26) returns verified full 38-match season', async () => {
    const hist = await serverEngine.fetchStandingsIntelligence(null, { slug: 'eng.1', season: 2025, includeStats: false, includeLeaders: false });
    assert.strictEqual(hist.standingsAvailable, true);
    assert.strictEqual(hist.season, 2025);
    assert.strictEqual(hist.standings.length, 20);
    assert(hist.standings[0].matchesPlayed === 38, `Expected completed 38-match 2025-26 season, got ${hist.standings[0].matchesPlayed}`);
  });

  // ── 4. Live Tournament Formats: UEFA League Phase, World Cup, AFCON & FA Cup Knockout ─
  await test('4. Live Tournament Formats: UCL League Phase (36), World Cup (12 groups), AFCON (6 groups) & FA Cup Knockout Bracket', async () => {
    liveUcl = await serverEngine.fetchStandingsIntelligence(null, { slug: 'uefa.champions', includeStats: false, includeLeaders: true });
    assert.strictEqual(liveUcl.standingsAvailable, true);
    assert.strictEqual(liveUcl.format, 'LEAGUE_PHASE');
    assert.strictEqual(liveUcl.standings.length, 36, 'UCL League Phase must have 36 clubs');

    liveWc = await serverEngine.fetchStandingsIntelligence(null, { slug: 'fifa.world', includeStats: false, includeLeaders: false });
    assert.strictEqual(liveWc.standingsAvailable, true);
    assert.strictEqual(liveWc.format, 'MULTI_GROUP');
    assert.strictEqual(liveWc.groups.length, 12, '2026 FIFA World Cup must display all 12 groups separately');

    liveAfcon = await serverEngine.fetchStandingsIntelligence(null, { slug: 'caf.nations', includeStats: false, includeLeaders: false });
    assert.strictEqual(liveAfcon.standingsAvailable, true);
    assert.strictEqual(liveAfcon.format, 'MULTI_GROUP');
    assert.strictEqual(liveAfcon.groups.length, 6, 'AFCON must display all 6 groups separately');

    liveFa = await serverEngine.fetchStandingsIntelligence(null, { slug: 'eng.fa', includeStats: false, includeLeaders: false });
    assert.strictEqual(liveFa.standingsAvailable, true);
    assert.strictEqual(liveFa.format, 'KNOCKOUT_CUP');
    assert.strictEqual(liveFa.standings.length, 0, 'Knockout Cup must NEVER generate an artificial league table');
    assert(liveFa.knockoutBracket && liveFa.knockoutBracket.rounds.length >= 4, 'Knockout Cup must supply official bracket round progression');
  });

  // ── 5. Data Integrity: Disrupted Matches, Honest Unavailable & Admin RBAC ─
  await test('5. Data Integrity: PST/ABD/CANC ignored, Unmapped competitions honest-unavailable, Admin POST RBAC enforced', async () => {
    // Disrupted matches never count toward played/points/goals
    const intel = serverEngine.computeSeasonMatchIntelligence([
      {
        id: 'ev_pst', date: '2026-12-20T15:00Z',
        competitions: [{
          status: { type: { name: 'STATUS_POSTPONED', state: 'pre', completed: false, shortDetail: 'Postponed' } },
          competitors: [
            { homeAway: 'home', team: { id: '1', displayName: 'Club A' }, score: { value: 2 } },
            { homeAway: 'away', team: { id: '2', displayName: 'Club B' }, score: { value: 0 } }
          ]
        }]
      },
      {
        id: 'ev_abd', date: '2026-12-21T15:00Z',
        competitions: [{
          status: { type: { name: 'STATUS_ABANDONED', state: 'post', completed: false, shortDetail: 'Abandoned' } },
          competitors: [
            { homeAway: 'home', team: { id: '1', displayName: 'Club A' }, score: { value: 1 } },
            { homeAway: 'away', team: { id: '2', displayName: 'Club B' }, score: { value: 1 } }
          ]
        }]
      }
    ], [{ teamId: '1', name: 'Club A', logo: '' }, { teamId: '2', name: 'Club B', logo: '' }]);

    assert.strictEqual(intel.disruptedMatches.length, 2, 'Both PST and ABD fixtures must be surfaced in disruptedMatches');
    assert.strictEqual(intel.perTeamEnrichment.get('1').homeRecord.p, 0, 'PST/ABD matches must count as 0 matches played');

    // Unmapped competition returns honest unavailable response (ZERO fabricated rows!)
    const unmapped = await serverEngine.fetchStandingsIntelligence(null, { league: 'Fictional Regional Cup', country: 'Andorra' });
    assert.strictEqual(unmapped.standingsAvailable, false);
    assert.strictEqual(unmapped.standings.length, 0);
    assert(unmapped.message && unmapped.message.includes('not currently supplied'));

    // Admin RBAC on POST /api/standings
    const unauthRes = await standingsEndpoint.onRequest({
      request: new Request('https://deeppredictbet.com/api/standings', { method: 'POST', body: JSON.stringify({ action: 'refresh', slug: 'eng.1' }) }),
      env: {}
    });
    assert.strictEqual(unauthRes.status, 401, 'Unauthenticated POST /api/standings must return 401');

    const qsKeyRes = await standingsEndpoint.onRequest({
      request: new Request('https://deeppredictbet.com/api/standings?adminKey=deep_admin_78_key', { method: 'POST', body: JSON.stringify({ action: 'refresh' }) }),
      env: {}
    });
    assert.strictEqual(qsKeyRes.status, 400, 'Query-parameter admin key attempt must be rejected with 400');
  });

  // ── 6. Multi-Competition Endpoint & ALL 9 Social Media Graphics Formats ──
  await test('6. ALL 9 Standings Social Graphic Formats render in BOTH Graphic Template & Graphic Template (13 Formats) + Sharp PNG validation', async () => {
    // Preserve exact legacy template counts (ZERO regression on existing suites!)
    assert.strictEqual(Object.keys(RCE.GRAPHIC_TEMPLATES).length, 7, 'Must preserve exact 7 core Results templates');
    assert.strictEqual(SMS.MEDIA_STUDIO_TEMPLATES.length, 13, 'Must preserve exact 13 Media Studio templates');
    assert.strictEqual(Object.keys(SGR.STANDINGS_GRAPHIC_TEMPLATES).length, 9, 'Must expose all 9 Standings Graphic formats');

    // Fetch multi-competition snapshot via endpoint
    const multiRes = await standingsEndpoint.onRequest({
      request: new Request('https://deeppredictbet.com/api/standings?mode=multi&slugs=eng.1,esp.1,ita.1,ger.1,fra.1&top=5'),
      env: {}
    });
    multiTop5 = await multiRes.json();
    assert.strictEqual(multiTop5.success, true);
    assert.strictEqual(multiTop5.competitions.length, 5);

    const templateConfigs = [
      { id: 'individual_league_standings', data: liveEpl, orient: 'long_format' },
      { id: 'individual_tournament_standings', data: liveUcl, orient: 'long_format' },
      { id: 'competition_group_standings', data: liveAfcon, orient: 'long_format' },
      { id: 'multi_competition_standings', data: liveEpl, multi: multiTop5.competitions, orient: 'long_format' },
      { id: 'top_goal_scorers', data: liveEpl, orient: 'portrait_4_5' },
      { id: 'top_assist_providers', data: liveEpl, orient: 'portrait_4_5' },
      { id: 'clean_sheets_ranking', data: liveEpl, orient: 'portrait_4_5' },
      { id: 'best_defensive_teams', data: liveEpl, orient: 'portrait_4_5' },
      { id: 'league_form_table', data: liveEpl, orient: 'portrait_4_5' }
    ];

    for (const tc of templateConfigs) {
      // A. Via Graphic Template (FootballResultsCentreEngine)
      const rcPages = RCE.generateResultsGraphicPages({
        template: tc.id,
        orientation: tc.orient,
        standingsData: tc.data,
        multiCompetitions: tc.multi || []
      });
      assert(rcPages.length >= 1 && rcPages[0].dataVerified === true, `RCE failed verified render for ${tc.id}`);
      assert.strictEqual(rcPages[0].width, 1080);
      assert(rcPages[0].svg.includes('#16A34A') && rcPages[0].svg.includes('#2563EB') && rcPages[0].svg.includes('#DC2626'), `Master DeepPredictBet 3-colour brand missing in ${tc.id}`);

      // B. Via Graphic Template (13 Formats) (SelectionsMediaStudioEngine)
      const msOut = SMS.renderStudioGraphicPages({
        template: tc.id,
        dimensions: tc.orient === 'long_format' ? '1080xAuto' : '1080x1350',
        standingsData: tc.data,
        multiCompetitions: tc.multi || []
      });
      assert(msOut.pages.length >= 1 && msOut.pages[0].dataVerified === true, `SMS failed verified render for ${tc.id}`);
      assert.strictEqual(msOut.pages[0].width, 1080);

      // Rasterize representative full-slate & stats graphics to real PNG via Sharp & validate via social API
      if (['individual_league_standings', 'competition_group_standings', 'top_goal_scorers'].includes(tc.id)) {
        const pngBuf = await sharp(Buffer.from(rcPages[0].svg, 'utf8')).png().toBuffer();
        const meta = await sharp(pngBuf).metadata();
        assert.strictEqual(meta.width, 1080);
        assert.strictEqual(meta.height, rcPages[0].height);
        const check = graphicEndpoint.parseAndValidateGraphicDataUrl(`data:image/png;base64,${pngBuf.toString('base64')}`);
        assert.strictEqual(check.valid, true, `PNG validation failed for ${tc.id}: ${check.error}`);
      }
    }
  });

  // ── 7. Frontend Standings Intelligence UI & Public Hygiene Check ──────────
  await test('7. Frontend UI renders responsive Domestic, Multi-Group, Knockout & Advanced Stats cleanly with ZERO internal telemetry leaks', () => {
    const mockEl = { innerHTML: '' };
    global.document.getElementById = (id) => (id === 'view-standings' ? mockEl : null);

    // Inject live EPL data via cache & render
    const st = SIC.getState();
    st.cacheByKey.set('eng.1|England|current', liveEpl);
    SIC.selectCompetition('eng.1');
    assert(mockEl.innerHTML.includes('Premier League'), 'UI must render Premier League heading');
    assert(mockEl.innerHTML.includes('overflow-x:auto'), 'Table must be horizontally scrollable on mobile');
    assert(mockEl.innerHTML.includes('Advanced Statistical Intelligence'), 'Expandable Advanced Stats panel must render');
    assert(!mockEl.innerHTML.includes('Cloudflare KV'), 'Must NEVER expose Cloudflare KV internals to public users');
    assert(!mockEl.innerHTML.includes('Authenticating Server-Side'), 'Must NEVER expose internal auth screens');

    // Render Knockout Cup (FA Cup)
    st.cacheByKey.set('eng.fa|England|current', liveFa);
    SIC.selectCompetition('eng.fa');
    assert(mockEl.innerHTML.includes('KNOCKOUT CUP FORMAT DETECTED'), 'FA Cup must render Knockout Bracket view, not artificial league table');
  });

  console.log('\n================================================================================');
  console.log(`📊 STANDINGS INTELLIGENCE CENTRE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
