/**
 * DeepPredictBet — Dynamic League & Tournament Standings Intelligence Centre (Frontend)
 *
 * Full-page responsive Standings & Statistical Intelligence workspace mounted at:
 *   - /standings
 *   - /standings/:competitionSlug
 *   - Linked directly from 🏆 Top Leagues Elite, 🌐 Country Directory A-Z & /leagues Hub
 *
 * Architectural Guarantees:
 *   - Central Competition Authority: Reads directly from window.UniversalCompetitionRegistry
 *     (🏆 Top Leagues — Elite + 🌐 Country Directory A-Z) merged with live /api/standings?mode=registry.
 *   - Adaptive competition format rendering:
 *       DOMESTIC_LEAGUE | LEAGUE_PHASE | MULTI_GROUP | KNOCKOUT_CUP
 *   - Official club logos & competition logos, qualification/promotion/relegation zone strips,
 *     recent form pills with hover scores, and next upcoming fixture.
 *   - 9 Expandable Advanced Statistical Intelligence panels:
 *       Top Scorers | Top Assists | Clean Sheets | Best Defense | Best Attack |
 *       Home Table | Away Table | Form Table (Last 5) | Streaks & Unbeaten Runs.
 *   - Honest freshness & provider health indicators (NEVER mispresents stale or unavailable data).
 *   - Zero internal infrastructure or telemetry strings exposed to ordinary visitors.
 *   - Admin-only manual refresh & 1-click handoff to Standings Graphic Studio (never auto-publishes).
 */

