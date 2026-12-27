/**
 * DeepPredictBet — Automated Football Results Centre & Results Graphics Generator Engine
 *
 * Modular architecture extending DeepPredictBet without duplicating existing services:
 * 1. Results Data Verification Engine (strict FT/AET/PEN validation, duplicate & revision checks)
 * 2. Cached Multi-Competition Results Data Service (reuses /api/fixtures?date=YYYY-MM-DD + leagueNormalizer + TeamIdentityService)
 * 3. Public-Facing FOOTBALL RESULTS CENTRE UI (Today, Yesterday, Historical Date, Competition Filters, Timezone, Match Links + RESULTS OF OUR PREDICTIONS transparency section)
 * 4. Deterministic Branded RESULTS GRAPHICS GENERATOR (7 templates x 4 export dimensions, DeepPredictBet visual identity, vector SVG + CORS-safe Canvas PNG export)
 * 5. Automated Caption Generator (strictly reflects graphic contents, editable, includes deeppredictbet.com/results)
 * 6. Admin RESULTS GRAPHICS STUDIO (date/competition/match controls, non-mutating reordering, preview, PNG/SVG download, Manual/Scheduled/Auto publishing with Global Emergency Stop & Retry logs)
 */

(function (root) {
  'use strict';

  // ==========================================================================
  // 1. COMPETITION METADATA, BRAND PALETTES & FORMAT DEFINITIONS
  // ==========================================================================

  const COMPLETED_STATUSES = ['FT', 'AET', 'PEN'];

  const STATUS_META = {
    FT:   { code: 'FT',   label: 'Full Time',   badge: 'FT',        completed: true,  tone: 'completed' },
    AET:  { code: 'AET',  label: 'After Extra Time', badge: 'AET',  completed: true,  tone: 'completed' },
    PEN:  { code: 'PEN',  label: 'After Penalties',  badge: 'PEN',  completed: true,  tone: 'completed' },
    NS:   { code: 'NS',   label: 'Scheduled',   badge: 'SCHEDULED', completed: false, tone: 'scheduled' },
    TBD:  { code: 'TBD',  label: 'Time TBC',    badge: 'TBD',       completed: false, tone: 'scheduled' },
    '1H': { code: '1H',   label: '1st Half (Live)', badge: 'LIVE 1H', completed: false, tone: 'live' },
    HT:   { code: 'HT',   label: 'Half Time',   badge: 'HT',        completed: false, tone: 'live' },
    '2H': { code: '2H',   label: '2nd Half (Live)', badge: 'LIVE 2H', completed: false, tone: 'live' },
    ET:   { code: 'ET',   label: 'Extra Time (Live)', badge: 'LIVE ET', completed: false, tone: 'live' },
    BT:   { code: 'BT',   label: 'Break Time',  badge: 'LIVE BT',   completed: false, tone: 'live' },
    P:    { code: 'P',    label: 'Penalties (Live)', badge: 'LIVE PEN', completed: false, tone: 'live' },
    LIVE: { code: 'LIVE', label: 'In-Play',     badge: 'LIVE',      completed: false, tone: 'live' },
    PST:  { code: 'PST',  label: 'Postponed',   badge: 'POSTPONED', completed: false, tone: 'unusual' },
    ABD:  { code: 'ABD',  label: 'Abandoned',   badge: 'ABANDONED', completed: false, tone: 'unusual' },
    SUSP: { code: 'SUSP', label: 'Suspended',   badge: 'SUSPENDED', completed: false, tone: 'unusual' },
    CANC: { code: 'CANC', label: 'Cancelled',   badge: 'CANCELLED', completed: false, tone: 'unusual' },
    INT:  { code: 'INT',  label: 'Interrupted', badge: 'INTERRUPTED', completed: false, tone: 'unusual' },
    WO:   { code: 'WO',   label: 'Walkover',    badge: 'WALKOVER',  completed: false, tone: 'unusual' },
    AWD:  { code: 'AWD',  label: 'Awarded',     badge: 'AWARDED',   completed: false, tone: 'unusual' }
  };

  // Authoritative Competition Catalog (visual accents + official API-Sports IDs)
  const SUPPORTED_COMPETITIONS = [
    { id: 39,  key: 'premier-league',      name: 'Premier League',          country: 'England',     flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', accent: '#6366f1', accentEnd: '#3730a3', priority: 1 },
    { id: 140, key: 'la-liga',             name: 'LaLiga',                  country: 'Spain',       flag: '🇪🇸', accent: '#f97316', accentEnd: '#b91c1c', priority: 2 },
    { id: 135, key: 'serie-a',             name: 'Serie A',                 country: 'Italy',       flag: '🇮🇹', accent: '#0ea5e9', accentEnd: '#1d4ed8', priority: 3 },
    { id: 78,  key: 'bundesliga',          name: 'Bundesliga',              country: 'Germany',     flag: '🇩🇪', accent: '#ef4444', accentEnd: '#991b1b', priority: 4 },
    { id: 61,  key: 'ligue-1',             name: 'Ligue 1',                 country: 'France',      flag: '🇫🇷', accent: '#10b981', accentEnd: '#047857', priority: 5 },
    { id: 2,   key: 'uefa-champions-league', name: 'UEFA Champions League', country: 'Europe',      flag: '🇪🇺', accent: '#2563eb', accentEnd: '#1e3a8a', priority: 6 },
    { id: 3,   key: 'uefa-europa-league',  name: 'UEFA Europa League',      country: 'Europe',      flag: '🇪🇺', accent: '#f59e0b', accentEnd: '#c2410c', priority: 7 },
    { id: 848, key: 'uefa-conference-league', name: 'UEFA Conference League', country: 'Europe',    flag: '🇪🇺', accent: '#10b981', accentEnd: '#065f46', priority: 8 },
    { id: 40,  key: 'english-championship', name: 'English Championship',   country: 'England',     flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', accent: '#3b82f6', accentEnd: '#1e40af', priority: 9 },
    { id: 307, key: 'saudi-pro-league',    name: 'Saudi Pro League',        country: 'Saudi Arabia', flag: '🇸🇦', accent: '#059669', accentEnd: '#064e3b', priority: 10 },
    { id: 94,  key: 'primeira-liga',       name: 'Portuguese Primeira Liga', country: 'Portugal',   flag: '🇵🇹', accent: '#16a34a', accentEnd: '#14532d', priority: 11 },
    { id: 88,  key: 'eredivisie',          name: 'Eredivisie',              country: 'Netherlands', flag: '🇳🇱', accent: '#ea580c', accentEnd: '#9a3412', priority: 12 },
    { id: 203, key: 'turkish-super-lig',   name: 'Turkish Süper Lig',       country: 'Turkey',      flag: '🇹🇷', accent: '#dc2626', accentEnd: '#7f1d1d', priority: 13 },
    { id: 12,  key: 'caf-champions-league', name: 'CAF Champions League',   country: 'Africa',      flag: '🌍', accent: '#15803d', accentEnd: '#ca8a04', priority: 14 },
    { id: 20,  key: 'caf-confederation-cup', name: 'CAF Confederation Cup', country: 'Africa',      flag: '🌍', accent: '#0d9488', accentEnd: '#115e59', priority: 15 },
    { id: 6,   key: 'afcon',               name: 'CAF Africa Cup of Nations', country: 'Africa',    flag: '🌍', accent: '#d97706', accentEnd: '#15803d', priority: 16 }
  ];

  // 7 Required Graphic Templates
  const GRAPHIC_TEMPLATES = {
    multi_competition_daily: {
      id: 'multi_competition_daily',
      name: 'Multi-Competition Daily Results',
      description: 'Flagship sports-media board grouping verified scores across competitions with colour-coded headers.',
      defaultOrientation: 'portrait_4_5'
    },
    single_league: {
      id: 'single_league',
      name: 'Individual League Results',
      description: 'Dedicated competition showcase highlighting all completed matches in one selected league.',
      defaultOrientation: 'portrait_4_5'
    },
    single_match_card: {
      id: 'single_match_card',
      name: 'Individual Match Result Card',
      description: 'Hero full-time scoreboard spotlight for a single marquee fixture with club badges & HT score.',
      defaultOrientation: 'square_1_1'
    },
    matchday_summary: {
      id: 'matchday_summary',
      name: 'Matchday Summary Graphic',
      description: 'Executive matchday board combining computed verified KPI totals (Matches, Goals, H/D/A) and scores.',
      defaultOrientation: 'portrait_4_5'
    },
    custom_roundup: {
      id: 'custom_roundup',
      name: 'Custom Competition Roundup',
      description: 'Admin-curated multi-competition roundup preserving custom competition & match ordering.',
      defaultOrientation: 'portrait_4_5'
    },
    vertical_social: {
      id: 'vertical_social',
      name: 'Vertical Social Media Graphic',
      description: '9:16 mobile-first layout engineered for Telegram channels, Instagram/Facebook Stories & Reels covers.',
      defaultOrientation: 'vertical_9_16'
    },
    horizontal_banner: {
      id: 'horizontal_banner',
      name: 'Horizontal Website / Social Banner',
      description: '16:9 widescreen two-column board for X, Facebook headers, and website feature banners.',
      defaultOrientation: 'landscape_16_9'
    }
  };

  // Additional Competition-Specific Templates (UEFA League Phase + Domestic League Matchday + Cup/Knockout — integrated alongside the 7 core templates)
  const COMPETITION_SPECIFIC_TEMPLATES = {
    europa_league_phase: {
      id: 'europa_league_phase',
      name: '🟠 UEFA Europa League — League Phase',
      description: 'Orange & black Europa League visual theme with LEAGUE PHASE heading, kickoff-time sections & verified full-time scores.',
      defaultOrientation: 'portrait_4_5'
    },
    conference_league_phase: {
      id: 'conference_league_phase',
      name: '🟢 UEFA Conference League — League Phase',
      description: 'Green & black Conference League visual theme with LEAGUE PHASE heading, kickoff-time sections & verified full-time scores.',
      defaultOrientation: 'portrait_4_5'
    },
    competition_league_phase: {
      id: 'competition_league_phase',
      name: '🏆 Competition-Specific League Phase (Auto-Theme by ID)',
      description: 'Automatically applies European League Phase branding (UEL, UECL, UCL, AFC Elite) via stable ID.',
      defaultOrientation: 'portrait_4_5'
    },
    domestic_league_matchday: {
      id: 'domestic_league_matchday',
      name: '🏟️ Domestic League Matchday Results (Auto-Theme by ID)',
      description: 'Automatically applies domestic league branding (Serie A, Serie B, LaLiga, LaLiga 2, Bundesliga, 2. Bundesliga, Premier League, Championship, Ligue 1, Primeira Liga, Brasileirão, Saudi Pro League) without forcing European League Phase headings.',
      defaultOrientation: 'portrait_4_5'
    },
    cup_knockout_board: {
      id: 'cup_knockout_board',
      name: '🏆 Cup & Knockout Round Results',
      description: 'Dedicated knockout cup results layout for FA Cup, Coppa Italia, Copa del Rey, DFB-Pokal, Coupe de France & international cups.',
      defaultOrientation: 'portrait_4_5'
    }
  };

  // Export Dimensions & Orientations
  const EXPORT_DIMENSIONS = {
    portrait_4_5:        { id: 'portrait_4_5',        label: 'Portrait 4:5 (1080×1350)',        width: 1080, height: 1350, category: 'portrait',  platforms: 'Instagram Feed, Facebook, Telegram' },
    vertical_9_16:       { id: 'vertical_9_16',       label: 'Vertical 9:16 (1080×1920)',       width: 1080, height: 1920, category: 'portrait',  platforms: 'Stories, Mobile Vertical, Telegram' },
    square_1_1:          { id: 'square_1_1',          label: 'Square 1:1 (1080×1080)',          width: 1080, height: 1080, category: 'square',    platforms: 'Instagram, Facebook, X, Telegram' },
    landscape_16_9:      { id: 'landscape_16_9',      label: 'Landscape 16:9 (1600×900)',       width: 1600, height: 900,  category: 'landscape', platforms: 'Website Banner, X, Facebook Cover' },
    landscape_1920_1080: { id: 'landscape_1920_1080', label: 'Landscape HD (1920×1080)',        width: 1920, height: 1080, category: 'landscape', platforms: 'HD Website Banner, X, YouTube' },
    long_format:         { id: 'long_format',         label: 'Long-Format Auto Height (1080 × Auto) — Full Slate', width: 1080, height: null, dynamicHeight: true, category: 'portrait', platforms: 'Full Matchday Slate Infographic (Auto-Expanding Height)' }
  };

  const TIMEZONE_OPTIONS = [
    { value: 'local', label: 'Device Local Time' },
    { value: 'UTC', label: 'UTC (GMT+0)' },
    { value: 'Africa/Lagos', label: 'WAT — West Africa (UTC+1)' },
    { value: 'Europe/London', label: 'GMT / BST — London' },
    { value: 'Europe/Paris', label: 'CET / CEST — Central Europe' },
    { value: 'Asia/Riyadh', label: 'AST — Saudi Arabia (UTC+3)' },
    { value: 'America/New_York', label: 'EST / EDT — New York' }
  ];

  // Runtime caches (avoids repeated API calls and repeated image downloads)
  const resultsDateCache = new Map();
  const observedScoreHistory = new Map(); // matchId -> { homeScore, awayScore, status, seenAt }
  const crestDataUriCache = new Map();    // url -> data:image/... or null
  let publicFetchSeq = 0;
  let adminFetchSeq = 0;

  // Persistent UI state (preserves scroll position and user selections)
  const publicState = {
    activeTab: 'match-results', // 'match-results' | 'upcoming-fixtures' | 'our-predictions'
    selectedDate: null,         // YYYY-MM-DD
    datePreset: 'today',        // 'today' | 'yesterday' | 'custom'
    selectedCompetition: 'ALL',
    searchQuery: '',
    timezone: 'local',
    showUnusualStatuses: true,
    predictionStatusFilter: 'ALL',
    predictionRangeDays: 365,
    loading: false,
    lastFetchError: null,
    lastData: null
  };

  const adminState = {
    studioMode: 'COMPLETED_RESULTS', // 'COMPLETED_RESULTS' | 'LEAGUE_FIXTURES'
    selectedDate: null,
    selectedSingleCompetitionKey: '',
    selectedSingleCompetitionMeta: null,
    timezone: 'UTC',
    selectedCompetitions: new Set(),
    excludedMatchIds: new Set(),
    competitionOrder: [],
    matchOrderByComp: {},       // compName -> [matchId, ...]
    template: 'multi_competition_daily',
    orientation: 'portrait_4_5',
    themeOverride: 'auto',
    groupByKickoffTime: true,
    seasonOverride: '',
    roundOverride: '',
    standingsSlug: 'eng.1',
    standingsSeason: '',
    standingsMatchweek: '',
    standingsData: null,
    multiStandingsData: [],
    standingsCrestMap: {},
    standingsLogoAudit: null,
    loadingStandings: false,
    exportingFormat: null,
    activePageIndex: 0,
    lastPages: [],
    headline: '',
    subtitle: 'ACROSS COMPETITIONS',
    caption: '',
    captionManuallyEdited: false,
    selectedChannels: new Set(['telegram']),
    telegramTarget: 'free',
    scheduleDateTime: '',
    loadingFixtures: false,
    loadingPublisher: false,
    publishing: false,
    lastVerification: null,
    lastSuccessfulFetchAt: null,
    lastSvg: '',
    lastGraphicHash: '',
    publisherState: null,
    statusMessage: null,
    statusTone: 'info'
  };

  // ==========================================================================
  // 2. UTILITY & FORMATTING HELPERS
  // ==========================================================================

  function getNowDate() {
    if (typeof root !== 'undefined' && root.__DP_RUNTIME_NOW__) {
      const d = new Date(root.__DP_RUNTIME_NOW__);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date();
  }

  function resolveEffectiveTimezone(tz) {
    if (tz && tz !== 'local' && /^[A-Za-z0-9_\/+\-]+$/.test(String(tz))) {
      return String(tz);
    }
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && /^[A-Za-z0-9_\/+\-]+$/.test(detected)) return detected;
    } catch (e) {}
    return 'UTC';
  }

  function formatDateInTimezone(dateInput, timezone = 'UTC') {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(d.getTime())) return '';
    const tz = resolveEffectiveTimezone(timezone);
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(d);
      const y = parts.find(p => p.type === 'year')?.value;
      const m = parts.find(p => p.type === 'month')?.value;
      const day = parts.find(p => p.type === 'day')?.value;
      if (y && m && day) return `${y}-${m}-${day}`;
    } catch (e) {}
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function toIsoDateString(dateObj, timezone = 'UTC') {
    return formatDateInTimezone(dateObj, timezone) || new Date().toISOString().slice(0, 10);
  }

  function getRelativeIsoDate(daysOffset, timezone = 'UTC') {
    const todayInTz = formatDateInTimezone(getNowDate(), timezone);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(todayInTz)) {
      const now = getNowDate();
      const shifted = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset));
      return shifted.toISOString().slice(0, 10);
    }
    const [y, m, d] = todayInTz.split('-').map(Number);
    const shifted = new Date(Date.UTC(y, m - 1, d + Number(daysOffset || 0)));
    const yy = shifted.getUTCFullYear();
    const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(shifted.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  function formatDisplayDate(isoDateStr) {
    if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDateStr))) return String(isoDateStr || '—');
    const parts = String(isoDateStr).slice(0, 10).split('-').map(Number);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const day = String(parts[2]).padStart(2, '0');
    const mon = months[(parts[1] || 1) - 1] || 'JAN';
    return `${day} ${mon} ${parts[0]}`;
  }

  function getWeekdayUpper(isoDateStr) {
    if (!isoDateStr) return 'TODAY';
    const d = new Date(`${String(isoDateStr).slice(0, 10)}T12:00:00Z`);
    if (isNaN(d.getTime())) return 'MATCHDAY';
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    return days[d.getUTCDay()] || 'MATCHDAY';
  }

  function formatKickoffInTimezone(kickoffIso, timezone = 'local') {
    if (!kickoffIso) return '—';
    const d = new Date(kickoffIso);
    if (isNaN(d.getTime())) return '—';
    try {
      const opts = { hour: '2-digit', minute: '2-digit', hour12: false };
      if (timezone && timezone !== 'local') {
        opts.timeZone = timezone;
      }
      return new Intl.DateTimeFormat('en-GB', opts).format(d);
    } catch (e) {
      const hh = String(d.getUTCHours()).padStart(2, '0');
      const mm = String(d.getUTCMinutes()).padStart(2, '0');
      return `${hh}:${mm} UTC`;
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function safeAdminAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      if (typeof localStorage !== 'undefined') {
        const sessionId = localStorage.getItem('userSessionId') || localStorage.getItem('dp_admin_session_token') || '';
        const isFounder = localStorage.getItem('user_role') === 'ADMIN' && localStorage.getItem('userLoggedIn') === 'true';
        if (sessionId) {
          headers['Authorization'] = `Bearer ${sessionId}`;
        } else if (isFounder) {
          headers['X-Admin-Key'] = 'deep_admin_78_key';
        }
      }
    } catch (e) {}
    return headers;
  }

  function isCurrentAdminUser() {
    try {
      if (typeof root.isFounderAuthenticated === 'function') {
        return !!root.isFounderAuthenticated();
      }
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

  // ==========================================================================
  // 3. COMPETITION NORMALIZATION & CLUB CREST RESOLUTION (REUSES EXISTING MODULES)
  // ==========================================================================

  function resolveCompetitionMeta(rawLeagueName, rawLeagueId, rawCountry, rawLogoUrl) {
    let compName = String(rawLeagueName || '').trim();
    let compId = rawLeagueId ? Number(rawLeagueId) : null;
    let country = String(rawCountry || '').trim();

    // Reuse existing js/leagueNormalizer.js if loaded
    if (typeof root.normalizeLeague === 'function' && compName) {
      try {
        const norm = root.normalizeLeague(compName, country || undefined);
        if (norm && norm.name) {
          compName = norm.name;
          if (!compId && norm.apiLeagueId) compId = Number(norm.apiLeagueId);
          if (!country && norm.country) country = norm.country;
        }
      } catch (e) {}
    }

    // Match against our styled catalog by ID first (guarantees strict CAF ID 12 vs UEFA ID 2 isolation!)
    let catalogMatch = null;
    if (compId) {
      catalogMatch = SUPPORTED_COMPETITIONS.find(c => c.id === compId) || null;
    }
    if (!catalogMatch && compName) {
      const lower = compName.toLowerCase();
      catalogMatch = SUPPORTED_COMPETITIONS.find(c => {
        const cLow = c.name.toLowerCase();
        if (cLow === lower) return true;
        if (c.id === 140 && (lower === 'la liga' || lower === 'laliga' || lower === 'primera division')) return true;
        if (c.id === 39 && (lower === 'english premier league' || lower === 'epl')) return true;
        if (c.id === 40 && (lower === 'championship' || lower === 'efl championship')) return true;
        if (c.id === 307 && (lower === 'pro league' && country.toLowerCase().includes('saudi'))) return true;
        if (c.id === 94 && (lower === 'primeira liga' || lower === 'liga portugal')) return true;
        if (c.id === 203 && (lower === 'super lig' || lower === 'süper lig')) return true;
        if (c.id === 12 && (lower.includes('caf') && lower.includes('champions'))) return true;
        if (c.id === 2 && (lower.includes('uefa') && lower.includes('champions'))) return true;
        return false;
      }) || null;
    }

    const finalId = compId || (catalogMatch ? catalogMatch.id : null);
    const finalName = catalogMatch ? catalogMatch.name : (compName || 'Football Competition');
    const finalCountry = country || (catalogMatch ? catalogMatch.country : '');
    const logoUrl = (rawLogoUrl && /^https?:\/\//i.test(rawLogoUrl))
      ? rawLogoUrl
      : (finalId ? `https://media.api-sports.io/football/leagues/${finalId}.png` : '');

    return {
      id: finalId,
      key: catalogMatch ? catalogMatch.key : finalName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: finalName,
      country: finalCountry,
      flag: catalogMatch ? catalogMatch.flag : '⚽',
      logoUrl,
      accent: catalogMatch ? catalogMatch.accent : '#2563eb',
      accentEnd: catalogMatch ? catalogMatch.accentEnd : '#0f172a',
      priority: catalogMatch ? catalogMatch.priority : 99
    };
  }

  function resolveSafeClubCrest(teamName, providerLogoUrl, isHome) {
    const cleanProvider = String(providerLogoUrl || '').trim();
    if (cleanProvider && /^https?:\/\//i.test(cleanProvider)) {
      return cleanProvider;
    }
    if (typeof root.TeamIdentityService !== 'undefined' && typeof root.TeamIdentityService.resolveTeamCrestUrl === 'function') {
      const resolved = root.TeamIdentityService.resolveTeamCrestUrl(teamName, isHome);
      if (resolved && (/^https?:\/\//i.test(resolved) || /^data:image\//i.test(resolved))) {
        return resolved;
      }
    } else if (typeof root.resolveTeamCrestUrl === 'function') {
      const resolved = root.resolveTeamCrestUrl(teamName, isHome);
      if (resolved && (/^https?:\/\//i.test(resolved) || /^data:image\//i.test(resolved))) {
        return resolved;
      }
    }
    if (typeof root.TeamIdentityService !== 'undefined' && root.TeamIdentityService.NEUTRAL_CREST_PLACEHOLDER) {
      return root.TeamIdentityService.NEUTRAL_CREST_PLACEHOLDER;
    }
    return '';
  }

  function renderClubCrestImgHtml(teamName, logoUrl, size = 24) {
    const safeName = escapeHtml(String(teamName || 'Club').replace(/data:image\/[^\s"']+/gi, '').trim() || 'Club');
    const safeSrc = logoUrl && (/^https?:\/\//i.test(logoUrl) || /^data:image\//i.test(logoUrl)) ? logoUrl : '';
    const fallback = (root.TeamIdentityService && root.TeamIdentityService.NEUTRAL_CREST_PLACEHOLDER) || '';
    if (!safeSrc && !fallback) {
      const initials = safeName.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
      return `<span class="rc-crest-monogram" style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.35);font-size:${Math.max(9, Math.floor(size * 0.42))}px;font-weight:800;color:#e2e8f0;flex-shrink:0;">${escapeHtml(initials || 'FC')}</span>`;
    }
    const srcAttr = escapeHtml(safeSrc || fallback);
    const onErr = fallback ? ` onerror="this.onerror=null;this.src='${escapeHtml(fallback)}';"` : '';
    return `<img src="${srcAttr}" alt="${safeName} crest" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:4px;flex-shrink:0;background:rgba(255,255,255,0.04);"${onErr}>`;
  }

  function getTeamInitials(name) {
    const parts = String(name || 'FC').replace(/[^A-Za-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'FC';
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
    return (parts[0][0] + parts[1][0] + (parts[2] ? parts[2][0] : '')).slice(0, 3).toUpperCase();
  }

  function getTeamBadgeTint(name) {
    const palette = ['#2563eb', '#10b981', '#ef4444', '#6366f1', '#0ea5e9', '#f59e0b', '#059669', '#dc2626'];
    let sum = 0;
    const str = String(name || '');
    for (let i = 0; i < str.length; i++) sum += str.charCodeAt(i);
    return palette[sum % palette.length];
  }

  // ==========================================================================
  // 4. RESULTS DATA VERIFICATION ENGINE (SECTION 4)
  // ==========================================================================

  /**
   * Normalizes raw provider status codes (API-Sports v3, ESPN Scoreboard, football-data, etc.)
   * into authoritative short status codes while strictly separating completed (FT/AET/PEN)
   * from scheduled, in-play, postponed, cancelled, abandoned, or suspended fixtures.
   */
  function normalizeMatchStatusCode(rawStatus, rawLongStatus = '') {
    const code = String(rawStatus || '').trim().toUpperCase();
    const longDesc = String(rawLongStatus || '').trim().toUpperCase();
    const combined = `${code} ${longDesc}`.trim();

    // 1. Explicit non-completed / unusual statuses checked FIRST (never misclassified as completed)
    if (['PST', 'POSTPONED', 'STATUS_POSTPONED', 'POSTP'].includes(code) || /\bPOSTPONED\b/.test(longDesc)) return 'PST';
    if (['CANC', 'CANCELLED', 'CANCELED', 'STATUS_CANCELED', 'STATUS_CANCELLED'].includes(code) || /\bCANCEL(LED|ED)\b/.test(longDesc)) return 'CANC';
    if (['ABD', 'ABANDONED', 'STATUS_ABANDONED'].includes(code) || /\bABANDONED\b/.test(longDesc)) return 'ABD';
    if (['SUSP', 'SUSPENDED', 'STATUS_SUSPENDED'].includes(code) || /\bSUSPENDED\b/.test(longDesc)) return 'SUSP';
    if (['INT', 'INTERRUPTED', 'STATUS_DELAYED', 'STATUS_RAIN_DELAY'].includes(code) || /\bINTERRUPTED\b/.test(longDesc)) return 'INT';
    if (['WO', 'WALKOVER'].includes(code)) return 'WO';
    if (['AWD', 'AWARDED', 'TECHNICAL LOSS'].includes(code)) return 'AWD';

    // 2. Explicit in-play / live statuses (NEVER completed)
    if (['HT', 'HALFTIME', 'HALF TIME', 'HALF_TIME', 'STATUS_HALFTIME'].includes(code)) return 'HT';
    if (['1H', 'FIRST_HALF', 'STATUS_FIRST_HALF'].includes(code)) return '1H';
    if (['2H', 'SECOND_HALF', 'STATUS_SECOND_HALF'].includes(code)) return '2H';
    if (['ET', 'EXTRA_TIME', 'STATUS_OVERTIME', 'STATUS_EXTRA_TIME'].includes(code)) return 'ET';
    if (['BT', 'BREAK_TIME'].includes(code)) return 'BT';
    if (['P', 'PENALTY_IN_PROGRESS', 'STATUS_SHOOTOUT'].includes(code)) return 'P';
    if (['LIVE', 'IN_PLAY', 'INPLAY', 'STATUS_IN_PROGRESS'].includes(code)) return 'LIVE';

    // 3. Explicit scheduled statuses (NEVER completed)
    if (['NS', 'NOT_STARTED', 'SCHEDULED', 'TIMED', 'PRE', 'STATUS_SCHEDULED'].includes(code)) return 'NS';
    if (['TBD', 'STATUS_TBD'].includes(code)) return 'TBD';

    // 4. Confirmed completed statuses ONLY: PEN, AET, FT
    if (
      ['PEN', 'FT-PEN', 'FT_PEN', 'AFTER_PENALTIES', 'FINAL_PEN', 'STATUS_FINAL_PEN', 'STATUS_FINAL_PENALTIES', 'PENALTIES_FINISHED'].includes(code) ||
      /FINISHED AFTER PENALT|AFTER PENALTIES|FINAL\/PEN/.test(combined)
    ) {
      return 'PEN';
    }
    if (
      ['AET', 'FT-AET', 'FT_AET', 'AFTER_EXTRA_TIME', 'FINAL_AET', 'STATUS_FINAL_AET'].includes(code) ||
      /FINISHED AFTER EXTRA TIME|AFTER EXTRA TIME/.test(combined)
    ) {
      return 'AET';
    }
    if (
      ['FT', 'FULL_TIME', 'FULL TIME', 'FINISHED', 'FINAL', 'STATUS_FULL_TIME', 'STATUS_FINAL', 'MATCH FINISHED'].includes(code) ||
      /^MATCH FINISHED$|^FULL TIME$/.test(longDesc)
    ) {
      return 'FT';
    }

    return code || 'UNKNOWN';
  }

  /**
   * Normalizes raw API-Sports v3 fixture OR internal MATCH_DATA fixture into a canonical candidate record.
   */
  function normalizeRawFixture(raw, fetchedAtIso = null, timezone = 'UTC') {
    if (!raw || typeof raw !== 'object') return null;

    const parseOptionalInt = (v) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : null;
    };

    // Shape A: API-Sports v3 ({ fixture, league, teams, goals, score })
    if (raw.fixture && raw.teams) {
      const rawShort = raw.fixture.status && (raw.fixture.status.short || raw.fixture.status.providerRawStatus || '');
      const rawLong = raw.fixture.status && raw.fixture.status.long || '';
      const stShort = normalizeMatchStatusCode(rawShort, rawLong);
      const compMeta = resolveCompetitionMeta(
        raw.league && raw.league.name,
        raw.league && raw.league.id,
        raw.league && raw.league.country,
        raw.league && raw.league.logo
      );
      const homeName = String(raw.teams.home && raw.teams.home.name || '').trim();
      const awayName = String(raw.teams.away && raw.teams.away.name || '').trim();

      // Primary score from goals.home/away, with clean fallback to score.extratime / score.fulltime for completed matches
      let homeScore = parseOptionalInt(raw.goals && raw.goals.home);
      let awayScore = parseOptionalInt(raw.goals && raw.goals.away);
      if (COMPLETED_STATUSES.includes(stShort) && (homeScore === null || awayScore === null)) {
        const etH = parseOptionalInt(raw.score && raw.score.extratime && raw.score.extratime.home);
        const etA = parseOptionalInt(raw.score && raw.score.extratime && raw.score.extratime.away);
        const ftH = parseOptionalInt(raw.score && raw.score.fulltime && raw.score.fulltime.home);
        const ftA = parseOptionalInt(raw.score && raw.score.fulltime && raw.score.fulltime.away);
        if (stShort !== 'FT' && etH !== null && etA !== null) {
          homeScore = etH;
          awayScore = etA;
        } else if (ftH !== null && ftA !== null) {
          homeScore = ftH;
          awayScore = ftA;
        }
      }

      const htHome = parseOptionalInt(raw.score && raw.score.halftime && raw.score.halftime.home);
      const htAway = parseOptionalInt(raw.score && raw.score.halftime && raw.score.halftime.away);
      const penHome = parseOptionalInt(raw.score && raw.score.penalty && raw.score.penalty.home);
      const penAway = parseOptionalInt(raw.score && raw.score.penalty && raw.score.penalty.away);

      const kickoffIso = raw.fixture.date || null;
      const derivedMatchDate = kickoffIso ? formatDateInTimezone(kickoffIso, timezone) : null;

      return {
        matchId: raw.fixture.id !== undefined && raw.fixture.id !== null ? String(raw.fixture.id) : '',
        homeTeam: homeName,
        awayTeam: awayName,
        homeLogo: resolveSafeClubCrest(homeName, raw.teams.home && raw.teams.home.logo, true),
        awayLogo: resolveSafeClubCrest(awayName, raw.teams.away && raw.teams.away.logo, false),
        competition: compMeta.name,
        competitionId: compMeta.id || (raw.league && raw.league.id) || null,
        competitionSlug: (raw.league && raw.league.slug) || null,
        competitionMeta: compMeta,
        season: (raw.league && raw.league.season) || null,
        seasonDisplay: (raw.league && raw.league.seasonDisplay) || null,
        round: (raw.league && raw.league.round) || null,
        stage: (raw.league && raw.league.stage) || null,
        matchday: (raw.league && raw.league.matchday) || null,
        venue: (raw.fixture && raw.fixture.venue && (raw.fixture.venue.name || raw.fixture.venue.city))
          ? [raw.fixture.venue.name, raw.fixture.venue.city].filter(Boolean).join(', ')
          : null,
        homeScore,
        awayScore,
        halfTimeScore: (htHome !== null && htAway !== null) ? { home: htHome, away: htAway } : null,
        penaltyScore: (penHome !== null && penAway !== null) ? { home: penHome, away: penAway } : null,
        status: stShort,
        providerRawStatus: String(rawShort || rawLong || stShort),
        elapsed: raw.fixture.status && raw.fixture.status.elapsed != null ? Number(raw.fixture.status.elapsed) : null,
        kickoffAt: kickoffIso,
        matchDate: derivedMatchDate,
        fetchedAt: fetchedAtIso || new Date().toISOString(),
        source: raw._provider || 'API_SPORTS_V3'
      };
    }

    // Shape B: Already-normalized or internal match record
    const rawShort = raw.status || raw.finalStatus || raw.statusShort || '';
    const stShort = normalizeMatchStatusCode(rawShort, raw.statusLong || '');
    const homeName = String(raw.homeTeam?.name || raw.homeTeam || raw.home || '').trim();
    const awayName = String(raw.awayTeam?.name || raw.awayTeam || raw.away || '').trim();
    const compMeta = resolveCompetitionMeta(
      raw.competition || raw.league,
      raw.competitionId || raw.leagueId || raw.apiLeagueId,
      raw.country,
      raw.competitionLogo || raw.leagueLogo
    );
    const hScore = parseOptionalInt(raw.homeScore !== undefined ? raw.homeScore : (raw.scores && raw.scores.home));
    const aScore = parseOptionalInt(raw.awayScore !== undefined ? raw.awayScore : (raw.scores && raw.scores.away));
    const htObj = raw.halfTimeScore && Number.isInteger(Number(raw.halfTimeScore.home)) && Number.isInteger(Number(raw.halfTimeScore.away))
      ? { home: Number(raw.halfTimeScore.home), away: Number(raw.halfTimeScore.away) }
      : null;

    const kickoffIso = raw.kickoffAt || raw.date || null;
    const derivedMatchDate = raw.matchDate || (kickoffIso ? formatDateInTimezone(kickoffIso, timezone) : null);

    return {
      matchId: String(raw.matchId || raw.id || '').trim(),
      homeTeam: homeName,
      awayTeam: awayName,
      homeLogo: resolveSafeClubCrest(homeName, raw.homeLogo || raw.homeTeam?.logo, true),
      awayLogo: resolveSafeClubCrest(awayName, raw.awayLogo || raw.awayTeam?.logo, false),
      competition: compMeta.name,
      competitionId: compMeta.id || raw.competitionId || raw.leagueId || null,
      competitionSlug: raw.competitionSlug || raw.leagueSlug || null,
      competitionMeta: compMeta,
      season: raw.season || null,
      seasonDisplay: raw.seasonDisplay || null,
      round: raw.round || null,
      stage: raw.stage || null,
      matchday: raw.matchday || null,
      venue: typeof raw.venue === 'string' ? raw.venue : (raw.venue && raw.venue.name ? raw.venue.name : null),
      homeScore: hScore,
      awayScore: aScore,
      halfTimeScore: htObj,
      penaltyScore: raw.penaltyScore || null,
      status: stShort,
      providerRawStatus: String(rawShort || stShort),
      elapsed: raw.elapsed != null ? Number(raw.elapsed) : null,
      kickoffAt: kickoffIso,
      matchDate: derivedMatchDate,
      fetchedAt: raw.fetchedAt || fetchedAtIso || new Date().toISOString(),
      source: raw.source || 'DEEPPREDICTBET_VERIFIED_FEED'
    };
  }

  /**
   * Verifies a single normalized fixture against all Section 4 requirements.
   */
  function verifyMatchResult(rawInput, options = {}) {
    const match = (rawInput && rawInput.competitionMeta && rawInput.source)
      ? rawInput
      : normalizeRawFixture(rawInput, options.fetchedAt);

    if (!match) {
      return {
        eligibleForFullTimeGraphic: false,
        category: 'FLAGGED_FOR_REVIEW',
        reasons: ['Malformed fixture payload'],
        match: null
      };
    }

    const reasons = [];
    const warnings = [];
    const statusCode = String(match.status || '').toUpperCase().trim();
    const statusInfo = STATUS_META[statusCode] || {
      code: statusCode || 'UNKNOWN',
      label: statusCode ? `Unrecognized Status (${statusCode})` : 'Unknown Status',
      badge: statusCode || 'UNVERIFIED',
      completed: false,
      tone: 'unusual'
    };

    if (!match.matchId) reasons.push('Missing stable match ID');
    if (!match.homeTeam) reasons.push('Missing home team name');
    if (!match.awayTeam) reasons.push('Missing away team name');
    if (!match.competition) reasons.push('Missing competition identity');
    if (!match.kickoffAt || isNaN(Date.parse(match.kickoffAt))) {
      reasons.push('Invalid or missing kickoff timestamp');
    }

    // Freshness check for same-day results
    const nowMs = options.nowMs ? Number(options.nowMs) : getNowDate().getTime();
    const fetchedMs = match.fetchedAt ? Date.parse(match.fetchedAt) : nowMs;
    const ageMs = isNaN(fetchedMs) ? 0 : Math.max(0, nowMs - fetchedMs);
    const maxStaleMs = options.maxStaleMs || (12 * 60 * 60 * 1000); // 12h freshness window
    const isFresh = ageMs <= maxStaleMs;
    if (!isFresh) {
      warnings.push(`Stale fixture snapshot (${Math.round(ageMs / 3600000)}h old) — refresh recommended`);
    }

    // Check status completion strictly
    if (!statusInfo.completed) {
      return {
        eligibleForFullTimeGraphic: false,
        category: statusInfo.tone === 'unusual' || statusInfo.tone === 'live' || statusInfo.tone === 'scheduled'
          ? 'NON_COMPLETED_OR_UNUSUAL'
          : 'FLAGGED_FOR_REVIEW',
        statusInfo,
        reasons: [
          `Fixture status is "${statusInfo.label}" (${statusInfo.code}), not confirmed Full Time (FT/AET/PEN).`
        ],
        warnings,
        match: {
          ...match,
          statusInfo,
          isFresh,
          scoreCorrected: false
        }
      };
    }

    // Completed status MUST have verified integer non-negative scores
    if (!Number.isInteger(match.homeScore) || match.homeScore < 0) {
      reasons.push('Unverified or missing integer home score');
    }
    if (!Number.isInteger(match.awayScore) || match.awayScore < 0) {
      reasons.push('Unverified or missing integer away score');
    }

    if (reasons.length > 0) {
      return {
        eligibleForFullTimeGraphic: false,
        category: 'FLAGGED_FOR_REVIEW',
        statusInfo,
        reasons,
        warnings,
        match: { ...match, statusInfo, isFresh, scoreCorrected: false }
      };
    }

    // Score revision / correction detection across polling cycles
    let scoreCorrected = false;
    let previousScore = null;
    const prevObs = observedScoreHistory.get(match.matchId);
    if (prevObs && (prevObs.homeScore !== match.homeScore || prevObs.awayScore !== match.awayScore || prevObs.status !== statusCode)) {
      scoreCorrected = true;
      previousScore = `${prevObs.homeScore}-${prevObs.awayScore} (${prevObs.status})`;
      warnings.push(`Official score revision detected: previously ${previousScore}, now ${match.homeScore}-${match.awayScore} (${statusCode}).`);
    }
    observedScoreHistory.set(match.matchId, {
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      status: statusCode,
      seenAt: new Date(nowMs).toISOString()
    });

    const verifiedMatch = {
      ...match,
      status: statusCode,
      statusInfo,
      isFresh,
      scoreCorrected,
      previousScore,
      scoreSignature: `${match.matchId}:${match.homeScore}-${match.awayScore}:${statusCode}`,
      verifiedAt: new Date(nowMs).toISOString()
    };

    return {
      eligibleForFullTimeGraphic: true,
      category: 'VERIFIED_COMPLETED',
      statusInfo,
      reasons: [],
      warnings,
      match: verifiedMatch
    };
  }

  /**
   * Verifies and deduplicates a full batch of fixtures for a date or competition set.
   */
  function verifyResultsBatch(rawFixtures = [], options = {}) {
    const verifiedCompleted = [];
    const nonCompletedOrUnusual = [];
    const flaggedForReview = [];
    const duplicatesRemoved = [];
    const revisionsDetected = [];

    const seenMatchIds = new Set();
    const seenCompositeKeys = new Set();

    const list = Array.isArray(rawFixtures) ? rawFixtures : [];
    for (const raw of list) {
      const normalized = normalizeRawFixture(raw, options.fetchedAt, options.timezone || 'UTC');
      if (!normalized) {
        flaggedForReview.push({ match: null, reasons: ['Malformed fixture object'] });
        continue;
      }

      const compKey = `${normalized.homeTeam.toLowerCase()}|${normalized.awayTeam.toLowerCase()}|${normalized.matchDate || ''}`;
      if ((normalized.matchId && seenMatchIds.has(normalized.matchId)) || (normalized.homeTeam && normalized.awayTeam && seenCompositeKeys.has(compKey))) {
        duplicatesRemoved.push({
          matchId: normalized.matchId,
          homeTeam: normalized.homeTeam,
          awayTeam: normalized.awayTeam,
          reason: 'Duplicate fixture prevented'
        });
        continue;
      }

      if (normalized.matchId) seenMatchIds.add(normalized.matchId);
      if (normalized.homeTeam && normalized.awayTeam) seenCompositeKeys.add(compKey);

      const res = verifyMatchResult(normalized, options);
      if (res.eligibleForFullTimeGraphic && res.match) {
        verifiedCompleted.push(res.match);
        if (res.match.scoreCorrected) {
          revisionsDetected.push({
            matchId: res.match.matchId,
            fixture: `${res.match.homeTeam} vs ${res.match.awayTeam}`,
            previousScore: res.match.previousScore,
            currentScore: `${res.match.homeScore}-${res.match.awayScore} (${res.match.status})`
          });
        }
      } else if (res.category === 'NON_COMPLETED_OR_UNUSUAL' && res.match) {
        nonCompletedOrUnusual.push({
          ...res.match,
          verificationReasons: res.reasons
        });
      } else {
        flaggedForReview.push({
          match: res.match,
          reasons: res.reasons,
          warnings: res.warnings || []
        });
      }
    }

    // Sort verified completed matches by competition priority, then kickoff time
    verifiedCompleted.sort((a, b) => {
      const pa = a.competitionMeta ? a.competitionMeta.priority : 99;
      const pb = b.competitionMeta ? b.competitionMeta.priority : 99;
      if (pa !== pb) return pa - pb;
      if (a.competition !== b.competition) return a.competition.localeCompare(b.competition);
      return String(a.kickoffAt || '').localeCompare(String(b.kickoffAt || ''));
    });

    // Compute detailed status breakdown & exclusion reasons for Admin Diagnostics (Section 7)
    const ftCount = verifiedCompleted.filter(m => m.status === 'FT').length;
    const aetCount = verifiedCompleted.filter(m => m.status === 'AET').length;
    const penCount = verifiedCompleted.filter(m => m.status === 'PEN').length;
    const completedFlaggedCount = flaggedForReview.filter(f => f.match && COMPLETED_STATUSES.includes(f.match.status)).length;

    const reasonCountsMap = new Map();
    const bumpReason = (label) => reasonCountsMap.set(label, (reasonCountsMap.get(label) || 0) + 1);
    for (const m of nonCompletedOrUnusual) {
      const stLabel = m.statusInfo ? `${m.statusInfo.label} (${m.statusInfo.code})` : `Not Completed (${m.status || 'UNKNOWN'})`;
      bumpReason(stLabel);
    }
    for (const f of flaggedForReview) {
      const r = Array.isArray(f.reasons) && f.reasons.length > 0 ? f.reasons[0] : 'Failed verification checks';
      bumpReason(r);
    }
    if (duplicatesRemoved.length > 0) {
      reasonCountsMap.set('Duplicate fixture prevented', duplicatesRemoved.length);
    }

    const exclusionReasons = Array.from(reasonCountsMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    return {
      verifiedCompleted,
      nonCompletedOrUnusual,
      flaggedForReview,
      duplicatesRemoved,
      revisionsDetected,
      statusBreakdown: {
        ft: ftCount,
        aet: aetCount,
        pen: penCount,
        completedFound: ftCount + aetCount + penCount + completedFlaggedCount,
        excludedTotal: nonCompletedOrUnusual.length + flaggedForReview.length + duplicatesRemoved.length
      },
      exclusionReasons,
      totalInspected: list.length,
      verifiedAt: new Date(options.nowMs || getNowDate().getTime()).toISOString()
    };
  }

  /**
   * Classifies zero-result or populated pipeline states into 6 explicit diagnostic cases (Section 7).
   */
  function classifyPipelineDiagnosticState(batch) {
    if (!batch) {
      return {
        code: 'API_NO_DATA',
        title: 'No Data Retrieved Yet',
        message: 'Select a matchday date to retrieve verified football results from the configured provider.'
      };
    }
    if (Array.isArray(batch.verifiedCompleted) && batch.verifiedCompleted.length > 0) {
      return {
        code: 'POPULATED',
        title: 'Verified Results Ready',
        message: `${batch.verifiedCompleted.length} verified completed match${batch.verifiedCompleted.length === 1 ? '' : 'es'} ready for selection.`
      };
    }

    const apiDiag = batch.apiDiagnostics || {};
    const dateLabel = formatDisplayDate(batch.date || '');

    // Case 4: API request failed
    if (batch.apiError && batch.totalInspected === 0 && !apiDiag.fallbackActivated) {
      return {
        code: 'API_REQUEST_FAILED',
        title: 'Football Data API Request Failed',
        message: `The football data request failed for ${dateLabel}: ${batch.apiError}. Use Retry or check provider configuration in diagnostics below.`
      };
    }

    // Case 6: Results excluded because of invalid or missing data
    const invalidDataFlagged = (batch.flaggedForReview || []).filter(f =>
      Array.isArray(f.reasons) && f.reasons.some(r => /score|team|match ID|kickoff|Malformed/i.test(r))
    );
    if (invalidDataFlagged.length > 0) {
      return {
        code: 'EXCLUDED_INVALID_DATA',
        title: 'Completed Results Excluded (Invalid or Missing Data)',
        message: `${invalidDataFlagged.length} fixture(s) for ${dateLabel} were excluded due to missing or invalid scores, team names, match ID, or kickoff timestamps.`
      };
    }

    // Case 5: Results retrieved but failed verification
    if ((batch.flaggedForReview || []).length > 0 || ((batch.duplicatesRemoved || []).length > 0 && (batch.nonCompletedOrUnusual || []).length === 0)) {
      return {
        code: 'FAILED_VERIFICATION',
        title: 'Results Retrieved But Failed Verification',
        message: `Fixtures were returned for ${dateLabel}, but none passed strict Full-Time verification checks.`
      };
    }

    // Case 2: Matches scheduled or in-play, but not yet completed
    if ((batch.nonCompletedOrUnusual || []).length > 0) {
      const liveCount = batch.nonCompletedOrUnusual.filter(m => m.statusInfo && m.statusInfo.tone === 'live').length;
      const schedCount = batch.nonCompletedOrUnusual.filter(m => m.statusInfo && m.statusInfo.tone === 'scheduled').length;
      const unusualCount = batch.nonCompletedOrUnusual.filter(m => m.statusInfo && m.statusInfo.tone === 'unusual').length;
      return {
        code: 'MATCHES_NOT_COMPLETED',
        title: 'Matches Scheduled / In-Play — Not Completed Yet',
        message: `${batch.nonCompletedOrUnusual.length} fixture(s) found for ${dateLabel} (${liveCount} In-Play, ${schedCount} Scheduled, ${unusualCount} Postponed/Unusual), but 0 have reached confirmed Full Time (FT / AET / PEN) yet.`
      };
    }

    // Case 3: API returned no data (empty response payload / provider unavailable)
    if (apiDiag.primaryStatus === 'ERROR' && apiDiag.secondaryLeaguesSucceeded === 0) {
      return {
        code: 'API_NO_DATA',
        title: 'API Returned No Data',
        message: `The football data provider returned no fixture payload for ${dateLabel}. ${apiDiag.primaryError ? `Primary API reported: ${apiDiag.primaryError}` : ''}`
      };
    }

    // Case 1: No matches scheduled across covered competitions for this date
    return {
      code: 'NO_MATCHES_SCHEDULED',
      title: 'No Matches Scheduled',
      message: `No scheduled or completed fixtures were recorded across covered competitions for ${dateLabel}. Select another matchday date with finished matches.`
    };
  }

  function resetObservedScoreHistoryForTesting() {
    observedScoreHistory.clear();
    resultsDateCache.clear();
  }

  // ==========================================================================
  // 5. RESULTS DATA RETRIEVAL (REUSES /api/fixtures?date=YYYY-MM-DD + CACHING)
  // ==========================================================================

  async function fetchResultsForDate(isoDate, options = {}) {
    const rawDateStr = String(isoDate || '').trim();
    const effectiveTz = resolveEffectiveTimezone(options.timezone || 'UTC');

    // Never silently substitute today's date when an explicit invalid date string was passed
    if (rawDateStr && !/^\d{4}-\d{2}-\d{2}$/.test(rawDateStr)) {
      const errBatch = verifyResultsBatch([], { fetchedAt: new Date().toISOString(), timezone: effectiveTz });
      errBatch.date = rawDateStr;
      errBatch.timezone = effectiveTz;
      errBatch.apiError = `Invalid date format "${rawDateStr}". Expected YYYY-MM-DD.`;
      errBatch.apiDiagnostics = { httpStatus: 400, primaryStatus: 'ERROR', primaryError: errBatch.apiError, activeProvider: 'None', fallbackActivated: false, retrievedCount: 0 };
      errBatch.diagnosticState = classifyPipelineDiagnosticState(errBatch);
      return errBatch;
    }

    const targetDate = rawDateStr || getRelativeIsoDate(0, effectiveTz);
    const todayIso = getRelativeIsoDate(0, effectiveTz);
    const isHistorical = targetDate < todayIso;
    const ttlMs = isHistorical ? 10 * 60 * 1000 : 60 * 1000;
    const cacheKey = `${targetDate}::${effectiveTz}`;
    const cached = resultsDateCache.get(cacheKey);

    if (!options.forceRefresh && cached && (Date.now() - cached.cachedAt) < ttlMs) {
      return cached.batch;
    }

    let rawFixtures = [];
    let apiError = null;
    let fetchedAt = new Date().toISOString();
    let apiDiagnostics = {
      requestedDate: targetDate,
      requestedTimezone: effectiveTz,
      httpStatus: null,
      primaryProvider: 'API-Sports v3',
      primaryStatus: 'UNKNOWN',
      primaryError: null,
      activeProvider: 'API-Sports v3',
      fallbackActivated: false,
      paging: { current: 1, total: 1, pagesFetched: 0 },
      retrievedCount: 0,
      fetchedAt
    };

    if (typeof root.fetch === 'function') {
      try {
        const refreshFlag = options.forceRefresh ? '&refresh=1' : '';
        const endpointUrl = `/api/fixtures?date=${encodeURIComponent(targetDate)}&timezone=${encodeURIComponent(effectiveTz)}${refreshFlag}`;
        const res = await root.fetch(endpointUrl, {
          headers: { 'Accept': 'application/json' }
        });
        apiDiagnostics.httpStatus = res ? res.status : 0;
        if (res && res.ok) {
          const json = await res.json();
          if (json && json.diagnostics) {
            apiDiagnostics = { ...apiDiagnostics, ...json.diagnostics };
          }
          if (json && Array.isArray(json.response)) {
            rawFixtures = json.response;
          }
          if (json && json.fetchedAt) fetchedAt = json.fetchedAt;
          if (json && json.success === false && json.error) {
            apiError = json.error;
          } else if (apiDiagnostics.primaryStatus === 'ERROR' && !apiDiagnostics.fallbackActivated && rawFixtures.length === 0) {
            apiError = apiDiagnostics.primaryError || 'Football data provider returned an error.';
          }
        } else {
          apiError = `Fixtures provider returned HTTP ${res ? res.status : 'error'}`;
          apiDiagnostics.primaryStatus = 'ERROR';
          apiDiagnostics.primaryError = apiError;
        }
      } catch (err) {
        apiError = err && err.message ? err.message : 'Unable to reach fixtures provider';
        apiDiagnostics.httpStatus = 0;
        apiDiagnostics.primaryStatus = 'ERROR';
        apiDiagnostics.primaryError = apiError;
      }
    }

    // Supplement ONLY with already-verified completed matches matching this exact date from PredictionSettlementLedger
    // (Never fabricates unverified fixtures or matches from other dates!)
    if (rawFixtures.length === 0 && !apiError && root.PredictionSettlementLedger && typeof root.PredictionSettlementLedger.getRecentSettledPredictions === 'function') {
      try {
        const ledgerRes = root.PredictionSettlementLedger.getRecentSettledPredictions({
          limit: 100,
          minWindowDays: 365,
          progressive: true,
          now: getNowDate().getTime()
        });
        const ledgerMatches = (ledgerRes && Array.isArray(ledgerRes.records) ? ledgerRes.records : [])
          .filter(r => {
            const dStr = r.kickoffAt ? formatDateInTimezone(r.kickoffAt, effectiveTz) : (r.matchDate ? String(r.matchDate).slice(0, 10) : '');
            return dStr === targetDate && r.scores && Number.isInteger(Number(r.scores.home)) && Number.isInteger(Number(r.scores.away));
          })
          .map(r => ({
            matchId: String(r.matchId || r.predictionId),
            homeTeam: r.homeTeam?.name || '',
            awayTeam: r.awayTeam?.name || '',
            homeLogo: r.homeTeam?.logo || '',
            awayLogo: r.awayTeam?.logo || '',
            competition: r.league || '',
            homeScore: Number(r.scores.home),
            awayScore: Number(r.scores.away),
            status: r.finalStatus || 'FT',
            kickoffAt: r.kickoffAt || `${targetDate}T15:00:00Z`,
            matchDate: targetDate,
            source: 'VERIFIED_SETTLEMENT_LEDGER'
          }));
        rawFixtures = rawFixtures.concat(ledgerMatches);
      } catch (e) {}
    }

    const batch = verifyResultsBatch(rawFixtures, { fetchedAt, timezone: effectiveTz });
    batch.date = targetDate;
    batch.timezone = effectiveTz;
    batch.apiError = apiError;
    batch.apiDiagnostics = {
      ...apiDiagnostics,
      retrievedCount: rawFixtures.length,
      fetchedAt
    };
    batch.diagnosticState = classifyPipelineDiagnosticState(batch);

    if (!apiError) {
      adminState.lastSuccessfulFetchAt = fetchedAt;
    }

    // Never cache failed or errored responses (allows instant recovery on Retry)
    if (!apiError && (rawFixtures.length > 0 || apiDiagnostics.primaryStatus === 'OK' || apiDiagnostics.fallbackActivated)) {
      resultsDateCache.set(cacheKey, { cachedAt: Date.now(), batch });
    }

    return batch;
  }

  // ==========================================================================
  // 6. DETERMINISTIC BRANDED RESULTS GRAPHICS GENERATOR (7 TEMPLATES x 4 SIZES)
  // ==========================================================================

  /**
   * Groups verified matches by competition, respecting optional admin display ordering
   * WITHOUT mutating any underlying match records.
   */
  function groupMatchesForGraphic(verifiedMatches, competitionOrder = [], matchOrderByComp = {}) {
    const groupsMap = new Map();
    for (const m of (Array.isArray(verifiedMatches) ? verifiedMatches : [])) {
      const compName = m.competition || 'Football Competition';
      if (!groupsMap.has(compName)) {
        groupsMap.set(compName, {
          competition: compName,
          meta: m.competitionMeta || resolveCompetitionMeta(compName),
          matches: []
        });
      }
      // Clone reference array only — never mutate original match object
      groupsMap.get(compName).matches.push(m);
    }

    const groups = Array.from(groupsMap.values());

    // Apply non-mutating competition display ordering
    groups.sort((a, b) => {
      const ia = competitionOrder.indexOf(a.competition);
      const ib = competitionOrder.indexOf(b.competition);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      const pa = a.meta ? a.meta.priority : 99;
      const pb = b.meta ? b.meta.priority : 99;
      if (pa !== pb) return pa - pb;
      return a.competition.localeCompare(b.competition);
    });

    // Apply non-mutating match display ordering inside each competition
    for (const g of groups) {
      const customIds = Array.isArray(matchOrderByComp[g.competition]) ? matchOrderByComp[g.competition] : [];
      if (customIds.length > 0) {
        g.matches = g.matches.slice().sort((a, b) => {
          const ia = customIds.indexOf(a.matchId);
          const ib = customIds.indexOf(b.matchId);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return 0;
        });
      }
    }

    return groups;
  }

  function truncateLabel(text, maxLen = 20) {
    const s = String(text || '').trim();
    if (s.length <= maxLen) return s;
    return s.slice(0, Math.max(1, maxLen - 1)).trim() + '…';
  }

  /**
   * Renders the compact DeepPredictBet master circular tri-colour brand emblem SVG snippet
   * (delegating to DeepPredictTemplateBrand for 100% consistency across all Graphic Templates).
   */
  function renderBrandShieldSvg(x, y, size) {
    const brand = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    if (brand && typeof brand.renderCompactBrandEmblemSvg === 'function') {
      return brand.renderCompactBrandEmblemSvg(x, y, size, 'rcEmb');
    }
    const s = size / 48;
    return `
      <g transform="translate(${x}, ${y}) scale(${s.toFixed(3)})" data-brand-standard="deeppredictbet-master-v1" data-brand-asset="compact-emblem">
        <defs>
          <linearGradient id="dpShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#16A34A"/>
            <stop offset="50%" stop-color="#2563EB"/>
            <stop offset="100%" stop-color="#DC2626"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22.5" fill="#070f23" stroke="url(#dpShieldGrad)" stroke-width="3"/>
        <text x="23.5" y="29.5" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="16.5" letter-spacing="-0.4"><tspan fill="#16A34A">D</tspan><tspan fill="#2563EB">P</tspan><tspan fill="#DC2626">B</tspan></text>
        <rect x="11" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#16A34A"/>
        <rect x="20" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#2563EB"/>
        <rect x="29" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#DC2626"/>
      </g>
    `;
  }

  /**
   * Renders a club crest badge inside SVG (uses inline base64 crest if prefetched CORS-safely,
   * otherwise renders a crisp vector monogram shield so PNG canvas export never taints!).
   */
  function renderSvgClubBadge(cx, cy, radius, teamName, crestMap = {}) {
    const inlineDataUri = crestMap && crestMap[teamName];
    const tint = getTeamBadgeTint(teamName);
    const initials = escapeXml(getTeamInitials(teamName));
    const clipId = `clip_${Math.round(cx)}_${Math.round(cy)}_${initials.replace(/[^A-Z0-9]/g, '')}`;

    if (inlineDataUri && /^data:image\//i.test(inlineDataUri)) {
      const d = radius * 2;
      return `
        <g>
          <circle cx="${cx}" cy="${cy}" r="${radius + 2}" fill="#0f172a" stroke="rgba(148,163,184,0.35)" stroke-width="1.5"/>
          <clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${radius}"/></clipPath>
          <image href="${escapeXml(inlineDataUri)}" x="${cx - radius}" y="${cy - radius}" width="${d}" height="${d}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipId})"/>
        </g>
      `;
    }

    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${radius + 1.5}" fill="#0b1224" stroke="${tint}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="${radius - 2.5}" fill="${tint}" fill-opacity="0.22"/>
        <text x="${cx}" y="${cy + Math.round(radius * 0.34)}" text-anchor="middle" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${Math.max(10, Math.round(radius * 0.72))}" font-weight="900" letter-spacing="0.5">${initials}</text>
      </g>
    `;
  }

  function isCompetitionThemedTemplate(templateId, themeOverride) {
    return Boolean(
      COMPETITION_SPECIFIC_TEMPLATES[templateId] ||
      (themeOverride && themeOverride !== 'auto')
    );
  }

  /**
   * Generates 1 or more deterministic vector SVG pages for Completed Results.
   * Delegates competition-specific League Phase templates & explicit theme overrides to
   * window.CompetitionThemeEngine (supporting kickoff-time grouping & adaptive multi-page pagination),
   * while preserving all 7 core templates 100% identically.
   */
  function getStandingsRenderer() {
    return root.StandingsGraphicsRenderer || (typeof globalThis !== 'undefined' ? globalThis.StandingsGraphicsRenderer : null);
  }

  function isStandingsGraphicTemplate(templateId) {
    const sr = getStandingsRenderer();
    return Boolean(sr && typeof sr.isStandingsTemplate === 'function' && sr.isStandingsTemplate(templateId));
  }

  function generateResultsGraphicPages(config = {}) {
    const rawTpl = String(config.template || 'multi_competition_daily');
    if (isStandingsGraphicTemplate(rawTpl)) {
      const sr = getStandingsRenderer();
      return sr.renderStandingsGraphicPages({
        template: rawTpl,
        orientation: config.orientation || 'long_format',
        themeOverride: config.themeOverride || 'auto',
        headline: config.headline || '',
        subtitle: config.subtitle !== undefined && config.subtitle !== 'ACROSS COMPETITIONS' ? config.subtitle : '',
        seasonOverride: config.season || config.seasonOverride || '',
        matchweekOverride: config.round || config.matchweek || config.matchweekOverride || '',
        date: config.date || getRelativeIsoDate(0),
        competitionMeta: config.competitionMeta || null,
        competitionName: config.competitionName || '',
        standingsData: config.standingsData || adminState.standingsData || {},
        multiCompetitions: config.multiCompetitions || adminState.multiStandingsData || [],
        inlineCrestMap: config.inlineCrestMap || adminState.standingsCrestMap || {},
        embedOnly: Boolean(config.embedOnly)
      });
    }
    const themeOverride = config.themeOverride || 'auto';
    if (isCompetitionThemedTemplate(rawTpl, themeOverride) && root.CompetitionThemeEngine && typeof root.CompetitionThemeEngine.renderCompetitionLeaguePhasePages === 'function') {
      const rawMatches = Array.isArray(config.matches) ? config.matches : [];
      const completedMatches = rawMatches.filter(m =>
        m && m.matchId && m.homeTeam && m.awayTeam &&
        Number.isInteger(Number(m.homeScore)) && Number.isInteger(Number(m.awayScore)) &&
        COMPLETED_STATUSES.includes(String(m.status || '').toUpperCase())
      );
      const first = completedMatches[0] || {};
      return root.CompetitionThemeEngine.renderCompetitionLeaguePhasePages({
        mode: 'RESULTS',
        template: rawTpl,
        orientation: config.orientation === '1080xAuto' ? 'long_format' : (config.orientation || 'portrait_4_5'),
        themeOverride,
        timezone: config.timezone || 'UTC',
        date: config.date || getRelativeIsoDate(0),
        headline: config.headline || '',
        subtitle: config.subtitle !== undefined && config.subtitle !== 'ACROSS COMPETITIONS' ? config.subtitle : '',
        season: config.season || '',
        round: config.round || '',
        matchday: config.matchday || '',
        competitionId: config.competitionId ?? first.competitionId ?? first.competitionMeta?.id ?? null,
        competitionSlug: config.competitionSlug || first.competitionSlug || '',
        competitionName: config.competitionName || first.competition || '',
        competitionMeta: config.competitionMeta || first.competitionMeta || null,
        items: completedMatches,
        inlineCrestMap: config.inlineCrestMap || {},
        showVenues: config.showVenues === true
      });
    }
    const single = generateResultsGraphicSvg(config);
    return [{ ...single, pageNumber: 1, totalPages: 1 }];
  }

  /**
   * Generates deterministic vector SVG markup for any of the 7 core templates or 3 competition-specific templates.
   * Uses ONLY actual verified text, scores, team names, and competitions. Never fabricates data.
   */
  function generateResultsGraphicSvg(config = {}) {
    if (isStandingsGraphicTemplate(config.template)) {
      const pages = generateResultsGraphicPages(config);
      const idx = Math.min(Math.max(0, Number(config.pageIndex || 0)), pages.length - 1);
      return pages[idx] || pages[0];
    }
    if (isCompetitionThemedTemplate(config.template, config.themeOverride) && root.CompetitionThemeEngine && typeof root.CompetitionThemeEngine.renderCompetitionLeaguePhasePages === 'function') {
      const pages = generateResultsGraphicPages(config);
      const idx = Math.min(Math.max(0, Number(config.pageIndex || 0)), pages.length - 1);
      return pages[idx] || pages[0];
    }
    const templateId = GRAPHIC_TEMPLATES[config.template] ? config.template : 'multi_competition_daily';
    const rawOrientation = config.orientation === '1080xAuto' ? 'long_format' : config.orientation;
    const dimKey = EXPORT_DIMENSIONS[rawOrientation]
      ? rawOrientation
      : (GRAPHIC_TEMPLATES[templateId].defaultOrientation || 'portrait_4_5');
    const dim = EXPORT_DIMENSIONS[dimKey];
    const isAutoHeight = Boolean(dim.dynamicHeight || dim.height == null);
    const W = dim.width;

    // Strictly ensure only verified completed matches enter the graphic
    const rawMatches = Array.isArray(config.matches) ? config.matches : [];
    const completedMatches = rawMatches.filter(m =>
      m && m.matchId && m.homeTeam && m.awayTeam &&
      Number.isInteger(Number(m.homeScore)) && Number.isInteger(Number(m.awayScore)) &&
      COMPLETED_STATUSES.includes(String(m.status || '').toUpperCase())
    );

    const groups = groupMatchesForGraphic(
      completedMatches,
      Array.isArray(config.competitionOrder) ? config.competitionOrder : [],
      config.matchOrderByComp || {}
    );

    const dateIso = config.date || getRelativeIsoDate(0);
    const displayDate = formatDisplayDate(dateIso);
    const weekday = getWeekdayUpper(dateIso);

    const defaultHeadline = templateId === 'single_league' && groups[0]
      ? `${groups[0].competition.toUpperCase()} RESULTS`
      : (templateId === 'single_match_card' && completedMatches[0]
        ? 'FULL-TIME MATCH RESULT'
        : `${weekday} FOOTBALL RESULTS`);

    const headline = String(config.headline || defaultHeadline).trim().toUpperCase();
    const subtitle = String(
      config.subtitle !== undefined
        ? config.subtitle
        : (templateId === 'single_league' && groups[0]
          ? `${displayDate} · VERIFIED FULL-TIME SCORES`
          : `ACROSS COMPETITIONS · ${displayDate}`)
    ).trim().toUpperCase();

    const crestMap = config.inlineCrestMap || {};
    const isLandscape = !isAutoHeight && (W > (dim.height || 0));
    const padX = Math.round(W * 0.048);

    // Compute truthful matchday stats purely from the verified matches inside this graphic
    const totalMatches = completedMatches.length;
    const totalGoals = completedMatches.reduce((s, m) => s + Number(m.homeScore) + Number(m.awayScore), 0);
    const homeWins = completedMatches.filter(m => Number(m.homeScore) > Number(m.awayScore)).length;
    const draws = completedMatches.filter(m => Number(m.homeScore) === Number(m.awayScore)).length;
    const awayWins = completedMatches.filter(m => Number(m.homeScore) < Number(m.awayScore)).length;

    // Pre-compute vertical chrome & exact Full-Slate auto-expanding height (ZERO arbitrary cap / ZERO truncation!)
    const headerTop = templateId === 'vertical_social' ? 68 : 42;
    const titleY = headerTop + 104;
    const baseContentTopY = titleY + 66 + (templateId === 'matchday_summary' && totalMatches > 0 ? 94 : 0);
    let totalOverflowCount = 0;
    const footerHeight = templateId === 'vertical_social' ? 110 : 84;

    const fullSlateHeaderH = templateId === 'single_league' ? 54 : 44;
    const fullSlateRowH = templateId === 'single_league' ? 72 : 64;
    const fullSlateCompGap = 16;

    let H = dim.height || 1350;
    if (isAutoHeight) {
      if (completedMatches.length === 0) {
        H = Math.max(960, baseContentTopY + 300 + footerHeight);
      } else if (templateId === 'single_match_card') {
        H = Math.max(1080, baseContentTopY + 24 + 540 + 36 + footerHeight);
      } else {
        let neededContentH = 0;
        for (const g of groups) {
          neededContentH += fullSlateHeaderH + 8 + (g.matches.length * fullSlateRowH) + (fullSlateCompGap - 4);
        }
        H = Math.max(960, baseContentTopY + neededContentH + 28 + footerHeight);
      }
    }

    // Shared Premium DeepPredictBet Dark Background + Royal Green/Blue/Red Subtle Neon Glows
    let svgBody = `
      <defs>
        <linearGradient id="dpBgMain" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#050a16"/>
          <stop offset="52%" stop-color="#0a1428"/>
          <stop offset="100%" stop-color="#050914"/>
        </linearGradient>
        <radialGradient id="glowGreen" cx="14%" cy="10%" r="48%">
          <stop offset="0%" stop-color="#10b981" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#10b981" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="glowBlue" cx="86%" cy="14%" r="50%">
          <stop offset="0%" stop-color="#2563eb" stop-opacity="0.26"/>
          <stop offset="100%" stop-color="#2563eb" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="glowRed" cx="50%" cy="94%" r="48%">
          <stop offset="0%" stop-color="#ef4444" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="dpTriAccent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#16A34A"/>
          <stop offset="50%" stop-color="#2563EB"/>
          <stop offset="100%" stop-color="#DC2626"/>
        </linearGradient>
        <linearGradient id="scorePillBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f2544"/>
          <stop offset="100%" stop-color="#0a162c"/>
        </linearGradient>
      </defs>

      <!-- Canvas Backdrop -->
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpBgMain)"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#glowGreen)"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#glowBlue)"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#glowRed)"/>

      <!-- Subtle Geometric Pitch Grid Lines -->
      <rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="26" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="1.5"/>
      <rect x="0" y="0" width="${W}" height="7" fill="url(#dpTriAccent)"/>
    `;

    // Brand Header Bar (Master DeepPredictBet Identity — Zero Third-Party Watermarks)
    const brandApi = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    svgBody += brandApi && typeof brandApi.renderHeaderBrandLockupSvg === 'function'
      ? brandApi.renderHeaderBrandLockupSvg(padX, headerTop, {
          emblemSize: 46,
          subtitle: 'VERIFIED FOOTBALL RESULTS CENTRE',
          subtitleColor: '#94a3b8',
          uniqueId: 'rcHdr'
        })
      : `${renderBrandShieldSvg(padX, headerTop, 46)}
        <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="header-lockup">
          <text x="${padX + 58}" y="${headerTop + 25}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="25" font-weight="900" font-style="italic" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan></text>
          <text x="${padX + 58}" y="${headerTop + 44}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing="1.9">VERIFIED FOOTBALL RESULTS CENTRE</text>
        </g>`;
    svgBody += `
      <!-- Verified Date Pill (Top Right) -->
      <rect x="${W - padX - 250}" y="${headerTop + 4}" width="250" height="38" rx="19" fill="${completedMatches.length > 0 ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.14)'}" stroke="${completedMatches.length > 0 ? 'rgba(16,185,129,0.45)' : 'rgba(245,158,11,0.5)'}" stroke-width="1.5"/>
      <text x="${W - padX - 125}" y="${headerTop + 28}" text-anchor="middle" fill="${completedMatches.length > 0 ? '#34d399' : '#fbbf24'}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2">${completedMatches.length > 0 ? `✓ VERIFIED · ${escapeXml(displayDate)}` : `0 SELECTED · ${escapeXml(displayDate)}`}</text>
    `;

    // Headline + Subtitle Block
    const headlineSize = isLandscape ? 42 : (headline.length > 28 ? 38 : 48);
    svgBody += `
      <text x="${W / 2}" y="${titleY}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${headlineSize}" font-weight="900" letter-spacing="1.8">${escapeXml(headline)}</text>
      <rect x="${W / 2 - 140}" y="${titleY + 14}" width="280" height="4" rx="2" fill="url(#dpTriAccent)"/>
      <text x="${W / 2}" y="${titleY + 42}" text-anchor="middle" fill="#93c5fd" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" letter-spacing="3.2">${escapeXml(subtitle)}</text>
    `;

    let contentTopY = titleY + 66;
    const contentBottomY = H - footerHeight - 20;

    // Optional Matchday Summary KPI Bar (for matchday_summary template)
    if (templateId === 'matchday_summary' && totalMatches > 0) {
      const kpiW = (W - padX * 2 - 36) / 4;
      const kpis = [
        { label: 'VERIFIED MATCHES', value: String(totalMatches), color: '#38bdf8' },
        { label: 'TOTAL GOALS', value: String(totalGoals), color: '#10b981' },
        { label: 'HOME / AWAY WINS', value: `${homeWins} / ${awayWins}`, color: '#f59e0b' },
        { label: 'DRAWS', value: String(draws), color: '#c084fc' }
      ];
      kpis.forEach((k, idx) => {
        const kx = padX + idx * (kpiW + 12);
        svgBody += `
          <rect x="${kx}" y="${contentTopY}" width="${kpiW}" height="74" rx="14" fill="rgba(15,23,42,0.85)" stroke="rgba(148,163,184,0.22)" stroke-width="1.2"/>
          <text x="${kx + kpiW / 2}" y="${contentTopY + 34}" text-anchor="middle" fill="${k.color}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="28" font-weight="900">${escapeXml(k.value)}</text>
          <text x="${kx + kpiW / 2}" y="${contentTopY + 56}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="1.1">${escapeXml(k.label)}</text>
        `;
      });
      contentTopY += 94;
    }

    // Empty Verified Matches Guard
    if (completedMatches.length === 0) {
      svgBody += `
        <rect x="${padX}" y="${contentTopY + 40}" width="${W - padX * 2}" height="220" rx="20" fill="rgba(15,23,42,0.8)" stroke="rgba(148,163,184,0.25)" stroke-width="1.5"/>
        <text x="${W / 2}" y="${contentTopY + 135}" text-anchor="middle" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" font-weight="800">NO VERIFIED FULL-TIME RESULTS SELECTED</text>
        <text x="${W / 2}" y="${contentTopY + 174}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16" font-weight="600">Select one or more verified completed (FT / AET / PEN) fixtures to render this graphic.</text>
      `;
    } else if (templateId === 'single_match_card') {
      // TEMPLATE 3: INDIVIDUAL MATCH RESULT CARD (HERO SPOTLIGHT)
      const m = groups[0] && groups[0].matches[0] ? groups[0].matches[0] : completedMatches[0];
      const comp = m.competitionMeta || resolveCompetitionMeta(m.competition);
      const cardY = contentTopY + 24;
      const cardH = Math.min(540, contentBottomY - cardY);
      const cardW = W - padX * 2;
      const midX = W / 2;
      const midY = cardY + cardH * 0.52;

      svgBody += `
        <rect x="${padX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="28" fill="rgba(12,22,43,0.9)" stroke="${comp.accent}" stroke-width="2.5"/>
        <rect x="${padX + 24}" y="${cardY + 24}" width="${cardW - 48}" height="52" rx="14" fill="${comp.accent}" fill-opacity="0.22" stroke="${comp.accent}" stroke-width="1.4"/>
        <text x="${midX}" y="${cardY + 57}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" letter-spacing="2">${escapeXml(comp.name.toUpperCase())}</text>

        <!-- Home Club -->
        ${renderSvgClubBadge(padX + cardW * 0.22, midY - 30, 56, m.homeTeam, crestMap)}
        <text x="${padX + cardW * 0.22}" y="${midY + 66}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="28" font-weight="900">${escapeXml(truncateLabel(m.homeTeam, 18))}</text>
        <text x="${padX + cardW * 0.22}" y="${midY + 94}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="1.5">HOME</text>

        <!-- Central Scoreboard -->
        <rect x="${midX - 115}" y="${midY - 70}" width="230" height="114" rx="22" fill="url(#scorePillBg)" stroke="url(#dpTriAccent)" stroke-width="2.5"/>
        <text x="${midX}" y="${midY + 8}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="68" font-weight="900" letter-spacing="4">${m.homeScore} - ${m.awayScore}</text>
        <rect x="${midX - 64}" y="${midY + 58}" width="128" height="32" rx="16" fill="rgba(16,185,129,0.2)" stroke="#10b981" stroke-width="1.4"/>
        <text x="${midX}" y="${midY + 79}" text-anchor="middle" fill="#34d399" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="900" letter-spacing="1.4">${escapeXml(m.status === 'FT' ? 'FULL TIME' : m.status)}</text>
        ${m.halfTimeScore ? `<text x="${midX}" y="${midY + 118}" text-anchor="middle" fill="#cbd5e1" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15" font-weight="700">HALF TIME: ${m.halfTimeScore.home} - ${m.halfTimeScore.away}</text>` : ''}

        <!-- Away Club -->
        ${renderSvgClubBadge(padX + cardW * 0.78, midY - 30, 56, m.awayTeam, crestMap)}
        <text x="${padX + cardW * 0.78}" y="${midY + 66}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="28" font-weight="900">${escapeXml(truncateLabel(m.awayTeam, 18))}</text>
        <text x="${padX + cardW * 0.78}" y="${midY + 94}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="1.5">AWAY</text>
      `;
    } else {
      // MULTI-COMPETITION / SINGLE LEAGUE / MATCHDAY SUMMARY / CUSTOM ROUNDUP / VERTICAL / HORIZONTAL BANNER
      const availableH = Math.max(260, contentBottomY - contentTopY);
      const useTwoColumns = isLandscape && (groups.length > 1 || completedMatches.length > 4);

      if (useTwoColumns) {
        // Balanced 2-column distribution for Horizontal 16:9 banners
        const colGap = 28;
        const colW = (W - padX * 2 - colGap) / 2;
        const leftGroups = [];
        const rightGroups = [];
        let leftWeight = 0;
        let rightWeight = 0;

        for (const g of groups) {
          const w = 1.6 + g.matches.length;
          if (leftWeight <= rightWeight) {
            leftGroups.push(g);
            leftWeight += w;
          } else {
            rightGroups.push(g);
            rightWeight += w;
          }
        }

        const renderColumn = (colGroups, startX) => {
          const totalItems = colGroups.reduce((sum, g) => sum + g.matches.length, 0);
          const totalHeaders = colGroups.length;
          const compGap = 14;
          const headerH = 38;
          const maxRowH = Math.floor((availableH - totalHeaders * (headerH + compGap)) / Math.max(1, totalItems));
          const rowH = Math.max(38, Math.min(58, maxRowH));
          const badgeR = Math.max(11, Math.min(16, Math.floor(rowH * 0.30)));
          const fontSize = Math.max(14, Math.min(18, Math.floor(rowH * 0.34)));

          let curY = contentTopY;
          for (const g of colGroups) {
            if (curY + headerH > contentBottomY) break;
            const c = g.meta || resolveCompetitionMeta(g.competition);
            svgBody += `
              <rect x="${startX}" y="${curY}" width="${colW}" height="${headerH}" rx="10" fill="${c.accent}" fill-opacity="0.24" stroke="${c.accent}" stroke-width="1.5"/>
              <rect x="${startX}" y="${curY}" width="7" height="${headerH}" rx="3" fill="${c.accent}"/>
              <text x="${startX + 20}" y="${curY + 25}" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16" font-weight="900" letter-spacing="1.4">${escapeXml(g.competition.toUpperCase())}</text>
              <text x="${startX + colW - 14}" y="${curY + 24}" text-anchor="end" fill="#cbd5e1" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="12" font-weight="800">${g.matches.length} FT</text>
            `;
            curY += headerH + 6;

            for (const m of g.matches) {
              if (curY + rowH > contentBottomY) break;
              const midX = startX + colW / 2;
              const cy = curY + rowH / 2;
              svgBody += `
                <rect x="${startX}" y="${curY}" width="${colW}" height="${rowH - 4}" rx="10" fill="rgba(15,23,42,0.82)" stroke="rgba(148,163,184,0.16)" stroke-width="1"/>
                ${renderSvgClubBadge(startX + 24, cy - 2, badgeR, m.homeTeam, crestMap)}
                <text x="${midX - 58}" y="${cy + 4}" text-anchor="end" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${fontSize}" font-weight="800">${escapeXml(truncateLabel(m.homeTeam, 16))}</text>
                <rect x="${midX - 46}" y="${curY + 5}" width="92" height="${rowH - 14}" rx="8" fill="url(#scorePillBg)" stroke="${c.accent}" stroke-width="1.4"/>
                <text x="${midX}" y="${cy + 5}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${fontSize + 4}" font-weight="900">${m.homeScore} - ${m.awayScore}</text>
                <text x="${midX + 58}" y="${cy + 4}" text-anchor="start" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${fontSize}" font-weight="800">${escapeXml(truncateLabel(m.awayTeam, 16))}</text>
                ${renderSvgClubBadge(startX + colW - 24, cy - 2, badgeR, m.awayTeam, crestMap)}
              `;
              curY += rowH;
            }
            curY += 10;
          }
        };

        renderColumn(leftGroups, padX);
        renderColumn(rightGroups, padX + colW + colGap);
      } else {
        // Single-column high-impact sports-media layout (Portrait 4:5, Vertical 9:16, Square 1:1 & Full-Slate Auto Height)
        const boardW = W - padX * 2;
        const totalRows = groups.reduce((sum, g) => sum + g.matches.length, 0);
        const totalHeaders = groups.length;
        const headerH = isAutoHeight ? fullSlateHeaderH : (templateId === 'single_league' ? 54 : 44);
        const compGap = isAutoHeight ? fullSlateCompGap : 16;
        const maxRowH = Math.floor((availableH - totalHeaders * (headerH + compGap)) / Math.max(1, totalRows));
        const rowH = isAutoHeight
          ? fullSlateRowH
          : Math.max(46, Math.min(templateId === 'single_league' ? 76 : 68, maxRowH));
        const badgeR = Math.max(14, Math.min(20, Math.floor(rowH * 0.30)));
        const teamFontSize = Math.max(16, Math.min(23, Math.floor(rowH * 0.34)));
        const scoreFontSize = Math.max(20, Math.min(28, Math.floor(rowH * 0.42)));

        let curY = contentTopY;
        let overflowCount = 0;

        for (const g of groups) {
          if (!isAutoHeight && curY + headerH + rowH > contentBottomY) {
            overflowCount += g.matches.length;
            continue;
          }
          const c = g.meta || resolveCompetitionMeta(g.competition);
          const gradId = `compGrad_${c.key.replace(/[^a-z0-9]/g, '')}_${Math.round(curY)}`;

          svgBody += `
            <defs>
              <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.92"/>
                <stop offset="100%" stop-color="${c.accentEnd}" stop-opacity="0.72"/>
              </linearGradient>
            </defs>
            <rect x="${padX}" y="${curY}" width="${boardW}" height="${headerH}" rx="12" fill="url(#${gradId})" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
            <text x="${padX + 22}" y="${curY + Math.round(headerH * 0.65)}" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${headerH > 48 ? 22 : 19}" font-weight="900" letter-spacing="1.6">${escapeXml(g.competition.toUpperCase())}</text>
            <text x="${padX + boardW - 20}" y="${curY + Math.round(headerH * 0.64)}" text-anchor="end" fill="rgba(255,255,255,0.9)" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1">${escapeXml(c.country ? c.country.toUpperCase() + ' · ' : '')}${g.matches.length} ${g.matches.length === 1 ? 'MATCH' : 'MATCHES'}</text>
          `;
          curY += headerH + 8;

          for (const m of g.matches) {
            if (!isAutoHeight && curY + rowH > contentBottomY) {
              overflowCount++;
              continue;
            }
            const midX = W / 2;
            const cy = curY + (rowH - 6) / 2;
            const scoreBoxW = 126;
            const statusTag = m.status !== 'FT' ? m.status : '';

            svgBody += `
              <rect x="${padX}" y="${curY}" width="${boardW}" height="${rowH - 6}" rx="13" fill="rgba(13,23,44,0.88)" stroke="rgba(148,163,184,0.18)" stroke-width="1.2"/>
              <rect x="${padX}" y="${curY}" width="5" height="${rowH - 6}" rx="2.5" fill="${c.accent}"/>

              <!-- Home Team Crest & Name -->
              ${renderSvgClubBadge(padX + 34, cy, badgeR, m.homeTeam, crestMap)}
              <text x="${midX - scoreBoxW / 2 - 20}" y="${cy + Math.round(teamFontSize * 0.34)}" text-anchor="end" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${teamFontSize}" font-weight="800">${escapeXml(truncateLabel(m.homeTeam, 20))}</text>

              <!-- Crisp Central Score Panel -->
              <rect x="${midX - scoreBoxW / 2}" y="${curY + 6}" width="${scoreBoxW}" height="${rowH - 18}" rx="10" fill="url(#scorePillBg)" stroke="${c.accent}" stroke-width="1.8"/>
              <text x="${midX}" y="${cy + Math.round(scoreFontSize * 0.34)}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${scoreFontSize}" font-weight="900" letter-spacing="2">${m.homeScore} - ${m.awayScore}</text>
              ${statusTag ? `<text x="${midX}" y="${curY + rowH - 12}" text-anchor="middle" fill="#34d399" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="10" font-weight="900">${escapeXml(statusTag)}</text>` : ''}

              <!-- Away Team Name & Crest -->
              <text x="${midX + scoreBoxW / 2 + 20}" y="${cy + Math.round(teamFontSize * 0.34)}" text-anchor="start" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${teamFontSize}" font-weight="800">${escapeXml(truncateLabel(m.awayTeam, 20))}</text>
              ${renderSvgClubBadge(padX + boardW - 34, cy, badgeR, m.awayTeam, crestMap)}
            `;
            curY += rowH;
          }
          curY += compGap - 4;
        }

        totalOverflowCount = overflowCount;
        if (overflowCount > 0) {
          svgBody += `
            <text x="${W / 2}" y="${contentBottomY - 4}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="700">+ ${overflowCount} more verified result${overflowCount === 1 ? '' : 's'} at deeppredictbet.com/results</text>
          `;
        }
      }
    }

    // Professional Branded DeepPredictBet Footer (Standardised Master Identity)
    const footerY = H - footerHeight;
    const rcFooterLeft = brandApi && typeof brandApi.renderFooterBrandLockupSvg === 'function'
      ? brandApi.renderFooterBrandLockupSvg(padX, footerY + 14, { emblemSize: 28, fontSize: 19.5, suffix: '.COM/RESULTS', suffixFill: '#e2e8f0', uniqueId: 'rcFtr' })
      : `<text x="${padX}" y="${footerY + 38}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="19.5" font-weight="900" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#e2e8f0">.COM/RESULTS</tspan></text>`;
    const rcHandleTspans = brandApi && typeof brandApi.renderBrandedHandleTspans === 'function'
      ? brandApi.renderBrandedHandleTspans('', ' · t.me/DeepPredictBetFree', '#cbd5e1')
      : `<tspan fill="#cbd5e1">@</tspan><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#cbd5e1"> · t.me/DeepPredictBetFree</tspan>`;
    svgBody += `
      <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="footer-bar">
        <rect x="0" y="${footerY}" width="${W}" height="${footerHeight}" fill="rgba(5,10,22,0.94)"/>
        <rect x="0" y="${footerY}" width="${W}" height="3" fill="url(#dpTriAccent)"/>
        ${rcFooterLeft}
        <text x="${padX}" y="${footerY + 64}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="700">deeppredictbet.com/results · AI Football Intelligence · Verified Scores &amp; Audited Prediction Ledger · 18+</text>
        <text x="${W - padX}" y="${footerY + 38}" text-anchor="end" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="800">${rcHandleTspans}</text>
        <text x="${W - padX}" y="${footerY + 64}" text-anchor="end" fill="#64748b" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700">Template: ${escapeXml(GRAPHIC_TEMPLATES[templateId].name)} (${W}×${H})</text>
      </g>
    `;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(headline)}">${svgBody}</svg>`;

    return {
      svg,
      width: W,
      height: H,
      autoHeight: isAutoHeight,
      overflowCount: totalOverflowCount,
      template: templateId,
      orientation: dimKey,
      headline,
      subtitle,
      date: dateIso,
      matchCount: completedMatches.length,
      competitions: groups.map(g => g.competition),
      groups
    };
  }

  /**
   * Attempts CORS-safe image prefetch -> data URI cache so Canvas PNG export never fails with SecurityError.
   */
  async function preloadCrestsAsInlineDataUris(matches = [], competitionLogoUrl = '') {
    const result = {};
    if (typeof root.fetch !== 'function' || typeof FileReader === 'undefined') {
      return result;
    }

    const uniquePairs = new Map();
    if (competitionLogoUrl && /^https?:\/\//i.test(competitionLogoUrl)) {
      uniquePairs.set('__COMP_LOGO__', competitionLogoUrl);
    }
    for (const m of matches) {
      if (m.homeTeam && m.homeLogo && !uniquePairs.has(m.homeTeam)) uniquePairs.set(m.homeTeam, m.homeLogo);
      if (m.awayTeam && m.awayLogo && !uniquePairs.has(m.awayTeam)) uniquePairs.set(m.awayTeam, m.awayLogo);
      if (!uniquePairs.has('__COMP_LOGO__') && m.competitionMeta && m.competitionMeta.logoUrl && /^https?:\/\//i.test(m.competitionMeta.logoUrl)) {
        uniquePairs.set('__COMP_LOGO__', m.competitionMeta.logoUrl);
      }
    }

    await Promise.allSettled(Array.from(uniquePairs.entries()).map(async ([teamName, logoUrl]) => {
      if (/^data:image\//i.test(logoUrl)) {
        result[teamName] = logoUrl;
        return;
      }
      if (crestDataUriCache.has(logoUrl)) {
        const cached = crestDataUriCache.get(logoUrl);
        if (cached) result[teamName] = cached;
        return;
      }
      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;
        const res = await root.fetch(logoUrl, { mode: 'cors', signal: controller ? controller.signal : undefined });
        if (timer) clearTimeout(timer);
        if (!res || !res.ok) {
          crestDataUriCache.set(logoUrl, null);
          return;
        }
        const blob = await res.blob();
        const dataUri = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
        crestDataUriCache.set(logoUrl, dataUri);
        if (dataUri) result[teamName] = dataUri;
      } catch (e) {
        crestDataUriCache.set(logoUrl, null);
      }
    }));

    return result;
  }

  /**
   * Rasterizes the deterministic SVG graphic into a crisp full-resolution PNG data URL via HTML5 Canvas.
   */
  async function renderResultsGraphicPngDataUrl(config = {}) {
    const standingsMode = isStandingsGraphicTemplate(config.template);
    const sr = getStandingsRenderer();
    let inlineCrestMap = config.inlineCrestMap || null;

    if (standingsMode && sr && typeof sr.preloadStandingsCrestsAsDataUris === 'function') {
      const sData = config.standingsData || adminState.standingsData || {};
      const mData = config.multiCompetitions || adminState.multiStandingsData || [];
      if (!inlineCrestMap || Object.keys(inlineCrestMap).length === 0) {
        const preloaded = await sr.preloadStandingsCrestsAsDataUris(sData, mData);
        inlineCrestMap = { ...(adminState.standingsCrestMap || {}), ...(preloaded || {}) };
        adminState.standingsCrestMap = inlineCrestMap;
        if (preloaded && preloaded.__audit) adminState.standingsLogoAudit = preloaded.__audit;
      }
    } else if (!inlineCrestMap) {
      const compLogoUrl = (config.competitionMeta && config.competitionMeta.logoUrl) || '';
      inlineCrestMap = await preloadCrestsAsInlineDataUris(config.matches || [], compLogoUrl);
    }

    const rendered = generateResultsGraphicSvg({
      ...config,
      inlineCrestMap: inlineCrestMap || {},
      embedOnly: standingsMode ? true : Boolean(config.embedOnly)
    });
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered.svg)}`;

    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
    if (exporter && typeof exporter.svgToPngBlob === 'function' && typeof document !== 'undefined') {
      const { blob, width, height } = await exporter.svgToPngBlob(rendered.svg, rendered.width, rendered.height, { bgColor: '#050a16' });
      const pngDataUrl = await exporter.blobToDataUrl(blob);
      return {
        ...rendered,
        width,
        height,
        pngBlob: blob,
        pngDataUrl,
        svgDataUrl
      };
    }

    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      // Non-browser fallback (returns SVG data URL cleanly)
      return {
        ...rendered,
        pngBlob: null,
        pngDataUrl: null,
        svgDataUrl
      };
    }

    const svgB64 = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(rendered.svg)))}`;
    const pngDataUrl = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = rendered.width;
          canvas.height = rendered.height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#050a16';
          ctx.fillRect(0, 0, rendered.width, rendered.height);
          ctx.drawImage(img, 0, 0, rendered.width, rendered.height);
          resolve(canvas.toDataURL('image/png'));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Failed to rasterize SVG results graphic'));
      img.src = svgB64;
    });
    return {
      ...rendered,
      pngBlob: null,
      pngDataUrl,
      svgDataUrl
    };
  }

  // ==========================================================================
  // 7. AUTOMATED CAPTION GENERATOR (SECTION 7)
  // ==========================================================================

  /**
   * Builds truthful, publication-ready social captions strictly reflecting the verified
   * competitions and final scores inside the graphic. Never invents stats or outcomes.
   */
  function generateResultsCaption(config = {}) {
    const matches = (Array.isArray(config.matches) ? config.matches : []).filter(m =>
      m && m.matchId && m.homeTeam && m.awayTeam &&
      Number.isInteger(Number(m.homeScore)) && Number.isInteger(Number(m.awayScore)) &&
      COMPLETED_STATUSES.includes(String(m.status || '').toUpperCase())
    );

    const dateIso = config.date || getRelativeIsoDate(0);
    const displayDate = formatDisplayDate(dateIso);
    const weekdayCap = getWeekdayUpper(dateIso).charAt(0) + getWeekdayUpper(dateIso).slice(1).toLowerCase();
    const groups = groupMatchesForGraphic(
      matches,
      Array.isArray(config.competitionOrder) ? config.competitionOrder : [],
      config.matchOrderByComp || {}
    );

    if (matches.length === 0) {
      return {
        fullCaption: `Verified Football Results Centre (${displayDate}) — check live and completed full-time scores at https://deeppredictbet.com/results`,
        xCaption: `Verified Football Results (${displayDate}) — https://deeppredictbet.com/results`,
        headlineSuggestion: `${weekdayCap} Football Results`
      };
    }

    let headlineLine;
    if (config.headline && String(config.headline).trim()) {
      headlineLine = String(config.headline).trim();
    } else if (groups.length === 1) {
      headlineLine = `${groups[0].competition} Results Roundup (${displayDate})`;
    } else {
      headlineLine = `${weekdayCap} Football Results Across Competitions (${displayDate})`;
    }

    const lines = [`⚽ ${headlineLine}`, ''];
    for (const g of groups) {
      const flag = (g.meta && g.meta.flag) || '🏆';
      lines.push(`${flag} ${g.competition}`);
      for (const m of g.matches) {
        const suffix = m.status !== 'FT' ? ` (${m.status})` : '';
        lines.push(`• ${m.homeTeam} ${m.homeScore}–${m.awayScore} ${m.awayTeam}${suffix}`);
      }
      lines.push('');
    }

    lines.push(`📊 Full verified results & audited prediction ledger: https://deeppredictbet.com/results`);
    lines.push('#DeepPredictBet #FootballResults');

    const fullCaption = lines.join('\n').trim();

    // Concise <= 280 char variant for X (Twitter)
    const compNames = groups.map(g => g.competition).slice(0, 3).join(', ');
    const sampleScores = matches.slice(0, 3).map(m => `${m.homeTeam} ${m.homeScore}-${m.awayScore} ${m.awayTeam}`).join(' | ');
    const xBase = `⚽ ${headlineLine}: ${sampleScores}${matches.length > 3 ? ` (+${matches.length - 3} more)` : ''} [${compNames}] https://deeppredictbet.com/results`;
    const xCaption = xBase.length <= 280 ? xBase : `${xBase.slice(0, 240).trim()}… https://deeppredictbet.com/results`;

    return {
      fullCaption,
      xCaption,
      headlineSuggestion: headlineLine,
      competitionsCovered: groups.map(g => g.competition),
      matchCount: matches.length
    };
  }

  // ==========================================================================
  // 8. PUBLIC-FACING FOOTBALL RESULTS CENTRE (SECTIONS 2 & 8)
  // ==========================================================================

  function preserveScrollPosition(renderFn) {
    const scrollY = (typeof window !== 'undefined' && typeof window.scrollY === 'number') ? window.scrollY : 0;
    renderFn();
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' && scrollY > 0) {
      try {
        window.scrollTo(0, scrollY);
      } catch (e) {}
    }
  }

  function buildOurPredictionsSectionHtml(statusFilter = 'ALL', rangeDays = 365) {
    const normFilter = String(statusFilter || 'ALL').toUpperCase().trim();
    const ledgerApi = root.PredictionSettlementLedger || null;

    if (ledgerApi && typeof ledgerApi.syncFromFixturePool === 'function') {
      try { ledgerApi.syncFromFixturePool(root.MATCH_DATA); } catch (e) {}
    }

    const queryRes = (ledgerApi && typeof ledgerApi.getRecentSettledPredictions === 'function')
      ? ledgerApi.getRecentSettledPredictions({
          limit: 100,
          minWindowDays: Number(rangeDays) || 365,
          progressive: Number(rangeDays) >= 365,
          now: getNowDate().getTime()
        })
      : { records: [], wonCount: 0, lostCount: 0, voidCount: 0, underReviewCount: 0, totalCount: 0 };

    const allRecords = Array.isArray(queryRes.records) ? queryRes.records : [];
    const nowMs = getNowDate().getTime();
    const windowMs = Number(rangeDays) < 365 ? Number(rangeDays) * 24 * 60 * 60 * 1000 : Infinity;

    const rangeRecords = windowMs === Infinity
      ? allRecords
      : allRecords.filter(r => {
          const ts = Date.parse(r.settledTimestamp || r.kickoffAt || '');
          return !isNaN(ts) && (nowMs - ts) <= windowMs;
        });

    const filteredRecords = (normFilter === 'ALL' || !normFilter)
      ? rangeRecords
      : rangeRecords.filter(r => String(r.status || '').toUpperCase() === normFilter);

    const wonCount = rangeRecords.filter(r => String(r.status).toUpperCase() === 'WON').length;
    const lostCount = rangeRecords.filter(r => String(r.status).toUpperCase() === 'LOST').length;
    const voidCount = rangeRecords.filter(r => String(r.status).toUpperCase() === 'VOID').length;
    const reviewCount = rangeRecords.filter(r => String(r.status).toUpperCase() === 'UNDER REVIEW').length;
    const pendingCount = rangeRecords.filter(r => String(r.status).toUpperCase() === 'PENDING').length;
    const totalCount = rangeRecords.length;
    const decisiveCount = wonCount + lostCount;
    const winRate = decisiveCount > 0 ? ((wonCount / decisiveCount) * 100).toFixed(1) : '0.0';
    const avgOdds = totalCount > 0
      ? (rangeRecords.reduce((sum, r) => sum + Number(r.odds || 1.80), 0) / totalCount).toFixed(2)
      : '—';

    const formatExplicitDate = (rec) => {
      if (rec.matchDateDisplay) return rec.matchDateDisplay;
      if (ledgerApi && typeof ledgerApi.formatExplicitSettlementDate === 'function') {
        return ledgerApi.formatExplicitSettlementDate(rec.kickoffAt || rec.matchDate || rec.settledTimestamp);
      }
      return formatDisplayDate(rec.kickoffAt || rec.matchDate || rec.settledTimestamp);
    };

    const formatTimestampShort = (iso) => {
      if (!iso) return '—';
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '—';
      return `${formatDisplayDate(iso)} · ${formatKickoffInTimezone(iso, publicState.timezone)}`;
    };

    const statusBadgeHtml = (st) => {
      const s = String(st || 'PENDING').toUpperCase();
      if (s === 'WON') return `<span class="settled-status-badge badge-won">✓ WON</span>`;
      if (s === 'VOID') return `<span class="settled-status-badge badge-void">— VOID</span>`;
      if (s === 'UNDER REVIEW') return `<span class="settled-status-badge badge-review">⏳ UNDER REVIEW</span>`;
      if (s === 'PENDING') return `<span class="settled-status-badge" style="background:rgba(56,189,248,0.16);color:#38bdf8;border:1px solid rgba(56,189,248,0.35);padding:3px 9px;border-radius:999px;font-size:0.72rem;font-weight:800;">⏱ PENDING</span>`;
      return `<span class="settled-status-badge badge-lost">✗ LOST</span>`;
    };

    const rangeLabel = Number(rangeDays) >= 365 ? 'Verified History' : `Last ${rangeDays} Days`;

    return `
      <section id="results-of-our-predictions-section" style="margin-top: 28px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
          <div>
            <div style="display:inline-flex;align-items:center;gap:6px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);color:#34d399;padding:4px 10px;border-radius:999px;font-size:0.7rem;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;margin-bottom:8px;">
              🛡️ Immutable Pre-Kickoff Audit Ledger
            </div>
            <h2 style="font-family:var(--font-display);font-size:1.5rem;font-weight:900;color:#ffffff;margin:0;">
              📊 RESULTS OF OUR PREDICTIONS
            </h2>
            <p id="results-page-summary-line" style="font-size:0.82rem;color:#94a3b8;margin:4px 0 0 0;">
              Showing ${filteredRecords.length} verified settlement${filteredRecords.length === 1 ? '' : 's'} · ${wonCount} Won · ${lostCount} Lost${voidCount > 0 ? ` · ${voidCount} Void` : ''}${reviewCount > 0 ? ` · ${reviewCount} Under Review` : ''}${pendingCount > 0 ? ` · ${pendingCount} Pending` : ''} · ${rangeLabel}
            </p>
          </div>

          <!-- Selectable Date Ranges -->
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${[
              { days: 7, label: '7 Days' },
              { days: 14, label: '14 Days' },
              { days: 30, label: '30 Days' },
              { days: 365, label: 'All Verified' }
            ].map(opt => `
              <button type="button" class="btn ${Number(rangeDays) === opt.days ? 'btn-primary' : 'btn-secondary'}"
                onclick="window.FootballResultsCentreEngine.setPredictionRange(${opt.days})"
                style="font-size:0.74rem;padding:6px 12px;border-radius:8px;">
                ${opt.label}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- KPI Transparency Summary Cards -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:18px;">
          <div class="glass-card" style="padding:15px;border-radius:12px;text-align:center;">
            <span style="font-size:0.72rem;color:#94a3b8;text-transform:uppercase;font-weight:700;">Verified Win Rate</span>
            <div style="font-size:1.7rem;font-weight:900;color:#10b981;font-family:var(--font-display);">${winRate}%</div>
          </div>
          <div class="glass-card" style="padding:15px;border-radius:12px;text-align:center;">
            <span style="font-size:0.72rem;color:#94a3b8;text-transform:uppercase;font-weight:700;">Traceable Settlements</span>
            <div style="font-size:1.7rem;font-weight:900;color:#38bdf8;font-family:var(--font-display);">${totalCount}</div>
          </div>
          <div class="glass-card" style="padding:15px;border-radius:12px;text-align:center;">
            <span style="font-size:0.72rem;color:#94a3b8;text-transform:uppercase;font-weight:700;">Won / Lost (Full Record)</span>
            <div style="font-size:1.7rem;font-weight:900;color:#e2e8f0;font-family:var(--font-display);">${wonCount}W – ${lostCount}L</div>
          </div>
          <div class="glass-card" style="padding:15px;border-radius:12px;text-align:center;">
            <span style="font-size:0.72rem;color:#94a3b8;text-transform:uppercase;font-weight:700;">Average Published Odds</span>
            <div style="font-size:1.7rem;font-weight:900;color:var(--accent-gold,#f59e0b);font-family:var(--font-display);">${avgOdds === '—' ? '—' : '@' + avgOdds}</div>
          </div>
        </div>

        <!-- Status Filter Tabs -->
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <button type="button" class="btn ${normFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('all')" style="font-size:0.76rem;padding:6px 13px;">All (${totalCount})</button>
          <button type="button" class="btn ${normFilter === 'WON' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('WON')" style="font-size:0.76rem;padding:6px 13px;">Won (${wonCount})</button>
          <button type="button" class="btn ${normFilter === 'LOST' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('LOST')" style="font-size:0.76rem;padding:6px 13px;">Lost (${lostCount})</button>
          ${voidCount > 0 ? `<button type="button" class="btn ${normFilter === 'VOID' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('VOID')" style="font-size:0.76rem;padding:6px 13px;">Void (${voidCount})</button>` : ''}
          ${reviewCount > 0 ? `<button type="button" class="btn ${normFilter === 'UNDER REVIEW' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('UNDER REVIEW')" style="font-size:0.76rem;padding:6px 13px;">Under Review (${reviewCount})</button>` : ''}
          ${pendingCount > 0 ? `<button type="button" class="btn ${normFilter === 'PENDING' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('PENDING')" style="font-size:0.76rem;padding:6px 13px;">Pending (${pendingCount})</button>` : ''}
        </div>

        <!-- Traceable Prediction Settlement Ledger Table -->
        <div class="glass-card" style="padding:18px;border-radius:14px;overflow-x:auto;">
          ${filteredRecords.length === 0 ? `
            <div style="padding:26px;text-align:center;color:#94a3b8;font-size:0.86rem;">
              ${escapeHtml(queryRes.emptyMessage || 'No previously published traceable predictions are available in the selected range.')}
            </div>
          ` : `
            <table style="width:100%;border-collapse:collapse;text-align:left;font-size:0.84rem;min-width:740px;">
              <thead>
                <tr style="border-bottom:1px solid rgba(255,255,255,0.1);color:#94a3b8;font-size:0.72rem;text-transform:uppercase;">
                  <th style="padding:10px;">Match Date</th>
                  <th style="padding:10px;">Competition</th>
                  <th style="padding:10px;">Fixture</th>
                  <th style="padding:10px;">Published Prediction &amp; Market</th>
                  <th style="padding:10px;">Published Odds</th>
                  <th style="padding:10px;">Final Outcome</th>
                  <th style="padding:10px;">Settled At</th>
                  <th style="padding:10px;text-align:right;">Settlement</th>
                </tr>
              </thead>
              <tbody>
                ${filteredRecords.map(r => {
                  const homeName = escapeHtml(r.homeTeam?.name || 'Home');
                  const awayName = escapeHtml(r.awayTeam?.name || 'Away');
                  const hScore = r.scores && r.scores.home !== undefined && r.scores.home !== null ? r.scores.home : '—';
                  const aScore = r.scores && r.scores.away !== undefined && r.scores.away !== null ? r.scores.away : '—';
                  const fStatus = escapeHtml(r.finalStatus || 'FT');
                  const pubStamp = r.publishedAt ? `<div style="font-size:0.68rem;color:#64748b;margin-top:2px;">Published: ${escapeHtml(formatTimestampShort(r.publishedAt))}</div>` : '';
                  const matchHref = r.matchId ? `/match/${encodeURIComponent(r.matchId)}` : '/results';
                  return `
                    <tr data-prediction-id="${escapeHtml(r.predictionId || '')}" data-match-id="${escapeHtml(r.matchId || '')}" style="border-bottom:1px solid rgba(255,255,255,0.05);">
                      <td style="padding:11px 10px;color:#94a3b8;font-size:0.78rem;white-space:nowrap;">${escapeHtml(formatExplicitDate(r))}</td>
                      <td style="padding:11px 10px;color:#cbd5e1;font-size:0.8rem;white-space:nowrap;">${escapeHtml(r.leagueEmoji || '⚽')} ${escapeHtml(r.league || 'Competition')}</td>
                      <td style="padding:11px 10px;font-weight:700;color:#ffffff;">
                        <a href="${matchHref}" onclick="if(typeof window.navigateTo==='function'){window.navigateTo('${matchHref}');return false;}" style="color:#ffffff;text-decoration:none;">
                          ${homeName} vs ${awayName}
                        </a>
                      </td>
                      <td style="padding:11px 10px;color:#93c5fd;font-weight:600;">
                        <div>${escapeHtml(r.selection || r.market || 'Match Market')}</div>
                        ${r.market && r.selection && r.market !== r.selection ? `<div style="font-size:0.7rem;color:#94a3b8;">Market: ${escapeHtml(r.market)}</div>` : ''}
                        ${pubStamp}
                      </td>
                      <td style="padding:11px 10px;font-weight:700;color:var(--accent-gold,#f59e0b);white-space:nowrap;">@${Number(r.odds || 1.80).toFixed(2)} <span style="color:#94a3b8;font-weight:500;">(${r.confidence || 80}%)</span></td>
                      <td style="padding:11px 10px;font-weight:800;color:#ffffff;white-space:nowrap;">${fStatus} · ${hScore} - ${aScore}</td>
                      <td style="padding:11px 10px;color:#94a3b8;font-size:0.76rem;white-space:nowrap;">${escapeHtml(formatTimestampShort(r.settledTimestamp))}</td>
                      <td style="padding:11px 10px;text-align:right;white-space:nowrap;">${statusBadgeHtml(r.status)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          `}
        </div>

        <div style="margin-top:12px;padding:12px 16px;border-radius:10px;background:rgba(15,23,42,0.7);border:1px solid rgba(148,163,184,0.16);font-size:0.75rem;color:#94a3b8;line-height:1.5;">
          ⚠️ <strong style="color:#e2e8f0;">Transparency &amp; Responsibility Notice:</strong> Every record above is traced to its pre-kickoff publication timestamp and authoritative match ID. Both winning and losing predictions are permanently retained without post-match alteration. Historical performance is strictly informational and does not guarantee future results. 18+ Gamble Responsibly.
        </div>
      </section>
    `;
  }

  function buildMatchResultsBoardHtml() {
    const batch = publicState.lastData;
    const verified = batch && Array.isArray(batch.verifiedCompleted) ? batch.verifiedCompleted : [];
    const unusual = batch && Array.isArray(batch.nonCompletedOrUnusual) ? batch.nonCompletedOrUnusual : [];
    const allDisplayable = publicState.showUnusualStatuses ? [...verified, ...unusual] : verified;

    // Collect only competitions that actually have verified data for this date (Section 2: do not show competitions with unavailable data)
    const availableCompsMap = new Map();
    for (const m of allDisplayable) {
      if (!availableCompsMap.has(m.competition)) {
        availableCompsMap.set(m.competition, {
          name: m.competition,
          meta: m.competitionMeta || resolveCompetitionMeta(m.competition),
          count: 0
        });
      }
      availableCompsMap.get(m.competition).count++;
    }
    const availableComps = Array.from(availableCompsMap.values()).sort((a, b) => {
      const pa = a.meta ? a.meta.priority : 99;
      const pb = b.meta ? b.meta.priority : 99;
      return pa !== pb ? pa - pb : a.name.localeCompare(b.name);
    });

    const query = String(publicState.searchQuery || '').trim().toLowerCase();
    const filtered = allDisplayable.filter(m => {
      if (publicState.selectedCompetition !== 'ALL' && m.competition !== publicState.selectedCompetition) return false;
      if (query) {
        const hay = `${m.homeTeam} ${m.awayTeam} ${m.competition}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const grouped = groupMatchesForGraphic(filtered);
    const todayIso = getRelativeIsoDate(0);
    const yestIso = getRelativeIsoDate(-1);
    const activeDate = publicState.selectedDate || todayIso;

    return `
      <section id="public-verified-results-board">
        <!-- Date, Competition, Timezone & Search Control Bar -->
        <div class="glass-card" style="padding:18px;border-radius:16px;margin-bottom:20px;border:1px solid rgba(56,189,248,0.22);background:linear-gradient(135deg,rgba(15,23,42,0.92),rgba(12,24,48,0.88));">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:14px;">
            <!-- Date Quick Buttons + Historical Picker -->
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <button type="button" data-date-preset="today"
                onclick="window.FootballResultsCentreEngine.selectPublicDate('${todayIso}', 'today')"
                class="btn ${activeDate === todayIso ? 'btn-primary' : 'btn-secondary'}"
                style="font-size:0.78rem;padding:8px 14px;border-radius:10px;font-weight:800;">
                Today's Results (${escapeHtml(formatDisplayDate(todayIso))})
              </button>
              <button type="button" data-date-preset="yesterday"
                onclick="window.FootballResultsCentreEngine.selectPublicDate('${yestIso}', 'yesterday')"
                class="btn ${activeDate === yestIso ? 'btn-primary' : 'btn-secondary'}"
                style="font-size:0.78rem;padding:8px 14px;border-radius:10px;font-weight:800;">
                Yesterday's Results (${escapeHtml(formatDisplayDate(yestIso))})
              </button>
              <label style="display:inline-flex;align-items:center;gap:6px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.28);padding:5px 10px;border-radius:10px;font-size:0.76rem;color:#cbd5e1;">
                <span>📅 Date:</span>
                <input type="date" id="rc-public-date-picker" value="${escapeHtml(activeDate)}"
                  onchange="window.FootballResultsCentreEngine.selectPublicDate(this.value, 'custom')"
                  style="background:transparent;border:none;color:#ffffff;font-weight:700;font-size:0.78rem;outline:none;">
              </label>
            </div>

            <!-- Timezone & Search -->
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <select id="rc-public-timezone" onchange="window.FootballResultsCentreEngine.setPublicTimezone(this.value)"
                aria-label="Select display timezone"
                style="background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.28);color:#e2e8f0;padding:7px 10px;border-radius:10px;font-size:0.76rem;font-weight:600;">
                ${TIMEZONE_OPTIONS.map(tz => `<option value="${escapeHtml(tz.value)}" ${publicState.timezone === tz.value ? 'selected' : ''}>🕒 ${escapeHtml(tz.label)}</option>`).join('')}
              </select>
              <input type="search" id="rc-public-search" placeholder="Search team or competition..."
                value="${escapeHtml(publicState.searchQuery)}"
                oninput="window.FootballResultsCentreEngine.setPublicSearch(this.value)"
                style="background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.28);color:#ffffff;padding:7px 12px;border-radius:10px;font-size:0.78rem;min-width:190px;">
            </div>
          </div>

          <!-- Competition Filter Chips (Only Verified Available Competitions) -->
          <div id="rc-public-competition-filters" style="display:flex;flex-wrap:wrap;gap:7px;align-items:center;">
            <button type="button" onclick="window.FootballResultsCentreEngine.setPublicCompetition('ALL')"
              class="btn ${publicState.selectedCompetition === 'ALL' ? 'btn-primary' : 'btn-secondary'}"
              style="font-size:0.74rem;padding:5px 12px;border-radius:999px;font-weight:700;">
              All Competitions (${allDisplayable.length})
            </button>
            ${availableComps.map(c => `
              <button type="button" onclick="window.FootballResultsCentreEngine.setPublicCompetition('${escapeHtml(c.name.replace(/'/g, "\\'"))}')"
                class="btn ${publicState.selectedCompetition === c.name ? 'btn-primary' : 'btn-secondary'}"
                style="font-size:0.74rem;padding:5px 12px;border-radius:999px;font-weight:700;border-left:3px solid ${escapeHtml(c.meta.accent)};">
                ${escapeHtml(c.meta.flag)} ${escapeHtml(c.name)} (${c.count})
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Subtle Component-Level Loading Feedback -->
        ${publicState.loading ? `
          <div class="glass-card" style="padding:28px;border-radius:14px;text-align:center;color:#93c5fd;font-size:0.88rem;margin-bottom:18px;">
            ⚽ Loading verified football results for ${escapeHtml(formatDisplayDate(activeDate))}...
          </div>
        ` : ''}

        <!-- Grouped Verified Results Display -->
        ${!publicState.loading && grouped.length === 0 ? `
          <div class="glass-card" style="padding:36px 24px;border-radius:16px;text-align:center;border:1px solid rgba(148,163,184,0.18);">
            <div style="font-size:2rem;margin-bottom:8px;">⚽</div>
            <h3 style="color:#ffffff;font-size:1.05rem;font-weight:800;margin:0 0 6px 0;">
              No Verified Match Results Available for ${escapeHtml(formatDisplayDate(activeDate))}
            </h3>
            <p style="color:#94a3b8;font-size:0.84rem;max-width:540px;margin:0 auto 14px auto;line-height:1.5;">
              ${publicState.lastFetchError
                ? 'Live football results are temporarily unavailable. Please try another date or refresh shortly.'
                : 'Only verified fixtures from our trusted football data provider are displayed. Select another matchday or view our audited prediction settlements below.'}
            </p>
            <button type="button" class="btn btn-primary" onclick="window.FootballResultsCentreEngine.selectPublicDate('${yestIso}', 'yesterday')" style="font-size:0.78rem;padding:8px 16px;">
              View Yesterday's Results (${escapeHtml(formatDisplayDate(yestIso))})
            </button>
          </div>
        ` : ''}

        ${!publicState.loading && grouped.length > 0 ? `
          <div id="rc-public-grouped-results" style="display:flex;flex-direction:column;gap:18px;">
            ${grouped.map(g => {
              const comp = g.meta || resolveCompetitionMeta(g.competition);
              const compLogo = comp.logoUrl
                ? `<img src="${escapeHtml(comp.logoUrl)}" alt="${escapeHtml(g.competition)} logo" width="22" height="22" loading="lazy" style="width:22px;height:22px;object-fit:contain;border-radius:4px;background:rgba(255,255,255,0.92);padding:2px;" onerror="this.style.display='none'">`
                : `<span>${escapeHtml(comp.flag)}</span>`;
              return `
                <div class="glass-card rc-comp-card" data-competition="${escapeHtml(g.competition)}" style="border-radius:16px;overflow:hidden;border:1px solid rgba(148,163,184,0.18);">
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 18px;background:linear-gradient(90deg,${escapeHtml(comp.accent)}33 0%,rgba(15,23,42,0.94) 100%);border-bottom:1px solid ${escapeHtml(comp.accent)}55;">
                    <div style="display:flex;align-items:center;gap:10px;">
                      ${compLogo}
                      <div>
                        <div style="font-weight:900;font-size:0.95rem;color:#ffffff;letter-spacing:0.4px;">${escapeHtml(g.competition)}</div>
                        ${comp.country ? `<div style="font-size:0.7rem;color:#cbd5e1;">${escapeHtml(comp.country)}</div>` : ''}
                      </div>
                    </div>
                    <span style="font-size:0.72rem;font-weight:800;color:#e2e8f0;background:rgba(15,23,42,0.75);padding:4px 10px;border-radius:999px;border:1px solid rgba(255,255,255,0.14);">
                      ${g.matches.length} ${g.matches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>

                  <div style="display:flex;flex-direction:column;">
                    ${g.matches.map(m => {
                      const stInfo = m.statusInfo || STATUS_META[m.status] || { badge: m.status || 'FT', label: m.status, completed: true, tone: 'completed' };
                      const badgeBg = stInfo.tone === 'completed'
                        ? 'rgba(16,185,129,0.16);color:#34d399;border:1px solid rgba(16,185,129,0.38)'
                        : (stInfo.tone === 'live'
                          ? 'rgba(239,68,68,0.18);color:#f87171;border:1px solid rgba(239,68,68,0.4)'
                          : (stInfo.tone === 'unusual'
                            ? 'rgba(245,158,11,0.18);color:#fbbf24;border:1px solid rgba(245,158,11,0.4)'
                            : 'rgba(56,189,248,0.15);color:#38bdf8;border:1px solid rgba(56,189,248,0.35)'));
                      const scoreDisplay = (Number.isInteger(m.homeScore) && Number.isInteger(m.awayScore))
                        ? `${m.homeScore} – ${m.awayScore}`
                        : 'vs';
                      const htText = m.halfTimeScore ? `HT ${m.halfTimeScore.home}–${m.halfTimeScore.away}` : '';
                      const kickoffDisplay = formatKickoffInTimezone(m.kickoffAt, publicState.timezone);
                      const detailUrl = `/match/${encodeURIComponent(m.matchId)}`;
                      return `
                        <div class="rc-match-row" data-match-id="${escapeHtml(m.matchId)}" data-status="${escapeHtml(m.status)}"
                          style="display:grid;grid-template-columns:86px 1fr auto 1fr 110px;gap:10px;align-items:center;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <!-- Kickoff & Status -->
                          <div style="display:flex;flex-direction:column;gap:4px;">
                            <span style="display:inline-block;width:fit-content;padding:2px 7px;border-radius:6px;font-size:0.66rem;font-weight:900;background:${badgeBg};">${escapeHtml(stInfo.badge)}</span>
                            <span style="font-size:0.72rem;color:#94a3b8;font-weight:600;">${escapeHtml(kickoffDisplay)}</span>
                          </div>

                          <!-- Home Team -->
                          <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;text-align:right;min-width:0;">
                            <span style="font-weight:800;color:#ffffff;font-size:0.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(m.homeTeam)}</span>
                            ${renderClubCrestImgHtml(m.homeTeam, m.homeLogo, 24)}
                          </div>

                          <!-- Score Pill -->
                          <div style="display:flex;flex-direction:column;align-items:center;min-width:74px;">
                            <div style="background:rgba(15,23,42,0.95);border:1.5px solid ${escapeHtml(comp.accent)}88;padding:5px 12px;border-radius:10px;font-family:var(--font-display);font-weight:900;font-size:0.98rem;color:#ffffff;letter-spacing:1px;">
                              ${escapeHtml(scoreDisplay)}
                            </div>
                            ${htText ? `<span style="font-size:0.66rem;color:#94a3b8;margin-top:3px;font-weight:700;">${escapeHtml(htText)}</span>` : ''}
                          </div>

                          <!-- Away Team -->
                          <div style="display:flex;align-items:center;justify-content:flex-start;gap:8px;text-align:left;min-width:0;">
                            ${renderClubCrestImgHtml(m.awayTeam, m.awayLogo, 24)}
                            <span style="font-weight:800;color:#ffffff;font-size:0.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(m.awayTeam)}</span>
                          </div>

                          <!-- Match Details Link -->
                          <div style="text-align:right;">
                            <a href="${detailUrl}" onclick="if(typeof window.navigateTo==='function'){window.navigateTo('${detailUrl}');return false;}"
                              style="display:inline-flex;align-items:center;gap:4px;font-size:0.72rem;font-weight:800;color:#38bdf8;text-decoration:none;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.28);padding:5px 10px;border-radius:8px;white-space:nowrap;">
                              Details →
                            </a>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </section>
    `;
  }

  function renderPublicResultsCentreDom() {
    const container = typeof document !== 'undefined' ? document.getElementById('view-results') : null;
    if (!container) return;

    preserveScrollPosition(() => {
      const adminShortcut = isCurrentAdminUser()
        ? `<button type="button" onclick="if(typeof window.navigateTo==='function'){window.navigateTo('/admin');}" class="btn btn-secondary" style="font-size:0.76rem;padding:8px 14px;border-radius:10px;border:1px solid rgba(16,185,129,0.45);color:#34d399;font-weight:800;">🎨 Open Admin Graphics Studio</button>`
        : '';

      container.innerHTML = `
        <style id="dp-results-centre-responsive-css">
          @media (max-width: 720px) {
            #football-results-centre-root .rc-match-row {
              grid-template-columns: 1fr auto 1fr !important;
              gap: 8px !important;
              padding: 12px !important;
            }
            #football-results-centre-root .rc-match-row > div:first-child {
              grid-column: 1 / -1;
              flex-direction: row !important;
              justify-content: space-between;
              align-items: center;
              border-bottom: 1px dashed rgba(255,255,255,0.06);
              padding-bottom: 6px;
            }
            #football-results-centre-root .rc-match-row > div:last-child {
              grid-column: 1 / -1;
              text-align: center !important;
              padding-top: 4px;
            }
          }
        </style>
        <div id="football-results-centre-root" style="max-width:1180px;margin:0 auto;padding-bottom:48px;">
          <!-- Header -->
          <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:14px;margin-bottom:22px;">
            <div>
              <div style="font-size:0.74rem;color:var(--text-secondary,#94a3b8);font-weight:700;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px;">
                <a href="/" onclick="if(typeof window.navigateTo==='function'){window.navigateTo('/');return false;}" style="color:var(--primary,#38bdf8);text-decoration:none;">Home</a> › Football Results Centre
              </div>
              <h1 class="view-panel-title" style="font-family:var(--font-display);font-size:clamp(1.6rem,3vw,2.15rem);font-weight:900;color:#ffffff;margin:0;letter-spacing:0.4px;">
                ⚽ FOOTBALL RESULTS CENTRE
              </h1>
              <p style="font-size:0.86rem;color:#94a3b8;margin:6px 0 0 0;">
                Verified football scores across global competitions &amp; transparent pre-kickoff prediction settlements.
              </p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${adminShortcut}
              <button type="button" onclick="window.FootballResultsCentreEngine.refreshPublicResults()" class="btn btn-secondary" style="font-size:0.76rem;padding:8px 14px;border-radius:10px;font-weight:700;">
                🔄 Refresh Verified Scores
              </button>
            </div>
          </div>

          <!-- Section Navigation Pills (No Popups, Smooth In-Place Switching) -->
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px;border-bottom:1px solid rgba(255,255,255,0.08);padding-bottom:14px;">
            <button type="button" data-rc-tab="match-results"
              onclick="window.FootballResultsCentreEngine.setPublicTab('match-results')"
              class="btn ${publicState.activeTab === 'match-results' ? 'btn-primary' : 'btn-secondary'}"
              style="font-size:0.82rem;padding:9px 18px;border-radius:10px;font-weight:800;">
              ⚽ Verified Match Results
            </button>
            <button type="button" data-rc-tab="upcoming-fixtures"
              onclick="window.FootballResultsCentreEngine.setPublicTab('upcoming-fixtures')"
              class="btn ${publicState.activeTab === 'upcoming-fixtures' ? 'btn-primary' : 'btn-secondary'}"
              style="font-size:0.82rem;padding:9px 18px;border-radius:10px;font-weight:800;">
              📅 Upcoming League Fixtures
            </button>
            <button type="button" data-rc-tab="our-predictions"
              onclick="window.FootballResultsCentreEngine.setPublicTab('our-predictions')"
              class="btn ${publicState.activeTab === 'our-predictions' ? 'btn-primary' : 'btn-secondary'}"
              style="font-size:0.82rem;padding:9px 18px;border-radius:10px;font-weight:800;">
              📊 Results of Our Predictions
            </button>
          </div>

          <!-- Verified Match Results Board -->
          <div style="display:${publicState.activeTab === 'match-results' ? 'block' : 'none'};">
            ${buildMatchResultsBoardHtml()}
          </div>

          <!-- Upcoming League Fixtures Board (Connected to LeagueFixturesGraphics) -->
          <div style="display:${publicState.activeTab === 'upcoming-fixtures' ? 'block' : 'none'};">
            ${(root.LeagueFixturesGraphics && typeof root.LeagueFixturesGraphics.buildPublicUpcomingFixturesHtml === 'function')
              ? root.LeagueFixturesGraphics.buildPublicUpcomingFixturesHtml()
              : '<div class="glass-card" style="padding:24px;text-align:center;color:#94a3b8;border-radius:14px;">Upcoming competition fixtures module initializing...</div>'}
          </div>

          <!-- Results of Our Predictions (Always rendered in DOM for transparency & ledger accessibility) -->
          <div style="display:${publicState.activeTab === 'our-predictions' ? 'block' : 'block'};">
            ${buildOurPredictionsSectionHtml(publicState.predictionStatusFilter, publicState.predictionRangeDays)}
          </div>
        </div>
      `;
    });
  }

  async function renderPublicResultsCentre(predictionFilter = 'all', options = {}) {
    const seq = ++publicFetchSeq;
    if (predictionFilter && typeof predictionFilter === 'string') {
      publicState.predictionStatusFilter = predictionFilter.toUpperCase().trim() || 'ALL';
      if (publicState.predictionStatusFilter !== 'ALL') {
        publicState.activeTab = 'our-predictions';
      }
    }
    if (!publicState.selectedDate) {
      publicState.selectedDate = getRelativeIsoDate(0);
    }

    // Immediate non-blocking render so the page appears instantly with zero full-screen splash
    if (options.initialData) {
      publicState.lastData = verifyResultsBatch(options.initialData, { timezone: publicState.timezone });
      publicState.lastData.date = publicState.selectedDate;
      publicState.lastData.diagnosticState = classifyPipelineDiagnosticState(publicState.lastData);
      publicState.loading = false;
      publicState.lastFetchError = null;
      renderPublicResultsCentreDom();
      return publicState.lastData;
    }

    publicState.loading = !publicState.lastData || publicState.lastData.date !== publicState.selectedDate;
    renderPublicResultsCentreDom();

    try {
      const batch = await fetchResultsForDate(publicState.selectedDate, {
        forceRefresh: !!options.forceRefresh,
        timezone: publicState.timezone
      });
      if (seq !== publicFetchSeq) return batch;
      publicState.lastData = batch;
      publicState.lastFetchError = batch.apiError || null;
    } catch (e) {
      if (seq !== publicFetchSeq) return null;
      publicState.lastFetchError = e && e.message ? e.message : 'Unable to fetch results';
    } finally {
      if (seq === publicFetchSeq) {
        publicState.loading = false;
        renderPublicResultsCentreDom();
      }
    }

    return publicState.lastData;
  }

  // Public UI interactive callbacks
  function selectPublicDate(isoDate, preset = 'custom') {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    publicState.selectedDate = isoDate;
    publicState.datePreset = preset;
    publicState.selectedCompetition = 'ALL';
    publicState.activeTab = 'match-results';
    return renderPublicResultsCentre(publicState.predictionStatusFilter);
  }

  function setPublicCompetition(compName) {
    publicState.selectedCompetition = compName || 'ALL';
    renderPublicResultsCentreDom();
  }

  function setPublicTimezone(tz) {
    publicState.timezone = tz || 'local';
    renderPublicResultsCentreDom();
  }

  function setPublicSearch(query) {
    publicState.searchQuery = String(query || '');
    renderPublicResultsCentreDom();
  }

  function setPublicTab(tab) {
    if (tab === 'our-predictions') publicState.activeTab = 'our-predictions';
    else if (tab === 'upcoming-fixtures') publicState.activeTab = 'upcoming-fixtures';
    else publicState.activeTab = 'match-results';

    renderPublicResultsCentreDom();

    if (publicState.activeTab === 'upcoming-fixtures' && root.LeagueFixturesGraphics && typeof root.LeagueFixturesGraphics.initAdminFixturesMode === 'function') {
      const fState = typeof root.LeagueFixturesGraphics.getState === 'function' ? root.LeagueFixturesGraphics.getState() : null;
      if (!fState || (!fState.lastVerification && !fState.loadingFixtures)) {
        Promise.resolve(root.LeagueFixturesGraphics.initAdminFixturesMode()).then(() => {
          renderPublicResultsCentreDom();
        }).catch(() => {});
      }
    }
  }

  function setPredictionRange(days) {
    publicState.predictionRangeDays = Number(days) || 365;
    renderPublicResultsCentreDom();
  }

  function refreshPublicResults() {
    return renderPublicResultsCentre(publicState.predictionStatusFilter, { forceRefresh: true });
  }

  // ==========================================================================
  // 9. ADMIN RESULTS GRAPHICS STUDIO (SECTIONS 3, 5, 6, 7)
  // ==========================================================================

  function getAdminSelectedVerifiedMatches() {
    const batch = adminState.lastVerification;
    if (!batch || !Array.isArray(batch.verifiedCompleted)) return [];
    return batch.verifiedCompleted.filter(m =>
      adminState.selectedCompetitions.has(m.competition) &&
      !adminState.excludedMatchIds.has(m.matchId)
    );
  }

  function syncAdminPreviewAndCaption(forceRegenerateCaption = false) {
    const selectedMatches = getAdminSelectedVerifiedMatches();
    const dateIso = adminState.selectedDate || getRelativeIsoDate(0);

    const singleMeta = adminState.selectedSingleCompetitionMeta || null;
    const standingsMode = isStandingsGraphicTemplate(adminState.template);
    const pages = generateResultsGraphicPages({
      template: adminState.template,
      orientation: adminState.orientation,
      themeOverride: adminState.themeOverride,
      timezone: adminState.timezone,
      season: adminState.seasonOverride || (standingsMode ? adminState.standingsSeason : '') || (singleMeta && singleMeta.seasonDisplay) || '',
      round: adminState.roundOverride || (standingsMode ? adminState.standingsMatchweek : ''),
      competitionId: singleMeta ? singleMeta.id : undefined,
      competitionSlug: singleMeta ? singleMeta.slug : (standingsMode ? adminState.standingsSlug : ''),
      competitionName: singleMeta ? singleMeta.name : (standingsMode ? (adminState.standingsData?.competition?.name || '') : ''),
      competitionMeta: singleMeta,
      date: dateIso,
      headline: adminState.headline,
      subtitle: adminState.subtitle,
      matches: selectedMatches,
      competitionOrder: adminState.competitionOrder,
      matchOrderByComp: adminState.matchOrderByComp,
      standingsData: adminState.standingsData,
      multiCompetitions: adminState.multiStandingsData,
      inlineCrestMap: standingsMode ? (adminState.standingsCrestMap || {}) : {}
    });

    adminState.lastPages = pages;
    if (adminState.activePageIndex >= pages.length) adminState.activePageIndex = 0;
    const rendered = pages[adminState.activePageIndex] || pages[0];

    adminState.lastSvg = rendered.svg;

    if (forceRegenerateCaption || !adminState.captionManuallyEdited) {
      if (standingsMode && getStandingsRenderer()) {
        const capObj = getStandingsRenderer().generateStandingsCaption({
          template: adminState.template,
          standingsData: adminState.standingsData || {},
          seasonOverride: adminState.seasonOverride || adminState.standingsSeason,
          matchweekOverride: adminState.roundOverride || adminState.standingsMatchweek
        });
        adminState.caption = capObj.fullCaption;
      } else {
        const capObj = generateResultsCaption({
          date: dateIso,
          headline: adminState.headline,
          matches: selectedMatches,
          competitionOrder: adminState.competitionOrder,
          matchOrderByComp: adminState.matchOrderByComp
        });
        adminState.caption = capObj.fullCaption;
      }
    }

    return rendered;
  }

  function buildSharedQueueAndLogsHtml(pubState) {
    return `
            <!-- 6. Scheduled Queue & Publish Logs (with Retry Failed Handling) -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <h4 style="margin:0 0 10px 0;color:#e2e8f0;font-size:0.82rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                6. Scheduled Queue (${(pubState.scheduledQueue || []).filter(q => q.status === 'SCHEDULED').length}) &amp; Publish Logs (${(pubState.publishLogs || []).length})
              </h4>

              ${(pubState.scheduledQueue || []).filter(q => q.status === 'SCHEDULED' || q.status === 'RETRY_PENDING').length > 0 ? `
                <div style="margin-bottom:12px;">
                  <div style="font-size:0.72rem;color:#93c5fd;font-weight:800;margin-bottom:6px;">Scheduled Publications</div>
                  ${(pubState.scheduledQueue || []).filter(q => q.status === 'SCHEDULED' || q.status === 'RETRY_PENDING').slice(0, 5).map(q => `
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.2);margin-bottom:6px;font-size:0.74rem;">
                      <div>
                        <strong style="color:#ffffff;">${escapeHtml(q.headline)}</strong> <span style="font-size:0.64rem;color:#7dd3fc;">[${escapeHtml(q.graphicType || 'RESULTS')}]</span> · <span style="color:#93c5fd;">${escapeHtml(q.scheduledAt)}</span>
                        <div style="font-size:0.68rem;color:#94a3b8;">Channels: ${escapeHtml((q.channels || []).join(', '))} · Status: ${escapeHtml(q.status)}</div>
                      </div>
                      <button type="button" onclick="window.FootballResultsCentreEngine.adminCancelScheduled('${escapeHtml(q.scheduleId)}')" style="background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.4);color:#fca5a5;padding:4px 8px;border-radius:6px;font-size:0.68rem;font-weight:700;cursor:pointer;">Cancel</button>
                    </div>
                  `).join('')}
                </div>
              ` : ''}

              ${(pubState.publishLogs || []).length === 0 ? `
                <div style="font-size:0.76rem;color:#64748b;text-align:center;padding:12px;">No graphics published yet.</div>
              ` : `
                <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
                  ${(pubState.publishLogs || []).slice(0, 10).map(log => {
                    const hasFailed = Object.values(log.channelResults || {}).some(r => r && (r.status === 'FAILED' || r.status === 'UNCERTAIN'));
                    const itemLabel = log.graphicType === 'LEAGUE_FIXTURES' ? `${log.matchCount} fixtures` : `${log.matchCount} matches`;
                    return `
                      <div style="padding:8px 10px;border-radius:8px;background:rgba(9,15,30,0.8);border:1px solid rgba(148,163,184,0.16);font-size:0.74rem;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                        <div>
                          <div style="color:#ffffff;font-weight:800;">${escapeHtml(log.headline)} <span style="color:#7dd3fc;font-size:0.64rem;">[${escapeHtml(log.graphicType || 'RESULTS')}]</span> <span style="color:#34d399;font-size:0.68rem;">[${escapeHtml(log.overallStatus)}]</span></div>
                          <div style="color:#94a3b8;font-size:0.68rem;">${escapeHtml(log.mode)} · ${itemLabel} · ${(log.channels || []).join(', ')} · ${escapeHtml(String(log.createdAt || '').slice(0, 16).replace('T', ' '))}</div>
                        </div>
                        ${hasFailed ? `<button type="button" onclick="window.FootballResultsCentreEngine.adminRetryFailed('${escapeHtml(log.id)}')" style="background:rgba(245,158,11,0.18);border:1px solid rgba(245,158,11,0.5);color:#fcd34d;padding:4px 10px;border-radius:6px;font-size:0.68rem;font-weight:800;cursor:pointer;">↻ Retry Failed</button>` : ''}
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </div>
    `;
  }

  function renderAdminStudioDom(mountContainer) {
    const container = mountContainer || (typeof document !== 'undefined' ? document.getElementById('founder-results-graphics-studio-container') : null);
    if (!container) return;

    if (!isCurrentAdminUser()) {
      container.innerHTML = '';
      return;
    }

    const batch = adminState.lastVerification || { verifiedCompleted: [], nonCompletedOrUnusual: [], flaggedForReview: [], duplicatesRemoved: [], revisionsDetected: [] };
    const allVerified = batch.verifiedCompleted || [];
    const selectedMatches = getAdminSelectedVerifiedMatches();
    const rendered = syncAdminPreviewAndCaption(false);

    // Distinct competitions available in verified batch (ordered by adminState.competitionOrder without mutating source)
    const compGroupsAll = groupMatchesForGraphic(allVerified, adminState.competitionOrder, adminState.matchOrderByComp);
    const pubState = adminState.publisherState || {
      channels: {
        telegram:  { label: 'Telegram', connected: false, publishCapability: 'CHECKING', capabilityNote: 'Loading connection health...' },
        x:         { label: 'X (Twitter)', connected: false, publishCapability: 'CHECKING', capabilityNote: 'Loading connection health...' },
        facebook:  { label: 'Facebook Pages', connected: false, publishCapability: 'CHECKING', capabilityNote: 'Loading connection health...' },
        instagram: { label: 'Instagram', connected: false, publishCapability: 'CHECKING', capabilityNote: 'Loading connection health...' },
        youtube:   { label: 'YouTube', connected: false, publishCapability: 'FORMAT_VIDEO_REQUIRED', capabilityNote: 'Requires video format.' },
        tiktok:    { label: 'TikTok', connected: false, publishCapability: 'FORMAT_VIDEO_REQUIRED', capabilityNote: 'Requires video format.' }
      },
      automationConfig: { autoPublishEnabled: false, emergencyStop: false },
      scheduledQueue: [],
      publishLogs: []
    };

    const autoCfg = pubState.automationConfig || { autoPublishEnabled: false, emergencyStop: false };
    const effectiveAdminTz = resolveEffectiveTimezone(adminState.timezone);
    const todayIso = getRelativeIsoDate(0, effectiveAdminTz);
    const yestIso = getRelativeIsoDate(-1, effectiveAdminTz);
    const activeDate = adminState.selectedDate || todayIso;

    const diagState = batch.diagnosticState || classifyPipelineDiagnosticState(batch);
    const apiDiag = batch.apiDiagnostics || {};
    const breakdown = batch.statusBreakdown || {
      ft: allVerified.filter(m => m.status === 'FT').length,
      aet: allVerified.filter(m => m.status === 'AET').length,
      pen: allVerified.filter(m => m.status === 'PEN').length,
      completedFound: allVerified.length,
      excludedTotal: (batch.nonCompletedOrUnusual || []).length + (batch.flaggedForReview || []).length + (batch.duplicatesRemoved || []).length
    };
    const exclusionReasons = Array.isArray(batch.exclusionReasons) ? batch.exclusionReasons : [];
    const apiStatusLabel = batch.apiError
      ? `FAILED (HTTP ${apiDiag.httpStatus || 'ERR'})`
      : (apiDiag.fallbackActivated
        ? `OK via Verified Fallback (${apiDiag.activeProvider || 'ESPN Official'})`
        : `OK (HTTP ${apiDiag.httpStatus || 200} · ${apiDiag.activeProvider || 'API-Sports v3'})`);

    const statusBannerHtml = adminState.statusMessage ? `
      <div style="margin-bottom:16px;padding:12px 16px;border-radius:10px;font-size:0.82rem;font-weight:700;background:${adminState.statusTone === 'error' ? 'rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.45);color:#fca5a5' : (adminState.statusTone === 'success' ? 'rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:#6ee7b7' : 'rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#bae6fd')};">
        ${escapeHtml(adminState.statusMessage)}
      </div>
    ` : '';

    const isFixturesMode = adminState.studioMode === 'LEAGUE_FIXTURES';

    const modeSwitcherHtml = `
      <div id="rc-admin-studio-mode-switcher" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.1);">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <button type="button" id="rc-studio-mode-results" data-studio-mode="COMPLETED_RESULTS"
            onclick="window.FootballResultsCentreEngine.adminSetStudioMode('COMPLETED_RESULTS')"
            class="btn ${!isFixturesMode ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.8rem;padding:9px 16px;border-radius:10px;font-weight:900;letter-spacing:0.4px;">
            🏁 Completed Results Graphics
          </button>
          <button type="button" id="rc-studio-mode-fixtures" data-studio-mode="LEAGUE_FIXTURES"
            onclick="window.FootballResultsCentreEngine.adminSetStudioMode('LEAGUE_FIXTURES')"
            class="btn ${isFixturesMode ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.8rem;padding:9px 16px;border-radius:10px;font-weight:900;letter-spacing:0.4px;">
            📅 League Fixtures Graphics
          </button>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" onclick="window.FootballResultsCentreEngine.adminRefreshPublisherState()" class="btn btn-secondary" style="font-size:0.74rem;padding:7px 12px;">
            🔄 Sync Channel Health
          </button>
          <button type="button" id="rc-admin-emergency-stop-btn" onclick="window.FootballResultsCentreEngine.adminTriggerEmergencyStop()"
            style="background:rgba(239,68,68,0.18);border:1.5px solid rgba(239,68,68,0.65);color:#fca5a5;font-weight:900;font-size:0.74rem;padding:7px 14px;border-radius:8px;cursor:pointer;">
            🛑 EMERGENCY STOP
          </button>
        </div>
      </div>
    `;

    const emergencyBannerHtml = autoCfg.emergencyStop ? `
      <div style="margin-bottom:18px;padding:14px 18px;border-radius:12px;background:rgba(239,68,68,0.2);border:1.5px solid #ef4444;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="color:#fecaca;font-weight:900;font-size:0.9rem;">🛑 GLOBAL EMERGENCY STOP ACTIVE</div>
          <div style="color:#fca5a5;font-size:0.76rem;">Automatic and scheduled publishing are halted until explicitly cleared by an administrator.</div>
        </div>
        <button type="button" onclick="window.FootballResultsCentreEngine.adminClearEmergencyStop()" style="background:#ef4444;color:#ffffff;border:none;padding:7px 14px;border-radius:8px;font-weight:800;font-size:0.76rem;cursor:pointer;">
          Clear Emergency Stop
        </button>
      </div>
    ` : '';

    if (isFixturesMode && root.LeagueFixturesGraphics && typeof root.LeagueFixturesGraphics.renderAdminLeagueFixturesInnerHtml === 'function') {
      container.innerHTML = `
        <div id="admin-results-graphics-studio" data-active-mode="LEAGUE_FIXTURES" style="background:rgba(10,17,34,0.92);border:1.5px solid rgba(56,189,248,0.4);border-radius:18px;padding:22px;box-shadow:0 12px 36px rgba(0,0,0,0.45);">
          ${modeSwitcherHtml}
          ${statusBannerHtml}
          ${emergencyBannerHtml}
          ${root.LeagueFixturesGraphics.renderAdminLeagueFixturesInnerHtml(pubState)}
          <div style="margin-top:18px;">
            ${buildSharedQueueAndLogsHtml(pubState)}
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div id="admin-results-graphics-studio" data-active-mode="COMPLETED_RESULTS" style="background:rgba(10,17,34,0.92);border:1.5px solid rgba(16,185,129,0.35);border-radius:18px;padding:22px;box-shadow:0 12px 36px rgba(0,0,0,0.45);">
        ${modeSwitcherHtml}
        ${statusBannerHtml}
        ${emergencyBannerHtml}

        ${root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.renderAdminSyncDashboardHtml === 'function'
          ? root.UniversalCompetitionRegistry.renderAdminSyncDashboardHtml({ contextKey: 'results' })
          : ''}

        ${root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.renderUniversalCompetitionSelectorHtml === 'function'
          ? root.UniversalCompetitionRegistry.renderUniversalCompetitionSelectorHtml({
              contextKey: 'results',
              selectedKey: adminState.selectedSingleCompetitionKey,
              showAllCompetitionsReset: true,
              onClearAllExpr: 'window.FootballResultsCentreEngine.adminClearSingleCompetition()',
              onSelectExpr: "window.FootballResultsCentreEngine.adminSelectUniversalCompetition('__KEY__')"
            })
          : ''}

        <!-- Top Control Row: Date, Timezone & Quick Selectors -->
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid rgba(255,255,255,0.08);">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <label style="display:inline-flex;align-items:center;gap:6px;background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.3);padding:6px 12px;border-radius:10px;font-size:0.78rem;color:#e2e8f0;font-weight:700;">
              <span>📅 Matchday Date:</span>
              <input type="date" id="rc-admin-date-input" value="${escapeHtml(activeDate)}"
                onchange="window.FootballResultsCentreEngine.adminLoadDate(this.value)"
                style="background:transparent;border:none;color:#ffffff;font-weight:800;outline:none;">
            </label>
            <select id="rc-admin-timezone-select" aria-label="Admin timezone" onchange="window.FootballResultsCentreEngine.adminSetTimezone(this.value)"
              style="background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 10px;border-radius:10px;font-size:0.74rem;font-weight:700;">
              ${TIMEZONE_OPTIONS.map(tz => `<option value="${escapeHtml(tz.value)}" ${adminState.timezone === tz.value ? 'selected' : ''}>🕒 ${escapeHtml(tz.label)}</option>`).join('')}
            </select>
            <button type="button" onclick="window.FootballResultsCentreEngine.adminLoadDate('${todayIso}')" class="btn btn-secondary" style="font-size:0.74rem;padding:7px 12px;">Today</button>
            <button type="button" onclick="window.FootballResultsCentreEngine.adminLoadDate('${yestIso}')" class="btn btn-secondary" style="font-size:0.74rem;padding:7px 12px;">Yesterday</button>
            <button type="button" onclick="window.FootballResultsCentreEngine.adminLoadDate('${escapeHtml(activeDate)}', null, true)" class="btn btn-secondary" style="font-size:0.74rem;padding:7px 12px;">🔄 Reload Scores</button>
            <button type="button" id="rc-admin-select-all-btn" onclick="window.FootballResultsCentreEngine.adminSelectAllCompleted()" class="btn btn-primary" style="font-size:0.74rem;padding:7px 12px;">
              ✓ Select All Completed (${allVerified.length})
            </button>
          </div>
        </div>

        <!-- Two-Column Workspace: Left Controls | Right Live Preview + Publishing -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:22px;align-items:start;">

          <!-- LEFT COLUMN: Design Controls, Competition & Match Selection, Non-Mutating Reordering -->
          <div style="display:flex;flex-direction:column;gap:16px;">

            <!-- 1. Template, Dimension, Headline & Subtitle -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <h4 style="margin:0 0 12px 0;color:#38bdf8;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                1. Graphic Template &amp; Branded Copy
              </h4>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Graphic Template</label>
                  <select id="rc-admin-template-select" onchange="window.FootballResultsCentreEngine.adminSetTemplate(this.value)"
                    style="width:100%;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                    <optgroup label="🏆 Competition-Specific Templates (League Phase, Domestic &amp; Cups)">
                      ${Object.values(COMPETITION_SPECIFIC_TEMPLATES).map(t => `<option value="${escapeHtml(t.id)}" ${adminState.template === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
                    </optgroup>
                    <optgroup label="Standard Results Templates">
                      ${Object.values(GRAPHIC_TEMPLATES).map(t => `<option value="${escapeHtml(t.id)}" ${adminState.template === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
                    </optgroup>
                    ${getStandingsRenderer() ? `
                    <optgroup label="📊 Standings &amp; Statistical Intelligence (9 Formats)">
                      ${Object.values(getStandingsRenderer().STANDINGS_GRAPHIC_TEMPLATES).map(t => `<option value="${escapeHtml(t.id)}" ${adminState.template === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
                    </optgroup>` : ''}
                  </select>
                </div>
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Export Dimensions</label>
                  <select id="rc-admin-orientation-select" onchange="window.FootballResultsCentreEngine.adminSetOrientation(this.value)"
                    style="width:100%;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                    ${Object.values(EXPORT_DIMENSIONS).map(d => `<option value="${escapeHtml(d.id)}" ${adminState.orientation === d.id ? 'selected' : ''}>${escapeHtml(d.label)}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Colour Theme Override</label>
                  <select id="rc-admin-theme-override" onchange="window.FootballResultsCentreEngine.adminSetThemeOverride(this.value)"
                    style="width:100%;background:#0b1224;border:1px solid rgba(249,115,22,0.45);color:#ffffff;padding:8px;border-radius:8px;font-size:0.76rem;font-weight:700;">
                    <option value="auto" ${adminState.themeOverride === 'auto' ? 'selected' : ''}>✨ Auto (Match Stable Competition ID)</option>
                    ${root.CompetitionThemeEngine ? Object.values(root.CompetitionThemeEngine.COMPETITION_VISUAL_THEMES).map(th => `<option value="${escapeHtml(th.id)}" ${adminState.themeOverride === th.id ? 'selected' : ''}>${escapeHtml(th.label)}</option>`).join('') : ''}
                  </select>
                </div>
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Season / Matchday Override (Optional)</label>
                  <div style="display:flex;gap:6px;">
                    <input type="text" id="rc-admin-season-input" value="${escapeHtml(adminState.seasonOverride)}" placeholder="Auto Season"
                      oninput="window.FootballResultsCentreEngine.adminSetSeasonRound(this.value, null)"
                      style="width:48%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:7px 8px;border-radius:8px;font-size:0.74rem;font-weight:700;">
                    <input type="text" id="rc-admin-round-input" value="${escapeHtml(adminState.roundOverride)}" placeholder="Auto Round"
                      oninput="window.FootballResultsCentreEngine.adminSetSeasonRound(null, this.value)"
                      style="width:52%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:7px 8px;border-radius:8px;font-size:0.74rem;font-weight:700;">
                  </div>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Custom Headline</label>
                  <input type="text" id="rc-admin-headline-input" value="${escapeHtml(adminState.headline)}"
                    placeholder="${escapeHtml(rendered.headline)}"
                    oninput="window.FootballResultsCentreEngine.adminSetHeadline(this.value)"
                    style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                </div>
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Custom Subtitle</label>
                  <input type="text" id="rc-admin-subtitle-input" value="${escapeHtml(adminState.subtitle)}"
                    placeholder="ACROSS COMPETITIONS"
                    oninput="window.FootballResultsCentreEngine.adminSetSubtitle(this.value)"
                    style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                </div>
              </div>
              ${isStandingsGraphicTemplate(adminState.template) ? `
                <div id="rc-admin-standings-controls" style="margin-top:12px;padding:12px;border-radius:10px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.32);">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
                    <span style="font-size:0.74rem;font-weight:900;color:#6ee7b7;text-transform:uppercase;">📊 Standings Graphic Data Source (Manual Approval Required)</span>
                    <button type="button" onclick="window.FootballResultsCentreEngine.adminLoadStandingsData(true)" class="btn btn-secondary" style="font-size:0.7rem;padding:4px 10px;">
                      ${adminState.loadingStandings ? '⏳ Loading…' : '🔄 Sync Verified Standings'}
                    </button>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                    <div>
                      <label style="display:block;font-size:0.68rem;color:#94a3b8;font-weight:700;margin-bottom:3px;">Competition (Top Leagues &amp; Country Directory)</label>
                      <select id="rc-admin-standings-comp" onchange="window.FootballResultsCentreEngine.adminSetStandingsConfig(this.value, null, null)"
                        style="width:100%;background:#0b1224;border:1px solid rgba(56,189,248,0.4);color:#ffffff;padding:6px 8px;border-radius:8px;font-size:0.74rem;font-weight:700;">
                        ${(root.StandingsIntelligenceCentre ? root.StandingsIntelligenceCentre.getUnifiedCompetitionsList().filter(c => c.espnSlug) : [
                          { espnSlug: 'eng.1', name: 'Premier League', country: 'England' },
                          { espnSlug: 'esp.1', name: 'LaLiga', country: 'Spain' },
                          { espnSlug: 'ita.1', name: 'Serie A', country: 'Italy' },
                          { espnSlug: 'ger.1', name: 'Bundesliga', country: 'Germany' },
                          { espnSlug: 'fra.1', name: 'Ligue 1', country: 'France' },
                          { espnSlug: 'uefa.champions', name: 'UEFA Champions League', country: 'Europe' },
                          { espnSlug: 'uefa.europa', name: 'UEFA Europa League', country: 'Europe' },
                          { espnSlug: 'uefa.europa.conf', name: 'UEFA Conference League', country: 'Europe' },
                          { espnSlug: 'fifa.world', name: 'FIFA World Cup', country: 'World' },
                          { espnSlug: 'caf.nations', name: 'Africa Cup of Nations', country: 'Africa' }
                        ]).map(c => `<option value="${escapeHtml(c.espnSlug)}" ${adminState.standingsSlug === c.espnSlug ? 'selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.country)})</option>`).join('')}
                      </select>
                    </div>
                    <div>
                      <label style="display:block;font-size:0.68rem;color:#94a3b8;font-weight:700;margin-bottom:3px;">Season (Verified)</label>
                      <select id="rc-admin-standings-season" onchange="window.FootballResultsCentreEngine.adminSetStandingsConfig(null, this.value, null)"
                        style="width:100%;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:6px 8px;border-radius:8px;font-size:0.74rem;font-weight:700;">
                        <option value="">Current Season</option>
                        ${((adminState.standingsData && adminState.standingsData.availableSeasons) || []).map(s => `<option value="${s.year}" ${String(adminState.standingsSeason) === String(s.year) ? 'selected' : ''}>${escapeHtml(s.displayName)}</option>`).join('')}
                      </select>
                    </div>
                  </div>
                  ${(() => {
                    const missingFromApi = (adminState.standingsData && Array.isArray(adminState.standingsData.missingLogoMappings)) ? adminState.standingsData.missingLogoMappings : [];
                    const missingFromLoad = (adminState.standingsLogoAudit && Array.isArray(adminState.standingsLogoAudit.missing)) ? adminState.standingsLogoAudit.missing : [];
                    const allMissing = [...missingFromApi, ...missingFromLoad.filter(m => !missingFromApi.some(a => String(a.teamId || '') === String(m.teamId || '') && a.name === m.name))];
                    if (allMissing.length > 0) {
                      return `<div style="margin-top:8px;padding:7px 10px;border-radius:8px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.4);font-size:0.7rem;color:#fde68a;">
                        <strong>⚠️ Admin Logo Review (${allMissing.length}):</strong> Neutral fallback applied for ${allMissing.slice(0, 5).map(m => `${escapeHtml(m.name)}${m.teamId ? ` (#${escapeHtml(m.teamId)})` : ''}`).join(', ')}${allMissing.length > 5 ? ` +${allMissing.length - 5} more` : ''}.
                      </div>`;
                    }
                    if (adminState.standingsLogoAudit && adminState.standingsLogoAudit.loaded > 0) {
                      return `<div style="margin-top:8px;font-size:0.68rem;color:#6ee7b7;font-weight:700;">✓ Official Club Logos Verified &amp; Embedded (${adminState.standingsLogoAudit.loaded}/${adminState.standingsLogoAudit.total}) by Stable Team ID</div>`;
                    }
                    return '';
                  })()}
                </div>
              ` : ''}
            </div>

            <!-- 2. Verified Competitions & Individual Match Selection + Reordering -->
            <div id="rc-admin-verified-matches-panel" style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:6px;">
                <h4 style="margin:0;color:#10b981;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                  2. Verified Matches &amp; Display Order (${selectedMatches.length} Selected / ${allVerified.length} Eligible)
                </h4>
                <span style="font-size:0.7rem;color:#94a3b8;">FT (${breakdown.ft}) · AET (${breakdown.aet}) · PEN (${breakdown.pen})</span>
              </div>

              ${adminState.loadingFixtures ? `
                <div style="padding:18px;text-align:center;color:#93c5fd;font-size:0.82rem;">Retrieving &amp; verifying completed fixtures for ${escapeHtml(formatDisplayDate(activeDate))} (${escapeHtml(effectiveAdminTz)})...</div>
              ` : (compGroupsAll.length === 0 ? `
                <div id="rc-admin-empty-diagnostic-box" data-empty-code="${escapeHtml(diagState.code)}" style="padding:16px;border-radius:10px;background:rgba(15,23,42,0.9);border:1px solid ${diagState.code === 'API_REQUEST_FAILED' ? 'rgba(239,68,68,0.45)' : 'rgba(245,158,11,0.35)'};text-align:left;">
                  <div style="font-weight:900;font-size:0.84rem;color:${diagState.code === 'API_REQUEST_FAILED' ? '#fca5a5' : '#fde68a'};margin-bottom:4px;">
                    ${escapeHtml(diagState.title)}
                  </div>
                  <div style="font-size:0.77rem;color:#cbd5e1;line-height:1.45;margin-bottom:10px;">
                    ${escapeHtml(diagState.message)}
                  </div>
                  <button type="button" onclick="window.FootballResultsCentreEngine.adminLoadDate('${escapeHtml(activeDate)}', null, true)" class="btn btn-secondary" style="font-size:0.72rem;padding:5px 12px;">
                    ↻ Retry Fetch for ${escapeHtml(formatDisplayDate(activeDate))}
                  </button>
                </div>
              ` : `
                <div style="display:flex;flex-direction:column;gap:10px;max-height:430px;overflow-y:auto;padding-right:4px;">
                  ${compGroupsAll.map((g, gIdx) => {
                    const isCompChecked = adminState.selectedCompetitions.has(g.competition);
                    const safeCompEsc = escapeHtml(g.competition.replace(/'/g, "\\'"));
                    const compLogoImg = g.meta && g.meta.logoUrl
                      ? `<img src="${escapeHtml(g.meta.logoUrl)}" alt="${escapeHtml(g.competition)} logo" width="18" height="18" loading="lazy" style="width:18px;height:18px;object-fit:contain;border-radius:4px;background:rgba(255,255,255,0.92);padding:1px;flex-shrink:0;" onerror="this.style.display='none'">`
                      : `<span>${escapeHtml(g.meta.flag)}</span>`;
                    return `
                      <div class="rc-admin-comp-block" data-competition="${escapeHtml(g.competition)}" style="background:rgba(9,15,30,0.85);border:1px solid ${isCompChecked ? escapeHtml(g.meta.accent) + '66' : 'rgba(148,163,184,0.16)'};border-radius:10px;padding:10px;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:800;font-size:0.8rem;color:#ffffff;">
                            <input type="checkbox" ${isCompChecked ? 'checked' : ''} onchange="window.FootballResultsCentreEngine.adminToggleCompetition('${safeCompEsc}', this.checked)">
                            ${compLogoImg}
                            <span>${escapeHtml(g.competition)} (${g.matches.length})</span>
                          </label>
                          <div style="display:flex;gap:4px;">
                            <button type="button" title="Move competition up" ${gIdx === 0 ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminMoveCompetition('${safeCompEsc}', -1)" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);color:#cbd5e1;padding:2px 7px;border-radius:6px;font-size:0.7rem;cursor:pointer;">↑</button>
                            <button type="button" title="Move competition down" ${gIdx === compGroupsAll.length - 1 ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminMoveCompetition('${safeCompEsc}', 1)" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);color:#cbd5e1;padding:2px 7px;border-radius:6px;font-size:0.7rem;cursor:pointer;">↓</button>
                          </div>
                        </div>

                        <div style="display:flex;flex-direction:column;gap:6px;">
                          ${g.matches.map((m, mIdx) => {
                            const included = isCompChecked && !adminState.excludedMatchIds.has(m.matchId);
                            const safeId = escapeHtml(m.matchId.replace(/'/g, "\\'"));
                            const matchDateLabel = formatDisplayDate(m.matchDate || activeDate);
                            const penTag = (m.status === 'PEN' && m.penaltyScore) ? ` <span style="color:#fbbf24;font-size:0.66rem;">(${m.penaltyScore.home}-${m.penaltyScore.away} pen)</span>` : '';
                            return `
                              <div class="rc-admin-match-row" data-match-id="${escapeHtml(m.matchId)}" data-status="${escapeHtml(m.status)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,0.035);border:1px solid rgba(255,255,255,0.05);opacity:${included ? '1' : '0.45'};">
                                <label style="display:flex;align-items:center;gap:7px;font-size:0.74rem;color:#e2e8f0;cursor:pointer;min-width:0;flex:1;flex-wrap:wrap;">
                                  <input type="checkbox" ${included ? 'checked' : ''} onchange="window.FootballResultsCentreEngine.adminToggleMatch('${safeId}', this.checked)">
                                  ${renderClubCrestImgHtml(m.homeTeam, m.homeLogo, 18)}
                                  <span style="font-weight:700;color:#ffffff;">${escapeHtml(m.homeTeam)}</span>
                                  <strong style="background:rgba(15,23,42,0.95);border:1px solid ${escapeHtml(g.meta.accent)}66;padding:1px 7px;border-radius:5px;color:#ffffff;font-size:0.76rem;">${m.homeScore}–${m.awayScore}</strong>
                                  <span style="font-weight:700;color:#ffffff;">${escapeHtml(m.awayTeam)}</span>
                                  ${renderClubCrestImgHtml(m.awayTeam, m.awayLogo, 18)}
                                  ${penTag}
                                  <span style="background:rgba(16,185,129,0.16);color:#34d399;border:1px solid rgba(16,185,129,0.35);padding:1px 6px;border-radius:5px;font-size:0.64rem;font-weight:900;">${escapeHtml(m.status)}</span>
                                  <span style="color:#94a3b8;font-size:0.66rem;">${escapeHtml(matchDateLabel)}</span>
                                  <span title="Verified completed fixture" style="color:#38bdf8;font-size:0.64rem;font-weight:800;">✓ Verified</span>
                                </label>
                                <div style="display:flex;gap:3px;flex-shrink:0;">
                                  <button type="button" title="Move match up" ${mIdx === 0 ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminMoveMatch('${safeCompEsc}', '${safeId}', -1)" style="background:transparent;border:1px solid rgba(255,255,255,0.14);color:#94a3b8;padding:1px 6px;border-radius:5px;font-size:0.66rem;cursor:pointer;">↑</button>
                                  <button type="button" title="Move match down" ${mIdx === g.matches.length - 1 ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminMoveMatch('${safeCompEsc}', '${safeId}', 1)" style="background:transparent;border:1px solid rgba(255,255,255,0.14);color:#94a3b8;padding:1px 6px;border-radius:5px;font-size:0.66rem;cursor:pointer;">↓</button>
                                </div>
                              </div>
                            `;
                          }).join('')}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `)}

              <!-- Section 7: Administrator Pipeline Diagnostics Panel -->
              <div id="rc-admin-diagnostics-panel" style="margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(7,12,24,0.92);border:1px solid rgba(56,189,248,0.28);font-size:0.73rem;color:#cbd5e1;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
                  <strong style="color:#38bdf8;text-transform:uppercase;letter-spacing:0.6px;">🩺 Admin Pipeline Diagnostics</strong>
                  <span style="font-size:0.68rem;font-weight:800;padding:2px 8px;border-radius:999px;background:${batch.apiError ? 'rgba(239,68,68,0.18);color:#fca5a5' : 'rgba(16,185,129,0.16);color:#34d399'};">${escapeHtml(apiStatusLabel)}</span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:8px;">
                  <div><span style="color:#64748b;">Selected Date:</span> <strong>${escapeHtml(activeDate)}</strong> (${escapeHtml(effectiveAdminTz)})</div>
                  <div><span style="color:#64748b;">Fixtures Retrieved:</span> <strong>${batch.totalInspected || 0}</strong></div>
                  <div><span style="color:#64748b;">Completed Found:</span> <strong>${breakdown.completedFound}</strong></div>
                  <div><span style="color:#64748b;">FT / AET / PEN:</span> <strong>${breakdown.ft} / ${breakdown.aet} / ${breakdown.pen}</strong></div>
                  <div><span style="color:#64748b;">Excluded Matches:</span> <strong>${breakdown.excludedTotal}</strong></div>
                  <div><span style="color:#64748b;">Verified Eligible:</span> <strong style="color:#34d399;">${allVerified.length}</strong></div>
                  <div><span style="color:#64748b;">Pages Fetched:</span> <strong>${apiDiag.paging ? (apiDiag.paging.pagesFetched || 1) : 1}</strong></div>
                  <div><span style="color:#64748b;">Last Retrieval:</span> <strong>${escapeHtml(String(adminState.lastSuccessfulFetchAt || apiDiag.fetchedAt || '—').slice(0, 19).replace('T', ' '))}</strong></div>
                </div>
                ${exclusionReasons.length > 0 ? `
                  <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.06);">
                    <span style="color:#94a3b8;font-weight:700;">Exclusion Reasons:</span>
                    ${exclusionReasons.map(r => `<span style="display:inline-block;margin:2px 4px 2px 0;padding:1px 7px;border-radius:999px;background:rgba(245,158,11,0.14);color:#fde68a;font-size:0.68rem;">${escapeHtml(r.reason)}: ${r.count}</span>`).join('')}
                  </div>
                ` : ''}
                ${(batch.apiError || apiDiag.primaryError) ? `
                  <div style="margin-top:6px;padding:7px 9px;border-radius:8px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.3);color:#fca5a5;font-size:0.7rem;">
                    <strong>API Provider Notice:</strong> ${escapeHtml(batch.apiError || `${apiDiag.primaryProvider || 'Primary API'}: ${apiDiag.primaryError}`)}
                    ${apiDiag.fallbackActivated ? ' — Automatically recovered via verified secondary sports-data feed.' : ''}
                  </div>
                ` : ''}
              </div>
            </div>

            <!-- 3. Automated Caption Generator (Editable) -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <h4 style="margin:0;color:#c084fc;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                  3. Automated Caption (Editable)
                </h4>
                <button type="button" onclick="window.FootballResultsCentreEngine.adminRegenerateCaption()" class="btn btn-secondary" style="font-size:0.7rem;padding:4px 10px;">
                  ✨ Regenerate Caption
                </button>
              </div>
              <textarea id="rc-admin-caption-textarea" rows="7"
                oninput="window.FootballResultsCentreEngine.adminSetCaption(this.value)"
                style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#f1f5f9;padding:10px;border-radius:10px;font-size:0.78rem;line-height:1.45;font-family:inherit;">${escapeHtml(adminState.caption)}</textarea>
              <div style="display:flex;justify-content:space-between;font-size:0.7rem;color:#94a3b8;margin-top:6px;">
                <span>Characters: ${adminState.caption.length} (Telegram Photo Caption Max: 1024 · X auto-compacts to ≤280)</span>
                <span>Reflects ${selectedMatches.length} verified score(s)</span>
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN: Live Graphic Preview, Export & Omni-Channel Publishing -->
          <div style="display:flex;flex-direction:column;gap:16px;">

            <!-- 4. Live Branded Graphic Preview & Download -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.28);border-radius:14px;padding:16px;">
              ${(() => {
                const isStandingsTpl = isStandingsGraphicTemplate(adminState.template);
                const hasVerifiedStandings = adminState.template === 'multi_competition_standings'
                  ? (Array.isArray(adminState.multiStandingsData) && adminState.multiStandingsData.length > 0)
                  : Boolean(adminState.standingsData && adminState.standingsData.standingsAvailable);
                const canExportGraphic = isStandingsTpl ? (hasVerifiedStandings && rendered && rendered.dataVerified !== false) : selectedMatches.length > 0;
                const exportBusy = Boolean(adminState.exportingFormat);
                return `
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
                <h4 style="margin:0;color:#ffffff;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                  4. Live ${isStandingsTpl ? 'Standings' : 'Results'} Graphic Preview (${rendered.width}×${rendered.height}${adminState.lastPages.length > 1 ? ` · Page ${(adminState.activePageIndex || 0) + 1}/${adminState.lastPages.length}` : ''})
                </h4>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" onclick="window.FootballResultsCentreEngine.adminRegenerateGraphic()" class="btn btn-secondary" style="font-size:0.72rem;padding:6px 10px;">🔄 Regenerate</button>
                  <button type="button" id="rc-admin-download-png-btn" ${(!canExportGraphic || exportBusy) ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminDownloadPng(false)" class="btn btn-primary" style="font-size:0.72rem;padding:6px 12px;">${adminState.exportingFormat === 'PNG' ? '⏳ Exporting PNG…' : '⬇ Download PNG'}</button>
                  <button type="button" id="rc-admin-download-svg-btn" ${(!canExportGraphic || exportBusy) ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminDownloadSvg(false)" class="btn btn-secondary" style="font-size:0.72rem;padding:6px 10px;">${adminState.exportingFormat === 'SVG' ? '⏳ Exporting SVG…' : '⬇ SVG'}</button>
                  <button type="button" id="rc-admin-share-mobile-btn" ${(!canExportGraphic || exportBusy) ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminDownloadPng(true)" class="btn btn-secondary" style="font-size:0.72rem;padding:6px 10px;border-color:rgba(56,189,248,0.45);color:#7dd3fc;">📱 Share / Save</button>
                </div>
              </div>`;
              })()}
              ${adminState.lastPages.length > 1 ? `
                <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-bottom:10px;">
                  <button type="button" ${adminState.activePageIndex === 0 ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminSetResultsPage(${adminState.activePageIndex - 1})" class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;">◀ Prev Page</button>
                  <span style="font-size:0.75rem;font-weight:800;color:#7dd3fc;">Page ${adminState.activePageIndex + 1} of ${adminState.lastPages.length}</span>
                  <button type="button" ${adminState.activePageIndex >= adminState.lastPages.length - 1 ? 'disabled' : ''} onclick="window.FootballResultsCentreEngine.adminSetResultsPage(${adminState.activePageIndex + 1})" class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;">Next Page ▶</button>
                </div>
              ` : ''}
              <div id="rc-admin-live-preview" style="background:#040812;border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:10px;display:flex;justify-content:center;align-items:center;overflow:hidden;">
                <div style="width:100%;max-width:460px;max-height:580px;overflow:auto;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">
                  ${rendered.svg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}
                </div>
              </div>
            </div>

            <!-- 5. Omni-Channel Publishing (Manual, Scheduled & Optional Automation) -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(16,185,129,0.28);border-radius:14px;padding:16px;">
              <h4 style="margin:0 0 10px 0;color:#34d399;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                5. Omni-Channel Publishing &amp; Capability Verification
              </h4>

              <!-- Channel Capability Grid -->
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:14px;">
                ${Object.entries(pubState.channels || {}).map(([chKey, ch]) => {
                  const checked = adminState.selectedChannels.has(chKey);
                  const capColor = ch.publishCapability === 'API_IMAGE_READY'
                    ? '#34d399'
                    : (ch.publishCapability === 'API_TEXT_AND_LINK_READY'
                      ? '#38bdf8'
                      : (ch.publishCapability === 'FORMAT_VIDEO_REQUIRED' ? '#fbbf24' : '#94a3b8'));
                  return `
                    <label style="display:flex;flex-direction:column;gap:4px;padding:9px;border-radius:10px;background:rgba(9,15,30,0.85);border:1px solid ${checked ? 'rgba(16,185,129,0.5)' : 'rgba(148,163,184,0.18)'};cursor:pointer;">
                      <div style="display:flex;align-items:center;justify-content:space-between;">
                        <span style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:0.78rem;color:#ffffff;">
                          <input type="checkbox" ${checked ? 'checked' : ''} onchange="window.FootballResultsCentreEngine.adminToggleChannel('${escapeHtml(chKey)}', this.checked)">
                          ${escapeHtml(ch.label || chKey)}
                        </span>
                        <span style="font-size:0.62rem;font-weight:900;color:${capColor};">${escapeHtml(ch.publishCapability || 'UNKNOWN')}</span>
                      </div>
                      <span style="font-size:0.66rem;color:#94a3b8;line-height:1.3;">${escapeHtml(ch.capabilityNote || '')}</span>
                    </label>
                  `;
                }).join('')}
              </div>

              <!-- Telegram Channel Target -->
              ${adminState.selectedChannels.has('telegram') ? `
                <div style="margin-bottom:12px;display:flex;align-items:center;gap:10px;font-size:0.76rem;color:#cbd5e1;">
                  <span>Telegram Destination:</span>
                  <select onchange="window.FootballResultsCentreEngine.adminSetTelegramTarget(this.value)" style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:5px 10px;border-radius:7px;font-size:0.74rem;font-weight:700;">
                    <option value="free" ${adminState.telegramTarget === 'free' ? 'selected' : ''}>Public Free Channel (@DeepPredictBetFree)</option>
                    <option value="vip" ${adminState.telegramTarget === 'vip' ? 'selected' : ''}>VIP Exclusive Channel</option>
                  </select>
                </div>
              ` : ''}

              <!-- Manual Publish + Schedule Publish Controls -->
              ${(() => {
                const isStandingsTpl = isStandingsGraphicTemplate(adminState.template);
                const canPub = isStandingsTpl
                  ? (adminState.template === 'multi_competition_standings' ? (adminState.multiStandingsData || []).length > 0 : Boolean(adminState.standingsData && adminState.standingsData.standingsAvailable))
                  : selectedMatches.length > 0;
                return `
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px;">
                <button type="button" id="rc-admin-publish-now-btn" ${adminState.publishing || !canPub ? 'disabled' : ''}
                  onclick="window.FootballResultsCentreEngine.adminPublishManual()"
                  class="btn btn-primary" style="font-size:0.8rem;padding:10px 18px;font-weight:900;background:linear-gradient(135deg,#10b981,#2563eb);border:none;">
                  ${adminState.publishing ? '⏳ Publishing...' : '🚀 Publish Verified Graphic Now'}
                </button>
                <input type="datetime-local" id="rc-admin-schedule-datetime" value="${escapeHtml(adminState.scheduleDateTime)}"
                  onchange="window.FootballResultsCentreEngine.adminSetScheduleDateTime(this.value)"
                  style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.76rem;">
                <button type="button" id="rc-admin-schedule-btn" ${!canPub ? 'disabled' : ''}
                  onclick="window.FootballResultsCentreEngine.adminSchedulePublication()"
                  class="btn btn-secondary" style="font-size:0.76rem;padding:9px 14px;font-weight:800;">
                  ⏰ Schedule Publication
                </button>
              </div>`;
              })()}

              <!-- Optional Automatic Publishing Toggle (DISABLED BY DEFAULT) -->
              <div style="padding:10px 12px;border-radius:10px;background:rgba(9,15,30,0.8);border:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div>
                  <div style="font-size:0.78rem;font-weight:800;color:#ffffff;">
                    ⚙️ Automatic Publishing: <span style="color:${autoCfg.autoPublishEnabled ? '#34d399' : '#fbbf24'};">${autoCfg.autoPublishEnabled ? 'ENABLED' : 'DISABLED (Default)'}</span>
                  </div>
                  <div style="font-size:0.68rem;color:#94a3b8;">Only triggers when verification &amp; graphic checks pass and Emergency Stop is inactive.</div>
                </div>
                <button type="button" onclick="window.FootballResultsCentreEngine.adminToggleAutomation(${!autoCfg.autoPublishEnabled})"
                  class="btn btn-secondary" style="font-size:0.72rem;padding:6px 12px;font-weight:800;">
                  ${autoCfg.autoPublishEnabled ? 'Disable Auto-Publish' : 'Enable Auto-Publish'}
                </button>
              </div>
            </div>

            ${buildSharedQueueAndLogsHtml(pubState)}
          </div>
        </div>
      </div>
    `;
  }

  function adminSetStudioMode(mode) {
    adminState.studioMode = mode === 'LEAGUE_FIXTURES' ? 'LEAGUE_FIXTURES' : 'COMPLETED_RESULTS';
    renderAdminStudioDom();
    if (adminState.studioMode === 'LEAGUE_FIXTURES' && root.LeagueFixturesGraphics && typeof root.LeagueFixturesGraphics.initAdminFixturesMode === 'function') {
      Promise.resolve(root.LeagueFixturesGraphics.initAdminFixturesMode()).catch(() => {});
    }
  }

  async function renderAdminResultsGraphicsStudio(mountContainer, options = {}) {
    if (!isCurrentAdminUser()) return;
    if (!adminState.selectedDate) {
      adminState.selectedDate = getRelativeIsoDate(0);
    }

    if (options.initialFixtures) {
      const batch = verifyResultsBatch(options.initialFixtures);
      adminState.lastVerification = batch;
      adminState.selectedCompetitions = new Set(batch.verifiedCompleted.map(m => m.competition));
      adminState.excludedMatchIds = new Set();
      adminState.competitionOrder = Array.from(adminState.selectedCompetitions);
      adminState.loadingFixtures = false;
      renderAdminStudioDom(mountContainer);
      return;
    }

    renderAdminStudioDom(mountContainer);
    await Promise.allSettled([
      adminLoadDate(adminState.selectedDate, mountContainer),
      adminRefreshPublisherState(mountContainer)
    ]);
  }

  async function adminLoadDate(isoDate, mountContainer, forceRefresh = false) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    if (adminState.selectedSingleCompetitionKey) {
      return adminSelectUniversalCompetition(adminState.selectedSingleCompetitionKey, { explicitDate: isoDate, forceRefresh });
    }
    const seq = ++adminFetchSeq;
    adminState.selectedDate = isoDate;
    adminState.loadingFixtures = true;
    adminState.captionManuallyEdited = false;
    renderAdminStudioDom(mountContainer);

    const batch = await fetchResultsForDate(isoDate, {
      timezone: adminState.timezone,
      forceRefresh: !!forceRefresh
    });
    if (seq !== adminFetchSeq) return;
    adminState.lastVerification = batch;
    const comps = Array.from(new Set(batch.verifiedCompleted.map(m => m.competition)));
    adminState.selectedCompetitions = new Set(comps);
    adminState.excludedMatchIds = new Set();
    adminState.competitionOrder = comps;
    adminState.matchOrderByComp = {};
    adminState.loadingFixtures = false;
    renderAdminStudioDom(mountContainer);
  }

  /**
   * Fetches verified completed results (FT/AET/PEN) for ANY single competition from the
   * Universal Competition Registry via /api/fixtures?mode=league-results.
   */
  async function fetchCompletedResultsForCompetition(leagueKey, { date = '', timezone = 'UTC', forceRefresh = false } = {}) {
    const effTz = resolveEffectiveTimezone(timezone);
    const params = new URLSearchParams({
      mode: 'league-results',
      league: String(leagueKey || ''),
      timezone: effTz
    });
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) params.set('date', date);
    if (forceRefresh) params.set('refresh', '1');

    if (typeof root.fetch !== 'function') {
      return { batch: verifyResultsBatch([]), competition: null, date: date || getRelativeIsoDate(0, effTz), apiError: 'Fetch API unavailable.' };
    }
    try {
      const res = await root.fetch(`/api/fixtures?${params.toString()}`, { headers: { 'Accept': 'application/json' } });
      let json = null;
      try { json = await res.json(); } catch (e) {}
      if (!res.ok) {
        const msg = (json && json.error) || `Competition results request failed (HTTP ${res.status}).`;
        const errBatch = verifyResultsBatch([], { targetDate: date || '', targetTimezone: effTz });
        errBatch.apiError = msg;
        errBatch.apiDiagnostics = { httpStatus: res.status, activeProvider: 'DeepPredictBet API' };
        return { batch: errBatch, competition: json ? json.competition : null, date: date || getRelativeIsoDate(0, effTz), apiError: msg };
      }
      const rawList = Array.isArray(json && json.response) ? json.response : [];
      const batch = verifyResultsBatch(rawList, {
        targetDate: '',
        targetTimezone: effTz,
        allowCrossDateForSingleLeague: true
      });
      batch.apiDiagnostics = (json && json.diagnostics) || { httpStatus: res.status, activeProvider: 'Verified Feed' };
      const compMeta = (json && json.competition) || null;
      if (root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.recordLiveCoverageVerification === 'function') {
        root.UniversalCompetitionRegistry.recordLiveCoverageVerification(leagueKey, {
          resultCount: batch.verifiedCompleted.length,
          logoUrl: compMeta ? (compMeta.logo || compMeta.logoUrl || '') : '',
          seasonDisplay: compMeta ? (compMeta.seasonDisplay || '') : ''
        });
      }
      return {
        batch,
        competition: compMeta,
        date: (json && json.date) || date || getRelativeIsoDate(0, effTz),
        apiError: null
      };
    } catch (e) {
      const errBatch = verifyResultsBatch([], { targetDate: date || '', targetTimezone: effTz });
      errBatch.apiError = e.message || 'Network error while fetching competition completed results.';
      return { batch: errBatch, competition: null, date: date || getRelativeIsoDate(0, effTz), apiError: errBatch.apiError };
    }
  }

  async function adminSelectUniversalCompetition(queryKey, options = {}) {
    if (!queryKey) return adminClearSingleCompetition();
    const rawKey = String(queryKey).trim();
    const regRec = root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.findCompetition === 'function'
      ? root.UniversalCompetitionRegistry.findCompetition(rawKey)
      : null;

    if (regRec && !regRec.espnSlug && !regRec.externalProviderId) {
      adminState.selectedSingleCompetitionKey = regRec.internalId;
      adminState.selectedSingleCompetitionMeta = {
        id: null,
        slug: regRec.internalId,
        name: regRec.name,
        country: regRec.country,
        logoUrl: regRec.logoUrl || '',
        seasonDisplay: regRec.seasonDisplay || ''
      };
      adminState.lastVerification = verifyResultsBatch([]);
      adminState.selectedCompetitions = new Set();
      adminState.excludedMatchIds = new Set();
      adminState.competitionOrder = [];
      adminState.loadingFixtures = false;
      adminState.statusMessage = `Coverage Notice: "${regRec.name}" (${regRec.country}) is indexed in Country Directory A-Z but currently has no external football provider feed mapping (UNMAPPED).`;
      adminState.statusTone = 'info';
      renderAdminStudioDom();
      return;
    }

    const effectiveKey = regRec ? (regRec.espnSlug || String(regRec.externalProviderId)) : rawKey;
    const seq = ++adminFetchSeq;
    adminState.selectedSingleCompetitionKey = effectiveKey;
    adminState.headline = '';
    adminState.subtitle = '';
    adminState.activePageIndex = 0;
    adminState.loadingFixtures = true;
    adminState.captionManuallyEdited = false;

    if (adminState.themeOverride === 'auto' && regRec && regRec.preferredTemplate && COMPETITION_SPECIFIC_TEMPLATES[regRec.preferredTemplate]) {
      adminState.template = regRec.preferredTemplate;
    }
    renderAdminStudioDom();

    const payload = await fetchCompletedResultsForCompetition(effectiveKey, {
      date: options.explicitDate || '',
      timezone: adminState.timezone,
      forceRefresh: Boolean(options.forceRefresh)
    });
    if (seq !== adminFetchSeq) return;

    adminState.selectedSingleCompetitionMeta = {
      id: (payload.competition && payload.competition.id) || (regRec ? regRec.externalProviderId : null),
      slug: (payload.competition && payload.competition.slug) || (regRec ? regRec.espnSlug : effectiveKey),
      name: (payload.competition && payload.competition.name) || (regRec ? regRec.name : effectiveKey),
      country: (payload.competition && payload.competition.country) || (regRec ? regRec.country : ''),
      logoUrl: (payload.competition && (payload.competition.logo || payload.competition.logoUrl)) || (regRec ? regRec.logoUrl : ''),
      seasonDisplay: (payload.competition && payload.competition.seasonDisplay) || (regRec ? regRec.seasonDisplay : '')
    };
    if (payload.date) adminState.selectedDate = payload.date;
    adminState.lastVerification = payload.batch;
    const comps = Array.from(new Set(payload.batch.verifiedCompleted.map(m => m.competition)));
    adminState.selectedCompetitions = new Set(comps);
    adminState.excludedMatchIds = new Set();
    adminState.competitionOrder = comps;
    adminState.matchOrderByComp = {};
    adminState.loadingFixtures = false;
    adminState.statusMessage = payload.apiError
      ? payload.apiError
      : `Loaded ${payload.batch.verifiedCompleted.length} verified full-time result(s) for ${adminState.selectedSingleCompetitionMeta.name}.`;
    adminState.statusTone = payload.apiError ? 'error' : 'info';
    renderAdminStudioDom();
  }

  function adminClearSingleCompetition() {
    adminState.selectedSingleCompetitionKey = '';
    adminState.selectedSingleCompetitionMeta = null;
    adminState.template = 'multi_competition_daily';
    adminState.headline = '';
    adminState.subtitle = 'ACROSS COMPETITIONS';
    adminState.activePageIndex = 0;
    const activeDate = adminState.selectedDate || getRelativeIsoDate(0, adminState.timezone);
    return adminLoadDate(activeDate, null, false);
  }

  function adminSetTimezone(tz) {
    adminState.timezone = tz || 'UTC';
    const activeDate = adminState.selectedDate || getRelativeIsoDate(0, adminState.timezone);
    return adminLoadDate(activeDate, null, true);
  }

  async function adminRefreshPublisherState(mountContainer) {
    if (typeof root.fetch !== 'function') return;
    adminState.loadingPublisher = true;
    try {
      const res = await root.fetch('/api/admin/results-publisher?mediaType=IMAGE', {
        method: 'GET',
        headers: safeAdminAuthHeaders()
      });
      if (res && res.ok) {
        const json = await res.json();
        if (json && json.success) {
          adminState.publisherState = json;
        }
      }
    } catch (e) {} finally {
      adminState.loadingPublisher = false;
      renderAdminStudioDom(mountContainer);
    }
  }

  function adminSelectAllCompleted() {
    const batch = adminState.lastVerification;
    if (!batch || !Array.isArray(batch.verifiedCompleted)) return;
    adminState.selectedCompetitions = new Set(batch.verifiedCompleted.map(m => m.competition));
    adminState.excludedMatchIds = new Set();
    adminState.captionManuallyEdited = false;
    renderAdminStudioDom();
  }

  function adminToggleCompetition(compName, checked) {
    if (checked) {
      adminState.selectedCompetitions.add(compName);
    } else {
      adminState.selectedCompetitions.delete(compName);
    }
    adminState.captionManuallyEdited = false;
    renderAdminStudioDom();
  }

  function adminToggleMatch(matchId, included) {
    if (included) {
      adminState.excludedMatchIds.delete(matchId);
    } else {
      adminState.excludedMatchIds.add(matchId);
    }
    adminState.captionManuallyEdited = false;
    renderAdminStudioDom();
  }

  /**
   * Reorders competition sections in display order ONLY without mutating any underlying match records.
   */
  function adminMoveCompetition(compName, delta) {
    const batch = adminState.lastVerification;
    const allComps = batch
      ? groupMatchesForGraphic(batch.verifiedCompleted || [], adminState.competitionOrder, adminState.matchOrderByComp).map(g => g.competition)
      : adminState.competitionOrder.slice();

    const idx = allComps.indexOf(compName);
    const targetIdx = idx + Number(delta);
    if (idx === -1 || targetIdx < 0 || targetIdx >= allComps.length) return;
    const nextOrder = allComps.slice();
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    adminState.competitionOrder = nextOrder;
    adminState.captionManuallyEdited = false;
    renderAdminStudioDom();
  }

  /**
   * Reorders individual matches within a competition in display order ONLY without mutating source match objects.
   */
  function adminMoveMatch(compName, matchId, delta) {
    const batch = adminState.lastVerification;
    if (!batch) return;
    const groups = groupMatchesForGraphic(batch.verifiedCompleted || [], adminState.competitionOrder, adminState.matchOrderByComp);
    const targetGroup = groups.find(g => g.competition === compName);
    if (!targetGroup) return;

    const ids = targetGroup.matches.map(m => m.matchId);
    const idx = ids.indexOf(matchId);
    const targetIdx = idx + Number(delta);
    if (idx === -1 || targetIdx < 0 || targetIdx >= ids.length) return;
    const nextIds = ids.slice();
    const [moved] = nextIds.splice(idx, 1);
    nextIds.splice(targetIdx, 0, moved);
    adminState.matchOrderByComp = {
      ...adminState.matchOrderByComp,
      [compName]: nextIds
    };
    adminState.captionManuallyEdited = false;
    renderAdminStudioDom();
  }

  async function preloadAdminStandingsCrests() {
    const sr = getStandingsRenderer();
    if (!sr || typeof sr.preloadStandingsCrestsAsDataUris !== 'function') return;
    try {
      const loaded = await sr.preloadStandingsCrestsAsDataUris(
        adminState.standingsData || {},
        adminState.multiStandingsData || []
      );
      if (loaded && typeof loaded === 'object') {
        adminState.standingsCrestMap = { ...(adminState.standingsCrestMap || {}), ...loaded };
        if (loaded.__audit) adminState.standingsLogoAudit = loaded.__audit;
        renderAdminStudioDom();
      }
    } catch (e) {}
  }

  async function adminLoadStandingsData(forceRefresh = false) {
    adminState.loadingStandings = true;
    adminState.standingsLogoAudit = null;
    renderAdminStudioDom();
    try {
      if (adminState.template === 'multi_competition_standings') {
        const res = await fetch('/api/standings?mode=multi&slugs=eng.1,esp.1,ita.1,ger.1,fra.1&top=5');
        if (res.ok) {
          const j = await res.json();
          adminState.multiStandingsData = Array.isArray(j.competitions) ? j.competitions : [];
        }
      } else {
        const params = new URLSearchParams({ slug: adminState.standingsSlug || 'eng.1', includeStats: '1', includeLeaders: '1' });
        if (adminState.standingsSeason) params.set('season', adminState.standingsSeason);
        if (forceRefresh) params.set('nocache', '1');
        const res = await fetch(`/api/standings?${params.toString()}`);
        if (res.ok) {
          adminState.standingsData = await res.json();
        }
      }
      adminState.captionManuallyEdited = false;
      adminState.loadingStandings = false;
      renderAdminStudioDom();
      await preloadAdminStandingsCrests();
    } catch (e) {
      adminState.statusMessage = 'Unable to load verified standings right now.';
      adminState.statusTone = 'error';
      adminState.loadingStandings = false;
      renderAdminStudioDom();
    }
  }

  function adminSetStandingsConfig(slug, season, matchweek) {
    if (slug !== null && slug !== undefined) adminState.standingsSlug = String(slug);
    if (season !== null && season !== undefined) adminState.standingsSeason = String(season);
    if (matchweek !== null && matchweek !== undefined) adminState.standingsMatchweek = String(matchweek);
    adminState.activePageIndex = 0;
    adminLoadStandingsData(false);
  }

  function adminLaunchStandingsGraphic({ template = 'individual_league_standings', slug = 'eng.1', season = '', standingsData = null } = {}) {
    adminState.studioMode = 'COMPLETED_RESULTS';
    adminState.template = isStandingsGraphicTemplate(template) ? template : 'individual_league_standings';
    adminState.standingsSlug = slug || 'eng.1';
    adminState.standingsSeason = season ? String(season) : '';
    if (standingsData) adminState.standingsData = standingsData;
    adminState.orientation = 'long_format';
    adminState.activePageIndex = 0;
    adminState.captionManuallyEdited = false;
    if (!standingsData) adminLoadStandingsData(false);
    else {
      renderAdminStudioDom();
      preloadAdminStandingsCrests();
    }
  }

  function adminSetTemplate(templateId) {
    const sr = getStandingsRenderer();
    const tplObj = GRAPHIC_TEMPLATES[templateId] || COMPETITION_SPECIFIC_TEMPLATES[templateId] || (sr && sr.STANDINGS_GRAPHIC_TEMPLATES[templateId]);
    if (!tplObj) return;
    adminState.template = templateId;
    adminState.orientation = tplObj.defaultOrientation || adminState.orientation;
    adminState.activePageIndex = 0;
    if (isStandingsGraphicTemplate(templateId)) {
      if ((templateId === 'multi_competition_standings' && adminState.multiStandingsData.length === 0) ||
          (templateId !== 'multi_competition_standings' && !adminState.standingsData)) {
        adminLoadStandingsData(false);
        return;
      }
    }
    renderAdminStudioDom();
  }

  function adminSetOrientation(orientationId) {
    if (!EXPORT_DIMENSIONS[orientationId]) return;
    adminState.orientation = orientationId;
    adminState.activePageIndex = 0;
    renderAdminStudioDom();
  }

  function adminSetThemeOverride(themeId) {
    adminState.themeOverride = themeId || 'auto';
    adminState.activePageIndex = 0;
    renderAdminStudioDom();
  }

  function adminSetSeasonRound(seasonVal, roundVal) {
    if (seasonVal !== null && seasonVal !== undefined) adminState.seasonOverride = String(seasonVal);
    if (roundVal !== null && roundVal !== undefined) adminState.roundOverride = String(roundVal);
    syncAdminPreviewAndCaption(false);
    const previewEl = typeof document !== 'undefined' ? document.getElementById('rc-admin-live-preview') : null;
    if (previewEl) {
      previewEl.innerHTML = `<div style="width:100%;max-width:460px;max-height:580px;overflow:auto;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">${adminState.lastSvg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}</div>`;
    }
  }

  function adminSetResultsPage(idx) {
    adminState.activePageIndex = Math.max(0, Math.min(Number(idx) || 0, Math.max(0, (adminState.lastPages || []).length - 1)));
    renderAdminStudioDom();
  }

  function adminSetHeadline(val) {
    adminState.headline = String(val || '');
    syncAdminPreviewAndCaption(false);
    const previewEl = typeof document !== 'undefined' ? document.getElementById('rc-admin-live-preview') : null;
    if (previewEl) {
      previewEl.innerHTML = `<div style="width:100%;max-width:460px;max-height:560px;overflow:hidden;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">${adminState.lastSvg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}</div>`;
    }
  }

  function adminSetSubtitle(val) {
    adminState.subtitle = String(val || '');
    syncAdminPreviewAndCaption(false);
    const previewEl = typeof document !== 'undefined' ? document.getElementById('rc-admin-live-preview') : null;
    if (previewEl) {
      previewEl.innerHTML = `<div style="width:100%;max-width:460px;max-height:560px;overflow:hidden;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">${adminState.lastSvg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}</div>`;
    }
  }

  function adminSetCaption(val) {
    adminState.caption = String(val || '');
    adminState.captionManuallyEdited = true;
  }

  function adminRegenerateCaption() {
    adminState.captionManuallyEdited = false;
    syncAdminPreviewAndCaption(true);
    renderAdminStudioDom();
  }

  function adminRegenerateGraphic() {
    syncAdminPreviewAndCaption(false);
    adminState.statusMessage = 'Graphic regenerated from verified full-time scores.';
    adminState.statusTone = 'info';
    renderAdminStudioDom();
  }

  function adminToggleChannel(chKey, checked) {
    if (checked) adminState.selectedChannels.add(chKey);
    else adminState.selectedChannels.delete(chKey);
    renderAdminStudioDom();
  }

  function adminSetTelegramTarget(target) {
    adminState.telegramTarget = target === 'vip' ? 'vip' : 'free';
  }

  function adminSetScheduleDateTime(val) {
    adminState.scheduleDateTime = String(val || '');
  }

  function buildAdminExportConfig(extra = {}) {
    const selectedMatches = getAdminSelectedVerifiedMatches();
    const singleMeta = adminState.selectedSingleCompetitionMeta || null;
    const standingsMode = isStandingsGraphicTemplate(adminState.template);
    return {
      template: adminState.template,
      orientation: adminState.orientation,
      themeOverride: adminState.themeOverride,
      timezone: adminState.timezone,
      season: adminState.seasonOverride || (standingsMode ? adminState.standingsSeason : '') || (singleMeta && singleMeta.seasonDisplay) || '',
      round: adminState.roundOverride || (standingsMode ? adminState.standingsMatchweek : ''),
      competitionId: singleMeta ? singleMeta.id : undefined,
      competitionSlug: singleMeta ? singleMeta.slug : (standingsMode ? adminState.standingsSlug : ''),
      competitionName: singleMeta ? singleMeta.name : (standingsMode ? (adminState.standingsData?.competition?.name || '') : ''),
      competitionMeta: singleMeta,
      pageIndex: adminState.activePageIndex,
      date: adminState.selectedDate || getRelativeIsoDate(0),
      headline: adminState.headline,
      subtitle: adminState.subtitle,
      matches: selectedMatches,
      competitionOrder: adminState.competitionOrder,
      matchOrderByComp: adminState.matchOrderByComp,
      standingsData: adminState.standingsData,
      multiCompetitions: adminState.multiStandingsData,
      ...extra
    };
  }

  async function adminDownloadPng(forceMobileSheet = false) {
    if (adminState.exportingFormat) return;
    const standingsMode = isStandingsGraphicTemplate(adminState.template);
    const slugTag = standingsMode ? (adminState.standingsSlug || 'standings').replace(/[^a-z0-9_-]/gi, '-') : (adminState.selectedDate || 'today');
    const filename = `deeppredictbet-${standingsMode ? 'standings' : 'results'}-${slugTag}-${adminState.template}.png`;
    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);

    adminState.exportingFormat = 'PNG';
    adminState.statusMessage = '⏳ Embedding official club logos & rendering high-resolution PNG…';
    adminState.statusTone = 'info';
    renderAdminStudioDom();

    try {
      if (exporter && typeof exporter.runLockedExport === 'function') {
        await exporter.runLockedExport('PNG', async () => {
          const rendered = await renderResultsGraphicPngDataUrl(buildAdminExportConfig({ embedOnly: true }));
          const blob = rendered.pngBlob || (rendered.pngDataUrl ? exporter.dataUrlToBlob(rendered.pngDataUrl, 'image/png') : null);
          if (!blob) throw new Error('Unable to generate PNG image blob.');
          return { blob, width: rendered.width, height: rendered.height };
        }, {
          filename,
          title: standingsMode ? `${adminState.standingsData?.competition?.name || 'Standings'} Graphic` : 'Results Graphic',
          forceMobileSheet: Boolean(forceMobileSheet),
          onStatus: (msg, tone) => {
            adminState.statusMessage = msg;
            adminState.statusTone = tone;
          }
        });
      } else {
        const rendered = await renderResultsGraphicPngDataUrl(buildAdminExportConfig({ embedOnly: true }));
        const href = rendered.pngDataUrl || rendered.svgDataUrl;
        const ext = rendered.pngDataUrl ? 'png' : 'svg';
        const a = document.createElement('a');
        a.href = href;
        a.download = filename.replace(/\.png$/, `.${ext}`);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        adminState.statusMessage = `Downloaded ${ext.toUpperCase()} (${rendered.width}×${rendered.height}).`;
        adminState.statusTone = 'success';
      }
    } catch (e) {
      adminState.statusMessage = `Export error: ${e.message}`;
      adminState.statusTone = 'error';
    } finally {
      adminState.exportingFormat = null;
      renderAdminStudioDom();
    }
  }

  async function adminDownloadSvg(forceMobileSheet = false) {
    if (adminState.exportingFormat) return;
    const standingsMode = isStandingsGraphicTemplate(adminState.template);
    const slugTag = standingsMode ? (adminState.standingsSlug || 'standings').replace(/[^a-z0-9_-]/gi, '-') : (adminState.selectedDate || 'today');
    const filename = `deeppredictbet-${standingsMode ? 'standings' : 'results'}-${slugTag}-${adminState.template}.svg`;
    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);

    adminState.exportingFormat = 'SVG';
    adminState.statusMessage = '⏳ Embedding official club logos into standalone SVG…';
    adminState.statusTone = 'info';
    renderAdminStudioDom();

    try {
      const buildSelfContainedSvg = async () => {
        let crestMap = adminState.standingsCrestMap || {};
        if (standingsMode) {
          const sr = getStandingsRenderer();
          if (sr && typeof sr.preloadStandingsCrestsAsDataUris === 'function') {
            const loaded = await sr.preloadStandingsCrestsAsDataUris(adminState.standingsData || {}, adminState.multiStandingsData || []);
            crestMap = { ...crestMap, ...(loaded || {}) };
            adminState.standingsCrestMap = crestMap;
            if (loaded && loaded.__audit) adminState.standingsLogoAudit = loaded.__audit;
          }
        } else {
          const singleMeta = adminState.selectedSingleCompetitionMeta || null;
          crestMap = await preloadCrestsAsInlineDataUris(getAdminSelectedVerifiedMatches(), (singleMeta && singleMeta.logoUrl) || '');
        }
        const rendered = generateResultsGraphicSvg(buildAdminExportConfig({
          inlineCrestMap: crestMap,
          embedOnly: true
        }));
        const blob = exporter && typeof exporter.createSvgBlob === 'function'
          ? exporter.createSvgBlob(rendered.svg, rendered.width, rendered.height)
          : new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${rendered.svg}`], { type: 'image/svg+xml;charset=utf-8' });
        return { blob, width: rendered.width, height: rendered.height };
      };

      if (exporter && typeof exporter.runLockedExport === 'function') {
        await exporter.runLockedExport('SVG', buildSelfContainedSvg, {
          filename,
          title: standingsMode ? `${adminState.standingsData?.competition?.name || 'Standings'} Vector SVG` : 'Results Vector SVG',
          forceMobileSheet: Boolean(forceMobileSheet),
          onStatus: (msg, tone) => {
            adminState.statusMessage = msg;
            adminState.statusTone = tone;
          }
        });
      } else {
        const { blob, width, height } = await buildSelfContainedSvg();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        adminState.statusMessage = `Downloaded SVG (${width}×${height}).`;
        adminState.statusTone = 'success';
      }
    } catch (e) {
      adminState.statusMessage = `SVG export error: ${e.message}`;
      adminState.statusTone = 'error';
    } finally {
      adminState.exportingFormat = null;
      renderAdminStudioDom();
    }
  }

  async function buildAdminPublishPayload() {
    const selectedMatches = getAdminSelectedVerifiedMatches();
    const dateIso = adminState.selectedDate || getRelativeIsoDate(0);
    const rendered = await renderResultsGraphicPngDataUrl(buildAdminExportConfig({
      date: dateIso,
      embedOnly: true
    }));

    const adminEmail = (typeof localStorage !== 'undefined' && localStorage.getItem('currentUserEmail')) || 'admin@deeppredictbet.com';

    return {
      adminEmail,
      date: dateIso,
      template: adminState.template,
      orientation: adminState.orientation,
      headline: rendered.headline,
      subtitle: rendered.subtitle,
      matches: selectedMatches.map(m => ({
        matchId: m.matchId,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        competition: m.competition,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        status: m.status,
        kickoffAt: m.kickoffAt
      })),
      caption: adminState.caption,
      channels: Array.from(adminState.selectedChannels),
      telegramTarget: adminState.telegramTarget,
      mediaType: 'IMAGE',
      graphicDataUrl: rendered.pngDataUrl || rendered.svgDataUrl
    };
  }

  async function adminPublishManual() {
    if (!isCurrentAdminUser()) return;
    adminState.publishing = true;
    adminState.statusMessage = 'Verifying results and dispatching graphic to selected channels...';
    adminState.statusTone = 'info';
    renderAdminStudioDom();

    try {
      const payload = await buildAdminPublishPayload();
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'PUBLISH_MANUAL', ...payload })
      });
      const json = await res.json();
      if (res.ok && json.success) {
        adminState.statusMessage = `Publication completed (${json.overallStatus}).`;
        adminState.statusTone = 'success';
      } else {
        adminState.statusMessage = json.error || 'Publication could not be completed.';
        adminState.statusTone = 'error';
      }
      await adminRefreshPublisherState();
    } catch (e) {
      adminState.statusMessage = `Publish error: ${e.message}`;
      adminState.statusTone = 'error';
    } finally {
      adminState.publishing = false;
      renderAdminStudioDom();
    }
  }

  async function adminSchedulePublication() {
    if (!isCurrentAdminUser()) return;
    if (!adminState.scheduleDateTime) {
      adminState.statusMessage = 'Please select a publication date and time first.';
      adminState.statusTone = 'error';
      renderAdminStudioDom();
      return;
    }

    try {
      const payload = await buildAdminPublishPayload();
      const scheduledAt = new Date(adminState.scheduleDateTime).toISOString();
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'SCHEDULE', scheduledAt, ...payload })
      });
      const json = await res.json();
      if (res.ok && json.success) {
        adminState.statusMessage = `Scheduled publication ${json.scheduleItem.scheduleId} for ${scheduledAt}.`;
        adminState.statusTone = 'success';
      } else {
        adminState.statusMessage = json.error || 'Could not schedule publication.';
        adminState.statusTone = 'error';
      }
      await adminRefreshPublisherState();
    } catch (e) {
      adminState.statusMessage = `Schedule error: ${e.message}`;
      adminState.statusTone = 'error';
      renderAdminStudioDom();
    }
  }

  async function adminCancelScheduled(scheduleId) {
    if (!isCurrentAdminUser()) return;
    try {
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'CANCEL_SCHEDULED', scheduleId })
      });
      const json = await res.json();
      adminState.statusMessage = json.success ? `Cancelled scheduled job ${scheduleId}.` : (json.error || 'Cancel failed.');
      adminState.statusTone = json.success ? 'info' : 'error';
      await adminRefreshPublisherState();
    } catch (e) {}
  }

  async function adminRetryFailed(logId) {
    if (!isCurrentAdminUser()) return;
    try {
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'RETRY_FAILED', logId })
      });
      const json = await res.json();
      adminState.statusMessage = json.success ? `Retry finished (${json.overallStatus}).` : (json.error || 'Retry failed.');
      adminState.statusTone = json.success ? 'success' : 'error';
      await adminRefreshPublisherState();
    } catch (e) {}
  }

  async function adminToggleAutomation(enable) {
    if (!isCurrentAdminUser()) return;
    try {
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'UPDATE_AUTOMATION', autoPublishEnabled: Boolean(enable) })
      });
      const json = await res.json();
      adminState.statusMessage = json.success
        ? `Automatic publishing ${enable ? 'enabled' : 'disabled'}.`
        : (json.error || 'Failed to update automation config.');
      adminState.statusTone = json.success ? 'success' : 'error';
      await adminRefreshPublisherState();
    } catch (e) {}
  }

  async function adminTriggerEmergencyStop() {
    if (!isCurrentAdminUser()) return;
    try {
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'EMERGENCY_STOP' })
      });
      const json = await res.json();
      adminState.statusMessage = json.message || 'Global Emergency Stop activated.';
      adminState.statusTone = 'error';
      await adminRefreshPublisherState();
    } catch (e) {}
  }

  async function adminClearEmergencyStop() {
    if (!isCurrentAdminUser()) return;
    try {
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'CLEAR_EMERGENCY_STOP' })
      });
      const json = await res.json();
      adminState.statusMessage = json.message || 'Emergency Stop cleared.';
      adminState.statusTone = 'info';
      await adminRefreshPublisherState();
    } catch (e) {}
  }

  // ==========================================================================
  // 10. PUBLIC MODULE API EXPORT
  // ==========================================================================

  const api = {
    SUPPORTED_COMPETITIONS,
    GRAPHIC_TEMPLATES,
    COMPETITION_SPECIFIC_TEMPLATES,
    STANDINGS_GRAPHIC_TEMPLATES: getStandingsRenderer() ? getStandingsRenderer().STANDINGS_GRAPHIC_TEMPLATES : {},
    EXPORT_DIMENSIONS,
    STATUS_META,
    TIMEZONE_OPTIONS,
    themes: root.CompetitionThemeEngine || null,

    // Verification Engine
    normalizeMatchStatusCode,
    formatDateInTimezone,
    classifyPipelineDiagnosticState,
    normalizeRawFixture,
    resolveCompetitionMeta,
    verifyMatchResult,
    verifyResultsBatch,
    resetObservedScoreHistoryForTesting,

    // Data & Graphic Generators
    fetchResultsForDate,
    fetchCompletedResultsForCompetition,
    groupMatchesForGraphic,
    generateResultsGraphicPages,
    generateResultsGraphicSvg,
    renderResultsGraphicPngDataUrl,
    generateResultsCaption,

    // Public Results Centre
    renderPublicResultsCentre,
    renderPublicResultsCentreDom,
    selectPublicDate,
    setPublicCompetition,
    setPublicTimezone,
    setPublicSearch,
    setPublicTab,
    setPredictionRange,
    refreshPublicResults,

    // Admin Studio
    renderAdminResultsGraphicsStudio,
    renderAdminStudioDom,
    adminSetStudioMode,
    adminLoadDate,
    adminSelectUniversalCompetition,
    adminClearSingleCompetition,
    adminSetTimezone,
    adminRefreshPublisherState,
    adminSelectAllCompleted,
    adminToggleCompetition,
    adminToggleMatch,
    adminMoveCompetition,
    adminMoveMatch,
    adminSetTemplate,
    adminSetStandingsConfig,
    adminLoadStandingsData,
    adminLaunchStandingsGraphic,
    adminSetOrientation,
    adminSetThemeOverride,
    adminSetSeasonRound,
    adminSetResultsPage,
    adminSetHeadline,
    adminSetSubtitle,
    adminSetCaption,
    adminRegenerateCaption,
    adminRegenerateGraphic,
    adminToggleChannel,
    adminSetTelegramTarget,
    adminSetScheduleDateTime,
    adminDownloadPng,
    adminDownloadSvg,
    adminPublishManual,
    adminSchedulePublication,
    adminCancelScheduled,
    adminRetryFailed,
    adminToggleAutomation,
    adminTriggerEmergencyStop,
    adminClearEmergencyStop,

    // State Inspection (for verification tests)
    getPublicState: () => ({ ...publicState }),
    getAdminState: () => ({
      ...adminState,
      selectedCompetitions: Array.from(adminState.selectedCompetitions),
      excludedMatchIds: Array.from(adminState.excludedMatchIds),
      selectedChannels: Array.from(adminState.selectedChannels)
    })
  };

  root.FootballResultsCentreEngine = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
