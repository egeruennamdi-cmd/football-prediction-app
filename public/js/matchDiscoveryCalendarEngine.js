/**
 * DeepPredictBet — Match Discovery & Live Calendar Continuous Engine
 *
 * Transforms /matches & /matches/live from a static, limited list mixing FT matches
 * into a permanently forward-looking, competition-wide football calendar synchronised with:
 *   1. 🏆 Top Leagues — Elite (via window.UniversalCompetitionRegistry — zero duplication)
 *   2. 🌐 Country Directory A-Z (via window.UniversalCompetitionRegistry — zero duplication)
 *   3. Persistent KV Discovery Ledger & 15-minute Cloudflare Cron Worker (/api/calendar/discovery)
 *
 * Architectural Guarantees:
 *   - Strict status isolation across 3 tabs: Upcoming Fixtures (NS/TBD ONLY — zero FT!),
 *     Live In-Play (LIVE / HALF-TIME), and Completed Results (FULL-TIME / AET / PEN).
 *   - Supports all 10 official match statuses and 11 rolling future horizons with NO permanent end date.
 *   - Zero fabricated fixtures, odds, scores, or confidence percentages.
 *   - Server-side filtering & pagination (never dumps full fixture set into browser DOM).
 *   - Graceful API failure handling that preserves previously verified records.
 *   - Direct integration with Match Intel (/match/:id) using canonical provider fixture IDs.
 */

