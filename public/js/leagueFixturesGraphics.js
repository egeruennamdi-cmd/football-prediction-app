/**
 * DeepPredictBet — League-Specific Fixtures Graphics Generator & Schedule Module
 *
 * Integrated companion module extending window.FootballResultsCentreEngine:
 * - Dynamic searchable competition discovery (loads 200+ competitions from /api/fixtures?mode=competitions)
 * - Flexible schedule retrieval (Specific Date, Date Range, Matchday/Round, 24h, 48h, 7d, Weekend, Matchweek)
 * - Automated Upcoming Fixture Data Verification (strictly NS/TBD; separates Live, Completed, Postponed, Cancelled, Suspended; detects reschedules)
 * - 7 League Fixture Graphic Templates x 5 Export Dimensions (1080x1080, 1080x1350, 1080x1920, 1920x1080, Long-Format)
 * - Automatic readability-preserving multi-page pagination (never shrinks text to unreadable sizes)
 * - Automated editable Caption Generator + seamless Omni-Channel Manual/Scheduled publishing via /api/admin/results-publisher
 * - Integrated directly into the existing Admin Results Graphics Studio & Public Football Results Centre
 */

(function (root) {
  'use strict';

  // ==========================================================================
  // 1. TEMPLATES, EXPORT DIMENSIONS & TIMEZONE METADATA
  // ==========================================================================

  const SCHEDULED_STATUSES = ['NS', 'TBD'];
  const COMPLETED_STATUSES = ['FT', 'AET', 'PEN'];
  const LIVE_STATUSES = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'];

  // 7 Required League Fixture Graphic Templates (Section 5)
  const FIXTURE_TEMPLATES = {
    league_fixtures: {
      id: 'league_fixtures',
      name: 'Individual League Fixtures',
      description: 'Serie A-inspired competition matchday schedule grouped by date with club crests, kickoff times & venues.',
      defaultOrientation: 'portrait_4_5'
    },
    matchday_fixtures: {
      id: 'matchday_fixtures',
      name: 'Matchday Fixtures',
      description: 'Dedicated matchday/round showcase featuring verified competition stage or matchweek calendar.',
      defaultOrientation: 'portrait_4_5'
    },
    weekend_fixtures: {
      id: 'weekend_fixtures',
      name: 'Weekend Fixtures',
      description: 'Friday-to-Monday weekend schedule spotlight with high-contrast kickoff badges.',
      defaultOrientation: 'portrait_4_5'
    },
    upcoming_24h: {
      id: 'upcoming_24h',
      name: 'Upcoming 24-Hour Fixtures',
      description: 'Next 24 hours schedule board with high-visibility kickoff countdown banner.',
      defaultOrientation: 'square_1_1'
    },
    upcoming_48h: {
      id: 'upcoming_48h',
      name: 'Upcoming 48-Hour Fixtures',
      description: 'Next 48 hours two-day fixture schedule grouped cleanly by kickoff day.',
      defaultOrientation: 'portrait_4_5'
    },
    seven_day_fixtures: {
      id: 'seven_day_fixtures',
      name: 'Seven-Day Fixtures',
      description: 'Complete 7-day league schedule automatically paginated or expandable in Long-Format.',
      defaultOrientation: 'long_format'
    },
    individual_match_card: {
      id: 'individual_match_card',
      name: 'Individual Match Cards',
      description: 'Marquee single-fixture graphic highlighting crests, VS badge, kickoff time, timezone & stadium.',
      defaultOrientation: 'square_1_1'
    }
  };

  // Competition-Specific Templates (UEFA League Phase + Domestic League Matchday + Cup/Knockout — integrated alongside the 7 core templates)
  const COMPETITION_SPECIFIC_TEMPLATES = {
    europa_league_phase: {
      id: 'europa_league_phase',
      name: '🟠 UEFA Europa League — League Phase',
      description: 'Orange & black Europa League fixture schedule with LEAGUE PHASE heading & kickoff-time groups.',
      defaultOrientation: 'portrait_4_5'
    },
    conference_league_phase: {
      id: 'conference_league_phase',
      name: '🟢 UEFA Conference League — League Phase',
      description: 'Green & black Conference League fixture schedule with LEAGUE PHASE heading & kickoff-time groups.',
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
      name: '🏟️ Domestic League Matchday (Auto-Theme by ID)',
      description: 'Automatically applies domestic league styling (Serie A, Serie B, LaLiga, LaLiga 2, Bundesliga, 2. Bundesliga, Premier League, Championship, Ligue 1, Primeira Liga, Brasileirão, Saudi Pro League) without forcing European League Phase headings.',
      defaultOrientation: 'portrait_4_5'
    },
    cup_knockout_board: {
      id: 'cup_knockout_board',
      name: '🏆 Cup & Knockout Round Schedule',
      description: 'Dedicated knockout cup layout for FA Cup, Coppa Italia, Copa del Rey, DFB-Pokal, Coupe de France, Taça de Portugal & international cups.',
      defaultOrientation: 'portrait_4_5'
    }
  };

  // 5 Required Export Dimensions (Section 5)
  const FIXTURE_EXPORT_DIMENSIONS = {
    square_1_1:         { id: 'square_1_1',         label: 'Square 1:1 (1080×1080)',         width: 1080, height: 1080, dynamicHeight: false, platforms: 'Instagram, X, Facebook, Telegram' },
    portrait_4_5:       { id: 'portrait_4_5',       label: 'Portrait 4:5 (1080×1350)',       width: 1080, height: 1350, dynamicHeight: false, platforms: 'Instagram Feed, Telegram, Facebook' },
    vertical_9_16:      { id: 'vertical_9_16',      label: 'Vertical 9:16 (1080×1920)',      width: 1080, height: 1920, dynamicHeight: false, platforms: 'Stories, Reels Cover, Mobile Vertical' },
    landscape_1920_1080:{ id: 'landscape_1920_1080',label: 'Landscape HD (1920×1080)',       width: 1920, height: 1080, dynamicHeight: false, platforms: 'Website Banner, X, YouTube Thumbnail' },
    long_format:        { id: 'long_format',        label: 'Long-Format Auto Height (1080 × Auto) — Full Slate', width: 1080, height: null, dynamicHeight: true,  platforms: 'Full Matchweek / 7-Day Full-Slate Infographic (Auto-Expanding Height)' }
  };

  const FIXTURE_RANGE_MODES = [
    { id: 'matchweek', label: 'Full Matchweek' },
    { id: 'weekend',   label: 'Weekend Fixtures' },
    { id: '24h',       label: 'Next 24 Hours' },
    { id: '48h',       label: 'Next 48 Hours' },
    { id: '7d',        label: 'Next 7 Days' },
    { id: 'date',      label: 'Specific Date' },
    { id: 'daterange', label: 'Date Range' }
  ];

  const TIMEZONE_LABELS = {
    UTC: 'UTC (GMT+0)',
    local: 'Local Time',
    'Africa/Lagos': 'WAT (UTC+1)',
    'Europe/London': 'GMT/BST (London)',
    'Europe/Paris': 'CET/CEST (Central Europe)',
    'Asia/Riyadh': 'AST (UTC+3)',
    'America/New_York': 'EST/EDT (New York)'
  };

  const QUICK_COMPETITION_SLUGS = [
    { slug: 'uefa.europa', label: '🟠 Europa League' },
    { slug: 'uefa.europa.conf', label: '🟢 Conference League' },
    { slug: 'uefa.champions', label: '🇪🇺 Champions League' },
    { slug: 'ita.1', label: '🇮🇹 Serie A' },
    { slug: 'eng.1', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League' },
    { slug: 'esp.1', label: '🇪🇸 LaLiga' },
    { slug: 'ger.1', label: '🇩🇪 Bundesliga' },
    { slug: 'fra.1', label: '🇫🇷 Ligue 1' },
    { slug: 'ksa.1', label: '🇸🇦 Saudi Pro League' },
    { slug: 'caf.champions', label: '🌍 CAF Champions League' }
  ];

  // Runtime caches (avoids unnecessary repeated API requests & tracks reschedules)
  let competitionsCatalogCache = null; // { fetchedAt, competitions, diagnostics }
  const leagueScheduleCache = new Map(); // cacheKey -> { cachedAt, payload }
  const observedFixtureKickoffs = new Map(); // fixtureId -> { kickoffAt, status }
  const inlineImageCache = new Map(); // url -> data:image/... or null
  let fixtureFetchSeq = 0;

  // Admin League Fixtures Mode State
  const state = {
    competitions: [],
    competitionsLoading: false,
    competitionsError: null,
    competitionSearch: '',
    selectedCompetitionSlug: 'ita.1',
    selectedCompetitionMeta: null,
    selectedSeason: '',
    selectedRound: '',
    rangeMode: 'matchweek',
    fromDate: '',
    toDate: '',
    timezone: 'UTC',
    template: 'league_fixtures',
    orientation: 'portrait_4_5',
    themeOverride: 'auto',
    groupByKickoffTime: true,
    headline: '',
    subtitle: '',
    showVenues: true,
    activePageIndex: 0,
    excludedFixtureIds: new Set(),
    dateOrder: [],             // non-mutating display order of date headers
    fixtureOrderByDate: {},    // dateIso -> [fixtureId, ...]
    caption: '',
    captionManuallyEdited: false,
    loadingFixtures: false,
    lastVerification: null,
    lastPages: [],
    lastApiDiagnostics: null,
    lastWindow: null,
    publishing: false,
    statusMessage: null,
    statusTone: 'info'
  };

  // ==========================================================================
  // 2. SHARED HELPERS (REUSING FootballResultsCentreEngine WHERE AVAILABLE)
  // ==========================================================================

  function core() {
    return root.FootballResultsCentreEngine || null;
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

  function resolveEffectiveTz(tz) {
    if (tz && tz !== 'local' && /^[A-Za-z0-9_\/+\-]+$/.test(String(tz))) return String(tz);
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && /^[A-Za-z0-9_\/+\-]+$/.test(detected)) return detected;
    } catch (e) {}
    return 'UTC';
  }

  function getTimezoneShortLabel(tz) {
    if (TIMEZONE_LABELS[tz]) return TIMEZONE_LABELS[tz];
    const eff = resolveEffectiveTz(tz);
    if (TIMEZONE_LABELS[eff]) return TIMEZONE_LABELS[eff];
    return eff;
  }

  function formatIsoDateInTz(isoInput, timezone = 'UTC') {
    if (!isoInput) return '';
    const d = isoInput instanceof Date ? isoInput : new Date(isoInput);
    if (isNaN(d.getTime())) return '';
    const tz = resolveEffectiveTz(timezone);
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
    return d.toISOString().slice(0, 10);
  }

  function formatKickoffTimeInTz(isoInput, timezone = 'UTC') {
    if (!isoInput) return 'TBD';
    const d = new Date(isoInput);
    if (isNaN(d.getTime())) return 'TBD';
    const tz = resolveEffectiveTz(timezone);
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d);
    } catch (e) {
      return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    }
  }

  function formatDisplayDateLong(isoDateStr) {
    if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDateStr))) return String(isoDateStr || '—');
    const [y, m, d] = String(isoDateStr).slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${days[dt.getUTCDay()]} · ${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
  }

  function formatDisplayDateShort(isoDateStr) {
    if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDateStr))) return String(isoDateStr || '—');
    const [y, m, d] = String(isoDateStr).slice(0, 10).split('-').map(Number);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
  }

  function getTodayIsoInTz(tz = 'UTC', offsetDays = 0) {
    const base = formatIsoDateInTz(new Date(), tz) || new Date().toISOString().slice(0, 10);
    if (!offsetDays) return base;
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }

  function resolveCompAccent(compName, compId) {
    const c = core();
    if (c && typeof c.resolveCompetitionMeta === 'function') {
      return c.resolveCompetitionMeta(compName, compId);
    }
    return { id: compId || null, name: compName || 'Competition', country: '', flag: '⚽', logoUrl: '', accent: '#2563eb', accentEnd: '#0f172a' };
  }

  function resolveClubCrestUrl(teamName, providerLogo, isHome) {
    const clean = String(providerLogo || '').trim();
    if (clean && /^https?:\/\//i.test(clean)) return clean;
    if (root.TeamIdentityService && typeof root.TeamIdentityService.resolveTeamCrestUrl === 'function') {
      const r = root.TeamIdentityService.resolveTeamCrestUrl(teamName, isHome);
      if (r && (/^https?:\/\//i.test(r) || /^data:image\//i.test(r))) return r;
    }
    return (root.TeamIdentityService && root.TeamIdentityService.NEUTRAL_CREST_PLACEHOLDER) || '';
  }

  function renderCrestImg(teamName, logoUrl, size = 20) {
    const safeName = escapeHtml(String(teamName || 'Club').replace(/data:image\/[^\s"']+/gi, '').trim() || 'Club');
    const safeSrc = logoUrl && (/^https?:\/\//i.test(logoUrl) || /^data:image\//i.test(logoUrl)) ? logoUrl : '';
    const fallback = (root.TeamIdentityService && root.TeamIdentityService.NEUTRAL_CREST_PLACEHOLDER) || '';
    if (!safeSrc && !fallback) {
      const initials = safeName.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:rgba(56,189,248,0.16);font-size:9px;font-weight:800;color:#e2e8f0;flex-shrink:0;">${escapeHtml(initials || 'FC')}</span>`;
    }
    const onErr = fallback ? ` onerror="this.onerror=null;this.src='${escapeHtml(fallback)}';"` : '';
    return `<img src="${escapeHtml(safeSrc || fallback)}" alt="${safeName} crest" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:4px;flex-shrink:0;"${onErr}>`;
  }

  function getTeamInitials(name) {
    const parts = String(name || 'FC').replace(/[^A-Za-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'FC';
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
    return (parts[0][0] + parts[1][0] + (parts[2] ? parts[2][0] : '')).slice(0, 3).toUpperCase();
  }

  function getTeamTint(name) {
    const pal = ['#2563eb', '#10b981', '#ef4444', '#6366f1', '#0ea5e9', '#f59e0b', '#059669', '#dc2626'];
    let s = 0;
    for (let i = 0; i < String(name || '').length; i++) s += String(name).charCodeAt(i);
    return pal[s % pal.length];
  }

  function truncate(str, maxLen = 20) {
    const s = String(str || '').trim();
    return s.length <= maxLen ? s : s.slice(0, Math.max(1, maxLen - 1)).trim() + '…';
  }

  function safeAdminAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      if (typeof localStorage !== 'undefined') {
        const sessionId = localStorage.getItem('userSessionId') || localStorage.getItem('dp_admin_session_token') || '';
        const isFounder = localStorage.getItem('user_role') === 'ADMIN' && localStorage.getItem('userLoggedIn') === 'true';
        if (sessionId) headers['Authorization'] = `Bearer ${sessionId}`;
        else if (isFounder) headers['X-Admin-Key'] = 'deep_admin_78_key';
      }
    } catch (e) {}
    return headers;
  }

  // ==========================================================================
  // 3. AUTOMATED UPCOMING FIXTURE DATA VERIFICATION ENGINE (SECTION 7)
  // ==========================================================================

  function normalizeFixtureStatus(rawShort, rawLong) {
    const c = core();
    if (c && typeof c.normalizeMatchStatusCode === 'function') {
      return c.normalizeMatchStatusCode(rawShort, rawLong);
    }
    return String(rawShort || 'NS').trim().toUpperCase();
  }

  function classifyFixtureStatusBucket(statusCode) {
    if (SCHEDULED_STATUSES.includes(statusCode)) return 'SCHEDULED';
    if (LIVE_STATUSES.includes(statusCode)) return 'LIVE';
    if (COMPLETED_STATUSES.includes(statusCode)) return 'COMPLETED';
    if (statusCode === 'PST') return 'POSTPONED';
    if (statusCode === 'CANC') return 'CANCELLED';
    if (['SUSP', 'ABD', 'INT'].includes(statusCode)) return 'SUSPENDED';
    return 'OTHER';
  }

  /**
   * Normalizes and verifies a single upcoming fixture record (API-Sports v3 or internal shape).
   */
  function verifyUpcomingFixture(raw, options = {}) {
    if (!raw || typeof raw !== 'object') {
      return { eligibleForUpcomingGraphic: false, bucket: 'INVALID', reasons: ['Malformed fixture object'], fixture: null };
    }

    const tz = options.timezone || 'UTC';
    const isApiShape = Boolean(raw.fixture && raw.teams);

    const fixtureId = isApiShape
      ? String(raw.fixture.id ?? '').trim()
      : String(raw.fixtureId || raw.matchId || raw.id || '').trim();
    const rawShort = isApiShape
      ? (raw.fixture.status?.short || raw.fixture.status?.providerRawStatus || '')
      : (raw.status || raw.statusShort || '');
    const rawLong = isApiShape ? (raw.fixture.status?.long || '') : (raw.statusLong || '');
    const status = normalizeFixtureStatus(rawShort, rawLong);
    const bucket = classifyFixtureStatusBucket(status);

    const homeTeam = isApiShape
      ? String(raw.teams.home?.name || '').trim()
      : String(raw.homeTeam?.name || raw.homeTeam || '').trim();
    const awayTeam = isApiShape
      ? String(raw.teams.away?.name || '').trim()
      : String(raw.awayTeam?.name || raw.awayTeam || '').trim();
    const homeLogo = resolveClubCrestUrl(homeTeam, isApiShape ? raw.teams.home?.logo : (raw.homeLogo || raw.homeTeam?.logo), true);
    const awayLogo = resolveClubCrestUrl(awayTeam, isApiShape ? raw.teams.away?.logo : (raw.awayLogo || raw.awayTeam?.logo), false);

    const rawCompName = isApiShape ? (raw.league?.name || '') : (raw.competition || raw.league || '');
    const rawCompId = isApiShape ? raw.league?.id : (raw.competitionId || raw.leagueId);
    const rawCompLogo = isApiShape ? raw.league?.logo : (raw.competitionLogo || raw.leagueLogo);
    const compMeta = resolveCompAccent(rawCompName, rawCompId);
    if (rawCompLogo && /^https?:\/\//i.test(rawCompLogo)) {
      compMeta.logoUrl = rawCompLogo;
    }

    const kickoffAt = isApiShape ? (raw.fixture.date || '') : (raw.kickoffAt || raw.date || '');
    const kickoffMs = kickoffAt ? Date.parse(kickoffAt) : NaN;
    const matchDate = Number.isFinite(kickoffMs) ? formatIsoDateInTz(kickoffAt, tz) : '';
    const kickoffTime = Number.isFinite(kickoffMs) ? formatKickoffTimeInTz(kickoffAt, tz) : 'TBD';

    const venueObj = isApiShape ? raw.fixture.venue : raw.venue;
    const venueLabel = venueObj
      ? (typeof venueObj === 'string'
        ? venueObj.trim()
        : [venueObj.name, venueObj.city].filter(Boolean).join(', '))
      : null;

    const round = isApiShape ? (raw.league?.round || null) : (raw.round || null);
    const stage = isApiShape ? (raw.league?.stage || null) : (raw.stage || null);
    const matchday = isApiShape ? (raw.league?.matchday || null) : (raw.matchday || null);
    const season = isApiShape ? (raw.league?.season || null) : (raw.season || null);
    const seasonDisplay = isApiShape ? (raw.league?.seasonDisplay || null) : (raw.seasonDisplay || null);
    const compSlug = isApiShape ? (raw.league?.slug || null) : (raw.competitionSlug || raw.slug || null);

    const reasons = [];
    if (!fixtureId) reasons.push('Missing stable fixture ID');
    if (!rawCompId && !compMeta.name) reasons.push('Missing competition identity');
    if (!homeTeam) reasons.push('Missing home team');
    if (!awayTeam) reasons.push('Missing away team');
    if (!kickoffAt || !Number.isFinite(kickoffMs)) reasons.push('Missing or invalid kickoff timestamp');

    // Reschedule detection across polling cycles
    let rescheduled = false;
    let previousKickoffAt = null;
    if (fixtureId && Number.isFinite(kickoffMs)) {
      const prev = observedFixtureKickoffs.get(fixtureId);
      if (prev && prev.kickoffAt && prev.kickoffAt !== kickoffAt) {
        rescheduled = true;
        previousKickoffAt = prev.kickoffAt;
      }
      observedFixtureKickoffs.set(fixtureId, { kickoffAt, status });
    }

    const canonical = {
      fixtureId,
      matchId: fixtureId,
      competitionId: rawCompId || compMeta.id || null,
      competitionSlug: compSlug,
      competition: compMeta.name || rawCompName,
      competitionMeta: compMeta,
      homeTeam,
      awayTeam,
      homeLogo,
      awayLogo,
      kickoffAt,
      matchDate,
      kickoffTime,
      timezone: resolveEffectiveTz(tz),
      status,
      bucket,
      round,
      stage,
      matchday,
      season,
      seasonDisplay,
      venue: venueLabel || null,
      rescheduled,
      previousKickoffAt,
      homeScore: isApiShape ? (raw.goals?.home ?? null) : (raw.homeScore ?? null),
      awayScore: isApiShape ? (raw.goals?.away ?? null) : (raw.awayScore ?? null),
      source: raw._provider || raw.source || 'API_SPORTS_V3'
    };

    if (bucket !== 'SCHEDULED') {
      return {
        eligibleForUpcomingGraphic: false,
        bucket,
        reasons: [`Status "${status}" (${bucket}) is not eligible as an upcoming scheduled fixture.`],
        fixture: canonical
      };
    }

    if (reasons.length > 0) {
      return {
        eligibleForUpcomingGraphic: false,
        bucket: 'INVALID',
        reasons,
        fixture: canonical
      };
    }

    return {
      eligibleForUpcomingGraphic: true,
      bucket: 'SCHEDULED',
      reasons: [],
      fixture: canonical
    };
  }

  /**
   * Verifies and classifies a full batch of league fixtures into explicit buckets (Section 7).
   */
  function verifyUpcomingFixturesBatch(rawFixtures = [], options = {}) {
    const verifiedScheduled = [];
    const liveFixtures = [];
    const completedFixtures = [];
    const postponedFixtures = [];
    const cancelledFixtures = [];
    const suspendedFixtures = [];
    const invalidFixtures = [];
    const duplicatesRemoved = [];
    const rescheduledFixtures = [];

    const seenIds = new Set();
    const seenComposite = new Set();
    const list = Array.isArray(rawFixtures) ? rawFixtures : [];

    for (const raw of list) {
      const res = verifyUpcomingFixture(raw, options);
      const fx = res.fixture;
      if (!fx) {
        invalidFixtures.push({ fixture: null, reasons: res.reasons });
        continue;
      }

      const compKey = `${fx.homeTeam.toLowerCase()}|${fx.awayTeam.toLowerCase()}|${fx.matchDate}`;
      if ((fx.fixtureId && seenIds.has(fx.fixtureId)) || (fx.homeTeam && fx.awayTeam && fx.matchDate && seenComposite.has(compKey))) {
        duplicatesRemoved.push({ fixtureId: fx.fixtureId, homeTeam: fx.homeTeam, awayTeam: fx.awayTeam });
        continue;
      }
      if (fx.fixtureId) seenIds.add(fx.fixtureId);
      if (fx.homeTeam && fx.awayTeam && fx.matchDate) seenComposite.add(compKey);

      if (fx.rescheduled) {
        rescheduledFixtures.push({ fixtureId: fx.fixtureId, matchup: `${fx.homeTeam} vs ${fx.awayTeam}`, previousKickoffAt: fx.previousKickoffAt, kickoffAt: fx.kickoffAt });
      }

      if (res.eligibleForUpcomingGraphic) verifiedScheduled.push(fx);
      else if (res.bucket === 'LIVE') liveFixtures.push(fx);
      else if (res.bucket === 'COMPLETED') completedFixtures.push(fx);
      else if (res.bucket === 'POSTPONED') postponedFixtures.push(fx);
      else if (res.bucket === 'CANCELLED') cancelledFixtures.push(fx);
      else if (res.bucket === 'SUSPENDED') suspendedFixtures.push(fx);
      else invalidFixtures.push({ fixture: fx, reasons: res.reasons });
    }

    verifiedScheduled.sort((a, b) => String(a.kickoffAt || '').localeCompare(String(b.kickoffAt || '')));

    return {
      verifiedScheduled,
      buckets: {
        scheduled: verifiedScheduled,
        live: liveFixtures,
        completed: completedFixtures,
        postponed: postponedFixtures,
        cancelled: cancelledFixtures,
        suspended: suspendedFixtures,
        invalid: invalidFixtures
      },
      counts: {
        totalInspected: list.length,
        scheduled: verifiedScheduled.length,
        live: liveFixtures.length,
        completed: completedFixtures.length,
        postponed: postponedFixtures.length,
        cancelled: cancelledFixtures.length,
        suspended: suspendedFixtures.length,
        invalid: invalidFixtures.length,
        duplicates: duplicatesRemoved.length,
        rescheduled: rescheduledFixtures.length
      },
      duplicatesRemoved,
      rescheduledFixtures,
      timezone: resolveEffectiveTz(options.timezone || 'UTC'),
      verifiedAt: new Date().toISOString()
    };
  }

  function resetFixtureHistoryForTesting() {
    observedFixtureKickoffs.clear();
    leagueScheduleCache.clear();
    competitionsCatalogCache = null;
  }

  // ==========================================================================
  // 4. DYNAMIC COMPETITION CATALOG & LEAGUE FIXTURE RETRIEVAL
  // ==========================================================================

  async function fetchCompetitionsCatalog(forceRefresh = false) {
    if (!forceRefresh && competitionsCatalogCache && (Date.now() - competitionsCatalogCache.fetchedAt) < 30 * 60 * 1000) {
      return competitionsCatalogCache;
    }
    if (typeof root.fetch !== 'function') {
      return { competitions: [], diagnostics: { primaryStatus: 'NO_FETCH' } };
    }
    try {
      const res = await root.fetch(`/api/fixtures?mode=competitions${forceRefresh ? '&refresh=1' : ''}`, {
        headers: { 'Accept': 'application/json' }
      });
      if (res && res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.competitions)) {
          competitionsCatalogCache = {
            fetchedAt: Date.now(),
            competitions: json.competitions,
            diagnostics: json.diagnostics || {}
          };
          return competitionsCatalogCache;
        }
      }
    } catch (e) {}
    return { competitions: [], diagnostics: { primaryStatus: 'ERROR' } };
  }

  async function fetchLeagueFixtures({ league, rangeMode = 'matchweek', from = '', to = '', round = '', season = '', timezone = 'UTC', forceRefresh = false }) {
    const effTz = resolveEffectiveTz(timezone);
    const cacheKey = `${league}|${rangeMode}|${from}|${to}|${round}|${season}|${effTz}`;
    const cached = leagueScheduleCache.get(cacheKey);
    if (!forceRefresh && cached && (Date.now() - cached.cachedAt) < 120 * 1000) {
      return cached.payload;
    }

    const params = new URLSearchParams();
    params.set('mode', 'league-fixtures');
    params.set('league', String(league || 'ita.1'));
    params.set('range', String(rangeMode || 'matchweek'));
    params.set('timezone', effTz);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (round) params.set('round', round);
    if (season) params.set('season', season);
    if (forceRefresh) params.set('refresh', '1');

    let rawResponse = [];
    let compMeta = null;
    let windowMeta = { rangeMode, from, to, timezone: effTz };
    let apiDiagnostics = null;
    let apiError = null;

    if (typeof root.fetch === 'function') {
      try {
        const res = await root.fetch(`/api/fixtures?${params.toString()}`, {
          headers: { 'Accept': 'application/json' }
        });
        if (res && res.ok) {
          const json = await res.json();
          if (Array.isArray(json.response)) rawResponse = json.response;
          if (json.competition) compMeta = json.competition;
          if (json.window) windowMeta = json.window;
          if (json.diagnostics) apiDiagnostics = json.diagnostics;
          if (json.success === false && json.error) apiError = json.error;
        } else {
          apiError = `HTTP ${res ? res.status : 'error'} loading league fixtures`;
        }
      } catch (err) {
        apiError = err && err.message ? err.message : 'Unable to reach fixtures provider';
      }
    }

    const verification = verifyUpcomingFixturesBatch(rawResponse, { timezone: effTz });
    const payload = {
      success: !apiError,
      apiError,
      competition: compMeta,
      window: windowMeta,
      diagnostics: apiDiagnostics,
      verification
    };

    if (!apiError && rawResponse.length > 0) {
      leagueScheduleCache.set(cacheKey, { cachedAt: Date.now(), payload });
    }
    return payload;
  }

  // ==========================================================================
  // 5. NON-MUTATING GROUPING, READABILITY PAGINATION & GRAPHICS GENERATOR (SECTIONS 4 & 5)
  // ==========================================================================

  /**
   * Groups verified scheduled fixtures by matchDate (in selected timezone),
   * honoring admin dateOrder & fixtureOrderByDate WITHOUT mutating source objects.
   */
  function groupFixturesByDate(scheduledFixtures = [], dateOrder = [], fixtureOrderByDate = {}) {
    const map = new Map();
    for (const fx of (Array.isArray(scheduledFixtures) ? scheduledFixtures : [])) {
      const dateKey = fx.matchDate || 'TBD';
      if (!map.has(dateKey)) {
        map.set(dateKey, { date: dateKey, dateLabel: formatDisplayDateLong(dateKey), fixtures: [] });
      }
      map.get(dateKey).fixtures.push(fx);
    }

    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      const ia = dateOrder.indexOf(a.date);
      const ib = dateOrder.indexOf(b.date);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.date.localeCompare(b.date);
    });

    for (const g of groups) {
      const customOrder = Array.isArray(fixtureOrderByDate[g.date]) ? fixtureOrderByDate[g.date] : [];
      if (customOrder.length > 0) {
        g.fixtures = g.fixtures.slice().sort((a, b) => {
          const ia = customOrder.indexOf(a.fixtureId);
          const ib = customOrder.indexOf(b.fixtureId);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return String(a.kickoffAt || '').localeCompare(String(b.kickoffAt || ''));
        });
      }
    }
    return groups;
  }

  /**
   * Automatically paginates fixtures for fixed-height dimensions so text NEVER shrinks below readable size!
   * For long_format, keeps all fixtures on 1 dynamically-sized vertical canvas.
   */
  function paginateFixtureGroups(dateGroups, { templateId, dim, showVenues = true }) {
    if (templateId === 'individual_match_card') {
      const flat = dateGroups.flatMap(g => g.fixtures.map(fx => ({ date: g.date, dateLabel: g.dateLabel, fixtures: [fx] })));
      return flat.length > 0 ? flat.map(item => [item]) : [[]];
    }

    if (dim.dynamicHeight || dim.height == null) {
      return [dateGroups];
    }

    const isLandscape = dim.width > dim.height;
    // Strict minimum readable row metrics (never shrinks text to unreadable sizes!)
    const rowH = showVenues ? (isLandscape ? 68 : 74) : (isLandscape ? 58 : 64);
    const headerH = 40;
    const topChrome = isLandscape ? 230 : (dim.height >= 1900 ? 310 : 270);
    const footerChrome = dim.height >= 1900 ? 150 : 120;
    const usableH = Math.max(300, dim.height - topChrome - footerChrome);
    const maxUnitsPerCol = usableH;
    const totalPageCapacity = isLandscape ? maxUnitsPerCol * 2 : maxUnitsPerCol;

    const pages = [];
    let currentPage = [];
    let usedCapacity = 0;

    for (const g of dateGroups) {
      let remaining = g.fixtures.slice();
      while (remaining.length > 0) {
        const neededForHeaderAndOne = headerH + rowH + 10;
        if (usedCapacity > 0 && usedCapacity + neededForHeaderAndOne > totalPageCapacity) {
          pages.push(currentPage);
          currentPage = [];
          usedCapacity = 0;
        }
        const avail = Math.max(rowH, totalPageCapacity - usedCapacity - headerH - 10);
        const fitCount = Math.max(1, Math.floor(avail / rowH));
        const slice = remaining.slice(0, fitCount);
        remaining = remaining.slice(fitCount);
        currentPage.push({ date: g.date, dateLabel: g.dateLabel, fixtures: slice });
        usedCapacity += headerH + slice.length * rowH + 14;

        if (remaining.length > 0) {
          pages.push(currentPage);
          currentPage = [];
          usedCapacity = 0;
        }
      }
    }

    if (currentPage.length > 0 || pages.length === 0) {
      pages.push(currentPage);
    }
    return pages;
  }

  function renderBrandShieldSvg(x, y, size) {
    const brand = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    if (brand && typeof brand.renderCompactBrandEmblemSvg === 'function') {
      return brand.renderCompactBrandEmblemSvg(x, y, size, 'fxEmb');
    }
    const s = size / 48;
    return `
      <g transform="translate(${x}, ${y}) scale(${s.toFixed(3)})" data-brand-standard="deeppredictbet-master-v1" data-brand-asset="compact-emblem">
        <defs>
          <linearGradient id="dpFixShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#16A34A"/>
            <stop offset="50%" stop-color="#2563EB"/>
            <stop offset="100%" stop-color="#DC2626"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22.5" fill="#070f23" stroke="url(#dpFixShieldGrad)" stroke-width="3"/>
        <text x="23.5" y="29.5" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="16.5" letter-spacing="-0.4"><tspan fill="#16A34A">D</tspan><tspan fill="#2563EB">P</tspan><tspan fill="#DC2626">B</tspan></text>
        <rect x="11" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#16A34A"/>
        <rect x="20" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#2563EB"/>
        <rect x="29" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#DC2626"/>
      </g>
    `;
  }

  function renderSvgClubBadge(cx, cy, radius, teamName, crestMap = {}) {
    const inlineUri = crestMap && crestMap[teamName];
    const tint = getTeamTint(teamName);
    const initials = escapeXml(getTeamInitials(teamName));
    const clipId = `fclip_${Math.round(cx)}_${Math.round(cy)}_${initials.replace(/[^A-Z0-9]/g, '')}`;

    if (inlineUri && /^data:image\//i.test(inlineUri)) {
      const d = radius * 2;
      return `
        <g>
          <circle cx="${cx}" cy="${cy}" r="${radius + 2}" fill="#0f172a" stroke="rgba(148,163,184,0.35)" stroke-width="1.5"/>
          <clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${radius}"/></clipPath>
          <image href="${escapeXml(inlineUri)}" x="${cx - radius}" y="${cy - radius}" width="${d}" height="${d}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipId})"/>
        </g>
      `;
    }
    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${radius + 1.5}" fill="#0b1224" stroke="${tint}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="${radius - 2.5}" fill="${tint}" fill-opacity="0.24"/>
        <text x="${cx}" y="${cy + Math.round(radius * 0.34)}" text-anchor="middle" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${Math.max(11, Math.round(radius * 0.72))}" font-weight="900">${initials}</text>
      </g>
    `;
  }

  /**
   * Generates deterministic, publication-grade League Fixtures SVG pages (1 or more numbered pages).
   * Strictly uses verified scheduled fixtures (NS/TBD). Never invents rounds, kickoff times, or crests.
   */
  function generateLeagueFixturesGraphicPages(config = {}) {
    const rawTpl = String(config.template || 'league_fixtures');
    const requestedOrientation = config.orientation === '1080xAuto' ? 'long_format' : config.orientation;
    const themeOverride = config.themeOverride || 'auto';
    const useCompetitionThemeEngine = Boolean(
      (COMPETITION_SPECIFIC_TEMPLATES[rawTpl] || (themeOverride && themeOverride !== 'auto') || config.groupByKickoffTime === true) &&
      root.CompetitionThemeEngine &&
      typeof root.CompetitionThemeEngine.renderCompetitionLeaguePhasePages === 'function' &&
      rawTpl !== 'individual_match_card'
    );

    // Delegate Europa League / Conference League / Auto-Themed League Phase / Kickoff-Grouped boards to CompetitionThemeEngine
    if (useCompetitionThemeEngine && (COMPETITION_SPECIFIC_TEMPLATES[rawTpl] || (themeOverride && themeOverride !== 'auto'))) {
      return root.CompetitionThemeEngine.renderCompetitionLeaguePhasePages({
        mode: 'FIXTURES',
        template: rawTpl,
        orientation: requestedOrientation || (COMPETITION_SPECIFIC_TEMPLATES[rawTpl]?.defaultOrientation || 'portrait_4_5'),
        themeOverride,
        timezone: config.timezone || 'UTC',
        competitionId: config.competitionId ?? config.competitionMeta?.id ?? null,
        competitionSlug: config.competitionSlug || config.competitionMeta?.slug || '',
        competitionName: config.competitionName || config.competitionMeta?.name || '',
        competitionMeta: config.competitionMeta || null,
        season: config.season || '',
        round: config.round || '',
        matchday: config.matchday || '',
        headline: config.headline || '',
        subtitle: config.subtitle !== undefined ? config.subtitle : '',
        showVenues: config.showVenues === true,
        items: config.fixtures || [],
        dateOrder: config.dateOrder || [],
        fixtureOrderByDate: config.fixtureOrderByDate || {},
        inlineCrestMap: config.inlineCrestMap || {}
      });
    }

    const templateId = FIXTURE_TEMPLATES[rawTpl] ? rawTpl : 'league_fixtures';
    const dimKey = FIXTURE_EXPORT_DIMENSIONS[requestedOrientation]
      ? requestedOrientation
      : (FIXTURE_TEMPLATES[templateId].defaultOrientation || 'portrait_4_5');
    const baseDim = FIXTURE_EXPORT_DIMENSIONS[dimKey];
    const tz = resolveEffectiveTz(config.timezone || 'UTC');
    const tzLabel = getTimezoneShortLabel(config.timezone || tz);
    const showVenues = config.showVenues !== false;

    const scheduledOnly = (Array.isArray(config.fixtures) ? config.fixtures : []).filter(fx =>
      fx && fx.fixtureId && fx.homeTeam && fx.awayTeam && fx.kickoffAt && SCHEDULED_STATUSES.includes(String(fx.status || '').toUpperCase())
    );

    const dateGroups = groupFixturesByDate(scheduledOnly, config.dateOrder || [], config.fixtureOrderByDate || {});
    const compInfo = config.competitionMeta || (scheduledOnly[0] && scheduledOnly[0].competitionMeta) || resolveCompAccent(config.competitionName || 'Football Competition');
    const compName = (config.competitionMeta && config.competitionMeta.name) || compInfo.name || 'FOOTBALL FIXTURES';
    const accentMeta = resolveCompAccent(compName, compInfo.id);
    const seasonDisplay = (config.competitionMeta && config.competitionMeta.seasonDisplay) || (scheduledOnly[0] && scheduledOnly[0].seasonDisplay) || (config.season ? `${config.season}` : '');
    const verifiedRound = config.round || (scheduledOnly.find(f => f.round)?.round) || '';

    const defaultHeadline = (() => {
      if (templateId === 'weekend_fixtures') return `${compName.toUpperCase()} WEEKEND FIXTURES`;
      if (templateId === 'upcoming_24h') return `${compName.toUpperCase()} — NEXT 24 HOURS`;
      if (templateId === 'upcoming_48h') return `${compName.toUpperCase()} — NEXT 48 HOURS`;
      if (templateId === 'seven_day_fixtures') return `${compName.toUpperCase()} — 7-DAY SCHEDULE`;
      if (templateId === 'individual_match_card') return `${compName.toUpperCase()} MATCHDAY SPOTLIGHT`;
      if (templateId === 'matchday_fixtures' && verifiedRound) return `${compName.toUpperCase()} · ${verifiedRound.toUpperCase()}`;
      return `${compName.toUpperCase()} FIXTURES`;
    })();

    const dateSpanLabel = dateGroups.length > 0
      ? (dateGroups.length === 1
        ? formatDisplayDateShort(dateGroups[0].date)
        : `${formatDisplayDateShort(dateGroups[0].date)} – ${formatDisplayDateShort(dateGroups[dateGroups.length - 1].date)}`)
      : 'UPCOMING SCHEDULE';

    const defaultSubtitleParts = [];
    if (verifiedRound) defaultSubtitleParts.push(verifiedRound.toUpperCase());
    if (seasonDisplay) defaultSubtitleParts.push(seasonDisplay.toUpperCase());
    defaultSubtitleParts.push(dateSpanLabel);

    const headline = String(config.headline || defaultHeadline).trim().toUpperCase();
    const subtitle = String(config.subtitle !== undefined && config.subtitle !== '' ? config.subtitle : defaultSubtitleParts.join(' · ')).trim().toUpperCase();
    const crestMap = config.inlineCrestMap || {};

    const pagedGroups = paginateFixtureGroups(dateGroups, { templateId, dim: baseDim, showVenues });
    const totalPages = pagedGroups.length;

    return pagedGroups.map((pageDateGroups, pageIdx) => {
      const pageNum = pageIdx + 1;
      const W = baseDim.width;
      const isAutoHeight = Boolean(baseDim.dynamicHeight || baseDim.height == null);
      const isLandscape = !isAutoHeight && W > (baseDim.height || 0);
      const padX = Math.round(W * 0.048);
      const headerTop = !isAutoHeight && (baseDim.height || 0) >= 1900 ? 66 : 40;
      const rowH = showVenues ? (isLandscape ? 68 : 74) : (isLandscape ? 58 : 64);
      const dateHeaderH = 40;
      const footerH = 104;

      const pageFixturesCount = pageDateGroups.reduce((s, g) => s + g.fixtures.length, 0);
      const contentTopY = headerTop + (isLandscape ? 168 : 194);

      // Full-Slate Auto-Height (1080 × Auto): exact content-driven height with zero cap or truncation
      let H = baseDim.height || 1350;
      if (isAutoHeight) {
        if (pageFixturesCount === 0) {
          H = Math.max(960, contentTopY + 300 + footerH);
        } else if (templateId === 'individual_match_card') {
          H = Math.max(1080, contentTopY + 10 + 540 + 36 + footerH);
        } else {
          const exactContentH = pageDateGroups.reduce(
            (sum, g) => sum + (dateHeaderH + 8) + (g.fixtures.length * rowH) + 12,
            0
          );
          H = Math.max(1080, contentTopY + exactContentH + 28 + footerH);
        }
      }

      const contentBottomY = H - footerH - 18;
      let renderedFixturesCount = 0;

      let svgBody = `
        <defs>
          <linearGradient id="dpFixBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#050b18"/>
            <stop offset="50%" stop-color="#0b152c"/>
            <stop offset="100%" stop-color="#050914"/>
          </linearGradient>
          <radialGradient id="dpFixCompGlow" cx="50%" cy="14%" r="55%">
            <stop offset="0%" stop-color="${accentMeta.accent}" stop-opacity="0.30"/>
            <stop offset="100%" stop-color="${accentMeta.accent}" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="dpFixGreenGlow" cx="12%" cy="88%" r="45%">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.18"/>
            <stop offset="100%" stop-color="#10b981" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="dpFixRedGlow" cx="90%" cy="90%" r="42%">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="dpFixTriBar" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#16A34A"/>
            <stop offset="50%" stop-color="#2563EB"/>
            <stop offset="100%" stop-color="#DC2626"/>
          </linearGradient>
          <linearGradient id="dpFixTimePill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${accentMeta.accent}" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#0b162e"/>
          </linearGradient>
        </defs>

        <!-- Background & Subtle Neon Accents -->
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpFixBg)"/>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpFixCompGlow)"/>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpFixGreenGlow)"/>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpFixRedGlow)"/>
        <rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="26" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="1.5"/>
        <rect x="0" y="0" width="${W}" height="7" fill="url(#dpFixTriBar)"/>
      `;

      // Header Row: Master DeepPredictBet Brand + Competition Badge + Timezone / Page Pill
      const brandApi = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
      svgBody += brandApi && typeof brandApi.renderHeaderBrandLockupSvg === 'function'
        ? brandApi.renderHeaderBrandLockupSvg(padX, headerTop, {
            emblemSize: 46,
            subtitle: 'VERIFIED FIXTURE SCHEDULE STUDIO',
            subtitleColor: '#94a3b8',
            uniqueId: `fxHdr_${pageNum}`
          })
        : `${renderBrandShieldSvg(padX, headerTop, 46)}
          <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="header-lockup">
            <text x="${padX + 58}" y="${headerTop + 25}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="25" font-weight="900" font-style="italic" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan></text>
            <text x="${padX + 58}" y="${headerTop + 43}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing="1.9">VERIFIED FIXTURE SCHEDULE STUDIO</text>
          </g>`;
      const compLogoKey = '__COMP_LOGO__';
      const inlineCompLogo = crestMap && crestMap[compLogoKey];
      svgBody += `
        ${inlineCompLogo && /^data:image\//i.test(inlineCompLogo) ? `
          <rect x="${W / 2 - 25}" y="${headerTop}" width="50" height="50" rx="12" fill="rgba(255,255,255,0.94)" stroke="${accentMeta.accent}" stroke-width="2"/>
          <image href="${escapeXml(inlineCompLogo)}" xlink:href="${escapeXml(inlineCompLogo)}" x="${W / 2 - 20}" y="${headerTop + 5}" width="40" height="40" preserveAspectRatio="xMidYMid meet"/>
        ` : ''}

        <!-- Timezone & Page Pill (Top Right) -->
        <rect x="${W - padX - 290}" y="${headerTop + 4}" width="290" height="38" rx="19" fill="${pageFixturesCount > 0 ? 'rgba(56,189,248,0.14)' : 'rgba(245,158,11,0.14)'}" stroke="${pageFixturesCount > 0 ? 'rgba(56,189,248,0.48)' : 'rgba(245,158,11,0.48)'}" stroke-width="1.5"/>
        <text x="${W - padX - 145}" y="${headerTop + 28}" text-anchor="middle" fill="${pageFixturesCount > 0 ? '#7dd3fc' : '#fbbf24'}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1">🕒 ${escapeXml(tzLabel.toUpperCase())}${totalPages > 1 ? ` · PAGE ${pageNum}/${totalPages}` : ''}</text>
      `;

      // Competition Showcase Headline + Verified Season/Round Subtitle
      const titleY = headerTop + (isLandscape ? 102 : 112);
      const hSize = isLandscape ? 42 : (headline.length > 30 ? 34 : (headline.length > 22 ? 40 : 46));
      svgBody += `
        <text x="${W / 2}" y="${titleY}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${hSize}" font-weight="900" letter-spacing="1.8">${escapeXml(headline)}</text>
        <rect x="${W / 2 - 150}" y="${titleY + 14}" width="300" height="4" rx="2" fill="url(#dpFixTriBar)"/>
        <text x="${W / 2}" y="${titleY + 42}" text-anchor="middle" fill="#cbd5e1" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" letter-spacing="2.6">${escapeXml(subtitle)}</text>
      `;

      if (pageFixturesCount === 0) {
        svgBody += `
          <rect x="${padX}" y="${contentTopY + 40}" width="${W - padX * 2}" height="220" rx="22" fill="rgba(15,23,42,0.84)" stroke="rgba(245,158,11,0.4)" stroke-width="1.5"/>
          <text x="${W / 2}" y="${contentTopY + 135}" text-anchor="middle" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" font-weight="800">NO VERIFIED UPCOMING FIXTURES SELECTED</text>
          <text x="${W / 2}" y="${contentTopY + 174}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16" font-weight="600">Select a competition and schedule window with confirmed upcoming (NS/TBD) fixtures.</text>
        `;
      } else if (templateId === 'individual_match_card') {
        const fx = pageDateGroups[0].fixtures[0];
        renderedFixturesCount = 1;
        const cardW = W - padX * 2;
        const cardH = Math.min(540, contentBottomY - contentTopY - 20);
        const cardY = contentTopY + 10;
        const midX = W / 2;
        const midY = cardY + cardH * 0.50;

        svgBody += `
          <rect x="${padX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="28" fill="rgba(12,22,43,0.92)" stroke="${accentMeta.accent}" stroke-width="2.5"/>
          <rect x="${padX + 26}" y="${cardY + 24}" width="${cardW - 52}" height="48" rx="14" fill="${accentMeta.accent}" fill-opacity="0.22" stroke="${accentMeta.accent}" stroke-width="1.4"/>
          <text x="${midX}" y="${cardY + 54}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="19" font-weight="900" letter-spacing="1.8">${escapeXml(formatDisplayDateLong(fx.matchDate))}</text>

          ${renderSvgClubBadge(padX + cardW * 0.22, midY - 24, 58, fx.homeTeam, crestMap)}
          <text x="${padX + cardW * 0.22}" y="${midY + 72}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="26" font-weight="900">${escapeXml(truncate(fx.homeTeam, 18))}</text>
          <text x="${padX + cardW * 0.22}" y="${midY + 98}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1.4">HOME</text>

          <!-- Central Kickoff Box -->
          <rect x="${midX - 115}" y="${midY - 62}" width="230" height="114" rx="22" fill="url(#dpFixTimePill)" stroke="url(#dpFixTriBar)" stroke-width="2.5"/>
          <text x="${midX}" y="${midY - 24}" text-anchor="middle" fill="#34d399" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15" font-weight="900" letter-spacing="2">KICKOFF</text>
          <text x="${midX}" y="${midY + 24}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" letter-spacing="2">${escapeXml(fx.kickoffTime)}</text>
          <text x="${midX}" y="${midY + 74}" text-anchor="middle" fill="#7dd3fc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="800">${escapeXml(tzLabel.toUpperCase())}</text>
          ${showVenues && fx.venue ? `<text x="${midX}" y="${cardY + cardH - 28}" text-anchor="middle" fill="#cbd5e1" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15" font-weight="700">📍 ${escapeXml(truncate(fx.venue, 48))}</text>` : ''}

          ${renderSvgClubBadge(padX + cardW * 0.78, midY - 24, 58, fx.awayTeam, crestMap)}
          <text x="${padX + cardW * 0.78}" y="${midY + 72}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="26" font-weight="900">${escapeXml(truncate(fx.awayTeam, 18))}</text>
          <text x="${padX + cardW * 0.78}" y="${midY + 98}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="1.4">AWAY</text>
        `;
      } else if (isLandscape) {
        // Balanced 2-Column 1920x1080 Widescreen Fixture Board
        const colGap = 32;
        const colW = (W - padX * 2 - colGap) / 2;
        const leftGroups = [];
        const rightGroups = [];
        if (pageDateGroups.length === 1 && pageDateGroups[0].fixtures.length > 4) {
          const single = pageDateGroups[0];
          const midSplit = Math.ceil(single.fixtures.length / 2);
          leftGroups.push({ date: single.date, dateLabel: single.dateLabel, fixtures: single.fixtures.slice(0, midSplit) });
          rightGroups.push({ date: single.date, dateLabel: `${single.dateLabel} (CONT.)`, fixtures: single.fixtures.slice(midSplit) });
        } else {
          let lw = 0, rw = 0;
          for (const g of pageDateGroups) {
            const wt = 1 + g.fixtures.length;
            if (lw <= rw) { leftGroups.push(g); lw += wt; }
            else { rightGroups.push(g); rw += wt; }
          }
        }

        const renderCol = (cols, startX) => {
          let curY = contentTopY;
          for (const g of cols) {
            if (curY + dateHeaderH > contentBottomY) break;
            svgBody += `
              <rect x="${startX}" y="${curY}" width="${colW}" height="${dateHeaderH}" rx="10" fill="${accentMeta.accent}" fill-opacity="0.26" stroke="${accentMeta.accent}" stroke-width="1.5"/>
              <rect x="${startX}" y="${curY}" width="7" height="${dateHeaderH}" rx="3" fill="${accentMeta.accent}"/>
              <text x="${startX + 20}" y="${curY + 26}" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="16" font-weight="900" letter-spacing="1.4">${escapeXml(g.dateLabel)}</text>
              <text x="${startX + colW - 16}" y="${curY + 25}" text-anchor="end" fill="#e2e8f0" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="12" font-weight="800">${g.fixtures.length} ${g.fixtures.length === 1 ? 'MATCH' : 'MATCHES'}</text>
            `;
            curY += dateHeaderH + 8;

            for (const fx of g.fixtures) {
              if (curY + rowH > contentBottomY) break;
              const midX = startX + colW / 2;
              const cy = curY + (rowH - 6) / 2;
              const hasVenue = showVenues && fx.venue;
              const nameY = hasVenue ? cy - 2 : cy + 6;
              svgBody += `
                <rect x="${startX}" y="${curY}" width="${colW}" height="${rowH - 6}" rx="12" fill="rgba(13,23,44,0.88)" stroke="rgba(148,163,184,0.18)" stroke-width="1.2"/>
                ${renderSvgClubBadge(startX + 30, cy, 17, fx.homeTeam, crestMap)}
                <text x="${midX - 66}" y="${nameY}" text-anchor="end" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="17" font-weight="800">${escapeXml(truncate(fx.homeTeam, 18))}</text>

                <rect x="${midX - 54}" y="${curY + 8}" width="108" height="${hasVenue ? 32 : rowH - 22}" rx="9" fill="url(#dpFixTimePill)" stroke="${accentMeta.accent}" stroke-width="1.5"/>
                <text x="${midX}" y="${curY + (hasVenue ? 30 : Math.round((rowH - 6) / 2) + 6)}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" letter-spacing="1">${escapeXml(fx.kickoffTime)}</text>

                <text x="${midX + 66}" y="${nameY}" text-anchor="start" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="17" font-weight="800">${escapeXml(truncate(fx.awayTeam, 18))}</text>
                ${renderSvgClubBadge(startX + colW - 30, cy, 17, fx.awayTeam, crestMap)}
                ${hasVenue ? `<text x="${midX}" y="${curY + rowH - 13}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11" font-weight="700">📍 ${escapeXml(truncate(fx.venue, 44))}</text>` : ''}
              `;
              renderedFixturesCount += 1;
              curY += rowH;
            }
            curY += 12;
          }
        };

        renderCol(leftGroups, padX);
        renderCol(rightGroups, padX + colW + colGap);
      } else {
        // Single-Column High-Impact Serie A-Inspired Matchday Fixture Board (1080x1080 / 1080x1350 / 1080x1920 / Long-Format Auto Height Full Slate)
        const boardW = W - padX * 2;
        let curY = contentTopY;

        for (const g of pageDateGroups) {
          if (!isAutoHeight && curY + dateHeaderH + rowH > contentBottomY) break;
          const gradId = `fDateGrad_${g.date.replace(/[^0-9]/g, '')}_${pageNum}`;
          svgBody += `
            <defs>
              <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${accentMeta.accent}" stop-opacity="0.92"/>
                <stop offset="100%" stop-color="${accentMeta.accentEnd}" stop-opacity="0.72"/>
              </linearGradient>
            </defs>
            <rect x="${padX}" y="${curY}" width="${boardW}" height="${dateHeaderH}" rx="11" fill="url(#${gradId})" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
            <text x="${padX + 20}" y="${curY + 26}" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="17" font-weight="900" letter-spacing="1.6">${escapeXml(g.dateLabel)}</text>
            <text x="${padX + boardW - 18}" y="${curY + 25}" text-anchor="end" fill="rgba(255,255,255,0.92)" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="12" font-weight="800">${g.fixtures.length} ${g.fixtures.length === 1 ? 'FIXTURE' : 'FIXTURES'}</text>
          `;
          curY += dateHeaderH + 8;

          for (const fx of g.fixtures) {
            if (!isAutoHeight && curY + rowH > contentBottomY) break;
            const midX = W / 2;
            const cy = curY + (rowH - 6) / 2;
            const hasVenue = showVenues && fx.venue;
            const textY = hasVenue ? cy - 2 : cy + 7;

            svgBody += `
              <rect x="${padX}" y="${curY}" width="${boardW}" height="${rowH - 6}" rx="14" fill="rgba(13,23,44,0.9)" stroke="rgba(148,163,184,0.18)" stroke-width="1.2"/>
              <rect x="${padX}" y="${curY}" width="5" height="${rowH - 6}" rx="2.5" fill="${accentMeta.accent}"/>

              <!-- Home Team Crest & Name -->
              ${renderSvgClubBadge(padX + 36, cy, 19, fx.homeTeam, crestMap)}
              <text x="${midX - 78}" y="${textY}" text-anchor="end" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="20" font-weight="800">${escapeXml(truncate(fx.homeTeam, 19))}</text>

              <!-- Glowing Kickoff Time Pill -->
              <rect x="${midX - 64}" y="${curY + 8}" width="128" height="${hasVenue ? 35 : rowH - 22}" rx="10" fill="url(#dpFixTimePill)" stroke="${accentMeta.accent}" stroke-width="1.8"/>
              <text x="${midX}" y="${curY + (hasVenue ? 32 : Math.round((rowH - 6) / 2) + 7)}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="21" font-weight="900" letter-spacing="1.4">${escapeXml(fx.kickoffTime)}</text>

              <!-- Away Team Name & Crest -->
              <text x="${midX + 78}" y="${textY}" text-anchor="start" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="20" font-weight="800">${escapeXml(truncate(fx.awayTeam, 19))}</text>
              ${renderSvgClubBadge(padX + boardW - 36, cy, 19, fx.awayTeam, crestMap)}

              ${hasVenue ? `<text x="${midX}" y="${curY + rowH - 13}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="12" font-weight="700">📍 ${escapeXml(truncate(fx.venue, 52))}</text>` : ''}
            `;
            renderedFixturesCount += 1;
            curY += rowH;
          }
          curY += 12;
        }
      }

      // Branded DeepPredictBet Footer with Standardised Master Identity, Explicit Timezone & Page Numbering
      const footerY = H - footerH;
      const fxFooterLeft = brandApi && typeof brandApi.renderFooterBrandLockupSvg === 'function'
        ? brandApi.renderFooterBrandLockupSvg(padX, footerY + 40, { emblemSize: 26, fontSize: 19, suffix: '.COM/RESULTS', suffixFill: '#e2e8f0', uniqueId: `fxFtr_${pageNum}` })
        : `<text x="${padX}" y="${footerY + 62}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="19" font-weight="900" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#e2e8f0">.COM/RESULTS</tspan></text>`;
      const fxHandleTspans = brandApi && typeof brandApi.renderBrandedHandleTspans === 'function'
        ? brandApi.renderBrandedHandleTspans('', ' · t.me/DeepPredictBetFree', '#cbd5e1')
        : `<tspan fill="#cbd5e1">@</tspan><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#cbd5e1"> · t.me/DeepPredictBetFree</tspan>`;
      svgBody += `
        <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="footer-bar">
          <rect x="0" y="${footerY}" width="${W}" height="${footerH}" fill="rgba(5,10,22,0.96)"/>
          <rect x="0" y="${footerY}" width="${W}" height="3" fill="url(#dpFixTriBar)"/>
          <text x="${padX}" y="${footerY + 28}" fill="#7dd3fc" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="800" letter-spacing="1">🕒 ALL KICKOFF TIMES SHOWN IN ${escapeXml(tzLabel.toUpperCase())}${totalPages > 1 ? ` · PAGE ${pageNum} OF ${totalPages}` : ''}</text>
          ${fxFooterLeft}
          <text x="${padX}" y="${footerY + 89}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="700">deeppredictbet.com/results · AI Football Intelligence · Verified Upcoming Fixtures &amp; Results · 18+</text>
          <text x="${W - padX}" y="${footerY + 56}" text-anchor="end" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="800">${fxHandleTspans}</text>
          <text x="${W - padX}" y="${footerY + 82}" text-anchor="end" fill="#64748b" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700">${escapeXml(FIXTURE_TEMPLATES[templateId].name)} (${W}×${H})</text>
        </g>
      `;

      const overflowCount = Math.max(0, pageFixturesCount - renderedFixturesCount);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(headline)}">${svgBody}</svg>`;
      return {
        pageNumber: pageNum,
        totalPages,
        svg,
        width: W,
        height: H,
        autoHeight: isAutoHeight,
        template: templateId,
        orientation: dimKey,
        headline,
        subtitle,
        timezone: tz,
        timezoneLabel: tzLabel,
        fixtureCount: pageFixturesCount,
        renderedFixtureCount: renderedFixturesCount,
        overflowCount,
        totalFixtureCount: scheduledOnly.length,
        dateGroups: pageDateGroups
      };
    });
  }

  async function preloadFixtureImagesAsDataUris(fixtures = [], competitionLogoUrl = '') {
    const map = {};
    if (typeof root.fetch !== 'function' || typeof FileReader === 'undefined') {
      return map;
    }
    const entries = new Map();
    if (competitionLogoUrl && /^https?:\/\//i.test(competitionLogoUrl)) {
      entries.set('__COMP_LOGO__', competitionLogoUrl);
    }
    for (const fx of (Array.isArray(fixtures) ? fixtures : [])) {
      if (fx && fx.homeTeam && fx.homeLogo && !entries.has(fx.homeTeam)) entries.set(fx.homeTeam, fx.homeLogo);
      if (fx && fx.awayTeam && fx.awayLogo && !entries.has(fx.awayTeam)) entries.set(fx.awayTeam, fx.awayLogo);
    }

    await Promise.allSettled(Array.from(entries.entries()).map(async ([key, url]) => {
      if (/^data:image\//i.test(url)) {
        map[key] = url;
        return;
      }
      if (inlineImageCache.has(url)) {
        const cached = inlineImageCache.get(url);
        if (cached) map[key] = cached;
        return;
      }
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 2200) : null;
        const res = await root.fetch(url, { mode: 'cors', signal: ctrl ? ctrl.signal : undefined });
        if (timer) clearTimeout(timer);
        if (!res || !res.ok) {
          inlineImageCache.set(url, null);
          return;
        }
        const blob = await res.blob();
        const dataUri = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
        inlineImageCache.set(url, dataUri);
        if (dataUri) map[key] = dataUri;
      } catch (e) {
        inlineImageCache.set(url, null);
      }
    }));

    return map;
  }

  /**
   * Rasterizes a fixture graphic SVG page into a full-resolution PNG data URL via HTML5 Canvas.
   */
  async function renderFixtureGraphicPngDataUrl(config = {}, pageIndex = 0) {
    const compLogoUrl = (config.competitionMeta && config.competitionMeta.logoUrl) || '';
    const inlineCrestMap = config.inlineCrestMap || await preloadFixtureImagesAsDataUris(config.fixtures || [], compLogoUrl);
    const pages = generateLeagueFixturesGraphicPages({ ...config, inlineCrestMap });
    const page = pages[Math.min(Math.max(0, pageIndex), pages.length - 1)] || pages[0];
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(page.svg)}`;

    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
    if (exporter && typeof exporter.svgToPngBlob === 'function' && typeof document !== 'undefined') {
      const { blob, width, height } = await exporter.svgToPngBlob(page.svg, page.width, page.height, { bgColor: '#050b18' });
      const pngDataUrl = await exporter.blobToDataUrl(blob);
      return { ...page, width, height, pngBlob: blob, pngDataUrl, svgDataUrl };
    }

    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      return { ...page, pngBlob: null, pngDataUrl: null, svgDataUrl };
    }

    const svgB64 = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(page.svg)))}`;
    const pngDataUrl = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = page.width;
          canvas.height = page.height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#050b18';
          ctx.fillRect(0, 0, page.width, page.height);
          ctx.drawImage(img, 0, 0, page.width, page.height);
          resolve(canvas.toDataURL('image/png'));
        } catch (err) { reject(err); }
      };
      img.onerror = () => reject(new Error('Failed to rasterize League Fixtures SVG'));
      img.src = svgB64;
    });
    return { ...page, pngBlob: null, pngDataUrl, svgDataUrl };
  }

  // ==========================================================================
  // 6. AUTOMATED FIXTURE CAPTION GENERATOR (SECTION 8)
  // ==========================================================================

  function generateLeagueFixturesCaption(config = {}) {
    const tzLabel = getTimezoneShortLabel(config.timezone || 'UTC');
    const scheduled = (Array.isArray(config.fixtures) ? config.fixtures : []).filter(fx =>
      fx && fx.fixtureId && fx.homeTeam && fx.awayTeam && SCHEDULED_STATUSES.includes(String(fx.status || '').toUpperCase())
    );
    const compName = (config.competitionMeta && config.competitionMeta.name) || (scheduled[0] && scheduled[0].competition) || 'Football';
    const verifiedRound = config.round || (scheduled.find(f => f.round)?.round) || '';
    const dateGroups = groupFixturesByDate(scheduled, config.dateOrder || [], config.fixtureOrderByDate || {});

    if (scheduled.length === 0) {
      return {
        fullCaption: `📅 ${compName} Upcoming Fixtures — view live kickoff schedules & verified scores at https://deeppredictbet.com/results`,
        xCaption: `📅 ${compName} Fixtures — https://deeppredictbet.com/results`
      };
    }

    let heading;
    if (config.headline && String(config.headline).trim()) {
      heading = String(config.headline).trim();
    } else if (verifiedRound) {
      heading = `${compName} — ${verifiedRound} Fixtures`;
    } else if (config.template === 'weekend_fixtures') {
      heading = `${compName} — Weekend Fixtures`;
    } else if (config.template === 'upcoming_24h') {
      heading = `${compName} — Next 24 Hours Fixtures`;
    } else if (config.template === 'upcoming_48h') {
      heading = `${compName} — Next 48 Hours Fixtures`;
    } else if (config.template === 'seven_day_fixtures') {
      heading = `${compName} — This Week's Fixtures`;
    } else {
      heading = `${compName} — Upcoming Matchday Fixtures`;
    }

    const lines = [`📅 ${heading}`, `🕒 All kickoff times in ${tzLabel}`, ''];
    for (const g of dateGroups) {
      lines.push(`🗓️ ${formatDisplayDateLong(g.date)}`);
      for (const fx of g.fixtures) {
        lines.push(`• ${fx.homeTeam} vs ${fx.awayTeam} — ${fx.kickoffTime}`);
      }
      lines.push('');
    }
    lines.push(`📊 Full match analysis & verified results centre: https://deeppredictbet.com/results`);
    lines.push(`#DeepPredictBet #${compName.replace(/[^A-Za-z0-9]/g, '')} #FootballFixtures`);

    const fullCaption = lines.join('\n').trim();
    const topMatches = scheduled.slice(0, 3).map(fx => `${fx.homeTeam} vs ${fx.awayTeam} (${fx.kickoffTime})`).join(' | ');
    const xBase = `📅 ${heading} (${tzLabel}): ${topMatches}${scheduled.length > 3 ? ` (+${scheduled.length - 3} more)` : ''} https://deeppredictbet.com/results`;
    const xCaption = xBase.length <= 280 ? xBase : `${xBase.slice(0, 240).trim()}… https://deeppredictbet.com/results`;

    return { fullCaption, xCaption, heading, fixtureCount: scheduled.length };
  }

  // ==========================================================================
  // 7. ADMIN STUDIO INTEGRATED UI: LEAGUE FIXTURES GRAPHICS MODE (SECTIONS 2, 3, 6, 9)
  // ==========================================================================

  function getSelectedScheduledFixtures() {
    const v = state.lastVerification;
    if (!v || !Array.isArray(v.verifiedScheduled)) return [];
    return v.verifiedScheduled.filter(fx => !state.excludedFixtureIds.has(fx.fixtureId));
  }

  function syncPreviewAndCaption(forceRegenCaption = false) {
    const selected = getSelectedScheduledFixtures();
    const pages = generateLeagueFixturesGraphicPages({
      template: state.template,
      orientation: state.orientation,
      themeOverride: state.themeOverride,
      groupByKickoffTime: state.groupByKickoffTime,
      competitionMeta: state.selectedCompetitionMeta,
      season: state.selectedSeason,
      round: state.selectedRound,
      timezone: state.timezone,
      headline: state.headline,
      subtitle: state.subtitle,
      showVenues: state.showVenues,
      fixtures: selected,
      dateOrder: state.dateOrder,
      fixtureOrderByDate: state.fixtureOrderByDate
    });
    state.lastPages = pages;
    if (state.activePageIndex >= pages.length) state.activePageIndex = 0;

    if (forceRegenCaption || !state.captionManuallyEdited) {
      const cap = generateLeagueFixturesCaption({
        template: state.template,
        competitionMeta: state.selectedCompetitionMeta,
        round: state.selectedRound,
        timezone: state.timezone,
        headline: state.headline,
        fixtures: selected,
        dateOrder: state.dateOrder,
        fixtureOrderByDate: state.fixtureOrderByDate
      });
      state.caption = cap.fullCaption;
    }
    return pages;
  }

  function renderAdminLeagueFixturesInnerHtml(pubState) {
    const v = state.lastVerification || {
      verifiedScheduled: [],
      buckets: { scheduled: [], live: [], completed: [], postponed: [], cancelled: [], suspended: [], invalid: [] },
      counts: { totalInspected: 0, scheduled: 0, live: 0, completed: 0, postponed: 0, cancelled: 0, suspended: 0, invalid: 0, duplicates: 0, rescheduled: 0 }
    };
    const allScheduled = v.verifiedScheduled || [];
    const selected = getSelectedScheduledFixtures();
    const pages = syncPreviewAndCaption(false);
    const activePage = pages[state.activePageIndex] || pages[0];
    const dateGroupsAll = groupFixturesByDate(allScheduled, state.dateOrder, state.fixtureOrderByDate);

    const searchQ = state.competitionSearch.trim().toLowerCase();
    const filteredComps = (state.competitions || []).filter(c => {
      if (!searchQ) return true;
      return `${c.name} ${c.country} ${c.slug}`.toLowerCase().includes(searchQ);
    });

    const compMeta = state.selectedCompetitionMeta || {};
    const availRounds = Array.isArray(compMeta.availableRounds) ? compMeta.availableRounds : [];
    const autoCfg = (pubState && pubState.automationConfig) || { autoPublishEnabled: false, emergencyStop: false };
    const sharedAdminState = core() && typeof core().getAdminState === 'function' ? core().getAdminState() : { selectedChannels: ['telegram'], telegramTarget: 'free', scheduleDateTime: '' };
    const selectedChannelsSet = new Set(sharedAdminState.selectedChannels || ['telegram']);

    const statusBanner = state.statusMessage ? `
      <div style="margin-bottom:14px;padding:11px 15px;border-radius:10px;font-size:0.8rem;font-weight:700;background:${state.statusTone === 'error' ? 'rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.45);color:#fca5a5' : (state.statusTone === 'success' ? 'rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:#6ee7b7' : 'rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#bae6fd')};">
        ${escapeHtml(state.statusMessage)}
      </div>
    ` : '';

    return `
      <div id="admin-league-fixtures-studio">
        ${statusBanner}

        ${root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.renderAdminSyncDashboardHtml === 'function'
          ? root.UniversalCompetitionRegistry.renderAdminSyncDashboardHtml({ contextKey: 'fixtures' })
          : ''}

        ${root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.renderUniversalCompetitionSelectorHtml === 'function'
          ? root.UniversalCompetitionRegistry.renderUniversalCompetitionSelectorHtml({
              contextKey: 'fixtures',
              selectedKey: state.selectedCompetitionSlug,
              onSelectExpr: "window.LeagueFixturesGraphics.selectCompetition('__KEY__')"
            })
          : ''}

        <!-- Competition & Schedule Control Bar -->
        <div style="background:rgba(15,23,42,0.88);border:1px solid rgba(56,189,248,0.28);border-radius:14px;padding:16px;margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <h4 style="margin:0;color:#38bdf8;font-size:0.85rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
              🗓️ Active Competition Schedule Controls (${compMeta.name || state.selectedCompetitionSlug})
            </h4>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="rc-fix-select-all-btn" onclick="window.LeagueFixturesGraphics.selectAllScheduled()" class="btn btn-primary" style="font-size:0.73rem;padding:6px 12px;">
                ✓ Select All Scheduled (${allScheduled.length})
              </button>
              <button type="button" onclick="window.LeagueFixturesGraphics.loadCurrentLeague(true)" class="btn btn-secondary" style="font-size:0.73rem;padding:6px 11px;">
                🔄 Reload Fixtures
              </button>
            </div>
          </div>

          <!-- Quick Provider Jump + Timezone Selector -->
          <div style="display:grid;grid-template-columns:minmax(200px,1fr) minmax(240px,1.4fr) auto;gap:10px;align-items:center;margin-bottom:10px;">
            <input type="search" id="rc-fix-comp-search" placeholder="Filter live provider dropdown..."
              value="${escapeHtml(state.competitionSearch)}"
              oninput="window.LeagueFixturesGraphics.setCompetitionSearch(this.value)"
              style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 11px;border-radius:9px;font-size:0.78rem;">
            <select id="rc-fix-comp-select" onchange="window.LeagueFixturesGraphics.selectCompetition(this.value)"
              style="background:#0b1224;border:1px solid rgba(56,189,248,0.45);color:#ffffff;padding:8px 10px;border-radius:9px;font-size:0.78rem;font-weight:800;">
              ${filteredComps.length === 0
                ? `<option value="${escapeHtml(state.selectedCompetitionSlug)}">${escapeHtml(compMeta.name || state.selectedCompetitionSlug)}</option>`
                : filteredComps.slice(0, 180).map(c => `<option value="${escapeHtml(c.slug || c.key)}" ${(c.slug === state.selectedCompetitionSlug || c.key === state.selectedCompetitionSlug) ? 'selected' : ''}>${escapeHtml(c.name)}${c.country ? ` (${escapeHtml(c.country)})` : ''}</option>`).join('')}
            </select>
            <select id="rc-fix-timezone-select" aria-label="Fixtures timezone" onchange="window.LeagueFixturesGraphics.setTimezone(this.value)"
              style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:8px 10px;border-radius:9px;font-size:0.76rem;font-weight:700;">
              ${Object.entries(TIMEZONE_LABELS).map(([val, lbl]) => `<option value="${escapeHtml(val)}" ${state.timezone === val ? 'selected' : ''}>🕒 ${escapeHtml(lbl)}</option>`).join('')}
            </select>
          </div>

          <!-- Quick Competition Shortcuts -->
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
            ${QUICK_COMPETITION_SLUGS.map(q => `
              <button type="button" onclick="window.LeagueFixturesGraphics.selectCompetition('${escapeHtml(q.slug)}')"
                class="btn ${state.selectedCompetitionSlug === q.slug ? 'btn-primary' : 'btn-secondary'}"
                style="font-size:0.7rem;padding:4px 10px;border-radius:999px;font-weight:700;">
                ${escapeHtml(q.label)}
              </button>
            `).join('')}
          </div>

          <!-- Date / Matchday / Range Controls -->
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding-top:10px;border-top:1px solid rgba(255,255,255,0.07);">
            ${FIXTURE_RANGE_MODES.map(rm => `
              <button type="button" data-range-mode="${escapeHtml(rm.id)}" onclick="window.LeagueFixturesGraphics.setRangeMode('${escapeHtml(rm.id)}')"
                class="btn ${state.rangeMode === rm.id ? 'btn-primary' : 'btn-secondary'}"
                style="font-size:0.72rem;padding:6px 11px;border-radius:8px;font-weight:700;">
                ${escapeHtml(rm.label)}
              </button>
            `).join('')}

            ${(state.rangeMode === 'date' || state.rangeMode === 'daterange') ? `
              <label style="display:inline-flex;align-items:center;gap:5px;background:#0b1224;border:1px solid rgba(148,163,184,0.3);padding:4px 9px;border-radius:8px;font-size:0.74rem;color:#cbd5e1;">
                <span>From:</span>
                <input type="date" id="rc-fix-from-date" value="${escapeHtml(state.fromDate || getTodayIsoInTz(state.timezone))}"
                  onchange="window.LeagueFixturesGraphics.setDateBounds(this.value, null)"
                  style="background:transparent;border:none;color:#ffffff;font-weight:700;outline:none;">
              </label>
            ` : ''}

            ${state.rangeMode === 'daterange' ? `
              <label style="display:inline-flex;align-items:center;gap:5px;background:#0b1224;border:1px solid rgba(148,163,184,0.3);padding:4px 9px;border-radius:8px;font-size:0.74rem;color:#cbd5e1;">
                <span>To:</span>
                <input type="date" id="rc-fix-to-date" value="${escapeHtml(state.toDate || getTodayIsoInTz(state.timezone, 7))}"
                  onchange="window.LeagueFixturesGraphics.setDateBounds(null, this.value)"
                  style="background:transparent;border:none;color:#ffffff;font-weight:700;outline:none;">
              </label>
            ` : ''}

            ${availRounds.length > 0 ? `
              <select id="rc-fix-round-select" onchange="window.LeagueFixturesGraphics.setRound(this.value)"
                style="background:#0b1224;border:1px solid rgba(16,185,129,0.4);color:#6ee7b7;padding:6px 10px;border-radius:8px;font-size:0.73rem;font-weight:700;">
                <option value="">All Verified Rounds (${availRounds.length})</option>
                ${availRounds.map(r => `<option value="${escapeHtml(r)}" ${state.selectedRound === r ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}
              </select>
            ` : ''}

            ${compMeta.seasonDisplay ? `<span style="font-size:0.72rem;color:#93c5fd;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.28);">Season: ${escapeHtml(compMeta.seasonDisplay)}</span>` : ''}
          </div>
        </div>

        <!-- Two-Column Workspace -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:22px;align-items:start;">

          <!-- LEFT COLUMN: Template, Fixtures List, Caption -->
          <div style="display:flex;flex-direction:column;gap:16px;">

            <!-- 1. Fixture Template, Export Dimensions & Custom Copy -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <h4 style="margin:0 0 12px 0;color:#38bdf8;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                1. Fixture Graphic Template &amp; Dimensions
              </h4>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Fixture Template</label>
                  <select id="rc-fix-template-select" onchange="window.LeagueFixturesGraphics.setTemplate(this.value)"
                    style="width:100%;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                    <optgroup label="🏆 Competition-Specific Templates (League Phase, Domestic &amp; Cups)">
                      ${Object.values(COMPETITION_SPECIFIC_TEMPLATES).map(t => `<option value="${escapeHtml(t.id)}" ${state.template === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
                    </optgroup>
                    <optgroup label="Standard Fixture Templates (7 Formats)">
                      ${Object.values(FIXTURE_TEMPLATES).map(t => `<option value="${escapeHtml(t.id)}" ${state.template === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Export Dimensions (${Object.keys(FIXTURE_EXPORT_DIMENSIONS).length} Sizes)</label>
                  <select id="rc-fix-orientation-select" onchange="window.LeagueFixturesGraphics.setOrientation(this.value)"
                    style="width:100%;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                    ${Object.values(FIXTURE_EXPORT_DIMENSIONS).map(d => `<option value="${escapeHtml(d.id)}" ${state.orientation === d.id ? 'selected' : ''}>${escapeHtml(d.label)}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Colour Theme Override</label>
                  <select id="rc-fix-theme-override" onchange="window.LeagueFixturesGraphics.setThemeOverride(this.value)"
                    style="width:100%;background:#0b1224;border:1px solid rgba(249,115,22,0.45);color:#ffffff;padding:8px;border-radius:8px;font-size:0.76rem;font-weight:700;">
                    <option value="auto" ${state.themeOverride === 'auto' ? 'selected' : ''}>✨ Auto (Match Stable Competition ID)</option>
                    ${root.CompetitionThemeEngine ? Object.values(root.CompetitionThemeEngine.COMPETITION_VISUAL_THEMES).map(th => `<option value="${escapeHtml(th.id)}" ${state.themeOverride === th.id ? 'selected' : ''}>${escapeHtml(th.label)}</option>`).join('') : ''}
                  </select>
                </div>
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Season Override (Optional)</label>
                  <input type="text" id="rc-fix-season-input" value="${escapeHtml(state.selectedSeason)}" placeholder="${escapeHtml(compMeta.seasonDisplay || 'Auto Season')}"
                    oninput="window.LeagueFixturesGraphics.setSeason(this.value)"
                    style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.76rem;font-weight:700;">
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Custom Headline</label>
                  <input type="text" id="rc-fix-headline-input" value="${escapeHtml(state.headline)}" placeholder="${escapeHtml(activePage.headline)}"
                    oninput="window.LeagueFixturesGraphics.setHeadline(this.value)"
                    style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                </div>
                <div>
                  <label style="display:block;font-size:0.72rem;color:#94a3b8;font-weight:700;margin-bottom:4px;">Custom Subtitle</label>
                  <input type="text" id="rc-fix-subtitle-input" value="${escapeHtml(state.subtitle)}" placeholder="${escapeHtml(activePage.subtitle)}"
                    oninput="window.LeagueFixturesGraphics.setSubtitle(this.value)"
                    style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.78rem;font-weight:700;">
                </div>
              </div>
              <label style="display:inline-flex;align-items:center;gap:7px;font-size:0.75rem;color:#cbd5e1;cursor:pointer;">
                <input type="checkbox" ${state.showVenues ? 'checked' : ''} onchange="window.LeagueFixturesGraphics.setShowVenues(this.checked)">
                <span>Display official stadium venue information where available</span>
              </label>
            </div>

            <!-- 2. Verified Upcoming Fixtures & Non-Mutating Ordering -->
            <div id="rc-fix-verified-list-panel" style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:6px;">
                <h4 style="margin:0;color:#10b981;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                  2. Verified Scheduled Fixtures (${selected.length} Selected / ${allScheduled.length} Eligible)
                </h4>
                <span style="font-size:0.7rem;color:#94a3b8;">Only confirmed NS/TBD · Excludes PST/CANC/FT</span>
              </div>

              ${state.loadingFixtures ? `
                <div style="padding:20px;text-align:center;color:#93c5fd;font-size:0.82rem;">Retrieving verified schedule for ${escapeHtml(compMeta.name || state.selectedCompetitionSlug)}...</div>
              ` : (dateGroupsAll.length === 0 ? `
                <div style="padding:16px;border-radius:10px;background:rgba(15,23,42,0.9);border:1px solid rgba(245,158,11,0.35);font-size:0.78rem;color:#cbd5e1;">
                  <strong style="color:#fde68a;">No Upcoming Scheduled Fixtures Found in Selected Window</strong>
                  <div style="margin-top:4px;">Inspected ${v.counts.totalInspected} fixture(s): ${v.counts.completed} Completed, ${v.counts.live} Live, ${v.counts.postponed} Postponed, ${v.counts.cancelled} Cancelled. Try expanding to "Next 7 Days" or "Full Matchweek".</div>
                </div>
              ` : `
                <div style="display:flex;flex-direction:column;gap:10px;max-height:420px;overflow-y:auto;padding-right:4px;">
                  ${dateGroupsAll.map((g, gIdx) => `
                    <div class="rc-fix-date-group" data-date="${escapeHtml(g.date)}" style="background:rgba(9,15,30,0.86);border:1px solid rgba(56,189,248,0.24);border-radius:10px;padding:10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
                        <strong style="font-size:0.78rem;color:#7dd3fc;">🗓️ ${escapeHtml(g.dateLabel)} (${g.fixtures.length})</strong>
                        <div style="display:flex;gap:4px;">
                          <button type="button" title="Move date section up" ${gIdx === 0 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.moveDateGroup('${escapeHtml(g.date)}', -1)" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);color:#cbd5e1;padding:2px 7px;border-radius:6px;font-size:0.68rem;cursor:pointer;">↑</button>
                          <button type="button" title="Move date section down" ${gIdx === dateGroupsAll.length - 1 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.moveDateGroup('${escapeHtml(g.date)}', 1)" style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.15);color:#cbd5e1;padding:2px 7px;border-radius:6px;font-size:0.68rem;cursor:pointer;">↓</button>
                        </div>
                      </div>
                      <div style="display:flex;flex-direction:column;gap:5px;">
                        ${g.fixtures.map((fx, fIdx) => {
                          const included = !state.excludedFixtureIds.has(fx.fixtureId);
                          const safeId = escapeHtml(fx.fixtureId.replace(/'/g, "\\'"));
                          return `
                            <div class="rc-fix-row" data-fixture-id="${escapeHtml(fx.fixtureId)}" data-status="${escapeHtml(fx.status)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,0.035);opacity:${included ? '1' : '0.45'};">
                              <label style="display:flex;align-items:center;gap:7px;font-size:0.74rem;color:#e2e8f0;cursor:pointer;min-width:0;flex:1;flex-wrap:wrap;">
                                <input type="checkbox" ${included ? 'checked' : ''} onchange="window.LeagueFixturesGraphics.toggleFixture('${safeId}', this.checked)">
                                ${renderCrestImg(fx.homeTeam, fx.homeLogo, 18)}
                                <span style="font-weight:700;color:#ffffff;">${escapeHtml(fx.homeTeam)}</span>
                                <strong style="background:rgba(37,99,235,0.22);border:1px solid rgba(56,189,248,0.45);padding:1px 7px;border-radius:5px;color:#7dd3fc;font-size:0.72rem;">${escapeHtml(fx.kickoffTime)}</strong>
                                <span style="font-weight:700;color:#ffffff;">${escapeHtml(fx.awayTeam)}</span>
                                ${renderCrestImg(fx.awayTeam, fx.awayLogo, 18)}
                                <span style="color:#34d399;font-size:0.64rem;font-weight:800;">✓ ${escapeHtml(fx.status)}</span>
                                ${fx.venue ? `<span style="color:#94a3b8;font-size:0.66rem;">📍 ${escapeHtml(fx.venue)}</span>` : ''}
                              </label>
                              <div style="display:flex;gap:3px;flex-shrink:0;">
                                <button type="button" title="Move fixture up" ${fIdx === 0 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.moveFixture('${escapeHtml(g.date)}', '${safeId}', -1)" style="background:transparent;border:1px solid rgba(255,255,255,0.14);color:#94a3b8;padding:1px 6px;border-radius:5px;font-size:0.66rem;cursor:pointer;">↑</button>
                                <button type="button" title="Move fixture down" ${fIdx === g.fixtures.length - 1 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.moveFixture('${escapeHtml(g.date)}', '${safeId}', 1)" style="background:transparent;border:1px solid rgba(255,255,255,0.14);color:#94a3b8;padding:1px 6px;border-radius:5px;font-size:0.66rem;cursor:pointer;">↓</button>
                              </div>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `).join('')}
                </div>
              `)}

              <!-- Fixture Verification Diagnostics Bar -->
              <div id="rc-fix-diagnostics-bar" style="margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(7,12,24,0.9);border:1px solid rgba(56,189,248,0.22);font-size:0.72rem;color:#cbd5e1;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;">
                <span><strong>Scheduled:</strong> ${v.counts.scheduled}</span>
                <span><strong>Live:</strong> ${v.counts.live}</span>
                <span><strong>Completed:</strong> ${v.counts.completed}</span>
                <span><strong>Postponed:</strong> ${v.counts.postponed}</span>
                <span><strong>Cancelled:</strong> ${v.counts.cancelled}</span>
                <span><strong>Suspended:</strong> ${v.counts.suspended}</span>
                ${v.counts.rescheduled > 0 ? `<span style="color:#fbbf24;"><strong>Rescheduled:</strong> ${v.counts.rescheduled}</span>` : ''}
              </div>
              ${v.counts.completed > 0 ? `
                <div style="margin-top:8px;font-size:0.72rem;color:#6ee7b7;display:flex;justify-content:space-between;align-items:center;">
                  <span>ℹ️ ${v.counts.completed} completed match(es) detected in this window are ready for Full-Time Results graphics.</span>
                  <button type="button" onclick="window.FootballResultsCentreEngine.adminSetStudioMode('COMPLETED_RESULTS')" class="btn btn-secondary" style="font-size:0.68rem;padding:3px 9px;">Switch to Results Mode →</button>
                </div>
              ` : ''}
            </div>

            <!-- 3. Automated Caption Generator -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.2);border-radius:14px;padding:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <h4 style="margin:0;color:#c084fc;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                  3. Automated Fixture Caption (Editable)
                </h4>
                <button type="button" onclick="window.LeagueFixturesGraphics.regenerateCaption()" class="btn btn-secondary" style="font-size:0.7rem;padding:4px 10px;">✨ Regenerate Caption</button>
              </div>
              <textarea id="rc-fix-caption-textarea" rows="7"
                oninput="window.LeagueFixturesGraphics.setCaption(this.value)"
                style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#f1f5f9;padding:10px;border-radius:10px;font-size:0.78rem;line-height:1.45;font-family:inherit;">${escapeHtml(state.caption)}</textarea>
            </div>
          </div>

          <!-- RIGHT COLUMN: Multi-Page Live Preview, Download & Omni-Channel Publishing -->
          <div style="display:flex;flex-direction:column;gap:16px;">

            <!-- 4. Live Multi-Page Fixture Graphic Preview & PNG/SVG Export -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.3);border-radius:14px;padding:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                <h4 style="margin:0;color:#ffffff;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                  4. Live Fixture Preview (${activePage.width}×${activePage.height}${pages.length > 1 ? ` · Page ${activePage.pageNumber}/${pages.length}` : ''})
                </h4>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" onclick="window.LeagueFixturesGraphics.regenerateGraphic()" class="btn btn-secondary" style="font-size:0.72rem;padding:6px 10px;">🔄 Regenerate</button>
                  <button type="button" ${selected.length === 0 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.downloadPng()" class="btn btn-primary" style="font-size:0.72rem;padding:6px 12px;">⬇ Download PNG</button>
                  <button type="button" ${selected.length === 0 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.downloadSvg()" class="btn btn-secondary" style="font-size:0.72rem;padding:6px 10px;">⬇ SVG</button>
                </div>
              </div>

              ${pages.length > 1 ? `
                <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-bottom:10px;">
                  <button type="button" ${state.activePageIndex === 0 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.setPage(${state.activePageIndex - 1})" class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;">◀ Prev Page</button>
                  <span style="font-size:0.75rem;font-weight:800;color:#7dd3fc;">Page ${activePage.pageNumber} of ${pages.length} (Auto-Split for Readability)</span>
                  <button type="button" ${state.activePageIndex >= pages.length - 1 ? 'disabled' : ''} onclick="window.LeagueFixturesGraphics.setPage(${state.activePageIndex + 1})" class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;">Next Page ▶</button>
                </div>
              ` : ''}

              <div id="rc-fix-live-preview" style="background:#040812;border:1px solid rgba(148,163,184,0.2);border-radius:12px;padding:10px;display:flex;justify-content:center;align-items:center;overflow:hidden;">
                <div style="width:100%;max-width:460px;max-height:580px;overflow:auto;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">
                  ${activePage.svg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}
                </div>
              </div>
            </div>

            <!-- 5. Omni-Channel Publishing (Reuses Existing Connected Accounts & Publisher) -->
            <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(16,185,129,0.28);border-radius:14px;padding:16px;">
              <h4 style="margin:0 0 10px 0;color:#34d399;font-size:0.84rem;font-weight:900;text-transform:uppercase;letter-spacing:0.6px;">
                5. Publish Fixture Graphic via Omni-Channel Integrations
              </h4>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px;margin-bottom:12px;">
                ${Object.entries((pubState && pubState.channels) || {}).map(([chKey, ch]) => {
                  const checked = selectedChannelsSet.has(chKey);
                  return `
                    <label style="display:flex;flex-direction:column;gap:3px;padding:8px;border-radius:9px;background:rgba(9,15,30,0.85);border:1px solid ${checked ? 'rgba(16,185,129,0.5)' : 'rgba(148,163,184,0.18)'};cursor:pointer;">
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="display:flex;align-items:center;gap:5px;font-weight:800;font-size:0.76rem;color:#ffffff;">
                          <input type="checkbox" ${checked ? 'checked' : ''} onchange="window.FootballResultsCentreEngine.adminToggleChannel('${escapeHtml(chKey)}', this.checked)">
                          ${escapeHtml(ch.label || chKey)}
                        </span>
                        <span style="font-size:0.6rem;font-weight:900;color:${ch.publishCapability === 'API_IMAGE_READY' ? '#34d399' : '#94a3b8'};">${escapeHtml(ch.publishCapability || 'UNKNOWN')}</span>
                      </div>
                      <span style="font-size:0.64rem;color:#94a3b8;">${escapeHtml(ch.capabilityNote || '')}</span>
                    </label>
                  `;
                }).join('')}
              </div>

              ${selectedChannelsSet.has('telegram') ? `
                <div style="margin-bottom:10px;display:flex;align-items:center;gap:10px;font-size:0.75rem;color:#cbd5e1;">
                  <span>Telegram Destination:</span>
                  <select onchange="window.FootballResultsCentreEngine.adminSetTelegramTarget(this.value)" style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:5px 10px;border-radius:7px;font-size:0.73rem;font-weight:700;">
                    <option value="free" ${(sharedAdminState.telegramTarget || 'free') === 'free' ? 'selected' : ''}>Public Free Channel (@DeepPredictBetFree)</option>
                    <option value="vip" ${sharedAdminState.telegramTarget === 'vip' ? 'selected' : ''}>VIP Exclusive Channel</option>
                  </select>
                </div>
              ` : ''}

              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;">
                <button type="button" id="rc-fix-publish-now-btn" ${state.publishing || selected.length === 0 ? 'disabled' : ''}
                  onclick="window.LeagueFixturesGraphics.publishManual()"
                  class="btn btn-primary" style="font-size:0.78rem;padding:10px 16px;font-weight:900;background:linear-gradient(135deg,#10b981,#2563eb);border:none;">
                  ${state.publishing ? '⏳ Publishing...' : '🚀 Publish Fixtures Graphic Now'}
                </button>
                <input type="datetime-local" value="${escapeHtml(sharedAdminState.scheduleDateTime || '')}"
                  onchange="window.FootballResultsCentreEngine.adminSetScheduleDateTime(this.value)"
                  style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#ffffff;padding:8px 10px;border-radius:8px;font-size:0.75rem;">
                <button type="button" id="rc-fix-schedule-btn" ${selected.length === 0 ? 'disabled' : ''}
                  onclick="window.LeagueFixturesGraphics.schedulePublication()"
                  class="btn btn-secondary" style="font-size:0.75rem;padding:9px 14px;font-weight:800;">
                  ⏰ Schedule Fixtures Post
                </button>
              </div>
              <div style="padding:9px 12px;border-radius:10px;background:rgba(9,15,30,0.8);border:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div style="font-size:0.7rem;color:#94a3b8;">
                  <strong style="color:#ffffff;">⚙️ Automatic Publishing:</strong> <span style="color:${autoCfg.autoPublishEnabled ? '#34d399' : '#fbbf24'};font-weight:800;">${autoCfg.autoPublishEnabled ? 'ENABLED' : 'DISABLED (Default)'}</span> · Protected by SHA-256 duplicate prevention &amp; Global Emergency Stop.
                </div>
                <button type="button" onclick="window.FootballResultsCentreEngine.adminToggleAutomation(${!autoCfg.autoPublishEnabled})"
                  class="btn btn-secondary" style="font-size:0.7rem;padding:5px 11px;font-weight:800;">
                  ${autoCfg.autoPublishEnabled ? 'Disable Auto-Publish' : 'Enable Auto-Publish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function refreshParentAdminStudio() {
    const c = core();
    if (c && typeof c.renderAdminStudioDom === 'function') {
      c.renderAdminStudioDom();
    }
    if (c && typeof c.getPublicState === 'function' && c.getPublicState().activeTab === 'upcoming-fixtures' && typeof c.renderPublicResultsCentreDom === 'function') {
      c.renderPublicResultsCentreDom();
    }
  }

  async function initAdminFixturesMode() {
    if (!state.fromDate) state.fromDate = getTodayIsoInTz(state.timezone);
    if (!state.toDate) state.toDate = getTodayIsoInTz(state.timezone, 7);

    if (state.competitions.length === 0 && !state.competitionsLoading) {
      state.competitionsLoading = true;
      const cat = await fetchCompetitionsCatalog();
      state.competitions = Array.isArray(cat.competitions) ? cat.competitions : [];
      state.competitionsLoading = false;
      if (root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.syncFromSources === 'function') {
        root.UniversalCompetitionRegistry.syncFromSources({ providerCompetitions: state.competitions });
      }
    }

    if (!state.lastVerification) {
      await loadCurrentLeague(false);
    } else {
      refreshParentAdminStudio();
    }
  }

  async function loadCurrentLeague(forceRefresh = false) {
    const seq = ++fixtureFetchSeq;
    state.loadingFixtures = true;
    state.captionManuallyEdited = false;
    state.activePageIndex = 0;
    refreshParentAdminStudio();

    const payload = await fetchLeagueFixtures({
      league: state.selectedCompetitionSlug,
      rangeMode: state.rangeMode,
      from: state.fromDate,
      to: state.toDate,
      round: state.selectedRound,
      season: state.selectedSeason,
      timezone: state.timezone,
      forceRefresh
    });

    if (seq !== fixtureFetchSeq) return payload;
    const regRec = root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.findCompetition === 'function'
      ? root.UniversalCompetitionRegistry.findCompetition(state.selectedCompetitionSlug)
      : null;
    state.selectedCompetitionMeta = payload.competition || {
      id: regRec ? regRec.externalProviderId : null,
      slug: state.selectedCompetitionSlug,
      name: regRec ? regRec.name : state.selectedCompetitionSlug,
      country: regRec ? regRec.country : '',
      logoUrl: regRec ? regRec.logoUrl : ''
    };
    state.lastVerification = payload.verification;
    state.lastApiDiagnostics = payload.diagnostics;
    state.lastWindow = payload.window;
    state.excludedFixtureIds = new Set();
    state.dateOrder = [];
    state.fixtureOrderByDate = {};
    state.loadingFixtures = false;
    state.statusMessage = payload.apiError ? payload.apiError : null;
    state.statusTone = payload.apiError ? 'error' : 'info';

    if (root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.recordLiveCoverageVerification === 'function') {
      root.UniversalCompetitionRegistry.recordLiveCoverageVerification(state.selectedCompetitionSlug, {
        fixtureCount: payload.verification && payload.verification.counts ? payload.verification.counts.scheduled : 0,
        logoUrl: (payload.competition && (payload.competition.logo || payload.competition.logoUrl)) || '',
        seasonDisplay: (payload.competition && payload.competition.seasonDisplay) || ''
      });
    }

    refreshParentAdminStudio();
    return payload;
  }

  function setCompetitionSearch(q) {
    state.competitionSearch = String(q || '');
    refreshParentAdminStudio();
  }

  function selectCompetition(slug) {
    if (!slug) return;
    const rawKey = String(slug).trim();
    const regRec = root.UniversalCompetitionRegistry && typeof root.UniversalCompetitionRegistry.findCompetition === 'function'
      ? root.UniversalCompetitionRegistry.findCompetition(rawKey)
      : null;

    // Honesty guard: if a Country Directory competition has NO external provider ID or live slug, report clearly without fabricating data!
    if (regRec && !regRec.espnSlug && !regRec.externalProviderId) {
      state.selectedCompetitionSlug = regRec.internalId;
      state.selectedCompetitionMeta = {
        id: null,
        slug: regRec.internalId,
        name: regRec.name,
        country: regRec.country,
        logoUrl: regRec.logoUrl || '',
        seasonDisplay: regRec.seasonDisplay || ''
      };
      state.lastVerification = verifyUpcomingFixturesBatch([], { timezone: state.timezone });
      state.loadingFixtures = false;
      state.statusMessage = `Coverage Notice: "${regRec.name}" (${regRec.country}) is indexed in the Country Directory A-Z registry but currently has no mapped external football data provider ID (status: UNMAPPED).`;
      state.statusTone = 'info';
      refreshParentAdminStudio();
      return Promise.resolve({ success: false, unmapped: true, competition: state.selectedCompetitionMeta });
    }

    const effectiveQueryKey = regRec ? (regRec.espnSlug || String(regRec.externalProviderId)) : rawKey;
    state.selectedCompetitionSlug = effectiveQueryKey;
    state.selectedRound = '';
    state.headline = '';
    state.subtitle = '';

    // Automatically apply structure-aware template & branding via stable competition ID
    if (state.themeOverride === 'auto') {
      if (regRec && regRec.preferredTemplate && COMPETITION_SPECIFIC_TEMPLATES[regRec.preferredTemplate]) {
        state.template = regRec.preferredTemplate;
      } else if (root.CompetitionThemeEngine && typeof root.CompetitionThemeEngine.recommendTemplateForCompetition === 'function') {
        const compRec = (state.competitions || []).find(c => c.slug === effectiveQueryKey || c.key === effectiveQueryKey);
        const recTpl = root.CompetitionThemeEngine.recommendTemplateForCompetition({
          competitionId: (regRec && regRec.externalProviderId) || (compRec ? compRec.id : null),
          slug: effectiveQueryKey,
          structure: regRec ? regRec.structure : null,
          competitionType: regRec ? regRec.competitionType : null
        });
        if (recTpl && (COMPETITION_SPECIFIC_TEMPLATES[recTpl] || FIXTURE_TEMPLATES[recTpl])) {
          state.template = recTpl;
        }
      }
    }
    return loadCurrentLeague(false);
  }

  function setRangeMode(mode) {
    state.rangeMode = String(mode || 'matchweek');
    if (state.rangeMode === '24h') state.template = 'upcoming_24h';
    else if (state.rangeMode === '48h') state.template = 'upcoming_48h';
    else if (state.rangeMode === 'weekend') state.template = 'weekend_fixtures';
    else if (state.rangeMode === '7d') state.template = 'seven_day_fixtures';
    return loadCurrentLeague(false);
  }

  function setDateBounds(fromVal, toVal) {
    if (fromVal) state.fromDate = fromVal;
    if (toVal) state.toDate = toVal;
    return loadCurrentLeague(false);
  }

  function setRound(roundVal) {
    state.selectedRound = String(roundVal || '');
    return loadCurrentLeague(false);
  }

  function setTimezone(tz) {
    state.timezone = tz || 'UTC';
    return loadCurrentLeague(true);
  }

  function setTemplate(tplId) {
    const tplObj = FIXTURE_TEMPLATES[tplId] || COMPETITION_SPECIFIC_TEMPLATES[tplId];
    if (!tplObj) return;
    state.template = tplId;
    state.orientation = tplObj.defaultOrientation || state.orientation;
    state.activePageIndex = 0;
    refreshParentAdminStudio();
  }

  function setOrientation(orientId) {
    const normalized = orientId === '1080xAuto' ? 'long_format' : orientId;
    if (!FIXTURE_EXPORT_DIMENSIONS[normalized]) return;
    state.orientation = normalized;
    state.activePageIndex = 0;
    refreshParentAdminStudio();
  }

  function setThemeOverride(themeId) {
    state.themeOverride = themeId || 'auto';
    state.activePageIndex = 0;
    refreshParentAdminStudio();
  }

  function setSeason(val) {
    state.selectedSeason = String(val || '');
    refreshParentAdminStudio();
  }

  function setHeadline(val) {
    state.headline = String(val || '');
    const pages = syncPreviewAndCaption(false);
    const activePage = pages[state.activePageIndex] || pages[0];
    const el = typeof document !== 'undefined' ? document.getElementById('rc-fix-live-preview') : null;
    if (el && activePage) {
      el.innerHTML = `<div style="width:100%;max-width:460px;max-height:580px;overflow:auto;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">${activePage.svg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}</div>`;
    }
  }

  function setSubtitle(val) {
    state.subtitle = String(val || '');
    const pages = syncPreviewAndCaption(false);
    const activePage = pages[state.activePageIndex] || pages[0];
    const el = typeof document !== 'undefined' ? document.getElementById('rc-fix-live-preview') : null;
    if (el && activePage) {
      el.innerHTML = `<div style="width:100%;max-width:460px;max-height:580px;overflow:auto;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,0.6);">${activePage.svg.replace('<svg ', '<svg style="width:100%;height:auto;display:block;" ')}</div>`;
    }
  }

  function setShowVenues(flag) {
    state.showVenues = Boolean(flag);
    refreshParentAdminStudio();
  }

  function setPage(idx) {
    state.activePageIndex = Math.max(0, Math.min(Number(idx) || 0, Math.max(0, state.lastPages.length - 1)));
    refreshParentAdminStudio();
  }

  function selectAllScheduled() {
    state.excludedFixtureIds = new Set();
    state.captionManuallyEdited = false;
    refreshParentAdminStudio();
  }

  function toggleFixture(fixtureId, included) {
    if (included) state.excludedFixtureIds.delete(fixtureId);
    else state.excludedFixtureIds.add(fixtureId);
    state.captionManuallyEdited = false;
    refreshParentAdminStudio();
  }

  function moveDateGroup(dateKey, delta) {
    const v = state.lastVerification;
    if (!v) return;
    const keys = groupFixturesByDate(v.verifiedScheduled, state.dateOrder, state.fixtureOrderByDate).map(g => g.date);
    const idx = keys.indexOf(dateKey);
    const nextIdx = idx + Number(delta);
    if (idx === -1 || nextIdx < 0 || nextIdx >= keys.length) return;
    const next = keys.slice();
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    state.dateOrder = next;
    state.captionManuallyEdited = false;
    refreshParentAdminStudio();
  }

  function moveFixture(dateKey, fixtureId, delta) {
    const v = state.lastVerification;
    if (!v) return;
    const group = groupFixturesByDate(v.verifiedScheduled, state.dateOrder, state.fixtureOrderByDate).find(g => g.date === dateKey);
    if (!group) return;
    const ids = group.fixtures.map(f => f.fixtureId);
    const idx = ids.indexOf(fixtureId);
    const nextIdx = idx + Number(delta);
    if (idx === -1 || nextIdx < 0 || nextIdx >= ids.length) return;
    const next = ids.slice();
    const [moved] = next.splice(idx, 1);
    next.splice(nextIdx, 0, moved);
    state.fixtureOrderByDate = { ...state.fixtureOrderByDate, [dateKey]: next };
    state.captionManuallyEdited = false;
    refreshParentAdminStudio();
  }

  function setCaption(val) {
    state.caption = String(val || '');
    state.captionManuallyEdited = true;
  }

  function regenerateCaption() {
    state.captionManuallyEdited = false;
    syncPreviewAndCaption(true);
    refreshParentAdminStudio();
  }

  function regenerateGraphic() {
    syncPreviewAndCaption(false);
    state.statusMessage = 'Fixture graphic regenerated from verified upcoming schedule.';
    state.statusTone = 'info';
    refreshParentAdminStudio();
  }

  function buildGraphicConfig() {
    return {
      template: state.template,
      orientation: state.orientation,
      themeOverride: state.themeOverride,
      groupByKickoffTime: state.groupByKickoffTime,
      competitionMeta: state.selectedCompetitionMeta,
      season: state.selectedSeason,
      round: state.selectedRound,
      timezone: state.timezone,
      headline: state.headline,
      subtitle: state.subtitle,
      showVenues: state.showVenues,
      fixtures: getSelectedScheduledFixtures(),
      dateOrder: state.dateOrder,
      fixtureOrderByDate: state.fixtureOrderByDate
    };
  }

  async function downloadPng(forceMobileSheet = false) {
    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
    try {
      if (exporter && typeof exporter.runLockedExport === 'function') {
        const cfg = buildGraphicConfig();
        const filename = `deeppredictbet-fixtures-${state.selectedCompetitionSlug}-p${state.activePageIndex + 1}.png`;
        await exporter.runLockedExport('PNG', async () => {
          const rendered = await renderFixtureGraphicPngDataUrl(cfg, state.activePageIndex);
          const blob = rendered.pngBlob || (rendered.pngDataUrl ? exporter.dataUrlToBlob(rendered.pngDataUrl, 'image/png') : null);
          if (!blob) throw new Error('Unable to generate fixture PNG.');
          return { blob, width: rendered.width, height: rendered.height };
        }, {
          filename,
          title: `${state.selectedCompetitionMeta?.name || 'League'} Fixtures Graphic`,
          forceMobileSheet: Boolean(forceMobileSheet),
          onStatus: (msg, tone) => {
            state.statusMessage = msg;
            state.statusTone = tone;
          }
        });
      } else {
        const rendered = await renderFixtureGraphicPngDataUrl(buildGraphicConfig(), state.activePageIndex);
        const href = rendered.pngDataUrl || rendered.svgDataUrl;
        const ext = rendered.pngDataUrl ? 'png' : 'svg';
        const a = document.createElement('a');
        a.href = href;
        a.download = `deeppredictbet-fixtures-${state.selectedCompetitionSlug}-p${rendered.pageNumber}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        state.statusMessage = `Downloaded ${ext.toUpperCase()} (${rendered.width}×${rendered.height}, Page ${rendered.pageNumber}/${rendered.totalPages}).`;
        state.statusTone = 'success';
      }
      refreshParentAdminStudio();
    } catch (e) {
      state.statusMessage = `Export failed: ${e.message}`;
      state.statusTone = 'error';
      refreshParentAdminStudio();
    }
  }

  async function downloadSvg(forceMobileSheet = false) {
    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
    try {
      const cfg = buildGraphicConfig();
      const compLogoUrl = (cfg.competitionMeta && cfg.competitionMeta.logoUrl) || '';
      const inlineCrestMap = await preloadFixtureImagesAsDataUris(cfg.fixtures || [], compLogoUrl);
      const pages = generateLeagueFixturesGraphicPages({ ...cfg, inlineCrestMap });
      const page = pages[state.activePageIndex] || pages[0];
      const filename = `deeppredictbet-fixtures-${state.selectedCompetitionSlug}-p${page.pageNumber}.svg`;
      if (exporter && typeof exporter.runLockedExport === 'function') {
        await exporter.runLockedExport('SVG', async () => {
          return { blob: exporter.createSvgBlob(page.svg, page.width, page.height), width: page.width, height: page.height };
        }, {
          filename,
          title: `${state.selectedCompetitionMeta?.name || 'League'} Fixtures SVG`,
          forceMobileSheet: Boolean(forceMobileSheet),
          onStatus: (msg, tone) => {
            state.statusMessage = msg;
            state.statusTone = tone;
          }
        });
      } else {
        const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${page.svg}`], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      refreshParentAdminStudio();
    } catch (e) {
      state.statusMessage = `SVG export failed: ${e.message}`;
      state.statusTone = 'error';
      refreshParentAdminStudio();
    }
  }

  async function buildPublishPayload() {
    const selected = getSelectedScheduledFixtures();
    const rendered = await renderFixtureGraphicPngDataUrl(buildGraphicConfig(), state.activePageIndex);
    const shared = core() && typeof core().getAdminState === 'function' ? core().getAdminState() : {};
    const adminEmail = (typeof localStorage !== 'undefined' && localStorage.getItem('currentUserEmail')) || 'admin@deeppredictbet.com';

    return {
      graphicType: 'LEAGUE_FIXTURES',
      adminEmail,
      date: (state.lastWindow && state.lastWindow.from) || getTodayIsoInTz(state.timezone),
      template: state.template,
      orientation: state.orientation,
      headline: rendered.headline,
      subtitle: rendered.subtitle,
      fixtures: selected.map(fx => ({
        fixtureId: fx.fixtureId,
        homeTeam: fx.homeTeam,
        awayTeam: fx.awayTeam,
        competition: fx.competition,
        status: fx.status,
        kickoffAt: fx.kickoffAt,
        round: fx.round,
        venue: fx.venue
      })),
      caption: state.caption,
      channels: Array.isArray(shared.selectedChannels) && shared.selectedChannels.length > 0 ? shared.selectedChannels : ['telegram'],
      telegramTarget: shared.telegramTarget || 'free',
      mediaType: 'IMAGE',
      graphicDataUrl: rendered.pngDataUrl || rendered.svgDataUrl
    };
  }

  async function publishManual() {
    state.publishing = true;
    state.statusMessage = 'Verifying upcoming fixtures and dispatching graphic...';
    state.statusTone = 'info';
    refreshParentAdminStudio();
    try {
      const payload = await buildPublishPayload();
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'PUBLISH_MANUAL', ...payload })
      });
      const json = await res.json();
      state.statusMessage = (res.ok && json.success) ? `League Fixtures graphic published (${json.overallStatus}).` : (json.error || 'Publication failed.');
      state.statusTone = (res.ok && json.success) ? 'success' : 'error';
      if (core() && typeof core().adminRefreshPublisherState === 'function') {
        await core().adminRefreshPublisherState();
      }
    } catch (e) {
      state.statusMessage = `Publish error: ${e.message}`;
      state.statusTone = 'error';
    } finally {
      state.publishing = false;
      refreshParentAdminStudio();
    }
  }

  async function schedulePublication() {
    const shared = core() && typeof core().getAdminState === 'function' ? core().getAdminState() : {};
    if (!shared.scheduleDateTime) {
      state.statusMessage = 'Select a publication date and time first.';
      state.statusTone = 'error';
      refreshParentAdminStudio();
      return;
    }
    try {
      const payload = await buildPublishPayload();
      const scheduledAt = new Date(shared.scheduleDateTime).toISOString();
      const res = await root.fetch('/api/admin/results-publisher', {
        method: 'POST',
        headers: safeAdminAuthHeaders(),
        body: JSON.stringify({ action: 'SCHEDULE', scheduledAt, ...payload })
      });
      const json = await res.json();
      state.statusMessage = (res.ok && json.success) ? `Scheduled fixtures graphic (${json.scheduleItem.scheduleId}) for ${scheduledAt}.` : (json.error || 'Schedule failed.');
      state.statusTone = (res.ok && json.success) ? 'success' : 'error';
      if (core() && typeof core().adminRefreshPublisherState === 'function') {
        await core().adminRefreshPublisherState();
      }
    } catch (e) {
      state.statusMessage = `Schedule error: ${e.message}`;
      state.statusTone = 'error';
      refreshParentAdminStudio();
    }
  }

  // ==========================================================================
  // 8. PUBLIC RESULTS CENTRE INTEGRATION (UPCOMING LEAGUE FIXTURES TAB)
  // ==========================================================================

  function buildPublicUpcomingFixturesHtml() {
    const v = state.lastVerification;
    const scheduled = v && Array.isArray(v.verifiedScheduled) ? v.verifiedScheduled : [];
    const groups = groupFixturesByDate(scheduled);
    const compName = (state.selectedCompetitionMeta && state.selectedCompetitionMeta.name) || 'Serie A';

    return `
      <section id="rc-public-upcoming-fixtures-board">
        <div class="glass-card" style="padding:16px;border-radius:16px;margin-bottom:18px;border:1px solid rgba(56,189,248,0.22);">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-weight:900;font-size:0.92rem;color:#ffffff;">📅 Upcoming Competition Schedules — ${escapeHtml(compName)}</div>
            <span style="font-size:0.74rem;color:#7dd3fc;font-weight:700;">🕒 Times shown in ${escapeHtml(getTimezoneShortLabel(state.timezone))}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${QUICK_COMPETITION_SLUGS.map(q => `
              <button type="button" onclick="window.LeagueFixturesGraphics.publicSelectCompetition('${escapeHtml(q.slug)}')"
                class="btn ${state.selectedCompetitionSlug === q.slug ? 'btn-primary' : 'btn-secondary'}"
                style="font-size:0.73rem;padding:5px 11px;border-radius:999px;font-weight:700;">
                ${escapeHtml(q.label)}
              </button>
            `).join('')}
          </div>
        </div>

        ${state.loadingFixtures ? `
          <div class="glass-card" style="padding:26px;text-align:center;color:#93c5fd;border-radius:14px;">📅 Loading verified upcoming fixtures...</div>
        ` : (groups.length === 0 ? `
          <div class="glass-card" style="padding:28px;text-align:center;color:#94a3b8;border-radius:14px;">
            No scheduled upcoming fixtures available in the current matchweek window for ${escapeHtml(compName)}.
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:16px;">
            ${groups.map(g => `
              <div class="glass-card" style="border-radius:14px;overflow:hidden;border:1px solid rgba(148,163,184,0.18);">
                <div style="padding:10px 16px;background:rgba(37,99,235,0.18);border-bottom:1px solid rgba(56,189,248,0.28);font-weight:900;color:#ffffff;font-size:0.86rem;">
                  🗓️ ${escapeHtml(g.dateLabel)}
                </div>
                ${g.fixtures.map(fx => {
                  const detailUrl = `/match/${encodeURIComponent(fx.fixtureId)}`;
                  return `
                    <div class="rc-match-row" style="display:grid;grid-template-columns:86px 1fr auto 1fr 110px;gap:10px;align-items:center;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.05);">
                      <div><span style="padding:2px 7px;border-radius:6px;font-size:0.66rem;font-weight:900;background:rgba(56,189,248,0.15);color:#38bdf8;border:1px solid rgba(56,189,248,0.35);">UPCOMING</span></div>
                      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;text-align:right;">
                        <span style="font-weight:800;color:#ffffff;font-size:0.88rem;">${escapeHtml(fx.homeTeam)}</span>
                        ${renderCrestImg(fx.homeTeam, fx.homeLogo, 24)}
                      </div>
                      <div style="text-align:center;">
                        <div style="background:rgba(15,23,42,0.95);border:1.5px solid rgba(56,189,248,0.45);padding:5px 12px;border-radius:10px;font-weight:900;color:#7dd3fc;font-size:0.9rem;">${escapeHtml(fx.kickoffTime)}</div>
                        ${fx.venue ? `<div style="font-size:0.64rem;color:#94a3b8;margin-top:2px;">${escapeHtml(truncate(fx.venue, 26))}</div>` : ''}
                      </div>
                      <div style="display:flex;align-items:center;gap:8px;">
                        ${renderCrestImg(fx.awayTeam, fx.awayLogo, 24)}
                        <span style="font-weight:800;color:#ffffff;font-size:0.88rem;">${escapeHtml(fx.awayTeam)}</span>
                      </div>
                      <div style="text-align:right;">
                        <a href="${detailUrl}" onclick="if(typeof window.navigateTo==='function'){window.navigateTo('${detailUrl}');return false;}" style="font-size:0.72rem;font-weight:800;color:#38bdf8;text-decoration:none;background:rgba(56,189,248,0.1);border:1px solid rgba(56,189,248,0.28);padding:5px 10px;border-radius:8px;">Analysis →</a>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `).join('')}
          </div>
        `)}
      </section>
    `;
  }

  async function publicSelectCompetition(slug) {
    state.selectedCompetitionSlug = slug;
    await loadCurrentLeague(false);
    const c = core();
    if (c && typeof c.setPublicTab === 'function') {
      c.setPublicTab('upcoming-fixtures');
    }
  }

  // ==========================================================================
  // 9. MODULE EXPORTS & ATTACHMENT TO FootballResultsCentreEngine
  // ==========================================================================

  const api = {
    FIXTURE_TEMPLATES,
    COMPETITION_SPECIFIC_TEMPLATES,
    FIXTURE_EXPORT_DIMENSIONS,
    FIXTURE_RANGE_MODES,
    TIMEZONE_LABELS,

    // Verification & Data
    verifyUpcomingFixture,
    verifyUpcomingFixturesBatch,
    resetFixtureHistoryForTesting,
    fetchCompetitionsCatalog,
    fetchLeagueFixtures,

    // Graphics & Captions
    groupFixturesByDate,
    paginateFixtureGroups,
    generateLeagueFixturesGraphicPages,
    renderFixtureGraphicPngDataUrl,
    generateLeagueFixturesCaption,

    // Admin Studio & Public Results Centre Hooks
    renderAdminLeagueFixturesInnerHtml,
    buildPublicUpcomingFixturesHtml,
    initAdminFixturesMode,
    loadCurrentLeague,
    setCompetitionSearch,
    selectCompetition,
    publicSelectCompetition,
    setRangeMode,
    setDateBounds,
    setRound,
    setTimezone,
    setTemplate,
    setOrientation,
    setThemeOverride,
    setSeason,
    setHeadline,
    setSubtitle,
    setShowVenues,
    setPage,
    selectAllScheduled,
    toggleFixture,
    moveDateGroup,
    moveFixture,
    setCaption,
    regenerateCaption,
    regenerateGraphic,
    downloadPng,
    downloadSvg,
    publishManual,
    schedulePublication,

    // Testing & State Inspection
    injectInitialDataForTesting: ({ competitions, competitionMeta, fixtures, timezone = 'UTC', rangeMode = 'matchweek' }) => {
      if (Array.isArray(competitions)) state.competitions = competitions;
      if (competitionMeta) state.selectedCompetitionMeta = competitionMeta;
      state.timezone = timezone;
      state.rangeMode = rangeMode;
      state.lastVerification = verifyUpcomingFixturesBatch(fixtures || [], { timezone });
      state.excludedFixtureIds = new Set();
      state.dateOrder = [];
      state.fixtureOrderByDate = {};
      state.activePageIndex = 0;
      state.loadingFixtures = false;
      syncPreviewAndCaption(true);
    },
    getState: () => ({
      ...state,
      excludedFixtureIds: Array.from(state.excludedFixtureIds)
    })
  };

  root.LeagueFixturesGraphics = api;
  if (root.FootballResultsCentreEngine) {
    root.FootballResultsCentreEngine.fixturesMode = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
