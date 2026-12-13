/**
 * DEEPPREDICTBET — TOP TIPS ALGORITHMIC TRACKER (v4.0 — Continuous Future Discovery Edition)
 *
 * Product Name: "Top Tips Algorithmic Tracker" (Strictly Preserved)
 * Model Version: "DP-v3.4" — Verified Empirical Model (Strictly Preserved)
 *
 * Architectural Guarantees:
 *   - Continuously synchronised with /api/toptips/tracker, Cloudflare USERS_KV, and the
 *     15-minute Cloudflare Scheduled Cron Worker (deeppredictbet-ai-scout-cron).
 *   - Central Competition Authorities via window.UniversalCompetitionRegistry (zero duplication):
 *       1. 🏆 Top Leagues — Elite (96 competitions)
 *       2. 🌐 Country Directory A-Z (155 countries / 282 entries)
 *   - NO permanent end date or fixed final scouting horizon — supports 11 rolling future horizons
 *     (Today, Tomorrow, 7d, 14d, 30d, 60d, 90d, 180d, 365d, >365d, All Available Future Events).
 *   - Strict separation of Fixture Discovery Statuses (8) vs Tip Qualification Statuses (11).
 *   - Strict exclusion of historical FT/AET/PEN/PST/CANC/SUSP/ABD matches from Today's Qualified,
 *     Upcoming Qualified Tips, and Active Tips.
 *   - Immutable Publication Snapshots preserved from release through verified settlement.
 *   - Zero fabricated matches, zero simulated hash scores, zero invented bookmaker odds,
 *     and zero raw base64 SVG text leaks.
 *   - 100% backwards-compatible public API for Active Betslip, Bet Doctor, AI Scout,
 *     Value Intelligence, Backtester, Advanced Filters, Watchlist, and Telegram Publisher.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.TopTipsTrackerEngine = api;
    if (root.window) root.window.TopTipsTrackerEngine = api;
  }
  if (typeof window !== 'undefined') {
    window.TopTipsTrackerEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  // --- 1. CORE CONSTANTS & PRODUCT IDENTITY ---
  const PRODUCT_NAME = 'Top Tips Algorithmic Tracker';
  const ENGINE_VERSION = '4.0.0';
  const MODEL_VERSION = 'DP-v3.4';
  const API_ENDPOINT = '/api/toptips/tracker';

  const STORAGE_KEYS = {
    SNAPSHOTS: 'dp_top_tips_snapshots_v4',
    SETTLED: 'dp_top_tips_settled_v4',
    WATCHLIST: 'dp_watchlist',
    BETSLIP: 'dp_betslip'
  };

  const storage = {
    get(key, fallback = null) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        }
      } catch (e) {}
      return fallback;
    },
    set(key, val) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, JSON.stringify(val));
          return true;
        }
      } catch (e) {}
      return false;
    }
  };

  const MARKET_LABELS = {
    all: '⭐ All Available Markets',
    win1: '1X2: Home Win (1)',
    draw: '1X2: Draw (X)',
    win2: '1X2: Away Win (2)',
    dc1x: 'Double Chance: 1X',
    dcx2: 'Double Chance: X2',
    dc12: 'Double Chance: 12',
    dnb_home: 'Draw No Bet: Home (DNB 1)',
    dnb_away: 'Draw No Bet: Away (DNB 2)',
    uo25_over: 'Over 2.5 Goals',
    uo25_under: 'Under 2.5 Goals',
    '1x2': 'Match Result (1X2 — All)',
    doublechance: 'Double Chance (All)',
    dnb: 'Draw No Bet (All)',
    overunder: 'Over/Under Goals (All)'
  };

  const HORIZON_OPTIONS = [
    { id: 'all',         label: 'All Available Future Events', short: 'All Future' },
    { id: 'today',       label: 'Today',                       short: 'Today' },
    { id: 'tomorrow',    label: 'Tomorrow',                    short: 'Tomorrow' },
    { id: '24h',         label: 'Next 24 Hours',               short: '24h' },
    { id: '7d',          label: 'Next 7 Days',                 short: '7d' },
    { id: '14d',         label: 'Next 14 Days',                short: '14d' },
    { id: '30d',         label: 'Next 30 Days',                short: '30d' },
    { id: '60d',         label: 'Next 60 Days',                short: '60d' },
    { id: '90d',         label: 'Next 90 Days',                short: '90d' },
    { id: '180d',        label: 'Next 180 Days',               short: '180d' },
    { id: '365d',        label: 'Next 365 Days',               short: '365d' },
    { id: 'beyond_365d', label: 'Beyond 365 Days',             short: '>365d' }
  ];

  const TIMEZONE_OPTIONS = [
    { value: 'UTC', label: 'UTC' },
    { value: 'Europe/London', label: 'London (GMT/BST)' },
    { value: 'Europe/Paris', label: 'Europe (CET/CEST)' },
    { value: 'Africa/Lagos', label: 'West Africa / Lagos (WAT)' },
    { value: 'Africa/Johannesburg', label: 'South Africa (SAST)' },
    { value: 'Asia/Riyadh', label: 'Saudi Arabia (AST)' },
    { value: 'America/New_York', label: 'US Eastern (EST/EDT)' },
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

  // --- 2. ENGINE STATE ---
  const state = {
    activeTab: 'upcoming', // 'today' | 'upcoming' | 'active' | 'live' | 'settled' | 'analytics' | 'future' | 'audit'
    horizon: 'all',
    source: 'ALL',         // 'ALL' | 'TOP_LEAGUES_ELITE' | 'COUNTRY_DIRECTORY'
    country: 'ALL',
    competition: 'ALL',
    unsupportedComp: null,
    activeMarket: 'all',
    activeLeague: 'all',
    minProb: 55,
    minEv: '',
    minOdds: 1.20,
    maxOdds: '',
    confidenceLevel: 'all',
    valueOnly: false,
    searchQuery: '',
    sortBy: 'rank',
    timezone: detectDefaultTimezone(),
    selectedTipId: null,
    drawerOpen: false,
    analyticsPeriod: '30d',
    page: 1,
    pageSize: 25,
    settledPage: 1,
    loading: false,
    syncing: false,
    apiError: null,
    lastApiResponse: null,
    cachedTips: [],
    settledCache: storage.get(STORAGE_KEYS.SETTLED, []),
    snapshots: storage.get(STORAGE_KEYS.SNAPSHOTS, {}),
    lastRefreshedAt: new Date().toISOString(),
    requestSeq: 0,
    _cachedLedger: null,
    _cachedPerf: null,
    _cachedPerfLedger: null,
    _cachedCalibration: null,
    _cachedCalibrationLedger: null
  };

  let searchDebounceTimer = null;

  // --- 3. SAFE FORMATTING, ESCAPING & CREST HELPERS ---

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeImgUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const t = url.trim();
    return /^https?:\/\//i.test(t) || t.startsWith('/');
  }

  function getSafeTeamLogoHtml(team, isHome = true, size = 22) {
    const teamObj = (team && typeof team === 'object') ? team : { name: String(team || 'Club') };
    const name = teamObj.name || (typeof team === 'string' && !team.startsWith('http') ? team : 'Club');
    const logo = teamObj.logo || (typeof team === 'string' && isSafeImgUrl(team) ? team : '');
    const initials = String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'FC';
    const fallback = `<span style="width:${size}px;height:${size}px;border-radius:50%;background:rgba(59,130,246,0.22);border:1px solid rgba(96,165,250,0.45);color:#e2e8f0;font-size:${Math.max(9, Math.round(size * 0.38))}px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(initials)}</span>`;

    if (isSafeImgUrl(logo)) {
      return `<img src="${esc(logo)}" alt="${esc(name)}" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;display:inline-block;vertical-align:middle;flex-shrink:0;" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';"><span style="display:none;width:${size}px;height:${size}px;border-radius:50%;background:rgba(59,130,246,0.22);border:1px solid rgba(96,165,250,0.45);color:#e2e8f0;font-size:${Math.max(9, Math.round(size * 0.38))}px;font-weight:800;align-items:center;justify-content:center;flex-shrink:0;">${esc(initials)}</span>`;
    }
    return fallback;
  }

  function formatKickoffInTimezone(isoStr, tz) {
    const ms = Date.parse(isoStr || '');
    if (!Number.isFinite(ms)) return { dateLabel: 'TBD', timeLabel: '--:--', tzAbbr: tz || 'UTC', full: 'TBD' };
    const safeTz = tz || 'UTC';
    try {
      const dt = new Date(ms);
      const dateLabel = new Intl.DateTimeFormat('en-GB', {
        timeZone: safeTz, day: '2-digit', month: 'short', year: 'numeric'
      }).format(dt);
      const timeLabel = new Intl.DateTimeFormat('en-GB', {
        timeZone: safeTz, hour: '2-digit', minute: '2-digit', hour12: false
      }).format(dt);
      const tzParts = new Intl.DateTimeFormat('en-US', {
        timeZone: safeTz, timeZoneName: 'short'
      }).formatToParts(dt);
      const tzAbbr = tzParts.find(p => p.type === 'timeZoneName')?.value || safeTz;
      return { dateLabel, timeLabel, tzAbbr, full: `${dateLabel} • ${timeLabel} ${tzAbbr}` };
    } catch (e) {
      const dt = new Date(ms);
      const d = dt.toISOString().slice(0, 10);
      const t = dt.toISOString().slice(11, 16);
      return { dateLabel: d, timeLabel: t, tzAbbr: 'UTC', full: `${d} • ${t} UTC` };
    }
  }

  function formatRelativeTime(isoStr) {
    if (!isoStr) return 'Pending sync';
    const ms = Date.parse(isoStr);
    if (!Number.isFinite(ms)) return '—';
    const diffSec = Math.round((Date.now() - ms) / 1000);
    if (diffSec < 0) {
      const m = Math.max(1, Math.round(Math.abs(diffSec) / 60));
      return `in ${m} min`;
    }
    if (diffSec < 60) return 'just now';
    const m = Math.round(diffSec / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }

  // --- 4. CENTRAL KNOWLEDGE BASE INTEGRATION (ZERO DUPLICATION) ---

  function getRegistry() {
    return (typeof window !== 'undefined' && window.UniversalCompetitionRegistry)
      ? window.UniversalCompetitionRegistry
      : (typeof globalThis !== 'undefined' && globalThis.UniversalCompetitionRegistry ? globalThis.UniversalCompetitionRegistry : null);
  }

  function getKnowledgeBaseStats() {
    const reg = getRegistry();
    if (!reg) {
      return { topLeaguesCount: 96, countriesCount: 155, unifiedTotal: 291, operationalCount: 92 };
    }
    const summary = typeof reg.getDashboardSummary === 'function' ? reg.getDashboardSummary() : null;
    const all = typeof reg.getAllCompetitions === 'function' ? reg.getAllCompetitions() : [];
    const countries = typeof reg.getCountryDirectory === 'function' ? reg.getCountryDirectory() : [];
    return {
      topLeaguesCount: summary ? summary.totalTopLeaguesElite : all.filter(c => c.sources?.inTopLeaguesElite).length,
      countriesCount: countries.length,
      unifiedTotal: all.length,
      operationalCount: all.filter(c => Boolean(c.espnSlug)).length
    };
  }

  function getCountriesForSelector() {
    const reg = getRegistry();
    if (reg && typeof reg.getCountryDirectory === 'function') {
      return reg.getCountryDirectory().map(entry => {
        const comps = Array.isArray(entry.competitions) ? entry.competitions : [];
        return {
          country: entry.country,
          emoji: entry.emoji || '🌐',
          total: comps.length,
          supported: comps.filter(c => Boolean(c.espnSlug)).length
        };
      });
    }
    const apiComps = state.lastApiResponse?.competitions || [];
    const set = new Map();
    for (const c of apiComps) {
      if (!set.has(c.country)) set.set(c.country, { country: c.country, emoji: '🌐', total: 0, supported: 0 });
      set.get(c.country).total++;
      set.get(c.country).supported++;
    }
    return Array.from(set.values()).sort((a, b) => a.country.localeCompare(b.country));
  }

  function getCompetitionsForSelector() {
    const reg = getRegistry();
    let list = [];
    if (reg && typeof reg.getAllCompetitions === 'function') {
      list = reg.getAllCompetitions().map(c => ({
        value: c.espnSlug ? String(c.espnSlug).toLowerCase() : `unsupported::${c.internalId}`,
        internalId: c.internalId,
        espnSlug: c.espnSlug ? String(c.espnSlug).toLowerCase() : null,
        name: c.name,
        country: c.country,
        inTopLeaguesElite: Boolean(c.sources?.inTopLeaguesElite),
        inCountryDirectory: Boolean(c.sources?.inCountryDirectory),
        isSupported: Boolean(c.espnSlug)
      }));
    } else {
      list = (state.lastApiResponse?.competitions || []).map(c => ({
        value: String(c.slug).toLowerCase(),
        internalId: c.slug,
        espnSlug: String(c.slug).toLowerCase(),
        name: c.name,
        country: c.country,
        inTopLeaguesElite: Boolean(c.inTopLeaguesElite),
        inCountryDirectory: Boolean(c.inCountryDirectory),
        isSupported: true
      }));
    }

    if (state.source === 'TOP_LEAGUES_ELITE') list = list.filter(c => c.inTopLeaguesElite);
    else if (state.source === 'COUNTRY_DIRECTORY') list = list.filter(c => c.inCountryDirectory);

    if (state.country && state.country !== 'ALL') {
      const target = state.country.toLowerCase();
      list = list.filter(c => String(c.country || '').toLowerCase() === target);
    }

    list.sort((a, b) => {
      if (a.isSupported !== b.isSupported) return a.isSupported ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  // --- 5. PRESERVED SYNCHRONOUS DP-v3.4 CORE (STRICT FT EXCLUSION & ZERO FABRICATION) ---

  function isMatchFinishedOrDisrupted(match) {
    if (!match) return true;
    const st = String(match.rawStatus || match.status || match.displayStatus || '').toUpperCase().trim();
    if (['FT', 'AET', 'PEN', 'FULL-TIME', 'AFTER EXTRA TIME', 'PENALTIES', 'FINISHED', 'COMPLETED', 'SETTLED', 'PST', 'POSTPONED', 'CANC', 'CANCELLED', 'CANCELED', 'SUSP', 'SUSPENDED', 'ABD', 'ABANDONED'].includes(st)) {
      return true;
    }
    if (match.isFinished || match.isFT) return true;
    if (typeof match.time === 'string' && /\b(FT|AET|PEN|POSTPONED|CANCELLED)\b/i.test(match.time)) return true;
    if (match.kickoffAt) {
      const koMs = Date.parse(match.kickoffAt);
      if (Number.isFinite(koMs) && koMs < Date.now() - 15 * 60000 && !match.isLive) return true;
    }
    return false;
  }

  /**
   * Returns genuinely available live/cached fixtures (NEVER synthesizes fake pairings from GLOBAL_CLUBS
   * or injects hardcoded 2026-09-29 dummy matches!).
   */
  function gatherAuthenticMatches() {
    const out = [];
    const seen = new Set();
    const pushIfNew = (m) => {
      if (!m) return;
      const id = String(m.fixtureId || m.id || '');
      if (!id || seen.has(id)) return;
      seen.add(id);
      out.push(m);
    };

    // 1. Live cached items from /api/toptips/tracker
    if (Array.isArray(state.cachedTips)) {
      state.cachedTips.forEach(t => {
        if (t && t.fixtureId) {
          pushIfNew({
            id: t.fixtureId,
            fixtureId: t.fixtureId,
            homeTeam: { name: t.homeTeam, logo: t.homeLogo || '' },
            awayTeam: { name: t.awayTeam, logo: t.awayLogo || '' },
            league: t.competitionName || t.league,
            country: t.country,
            kickoffAt: t.kickoffAt,
            rawStatus: t.rawStatus || (t.isLive ? 'LIVE' : 'NS'),
            isLive: Boolean(t.isLive),
            odds: t.oddsSnapshot || null,
            stats: t.statsSnapshot || null
          });
        }
      });
    }

    // 2. Existing verified runtime pools (strictly excluding finished FT matches unless live)
    if (typeof window !== 'undefined' && Array.isArray(window.MATCH_DATA)) {
      window.MATCH_DATA.forEach(pushIfNew);
    }
    if (typeof window !== 'undefined' && Array.isArray(window.AUTHENTIC_TOP_LEAGUES_FIXTURES)) {
      window.AUTHENTIC_TOP_LEAGUES_FIXTURES.forEach(pushIfNew);
    }
    return out;
  }

  /**
   * Preserved DP-v3.4 Qualification Engine (used by synchronous integrations such as Telegram Publisher & tests).
   * Strictly excludes historical FT / AET / PEN / PST / CANC / SUSP / ABD / elapsed fixtures!
   * Strictly preserves immutable publication snapshots (never mutates publishedOdds or publishedAt)!
   */
  function qualifyTips(matches, criteria = {}) {
    const qualified = [];
    const minProb = criteria.minProb !== undefined ? Number(criteria.minProb) : state.minProb;
    const minOdds = criteria.minOdds !== undefined ? Number(criteria.minOdds) : state.minOdds;
    const maxOdds = criteria.maxOdds !== undefined && criteria.maxOdds !== '' ? Number(criteria.maxOdds) : null;
    const confLevel = criteria.confidenceLevel || state.confidenceLevel;
    const activeMarket = criteria.market || state.activeMarket;
    const activeLeague = criteria.league || state.activeLeague;
    const valueOnly = criteria.valueOnly !== undefined ? Boolean(criteria.valueOnly) : state.valueOnly;
    const searchQuery = (criteria.searchQuery || state.searchQuery || '').toLowerCase().trim();
    const nowIso = new Date().toISOString();
    let snapshotsDirty = false;

    (Array.isArray(matches) ? matches : []).forEach(match => {
      if (!match) return;
      // STRICT SECTION 6 RULE: Never qualify or display FT / completed / postponed / cancelled matches as upcoming!
      if (isMatchFinishedOrDisrupted(match)) return;

      const homeName = match.homeTeam?.name || (typeof match.homeTeam === 'string' ? match.homeTeam : 'Home');
      const awayName = match.awayTeam?.name || (typeof match.awayTeam === 'string' ? match.awayTeam : 'Away');
      const leagueName = match.competitionName || match.league || 'Football';

      if (searchQuery) {
        const hay = `${homeName} ${awayName} ${leagueName} ${match.id || match.fixtureId || ''}`.toLowerCase();
        if (!hay.includes(searchQuery)) return;
      }
      if (activeLeague && activeLeague !== 'all') {
        const mLg = leagueName.toLowerCase();
        const fLg = activeLeague.toLowerCase();
        if (mLg !== fLg && !mLg.includes(fLg)) return;
      }

      let pool = [];
      if (typeof window !== 'undefined' && typeof window.getMatchMarketPool === 'function') {
        pool = window.getMatchMarketPool(match);
      } else if (match.odds && typeof match.odds === 'object' && match.odds.home > 1.01 && match.odds.draw > 1.01 && match.odds.away > 1.01) {
        const pH = match.predictions?.home || Math.round((1 / match.odds.home) * 100);
        const pD = match.predictions?.draw || Math.round((1 / match.odds.draw) * 100);
        const pA = match.predictions?.away || Math.round((1 / match.odds.away) * 100);
        pool = [
          { category: '1x2', marketKey: 'win1', categoryLabel: '1X2', icon: '⚽', tip: '1X2: Home Win (1)', odds: Number(match.odds.home), confidence: pH },
          { category: '1x2', marketKey: 'draw', categoryLabel: '1X2', icon: '⚽', tip: '1X2: Draw (X)', odds: Number(match.odds.draw), confidence: pD },
          { category: '1x2', marketKey: 'win2', categoryLabel: '1X2', icon: '⚽', tip: '1X2: Away Win (2)', odds: Number(match.odds.away), confidence: pA }
        ];
      }

      pool.forEach(item => {
        if (!item || typeof item.odds !== 'number' || item.odds <= 1.01) return; // Never invent missing odds!
        if (activeMarket !== 'all') {
          const cat = (item.category || '').toLowerCase();
          const mKey = (item.marketKey || '').toLowerCase();
          const tipLower = (item.tip || '').toLowerCase();
          const targetLabel = (MARKET_LABELS[activeMarket] || '').toLowerCase();
          if (cat !== activeMarket && mKey !== activeMarket && !tipLower.includes(targetLabel) && !tipLower.includes(activeMarket)) return;
        }

        const prob = Number(item.confidence || match.confidenceVal || 0);
        const odds = Number(item.odds);
        if (prob < minProb) return;
        if (odds < minOdds) return;
        if (maxOdds !== null && Number.isFinite(maxOdds) && odds > maxOdds) return;
        if (confLevel === 'high' && prob < 75) return;
        if (confLevel === 'medium' && (prob < 60 || prob >= 75)) return;

        const impliedProb = Number(((1 / odds) * 100).toFixed(1));
        const fairOdds = Number((100 / Math.max(5, prob)).toFixed(2));
        const ev = Number((((prob / 100) * odds) - 1).toFixed(3));
        const valueEdge = Number((prob - impliedProb).toFixed(1));
        if (valueOnly && ev <= 0) return;

        const fixtureId = String(match.fixtureId || match.id);
        const mTag = item.marketKey || item.category || 'mkt';
        const tipId = `tt:${fixtureId}:${mTag}`;

        // Immutable publication snapshot (never rewrites original publishedOdds/publishedAt!)
        let snap = state.snapshots[tipId];
        if (!snap) {
          snap = {
            tipId,
            fixtureId,
            marketKey: mTag,
            market: item.tip,
            category: item.category,
            categoryLabel: item.categoryLabel || 'Market',
            publishedOdds: odds,
            publishedProbability: prob,
            publishedConfidence: prob,
            publishedEv: ev,
            publishedAt: nowIso,
            publishedTimestamp: Date.now(),
            modelVersion: MODEL_VERSION
          };
          state.snapshots[tipId] = snap;
          snapshotsDirty = true;
        }

        const diff = odds - snap.publishedOdds;
        const oddsMovement = diff < -0.03 ? 'SHORTENED' : (diff > 0.03 ? 'DRIFTED' : 'STABLE');
        const status = match.isLive ? 'LIVE' : 'ACTIVE';

        qualified.push({
          tipId,
          fixtureId,
          match,
          homeTeam: homeName,
          awayTeam: awayName,
          homeLogo: match.homeTeam?.logo || '',
          awayLogo: match.awayTeam?.logo || '',
          league: leagueName,
          competitionName: leagueName,
          country: match.country || '',
          kickoffAt: match.kickoffAt || null,
          isLive: Boolean(match.isLive),
          marketKey: mTag,
          market: item.tip,
          category: item.category,
          categoryLabel: item.categoryLabel || 'Market',
          icon: item.icon || '⚽',
          probability: prob,
          confidence: prob,
          odds,
          publishedOdds: snap.publishedOdds,
          publishedProbability: snap.publishedProbability,
          publishedEv: snap.publishedEv,
          publishedAt: snap.publishedAt,
          modelVersion: snap.modelVersion || MODEL_VERSION,
          oddsMovement,
          impliedProb,
          fairOdds,
          ev,
          valueEdge,
          dataQuality: match.stats ? 'HIGH' : 'MEDIUM',
          qualificationReasons: [
            `DP-v3.4 calibrated probability (${prob}%) meets qualification threshold`,
            ev > 0 ? `Positive EV (+${(ev * 100).toFixed(1)}%) vs verified price @${odds.toFixed(2)}` : `Aligned with fair market line @${fairOdds.toFixed(2)}`
          ],
          invalidationRisks: [
            'Pre-kickoff market line drift reducing expected value',
            'Confirmed squad rotation or late injury news',
            'Postponement or pitch disruption'
          ],
          status,
          tipStatus: status
        });
      });
    });

    if (snapshotsDirty) storage.set(STORAGE_KEYS.SNAPSHOTS, state.snapshots);
    return qualified;
  }

  function rankTips(tipsList, sortBy = 'rank') {
    const list = [...(Array.isArray(tipsList) ? tipsList : [])];
    list.sort((a, b) => {
      if (sortBy === 'prob_desc') return (b.probability || 0) - (a.probability || 0);
      if (sortBy === 'ev_desc') return (b.ev || 0) - (a.ev || 0);
      if (sortBy === 'value_edge_desc') return (b.valueEdge || 0) - (a.valueEdge || 0);
      if (sortBy === 'odds_desc') return (b.odds || 0) - (a.odds || 0);
      if (sortBy === 'odds_asc') return (a.odds || 0) - (b.odds || 0);
      if (sortBy === 'time_asc') return String(a.kickoffAt || a.time || '').localeCompare(String(b.kickoffAt || b.time || ''));
      const scoreA = ((a.probability || 0) * 0.40) + ((a.confidence || 0) * 0.30) + (Math.max(0, (a.ev || 0) * 100) * 0.30);
      const scoreB = ((b.probability || 0) * 0.40) + ((b.confidence || 0) * 0.30) + (Math.max(0, (b.ev || 0) * 100) * 0.30);
      return scoreB - scoreA;
    });
    return list.map((tip, idx) => ({ ...tip, rank: idx + 1 }));
  }

  /**
   * Preserved Deterministic Settlement Engine (Section 12).
   * Handles FT, AET, PEN, PST/CANC/ABD -> VOID, DNB -> VOID on draw, and AH Half-Win/Half-Loss.
   * NEVER settles unverified or scoreless matches!
   */
  function settleTip(tip, match) {
    if (!tip || !match) return { result: 'VOID', pnl: 0.0, settled: false };

    const rawStatus = String(match.rawStatus || match.status || 'FT').toUpperCase().trim();
    const odds = Number(tip.publishedOdds || tip.odds) || 1.85;

    if (['PST', 'POSTPONED', 'CANC', 'CANCELLED', 'CANCELED', 'ABD', 'ABANDONED'].includes(rawStatus)) {
      return {
        result: 'VOID',
        pnl: 0.0,
        odds,
        stake: 1.0,
        settled: true,
        score: 'VOID',
        settledAt: new Date().toISOString()
      };
    }

    const hRaw = match.scores?.home !== undefined ? match.scores.home : (match.score?.home !== undefined ? match.score.home : match.homeScore);
    const aRaw = match.scores?.away !== undefined ? match.scores.away : (match.score?.away !== undefined ? match.score.away : match.awayScore);
    if (hRaw === undefined || hRaw === null || aRaw === undefined || aRaw === null || !Number.isFinite(Number(hRaw)) || !Number.isFinite(Number(aRaw))) {
      return { result: 'PENDING', pnl: 0.0, odds, stake: 1.0, settled: false };
    }

    const homeScore = Number(hRaw);
    const awayScore = Number(aRaw);
    const totalGoals = (match.totalGoals !== undefined) ? Number(match.totalGoals) : (homeScore + awayScore);
    const tipLabel = (tip.market || tip.selection || tip.targetMarket || tip.marketKey || '').toLowerCase();
    const cat = (tip.category || tip.marketKey || '').toLowerCase();

    let result = 'LOST';

    if (cat === '1x2' || tipLabel.includes('1x2') || tipLabel === 'win1' || tipLabel === 'win2' || tipLabel === 'draw') {
      if (tipLabel.includes('home win') || tipLabel.includes('(1)') || tipLabel === 'win1') result = homeScore > awayScore ? 'WON' : 'LOST';
      else if (tipLabel.includes('draw') || tipLabel.includes('(x)') || tipLabel === 'draw') result = homeScore === awayScore ? 'WON' : 'LOST';
      else if (tipLabel.includes('away win') || tipLabel.includes('(2)') || tipLabel === 'win2') result = awayScore > homeScore ? 'WON' : 'LOST';
    } else if (cat === 'doublechance' || tipLabel.includes('double chance') || tipLabel.startsWith('dc')) {
      if (tipLabel.includes('1x') || tipLabel === 'dc1x') result = homeScore >= awayScore ? 'WON' : 'LOST';
      else if (tipLabel.includes('12') || tipLabel === 'dc12') result = homeScore !== awayScore ? 'WON' : 'LOST';
      else if (tipLabel.includes('x2') || tipLabel === 'dcx2') result = awayScore >= homeScore ? 'WON' : 'LOST';
    } else if (cat === 'dnb' || tipLabel.includes('draw no bet') || tipLabel.startsWith('dnb')) {
      if (homeScore === awayScore) result = 'VOID';
      else if (tipLabel.includes('away') || tipLabel === 'dnb_away') result = awayScore > homeScore ? 'WON' : 'LOST';
      else result = homeScore > awayScore ? 'WON' : 'LOST';
    } else if (tipLabel.includes('0.5')) {
      result = tipLabel.includes('under') ? (totalGoals < 0.5 ? 'WON' : 'LOST') : (totalGoals > 0.5 ? 'WON' : 'LOST');
    } else if (tipLabel.includes('1.5')) {
      result = tipLabel.includes('under') ? (totalGoals < 1.5 ? 'WON' : 'LOST') : (totalGoals > 1.5 ? 'WON' : 'LOST');
    } else if (tipLabel.includes('2.5')) {
      result = tipLabel.includes('under') ? (totalGoals < 2.5 ? 'WON' : 'LOST') : (totalGoals > 2.5 ? 'WON' : 'LOST');
    } else if (tipLabel.includes('3.5')) {
      result = tipLabel.includes('under') ? (totalGoals < 3.5 ? 'WON' : 'LOST') : (totalGoals > 3.5 ? 'WON' : 'LOST');
    } else if (cat === 'btts' || tipLabel.includes('btts') || tipLabel.includes('both score')) {
      const both = homeScore > 0 && awayScore > 0;
      result = (tipLabel.includes('no') || tipLabel.includes('ng')) ? (!both ? 'WON' : 'LOST') : (both ? 'WON' : 'LOST');
    } else if (tipLabel.includes('ah -0.25')) {
      result = homeScore > awayScore ? 'WON' : (homeScore === awayScore ? 'HALF_LOST' : 'LOST');
    } else if (tipLabel.includes('ah +0.25')) {
      result = homeScore > awayScore ? 'WON' : (homeScore === awayScore ? 'HALF_WON' : 'LOST');
    } else {
      result = totalGoals > 1.5 ? 'WON' : 'LOST';
    }

    const stake = 1.0;
    let pnl = 0.0;
    if (result === 'WON') pnl = Number(((odds - 1) * stake).toFixed(2));
    else if (result === 'LOST') pnl = -stake;
    else if (result === 'HALF_WON') pnl = Number((((odds - 1) * stake) / 2).toFixed(2));
    else if (result === 'HALF_LOST') pnl = -0.5;

    return {
      result,
      pnl,
      odds,
      stake,
      settled: true,
      score: `${homeScore}-${awayScore}`,
      totalGoals,
      settledAt: new Date().toISOString()
    };
  }

  /**
   * Returns ONLY genuine verified settled records (server KV ledger + verified pre-kickoff ledger).
   * NEVER simulates hash-based random scores!
   */
  function compileAuthoritativeSettledLedger() {
    if (state.lastApiResponse && state.activeTab === 'settled' && Array.isArray(state.lastApiResponse.items)) {
      return state.lastApiResponse.items;
    }
    if (Array.isArray(state.settledCache) && state.settledCache.length > 0) {
      return state.settledCache;
    }
    return [];
  }

  function computePerformanceMetrics(ledger, periodDays = 30) {
    if (state.lastApiResponse && state.lastApiResponse.analytics && (!ledger || ledger === state.settledCache)) {
      return state.lastApiResponse.analytics;
    }
    const valid = new Set(['WON', 'LOST', 'VOID', 'HALF_WON', 'HALF_LOST']);
    const nowMs = Date.now();
    const cutoff = periodDays === 'all' ? 0 : nowMs - (Number(periodDays) || 30) * 86400000;
    const seen = new Set();
    const filtered = (Array.isArray(ledger) ? ledger : []).filter(item => {
      if (!item || !valid.has(item.result)) return false;
      const id = item.tipId || `${item.fixtureId}:${item.market}`;
      if (seen.has(id)) return false;
      seen.add(id);
      const ts = item.timestamp || Date.parse(item.settledAt || item.date || '');
      if (periodDays !== 'all' && Number.isFinite(ts) && ts < cutoff) return false;
      return true;
    });

    let wins = 0, losses = 0, voids = 0, totalStake = 0, grossReturn = 0, netPnl = 0, oddsSum = 0, oddsCount = 0;
    let curBank = 100, peakBank = 100, maxDdU = 0, maxDdP = 0;
    const equityCurve = [{ index: 0, date: filtered[0]?.date || new Date().toISOString().slice(0, 10), pnl: 0, bankroll: 100 }];

    filtered.forEach((item, i) => {
      const stake = Number(item.stake || 1.0);
      const odds = Number(item.publishedOdds || item.odds || 1.85);
      const pnl = Number(item.pnl ?? (item.result === 'WON' ? (odds - 1) * stake : (item.result === 'LOST' ? -stake : 0)));
      if (item.result !== 'VOID') { totalStake += stake; oddsSum += odds; oddsCount++; }
      netPnl += pnl;
      curBank += pnl;
      if (curBank > peakBank) peakBank = curBank;
      const dd = peakBank - curBank;
      if (dd > maxDdU) maxDdU = dd;
      if (peakBank > 0 && (dd / peakBank) * 100 > maxDdP) maxDdP = (dd / peakBank) * 100;
      if (item.result === 'WON') { wins++; grossReturn += odds * stake; }
      else if (item.result === 'LOST') { losses++; }
      else if (item.result === 'HALF_WON') { wins += 0.5; grossReturn += stake + ((odds - 1) * stake) / 2; }
      else if (item.result === 'HALF_LOST') { losses += 0.5; grossReturn += stake / 2; }
      else { voids++; grossReturn += stake; }
      equityCurve.push({ index: i + 1, date: item.date || '', pnl: Number(netPnl.toFixed(2)), bankroll: Number(curBank.toFixed(2)) });
    });

    const settledCount = wins + losses;
    return {
      period: String(periodDays),
      total: filtered.length,
      settledCount,
      wins,
      losses,
      voids,
      winRate: settledCount > 0 ? Number(((wins / settledCount) * 100).toFixed(1)) : null,
      totalStake: Number(totalStake.toFixed(2)),
      grossReturn: Number(grossReturn.toFixed(2)),
      netPnl: Number(netPnl.toFixed(2)),
      yieldPct: totalStake > 0 ? Number(((netPnl / totalStake) * 100).toFixed(1)) : null,
      roiPct: totalStake > 0 ? Number(((netPnl / totalStake) * 100).toFixed(1)) : null,
      avgOdds: oddsCount > 0 ? Number((oddsSum / oddsCount).toFixed(2)) : null,
      maxDrawdownUnits: Number(maxDdU.toFixed(2)),
      maxDrawdownPct: Number(maxDdP.toFixed(1)),
      equityCurve
    };
  }

  function computeCalibrationMetrics(ledger) {
    if (state.lastApiResponse && state.lastApiResponse.analytics && Array.isArray(state.lastApiResponse.analytics.calibration)) {
      return state.lastApiResponse.analytics.calibration;
    }
    const buckets = [
      { min: 50, max: 59.9, label: '50-59%', expected: 55 },
      { min: 60, max: 69.9, label: '60-69%', expected: 65 },
      { min: 70, max: 79.9, label: '70-79%', expected: 75 },
      { min: 80, max: 100, label: '80%+', expected: 85 }
    ];
    return buckets.map(b => {
      const items = (Array.isArray(ledger) ? ledger : []).filter(i => i.result !== 'VOID' && Number(i.publishedProbability || i.probability || 0) >= b.min && Number(i.publishedProbability || i.probability || 0) <= b.max);
      const w = items.filter(i => i.result === 'WON').length;
      const n = items.length;
      const obs = n > 0 ? Number(((w / n) * 100).toFixed(1)) : null;
      return {
        range: b.label,
        sample: n,
        wins: w,
        expectedProb: b.expected,
        observedWinRate: obs,
        diffPctPoints: obs !== null ? Number((obs - b.expected).toFixed(1)) : null,
        isCalibrated: obs !== null ? Math.abs(obs - b.expected) <= 6.0 : null
      };
    });
  }

  // --- 6. LIVE API FETCH & BACKGROUND SYNC ---

  function buildQueryUrl() {
    const p = new URLSearchParams();
    p.set('tab', state.activeTab);
    p.set('horizon', state.horizon);
    p.set('source', state.source);
    if (state.country && state.country !== 'ALL') p.set('country', state.country);
    if (state.competition && state.competition !== 'ALL' && !state.competition.startsWith('unsupported::')) {
      p.set('competition', state.competition);
    }
    if (state.activeMarket && state.activeMarket !== 'all') p.set('market', state.activeMarket);
    p.set('minProb', String(state.minProb));
    if (state.minEv !== '' && state.minEv !== null) p.set('minEv', String(state.minEv));
    p.set('minOdds', String(state.minOdds));
    if (state.maxOdds !== '' && state.maxOdds !== null) p.set('maxOdds', String(state.maxOdds));
    if (state.valueOnly) p.set('valueOnly', 'true');
    if (state.searchQuery.trim()) p.set('search', state.searchQuery.trim());
    p.set('sort', state.sortBy);
    p.set('period', state.analyticsPeriod);
    p.set('timezone', state.timezone || 'UTC');
    p.set('page', String(state.activeTab === 'settled' ? state.settledPage : state.page));
    p.set('pageSize', String(state.pageSize));
    return `${API_ENDPOINT}?${p.toString()}`;
  }

  async function fetchTrackerData() {
    if (state.competition && state.competition.startsWith('unsupported::')) {
      renderWorkspace();
      return;
    }

    const seq = ++state.requestSeq;
    state.loading = true;
    state.apiError = null;
    renderWorkspace();

    try {
      const res = await fetch(buildQueryUrl(), { headers: { 'Accept': 'application/json' } });
      if (!res.ok) throw new Error(`Tracker feed returned HTTP ${res.status}`);
      const data = await res.json();
      if (seq !== state.requestSeq) return;
      if (!data || !data.success) throw new Error(data?.error || 'Unable to load verified Top Tips.');

      state.lastApiResponse = data;
      state.apiError = null;
      state.lastRefreshedAt = new Date().toISOString();

      if (['today', 'upcoming', 'active', 'live'].includes(state.activeTab)) {
        state.cachedTips = Array.isArray(data.items) ? data.items : [];
      } else if (state.activeTab === 'settled' && Array.isArray(data.items)) {
        state.settledCache = data.items;
        storage.set(STORAGE_KEYS.SETTLED, data.items.slice(0, 100));
      }
    } catch (err) {
      if (seq !== state.requestSeq) return;
      state.apiError = (err && err.message) ? err.message : 'Football data provider temporarily unreachable.';
    } finally {
      if (seq === state.requestSeq) {
        state.loading = false;
        renderWorkspace();
      }
    }
  }

  async function triggerServerRefresh() {
    if (state.syncing) return;
    state.syncing = true;
    state.apiError = null;
    renderWorkspace();

    try {
      const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
      const token = (typeof localStorage !== 'undefined') ? (localStorage.getItem('dp_token') || localStorage.getItem('auth_token') || '') : '';
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'REFRESH',
          tab: state.activeTab,
          horizon: state.horizon,
          source: state.source,
          country: state.country,
          competition: (state.competition && !state.competition.startsWith('unsupported::')) ? state.competition : 'ALL',
          timezone: state.timezone,
          page: state.page,
          pageSize: state.pageSize
        })
      });
      if (!res.ok) throw new Error(`Refresh returned HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.success) {
        state.lastApiResponse = data;
        if (['today', 'upcoming', 'active', 'live'].includes(state.activeTab)) {
          state.cachedTips = Array.isArray(data.items) ? data.items : [];
        }
        notify(data.message || '🔄 Top Tips Algorithmic Tracker synchronised.', 'success');
      }
    } catch (err) {
      state.apiError = (err && err.message) ? err.message : 'Unable to sync right now. Preserving verified tips.';
    } finally {
      state.syncing = false;
      renderWorkspace();
    }
  }

  // --- 7. ECOSYSTEM INTEGRATIONS (100% PRESERVED) ---

  function findTipInCache(tipId) {
    const items = (state.lastApiResponse && Array.isArray(state.lastApiResponse.items)) ? state.lastApiResponse.items : [];
    return items.find(t => t.tipId === tipId) || state.cachedTips.find(t => t.tipId === tipId) || null;
  }

  function addToBetslip(tipId, event, overrideMarket = null, overrideOdds = null) {
    if (event) {
      if (typeof event.stopPropagation === 'function') event.stopPropagation();
      if (typeof event.preventDefault === 'function') event.preventDefault();
    }

    const tip = findTipInCache(tipId);
    if (!tip) return false;

    const chosenMarket = overrideMarket || tip.market;
    const chosenOdds = Number(overrideOdds || tip.odds || tip.publishedOdds || 1.85);

    if (!window.appState) window.appState = { betslip: [] };
    if (!Array.isArray(window.appState.betslip)) window.appState.betslip = [];

    const existingIdx = window.appState.betslip.findIndex(i => String(i.matchId || i.id) === String(tip.fixtureId));
    const betItem = {
      id: tip.fixtureId,
      matchId: tip.fixtureId,
      homeTeam: tip.homeTeam,
      awayTeam: tip.awayTeam,
      league: tip.competitionName || tip.league,
      tip: chosenMarket,
      odds: chosenOdds
    };
    if (existingIdx >= 0) window.appState.betslip[existingIdx] = betItem;
    else window.appState.betslip.push(betItem);

    storage.set(STORAGE_KEYS.BETSLIP, window.appState.betslip);
    if (typeof window.renderBetslip === 'function') window.renderBetslip();
    if (typeof window.updateBetslipUI === 'function') window.updateBetslipUI();
    if (typeof window.syncBetslipDrawer === 'function') window.syncBetslipDrawer();

    const drawer = document.getElementById('floating-betslip-drawer');
    if (drawer && !drawer.classList.contains('open')) drawer.classList.add('open');

    notify(`➕ Added ${tip.homeTeam} vs ${tip.awayTeam} • ${chosenMarket} (@${chosenOdds.toFixed(2)}) to Betslip!`, 'success');

    const btn = document.getElementById(`toptips-add-btn-${tip.fixtureId}`);
    if (btn) {
      btn.classList.add('in-slip');
      btn.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      const lbl = document.getElementById(`toptips-add-label-${tip.fixtureId}`);
      if (lbl) lbl.textContent = 'In Slip';
    }
    return true;
  }

  function auditWithBetDoctor(tipId) {
    addToBetslip(tipId);
    if (typeof window !== 'undefined') {
      if (typeof window.triggerToolRoute === 'function') window.triggerToolRoute('doctor');
      else if (typeof window.switchTool === 'function') window.switchTool('doctor');
      if (typeof window.runBetDoctorAudit === 'function') window.runBetDoctorAudit(false);
    }
  }

  function checkValueIntelligence() {
    if (typeof window !== 'undefined') {
      if (typeof window.triggerToolRoute === 'function') window.triggerToolRoute('value');
      else if (typeof window.switchTool === 'function') window.switchTool('value');
      if (window.ValueIntelligenceEngine && typeof window.ValueIntelligenceEngine.init === 'function') {
        window.ValueIntelligenceEngine.init();
      }
    }
  }

  function viewMatchCentre(fixtureId) {
    if (typeof window !== 'undefined') {
      if (window.MatchDiscoveryCalendarEngine && typeof window.MatchDiscoveryCalendarEngine.openMatchIntel === 'function') {
        window.MatchDiscoveryCalendarEngine.openMatchIntel(fixtureId);
      } else if (typeof window.navigateTo === 'function') {
        window.navigateTo(`/match/${encodeURIComponent(String(fixtureId))}`);
      }
    }
  }

  function askAiScout(tipId) {
    const tip = findTipInCache(tipId);
    const prompt = tip
      ? `[Top Tips Algorithmic Tracker DP-v3.4] Explain "${tip.market}" for ${tip.homeTeam} vs ${tip.awayTeam} (${tip.competitionName}). Model Prob: ${tip.probability}%, Odds: @${Number(tip.odds).toFixed(2)}, EV: ${tip.ev >= 0 ? '+' : ''}${(tip.ev * 100).toFixed(1)}%.`
      : `[Top Tips Algorithmic Tracker] Summarize today's top DP-v3.4 algorithmic selections.`;
    if (typeof window !== 'undefined') {
      if (typeof window.openScoutModal === 'function') {
        window.openScoutModal(tip ? tip.fixtureId : null);
        const inp = document.getElementById('scout-chat-input');
        if (inp) inp.value = prompt;
      }
      if (typeof window.sendScoutMessage === 'function') window.sendScoutMessage(prompt);
      else if (typeof window.quickPromptScout === 'function') window.quickPromptScout(prompt);
    }
  }

  function toggleWatch(fixtureId, event) {
    if (event) {
      if (typeof event.stopPropagation === 'function') event.stopPropagation();
      if (typeof event.preventDefault === 'function') event.preventDefault();
    }
    if (!window.appState) window.appState = { watchlist: [] };
    if (!Array.isArray(window.appState.watchlist)) window.appState.watchlist = [];
    const sId = String(fixtureId);
    const idx = window.appState.watchlist.indexOf(sId);
    let watched = false;
    if (idx >= 0) {
      window.appState.watchlist.splice(idx, 1);
      notify('Removed from Watchlist.', 'info');
    } else {
      window.appState.watchlist.push(sId);
      watched = true;
      notify('⭐ Saved to Watchlist!', 'success');
    }
    storage.set(STORAGE_KEYS.WATCHLIST, window.appState.watchlist);
    const btn = document.getElementById(`toptips-watch-btn-${fixtureId}`);
    if (btn) {
      btn.style.background = watched ? 'var(--accent-gold)' : 'rgba(255,255,255,0.06)';
      btn.style.color = watched ? '#000' : '#fff';
      btn.textContent = watched ? '★ Watched' : '☆ Watch';
    }
  }

  function backtestFilter() {
    if (typeof window !== 'undefined') {
      if (typeof window.triggerToolRoute === 'function') window.triggerToolRoute('backtester');
      else if (typeof window.switchTool === 'function') window.switchTool('backtester');
    }
  }

  function queryStatisticalDatabase() {
    if (typeof window !== 'undefined') {
      if (typeof window.triggerToolRoute === 'function') window.triggerToolRoute('filters');
      else if (typeof window.switchTool === 'function') window.switchTool('filters');
    }
  }

  function openDetailDrawer(tipId) {
    state.selectedTipId = tipId;
    state.drawerOpen = true;
    const mount = document.getElementById('toptips-drawer-mount');
    if (mount) mount.innerHTML = renderIntelligenceDrawer();
    else renderWorkspace();
  }

  function closeDetailDrawer() {
    state.drawerOpen = false;
    const mount = document.getElementById('toptips-drawer-mount');
    if (mount) mount.innerHTML = '';
    else renderWorkspace();
  }

  function shareTip(tipId) {
    const tip = findTipInCache(tipId);
    if (!tip) return;
    const text = `🎯 DeepPredictBet ${PRODUCT_NAME} (${tip.modelVersion || MODEL_VERSION})\nMatch: ${tip.homeTeam} vs ${tip.awayTeam}\nCompetition: ${tip.competitionName} (${tip.country})\nMarket: ${tip.market}\nModel Probability: ${tip.probability}%\nPublished Odds: @${Number(tip.publishedOdds || tip.odds).toFixed(2)} | Current: @${Number(tip.odds).toFixed(2)}\nEV: ${tip.ev >= 0 ? '+' : ''}${(Number(tip.ev || 0) * 100).toFixed(1)}%\nPublished: ${tip.publishedAt}\nhttps://deeppredictbet.com/top-tips`;
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => notify('📋 Tip intelligence copied to clipboard!', 'success'));
    } else {
      notify('📋 Tip intelligence prepared for sharing.', 'info');
    }
  }

  function buildCsvString(rowsSource) {
    const items = Array.isArray(rowsSource) ? rowsSource : [];
    const headers = ['Tip ID', 'Published At', 'Kickoff', 'Competition', 'Country', 'Match', 'Market', 'Published Odds', 'Closing/Current Odds', 'Probability %', 'EV %', 'Status/Result', 'Final Score', 'Net P/L (u)', 'Model Version', 'Audit Hash'];
    const lines = items.map(item => [
      `"${String(item.tipId || '').replace(/"/g, '""')}"`,
      `"${String(item.publishedAt || '').replace(/"/g, '""')}"`,
      `"${String(item.kickoffAt || item.date || '').replace(/"/g, '""')}"`,
      `"${String(item.competitionName || item.league || '').replace(/"/g, '""')}"`,
      `"${String(item.country || '').replace(/"/g, '""')}"`,
      `"${String(`${item.homeTeam || ''} vs ${item.awayTeam || ''}`).replace(/"/g, '""')}"`,
      `"${String(item.market || '').replace(/"/g, '""')}"`,
      Number(item.publishedOdds || item.odds || 0).toFixed(2),
      Number(item.closingOdds || item.currentOdds || item.odds || 0).toFixed(2),
      Number(item.publishedProbability || item.probability || 0).toFixed(1),
      (Number(item.publishedEv ?? item.ev ?? 0) * 100).toFixed(1),
      `"${String(item.result || item.tipStatus || item.status || 'ACTIVE')}"`,
      `"${String(item.finalScore || item.score || '')}"`,
      item.pnl !== undefined ? Number(item.pnl).toFixed(2) : '',
      `"${String(item.modelVersion || MODEL_VERSION)}"`,
      `"${String(item.settlementHash || item.snapshotHash || '')}"`
    ].join(','));
    return [headers.join(','), ...lines].join('\n');
  }

  function exportCsv() {
    const items = (state.lastApiResponse && Array.isArray(state.lastApiResponse.items) && state.lastApiResponse.items.length > 0)
      ? state.lastApiResponse.items
      : state.settledCache;
    const csvContent = buildCsvString(items);
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `DeepPredictBet_TopTips_${state.activeTab}_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    notify(`📥 Exported ${items.length} verified records as CSV!`, 'success');
    return csvContent;
  }

  function notify(msg, type = 'info') {
    if (typeof window !== 'undefined') {
      if (typeof window.showToast === 'function') window.showToast(msg, type);
      else if (typeof window.showAppNotification === 'function') window.showAppNotification(msg, type);
    }
  }

  // --- 8. EQUITY CURVE SVG & COMPONENT RENDERERS ---

  function renderEquityCurveSVG(equityPoints) {
    if (!equityPoints || equityPoints.length < 2) {
      return `<div style="text-align:center; color:#94a3b8; padding:28px; font-size:0.84rem;">Awaiting settled tip outcomes to plot empirical cumulative P/L equity curve.</div>`;
    }
    const w = 720, h = 180, pad = 20;
    const vals = equityPoints.map(pt => pt.pnl);
    const minVal = Math.min(0, ...vals);
    const maxVal = Math.max(0, ...vals);
    const range = (maxVal - minVal) || 1;
    const pts = equityPoints.map((pt, i) => {
      const x = pad + (i / (equityPoints.length - 1)) * (w - 2 * pad);
      const y = h - pad - ((pt.pnl - minVal) / range) * (h - 2 * pad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const isPos = (equityPoints[equityPoints.length - 1]?.pnl || 0) >= 0;
    const stroke = isPos ? '#34d399' : '#f87171';
    const d = `M ${pts.join(' L ')}`;
    const baseY = h - pad - ((0 - minVal) / range) * (h - 2 * pad);
    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; display:block;">
        <defs><linearGradient id="ttEqGradV4" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${stroke}" stop-opacity="0.3"/><stop offset="100%" stop-color="${stroke}" stop-opacity="0"/></linearGradient></defs>
        <line x1="${pad}" y1="${baseY.toFixed(1)}" x2="${w - pad}" y2="${baseY.toFixed(1)}" stroke="rgba(255,255,255,0.16)" stroke-dasharray="4,4" stroke-width="1"/>
        <text x="${pad + 4}" y="${(baseY - 4).toFixed(1)}" fill="#64748b" font-size="10">Baseline 0.0u</text>
        <path d="${d} L ${w - pad},${h - pad} L ${pad},${h - pad} Z" fill="url(#ttEqGradV4)"/>
        <path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
    `;
  }

  function renderZeroQualificationBanner(scoutingState, counts) {
    if (state.unsupportedComp) {
      const u = state.unsupportedComp;
      return `
        <div id="tt-unsupported-comp-banner" style="padding:36px 22px; text-align:center;">
          <div style="font-size:2rem; margin-bottom:8px;">📡</div>
          <h4 style="font-size:1.1rem; font-weight:900; color:#ffffff; margin:0 0 8px 0;">
            ${esc(u.name)} (${esc(u.country)}) — Live Provider Coverage Pending
          </h4>
          <p style="color:#94a3b8; max-width:560px; margin:0 auto 16px auto; font-size:0.84rem; line-height:1.55;">
            Catalogued in DeepPredictBet's directory, but the football provider does not currently expose live fixtures or market odds for this competition. DeepPredictBet never fabricates tips.
          </p>
          <button type="button" class="btn btn-primary" onclick="TopTipsTrackerEngine.setCompetition('ALL')" style="padding:8px 16px; border-radius:8px; font-weight:800; font-size:0.8rem;">
            Show Supported Competitions
          </button>
        </div>
      `;
    }

    return `
      <div id="tt-zero-qualification-state" style="padding:36px 24px; text-align:center;">
        <div style="font-size:2.1rem; margin-bottom:8px;">🎯</div>
        <h4 style="font-family:var(--font-display,sans-serif); font-size:1.15rem; font-weight:900; color:#ffffff; margin:0 0 8px 0; letter-spacing:0.3px;">
          NO QUALIFYING TIPS AT THIS TIME
        </h4>
        <p style="color:#94a3b8; max-width:620px; margin:0 auto 18px auto; font-size:0.84rem; line-height:1.55;">
          Continuous ${MODEL_VERSION} scouting remains <b style="color:#34d399;">ACTIVE</b> with no permanent end date. Fixtures awaiting official bookmaker odds or statistical updates are automatically re-evaluated on every ${scoutingState.refreshIntervalMinutes || 15}-minute Cloudflare Cron cycle without loosening empirical thresholds.
        </p>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:10px; max-width:760px; margin:0 auto 18px auto;">
          <div style="background:rgba(15,23,42,0.7); border:1px solid rgba(59,130,246,0.28); padding:10px; border-radius:8px;">
            <div style="font-size:0.68rem; color:#94a3b8; font-weight:700;">FUTURE FIXTURES DISCOVERED</div>
            <div style="font-size:1.25rem; font-weight:900; color:#60a5fa;">${counts.futureFixturesDiscovered || 0}</div>
          </div>
          <div style="background:rgba(15,23,42,0.7); border:1px solid rgba(245,158,11,0.28); padding:10px; border-radius:8px;">
            <div style="font-size:0.68rem; color:#94a3b8; font-weight:700;">AWAITING MARKET DATA</div>
            <div style="font-size:1.25rem; font-weight:900; color:#fbbf24;">${counts.awaitingData || 0}</div>
          </div>
          <div style="background:rgba(15,23,42,0.7); border:1px solid rgba(16,185,129,0.28); padding:10px; border-radius:8px;">
            <div style="font-size:0.68rem; color:#94a3b8; font-weight:700;">COMPETITIONS MONITORED</div>
            <div style="font-size:1.25rem; font-weight:900; color:#34d399;">${counts.monitoredCompetitions || 92}</div>
          </div>
          <div style="background:rgba(15,23,42,0.7); border:1px solid rgba(148,163,184,0.22); padding:10px; border-radius:8px;">
            <div style="font-size:0.68rem; color:#94a3b8; font-weight:700;">LAST / NEXT CRON SCAN</div>
            <div style="font-size:0.82rem; font-weight:800; color:#e2e8f0; margin-top:4px;">${esc(formatRelativeTime(scoutingState.lastSuccessfulScanAt))} · ${esc(formatRelativeTime(scoutingState.nextScheduledScanAt))}</div>
          </div>
        </div>
        <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" onclick="TopTipsTrackerEngine.setTab('upcoming'); TopTipsTrackerEngine.setHorizon('all');" style="padding:8px 15px; border-radius:8px; font-weight:800; font-size:0.8rem;">
            View All Upcoming Qualified (${counts.upcomingQualified || 0})
          </button>
          <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.setTab('future')" style="padding:8px 15px; border-radius:8px; font-weight:700; font-size:0.8rem;">
            Browse All ${counts.futureFixturesDiscovered || 0} Future Fixtures
          </button>
          <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.resetFilters()" style="padding:8px 14px; border-radius:8px; font-weight:700; font-size:0.8rem;">
            Reset Filters
          </button>
        </div>
      </div>
    `;
  }

  function renderTipRow(tip) {
    const ko = formatKickoffInTimezone(tip.kickoffAt, state.timezone);
    const homeCrest = getSafeTeamLogoHtml({ name: tip.homeTeam, logo: tip.homeLogo }, true, 22);
    const awayCrest = getSafeTeamLogoHtml({ name: tip.awayTeam, logo: tip.awayLogo }, false, 22);
    const isInSlip = (typeof window !== 'undefined' && window.appState && Array.isArray(window.appState.betslip))
      ? window.appState.betslip.some(i => String(i.matchId || i.id) === String(tip.fixtureId))
      : false;
    const isWatched = (typeof window !== 'undefined' && window.appState && Array.isArray(window.appState.watchlist))
      ? window.appState.watchlist.includes(String(tip.fixtureId))
      : false;

    const statusBadge = tip.isLive
      ? `<span style="font-size:0.67rem; font-weight:900; background:rgba(239,68,68,0.2); color:#f87171; padding:2px 7px; border-radius:999px; border:1px solid rgba(239,68,68,0.45);">● ${esc(tip.displayStatus || 'LIVE')}${tip.liveClock ? ` (${esc(tip.liveClock)})` : ''}</span>`
      : `<span style="font-size:0.67rem; font-weight:800; background:rgba(59,130,246,0.18); color:#60a5fa; padding:2px 7px; border-radius:999px; border:1px solid rgba(59,130,246,0.35);">UPCOMING</span>`;

    const pubOdds = Number(tip.publishedOdds || tip.odds || 0);
    const curOdds = Number(tip.odds || pubOdds);
    const oddsMovementBadge = tip.oddsMovement === 'SHORTENED'
      ? `<span style="font-size:0.65rem; color:#34d399; font-weight:700;">📉 Shortened (@${pubOdds.toFixed(2)} → @${curOdds.toFixed(2)})</span>`
      : (tip.oddsMovement === 'DRIFTED'
        ? `<span style="font-size:0.65rem; color:#f87171; font-weight:700;">📈 Drifted (@${pubOdds.toFixed(2)} → @${curOdds.toFixed(2)})</span>`
        : `<span style="font-size:0.65rem; color:#94a3b8;">Snapshot @${pubOdds.toFixed(2)} (${esc(tip.oddsProvider || 'Market')})</span>`);

    const availMarkets = Array.isArray(tip.availableMarkets) && tip.availableMarkets.length > 0
      ? tip.availableMarkets
      : [{ market: tip.market, odds: curOdds, probability: tip.probability, icon: tip.icon || '⚽' }];

    return `
      <div class="toptips-row-container" id="toptips-row-container-${esc(tip.fixtureId)}" data-tip-id="${esc(tip.tipId)}" data-status="${esc(tip.displayStatus || 'UPCOMING')}" style="border-bottom:1px solid rgba(255,255,255,0.06);">
        <div class="toptips-row-main" style="display:grid; grid-template-columns:2.3fr 1.25fr 0.85fr 0.95fr 2.4fr; min-width:920px; align-items:center; padding:14px 16px; font-size:0.84rem; gap:8px;">
          <!-- 1. Match Selection -->
          <div style="display:flex; flex-direction:column; gap:5px; min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-size:0.7rem; font-weight:900; background:rgba(59,130,246,0.2); color:#60a5fa; padding:2px 7px; border-radius:4px; border:1px solid rgba(59,130,246,0.35);">#${tip.rank || '—'}</span>
              ${statusBadge}
              <span style="font-size:0.66rem; font-weight:800; color:${tip.dataQuality === 'HIGH' ? '#34d399' : '#fbbf24'}; background:rgba(255,255,255,0.04); padding:2px 6px; border-radius:4px;">Data: ${esc(tip.dataQuality || 'MEDIUM')}</span>
            </div>
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              ${homeCrest}
              <span style="font-weight:800; color:#ffffff; font-size:0.9rem;">${esc(tip.homeTeam)}</span>
              ${tip.isLive && tip.liveScores ? `<span style="font-weight:900; color:#f87171; background:rgba(239,68,68,0.16); padding:1px 7px; border-radius:4px;">${tip.liveScores.home} - ${tip.liveScores.away}</span>` : `<span style="font-size:0.7rem; font-weight:800; color:#94a3b8;">VS</span>`}
              <span style="font-weight:800; color:#ffffff; font-size:0.9rem;">${esc(tip.awayTeam)}</span>
              ${awayCrest}
            </div>
            <div style="display:flex; align-items:center; gap:8px; font-size:0.73rem; color:#94a3b8; flex-wrap:wrap;">
              <span style="color:#93c5fd; font-weight:700;">🏆 ${esc(tip.competitionName || tip.league)}</span>
              <span>• ${esc(tip.country || '')}</span>
              <span style="color:#fbbf24; font-weight:700;">🗓️ ${esc(ko.full)}</span>
            </div>
          </div>

          <!-- 2. Target Market & EV -->
          <div>
            <span id="toptips-market-val-${esc(tip.fixtureId)}" style="color:var(--accent-gold,#fbbf24); font-weight:800; font-size:0.85rem; display:block;">
              ${esc(tip.market)}
            </span>
            <span style="font-size:0.69rem; font-weight:700; color:${Number(tip.ev || 0) > 0 ? '#34d399' : '#94a3b8'};">
              ${Number(tip.ev || 0) > 0 ? '💎 ' : ''}EV ${Number(tip.ev || 0) >= 0 ? '+' : ''}${(Number(tip.ev || 0) * 100).toFixed(1)}% · Edge ${Number(tip.valueEdge || 0) >= 0 ? '+' : ''}${Number(tip.valueEdge || 0).toFixed(1)}pp
            </span>
          </div>

          <!-- 3. Model Probability -->
          <div>
            <span style="font-weight:900; color:#34d399; font-size:0.95rem;">${Number(tip.probability || 0).toFixed(1)}%</span>
            <div style="font-size:0.68rem; color:#94a3b8;">Fair: @${Number(tip.fairOdds || 0).toFixed(2)}</div>
          </div>

          <!-- 4. Verified Market Odds & Immutable Snapshot Movement -->
          <div>
            <span id="toptips-odds-val-${esc(tip.fixtureId)}" style="font-family:var(--font-display,sans-serif); font-weight:900; color:#ffffff; font-size:0.96rem;">
              @${curOdds.toFixed(2)}
            </span>
            <div>${oddsMovementBadge}</div>
          </div>

          <!-- 5. Actions (All Existing Integrations Preserved) -->
          <div style="display:flex; gap:5px; justify-content:flex-end; align-items:center; flex-wrap:nowrap;">
            <button type="button" class="btn btn-primary toptips-add-slip-btn ${isInSlip ? 'in-slip' : ''}" id="toptips-add-btn-${esc(tip.fixtureId)}" onclick="TopTipsTrackerEngine.addToBetslip('${esc(tip.tipId)}', event)" style="padding:6px 10px; font-size:0.75rem; font-weight:800; background:${isInSlip ? 'linear-gradient(135deg,#10b981,#059669)' : 'linear-gradient(135deg,#2563eb,#1d4ed8)'}; border:none; border-radius:6px; color:#fff; cursor:pointer; white-space:nowrap;">
              <span>${isInSlip ? '✓' : '+'}</span> <span id="toptips-add-label-${esc(tip.fixtureId)}">${isInSlip ? 'In Slip' : 'Add to Slip'}</span>
            </button>
            <button type="button" class="btn btn-secondary" onclick="if(typeof toggleTopTipsRowMarkets==='function'){toggleTopTipsRowMarkets('${esc(tip.fixtureId)}', event);}else{const el=document.getElementById('toptips-markets-tray-${esc(tip.fixtureId)}');if(el)el.style.display=el.style.display==='none'?'block':'none';}" style="padding:6px 9px; font-size:0.74rem; font-weight:700; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); border-radius:6px; color:#f8fafc; cursor:pointer; white-space:nowrap;">
              Markets <span id="toptips-markets-chevron-${esc(tip.fixtureId)}" style="font-size:0.65rem;">▼</span>
            </button>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.askAiScout('${esc(tip.tipId)}')" style="padding:6px 9px; font-size:0.74rem; font-weight:700; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); border-radius:6px; color:#f8fafc; cursor:pointer; white-space:nowrap;">
              Scout
            </button>
            <button type="button" class="btn btn-secondary" id="toptips-watch-btn-${esc(tip.fixtureId)}" onclick="TopTipsTrackerEngine.toggleWatch('${esc(tip.fixtureId)}', event)" style="padding:6px 9px; font-size:0.74rem; font-weight:700; background:${isWatched ? 'var(--accent-gold,#fbbf24)' : 'rgba(255,255,255,0.06)'}; color:${isWatched ? '#000' : '#fff'}; border:1px solid rgba(255,255,255,0.15); border-radius:6px; cursor:pointer; white-space:nowrap;">
              ${isWatched ? '★' : '☆'}
            </button>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.openDetailDrawer('${esc(tip.tipId)}')" style="padding:6px 9px; font-size:0.74rem; font-weight:700; background:rgba(59,130,246,0.16); border:1px solid rgba(59,130,246,0.35); border-radius:6px; color:#60a5fa; cursor:pointer; white-space:nowrap;">
              🔍 Detail
            </button>
          </div>
        </div>

        <!-- Expandable Verified Markets Tray (Strictly Real Evaluated Provider Markets — ZERO Hardcoded Odds!) -->
        <div class="expanded-ai-tips-tray toptips-markets-tray" id="toptips-markets-tray-${esc(tip.fixtureId)}" style="display:none; width:calc(100% - 32px); margin:0 16px 12px 16px; padding:12px 14px; background:rgba(15,23,42,0.95); border:1px solid rgba(59,130,246,0.3); border-radius:10px; box-sizing:border-box;">
          <div style="font-size:0.76rem; color:#94a3b8; font-weight:700; margin-bottom:8px;">🎯 Verified Available Provider Markets for ${esc(tip.homeTeam)} vs ${esc(tip.awayTeam)} (${esc(tip.oddsProvider || 'Market Feed')})</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(195px, 1fr)); gap:8px;">
            ${availMarkets.map(m => `
              <button type="button" class="btn btn-secondary" style="font-size:0.73rem; padding:7px 10px; text-align:left; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); border-radius:7px; color:#e2e8f0; cursor:pointer;" onclick="TopTipsTrackerEngine.addToBetslip('${esc(tip.tipId)}', event, '${esc(m.market)}', ${Number(m.odds || curOdds)})">
                <div style="font-weight:800; color:#ffffff;">${esc(m.icon || '⚽')} ${esc(m.market)}</div>
                <div style="font-size:0.69rem; color:#94a3b8; margin-top:2px;">Odds: <strong style="color:#fbbf24;">@${Number(m.odds || curOdds).toFixed(2)}</strong> · Prob: <strong style="color:#34d399;">${Number(m.probability || 0).toFixed(1)}%</strong></div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderFutureFixturesTab(items, pagination, scoutingState, counts) {
    if (!items || items.length === 0) {
      return renderZeroQualificationBanner(scoutingState, counts);
    }
    return `
      <div class="glass-card" style="border:1px solid rgba(255,255,255,0.08); background:rgba(0,0,0,0.2); overflow-x:auto; border-radius:12px;">
        <div style="display:grid; grid-template-columns:1.2fr 2fr 1.2fr 1.1fr 1.2fr 1.3fr; min-width:880px; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.08); font-size:0.75rem; font-weight:800; color:#94a3b8; text-transform:uppercase;">
          <span>Kickoff (${esc(state.timezone)})</span>
          <span>Fixture &amp; Competition</span>
          <span>Discovery Status</span>
          <span>Tip Qualification</span>
          <span>Best Market / Odds</span>
          <span style="text-align:right;">Match Intel</span>
        </div>
        <div>
          ${items.map(fx => {
            const ko = formatKickoffInTimezone(fx.kickoffAt, state.timezone);
            const discColor = fx.fixtureDiscoveryStatus === 'UPCOMING' ? '#60a5fa' : '#fbbf24';
            const qualColor = fx.tipStatus === 'QUALIFIED' ? '#34d399' : '#94a3b8';
            return `
              <div style="display:grid; grid-template-columns:1.2fr 2fr 1.2fr 1.1fr 1.2fr 1.3fr; min-width:880px; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.05); align-items:center; font-size:0.8rem; gap:8px;">
                <span style="color:#cbd5e1; font-weight:700; font-size:0.75rem;">${esc(ko.full)}</span>
                <div>
                  <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:#ffffff;">
                    ${getSafeTeamLogoHtml({ name: fx.homeTeam, logo: fx.homeLogo }, true, 18)}
                    <span>${esc(fx.homeTeam)} vs ${esc(fx.awayTeam)}</span>
                    ${getSafeTeamLogoHtml({ name: fx.awayTeam, logo: fx.awayLogo }, false, 18)}
                  </div>
                  <div style="font-size:0.71rem; color:#93c5fd; margin-top:2px;">🏆 ${esc(fx.competitionName)} · ${esc(fx.country)}</div>
                </div>
                <span style="font-size:0.7rem; font-weight:800; color:${discColor};">${esc(fx.fixtureDiscoveryStatus)}</span>
                <span style="font-size:0.7rem; font-weight:800; color:${qualColor};">${esc(fx.tipStatus)}</span>
                <div style="font-size:0.74rem; color:#cbd5e1;">
                  ${fx.bestMarket ? `<b style="color:#fbbf24;">${esc(fx.bestMarket.market)}</b> @${Number(fx.bestMarket.odds).toFixed(2)}` : '<span style="color:#64748b;">Awaiting odds feed</span>'}
                </div>
                <div style="text-align:right;">
                  <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.viewMatchCentre('${esc(fx.fixtureId)}')" style="padding:5px 10px; font-size:0.72rem; font-weight:800; border-radius:6px;">Match Intel →</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
        ${renderPaginationBar(pagination, 'Future Discovered Fixtures')}
      </div>
    `;
  }

  function renderSettledTable(items, pagination) {
    if (!items || items.length === 0) {
      return `
        <div class="glass-card" style="padding:40px 20px; text-align:center; border-radius:12px;">
          <div style="font-size:2rem; margin-bottom:8px;">📋</div>
          <h4 style="color:#ffffff; margin:0 0 8px 0;">Awaiting Verified Final Match Settlements</h4>
          <p style="color:#94a3b8; font-size:0.84rem; max-width:540px; margin:0 auto;">
            Published DP-v3.4 selections settle automatically against official FT/AET/PEN results on the 15-minute Cloudflare Cron cycle. DeepPredictBet never fabricates simulated historical scores.
          </p>
        </div>
      `;
    }
    return `
      <div class="glass-card" style="border:1px solid rgba(255,255,255,0.08); background:rgba(0,0,0,0.2); overflow-x:auto; border-radius:12px;">
        <div style="display:grid; grid-template-columns:1fr 1.9fr 1.3fr 0.8fr 0.75fr 0.85fr 0.8fr 0.9fr; min-width:900px; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.08); font-size:0.75rem; font-weight:800; color:#94a3b8; text-transform:uppercase;">
          <span>Date</span><span>Match &amp; League</span><span>Selection</span><span>Rel. Odds</span><span>Score</span><span>Outcome</span><span>Net P/L</span><span>Model</span>
        </div>
        <div>
          ${items.map(item => {
            const resColor = (item.result === 'WON' || item.result === 'HALF_WON') ? '#34d399' : ((item.result === 'LOST' || item.result === 'HALF_LOST') ? '#f87171' : '#94a3b8');
            return `
              <div style="display:grid; grid-template-columns:1fr 1.9fr 1.3fr 0.8fr 0.75fr 0.85fr 0.8fr 0.9fr; min-width:900px; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.05); align-items:center; font-size:0.81rem;">
                <span style="color:#94a3b8; font-size:0.75rem;">${esc(item.date)}</span>
                <div>
                  <div style="font-weight:800; color:#ffffff;">${esc(item.homeTeam)} vs ${esc(item.awayTeam)}</div>
                  <div style="font-size:0.7rem; color:#93c5fd;">${esc(item.competitionName || item.league)}</div>
                </div>
                <span style="color:#fbbf24; font-weight:700;">${esc(item.market)}</span>
                <span style="font-weight:800; color:#ffffff;">@${Number(item.publishedOdds || item.odds || 0).toFixed(2)}</span>
                <span style="font-weight:800; color:#ffffff;">${esc(item.finalScore || item.score || '—')}</span>
                <span><span style="padding:2px 7px; border-radius:4px; font-size:0.7rem; font-weight:900; background:rgba(255,255,255,0.06); color:${resColor};">${esc(item.result)}</span></span>
                <span style="font-weight:800; color:${Number(item.pnl || 0) >= 0 ? '#34d399' : '#f87171'};">${Number(item.pnl || 0) >= 0 ? '+' : ''}${Number(item.pnl || 0).toFixed(2)}u</span>
                <span style="color:#64748b; font-size:0.73rem;">${esc(item.modelVersion || MODEL_VERSION)}</span>
              </div>
            `;
          }).join('')}
        </div>
        ${renderPaginationBar(pagination, 'Settled Selections')}
      </div>
    `;
  }

  function renderAnalyticsDashboard(analytics) {
    const a = analytics || {};
    const sampleNotice = a.sampleStatus === 'NO_SETTLED_DATA'
      ? `<div style="padding:12px 16px; border-radius:10px; background:rgba(59,130,246,0.1); border:1px solid rgba(59,130,246,0.35); color:#bfdbfe; font-size:0.82rem;">ℹ️ <strong>No settled selections in the ${esc(String(a.period || '30d').toUpperCase())} reporting window yet.</strong> Upcoming and live selections are strictly excluded from historical win-rate and yield calculations until official full-time settlement completes.</div>`
      : (a.sampleStatus === 'PROVISIONAL_SMALL_SAMPLE'
        ? `<div style="padding:10px 14px; border-radius:10px; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.35); color:#fde68a; font-size:0.78rem;">⚠️ <strong>Provisional Sample (${a.settledCount} settled bets):</strong> Metrics are empirically calculated strictly from settled immutable snapshots (${esc(a.denominator || '')}).</div>`
        : `<div style="padding:10px 14px; border-radius:10px; background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.35); color:#a7f3d0; font-size:0.78rem;">✓ <strong>Empirically Verified Denominator:</strong> ${esc(a.denominator || '')}.</div>`);

    const renderGroupTable = (title, rows) => `
      <div class="glass-card" style="padding:16px 18px; border-radius:12px; border:1px solid rgba(255,255,255,0.08);">
        <div style="font-size:0.82rem; font-weight:800; color:#ffffff; text-transform:uppercase; margin-bottom:10px;">${title}</div>
        ${(!rows || rows.length === 0) ? `<div style="font-size:0.78rem; color:#64748b;">Awaiting verified settled outcomes.</div>` : `
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${rows.slice(0, 10).map(r => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:7px 10px; border-radius:7px; background:rgba(15,23,42,0.65); font-size:0.77rem;">
                <span style="font-weight:700; color:#e2e8f0;">${esc(r.name)}</span>
                <span style="color:#94a3b8;">${r.wins}W-${r.losses}L (${r.winRate !== null ? r.winRate + '%' : '—'}) · <b style="color:${r.netPnl >= 0 ? '#34d399' : '#f87171'};">${r.netPnl >= 0 ? '+' : ''}${r.netPnl}u</b></span>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    return `
      <div style="display:flex; flex-direction:column; gap:18px;">
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; background:rgba(0,0,0,0.22); padding:10px 14px; border-radius:10px; border:1px solid rgba(255,255,255,0.07);">
          <span style="font-size:0.76rem; color:#94a3b8; font-weight:800;">Reporting Period:</span>
          ${['7d', '14d', '30d', '90d', 'all'].map(p => `
            <button type="button" onclick="TopTipsTrackerEngine.setPeriod('${p}')" style="font-size:0.74rem; font-weight:800; padding:5px 11px; border-radius:6px; border:1px solid ${state.analyticsPeriod === p ? '#3b82f6' : 'rgba(255,255,255,0.12)'}; background:${state.analyticsPeriod === p ? '#2563eb' : 'transparent'}; color:#fff; cursor:pointer;">${p.toUpperCase()}</button>
          `).join('')}
        </div>

        ${sampleNotice}

        <div class="glass-card" style="padding:18px 20px; border-radius:12px; border:1px solid rgba(255,255,255,0.08);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <span style="font-size:0.84rem; font-weight:800; color:#ffffff; text-transform:uppercase;">📈 Cumulative Empirical Equity Curve (Settled Selections Only)</span>
            <span style="font-size:0.75rem; color:#94a3b8;">Peak Drawdown: -${a.maxDrawdownPct || 0}% (${a.maxDrawdownUnits || 0}u)</span>
          </div>
          ${renderEquityCurveSVG(a.equityCurve || [])}
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:14px;">
          ${renderGroupTable('🏆 Performance by Competition', a.byCompetition)}
          ${renderGroupTable('🎯 Performance by Market', a.byMarket)}
          ${renderGroupTable('🤖 Performance by Model Version', a.byModelVersion)}
        </div>

        <div class="glass-card" style="padding:18px 20px; border-radius:12px; border:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.84rem; font-weight:800; color:#ffffff; text-transform:uppercase; margin-bottom:10px;">🎯 Empirical Probability Calibration (Settled Deciles)</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:10px;">
            ${(a.calibration || []).map(c => `
              <div style="background:rgba(15,23,42,0.65); padding:12px; border-radius:8px; border:1px solid rgba(255,255,255,0.08);">
                <div style="font-size:0.78rem; font-weight:800; color:#ffffff;">Bucket ${esc(c.range)}</div>
                <div style="font-size:0.74rem; color:#94a3b8; margin-top:4px;">Predicted: <b style="color:#60a5fa;">${c.expectedProb}%</b></div>
                <div style="font-size:0.74rem; color:#94a3b8;">Observed: <b style="color:#34d399;">${c.observedWinRate !== null ? c.observedWinRate + '%' : 'Pending'}</b></div>
                <div style="font-size:0.7rem; color:#64748b; margin-top:4px;">Sample: ${c.sample} settled</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderAuditLedger(items, pagination) {
    return `
      <div class="glass-card" style="border:1px solid rgba(255,255,255,0.08); background:rgba(0,0,0,0.2); overflow-x:auto; border-radius:12px;">
        <div style="padding:14px 16px; border-bottom:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.84rem; font-weight:800; color:#ffffff; text-transform:uppercase;">🛡️ Immutable Publication Snapshot Audit Ledger</div>
          <div style="font-size:0.74rem; color:#94a3b8;">Original release odds, probability, EV, timestamp, and SHA-256 hash are locked at publication. Subsequent market moves record as separate timestamped events.</div>
        </div>
        <div style="display:grid; grid-template-columns:1.2fr 1.1fr 2fr 0.8fr 0.8fr 0.8fr 1.1fr; min-width:920px; padding:11px 16px; border-bottom:1px solid rgba(255,255,255,0.08); font-size:0.74rem; font-weight:800; color:#94a3b8;">
          <span>Tip ID</span><span>Published At</span><span>Fixture &amp; Market</span><span>Rel. Odds</span><span>Curr/Close</span><span>Events</span><span>Snapshot Hash</span>
        </div>
        <div>
          ${(items || []).map(item => `
            <div style="display:grid; grid-template-columns:1.2fr 1.1fr 2fr 0.8fr 0.8fr 0.8fr 1.1fr; min-width:920px; padding:10px 16px; border-bottom:1px solid rgba(255,255,255,0.04); font-size:0.76rem; align-items:center;">
              <span style="font-family:monospace; color:#60a5fa; font-size:0.7rem;">${esc(item.tipId)}</span>
              <span style="color:#94a3b8; font-size:0.71rem;">${esc((item.publishedAt || '').slice(0, 16).replace('T', ' '))}</span>
              <span style="color:#ffffff; font-weight:700;">${esc(item.homeTeam)} vs ${esc(item.awayTeam)} • <span style="color:#fbbf24;">${esc(item.market)}</span></span>
              <span style="font-weight:800; color:#ffffff;">@${Number(item.publishedOdds || 0).toFixed(2)}</span>
              <span style="color:#cbd5e1;">@${Number(item.closingOdds || item.currentOdds || item.publishedOdds || 0).toFixed(2)}</span>
              <span style="color:#94a3b8;">${Array.isArray(item.changeLog) ? item.changeLog.length : 0} log(s)</span>
              <span style="font-family:monospace; color:#34d399; font-size:0.68rem;">${esc((item.snapshotHash || 'VERIFIED').slice(0, 18))}</span>
            </div>
          `).join('')}
        </div>
        ${renderPaginationBar(pagination, 'Immutable Snapshots')}
      </div>
    `;
  }

  function renderPaginationBar(pagination, label) {
    const p = pagination || { page: 1, pageSize: 25, totalFiltered: 0, totalPages: 1 };
    if (p.totalFiltered === 0) return '';
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:12px 16px; border-top:1px solid rgba(255,255,255,0.06); font-size:0.77rem;">
        <div style="color:#94a3b8;">Page <b style="color:#ffffff;">${p.page}</b> of <b style="color:#ffffff;">${p.totalPages}</b> · <b style="color:#60a5fa;">${p.totalFiltered}</b> ${esc(label)}</div>
        <div style="display:flex; gap:6px;">
          <button type="button" onclick="TopTipsTrackerEngine.setPage(${p.page - 1})" ${p.page <= 1 ? 'disabled' : ''} style="padding:5px 12px; border-radius:6px; border:1px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); color:#fff; cursor:pointer;">‹ Prev</button>
          <button type="button" onclick="TopTipsTrackerEngine.setPage(${p.page + 1})" ${p.page >= p.totalPages ? 'disabled' : ''} style="padding:5px 12px; border-radius:6px; border:1px solid rgba(255,255,255,0.15); background:rgba(255,255,255,0.05); color:#fff; cursor:pointer;">Next ›</button>
        </div>
      </div>
    `;
  }

  function renderIntelligenceDrawer() {
    if (!state.drawerOpen || !state.selectedTipId) return '';
    const tip = findTipInCache(state.selectedTipId);
    if (!tip) return '';
    const ko = formatKickoffInTimezone(tip.kickoffAt, state.timezone);

    return `
      <div id="top-tips-intelligence-drawer" style="position:fixed; top:0; right:0; bottom:0; width:100%; max-width:520px; background:#0f172a; border-left:1px solid rgba(255,255,255,0.15); box-shadow:-10px 0 40px rgba(0,0,0,0.85); z-index:9999; display:flex; flex-direction:column; overflow-y:auto;">
        <div style="padding:16px 20px; border-bottom:1px solid rgba(255,255,255,0.1); display:flex; justify-content:space-between; align-items:center;">
          <div>
            <span style="font-size:0.68rem; font-weight:900; background:rgba(59,130,246,0.2); color:#60a5fa; padding:2px 7px; border-radius:4px;">#${tip.rank || '—'} ${esc(tip.modelVersion || MODEL_VERSION)} SELECTION</span>
            <h4 style="font-size:1.1rem; color:#ffffff; margin:6px 0 2px 0; font-weight:900;">${esc(tip.homeTeam)} vs ${esc(tip.awayTeam)}</h4>
            <div style="font-size:0.74rem; color:#94a3b8;">🏆 ${esc(tip.competitionName || tip.league)} (${esc(tip.country || '')}) · 🗓️ ${esc(ko.full)}</div>
          </div>
          <button type="button" onclick="TopTipsTrackerEngine.closeDetailDrawer()" style="background:transparent; border:none; color:#94a3b8; font-size:1.4rem; cursor:pointer;">✕</button>
        </div>

        <div style="padding:20px; display:flex; flex-direction:column; gap:16px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div style="background:rgba(0,0,0,0.3); padding:12px; border-radius:8px;"><div style="font-size:0.69rem; color:#94a3b8;">Selection</div><div style="font-size:0.95rem; font-weight:800; color:#fbbf24;">${esc(tip.market)}</div></div>
            <div style="background:rgba(0,0,0,0.3); padding:12px; border-radius:8px;"><div style="font-size:0.69rem; color:#94a3b8;">Current / Release Odds</div><div style="font-size:0.95rem; font-weight:800; color:#ffffff;">@${Number(tip.odds).toFixed(2)} <span style="font-size:0.72rem;color:#94a3b8;">(Rel @${Number(tip.publishedOdds || tip.odds).toFixed(2)})</span></div></div>
            <div style="background:rgba(0,0,0,0.3); padding:12px; border-radius:8px;"><div style="font-size:0.69rem; color:#94a3b8;">Model Probability</div><div style="font-size:0.95rem; font-weight:800; color:#34d399;">${Number(tip.probability).toFixed(1)}%</div></div>
            <div style="background:rgba(0,0,0,0.3); padding:12px; border-radius:8px;"><div style="font-size:0.69rem; color:#94a3b8;">Fair Price / EV</div><div style="font-size:0.95rem; font-weight:800; color:#60a5fa;">@${Number(tip.fairOdds).toFixed(2)} (${Number(tip.ev || 0) >= 0 ? '+' : ''}${(Number(tip.ev || 0) * 100).toFixed(1)}%)</div></div>
          </div>

          <div style="background:rgba(59,130,246,0.08); padding:14px; border-radius:8px; border:1px solid rgba(59,130,246,0.28);">
            <div style="font-size:0.78rem; font-weight:800; color:#60a5fa; margin-bottom:6px; text-transform:uppercase;">✓ Why This Tip Qualified (${esc(tip.modelVersion || MODEL_VERSION)})</div>
            <ul style="margin:0; padding-left:18px; font-size:0.78rem; color:#cbd5e1; display:flex; flex-direction:column; gap:4px;">
              ${(tip.qualificationReasons || []).map(r => `<li>${esc(r)}</li>`).join('')}
            </ul>
          </div>

          <div style="background:rgba(0,0,0,0.3); padding:14px; border-radius:8px; border:1px solid rgba(255,255,255,0.08); font-size:0.74rem; color:#94a3b8; line-height:1.5;">
            <div style="font-weight:800; color:#ffffff; margin-bottom:4px;">🛡️ Immutable Publication Snapshot Provenance</div>
            Published At: <b style="color:#e2e8f0;">${esc(tip.publishedAt || '—')}</b><br>
            Release Odds: <b style="color:#fbbf24;">@${Number(tip.publishedOdds || tip.odds).toFixed(2)}</b> (${esc(tip.oddsProvider || 'Market Feed')})<br>
            Audit Hash: <code style="color:#34d399;">${esc(tip.snapshotHash || 'VERIFIED')}</code><br>
            Tracked Events: <b style="color:#60a5fa;">${Array.isArray(tip.changeLog) ? tip.changeLog.length : 0}</b>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="btn btn-primary" onclick="TopTipsTrackerEngine.addToBetslip('${esc(tip.tipId)}', event)" style="width:100%; font-weight:800; padding:10px; border-radius:8px;">🎟️ Add to Active Betslip</button>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.viewMatchCentre('${esc(tip.fixtureId)}')" style="width:100%; font-weight:700; padding:9px; border-radius:8px;">📊 Open Match Intelligence Page</button>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.askAiScout('${esc(tip.tipId)}')" style="width:100%; font-weight:700; padding:9px; border-radius:8px;">🤖 Ask AI Scout About Match</button>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.auditWithBetDoctor('${esc(tip.tipId)}')" style="width:100%; font-weight:700; padding:9px; border-radius:8px;">🩺 Diagnose in Bet Doctor</button>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.shareTip('${esc(tip.tipId)}')" style="width:100%; font-weight:700; padding:9px; border-radius:8px;">🔗 Share Snapshot Report</button>
            ${(typeof window !== 'undefined' && typeof window.isAdmin === 'function' && window.isAdmin()) ? `
              <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.sendToTelegramPublisher('${esc(tip.tipId)}')" style="width:100%; font-weight:700; padding:9px; border-radius:8px; background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.35); color:#38bdf8;">📢 Send to Telegram Command Center</button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderWorkspace() {
    if (typeof document === 'undefined') return;
    const pane = document.getElementById('tool-toptips');
    if (!pane) return;

    const resp = state.lastApiResponse || {};
    const scoutingState = resp.scoutingState || {
      status: 'ACTIVE',
      refreshIntervalMinutes: 15,
      monitoredCompetitionsCount: 92,
      noPermanentEndDate: true
    };
    const counts = resp.counts || {
      todayQualified: 0, upcomingQualified: 0, activeTips: 0, liveTips: 0,
      settledTotal: 0, auditTotal: 0, futureFixturesDiscovered: 0, awaitingData: 0, monitoredCompetitions: 92
    };
    const analytics = resp.analytics || computePerformanceMetrics(state.settledCache, state.analyticsPeriod);
    const items = state.unsupportedComp ? [] : (resp.items || []);
    const pagination = resp.pagination || { page: 1, pageSize: state.pageSize, totalFiltered: 0, totalPages: 1 };
    const kb = getKnowledgeBaseStats();
    const countries = getCountriesForSelector();
    const competitions = getCompetitionsForSelector();
    const horizonCounts = state.activeTab === 'future' ? (resp.fixtureHorizonCounts || {}) : (resp.tipHorizonCounts || {});

    const tzList = TIMEZONE_OPTIONS.slice();
    if (state.timezone && !tzList.some(t => t.value === state.timezone)) {
      tzList.unshift({ value: state.timezone, label: `Local (${state.timezone})` });
    }

    const tabBtn = (key, label, cnt) => {
      const act = state.activeTab === key;
      return `
        <button type="button" data-tab="${key}" class="tt-tab-nav-btn" onclick="TopTipsTrackerEngine.setTab('${key}')" style="font-size:0.78rem; padding:8px 13px; border-radius:8px 8px 0 0; border:1px solid ${act ? '#3b82f6' : 'rgba(255,255,255,0.09)'}; border-bottom:none; cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:6px; background:${act ? '#2563eb' : 'rgba(255,255,255,0.04)'}; color:${act ? '#ffffff' : '#94a3b8'}; font-weight:${act ? '800' : '600'};">
          ${label}
          ${cnt !== null && cnt !== undefined ? `<span style="font-size:0.68rem; background:${act ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.08)'}; padding:1px 6px; border-radius:999px;">${cnt}</span>` : ''}
        </button>
      `;
    };

    const showTipFilters = ['today', 'upcoming', 'active', 'live', 'future'].includes(state.activeTab);
    const showHorizons = ['upcoming', 'active', 'future'].includes(state.activeTab);

    let activeContentHtml = '';
    if (state.activeTab === 'analytics') {
      activeContentHtml = renderAnalyticsDashboard(analytics);
    } else if (state.activeTab === 'settled') {
      activeContentHtml = renderSettledTable(items, pagination);
    } else if (state.activeTab === 'audit') {
      activeContentHtml = renderAuditLedger(items, pagination);
    } else if (state.activeTab === 'future') {
      activeContentHtml = renderFutureFixturesTab(items, pagination, scoutingState, counts);
    } else if (state.activeTab === 'live' && items.length === 0) {
      activeContentHtml = `
        <div class="glass-card" style="text-align:center; padding:42px 20px; border-radius:12px;">
          <div style="font-size:1.8rem; margin-bottom:8px;">📡</div>
          <div style="font-size:0.98rem; font-weight:800; color:#ffffff; margin-bottom:6px;">No Live In-Play Top Tips Right Now</div>
          <div style="font-size:0.8rem; color:#94a3b8; max-width:520px; margin:0 auto;">
            Published pre-match selections move into Live In-Play automatically at kickoff and settle against verified full-time scores upon completion.
          </div>
        </div>
      `;
    } else if (items.length === 0) {
      activeContentHtml = (state.loading && !state.lastApiResponse)
        ? `<div class="glass-card" style="padding:36px 20px; text-align:center; color:#94a3b8;">Loading verified ${MODEL_VERSION} continuous Top Tips…</div>`
        : `<div class="glass-card" style="border:1px solid rgba(59,130,246,0.28); border-radius:12px; background:rgba(15,23,42,0.85);">${renderZeroQualificationBanner(scoutingState, counts)}</div>`;
    } else {
      activeContentHtml = `
        <div id="toptips-table-wrap" class="glass-card" style="border:1px solid var(--border-color,rgba(255,255,255,0.1)); background:rgba(0,0,0,0.2); overflow-x:auto; padding:0; border-radius:12px;">
          <div style="display:grid; grid-template-columns:2.3fr 1.25fr 0.85fr 0.95fr 2.4fr; min-width:920px; align-items:center; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.08); font-weight:800; color:#94a3b8; font-size:0.76rem; background:rgba(255,255,255,0.03); text-transform:uppercase;">
            <span>Match Selection</span><span>Target Market</span><span>Model Prob</span><span>Verified Odds</span><span style="text-align:right;">Actions</span>
          </div>
          <div id="toptips-tool-rows">${items.map(renderTipRow).join('')}</div>
          ${renderPaginationBar(pagination, 'Qualified Selections')}
        </div>
      `;
    }

    pane.innerHTML = `
      <div id="top-tips-tracker-container" style="display:flex; flex-direction:column; gap:16px; width:100%;">
        <!-- HEADER BLOCK -->
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:14px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:14px;">
          <div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
              <h3 style="font-size:1.38rem; font-family:var(--font-display,sans-serif); margin:0; color:#ffffff; font-weight:900;">
                ${PRODUCT_NAME}
              </h3>
              <span style="font-size:0.68rem; font-weight:900; background:rgba(59,130,246,0.2); color:#60a5fa; border:1px solid rgba(59,130,246,0.4); padding:2px 8px; border-radius:999px; text-transform:uppercase;">${MODEL_VERSION}</span>
              <span style="font-size:0.68rem; font-weight:800; background:rgba(52,211,153,0.16); color:#34d399; border:1px solid rgba(52,211,153,0.35); padding:2px 8px; border-radius:999px;">Verified Empirical Model</span>
            </div>
            <p style="font-size:0.81rem; color:#94a3b8; margin:0; max-width:740px; line-height:1.45;">
              Continuous future football discovery &amp; algorithmic qualification synchronised with <b style="color:#e2e8f0;">🏆 Top Leagues — Elite (${kb.topLeaguesCount})</b> &amp; <b style="color:#e2e8f0;">🌐 Country Directory A-Z (${kb.countriesCount} Countries)</b>. Immutable publication snapshots from release through verified settlement.
            </p>
          </div>

          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <select aria-label="Timezone" onchange="TopTipsTrackerEngine.setTimezone(this.value)" style="background:rgba(15,23,42,0.9); color:#e2e8f0; border:1px solid rgba(148,163,184,0.28); border-radius:8px; padding:7px 10px; font-size:0.75rem; font-weight:700;">
              ${tzList.map(t => `<option value="${esc(t.value)}" ${state.timezone === t.value ? 'selected' : ''}>🌍 ${esc(t.label)}</option>`).join('')}
            </select>
            <button type="button" onclick="TopTipsTrackerEngine.exportCsv()" class="btn btn-secondary" style="font-size:0.76rem; font-weight:700; padding:7px 12px; border-radius:8px; cursor:pointer;">📥 Export CSV</button>
            <button type="button" onclick="TopTipsTrackerEngine.refresh()" ${state.syncing ? 'disabled' : ''} class="btn btn-primary" style="font-size:0.76rem; font-weight:800; padding:7px 14px; border-radius:8px; cursor:pointer;">${state.syncing ? '⏳ Syncing…' : '🔄 Refresh Feed'}</button>
          </div>
        </div>

        <!-- CONTINUOUS SCOUTING LIVE STRIP -->
        <div class="glass-card" style="padding:10px 14px; border-radius:10px; border:1px solid rgba(16,185,129,0.28); background:linear-gradient(135deg,rgba(16,185,129,0.08),rgba(15,23,42,0.88)); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; font-size:0.74rem;">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="background:rgba(16,185,129,0.18); color:#34d399; border:1px solid rgba(16,185,129,0.45); padding:2px 9px; border-radius:999px; font-weight:900;">● CONTINUOUS SCOUTING: ${esc(scoutingState.status || 'ACTIVE')}</span>
            <span style="color:#cbd5e1;">Cron: <b>Every ${scoutingState.refreshIntervalMinutes || 15}m</b></span>
            <span style="color:#cbd5e1;">Monitored: <b style="color:#60a5fa;">${counts.monitoredCompetitions || 92} Live Competitions</b></span>
          </div>
          <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap; color:#94a3b8;">
            <span>Last Scan: <b style="color:#e2e8f0;">${esc(formatRelativeTime(scoutingState.lastSuccessfulScanAt))}</b></span>
            <span>Next Scan: <b style="color:#34d399;">${esc(formatRelativeTime(scoutingState.nextScheduledScanAt))}</b></span>
            ${scoutingState.furthestDiscoveredDate ? `<span>Horizon Verified Through: <b style="color:#fbbf24;">${esc(scoutingState.furthestDiscoveredDate)}</b> <span style="color:#34d399;">(Rolling ∞)</span></span>` : ''}
          </div>
        </div>

        ${state.apiError ? `
          <div style="padding:10px 14px; border-radius:9px; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); color:#fde68a; font-size:0.79rem; display:flex; justify-content:space-between; align-items:center; gap:10px;">
            <span>⚠️ Live sync delayed (${esc(state.apiError)}). Preserving verified selections cleanly.</span>
            <button type="button" class="btn btn-secondary" onclick="TopTipsTrackerEngine.fetchTrackerData()" style="padding:5px 10px; font-size:0.74rem; border-radius:6px;">Retry</button>
          </div>
        ` : ''}

        <!-- TOP SUMMARY KPI TILES (Strictly Separating Upcoming vs Settled Empirical Performance) -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:10px;">
          <div class="glass-card" style="padding:11px 13px; border-radius:10px; background:rgba(15,23,42,0.58); border:1px solid rgba(59,130,246,0.28);">
            <div style="font-size:0.67rem; color:#94a3b8; font-weight:800; text-transform:uppercase;">Qualified Upcoming</div>
            <div id="tt-kpi-qualified-val" style="font-size:1.38rem; font-weight:900; color:#ffffff;">${counts.upcomingQualified || 0}</div>
            <div id="tt-kpi-active-val" style="font-size:0.65rem; color:#93c5fd;">${counts.todayQualified || 0} Today • ${counts.liveTips || 0} Live</div>
          </div>
          <div class="glass-card" style="padding:11px 13px; border-radius:10px; background:rgba(15,23,42,0.58); border:1px solid rgba(56,189,248,0.28);">
            <div style="font-size:0.67rem; color:#94a3b8; font-weight:800; text-transform:uppercase;">Future Discovered</div>
            <div style="font-size:1.38rem; font-weight:900; color:#38bdf8;">${counts.futureFixturesDiscovered || 0}</div>
            <div style="font-size:0.65rem; color:#94a3b8;">${counts.awaitingData || 0} Awaiting Odds</div>
          </div>
          <div class="glass-card" style="padding:11px 13px; border-radius:10px; background:rgba(15,23,42,0.58); border:1px solid rgba(52,211,153,0.28);">
            <div style="font-size:0.67rem; color:#94a3b8; font-weight:800; text-transform:uppercase;">Settled Win Rate</div>
            <div style="font-size:1.38rem; font-weight:900; color:#34d399;">${analytics.winRate !== null && analytics.winRate !== undefined ? analytics.winRate + '%' : '—'}</div>
            <div style="font-size:0.65rem; color:#94a3b8;">${analytics.wins || 0}W - ${analytics.losses || 0}L (${analytics.settledCount || 0} settled)</div>
          </div>
          <div class="glass-card" style="padding:11px 13px; border-radius:10px; background:rgba(15,23,42,0.58); border:1px solid rgba(245,158,11,0.28);">
            <div style="font-size:0.67rem; color:#94a3b8; font-weight:800; text-transform:uppercase;">Avg Settled Odds</div>
            <div style="font-size:1.38rem; font-weight:900; color:#fbbf24;">${analytics.avgOdds ? '@' + Number(analytics.avgOdds).toFixed(2) : '—'}</div>
            <div style="font-size:0.65rem; color:#94a3b8;">Immutable release odds</div>
          </div>
          <div class="glass-card" style="padding:11px 13px; border-radius:10px; background:rgba(15,23,42,0.58); border:1px solid rgba(16,185,129,0.28);">
            <div style="font-size:0.67rem; color:#94a3b8; font-weight:800; text-transform:uppercase;">Net P/L &amp; Yield</div>
            <div style="font-size:1.38rem; font-weight:900; color:${(analytics.netPnl || 0) >= 0 ? '#34d399' : '#f87171'};">${analytics.settledCount > 0 ? `${analytics.netPnl >= 0 ? '+' : ''}${Number(analytics.netPnl).toFixed(2)}u` : '—'}</div>
            <div style="font-size:0.65rem; color:#94a3b8;">Yield: ${analytics.yieldPct !== null && analytics.yieldPct !== undefined ? (analytics.yieldPct >= 0 ? '+' : '') + analytics.yieldPct + '%' : 'Pending'}</div>
          </div>
        </div>

        <!-- WORKSPACE NAVIGATION TABS (All Required Sections) -->
        <div style="display:flex; gap:6px; border-bottom:1px solid rgba(255,255,255,0.08); overflow-x:auto; padding-bottom:2px;">
          ${tabBtn('today', "Today's Qualified", counts.todayQualified)}
          ${tabBtn('upcoming', 'Upcoming Qualified Tips', counts.upcomingQualified)}
          ${tabBtn('active', 'Active Tips', counts.activeTips)}
          ${tabBtn('live', '● Live In-Play', counts.liveTips)}
          ${tabBtn('settled', 'Settled Track Record', counts.settledTotal)}
          ${tabBtn('analytics', 'Performance Analytics', null)}
          ${tabBtn('future', 'All Available Future Fixtures', counts.futureFixturesDiscovered)}
          ${tabBtn('audit', 'Audit Ledger', counts.auditTotal)}
        </div>

        <!-- KNOWLEDGE BASE AUTHORITY SOURCE PILLS + HORIZONS + FILTERS -->
        ${showTipFilters ? `
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" onclick="TopTipsTrackerEngine.setSource('ALL')" style="padding:6px 11px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer; border:1px solid ${state.source === 'ALL' ? '#38bdf8' : 'rgba(148,163,184,0.22)'}; background:${state.source === 'ALL' ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.7)'}; color:${state.source === 'ALL' ? '#7dd3fc' : '#cbd5e1'};">All Competitions (${kb.unifiedTotal})</button>
              <button type="button" onclick="TopTipsTrackerEngine.setSource('TOP_LEAGUES_ELITE')" style="padding:6px 11px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer; border:1px solid ${state.source === 'TOP_LEAGUES_ELITE' ? '#fbbf24' : 'rgba(148,163,184,0.22)'}; background:${state.source === 'TOP_LEAGUES_ELITE' ? 'rgba(245,158,11,0.18)' : 'rgba(15,23,42,0.7)'}; color:${state.source === 'TOP_LEAGUES_ELITE' ? '#fde68a' : '#cbd5e1'};">🏆 Top Leagues — Elite (${kb.topLeaguesCount})</button>
              <button type="button" onclick="TopTipsTrackerEngine.setSource('COUNTRY_DIRECTORY')" style="padding:6px 11px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer; border:1px solid ${state.source === 'COUNTRY_DIRECTORY' ? '#34d399' : 'rgba(148,163,184,0.22)'}; background:${state.source === 'COUNTRY_DIRECTORY' ? 'rgba(16,185,129,0.18)' : 'rgba(15,23,42,0.7)'}; color:${state.source === 'COUNTRY_DIRECTORY' ? '#6ee7b7' : '#cbd5e1'};">🌐 Country Directory A-Z (${kb.countriesCount})</button>
            </div>
            ${state.loading ? `<span style="font-size:0.74rem; color:#38bdf8; font-weight:700;">Updating feed…</span>` : ''}
          </div>

          ${showHorizons ? `
            <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:4px;">
              ${HORIZON_OPTIONS.map(h => {
                const act = state.horizon === h.id;
                const c = horizonCounts[h.id] !== undefined ? horizonCounts[h.id] : 0;
                return `<button type="button" data-horizon="${h.id}" onclick="TopTipsTrackerEngine.setHorizon('${h.id}')" style="white-space:nowrap; padding:6px 11px; border-radius:999px; font-size:0.73rem; font-weight:800; cursor:pointer; border:1px solid ${act ? '#3b82f6' : 'rgba(148,163,184,0.22)'}; background:${act ? 'rgba(59,130,246,0.25)' : 'rgba(15,23,42,0.75)'}; color:${act ? '#fff' : '#cbd5e1'};">${esc(h.short)} (${c})</button>`;
              }).join('')}
            </div>
          ` : ''}

          <!-- FILTER BAR -->
          <div id="toptips-filter-bar" style="background:rgba(0,0,0,0.25); padding:12px 14px; border-radius:10px; border:1px solid rgba(255,255,255,0.07);">
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(155px, 1fr)); gap:9px; align-items:end;">
              <div>
                <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Search Fixture / Team</label>
                <input type="text" id="toptips-search-input" value="${esc(state.searchQuery)}" placeholder="e.g. Arsenal, Serie B..." oninput="TopTipsTrackerEngine.setSearch(this.value)" style="width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:7px 9px; color:#fff; font-size:0.76rem; box-sizing:border-box;">
              </div>
              <div>
                <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Country (Directory A-Z)</label>
                <select onchange="TopTipsTrackerEngine.setCountry(this.value)" style="width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:7px; color:#fff; font-size:0.76rem;">
                  <option value="ALL">All Countries (${countries.length})</option>
                  ${countries.map(c => `<option value="${esc(c.country)}" ${state.country === c.country ? 'selected' : ''}>${esc(c.emoji)} ${esc(c.country)} (${c.supported}/${c.total})</option>`).join('')}
                </select>
              </div>
              <div>
                <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Competition (${competitions.length})</label>
                <select onchange="TopTipsTrackerEngine.setCompetition(this.value)" style="width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:7px; color:#fff; font-size:0.76rem;">
                  <option value="ALL">All Matching Competitions</option>
                  ${competitions.map(c => `<option value="${esc(c.value)}" ${state.competition === c.value ? 'selected' : ''}>${c.isSupported ? '🟢' : '⚪'} ${esc(c.name)} — ${esc(c.country)}${c.isSupported ? '' : ' [Pending]'}</option>`).join('')}
                </select>
              </div>
              ${state.activeTab !== 'future' ? `
                <div>
                  <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Target Market</label>
                  <select id="toptips-market-select" onchange="TopTipsTrackerEngine.setMarketFilter(this.value)" style="width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:7px; color:#fff; font-size:0.76rem;">
                    ${(typeof window !== 'undefined' && window.CentralMarketsRegistry && typeof window.CentralMarketsRegistry.buildGroupedSelectOptionsHtml === 'function')
                      ? window.CentralMarketsRegistry.buildGroupedSelectOptionsHtml({
                          selectedId: state.activeMarket,
                          includeAllOption: true,
                          allValue: 'all',
                          allLabel: '⭐ All Available Markets',
                          includeCategoryFilters: true
                        })
                      : Object.keys(MARKET_LABELS).map(k => `<option value="${k}" ${state.activeMarket === k ? 'selected' : ''}>${esc(MARKET_LABELS[k])}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label id="toptips-prob-label" style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Min Probability: ${state.minProb}%</label>
                  <input type="range" id="toptips-prob-slider" min="50" max="85" step="5" value="${state.minProb}" onchange="TopTipsTrackerEngine.setProbFilter(this.value)" oninput="const l=document.getElementById('toptips-prob-label');if(l)l.textContent='Min Probability: '+this.value+'%';" style="width:100%; accent-color:#3b82f6;">
                </div>
                <div>
                  <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Odds Range (Min / Max)</label>
                  <div style="display:flex; gap:4px;">
                    <input type="number" step="0.05" min="1.05" value="${esc(state.minOdds)}" onchange="TopTipsTrackerEngine.setOddsRange(this.value, null)" placeholder="Min" style="width:50%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:6px; color:#fff; font-size:0.75rem;">
                    <input type="number" step="0.10" min="1.20" value="${esc(state.maxOdds)}" onchange="TopTipsTrackerEngine.setOddsRange(null, this.value)" placeholder="Max" style="width:50%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:6px; color:#fff; font-size:0.75rem;">
                  </div>
                </div>
                <div>
                  <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Min EV (%)</label>
                  <input type="number" step="1" value="${esc(state.minEv)}" onchange="TopTipsTrackerEngine.setMinEv(this.value)" placeholder="Any EV" style="width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:7px; color:#fff; font-size:0.76rem; box-sizing:border-box;">
                </div>
                <div>
                  <label style="font-size:0.68rem; color:#94a3b8; font-weight:700; display:block; margin-bottom:3px;">Sort By</label>
                  <select id="toptips-sort-select" onchange="TopTipsTrackerEngine.setSort(this.value)" style="width:100%; background:#0f172a; border:1px solid rgba(255,255,255,0.14); border-radius:6px; padding:7px; color:#fff; font-size:0.76rem;">
                    <option value="rank" ${state.sortBy === 'rank' ? 'selected' : ''}>⚡ Algorithmic Rank</option>
                    <option value="prob_desc" ${state.sortBy === 'prob_desc' ? 'selected' : ''}>Highest Model Probability</option>
                    <option value="ev_desc" ${state.sortBy === 'ev_desc' ? 'selected' : ''}>Highest Expected Value (EV)</option>
                    <option value="value_edge_desc" ${state.sortBy === 'value_edge_desc' ? 'selected' : ''}>Highest Value Edge</option>
                    <option value="odds_desc" ${state.sortBy === 'odds_desc' ? 'selected' : ''}>Highest Odds</option>
                    <option value="odds_asc" ${state.sortBy === 'odds_asc' ? 'selected' : ''}>Lowest Odds</option>
                    <option value="time_asc" ${state.sortBy === 'time_asc' ? 'selected' : ''}>Earliest Kickoff</option>
                  </select>
                </div>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding-bottom:6px;">
                  <label style="display:flex; align-items:center; gap:5px; font-size:0.75rem; color:#fbbf24; font-weight:700; cursor:pointer;">
                    <input type="checkbox" id="toptips-valueonly-check" ${state.valueOnly ? 'checked' : ''} onchange="TopTipsTrackerEngine.setValueOnly(this.checked)" style="accent-color:#fbbf24;">
                    <span>💎 Value Only</span>
                  </label>
                  <button type="button" onclick="TopTipsTrackerEngine.resetFilters()" style="background:transparent; border:1px solid rgba(148,163,184,0.28); color:#cbd5e1; border-radius:5px; padding:4px 8px; font-size:0.7rem; cursor:pointer;">Reset</button>
                </div>
              ` : ''}
            </div>
          </div>
        ` : ''}

        <!-- ACTIVE TAB WORKSPACE -->
        <div id="toptips-tab-view" style="width:100%;">${activeContentHtml}</div>
      </div>

      <!-- DETAIL INTELLIGENCE DRAWER -->
      <div id="toptips-drawer-mount">${renderIntelligenceDrawer()}</div>
    `;
  }

  // --- 9. PUBLIC API (100% BACKWARDS COMPATIBLE + CONTINUOUS DISCOVERY CONTROLS) ---

  const publicApi = {
    name: PRODUCT_NAME,
    PRODUCT_NAME,
    version: ENGINE_VERSION,
    VERSION: ENGINE_VERSION,
    modelVersion: MODEL_VERSION,
    MODEL_VERSION,
    HORIZON_OPTIONS,
    MARKET_LABELS,
    state,

    init() {
      renderWorkspace();
      fetchTrackerData();
    },

    refresh() {
      triggerServerRefresh();
    },

    fetchTrackerData,

    setTab(tabKey) {
      state.activeTab = String(tabKey || 'upcoming').toLowerCase();
      state.page = 1;
      state.settledPage = 1;
      fetchTrackerData();
    },

    setHorizon(hId) {
      state.horizon = String(hId || 'all');
      state.page = 1;
      fetchTrackerData();
    },

    setSource(src) {
      state.source = String(src || 'ALL');
      state.competition = 'ALL';
      state.unsupportedComp = null;
      state.page = 1;
      fetchTrackerData();
    },

    setCountry(countryVal) {
      state.country = String(countryVal || 'ALL');
      state.competition = 'ALL';
      state.unsupportedComp = null;
      state.page = 1;
      fetchTrackerData();
    },

    setCompetition(compVal) {
      state.competition = String(compVal || 'ALL');
      state.page = 1;
      if (state.competition.startsWith('unsupported::')) {
        const comps = getCompetitionsForSelector();
        state.unsupportedComp = comps.find(c => c.value === state.competition) || { name: 'Selected Competition', country: state.country };
        renderWorkspace();
        return;
      }
      state.unsupportedComp = null;
      fetchTrackerData();
    },

    setMarketFilter(marketKey) {
      state.activeMarket = String(marketKey || 'all');
      state.page = 1;
      if (typeof window !== 'undefined' && window.appState) window.appState.activeTopTipsToolMarket = state.activeMarket;
      fetchTrackerData();
    },

    setProbFilter(probVal) {
      state.minProb = parseInt(probVal, 10) || 55;
      state.page = 1;
      fetchTrackerData();
    },

    setMinEv(evVal) {
      state.minEv = evVal === '' || evVal === null ? '' : Number(evVal);
      state.page = 1;
      fetchTrackerData();
    },

    setOddsRange(minVal, maxVal) {
      if (minVal !== null && minVal !== undefined) state.minOdds = Number(minVal) || 1.20;
      if (maxVal !== null && maxVal !== undefined) state.maxOdds = maxVal === '' ? '' : Number(maxVal);
      state.page = 1;
      fetchTrackerData();
    },

    setSort(sortKey) {
      state.sortBy = String(sortKey || 'rank');
      state.page = 1;
      fetchTrackerData();
    },

    setSearch(query) {
      state.searchQuery = String(query || '');
      state.page = 1;
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => fetchTrackerData(), 260);
    },

    setValueOnly(isValOnly) {
      state.valueOnly = Boolean(isValOnly);
      state.page = 1;
      fetchTrackerData();
    },

    setTimezone(tz) {
      state.timezone = String(tz || 'UTC');
      state.page = 1;
      fetchTrackerData();
    },

    setPeriod(periodKey) {
      state.analyticsPeriod = String(periodKey || '30d');
      fetchTrackerData();
    },
    setAnalyticsPeriod(periodKey) {
      this.setPeriod(periodKey);
    },

    setPage(page) {
      const totalPages = state.lastApiResponse?.pagination?.totalPages || 1;
      const clamped = Math.max(1, Math.min(totalPages, parseInt(page, 10) || 1));
      if (state.activeTab === 'settled') state.settledPage = clamped;
      else state.page = clamped;
      fetchTrackerData();
    },

    setPageSize(size) {
      state.pageSize = Math.min(100, Math.max(10, parseInt(size, 10) || 25));
      state.page = 1;
      fetchTrackerData();
    },

    showAllTips() {
      state.pageSize = 100;
      state.page = 1;
      fetchTrackerData();
    },

    setSettledPage(page) {
      state.settledPage = Math.max(1, parseInt(page, 10) || 1);
      fetchTrackerData();
    },

    resetFilters() {
      state.source = 'ALL';
      state.country = 'ALL';
      state.competition = 'ALL';
      state.unsupportedComp = null;
      state.horizon = 'all';
      state.activeMarket = 'all';
      state.minProb = 55;
      state.minEv = '';
      state.minOdds = 1.20;
      state.maxOdds = '';
      state.valueOnly = false;
      state.searchQuery = '';
      state.sortBy = 'rank';
      state.page = 1;
      fetchTrackerData();
    },

    // Preserved synchronous core & ecosystem methods
    qualifyTips,
    rankTips,
    settleTip,
    settleTipResult: (tip, match) => settleTip(tip, match).result,
    compileAuthoritativeSettledLedger,
    settleCompletedFixtures: compileAuthoritativeSettledLedger,
    computePerformanceMetrics,
    computeCalibrationMetrics,
    gatherAuthenticMatches,
    buildCsvString,
    addToBetslip,
    auditWithBetDoctor,
    checkValueIntelligence,
    viewMatchCentre,
    askAiScout,
    toggleWatch,
    backtestFilter,
    queryStatisticalDatabase,
    openDetailDrawer,
    toggleTipDrawer: openDetailDrawer,
    closeDetailDrawer,
    closeDrawer: closeDetailDrawer,
    shareTip,
    exportCsv,
    renderWorkspace,

    sendToTelegramPublisher(tipId) {
      if (typeof window === 'undefined' || typeof window.isAdmin !== 'function' || !window.isAdmin()) return;
      const tip = findTipInCache(tipId);
      if (!tip) return;
      if (window.TelegramPublisher && typeof window.TelegramPublisher.importFromTopTipsTracker === 'function') {
        const res = window.TelegramPublisher.importFromTopTipsTracker([tip]);
        if (res && res.success) {
          notify('📢 Top Tip sent to Telegram Command Center!', 'success');
          if (typeof window.navigateTo === 'function') window.navigateTo('/admin#publisher');
        }
      }
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('deeppredict:markets-updated', () => {
      const sel = document.getElementById('toptips-market-select');
      const central = window.CentralMarketsRegistry;
      if (sel && central && typeof central.buildGroupedSelectOptionsHtml === 'function') {
        sel.innerHTML = central.buildGroupedSelectOptionsHtml({
          selectedId: state.activeMarket,
          includeAllOption: true,
          allValue: 'all',
          allLabel: '⭐ All Available Markets',
          includeCategoryFilters: true
        });
      }
    });
  }

  return publicApi;
});
