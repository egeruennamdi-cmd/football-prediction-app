/**
 * DeepPredictBet — Verification Suite:
 * Standings Official Club Logo Accuracy & Cross-Platform Mobile/iPad Export Repair
 *
 * Tests Priority 1 (Official Club Logos across Bundesliga, Premier League, La Liga,
 * Serie A, UEFA Champions League, Multi-Group Tournament + renamed club team-ID resilience
 * + neutral fallback & admin flagging + crest-proxy SSRF protection)
 * AND Priority 2 (PNG & SVG export pipeline across Desktop Chrome, Desktop Edge,
 * iPadOS Safari, iPhone Safari, Android Chrome + concurrency lock + button unlock).
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function main() {
  console.log('\n====================================================================');
  console.log('DEEPPREDICTBET — STANDINGS LOGO ACCURACY & MOBILE EXPORT VERIFICATION');
  console.log('====================================================================\n');

  const standingsEngine = await import('../functions/api/standings/_standingsEngine.js');
  const crestProxy = await import('../functions/api/media/crest-proxy.js');
  require('../js/templateBrandIdentity.js');
  require('../js/competitionThemeEngine.js');
  require('../js/mobileExportHelper.js');
  require('../js/standingsGraphicsRenderer.js');
  require('../js/resultsCentreEngine.js');

  const Brand = globalThis.DeepPredictTemplateBrand;
  const ThemeEngine = globalThis.CompetitionThemeEngine;
  const MobileExport = globalThis.DeepPredictMobileExport;
  const StandingsRenderer = globalThis.StandingsGraphicsRenderer;
  const ResultsEngine = globalThis.FootballResultsCentreEngine;

  let passed = 0;
  function ok(label) {
    passed++;
    console.log(`  [PASS] ${label}`);
  }

  // ── 1. CREST PROXY SECURITY & REAL OFFICIAL CREST DELIVERY ─────────────────
  console.log('1) Same-Origin Official Crest Proxy Security & Live Fetch');
  {
    const goodReq = new Request('https://deeppredictbet.com/api/media/crest-proxy?url=' + encodeURIComponent('https://a.espncdn.com/i/teamlogos/soccer/500/132.png'));
    const goodRes = await crestProxy.onRequest({ request: goodReq });
    assert.strictEqual(goodRes.status, 200, 'Approved ESPN Bayern Munich crest must return HTTP 200');
    assert.ok((goodRes.headers.get('content-type') || '').startsWith('image/'), 'Content-Type must be image/*');
    assert.strictEqual(goodRes.headers.get('x-crest-verified'), '1');
    const buf = Buffer.from(await goodRes.arrayBuffer());
    assert.ok(buf.length > 5000, `Bayern Munich PNG should be >5KB, got ${buf.length} bytes`);
    assert.strictEqual(buf[0], 0x89, 'Must be real PNG signature byte 0');
    assert.strictEqual(buf[1], 0x50, 'Must be real PNG signature byte 1');
    ok(`Bayern Munich official PNG crest served via /api/media/crest-proxy (${buf.length} bytes)`);

    // SSRF & Host/Path Allowlist Checks
    const blockedUrls = [
      'https://evil.example.com/logo.png',
      'http://169.254.169.254/latest/meta-data/',
      'https://a.espncdn.com/not-an-approved-path/test.png',
      'ftp://a.espncdn.com/i/teamlogos/soccer/500/132.png'
    ];
    for (const u of blockedUrls) {
      const r = await crestProxy.onRequest({
        request: new Request('https://deeppredictbet.com/api/media/crest-proxy?url=' + encodeURIComponent(u))
      });
      assert.strictEqual(r.status, 403, `Blocked URL must return 403: ${u}`);
    }
    ok('Crest proxy blocks all unapproved hosts, metadata IPs, protocols & non-logo paths (HTTP 403)');
  }

  // ── 2. OFFICIAL CLUB LOGO ACCURACY ACROSS ALL 6 REQUIRED COMPETITIONS ──────
  console.log('\n2) Official Club Logo Verification & Base64 Embedding Across 6 Competitions');
  const testCompetitions = [
    { slug: 'ger.1',          name: 'Bundesliga',            template: 'individual_league_standings',     minClubs: 18 },
    { slug: 'eng.1',          name: 'Premier League',        template: 'individual_league_standings',     minClubs: 20 },
    { slug: 'esp.1',          name: 'LaLiga',                template: 'individual_league_standings',     minClubs: 20 },
    { slug: 'ita.1',          name: 'Serie A',               template: 'individual_league_standings',     minClubs: 20 },
    { slug: 'uefa.champions', name: 'UEFA Champions League', template: 'individual_tournament_standings', minClubs: 36 },
    { slug: 'caf.nations',    name: 'Africa Cup of Nations', template: 'competition_group_standings',     minClubs: 24 }
  ];

  const verificationSummary = [];
  let totalClubMappingsVerified = 0;
  let bundesligaPayload = null;
  let bundesligaCrestMap = null;

  for (const tc of testCompetitions) {
    const data = await standingsEngine.fetchStandingsIntelligence({}, {
      slug: tc.slug,
      includeStats: false,
      includeLeaders: false,
      forceRefresh: true
    });

    assert.strictEqual(data.standingsAvailable, true, `${tc.name} standings must be available`);
    const rows = data.format === 'MULTI_GROUP'
      ? (data.groups || []).flatMap(g => g.standings || [])
      : (data.standings || []);
    assert.ok(rows.length >= tc.minClubs, `${tc.name} expected >=${tc.minClubs} clubs, got ${rows.length}`);

    // Verify stable team IDs & official logo URLs on every row
    const rowsWithTeamId = rows.filter(r => r.providerTeamId && String(r.providerTeamId).trim().length > 0);
    const rowsWithOfficialLogo = rows.filter(r => r.logoVerified && /^https?:\/\//i.test(r.logo || ''));
    assert.strictEqual(rowsWithTeamId.length, rows.length, `${tc.name}: every club must carry stable providerTeamId`);
    assert.strictEqual(data.logoAudit.verifiedCount, rowsWithOfficialLogo.length, `${tc.name}: logoAudit.verifiedCount matches`);

    // Preload real base64 official crests (strictly keyed by id:<teamId>)
    const crestMap = await StandingsRenderer.preloadStandingsCrestsAsDataUris(data, []);
    const audit = crestMap.__audit;
    assert.ok(audit && audit.loaded >= rowsWithOfficialLogo.length, `${tc.name}: all official logos must preload cleanly (${audit?.loaded}/${rowsWithOfficialLogo.length})`);

    // Render standalone export SVG (embedOnly: true)
    const pages = StandingsRenderer.renderStandingsGraphicPages({
      template: tc.template,
      orientation: 'long_format',
      standingsData: data,
      inlineCrestMap: crestMap,
      embedOnly: true
    });
    assert.ok(pages.length >= 1, `${tc.name}: rendered at least 1 page`);
    const allSvg = pages.map(p => p.svg).join('\n');

    // Assert EVERY official club row matched strictly by teamId and embedded real base64 image
    const teamIdMatches = (allSvg.match(/data-logo-source="teamId"/g) || []).length;
    const verifiedMatches = (allSvg.match(/data-logo-verified="true"/g) || []).length;
    const embeddedBase64Images = (allSvg.match(/href="data:image\/(png|jpeg|webp|svg\+xml);base64,/g) || []).length;
    const leakedExternalImages = (allSvg.match(/<image[^>]+href="https?:\/\//gi) || []).length;
    const preserveRatioCount = (allSvg.match(/preserveAspectRatio="xMidYMid meet"/g) || []).length;

    assert.ok(teamIdMatches >= rowsWithOfficialLogo.length, `${tc.name}: expected >=${rowsWithOfficialLogo.length} teamId-matched crests, got ${teamIdMatches}`);
    assert.strictEqual(leakedExternalImages, 0, `${tc.name}: standalone SVG must have ZERO external https:// image URLs!`);
    assert.ok(embeddedBase64Images >= rowsWithOfficialLogo.length, `${tc.name}: standalone SVG must embed >=${rowsWithOfficialLogo.length} base64 images`);
    assert.ok(preserveRatioCount >= rowsWithOfficialLogo.length, `${tc.name}: all crests must preserve aspect ratio (xMidYMid meet)`);

    // Check Bundesliga specifically for zero missing logos and zero abbreviated text badges
    if (tc.slug === 'ger.1') {
      bundesligaPayload = data;
      bundesligaCrestMap = crestMap;
      assert.strictEqual(data.missingLogoMappings.length, 0, 'Bundesliga must have 0 missing logo mappings');
      assert.strictEqual(audit.missing.length, 0, 'Bundesliga preload audit must have 0 failed logos');
      const fallbackCount = (allSvg.match(/data-logo-source="neutralFallback"/g) || []).length;
      assert.strictEqual(fallbackCount, 0, 'Bundesliga must have 0 neutral fallbacks (all 18 official crests embedded)');
      // Verify Bayern Munich (132), Bayer Leverkusen (131), Borussia Dortmund (124), RB Leipzig (11420), SC Freiburg (126)
      for (const tid of ['132', '131', '124', '11420', '126']) {
        assert.ok(allSvg.includes(`data-team-id="${tid}" data-logo-source="teamId" data-logo-verified="true"`), `Bundesliga club teamId ${tid} must render official verified crest`);
      }
    }

    totalClubMappingsVerified += rowsWithOfficialLogo.length;
    verificationSummary.push({
      competition: tc.name,
      slug: tc.slug,
      clubs: rows.length,
      verifiedLogos: rowsWithOfficialLogo.length,
      embeddedInSvg: teamIdMatches,
      missing: data.missingLogoMappings.length,
      svgBytes: Buffer.byteLength(pages[0].svg, 'utf8'),
      dimensions: `${pages[0].width}x${pages[0].height}`
    });
    ok(`${tc.name} (${tc.slug}): ${rowsWithOfficialLogo.length}/${rows.length} official club logos verified by teamId & embedded (${pages[0].width}×${pages[0].height}, 0 external URLs)`);
  }

  // ── 3. RENAMED CLUB / ALT SPELLING & NEUTRAL FALLBACK AUDIT ───────────────
  console.log('\n3) Renamed Club Stable Team-ID Resilience & Neutral Shield Fallback');
  {
    const renamedRow = { ...bundesligaPayload.standings.find(r => String(r.teamId) === '132'), name: 'FC Bayern München (Renamed Alt Spelling)' };
    const missingLogoRow = {
      rank: 19,
      teamId: '999999',
      providerTeamId: '999999',
      name: 'Unmapped Test Club FC',
      logo: null,
      logoVerified: false,
      matchesPlayed: 10, wins: 3, draws: 3, losses: 4, goalsFor: 12, goalsAgainst: 14, goalDiff: -2, points: 12,
      form: ['W', 'D', 'L']
    };
    const syntheticPayload = {
      ...bundesligaPayload,
      standings: [renamedRow, missingLogoRow]
    };
    const pages = StandingsRenderer.renderStandingsGraphicPages({
      template: 'individual_league_standings',
      orientation: 'long_format',
      standingsData: syntheticPayload,
      inlineCrestMap: bundesligaCrestMap,
      embedOnly: true
    });
    const svg = pages[0].svg;
    assert.ok(svg.includes('data-team-id="132" data-logo-source="teamId" data-logo-verified="true"'), 'Renamed Bayern Munich must STILL match official crest by stable teamId 132');
    assert.ok(svg.includes('data-team-id="999999" data-logo-source="neutralFallback" data-logo-verified="false" data-missing-logo-club="Unmapped Test Club FC"'), 'Missing club logo must use neutral shield fallback');
    assert.ok(!svg.includes('>UT<') && !svg.includes('>UTC<'), 'Missing club logo must NEVER render generic 2/3-letter initials badge');

    const auditMap = await StandingsRenderer.preloadStandingsCrestsAsDataUris(syntheticPayload, []);
    assert.ok(auditMap.__audit.missing.some(m => m.teamId === '999999'), 'Missing logo must be flagged in __audit.missing for administrator review');
    ok('Stable teamId resolves official logo across renamed/alternative club spellings');
    ok('Unmapped club uses clean neutral shield fallback (0 initials) and flags admin audit');
  }

  // ── 4. FIVE-DEVICE / BROWSER EXPORT MATRIX (PNG & SVG) ────────────────────
  console.log('\n4) Cross-Platform 5-Device / Browser Export Matrix (PNG & SVG)');
  {
    const devices = [
      {
        label: 'Desktop Chrome',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        platform: 'Win32',
        maxTouchPoints: 0,
        canShareFiles: false,
        expectedMethod: 'desktop_blob_download'
      },
      {
        label: 'Desktop Edge',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
        platform: 'Win32',
        maxTouchPoints: 0,
        canShareFiles: false,
        expectedMethod: 'desktop_blob_download'
      },
      {
        label: 'iPad Safari (iPadOS 13+ Desktop UA)',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        canShareFiles: true,
        expectedMethod: 'mobile_export_sheet'
      },
      {
        label: 'iPhone Safari',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        platform: 'iPhone',
        maxTouchPoints: 5,
        canShareFiles: true,
        expectedMethod: 'mobile_export_sheet'
      },
      {
        label: 'Android Chrome',
        ua: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.135 Mobile Safari/537.36',
        platform: 'Linux armv8l',
        maxTouchPoints: 5,
        canShareFiles: true,
        expectedMethod: 'android_download_and_sheet'
      }
    ];

    const sampleBundesligaPage = StandingsRenderer.renderStandingsGraphicPages({
      template: 'individual_league_standings',
      orientation: 'long_format',
      standingsData: bundesligaPayload,
      inlineCrestMap: bundesligaCrestMap,
      embedOnly: true
    })[0];

    const origNavDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const origDoc = globalThis.document;
    const origUrl = globalThis.URL;

    // Lightweight DOM + Blob URL harness for device delivery matrix
    const createMockDom = () => {
      const elements = [];
      const clickedAnchors = [];
      const createdBlobUrls = [];
      const makeEl = (tag) => ({
        tagName: tag.toUpperCase(),
        id: '',
        style: {},
        attrs: {},
        innerHTML: '',
        children: [],
        listeners: {},
        setAttribute(k, v) { this.attrs[k] = v; },
        addEventListener(ev, fn) { this.listeners[ev] = fn; },
        appendChild(ch) { this.children.push(ch); return ch; },
        removeChild(ch) { this.children = this.children.filter(x => x !== ch); },
        remove() { const idx = elements.indexOf(this); if (idx >= 0) elements.splice(idx, 1); },
        querySelector() { return null; },
        click() { clickedAnchors.push({ href: this.href, download: this.download }); }
      });
      return {
        elements,
        clickedAnchors,
        createdBlobUrls,
        document: {
          body: {
            appendChild(el) { elements.push(el); return el; },
            removeChild(el) { const idx = elements.indexOf(el); if (idx >= 0) elements.splice(idx, 1); }
          },
          createElement: makeEl,
          getElementById(id) { return elements.find(e => e.id === id) || null; }
        }
      };
    };

    try {
      for (const dev of devices) {
        const mockDom = createMockDom();
        Object.defineProperty(globalThis, 'navigator', {
          configurable: true,
          value: {
            userAgent: dev.ua,
            platform: dev.platform,
            maxTouchPoints: dev.maxTouchPoints,
            share: dev.canShareFiles ? async () => {} : undefined,
            canShare: dev.canShareFiles ? () => true : undefined
          }
        });
        globalThis.document = mockDom.document;
        const origCreateObj = URL.createObjectURL;
        const origRevokeObj = URL.revokeObjectURL;
        URL.createObjectURL = (blob) => {
          const u = `blob:https://deeppredictbet.com/mock-${mockDom.createdBlobUrls.length + 1}-${blob.type}`;
          mockDom.createdBlobUrls.push(u);
          return u;
        };
        URL.revokeObjectURL = () => {};

        const profile = MobileExport.detectDeviceExportProfile();
        if (dev.label.includes('iPad')) assert.strictEqual(profile.isIPad, true, 'iPadOS desktop-class UA must detect isIPad=true');
        if (dev.label.includes('iPhone')) assert.strictEqual(profile.isIPhone, true, 'iPhone UA must detect isIPhone=true');
        if (dev.label.includes('Android')) assert.strictEqual(profile.isAndroid, true, 'Android UA must detect isAndroid=true');

        // Test SVG Export
        const svgBlob = MobileExport.createSvgBlob(sampleBundesligaPage.svg, sampleBundesligaPage.width, sampleBundesligaPage.height);
        const svgText = await svgBlob.text();
        assert.ok(svgText.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'SVG Blob must start with XML declaration');
        assert.ok(svgText.includes('xmlns="http://www.w3.org/2000/svg"'), 'SVG Blob must declare SVG namespace');
        assert.ok(!/<image[^>]+href="https?:\/\//i.test(svgText), 'Exported SVG Blob must contain zero external image URLs');

        const svgRes = await MobileExport.runLockedExport('SVG', async () => ({
          blob: svgBlob,
          width: sampleBundesligaPage.width,
          height: sampleBundesligaPage.height
        }), {
          filename: 'deeppredictbet-standings-ger-1.svg',
          title: 'Bundesliga Standings SVG'
        });
        assert.strictEqual(svgRes.ok, true);
        assert.strictEqual(svgRes.method, dev.expectedMethod, `${dev.label} SVG delivery method mismatch`);

        // Test PNG Export (binary PNG Blob)
        const fakePngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
        const pngBlob = new Blob([fakePngBytes], { type: 'image/png' });
        const pngRes = await MobileExport.runLockedExport('PNG', async () => ({
          blob: pngBlob,
          width: sampleBundesligaPage.width,
          height: sampleBundesligaPage.height
        }), {
          filename: 'deeppredictbet-standings-ger-1.png',
          title: 'Bundesliga Standings PNG'
        });
        assert.strictEqual(pngRes.ok, true);
        assert.strictEqual(pngRes.method, dev.expectedMethod, `${dev.label} PNG delivery method mismatch`);

        if (dev.expectedMethod === 'mobile_export_sheet') {
          const modal = mockDom.elements.find(e => e.id === 'dp-mobile-export-sheet');
          assert.ok(modal, `${dev.label} must mount Mobile Save & Share Sheet modal`);
          assert.ok(modal.children[0].innerHTML.includes('dp-exp-share-btn'), `${dev.label} modal must include native Share / Save to Photos button`);
          assert.ok(modal.children[0].innerHTML.includes('dp-exp-download-link'), `${dev.label} modal must include direct Blob Download link`);
          assert.ok(modal.children[0].innerHTML.includes('dp-exp-newtab-btn'), `${dev.label} modal must include Open Full View fallback`);
        } else {
          assert.ok(mockDom.clickedAnchors.some(a => a.download.endsWith('.svg') && a.href.startsWith('blob:')), `${dev.label} must download SVG via blob: URL`);
          assert.ok(mockDom.clickedAnchors.some(a => a.download.endsWith('.png') && a.href.startsWith('blob:')), `${dev.label} must download PNG via blob: URL`);
        }

        MobileExport.closeMobileExportSheet();
        URL.createObjectURL = origCreateObj;
        URL.revokeObjectURL = origRevokeObj;
        ok(`${dev.label}: PNG & SVG exports verified via ${dev.expectedMethod}`);
      }

      // Test Concurrency Lock (Prevents conflicting double-clicks)
      let releaseFirst;
      const p1 = MobileExport.runLockedExport('PNG', () => new Promise(resolve => {
        releaseFirst = () => resolve({ blob: new Blob(['x'], { type: 'image/png' }), width: 1080, height: 1350 });
      }), { filename: 'lock-test.png' });
      const p2 = await MobileExport.runLockedExport('PNG', async () => ({ blob: new Blob(['y'], { type: 'image/png' }) }), { filename: 'lock-test-2.png' });
      assert.strictEqual(p2.skipped, true, 'Concurrent second export click must be safely skipped');
      assert.strictEqual(p2.reason, 'export_in_progress');
      releaseFirst();
      await p1;
      assert.strictEqual(MobileExport.isExportBusy(), false, 'Export lock must release cleanly after completion');
      ok('Concurrency lock prevents conflicting repeated clicks & cleanly releases lock');
    } finally {
      if (origNavDescriptor) Object.defineProperty(globalThis, 'navigator', origNavDescriptor);
      globalThis.document = origDoc;
      globalThis.URL = origUrl;
    }
  }

  // ── 5. STATIC SOURCE AUDIT FOR STUDIO INTEGRATION & ZERO REGRESSIONS ──────
  console.log('\n5) Static Integration Audit Across Both Studios & Public Standings');
  {
    const rcSrc = fs.readFileSync(path.join(__dirname, '../js/resultsCentreEngine.js'), 'utf8');
    const msSrc = fs.readFileSync(path.join(__dirname, '../js/selectionsMediaStudioEngine.js'), 'utf8');
    const lfSrc = fs.readFileSync(path.join(__dirname, '../js/leagueFixturesGraphics.js'), 'utf8');
    const stSrc = fs.readFileSync(path.join(__dirname, '../js/standingsIntelligenceEngine.js'), 'utf8');
    const idxSrc = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

    assert.ok(idxSrc.includes('/js/mobileExportHelper.js?v='), 'index.html must load mobileExportHelper.js');
    assert.ok(rcSrc.includes('canExportGraphic') && rcSrc.includes('preloadAdminStandingsCrests'), 'resultsCentreEngine.js must unlock Standings downloads & preload crests');
    assert.ok(rcSrc.includes('DeepPredictMobileExport') && rcSrc.includes('rc-admin-share-mobile-btn'), 'resultsCentreEngine.js must integrate DeepPredictMobileExport & Share/Save control');
    assert.ok(msSrc.includes('DeepPredictMobileExport') && msSrc.includes('preloadStandingsCrestsAsDataUris') && msSrc.includes('share-png'), 'selectionsMediaStudioEngine.js must preload standings crests & use DeepPredictMobileExport');
    assert.ok(lfSrc.includes('DeepPredictMobileExport'), 'leagueFixturesGraphics.js must integrate DeepPredictMobileExport');
    assert.ok(stSrc.includes('dp-standings-admin-logo-audit') && stSrc.includes('admin && Array.isArray(data?.missingLogoMappings)'), 'standingsIntelligenceEngine.js must show missing-logo audit strictly to admins');
    assert.ok(!rcSrc.includes('setTimeout(() => URL.revokeObjectURL(url), 1000)'), 'Premature 1000ms Object URL revocation removed from resultsCentreEngine.js');
    assert.ok(!lfSrc.includes('setTimeout(() => URL.revokeObjectURL(url), 1000)'), 'Premature 1000ms Object URL revocation removed from leagueFixturesGraphics.js');
    ok('All 5 frontend modules & index.html verified for crest preloading, button unlocking & mobile export');
  }

  console.log('\n--------------------------------------------------------------------');
  console.log(`VERIFIED CLUB LOGO MAPPINGS TOTAL: ${totalClubMappingsVerified} across 6 competitions`);
  console.table(verificationSummary);
  console.log(`ALL ${passed} ASSERTIONS PASSED SUCCESSFULLY!`);
  console.log('--------------------------------------------------------------------\n');
}

main().catch(err => {
  console.error('\n[FAIL]', err);
  process.exit(1);
});