(function (root) {
  'use strict';

  const API_ENDPOINT = '/api/calendar/discovery';

  const OFFICIAL_STATUS_OPTIONS = [
    { value: 'ALL', label: 'All Statuses' },
    { value: 'UPCOMING', label: 'Upcoming (NS / TBD)' },
    { value: 'LIVE', label: 'Live In-Play' },
    { value: 'HALF-TIME', label: 'Half-Time (HT)' },
    { value: 'FULL-TIME', label: 'Full-Time (FT)' },
    { value: 'AFTER EXTRA TIME', label: 'After Extra Time (AET)' },
    { value: 'PENALTIES', label: 'Penalties (PEN)' },
    { value: 'POSTPONED', label: 'Postponed (PST)' },
    { value: 'CANCELLED', label: 'Cancelled (CANC)' },
    { value: 'SUSPENDED', label: 'Suspended (SUSP)' },
    { value: 'ABANDONED', label: 'Abandoned (ABD)' }
  ];

  const HORIZON_OPTIONS = [
    { id: 'all',         label: 'All Available Future', short: 'All Future' },
    { id: 'today',       label: 'Today',                short: 'Today' },
    { id: 'tomorrow',    label: 'Tomorrow',             short: 'Tomorrow' },
    { id: '7d',          label: 'Next 7 Days',          short: '7d' },
    { id: '14d',         label: 'Next 14 Days',         short: '14d' },
    { id: '30d',         label: 'Next 30 Days',         short: '30d' },
    { id: '60d',         label: 'Next 60 Days',         short: '60d' },
    { id: '90d',         label: 'Next 90 Days',         short: '90d' },
    { id: '180d',        label: 'Next 180 Days',        short: '180d' },
    { id: '365d',        label: 'Next 365 Days',        short: '365d' },
    { id: 'beyond_365d', label: 'Beyond 365 Days',      short: '>365d' }
  ];

  const TIMEZONE_OPTIONS = [
    { value: 'UTC', label: 'UTC (Coordinated Universal)' },
    { value: 'Europe/London', label: 'London (GMT / BST)' },
    { value: 'Europe/Paris', label: 'Central Europe (CET / CEST)' },
    { value: 'Africa/Lagos', label: 'West Africa / Lagos (WAT)' },
    { value: 'Africa/Johannesburg', label: 'South Africa (SAST)' },
    { value: 'Asia/Riyadh', label: 'Saudi Arabia (AST)' },
    { value: 'America/New_York', label: 'US Eastern (EST / EDT)' },
    { value: 'America/Sao_Paulo', label: 'Brazil (BRT)' },
    { value: 'Asia/Tokyo', label: 'Japan (JST)' }
  ];

  function detectDefaultTimezone() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && typeof tz === 'string') return tz;
    } catch (e) {}
    return 'UTC';
  }

  const state = {
    mountedContainerId: 'view-matches',
    tab: 'UPCOMING',        // UPCOMING | LIVE | COMPLETED | ALL
    horizon: 'all',         // all | today | tomorrow | 7d | 14d | 30d | 60d | 90d | 180d | 365d | beyond_365d
    source: 'ALL',          // ALL | TOP_LEAGUES_ELITE | COUNTRY_DIRECTORY
    country: 'ALL',
    competition: 'ALL',     // espnSlug or internalId of unsupported competition
    unsupportedSelectedComp: null,
    dateFrom: '',
    dateTo: '',
    season: 'ALL',
    round: 'ALL',
    status: 'ALL',
    search: '',
    timezone: detectDefaultTimezone(),
    page: 1,
    pageSize: 24,
    loading: false,
    syncing: false,
    error: null,
    lastResponse: null,
    fixturesCacheById: new Map(),
    searchDebounceTimer: null,
    requestSeq: 0
  };

  // ==========================================================================
  // 1. HTML ESCAPING, TIMEZONE FORMATTING & SAFE CREST RENDERING
  // ==========================================================================

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeImageUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
  }

  function renderCrestHtml(logoUrl, teamName, size = 28) {
    const initials = String(teamName || 'FC')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'FC';

    const fallbackSpan = `<span class="dp-cal-crest-fallback" style="width:${size}px;height:${size}px;border-radius:50%;background:rgba(59,130,246,0.22);border:1px solid rgba(96,165,250,0.45);color:#e2e8f0;font-size:${Math.max(9, Math.round(size * 0.36))}px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initials)}</span>`;

    if (isSafeImageUrl(logoUrl)) {
      return `<img src="${esc(logoUrl)}" alt="${esc(teamName)}" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;flex-shrink:0;display:block;" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';"><span class="dp-cal-crest-fallback" style="display:none;width:${size}px;height:${size}px;border-radius:50%;background:rgba(59,130,246,0.22);border:1px solid rgba(96,165,250,0.45);color:#e2e8f0;font-size:${Math.max(9, Math.round(size * 0.36))}px;font-weight:800;align-items:center;justify-content:center;flex-shrink:0;">${esc(initials)}</span>`;
    }
    return fallbackSpan;
  }

  function formatKickoffInTimezone(isoStr, tz) {
    const ms = Date.parse(isoStr || '');
    if (!Number.isFinite(ms)) return { dateLabel: 'TBD', timeLabel: '--:--', tzAbbr: tz || 'UTC' };
    const safeTz = tz || 'UTC';
    try {
      const dt = new Date(ms);
      const dateLabel = new Intl.DateTimeFormat('en-GB', {
        timeZone: safeTz,
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(dt);
      const timeLabel = new Intl.DateTimeFormat('en-GB', {
        timeZone: safeTz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(dt);
      const tzParts = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTz,
        timeZoneName: 'short'
      }).formatToParts(dt);
      const tzAbbr = tzParts.find(p => p.type === 'timeZoneName')?.value || safeTz;
      return { dateLabel, timeLabel, tzAbbr };
    } catch (e) {
      const dt = new Date(ms);
      return {
        dateLabel: dt.toISOString().slice(0, 10),
        timeLabel: dt.toISOString().slice(11, 16),
        tzAbbr: 'UTC'
      };
    }
  }

  function formatRelativeTimestamp(isoStr) {
    if (!isoStr) return 'Pending initial sync';
    const ms = Date.parse(isoStr);
    if (!Number.isFinite(ms)) return '—';
    const diffSec = Math.round((Date.now() - ms) / 1000);
    if (diffSec < 0) {
      const aheadMin = Math.max(1, Math.round(Math.abs(diffSec) / 60));
      return `in ${aheadMin} min`;
    }
    if (diffSec < 60) return 'just now';
    const diffMin = Math.round(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.round(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }

  function getStatusBadgeStyle(displayStatus) {
    switch (String(displayStatus || '').toUpperCase()) {
      case 'LIVE':
        return { bg: 'rgba(239,68,68,0.2)', border: 'rgba(239,68,68,0.55)', color: '#f87171', dot: '● ' };
      case 'HALF-TIME':
        return { bg: 'rgba(245,158,11,0.2)', border: 'rgba(245,158,11,0.55)', color: '#fbbf24', dot: '◐ ' };
      case 'FULL-TIME':
      case 'AFTER EXTRA TIME':
      case 'PENALTIES':
        return { bg: 'rgba(16,185,129,0.18)', border: 'rgba(16,185,129,0.45)', color: '#34d399', dot: '✓ ' };
      case 'POSTPONED':
      case 'CANCELLED':
      case 'SUSPENDED':
      case 'ABANDONED':
        return { bg: 'rgba(249,115,22,0.18)', border: 'rgba(249,115,22,0.5)', color: '#fb923c', dot: '⚠ ' };
      default:
        return { bg: 'rgba(59,130,246,0.18)', border: 'rgba(59,130,246,0.45)', color: '#60a5fa', dot: '' };
    }
  }

  // ==========================================================================
  // 2. UNIVERSAL COMPETITION REGISTRY INTEGRATION (ZERO DUPLICATION!)
  // ==========================================================================

  function getRegistry() {
    return (typeof root !== 'undefined' && root.UniversalCompetitionRegistry) ? root.UniversalCompetitionRegistry : null;
  }

  function getKnowledgeBaseStats() {
    const reg = getRegistry();
    if (!reg) {
      return { topLeaguesCount: 0, countryDirectoryCount: 0, countriesCount: 0, unifiedTotal: 0, operationalCount: 92 };
    }
    const summary = typeof reg.getDashboardSummary === 'function' ? reg.getDashboardSummary() : null;
    const all = typeof reg.getAllCompetitions === 'function' ? reg.getAllCompetitions() : [];
    const countries = typeof reg.getCountryDirectory === 'function' ? reg.getCountryDirectory() : [];
    return {
      topLeaguesCount: summary ? summary.totalTopLeaguesElite : all.filter(c => c.sources?.inTopLeaguesElite).length,
      countryDirectoryCount: summary ? summary.totalCountryDirectory : all.filter(c => c.sources?.inCountryDirectory).length,
      countriesCount: countries.length,
      unifiedTotal: all.length,
      operationalCount: all.filter(c => Boolean(c.espnSlug)).length
    };
  }

  function getCountriesForSelector() {
    const reg = getRegistry();
    const apiComps = state.lastResponse?.competitions || [];
    const liveCountByCountry = new Map();
    for (const c of apiComps) {
      const k = String(c.country || '').toLowerCase();
      liveCountByCountry.set(k, (liveCountByCountry.get(k) || 0) + (c.counts?.upcoming || 0) + (c.counts?.live || 0));
    }

    if (reg && typeof reg.getCountryDirectory === 'function') {
      return reg.getCountryDirectory().map(entry => {
        const key = String(entry.country || '').toLowerCase();
        const comps = Array.isArray(entry.competitions) ? entry.competitions : [];
        const supportedComps = comps.filter(c => Boolean(c.espnSlug)).length;
        return {
          country: entry.country,
          emoji: entry.emoji || '🌐',
          totalCompetitions: comps.length,
          supportedCompetitions: supportedComps,
          liveFixtures: liveCountByCountry.get(key) || 0
        };
      });
    }

    // Graceful fallback if registry script hasn't initialized
    const map = new Map();
    for (const c of apiComps) {
      if (!map.has(c.country)) {
        map.set(c.country, { country: c.country, emoji: '🌐', totalCompetitions: 0, supportedCompetitions: 0, liveFixtures: 0 });
      }
      const row = map.get(c.country);
      row.totalCompetitions++;
      row.supportedCompetitions++;
      row.liveFixtures += (c.counts?.upcoming || 0) + (c.counts?.live || 0);
    }
    return Array.from(map.values()).sort((a, b) => a.country.localeCompare(b.country));
  }

  function getCompetitionsForSelector() {
    const reg = getRegistry();
    const apiComps = state.lastResponse?.competitions || [];
    const liveBySlug = new Map(apiComps.map(c => [String(c.slug).toLowerCase(), c]));

    let list = [];
    if (reg && typeof reg.getAllCompetitions === 'function') {
      list = reg.getAllCompetitions().map(c => {
        const slug = c.espnSlug ? String(c.espnSlug).toLowerCase() : null;
        const live = slug ? liveBySlug.get(slug) : null;
        return {
          value: slug || `unsupported::${c.internalId}`,
          internalId: c.internalId,
          espnSlug: slug,
          apiId: c.externalProviderId || null,
          name: c.name,
          country: c.country,
          tier: c.tier,
          inTopLeaguesElite: Boolean(c.sources?.inTopLeaguesElite),
          inCountryDirectory: Boolean(c.sources?.inCountryDirectory),
          isProviderSupported: Boolean(slug),
          upcomingCount: live ? (live.counts?.upcoming || 0) : 0,
          liveCount: live ? (live.counts?.live || 0) : 0,
          completedCount: live ? (live.counts?.completed || 0) : 0
        };
      });
    } else {
      list = apiComps.map(c => ({
        value: String(c.slug).toLowerCase(),
        internalId: c.slug,
        espnSlug: String(c.slug).toLowerCase(),
        apiId: c.apiId,
        name: c.name,
        country: c.country,
        tier: c.tier,
        inTopLeaguesElite: Boolean(c.inTopLeaguesElite),
        inCountryDirectory: Boolean(c.inCountryDirectory),
        isProviderSupported: true,
        upcomingCount: c.counts?.upcoming || 0,
        liveCount: c.counts?.live || 0,
        completedCount: c.counts?.completed || 0
      }));
    }

    if (state.source === 'TOP_LEAGUES_ELITE') {
      list = list.filter(c => c.inTopLeaguesElite);
    } else if (state.source === 'COUNTRY_DIRECTORY') {
      list = list.filter(c => c.inCountryDirectory);
    }

    if (state.country && state.country !== 'ALL') {
      const targetC = state.country.toLowerCase();
      list = list.filter(c => String(c.country || '').toLowerCase() === targetC);
    }

    // Sort: supported with live fixtures first, then supported alphabetically, then unsupported alphabetically
    list.sort((a, b) => {
      if (a.isProviderSupported !== b.isProviderSupported) return a.isProviderSupported ? -1 : 1;
      const aTotal = a.upcomingCount + a.liveCount + a.completedCount;
      const bTotal = b.upcomingCount + b.liveCount + b.completedCount;
      if (bTotal !== aTotal) return bTotal - aTotal;
      return a.name.localeCompare(b.name);
    });

    return list;
  }

  // ==========================================================================
  // 3. MATCH INTEL REGISTRY BRIDGE (ELIMINATES MATCH_DATA[0] FALLBACK!)
  // ==========================================================================

  function toMatchDetailRecord(fx) {
    if (!fx) return null;
    const formatted = formatKickoffInTimezone(fx.kickoffAt, state.timezone);
    const ev = fx.evaluation || {};
    const probs = ev.probabilities || null;
    const isLive = fx.displayStatus === 'LIVE' || fx.displayStatus === 'HALF-TIME';
    const isCompleted = fx.displayStatus === 'FULL-TIME' || fx.displayStatus === 'AFTER EXTRA TIME' || fx.displayStatus === 'PENALTIES';
    const scoreStr = (fx.scores && fx.scores.home !== null && fx.scores.away !== null)
      ? `${fx.scores.home} - ${fx.scores.away}`
      : null;

    return {
      id: fx.fixtureId,
      fixtureId: fx.fixtureId,
      providerFixtureId: fx.providerFixtureId,
      isVerifiedDiscoveryRecord: true,
      league: fx.competitionName,
      leagueId: fx.competitionSlug || String(fx.competitionId || ''),
      competitionSlug: fx.competitionSlug,
      competitionLogo: fx.competitionLogo || '',
      country: fx.country,
      seasonDisplay: fx.seasonDisplay || '2026-27',
      round: fx.round || null,
      venue: fx.venue || null,
      kickoffAt: fx.kickoffAt,
      time: `${formatted.dateLabel} · ${formatted.timeLabel} ${formatted.tzAbbr}`,
      timezone: state.timezone,
      rawStatus: fx.rawStatus,
      displayStatus: fx.displayStatus,
      clock: fx.clock || null,
      isLive,
      isCompleted,
      score: scoreStr,
      scores: fx.scores || null,
      keyEvents: Array.isArray(fx.keyEvents) ? fx.keyEvents : [],
      rescheduleHistory: Array.isArray(fx.rescheduleHistory) ? fx.rescheduleHistory : [],
      originalKickoffAt: fx.originalKickoffAt || fx.kickoffAt,
      homeTeam: {
        id: fx.homeTeam?.id || null,
        name: fx.homeTeam?.name || 'Home Club',
        logo: fx.homeTeam?.logo || '',
        form: fx.homeTeam?.form || fx.stats?.homeForm || null,
        record: fx.homeTeam?.record || fx.stats?.homeRecord?.summary || null
      },
      awayTeam: {
        id: fx.awayTeam?.id || null,
        name: fx.awayTeam?.name || 'Away Club',
        logo: fx.awayTeam?.logo || '',
        form: fx.awayTeam?.form || fx.stats?.awayForm || null,
        record: fx.awayTeam?.record || fx.stats?.awayRecord?.summary || null
      },
      odds: fx.odds || null,
      oddsValue: ev.odds || fx.odds?.home || null,
      prediction: ev.qualified ? ev.tip : null,
      tip: ev.qualified ? ev.tip : null,
      confidence: ev.qualified ? ev.confidence : null,
      evaluation: ev,
      scoutingStatus: fx.scoutingStatus || null,
      predictions: probs ? {
        home: Math.round(probs.homeWin),
        draw: Math.round(probs.draw),
        away: Math.round(probs.awayWin),
        over15: probs.over15,
        over25: probs.over25,
        bttsYes: probs.bttsYes
      } : null,
      stats: fx.stats || null
    };
  }

  function registerFixturesForMatchIntel(fixtures) {
    if (!Array.isArray(fixtures)) return;
    if (!root._matchRegistry) root._matchRegistry = new Map();
    for (const fx of fixtures) {
      if (!fx || !fx.fixtureId) continue;
      state.fixturesCacheById.set(String(fx.fixtureId), fx);
      const detailRec = toMatchDetailRecord(fx);
      root._matchRegistry.set(String(fx.fixtureId), detailRec);
      if (fx.providerFixtureId) {
        root._matchRegistry.set(String(fx.providerFixtureId), detailRec);
      }
    }
  }

  function findFixture(matchId) {
    if (!matchId) return null;
    const raw = String(matchId).trim();
    const direct = state.fixturesCacheById.get(raw)
      || state.fixturesCacheById.get(decodeURIComponent(raw))
      || state.fixturesCacheById.get(raw.replace(/^espn-/i, 'espn:'));
    return direct ? toMatchDetailRecord(direct) : null;
  }

  async function fetchFixtureByIdFromApi(matchId) {
    if (!matchId) return null;
    try {
      const res = await fetch(`${API_ENDPOINT}?fixtureId=${encodeURIComponent(String(matchId))}`, {
        headers: { 'Accept': 'application/json' }
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.success && data.fixture) {
        registerFixturesForMatchIntel([data.fixture]);
        return toMatchDetailRecord(data.fixture);
      }
    } catch (e) {}
    return null;
  }

  // ==========================================================================
  // 4. API COMMUNICATION & STATE REFRESH
  // ==========================================================================

  function buildQueryUrl() {
    const params = new URLSearchParams();
    params.set('tab', state.tab);
    params.set('horizon', state.horizon);
    params.set('source', state.source);
    if (state.country && state.country !== 'ALL') params.set('country', state.country);
    if (state.competition && state.competition !== 'ALL' && !state.competition.startsWith('unsupported::')) {
      params.set('competition', state.competition);
    }
    if (state.dateFrom) params.set('dateFrom', state.dateFrom);
    if (state.dateTo) params.set('dateTo', state.dateTo);
    if (state.season && state.season !== 'ALL') params.set('season', state.season);
    if (state.round && state.round !== 'ALL') params.set('round', state.round);
    if (state.status && state.status !== 'ALL') params.set('status', state.status);
    if (state.search.trim()) params.set('search', state.search.trim());
    params.set('timezone', state.timezone || 'UTC');
    params.set('page', String(state.page));
    params.set('pageSize', String(state.pageSize));
    return `${API_ENDPOINT}?${params.toString()}`;
  }

  async function fetchCalendarData() {
    // If user selected a directory competition not yet supported by provider, show honest notice without wiping cache
    if (state.competition && state.competition.startsWith('unsupported::')) {
      render();
      return;
    }

    const seq = ++state.requestSeq;
    state.loading = true;
    state.error = null;
    render();

    try {
      const res = await fetch(buildQueryUrl(), { headers: { 'Accept': 'application/json' } });
      if (!res.ok) {
        throw new Error(`Calendar feed returned HTTP ${res.status}`);
      }
      const data = await res.json();
      if (seq !== state.requestSeq) return; // Ignore out-of-order response
      if (!data || !data.success) {
        throw new Error(data?.error || 'Unable to retrieve verified calendar fixtures.');
      }
      state.lastResponse = data;
      state.error = null;
      registerFixturesForMatchIntel(data.fixtures || []);
    } catch (err) {
      if (seq !== state.requestSeq) return;
      // Section 9: Preserve existing verified records and clearly distinguish API disruption!
      state.error = (err && err.message) ? err.message : 'Football data provider temporarily unreachable.';
    } finally {
      if (seq === state.requestSeq) {
        state.loading = false;
        render();
      }
    }
  }

  async function triggerManualRefresh() {
    if (state.syncing) return;
    state.syncing = true;
    state.error = null;
    render();

    try {
      const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
      const token = (typeof localStorage !== 'undefined') ? (localStorage.getItem('dp_token') || localStorage.getItem('auth_token') || '') : '';
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'REFRESH',
          tab: state.tab,
          horizon: state.horizon,
          source: state.source,
          country: state.country,
          competition: (state.competition && !state.competition.startsWith('unsupported::')) ? state.competition : 'ALL',
          timezone: state.timezone,
          page: state.page,
          pageSize: state.pageSize
        })
      });
      if (!res.ok) throw new Error(`Sync request returned HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.success) {
        state.lastResponse = data;
        registerFixturesForMatchIntel(data.fixtures || []);
      }
    } catch (err) {
      state.error = (err && err.message) ? err.message : 'Unable to refresh calendar right now. Preserving verified records.';
    } finally {
      state.syncing = false;
      render();
    }
  }

  // ==========================================================================
  // 5. UI EVENT ACTIONS
  // ==========================================================================

  function setTab(nextTab) {
    const clean = String(nextTab || 'UPCOMING').toUpperCase();
    state.tab = ['UPCOMING', 'LIVE', 'COMPLETED', 'ALL'].includes(clean) ? clean : 'UPCOMING';
    state.status = 'ALL';
    state.page = 1;
    // Sync URL cleanly without re-entering full page teardown
    if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
      const targetUrl = state.tab === 'LIVE' ? '/matches/live' : '/matches';
      if (window.location.pathname !== targetUrl) {
        try { window.history.replaceState(null, '', targetUrl); } catch (e) {}
      }
    }
    fetchCalendarData();
  }

  function setHorizon(horizonId) {
    state.horizon = String(horizonId || 'all');
    state.dateFrom = '';
    state.dateTo = '';
    state.page = 1;
    if (state.tab !== 'UPCOMING') state.tab = 'UPCOMING';
    fetchCalendarData();
  }

  function setSource(src) {
    state.source = String(src || 'ALL');
    state.competition = 'ALL';
    state.unsupportedSelectedComp = null;
    state.page = 1;
    fetchCalendarData();
  }

  function setCountry(countryVal) {
    state.country = String(countryVal || 'ALL');
    state.competition = 'ALL';
    state.unsupportedSelectedComp = null;
    state.page = 1;
    fetchCalendarData();
  }

  function setCompetition(compVal) {
    state.competition = String(compVal || 'ALL');
    state.round = 'ALL';
    state.page = 1;
    if (state.competition.startsWith('unsupported::')) {
      const comps = getCompetitionsForSelector();
      state.unsupportedSelectedComp = comps.find(c => c.value === state.competition) || { name: 'Selected Competition', country: state.country };
      render();
      return;
    }
    state.unsupportedSelectedComp = null;
    fetchCalendarData();
  }

  function setDateRange(field, val) {
    if (field === 'from') state.dateFrom = String(val || '');
    if (field === 'to') state.dateTo = String(val || '');
    state.page = 1;
    fetchCalendarData();
  }

  function clearDateRange() {
    state.dateFrom = '';
    state.dateTo = '';
    state.page = 1;
    fetchCalendarData();
  }

  function setSeason(val) {
    state.season = String(val || 'ALL');
    state.page = 1;
    fetchCalendarData();
  }

  function setRound(val) {
    state.round = String(val || 'ALL');
    state.page = 1;
    fetchCalendarData();
  }

  function setStatusFilter(val) {
    state.status = String(val || 'ALL');
    if (state.status === 'POSTPONED' || state.status === 'CANCELLED' || state.status === 'SUSPENDED' || state.status === 'ABANDONED') {
      state.tab = 'ALL';
    } else if (state.status === 'LIVE' || state.status === 'HALF-TIME') {
      state.tab = 'LIVE';
    } else if (state.status === 'FULL-TIME' || state.status === 'AFTER EXTRA TIME' || state.status === 'PENALTIES') {
      state.tab = 'COMPLETED';
    } else if (state.status === 'UPCOMING') {
      state.tab = 'UPCOMING';
    }
    state.page = 1;
    fetchCalendarData();
  }

  function setTimezone(tz) {
    state.timezone = String(tz || 'UTC');
    state.page = 1;
    fetchCalendarData();
  }

  function setSearch(query) {
    state.search = String(query || '');
    state.page = 1;
    if (state.searchDebounceTimer) clearTimeout(state.searchDebounceTimer);
    state.searchDebounceTimer = setTimeout(() => {
      fetchCalendarData();
    }, 280);
  }

  function setPage(nextPage) {
    const totalPages = state.lastResponse?.pagination?.totalPages || 1;
    const clamped = Math.max(1, Math.min(totalPages, parseInt(nextPage, 10) || 1));
    if (clamped === state.page) return;
    state.page = clamped;
    fetchCalendarData();
  }

  function setPageSize(size) {
    const parsed = parseInt(size, 10) || 24;
    state.pageSize = [12, 24, 48, 96].includes(parsed) ? parsed : 24;
    state.page = 1;
    fetchCalendarData();
  }

  function resetAllFilters() {
    state.source = 'ALL';
    state.country = 'ALL';
    state.competition = 'ALL';
    state.unsupportedSelectedComp = null;
    state.horizon = 'all';
    state.dateFrom = '';
    state.dateTo = '';
    state.season = 'ALL';
    state.round = 'ALL';
    state.status = 'ALL';
    state.search = '';
    state.page = 1;
    fetchCalendarData();
  }

  function openMatchIntel(fixtureId) {
    const rec = findFixture(fixtureId);
    if (rec) {
      if (!root._matchRegistry) root._matchRegistry = new Map();
      root._matchRegistry.set(String(fixtureId), rec);
    }
    const safeUrl = `/match/${encodeURIComponent(String(fixtureId))}`;
    if (typeof root.navigateTo === 'function') {
      root.navigateTo(safeUrl);
    } else if (typeof window !== 'undefined') {
      window.location.href = safeUrl;
    }
  }

  // ==========================================================================
  // 6. COMPONENT RENDERERS (PREMIUM DARK UI — DESKTOP, TABLET & MOBILE)
  // ==========================================================================

  function renderFixtureCard(fx) {
    const ko = formatKickoffInTimezone(fx.kickoffAt, state.timezone);
    const stStyle = getStatusBadgeStyle(fx.displayStatus);
    const isLive = fx.displayStatus === 'LIVE' || fx.displayStatus === 'HALF-TIME';
    const isCompleted = fx.displayStatus === 'FULL-TIME' || fx.displayStatus === 'AFTER EXTRA TIME' || fx.displayStatus === 'PENALTIES';
    const hasScore = fx.scores && fx.scores.home !== null && fx.scores.away !== null;
    const isSaved = (typeof root.isMatchWatchlisted === 'function') ? root.isMatchWatchlisted(fx.fixtureId) : false;

    const ev = fx.evaluation || {};
    const hasQualifiedTip = Boolean(ev.qualified && ev.tip && ev.odds);
    const hasCalibratedProbs = Boolean(ev.probabilities && ev.probabilities.homeWin != null);
    const hasReschedule = Array.isArray(fx.rescheduleHistory) && fx.rescheduleHistory.length > 0;

    // Truthful Intelligence Strip (Section 7 — ZERO fabricated tips or confidence!)
    let intelHtml = '';
    if (hasQualifiedTip) {
      const evSign = Number(ev.expectedValue || 0) >= 0 ? '+' : '';
      intelHtml = `
        <div style="background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.32); padding: 9px 12px; border-radius: 8px; margin-bottom: 12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span style="font-size:0.78rem; font-weight:800; color:#34d399;">🤖 ${esc(ev.tip)}</span>
            <span style="font-size:0.76rem; font-weight:800; color:#fbbf24;">@${Number(ev.odds).toFixed(2)} <span style="color:#94a3b8;font-weight:600;">(${esc(ev.oddsProvider || 'Market')})</span></span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; font-size:0.72rem; color:#cbd5e1;">
            <span>Model Prob: <b style="color:#38bdf8;">${ev.modelProbability}%</b></span>
            <span>EV: <b style="color:${Number(ev.expectedValue) >= 0 ? '#34d399' : '#94a3b8'};">${evSign}${ev.expectedValue}%</b></span>
            <span>Conf: <b style="color:#34d399;">${ev.confidence}%</b></span>
          </div>
        </div>
      `;
    } else if (hasCalibratedProbs && !isCompleted) {
      const p = ev.probabilities;
      intelHtml = `
        <div style="background: rgba(59,130,246,0.08); border: 1px solid rgba(59,130,246,0.25); padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; font-size:0.73rem;">
          <div style="display:flex; justify-content:space-between; color:#93c5fd; font-weight:700; margin-bottom:4px;">
            <span>1X2 Model: H ${p.homeWin}% · D ${p.draw}% · A ${p.awayWin}%</span>
            ${fx.odds?.home ? `<span style="color:#fbbf24;">@${Number(fx.odds.home).toFixed(2)}</span>` : ''}
          </div>
          <div style="color:#94a3b8; font-size:0.7rem;">O2.5: ${p.over25}% · BTTS: ${p.bttsYes}% ${fx.odds?.provider ? `· ${esc(fx.odds.provider)}` : ''}</div>
        </div>
      `;
    } else if (isCompleted) {
      const htPart = (fx.scores && fx.scores.halfTimeHome !== null && fx.scores.halfTimeAway !== null)
        ? `HT ${fx.scores.halfTimeHome} - ${fx.scores.halfTimeAway}`
        : 'Verified Full-Time Result';
      intelHtml = `
        <div style="background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.25); padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; display:flex; justify-content:space-between; align-items:center; font-size:0.74rem; color:#94a3b8;">
          <span style="color:#34d399; font-weight:700;">✓ ${esc(htPart)}</span>
          <span>${esc(fx.providerSource || 'Verified Feed')}</span>
        </div>
      `;
    } else {
      intelHtml = `
        <div style="background: rgba(255,255,255,0.03); border: 1px dashed rgba(148,163,184,0.22); padding: 8px 12px; border-radius: 8px; margin-bottom: 12px; font-size:0.73rem; color:#94a3b8; display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span>⏳ Pre-match odds &amp; probabilities pending release</span>
          ${fx.homeTeam?.record || fx.awayTeam?.record ? '<span style="color:#60a5fa;font-weight:700;">Records synced</span>' : ''}
        </div>
      `;
    }

    const compLogoHtml = isSafeImageUrl(fx.competitionLogo)
      ? `<img src="${esc(fx.competitionLogo)}" alt="${esc(fx.competitionName)}" width="18" height="18" loading="lazy" style="width:18px;height:18px;object-fit:contain;flex-shrink:0;" onerror="this.style.display='none';">`
      : `<span>🏆</span>`;

    return `
      <article class="glass-card dp-cal-fixture-card" data-fixture-id="${esc(fx.fixtureId)}" data-status="${esc(fx.displayStatus)}" style="padding: 16px; border-radius: 14px; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(155deg, rgba(15,23,42,0.92), rgba(15,23,42,0.72)); border: 1px solid ${isLive ? 'rgba(239,68,68,0.45)' : 'rgba(148,163,184,0.16)'}; transition: border-color 0.2s ease;">
        <div>
          <!-- Competition Header & Official Status Badge -->
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom: 12px;">
            <div style="display:flex; align-items:center; gap:7px; min-width:0;">
              ${compLogoHtml}
              <div style="min-width:0;">
                <div style="font-size:0.77rem; font-weight:800; color:#93c5fd; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(fx.competitionName)}</div>
                <div style="font-size:0.69rem; color:#94a3b8;">${esc(fx.country)}${fx.seasonDisplay ? ` · ${esc(fx.seasonDisplay)}` : ''}${fx.round ? ` · ${esc(fx.round)}` : ''}</div>
              </div>
            </div>
            <span style="background:${stStyle.bg}; border:1px solid ${stStyle.border}; color:${stStyle.color}; font-size:0.68rem; font-weight:900; padding:3px 9px; border-radius:999px; white-space:nowrap; letter-spacing:0.3px;">
              ${stStyle.dot}${esc(fx.displayStatus)}${isLive && fx.clock ? ` (${esc(fx.clock)})` : ''}
            </span>
          </div>

          <!-- Match Date, Kickoff Time & Timezone -->
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.74rem; color:#cbd5e1; margin-bottom:12px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.06);">
            <span>📅 <b>${esc(ko.dateLabel)}</b></span>
            <span style="color:#e2e8f0; font-weight:800;">🕒 ${esc(ko.timeLabel)} <span style="color:#60a5fa; font-weight:700;">${esc(ko.tzAbbr)}</span></span>
          </div>

          ${hasReschedule ? `
            <div style="font-size:0.69rem; color:#fbbf24; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.3); padding:4px 8px; border-radius:6px; margin-bottom:10px;">
              🔄 Rescheduled from ${esc(formatKickoffInTimezone(fx.originalKickoffAt, state.timezone).dateLabel)}
            </div>
          ` : ''}

          <!-- Teams & Verified Score / Club Crests -->
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                ${renderCrestHtml(fx.homeTeam?.logo, fx.homeTeam?.name, 26)}
                <div style="min-width:0;">
                  <div style="font-weight:800; font-size:0.95rem; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(fx.homeTeam?.name)}</div>
                  ${fx.homeTeam?.record ? `<div style="font-size:0.68rem; color:#94a3b8;">W-D-L: ${esc(fx.homeTeam.record)}${fx.homeTeam?.form ? ` · ${esc(fx.homeTeam.form)}` : ''}</div>` : ''}
                </div>
              </div>
              ${hasScore ? `<span style="font-family:var(--font-display); font-size:1.3rem; font-weight:900; color:${isLive ? '#f87171' : '#ffffff'}; min-width:24px; text-align:right;">${fx.scores.home}</span>` : ''}
            </div>

            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                ${renderCrestHtml(fx.awayTeam?.logo, fx.awayTeam?.name, 26)}
                <div style="min-width:0;">
                  <div style="font-weight:800; font-size:0.95rem; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(fx.awayTeam?.name)}</div>
                  ${fx.awayTeam?.record ? `<div style="font-size:0.68rem; color:#94a3b8;">W-D-L: ${esc(fx.awayTeam.record)}${fx.awayTeam?.form ? ` · ${esc(fx.awayTeam.form)}` : ''}</div>` : ''}
                </div>
              </div>
              ${hasScore ? `<span style="font-family:var(--font-display); font-size:1.3rem; font-weight:900; color:${isLive ? '#f87171' : '#ffffff'}; min-width:24px; text-align:right;">${fx.scores.away}</span>` : ''}
            </div>
          </div>

          ${intelHtml}
        </div>

        <!-- Match Intel & Watchlist Action Row -->
        <div style="display:flex; gap:8px; margin-top:auto;">
          <a href="/match/${encodeURIComponent(fx.fixtureId)}" onclick="window.MatchDiscoveryCalendarEngine.openMatchIntel('${esc(fx.fixtureId)}'); return false;" class="btn btn-primary" style="flex:1; text-align:center; font-size:0.79rem; padding:9px 12px; border-radius:9px; font-weight:800; text-decoration:none;">
            Match Intel →
          </a>
          <button type="button" class="btn btn-secondary" onclick="if(typeof window.toggleWatchlist==='function') window.toggleWatchlist('${esc(fx.fixtureId)}', this)" title="${isSaved ? 'Saved in Watchlist' : 'Add to Watchlist'}" style="padding:9px 12px; border-radius:9px; font-weight:700;">
            ${isSaved ? '★' : '⭐'}
          </button>
        </div>
      </article>
    `;
  }

  function renderEmptyOrUnsupportedState(calState) {
    // 1. Explicitly selected competition from Directory that lacks live provider coverage
    if (state.unsupportedSelectedComp) {
      const u = state.unsupportedSelectedComp;
      return `
        <div class="glass-card" id="dp-cal-unsupported-state" style="padding: 36px 24px; text-align:center; border-radius:16px; border:1px solid rgba(245,158,11,0.35); background:rgba(15,23,42,0.85);">
          <div style="font-size:2.3rem; margin-bottom:10px;">📡</div>
          <h3 style="font-family:var(--font-display); font-size:1.25rem; color:#ffffff; margin:0 0 8px 0;">
            ${esc(u.name)} (${esc(u.country)}) — Live Provider Coverage Pending
          </h3>
          <p style="color:#94a3b8; max-width:560px; margin:0 auto 18px auto; font-size:0.86rem; line-height:1.55;">
            This competition is catalogued in DeepPredictBet's directory, but the active football data provider does not currently expose live fixtures or schedule endpoints for it. DeepPredictBet never fabricates unverified fixtures.
          </p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" onclick="window.MatchDiscoveryCalendarEngine.setCompetition('ALL')" style="padding:9px 18px; border-radius:9px; font-weight:800; font-size:0.82rem;">
              Show Supported ${esc(u.country !== 'ALL' ? u.country : '')} Competitions
            </button>
            <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.resetAllFilters()" style="padding:9px 18px; border-radius:9px; font-weight:700; font-size:0.82rem;">
              View All Supported Leagues
            </button>
          </div>
        </div>
      `;
    }

    // 2. Live In-Play genuinely has 0 matches right now
    if (state.tab === 'LIVE') {
      return `
        <div class="glass-card" id="dp-cal-empty-live" style="padding: 36px 24px; text-align:center; border-radius:16px; border:1px solid rgba(148,163,184,0.2); background:rgba(15,23,42,0.85);">
          <div style="font-size:2.3rem; margin-bottom:10px;">🏟️</div>
          <h3 style="font-family:var(--font-display); font-size:1.25rem; color:#ffffff; margin:0 0 8px 0;">
            No Matches Currently Live In-Play
          </h3>
          <p style="color:#94a3b8; max-width:560px; margin:0 auto 18px auto; font-size:0.86rem; line-height:1.55;">
            Continuous live discovery monitors ${calState.monitoredCompetitionsCount || 92} competitions around the clock. Matches automatically move into Live In-Play at kickoff.
          </p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" onclick="window.MatchDiscoveryCalendarEngine.setTab('UPCOMING')" style="padding:9px 18px; border-radius:9px; font-weight:800; font-size:0.82rem;">
              Browse Upcoming Fixtures
            </button>
            <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.setTab('COMPLETED')" style="padding:9px 18px; border-radius:9px; font-weight:700; font-size:0.82rem;">
              View Completed Results
            </button>
          </div>
        </div>
      `;
    }

    // 3. Exact Section 9 Empty State Copy for Upcoming / Selected Period
    return `
      <div class="glass-card" id="dp-cal-empty-state" style="padding: 36px 24px; text-align:center; border-radius:16px; border:1px solid rgba(59,130,246,0.3); background:rgba(15,23,42,0.85);">
        <div style="font-size:2.3rem; margin-bottom:10px;">🗓️</div>
        <h3 style="font-family:var(--font-display); font-size:1.2rem; color:#ffffff; margin:0 0 10px 0;">
          No scheduled fixtures are currently available within this date range. Continuous fixture discovery remains active.
        </h3>
        <p style="color:#94a3b8; max-width:600px; margin:0 auto 18px auto; font-size:0.84rem; line-height:1.55;">
          DeepPredictBet continuously monitors official schedules across ${calState.monitoredCompetitionsCount || 92} competitions with no permanent end date.
          ${calState.furthestDiscoveredDate ? `Verified future schedules currently extend through <b style="color:#60a5fa;">${esc(calState.furthestDiscoveredDate)}</b>.` : ''}
          ${calState.nextScheduledScanAt ? ` Next background sync: <b style="color:#34d399;">${esc(formatRelativeTimestamp(calState.nextScheduledScanAt))}</b>.` : ''}
        </p>
        <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" onclick="window.MatchDiscoveryCalendarEngine.setHorizon('all')" style="padding:9px 18px; border-radius:9px; font-weight:800; font-size:0.82rem;">
            View All Available Future Events
          </button>
          <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.setHorizon('30d')" style="padding:9px 16px; border-radius:9px; font-weight:700; font-size:0.82rem;">
            Next 30 Days
          </button>
          <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.resetAllFilters()" style="padding:9px 16px; border-radius:9px; font-weight:700; font-size:0.82rem;">
            Reset All Filters
          </button>
        </div>
      </div>
    `;
  }

  function render() {
    const container = (typeof document !== 'undefined') ? document.getElementById(state.mountedContainerId) : null;
    if (!container) return;

    const resp = state.lastResponse || {};
    const calState = resp.calendarState || {
      status: 'ACTIVE',
      refreshIntervalMinutes: 15,
      monitoredCompetitionsCount: 92,
      noPermanentEndDate: true
    };
    const tabCounts = resp.tabCounts || { upcoming: 0, live: 0, completed: 0, disrupted: 0 };
    const horizonCounts = resp.horizonCounts || {};
    const pagination = resp.pagination || { page: state.page, pageSize: state.pageSize, totalFiltered: 0, totalPages: 1 };
    const fixtures = state.unsupportedSelectedComp ? [] : (resp.fixtures || []);
    const kb = getKnowledgeBaseStats();
    const countries = getCountriesForSelector();
    const competitions = getCompetitionsForSelector();
    const seasons = resp.availableSeasons || [];
    const rounds = resp.availableRounds || [];

    // Ensure browser timezone is present in selector options
    const tzList = TIMEZONE_OPTIONS.slice();
    if (state.timezone && !tzList.some(t => t.value === state.timezone)) {
      tzList.unshift({ value: state.timezone, label: `Local (${state.timezone})` });
    }

    container.innerHTML = `
      <div id="dp-match-discovery-calendar-root" style="max-width:1360px; margin:0 auto; padding-bottom:48px;">
        <!-- Breadcrumb & Hero Header -->
        <div style="margin-bottom: 18px;">
          <div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:6px;">
            <a href="/" onclick="window.navigateTo('/'); return false;" style="color:var(--primary); text-decoration:none;">Home</a> › Match Discovery &amp; Live Calendar
          </div>

          <div style="display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:14px;">
            <div>
              <h1 style="font-family:var(--font-display); font-size:clamp(1.5rem, 2.8vw, 2.05rem); font-weight:900; color:#ffffff; margin:0; line-height:1.15;">
                ⚽ Match Discovery &amp; Live Calendar
              </h1>
              <p style="font-size:0.84rem; color:#94a3b8; margin:6px 0 0 0; max-width:740px;">
                Continuously updated, forward-looking football calendar synchronised with <b style="color:#e2e8f0;">🏆 Top Leagues — Elite (${kb.topLeaguesCount})</b> &amp; <b style="color:#e2e8f0;">🌐 Country Directory A-Z (${kb.countriesCount} Countries)</b>. No permanent end date.
              </p>
            </div>

            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <select aria-label="Display Timezone" onchange="window.MatchDiscoveryCalendarEngine.setTimezone(this.value)" style="background:rgba(15,23,42,0.9); color:#e2e8f0; border:1px solid rgba(148,163,184,0.28); border-radius:9px; padding:8px 11px; font-size:0.78rem; font-weight:700;">
                ${tzList.map(t => `<option value="${esc(t.value)}" ${state.timezone === t.value ? 'selected' : ''}>🌍 ${esc(t.label)}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-primary" onclick="window.MatchDiscoveryCalendarEngine.triggerManualRefresh()" ${state.syncing ? 'disabled' : ''} style="padding:8px 15px; border-radius:9px; font-size:0.79rem; font-weight:800; display:inline-flex; align-items:center; gap:6px;">
                <span>${state.syncing ? '⏳' : '🔄'}</span>
                <span>${state.syncing ? 'Syncing…' : 'Sync Latest'}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Continuous Discovery Live Telemetry Strip -->
        <div class="glass-card" style="padding:12px 16px; border-radius:12px; margin-bottom:16px; border:1px solid rgba(16,185,129,0.28); background:linear-gradient(135deg, rgba(16,185,129,0.08), rgba(15,23,42,0.88)); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; font-size:0.76rem;">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="display:inline-flex; align-items:center; gap:6px; background:rgba(16,185,129,0.18); color:#34d399; border:1px solid rgba(16,185,129,0.45); padding:3px 10px; border-radius:999px; font-weight:900;">
              ● CONTINUOUS DISCOVERY: ${esc(calState.status || 'ACTIVE')}
            </span>
            <span style="color:#cbd5e1;">Auto-Sync: <b>Every ${calState.refreshIntervalMinutes || 15}m</b> (Cloudflare Background Cron)</span>
            <span style="color:#94a3b8;">|</span>
            <span style="color:#cbd5e1;">Monitored: <b style="color:#60a5fa;">${calState.monitoredCompetitionsCount || 92} Live Competitions</b></span>
          </div>
          <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap; color:#94a3b8;">
            <span>Last Sync: <b style="color:#e2e8f0;">${esc(formatRelativeTimestamp(calState.lastSuccessfulScanAt))}</b></span>
            <span>Next Sync: <b style="color:#34d399;">${esc(formatRelativeTimestamp(calState.nextScheduledScanAt))}</b></span>
            ${calState.furthestDiscoveredDate ? `<span>Horizon Verified Through: <b style="color:#fbbf24;">${esc(calState.furthestDiscoveredDate)}</b> <span style="color:#34d399;">(Rolling ∞)</span></span>` : ''}
          </div>
        </div>

        ${state.error ? `
          <div id="dp-cal-error-banner" style="padding:12px 16px; border-radius:10px; margin-bottom:14px; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); color:#fde68a; font-size:0.81rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <strong>⚠️ Live Provider Sync Delayed:</strong> ${esc(state.error)}
              ${state.lastResponse ? ` Displaying preserved verified records (last successful sync: ${esc(formatRelativeTimestamp(calState.lastSuccessfulScanAt))}).` : ''}
            </div>
            <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.fetchCalendarData()" style="padding:6px 12px; font-size:0.76rem; font-weight:800; border-radius:7px;">Retry Safely</button>
          </div>
        ` : ''}

        <!-- Primary Mode Tabs (Section 6: Upcoming Fixtures | Live In-Play | Completed Results) -->
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
          <div role="tablist" aria-label="Calendar Primary Views" style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" role="tab" aria-selected="${state.tab === 'UPCOMING'}" onclick="window.MatchDiscoveryCalendarEngine.setTab('UPCOMING')" style="padding:10px 16px; border-radius:10px; font-weight:800; font-size:0.84rem; cursor:pointer; border:1px solid ${state.tab === 'UPCOMING' ? '#3b82f6' : 'rgba(148,163,184,0.22)'}; background:${state.tab === 'UPCOMING' ? 'linear-gradient(135deg,#2563eb,#1d4ed8)' : 'rgba(15,23,42,0.8)'}; color:#ffffff;">
              📅 Upcoming Fixtures <span style="opacity:0.9; font-size:0.78rem;">(${tabCounts.upcoming})</span>
            </button>
            <button type="button" role="tab" aria-selected="${state.tab === 'LIVE'}" onclick="window.MatchDiscoveryCalendarEngine.setTab('LIVE')" style="padding:10px 16px; border-radius:10px; font-weight:800; font-size:0.84rem; cursor:pointer; border:1px solid ${state.tab === 'LIVE' ? '#ef4444' : 'rgba(148,163,184,0.22)'}; background:${state.tab === 'LIVE' ? 'linear-gradient(135deg,#dc2626,#b91c1c)' : 'rgba(15,23,42,0.8)'}; color:#ffffff;">
              <span style="color:${state.tab === 'LIVE' ? '#ffffff' : '#ef4444'};">●</span> Live In-Play <span style="opacity:0.9; font-size:0.78rem;">(${tabCounts.live})</span>
            </button>
            <button type="button" role="tab" aria-selected="${state.tab === 'COMPLETED'}" onclick="window.MatchDiscoveryCalendarEngine.setTab('COMPLETED')" style="padding:10px 16px; border-radius:10px; font-weight:800; font-size:0.84rem; cursor:pointer; border:1px solid ${state.tab === 'COMPLETED' ? '#10b981' : 'rgba(148,163,184,0.22)'}; background:${state.tab === 'COMPLETED' ? 'linear-gradient(135deg,#059669,#047857)' : 'rgba(15,23,42,0.8)'}; color:#ffffff;">
              🏁 Completed Results <span style="opacity:0.9; font-size:0.78rem;">(${tabCounts.completed})</span>
            </button>
          </div>

          <!-- Knowledge-Base Authority Source Pills -->
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" onclick="window.MatchDiscoveryCalendarEngine.setSource('ALL')" style="padding:7px 12px; border-radius:8px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1px solid ${state.source === 'ALL' ? '#38bdf8' : 'rgba(148,163,184,0.22)'}; background:${state.source === 'ALL' ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.7)'}; color:${state.source === 'ALL' ? '#7dd3fc' : '#cbd5e1'};">
              All Competitions (${kb.unifiedTotal || 291})
            </button>
            <button type="button" onclick="window.MatchDiscoveryCalendarEngine.setSource('TOP_LEAGUES_ELITE')" style="padding:7px 12px; border-radius:8px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1px solid ${state.source === 'TOP_LEAGUES_ELITE' ? '#fbbf24' : 'rgba(148,163,184,0.22)'}; background:${state.source === 'TOP_LEAGUES_ELITE' ? 'rgba(245,158,11,0.18)' : 'rgba(15,23,42,0.7)'}; color:${state.source === 'TOP_LEAGUES_ELITE' ? '#fde68a' : '#cbd5e1'};">
              🏆 Top Leagues — Elite (${kb.topLeaguesCount || 96})
            </button>
            <button type="button" onclick="window.MatchDiscoveryCalendarEngine.setSource('COUNTRY_DIRECTORY')" style="padding:7px 12px; border-radius:8px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1px solid ${state.source === 'COUNTRY_DIRECTORY' ? '#34d399' : 'rgba(148,163,184,0.22)'}; background:${state.source === 'COUNTRY_DIRECTORY' ? 'rgba(16,185,129,0.18)' : 'rgba(15,23,42,0.7)'}; color:${state.source === 'COUNTRY_DIRECTORY' ? '#6ee7b7' : '#cbd5e1'};">
              🌐 Country Directory A-Z (${kb.countriesCount || 155})
            </button>
          </div>
        </div>

        <!-- Future Date Horizon Quick Bar (Upcoming Fixtures Tab) -->
        ${state.tab === 'UPCOMING' ? `
          <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:14px; -webkit-overflow-scrolling:touch;">
            ${HORIZON_OPTIONS.map(h => {
              const active = state.horizon === h.id && !state.dateFrom && !state.dateTo;
              const cnt = horizonCounts[h.id] !== undefined ? horizonCounts[h.id] : 0;
              return `
                <button type="button" data-horizon="${esc(h.id)}" onclick="window.MatchDiscoveryCalendarEngine.setHorizon('${esc(h.id)}')" style="white-space:nowrap; padding:7px 12px; border-radius:999px; font-size:0.75rem; font-weight:800; cursor:pointer; border:1px solid ${active ? '#3b82f6' : 'rgba(148,163,184,0.22)'}; background:${active ? 'rgba(59,130,246,0.24)' : 'rgba(15,23,42,0.75)'}; color:${active ? '#ffffff' : '#cbd5e1'};">
                  ${esc(h.short)} <span style="opacity:0.8; font-weight:700;">(${cnt})</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}

        <!-- Multi-Dimensional Discovery Filters Panel -->
        <div class="glass-card" style="padding:14px 16px; border-radius:14px; margin-bottom:18px; border:1px solid rgba(148,163,184,0.18); background:rgba(15,23,42,0.82);">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; align-items:end;">
            <!-- Country Directory Selector -->
            <div>
              <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Country (Directory A-Z)</label>
              <select aria-label="Filter by Country" onchange="window.MatchDiscoveryCalendarEngine.setCountry(this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:8px 10px; font-size:0.78rem; font-weight:600;">
                <option value="ALL">All Countries (${countries.length})</option>
                ${countries.map(c => `<option value="${esc(c.country)}" ${state.country === c.country ? 'selected' : ''}>${esc(c.emoji)} ${esc(c.country)} (${c.supportedCompetitions}/${c.totalCompetitions} live${c.liveFixtures ? ` · ${c.liveFixtures} fx` : ''})</option>`).join('')}
              </select>
            </div>

            <!-- Competition Selector (Unified Registry) -->
            <div>
              <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Competition (${competitions.length})</label>
              <select aria-label="Filter by Competition" onchange="window.MatchDiscoveryCalendarEngine.setCompetition(this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:8px 10px; font-size:0.78rem; font-weight:600;">
                <option value="ALL">All Matching Competitions</option>
                ${competitions.map(c => {
                  const tag = c.isProviderSupported
                    ? `🟢 ${c.name} — ${c.country}${c.upcomingCount ? ` (${c.upcomingCount})` : ''}`
                    : `⚪ ${c.name} — ${c.country} [Provider Pending]`;
                  return `<option value="${esc(c.value)}" ${state.competition === c.value ? 'selected' : ''}>${esc(tag)}</option>`;
                }).join('')}
              </select>
            </div>

            <!-- Date Range From / To -->
            <div>
              <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Date From</label>
              <input type="date" aria-label="Date From" value="${esc(state.dateFrom)}" onchange="window.MatchDiscoveryCalendarEngine.setDateRange('from', this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:7px 10px; font-size:0.78rem;" />
            </div>

            <div>
              <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Date To</label>
              <input type="date" aria-label="Date To" value="${esc(state.dateTo)}" onchange="window.MatchDiscoveryCalendarEngine.setDateRange('to', this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:7px 10px; font-size:0.78rem;" />
            </div>

            <!-- Season & Status -->
            <div>
              <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Match Status</label>
              <select aria-label="Filter by Status" onchange="window.MatchDiscoveryCalendarEngine.setStatusFilter(this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:8px 10px; font-size:0.78rem; font-weight:600;">
                ${OFFICIAL_STATUS_OPTIONS.map(o => `<option value="${esc(o.value)}" ${state.status === o.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
              </select>
            </div>

            ${seasons.length > 0 ? `
              <div>
                <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Season</label>
                <select aria-label="Filter by Season" onchange="window.MatchDiscoveryCalendarEngine.setSeason(this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:8px 10px; font-size:0.78rem; font-weight:600;">
                  <option value="ALL">All Seasons</option>
                  ${seasons.map(s => `<option value="${esc(s)}" ${state.season === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
                </select>
              </div>
            ` : ''}

            ${rounds.length > 1 ? `
              <div>
                <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Matchday / Round</label>
                <select aria-label="Filter by Round" onchange="window.MatchDiscoveryCalendarEngine.setRound(this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:8px 10px; font-size:0.78rem; font-weight:600;">
                  <option value="ALL">All Rounds</option>
                  ${rounds.map(r => `<option value="${esc(r)}" ${state.round === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                </select>
              </div>
            ` : ''}

            <!-- Search Input -->
            <div>
              <label style="display:block; font-size:0.69rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">Search Club / League</label>
              <input type="search" id="dp-cal-search-input" placeholder="e.g. Arsenal, Serie B, Real Madrid…" value="${esc(state.search)}" oninput="window.MatchDiscoveryCalendarEngine.setSearch(this.value)" style="width:100%; background:#0f172a; color:#ffffff; border:1px solid rgba(148,163,184,0.26); border-radius:8px; padding:8px 10px; font-size:0.78rem;" />
            </div>
          </div>

          <!-- Results Summary & Quick Reset -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.06); font-size:0.76rem; color:#94a3b8;">
            <div>
              Showing <b style="color:#ffffff;">${fixtures.length}</b> of <b style="color:#60a5fa;">${state.unsupportedSelectedComp ? 0 : pagination.totalFiltered}</b> verified matches
              ${state.loading ? ' · <span style="color:#38bdf8; font-weight:700;">Updating…</span>' : ''}
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
              <select aria-label="Results Per Page" onchange="window.MatchDiscoveryCalendarEngine.setPageSize(this.value)" style="background:#0f172a; color:#cbd5e1; border:1px solid rgba(148,163,184,0.24); border-radius:6px; padding:4px 8px; font-size:0.74rem;">
                ${[12, 24, 48, 96].map(sz => `<option value="${sz}" ${state.pageSize === sz ? 'selected' : ''}>${sz} / page</option>`).join('')}
              </select>
              <button type="button" onclick="window.MatchDiscoveryCalendarEngine.resetAllFilters()" style="background:transparent; border:1px solid rgba(148,163,184,0.25); color:#cbd5e1; border-radius:6px; padding:4px 10px; font-size:0.74rem; font-weight:700; cursor:pointer;">
                Reset Filters
              </button>
            </div>
          </div>
        </div>

        <!-- Fixture Grid or Honest Empty / Unsupported State -->
        ${fixtures.length > 0 ? `
          <div class="matches-discovery-grid" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(310px, 1fr)); gap:16px;">
            ${fixtures.map(renderFixtureCard).join('')}
          </div>

          <!-- Pagination Bar -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-top:22px; padding:12px 16px; border-radius:12px; background:rgba(15,23,42,0.8); border:1px solid rgba(148,163,184,0.18);">
            <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.setPage(${pagination.page - 1})" ${pagination.page <= 1 ? 'disabled' : ''} style="padding:8px 16px; border-radius:8px; font-size:0.8rem; font-weight:800;">
              ← Previous
            </button>
            <div style="font-size:0.82rem; color:#cbd5e1; font-weight:700;">
              Page <b style="color:#ffffff;">${pagination.page}</b> of <b style="color:#ffffff;">${pagination.totalPages}</b>
              <span style="color:#94a3b8; margin-left:6px;">(${pagination.totalFiltered} total verified fixtures · no artificial cap)</span>
            </div>
            <button type="button" class="btn btn-secondary" onclick="window.MatchDiscoveryCalendarEngine.setPage(${pagination.page + 1})" ${pagination.page >= pagination.totalPages ? 'disabled' : ''} style="padding:8px 16px; border-radius:8px; font-size:0.8rem; font-weight:800;">
              Next →
            </button>
          </div>
        ` : (state.loading && !state.lastResponse ? `
          <div class="glass-card" style="padding:40px 20px; text-align:center; border-radius:14px; color:#94a3b8;">
            <div style="font-size:1.6rem; margin-bottom:8px;">⚽</div>
            <div style="font-weight:700; color:#e2e8f0;">Loading verified continuous match calendar…</div>
          </div>
        ` : renderEmptyOrUnsupportedState(calState))}
      </div>
    `;
  }

  function mountCalendarPage(container, options = {}) {
    if (container && container.id) {
      state.mountedContainerId = container.id;
    }
    if (options.liveOnly) {
      state.tab = 'LIVE';
    } else if (options.initialTab) {
      state.tab = String(options.initialTab).toUpperCase();
    } else if (state.tab === 'LIVE' && !options.liveOnly) {
      state.tab = 'UPCOMING';
    }
    state.page = 1;
    // Render immediate shell with cached data while refreshing in background
    render();
    fetchCalendarData();
  }

  const api = {
    OFFICIAL_STATUS_OPTIONS,
    HORIZON_OPTIONS,
    TIMEZONE_OPTIONS,
    mountCalendarPage,
    fetchCalendarData,
    triggerManualRefresh,
    setTab,
    setHorizon,
    setSource,
    setCountry,
    setCompetition,
    setDateRange,
    clearDateRange,
    setSeason,
    setRound,
    setStatusFilter,
    setTimezone,
    setSearch,
    setPage,
    setPageSize,
    resetAllFilters,
    openMatchIntel,
    findFixture,
    fetchFixtureByIdFromApi,
    toMatchDetailRecord,
    formatKickoffInTimezone,
    getState: () => ({ ...state })
  };

  root.MatchDiscoveryCalendarEngine = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
