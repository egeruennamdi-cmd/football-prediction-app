/**
 * DeepPredictBet — League Fixtures Graphics Full-Slate Auto-Height Export Acceptance Suite
 * Target: 📅 League Fixtures Graphics → Fixture Graphic Template & Dimensions → Export Dimensions
 *         (js/leagueFixturesGraphics.js)
 *
 * Verifies all Section 1–6 requirements:
 *  1. Exact label "Long-Format Auto Height (1080 × Auto) — Full Slate" replaces old
 *     "Long-Format Vertical (1080×Auto)", positioned as the final option in Export Dimensions,
 *     matching the other Full Slate interfaces character-for-character.
 *  2. Fixed width of 1080px + true content-driven dynamic height scaling across 4, 18, 36 & 48
 *     fixtures across many distinct dates (both showVenues: true and showVenues: false).
 *  3. Zero arbitrary height restrictions, zero date-group drift across 15+ dates, zero clipped,
 *     missing, overlapped or truncated fixtures (overflowCount === 0, renderedFixtureCount === total).
 *  4. Works across Standard Fixture Templates AND Competition-Specific Templates (Europa League /
 *     Domestic League Matchday), supporting both 'long_format' and '1080xAuto' alias.
 *  5. Real Sharp PNG & JPEG rasterization + SVG export preserve exact 1080 × dynamicHeight pixels
 *     and pass /api/results/graphic data-URL validation.
 *  6. Admin UI dropdown renders the exact 5-size Export Dimensions label & final option accurately.
 *  7. Strict scope: All other 4 export dimensions (Square 1:1, Portrait 4:5, Vertical 9:16,
 *     Landscape HD 1920×1080) remain 100% unchanged.
 */

const assert = require('assert');
const fs = require('fs');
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

function makeScheduledFixtures(count, { days = 4, compName = 'Serie A', compId = 135, compSlug = 'ita.1', round = 'Matchday 18' } = {}) {
  const baseDay = 14;
  const out = [];
  for (let i = 0; i < count; i++) {
    const dayOffset = Math.floor((i * days) / count);
    const dd = String(baseDay + dayOffset).padStart(2, '0');
    const hh = String(13 + (i % 8)).padStart(2, '0');
    out.push({
      fixtureId: `fx_${compSlug}_${i + 1}`,
      competition: compName,
      competitionId: compId,
      competitionSlug: compSlug,
      homeTeam: `Club Home ${i + 1}`,
      awayTeam: `Club Away ${i + 1}`,
      status: 'NS',
      kickoffAt: `2026-12-${dd}T${hh}:45:00Z`,
      kickoffTime: `${hh}:45`,
      matchDate: `2026-12-${dd}`,
      venue: `Stadio Arena ${i + 1}`,
      round,
      seasonDisplay: '2026/27 Season'
    });
  }
  return out;
}

