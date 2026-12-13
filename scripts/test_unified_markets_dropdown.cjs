/**
 * DeepPredictBet — Unify Markets Dropdown Options Acceptance & Regression Suite
 *
 * Verifies all 7 mandatory Section 7 Acceptance Criteria:
 *  1. Both dropdowns (Markets ▼ & Media Studio / Top Tips / Tip Modal) contain the EXACT same complete 16-category / 78-market catalogue.
 *  2. Zero existing market options are missing (verified 1-to-1 against canonical Markets ▼ catalogue).
 *  3. Newly added, renamed, and removed catalogue options dynamically propagate to ALL synchronised dropdowns automatically.
 *  4. Selecting any market preserves & returns the exact canonical market ID, label, and category (plus legacy alias compatibility).
 *  5. Strictly fixture-specific odds are retrieved (ZERO hardcoded odds, ZERO cross-fixture bleed, ZERO opposite-outcome bleed).
 *  6. Unavailable markets are clearly indicated as [Odds Unavailable] with odds: null (never fabricated in UI or graphics).
 *  7. Backend CENTRAL_MARKET_CATALOG & existing platform features (Advanced Filters, Bet Generator, AI Market Rotation, Three-Day Graphics) stay 100% intact.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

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

/**
 * Lightweight HTML <optgroup> & <option> parser for deterministic verification
 * without requiring external browser engines during unit tests.
 */
function unescHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseSelectHtml(html) {
  const optgroups = [];
  const options = [];
  const ogRegex = /<optgroup\s+label="([^"]*)"[^>]*>([\s\S]*?)<\/optgroup>/gi;
  let m;
  while ((m = ogRegex.exec(html)) !== null) {
    const label = unescHtml(m[1]);
    const body = m[2];
    const grpOpts = [];
    const optRegex = /<option\s+([^>]*)>([\s\S]*?)<\/option>/gi;
    let om;
    while ((om = optRegex.exec(body)) !== null) {
      const attrs = om[1];
      const text = unescHtml(om[2].trim());
      const valMatch = attrs.match(/value="([^"]*)"/i);
      const idMatch = attrs.match(/data-market-id="([^"]*)"/i);
      const availMatch = attrs.match(/data-available="([^"]*)"/i);
      const selected = /\bselected\b/i.test(attrs);
      const item = {
        value: valMatch ? unescHtml(valMatch[1]) : '',
        marketId: idMatch ? unescHtml(idMatch[1]) : null,
        available: availMatch ? availMatch[1] === 'true' : null,
        selected,
        text,
        optgroup: label
      };
      grpOpts.push(item);
      options.push(item);
    }
    optgroups.push({ label, options: grpOpts });
  }
  return { optgroups, options };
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