(function (root) {
  'use strict';

  const NEUTRAL_CREST_SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCIgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4Ij48cGF0aCBkPSJNMjQgNCBMNDAgMTAgTDQwIDI0IEM0MCAzMyAzMyA0MSAyNCA0NCBDMTUgNDEgOCAzMyA4IDI0IEw4IDEwIFoiIGZpbGw9IiMxZTI5M2IiIHN0cm9rZT0iIzM4YmRmOCIgc3Ryb2tlLXdpZHRoPSIyIi8+PGNpcmNsZSBjeD0iMjQiIGN5PSIyMiIgcj0iOSIgZmlsbD0iIzBmMTcyYSIgc3Ryb2tlPSIjNjBhNWZhIiBzdHJva2Utd2lkdGg9IjEuNSIvPjxjaXJjbGUgY3g9IjI0IiBjeT0iMjIiIHI9IjMiIGZpbGw9IiM2MGE1ZmEiLz48L3N2Zz4=';

  const FEATURED_SHORTCUTS = [
    { slug: 'eng.1', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League' },
    { slug: 'esp.1', label: '🇪🇸 LaLiga' },
    { slug: 'ita.1', label: '🇮🇹 Serie A' },
    { slug: 'ger.1', label: '🇩🇪 Bundesliga' },
    { slug: 'fra.1', label: '🇫🇷 Ligue 1' },
    { slug: 'uefa.champions', label: '🏆 Champions League' },
    { slug: 'uefa.europa', label: '🟠 Europa League' },
    { slug: 'uefa.europa.conf', label: '🟢 Conference League' },
    { slug: 'fifa.world', label: '🌍 World Cup' },
    { slug: 'caf.nations', label: '🌍 AFCON' },
    { slug: 'caf.champions', label: '🌍 CAF CL' },
    { slug: 'eng.fa', label: '🏆 FA Cup' },
    { slug: 'ksa.1', label: '🇸🇦 Saudi Pro' },
    { slug: 'usa.1', label: '🇺🇸 MLS' }
  ];

  const STAT_TABS = [
    { id: 'scorers',      label: '⚽ Top Scorers' },
    { id: 'assists',      label: '🎯 Top Assists' },
    { id: 'clean_sheets', label: '🧤 Clean Sheets' },
    { id: 'defense',      label: '🛡️ Best Defense' },
    { id: 'attack',       label: '🔥 Best Attack' },
    { id: 'home',         label: '🏠 Home Table' },
    { id: 'away',         label: '✈️ Away Table' },
    { id: 'form',         label: '📈 Form Table' },
    { id: 'streaks',      label: '⚡ Streaks & Runs' }
  ];

  const state = {
    mountId: 'view-standings',
    directoryMode: 'top_elite', // 'top_elite' | 'tournaments' | 'country_az' | 'cups' | 'all'
    searchQuery: '',
    selectedCountry: 'ALL',
    selectedCompKey: 'eng.1',
    selectedCompQuery: { slug: 'eng.1', league: '39', country: 'England', name: 'Premier League' },
    selectedSeason: '',
    tableMode: 'confirmed', // 'confirmed' | 'live'
    activeStatTab: 'scorers',
    statsPanelExpanded: true,
    loading: false,
    error: null,
    data: null,
    registryCatalog: [],
    providerRegistryLoaded: false,
    cacheByKey: new Map()
  };

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isCurrentUserAdmin() {
    try {
      if (root.AuthManager && typeof root.AuthManager.isAdmin === 'function') {
        return Boolean(root.AuthManager.isAdmin());
      }
      if (typeof localStorage !== 'undefined') {
        const role = String(localStorage.getItem('userRole') || '').toLowerCase();
        const email = String(localStorage.getItem('currentUserEmail') || '').toLowerCase();
        if (role === 'admin' || email === 'admin@deeppredictbet.com' || email === 'egeruennamdi@gmail.com') return true;
      }
    } catch (e) {}
    return false;
  }

  function getAdminAuthHeader() {
    try {
      if (typeof localStorage !== 'undefined') {
        const sess = localStorage.getItem('deeppredict_session_token') || localStorage.getItem('sessionId') || localStorage.getItem('adminPasskey') || '';
        if (sess) return `Bearer ${sess}`;
      }
    } catch (e) {}
    return '';
  }

  function formatRelativeTime(isoStr) {
    if (!isoStr) return 'Pending sync';
    const ms = Date.parse(isoStr);
    if (!Number.isFinite(ms)) return 'Pending sync';
    const diffSec = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const mins = Math.round(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 48) return `${hrs}h ago`;
    return new Date(ms).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatFixtureDateShort(isoStr) {
    if (!isoStr) return 'TBD';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return 'TBD';
    try {
      return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    } catch (e) {
      return isoStr.slice(5, 16).replace('T', ' ');
    }
  }

  function resolveCompAccent(comp = {}) {
    const cte = root.CompetitionThemeEngine || (typeof globalThis !== 'undefined' ? globalThis.CompetitionThemeEngine : null);
    if (cte && typeof cte.resolveThemeForCompetition === 'function') {
      const th = cte.resolveThemeForCompetition({
        competitionId: comp.apiId ?? comp.externalProviderId ?? null,
        slug: comp.espnSlug || comp.slug || '',
        name: comp.name || ''
      });
      if (th) return th;
    }
    return { primary: '#2563eb', primaryBright: '#38bdf8', secondary: '#10b981', glowColor: '#2563eb' };
  }

  /**
   * Builds the unified competition directory directly from:
   *  1. window.UniversalCompetitionRegistry (🏆 Top Leagues Elite + 🌐 Country Directory A-Z)
   *  2. Live backend /api/standings?mode=registry coverage metadata
   */
  function getUnifiedCompetitionsList() {
    const map = new Map();
    const ucr = root.UniversalCompetitionRegistry || (typeof globalThis !== 'undefined' ? globalThis.UniversalCompetitionRegistry : null);
    if (ucr && typeof ucr.getAllCompetitions === 'function') {
      const all = ucr.getAllCompetitions() || [];
      for (const c of all) {
        const key = c.espnSlug ? c.espnSlug.toLowerCase() : (c.externalProviderId ? `api-${c.externalProviderId}` : c.internalId);
        if (!key || map.has(key)) continue;
        map.set(key, {
          key,
          id: c.internalId || key,
          apiId: c.externalProviderId || null,
          espnSlug: c.espnSlug ? c.espnSlug.toLowerCase() : null,
          name: c.name,
          country: c.country || 'World',
          tier: c.tier || 'TIER_1',
          competitionType: c.competitionType || 'domestic_league',
          structure: c.structure || 'regular_league',
          inTopLeaguesElite: Boolean(c.sources?.inTopLeaguesElite || c.inTopLeaguesElite),
          inCountryDirectory: Boolean(c.sources?.inCountryDirectory || c.inCountryDirectory),
          logoUrl: c.logoUrl || (c.externalProviderId ? `https://media.api-sports.io/football/leagues/${c.externalProviderId}.png` : null),
          liveMapped: Boolean(c.espnSlug || c.externalProviderId),
          priority: c.sources?.inTopLeaguesElite ? 10 : 80
        });
      }
    }

    // Merge server-reported registry metadata (adds live coverage badges & ensures zero missing provider leagues)
    for (const sc of (state.registryCatalog || [])) {
      const key = sc.espnSlug ? sc.espnSlug.toLowerCase() : (sc.apiId ? `api-${sc.apiId}` : sc.id);
      const existing = map.get(key);
      if (existing) {
        existing.synced = sc.synced || existing.synced || null;
        existing.expectedFormat = sc.expectedFormat || existing.expectedFormat;
        existing.priority = Math.min(existing.priority || 99, sc.priority || 99);
        existing.liveMapped = Boolean(sc.espnSlug || sc.apiId || existing.liveMapped);
      } else {
        map.set(key, {
          key,
          id: sc.id,
          apiId: sc.apiId || null,
          espnSlug: sc.espnSlug || null,
          name: sc.name,
          country: sc.country || 'World',
          tier: sc.tier || 'TIER_1',
          competitionType: sc.competitionType || 'domestic_league',
          structure: sc.expectedFormat === 'KNOCKOUT_CUP' ? 'knockout_cup' : (sc.expectedFormat === 'LEAGUE_PHASE' ? 'league_phase' : 'regular_league'),
          expectedFormat: sc.expectedFormat,
          inTopLeaguesElite: Boolean(sc.inTopLeaguesElite),
          inCountryDirectory: Boolean(sc.inCountryDirectory),
          logoUrl: sc.apiId ? `https://media.api-sports.io/football/leagues/${sc.apiId}.png` : null,
          liveMapped: Boolean(sc.espnSlug || sc.apiId),
          synced: sc.synced || null,
          priority: sc.priority || 99
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      (Number(b.liveMapped) - Number(a.liveMapped)) ||
      ((a.priority || 99) - (b.priority || 99)) ||
      String(a.name).localeCompare(String(b.name))
    );
  }

  function getFilteredCompetitions() {
    let list = getUnifiedCompetitionsList();
    if (state.directoryMode === 'top_elite') {
      list = list.filter(c => c.inTopLeaguesElite);
    } else if (state.directoryMode === 'tournaments') {
      list = list.filter(c => c.competitionType === 'international_club' || c.competitionType === 'international_national' || c.structure === 'league_phase' || c.structure === 'group_stage');
    } else if (state.directoryMode === 'cups') {
      list = list.filter(c => c.competitionType === 'domestic_cup' || c.structure === 'knockout_cup');
    } else if (state.directoryMode === 'country_az') {
      if (state.selectedCountry && state.selectedCountry !== 'ALL') {
        list = list.filter(c => String(c.country || '').toLowerCase() === state.selectedCountry.toLowerCase());
      }
    }

    const q = String(state.searchQuery || '').trim().toLowerCase();
    if (q) {
      list = list.filter(c =>
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.country || '').toLowerCase().includes(q) ||
        String(c.espnSlug || '').toLowerCase().includes(q)
      );
    }
    return list;
  }

  function getCountriesList() {
    const set = new Set();
    for (const c of getUnifiedCompetitionsList()) {
      if (c.country) set.add(c.country);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  async function ensureProviderRegistryLoaded() {
    if (state.providerRegistryLoaded) return;
    state.providerRegistryLoaded = true;
    try {
      const res = await fetch('/api/standings?mode=registry');
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.competitions)) {
          state.registryCatalog = json.competitions;
          render();
        }
      }
    } catch (e) {}
  }

  async function loadStandingsForSelection({ forceRefresh = false } = {}) {
    const q = state.selectedCompQuery || { slug: 'eng.1' };
    const seasonPart = state.selectedSeason ? `&season=${encodeURIComponent(state.selectedSeason)}` : '';
    const cacheKey = `${q.slug || q.league || q.name}|${q.country || ''}|${state.selectedSeason || 'current'}`;

    if (!forceRefresh && state.cacheByKey.has(cacheKey)) {
      state.data = state.cacheByKey.get(cacheKey);
      state.loading = false;
      state.error = null;
      render();
      return state.data;
    }

    state.loading = true;
    state.error = null;
    render();

    try {
      let json = null;
      if (forceRefresh && isCurrentUserAdmin()) {
        const authHdr = getAdminAuthHeader();
        if (authHdr) {
          const postRes = await fetch('/api/standings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': authHdr },
            body: JSON.stringify({
              action: 'refresh',
              slug: q.slug || '',
              league: q.league || '',
              country: q.country || '',
              name: q.name || '',
              season: state.selectedSeason || null,
              includeStats: true,
              includeLeaders: true
            })
          });
          if (postRes.ok) json = await postRes.json();
        }
      }

      if (!json) {
        const params = new URLSearchParams();
        if (q.slug) params.set('slug', q.slug);
        if (q.league) params.set('league', String(q.league));
        if (q.country) params.set('country', q.country);
        if (q.name) params.set('name', q.name);
        if (state.selectedSeason) params.set('season', String(state.selectedSeason));
        params.set('includeStats', '1');
        params.set('includeLeaders', '1');
        if (forceRefresh) params.set('nocache', '1');

        const res = await fetch(`/api/standings?${params.toString()}`);
        if (!res.ok) throw new Error(`Unable to retrieve standings (status ${res.status})`);
        json = await res.json();
      }

      state.data = json;
      state.cacheByKey.set(cacheKey, json);
      state.loading = false;
      render();
      return json;
    } catch (err) {
      state.loading = false;
      state.error = 'Standings data is temporarily unreachable. Please try refreshing shortly.';
      render();
      return null;
    }
  }

  // ── INTERACTION HANDLERS ──────────────────────────────────────────────────

  function setDirectoryMode(mode) {
    state.directoryMode = mode;
    render();
  }

  function setSearchQuery(q) {
    state.searchQuery = String(q || '');
    render();
  }

  function setCountryFilter(country) {
    state.selectedCountry = country || 'ALL';
    if (country && country !== 'ALL') {
      state.directoryMode = 'country_az';
      const first = getFilteredCompetitions()[0];
      if (first) selectCompetition(first.key);
      else render();
    } else {
      render();
    }
  }

  function selectCompetition(compKey, explicitMeta = null) {
    const list = getUnifiedCompetitionsList();
    const hit = list.find(c =>
      c.key === compKey ||
      c.espnSlug === compKey ||
      String(c.apiId) === String(compKey) ||
      String(c.name).toLowerCase() === String(compKey || '').toLowerCase()
    );

    if (hit) {
      state.selectedCompKey = hit.key;
      state.selectedCompQuery = {
        slug: hit.espnSlug || '',
        league: hit.apiId ? String(hit.apiId) : hit.name,
        country: hit.country || '',
        name: hit.name || ''
      };
    } else if (explicitMeta) {
      state.selectedCompKey = explicitMeta.slug || explicitMeta.league || explicitMeta.name || 'custom';
      state.selectedCompQuery = {
        slug: explicitMeta.slug || '',
        league: explicitMeta.league || explicitMeta.name || '',
        country: explicitMeta.country || '',
        name: explicitMeta.name || explicitMeta.league || ''
      };
    } else {
      state.selectedCompKey = String(compKey || 'eng.1');
      state.selectedCompQuery = {
        slug: /^[a-z]{2,12}\.[a-z0-9._-]+$/i.test(String(compKey)) ? String(compKey).toLowerCase() : '',
        league: String(compKey || ''),
        country: '',
        name: String(compKey || '')
      };
    }

    state.selectedSeason = '';
    loadStandingsForSelection({ forceRefresh: false });
  }

  function setSeason(year) {
    state.selectedSeason = year ? String(year) : '';
    loadStandingsForSelection({ forceRefresh: false });
  }

  function setTableMode(mode) {
    state.tableMode = mode === 'live' ? 'live' : 'confirmed';
    render();
  }

  function setStatTab(tabId) {
    state.activeStatTab = tabId;
    state.statsPanelExpanded = true;
    render();
  }

  function toggleStatsPanel() {
    state.statsPanelExpanded = !state.statsPanelExpanded;
    render();
  }

  function manualRefresh() {
    loadStandingsForSelection({ forceRefresh: true });
  }

  /**
   * 1-Click Admin Handoff to Graphics Studio (NEVER auto-publishes; opens for review & manual approval).
   */
  function openInGraphicsStudio(templateId = 'individual_league_standings') {
    const slug = state.data?.competition?.espnSlug || state.selectedCompQuery.slug || 'eng.1';
    const season = state.data?.season || state.selectedSeason || '';
    if (root.FootballResultsCentreEngine && typeof root.FootballResultsCentreEngine.adminLaunchStandingsGraphic === 'function') {
      root.FootballResultsCentreEngine.adminLaunchStandingsGraphic({
        template: templateId,
        slug,
        season,
        standingsData: state.data
      });
    }
    if (typeof root.navigateTo === 'function') {
      root.navigateTo('/admin');
    }
  }

  // ── UI RENDERING HELPERS ──────────────────────────────────────────────────

  function renderLogoImg(url, alt, size = 24) {
    const safeUrl = (url && (/^https?:\/\//i.test(url) || /^data:image\//i.test(url))) ? url : NEUTRAL_CREST_SVG;
    return `<img src="${escHtml(safeUrl)}" alt="${escHtml(alt)}" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;flex-shrink:0;display:inline-block;" onerror="this.onerror=null;this.src='${NEUTRAL_CREST_SVG}';">`;
  }

  function renderFormPillsHtml(formArr, formDetails = []) {
    if (!Array.isArray(formArr) || formArr.length === 0) {
      return '<span style="color:#64748b;font-size:0.74rem;">—</span>';
    }
    return `<div style="display:inline-flex;gap:3px;align-items:center;">${formArr.slice(-5).map((ch, i) => {
      const c = String(ch).toUpperCase();
      const bg = c === 'W' ? '#16a34a' : (c === 'L' ? '#dc2626' : '#64748b');
      const det = formDetails[i];
      const title = det ? `${det.venue === 'H' ? 'vs' : '@'} ${det.opponent} (${det.score})` : c;
      return `<span title="${escHtml(title)}" style="display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;border-radius:5px;background:${bg};color:#ffffff;font-size:0.65rem;font-weight:900;">${escHtml(c)}</span>`;
    }).join('')}</div>`;
  }

  function renderNextFixtureCell(nf) {
    if (!nf || !nf.opponentName) {
      return '<span style="color:#475569;font-size:0.72rem;">—</span>';
    }
    const haBadge = nf.isHome
      ? '<span style="font-size:0.62rem;padding:1px 4px;border-radius:4px;background:rgba(16,185,129,0.18);color:#6ee7b7;font-weight:800;">H</span>'
      : '<span style="font-size:0.62rem;padding:1px 4px;border-radius:4px;background:rgba(56,189,248,0.18);color:#7dd3fc;font-weight:800;">A</span>';
    return `
      <div title="${escHtml(`${nf.isHome ? 'Home vs' : 'Away at'} ${nf.opponentName} · ${formatFixtureDateShort(nf.date)}`)}" style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap;">
        ${haBadge}
        ${renderLogoImg(nf.opponentLogo, nf.opponentName, 18)}
        <span style="font-size:0.72rem;color:#cbd5e1;font-weight:700;max-width:96px;overflow:hidden;text-overflow:ellipsis;">${escHtml(nf.opponentName)}</span>
      </div>
    `;
  }

  function applyProvisionalLiveOverlay(rows) {
    if (state.tableMode !== 'live') return rows;
    return rows.map(r => {
      if (!r.isLive || !r.liveMatchInfo) return r;
      const parts = String(r.liveMatchInfo.score || '').split('-').map(x => Number(x.trim()));
      if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return r;
      const [gfLive, gaLive] = parts;
      const deltaPts = gfLive > gaLive ? 3 : (gfLive === gaLive ? 1 : 0);
      return {
        ...r,
        matchesPlayed: r.matchesPlayed + 1,
        wins: r.wins + (gfLive > gaLive ? 1 : 0),
        draws: r.draws + (gfLive === gaLive ? 1 : 0),
        losses: r.losses + (gfLive < gaLive ? 1 : 0),
        goalsFor: r.goalsFor + gfLive,
        goalsAgainst: r.goalsAgainst + gaLive,
        goalDiff: r.goalDiff + (gfLive - gaLive),
        points: r.points + deltaPts,
        _provisionalAdjusted: true
      };
    });
  }

  function renderStandardTableBlock(rows, accent, { compact = false } = {}) {
    const effectiveRows = applyProvisionalLiveOverlay(rows);
    const hasForm = effectiveRows.some(r => Array.isArray(r.form) && r.form.length > 0);
    const hasNext = !compact && effectiveRows.some(r => r.nextFixture && r.nextFixture.opponentName);

    const legendMap = new Map();
    for (const r of effectiveRows) {
      if (r.zoneColor && r.zoneLabel && !legendMap.has(r.zoneLabel)) {
        legendMap.set(r.zoneLabel, r.zoneColor);
      }
    }

    return `
      <div style="overflow-x:auto;-webkit-overflow-scrolling:touch;width:100%;">
        <table class="dp-standings-table" style="width:100%;min-width:${compact ? '420px' : '740px'};border-collapse:collapse;font-family:Inter,system-ui,sans-serif;">
          <thead>
            <tr style="background:rgba(10,18,36,0.95);border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.6px;color:#94a3b8;">
              <th style="padding:11px 8px;text-align:center;width:40px;">Pos</th>
              <th style="padding:11px 10px;text-align:left;">Club</th>
              <th style="padding:11px 6px;text-align:center;width:36px;" title="Matches Played">P</th>
              <th style="padding:11px 6px;text-align:center;width:36px;" title="Wins">W</th>
              <th style="padding:11px 6px;text-align:center;width:36px;" title="Draws">D</th>
              <th style="padding:11px 6px;text-align:center;width:36px;" title="Losses">L</th>
              ${!compact ? '<th style="padding:11px 6px;text-align:center;width:40px;" title="Goals Scored">GF</th><th style="padding:11px 6px;text-align:center;width:40px;" title="Goals Conceded">GA</th>' : ''}
              <th style="padding:11px 6px;text-align:center;width:46px;" title="Goal Difference">GD</th>
              <th style="padding:11px 8px;text-align:center;width:54px;color:#fbbf24;" title="Points">PTS</th>
              ${hasForm && !compact ? '<th style="padding:11px 8px;text-align:center;width:118px;">Form</th>' : ''}
              ${hasNext ? '<th style="padding:11px 10px;text-align:left;width:148px;">Next Fixture</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${effectiveRows.map((r, idx) => {
              const gdStr = r.goalDiff > 0 ? `+${r.goalDiff}` : `${r.goalDiff}`;
              const gdColor = r.goalDiff > 0 ? '#34d399' : (r.goalDiff < 0 ? '#f87171' : '#94a3b8');
              const rowBg = idx % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent';
              const borderStyle = r.zoneColor ? `4px solid ${r.zoneColor}` : '4px solid transparent';
              const livePill = r.isLive && r.liveMatchInfo
                ? `<span style="font-size:0.62rem;background:rgba(239,68,68,0.2);color:#fca5a5;border:1px solid rgba(239,68,68,0.45);border-radius:6px;padding:1px 6px;font-weight:800;margin-left:6px;">● LIVE ${escHtml(r.liveMatchInfo.score)}</span>`
                : '';
              const dedPill = r.deductions && Number(r.deductions) !== 0
                ? `<span title="Points Deduction" style="font-size:0.62rem;color:#fb923c;margin-left:4px;font-weight:800;">(${escHtml(r.deductions)})</span>`
                : '';

              return `
                <tr style="background:${rowBg};border-bottom:1px solid rgba(255,255,255,0.05);border-left:${borderStyle};" title="${escHtml(r.zoneLabel || '')}">
                  <td style="padding:10px 8px;text-align:center;font-weight:900;font-size:0.84rem;color:${r.zoneColor || '#e2e8f0'};">${r.rank}</td>
                  <td style="padding:10px 10px;white-space:nowrap;">
                    <div style="display:inline-flex;align-items:center;gap:9px;">
                      ${renderLogoImg(r.logo, r.name, compact ? 20 : 24)}
                      <span style="font-weight:800;color:#ffffff;font-size:${compact ? '0.8rem' : '0.86rem'};">${escHtml(r.name)}</span>
                      ${dedPill}${livePill}
                    </div>
                  </td>
                  <td style="padding:10px 6px;text-align:center;color:#e2e8f0;font-size:0.82rem;font-weight:700;">${r.matchesPlayed}</td>
                  <td style="padding:10px 6px;text-align:center;color:#34d399;font-size:0.82rem;font-weight:800;">${r.wins}</td>
                  <td style="padding:10px 6px;text-align:center;color:#94a3b8;font-size:0.82rem;font-weight:700;">${r.draws}</td>
                  <td style="padding:10px 6px;text-align:center;color:#f87171;font-size:0.82rem;font-weight:700;">${r.losses}</td>
                  ${!compact ? `<td style="padding:10px 6px;text-align:center;color:#cbd5e1;font-size:0.82rem;">${r.goalsFor}</td><td style="padding:10px 6px;text-align:center;color:#cbd5e1;font-size:0.82rem;">${r.goalsAgainst}</td>` : ''}
                  <td style="padding:10px 6px;text-align:center;font-weight:800;font-size:0.82rem;color:${gdColor};">${gdStr}</td>
                  <td style="padding:10px 8px;text-align:center;font-weight:900;font-size:0.9rem;color:#fde68a;background:rgba(251,191,36,0.08);">${r.points}</td>
                  ${hasForm && !compact ? `<td style="padding:10px 8px;text-align:center;white-space:nowrap;">${renderFormPillsHtml(r.form, r.formDetails)}</td>` : ''}
                  ${hasNext ? `<td style="padding:10px 10px;">${renderNextFixtureCell(r.nextFixture)}</td>` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      ${legendMap.size > 0 ? `
        <div style="display:flex;flex-wrap:wrap;gap:14px;padding:12px 16px;background:rgba(7,12,24,0.85);border-top:1px solid rgba(148,163,184,0.14);font-size:0.73rem;color:#cbd5e1;">
          ${Array.from(legendMap.entries()).map(([label, color]) => `
            <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;">
              <span style="width:10px;height:10px;border-radius:3px;background:${color};display:inline-block;"></span>
              ${escHtml(label)}
            </span>
          `).join('')}
        </div>
      ` : ''}
    `;
  }

  function renderKnockoutBracketView(bracket, accent) {
    if (!bracket) return '';
    const rounds = Array.isArray(bracket.rounds) ? bracket.rounds : [];
    const curTies = Array.isArray(bracket.currentRoundTies) ? bracket.currentRoundTies : [];

    return `
      <div style="padding:20px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:18px;padding:14px 16px;border-radius:12px;background:rgba(168,85,247,0.12);border:1px solid rgba(168,85,247,0.35);">
          <div>
            <div style="font-size:0.72rem;font-weight:900;color:#d8b4fe;text-transform:uppercase;letter-spacing:0.8px;">KNOCKOUT CUP FORMAT DETECTED</div>
            <div style="font-size:0.88rem;color:#f1f5f9;font-weight:700;margin-top:2px;">Official Round Progression &amp; Knockout Bracket (No artificial league table generated)</div>
          </div>
          <span style="font-size:0.76rem;font-weight:900;color:#ffffff;background:rgba(168,85,247,0.3);padding:5px 12px;border-radius:999px;">${bracket.totalRounds || rounds.length} Official Rounds</span>
        </div>

        <!-- Round Progression Stepper -->
        ${rounds.length > 0 ? `
          <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px;margin-bottom:18px;">
            ${rounds.map((rd, idx) => `
              <div style="flex:0 0 auto;min-width:140px;padding:10px 14px;border-radius:10px;background:rgba(15,23,42,0.9);border:1px solid ${idx === rounds.length - 1 ? accent.primaryBright : 'rgba(148,163,184,0.2)'};">
                <div style="font-size:0.66rem;color:#94a3b8;font-weight:800;text-transform:uppercase;">Stage ${idx + 1}</div>
                <div style="font-size:0.84rem;color:#ffffff;font-weight:900;margin-top:2px;">${escHtml(rd.roundName)}</div>
                <div style="font-size:0.72rem;color:#38bdf8;font-weight:700;margin-top:4px;">${rd.totalTies > 0 ? `${rd.totalTies} Ties` : 'Scheduled'}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <!-- Active / Recent Knockout Ties -->
        ${curTies.length > 0 ? `
          <h4 style="margin:0 0 12px 0;font-size:0.86rem;font-weight:900;color:#7dd3fc;text-transform:uppercase;letter-spacing:0.6px;">Latest Verified Knockout Fixtures &amp; Progression</h4>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;margin-bottom:20px;">
            ${curTies.map(tie => `
              <div style="padding:14px;border-radius:12px;background:rgba(10,18,36,0.92);border:1px solid rgba(56,189,248,0.25);">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.68rem;color:#94a3b8;font-weight:800;margin-bottom:10px;">
                  <span>${escHtml(tie.roundName)}</span>
                  <span style="color:${tie.isLive ? '#f87171' : (tie.completed ? '#34d399' : '#7dd3fc')};">${escHtml(tie.status)}</span>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:8px;background:${tie.homeTeam.winner ? 'rgba(16,185,129,0.14)' : 'rgba(255,255,255,0.03)'};">
                    <span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:0.84rem;color:${tie.homeTeam.winner ? '#6ee7b7' : '#f8fafc'};">
                      ${renderLogoImg(tie.homeTeam.logo, tie.homeTeam.name, 20)} ${escHtml(tie.homeTeam.name)}
                    </span>
                    <strong style="font-size:0.95rem;color:#ffffff;">${tie.homeTeam.score != null ? escHtml(tie.homeTeam.score) : '—'}</strong>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:8px;background:${tie.awayTeam.winner ? 'rgba(16,185,129,0.14)' : 'rgba(255,255,255,0.03)'};">
                    <span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:0.84rem;color:${tie.awayTeam.winner ? '#6ee7b7' : '#f8fafc'};">
                      ${renderLogoImg(tie.awayTeam.logo, tie.awayTeam.name, 20)} ${escHtml(tie.awayTeam.name)}
                    </span>
                    <strong style="font-size:0.95rem;color:#ffffff;">${tie.awayTeam.score != null ? escHtml(tie.awayTeam.score) : '—'}</strong>
                  </div>
                </div>
                ${tie.advancingTeam ? `<div style="margin-top:8px;font-size:0.7rem;font-weight:900;color:#34d399;">✓ QUALIFIED / ADVANCES: ${escHtml(tie.advancingTeam)}</div>` : `<div style="margin-top:8px;font-size:0.7rem;color:#94a3b8;">Kickoff: ${escHtml(formatFixtureDateShort(tie.date))}</div>`}
              </div>
            `).join('')}
          </div>
        ` : ''}

        <!-- Round Ties Breakdown -->
        ${rounds.filter(r => Array.isArray(r.ties) && r.ties.length > 0).map(rd => `
          <div style="margin-top:16px;">
            <h4 style="margin:0 0 10px 0;font-size:0.82rem;font-weight:900;color:#cbd5e1;text-transform:uppercase;">${escHtml(rd.roundName)} (${rd.totalTies} Official Ties)</h4>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px;">
              ${rd.ties.map(t => `
                <div style="padding:10px 12px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.18);display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.78rem;font-weight:800;color:${t.homeTeam.winner ? '#34d399' : '#f8fafc'};">
                    <span style="display:inline-flex;align-items:center;gap:6px;">${renderLogoImg(t.homeTeam.logo, t.homeTeam.name, 18)} ${escHtml(t.homeTeam.name)}</span>
                    ${t.homeTeam.winner ? '<span style="font-size:0.65rem;color:#34d399;">ADVANCES ✓</span>' : ''}
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.78rem;font-weight:800;color:${t.awayTeam.winner ? '#34d399' : '#f8fafc'};">
                    <span style="display:inline-flex;align-items:center;gap:6px;">${renderLogoImg(t.awayTeam.logo, t.awayTeam.name, 18)} ${escHtml(t.awayTeam.name)}</span>
                    ${t.awayTeam.winner ? '<span style="font-size:0.65rem;color:#34d399;">ADVANCES ✓</span>' : ''}
                  </div>
                  <div style="font-size:0.68rem;color:#94a3b8;">${escHtml(formatFixtureDateShort(t.date))}</div>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderAdvancedStatsPanel(data) {
    const adv = data?.advancedStats || {};
    const tab = state.activeStatTab;

    function emptyNotice(label) {
      return `<div style="padding:22px;text-align:center;color:#94a3b8;font-size:0.84rem;">Official ${escHtml(label)} are not supplied by the data provider for this competition/season.</div>`;
    }

    let bodyHtml = '';
    if (tab === 'scorers') {
      const list = data.topScorers || adv.topScorers || [];
      bodyHtml = list.length === 0 ? emptyNotice('Top Goal Scorers') : `
        <div style="overflow-x:auto;">
          <table style="width:100%;min-width:520px;border-collapse:collapse;">
            <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
              <th style="padding:9px;text-align:center;width:44px;">#</th>
              <th style="padding:9px;text-align:left;">Player</th>
              <th style="padding:9px;text-align:left;">Club</th>
              <th style="padding:9px;text-align:center;width:70px;">Apps</th>
              <th style="padding:9px;text-align:center;width:84px;color:#fbbf24;">Goals</th>
            </tr></thead>
            <tbody>
              ${list.map(p => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                  <td style="padding:9px;text-align:center;font-weight:900;color:${p.rank <= 3 ? '#fbbf24' : '#94a3b8'};">${p.rank}</td>
                  <td style="padding:9px;font-weight:800;color:#ffffff;">${escHtml(p.playerName)} ${p.position ? `<span style="font-size:0.68rem;color:#94a3b8;">(${escHtml(p.position)})</span>` : ''}</td>
                  <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:7px;font-size:0.82rem;color:#cbd5e1;font-weight:700;">${renderLogoImg(p.teamLogo, p.teamName, 20)} ${escHtml(p.teamName || '—')}</span></td>
                  <td style="padding:9px;text-align:center;color:#94a3b8;font-weight:700;">${p.matches ?? '—'}</td>
                  <td style="padding:9px;text-align:center;font-weight:900;font-size:0.95rem;color:#34d399;">${p.goals}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'assists') {
      const list = data.topAssists || adv.topAssists || [];
      bodyHtml = list.length === 0 ? emptyNotice('Top Assist Providers') : `
        <div style="overflow-x:auto;">
          <table style="width:100%;min-width:520px;border-collapse:collapse;">
            <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
              <th style="padding:9px;text-align:center;width:44px;">#</th>
              <th style="padding:9px;text-align:left;">Player</th>
              <th style="padding:9px;text-align:left;">Club</th>
              <th style="padding:9px;text-align:center;width:70px;">Apps</th>
              <th style="padding:9px;text-align:center;width:84px;color:#38bdf8;">Assists</th>
            </tr></thead>
            <tbody>
              ${list.map(p => `
                <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                  <td style="padding:9px;text-align:center;font-weight:900;color:${p.rank <= 3 ? '#38bdf8' : '#94a3b8'};">${p.rank}</td>
                  <td style="padding:9px;font-weight:800;color:#ffffff;">${escHtml(p.playerName)}</td>
                  <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:7px;font-size:0.82rem;color:#cbd5e1;font-weight:700;">${renderLogoImg(p.teamLogo, p.teamName, 20)} ${escHtml(p.teamName || '—')}</span></td>
                  <td style="padding:9px;text-align:center;color:#94a3b8;font-weight:700;">${p.matches ?? '—'}</td>
                  <td style="padding:9px;text-align:center;font-weight:900;font-size:0.95rem;color:#38bdf8;">${p.assists}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`;
    } else if (tab === 'clean_sheets') {
      const list = adv.cleanSheetsRanking || [];
      bodyHtml = list.length === 0 ? emptyNotice('Clean-Sheet Rankings') : `
        <div style="overflow-x:auto;"><table style="width:100%;min-width:500px;border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
            <th style="padding:9px;text-align:center;width:44px;">#</th><th style="padding:9px;text-align:left;">Club</th>
            <th style="padding:9px;text-align:center;">Played</th><th style="padding:9px;text-align:center;">GA</th>
            <th style="padding:9px;text-align:center;">CS %</th><th style="padding:9px;text-align:center;color:#34d399;">Clean Sheets</th>
          </tr></thead><tbody>
          ${list.map(c => `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
            <td style="padding:9px;text-align:center;font-weight:900;color:#94a3b8;">${c.rank}</td>
            <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;color:#fff;">${renderLogoImg(c.logo, c.name, 20)} ${escHtml(c.name)}</span></td>
            <td style="padding:9px;text-align:center;color:#cbd5e1;">${c.matchesPlayed}</td>
            <td style="padding:9px;text-align:center;color:#cbd5e1;">${c.goalsAgainst}</td>
            <td style="padding:9px;text-align:center;color:#7dd3fc;font-weight:800;">${c.cleanSheetPct}%</td>
            <td style="padding:9px;text-align:center;font-weight:900;color:#34d399;font-size:0.94rem;">${c.cleanSheets}</td>
          </tr>`).join('')}
        </tbody></table></div>`;
    } else if (tab === 'defense') {
      const list = adv.bestDefense || [];
      bodyHtml = list.length === 0 ? emptyNotice('Best Defensive Records') : `
        <div style="overflow-x:auto;"><table style="width:100%;min-width:500px;border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
            <th style="padding:9px;text-align:center;width:44px;">#</th><th style="padding:9px;text-align:left;">Club</th>
            <th style="padding:9px;text-align:center;">Played</th><th style="padding:9px;text-align:center;">GA / Game</th>
            <th style="padding:9px;text-align:center;">Clean Sheets</th><th style="padding:9px;text-align:center;color:#38bdf8;">Goals Conceded</th>
          </tr></thead><tbody>
          ${list.map(c => `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
            <td style="padding:9px;text-align:center;font-weight:900;color:#94a3b8;">${c.rank}</td>
            <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;color:#fff;">${renderLogoImg(c.logo, c.name, 20)} ${escHtml(c.name)}</span></td>
            <td style="padding:9px;text-align:center;color:#cbd5e1;">${c.matchesPlayed}</td>
            <td style="padding:9px;text-align:center;color:#34d399;font-weight:800;">${c.concededPerMatch}</td>
            <td style="padding:9px;text-align:center;color:#7dd3fc;font-weight:700;">${c.cleanSheets ?? '—'}</td>
            <td style="padding:9px;text-align:center;font-weight:900;color:#38bdf8;font-size:0.94rem;">${c.goalsAgainst}</td>
          </tr>`).join('')}
        </tbody></table></div>`;
    } else if (tab === 'attack') {
      const list = adv.highestScoring || [];
      bodyHtml = list.length === 0 ? emptyNotice('Highest-Scoring & Attacking Records') : `
        <div style="overflow-x:auto;"><table style="width:100%;min-width:500px;border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
            <th style="padding:9px;text-align:center;width:44px;">#</th><th style="padding:9px;text-align:left;">Club</th>
            <th style="padding:9px;text-align:center;">Played</th><th style="padding:9px;text-align:center;">GF / Game</th>
            <th style="padding:9px;text-align:center;">GD</th><th style="padding:9px;text-align:center;color:#fbbf24;">Goals Scored</th>
          </tr></thead><tbody>
          ${list.map(c => `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
            <td style="padding:9px;text-align:center;font-weight:900;color:#94a3b8;">${c.rank}</td>
            <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;color:#fff;">${renderLogoImg(c.logo, c.name, 20)} ${escHtml(c.name)}</span></td>
            <td style="padding:9px;text-align:center;color:#cbd5e1;">${c.matchesPlayed}</td>
            <td style="padding:9px;text-align:center;color:#34d399;font-weight:800;">${c.goalsPerMatch}</td>
            <td style="padding:9px;text-align:center;color:${c.goalDiff >= 0 ? '#34d399' : '#f87171'};font-weight:800;">${c.goalDiff > 0 ? `+${c.goalDiff}` : c.goalDiff}</td>
            <td style="padding:9px;text-align:center;font-weight:900;color:#fbbf24;font-size:0.94rem;">${c.goalsFor}</td>
          </tr>`).join('')}
        </tbody></table></div>`;
    } else if (tab === 'home' || tab === 'away') {
      const list = tab === 'home' ? (adv.homePerformance || []) : (adv.awayPerformance || []);
      bodyHtml = list.length === 0 ? emptyNotice(tab === 'home' ? 'Home Performance Rankings' : 'Away Performance Rankings') : `
        <div style="overflow-x:auto;"><table style="width:100%;min-width:540px;border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
            <th style="padding:9px;text-align:center;width:40px;">#</th><th style="padding:9px;text-align:left;">Club</th>
            <th style="padding:9px;text-align:center;">P</th><th style="padding:9px;text-align:center;">W</th>
            <th style="padding:9px;text-align:center;">D</th><th style="padding:9px;text-align:center;">L</th>
            <th style="padding:9px;text-align:center;">GF:GA</th><th style="padding:9px;text-align:center;">GD</th>
            <th style="padding:9px;text-align:center;color:#fbbf24;">PTS</th>
          </tr></thead><tbody>
          ${list.map(c => `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
            <td style="padding:9px;text-align:center;font-weight:900;color:#94a3b8;">${c.rank}</td>
            <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;color:#fff;">${renderLogoImg(c.logo, c.name, 20)} ${escHtml(c.name)}</span></td>
            <td style="padding:9px;text-align:center;color:#cbd5e1;">${c.p}</td>
            <td style="padding:9px;text-align:center;color:#34d399;font-weight:800;">${c.w}</td>
            <td style="padding:9px;text-align:center;color:#94a3b8;">${c.d}</td>
            <td style="padding:9px;text-align:center;color:#f87171;">${c.l}</td>
            <td style="padding:9px;text-align:center;color:#cbd5e1;">${c.gf}:${c.ga}</td>
            <td style="padding:9px;text-align:center;font-weight:800;color:${c.gd >= 0 ? '#34d399' : '#f87171'};">${c.gd > 0 ? `+${c.gd}` : c.gd}</td>
            <td style="padding:9px;text-align:center;font-weight:900;color:#fbbf24;">${c.pts}</td>
          </tr>`).join('')}
        </tbody></table></div>`;
    } else if (tab === 'form') {
      const list = adv.currentFormRanking || [];
      bodyHtml = list.length === 0 ? emptyNotice('Current Form Rankings') : `
        <div style="overflow-x:auto;"><table style="width:100%;min-width:540px;border-collapse:collapse;">
          <thead><tr style="border-bottom:1px solid rgba(148,163,184,0.2);font-size:0.7rem;color:#94a3b8;text-transform:uppercase;">
            <th style="padding:9px;text-align:center;width:44px;">#</th><th style="padding:9px;text-align:left;">Club</th>
            <th style="padding:9px;text-align:center;">Last 5 Matches</th><th style="padding:9px;text-align:center;">Form GD</th>
            <th style="padding:9px;text-align:center;color:#34d399;">Form PTS</th>
          </tr></thead><tbody>
          ${list.map(c => `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
            <td style="padding:9px;text-align:center;font-weight:900;color:#94a3b8;">${c.rank}</td>
            <td style="padding:9px;"><span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;color:#fff;">${renderLogoImg(c.logo, c.name, 20)} ${escHtml(c.name)}</span></td>
            <td style="padding:9px;text-align:center;">${renderFormPillsHtml(c.form, c.formDetails)}</td>
            <td style="padding:9px;text-align:center;font-weight:800;color:${c.last5Gd >= 0 ? '#34d399' : '#f87171'};">${c.last5Gd > 0 ? `+${c.last5Gd}` : c.last5Gd}</td>
            <td style="padding:9px;text-align:center;font-weight:900;color:#34d399;font-size:0.94rem;">${c.last5Points} / 15</td>
          </tr>`).join('')}
        </tbody></table></div>`;
    } else if (tab === 'streaks') {
      const wins = adv.winningStreaks || [];
      const unbeaten = adv.unbeatenRuns || [];
      bodyHtml = (wins.length === 0 && unbeaten.length === 0) ? emptyNotice('Winning Streaks & Unbeaten Runs') : `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;padding:12px;">
          <div style="background:rgba(10,18,36,0.9);border:1px solid rgba(16,185,129,0.3);border-radius:12px;padding:14px;">
            <h5 style="margin:0 0 10px 0;color:#34d399;font-size:0.8rem;font-weight:900;text-transform:uppercase;">🔥 Active Winning Streaks</h5>
            ${wins.length === 0 ? '<div style="color:#64748b;font-size:0.78rem;">No clubs currently on a 2+ match winning streak.</div>' : wins.map(w => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:0.82rem;color:#ffffff;">${renderLogoImg(w.logo, w.name, 20)} ${escHtml(w.name)}</span>
                <span style="background:rgba(16,185,129,0.2);color:#6ee7b7;padding:2px 9px;border-radius:999px;font-size:0.74rem;font-weight:900;">${w.winStreak} Wins</span>
              </div>
            `).join('')}
          </div>
          <div style="background:rgba(10,18,36,0.9);border:1px solid rgba(56,189,248,0.3);border-radius:12px;padding:14px;">
            <h5 style="margin:0 0 10px 0;color:#7dd3fc;font-size:0.8rem;font-weight:900;text-transform:uppercase;">🛡️ Active Unbeaten Runs</h5>
            ${unbeaten.length === 0 ? '<div style="color:#64748b;font-size:0.78rem;">No clubs currently on a 3+ match unbeaten run.</div>' : unbeaten.map(u => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                <span style="display:inline-flex;align-items:center;gap:8px;font-weight:800;font-size:0.82rem;color:#ffffff;">${renderLogoImg(u.logo, u.name, 20)} ${escHtml(u.name)}</span>
                <span style="background:rgba(56,189,248,0.2);color:#7dd3fc;padding:2px 9px;border-radius:999px;font-size:0.74rem;font-weight:900;">${u.unbeatenRun} Unbeaten</span>
              </div>
            `).join('')}
          </div>
        </div>`;
    }

    return `
      <section style="margin-top:24px;background:rgba(12,21,40,0.92);border:1px solid rgba(56,189,248,0.26);border-radius:16px;overflow:hidden;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:14px 18px;background:rgba(15,23,42,0.95);border-bottom:1px solid rgba(148,163,184,0.16);">
          <div>
            <h3 style="margin:0;font-size:0.96rem;font-weight:900;color:#ffffff;letter-spacing:0.3px;">📊 Advanced Statistical Intelligence</h3>
            <div style="font-size:0.74rem;color:#94a3b8;margin-top:2px;">Competition &amp; season-verified player leaders, clean sheets, home/away splits, form &amp; streaks</div>
          </div>
          <button type="button" onclick="window.StandingsIntelligenceCentre.toggleStatsPanel()" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.14);color:#e2e8f0;padding:6px 12px;border-radius:8px;font-size:0.74rem;font-weight:800;cursor:pointer;">
            ${state.statsPanelExpanded ? 'Collapse ▲' : 'Expand ▼'}
          </button>
        </div>
        ${state.statsPanelExpanded ? `
          <div style="display:flex;gap:6px;overflow-x:auto;padding:12px 16px;border-bottom:1px solid rgba(148,163,184,0.14);background:rgba(8,14,28,0.75);">
            ${STAT_TABS.map(t => `
              <button type="button" onclick="window.StandingsIntelligenceCentre.setStatTab('${t.id}')"
                style="flex:0 0 auto;padding:7px 13px;border-radius:999px;font-size:0.75rem;font-weight:800;cursor:pointer;border:1px solid ${tab === t.id ? '#38bdf8' : 'rgba(148,163,184,0.22)'};background:${tab === t.id ? 'rgba(37,99,235,0.30)' : 'rgba(255,255,255,0.03)'};color:${tab === t.id ? '#ffffff' : '#94a3b8'};">
                ${t.label}
              </button>
            `).join('')}
          </div>
          <div style="padding:8px 10px;">${bodyHtml}</div>
        ` : ''}
      </section>
    `;
  }

  function render() {
    if (typeof document === 'undefined') return;
    const container = document.getElementById(state.mountId);
    if (!container) return;

    const filteredComps = getFilteredCompetitions();
    const allComps = getUnifiedCompetitionsList();
    const countries = getCountriesList();
    const data = state.data;
    const comp = data?.competition || state.selectedCompQuery || { name: 'Premier League' };
    const accent = resolveCompAccent(comp);
    const admin = isCurrentUserAdmin();

    const syncMeta = data?.syncMeta || {};
    const freshnessBadge = (() => {
      if (state.loading) {
        return `<span style="font-size:0.72rem;padding:4px 10px;border-radius:999px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);color:#7dd3fc;font-weight:800;">⟳ Syncing live table…</span>`;
      }
      if (syncMeta.isStale) {
        return `<span style="font-size:0.72rem;padding:4px 10px;border-radius:999px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fde68a;font-weight:800;">⚠️ Cached Snapshot (${escHtml(formatRelativeTime(syncMeta.lastSyncedAt))})</span>`;
      }
      if (data && data.standingsAvailable) {
        return `<span style="font-size:0.72rem;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.42);color:#6ee7b7;font-weight:800;">● Verified Live · Updated ${escHtml(formatRelativeTime(syncMeta.lastSyncedAt))}</span>`;
      }
      return `<span style="font-size:0.72rem;padding:4px 10px;border-radius:999px;background:rgba(148,163,184,0.14);border:1px solid rgba(148,163,184,0.3);color:#cbd5e1;font-weight:800;">Standings Feed Standby</span>`;
    })();

    const formatBadgeLabel = data?.format === 'LEAGUE_PHASE' ? 'UEFA League Phase'
      : data?.format === 'MULTI_GROUP' ? `Multi-Group (${data.groups?.length || 0} Groups)`
      : data?.format === 'KNOCKOUT_CUP' ? 'Knockout Cup Bracket'
      : 'Domestic League Table';

    let mainBoardHtml = '';
    if (state.error) {
      mainBoardHtml = `<div style="padding:36px 20px;text-align:center;color:#fca5a5;"><strong>${escHtml(state.error)}</strong></div>`;
    } else if (state.loading && !data) {
      mainBoardHtml = `
        <div style="padding:28px 20px;display:flex;flex-direction:column;gap:10px;">
          ${Array.from({ length: 8 }).map(() => '<div style="height:36px;border-radius:8px;background:linear-gradient(90deg,rgba(255,255,255,0.03),rgba(255,255,255,0.07),rgba(255,255,255,0.03));"></div>').join('')}
        </div>`;
    } else if (data && !data.standingsAvailable) {
      mainBoardHtml = `
        <div style="padding:40px 24px;text-align:center;">
          <div style="font-size:2rem;margin-bottom:8px;">📋</div>
          <h4 style="margin:0 0 8px 0;color:#fde68a;font-size:1.05rem;font-weight:900;">Official Standings Unavailable from Provider</h4>
          <p style="margin:0 auto;max-width:560px;color:#cbd5e1;font-size:0.86rem;line-height:1.55;">${escHtml(data.message || 'Official standings are not currently supplied for this competition and season.')}</p>
          <p style="margin:10px 0 0 0;color:#64748b;font-size:0.76rem;">DeepPredictBet never invents table positions, points, or goal differences when verified provider standings are absent.</p>
        </div>`;
    } else if (data && data.format === 'KNOCKOUT_CUP') {
      mainBoardHtml = renderKnockoutBracketView(data.knockoutBracket, accent);
    } else if (data && data.format === 'MULTI_GROUP' && Array.isArray(data.groups) && data.groups.length > 1) {
      mainBoardHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px;padding:14px;">
          ${data.groups.map(g => `
            <div style="background:rgba(8,15,30,0.92);border:1px solid ${accent.primaryBright}44;border-radius:14px;overflow:hidden;">
              <div style="padding:11px 14px;background:${accent.primary}30;border-bottom:1px solid ${accent.primaryBright}35;display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:#ffffff;font-size:0.88rem;font-weight:900;letter-spacing:0.4px;">${escHtml(g.groupName)}</strong>
                <span style="font-size:0.7rem;color:#cbd5e1;font-weight:700;">${g.standings.length} Teams</span>
              </div>
              ${renderStandardTableBlock(g.standings, accent, { compact: true })}
            </div>
          `).join('')}
        </div>`;
    } else if (data && Array.isArray(data.standings) && data.standings.length > 0) {
      mainBoardHtml = renderStandardTableBlock(data.standings, accent, { compact: false });
    }

    container.innerHTML = `
      <div class="dp-standings-centre" style="max-width:1280px;width:100%;margin:0 auto;padding-bottom:48px;box-sizing:border-box;overflow-x:hidden;">
        <!-- Breadcrumb & Brand Hero -->
        <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:14px;margin-bottom:18px;">
          <div>
            <div style="font-size:0.75rem;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:5px;">
              <a href="/" onclick="if(typeof window.navigateTo==='function'){window.navigateTo('/');return false;}" style="color:#38bdf8;text-decoration:none;">Home</a> › Standings Intelligence Centre
            </div>
            <h1 style="font-family:var(--font-display,Outfit,Inter,sans-serif);font-size:clamp(1.45rem,2.8vw,2rem);font-weight:900;color:#ffffff;margin:0;line-height:1.2;">
              🏆 League &amp; Tournament Standings Intelligence Centre
            </h1>
            <p style="margin:5px 0 0 0;font-size:0.84rem;color:#94a3b8;">
              Live official tables, UEFA League Phase, World Cup &amp; AFCON groups, knockout cup brackets, form &amp; statistical leaders synchronised with Top Leagues Elite &amp; Country Directory A-Z (${allComps.length} registered competitions).
            </p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${freshnessBadge}
            <button type="button" onclick="window.StandingsIntelligenceCentre.manualRefresh()" style="background:rgba(37,99,235,0.22);border:1px solid rgba(56,189,248,0.45);color:#e0f2fe;padding:6px 12px;border-radius:999px;font-size:0.74rem;font-weight:800;cursor:pointer;">
              🔄 Refresh
            </button>
            ${admin ? `<button type="button" onclick="window.StandingsIntelligenceCentre.openInGraphicsStudio('${data?.format === 'MULTI_GROUP' ? 'competition_group_standings' : (data?.format === 'LEAGUE_PHASE' ? 'individual_tournament_standings' : 'individual_league_standings')}')" style="background:linear-gradient(135deg,#16a34a,#2563eb);border:none;color:#ffffff;padding:6px 14px;border-radius:999px;font-size:0.74rem;font-weight:900;cursor:pointer;">🎨 Standings Graphic Studio</button>` : ''}
          </div>
        </div>

        <!-- Quick Featured Competitions Bar -->
        <div style="display:flex;gap:7px;overflow-x:auto;max-width:100%;padding-bottom:8px;margin-bottom:14px;">
          ${FEATURED_SHORTCUTS.map(sc => {
            const active = state.selectedCompQuery.slug === sc.slug;
            return `<button type="button" onclick="window.StandingsIntelligenceCentre.selectCompetition('${sc.slug}')"
              style="flex:0 0 auto;padding:7px 13px;border-radius:999px;font-size:0.76rem;font-weight:800;cursor:pointer;white-space:nowrap;border:1px solid ${active ? accent.primaryBright : 'rgba(148,163,184,0.22)'};background:${active ? `${accent.primary}40` : 'rgba(15,23,42,0.85)'};color:${active ? '#ffffff' : '#cbd5e1'};">
              ${sc.label}
            </button>`;
          }).join('')}
        </div>

        <!-- Central Competition Authority Selector (Top Leagues Elite + Country Directory A-Z) -->
        <div style="background:rgba(12,21,40,0.92);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:14px 16px;margin-bottom:18px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            ${[
              ['top_elite', '🏆 Top Leagues Elite'],
              ['tournaments', '🌍 UEFA & Tournaments'],
              ['country_az', '🌐 Country Directory A-Z'],
              ['cups', '🏆 Knockout Cups'],
              ['all', `📡 All Competitions (${allComps.length})`]
            ].map(([id, lbl]) => `
              <button type="button" onclick="window.StandingsIntelligenceCentre.setDirectoryMode('${id}')"
                style="padding:6px 12px;border-radius:8px;font-size:0.75rem;font-weight:800;cursor:pointer;border:1px solid ${state.directoryMode === id ? '#38bdf8' : 'rgba(148,163,184,0.2)'};background:${state.directoryMode === id ? 'rgba(56,189,248,0.2)' : 'rgba(255,255,255,0.03)'};color:${state.directoryMode === id ? '#ffffff' : '#94a3b8'};">
                ${lbl}
              </button>
            `).join('')}
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;align-items:end;">
            <div style="min-width:0;">
              <label style="display:block;font-size:0.7rem;color:#94a3b8;font-weight:800;margin-bottom:4px;text-transform:uppercase;">Search Competition or Country</label>
              <input id="dp-standings-search" type="text" value="${escHtml(state.searchQuery)}" placeholder="e.g. Serie B, AFCON, Brazil, FA Cup..."
                oninput="window.StandingsIntelligenceCentre.setSearchQuery(this.value)"
                style="width:100%;box-sizing:border-box;background:#070d1c;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.8rem;font-weight:600;">
            </div>
            <div style="min-width:0;">
              <label style="display:block;font-size:0.7rem;color:#94a3b8;font-weight:800;margin-bottom:4px;text-transform:uppercase;">Country Directory A-Z</label>
              <select id="dp-standings-country" onchange="window.StandingsIntelligenceCentre.setCountryFilter(this.value)"
                style="width:100%;background:#070d1c;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.8rem;font-weight:700;">
                <option value="ALL">All Countries (${countries.length})</option>
                ${countries.map(c => `<option value="${escHtml(c)}" ${state.selectedCountry === c ? 'selected' : ''}>${escHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div style="min-width:0;">
              <label style="display:block;font-size:0.7rem;color:#94a3b8;font-weight:800;margin-bottom:4px;text-transform:uppercase;">Select Competition (${filteredComps.length})</label>
              <select id="dp-standings-comp-select" onchange="window.StandingsIntelligenceCentre.selectCompetition(this.value)"
                style="width:100%;background:#070d1c;border:1px solid rgba(56,189,248,0.45);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.8rem;font-weight:700;">
                ${filteredComps.map(c => `<option value="${escHtml(c.key)}" ${state.selectedCompKey === c.key ? 'selected' : ''}>${escHtml(c.name)} (${escHtml(c.country)})${c.espnSlug ? ' ●' : ''}</option>`).join('')}
              </select>
            </div>
            <div style="min-width:0;">
              <label style="display:block;font-size:0.7rem;color:#94a3b8;font-weight:800;margin-bottom:4px;text-transform:uppercase;">Season</label>
              <select id="dp-standings-season-select" onchange="window.StandingsIntelligenceCentre.setSeason(this.value)"
                style="width:100%;background:#070d1c;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.8rem;font-weight:700;">
                ${(data?.availableSeasons && data.availableSeasons.length > 0)
                  ? data.availableSeasons.map(s => `<option value="${s.year}" ${(String(state.selectedSeason || data.season) === String(s.year)) ? 'selected' : ''}>${escHtml(s.displayName)}</option>`).join('')
                  : `<option value="">Current Season</option>`}
              </select>
            </div>
          </div>
        </div>

        <!-- Competition Header Banner + Official / Live Mode Toggle -->
        <div style="max-width:100%;min-width:0;background:linear-gradient(135deg,rgba(11,22,47,0.96),${accent.primary}22);border:1px solid ${accent.primaryBright}44;border-radius:16px;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.45);">
          <div style="padding:18px 20px;border-bottom:1px solid rgba(148,163,184,0.16);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
            <div style="display:flex;align-items:center;gap:14px;">
              ${comp.logo ? `<div style="width:48px;height:48px;border-radius:12px;background:rgba(255,255,255,0.95);display:flex;align-items:center;justify-content:center;padding:4px;flex-shrink:0;">${renderLogoImg(comp.logo, comp.name || 'Competition', 38)}</div>` : ''}
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <h2 style="margin:0;font-size:1.3rem;font-weight:900;color:#ffffff;">${escHtml(comp.name || 'Competition')}</h2>
                  <span style="font-size:0.7rem;padding:3px 9px;border-radius:999px;background:${accent.primary}38;border:1px solid ${accent.primaryBright}55;color:#e0f2fe;font-weight:800;">${escHtml(formatBadgeLabel)}</span>
                  ${data?.matchweek ? `<span style="font-size:0.7rem;padding:3px 9px;border-radius:999px;background:rgba(251,191,36,0.16);color:#fde68a;font-weight:800;">${escHtml(data.matchweek)}</span>` : ''}
                </div>
                <div style="font-size:0.76rem;color:#94a3b8;margin-top:4px;">
                  ${escHtml(comp.country || '')}${data?.seasonDisplay ? ` · ${escHtml(data.seasonDisplay)}` : ''}${comp.tiebreakerRule ? ` · Tie-breaker: ${escHtml(comp.tiebreakerRule)}` : ''}
                </div>
              </div>
            </div>

            ${data?.format !== 'KNOCKOUT_CUP' ? `
              <div style="display:inline-flex;background:rgba(7,12,24,0.92);border:1px solid rgba(148,163,184,0.22);border-radius:999px;padding:3px;gap:3px;">
                <button type="button" onclick="window.StandingsIntelligenceCentre.setTableMode('confirmed')"
                  style="padding:6px 12px;border-radius:999px;border:none;font-size:0.74rem;font-weight:800;cursor:pointer;background:${state.tableMode === 'confirmed' ? '#2563eb' : 'transparent'};color:${state.tableMode === 'confirmed' ? '#ffffff' : '#94a3b8'};">
                  🛡️ Official Confirmed
                </button>
                <button type="button" onclick="window.StandingsIntelligenceCentre.setTableMode('live')"
                  style="padding:6px 12px;border-radius:999px;border:none;font-size:0.74rem;font-weight:800;cursor:pointer;background:${state.tableMode === 'live' ? '#16a34a' : 'transparent'};color:${state.tableMode === 'live' ? '#ffffff' : '#94a3b8'};">
                  🟢 Live Provisional${data?.liveMatches?.length ? ` (${data.liveMatches.length})` : ''}
                </button>
              </div>
            ` : ''}
          </div>

          <!-- Disrupted Matches Banner (PST / ABD / CANC / SUSP) -->
          ${(data?.disruptedMatches && data.disruptedMatches.length > 0) ? `
            <div style="padding:10px 18px;background:rgba(245,158,11,0.12);border-bottom:1px solid rgba(245,158,11,0.3);font-size:0.76rem;color:#fde68a;">
              <strong>⚠️ Disrupted Fixtures (${data.disruptedMatches.length}):</strong>
              ${data.disruptedMatches.slice(0, 4).map(d => `${escHtml(d.homeTeam.name)} vs ${escHtml(d.awayTeam.name)} [${escHtml(d.status)}]`).join(' · ')} — excluded from points &amp; played counts until officially replayed.
            </div>
          ` : ''}

          <!-- Admin-Only Missing Club Logo Review Notice (Never Shown to Public Users) -->
          ${(admin && Array.isArray(data?.missingLogoMappings) && data.missingLogoMappings.length > 0) ? `
            <div id="dp-standings-admin-logo-audit" style="padding:9px 18px;background:rgba(245,158,11,0.10);border-bottom:1px solid rgba(245,158,11,0.28);font-size:0.74rem;color:#fde68a;">
              <strong>🛡️ Admin Logo Audit (${data.missingLogoMappings.length} Unmapped):</strong>
              Clean neutral shield fallback active for ${data.missingLogoMappings.slice(0, 5).map(m => `${escHtml(m.name)}${m.teamId ? ` (ID ${escHtml(m.teamId)})` : ''}`).join(', ')}${data.missingLogoMappings.length > 5 ? ` +${data.missingLogoMappings.length - 5} more` : ''}.
            </div>
          ` : ''}

          ${mainBoardHtml}
        </div>

        <!-- Expandable Advanced Statistical Intelligence Panels -->
        ${data && data.standingsAvailable && data.format !== 'KNOCKOUT_CUP' ? renderAdvancedStatsPanel(data) : ''}
      </div>
    `;
  }

  function mount(mountId = 'view-standings', initialSlugOrMeta = null) {
    state.mountId = mountId;
    ensureProviderRegistryLoaded();
    if (initialSlugOrMeta) {
      if (typeof initialSlugOrMeta === 'string') {
        selectCompetition(initialSlugOrMeta);
      } else {
        selectCompetition(initialSlugOrMeta.slug || initialSlugOrMeta.league || initialSlugOrMeta.name, initialSlugOrMeta);
      }
    } else if (!state.data) {
      loadStandingsForSelection({ forceRefresh: false });
    } else {
      render();
    }
  }

  const api = {
    FEATURED_SHORTCUTS,
    STAT_TABS,
    mount,
    render,
    selectCompetition,
    setDirectoryMode,
    setSearchQuery,
    setCountryFilter,
    setSeason,
    setTableMode,
    setStatTab,
    toggleStatsPanel,
    manualRefresh,
    openInGraphicsStudio,
    getUnifiedCompetitionsList,
    getState: () => ({ ...state })
  };

  root.StandingsIntelligenceCentre = api;
  if (typeof globalThis !== 'undefined') globalThis.StandingsIntelligenceCentre = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
