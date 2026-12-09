/**
 * DeepPredictBet — AI Scout Continuous Future Fixtures Discovery Engine (Frontend Controller & Dashboard)
 *
 * Transforms AI Scout from a one-time static lookup into a persistent, continuously operating
 * forward-looking discovery and evaluation workspace synchronized with:
 *   - Server-side persistent KV discovery store (/api/scout/discovery)
 *   - 24/7 Cloudflare Scheduled Cron Worker (deeppredictbet-ai-scout-cron, every 15 min)
 *   - Universal Competition Registry (🏆 Top Leagues — Elite + 🌐 Country Directory A-Z)
 *   - Existing Hero Ask AI Scout, Active Betslip Builder, Bet Generator & Bet Doctor
 */

(function (root) {
  'use strict';

  const HORIZON_TABS = [
    { id: 'all',         label: 'All Available Future', short: 'All Future' },
    { id: 'today',       label: 'Today',                short: 'Today' },
    { id: 'tomorrow',    label: 'Tomorrow',             short: 'Tomorrow' },
    { id: '24h',         label: 'Next 24 Hours',        short: '24h' },
    { id: '7d',          label: 'Next 7 Days',          short: '7d' },
    { id: '14d',         label: 'Next 14 Days',         short: '14d' },
    { id: '30d',         label: 'Next 30 Days',         short: '30d' },
    { id: '60d',         label: 'Next 60 Days',         short: '60d' },
    { id: '90d',         label: 'Next 90 Days',         short: '90d' },
    { id: '180d',        label: 'Next 180 Days',        short: '180d' },
    { id: '365d',        label: 'Next 365 Days',        short: '365d' },
    { id: 'beyond_365d', label: 'Beyond 365 Days',      short: '>365d' }
  ];

  const STATUS_BADGES = {
    QUALIFIED:                { label: 'QUALIFIED',                dot: '🟢', bg: 'rgba(16,185,129,0.18)', border: 'rgba(16,185,129,0.55)', color: '#34d399' },
    AWAITING_DATA:            { label: 'AWAITING DATA',            dot: '⏳', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)', color: '#fbbf24' },
    UNDER_EVALUATION:         { label: 'UNDER EVALUATION',         dot: '🔄', bg: 'rgba(56,189,248,0.16)', border: 'rgba(56,189,248,0.45)', color: '#7dd3fc' },
    NOT_QUALIFIED:            { label: 'NOT QUALIFIED',            dot: '⚪', bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.35)', color: '#cbd5e1' },
    DISCOVERED:               { label: 'DISCOVERED',               dot: '🔵', bg: 'rgba(59,130,246,0.16)', border: 'rgba(59,130,246,0.45)', color: '#93c5fd' },
    SUSPENDED_OR_RESCHEDULED: { label: 'SUSPENDED / RESCHEDULED',  dot: '⚠️', bg: 'rgba(239,68,68,0.16)',  border: 'rgba(239,68,68,0.45)',  color: '#fca5a5' },
    COMPLETED:                { label: 'COMPLETED',                dot: '🏁', bg: 'rgba(100,116,139,0.18)', border: 'rgba(100,116,139,0.4)', color: '#94a3b8' }
  };

  const state = {
    initialized: false,
    loading: false,
    actionBusy: false,
    lastFetchError: null,
    statusBanner: null,
    statusBannerTone: 'info',
    mountElementId: 'ai-scout-continuous-discovery-root',
    // Interactive view filters
    viewMode: 'ALL_DISCOVERED', // 'ALL_DISCOVERED' | 'QUALIFIED_ONLY' | 'DIAGNOSTICS'
    horizon: 'all',
    statusFilter: 'ALL',
    competitionFilter: 'ALL',
    countryFilter: 'ALL',
    searchQuery: '',
    dateFilter: '',
    sortMode: 'chronological',
    page: 1,
    pageSize: 20,
    // Persistent discovery snapshot from /api/scout/discovery
    scoutingState: {
      status: 'ACTIVE',
      enabled: true,
      refreshIntervalMinutes: 15,
      lastScanAt: null,
      lastSuccessfulScanAt: null,
      nextScheduledScanAt: null,
      totalCyclesCompleted: 0,
      consecutiveFailures: 0,
      lastError: null,
      furthestDiscoveredDate: null,
      furthestCalendarDate: null,
      noPermanentEndDate: true
    },
    counts: {
      totalDiscovered: 0,
      qualified: 0,
      awaitingData: 0,
      underEvaluation: 0,
      notQualified: 0,
      discoveredRaw: 0,
      suspendedOrRescheduled: 0,
      completedArchived: 0,
      competitionsMonitored: 44,
      competitionsWithPublishedSchedule: 0,
      competitionsAwaitingNextSeason: 0
    },
    horizonCounts: {
      today: 0, tomorrow: 0, '24h': 0, '7d': 0, '14d': 0, '30d': 0,
      '60d': 0, '90d': 0, '180d': 0, '365d': 0, beyond_365d: 0, all: 0
    },
    pagination: { page: 1, pageSize: 20, totalFiltered: 0, totalPages: 1 },
    fixtures: [],
    qualifiedSelections: [],
    competitions: [],
    scanLogs: [],
    isAdminView: false,
    bgRefreshTimer: null
  };

  // ==========================================================================
  // 1. SAFE HELPERS & AUTHENTICATION CHECKS (REUSES EXISTING RBAC)
  // ==========================================================================

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isCurrentAdminUser() {
    try {
      if (typeof root.isFounderAuthenticated === 'function') return !!root.isFounderAuthenticated();
      if (typeof localStorage === 'undefined') return false;
      if (localStorage.getItem('userLoggedIn') !== 'true') return false;
      const role = (localStorage.getItem('user_role') || '').trim().toUpperCase();
      if (role !== 'ADMIN') return false;
      const email = (localStorage.getItem('currentUserEmail') || '').trim().toLowerCase();
      const username = (localStorage.getItem('currentUsername') || '').trim().toLowerCase();
      return (
        email === 'admin@deeppredictbet.com' ||
        email === 'egeruennamdi@gmail.com' ||
        username === 'egeruennamdi78' ||
        username === 'egeruennamdi'
      );
    } catch (e) {
      return false;
    }
  }

  function buildAuthHeaders() {
    const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    try {
      if (typeof localStorage !== 'undefined') {
        const sess = localStorage.getItem('dp_session_id') || localStorage.getItem('sessionId') || localStorage.getItem('authToken') || '';
        if (sess && sess.trim()) {
          headers['Authorization'] = `Bearer ${sess.trim()}`;
        }
        const adminKey = localStorage.getItem('dp_admin_key') || '';
        if (adminKey && adminKey.trim()) {
          headers['X-Admin-Key'] = adminKey.trim();
        }
      }
    } catch (e) {}
    return headers;
  }

  function formatUtcTimestamp(iso) {
    if (!iso) return 'Pending first scan';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  }

  function formatMatchDateDisplay(iso) {
    if (!iso) return 'TBD';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return 'TBD';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = months[d.getUTCMonth()];
    const yyyy = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mi = String(d.getUTCMinutes()).padStart(2, '0');
    return `${dd} ${mm} ${yyyy}, ${hh}:${mi} UTC`;
  }

  function renderSafeCrestHtml(teamObj, size = 20) {
    const name = (teamObj && teamObj.name) ? String(teamObj.name) : 'Club';
    const rawLogo = (teamObj && teamObj.logo) ? String(teamObj.logo).trim() : '';
    if (/^https?:\/\//i.test(rawLogo)) {
      return `<img src="${escHtml(rawLogo)}" alt="${escHtml(name)} crest" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:4px;flex-shrink:0;" onerror="this.style.display='none';">`;
    }
    const initials = name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || 'FC';
    return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.35);font-size:9px;font-weight:800;color:#e2e8f0;flex-shrink:0;">${escHtml(initials)}</span>`;
  }

  // ==========================================================================
  // 2. BRIDGE TO EXISTING AI SCOUT, HERO ASK AI SCOUT & ACTIVE BETSLIP BUILDER
  // ==========================================================================

  function convertDiscoveryRecordToAppMatch(rec) {
    if (!rec || !rec.homeTeam || !rec.awayTeam) return null;
    const koIso = rec.kickoffAt || '';
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const fxDate = koIso.slice(0, 10);
    const dateTag = fxDate === todayIso ? 'today' : (fxDate === tomorrowIso ? 'tomorrow' : 'future');
    const ev = rec.evaluation || {};

    return {
      id: rec.fixtureId,
      fixtureId: rec.fixtureId,
      providerFixtureId: rec.providerFixtureId,
      homeTeam: {
        name: rec.homeTeam.name,
        logo: rec.homeTeam.logo || ''
      },
      awayTeam: {
        name: rec.awayTeam.name,
        logo: rec.awayTeam.logo || ''
      },
      league: rec.competitionName || 'Football League',
      competitionId: rec.competitionId || null,
      competitionSlug: rec.competitionSlug || null,
      country: rec.country || '',
      rawDate: koIso,
      time: formatMatchDateDisplay(koIso),
      date: dateTag,
      dateSlot: fxDate || 'future',
      isLive: rec.rawStatus === 'LIVE',
      isFT: false,
      status: rec.rawStatus || 'NS',
      statusShort: rec.rawStatus || 'NS',
      scoutingStatus: rec.scoutingStatus,
      tip: ev.tip || null,
      odds: (ev.odds && Number(ev.odds) > 1.01) ? Number(ev.odds) : null,
      oddsProvider: ev.oddsProvider || (rec.odds && rec.odds.provider) || null,
      confidenceVal: ev.confidence || null,
      modelProbability: ev.modelProbability || null,
      impliedProbability: ev.impliedProbability || null,
      expectedValue: ev.expectedValue != null ? ev.expectedValue : null,
      aiAnalysis: ev.rationale || ev.reason || '',
      predictions: ev.probabilities ? {
        home: Math.round(ev.probabilities.homeWin || 40),
        draw: Math.round(ev.probabilities.draw || 28),
        away: Math.round(ev.probabilities.awayWin || 32)
      } : undefined,
      sourceTag: 'CONTINUOUS_DISCOVERY_ENGINE'
    };
  }

  function syncGlobalDiscoveryPools() {
    const qualifiedMatches = (state.qualifiedSelections || []).map(convertDiscoveryRecordToAppMatch).filter(Boolean);
    const allDiscoveredMatches = (state.fixtures || []).map(convertDiscoveryRecordToAppMatch).filter(Boolean);

    root.AI_SCOUT_QUALIFIED_SELECTIONS = qualifiedMatches;
    root.AI_SCOUT_DISCOVERED_FIXTURES = allDiscoveredMatches;

    // Also hydrate window.DYNAMIC_MATCH_DATA cleanly without duplicating entries
    const existingDyn = Array.isArray(root.DYNAMIC_MATCH_DATA) ? root.DYNAMIC_MATCH_DATA : [];
    const byId = new Map();
    for (const m of qualifiedMatches) byId.set(String(m.id), m);
    for (const m of allDiscoveredMatches) {
      if (!byId.has(String(m.id))) byId.set(String(m.id), m);
    }
    for (const m of existingDyn) {
      if (m && m.id && !byId.has(String(m.id))) byId.set(String(m.id), m);
    }
    root.DYNAMIC_MATCH_DATA = Array.from(byId.values());

    // Refresh Hero Ask AI Scout output automatically if it previously rendered empty or stale!
    const heroEl = typeof document !== 'undefined' ? document.getElementById('hero-scout-results') : null;
    if (heroEl && qualifiedMatches.length > 0) {
      const currentCount = (root.appState && Array.isArray(root.appState.aiScoutSelections)) ? root.appState.aiScoutSelections.length : 0;
      if (currentCount === 0 && typeof root.quickPromptScout === 'function') {
        const req = (root.appState && root.appState.aiScoutRequestedCount) || (root.DEFAULT_AI_SCOUT_SELECTION_COUNT || 40);
        root.quickPromptScout(`Generate ${req} selections`, false);
      }
    }
  }

  // ==========================================================================
  // 3. SERVER-SIDE API INTEGRATION (/api/scout/discovery)
  // ==========================================================================

  function applyApiPayload(json) {
    if (!json || typeof json !== 'object') return;
    if (json.scoutingState) state.scoutingState = { ...state.scoutingState, ...json.scoutingState };
    if (json.counts) state.counts = { ...state.counts, ...json.counts };
    if (json.horizonCounts) state.horizonCounts = { ...state.horizonCounts, ...json.horizonCounts };
    if (json.pagination) state.pagination = { ...state.pagination, ...json.pagination };
    if (Array.isArray(json.fixtures)) state.fixtures = json.fixtures;
    if (Array.isArray(json.qualifiedSelections)) state.qualifiedSelections = json.qualifiedSelections;
    if (Array.isArray(json.competitions)) state.competitions = json.competitions;
    if (Array.isArray(json.scanLogs)) state.scanLogs = json.scanLogs;
    if (typeof json.isAdminView === 'boolean') state.isAdminView = json.isAdminView;
    state.lastFetchError = null;
    syncGlobalDiscoveryPools();
  }

  async function fetchDiscoverySnapshot(overrideParams = {}) {
    if (typeof root.fetch !== 'function') return null;
    state.loading = true;
    renderDashboardDom();

    const effStatus = state.viewMode === 'QUALIFIED_ONLY' ? 'QUALIFIED' : state.statusFilter;
    const params = new URLSearchParams({
      horizon: overrideParams.horizon || state.horizon || 'all',
      status: overrideParams.status || effStatus || 'ALL',
      competition: overrideParams.competition || state.competitionFilter || 'ALL',
      country: overrideParams.country || state.countryFilter || 'ALL',
      search: overrideParams.search !== undefined ? overrideParams.search : state.searchQuery,
      date: overrideParams.date !== undefined ? overrideParams.date : state.dateFilter,
      sort: overrideParams.sort || state.sortMode || 'chronological',
      page: String(overrideParams.page || state.page || 1),
      pageSize: String(overrideParams.pageSize || state.pageSize || 20)
    });

    try {
      const res = await root.fetch(`/api/scout/discovery?${params.toString()}`, {
        method: 'GET',
        headers: buildAuthHeaders()
      });
      const json = await res.json();
      if (res.ok && json && json.success) {
        applyApiPayload(json);
      } else {
        state.lastFetchError = (json && json.error) || `Discovery API returned HTTP ${res.status}. Previously loaded fixtures remain preserved.`;
      }
    } catch (e) {
      // Section 11: NEVER erase previously discovered fixtures on temporary network/API failure!
      state.lastFetchError = 'Temporary connection issue while refreshing AI Scout discovery. Previously verified fixtures remain preserved.';
    } finally {
      state.loading = false;
      renderDashboardDom();
    }
    return state;
  }

  async function sendControlAction(action, extraBody = {}) {
    if (typeof root.fetch !== 'function' || state.actionBusy) return null;
    state.actionBusy = true;
    state.statusBanner = action === 'PAUSE'
      ? 'Pausing continuous background scouting (preserving all discovered fixtures)...'
      : (action === 'DEEP_DISCOVER'
        ? 'Scanning extended rolling future calendars across monitored competitions...'
        : 'Running live AI Scout discovery & evaluation cycle...');
    state.statusBannerTone = 'info';
    renderDashboardDom();

    try {
      const res = await root.fetch('/api/scout/discovery', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ action, horizon: state.horizon, ...extraBody })
      });
      const json = await res.json();
      if (res.ok && json && json.success) {
        applyApiPayload(json);
        state.statusBanner = json.message || `Action ${action} completed successfully.`;
        state.statusBannerTone = 'success';
      } else {
        state.statusBanner = (json && json.error) || `Action ${action} could not be completed (HTTP ${res.status}).`;
        state.statusBannerTone = 'error';
      }
    } catch (e) {
      state.statusBanner = 'Unable to contact scouting service right now. Previously discovered fixtures remain safely preserved.';
      state.statusBannerTone = 'error';
    } finally {
      state.actionBusy = false;
      renderDashboardDom();
    }
    return state;
  }

  // ==========================================================================
  // 4. INTERACTIVE CONTROLS & BETSLIP INTEGRATION
  // ==========================================================================

  function setHorizon(horizonId) {
    state.horizon = horizonId || 'all';
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setViewMode(mode) {
    state.viewMode = mode || 'ALL_DISCOVERED';
    state.page = 1;
    if (state.viewMode === 'DIAGNOSTICS') {
      renderDashboardDom();
      return Promise.resolve(state);
    }
    return fetchDiscoverySnapshot();
  }

  function setStatusFilter(val) {
    state.statusFilter = val || 'ALL';
    state.viewMode = val === 'QUALIFIED' ? 'QUALIFIED_ONLY' : 'ALL_DISCOVERED';
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setCompetitionFilter(val) {
    state.competitionFilter = val || 'ALL';
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setCountryFilter(val) {
    state.countryFilter = val || 'ALL';
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setSearchQuery(val) {
    state.searchQuery = String(val || '');
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setDateFilter(val) {
    state.dateFilter = String(val || '');
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setSortMode(val) {
    state.sortMode = val === 'confidence' ? 'confidence' : 'chronological';
    state.page = 1;
    return fetchDiscoverySnapshot();
  }

  function setPage(p) {
    state.page = Math.max(1, Math.min(Number(p) || 1, state.pagination.totalPages || 1));
    return fetchDiscoverySnapshot();
  }

  function addQualifiedFixtureToBetslip(fixtureId) {
    const rec = (state.fixtures || []).find(f => f.fixtureId === fixtureId)
      || (state.qualifiedSelections || []).find(f => f.fixtureId === fixtureId);
    if (!rec || !rec.evaluation || !rec.evaluation.tip || !rec.evaluation.odds) return false;

    const appMatch = convertDiscoveryRecordToAppMatch(rec);
    if (!root.appState) root.appState = { betslip: [] };
    if (!Array.isArray(root.appState.betslip)) root.appState.betslip = [];

    const exists = root.appState.betslip.some(s => String(s.matchId) === String(rec.fixtureId));
    if (!exists) {
      root.appState.betslip.push({
        matchId: rec.fixtureId,
        match: appMatch,
        tip: rec.evaluation.tip,
        odds: Number(rec.evaluation.odds),
        selectionOrigin: 'AUTOMATIC'
      });
    }
    if (typeof root.renderBetslip === 'function') root.renderBetslip();
    const drawer = typeof document !== 'undefined' ? document.getElementById('floating-betslip-drawer') : null;
    if (drawer) drawer.classList.add('open');
    if (typeof root.showAppNotification === 'function') {
      root.showAppNotification(`✅ Added ${rec.homeTeam.name} vs ${rec.awayTeam.name} (${rec.evaluation.tip} @ ${Number(rec.evaluation.odds).toFixed(2)}) to Active Betslip.`);
    }
    return true;
  }

  // ==========================================================================
  // 5. PERSISTENT CONTINUOUS SCOUTING DASHBOARD RENDERER (SECTIONS 7 & 10)
  // ==========================================================================

  function buildNonTerminalEmptyQualificationHtml(contextLabel = 'current filter') {
    const sc = state.scoutingState;
    const c = state.counts;
    const isActive = sc.enabled !== false;
    return `
      <div id="ai-scout-nonterminal-empty" style="display:flex;flex-direction:column;gap:12px;padding:24px 20px;text-align:center;background:linear-gradient(145deg,rgba(10,18,36,0.95),rgba(15,23,42,0.92));border:1.5px solid rgba(56,189,248,0.38);border-radius:14px;">
        <div style="display:inline-flex;align-items:center;justify-content:center;gap:8px;margin:0 auto;padding:4px 12px;border-radius:999px;background:${isActive ? 'rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:#34d399' : 'rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fbbf24'};font-size:0.72rem;font-weight:900;letter-spacing:0.6px;">
          <span>${isActive ? '🟢 CONTINUOUS SCOUTING: ACTIVE' : '⏸ CONTINUOUS SCOUTING: PAUSED'}</span>
          <span>·</span>
          <span>NO PERMANENT END DATE</span>
        </div>
        <div style="font-weight:900;color:#ffffff;font-size:1.05rem;letter-spacing:0.5px;">
          NO QUALIFYING AI SCOUT SELECTIONS AT THIS TIME
        </div>
        <div style="font-size:0.84rem;color:#cbd5e1;max-width:680px;margin:0 auto;line-height:1.55;">
          Continuous fixture discovery remains <strong style="color:${isActive ? '#34d399' : '#fbbf24'};">${isActive ? 'ACTIVE' : 'PAUSED'}</strong> across <strong style="color:#ffffff;">${c.competitionsMonitored} monitored competitions</strong>.
          Currently tracking <strong style="color:#38bdf8;">${c.totalDiscovered} genuine future fixture(s)</strong> (<strong style="color:#fbbf24;">${c.awaitingData} awaiting bookmaker odds/stats</strong>) for ${escHtml(contextLabel)}.
          Newly published schedules and arriving market odds are automatically re-evaluated on every scheduled background cycle${sc.nextScheduledScanAt ? ` (next scan: ${escHtml(formatUtcTimestamp(sc.nextScheduledScanAt))})` : ''}.
        </div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:4px;">
          <button type="button" class="btn btn-primary" onclick="window.AiScoutDiscoveryEngine.setViewMode('ALL_DISCOVERED')" style="font-size:0.78rem;padding:8px 15px;border-radius:8px;font-weight:800;">
            🌐 View All ${c.totalDiscovered} Discovered Future Fixtures
          </button>
          <button type="button" class="btn btn-secondary" onclick="window.AiScoutDiscoveryEngine.setHorizon('all')" style="font-size:0.78rem;padding:8px 14px;border-radius:8px;font-weight:700;">
            🔭 Expand to All Horizons
          </button>
          <button type="button" class="btn btn-secondary" onclick="window.AiScoutDiscoveryEngine.manualRefresh()" style="font-size:0.78rem;padding:8px 14px;border-radius:8px;font-weight:700;">
            🔄 Manual Refresh
          </button>
        </div>
      </div>
    `;
  }

  function renderFixtureRowHtml(rec) {
    const badge = STATUS_BADGES[rec.scoutingStatus] || STATUS_BADGES.DISCOVERED;
    const ev = rec.evaluation || {};
    const isQual = rec.scoutingStatus === 'QUALIFIED' && ev.qualified;
    const hasOdds = Boolean(rec.odds && (rec.odds.home || rec.odds.over25));
    const safeFid = escHtml(String(rec.fixtureId || '').replace(/'/g, "\\'"));
    const reschedNote = Array.isArray(rec.rescheduleHistory) && rec.rescheduleHistory.length > 0
      ? `<span style="font-size:0.65rem;color:#fbbf24;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.35);padding:1px 6px;border-radius:6px;font-weight:800;">↻ Rescheduled</span>`
      : '';

    return `
      <div class="ai-scout-fixture-card" data-fixture-id="${escHtml(rec.fixtureId)}" data-scouting-status="${escHtml(rec.scoutingStatus)}"
        style="background:rgba(9,16,32,0.92);border:1px solid ${isQual ? 'rgba(16,185,129,0.42)' : 'rgba(148,163,184,0.18)'};border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;">
        <!-- Top Row: Competition, Date/Kickoff & 7-State Status Badge -->
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div style="display:flex;align-items:center;gap:6px;font-size:0.72rem;color:#93c5fd;font-weight:800;flex-wrap:wrap;">
            <span>${escHtml(rec.competitionName || 'Football')}</span>
            ${rec.country ? `<span style="color:#64748b;">·</span><span style="color:#94a3b8;font-weight:700;">${escHtml(rec.country)}</span>` : ''}
            <span style="color:#64748b;">·</span>
            <span style="color:#fbbf24;">📅 ${escHtml(formatMatchDateDisplay(rec.kickoffAt))}</span>
            ${reschedNote}
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:0.65rem;font-weight:800;padding:2px 7px;border-radius:6px;background:rgba(255,255,255,0.06);color:#cbd5e1;">${escHtml(rec.rawStatus || 'NS')}</span>
            <span style="font-size:0.66rem;font-weight:900;padding:2px 8px;border-radius:999px;background:${badge.bg};border:1px solid ${badge.border};color:${badge.color};">
              ${badge.dot} ${escHtml(badge.label)}
            </span>
          </div>
        </div>

        <!-- Middle Row: Home vs Away + Crests + Records/Form -->
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;flex:1;">
            ${renderSafeCrestHtml(rec.homeTeam, 22)}
            <strong style="color:#ffffff;font-size:0.9rem;">${escHtml(rec.homeTeam?.name || 'Home')}</strong>
            ${rec.homeTeam?.record ? `<span style="font-size:0.68rem;color:#94a3b8;">(${escHtml(rec.homeTeam.record)})</span>` : ''}
            <span style="color:#64748b;font-weight:800;font-size:0.78rem;">vs</span>
            ${renderSafeCrestHtml(rec.awayTeam, 22)}
            <strong style="color:#ffffff;font-size:0.9rem;">${escHtml(rec.awayTeam?.name || 'Away')}</strong>
            ${rec.awayTeam?.record ? `<span style="font-size:0.68rem;color:#94a3b8;">(${escHtml(rec.awayTeam.record)})</span>` : ''}
          </div>

          ${isQual ? `
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="background:rgba(16,185,129,0.2);border:1px solid #10b981;color:#6ee7b7;padding:4px 10px;border-radius:8px;font-size:0.78rem;font-weight:900;">
                🎯 ${escHtml(ev.tip)} @ ${Number(ev.odds).toFixed(2)}
              </span>
              <span style="font-size:0.72rem;color:#7dd3fc;font-weight:800;">
                Prob ${ev.modelProbability}% · Conf ${ev.confidence}%
              </span>
              <button type="button" onclick="window.AiScoutDiscoveryEngine.addQualifiedFixtureToBetslip('${safeFid}')"
                class="btn btn-primary" style="font-size:0.71rem;padding:5px 10px;border-radius:7px;font-weight:800;">
                + Add to Slip
              </button>
            </div>
          ` : `
            <div style="font-size:0.72rem;color:#94a3b8;">
              ${hasOdds
                ? `1X2: ${rec.odds.home || '—'} / ${rec.odds.draw || '—'} / ${rec.odds.away || '—'} (${escHtml(rec.odds.provider)})`
                : 'Awaiting official bookmaker odds & pre-match indicators'}
            </div>
          `}
        </div>

        <!-- Bottom Row: Evaluation Explanation & Data Freshness -->
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.06);font-size:0.71rem;color:#94a3b8;">
          <span>${escHtml(ev.rationale || ev.reason || 'Monitored continuously for market & statistical updates.')}</span>
          <span style="color:#64748b;white-space:nowrap;">Updated: ${escHtml(formatUtcTimestamp(rec.lastUpdatedAt))}</span>
        </div>
      </div>
    `;
  }

  function renderDiagnosticsPanelHtml() {
    const comps = state.competitions || [];
    const logs = state.scanLogs || [];
    const sc = state.scoutingState;
    const isAdmin = isCurrentAdminUser() || state.isAdminView;

    return `
      <div id="ai-scout-diagnostics-view" style="display:flex;flex-direction:column;gap:14px;">
        <div style="background:rgba(9,16,32,0.92);border:1px solid rgba(56,189,248,0.28);border-radius:12px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <strong style="color:#38bdf8;font-size:0.84rem;text-transform:uppercase;">🌐 Competition Schedule Coverage &amp; Horizon Monitor (${comps.length} Synced)</strong>
            <span style="font-size:0.72rem;color:#94a3b8;">Farthest Discovered Fixture: <strong style="color:#34d399;">${escHtml(sc.furthestDiscoveredDate || 'Scanning...')}</strong> · Farthest Official Calendar: <strong style="color:#7dd3fc;">${escHtml(sc.furthestCalendarDate || 'Scanning...')}</strong></span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px;max-height:320px;overflow-y:auto;">
            ${comps.length === 0
              ? `<div style="color:#94a3b8;font-size:0.78rem;padding:10px;">Run a scan cycle to populate per-competition schedule publication statuses.</div>`
              : comps.map(c => `
                <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.18);border-radius:9px;padding:9px 11px;font-size:0.74rem;">
                  <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                    <strong style="color:#ffffff;">${escHtml(c.name)}</strong>
                    <span style="font-size:0.63rem;font-weight:800;padding:1px 6px;border-radius:999px;background:${c.scheduleStatus === 'PUBLISHED' ? 'rgba(16,185,129,0.18);color:#34d399' : 'rgba(245,158,11,0.16);color:#fbbf24'};">
                      ${c.scheduleStatus === 'PUBLISHED' ? 'PUBLISHED' : 'MONITORING NEXT SEASON'}
                    </span>
                  </div>
                  <div style="color:#94a3b8;font-size:0.68rem;margin-top:3px;">
                    ${escHtml(c.country)} · ${escHtml(c.seasonDisplay || '')} · Calendar to ${escHtml(c.furthestCalendarDate || 'TBD')}
                  </div>
                </div>
              `).join('')}
          </div>
        </div>

        ${isAdmin ? `
          <div style="background:rgba(9,16,32,0.92);border:1px solid rgba(16,185,129,0.28);border-radius:12px;padding:14px;">
            <strong style="color:#34d399;font-size:0.82rem;text-transform:uppercase;display:block;margin-bottom:8px;">🩺 Administrator Background Cron &amp; Scan Logs (${logs.length})</strong>
            ${logs.length === 0
              ? `<div style="color:#94a3b8;font-size:0.76rem;">No background scan logs recorded yet.</div>`
              : `<div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;">
                  ${logs.map(l => `
                    <div style="padding:7px 10px;border-radius:8px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.16);font-size:0.72rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
                      <span><strong style="color:#7dd3fc;">[${escHtml(l.trigger)}]</strong> <strong style="color:${l.status === 'SUCCESS' ? '#34d399' : (l.status === 'ERROR' ? '#f87171' : '#fbbf24')};">${escHtml(l.status)}</strong> · +${l.newFixturesFound || 0} new · ${l.reEvaluatedCount || 0} evaluated · ${l.rescheduledDetected || 0} rescheduled</span>
                      <span style="color:#94a3b8;">${escHtml(formatUtcTimestamp(l.completedAt || l.startedAt))}</span>
                    </div>
                  `).join('')}
                </div>`}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderDashboardHtml() {
    const sc = state.scoutingState;
    const c = state.counts;
    const hc = state.horizonCounts;
    const isAdmin = isCurrentAdminUser() || state.isAdminView;
    const isActive = sc.enabled !== false;

    const distinctComps = Array.from(new Set((state.competitions || []).map(x => JSON.stringify({ slug: x.slug, name: x.name, country: x.country })))).map(s => JSON.parse(s));
    const distinctCountries = Array.from(new Set(distinctComps.map(x => x.country).filter(Boolean))).sort();

    const kpis = [
      { label: 'Total Future Discovered', value: c.totalDiscovered, color: '#38bdf8' },
      { label: 'Qualified Selections',    value: c.qualified,       color: '#34d399' },
      { label: 'Awaiting Data',           value: c.awaitingData,    color: '#fbbf24' },
      { label: 'Under Evaluation',        value: c.underEvaluation, color: '#7dd3fc' },
      { label: 'Not Qualified',           value: c.notQualified,    color: '#cbd5e1' },
      { label: 'Rescheduled / Susp.',     value: c.suspendedOrRescheduled, color: '#fca5a5' },
      { label: 'Competitions Monitored',  value: c.competitionsMonitored,  color: '#a78bfa' }
    ];

    const listContentHtml = state.viewMode === 'DIAGNOSTICS'
      ? renderDiagnosticsPanelHtml()
      : (state.fixtures.length === 0
        ? (state.viewMode === 'QUALIFIED_ONLY' || state.statusFilter === 'QUALIFIED'
          ? buildNonTerminalEmptyQualificationHtml(`horizon "${state.horizon}"`)
          : `
            <div style="padding:22px;text-align:center;border-radius:12px;background:rgba(15,23,42,0.88);border:1px solid rgba(56,189,248,0.28);color:#cbd5e1;font-size:0.82rem;">
              <strong style="color:#ffffff;display:block;margin-bottom:6px;">No published fixtures match this specific filter window yet.</strong>
              <div>Continuous Scouting remains <strong style="color:${isActive ? '#34d399' : '#fbbf24'};">${isActive ? 'ACTIVE' : 'PAUSED'}</strong> — tracking <strong>${c.totalDiscovered}</strong> genuine future fixtures across other horizons (published up to <strong>${escHtml(sc.furthestDiscoveredDate || 'current calendar')}</strong>).</div>
              <div style="margin-top:10px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" onclick="window.AiScoutDiscoveryEngine.setHorizon('all')" style="font-size:0.75rem;padding:6px 14px;border-radius:7px;">🌐 Show All Available Future Fixtures (${hc.all})</button>
                <button type="button" class="btn btn-secondary" onclick="window.AiScoutDiscoveryEngine.manualRefresh()" style="font-size:0.75rem;padding:6px 12px;border-radius:7px;">🔄 Scan Now</button>
              </div>
            </div>
          `)
        : `
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${state.fixtures.map(renderFixtureRowHtml).join('')}
          </div>
          ${state.pagination.totalPages > 1 ? `
            <div style="display:flex;justify-content:center;align-items:center;gap:12px;margin-top:14px;">
              <button type="button" ${state.pagination.page <= 1 ? 'disabled' : ''} onclick="window.AiScoutDiscoveryEngine.setPage(${state.pagination.page - 1})" class="btn btn-secondary" style="font-size:0.74rem;padding:6px 12px;border-radius:7px;">◀ Previous</button>
              <span style="font-size:0.76rem;color:#93c5fd;font-weight:800;">Page ${state.pagination.page} of ${state.pagination.totalPages} (${state.pagination.totalFiltered} matching fixtures)</span>
              <button type="button" ${state.pagination.page >= state.pagination.totalPages ? 'disabled' : ''} onclick="window.AiScoutDiscoveryEngine.setPage(${state.pagination.page + 1})" class="btn btn-secondary" style="font-size:0.74rem;padding:6px 12px;border-radius:7px;">Next ▶</button>
            </div>
          ` : ''}
        `);

    return `
      <section id="ai-scout-continuous-dashboard" data-scouting-status="${isActive ? 'ACTIVE' : 'PAUSED'}"
        style="background:rgba(10,17,34,0.94);border:1.5px solid rgba(56,189,248,0.35);border-radius:18px;padding:20px;margin-bottom:24px;box-shadow:0 12px 36px rgba(0,0,0,0.45);">

        <!-- Persistent Header & Controls Bar -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;padding-bottom:14px;margin-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.08);">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="padding:4px 11px;border-radius:999px;font-size:0.72rem;font-weight:900;background:${isActive ? 'rgba(16,185,129,0.2);border:1px solid #10b981;color:#34d399' : 'rgba(245,158,11,0.2);border:1px solid #f59e0b;color:#fbbf24'};">
                ${isActive ? '🟢 Continuous Scouting: ACTIVE' : '⏸ Continuous Scouting: PAUSED'}
              </span>
              <span style="padding:4px 10px;border-radius:999px;font-size:0.7rem;font-weight:800;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.38);color:#7dd3fc;">
                ∞ Rolling Future Horizon · Every ${sc.refreshIntervalMinutes || 15}m Background Cron
              </span>
              ${sc.furthestDiscoveredDate ? `
                <span style="padding:4px 10px;border-radius:999px;font-size:0.7rem;font-weight:800;background:rgba(167,139,250,0.15);border:1px solid rgba(167,139,250,0.38);color:#c4b5fd;">
                  📅 Discovered Through: ${escHtml(sc.furthestDiscoveredDate)}
                </span>
              ` : ''}
            </div>
            <div style="font-size:0.74rem;color:#94a3b8;margin-top:8px;display:flex;flex-wrap:wrap;gap:12px;">
              <span>Last Successful Scan: <strong style="color:#e2e8f0;">${escHtml(formatUtcTimestamp(sc.lastSuccessfulScanAt))}</strong></span>
              <span>Next Scheduled Scan: <strong style="color:#7dd3fc;">${isActive ? escHtml(formatUtcTimestamp(sc.nextScheduledScanAt)) : 'Paused'}</strong></span>
              <span>Completed Cycles: <strong style="color:#34d399;">${sc.totalCyclesCompleted || 0}</strong></span>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <button type="button" id="ai-scout-manual-refresh-btn" ${state.actionBusy ? 'disabled' : ''}
              onclick="window.AiScoutDiscoveryEngine.manualRefresh()"
              class="btn btn-primary" style="font-size:0.75rem;padding:7px 13px;border-radius:8px;font-weight:800;">
              ${state.actionBusy ? '⏳ Scanning...' : '🔄 Manual Refresh'}
            </button>
            ${isAdmin ? `
              <button type="button" id="ai-scout-deep-scan-btn" ${state.actionBusy ? 'disabled' : ''}
                onclick="window.AiScoutDiscoveryEngine.deepDiscover()"
                class="btn btn-secondary" style="font-size:0.74rem;padding:7px 12px;border-radius:8px;font-weight:800;">
                🔭 Expand Horizon
              </button>
              ${isActive ? `
                <button type="button" id="ai-scout-pause-btn" ${state.actionBusy ? 'disabled' : ''}
                  onclick="window.AiScoutDiscoveryEngine.pauseScouting()"
                  class="btn btn-secondary" style="font-size:0.74rem;padding:7px 12px;border-radius:8px;font-weight:800;border-color:rgba(245,158,11,0.5);color:#fde68a;">
                  ⏸ Pause Scouting
                </button>
              ` : `
                <button type="button" id="ai-scout-resume-btn" ${state.actionBusy ? 'disabled' : ''}
                  onclick="window.AiScoutDiscoveryEngine.resumeScouting()"
                  class="btn btn-primary" style="font-size:0.74rem;padding:7px 12px;border-radius:8px;font-weight:800;background:#10b981;">
                  ▶ Resume Scouting
                </button>
              `}
            ` : ''}
          </div>
        </div>

        ${state.statusBanner ? `
          <div style="margin-bottom:12px;padding:9px 13px;border-radius:9px;font-size:0.77rem;font-weight:700;background:${state.statusBannerTone === 'error' ? 'rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.45);color:#fca5a5' : (state.statusBannerTone === 'success' ? 'rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:#6ee7b7' : 'rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#bae6fd')};">
            ${escHtml(state.statusBanner)}
          </div>
        ` : ''}

        ${state.lastFetchError ? `
          <div style="margin-bottom:12px;padding:9px 13px;border-radius:9px;font-size:0.77rem;font-weight:700;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);color:#fde68a;">
            ⚠️ ${escHtml(state.lastFetchError)}
          </div>
        ` : ''}

        <!-- 7-KPI Persistent Telemetry Bar -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin-bottom:14px;">
          ${kpis.map(k => `
            <div style="background:rgba(15,23,42,0.88);border:1px solid rgba(148,163,184,0.16);border-radius:10px;padding:9px 11px;">
              <div style="font-size:1.15rem;font-weight:900;color:${k.color};line-height:1.1;">${k.value}</div>
              <div style="font-size:0.66rem;color:#94a3b8;font-weight:700;margin-top:3px;">${escHtml(k.label)}</div>
            </div>
          `).join('')}
        </div>

        <!-- Primary View Mode Switcher -->
        <div style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px;">
          <button type="button" onclick="window.AiScoutDiscoveryEngine.setViewMode('ALL_DISCOVERED')"
            class="btn ${state.viewMode === 'ALL_DISCOVERED' ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.75rem;padding:7px 13px;border-radius:8px;font-weight:800;">
            🌐 All Discovered Fixtures (${c.totalDiscovered})
          </button>
          <button type="button" onclick="window.AiScoutDiscoveryEngine.setViewMode('QUALIFIED_ONLY')"
            class="btn ${state.viewMode === 'QUALIFIED_ONLY' ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.75rem;padding:7px 13px;border-radius:8px;font-weight:800;">
            ✅ Qualified Selections (${c.qualified})
          </button>
          <button type="button" onclick="window.AiScoutDiscoveryEngine.setViewMode('DIAGNOSTICS')"
            class="btn ${state.viewMode === 'DIAGNOSTICS' ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.75rem;padding:7px 13px;border-radius:8px;font-weight:800;">
            🩺 Data Availability &amp; Coverage (${c.competitionsWithPublishedSchedule}/${c.competitionsMonitored})
          </button>
        </div>

        <!-- Rolling Horizon Tabs (Today .. Beyond 365d .. All Available Future) -->
        ${state.viewMode !== 'DIAGNOSTICS' ? `
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.07);">
            ${HORIZON_TABS.map(t => {
              const cnt = hc[t.id] != null ? hc[t.id] : 0;
              const active = state.horizon === t.id;
              return `
                <button type="button" data-horizon-tab="${escHtml(t.id)}" onclick="window.AiScoutDiscoveryEngine.setHorizon('${escHtml(t.id)}')"
                  class="btn ${active ? 'btn-primary' : 'btn-secondary'}"
                  style="font-size:0.71rem;padding:5px 10px;border-radius:999px;font-weight:800;">
                  ${escHtml(t.short)} <span style="opacity:0.85;">(${cnt})</span>
                </button>
              `;
            }).join('')}
          </div>

          <!-- Search, Competition, Country, Lifecycle Status & Date Filters -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-bottom:14px;">
            <input type="search" id="ai-scout-discovery-search" value="${escHtml(state.searchQuery)}"
              placeholder="Search clubs, leagues, markets..."
              onchange="window.AiScoutDiscoveryEngine.setSearchQuery(this.value)"
              style="grid-column:span 2;background:#0b1224;border:1px solid rgba(56,189,248,0.35);color:#ffffff;padding:7px 11px;border-radius:8px;font-size:0.76rem;">
            <select aria-label="Filter by Competition" onchange="window.AiScoutDiscoveryEngine.setCompetitionFilter(this.value)"
              style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
              <option value="ALL">🏆 All Competitions (${distinctComps.length || c.competitionsMonitored})</option>
              ${distinctComps.map(cp => `<option value="${escHtml(cp.slug)}" ${state.competitionFilter === cp.slug ? 'selected' : ''}>${escHtml(cp.name)} (${escHtml(cp.country)})</option>`).join('')}
            </select>
            <select aria-label="Filter by Country" onchange="window.AiScoutDiscoveryEngine.setCountryFilter(this.value)"
              style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
              <option value="ALL">🌐 All Countries</option>
              ${distinctCountries.map(cn => `<option value="${escHtml(cn)}" ${state.countryFilter === cn ? 'selected' : ''}>${escHtml(cn)}</option>`).join('')}
            </select>
            <select aria-label="Filter by Scouting Status" onchange="window.AiScoutDiscoveryEngine.setStatusFilter(this.value)"
              style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
              <option value="ALL" ${state.statusFilter === 'ALL' ? 'selected' : ''}>All Lifecycle States</option>
              <option value="QUALIFIED" ${state.statusFilter === 'QUALIFIED' ? 'selected' : ''}>🟢 Qualified (${c.qualified})</option>
              <option value="AWAITING_DATA" ${state.statusFilter === 'AWAITING_DATA' ? 'selected' : ''}>⏳ Awaiting Data (${c.awaitingData})</option>
              <option value="NOT_QUALIFIED" ${state.statusFilter === 'NOT_QUALIFIED' ? 'selected' : ''}>⚪ Not Qualified (${c.notQualified})</option>
              <option value="SUSPENDED_OR_RESCHEDULED" ${state.statusFilter === 'SUSPENDED_OR_RESCHEDULED' ? 'selected' : ''}>⚠️ Suspended / Rescheduled (${c.suspendedOrRescheduled})</option>
            </select>
            <input type="date" aria-label="Jump to Match Date" value="${escHtml(state.dateFilter)}"
              onchange="window.AiScoutDiscoveryEngine.setDateFilter(this.value)"
              style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:6px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
          </div>
        ` : ''}

        <!-- Subtle Loading Bar (never blocks page structure!) -->
        ${state.loading ? `<div style="margin-bottom:10px;font-size:0.74rem;color:#7dd3fc;font-weight:700;">⏳ Synchronising verified future fixtures from persistent discovery ledger...</div>` : ''}

        ${listContentHtml}
      </section>
    `;
  }

  function renderDashboardDom(targetId) {
    const id = targetId || state.mountElementId;
    if (typeof document === 'undefined') return;
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = renderDashboardHtml();
  }

  function mountWorkspace(targetId = 'ai-scout-continuous-discovery-root') {
    state.mountElementId = targetId;
    renderDashboardDom(targetId);
    if (!state.initialized || state.fixtures.length === 0) {
      init();
    }
  }

  function init() {
    if (!state.initialized) {
      state.initialized = true;
      // Gentle background client refresh every 5 minutes (synced with 15m server Cloudflare Cron Worker)
      if (typeof setInterval === 'function' && !state.bgRefreshTimer) {
        state.bgRefreshTimer = setInterval(() => {
          if (state.scoutingState.enabled && typeof document !== 'undefined' && !document.hidden) {
            fetchDiscoverySnapshot();
          }
        }, 5 * 60 * 1000);
        if (state.bgRefreshTimer && typeof state.bgRefreshTimer.unref === 'function') {
          state.bgRefreshTimer.unref();
        }
      }
    }
    return fetchDiscoverySnapshot();
  }

  const api = {
    HORIZON_TABS,
    STATUS_BADGES,
    init,
    mountWorkspace,
    fetchDiscoverySnapshot,
    manualRefresh: () => sendControlAction('SCAN_NOW'),
    deepDiscover: () => sendControlAction('DEEP_DISCOVER'),
    startScouting: () => sendControlAction('START'),
    resumeScouting: () => sendControlAction('RESUME'),
    pauseScouting: () => sendControlAction('PAUSE'),
    updateRefreshInterval: (mins) => sendControlAction('UPDATE_CONFIG', { refreshIntervalMinutes: mins }),
    setHorizon,
    setViewMode,
    setStatusFilter,
    setCompetitionFilter,
    setCountryFilter,
    setSearchQuery,
    setDateFilter,
    setSortMode,
    setPage,
    addQualifiedFixtureToBetslip,
    buildNonTerminalEmptyQualificationHtml,
    renderDashboardHtml,
    renderDashboardDom,
    injectSnapshotForTesting: (payload) => {
      applyApiPayload(payload);
      renderDashboardDom();
    },
    getState: () => ({
      ...state,
      scoutingState: { ...state.scoutingState },
      counts: { ...state.counts },
      horizonCounts: { ...state.horizonCounts }
    })
  };

  root.AiScoutDiscoveryEngine = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
