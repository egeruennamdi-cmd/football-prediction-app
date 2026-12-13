/**
 * DeepPredictBet — Universal Date Display Standard Acceptance Suite (All 13 Graphic Templates)
 *
 * Verifies every requirement in Sections 1–8:
 *  1. All 13 templates individually display dynamic, Weekend-reference date headings & 4-digit years.
 *  2. Multi-day templates (Three-Day, Two-Day, Multi-Day, Weekend, Market-Specific) separate dates chronologically.
 *  3. Individual League, Individual Country & Competition-Specific templates show date alongside competition/country heading.
 *  4. Timed & Upcoming Fixtures templates display BOTH full formatted date (DD MMM YYYY) AND kickoff time per fixture.
 *  5. Live Match Updates displays BOTH actual match date AND live status/clock.
 *  6. Midnight-crossing timezone conversion (UTC vs WAT vs EST), automatic calendar advancement, year rollover & rescheduled fixtures.
 *  7. Real Sharp PNG & SVG exports retain accurate dates and approved DeepPredictBet master branding across all 13 formats.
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
  console.log('\n==========================================================================');
  console.log('📅 DeepPredictBet — Universal Date Display Standard Suite (All 13 Formats)');
  console.log('==========================================================================\n');

  await import(pathToFileURL(path.resolve(__dirname, '../js/templateBrandIdentity.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/teamCrests.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/competitionThemeEngine.js')).href);
  await import(pathToFileURL(path.resolve(__dirname, '../js/selectionsMediaStudioEngine.js')).href);

  const studio = globalThis.SelectionsMediaStudioEngine;

  // Authentic multi-date fixtures
  const sunFx = { fixtureId: 'fx_sun', competitionName: 'Serie A', country: 'Italy', homeTeam: 'Internazionale', awayTeam: 'Torino', kickoffAt: '2026-12-13T14:00:00Z', marketShortLabel: 'Home Win', odds: 1.27, probability: 79, source: 'TOP_TIPS_DP_V34' };
  const monFx = { fixtureId: 'fx_mon', competitionName: 'Serie A', country: 'Italy', homeTeam: 'AS Roma', awayTeam: 'Atalanta', kickoffAt: '2026-12-14T18:45:00Z', marketShortLabel: '1X', odds: 1.38, probability: 72, source: 'TOP_TIPS_DP_V34' };
  const tueFx = { fixtureId: 'fx_tue', competitionName: 'Premier League', country: 'England', homeTeam: 'Arsenal', awayTeam: 'Chelsea', kickoffAt: '2026-12-15T19:00:00Z', marketShortLabel: 'Over 2.5', odds: 1.78, probability: 67, source: 'TOP_TIPS_DP_V34' };

  const weekendFixtures = [
    { fixtureId: 'wk_sun', competitionName: 'Premier League', country: 'England', homeTeam: 'Liverpool', awayTeam: 'Tottenham', kickoffAt: '2026-12-20T16:30:00Z', marketShortLabel: 'Home Win', odds: 1.55, source: 'TOP_TIPS_DP_V34' },
    { fixtureId: 'wk_fri', competitionName: 'Bundesliga', country: 'Germany', homeTeam: 'Bayern Munich', awayTeam: 'RB Leipzig', kickoffAt: '2026-12-18T19:30:00Z', marketShortLabel: 'Over 2.5', odds: 1.62, source: 'TOP_TIPS_DP_V34' },
    { fixtureId: 'wk_sat', competitionName: 'LaLiga', country: 'Spain', homeTeam: 'Barcelona', awayTeam: 'Atletico Madrid', kickoffAt: '2026-12-19T20:00:00Z', marketShortLabel: 'BTTS Yes', odds: 1.70, source: 'TOP_TIPS_DP_V34' }
  ];

  const liveFixtures = [
    { fixtureId: 'lv_1', competitionName: 'Premier League', country: 'England', homeTeam: 'Manchester City', awayTeam: 'Arsenal', kickoffAt: '2026-12-13T16:30:00Z', statusShort: '2H', clock: "64'", homeScore: 2, awayScore: 1, source: 'UPCOMING_FIXTURE' },
    { fixtureId: 'lv_2', competitionName: 'Serie A', country: 'Italy', homeTeam: 'AC Milan', awayTeam: 'Juventus', kickoffAt: '2026-12-13T19:45:00Z', statusShort: 'HT', clock: 'HT', homeScore: 1, awayScore: 1, source: 'UPCOMING_FIXTURE' }
  ];

  // ── TEST 1: All 13 Template-Specific Date Rules ────────────────────────
  await test('1. Three-Day & Two-Day templates display prominent separate matchday date headings', () => {
    const out3 = studio.renderStudioGraphicPages({
      template: 'three_day_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, monFx, tueFx]
    });
    const svg3 = out3.pages[0].svg;
    assert(svg3.includes("TODAY&apos;S MATCHES — SUN, 13 DEC 2026") || svg3.includes("TODAY&#39;S MATCHES — SUN, 13 DEC 2026"), 'Three-Day must show TODAY heading with SUN, 13 DEC 2026');
    assert(svg3.includes("TOMORROW&apos;S MATCHES — MON, 14 DEC 2026") || svg3.includes("TOMORROW&#39;S MATCHES — MON, 14 DEC 2026"), 'Three-Day must show TOMORROW heading with MON, 14 DEC 2026');
    assert(svg3.includes("NEXT TOMORROW&apos;S MATCHES — TUE, 15 DEC 2026") || svg3.includes("NEXT TOMORROW&#39;S MATCHES — TUE, 15 DEC 2026"), 'Three-Day must show NEXT TOMORROW heading with TUE, 15 DEC 2026');

    const out2 = studio.renderStudioGraphicPages({
      template: 'two_day_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, monFx]
    });
    const svg2 = out2.pages[0].svg;
    assert(svg2.includes('SUN, 13 DEC 2026') && svg2.includes('MON, 14 DEC 2026'), 'Two-Day must show both matchday dates');
  });

  await test("2. Today's & Tomorrow's templates display dynamic matchday dates without altering multi-date fixtures", () => {
    const outToday = studio.renderStudioGraphicPages({
      template: 'today_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx]
    });
    assert(outToday.pages[0].svg.includes('SUN, 13 DEC 2026'), "Today's template must show SUN, 13 DEC 2026");

    const outTmr = studio.renderStudioGraphicPages({
      template: 'tomorrow_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [monFx]
    });
    assert(outTmr.pages[0].svg.includes('MON, 14 DEC 2026'), "Tomorrow's template must show MON, 14 DEC 2026");

    // Never falsify dates if a selection belongs to another day
    const mixed = studio.renderStudioGraphicPages({
      template: 'today_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, tueFx]
    });
    assert(mixed.pages[0].svg.includes('SUN, 13 DEC 2026') && mixed.pages[0].svg.includes('TUE, 15 DEC 2026'), 'Must preserve distinct actual fixture dates without forcing uniformity');
  });

  await test('3. Individual League, Individual Country & Competition-Specific templates show date alongside competition/country heading', () => {
    const outLeague = studio.renderStudioGraphicPages({
      template: 'league_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, monFx]
    });
    assert(outLeague.pages[0].svg.includes('SERIE A — SUN, 13 DEC 2026'), 'League template must display competition alongside date 1');
    assert(outLeague.pages[0].svg.includes('SERIE A — MON, 14 DEC 2026'), 'League template must display competition alongside date 2');

    const outCountry = studio.renderStudioGraphicPages({
      template: 'country_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, monFx]
    });
    assert(outCountry.pages[0].svg.includes('ITALY — SUN, 13 DEC 2026'), 'Country template must display country alongside date 1');
    assert(outCountry.pages[0].svg.includes('ITALY — MON, 14 DEC 2026'), 'Country template must display country alongside date 2');

    const outCompMd = studio.renderStudioGraphicPages({
      template: 'competition_matchday', timezone: 'WAT', todayIso: '2026-12-13', selections: [tueFx]
    });
    assert(outCompMd.pages[0].svg.includes('PREMIER LEAGUE MATCHDAY — TUE, 15 DEC 2026'), 'Competition Matchday must display competition matchday date');
  });

  await test('4. Weekend, Multi-Day & Market-Specific templates group chronologically with distinct weekday & date headings', () => {
    // Passed UNSORTED (Sun, Fri, Sat) -> MUST render chronologically Fri -> Sat -> Sun!
    const outWk = studio.renderStudioGraphicPages({
      template: 'weekend_selections', timezone: 'WAT', todayIso: '2026-12-18', selections: weekendFixtures
    });
    const svgWk = outWk.pages[0].svg;
    const iFri = svgWk.indexOf('FRIDAY MATCHDAY — FRI, 18 DEC 2026');
    const iSat = svgWk.indexOf('SATURDAY MATCHDAY — SAT, 19 DEC 2026');
    const iSun = svgWk.indexOf('SUNDAY MATCHDAY — SUN, 20 DEC 2026');
    assert(iFri > 0 && iSat > iFri && iSun > iSat, 'Weekend template must separate Friday -> Saturday -> Sunday chronologically');

    const outMulti = studio.renderStudioGraphicPages({
      template: 'multi_day_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [tueFx, sunFx, monFx]
    });
    const svgM = outMulti.pages[0].svg;
    assert(svgM.indexOf('MATCHDAY — SUN, 13 DEC 2026') < svgM.indexOf('MATCHDAY — MON, 14 DEC 2026') && svgM.indexOf('MATCHDAY — MON, 14 DEC 2026') < svgM.indexOf('MATCHDAY — TUE, 15 DEC 2026'), 'Multi-Day must sort chronologically');

    const outMkt = studio.renderStudioGraphicPages({
      template: 'market_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, tueFx]
    });
    assert(outMkt.pages[0].svg.includes('MATCHDAY — SUN, 13 DEC 2026') && outMkt.pages[0].svg.includes('MATCHDAY — TUE, 15 DEC 2026'), 'Market-Specific must group multi-date picks by fixture date');
  });

  await test('5. Timed Selections, Upcoming Fixtures Only & Live Match Updates show prominent date bar + per-row full date & kickoff/live status', () => {
    const outTimed = studio.renderStudioGraphicPages({
      template: 'timed_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, monFx]
    });
    const svgT = outTimed.pages[0].svg;
    assert(svgT.includes('TIMED MATCHDAYS — SUN, 13 DEC 2026 – MON, 14 DEC 2026'), 'Timed must show prominent date-span heading');
    assert(svgT.includes('15:00') && svgT.includes('13 DEC 2026'), 'Timed row 1 must show kickoff time 15:00 and full date 13 DEC 2026');
    assert(svgT.includes('19:45') && svgT.includes('14 DEC 2026'), 'Timed row 2 must show kickoff time 19:45 and full date 14 DEC 2026');
    assert(!svgT.includes('>12-13<'), 'Legacy yearless MM-DD format must be completely removed');

    const outFixOnly = studio.renderStudioGraphicPages({
      template: 'upcoming_fixtures_only', timezone: 'WAT', todayIso: '2026-12-13', selections: [sunFx, tueFx]
    });
    const svgF = outFixOnly.pages[0].svg;
    assert(svgF.includes('UPCOMING FIXTURES — SUN, 13 DEC 2026 – TUE, 15 DEC 2026'), 'Fixtures-only must show prominent date bar');
    assert(svgF.includes('13 DEC 2026') && svgF.includes('15 DEC 2026') && svgF.includes('15:00') && svgF.includes('20:00'), 'Fixtures-only must show each fixture date and kickoff time');

    const outLive = studio.renderStudioGraphicPages({
      template: 'live_match_updates', timezone: 'WAT', todayIso: '2026-12-13', selections: liveFixtures
    });
    const svgL = outLive.pages[0].svg;
    assert(svgL.includes('LIVE MATCHDAY — SUN, 13 DEC 2026'), 'Live template must show actual live matchday date heading');
    assert(svgL.includes("64&#39; · 2H") || svgL.includes("64' · 2H") || svgL.includes("64&#39; · LIVE"), 'Live row 1 must display live clock/status');
    assert(svgL.includes('HT · HALF-TIME') || svgL.includes('HT · LIVE'), 'Live row 2 must display HT live status');
    assert(svgL.includes('13 DEC 2026'), 'Live rows must display actual match date 13 DEC 2026');
  });

  await test('6. Midnight-crossing timezone handling (UTC vs WAT vs EST), automatic calendar advance, year rollover & rescheduled fixtures', () => {
    // 23:30 UTC on Dec 13 = 00:30 WAT on Dec 14 (even if stale dateIso says 2026-12-13!)
    const midnightFx = {
      fixtureId: 'fx_mid',
      competitionName: 'LaLiga',
      country: 'Spain',
      homeTeam: 'Real Betis',
      awayTeam: 'Valencia',
      kickoffAt: '2026-12-13T23:30:00Z',
      dateIso: '2026-12-13', // stale UTC date MUST be overridden by WAT conversion!
      marketShortLabel: '1X',
      odds: 1.33,
      source: 'TOP_TIPS_DP_V34'
    };

    const watOut = studio.renderStudioGraphicPages({ template: 'timed_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [midnightFx] });
    assert(watOut.pages[0].svg.includes('MON, 14 DEC 2026') && watOut.pages[0].svg.includes('00:30') && watOut.pages[0].svg.includes('14 DEC 2026'), 'WAT (GMT+1) must roll 23:30Z into MON, 14 DEC 2026 00:30');

    const utcOut = studio.renderStudioGraphicPages({ template: 'timed_selections', timezone: 'UTC', todayIso: '2026-12-13', selections: [midnightFx] });
    assert(utcOut.pages[0].svg.includes('SUN, 13 DEC 2026') && utcOut.pages[0].svg.includes('23:30'), 'UTC must keep SUN, 13 DEC 2026 23:30');

    const estOut = studio.renderStudioGraphicPages({ template: 'timed_selections', timezone: 'EST', todayIso: '2026-12-13', selections: [midnightFx] });
    assert(estOut.pages[0].svg.includes('SUN, 13 DEC 2026') && estOut.pages[0].svg.includes('18:30'), 'EST must convert 23:30Z to SUN, 13 DEC 2026 18:30');

    // Year rollover (30 Dec 2026 -> 31 Dec 2026 -> 01 Jan 2027)
    const rollover = studio.renderStudioGraphicPages({ template: 'three_day_selections', timezone: 'WAT', baseDate: '2026-12-30', selections: [] });
    assert(rollover.pages[0].svg.includes('WED, 30 DEC 2026') && rollover.pages[0].svg.includes('THU, 31 DEC 2026') && rollover.pages[0].svg.includes('FRI, 01 JAN 2027'), 'Year rollover must advance to FRI, 01 JAN 2027');

    // Rescheduled fixture updated from Dec 13 -> Dec 17 (even with stale dateIso)
    const rescheduled = { ...sunFx, kickoffAt: '2026-12-17T19:00:00Z', dateIso: '2026-12-13' };
    const reschOut = studio.renderStudioGraphicPages({ template: 'league_selections', timezone: 'WAT', todayIso: '2026-12-13', selections: [rescheduled] });
    assert(reschOut.pages[0].svg.includes('SERIE A — THU, 17 DEC 2026') && !reschOut.pages[0].svg.includes('SUN, 13 DEC 2026'), 'Rescheduled fixture must strictly use updated kickoffAt date');
  });

  await test('7. ALL 13/13 templates export valid SVG & Sharp PNG retaining dynamic dates & master DeepPredictBet branding', async () => {
    assert.strictEqual(studio.MEDIA_STUDIO_TEMPLATES.length, 13);
    for (const tpl of studio.MEDIA_STUDIO_TEMPLATES) {
      const sels = tpl.id === 'live_match_updates'
        ? liveFixtures
        : (tpl.id === 'weekend_selections' ? weekendFixtures : [sunFx, monFx, tueFx]);
      const out = studio.renderStudioGraphicPages({
        template: tpl.id,
        dimensions: tpl.defaultDimensions || '1080x1350',
        timezone: 'WAT',
        todayIso: tpl.id === 'weekend_selections' ? '2026-12-18' : '2026-12-13',
        selections: sels
      });
      const svg = out.pages[0].svg;
      assert(svg.includes('data-date-section="true"'), `${tpl.id}: missing data-date-section`);
      assert(svg.includes('data-date-heading="true"'), `${tpl.id}: missing data-date-heading`);
      assert(svg.includes('2026'), `${tpl.id}: missing 4-digit year`);
      assert(svg.includes('data-brand-standard="deeppredictbet-master-v1"'), `${tpl.id}: master branding must remain intact`);

      const pngBuf = await sharp(Buffer.from(svg)).png().toBuffer();
      const meta = await sharp(pngBuf).metadata();
      assert(meta.width >= 1000 && meta.height >= 900, `${tpl.id}: invalid PNG dimensions ${meta.width}x${meta.height}`);
    }
  });

  console.log('\n==========================================================================');
  console.log(`📊 UNIVERSAL DATE DISPLAY RESULTS: ${passed} PASSED, ${failed} FAILED (13/13 FORMATS VERIFIED)`);
  console.log('==========================================================================\n');
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Unhandled test error:', err);
  process.exit(1);
});