async function run() {
  console.log('\n=============================================================================');
  console.log('📅 DeepPredictBet — League Fixtures Full-Slate Auto-Height Acceptance Suite');
  console.log('=============================================================================\n');

  await import(pathToFileURL(path.resolve(__dirname, '../js/templateBrandIdentity.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/teamCrests.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/competitionThemeEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/resultsCentreEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/leagueFixturesGraphics.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/selectionsMediaStudioEngine.js')).href);
  const graphicEndpoint = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/results/graphic.js')).href);

  const lfg = globalThis.LeagueFixturesGraphics;
  const results = globalThis.FootballResultsCentreEngine;
  const studio = globalThis.SelectionsMediaStudioEngine;

  const EXPECTED_LABEL = 'Long-Format Auto Height (1080 × Auto) — Full Slate';

  // ── TEST 1: Dropdown Label, Final Position & Exact Parity With Other Full Slate Interfaces ──
  await test('1. Dropdown label matches Full Slate standard, replaces old label, and stays final option', () => {
    const keys = Object.keys(lfg.FIXTURE_EXPORT_DIMENSIONS);
    assert.strictEqual(keys.length, 5, 'Must preserve exact 5 Export Dimensions in League Fixtures Graphics');
    assert.strictEqual(keys[keys.length - 1], 'long_format', 'long_format must remain the final option');

    const lf = lfg.FIXTURE_EXPORT_DIMENSIONS.long_format;
    assert.strictEqual(lf.label, EXPECTED_LABEL, `Expected "${EXPECTED_LABEL}", got "${lf.label}"`);
    assert.strictEqual(lf.width, 1080);
    assert.strictEqual(lf.height, null);
    assert.strictEqual(lf.dynamicHeight, true);

    // Character-for-character parity with Results Graphics & Graphic Template (13 Formats)
    assert.strictEqual(lf.label, results.EXPORT_DIMENSIONS.long_format.label, 'Must match Results Graphics label');
    const msAuto = studio.EXPORT_DIMENSIONS.find(d => d.id === '1080xAuto');
    assert.strictEqual(lf.label, msAuto.label, 'Must match Graphic Template (13 Formats) label');

    // Old label completely removed from source file
    const src = fs.readFileSync(path.resolve(__dirname, '../js/leagueFixturesGraphics.js'), 'utf8');
    assert(!src.includes('Long-Format Vertical (1080×Auto)'), 'Old "Long-Format Vertical (1080×Auto)" label must be removed');
    assert(!src.includes('Long-Format Vertical (1080 × Auto)'), 'No stale spaced variant of old label allowed');
  });

  // ── TEST 2: Dynamic Content-Driven Auto Height Across 4, 18, 36 & 48 Fixtures (Zero Truncation) ──
  await test('2. Fixed 1080px width & true dynamic height expansion across 4, 18, 36 & 48 fixtures with ZERO truncation', () => {
    const compMeta = { id: 135, slug: 'ita.1', name: 'Serie A', seasonDisplay: '2026/27 Season' };

    const p4 = lfg.generateLeagueFixturesGraphicPages({
      template: 'league_fixtures',
      orientation: 'long_format',
      competitionMeta: compMeta,
      timezone: 'Africa/Lagos',
      fixtures: makeScheduledFixtures(4, { days: 1 })
    });
    assert.strictEqual(p4.length, 1);
    assert.strictEqual(p4[0].width, 1080);
    assert.strictEqual(p4[0].autoHeight, true);
    assert.strictEqual(p4[0].overflowCount, 0);
    assert.strictEqual(p4[0].renderedFixtureCount, 4);
    assert(p4[0].height >= 1080 && p4[0].height <= 1250, `4-fixture height (${p4[0].height}px) should stay compact without void`);

    const p18 = lfg.generateLeagueFixturesGraphicPages({
      template: 'seven_day_fixtures',
      orientation: 'long_format',
      competitionMeta: compMeta,
      timezone: 'Africa/Lagos',
      fixtures: makeScheduledFixtures(18, { days: 4 })
    });
    assert.strictEqual(p18.length, 1);
    assert.strictEqual(p18[0].width, 1080);
    assert.strictEqual(p18[0].overflowCount, 0);
    assert.strictEqual(p18[0].renderedFixtureCount, 18);
    assert(p18[0].height > 1800, `18-fixture height (${p18[0].height}px) must expand dynamically beyond 1800px`);

    // Stress test: 48 fixtures spread across 16 distinct dates (catches any date-group height drift!)
    const p48 = lfg.generateLeagueFixturesGraphicPages({
      template: 'seven_day_fixtures',
      orientation: 'long_format',
      competitionMeta: compMeta,
      timezone: 'Africa/Lagos',
      showVenues: true,
      fixtures: makeScheduledFixtures(48, { days: 16 })
    });
    assert.strictEqual(p48.length, 1, 'Full Slate must keep all 48 fixtures on 1 dynamically sized canvas');
    assert.strictEqual(p48[0].width, 1080);
    assert.strictEqual(p48[0].autoHeight, true);
    assert.strictEqual(p48[0].overflowCount, 0, 'ZERO fixtures may overflow or break early across 16 date groups');
    assert.strictEqual(p48[0].renderedFixtureCount, 48, 'All 48 fixtures must be rendered');
    assert(p48[0].height > 4600, `48-fixture/16-day Full Slate (${p48[0].height}px) must auto-expand cleanly`);

    for (let i = 1; i <= 48; i++) {
      assert(p48[0].svg.includes(`Club Home ${i}`), `Missing home team for fixture #${i}`);
      assert(p48[0].svg.includes(`Club Away ${i}`), `Missing away team for fixture #${i}`);
    }

    // Verify showVenues: false also computes exact tighter height with zero overflow
    const p36NoVenue = lfg.generateLeagueFixturesGraphicPages({
      template: 'league_fixtures',
      orientation: 'long_format',
      competitionMeta: compMeta,
      timezone: 'UTC',
      showVenues: false,
      fixtures: makeScheduledFixtures(36, { days: 12 })
    });
    assert.strictEqual(p36NoVenue.length, 1);
    assert.strictEqual(p36NoVenue[0].width, 1080);
    assert.strictEqual(p36NoVenue[0].overflowCount, 0);
    assert.strictEqual(p36NoVenue[0].renderedFixtureCount, 36);
    assert(p36NoVenue[0].height < p48[0].height && p36NoVenue[0].height > 3000, `36-fixture compact height (${p36NoVenue[0].height}px) scales cleanly`);
  });

  // ── TEST 3: '1080xAuto' Alias + Competition-Specific Template Delegation ──
  await test('3. Supports "1080xAuto" alias & Competition-Specific Full Slate (Europa League & Domestic Matchday)', () => {
    const uel32 = makeScheduledFixtures(32, {
      days: 2,
      compName: 'UEFA Europa League',
      compId: 3,
      compSlug: 'uefa.europa',
      round: 'League Phase - Matchday 6'
    });
    const pagesAlias = lfg.generateLeagueFixturesGraphicPages({
      template: 'europa_league_phase',
      orientation: '1080xAuto',
      competitionMeta: { id: 3, slug: 'uefa.europa', name: 'UEFA Europa League', seasonDisplay: '2026/27 Season' },
      timezone: 'Africa/Lagos',
      fixtures: uel32
    });
    assert.strictEqual(pagesAlias.length, 1, 'Competition-Specific Full Slate must keep all 32 fixtures on 1 canvas');
    assert.strictEqual(pagesAlias[0].width, 1080);
    assert.strictEqual(pagesAlias[0].itemCount, 32);
    assert(pagesAlias[0].height > 1700, `32-fixture Europa League Full Slate (${pagesAlias[0].height}px) expanded cleanly`);
    assert(pagesAlias[0].svg.includes('Club Home 1') && pagesAlias[0].svg.includes('Club Away 32'), 'First & last UEL fixture both present');

    const stdAlias = lfg.generateLeagueFixturesGraphicPages({
      template: 'league_fixtures',
      orientation: '1080xAuto',
      competitionMeta: { id: 39, slug: 'eng.1', name: 'Premier League', seasonDisplay: '2026/27 Season' },
      timezone: 'UTC',
      fixtures: makeScheduledFixtures(20, { days: 5, compName: 'Premier League', compId: 39, compSlug: 'eng.1' })
    });
    assert.strictEqual(stdAlias.length, 1);
    assert.strictEqual(stdAlias[0].orientation, 'long_format');
    assert.strictEqual(stdAlias[0].width, 1080);
    assert.strictEqual(stdAlias[0].renderedFixtureCount, 20);
    assert.strictEqual(stdAlias[0].overflowCount, 0);
  });

  // ── TEST 4: Real Sharp PNG & JPEG Export Parity + Social Publisher Validator ──
  await test('4. Exported SVG, PNG & JPEG preserve exact 1080 × dynamicHeight pixels and pass API validator', async () => {
    const slate30 = makeScheduledFixtures(30, { days: 6, compName: 'Serie A', compId: 135, compSlug: 'ita.1', round: 'Matchday 18' });
    const [page] = lfg.generateLeagueFixturesGraphicPages({
      template: 'league_fixtures',
      orientation: 'long_format',
      competitionMeta: { id: 135, slug: 'ita.1', name: 'Serie A', seasonDisplay: '2026/27 Season' },
      timezone: 'Africa/Lagos',
      showVenues: true,
      fixtures: slate30
    });

    assert(page.svg.includes(`viewBox="0 0 1080 ${page.height}"`), 'SVG viewBox reflects exact dynamic height');
    assert(page.svg.includes(`width="1080" height="${page.height}"`), 'SVG width/height attributes match exact dynamic height');

    const pngBuf = await sharp(Buffer.from(page.svg, 'utf8')).png().toBuffer();
    const pngMeta = await sharp(pngBuf).metadata();
    assert.strictEqual(pngMeta.format, 'png');
    assert.strictEqual(pngMeta.width, 1080, 'Exported PNG width must be exactly 1080px');
    assert.strictEqual(pngMeta.height, page.height, `Exported PNG height (${pngMeta.height}) must match computed height (${page.height})`);

    const jpegBuf = await sharp(Buffer.from(page.svg, 'utf8')).jpeg({ quality: 92 }).toBuffer();
    const jpegMeta = await sharp(jpegBuf).metadata();
    assert.strictEqual(jpegMeta.format, 'jpeg');
    assert.strictEqual(jpegMeta.width, 1080);
    assert.strictEqual(jpegMeta.height, page.height);

    const pngDataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;
    const check = graphicEndpoint.parseAndValidateGraphicDataUrl(pngDataUrl);
    assert.strictEqual(check.valid, true, `Full-Slate PNG rejected by /api/results/graphic validator: ${check.error}`);
  });

  // ── TEST 5: Admin Studio HTML Renders Exact Dropdown Label & Final Option ──
  await test('5. League Fixtures Graphics Admin UI renders upgraded Export Dimensions dropdown cleanly', () => {
    lfg.setOrientation('1080xAuto');
    const html = lfg.renderAdminLeagueFixturesInnerHtml({ selectedChannels: new Set(['telegram']), channels: {} });
    assert(html.includes('Export Dimensions (5 Sizes)'), 'Dropdown label must show accurate size count (5 Sizes)');
    assert(html.includes('id="rc-fix-orientation-select"'), 'Export Dimensions select element present');
    assert(html.includes(EXPECTED_LABEL), 'Upgraded Full Slate option label present in rendered select HTML');
    assert(!html.includes('Long-Format Vertical (1080×Auto)'), 'Old label absent from rendered UI HTML');

    const selectMatch = html.match(/<select[^>]*id="rc-fix-orientation-select"[^>]*>([\s\S]*?)<\/select>/);
    assert(selectMatch, 'Must find rc-fix-orientation-select markup');
    const optionMatches = [...selectMatch[1].matchAll(/<option value="([^"]+)"([^>]*)>([^<]+)<\/option>/g)];
    assert.strictEqual(optionMatches.length, 5, 'Dropdown must contain exactly 5 options');
    assert.strictEqual(optionMatches[4][1], 'long_format', 'Final option value must be long_format');
    assert(optionMatches[4][2].includes('selected'), 'setOrientation("1080xAuto") must normalize & select long_format');
    assert.strictEqual(optionMatches[4][3], EXPECTED_LABEL, 'Final option text must be exact Full Slate label');
  });

  // ── TEST 6: Strict Scope — Other 4 Export Dimensions Remain 100% Unchanged ──
  await test('6. Strict Scope: All other 4 Export Dimensions remain 100% unchanged', () => {
    const dims = lfg.FIXTURE_EXPORT_DIMENSIONS;
    assert.deepStrictEqual(
      { w: dims.square_1_1.width, h: dims.square_1_1.height, label: dims.square_1_1.label },
      { w: 1080, h: 1080, label: 'Square 1:1 (1080×1080)' }
    );
    assert.deepStrictEqual(
      { w: dims.portrait_4_5.width, h: dims.portrait_4_5.height, label: dims.portrait_4_5.label },
      { w: 1080, h: 1350, label: 'Portrait 4:5 (1080×1350)' }
    );
    assert.deepStrictEqual(
      { w: dims.vertical_9_16.width, h: dims.vertical_9_16.height, label: dims.vertical_9_16.label },
      { w: 1080, h: 1920, label: 'Vertical 9:16 (1080×1920)' }
    );
    assert.deepStrictEqual(
      { w: dims.landscape_1920_1080.width, h: dims.landscape_1920_1080.height, label: dims.landscape_1920_1080.label },
      { w: 1920, h: 1080, label: 'Landscape HD (1920×1080)' }
    );

    // Confirm multi-page auto-split still works on fixed Square 1:1
    const sqPages = lfg.generateLeagueFixturesGraphicPages({
      template: 'league_fixtures',
      orientation: 'square_1_1',
      competitionMeta: { id: 135, slug: 'ita.1', name: 'Serie A' },
      timezone: 'UTC',
      fixtures: makeScheduledFixtures(14, { days: 3 })
    });
    assert(sqPages.length >= 2, 'Fixed Square 1:1 still auto-splits 14 fixtures across >=2 pages');
    assert.strictEqual(sqPages[0].width, 1080);
    assert.strictEqual(sqPages[0].height, 1080);
    assert.strictEqual(sqPages[0].autoHeight, false);
  });

  console.log('\n=============================================================================');
  console.log(`📊 LEAGUE FIXTURES FULL SLATE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('=============================================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