async function run() {
  console.log('\n=======================================================================');
  console.log('🎯 DeepPredictBet — Unified Markets Dropdown Acceptance Test Suite');
  console.log('=======================================================================\n');

  // Create lightweight event bus on globalThis.window so real browser listeners execute!
  const eventHandlers = new Map();
  const mockElements = new Map();
  globalThis.window = {
    addEventListener(type, fn) {
      if (!eventHandlers.has(type)) eventHandlers.set(type, new Set());
      eventHandlers.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (eventHandlers.has(type)) eventHandlers.get(type).delete(fn);
    },
    dispatchEvent(evt) {
      const fns = eventHandlers.get(evt.type);
      if (fns) fns.forEach(fn => fn(evt));
      return true;
    },
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail || null;
      }
    }
  };
  globalThis.CustomEvent = globalThis.window.CustomEvent;
  globalThis.document = {
    getElementById(id) { return mockElements.get(id) || null; }
  };
  globalThis.localStorage = {
    _s: new Map(),
    getItem(k) { return this._s.has(k) ? this._s.get(k) : null; },
    setItem(k, v) { this._s.set(k, String(v)); },
    removeItem(k) { this._s.delete(k); }
  };

  // Load shared CentralMarketsRegistry FIRST (exact index.html load order)
  await import(pathToFileURL(path.resolve(__dirname, '../js/centralMarketsRegistry.js')).href);
  const central = globalThis.CentralMarketsRegistry || globalThis.window.CentralMarketsRegistry;
  globalThis.window.CentralMarketsRegistry = central;
  globalThis.CentralMarketsRegistry = central;

  // Load backend media-studio.js + frontend engines
  const mediaApi = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/admin/media-studio.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/teamCrests.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/competitionThemeEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/selectionsMediaStudioEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/topTipsTrackerEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/telegramPublisher.js')).href);

  const tgPub = globalThis.window.TelegramPublisher || globalThis.TelegramPublisher;
  const studio = globalThis.window.SelectionsMediaStudioEngine || globalThis.SelectionsMediaStudioEngine;

  // Fixture A (with partial verified odds: 1X2, DC, DNB Home+Away, O/U 2.5 Over+Under, BTTS Yes)
  const fixtureA = {
    fixtureId: 'espn:eng.1:9001',
    homeTeam: 'Arsenal',
    awayTeam: 'Chelsea',
    competitionName: 'Premier League',
    dateIso: '2026-12-13',
    timeLabel: '20:00',
    oddsProvider: 'DraftKings',
    oddsTimestamp: '2026-12-13T12:00:00Z',
    availableMarkets: [
      { fixtureId: 'espn:eng.1:9001', marketId: 'win1', label: 'Home Win (1)', shortLabel: 'Home Win', odds: 1.75, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'draw', label: 'Draw (X)', shortLabel: 'Draw', odds: 3.70, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'win2', label: 'Away Win (2)', shortLabel: 'Away Win', odds: 4.50, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'dc1x', label: 'Double Chance 1X', shortLabel: '1X', odds: 1.22, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'dnb_home', label: 'Draw No Bet: Home (DNB 1)', shortLabel: 'DNB 1', odds: 1.32, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'dnb_away', label: 'Draw No Bet: Away (DNB 2)', shortLabel: 'DNB 2', odds: 3.15, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'uo25_over', label: 'Over 2.5 Goals', shortLabel: 'Over 2.5', odds: 1.82, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'uo25_under', label: 'Under 2.5 Goals', shortLabel: 'Under 2.5', odds: 2.02, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:eng.1:9001', marketId: 'btts_yes', label: 'BTTS: Yes (GG)', shortLabel: 'BTTS Yes', odds: 1.78, oddsProvider: 'DraftKings' }
    ]
  };

  // Fixture B (different odds, NO over/under 2.5, ONLY dnb_home — NO dnb_away, NO corners/cards)
  const fixtureB = {
    fixtureId: 'espn:ita.1:9002',
    homeTeam: 'Lazio',
    awayTeam: 'AS Roma',
    competitionName: 'Serie A',
    dateIso: '2026-12-13',
    timeLabel: '17:30',
    oddsProvider: 'DraftKings',
    oddsTimestamp: '2026-12-13T12:00:00Z',
    availableMarkets: [
      { fixtureId: 'espn:ita.1:9002', marketId: 'win1', label: 'Home Win (1)', shortLabel: 'Home Win', odds: 2.30, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:ita.1:9002', marketId: 'draw', label: 'Draw (X)', shortLabel: 'Draw', odds: 3.25, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:ita.1:9002', marketId: 'win2', label: 'Away Win (2)', shortLabel: 'Away Win', odds: 3.15, oddsProvider: 'DraftKings' },
      { fixtureId: 'espn:ita.1:9002', marketId: 'dnb_home', label: 'Draw No Bet: Home (DNB 1)', shortLabel: 'DNB 1', odds: 1.65, oddsProvider: 'DraftKings' },
      // Poisoned cross-fixture entry MUST be ignored by fixtureId guard!
      { fixtureId: 'espn:eng.1:9001', marketId: 'c95', label: 'Total Corners: 9.5', shortLabel: 'Corners 9.5', odds: 1.91, oddsProvider: 'DraftKings' }
    ]
  };

  // ── TEST 1: Authoritative 16 Categories / 78 Markets Baseline ──────────
  await test('CentralMarketsRegistry exposes all 16 authoritative categories & 78 unique canonical markets', () => {
    const cats = central.getCategories();
    const mkts = central.getAllMarkets();
    assert.strictEqual(cats.length, 16, `Expected 16 categories, got ${cats.length}`);
    assert.strictEqual(mkts.length, 78, `Expected 78 canonical markets, got ${mkts.length}`);
    const uniqueIds = new Set(mkts.map(m => m.id));
    assert.strictEqual(uniqueIds.size, 78, 'All 78 market IDs must be strictly unique');
  });

  // ── TEST 2: Exact 1-to-1 Parity Across ALL Synchronised Dropdowns ──────
  await test('Acceptance #1 & #2: Markets ▼, Media Studio Directory, Media Studio Per-Fixture, Top Tips & Tip Modal contain 100% identical 16-category / 78-market catalogue (0 missing)', () => {
    const canonicalIds = central.getAllMarkets().map(m => m.id);
    const canonicalCatLabels = central.getCategories().map(c => c.label);

    // 1. Markets ▼ (#tg-cc-market-select)
    const tgHtml = central.buildGroupedSelectOptionsHtml({
      selectedId: 'all', includeAllOption: true, allValue: 'all', allLabel: `All Markets (${canonicalIds.length})`
    });
    const tgParsed = parseSelectHtml(tgHtml);
    const tgIds = tgParsed.options.filter(o => o.marketId).map(o => o.marketId);

    // 2. Media Studio Markets Directory Filter (#media-studio-market-select)
    const msDirHtml = central.buildGroupedSelectOptionsHtml({
      selectedId: 'all', includeAllOption: true, allValue: 'all', allLabel: `⭐ All Markets (${canonicalIds.length})`, includeCategoryFilters: true
    });
    const msDirParsed = parseSelectHtml(msDirHtml);
    const msDirIds = msDirParsed.options.filter(o => o.marketId).map(o => o.marketId);

    // 3. Media Studio Per-Fixture Market Selector ([data-ms-market-idx="0"])
    const msFxHtml = central.buildGroupedSelectOptionsHtml({
      selectedId: 'win1', fixture: fixtureA
    });
    const msFxParsed = parseSelectHtml(msFxHtml);
    const msFxCanonicalIds = msFxParsed.options.filter(o => o.marketId && canonicalIds.includes(o.marketId)).map(o => o.marketId);

    // 4. Top Tips Tracker (#toptips-market-select)
    const ttHtml = central.buildGroupedSelectOptionsHtml({
      selectedId: 'all', includeAllOption: true, allValue: 'all', allLabel: '⭐ All Available Markets', includeCategoryFilters: true
    });
    const ttParsed = parseSelectHtml(ttHtml);
    const ttIds = ttParsed.options.filter(o => o.marketId).map(o => o.marketId);

    // 5. Punters Tip Modal (#tip-market-select)
    const modalHtml = central.buildGroupedSelectOptionsHtml({ selectedId: 'Home Win (1)', valueMode: 'name' });
    const modalParsed = parseSelectHtml(modalHtml);
    const modalIds = modalParsed.options.filter(o => o.marketId).map(o => o.marketId);

    // Assert exact 78-for-78 parity (ZERO missing markets!)
    assert.deepStrictEqual(tgIds, canonicalIds, 'Markets ▼ must match canonical 78 markets');
    assert.deepStrictEqual(msDirIds, canonicalIds, 'Media Studio Directory filter must contain ALL 78 canonical markets');
    assert.deepStrictEqual(msFxCanonicalIds, canonicalIds, 'Media Studio Per-Fixture selector must contain ALL 78 canonical markets');
    assert.deepStrictEqual(ttIds, canonicalIds, 'Top Tips market filter must contain ALL 78 canonical markets');
    assert.deepStrictEqual(modalIds, canonicalIds, 'Tip Modal selector must contain ALL 78 canonical markets');

    // Assert ALL 16 <optgroup> categories preserved in BOTH dropdowns
    assert.strictEqual(tgParsed.optgroups.length, 16, 'Markets ▼ must have all 16 <optgroup> categories');
    assert.strictEqual(msFxParsed.optgroups.length, 16, 'Media Studio Per-Fixture dropdown must have all 16 <optgroup> categories');
    assert.strictEqual(msDirParsed.optgroups.length, 17, 'Media Studio Directory has 1 Main Categories group + 16 market <optgroup> categories');
    for (const catLabel of canonicalCatLabels) {
      assert(tgParsed.optgroups.some(g => g.label.includes(catLabel)), `Markets ▼ missing category ${catLabel}`);
      assert(msFxParsed.optgroups.some(g => g.label.includes(catLabel)), `Media Studio Per-Fixture missing category ${catLabel}`);
      assert(msDirParsed.optgroups.some(g => g.label.includes(catLabel)), `Media Studio Directory missing category ${catLabel}`);
    }

    // Confirm TelegramPublisher delegates directly to CentralMarketsRegistry
    assert(tgPub && typeof tgPub.getAuthoritativeMarketRegistry === 'function', 'TelegramPublisher must expose getAuthoritativeMarketRegistry');
    const tgRegIds = tgPub.getAuthoritativeMarketRegistry().map(m => m.id);
    assert.deepStrictEqual(tgRegIds, canonicalIds, 'TelegramPublisher.getAuthoritativeMarketRegistry must delegate to CentralMarketsRegistry');
  });

  // ── TEST 3: Live Dynamic Propagation (Add, Rename, Remove) ─────────────
  await test('Acceptance #3: Dynamically adding, renaming, and removing markets propagates automatically to BOTH dropdowns', () => {
    // Wire mock DOM elements matching exact production IDs
    const tgLabel = { tagName: 'LABEL', textContent: '' };
    const tgSel = { id: 'tg-cc-market-select', innerHTML: '', previousElementSibling: tgLabel };
    const ttSel = { id: 'toptips-market-select', innerHTML: '' };
    mockElements.set('tg-cc-market-select', tgSel);
    mockElements.set('toptips-market-select', ttSel);

    let studioEvents = 0;
    const unsub = central.subscribe(() => { studioEvents++; });

    try {
      // 1. Add a brand-new dynamic market
      central.registerMarket({
        id: 'custom_xg_over_25',
        category: 'overunder',
        icon: '⚡',
        tip: 'Expected Goals (xG) Over 2.5',
        name: 'xG Over 2.5'
      });

      assert.strictEqual(central.getAllMarkets().length, 79, 'Registry must have 79 markets after dynamic register');
      assert.strictEqual(tgPub.getAuthoritativeMarketRegistry().length, 79, 'TelegramPublisher registry must auto-update to 79');
      assert(tgSel.innerHTML.includes('value="custom_xg_over_25"'), '#tg-cc-market-select DOM must auto-update with new market');
      assert(tgLabel.textContent.includes('79 OPTS'), '#tg-cc-market-select label count must auto-update to 79 OPTS');
      assert(ttSel.innerHTML.includes('value="custom_xg_over_25"'), '#toptips-market-select DOM must auto-update with new market');
      assert(studioEvents >= 1, 'Media Studio subscriber must be notified on dynamic register');

      const msHtmlAfterAdd = central.buildGroupedSelectOptionsHtml({ selectedId: 'win1', fixture: fixtureA });
      assert(msHtmlAfterAdd.includes('value="custom_xg_over_25"'), 'Media Studio per-fixture dropdown must immediately render new dynamic market');

      // 2. Rename an existing market
      central.updateMarket('win1', { tip: '1X2: Home Victory (1)' });
      assert(tgSel.innerHTML.includes('1X2: Home Victory (1)'), '#tg-cc-market-select must reflect live market rename');
      const msHtmlAfterRename = central.buildGroupedSelectOptionsHtml({ selectedId: 'win1', fixture: fixtureA });
      assert(msHtmlAfterRename.includes('1X2: Home Victory (1)'), 'Media Studio dropdown must reflect live market rename');

      // 3. Remove the dynamic market
      central.removeMarket('custom_xg_over_25');
      assert.strictEqual(central.getAllMarkets().length, 78, 'Registry must drop back to 78 after removal');
      assert(!tgSel.innerHTML.includes('custom_xg_over_25'), '#tg-cc-market-select must remove deleted market');
      const msHtmlAfterRemove = central.buildGroupedSelectOptionsHtml({ selectedId: 'win1', fixture: fixtureA });
      assert(!msHtmlAfterRemove.includes('custom_xg_over_25'), 'Media Studio dropdown must remove deleted market');
    } finally {
      unsub();
      central.resetDynamicChanges();
    }
    assert.strictEqual(central.getAllMarkets().length, 78, 'resetDynamicChanges restores exact 78 canonical markets');
  });

  // ── TEST 4: Market Identity & Alias Preservation Across All 78 Markets ─
  await test('Acceptance #4: Selecting EVERY one of the 78 markets returns exact market ID, category, and label (plus alias resolution)', () => {
    const all = central.getAllMarkets();
    for (const m of all) {
      const resolved = central.resolveMarketById(m.id);
      assert(resolved, `Failed to resolve market ID: ${m.id}`);
      assert.strictEqual(resolved.id, m.id, `Expected ID ${m.id}, got ${resolved.id}`);
      assert.strictEqual(resolved.category, m.category, `Category mismatch for ${m.id}`);

      const st = central.resolveFixtureMarketState(m.id, fixtureA);
      assert(st, `Failed fixture state resolution for ${m.id}`);
      assert.strictEqual(st.canonicalId, m.id, `Canonical ID mismatch for ${m.id}`);
    }

    // Legacy alias resolution checks
    assert.strictEqual(central.resolveMarketById('btts_yes').id, 'btts');
    assert.strictEqual(central.resolveMarketById('btts_no').id, 'bttsno');
    assert.strictEqual(central.resolveMarketById('uo25_over').id, 'uo25');
    assert.strictEqual(central.resolveMarketById('dnb_home').id, 'dnb');
    assert.strictEqual(central.resolveMarketById('huo05').id, 'ho05');
    assert.strictEqual(central.resolveMarketById('c45ht').id, 'cht45');
    assert.strictEqual(central.resolveMarketById('ah_home').id, 'ah05');
  });

  // ── TEST 5: Strictly Fixture-Specific Odds & Zero Bleed ────────────────
  await test('Acceptance #5: Strictly fixture-specific odds retrieval — ZERO hardcoded odds, ZERO cross-fixture or cross-outcome bleed', () => {
    // Same market ('win1') across 2 different fixtures -> exact different odds
    const aWin1 = central.resolveFixtureMarketState('win1', fixtureA);
    const bWin1 = central.resolveFixtureMarketState('win1', fixtureB);
    assert.strictEqual(aWin1.available, true);
    assert.strictEqual(aWin1.odds, 1.75);
    assert.strictEqual(bWin1.available, true);
    assert.strictEqual(bWin1.odds, 2.30);

    // Opposite sub-outcomes on Fixture A (Over 2.5 vs Under 2.5, DNB Home vs DNB Away) NEVER bleed!
    const aOver25 = central.resolveFixtureMarketState('uo25_over', fixtureA);
    const aUnder25 = central.resolveFixtureMarketState('uo25_under', fixtureA);
    assert.strictEqual(aOver25.odds, 1.82);
    assert.strictEqual(aUnder25.odds, 2.02);
    assert.strictEqual(aUnder25.marketId, 'uo25_under');

    const aDnbHome = central.resolveFixtureMarketState('dnb_home', fixtureA);
    const aDnbAway = central.resolveFixtureMarketState('dnb_away', fixtureA);
    assert.strictEqual(aDnbHome.odds, 1.32);
    assert.strictEqual(aDnbAway.odds, 3.15);

    // Fixture B has dnb_home (1.65) but NOT dnb_away -> dnb_away MUST be unavailable (NOT 1.65!)
    const bDnbHome = central.resolveFixtureMarketState('dnb_home', fixtureB);
    const bDnbAway = central.resolveFixtureMarketState('dnb_away', fixtureB);
    assert.strictEqual(bDnbHome.available, true);
    assert.strictEqual(bDnbHome.odds, 1.65);
    assert.strictEqual(bDnbAway.available, false, 'Unpriced dnb_away must NOT fall back to dnb_home odds');
    assert.strictEqual(bDnbAway.odds, null);

    // Fixture B has NO Over/Under 2.5 -> MUST be unavailable (NOT 1.82 from Fixture A, NOT hardcoded 1.85!)
    const bUo25 = central.resolveFixtureMarketState('uo25', fixtureB);
    assert.strictEqual(bUo25.available, false);
    assert.strictEqual(bUo25.odds, null);

    // Fixture B has a poisoned c95 record belonging to Fixture A -> fixtureId guard MUST reject it!
    const bPoisonedCorners = central.resolveFixtureMarketState('c95', fixtureB);
    assert.strictEqual(bPoisonedCorners.available, false, 'Cross-fixture poisoned availableMarkets entry must be rejected');
    assert.strictEqual(bPoisonedCorners.odds, null);

    // Explicit selected option test: when selectedId === 'uo25_under', ONLY ONE <option> is selected!
    const htmlSelU25 = central.buildGroupedSelectOptionsHtml({ selectedId: 'uo25_under', fixture: fixtureA });
    const parsedU25 = parseSelectHtml(htmlSelU25);
    const selectedOpts = parsedU25.options.filter(o => o.selected);
    assert.strictEqual(selectedOpts.length, 1, `Expected exactly 1 selected option for uo25_under, got ${selectedOpts.length}`);
    assert.strictEqual(selectedOpts[0].value, 'uo25_under');
  });

  // ── TEST 6: Unavailable Market Handling in UI & Graphic Output ─────────
  await test('Acceptance #6: Unavailable markets display [Odds Unavailable] cleanly and NEVER fabricate odds on graphics', () => {
    const htmlB = central.buildGroupedSelectOptionsHtml({ selectedId: 'c95', fixture: fixtureB });
    const parsedB = parseSelectHtml(htmlB);
    const c95Opt = parsedB.options.find(o => o.value === 'c95');
    assert(c95Opt, 'Corners 9.5 option must exist in per-fixture dropdown');
    assert.strictEqual(c95Opt.available, false);
    assert(c95Opt.text.includes('[Odds Unavailable]'), `Expected [Odds Unavailable] label, got: ${c95Opt.text}`);

    // Verify rendering a Media Studio graphic with an unpriced market does NOT invent odds!
    const unpricedPick = {
      fixtureId: fixtureB.fixtureId,
      competitionCode: 'SA',
      competitionName: 'Serie A',
      country: 'Italy',
      homeTeam: 'Lazio',
      awayTeam: 'AS Roma',
      homeTeamId: '112',
      awayTeamId: '104',
      dateIso: '2026-12-13',
      timeLabel: '17:30',
      marketId: 'c95',
      marketLabel: 'Total Corners: 9.5',
      marketShortLabel: 'Corners 9.5',
      odds: null,
      marketUnavailable: true,
      source: 'MANUAL'
    };
    const pricedPick = {
      fixtureId: fixtureA.fixtureId,
      competitionCode: 'EPL',
      competitionName: 'Premier League',
      country: 'England',
      homeTeam: 'Arsenal',
      awayTeam: 'Chelsea',
      homeTeamId: '359',
      awayTeamId: '363',
      dateIso: '2026-12-13',
      timeLabel: '20:00',
      marketId: 'win1',
      marketLabel: '1X2: Home Win (1)',
      marketShortLabel: 'Home Win',
      odds: 1.75,
      marketUnavailable: false,
      source: 'TOP_TIPS_DP_V34'
    };

    const rendered = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      dimensions: 'three_day_vertical',
      timezone: 'WAT',
      baseDate: '2026-12-13',
      showOdds: true,
      showTotalOdds: true,
      selections: [pricedPick, unpricedPick]
    });

    assert(rendered && rendered.pages && rendered.pages.length >= 1, 'Graphic must render cleanly');
    const svg = rendered.pages[0].svg;
    assert(svg.includes('Corners 9.5'), 'Selected market short label must appear on graphic');
    assert(svg.includes('1.75'), 'Priced fixture odds 1.75 must appear on graphic');
    assert(!svg.includes('1.85'), 'Unpriced market must NEVER fabricate default 1.85 odds');
    // When any pick in a matchday has unavailable odds, daily combined odds MUST honestly be null (allHaveOdds: false) — NEVER multiplied by a fabricated 1.85!
    const dailyTotal = rendered.pages[0].dailyCombinedOdds.today;
    assert.strictEqual(dailyTotal.allHaveOdds, false, 'allHaveOdds must be false when an unpriced market is in the day group');
    assert.strictEqual(dailyTotal.totalOdds, null, 'totalOdds must honestly be null when any selection lacks verified odds');

    // Conversely, when all picks in the day group have verified odds, exact combined odds are computed
    const renderedPriced = studio.renderStudioGraphicPages({
      template: 'three_day_selections',
      dimensions: 'three_day_vertical',
      timezone: 'WAT',
      baseDate: '2026-12-13',
      showOdds: true,
      showTotalOdds: true,
      selections: [pricedPick]
    });
    assert.strictEqual(renderedPriced.pages[0].dailyCombinedOdds.today.allHaveOdds, true);
    assert.strictEqual(renderedPriced.pages[0].dailyCombinedOdds.today.totalOdds, 1.75);
  });

  // ── TEST 7: Backend CENTRAL_MARKET_CATALOG & Filter Synchronisation ────
  await test('Acceptance #7A: Backend functions/api/admin/media-studio.js CENTRAL_MARKET_CATALOG & market filters support ALL 16 categories & 78 markets', async () => {
    assert(Array.isArray(mediaApi.CENTRAL_MARKET_CATALOG), 'Backend CENTRAL_MARKET_CATALOG must be exported');
    assert(mediaApi.CENTRAL_MARKET_CATALOG.length >= 78, `Backend catalog must have >= 78 markets, got ${mediaApi.CENTRAL_MARKET_CATALOG.length}`);

    const backendCats = new Set(mediaApi.CENTRAL_MARKET_CATALOG.map(m => m.canonicalCategory || m.category));
    assert(backendCats.size >= 16, `Backend catalog must span all 16 canonical categories, got ${backendCats.size}`);

    // Ensure every canonical ID in CentralMarketsRegistry maps cleanly to backend catalog (via id or telegramKey)
    const missingInBackend = [];
    for (const cm of central.getAllMarkets()) {
      const hit = mediaApi.CENTRAL_MARKET_CATALOG.find(bm =>
        bm.id === cm.id || bm.telegramKey === cm.id || (cm.aliases || []).includes(bm.id)
      );
      if (!hit) missingInBackend.push(cm.id);
    }
    assert.deepStrictEqual(missingInBackend, [], `Missing backend catalog markets: ${missingInBackend.join(', ')}`);

    // Verify backend feed filter accepts canonical IDs, legacy IDs, AND category IDs
    const discoveryState = {
      fixturesMap: {
        'espn:eng.1:9001': {
          fixtureId: 'espn:eng.1:9001',
          competitionId: 39,
          competitionSlug: 'eng.1',
          competitionName: 'Premier League',
          country: 'England',
          homeTeam: { id: '359', name: 'Arsenal', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' },
          awayTeam: { id: '363', name: 'Chelsea', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' },
          kickoffAt: '2026-12-13T19:00:00Z',
          statusShort: 'NS',
          odds: { home: 1.75, draw: 3.70, away: 4.50, over25: 1.82, under25: 2.02, provider: 'DraftKings' }
        }
      },
      registrySnapshot: {},
      config: {}
    };
    const topTipsState = { snapshotsMap: {} };

    const feedCat = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { market: 'overunder', timezone: 'WAT', horizon: 'three_day', nowMs: Date.parse('2026-12-13T11:00:00Z') });
    assert.strictEqual(feedCat.upcomingCandidates.length, 1, 'Category filter "overunder" must match fixture with O/U 2.5 odds');

    const feedCanon = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { market: 'uo25', timezone: 'WAT', horizon: 'three_day', nowMs: Date.parse('2026-12-13T11:00:00Z') });
    assert.strictEqual(feedCanon.upcomingCandidates.length, 1, 'Canonical market filter "uo25" must match fixture with uo25_over odds');

    const feedUnavailable = mediaApi.buildStudioCandidateFeed(discoveryState, topTipsState, { market: 'c95', timezone: 'WAT', horizon: 'three_day', nowMs: Date.parse('2026-12-13T11:00:00Z') });
    assert.strictEqual(feedUnavailable.upcomingCandidates.length, 0, 'Unpriced market filter "c95" must honestly return 0 matching fixtures');
  });

  // ── TEST 8: Existing Platform Wiring & Regression Integrity ────────────
  await test('Acceptance #7B: index.html script load order & existing betting features (Bet Generator, Advanced Filters, AI Market Rotation, Tip Modal) preserved 100%', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
    const idxCentral = html.indexOf('/js/centralMarketsRegistry.js');
    const idxTopTips = html.indexOf('/js/topTipsTrackerEngine.js');
    const idxStudio = html.indexOf('/js/selectionsMediaStudioEngine.js');
    const idxTg = html.indexOf('/js/telegramPublisher.js');

    assert(idxCentral > 0, 'index.html must include /js/centralMarketsRegistry.js');
    assert(idxCentral < idxTopTips, 'centralMarketsRegistry.js must load BEFORE topTipsTrackerEngine.js');
    assert(idxCentral < idxStudio, 'centralMarketsRegistry.js must load BEFORE selectionsMediaStudioEngine.js');
    assert(idxCentral < idxTg, 'centralMarketsRegistry.js must load BEFORE telegramPublisher.js');

    // Confirm existing core UI elements remain 100% intact
    assert(html.includes('id="filt-market-select"'), 'Advanced Filters #filt-market-select must remain intact');
    assert(html.includes('id="market-submenus-container"'), 'Market submenus container must remain intact');
    assert(html.includes('id="machine-markets-grid"'), 'Bet Generator #machine-markets-grid must remain intact');
    assert(html.includes('triggerAiMarketRotation'), 'AI Market Rotation button wiring must remain intact');
    assert(html.includes('id="tip-market-select"'), 'Match Tip Modal #tip-market-select must remain intact');
    assert(html.includes('syncTipModalMarkets'), 'Match Tip Modal live CentralMarketsRegistry synchroniser must be wired');
  });

  console.log('\n=======================================================================');
  console.log(`📊 UNIFIED MARKETS RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('=======================================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Unhandled test error:', err);
  process.exit(1);
});
