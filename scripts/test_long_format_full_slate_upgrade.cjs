/**
 * DeepPredictBet — Long-Format Auto Height (1080 × Auto) — Full Slate Acceptance Suite
 * Target: Export Dimensions dropdown under "Graphic Template & Branded Copy" (js/resultsCentreEngine.js)
 *
 * Verifies all Section 1–5 requirements:
 *  1. Exact label "Long-Format Auto Height (1080 × Auto) — Full Slate" matching the second interface,
 *     positioned as the final option in Export Dimensions.
 *  2. Fixed width of 1080px + true content-driven dynamic height (scales smoothly across 3, 18, 30 & 42 matches).
 *  3. Zero arbitrary height ceiling (exceeds old 1800px cap cleanly), zero overflowCount, zero truncation/clipping.
 *  4. Works across Standard Results templates, Matchday Summary (with KPI bar), and Competition-Specific templates.
 *  5. Real Sharp PNG & SVG export preserve exact 1080 x dynamicHeight pixel dimensions & pass social publisher validation.
 *  6. Strict scope: other 5 export dimensions unchanged; Graphic Template (13 Formats) untouched.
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

function makeResultsSlate(count, competitions) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const comp = competitions[i % competitions.length];
    out.push({
      matchId: `m_${i + 1}`,
      competition: comp,
      homeTeam: `Club Home ${i + 1}`,
      awayTeam: `Club Away ${i + 1}`,
      homeScore: (i % 4),
      awayScore: ((i + 1) % 3),
      status: i % 11 === 0 ? 'AET' : 'FT',
      kickoffAt: `2026-12-12T${String(13 + (i % 8)).padStart(2, '0')}:00:00Z`
    });
  }
  return out;
}

async function run() {
  console.log('\n=============================================================================');
  console.log('📐 DeepPredictBet — Long-Format Full Slate Auto-Height Acceptance Suite');
  console.log('=============================================================================\n');

  await import(pathToFileURL(path.resolve(__dirname, '../js/templateBrandIdentity.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/teamCrests.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/competitionThemeEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/resultsCentreEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/selectionsMediaStudioEngine.js')).href);
  const graphicEndpoint = await import(pathToFileURL(path.resolve(__dirname, '../functions/api/results/graphic.js')).href);

  const results = globalThis.FootballResultsCentreEngine;
  const studio = globalThis.SelectionsMediaStudioEngine;

  const EXPECTED_LABEL = 'Long-Format Auto Height (1080 × Auto) — Full Slate';

  // ── TEST 1: Dropdown Label, Final Position & Exact Match with Second Interface ──
  await test('1. Dropdown label matches second interface exactly and is positioned as the final option', () => {
    const keys = Object.keys(results.EXPORT_DIMENSIONS);
    assert.strictEqual(keys[keys.length - 1], 'long_format', 'long_format must be the final option in Export Dimensions');
    const lf = results.EXPORT_DIMENSIONS.long_format;
    assert.strictEqual(lf.label, EXPECTED_LABEL, `Expected "${EXPECTED_LABEL}", got "${lf.label}"`);
    assert.strictEqual(lf.width, 1080);
    assert.strictEqual(lf.height, null);
    assert.strictEqual(lf.dynamicHeight, true);

    // Confirm exact parity with Graphic Template (13 Formats) Full Slate label
    const msAuto = studio.EXPORT_DIMENSIONS.find(d => d.id === '1080xAuto');
    assert.strictEqual(lf.label, msAuto.label, 'Label must match Graphic Template (13 Formats) character-for-character');

    // Confirm old label is completely replaced in resultsCentreEngine.js
    const src = fs.readFileSync(path.resolve(__dirname, '../js/resultsCentreEngine.js'), 'utf8');
    assert(!src.includes('Long-Format Vertical (1080×Auto)'), 'Old Long-Format Vertical label must be removed');
  });

  // ── TEST 2: Dynamic Content-Driven Auto Height Across Small, Medium & Huge Full Slates ──
  await test('2. Auto height scales cleanly across 3, 18 & 42 matches with fixed 1080px width and ZERO truncation', () => {
    const comps = ['Premier League', 'LaLiga', 'Serie A', 'Bundesliga', 'Ligue 1', 'Eredivisie', 'Primeira Liga'];

    const g3 = results.generateResultsGraphicSvg({
      template: 'multi_competition_daily',
      orientation: 'long_format',
      date: '2026-12-12',
      matches: makeResultsSlate(3, ['Premier League'])
    });
    assert.strictEqual(g3.width, 1080);
    assert.strictEqual(g3.autoHeight, true);
    assert.strictEqual(g3.overflowCount, 0);
    assert(g3.height >= 960 && g3.height < 1300, `Small slate height (${g3.height}) should fit cleanly without bloated void`);

    const g18 = results.generateResultsGraphicSvg({
      template: 'multi_competition_daily',
      orientation: 'long_format',
      date: '2026-12-12',
      matches: makeResultsSlate(18, comps.slice(0, 4))
    });
    assert.strictEqual(g18.width, 1080);
    assert.strictEqual(g18.overflowCount, 0);
    assert(g18.height > g3.height && g18.height > 1700, `Medium 18-match slate (${g18.height}) must expand beyond 3-match height`);

    const slate42 = makeResultsSlate(42, comps);
    const g42 = results.generateResultsGraphicSvg({
      template: 'multi_competition_daily',
      orientation: 'long_format',
      date: '2026-12-12',
      matches: slate42
    });
    assert.strictEqual(g42.width, 1080);
    assert.strictEqual(g42.autoHeight, true);
    assert.strictEqual(g42.overflowCount, 0, 'Full Slate must have ZERO overflow matches');
    assert(g42.height > 3400, `42-match Full Slate (${g42.height}px) must expand well past old 1800px cap`);
    assert(!g42.svg.includes('more verified result'), 'No overflow truncation footer permitted in Full Slate mode');

    // Verify EVERY SINGLE ONE of the 42 matches & all 7 competitions rendered completely!
    for (const c of comps) {
      assert(g42.svg.includes(c.toUpperCase()), `Missing competition header: ${c}`);
    }
    for (let i = 1; i <= 42; i++) {
      assert(g42.svg.includes(`Club Home ${i}`), `Missing home team for match #${i}`);
      assert(g42.svg.includes(`Club Away ${i}`), `Missing away team for match #${i}`);
    }
  });

  // ── TEST 3: Matchday Summary (with KPI Stats Bar) & Competition-Specific Full Slate ──
  await test('3. Matchday Summary (with KPI stats) and Competition-Specific Europa League Full Slate accommodate all entries', () => {
    const slate30 = makeResultsSlate(30, ['Premier League', 'Serie A', 'LaLiga']);
    const gSum = results.generateResultsGraphicSvg({
      template: 'matchday_summary',
      orientation: 'long_format',
      date: '2026-12-12',
      matches: slate30
    });
    assert.strictEqual(gSum.width, 1080);
    assert.strictEqual(gSum.overflowCount, 0);
    assert(gSum.svg.includes('VERIFIED MATCHES') && gSum.svg.includes('TOTAL GOALS'), 'KPI stats bar preserved');
    assert(gSum.svg.includes('Club Home 1') && gSum.svg.includes('Club Away 30'), 'All 30 summary matches present');
    assert(gSum.height > 2400, `30-match summary height (${gSum.height}) must expand cleanly`);

    // Competition-specific 36 matches across 4 kickoff slots
    const uel36 = Array.from({ length: 36 }, (_, i) => ({
      matchId: `uel_${i + 1}`,
      competition: 'UEFA Europa League',
      competitionId: 3,
      competitionSlug: 'uefa.europa',
      homeTeam: `Europa Home ${i + 1}`,
      awayTeam: `Europa Away ${i + 1}`,
      homeScore: i % 3,
      awayScore: (i + 1) % 3,
      status: 'FT',
      kickoffAt: `2026-12-12T${['15:30', '17:45', '20:00', '21:15'][i % 4]}:00Z`,
      round: 'League Phase - Matchday 6'
    }));
    const pages = results.generateResultsGraphicPages({
      template: 'europa_league_phase',
      orientation: 'long_format',
      timezone: 'Africa/Lagos',
      competitionId: 3,
      competitionSlug: 'uefa.europa',
      competitionName: 'UEFA Europa League',
      matches: uel36
    });
    assert.strictEqual(pages.length, 1, 'Full Slate keeps all 36 competition matches on 1 tall auto-height canvas');
    assert.strictEqual(pages[0].width, 1080);
    assert.strictEqual(pages[0].itemCount, 36);
    assert(pages[0].height > 1700, `36-match Europa Full Slate (${pages[0].height}px) expanded cleanly`);
    assert(pages[0].svg.includes('Europa Home 1') && pages[0].svg.includes('Europa Away 36'), 'First and 36th Europa match both present');
  });

  // ── TEST 4: Real Sharp PNG & SVG Export Match Exact Dynamic Dimensions ──
  await test('4. Exported PNG & SVG files match exact 1080 × dynamicHeight pixels and pass social graphic validation', async () => {
    const slate28 = makeResultsSlate(28, ['Premier League', 'Serie A', 'LaLiga', 'Bundesliga']);
    const g = results.generateResultsGraphicSvg({
      template: 'multi_competition_daily',
      orientation: 'long_format',
      date: '2026-12-12',
      matches: slate28
    });
    assert(g.svg.includes(`viewBox="0 0 1080 ${g.height}"`), 'SVG viewBox reflects exact dynamic height');
    assert(g.svg.includes(`width="1080" height="${g.height}"`), 'SVG width/height attributes reflect exact dynamic height');

    const pngBuf = await sharp(Buffer.from(g.svg, 'utf8')).png().toBuffer();
    const meta = await sharp(pngBuf).metadata();
    assert.strictEqual(meta.format, 'png');
    assert.strictEqual(meta.width, 1080, 'Exported PNG width must be exactly 1080px');
    assert.strictEqual(meta.height, g.height, `Exported PNG height (${meta.height}) must match computed full-slate height (${g.height})`);

    const pngDataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;
    const check = graphicEndpoint.parseAndValidateGraphicDataUrl(pngDataUrl);
    assert.strictEqual(check.valid, true, `Full-slate PNG rejected by social publisher validator: ${check.error}`);
  });

  // ── TEST 5: Strict Scope — Other 5 Export Dimensions Unchanged ─────────
  await test('5. Strict Scope: All other 5 Export Dimensions remain 100% unchanged', () => {
    assert.strictEqual(results.EXPORT_DIMENSIONS.portrait_4_5.width, 1080);
    assert.strictEqual(results.EXPORT_DIMENSIONS.portrait_4_5.height, 1350);
    assert.strictEqual(results.EXPORT_DIMENSIONS.vertical_9_16.width, 1080);
    assert.strictEqual(results.EXPORT_DIMENSIONS.vertical_9_16.height, 1920);
    assert.strictEqual(results.EXPORT_DIMENSIONS.square_1_1.width, 1080);
    assert.strictEqual(results.EXPORT_DIMENSIONS.square_1_1.height, 1080);
    assert.strictEqual(results.EXPORT_DIMENSIONS.landscape_16_9.width, 1600);
    assert.strictEqual(results.EXPORT_DIMENSIONS.landscape_16_9.height, 900);
    assert.strictEqual(results.EXPORT_DIMENSIONS.landscape_1920_1080.width, 1920);
    assert.strictEqual(results.EXPORT_DIMENSIONS.landscape_1920_1080.height, 1080);
  });

  console.log('\n=============================================================================');
  console.log(`📊 LONG-FORMAT FULL SLATE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('=============================================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
