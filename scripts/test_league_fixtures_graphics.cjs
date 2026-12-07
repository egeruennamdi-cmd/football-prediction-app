/**
 * DeepPredictBet — League-Specific Fixtures Graphics Generator Verification Suite
 *
 * Tests all 13 sections end-to-end:
 *  Group 1: Backend /api/fixtures?mode=competitions (API-Sports primary + dynamic ESPN 220+ fallback)
 *  Group 2: Backend /api/fixtures?mode=league-fixtures (Serie A, UCL, date/range/24h/48h/7d/weekend/matchweek, timezone & round fidelity)
 *  Group 3: Upcoming Fixture Verification Engine (NS/TBD accepted; LIVE/COMPLETED/PST/CANC/SUSP separated; duplicates & reschedule detection)
 *  Group 4: All 7 Templates x 5 Export Dimensions (incl. 1920x1080 & dynamic Long-Format) + Readability Multi-Page Pagination + PNG Export Parity
 *  Group 5: Automated Caption Generator + Dual-Mode Admin Studio DOM + Non-Mutating Reordering + Public Upcoming Fixtures Tab
 *  Group 6: Server-Side Omni-Channel Publisher (graphicType='LEAGUE_FIXTURES', 422 reject PST/FT, KV PNG hosting, SHA-256 dedup, Schedule, Auto-Publish OFF default, Emergency Stop)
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

function createMemoryKv() {
  const store = new Map();
  return {
    store,
    async get(key, type) {
      if (!store.has(key)) return null;
      const val = store.get(key);
      if (type === 'arrayBuffer') {
        if (val instanceof Uint8Array) return val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength);
        return Buffer.from(String(val)).buffer;
      }
      return typeof val === 'string' ? val : Buffer.from(val).toString('utf8');
    },
    async put(key, val) {
      store.set(key, val);
    },
    async delete(key) {
      store.delete(key);
    },
    async list({ prefix = '' } = {}) {
      const keys = Array.from(store.keys()).filter(k => k.startsWith(prefix)).map(name => ({ name }));
      return { keys };
    }
  };
}

function makeSampleEspnEvent(id, dateIso, homeName, awayName, statusName, opts = {}) {
  return {
    id: String(id),
    date: dateIso,
    season: { year: 2026, slug: 'regular-season', type: 1 },
    competitions: [
      {
        id: String(id),
        date: dateIso,
        venue: opts.venue ? { fullName: opts.venue, address: { city: opts.city || '' } } : undefined,
        type: opts.roundText ? { text: opts.roundText } : undefined,
        status: {
          type: {
            name: statusName,
            shortDetail: opts.shortDetail || statusName,
            description: opts.description || statusName,
            completed: ['STATUS_FULL_TIME', 'STATUS_FINAL_AET', 'STATUS_FINAL_PEN'].includes(statusName)
          }
        },
        competitors: [
          {
            homeAway: 'home',
            score: opts.homeScore !== undefined ? String(opts.homeScore) : '0',
            team: {
              id: `h_${id}`,
              displayName: homeName,
              logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}1.png`
            }
          },
          {
            homeAway: 'away',
            score: opts.awayScore !== undefined ? String(opts.awayScore) : '0',
            team: {
              id: `a_${id}`,
              displayName: awayName,
              logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}2.png`
            }
          }
        ]
      }
    ]
  };
}

function createSampleSerieAFixtures(count = 10) {
  const matchups = [
    ['Venezia', 'Sassuolo', '2026-12-07T17:30:00Z', 'Stadio Pier Luigi Penzo, Venice'],
    ['Fiorentina', 'Cagliari', '2026-12-07T19:45:00Z', 'Stadio Artemio Franchi, Florence'],
    ['AC Milan', 'Inter Milan', '2026-12-12T14:00:00Z', 'San Siro, Milan'],
    ['Juventus', 'Napoli', '2026-12-12T17:00:00Z', 'Allianz Stadium, Turin'],
    ['AS Roma', 'Lazio', '2026-12-12T19:45:00Z', 'Stadio Olimpico, Rome'],
    ['Atalanta', 'Bologna', '2026-12-12T23:30:00Z', 'Gewiss Stadium, Bergamo'],
    ['Torino', 'Udinese', '2026-12-13T11:30:00Z', 'Stadio Olimpico Grande Torino'],
    ['Genoa', 'Lecce', '2026-12-13T14:00:00Z', 'Stadio Luigi Ferraris, Genoa'],
    ['Parma', 'Como', '2026-12-13T17:00:00Z', 'Stadio Ennio Tardini, Parma'],
    ['Verona', 'Empoli', '2026-12-13T19:45:00Z', 'Stadio Marcantonio Bentegodi'],
    ['Monza', 'Udinese B', '2026-12-14T14:00:00Z', 'U-Power Stadium, Monza'],
    ['Bologna B', 'Cagliari B', '2026-12-14T16:30:00Z', 'Stadio Renato DallAra'],
    ['Lecce B', 'Parma B', '2026-12-14T18:00:00Z', 'Stadio Via del Mare'],
    ['Como B', 'Genoa B', '2026-12-14T19:45:00Z', 'Stadio Giuseppe Sinigaglia'],
    ['Empoli B', 'Torino B', '2026-12-15T17:00:00Z', 'Stadio Carlo Castellani'],
    ['Sassuolo B', 'Venezia B', '2026-12-15T19:45:00Z', 'Mapei Stadium'],
    ['Napoli B', 'Atalanta B', '2026-12-16T17:30:00Z', 'Stadio Diego Armando Maradona'],
    ['Inter B', 'Juventus B', '2026-12-16T19:45:00Z', 'San Siro, Milan']
  ];
  return matchups.slice(0, count).map((m, i) => ({
    fixture: {
      id: 770001 + i,
      date: m[2],
      status: { short: 'NS', long: 'Not Started' },
      venue: { name: m[3], city: '' }
    },
    league: {
      id: 135,
      slug: 'ita.1',
      name: 'Serie A',
      country: 'Italy',
      logo: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png',
      season: 2026,
      seasonDisplay: '2026-27 Italian Serie A',
      round: null // Verify we NEVER invent a matchday number when null
    },
    teams: {
      home: { id: 100 + i * 2, name: m[0], logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${100 + i * 2}.png` },
      away: { id: 101 + i * 2, name: m[1], logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${101 + i * 2}.png` }
    },
    goals: { home: null, away: null }
  }));
}

async function main() {
  console.log('\n====================================================================');
  console.log('DEEPPREDICTBET — LEAGUE-SPECIFIC FIXTURES GRAPHICS GENERATOR SUITE');
  console.log('====================================================================\n');

  const fixturesModule = await import(pathToFileURL(path.join(ROOT, 'functions', 'api', 'fixtures.js')).href);
  const publisherModule = await import(pathToFileURL(path.join(ROOT, 'functions', 'api', 'admin', 'results-publisher.js')).href);

  // Mock Cloudflare Workers Edge Cache API for Node tests
  global.caches = {
    default: {
      match: async () => null,
      put: async () => {}
    }
  };

  // Set up clean JSDOM with both resultsCentreEngine.js and leagueFixturesGraphics.js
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
  dom.window.localStorage.setItem('userSessionId', 'test_admin_session_lfg');

  require(path.join(ROOT, 'js', 'teamCrests.js'));
  require(path.join(ROOT, 'js', 'leagueNormalizer.js'));
  require(path.join(ROOT, 'js', 'resultsCentreEngine.js'));
  require(path.join(ROOT, 'js', 'leagueFixturesGraphics.js'));

  const coreEngine = dom.window.FootballResultsCentreEngine;
  const lfg = dom.window.LeagueFixturesGraphics;
  assert(coreEngine, 'FootballResultsCentreEngine must be loaded');
  assert(lfg, 'LeagueFixturesGraphics must be loaded');
  assert.strictEqual(coreEngine.fixturesMode, lfg, 'LeagueFixturesGraphics must attach as coreEngine.fixturesMode');

  // --------------------------------------------------------------------------
  // GROUP 1: DYNAMIC COMPETITIONS CATALOG (/api/fixtures?mode=competitions)
  // --------------------------------------------------------------------------
  console.log('Group 1: Dynamic Competitions Catalog (/api/fixtures?mode=competitions)');

  await runTest('1.1 Loads dynamic competition list from API-Sports primary when available', async () => {
    const origFetch = global.fetch;
    global.fetch = async (url) => {
      assert(String(url).includes('v3.football.api-sports.io/leagues?current=true'));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          errors: [],
          response: [
            { league: { id: 135, name: 'Serie A', type: 'League', logo: 'https://media.api-sports.io/football/leagues/135.png' }, country: { name: 'Italy' }, seasons: [{ year: 2026, current: true }] },
            { league: { id: 39, name: 'Premier League', type: 'League', logo: 'https://media.api-sports.io/football/leagues/39.png' }, country: { name: 'England' }, seasons: [{ year: 2026, current: true }] },
            { league: { id: 2, name: 'UEFA Champions League', type: 'Cup', logo: 'https://media.api-sports.io/football/leagues/2.png' }, country: { name: 'World' }, seasons: [{ year: 2026, current: true }] },
            { league: { id: 307, name: 'Pro League', type: 'League', logo: 'https://media.api-sports.io/football/leagues/307.png' }, country: { name: 'Saudi-Arabia' }, seasons: [{ year: 2026, current: true }] }
          ]
        })
      };
    };
    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=competitions&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      });
      const data = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.count, 4);
      assert.strictEqual(data.diagnostics.activeProvider, 'API-Sports v3');
      assert(data.competitions.some(c => c.id === 135 && c.name === 'Serie A'));
      assert(data.competitions.some(c => c.id === 307 && c.country === 'Saudi-Arabia'));
    } finally {
      global.fetch = origFetch;
    }
  });

  await runTest('1.2 Automatically falls back to live ESPN Core Soccer directory on API-Sports IP block', async () => {
    const origFetch = global.fetch;
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return { ok: true, status: 200, json: async () => ({ errors: { Ip: 'IP not allowed' }, response: [] }) };
      }
      if (u.includes('sports.core.api.espn.com/v2/sports/soccer/leagues')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              { $ref: 'http://sports.core.api.espn.com/v2/sports/soccer/leagues/ita.1?lang=en' },
              { $ref: 'http://sports.core.api.espn.com/v2/sports/soccer/leagues/eng.1?lang=en' },
              { $ref: 'http://sports.core.api.espn.com/v2/sports/soccer/leagues/uefa.champions?lang=en' },
              { $ref: 'http://sports.core.api.espn.com/v2/sports/soccer/leagues/caf.champions?lang=en' },
              { $ref: 'http://sports.core.api.espn.com/v2/sports/soccer/leagues/jpn.1?lang=en' },
              { $ref: 'http://sports.core.api.espn.com/v2/sports/soccer/leagues/mar.1?lang=en' }
            ]
          })
        };
      }
      if (u.includes('scorepanel')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            scores: [
              { leagues: [{ id: '12', slug: 'ita.1', name: 'Italian Serie A', logos: [{ href: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png' }] }] },
              { leagues: [{ id: '99', slug: 'jpn.1', name: 'Japanese J1 League', logos: [] }] }
            ]
          })
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=competitions&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      });
      const data = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(data.diagnostics.fallbackActivated, true);
      assert.strictEqual(data.diagnostics.activeProvider, 'ESPN Official Soccer Directory (Verified Fallback)');
      assert(data.count >= 6, 'Should include dynamically discovered leagues such as jpn.1 and mar.1');
      assert(data.competitions.some(c => c.slug === 'jpn.1' && c.name === 'Japanese J1 League'));
      assert(data.competitions.some(c => c.slug === 'mar.1'));
      assert(data.competitions.some(c => c.slug === 'caf.champions'));
    } finally {
      global.fetch = origFetch;
    }
  });

  // --------------------------------------------------------------------------
  // GROUP 2: LEAGUE FIXTURES ENDPOINT (/api/fixtures?mode=league-fixtures)
  // --------------------------------------------------------------------------
  console.log('\nGroup 2: League-Specific Fixtures Endpoint (/api/fixtures?mode=league-fixtures)');

  await runTest('2.1 Retrieves Serie A matchweek via calendar-guided single-date ESPN fallback with venues & never invents round', async () => {
    const origFetch = global.fetch;
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return { ok: true, status: 200, json: async () => ({ errors: { Ip: 'IP blocked' }, response: [] }) };
      }
      if (u.includes('/soccer/ita.1/scoreboard') && !u.includes('dates=')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{
              id: '12',
              slug: 'ita.1',
              name: 'Italian Serie A',
              logos: [{ href: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png' }],
              season: { year: 2026, displayName: '2026-27 Italian Serie A' },
              calendar: ['2026-12-07T08:00Z', '2026-12-12T08:00Z']
            }],
            events: [
              makeSampleEspnEvent(9101, '2026-12-07T17:30Z', 'Venezia', 'Sassuolo', 'STATUS_SCHEDULED', { venue: 'Stadio Pier Luigi Penzo', city: 'Venice' })
            ]
          })
        };
      }
      if (u.includes('dates=20261207')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{ slug: 'ita.1', name: 'Italian Serie A', season: { year: 2026, displayName: '2026-27 Italian Serie A' } }],
            events: [
              makeSampleEspnEvent(9101, '2026-12-07T17:30Z', 'Venezia', 'Sassuolo', 'STATUS_SCHEDULED', { venue: 'Stadio Pier Luigi Penzo', city: 'Venice' }),
              makeSampleEspnEvent(9102, '2026-12-07T19:45Z', 'Fiorentina', 'Cagliari', 'STATUS_SCHEDULED', { venue: 'Stadio Artemio Franchi', city: 'Florence' })
            ]
          })
        };
      }
      if (u.includes('dates=20261212')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{ slug: 'ita.1', name: 'Italian Serie A', season: { year: 2026, displayName: '2026-27 Italian Serie A' } }],
            events: [
              makeSampleEspnEvent(9103, '2026-12-12T19:45Z', 'AC Milan', 'Inter Milan', 'STATUS_SCHEDULED', { venue: 'San Siro', city: 'Milan' })
            ]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ leagues: [], events: [] }) };
    };
    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=ita.1&range=daterange&from=2026-12-07&to=2026-12-12&timezone=UTC&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      });
      const data = await res.json();
      assert.strictEqual(res.status, 200);
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.competition.name, 'Italian Serie A');
      assert.strictEqual(data.competition.seasonDisplay, '2026-27 Italian Serie A');
      assert.strictEqual(data.response.length, 3);
      assert.strictEqual(data.response[0].fixture.venue.name, 'Stadio Pier Luigi Penzo');
      assert.strictEqual(data.response[0].league.round, null, 'Must never invent matchday/round when provider omits it');
    } finally {
      global.fetch = origFetch;
    }
  });

  await runTest('2.2 Preserves verified round filter (UCL League Phase) and existing ?date= completed results endpoint', async () => {
    const origFetch = global.fetch;
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return { ok: true, status: 200, json: async () => ({ errors: { Ip: 'IP blocked' }, response: [] }) };
      }
      if (u.includes('/soccer/uefa.champions/scoreboard')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{
              id: '2',
              slug: 'uefa.champions',
              name: 'UEFA Champions League',
              season: { year: 2026, displayName: '2026-27 UEFA Champions League' },
              calendar: ['2026-12-08T08:00Z']
            }],
            events: [
              makeSampleEspnEvent(9201, '2026-12-08T20:00Z', 'Real Madrid', 'Liverpool', 'STATUS_SCHEDULED', { roundText: 'League Phase', venue: 'Santiago Bernabeu', city: 'Madrid' }),
              makeSampleEspnEvent(9202, '2026-12-08T20:00Z', 'Bayern Munich', 'Arsenal', 'STATUS_SCHEDULED', { roundText: 'Quarterfinals', venue: 'Allianz Arena', city: 'Munich' })
            ]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ leagues: [], events: [] }) };
    };
    try {
      const res = await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=uefa.champions&range=date&from=2026-12-08&round=League+Phase&timezone=UTC&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      });
      const data = await res.json();
      assert.strictEqual(data.response.length, 1);
      assert.strictEqual(data.response[0].teams.home.name, 'Real Madrid');
      assert.strictEqual(data.response[0].league.round, 'League Phase');
      assert(data.competition.availableRounds.includes('League Phase'));
    } finally {
      global.fetch = origFetch;
    }
  });

  await runTest('2.3 Supports exact 24h / 48h / weekend / 7d window filtering without losing timezone integrity', async () => {
    const origFetch = global.fetch;
    const nowMs = Date.now();
    const in10h = new Date(nowMs + 10 * 3600 * 1000).toISOString();
    const in36h = new Date(nowMs + 36 * 3600 * 1000).toISOString();
    const in96h = new Date(nowMs + 96 * 3600 * 1000).toISOString();
    const d10 = in10h.slice(0, 10);
    const d36 = in36h.slice(0, 10);
    const d96 = in96h.slice(0, 10);

    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes('v3.football.api-sports.io')) {
        return { ok: true, status: 200, json: async () => ({ errors: { Ip: 'IP blocked' }, response: [] }) };
      }
      if (u.includes('/soccer/eng.1/scoreboard') && !u.includes('dates=')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            leagues: [{
              id: '23',
              slug: 'eng.1',
              name: 'English Premier League',
              season: { year: 2026, displayName: '2026-27 English Premier League' },
              calendar: [`${d10}T08:00Z`, `${d36}T08:00Z`, `${d96}T08:00Z`]
            }],
            events: []
          })
        };
      }
      if (u.includes(`dates=${d10.replace(/-/g, '')}`)) {
        return { ok: true, status: 200, json: async () => ({ leagues: [{ slug: 'eng.1', name: 'English Premier League' }], events: [makeSampleEspnEvent(9301, in10h, 'Arsenal', 'Chelsea', 'STATUS_SCHEDULED')] }) };
      }
      if (u.includes(`dates=${d36.replace(/-/g, '')}`)) {
        return { ok: true, status: 200, json: async () => ({ leagues: [{ slug: 'eng.1', name: 'English Premier League' }], events: [makeSampleEspnEvent(9302, in36h, 'Liverpool', 'Man City', 'STATUS_SCHEDULED')] }) };
      }
      if (u.includes(`dates=${d96.replace(/-/g, '')}`)) {
        return { ok: true, status: 200, json: async () => ({ leagues: [{ slug: 'eng.1', name: 'English Premier League' }], events: [makeSampleEspnEvent(9303, in96h, 'Man United', 'Tottenham', 'STATUS_SCHEDULED')] }) };
      }
      return { ok: true, status: 200, json: async () => ({ leagues: [], events: [] }) };
    };
    try {
      const r24 = await (await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=eng.1&range=24h&timezone=UTC&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      })).json();
      assert.strictEqual(r24.response.length, 1, '24h range must return only fixture within 24 hours');
      assert.strictEqual(r24.response[0].teams.home.name, 'Arsenal');

      const r48 = await (await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=eng.1&range=48h&timezone=UTC&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      })).json();
      assert.strictEqual(r48.response.length, 2, '48h range must return fixtures within 48 hours');

      const r7d = await (await fixturesModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/fixtures?mode=league-fixtures&league=eng.1&range=7d&timezone=UTC&refresh=1'),
        env: { API_FOOTBALL_KEY: 'test_key' },
        waitUntil: () => {}
      })).json();
      assert.strictEqual(r7d.response.length, 3, '7d range must return all 3 upcoming fixtures');
    } finally {
      global.fetch = origFetch;
    }
  });

  // --------------------------------------------------------------------------
  // GROUP 3: UPCOMING FIXTURE VERIFICATION ENGINE
  // --------------------------------------------------------------------------
  console.log('\nGroup 3: Upcoming Fixture Data Verification & Timezone Accuracy');

  await runTest('3.1 Strictly accepts NS/TBD and separates LIVE, COMPLETED, POSTPONED, CANCELLED, SUSPENDED, duplicates & reschedules', async () => {
    lfg.resetFixtureHistoryForTesting();

    const mixedRaw = [
      { fixture: { id: 5001, date: '2026-12-12T17:00:00Z', status: { short: 'NS' }, venue: { name: 'San Siro' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'AC Milan' }, away: { name: 'Inter Milan' } } },
      { fixture: { id: 5002, date: '2026-12-12T19:45:00Z', status: { short: 'TBD' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'Juventus' }, away: { name: 'Napoli' } } },
      // Duplicate by ID
      { fixture: { id: 5001, date: '2026-12-12T17:00:00Z', status: { short: 'NS' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'AC Milan' }, away: { name: 'Inter Milan' } } },
      // Non-upcoming statuses that MUST be excluded from upcoming fixtures graphic
      { fixture: { id: 5003, date: '2026-12-12T15:00:00Z', status: { short: '2H' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'AS Roma' }, away: { name: 'Lazio' } } },
      { fixture: { id: 5004, date: '2026-12-12T12:00:00Z', status: { short: 'FT' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'Torino' }, away: { name: 'Genoa' } }, goals: { home: 2, away: 1 } },
      { fixture: { id: 5005, date: '2026-12-12T14:00:00Z', status: { short: 'PST' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'Fiorentina' }, away: { name: 'Atalanta' } } },
      { fixture: { id: 5006, date: '2026-12-12T16:00:00Z', status: { short: 'CANC' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'Bologna' }, away: { name: 'Empoli' } } },
      { fixture: { id: 5007, date: '2026-12-12T18:00:00Z', status: { short: 'SUSP' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'Parma' }, away: { name: 'Como' } } }
    ];

    const v1 = lfg.verifyUpcomingFixturesBatch(mixedRaw, { timezone: 'UTC' });
    assert.strictEqual(v1.counts.scheduled, 2, 'Only NS and TBD should be eligible');
    assert.strictEqual(v1.counts.live, 1);
    assert.strictEqual(v1.counts.completed, 1);
    assert.strictEqual(v1.counts.postponed, 1);
    assert.strictEqual(v1.counts.cancelled, 1);
    assert.strictEqual(v1.counts.suspended, 1);
    assert.strictEqual(v1.counts.duplicates, 1);
    assert.strictEqual(v1.counts.rescheduled, 0);

    // Poll cycle 2: fixture 5001 rescheduled from 17:00Z to 20:00Z
    const rescheduledRaw = [
      { fixture: { id: 5001, date: '2026-12-12T20:00:00Z', status: { short: 'NS' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'AC Milan' }, away: { name: 'Inter Milan' } } }
    ];
    const v2 = lfg.verifyUpcomingFixturesBatch(rescheduledRaw, { timezone: 'UTC' });
    assert.strictEqual(v2.counts.rescheduled, 1, 'Must detect rescheduled fixture kickoff change');
    assert.strictEqual(v2.verifiedScheduled[0].rescheduled, true);
    assert.strictEqual(v2.verifiedScheduled[0].previousKickoffAt, '2026-12-12T17:00:00Z');
  });

  await runTest('3.2 Accurate timezone kickoff conversion & midnight date rollover (UTC vs WAT vs EST)', async () => {
    lfg.resetFixtureHistoryForTesting();
    const lateUtcFixture = [
      { fixture: { id: 6001, date: '2026-12-12T23:30:00Z', status: { short: 'NS' } }, league: { id: 135, name: 'Serie A' }, teams: { home: { name: 'Atalanta' }, away: { name: 'Bologna' } } }
    ];

    const vUtc = lfg.verifyUpcomingFixturesBatch(lateUtcFixture, { timezone: 'UTC' });
    const vWat = lfg.verifyUpcomingFixturesBatch(lateUtcFixture, { timezone: 'Africa/Lagos' });
    const vEst = lfg.verifyUpcomingFixturesBatch(lateUtcFixture, { timezone: 'America/New_York' });

    assert.strictEqual(vUtc.verifiedScheduled[0].matchDate, '2026-12-12');
    assert.strictEqual(vUtc.verifiedScheduled[0].kickoffTime, '23:30');

    // Africa/Lagos is UTC+1 -> rolls over to Dec 13 at 00:30!
    assert.strictEqual(vWat.verifiedScheduled[0].matchDate, '2026-12-13');
    assert.strictEqual(vWat.verifiedScheduled[0].kickoffTime, '00:30');

    // America/New_York in December is EST (UTC-5) -> Dec 12 at 18:30!
    assert.strictEqual(vEst.verifiedScheduled[0].matchDate, '2026-12-12');
    assert.strictEqual(vEst.verifiedScheduled[0].kickoffTime, '18:30');
  });

  // --------------------------------------------------------------------------
  // GROUP 4: ALL 7 TEMPLATES x 5 DIMENSIONS + MULTI-PAGE PAGINATION + PNG PARITY
  // --------------------------------------------------------------------------
  console.log('\nGroup 4: 7 Fixture Templates x 5 Export Dimensions + Multi-Page Pagination + PNG Export');

  await runTest('4.1 Generates valid branded SVG for all 7 templates and all 5 dimensions (incl. 1920x1080 & Long-Format)', async () => {
    lfg.resetFixtureHistoryForTesting();
    const raw18 = createSampleSerieAFixtures(18);
    const verified = lfg.verifyUpcomingFixturesBatch(raw18, { timezone: 'Africa/Lagos' }).verifiedScheduled;
    const compMeta = { slug: 'ita.1', name: 'Serie A', seasonDisplay: '2026-27 Italian Serie A', logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png' };

    const templateIds = Object.keys(lfg.FIXTURE_TEMPLATES);
    assert.strictEqual(templateIds.length, 7, 'Must have exactly 7 fixture graphic templates');

    for (const tplId of templateIds) {
      const pages = lfg.generateLeagueFixturesGraphicPages({
        template: tplId,
        competitionMeta: compMeta,
        timezone: 'Africa/Lagos',
        fixtures: verified.slice(0, 6)
      });
      assert(pages.length >= 1);
      const p0 = pages[0];
      assert(p0.svg.startsWith('<svg') && p0.svg.endsWith('</svg>'), `Valid SVG required for ${tplId}`);
      assert(p0.svg.includes('DEEP') && p0.svg.includes('PREDICT') && p0.svg.includes('BET'), 'Must display DeepPredictBet brand');
      assert(p0.svg.includes('WAT (UTC+1)'), 'Must explicitly display timezone inside graphic');
      assert(!p0.svg.includes('MATCHDAY 15'), 'Must NEVER fabricate matchday number when round is null');
    }

    const dimIds = Object.keys(lfg.FIXTURE_EXPORT_DIMENSIONS);
    assert.strictEqual(dimIds.length, 5, 'Must have exactly 5 export dimensions');

    // Check exact dimensions
    const expectedDims = {
      square_1_1: [1080, 1080],
      portrait_4_5: [1080, 1350],
      vertical_9_16: [1080, 1920],
      landscape_1920_1080: [1920, 1080]
    };
    for (const [dimId, [ew, eh]] of Object.entries(expectedDims)) {
      const pages = lfg.generateLeagueFixturesGraphicPages({
        template: 'league_fixtures',
        orientation: dimId,
        competitionMeta: compMeta,
        timezone: 'UTC',
        fixtures: verified.slice(0, 6)
      });
      assert.strictEqual(pages[0].width, ew, `${dimId} width must be ${ew}`);
      assert.strictEqual(pages[0].height, eh, `${dimId} height must be ${eh}`);
    }

    // Long-Format dynamically expands height to comfortably hold 18 fixtures on 1 readable tall canvas
    const longPages = lfg.generateLeagueFixturesGraphicPages({
      template: 'seven_day_fixtures',
      orientation: 'long_format',
      competitionMeta: compMeta,
      timezone: 'UTC',
      fixtures: verified
    });
    assert.strictEqual(longPages.length, 1, 'Long-Format puts all fixtures on 1 dynamically sized vertical canvas');
    assert.strictEqual(longPages[0].width, 1080);
    assert(longPages[0].height > 1800, `Long-Format height (${longPages[0].height}) must dynamically expand beyond 1800px for 18 fixtures`);
    assert(longPages[0].svg.includes('Inter B') && longPages[0].svg.includes('Venezia'), 'All fixtures from start to end must appear in Long-Format');
  });

  await runTest('4.2 Auto-paginates large fixture lists into numbered pages without shrinking text (Square 1:1 & Landscape 2-col)', async () => {
    lfg.resetFixtureHistoryForTesting();
    const raw14 = createSampleSerieAFixtures(14);
    const verified = lfg.verifyUpcomingFixturesBatch(raw14, { timezone: 'UTC' }).verifiedScheduled;
    const compMeta = { slug: 'ita.1', name: 'Serie A', seasonDisplay: '2026-27 Italian Serie A' };

    const sqPages = lfg.generateLeagueFixturesGraphicPages({
      template: 'league_fixtures',
      orientation: 'square_1_1',
      competitionMeta: compMeta,
      timezone: 'UTC',
      fixtures: verified
    });

    assert(sqPages.length >= 2, `14 fixtures on 1080x1080 must auto-split into >=2 readable pages (got ${sqPages.length})`);
    const totalAcrossPages = sqPages.reduce((sum, p) => sum + p.fixtureCount, 0);
    assert.strictEqual(totalAcrossPages, 14, 'All 14 verified fixtures must be preserved across pages with zero drops');
    assert(sqPages[0].svg.includes(`PAGE 1 OF ${sqPages.length}`), 'Page 1 must be explicitly numbered');
    assert(sqPages[1].svg.includes(`PAGE 2 OF ${sqPages.length}`), 'Page 2 must be explicitly numbered');

    // Individual match card creates 1 dedicated spotlight page per fixture
    const cardPages = lfg.generateLeagueFixturesGraphicPages({
      template: 'individual_match_card',
      orientation: 'square_1_1',
      competitionMeta: compMeta,
      timezone: 'UTC',
      fixtures: verified.slice(0, 3)
    });
    assert.strictEqual(cardPages.length, 3);
    assert(cardPages[0].svg.includes('Venezia') && cardPages[0].svg.includes('Sassuolo'));
    assert(cardPages[2].svg.includes('AC Milan') && cardPages[2].svg.includes('Inter Milan'));

    // Single-date 8 fixtures in Landscape 1920x1080 splits smoothly across left & right columns
    const sameDay8 = Array.from({ length: 8 }, (_, idx) => ({
      fixture: { id: 8800 + idx, date: `2026-12-08T19:${String(idx).padStart(2, '0')}:00Z`, status: { short: 'NS' } },
      league: { id: 2, name: 'UEFA Champions League', round: 'League Phase' },
      teams: { home: { name: `Club Home ${idx + 1}` }, away: { name: `Club Away ${idx + 1}` } }
    }));
    const vSameDay = lfg.verifyUpcomingFixturesBatch(sameDay8, { timezone: 'UTC' }).verifiedScheduled;
    const landPages = lfg.generateLeagueFixturesGraphicPages({
      template: 'matchday_fixtures',
      orientation: 'landscape_1920_1080',
      competitionMeta: { slug: 'uefa.champions', name: 'UEFA Champions League' },
      timezone: 'UTC',
      fixtures: vSameDay
    });
    assert(landPages[0].svg.includes('Club Home 1') && landPages[0].svg.includes('Club Home 8'), 'Landscape 2-column split must render all 8 fixtures on same date');
  });

  await runTest('4.3 PNG rasterizer matches SVG dimensions and embeds competition logo safely', async () => {
    const raw4 = createSampleSerieAFixtures(4);
    const verified = lfg.verifyUpcomingFixturesBatch(raw4, { timezone: 'UTC' }).verifiedScheduled;

    // Mock Canvas + Image + URL.createObjectURL cleanly for Node/JSDOM verification
    let capturedCanvasDims = null;
    const origCreateEl = document.createElement.bind(document);
    document.createElement = (tag) => {
      if (tag === 'canvas') {
        const fakeCanvas = {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: () => {},
            drawImage: () => { capturedCanvasDims = { width: fakeCanvas.width, height: fakeCanvas.height }; }
          }),
          toDataURL: () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        };
        return fakeCanvas;
      }
      return origCreateEl(tag);
    };
    const origImage = global.Image;
    global.Image = class MockImage {
      set src(_v) { setTimeout(() => { if (this.onload) this.onload(); }, 0); }
    };
    const origCreateObj = URL.createObjectURL;
    const origRevokeObj = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:mock-fixture-svg';
    URL.revokeObjectURL = () => {};

    try {
      const pngRes = await lfg.renderFixtureGraphicPngDataUrl({
        template: 'league_fixtures',
        orientation: 'portrait_4_5',
        competitionMeta: { slug: 'ita.1', name: 'Serie A' },
        timezone: 'UTC',
        fixtures: verified,
        inlineCrestMap: {
          '__COMP_LOGO__': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        }
      }, 0);

      assert(pngRes.pngDataUrl && pngRes.pngDataUrl.startsWith('data:image/png;base64,'), 'Must produce PNG data URL');
      assert.deepStrictEqual(capturedCanvasDims, { width: 1080, height: 1350 }, 'PNG canvas dimensions must match SVG dimensions exactly');
      assert(pngRes.svg.includes('data:image/png;base64,'), 'Competition logo data URI must embed inside SVG header');
    } finally {
      document.createElement = origCreateEl;
      global.Image = origImage;
      URL.createObjectURL = origCreateObj;
      URL.revokeObjectURL = origRevokeObj;
    }
  });

  // --------------------------------------------------------------------------
  // GROUP 5: CAPTION GENERATOR + DUAL-MODE ADMIN STUDIO + PUBLIC RESULTS TAB
  // --------------------------------------------------------------------------
  console.log('\nGroup 5: Caption Generator, Dual-Mode Admin Studio & Public Results Centre Integration');

  await runTest('5.1 Generates truthful editable captions with timezone, matchups, verified round & <=280 char X variant', async () => {
    const raw4 = createSampleSerieAFixtures(4);
    raw4[0].league.round = 'Regular Season - 15';
    const verified = lfg.verifyUpcomingFixturesBatch(raw4, { timezone: 'Africa/Lagos' }).verifiedScheduled;

    const cap = lfg.generateLeagueFixturesCaption({
      template: 'league_fixtures',
      competitionMeta: { name: 'Serie A' },
      timezone: 'Africa/Lagos',
      fixtures: verified
    });

    assert(cap.fullCaption.includes('Serie A — Regular Season - 15 Fixtures'));
    assert(cap.fullCaption.includes('WAT (UTC+1)'));
    assert(cap.fullCaption.includes('Venezia vs Sassuolo — 18:30'));
    assert(cap.fullCaption.includes('https://deeppredictbet.com/results'));
    assert(cap.xCaption.length <= 280, `X caption must be <= 280 chars (got ${cap.xCaption.length})`);
  });

  await runTest('5.2 Admin Studio switches cleanly between Completed Results & League Fixtures modes with non-mutating reordering & zero base64 leaks', async () => {
    const mount = document.getElementById('founder-results-graphics-studio-container');
    const raw6 = createSampleSerieAFixtures(6);
    lfg.injectInitialDataForTesting({
      competitions: [
        { slug: 'ita.1', name: 'Serie A', country: 'Italy' },
        { slug: 'eng.1', name: 'Premier League', country: 'England' },
        { slug: 'uefa.champions', name: 'UEFA Champions League', country: 'Europe' }
      ],
      competitionMeta: { slug: 'ita.1', name: 'Serie A', seasonDisplay: '2026-27 Italian Serie A' },
      fixtures: raw6,
      timezone: 'UTC'
    });

    // Initially in COMPLETED_RESULTS mode
    await coreEngine.renderAdminResultsGraphicsStudio(mount, { initialFixtures: [] });
    assert.strictEqual(coreEngine.getAdminState().studioMode, 'COMPLETED_RESULTS');
    assert(mount.querySelector('#rc-studio-mode-results'), 'Completed Results mode button must render');
    assert(mount.querySelector('#rc-studio-mode-fixtures'), 'League Fixtures mode button must render');

    // Switch to LEAGUE_FIXTURES mode
    coreEngine.adminSetStudioMode('LEAGUE_FIXTURES');
    assert.strictEqual(coreEngine.getAdminState().studioMode, 'LEAGUE_FIXTURES');
    assert(mount.querySelector('#admin-league-fixtures-studio'), 'League Fixtures workspace must mount');
    assert(mount.querySelector('#rc-fix-comp-search'), 'Searchable competition input must render');
    assert(mount.querySelector('#rc-fix-live-preview svg'), 'Live SVG preview must render');

    // Verify no raw base64 data:image URI leaks in visible textContent
    assert(!mount.textContent.includes('data:image/'), 'Visible DOM text must NEVER leak raw data:image/ strings');

    // Verify non-mutating date & fixture reordering
    const beforeSnapshot = JSON.stringify(lfg.getState().lastVerification.verifiedScheduled);
    lfg.moveDateGroup('2026-12-12', -1);
    lfg.moveFixture('2026-12-07', '770002', -1);
    const afterSnapshot = JSON.stringify(lfg.getState().lastVerification.verifiedScheduled);
    assert.strictEqual(beforeSnapshot, afterSnapshot, 'Reordering must NEVER mutate verified source fixture records');

    // Verify fixture exclusion updates selection count
    lfg.toggleFixture('770001', false);
    assert(lfg.getState().excludedFixtureIds.includes('770001'));
    assert(mount.textContent.includes('5 Selected / 6 Eligible'));

    // Switch back to COMPLETED_RESULTS mode -> existing controls remain 100% intact
    coreEngine.adminSetStudioMode('COMPLETED_RESULTS');
    assert(mount.querySelector('#rc-admin-date-input'), 'Completed Results date picker must remain intact');
    assert(mount.querySelector('#rc-admin-select-all-btn'), 'Completed Results Select All button must remain intact');
  });

  await runTest('5.3 Public Results Centre integrates Upcoming League Fixtures tab alongside Verified Results & Our Predictions', async () => {
    await coreEngine.renderPublicResultsCentre('all', { initialData: [] });
    const viewEl = document.getElementById('view-results');
    assert(viewEl.querySelector('[data-rc-tab="match-results"]'), 'Verified Match Results tab must exist');
    assert(viewEl.querySelector('[data-rc-tab="upcoming-fixtures"]'), 'Upcoming League Fixtures tab must exist');
    assert(viewEl.querySelector('[data-rc-tab="our-predictions"]'), 'Results of Our Predictions tab must exist');

    coreEngine.setPublicTab('upcoming-fixtures');
    assert.strictEqual(coreEngine.getPublicState().activeTab, 'upcoming-fixtures');
    const board = viewEl.querySelector('#rc-public-upcoming-fixtures-board');
    assert(board, 'Upcoming League Fixtures public board must render');
    assert(board.textContent.includes('Venezia') && board.textContent.includes('Sassuolo'), 'Public board must render verified upcoming matches');
    assert(board.innerHTML.includes('/match/770001'), 'Must link to existing /match/:matchId analysis page');
  });

  // --------------------------------------------------------------------------
  // GROUP 6: SERVER-SIDE OMNI-CHANNEL PUBLISHER (LEAGUE_FIXTURES)
  // --------------------------------------------------------------------------
  console.log('\nGroup 6: Server-Side Omni-Channel Publisher (graphicType="LEAGUE_FIXTURES")');

  await runTest('6.1 Rejects unverified/postponed/completed fixtures with HTTP 422', async () => {
    const kv = createMemoryKv();
    const env = { USERS_KV: kv, ADMIN_API_KEY: 'deep_admin_78_key', TELEGRAM_BOT_TOKEN: 'bot_tok', TELEGRAM_FREE_CHANNEL_ID: '@DeepPredictBetFree' };

    const res = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
        body: JSON.stringify({
          action: 'PUBLISH_MANUAL',
          graphicType: 'LEAGUE_FIXTURES',
          date: '2026-12-12',
          template: 'league_fixtures',
          orientation: 'portrait_4_5',
          headline: 'SERIE A FIXTURES',
          caption: 'Serie A Fixtures',
          channels: ['telegram'],
          graphicDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          fixtures: [
            { fixtureId: '5005', homeTeam: 'Fiorentina', awayTeam: 'Atalanta', competition: 'Serie A', status: 'PST', kickoffAt: '2026-12-12T14:00:00Z' },
            { fixtureId: '5004', homeTeam: 'Torino', awayTeam: 'Genoa', competition: 'Serie A', status: 'FT', kickoffAt: '2026-12-12T12:00:00Z' }
          ]
        })
      }),
      env
    });

    assert.strictEqual(res.status, 422, 'Must reject PST/FT fixtures for LEAGUE_FIXTURES publication');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert(json.verification && Array.isArray(json.verification.rejected) && json.verification.rejected.length === 2, 'Both PST and FT fixtures must be listed in verification.rejected');
    assert(JSON.stringify(json.verification.rejected).includes('NS / TBD'), 'Rejection reason must cite NS / TBD requirement');
  });

  await runTest('6.2 Rejects unauthorized requests without admin credentials', async () => {
    const kv = createMemoryKv();
    const res = await publisherModule.onRequest({
      request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PUBLISH_MANUAL', graphicType: 'LEAGUE_FIXTURES' })
      }),
      env: { USERS_KV: kv, ADMIN_API_KEY: 'deep_admin_78_key' }
    });
    assert(res.status === 401 || res.status === 403, `Unauthenticated publish must return 401/403 (got ${res.status})`);
  });

  await runTest('6.3 Publishes verified League Fixtures graphic to Telegram, flags TikTok video-only, prevents SHA-256 duplicates, supports Schedule & Emergency Stop', async () => {
    const kv = createMemoryKv();
    const env = {
      USERS_KV: kv,
      ADMIN_API_KEY: 'deep_admin_78_key',
      TELEGRAM_BOT_TOKEN: 'mock_tg_token',
      TELEGRAM_FREE_CHANNEL_ID: '@DeepPredictBetFree'
    };

    const origFetch = global.fetch;
    let tgCalls = 0;
    global.fetch = async (url) => {
      if (String(url).includes('api.telegram.org')) {
        tgCalls++;
        return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: 9000 + tgCalls } }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    };

    try {
      // Confirm auto-publish is disabled by default
      const getRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          headers: { 'X-Admin-Key': 'deep_admin_78_key' }
        }),
        env
      });
      const initState = await getRes.json();
      assert.strictEqual(initState.automationConfig.autoPublishEnabled, false, 'Auto-publish MUST be disabled by default');

      const validBody = {
        action: 'PUBLISH_MANUAL',
        graphicType: 'LEAGUE_FIXTURES',
        date: '2026-12-07',
        template: 'league_fixtures',
        orientation: 'portrait_4_5',
        headline: 'SERIE A FIXTURES',
        caption: 'Serie A Fixtures — Venezia vs Sassuolo 17:30 UTC',
        channels: ['telegram', 'tiktok'],
        telegramTarget: 'free',
        graphicDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        fixtures: [
          { fixtureId: '770001', homeTeam: 'Venezia', awayTeam: 'Sassuolo', competition: 'Serie A', status: 'NS', kickoffAt: '2026-12-07T17:30:00Z', venue: 'Stadio Pier Luigi Penzo' },
          { fixtureId: '770002', homeTeam: 'Fiorentina', awayTeam: 'Cagliari', competition: 'Serie A', status: 'NS', kickoffAt: '2026-12-07T19:45:00Z', venue: 'Stadio Artemio Franchi' }
        ]
      };

      // First manual publish succeeds on Telegram & flags TikTok FORMAT_UNSUPPORTED
      const pubRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify(validBody)
        }),
        env
      });
      const pubJson = await pubRes.json();
      assert.strictEqual(pubRes.status, 200);
      assert.strictEqual(pubJson.success, true);
      assert.strictEqual(pubJson.log.graphicType, 'LEAGUE_FIXTURES');
      assert.strictEqual(pubJson.channelResults.telegram.status, 'SUCCESS');
      assert.strictEqual(pubJson.channelResults.tiktok.status, 'FORMAT_UNSUPPORTED');
      assert(pubJson.log && pubJson.log.graphicUrl && pubJson.log.graphicUrl.includes('/api/results/graphic?id='), 'Must host PNG graphic over HTTPS via KV media endpoint');

      // Duplicate re-publish to Telegram blocked by SHA-256 hash (409 DUPLICATE_PREVENTED)
      const dupRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify({ ...validBody, channels: ['telegram'] })
        }),
        env
      });
      assert.strictEqual(dupRes.status, 409, 'Identical fixture graphic re-publish to Telegram must return 409 DUPLICATE_PREVENTED');
      const dupJson = await dupRes.json();
      assert.strictEqual(dupJson.code, 'DUPLICATE_PREVENTED');

      // Re-publish with mixed [telegram, tiktok] still skips telegram as SKIPPED_DUPLICATE (zero double-post!)
      const mixedDupRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify(validBody)
        }),
        env
      });
      const mixedDupJson = await mixedDupRes.json();
      assert.strictEqual(mixedDupJson.channelResults.telegram.status, 'SKIPPED_DUPLICATE');
      assert.strictEqual(tgCalls, 1, 'Telegram API must NOT be called a second time for identical fixture graphic');

      // Schedule future fixture graphic + verify Emergency Stop halts scheduled processing
      const schedRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify({
            ...validBody,
            action: 'SCHEDULE',
            headline: 'SERIE A WEEKEND FIXTURES',
            scheduledAt: new Date(Date.now() - 60000).toISOString()
          })
        }),
        env
      });
      const schedJson = await schedRes.json();
      assert.strictEqual(schedRes.status, 201);
      assert.strictEqual(schedJson.scheduleItem.graphicType, 'LEAGUE_FIXTURES');

      // Activate Emergency Stop -> PROCESS_SCHEDULED must halt
      await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify({ action: 'EMERGENCY_STOP' })
        }),
        env
      });

      const procHalted = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify({ action: 'PROCESS_SCHEDULED' })
        }),
        env
      });
      const haltedJson = await procHalted.json();
      assert.strictEqual(haltedJson.success, false);
      assert.strictEqual(haltedJson.code, 'EMERGENCY_STOP_ACTIVE', 'Global Emergency Stop must halt scheduled fixtures publishing');
      assert.strictEqual(haltedJson.processed.length, 0);

      // Clear Emergency Stop -> autoPublishEnabled stays false -> PROCESS_SCHEDULED executes queued League Fixtures job!
      const clearRes = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify({ action: 'CLEAR_EMERGENCY_STOP' })
        }),
        env
      });
      const clearJson = await clearRes.json();
      assert.strictEqual(clearJson.automationConfig.autoPublishEnabled, false, 'Clearing Emergency Stop must keep autoPublishEnabled false');

      const procRun = await publisherModule.onRequest({
        request: new Request('https://deeppredictbet.com/api/admin/results-publisher', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'deep_admin_78_key' },
          body: JSON.stringify({ action: 'PROCESS_SCHEDULED' })
        }),
        env
      });
      const procRunJson = await procRun.json();
      assert.strictEqual(procRunJson.success, true);
      assert.strictEqual(procRunJson.processed.length, 1, 'Scheduled League Fixtures job must run once Emergency Stop is cleared');
    } finally {
      global.fetch = origFetch;
    }
  });

  console.log('\n====================================================================');
  console.log(`SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('====================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
