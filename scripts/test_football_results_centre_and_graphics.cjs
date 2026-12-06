/**
 * scripts/test_football_results_centre_and_graphics.cjs
 * Comprehensive Verification Suite for:
 *   DEEPPREDICTBET — AUTOMATED FOOTBALL RESULTS CENTRE & GRAPHICS GENERATOR
 *
 * Tests:
 *   Group 1: Results Data Verification Engine (FT/AET/PEN vs NS/LIVE/PST/ABD/SUSP/CANC, duplicates, score revisions, competition isolation)
 *   Group 2: Public FOOTBALL RESULTS CENTRE & RESULTS OF OUR PREDICTIONS (public routing, grouping, crests, timezones, match links, losses retained)
 *   Group 3: Deterministic Branded Graphics Generator (7 templates x 4 dimensions, non-mutating reordering, exclusion, Automated Caption Generator)
 *   Group 4: Admin Studio, Server-Side RBAC, KV Graphic Hosting, Per-Channel Format Capabilities, Idempotency, Scheduling, Retries & Emergency Stop
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { JSDOM } = require('jsdom');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     ${err && err.stack ? err.stack.split('\n').slice(0, 4).join('\n     ') : err}`);
    failed++;
  }
}

// Sample verified multi-competition API-Sports v3 fixtures payload
function buildSampleApiFixtures() {
  return [
    {
      fixture: { id: 901001, date: '2026-12-05T15:00:00+00:00', status: { short: 'FT', elapsed: 90 } },
      league: { id: 39, name: 'Premier League', country: 'England', logo: 'https://media.api-sports.io/football/leagues/39.png' },
      teams: {
        home: { id: 42, name: 'Arsenal', logo: 'https://media.api-sports.io/football/teams/42.png' },
        away: { id: 49, name: 'Chelsea', logo: 'https://media.api-sports.io/football/teams/49.png' }
      },
      goals: { home: 2, away: 1 },
      score: { halftime: { home: 1, away: 0 }, fulltime: { home: 2, away: 1 } }
    },
    {
      fixture: { id: 901002, date: '2026-12-05T17:30:00+00:00', status: { short: 'FT', elapsed: 90 } },
      league: { id: 39, name: 'Premier League', country: 'England', logo: 'https://media.api-sports.io/football/leagues/39.png' },
      teams: {
        home: { id: 40, name: 'Liverpool', logo: 'https://media.api-sports.io/football/teams/40.png' },
        away: { id: 50, name: 'Manchester City', logo: 'https://media.api-sports.io/football/teams/50.png' }
      },
      goals: { home: 3, away: 1 },
      score: { halftime: { home: 1, away: 1 }, fulltime: { home: 3, away: 1 } }
    },
    {
      fixture: { id: 901003, date: '2026-12-05T20:00:00+00:00', status: { short: 'FT', elapsed: 90 } },
      league: { id: 140, name: 'La Liga', country: 'Spain', logo: 'https://media.api-sports.io/football/leagues/140.png' },
      teams: {
        home: { id: 541, name: 'Real Madrid', logo: 'https://media.api-sports.io/football/teams/541.png' },
        away: { id: 529, name: 'Barcelona', logo: 'https://media.api-sports.io/football/teams/529.png' }
      },
      goals: { home: 2, away: 2 },
      score: { halftime: { home: 1, away: 1 }, fulltime: { home: 2, away: 2 } }
    },
    {
      fixture: { id: 901004, date: '2026-12-05T18:00:00+00:00', status: { short: 'PEN', elapsed: 120 } },
      league: { id: 12, name: 'CAF Champions League', country: 'Africa', logo: 'https://media.api-sports.io/football/leagues/12.png' },
      teams: {
        home: { id: 1577, name: 'Al Ahly', logo: 'https://media.api-sports.io/football/teams/1577.png' },
        away: { id: 2699, name: 'Mamelodi Sundowns', logo: 'https://media.api-sports.io/football/teams/2699.png' }
      },
      goals: { home: 1, away: 1 },
      score: { halftime: { home: 0, away: 0 }, penalty: { home: 5, away: 4 } }
    },
    {
      fixture: { id: 901005, date: '2026-12-05T19:00:00+00:00', status: { short: 'AET', elapsed: 120 } },
      league: { id: 307, name: 'Pro League', country: 'Saudi Arabia', logo: 'https://media.api-sports.io/football/leagues/307.png' },
      teams: {
        home: { id: 2932, name: 'Al-Hilal', logo: 'https://media.api-sports.io/football/teams/2932.png' },
        away: { id: 2939, name: 'Al-Nassr', logo: 'https://media.api-sports.io/football/teams/2939.png' }
      },
      goals: { home: 3, away: 2 },
      score: { halftime: { home: 1, away: 1 } }
    },
    // Non-completed / unusual / duplicate / invalid test fixtures:
    {
      fixture: { id: 901006, date: '2026-12-05T21:00:00+00:00', status: { short: 'NS', elapsed: null } },
      league: { id: 135, name: 'Serie A', country: 'Italy' },
      teams: { home: { name: 'Inter' }, away: { name: 'AC Milan' } },
      goals: { home: null, away: null }
    },
    {
      fixture: { id: 901007, date: '2026-12-05T19:45:00+00:00', status: { short: '2H', elapsed: 67 } },
      league: { id: 78, name: 'Bundesliga', country: 'Germany' },
      teams: { home: { name: 'Bayern Munich' }, away: { name: 'Borussia Dortmund' } },
      goals: { home: 2, away: 1 }
    },
    {
      fixture: { id: 901008, date: '2026-12-05T16:00:00+00:00', status: { short: 'PST', elapsed: null } },
      league: { id: 61, name: 'Ligue 1', country: 'France' },
      teams: { home: { name: 'PSG' }, away: { name: 'Marseille' } },
      goals: { home: null, away: null }
    },
    {
      fixture: { id: 901009, date: '2026-12-05T16:30:00+00:00', status: { short: 'ABD', elapsed: 54 } },
      league: { id: 88, name: 'Eredivisie', country: 'Netherlands' },
      teams: { home: { name: 'Ajax' }, away: { name: 'Feyenoord' } },
      goals: { home: 0, away: 1 }
    },
    {
      fixture: { id: 901010, date: '2026-12-05T17:00:00+00:00', status: { short: 'SUSP', elapsed: 33 } },
      league: { id: 203, name: 'Süper Lig', country: 'Turkey' },
      teams: { home: { name: 'Galatasaray' }, away: { name: 'Fenerbahce' } },
      goals: { home: 1, away: 0 }
    },
    {
      fixture: { id: 901011, date: '2026-12-05T14:00:00+00:00', status: { short: 'CANC', elapsed: null } },
      league: { id: 94, name: 'Primeira Liga', country: 'Portugal' },
      teams: { home: { name: 'Benfica' }, away: { name: 'FC Porto' } },
      goals: { home: null, away: null }
    },
    // Duplicate of 901001
    {
      fixture: { id: 901001, date: '2026-12-05T15:00:00+00:00', status: { short: 'FT', elapsed: 90 } },
      league: { id: 39, name: 'Premier League', country: 'England' },
      teams: { home: { name: 'Arsenal' }, away: { name: 'Chelsea' } },
      goals: { home: 2, away: 1 }
    },
    // Corrupted completed fixture missing score
    {
      fixture: { id: 901012, date: '2026-12-05T14:00:00+00:00', status: { short: 'FT', elapsed: 90 } },
      league: { id: 40, name: 'Championship', country: 'England' },
      teams: { home: { name: 'Leeds United' }, away: { name: 'Sunderland' } },
      goals: { home: null, away: 1 }
    }
  ];
}

function createMemoryKV() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, String(v)); },
    async delete(k) { store.delete(k); }
  };
}

function createDomEnv(url = 'https://deeppredictbet.com/results') {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url, runScripts: 'dangerously' });
  const { window } = dom;
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false, addListener: () => {}, removeListener: () => {} });
  window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, response: buildSampleApiFixtures() }) });

  // Load core scripts in exact production order
  const scriptsToLoad = [
    'js/teamCrests.js',
    'js/leagueNormalizer.js',
    'js/predictionLedger.js',
    'js/resultsCentreEngine.js',
    'js/pages.js',
    'js/authManager.js',
    'js/authEntry.js',
    'js/router.js'
  ];
  for (const rel of scriptsToLoad) {
    const code = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
    window.eval(code);
  }
  return { dom, window };
}

(async function main() {
  console.log('\n======================================================================');
  console.log('🧪 DEEPPREDICTBET — AUTOMATED FOOTBALL RESULTS CENTRE & GRAPHICS SUITE');
  console.log('======================================================================\n');

  // Load engine directly for pure logic tests (Node ESM/CJS safe via globalThis)
  require('../js/resultsCentreEngine.js');
  const Engine = globalThis.FootballResultsCentreEngine;

  console.log('--- GROUP 1: Results Data Verification Engine (Section 4) ---');

  await test('1.1 Accepts FT/AET/PEN with verified scores and rejects NS, LIVE/2H, PST, ABD, SUSP, CANC, and missing scores', async () => {
    Engine.resetObservedScoreHistoryForTesting();
    const batch = Engine.verifyResultsBatch(buildSampleApiFixtures());
    assert.strictEqual(batch.verifiedCompleted.length, 5, `Expected 5 verified completed matches, got ${batch.verifiedCompleted.length}`);
    assert.strictEqual(batch.nonCompletedOrUnusual.length, 6, `Expected 6 non-completed/unusual matches, got ${batch.nonCompletedOrUnusual.length}`);
    assert.strictEqual(batch.flaggedForReview.length, 1, `Expected 1 flagged match (missing score), got ${batch.flaggedForReview.length}`);
    assert.strictEqual(batch.duplicatesRemoved.length, 1, `Expected 1 duplicate removed, got ${batch.duplicatesRemoved.length}`);

    const verifiedStatuses = batch.verifiedCompleted.map(m => m.status);
    assert.ok(verifiedStatuses.includes('FT') && verifiedStatuses.includes('AET') && verifiedStatuses.includes('PEN'));
    for (const m of batch.verifiedCompleted) {
      assert.ok(['FT', 'AET', 'PEN'].includes(m.status));
      assert.ok(Number.isInteger(m.homeScore) && Number.isInteger(m.awayScore));
    }
  });

  await test('1.2 Labels unusual match statuses accurately (Postponed, Abandoned, Suspended, Cancelled)', async () => {
    Engine.resetObservedScoreHistoryForTesting();
    const batch = Engine.verifyResultsBatch(buildSampleApiFixtures());
    const byId = Object.fromEntries(batch.nonCompletedOrUnusual.map(m => [m.matchId, m]));
    assert.strictEqual(byId['901008'].statusInfo.label, 'Postponed');
    assert.strictEqual(byId['901009'].statusInfo.label, 'Abandoned');
    assert.strictEqual(byId['901010'].statusInfo.label, 'Suspended');
    assert.strictEqual(byId['901011'].statusInfo.label, 'Cancelled');
    assert.strictEqual(byId['901006'].statusInfo.label, 'Scheduled');
    assert.strictEqual(byId['901007'].statusInfo.tone, 'live');
  });

  await test('1.3 Detects official score revisions across polling cycles and isolates CAF (12) vs UEFA (2)', async () => {
    Engine.resetObservedScoreHistoryForTesting();
    const initial = buildSampleApiFixtures().slice(0, 5);
    const firstPass = Engine.verifyResultsBatch(initial);
    assert.strictEqual(firstPass.revisionsDetected.length, 0);

    // Verify CAF Champions League ID 12 vs UEFA Champions League ID 2 isolation
    const cafMatch = firstPass.verifiedCompleted.find(m => m.matchId === '901004');
    assert.strictEqual(cafMatch.competition, 'CAF Champions League');
    assert.strictEqual(cafMatch.competitionMeta.id, 12);
    const uefaMeta = Engine.resolveCompetitionMeta('UEFA Champions League', 2, 'Europe');
    assert.strictEqual(uefaMeta.id, 2);
    assert.strictEqual(uefaMeta.name, 'UEFA Champions League');

    // Simulate official VAR/post-match score correction on match 901001 (2-1 -> 2-0)
    const revised = JSON.parse(JSON.stringify(initial));
    revised[0].goals.away = 0;
    const secondPass = Engine.verifyResultsBatch(revised);
    assert.strictEqual(secondPass.revisionsDetected.length, 1, 'Should detect 1 official score revision');
    assert.strictEqual(secondPass.revisionsDetected[0].matchId, '901001');
    assert.strictEqual(secondPass.revisionsDetected[0].previousScore, '2-1 (FT)');
    assert.strictEqual(secondPass.revisionsDetected[0].currentScore, '2-0 (FT)');
  });

  console.log('\n--- GROUP 2: Public FOOTBALL RESULTS CENTRE & RESULTS OF OUR PREDICTIONS (Sections 2 & 8) ---');

  await test('2.1 Unauthenticated public visitors can open /results and /results-centre directly without forced login', async () => {
    const { window } = createDomEnv('https://deeppredictbet.com/results');
    window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, response: buildSampleApiFixtures() }) });

    window.handleRouteNavigation();
    assert.ok(!window.document.body.classList.contains('auth-view-active'), '/results must be publicly accessible without auth wall');
    const resultsView = window.document.getElementById('view-results');
    assert.strictEqual(resultsView.style.display, 'block', '#view-results must be visible');
    assert.ok(resultsView.innerHTML.includes('FOOTBALL RESULTS CENTRE'), 'Must display FOOTBALL RESULTS CENTRE title');

    // Test /results-centre alias
    window.history.replaceState(null, '', '/results-centre');
    window.handleRouteNavigation();
    assert.strictEqual(resultsView.style.display, 'block', '/results-centre must render #view-results');
  });

  await test('2.2 Public Results Centre groups verified scores, renders HT scores, club crests (zero base64 text leaks), timezones, and /match/:id links', async () => {
    const { window } = createDomEnv('https://deeppredictbet.com/results');
    window.FootballResultsCentreEngine.resetObservedScoreHistoryForTesting();
    await window.FootballResultsCentreEngine.renderPublicResultsCentre('all', {
      initialData: buildSampleApiFixtures()
    });

    const rootEl = window.document.getElementById('view-results');
    const html = rootEl.innerHTML;
    assert.ok(html.includes('Premier League'), 'Should group Premier League');
    assert.ok(html.includes('LaLiga'), 'Should normalize La Liga -> LaLiga');
    assert.ok(html.includes('Saudi Pro League'), 'Should normalize Saudi Pro League');
    assert.ok(html.includes('CAF Champions League'), 'Should display CAF Champions League');
    assert.ok(html.includes('HT 1–0'), 'Should display Half-Time score where available');
    assert.ok(html.includes('href="/match/901001"'), 'Should link to individual match details /match/:matchId');
    assert.ok(html.includes('POSTPONED') && html.includes('ABANDONED'), 'Should clearly label unusual statuses');

    // Verify ZERO raw base64 data URI text leaks inside visible text nodes
    const textContent = rootEl.textContent || '';
    assert.ok(!textContent.includes('data:image/'), 'Must NEVER leak base64 data URIs into visible text nodes');

    // Verify timezone switcher re-renders kickoff time deterministically
    window.FootballResultsCentreEngine.setPublicTimezone('Asia/Riyadh');
    assert.ok(rootEl.innerHTML.includes('18:00'), '15:00 UTC kickoff should render as 18:00 in Asia/Riyadh (UTC+3)');

    // Verify competition filter shows only matching competition
    window.FootballResultsCentreEngine.setPublicCompetition('LaLiga');
    const compCards = rootEl.querySelectorAll('.rc-comp-card');
    assert.strictEqual(compCards.length, 1);
    assert.strictEqual(compCards[0].getAttribute('data-competition'), 'LaLiga');
  });

  await test('2.3 Empty-date graceful handling hides unavailable competitions and never fabricates matches', async () => {
    const { window } = createDomEnv('https://deeppredictbet.com/results');
    window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, response: [] }) });
    await window.FootballResultsCentreEngine.renderPublicResultsCentre('all', { initialData: [] });
    const html = window.document.getElementById('view-results').innerHTML;
    assert.ok(html.includes('No Verified Match Results Available'), 'Must display honest empty state');
    assert.strictEqual(window.document.querySelectorAll('.rc-comp-card').length, 0, 'Must render 0 competition cards when unavailable');
  });

  await test('2.4 RESULTS OF OUR PREDICTIONS retains BOTH wins & losses, timestamps, odds, status filters, and non-guarantee disclaimer', async () => {
    const { window } = createDomEnv('https://deeppredictbet.com/results');
    window.__DP_RUNTIME_NOW__ = Date.parse('2026-11-13T12:00:00Z');
    window.PredictionSettlementLedger.resetLedgerForTesting();
    await window.FootballResultsCentreEngine.renderPublicResultsCentre('all', { initialData: buildSampleApiFixtures() });

    const predSec = window.document.getElementById('results-of-our-predictions-section');
    assert.ok(predSec, 'RESULTS OF OUR PREDICTIONS section must exist');
    const html = predSec.innerHTML;
    assert.ok(html.includes('RESULTS OF OUR PREDICTIONS'), 'Must render exact section heading');
    assert.ok(html.includes('Showing 25 verified settlements · 17 Won · 8 Lost'), 'Must transparently include BOTH 17 wins and 8 losses');
    assert.ok(html.includes('✓ WON') && html.includes('✗ LOST'), 'Must display both WON and LOST settlement badges');
    assert.ok(html.includes('Published:'), 'Must display traceable pre-kickoff publication timestamp');
    assert.ok(html.includes('does not guarantee future results'), 'Must display responsible performance disclaimer');
  });

  console.log('\n--- GROUP 3: Branded Results Graphics Generator & Caption Engine (Sections 3, 5 & 7) ---');

  await test('3.1 All 7 Graphic Templates render deterministic SVG with verified scores, teams, competitions & DeepPredictBet identity', async () => {
    Engine.resetObservedScoreHistoryForTesting();
    const verified = Engine.verifyResultsBatch(buildSampleApiFixtures()).verifiedCompleted;
    const templates = Object.keys(Engine.GRAPHIC_TEMPLATES);
    assert.strictEqual(templates.length, 7, 'Must define exactly 7 graphic templates');

    for (const tpl of templates) {
      const g = Engine.generateResultsGraphicSvg({
        template: tpl,
        date: '2026-12-05',
        matches: tpl === 'single_league' ? verified.filter(m => m.competition === 'Premier League') : verified
      });
      assert.ok(g.svg.startsWith('<svg ') && g.svg.endsWith('</svg>'), `${tpl} must return complete valid SVG`);
      assert.ok(g.svg.includes('DEEP') && g.svg.includes('PREDICT') && g.svg.includes('BET'), `${tpl} must display DeepPredictBet brand wordmark`);
      assert.ok(g.svg.includes('deeppredictbet.com/results'), `${tpl} must include website footer`);
      assert.ok(g.svg.includes('Arsenal') && g.svg.includes('2 - 1'), `${tpl} must render accurate verified team names and scores`);
      assert.ok(!g.svg.includes('PSG') && !g.svg.includes('Bayern Munich'), `${tpl} must NEVER include postponed or in-play fixtures`);
    }
  });

  await test('3.2 All 4 Export Dimensions produce exact pixel viewBox & width/height attributes', async () => {
    const verified = Engine.verifyResultsBatch(buildSampleApiFixtures()).verifiedCompleted;
    const expected = {
      portrait_4_5: [1080, 1350],
      vertical_9_16: [1080, 1920],
      square_1_1: [1080, 1080],
      landscape_16_9: [1600, 900]
    };
    for (const [orient, [w, h]] of Object.entries(expected)) {
      const g = Engine.generateResultsGraphicSvg({
        template: 'multi_competition_daily',
        orientation: orient,
        date: '2026-12-05',
        matches: verified
      });
      assert.strictEqual(g.width, w);
      assert.strictEqual(g.height, h);
      assert.ok(g.svg.includes(`viewBox="0 0 ${w} ${h}"`), `${orient} SVG must match ${w}x${h}`);
    }
  });

  await test('3.3 Admin reordering & match exclusion update graphic order WITHOUT mutating underlying match data', async () => {
    const { window } = createDomEnv('https://deeppredictbet.com/admin');
    window.localStorage.setItem('userLoggedIn', 'true');
    window.localStorage.setItem('user_role', 'ADMIN');
    window.localStorage.setItem('currentUserEmail', 'admin@deeppredictbet.com');

    const mount = window.document.createElement('div');
    mount.id = 'founder-results-graphics-studio-container';
    window.document.body.appendChild(mount);

    const eng = window.FootballResultsCentreEngine;
    eng.resetObservedScoreHistoryForTesting();
    await eng.renderAdminResultsGraphicsStudio(mount, { initialFixtures: buildSampleApiFixtures() });

    const beforeSnapshot = JSON.stringify(eng.getAdminState().lastVerification.verifiedCompleted);

    // Exclude Arsenal vs Chelsea (901001)
    eng.adminToggleMatch('901001', false);
    assert.ok(!eng.getAdminState().lastSvg.includes('Arsenal'), 'Excluded match must not appear in rendered SVG');

    // Reorder LaLiga above Premier League
    eng.adminMoveCompetition('LaLiga', -1);
    const svgAfterMove = eng.getAdminState().lastSvg;
    const idxLaLiga = svgAfterMove.indexOf('LALIGA');
    const idxPl = svgAfterMove.indexOf('PREMIER LEAGUE');
    assert.ok(idxLaLiga > 0 && idxPl > 0 && idxLaLiga < idxPl, 'LaLiga must appear above Premier League after reorder');

    // Underlying verifiedCompleted array must remain 100% unmutated!
    const afterSnapshot = JSON.stringify(eng.getAdminState().lastVerification.verifiedCompleted);
    assert.strictEqual(beforeSnapshot, afterSnapshot, 'Reordering/excluding MUST NOT mutate underlying match records');
  });

  await test('3.4 Automated Caption Generator reflects ONLY graphic competitions & scores, zero fabricated stats, X <= 280 chars', async () => {
    const verified = Engine.verifyResultsBatch(buildSampleApiFixtures()).verifiedCompleted.slice(0, 3);
    const cap = Engine.generateResultsCaption({
      date: '2026-12-05',
      matches: verified
    });
    assert.ok(cap.fullCaption.includes('Arsenal 2–1 Chelsea'), 'Caption must include verified score');
    assert.ok(cap.fullCaption.includes('Real Madrid 2–2 Barcelona'), 'Caption must include verified LaLiga score');
    assert.ok(cap.fullCaption.includes('https://deeppredictbet.com/results'), 'Caption must include website link');
    assert.ok(!/red card|possession|xG|scored by/i.test(cap.fullCaption), 'Caption must NEVER invent scorers or match stats');
    assert.ok(cap.xCaption.length <= 280, `X caption (${cap.xCaption.length} chars) must not exceed 280 characters`);
  });

  console.log('\n--- GROUP 4: Server-Side Security, KV Hosting, Omni-Channel Capabilities, Scheduling, Retries & Emergency Stop ---');

  const graphicModule = await import(pathToFileURL(path.join(__dirname, '..', 'functions', 'api', 'results', 'graphic.js')).href);
  const publisherModule = await import(pathToFileURL(path.join(__dirname, '..', 'functions', 'api', 'admin', 'results-publisher.js')).href);
  const fixturesModule = await import(pathToFileURL(path.join(__dirname, '..', 'functions', 'api', 'fixtures.js')).href);

  await test('4.1 Server-side /api/results/graphic and /api/admin/results-publisher enforce strict RBAC (401/403/400)', async () => {
    const kv = createMemoryKV();
    const env = { USERS_KV: kv, ADMIN_SECRET_KEY: 'test_admin_secret_xyz' };

    // Unauthenticated POST -> 401
    const resUnauth = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', { method: 'GET' }),
      env
    });
    assert.strictEqual(resUnauth.status, 401);

    // Ordinary user token -> 403
    const resNonAdmin = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'GET',
        headers: { 'Authorization': 'Bearer regular_punter_token_999' }
      }),
      env
    });
    assert.strictEqual(resNonAdmin.status, 403);

    // Query parameter credentials -> 400
    const resQueryLeak = await graphicModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/results/graphic?adminKey=test_admin_secret_xyz', { method: 'POST' }),
      env
    });
    assert.strictEqual(resQueryLeak.status, 400);
  });

  await test('4.2 /api/results/graphic stores validated PNG/SVG in KV and serves it over public GET with nosniff', async () => {
    const kv = createMemoryKV();
    const env = { USERS_KV: kv, ADMIN_SECRET_KEY: 'test_admin_secret_xyz' };
    const tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const uploadRes = await graphicModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/results/graphic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify({ dataUrl: tinyPngBase64, metadata: { headline: 'FRIDAY FOOTBALL RESULTS' } })
      }),
      env
    });
    assert.strictEqual(uploadRes.status, 201);
    const uploadJson = await uploadRes.json();
    assert.strictEqual(uploadJson.success, true);
    assert.ok(uploadJson.url.startsWith('https://deeppredictbet.com/api/results/graphic?id=rg_'));

    const getRes = await graphicModule.onRequest({
      request: new Request(uploadJson.url, { method: 'GET' }),
      env
    });
    assert.strictEqual(getRes.status, 200);
    assert.strictEqual(getRes.headers.get('Content-Type'), 'image/png');
    assert.strictEqual(getRes.headers.get('X-Content-Type-Options'), 'nosniff');
  });

  await test('4.3 Per-Channel Capability Matrix checks BOTH connection AND format compatibility (YouTube/TikTok require VIDEO)', async () => {
    const matrixImage = publisherModule.buildChannelCapabilityMatrix({
      telegram:  { connected: true, status: 'CONNECTED' },
      facebook:  { connected: true, status: 'CONNECTED' },
      instagram: { connected: true, status: 'CONNECTED' },
      x:         { connected: true, status: 'CONNECTED' },
      youtube:   { connected: true, status: 'CONNECTED' },
      tiktok:    { connected: true, status: 'CONNECTED' }
    }, 'IMAGE');

    assert.strictEqual(matrixImage.telegram.publishCapability, 'API_IMAGE_READY');
    assert.strictEqual(matrixImage.facebook.publishCapability, 'API_IMAGE_READY');
    assert.strictEqual(matrixImage.instagram.publishCapability, 'API_IMAGE_READY');
    assert.strictEqual(matrixImage.x.publishCapability, 'API_TEXT_AND_LINK_READY');
    assert.strictEqual(matrixImage.youtube.canAutoPublishCurrentFormat, false, 'YouTube must NOT claim image auto-publish support');
    assert.strictEqual(matrixImage.youtube.publishCapability, 'FORMAT_VIDEO_REQUIRED');
    assert.strictEqual(matrixImage.tiktok.canAutoPublishCurrentFormat, false, 'TikTok must NOT claim image auto-publish support');
    assert.strictEqual(matrixImage.tiktok.publishCapability, 'FORMAT_VIDEO_REQUIRED');
  });

  await test('4.4 Manual Publish verifies data, hosts PNG, dispatches via Telegram & Facebook, flags TikTok format, and prevents duplicates (409)', async () => {
    const kv = createMemoryKV();
    const env = {
      USERS_KV: kv,
      ADMIN_SECRET_KEY: 'test_admin_secret_xyz',
      TELEGRAM_BOT_TOKEN: '123456:TEST_BOT_TOKEN',
      TELEGRAM_FREE_CHANNEL_ID: '-1001234567890',
      FACEBOOK_PAGE_ACCESS_TOKEN: 'fb_test_token',
      FACEBOOK_PAGE_ID: '987654321'
    };

    const origFetch = global.fetch;
    const dispatchedUrls = [];
    global.fetch = async (url, opts) => {
      const u = String(url);
      dispatchedUrls.push(u);
      if (u.includes('api.telegram.org')) {
        return new Response(JSON.stringify({ ok: true, result: { message_id: 7771 } }), { status: 200 });
      }
      if (u.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ id: 'fb_photo_8881' }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const verifiedMatches = [
        { matchId: '901001', homeTeam: 'Arsenal', awayTeam: 'Chelsea', competition: 'Premier League', homeScore: 2, awayScore: 1, status: 'FT' }
      ];

      // First: attempt publishing a POSTPONED match -> must be rejected with 422!
      const badRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
          body: JSON.stringify({
            action: 'PUBLISH_MANUAL',
            date: '2026-12-05',
            matches: [{ matchId: '901008', homeTeam: 'PSG', awayTeam: 'Marseille', competition: 'Ligue 1', homeScore: 0, awayScore: 0, status: 'PST' }],
            caption: 'Test',
            channels: ['telegram']
          })
        }),
        env
      });
      assert.strictEqual(badRes.status, 422, 'Server must reject postponed fixture from Full-Time publication');

      // Second: valid manual publish to telegram + facebook + tiktok
      const pubPayload = {
        action: 'PUBLISH_MANUAL',
        date: '2026-12-05',
        template: 'multi_competition_daily',
        orientation: 'portrait_4_5',
        headline: 'SATURDAY FOOTBALL RESULTS',
        matches: verifiedMatches,
        caption: '⚽ Saturday Football Results\n• Arsenal 2–1 Chelsea\nhttps://deeppredictbet.com/results',
        channels: ['telegram', 'facebook', 'tiktok'],
        graphicDataUrl: tinyPng
      };

      const pubRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
          body: JSON.stringify(pubPayload)
        }),
        env
      });
      assert.strictEqual(pubRes.status, 200);
      const pubJson = await pubRes.json();
      assert.strictEqual(pubJson.channelResults.telegram.status, 'SUCCESS');
      assert.strictEqual(pubJson.channelResults.facebook.status, 'SUCCESS');
      assert.strictEqual(pubJson.channelResults.tiktok.status, 'FORMAT_UNSUPPORTED');
      assert.ok(pubJson.graphicUrl.includes('/api/results/graphic?id=rg_'), 'Must host graphic URL for Meta/Telegram');

      // Third: identical retry/double-click on telegram & facebook MUST be blocked with 409 DUPLICATE_PREVENTED!
      const dupRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
          body: JSON.stringify({ ...pubPayload, channels: ['telegram', 'facebook'] })
        }),
        env
      });
      assert.strictEqual(dupRes.status, 409);
      const dupJson = await dupRes.json();
      assert.strictEqual(dupJson.code, 'DUPLICATE_PREVENTED');
    } finally {
      global.fetch = origFetch;
    }
  });

  await test('4.5 Scheduled Publishing, Retry Handling, Auto-Publish Disabled by Default & Global Emergency Stop', async () => {
    const kv = createMemoryKV();
    const env = {
      USERS_KV: kv,
      ADMIN_SECRET_KEY: 'test_admin_secret_xyz',
      TELEGRAM_BOT_TOKEN: '123456:TEST_BOT_TOKEN',
      TELEGRAM_FREE_CHANNEL_ID: '-1001234567890'
    };

    // 1. Verify autoPublishEnabled is FALSE by default
    const stateRes = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'GET',
        headers: { 'Authorization': 'Bearer test_admin_secret_xyz' }
      }),
      env
    });
    const stateJson = await stateRes.json();
    assert.strictEqual(stateJson.automationConfig.autoPublishEnabled, false, 'Auto-publish MUST be disabled by default');
    assert.strictEqual(stateJson.automationConfig.emergencyStop, false);

    // 2. Schedule a verified graphic
    const schedPayload = {
      action: 'SCHEDULE',
      scheduledAt: '2026-12-06T21:00:00Z',
      date: '2026-12-05',
      headline: 'SCHEDULED RESULTS BOARD',
      matches: [
        { matchId: '901003', homeTeam: 'Real Madrid', awayTeam: 'Barcelona', competition: 'LaLiga', homeScore: 2, awayScore: 2, status: 'FT' }
      ],
      caption: '⚽ LaLiga Results: Real Madrid 2–2 Barcelona https://deeppredictbet.com/results',
      channels: ['telegram']
    };
    const schedRes = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify(schedPayload)
      }),
      env
    });
    assert.strictEqual(schedRes.status, 201);
    const schedJson = await schedRes.json();
    assert.strictEqual(schedJson.scheduleItem.status, 'SCHEDULED');

    // 3. Duplicate schedule for same graphic & channel MUST be blocked (409)
    const dupSched = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify(schedPayload)
      }),
      env
    });
    assert.strictEqual(dupSched.status, 409);

    // 4. Trigger Global Emergency Stop -> blocks scheduled execution AND blocks enabling auto-publish
    const stopRes = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify({ action: 'EMERGENCY_STOP' })
      }),
      env
    });
    const stopJson = await stopRes.json();
    assert.strictEqual(stopJson.automationConfig.emergencyStop, true);
    assert.strictEqual(stopJson.automationConfig.autoPublishEnabled, false);

    const blockedAuto = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify({ action: 'UPDATE_AUTOMATION', autoPublishEnabled: true })
      }),
      env
    });
    assert.strictEqual(blockedAuto.status, 409, 'Must refuse enabling auto-publish while Emergency Stop is active');

    const haltedRun = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify({ action: 'PROCESS_SCHEDULED', nowMs: Date.parse('2026-12-06T22:00:00Z') })
      }),
      env
    });
    const haltedJson = await haltedRun.json();
    assert.strictEqual(haltedJson.code, 'EMERGENCY_STOP_ACTIVE');

    // 5. Clear Emergency Stop and process scheduled job: fail once (RETRY_PENDING), then succeed on retry!
    await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
        body: JSON.stringify({ action: 'CLEAR_EMERGENCY_STOP' })
      }),
      env
    });

    const origFetch = global.fetch;
    let attempt = 0;
    global.fetch = async (url) => {
      attempt++;
      if (attempt === 1) {
        return new Response(JSON.stringify({ ok: false, description: 'Temporary Telegram 502' }), { status: 502 });
      }
      return new Response(JSON.stringify({ ok: true, result: { message_id: 9911 } }), { status: 200 });
    };

    try {
      const firstRun = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
          body: JSON.stringify({ action: 'PROCESS_SCHEDULED', nowMs: Date.parse('2026-12-06T22:00:00Z') })
        }),
        env
      });
      const firstJson = await firstRun.json();
      assert.strictEqual(firstJson.processed[0].status, 'RETRY_PENDING', 'First transient failure should move job to RETRY_PENDING');
      assert.strictEqual(firstJson.processed[0].retryCount, 1);

      const secondRun = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer test_admin_secret_xyz' },
          body: JSON.stringify({ action: 'PROCESS_SCHEDULED', nowMs: Date.parse('2026-12-06T22:05:00Z') })
        }),
        env
      });
      const secondJson = await secondRun.json();
      assert.strictEqual(secondJson.processed[0].status, 'PUBLISHED', 'Retry should publish successfully');
    } finally {
      global.fetch = origFetch;
    }
  });

  await test('4.6 Extended /api/fixtures?date=YYYY-MM-DD returns multi-competition date fixtures without breaking existing modes', async () => {
    const origCaches = global.caches;
    const origFetch = global.fetch;
    const fetchedUrls = [];
    global.caches = { default: { match: async () => null, put: async () => {} } };
    global.fetch = async (url) => {
      fetchedUrls.push(String(url));
      return new Response(JSON.stringify({ response: buildSampleApiFixtures().slice(0, 3) }), { status: 200 });
    };

    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?date=2026-12-05'),
        env: {},
        waitUntil: () => {}
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.date, '2026-12-05');
      assert.strictEqual(json.count, 3);
      assert.ok(fetchedUrls[0].includes('/fixtures?date=2026-12-05'), 'Must query API-Sports v3 date endpoint');
    } finally {
      global.caches = origCaches;
      global.fetch = origFetch;
    }
  });

  console.log('\n--- GROUP 5: Critical Results Population Pipeline, Status Normalization, Timezones, Pagination & Diagnostics ---');

  await test('5.1 Provider status normalization accurately maps FT/AET/PEN equivalents and excludes NS/LIVE/HT/PST/CANC/ABD/SUSP', async () => {
    assert.strictEqual(Engine.normalizeMatchStatusCode('STATUS_FULL_TIME'), 'FT');
    assert.strictEqual(Engine.normalizeMatchStatusCode('FULL_TIME'), 'FT');
    assert.strictEqual(Engine.normalizeMatchStatusCode('STATUS_FINAL_AET'), 'AET');
    assert.strictEqual(Engine.normalizeMatchStatusCode('FT-AET'), 'AET');
    assert.strictEqual(Engine.normalizeMatchStatusCode('STATUS_FINAL_PEN'), 'PEN');
    assert.strictEqual(Engine.normalizeMatchStatusCode('STATUS_FINAL_PENALTIES'), 'PEN');
    assert.strictEqual(Engine.normalizeMatchStatusCode('FT-PEN'), 'PEN');

    // Non-completed MUST NEVER normalize to FT/AET/PEN
    for (const nonDone of ['STATUS_SCHEDULED', 'NS', 'STATUS_FIRST_HALF', 'STATUS_HALFTIME', 'HT', 'STATUS_SECOND_HALF', 'LIVE', 'STATUS_POSTPONED', 'PST', 'STATUS_CANCELED', 'CANC', 'STATUS_ABANDONED', 'ABD', 'STATUS_SUSPENDED', 'SUSP']) {
      const norm = Engine.normalizeMatchStatusCode(nonDone);
      assert.ok(!['FT', 'AET', 'PEN'].includes(norm), `${nonDone} must NOT classify as completed (got ${norm})`);
    }
  });

  await test('5.2 Backend /api/fixtures handles multi-page API-Sports pagination (paging.current < paging.total)', async () => {
    const origCaches = global.caches;
    const origFetch = global.fetch;
    const sample = buildSampleApiFixtures();
    let pageCalls = 0;
    global.caches = { default: { match: async () => null, put: async () => {} } };
    global.fetch = async (url) => {
      pageCalls++;
      const u = String(url);
      if (u.includes('page=2')) {
        return new Response(JSON.stringify({
          errors: {},
          paging: { current: 2, total: 2 },
          response: sample.slice(2, 4)
        }), { status: 200 });
      }
      return new Response(JSON.stringify({
        errors: {},
        paging: { current: 1, total: 2 },
        response: sample.slice(0, 2)
      }), { status: 200 });
    };

    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?date=2026-12-05&timezone=UTC'),
        env: {},
        waitUntil: () => {}
      });
      const json = await res.json();
      assert.strictEqual(pageCalls, 2, 'Must fetch both page 1 and page 2');
      assert.strictEqual(json.count, 4, 'Must aggregate fixtures across all pages');
      assert.strictEqual(json.diagnostics.paging.pagesFetched, 2);
      assert.strictEqual(json.diagnostics.activeProvider, 'API-Sports v3');
    } finally {
      global.caches = origCaches;
      global.fetch = origFetch;
    }
  });

  await test('5.3 Backend /api/fixtures detects API-Sports errors.Ip, activates verified ESPN fallback, and filters exact date in timezone', async () => {
    const origCaches = global.caches;
    const origFetch = global.fetch;
    global.caches = { default: { match: async () => null, put: async () => {} } };
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return new Response(JSON.stringify({
          get: 'fixtures',
          errors: { Ip: 'This IP is not allowed to call the API, check the list of allowed IPs in the dashboard.' },
          results: 0,
          paging: { current: 1, total: 1 },
          response: []
        }), { status: 200 });
      }
      if (u.includes('site.api.espn.com') && u.includes('/eng.1/')) {
        return new Response(JSON.stringify({
          leagues: [{ name: 'English Premier League', logos: [{ href: 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png' }] }],
          events: [
            {
              id: '401879212',
              date: '2026-12-06T14:00Z',
              competitions: [{
                date: '2026-12-06T14:00Z',
                status: { clock: 5400, type: { name: 'STATUS_FULL_TIME', state: 'post', completed: true, shortDetail: 'FT' } },
                competitors: [
                  { id: '368', homeAway: 'home', score: '2', team: { id: '368', displayName: 'Everton', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/368.png' } },
                  { id: '370', homeAway: 'away', score: '2', team: { id: '370', displayName: 'Fulham', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/370.png' } }
                ]
              }]
            },
            // Late-night UTC match (23:30Z on 06 Dec -> 00:30 on 07 Dec in Africa/Lagos!)
            {
              id: '401879999',
              date: '2026-12-06T23:30Z',
              competitions: [{
                date: '2026-12-06T23:30Z',
                status: { clock: 7200, type: { name: 'STATUS_FINAL_PEN', state: 'post', completed: true, shortDetail: 'FT-Pens' } },
                competitors: [
                  { id: '359', homeAway: 'home', score: '1', shootoutScore: '5', team: { id: '359', displayName: 'Arsenal', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' } },
                  { id: '363', homeAway: 'away', score: '1', shootoutScore: '4', team: { id: '363', displayName: 'Chelsea', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' } }
                ]
              }]
            }
          ]
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ leagues: [], events: [] }), { status: 200 });
    };

    try {
      // Query 2026-12-06 in UTC -> includes BOTH 14:00Z and 23:30Z matches
      const resUtc = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?date=2026-12-06&timezone=UTC'),
        env: {},
        waitUntil: () => {}
      });
      const jsonUtc = await resUtc.json();
      assert.strictEqual(jsonUtc.success, true);
      assert.strictEqual(jsonUtc.diagnostics.primaryStatus, 'ERROR');
      assert.ok(jsonUtc.diagnostics.primaryError.includes('This IP is not allowed'), 'Must expose API-Sports IP diagnostic error');
      assert.strictEqual(jsonUtc.diagnostics.fallbackActivated, true);
      assert.strictEqual(jsonUtc.count, 2, 'UTC 2026-12-06 must include both 14:00Z and 23:30Z matches');

      // Query 2026-12-06 in Africa/Lagos (UTC+1) -> 23:30Z is 00:30 on 07 Dec, so only 14:00Z belongs to 06 Dec!
      const resWat = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?date=2026-12-06&timezone=Africa/Lagos'),
        env: {},
        waitUntil: () => {}
      });
      const jsonWat = await resWat.json();
      assert.strictEqual(jsonWat.count, 1, 'Africa/Lagos 2026-12-06 must exclude 23:30Z (which is 07 Dec WAT)');
      assert.strictEqual(jsonWat.response[0].teams.home.name, 'Everton');

      // Query 2026-12-07 in Africa/Lagos -> catches the 23:30Z PEN match cleanly!
      const resWatNext = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?date=2026-12-07&timezone=Africa/Lagos'),
        env: {},
        waitUntil: () => {}
      });
      const jsonWatNext = await resWatNext.json();
      assert.strictEqual(jsonWatNext.count, 1);
      assert.strictEqual(jsonWatNext.response[0].fixture.status.short, 'PEN');
      assert.deepStrictEqual(jsonWatNext.response[0].score.penalty, { home: 5, away: 4 });
    } finally {
      global.caches = origCaches;
      global.fetch = origFetch;
    }
  });

  await test('5.4 All 6 Admin Diagnostic Empty States discriminate accurately + API failure recovers cleanly without stale empty cache', async () => {
    Engine.resetObservedScoreHistoryForTesting();

    // Case 1: No matches scheduled
    const b1 = Engine.verifyResultsBatch([]);
    b1.date = '2026-07-01';
    b1.apiDiagnostics = { primaryStatus: 'OK', retrievedCount: 0 };
    assert.strictEqual(Engine.classifyPipelineDiagnosticState(b1).code, 'NO_MATCHES_SCHEDULED');

    // Case 2: Matches scheduled/in-play but not completed
    const b2 = Engine.verifyResultsBatch([
      { fixture: { id: 1, date: '2026-12-06T20:00Z', status: { short: 'NS' } }, league: { id: 39, name: 'Premier League' }, teams: { home: { name: 'A' }, away: { name: 'B' } }, goals: { home: null, away: null } },
      { fixture: { id: 2, date: '2026-12-06T19:00Z', status: { short: '2H' } }, league: { id: 39, name: 'Premier League' }, teams: { home: { name: 'C' }, away: { name: 'D' } }, goals: { home: 1, away: 0 } }
    ]);
    b2.date = '2026-12-06';
    assert.strictEqual(Engine.classifyPipelineDiagnosticState(b2).code, 'MATCHES_NOT_COMPLETED');

    // Case 3: API returned no data
    const b3 = Engine.verifyResultsBatch([]);
    b3.date = '2026-12-06';
    b3.apiDiagnostics = { primaryStatus: 'ERROR', secondaryLeaguesSucceeded: 0, primaryError: 'Upstream empty' };
    assert.strictEqual(Engine.classifyPipelineDiagnosticState(b3).code, 'API_NO_DATA');

    // Case 4: API request failed
    const b4 = Engine.verifyResultsBatch([]);
    b4.date = '2026-12-06';
    b4.apiError = 'HTTP 503 Service Unavailable';
    assert.strictEqual(Engine.classifyPipelineDiagnosticState(b4).code, 'API_REQUEST_FAILED');

    // Case 6: Excluded invalid/missing data
    const b6 = Engine.verifyResultsBatch([
      { fixture: { id: 3, date: '2026-12-06T15:00Z', status: { short: 'FT' } }, league: { id: 39, name: 'Premier League' }, teams: { home: { name: 'Leeds' }, away: { name: 'Sunderland' } }, goals: { home: null, away: 1 } }
    ]);
    b6.date = '2026-12-06';
    assert.strictEqual(Engine.classifyPipelineDiagnosticState(b6).code, 'EXCLUDED_INVALID_DATA');

    // API failure then recovery via fetchResultsForDate (must NEVER cache the failure!)
    const { window } = createDomEnv('https://deeppredictbet.com/admin');
    const eng = window.FootballResultsCentreEngine;
    eng.resetObservedScoreHistoryForTesting();
    let calls = 0;
    window.fetch = async () => {
      calls++;
      if (calls === 1) return { ok: false, status: 503, json: async () => ({}) };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          fetchedAt: '2026-12-06T21:00:00Z',
          diagnostics: { httpStatus: 200, primaryStatus: 'OK', activeProvider: 'API-Sports v3', paging: { pagesFetched: 1 } },
          response: buildSampleApiFixtures().slice(0, 5)
        })
      };
    };

    const failBatch = await eng.fetchResultsForDate('2026-12-06');
    assert.strictEqual(failBatch.diagnosticState.code, 'API_REQUEST_FAILED');
    const recoveredBatch = await eng.fetchResultsForDate('2026-12-06');
    assert.strictEqual(recoveredBatch.diagnosticState.code, 'POPULATED');
    assert.strictEqual(recoveredBatch.verifiedCompleted.length, 5);
    assert.strictEqual(recoveredBatch.statusBreakdown.ft, 3);
    assert.strictEqual(recoveredBatch.statusBreakdown.aet, 1);
    assert.strictEqual(recoveredBatch.statusBreakdown.pen, 1);
  });

  await test('5.5 Admin Verified Matches list renders logos, crests, FT/AET/PEN badges, dates, Verified indicators, Diagnostics panel & Select All Completed', async () => {
    const { window } = createDomEnv('https://deeppredictbet.com/admin');
    window.localStorage.setItem('userLoggedIn', 'true');
    window.localStorage.setItem('user_role', 'ADMIN');
    window.localStorage.setItem('currentUserEmail', 'admin@deeppredictbet.com');

    const mount = window.document.createElement('div');
    mount.id = 'founder-results-graphics-studio-container';
    window.document.body.appendChild(mount);

    const eng = window.FootballResultsCentreEngine;
    eng.resetObservedScoreHistoryForTesting();
    await eng.renderAdminResultsGraphicsStudio(mount, { initialFixtures: buildSampleApiFixtures() });

    const html = mount.innerHTML;
    assert.ok(html.includes('Select All Completed (5)'), 'Select All Completed must show exact eligible count (5)');
    assert.ok(html.includes('✓ Verified'), 'Match rows must display verification indicator');
    assert.ok(html.includes('05 DEC 2026'), 'Match rows must display match date');
    assert.ok(html.includes('FT') && html.includes('AET') && html.includes('PEN'), 'Must display FT, AET, and PEN status badges');
    assert.ok(html.includes('rc-admin-diagnostics-panel'), 'Must render Admin Pipeline Diagnostics panel');
    assert.ok(html.includes('FT / AET / PEN:') && html.includes('3 / 1 / 1'), 'Diagnostics panel must break down FT / AET / PEN counts');
    assert.ok(html.includes('Exclusion Reasons:'), 'Diagnostics panel must list exclusion reasons');
    assert.ok(mount.querySelectorAll('.rc-admin-match-row img').length >= 10, 'Every match row must render home and away club crest images');
    assert.ok(!mount.textContent.includes('data:image/'), 'Zero base64 data URI leaks in Admin Studio');

    // Deselect 1 match -> verify count drops to 4 -> click Select All Completed -> restores to 5!
    eng.adminToggleMatch('901001', false);
    assert.ok(mount.innerHTML.includes('4 Selected / 5 Eligible'), 'Deselecting 1 match must update count to 4 Selected');
    eng.adminSelectAllCompleted();
    assert.ok(mount.innerHTML.includes('5 Selected / 5 Eligible'), 'Select All Completed must restore all 5 eligible matches');
  });

  console.log('\n======================================================================');
  console.log(`🏁 FOOTBALL RESULTS CENTRE & GRAPHICS SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================================\n');

  if (failed > 0) process.exit(1);
})();
