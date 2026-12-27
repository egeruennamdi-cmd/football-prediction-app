/**
 * DeepPredictBet — Football Selections & Fixtures Media Studio
 * Universal Market-Synchronised Graphics Generator & Omni-Channel Social Publishing Studio
 *
 * Reuses existing DeepPredictBet infrastructure with ZERO duplication:
 *  - window.UniversalCompetitionRegistry (🏆 Top Leagues — Elite + 🌐 Country Directory A-Z)
 *  - window.CompetitionThemeEngine (Competition-specific visual themes by stable competition ID)
 *  - window.TelegramPublisher.getAuthoritativeMarketRegistry() (Central Markets Directory)
 *  - window.IntelligentMarketRotationEngine (Intelligent market compatibility)
 *  - /api/admin/media-studio (Strictly admin-only backend, live feed, channel health, drafts, schedule, immutable history)
 *
 * Supports 12 Extensible Graphic Formats, 5 Export Dimensions (1080x1080, 1080x1350,
 * 1080x1920, 1920x1080, 1080xAuto), Multi-Page Auto-Pagination, Pure Vector SVG + PNG Export,
 * Strict Daily Combined Odds, Honest Provenance Badges (AI vs MANUAL), and Omni-Channel Publishing.
 */

(function (root) {
  'use strict';

  // Official DeepPredictBet Three-Colour Brand Specification (Section 4)
  const OFFICIAL_BRAND_COLORS = {
    DEEP: '#16A34A',     // Royal Green
    PREDICT: '#2563EB',  // Royal Blue
    BET: '#DC2626'       // Royal Red
  };

  // ==========================================================================
  // 1. TEMPLATE REGISTRY (13 EXTENSIBLE FORMATS — THREE-DAY + TWO-DAY + TIMED)
  // ==========================================================================

  const MEDIA_STUDIO_TEMPLATES = [
    {
      id: 'three_day_selections',
      name: 'Three-Day Football Selections (Today • Tomorrow • Next Tomorrow)',
      shortName: 'Three-Day Picks',
      layout: 'three_day',
      defaultHeadline: 'THREE-DAY FOOTBALL SELECTIONS',
      defaultSubtitle: 'TODAY • TOMORROW • NEXT TOMORROW VERIFIED MARKET SLATE',
      defaultHorizon: 'three_day',
      defaultDimensions: '1080x1720',
      showDailyTotals: true,
      description: 'Flagship three-matchday graphic with independent Today, Tomorrow & Next Tomorrow sections, official club crests, and separate daily combined decimal odds.'
    },
    {
      id: 'two_day_selections',
      name: 'Two-Day Football Selections',
      shortName: 'Two-Day Picks',
      layout: 'two_day',
      defaultHeadline: 'TWO-DAY FOOTBALL SELECTIONS',
      defaultSubtitle: 'TODAY & TOMORROW VERIFIED MARKET SLATE',
      defaultHorizon: 'two_day',
      defaultDimensions: '1080x1350',
      showDailyTotals: true,
      description: 'Dedicated Today & Tomorrow match blocks with official club crests and per-day combined decimal odds.'
    },
    {
      id: 'timed_selections',
      name: 'Timed Football Selections',
      shortName: 'Timed Timetable',
      layout: 'timed_table',
      defaultHeadline: 'TIMED FOOTBALL SELECTIONS',
      defaultSubtitle: 'KICKOFF TIMETABLE & RECOMMENDED MARKETS',
      defaultHorizon: '7d',
      showDailyTotals: false,
      description: 'Broadcast timetable showing Kickoff Time, Competition, Teams, Tip & Odds with explicit Timezone.'
    },
    {
      id: 'today_selections',
      name: "Today's Football Selections",
      shortName: "Today's Picks",
      layout: 'single_day',
      defaultHeadline: "TODAY'S FOOTBALL SELECTIONS",
      defaultSubtitle: 'VERIFIED MATCHDAY INTELLIGENCE SLATE',
      defaultHorizon: 'today',
      showDailyTotals: true,
      description: "Focused single-day selections graphic for today's scheduled fixtures."
    },
    {
      id: 'tomorrow_selections',
      name: "Tomorrow's Football Selections",
      shortName: "Tomorrow's Picks",
      layout: 'single_day',
      defaultHeadline: "TOMORROW'S FOOTBALL SELECTIONS",
      defaultSubtitle: 'EARLY VALUE & MARKET INTELLIGENCE SLATE',
      defaultHorizon: 'tomorrow',
      showDailyTotals: true,
      description: "Focused single-day selections graphic for tomorrow's scheduled fixtures."
    },
    {
      id: 'league_selections',
      name: 'Individual League Selections',
      shortName: 'League Specific',
      layout: 'timed_table',
      defaultHeadline: 'LEAGUE MATCHDAY SELECTIONS',
      defaultSubtitle: 'COMPETITION-THEMED MARKET INTELLIGENCE',
      defaultHorizon: '14d',
      showDailyTotals: true,
      description: 'Auto-styled to the selected league using its official competition ID theme.'
    },
    {
      id: 'country_selections',
      name: 'Individual Country Selections',
      shortName: 'Country Slate',
      layout: 'timed_table',
      defaultHeadline: 'DOMESTIC FOOTBALL SELECTIONS',
      defaultSubtitle: 'MULTI-DIVISION COUNTRY DIRECTORY SLATE',
      defaultHorizon: '14d',
      showDailyTotals: false,
      description: 'Combines verified divisions across any selected country from Country Directory A-Z.'
    },
    {
      id: 'market_selections',
      name: 'Market-Specific Selections',
      shortName: 'Market Focus',
      layout: 'timed_table',
      defaultHeadline: 'MARKET SPECIALIST SELECTIONS',
      defaultSubtitle: 'TARGETED BETTING MARKET INTELLIGENCE',
      defaultHorizon: '14d',
      showDailyTotals: true,
      description: 'Dedicated slate filtered to a single market category (1X2, Double Chance, Over/Under, etc.).'
    },
    {
      id: 'multi_day_selections',
      name: 'Multi-Day Football Selections',
      shortName: 'Multi-Day Slate',
      layout: 'multi_day',
      defaultHeadline: 'MULTI-DAY FOOTBALL SELECTIONS',
      defaultSubtitle: 'EXTENDED SCHEDULE MARKET INTELLIGENCE',
      defaultHorizon: '7d',
      showDailyTotals: true,
      description: 'Grouped cleanly by calendar date with separate per-day combined decimal odds.'
    },
    {
      id: 'weekend_selections',
      name: 'Weekend Football Selections',
      shortName: 'Weekend Slate',
      layout: 'multi_day',
      defaultHeadline: 'WEEKEND FOOTBALL SELECTIONS',
      defaultSubtitle: 'FRIDAY • SATURDAY • SUNDAY MATCHDAY SLATE',
      defaultHorizon: '7d',
      showDailyTotals: true,
      description: 'Curated weekend football slate across elite domestic and international competitions.'
    },
    {
      id: 'competition_matchday',
      name: 'Competition-Specific Matchday Selections',
      shortName: 'Matchday Card',
      layout: 'timed_table',
      defaultHeadline: 'MATCHDAY SELECTIONS & FIXTURES',
      defaultSubtitle: 'OFFICIAL ROUND & KICKOFF INTELLIGENCE',
      defaultHorizon: '30d',
      showDailyTotals: false,
      description: 'Official matchday/round card with competition theme and kickoff grouping.'
    },
    {
      id: 'upcoming_fixtures_only',
      name: 'Upcoming Fixtures Without Predictions',
      shortName: 'Fixtures Only',
      layout: 'fixtures_only',
      defaultHeadline: 'UPCOMING FOOTBALL FIXTURES',
      defaultSubtitle: 'VERIFIED MATCH SCHEDULE & KICKOFF TIMES',
      defaultHorizon: '7d',
      showDailyTotals: false,
      description: 'Pure broadcast fixture schedule with crests, competitions & kickoff times — zero betting picks.'
    },
    {
      id: 'live_match_updates',
      name: 'Live Match Updates',
      shortName: 'Live Updates',
      layout: 'live_updates',
      defaultHeadline: 'LIVE FOOTBALL MATCH UPDATES',
      defaultSubtitle: 'REAL-TIME IN-PLAY SCOREBOARD',
      defaultHorizon: 'today',
      showDailyTotals: false,
      description: 'Live in-play scoreboard cards with verified current scores and match clocks.'
    }
  ];

  const EXPORT_DIMENSIONS = [
    { id: '1080x1720', label: 'Three-Day Tall Mobile (1080 × 1720) — Telegram / IG / FB', width: 1080, height: 1720, maxRowsPerPage: 11, maxTwoDayPerSection: 5, maxThreeDayPerSection: 4 },
    { id: '1080x1350', label: 'Portrait 4:5 (1080 × 1350) — IG / FB / Telegram', width: 1080, height: 1350, maxRowsPerPage: 8, maxTwoDayPerSection: 4, maxThreeDayPerSection: 3 },
    { id: '1080x1080', label: 'Square 1:1 (1080 × 1080) — IG / X / FB', width: 1080, height: 1080, maxRowsPerPage: 6, maxTwoDayPerSection: 3, maxThreeDayPerSection: 2 },
    { id: '1080x1920', label: 'Vertical 9:16 (1080 × 1920) — Stories / Reels / Shorts', width: 1080, height: 1920, maxRowsPerPage: 13, maxTwoDayPerSection: 7, maxThreeDayPerSection: 4 },
    { id: '1920x1080', label: 'Landscape 16:9 (1920 × 1080) — X / YouTube / Web Banner', width: 1920, height: 1080, maxRowsPerPage: 7, maxTwoDayPerSection: 4, maxThreeDayPerSection: 2 },
    { id: '1080xAuto', label: 'Long-Format Auto Height (1080 × Auto) — Full Slate', width: 1080, height: null, maxRowsPerPage: 28, maxTwoDayPerSection: 14, maxThreeDayPerSection: 10 }
  ];

  const TIMEZONE_OPTIONS = [
    { code: 'WAT', iana: 'Africa/Lagos', label: 'WAT (West Africa, GMT+1)', shortLabel: 'WAT (GMT+1)' },
    { code: 'GMT', iana: 'Etc/GMT', label: 'GMT (Greenwich Mean Time)', shortLabel: 'GMT' },
    { code: 'UTC', iana: 'UTC', label: 'UTC (Universal Time)', shortLabel: 'UTC' },
    { code: 'EAT', iana: 'Africa/Nairobi', label: 'EAT (East Africa, GMT+3)', shortLabel: 'EAT (GMT+3)' },
    { code: 'BST', iana: 'Europe/London', label: 'UK (London Time)', shortLabel: 'UK Time' },
    { code: 'CET', iana: 'Europe/Paris', label: 'CET/CEST (Central Europe)', shortLabel: 'CET' },
    { code: 'AST', iana: 'Asia/Riyadh', label: 'AST (Arabia, GMT+3)', shortLabel: 'AST (GMT+3)' },
    { code: 'EST', iana: 'America/New_York', label: 'ET (US Eastern)', shortLabel: 'ET' }
  ];

  const COUNTRY_FLAGS = {
    England: 'ENG', Spain: 'ESP', Italy: 'ITA', Germany: 'GER', France: 'FRA',
    Portugal: 'POR', Netherlands: 'NED', Turkey: 'TUR', Scotland: 'SCO', Belgium: 'BEL',
    Brazil: 'BRA', Argentina: 'ARG', USA: 'USA', Mexico: 'MEX', 'Saudi Arabia': 'KSA',
    Europe: 'UEFA', World: 'FIFA', Africa: 'CAF', 'South America': 'CONM',
    Switzerland: 'SUI', Austria: 'AUT', Greece: 'GRE', Denmark: 'DEN', Norway: 'NOR',
    Sweden: 'SWE', Poland: 'POL', Croatia: 'CRO', Japan: 'JPN', Australia: 'AUS',
    Nigeria: 'NGA', Egypt: 'EGY', 'South Africa': 'RSA', Morocco: 'MAR', Ghana: 'GHA'
  };

  const COUNTRY_ACCENT_COLORS = {
    ENG: '#7c3aed', ESP: '#dc2626', ITA: '#0284c7', GER: '#ef4444', FRA: '#2563eb',
    POR: '#16a34a', NED: '#f97316', TUR: '#e11d48', BRA: '#eab308', ARG: '#38bdf8',
    KSA: '#10b981', UEFA: '#3b82f6', FIFA: '#0ea5e9', CAF: '#f59e0b', USA: '#2563eb'
  };

  // ==========================================================================
  // 2. UTILITIES: ESCAPING, TIMEZONE FORMATTING, COMBINED ODDS, THEME RESOLVER
  // ==========================================================================

  function escXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escHtml(str) {
    return escXml(str);
  }

  function truncate(str, maxLen) {
    const s = String(str || '').trim();
    if (s.length <= maxLen) return s;
    return s.slice(0, Math.max(1, maxLen - 1)).trim() + '…';
  }

  function validOdds(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 1.0 && n <= 200 ? Number(n.toFixed(2)) : null;
  }

  function teamInitials(name) {
    const clean = String(name || 'FC').replace(/[^A-Za-z0-9\s]/g, ' ').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 3).toUpperCase() || 'FC';
  }

  function teamAccentColor(name) {
    const palette = ['#2563eb', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#14b8a6', '#6366f1', '#f97316'];
    let hash = 0;
    const s = String(name || 'team');
    for (let i = 0; i < s.length; i++) hash = ((hash << 5) - hash) + s.charCodeAt(i);
    return palette[Math.abs(hash) % palette.length];
  }

  function compAbbrev(name) {
    const map = {
      'Premier League': 'EPL',
      'Championship': 'CHA',
      'LaLiga': 'LAL',
      'LaLiga 2': 'LL2',
      'Serie A': 'SER',
      'Serie B': 'SRB',
      'Bundesliga': 'BUN',
      '2. Bundesliga': 'BL2',
      'Ligue 1': 'LG1',
      'Ligue 2': 'LG2',
      'UEFA Champions League': 'UCL',
      'UEFA Europa League': 'UEL',
      'UEFA Conference League': 'UECL',
      'Primeira Liga': 'POR',
      'Eredivisie': 'ERE',
      'Saudi Pro League': 'SPL',
      'Turkish Süper Lig': 'TUR',
      'Super Lig': 'TUR',
      'MLS': 'MLS',
      'FA Cup': 'FAC'
    };
    if (map[name]) return map[name];
    const words = String(name || 'FB').replace(/[^A-Za-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
    return words.map(w => w[0]).join('').slice(0, 4).toUpperCase();
  }

  function resolveTz(code) {
    const u = String(code || 'WAT').toUpperCase();
    return TIMEZONE_OPTIONS.find(t => t.code === u || t.iana.toUpperCase() === u) || TIMEZONE_OPTIONS[0];
  }

  function formatKoClient(isoString, tzCode) {
    const tz = resolveTz(tzCode);
    const ms = Date.parse(isoString || '');
    if (!Number.isFinite(ms)) {
      return { dateIso: '', dateLabel: 'TBD', timeLabel: 'TBD', timezoneCode: tz.code, timezoneShort: tz.shortLabel };
    }
    const d = new Date(ms);
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz.iana, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
      const y = parts.find(p => p.type === 'year')?.value || '2026';
      const m = parts.find(p => p.type === 'month')?.value || '01';
      const day = parts.find(p => p.type === 'day')?.value || '01';
      const dateIso = `${y}-${m}-${day}`;
      const timeLabel = new Intl.DateTimeFormat('en-GB', { timeZone: tz.iana, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
      const dateLabel = new Intl.DateTimeFormat('en-GB', { timeZone: tz.iana, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(d);
      return { dateIso, dateLabel, timeLabel, timezoneCode: tz.code, timezoneShort: tz.shortLabel };
    } catch (e) {
      const dateIso = d.toISOString().slice(0, 10);
      return { dateIso, dateLabel: dateIso, timeLabel: d.toISOString().slice(11, 16), timezoneCode: tz.code, timezoneShort: tz.shortLabel };
    }
  }

  function shiftIsoDateClient(isoDate, deltaDays) {
    const p = String(isoDate || '').split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return '';
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + deltaDays)).toISOString().slice(0, 10);
  }

  function formatPrettyDate(isoDate) {
    const p = String(isoDate || '').split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return String(isoDate || '');
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0));
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(d).toUpperCase();
    } catch (e) {
      return isoDate;
    }
  }

  function formatCompactDate(isoDate) {
    const p = String(isoDate || '').split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return String(isoDate || 'TBD');
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0));
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(d).toUpperCase();
    } catch (e) {
      return isoDate;
    }
  }

  function formatWeekdayFullUpper(isoDate) {
    const p = String(isoDate || '').split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return 'MATCHDAY';
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0));
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    return days[d.getUTCDay()] || 'MATCHDAY';
  }

  function formatDateSpanPretty(dateIsos = []) {
    const valid = Array.from(new Set(
      (Array.isArray(dateIsos) ? dateIsos : []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')))
    )).sort();
    if (valid.length === 0) return '';
    if (valid.length === 1) return formatPrettyDate(valid[0]);
    return `${formatPrettyDate(valid[0])} – ${formatPrettyDate(valid[valid.length - 1])}`;
  }

  function formatLiveStatusBadge(item) {
    const clock = String(item && item.clock || '').trim();
    const st = String(item && (item.statusShort || item.displayStatus) || '').trim().toUpperCase();
    if (clock && st && st !== 'LIVE' && !clock.toUpperCase().includes(st)) {
      return `${clock} · ${st}`;
    }
    if (clock) return `${clock} · LIVE`;
    if (st === 'HT') return 'HT · HALF-TIME';
    if (st === '1H' || st === '2H' || st === 'ET' || st === 'PEN') return `${st} · LIVE`;
    return st || 'LIVE';
  }

  function resolveGroupedDateHeading(templateId, dIso, ctx = {}) {
    const pretty = formatPrettyDate(dIso);
    const {
      anchorTodayIso = '',
      anchorTomorrowIso = '',
      anchorNextTomorrowIso = '',
      uniqueComps = [],
      uniqueCountries = []
    } = ctx;

    if (templateId === 'three_day_selections') {
      if (dIso === anchorTodayIso) return `TODAY'S MATCHES — ${pretty}`;
      if (dIso === anchorTomorrowIso) return `TOMORROW'S MATCHES — ${pretty}`;
      if (dIso === anchorNextTomorrowIso) return `NEXT TOMORROW'S MATCHES — ${pretty}`;
      return `MATCHDAY — ${pretty}`;
    }
    if (templateId === 'two_day_selections') {
      if (dIso === anchorTodayIso) return `TODAY'S MATCHES — ${pretty}`;
      if (dIso === anchorTomorrowIso) return `TOMORROW'S MATCHES — ${pretty}`;
      return `MATCHDAY — ${pretty}`;
    }
    if (templateId === 'today_selections') {
      return dIso === anchorTodayIso ? `TODAY'S MATCHES — ${pretty}` : `MATCHDAY — ${pretty}`;
    }
    if (templateId === 'tomorrow_selections') {
      return dIso === anchorTomorrowIso ? `TOMORROW'S MATCHES — ${pretty}` : `MATCHDAY — ${pretty}`;
    }
    if (templateId === 'weekend_selections') {
      return `${formatWeekdayFullUpper(dIso)} MATCHDAY — ${pretty}`;
    }
    if (templateId === 'league_selections') {
      return uniqueComps.length === 1
        ? `${uniqueComps[0].toUpperCase()} — ${pretty}`
        : `LEAGUE MATCHDAY — ${pretty}`;
    }
    if (templateId === 'country_selections') {
      return uniqueCountries.length === 1
        ? `${uniqueCountries[0].toUpperCase()} — ${pretty}`
        : `COUNTRY MATCHDAY — ${pretty}`;
    }
    if (templateId === 'competition_matchday') {
      return uniqueComps.length === 1
        ? `${uniqueComps[0].toUpperCase()} MATCHDAY — ${pretty}`
        : `COMPETITION MATCHDAY — ${pretty}`;
    }
    return `MATCHDAY — ${pretty}`;
  }

  /**
   * Mathematically exact per-day decimal odds multiplication (Section 5)
   */
  function computeDailyCombinedOddsClient(items = []) {
    if (!Array.isArray(items) || items.length === 0) {
      return { totalOdds: null, allHaveOdds: false, count: 0, formula: null };
    }
    let product = 1;
    const parts = [];
    for (const item of items) {
      const o = validOdds(item.odds);
      if (!o) return { totalOdds: null, allHaveOdds: false, count: items.length, formula: null };
      product *= o;
      parts.push(o.toFixed(2));
    }
    const totalOdds = Number(product.toFixed(2));
    return {
      totalOdds,
      allHaveOdds: true,
      count: items.length,
      formula: `${parts.join(' × ')} = ${totalOdds.toFixed(2)}`
    };
  }

  function resolveGraphicTheme(selections, themeOverride = 'auto') {
    const fallback = {
      id: 'deeppredictbet_signature',
      label: 'DeepPredictBet Signature (Dark / Green / Royal Blue)',
      bgStart: '#040914',
      bgMid: '#0a162c',
      bgEnd: '#040812',
      primary: '#10b981',
      primaryBright: '#34d399',
      secondary: '#2563eb',
      accentGold: '#f59e0b',
      glowColor: '#10b981',
      cardBg: '#0c162b',
      cardBorder: 'rgba(56, 189, 248, 0.30)',
      rowBg: '#101d37',
      rowAltBg: '#0d172d'
    };

    const engine = root.CompetitionThemeEngine;
    if (!engine) return fallback;

    let resolved = null;
    if (themeOverride && themeOverride !== 'auto') {
      if (typeof engine.resolveThemeForCompetition === 'function') {
        resolved = engine.resolveThemeForCompetition({ themeOverride });
      } else if (engine.COMPETITION_VISUAL_THEMES && engine.COMPETITION_VISUAL_THEMES[themeOverride]) {
        resolved = engine.COMPETITION_VISUAL_THEMES[themeOverride];
      }
    } else if (Array.isArray(selections) && selections.length > 0) {
      // Auto-detect theme ONLY when all selections belong to a single competition
      const uniqueSlugs = Array.from(new Set(selections.map(s => String(s.competitionSlug || s.competitionName || '').toLowerCase()).filter(Boolean)));
      if (uniqueSlugs.length === 1 && typeof engine.resolveThemeForCompetition === 'function') {
        const first = selections[0];
        resolved = engine.resolveThemeForCompetition({
          competitionId: first.competitionId,
          slug: first.competitionSlug,
          name: first.competitionName,
          themeOverride: 'auto'
        });
      }
    }

    if (!resolved) return fallback;
    return {
      ...fallback,
      ...resolved,
      accentGold: '#fbbf24',
      rowBg: 'rgba(15, 23, 42, 0.88)',
      rowAltBg: 'rgba(10, 17, 34, 0.92)'
    };
  }

  function getAvailableThemesList() {
    const out = [{ id: 'auto', label: 'Auto (Competition ID Theme / DeepPredictBet Signature)' }];
    const engine = root.CompetitionThemeEngine;
    if (engine && engine.COMPETITION_VISUAL_THEMES) {
      for (const t of Object.values(engine.COMPETITION_VISUAL_THEMES)) {
        out.push({ id: t.id, label: t.label || t.id });
      }
    } else {
      out.push({ id: 'deeppredictbet_signature', label: 'DeepPredictBet Signature (Dark / Green / Royal Blue)' });
    }
    return out;
  }

  // ==========================================================================
  // 2B. OFFICIAL CLUB CREST VALIDATION, RESOLUTION & CACHING ENGINE (SECTION 3)
  // ==========================================================================

  const ALLOWED_CREST_HOSTS = [
    'a.espncdn.com',
    'media.api-sports.io',
    'crests.football-data.org',
    'upload.wikimedia.org'
  ];

  const REJECTED_CREST_PATTERNS = [
    /\/flags?\//i,
    /flagcdn/i,
    /\/leaguelogos?\//i,
    /\/leagues?\//i,
    /\/competitions?\//i,
    /\/countries?\//i,
    /default-team-logo/i,
    /placeholder/i
  ];

  const officialCrestDataUriCache = new Map(); // normalizedUrl -> data:image/... | null

  function makeCrestLookupKey(teamId, teamName) {
    const cleanId = teamId !== null && teamId !== undefined && String(teamId).trim() ? String(teamId).trim() : '';
    const cleanName = String(teamName || '').trim().toLowerCase();
    return cleanId ? `id:${cleanId}|${cleanName}` : `name:${cleanName}`;
  }

  /**
   * Validates that a club crest URL belongs to a verified official football CDN,
   * is NOT a country flag or competition logo, and matches the club's numeric team ID
   * (prevents cross-club crest misassignment).
   */
  function validateOfficialClubCrestClient({ teamId = null, teamName = '', logoUrl = '' } = {}) {
    const raw = String(logoUrl || '').trim();
    if (!raw) return { valid: false, url: '', reason: 'No crest URL available' };

    if (/^data:image\/(?:png|svg\+xml|webp|jpeg);base64,/i.test(raw)) {
      return { valid: true, url: raw, isDataUri: true, reason: null };
    }

    let parsed;
    try {
      parsed = new URL(raw);
    } catch (e) {
      return { valid: false, url: '', reason: 'Malformed crest URL' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, url: '', reason: 'Unsupported URL protocol' };
    }
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_CREST_HOSTS.some(h => host === h || host.endsWith('.' + h))) {
      return { valid: false, url: '', reason: `Unverified host: ${host}` };
    }
    const fullPath = `${parsed.hostname}${parsed.pathname}`.toLowerCase();
    for (const rx of REJECTED_CREST_PATTERNS) {
      if (rx.test(fullPath)) {
        return { valid: false, url: '', reason: 'Non-club asset blocked (flag/competition/placeholder)' };
      }
    }

    const cleanId = teamId !== null && teamId !== undefined ? String(teamId).trim() : '';
    if (cleanId && /^\d+$/.test(cleanId)) {
      const m = parsed.pathname.match(/\/(?:teamlogos\/soccer\/(?:500|200|100)|football\/teams)\/(\d+)\.(?:png|svg|webp)$/i);
      if (m && m[1] && m[1] !== cleanId) {
        return { valid: false, url: '', reason: `Cross-club crest mismatch blocked (${cleanId} vs ${m[1]})` };
      }
    }

    return { valid: true, url: raw, isDataUri: false, reason: null };
  }

  /**
   * Resolves a verified official club crest URL using:
   *  1) Verified football provider team logo URL (strictly validated against teamId)
   *  2) Existing authoritative TeamCrestRegistry (js/teamCrests.js) when provider logo is missing
   */
  function resolveOfficialClubCrestUrl({ teamId = null, teamName = '', logoUrl = '', competition = '' } = {}) {
    const primary = validateOfficialClubCrestClient({ teamId, teamName, logoUrl });
    if (primary.valid) return primary.url;

    const reg = root.TeamCrestRegistry || root.TeamIdentityService;
    if (reg && typeof reg.resolveTeamIdentity === 'function' && teamName) {
      try {
        const identity = reg.resolveTeamIdentity(teamName, { teamId, competition });
        if (identity && identity.crestUrl && !identity.isNeutralPlaceholder && !/^data:image\/svg\+xml/i.test(identity.crestUrl)) {
          const secondary = validateOfficialClubCrestClient({ teamId: identity.teamId || teamId, teamName, logoUrl: identity.crestUrl });
          if (secondary.valid) return secondary.url;
        }
      } catch (e) {}
    }
    return '';
  }

  /**
   * Preloads and caches verified official club crests as transparent inline PNG/SVG data URIs
   * so standalone SVG previews, downloaded .svg files, and Canvas/Sharp PNG exports render
   * authentic club crests reliably without browser CORS blocking.
   */
  async function preloadOfficialCrests(selections = [], options = {}) {
    const resultMap = {};
    const list = Array.isArray(selections) ? selections : [];
    const fetchFn = options.fetchFn || (typeof fetch === 'function' ? fetch : null);
    const useServerProxy = options.useServerProxy !== false && typeof window !== 'undefined';

    const tasks = new Map(); // lookupKey -> { teamId, teamName, url }
    for (const s of list) {
      if (!s) continue;
      const hUrl = resolveOfficialClubCrestUrl({ teamId: s.homeTeamId, teamName: s.homeTeam, logoUrl: s.homeLogo, competition: s.competitionName });
      const aUrl = resolveOfficialClubCrestUrl({ teamId: s.awayTeamId, teamName: s.awayTeam, logoUrl: s.awayLogo, competition: s.competitionName });
      // Guard: never allow two different opposing teams in the same fixture to share an identical crest URL
      const sameUrlCrossClub = hUrl && aUrl && hUrl === aUrl && String(s.homeTeam || '').toLowerCase() !== String(s.awayTeam || '').toLowerCase();
      if (hUrl && !sameUrlCrossClub) {
        const k = makeCrestLookupKey(s.homeTeamId, s.homeTeam);
        if (!tasks.has(k)) tasks.set(k, { teamId: s.homeTeamId, teamName: s.homeTeam, url: hUrl });
      }
      if (aUrl && !sameUrlCrossClub) {
        const k = makeCrestLookupKey(s.awayTeamId, s.awayTeam);
        if (!tasks.has(k)) tasks.set(k, { teamId: s.awayTeamId, teamName: s.awayTeam, url: aUrl });
      }
    }

    if (!fetchFn || tasks.size === 0) return resultMap;

    const toDataUriFromResponse = async (res) => {
      const ct = (res.headers.get('content-type') || 'image/png').split(';')[0].trim();
      if (!ct.startsWith('image/')) return null;
      if (typeof Buffer !== 'undefined' && typeof res.arrayBuffer === 'function') {
        const ab = await res.arrayBuffer();
        if (!ab || ab.byteLength === 0 || ab.byteLength > 512 * 1024) return null;
        return `data:${ct};base64,${Buffer.from(ab).toString('base64')}`;
      }
      if (typeof res.blob === 'function' && typeof FileReader !== 'undefined') {
        const blob = await res.blob();
        if (!blob || blob.size === 0 || blob.size > 512 * 1024) return null;
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });
      }
      return null;
    };

    await Promise.allSettled(Array.from(tasks.entries()).map(async ([lookupKey, meta]) => {
      if (/^data:image\//i.test(meta.url)) {
        resultMap[lookupKey] = meta.url;
        return;
      }
      if (officialCrestDataUriCache.has(meta.url)) {
        const cached = officialCrestDataUriCache.get(meta.url);
        if (cached) resultMap[lookupKey] = cached;
        return;
      }

      let resolvedUri = null;
      for (let attempt = 0; attempt < 2 && !resolvedUri; attempt++) {
        try {
          const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
          const res = await fetchFn(meta.url, { mode: 'cors', signal: controller ? controller.signal : undefined });
          if (timer) clearTimeout(timer);
          if (res && res.ok) {
            resolvedUri = await toDataUriFromResponse(res);
          } else if (res && res.status === 404) {
            break; // Genuine 404 — no need to retry
          }
        } catch (e) {}
      }

      // Fallback through authenticated admin crest proxy when direct browser CORS is unavailable
      if (!resolvedUri && useServerProxy) {
        try {
          const q = new URLSearchParams({ mode: 'crest', url: meta.url, teamName: meta.teamName || '' });
          if (meta.teamId) q.set('teamId', String(meta.teamId));
          const pRes = await fetchFn(`/api/admin/media-studio?${q.toString()}`, { headers: getAdminHeaders() });
          if (pRes && pRes.ok) {
            const pJson = await pRes.json();
            if (pJson && pJson.success && pJson.dataUri) {
              resolvedUri = pJson.dataUri;
            }
          }
        } catch (e) {}
      }

      if (resolvedUri) {
        officialCrestDataUriCache.set(meta.url, resolvedUri);
        resultMap[lookupKey] = resolvedUri;
      }
    }));

    return resultMap;
  }

  // ==========================================================================
  // 3. PURE VECTOR SVG BROADCAST GRAPHIC RENDERER (3-DAY, 2-DAY, TIMED & ALL)
  // ==========================================================================

  /**
   * Renders an official transparent club crest matched strictly to its team ID,
   * preserving original aspect ratio via preserveAspectRatio="xMidYMid meet".
   * Falls back to a clean neutral geometric shield (NEVER team initials, flags, or wrong crests)
   * only when no verified official crest exists.
   */
  function renderOfficialClubCrestSvg(cx, cy, size, { teamId = null, teamName = '', logoUrl = '', inlineCrestMap = {}, blockedDuplicate = false } = {}) {
    const r = Math.round(size / 2);
    const x = Math.round(cx - r);
    const y = Math.round(cy - r);

    let crestHref = '';
    if (!blockedDuplicate) {
      const lookupKey = makeCrestLookupKey(teamId, teamName);
      const fromMap = inlineCrestMap && (inlineCrestMap[lookupKey] || inlineCrestMap[String(logoUrl || '')]);
      if (fromMap && /^data:image\//i.test(fromMap)) {
        crestHref = fromMap;
      } else {
        const verifiedUrl = resolveOfficialClubCrestUrl({ teamId, teamName, logoUrl });
        if (verifiedUrl && officialCrestDataUriCache.has(verifiedUrl) && officialCrestDataUriCache.get(verifiedUrl)) {
          crestHref = officialCrestDataUriCache.get(verifiedUrl);
        } else if (verifiedUrl && /^data:image\//i.test(verifiedUrl)) {
          crestHref = verifiedUrl;
        }
      }
    }

    if (crestHref) {
      const pad = 2;
      const imgSize = Math.max(16, size - pad * 2);
      const imgX = Math.round(cx - imgSize / 2);
      const imgY = Math.round(cy - imgSize / 2);
      return `
        <g data-crest-status="official" data-team="${escXml(teamName)}">
          <circle cx="${cx}" cy="${cy}" r="${r + 1}" fill="rgba(255,255,255,0.06)" stroke="rgba(148,163,184,0.28)" stroke-width="1" />
          <image x="${imgX}" y="${imgY}" width="${imgSize}" height="${imgSize}" href="${escXml(crestHref)}" preserveAspectRatio="xMidYMid meet" />
        </g>
      `;
    }

    // Neutral fallback shield when no verified official club crest is available (NO fake initials!)
    const sx = cx - 12;
    const sy = cy - 13;
    return `
      <g data-crest-status="neutral-fallback" data-team="${escXml(teamName)}">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(30,41,59,0.85)" stroke="rgba(148,163,184,0.40)" stroke-width="1.2" />
        <path d="M ${sx + 12} ${sy + 3} L ${sx + 20} ${sy + 6} L ${sx + 20} ${sy + 14} C ${sx + 20} ${sy + 19} ${sx + 16} ${sy + 22.5} ${sx + 12} ${sy + 24} C ${sx + 8} ${sy + 22.5} ${sx + 4} ${sy + 19} ${sx + 4} ${sy + 14} L ${sx + 4} ${sy + 6} Z" fill="#1e293b" stroke="#64748b" stroke-width="1.4" />
        <circle cx="${cx}" cy="${cy - 1}" r="3.2" fill="none" stroke="#94a3b8" stroke-width="1.3" />
      </g>
    `;
  }

  function renderBrandHeaderSvg(W, theme, { headline, subtitle, timezoneShort, provenanceBadge, pageIndex, totalPages, showCompetitionBranding, competitionHeadline }) {
    const isWide = W >= 1600;
    const padX = isWide ? 64 : 44;
    const badgeY = 36;
    const pageTag = totalPages > 1 ? `PAGE ${pageIndex + 1} / ${totalPages}` : 'VERIFIED DATA';

    return `
      <!-- Top Official Three-Colour Brand Accent Strip (Royal Green / Royal Blue / Royal Red) -->
      <rect x="0" y="0" width="${W}" height="6" fill="url(#dpOfficialTriBar)" />

      <!-- Master DeepPredictBet Brand Header Lockup (Compact Tri-Colour Emblem + Approved 3D Master Logo) -->
      ${(() => {
        const brand = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
        if (brand && typeof brand.renderHeaderBrandLockupSvg === 'function') {
          return brand.renderHeaderBrandLockupSvg(padX, badgeY, {
            emblemSize: 46,
            subtitle: 'MATCH & MARKET INTELLIGENCE STUDIO',
            subtitleColor: '#cbd5e1',
            uniqueId: 'msHdr'
          });
        }
        return `
          <g transform="translate(${padX}, ${badgeY})" data-brand-standard="deeppredictbet-master-v1" data-brand-placement="header-lockup">
            <circle cx="23" cy="23" r="21.5" fill="#070f23" stroke="url(#dpOfficialTriBar)" stroke-width="2.8" />
            <text x="22.5" y="28.5" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="16" letter-spacing="-0.4"><tspan fill="${OFFICIAL_BRAND_COLORS.DEEP}">D</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.PREDICT}">P</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.BET}">B</tspan></text>
            <rect x="11" y="33.5" width="8" height="2.6" rx="1.3" fill="${OFFICIAL_BRAND_COLORS.DEEP}" />
            <rect x="19.5" y="33.5" width="8" height="2.6" rx="1.3" fill="${OFFICIAL_BRAND_COLORS.PREDICT}" />
            <rect x="28" y="33.5" width="8" height="2.6" rx="1.3" fill="${OFFICIAL_BRAND_COLORS.BET}" />
            <text x="58" y="24" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="25" letter-spacing="0.8"><tspan fill="${OFFICIAL_BRAND_COLORS.DEEP}">DEEP</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.PREDICT}">PREDICT</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.BET}">BET</tspan></text>
            <text x="58" y="42" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="11.5" letter-spacing="1.9">MATCH &amp; MARKET INTELLIGENCE STUDIO</text>
          </g>
        `;
      })()}

      <!-- Right Status Pills (Timezone + Provenance) -->
      <g>
        <rect x="${W - padX - 180}" y="${badgeY + 6}" width="180" height="34" rx="17" fill="rgba(16,185,129,0.16)" stroke="${theme.primaryBright}" stroke-width="1.2" />
        <text x="${W - padX - 90}" y="${badgeY + 28}" text-anchor="middle" fill="${theme.primaryBright}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="13" letter-spacing="0.8">${escXml(timezoneShort)}</text>

        <rect x="${W - padX - 380}" y="${badgeY + 6}" width="188" height="34" rx="17" fill="rgba(59,130,246,0.16)" stroke="#60a5fa" stroke-width="1.2" />
        <text x="${W - padX - 286}" y="${badgeY + 28}" text-anchor="middle" fill="#93c5fd" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="12" letter-spacing="0.6">${escXml(provenanceBadge)}</text>
      </g>

      <!-- Headline Banner -->
      <rect x="${padX}" y="102" width="${W - padX * 2}" height="104" rx="18" fill="url(#dpHeaderBox)" stroke="${theme.primary}" stroke-opacity="0.45" stroke-width="1.6" />
      <rect x="${padX}" y="102" width="8" height="104" rx="4" fill="url(#dpOfficialTriBarVert)" />

      <text x="${padX + 28}" y="147" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="${isWide ? 38 : 33}" letter-spacing="0.8">${escXml(truncate(headline || 'THREE-DAY FOOTBALL SELECTIONS', isWide ? 48 : 36))}</text>
      <text x="${padX + 28}" y="180" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="15.5" letter-spacing="1.2">${escXml(truncate(subtitle || 'VERIFIED FOOTBALL DATA & MARKET INTELLIGENCE', isWide ? 74 : 58))}</text>

      <!-- Right Competition / Verified Data Pill inside Banner -->
      <rect x="${W - padX - 208}" y="134" width="184" height="40" rx="10" fill="rgba(2,6,23,0.75)" stroke="${theme.primaryBright}" stroke-opacity="0.5" stroke-width="1.2" />
      <text x="${W - padX - 116}" y="159" text-anchor="middle" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="13" letter-spacing="1">${escXml(showCompetitionBranding && competitionHeadline ? truncate(competitionHeadline, 18) : pageTag)}</text>
    `;
  }

  function renderBrandFooterSvg(W, H, theme, { pageIndex, totalPages }) {
    const isWide = W >= 1600;
    const padX = isWide ? 64 : 44;
    const footerY = H - 90;
    const brand = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    const footerLeftLockup = brand && typeof brand.renderFooterBrandLockupSvg === 'function'
      ? brand.renderFooterBrandLockupSvg(padX + 18, footerY + 17, {
          emblemSize: 26,
          fontSize: 18.5,
          suffix: '.COM',
          suffixFill: '#e2e8f0',
          uniqueId: `msFtr_${pageIndex || 0}`
        })
      : `<text x="${padX + 22}" y="${footerY + 39}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="18.5" letter-spacing="0.9"><tspan fill="${OFFICIAL_BRAND_COLORS.DEEP}">DEEP</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.PREDICT}">PREDICT</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.BET}">BET</tspan><tspan fill="#e2e8f0">.COM</tspan></text>`;
    const handleTspans = brand && typeof brand.renderBrandedHandleTspans === 'function'
      ? brand.renderBrandedHandleTspans('TELEGRAM • X • IG • FB • ', '', '#e2e8f0')
      : `<tspan fill="#e2e8f0">TELEGRAM • X • IG • FB • @</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.DEEP}">DEEP</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.PREDICT}">PREDICT</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.BET}">BET</tspan>`;

    return `
      <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="footer-bar">
        <line x1="${padX}" y1="${footerY}" x2="${W - padX}" y2="${footerY}" stroke="rgba(148,163,184,0.22)" stroke-width="1.5" />
        <rect x="${padX}" y="${footerY + 12}" width="${W - padX * 2}" height="58" rx="14" fill="rgba(6,13,28,0.92)" stroke="rgba(56,189,248,0.24)" stroke-width="1.2" />

        ${footerLeftLockup}
        <text x="${padX + 20}" y="${footerY + 60}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="600" font-size="11.5">18+ | Gamble Responsibly • Statistical analysis &amp; verified schedules only — no outcomes guaranteed.</text>

        <text x="${W - padX - 22}" y="${footerY + 40}" text-anchor="end" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="13">${handleTspans}</text>
        <text x="${W - padX - 22}" y="${footerY + 58}" text-anchor="end" fill="#64748b" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="11">${totalPages > 1 ? `SLIDE ${pageIndex + 1} OF ${totalPages} • ` : ''}VERIFIED PROVIDER DATA</text>
      </g>
    `;
  }

  /**
   * Renders a Matchday Section Block (shared by Three-Day, Two-Day & Multi-Day templates)
   * with official club crests, verified markets, verified odds & independent daily combined odds.
   */
  function renderTwoDaySectionBlock(W, startY, theme, {
    title,
    dateIso,
    accentHex,
    items,
    showOdds,
    showProbability,
    showTotalOdds,
    emptyMessage,
    inlineCrestMap = {}
  }) {
    const isWide = W >= 1600;
    const padX = isWide ? 64 : 44;
    const boxW = W - padX * 2;
    const headerH = 46;
    const rowH = 68;
    const footerH = (showOdds && showTotalOdds) ? 48 : 12;
    const bodyRowsH = items.length > 0 ? items.length * rowH : 68;
    const blockH = headerH + bodyRowsH + footerH + 10;

    let svg = `
      <!-- Day Block Container -->
      <g data-date-section="true" data-date-iso="${escXml(dateIso || '')}">
      <rect x="${padX}" y="${startY}" width="${boxW}" height="${blockH}" rx="18" fill="rgba(10,18,36,0.92)" stroke="${accentHex}" stroke-opacity="0.48" stroke-width="1.6" />
      <!-- Day Header Strip -->
      <path d="M ${padX + 18} ${startY} L ${padX + boxW - 18} ${startY} Q ${padX + boxW} ${startY} ${padX + boxW} ${startY + 18} L ${padX + boxW} ${startY + headerH} L ${padX} ${startY + headerH} L ${padX} ${startY + 18} Q ${padX} ${startY} ${padX + 18} ${startY} Z" fill="${accentHex}" fill-opacity="0.22" />
      <rect x="${padX}" y="${startY + headerH - 2}" width="${boxW}" height="2" fill="${accentHex}" fill-opacity="0.55" />

      <text x="${padX + 24}" y="${startY + 31}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="${isWide ? 19.5 : 18}" letter-spacing="0.9" data-date-heading="true">${escXml(truncate(title, isWide ? 66 : 48))}</text>
      <rect x="${padX + boxW - 245}" y="${startY + 9}" width="225" height="28" rx="14" fill="rgba(2,6,23,0.78)" stroke="${accentHex}" stroke-width="1.1" />
      <text x="${padX + boxW - 132}" y="${startY + 28}" text-anchor="middle" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="13">${escXml(formatPrettyDate(dateIso))}</text>
    `;

    let curY = startY + headerH + 6;
    if (items.length === 0) {
      svg += `
        <rect x="${padX + 16}" y="${curY + 8}" width="${boxW - 32}" height="48" rx="12" fill="rgba(15,23,42,0.72)" stroke="rgba(148,163,184,0.22)" stroke-dasharray="6,4" />
        <text x="${W / 2}" y="${curY + 37}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="14" letter-spacing="0.5">${escXml(emptyMessage || 'NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.')}</text>
      `;
      curY += 68;
    } else {
      items.forEach((item, idx) => {
        const bg = idx % 2 === 0 ? 'rgba(17,29,56,0.88)' : 'rgba(13,23,45,0.88)';
        const cCode = COUNTRY_FLAGS[item.country] || (String(item.country || 'INT').slice(0, 3).toUpperCase());
        const cCol = COUNTRY_ACCENT_COLORS[cCode] || '#3b82f6';
        const leagueCode = compAbbrev(item.competitionName);

        const rightEdge = padX + boxW - 16;
        const oddsBoxW = showOdds ? 102 : 0;
        const tipBoxW = isWide ? 280 : 182;
        const oddsX = rightEdge - oddsBoxW;
        const tipX = oddsX - (showOdds ? 10 : 0) - tipBoxW;

        const koTime = item.timeLabel || '';
        const fixLeft = padX + 126;
        const fixRight = tipX - 10;
        const teamCenterX = fixLeft + ((fixRight - fixLeft) / 2);
        const homeBadgeX = fixLeft + 20;
        const awayBadgeX = fixRight - 20;
        const maxTeamChars = isWide ? 24 : 13;

        // Cross-team duplicate crest guard
        const hUrlNorm = resolveOfficialClubCrestUrl({ teamId: item.homeTeamId, teamName: item.homeTeam, logoUrl: item.homeLogo, competition: item.competitionName });
        const aUrlNorm = resolveOfficialClubCrestUrl({ teamId: item.awayTeamId, teamName: item.awayTeam, logoUrl: item.awayLogo, competition: item.competitionName });
        const dupCrestBlocked = Boolean(hUrlNorm && aUrlNorm && hUrlNorm === aUrlNorm && String(item.homeTeam || '').toLowerCase() !== String(item.awayTeam || '').toLowerCase());

        svg += `
          <g>
            <rect x="${padX + 14}" y="${curY + 3}" width="${boxW - 28}" height="${rowH - 6}" rx="12" fill="${bg}" stroke="rgba(148,163,184,0.16)" stroke-width="1" />

            <!-- Country & League Tag + Kickoff Time -->
            <rect x="${padX + 24}" y="${curY + 13}" width="42" height="22" rx="6" fill="${cCol}" fill-opacity="0.24" stroke="${cCol}" stroke-width="1" />
            <text x="${padX + 45}" y="${curY + 28}" text-anchor="middle" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="11">${escXml(cCode)}</text>
            <text x="${padX + 72}" y="${curY + 28}" fill="#93c5fd" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="12">${escXml(leagueCode)}</text>
            <text x="${padX + 24}" y="${curY + 51}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="12">${escXml(koTime || truncate(item.competitionName, 14))}</text>

            <!-- Home Team + Official Club Crest vs Away Team + Official Club Crest -->
            ${renderOfficialClubCrestSvg(homeBadgeX, curY + 34, 34, { teamId: item.homeTeamId, teamName: item.homeTeam, logoUrl: item.homeLogo, inlineCrestMap, blockedDuplicate: dupCrestBlocked })}
            <text x="${teamCenterX - 20}" y="${curY + 39}" text-anchor="end" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="${isWide ? 18 : 14.5}">${escXml(truncate(item.homeTeam, maxTeamChars))}</text>
            <rect x="${teamCenterX - 15}" y="${curY + 22}" width="30" height="24" rx="7" fill="rgba(59,130,246,0.18)" />
            <text x="${teamCenterX}" y="${curY + 38}" text-anchor="middle" fill="#60a5fa" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="11">VS</text>
            <text x="${teamCenterX + 20}" y="${curY + 39}" text-anchor="start" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="${isWide ? 18 : 14.5}">${escXml(truncate(item.awayTeam, maxTeamChars))}</text>
            ${renderOfficialClubCrestSvg(awayBadgeX, curY + 34, 34, { teamId: item.awayTeamId, teamName: item.awayTeam, logoUrl: item.awayLogo, inlineCrestMap, blockedDuplicate: dupCrestBlocked })}

            <!-- Selected Market Pill -->
            <rect x="${tipX}" y="${curY + 13}" width="${tipBoxW}" height="42" rx="10" fill="rgba(16,185,129,0.16)" stroke="${theme.primaryBright}" stroke-opacity="0.7" stroke-width="1.2" />
            <text x="${tipX + tipBoxW / 2}" y="${curY + (showProbability && item.probability ? 32 : 39)}" text-anchor="middle" fill="#ecfdf5" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="14">${escXml(truncate(item.marketShortLabel || item.marketLabel || 'Scheduled', isWide ? 24 : 18))}</text>
            ${showProbability && item.probability ? `<text x="${tipX + tipBoxW / 2}" y="${curY + 48}" text-anchor="middle" fill="#6ee7b7" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="11">${Number(item.probability).toFixed(0)}% Model Prob</text>` : ''}

            ${showOdds ? `
              <!-- Verified Odds Pill -->
              <rect x="${oddsX}" y="${curY + 13}" width="${oddsBoxW}" height="42" rx="10" fill="${validOdds(item.odds) ? 'rgba(245,158,11,0.18)' : 'rgba(100,116,139,0.18)'}" stroke="${validOdds(item.odds) ? '#fbbf24' : '#64748b'}" stroke-width="1.2" />
              <text x="${oddsX + oddsBoxW / 2}" y="${curY + 40}" text-anchor="middle" fill="${validOdds(item.odds) ? '#fde68a' : '#94a3b8'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="17">${validOdds(item.odds) ? `@ ${Number(item.odds).toFixed(2)}` : 'N/A'}</text>
            ` : ''}
          </g>
        `;
        curY += rowH;
      });
    }

    // Per-Day Combined Odds Strip (STRICTLY independent per day!)
    if (showOdds && showTotalOdds) {
      const calc = computeDailyCombinedOddsClient(items);
      const totalLabel = calc.allHaveOdds && calc.totalOdds
        ? `COMBINED DAILY ODDS (${calc.count} PICKS):  @ ${calc.totalOdds.toFixed(2)}`
        : (items.length === 0 ? 'COMBINED DAILY ODDS: —' : 'COMBINED DAILY ODDS: OMITTED (UNAVAILABLE ODDS ON 1+ SELECTION)');

      svg += `
        <rect x="${padX + 14}" y="${curY + 6}" width="${boxW - 28}" height="36" rx="10" fill="${calc.allHaveOdds ? 'rgba(245,158,11,0.16)' : 'rgba(30,41,59,0.75)'}" stroke="${calc.allHaveOdds ? '#f59e0b' : 'rgba(148,163,184,0.25)'}" stroke-width="1.2" />
        <text x="${padX + 30}" y="${curY + 29}" fill="${calc.allHaveOdds ? '#fde68a' : '#94a3b8'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="14" letter-spacing="0.8">${escXml(totalLabel)}</text>
        ${calc.allHaveOdds && calc.formula ? `<text x="${padX + boxW - 30}" y="${curY + 29}" text-anchor="end" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="12">${escXml(truncate(calc.formula, 44))}</text>` : ''}
      `;
    }

    svg += `</g>`;
    return { svg, height: blockH };
  }

  /**
   * Renders a Weekend-Reference Prominent Matchday Date Heading Bar for table-based templates
   * (Timed Selections, Upcoming Fixtures Without Predictions, Live Match Updates).
   */
  function renderMatchdayDateBarSvg(W, startY, {
    title,
    dateBadgeText,
    accentHex = '#10b981',
    dateIso = ''
  }) {
    const isWide = W >= 1600;
    const padX = isWide ? 64 : 44;
    const boxW = W - padX * 2;
    const barH = 44;
    const pillW = Math.min(300, Math.max(215, String(dateBadgeText || '').length * 8.6 + 28));
    const titleStr = String(title || '');
    const titleFontSize = isWide ? 18.5 : (titleStr.length > 46 ? 14.5 : 16.5);
    return {
      height: barH,
      svg: `
        <g data-date-section="true" data-date-iso="${escXml(dateIso || '')}">
          <rect x="${padX}" y="${startY}" width="${boxW}" height="${barH}" rx="12" fill="${accentHex}" fill-opacity="0.20" stroke="${accentHex}" stroke-opacity="0.58" stroke-width="1.4" />
          <rect x="${padX}" y="${startY}" width="6" height="${barH}" rx="3" fill="${accentHex}" />
          <text x="${padX + 20}" y="${startY + 28}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="${titleFontSize}" letter-spacing="0.6" data-date-heading="true">${escXml(truncate(titleStr, isWide ? 78 : 62))}</text>
          <rect x="${padX + boxW - pillW - 14}" y="${startY + 8}" width="${pillW}" height="28" rx="14" fill="rgba(2,6,23,0.82)" stroke="${accentHex}" stroke-width="1.1" />
          <text x="${padX + boxW - (pillW / 2) - 14}" y="${startY + 27}" text-anchor="middle" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="12">${escXml(dateBadgeText)}</text>
        </g>
      `
    };
  }

  /**
   * Renders Graphic Template B — TIMED FOOTBALL SELECTIONS, UPCOMING FIXTURES ONLY & LIVE MATCH UPDATES
   * with prominent universal matchday date header bar + full formatted date & kickoff/live status in every row.
   */
  function renderTimedTableSvg(W, startY, theme, {
    items,
    templateId,
    timezoneShort,
    showOdds,
    showProbability,
    showTotalOdds,
    inlineCrestMap = {},
    anchorTodayIso = ''
  }) {
    const isWide = W >= 1600;
    const padX = isWide ? 64 : 44;
    const boxW = W - padX * 2;
    const isFixturesOnly = templateId === 'upcoming_fixtures_only';
    const isLive = templateId === 'live_match_updates';

    // Prominent Dynamic Date Heading Bar matching Weekend Football Selections reference
    const itemDates = Array.from(new Set(items.map(i => i.dateIso).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))))).sort();
    const effectiveDates = itemDates.length > 0 ? itemDates : (anchorTodayIso ? [anchorTodayIso] : []);
    const dateSpanLabel = formatDateSpanPretty(effectiveDates) || formatPrettyDate(anchorTodayIso);
    const barAccent = isLive ? '#ef4444' : (isFixturesOnly ? '#2563eb' : '#10b981');
    const barTitle = isLive
      ? `LIVE MATCHDAY — ${dateSpanLabel}`
      : (isFixturesOnly
        ? `UPCOMING FIXTURES — ${dateSpanLabel}`
        : (effectiveDates.length > 1 ? `TIMED MATCHDAYS — ${dateSpanLabel}` : `MATCHDAY — ${dateSpanLabel}`));
    const barBadge = effectiveDates.length === 1
      ? formatPrettyDate(effectiveDates[0])
      : `${effectiveDates.length} MATCHDAYS · ${timezoneShort}`;

    const dateBar = renderMatchdayDateBarSvg(W, startY, {
      title: barTitle,
      dateBadgeText: barBadge,
      accentHex: barAccent,
      dateIso: effectiveDates[0] || anchorTodayIso || ''
    });

    const tableTopY = startY + dateBar.height + 10;

    // Column layout (generous Kickoff/Date & Live Status width so full DD MMM YYYY fits crisply)
    const colTimeW = isLive ? (isWide ? 174 : 138) : (isWide ? 162 : 126);
    const colCompW = isWide ? 240 : 166;
    const colOddsW = (!isFixturesOnly && !isLive && showOdds) ? (isWide ? 132 : 104) : 0;
    const colTipW = isFixturesOnly ? 0 : (isLive ? (isWide ? 210 : 162) : (isWide ? 306 : 208));
    const colFixW = boxW - colTimeW - colCompW - colTipW - colOddsW;

    const xTime = padX;
    const xComp = xTime + colTimeW;
    const xFix = xComp + colCompW;
    const xTip = xFix + colFixW;
    const xOdds = xTip + colTipW;

    const headerH = 44;
    const rowH = 72;

    let svg = dateBar.svg + `
      <!-- Table Column Header Bar -->
      <rect x="${padX}" y="${tableTopY}" width="${boxW}" height="${headerH}" rx="12" fill="${theme.primary}" fill-opacity="0.22" stroke="${theme.primary}" stroke-opacity="0.55" stroke-width="1.4" />
      <text x="${xTime + 16}" y="${tableTopY + 28}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="12.5" letter-spacing="0.9">${isLive ? 'STATUS / DATE' : 'DATE &amp; KICKOFF'}</text>
      <text x="${xComp + 14}" y="${tableTopY + 28}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="12.5" letter-spacing="0.9">COMPETITION</text>
      <text x="${xFix + colFixW / 2}" y="${tableTopY + 28}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="12.5" letter-spacing="0.9">MATCH FIXTURE (HOME vs AWAY)</text>
      ${!isFixturesOnly ? `<text x="${xTip + colTipW / 2}" y="${tableTopY + 28}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="12.5" letter-spacing="0.9">${isLive ? 'LIVE SCORE' : 'RECOMMENDED TIP'}</text>` : ''}
      ${colOddsW > 0 ? `<text x="${xOdds + colOddsW / 2}" y="${tableTopY + 28}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="12.5" letter-spacing="0.9">ODDS</text>` : ''}
    `;

    let curY = tableTopY + headerH + 10;

    if (items.length === 0) {
      svg += `
        <rect x="${padX}" y="${curY + 12}" width="${boxW}" height="120" rx="16" fill="rgba(15,23,42,0.85)" stroke="rgba(148,163,184,0.28)" stroke-dasharray="8,5" />
        <text x="${W / 2}" y="${curY + 64}" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="20">No Verified Football Fixtures Selected</text>
        <text x="${W / 2}" y="${curY + 94}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="600" font-size="14">Choose verified upcoming matches from the Media Studio builder to generate this broadcast graphic.</text>
      `;
      return { svg, endY: curY + 145 };
    }

    items.forEach((item, idx) => {
      const bg = idx % 2 === 0 ? 'rgba(14,24,48,0.92)' : 'rgba(10,18,36,0.92)';
      const cCode = COUNTRY_FLAGS[item.country] || (String(item.country || 'INT').slice(0, 3).toUpperCase());
      const cCol = COUNTRY_ACCENT_COLORS[cCode] || theme.primary;
      const fixCenterX = xFix + colFixW / 2;
      const maxChars = isWide ? 22 : (isFixturesOnly ? 19 : 13);
      const rowCompactDate = formatCompactDate(item.dateIso || anchorTodayIso);
      const liveBadgeText = isLive ? formatLiveStatusBadge(item) : '';

      svg += `
        <g data-fixture-date="${escXml(item.dateIso || '')}">
          <rect x="${padX}" y="${curY}" width="${boxW}" height="${rowH - 6}" rx="12" fill="${bg}" stroke="rgba(148,163,184,0.18)" stroke-width="1" />
          <rect x="${padX}" y="${curY}" width="5" height="${rowH - 6}" rx="3" fill="${isLive ? '#ef4444' : theme.primary}" />

          <!-- Kickoff Time + Actual Fixture Date / Live Status + Actual Match Date -->
          <rect x="${xTime + 12}" y="${curY + 11}" width="${colTimeW - 20}" height="44" rx="9" fill="${isLive ? 'rgba(239,68,68,0.20)' : 'rgba(59,130,246,0.16)'}" stroke="${isLive ? '#ef4444' : '#3b82f6'}" stroke-opacity="0.55" stroke-width="1" />
          <text x="${xTime + colTimeW / 2 + 2}" y="${curY + 31}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="${isLive ? 13.5 : 15.5}">${escXml(isLive ? truncate(liveBadgeText, 14) : (item.timeLabel || 'TBD'))}</text>
          <text x="${xTime + colTimeW / 2 + 2}" y="${curY + 47}" text-anchor="middle" fill="${isLive ? '#fca5a5' : '#93c5fd'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="10">${escXml(rowCompactDate)}</text>

          <!-- Competition -->
          <rect x="${xComp + 10}" y="${curY + 12}" width="38" height="20" rx="5" fill="${cCol}" fill-opacity="0.25" stroke="${cCol}" stroke-width="1" />
          <text x="${xComp + 29}" y="${curY + 26}" text-anchor="middle" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="10">${escXml(cCode)}</text>
          <text x="${xComp + 54}" y="${curY + 26}" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="13">${escXml(truncate(item.competitionName, isWide ? 20 : 12))}</text>
          <text x="${xComp + 10}" y="${curY + 50}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="11">${escXml(truncate(item.country || 'International', 18))}</text>

          <!-- Home vs Away Teams + Official Club Crests -->
          ${renderOfficialClubCrestSvg(xFix + 22, curY + 33, 34, { teamId: item.homeTeamId, teamName: item.homeTeam, logoUrl: item.homeLogo, inlineCrestMap })}
          <text x="${fixCenterX - 20}" y="${curY + 38}" text-anchor="end" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="${isWide ? 18 : 15}">${escXml(truncate(item.homeTeam, maxChars))}</text>
          <rect x="${fixCenterX - 15}" y="${curY + 21}" width="30" height="24" rx="7" fill="rgba(255,255,255,0.08)" />
          <text x="${fixCenterX}" y="${curY + 37}" text-anchor="middle" fill="${theme.primaryBright}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="11">VS</text>
          <text x="${fixCenterX + 20}" y="${curY + 38}" text-anchor="start" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="${isWide ? 18 : 15}">${escXml(truncate(item.awayTeam, maxChars))}</text>
          ${renderOfficialClubCrestSvg(xFix + colFixW - 22, curY + 33, 34, { teamId: item.awayTeamId, teamName: item.awayTeam, logoUrl: item.awayLogo, inlineCrestMap })}

          ${!isFixturesOnly ? (isLive ? `
            <!-- Live Score Pill -->
            <rect x="${xTip + 12}" y="${curY + 12}" width="${colTipW - 24}" height="42" rx="10" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.4" />
            <text x="${xTip + colTipW / 2}" y="${curY + 40}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="22">${escXml(`${item.homeScore ?? 0}  -  ${item.awayScore ?? 0}`)}</text>
          ` : `
            <!-- Recommended Tip Pill -->
            <rect x="${xTip + 8}" y="${curY + 12}" width="${colTipW - 16}" height="42" rx="10" fill="rgba(16,185,129,0.16)" stroke="${theme.primaryBright}" stroke-opacity="0.72" stroke-width="1.2" />
            <text x="${xTip + colTipW / 2}" y="${curY + (showProbability && item.probability ? 31 : 38)}" text-anchor="middle" fill="#ecfdf5" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="14">${escXml(truncate(item.marketShortLabel || item.marketLabel || 'TBD', isWide ? 24 : 18))}</text>
            ${showProbability && item.probability ? `<text x="${xTip + colTipW / 2}" y="${curY + 47}" text-anchor="middle" fill="#6ee7b7" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="11">${Number(item.probability).toFixed(0)}% Model Prob</text>` : ''}
          `) : ''}

          ${colOddsW > 0 ? `
            <!-- Verified Odds -->
            <rect x="${xOdds + 6}" y="${curY + 12}" width="${colOddsW - 16}" height="42" rx="10" fill="${validOdds(item.odds) ? 'rgba(245,158,11,0.18)' : 'rgba(100,116,139,0.16)'}" stroke="${validOdds(item.odds) ? '#fbbf24' : '#64748b'}" stroke-width="1.2" />
            <text x="${xOdds + colOddsW / 2 - 2}" y="${curY + 39}" text-anchor="middle" fill="${validOdds(item.odds) ? '#fde68a' : '#94a3b8'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="16">${validOdds(item.odds) ? `@ ${Number(item.odds).toFixed(2)}` : 'N/A'}</text>
          ` : ''}
        </g>
      `;
      curY += rowH;
    });

    // Optional Single-Day Combined Odds bar ONLY if all displayed items are on the SAME date!
    if (!isFixturesOnly && !isLive && showOdds && showTotalOdds && items.length > 1) {
      const distinctDates = Array.from(new Set(items.map(i => i.dateIso).filter(Boolean)));
      if (distinctDates.length === 1) {
        const calc = computeDailyCombinedOddsClient(items);
        if (calc.allHaveOdds && calc.totalOdds) {
          svg += `
            <rect x="${padX}" y="${curY + 8}" width="${boxW}" height="44" rx="12" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" stroke-width="1.4" />
            <text x="${padX + 24}" y="${curY + 36}" fill="#fde68a" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="16" letter-spacing="0.8">COMBINED DAILY ODDS (${calc.count} PICKS):  @ ${calc.totalOdds.toFixed(2)}</text>
            <text x="${padX + boxW - 24}" y="${curY + 36}" text-anchor="end" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="700" font-size="13">${escXml(truncate(calc.formula, 48))}</text>
          `;
          curY += 60;
        }
      }
    }

    return { svg, endY: curY };
  }

  /**
   * Master Multi-Page Graphic Generator
   * Automatically splits large selection slates into numbered readable pages so text is NEVER crushed!
   */
  function getStandingsRenderer() {
    return root.StandingsGraphicsRenderer || (typeof globalThis !== 'undefined' ? globalThis.StandingsGraphicsRenderer : null);
  }

  function isStandingsGraphicTemplate(templateId) {
    const sr = getStandingsRenderer();
    return Boolean(sr && typeof sr.isStandingsTemplate === 'function' && sr.isStandingsTemplate(templateId));
  }

  function renderStudioGraphicPages(config = {}) {
    if (isStandingsGraphicTemplate(config.template)) {
      const sr = getStandingsRenderer();
      const pages = sr.renderStandingsGraphicPages({
        template: config.template,
        orientation: config.dimensions || config.orientation || '1080xAuto',
        themeOverride: config.themeId || 'auto',
        headline: config.headline || '',
        subtitle: config.subtitle !== undefined ? config.subtitle : '',
        seasonOverride: config.standingsSeason || config.seasonOverride || '',
        matchweekOverride: config.standingsMatchweek || config.matchweekOverride || '',
        date: config.baseDate || config.todayIso || '',
        standingsData: config.standingsData || studioState.standingsData || {},
        multiCompetitions: config.multiCompetitions || studioState.multiStandingsData || [],
        inlineCrestMap: config.inlineCrestMap || {},
        embedOnly: Boolean(config.embedOnly)
      });
      const tplDef = sr.STANDINGS_GRAPHIC_TEMPLATES[config.template];
      return {
        pages,
        theme: null,
        provenanceBadge: 'VERIFIED STANDINGS',
        totalPages: pages.length,
        templateDef: tplDef,
        dailyCombinedOdds: {}
      };
    }
    const templateDef = MEDIA_STUDIO_TEMPLATES.find(t => t.id === config.template) || MEDIA_STUDIO_TEMPLATES[0];
    const dimDef = EXPORT_DIMENSIONS.find(d => d.id === config.dimensions) || EXPORT_DIMENSIONS[0];
    const tz = resolveTz(config.timezone || 'WAT');
    const showOdds = config.showOdds !== false;
    const showProbability = Boolean(config.showProbability);
    const showTotalOdds = config.showTotalOdds !== false;
    const showCompetitionBranding = config.showCompetitionBranding !== false;
    const inlineCrestMap = (config.inlineCrestMap && typeof config.inlineCrestMap === 'object') ? config.inlineCrestMap : {};

    const rawSelections = Array.isArray(config.selections) ? config.selections : [];
    // Strictly derive calendar date & kickoff time from actual fixture kickoffAt in display timezone
    // (correctly crosses midnight boundaries and reflects rescheduled/postponed kickoff dates!).
    const selections = rawSelections.map(s => {
      const ko = formatKoClient(s.kickoffAt, tz.code);
      const resolvedDateIso = ko.dateIso || (s.dateIso && /^\d{4}-\d{2}-\d{2}$/.test(String(s.dateIso)) ? String(s.dateIso) : '');
      const resolvedTime = ko.timeLabel && ko.timeLabel !== 'TBD' ? ko.timeLabel : (s.timeLabel || 'TBD');
      return {
        ...s,
        dateIso: resolvedDateIso,
        dateLabel: resolvedDateIso ? formatPrettyDate(resolvedDateIso) : (ko.dateLabel || 'TBD'),
        timeLabel: resolvedTime,
        timezoneCode: tz.code
      };
    });

    const theme = resolveGraphicTheme(selections, config.themeId || 'auto');

    // Dynamic anchor dates calculated from configured display timezone (never hardcoded!)
    const anchorTodayIso = (config.baseDate && /^\d{4}-\d{2}-\d{2}$/.test(config.baseDate))
      ? config.baseDate
      : (config.todayIso && /^\d{4}-\d{2}-\d{2}$/.test(config.todayIso)
        ? config.todayIso
        : formatKoClient(new Date().toISOString(), tz.code).dateIso);
    const anchorTomorrowIso = config.tomorrowIso && !config.baseDate && /^\d{4}-\d{2}-\d{2}$/.test(config.tomorrowIso)
      ? config.tomorrowIso
      : shiftIsoDateClient(anchorTodayIso, 1);
    const anchorNextTomorrowIso = config.nextTomorrowIso && !config.baseDate && /^\d{4}-\d{2}-\d{2}$/.test(config.nextTomorrowIso)
      ? config.nextTomorrowIso
      : shiftIsoDateClient(anchorTodayIso, 2);

    // Explicit provenance badge — NEVER disguise manual picks as AI!
    const hasManual = selections.some(s => s.isManual || String(s.source || '').toUpperCase() === 'MANUAL');
    const hasTopTips = selections.some(s => String(s.source || '').toUpperCase() === 'TOP_TIPS_DP_V34');
    const hasAiScout = selections.some(s => String(s.source || '').toUpperCase() === 'AI_SCOUT');
    let provenanceBadge = 'VERIFIED FIXTURES';
    if (templateDef.id === 'upcoming_fixtures_only') provenanceBadge = 'OFFICIAL SCHEDULE';
    else if (templateDef.id === 'live_match_updates') provenanceBadge = 'LIVE SCOREBOARD';
    else if (hasManual && (hasTopTips || hasAiScout)) provenanceBadge = 'AI + MANUAL MIX';
    else if (hasManual) provenanceBadge = 'MANUAL SELECTION';
    else if (hasTopTips) provenanceBadge = 'TOP TIPS DP-V3.4';
    else if (hasAiScout) provenanceBadge = 'AI SCOUT MODEL';
    else if (selections.length > 0) provenanceBadge = 'BET GENERATOR';

    const uniqueComps = Array.from(new Set(selections.map(s => s.competitionName).filter(Boolean)));
    const uniqueCountries = Array.from(new Set(selections.map(s => s.country).filter(Boolean)));
    const competitionHeadline = uniqueComps.length === 1 ? uniqueComps[0].toUpperCase() : null;
    const dateHeadingCtx = { anchorTodayIso, anchorTomorrowIso, anchorNextTomorrowIso, uniqueComps, uniqueCountries };

    const W = dimDef.width;
    const pages = [];

    // ------------------------------------------------------------------------
    // LAYOUT A1: THREE-DAY FOOTBALL SELECTIONS (Today + Tomorrow + Next Tomorrow)
    // ------------------------------------------------------------------------
    if (templateDef.layout === 'three_day') {
      const day1Items = selections.filter(s => s.dateIso === anchorTodayIso);
      const day2Items = selections.filter(s => s.dateIso === anchorTomorrowIso);
      const day3Items = selections.filter(s => s.dateIso === anchorNextTomorrowIso);

      const maxPerSec = dimDef.maxThreeDayPerSection || 3;
      const totalPages = Math.max(
        1,
        Math.ceil(Math.max(1, day1Items.length) / maxPerSec),
        Math.ceil(Math.max(1, day2Items.length) / maxPerSec),
        Math.ceil(Math.max(1, day3Items.length) / maxPerSec)
      );

      for (let p = 0; p < totalPages; p++) {
        const d1Slice = day1Items.slice(p * maxPerSec, (p + 1) * maxPerSec);
        const d2Slice = day2Items.slice(p * maxPerSec, (p + 1) * maxPerSec);
        const d3Slice = day3Items.slice(p * maxPerSec, (p + 1) * maxPerSec);

        const block1 = renderTwoDaySectionBlock(W, 224, theme, {
          title: resolveGroupedDateHeading('three_day_selections', anchorTodayIso, dateHeadingCtx),
          dateIso: anchorTodayIso,
          accentHex: '#10b981',
          items: d1Slice,
          showOdds,
          showProbability,
          showTotalOdds,
          emptyMessage: 'NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.',
          inlineCrestMap
        });

        const block2Start = 224 + block1.height + 18;
        const block2 = renderTwoDaySectionBlock(W, block2Start, theme, {
          title: resolveGroupedDateHeading('three_day_selections', anchorTomorrowIso, dateHeadingCtx),
          dateIso: anchorTomorrowIso,
          accentHex: '#2563eb',
          items: d2Slice,
          showOdds,
          showProbability,
          showTotalOdds,
          emptyMessage: 'NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.',
          inlineCrestMap
        });

        const block3Start = block2Start + block2.height + 18;
        const block3 = renderTwoDaySectionBlock(W, block3Start, theme, {
          title: resolveGroupedDateHeading('three_day_selections', anchorNextTomorrowIso, dateHeadingCtx),
          dateIso: anchorNextTomorrowIso,
          accentHex: '#0ea5e9',
          items: d3Slice,
          showOdds,
          showProbability,
          showTotalOdds,
          emptyMessage: 'NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.',
          inlineCrestMap
        });

        const requiredH = block3Start + block3.height + 108;
        const H = dimDef.height ? Math.max(dimDef.height, requiredH) : requiredH;
        const svg = wrapSvgDocument(W, H, theme,
          renderBrandHeaderSvg(W, theme, {
            headline: config.headline || templateDef.defaultHeadline,
            subtitle: config.subtitle || templateDef.defaultSubtitle,
            timezoneShort: tz.shortLabel,
            provenanceBadge,
            pageIndex: p,
            totalPages,
            showCompetitionBranding,
            competitionHeadline
          })
          + block1.svg
          + block2.svg
          + block3.svg
          + renderBrandFooterSvg(W, H, theme, { pageIndex: p, totalPages })
        );

        pages.push({
          pageNumber: p + 1,
          totalPages,
          width: W,
          height: H,
          svg,
          dayDates: { todayIso: anchorTodayIso, tomorrowIso: anchorTomorrowIso, nextTomorrowIso: anchorNextTomorrowIso },
          dailyCombinedOdds: {
            today: computeDailyCombinedOddsClient(d1Slice),
            tomorrow: computeDailyCombinedOddsClient(d2Slice),
            nextTomorrow: computeDailyCombinedOddsClient(d3Slice)
          }
        });
      }
      return { pages, theme, provenanceBadge, totalPages };
    }

    // ------------------------------------------------------------------------
    // LAYOUT A2: TWO-DAY FOOTBALL SELECTIONS (Today + Tomorrow separated — Preserved 100%)
    // ------------------------------------------------------------------------
    if (templateDef.layout === 'two_day') {
      const todayIso = anchorTodayIso;
      const tomorrowIso = anchorTomorrowIso;

      const todayAll = selections.filter(s => s.dateIso === todayIso);
      const tomorrowAll = selections.filter(s => s.dateIso === tomorrowIso);
      // If user picked future fixtures outside exact today/tomorrow, group first 2 distinct dates transparently
      let day1Iso = todayIso;
      let day2Iso = tomorrowIso;
      let day1Items = todayAll;
      let day2Items = tomorrowAll;

      if (todayAll.length === 0 && tomorrowAll.length === 0 && selections.length > 0) {
        const sortedDates = Array.from(new Set(selections.map(s => s.dateIso).filter(Boolean))).sort();
        if (sortedDates[0]) {
          day1Iso = sortedDates[0];
          day1Items = selections.filter(s => s.dateIso === day1Iso);
        }
        if (sortedDates[1]) {
          day2Iso = sortedDates[1];
          day2Items = selections.filter(s => s.dateIso === day2Iso);
        }
      }

      const maxPerSec = dimDef.maxTwoDayPerSection;
      const totalPages = Math.max(
        1,
        Math.ceil(Math.max(1, day1Items.length) / maxPerSec),
        Math.ceil(Math.max(1, day2Items.length) / maxPerSec)
      );

      for (let p = 0; p < totalPages; p++) {
        const d1Slice = day1Items.slice(p * maxPerSec, (p + 1) * maxPerSec);
        const d2Slice = day2Items.slice(p * maxPerSec, (p + 1) * maxPerSec);

        const block1 = renderTwoDaySectionBlock(W, 232, theme, {
          title: resolveGroupedDateHeading('two_day_selections', day1Iso, dateHeadingCtx),
          dateIso: day1Iso,
          accentHex: '#10b981',
          items: d1Slice,
          showOdds,
          showProbability,
          showTotalOdds,
          emptyMessage: `NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.`,
          inlineCrestMap
        });

        const block2Start = 232 + block1.height + 24;
        const block2 = renderTwoDaySectionBlock(W, block2Start, theme, {
          title: resolveGroupedDateHeading('two_day_selections', day2Iso, dateHeadingCtx),
          dateIso: day2Iso,
          accentHex: '#2563eb',
          items: d2Slice,
          showOdds,
          showProbability,
          showTotalOdds,
          emptyMessage: `NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.`,
          inlineCrestMap
        });

        const requiredH = block2Start + block2.height + 114;
        const H = dimDef.height ? Math.max(dimDef.height, requiredH) : requiredH;
        const svg = wrapSvgDocument(W, H, theme,
          renderBrandHeaderSvg(W, theme, {
            headline: config.headline || templateDef.defaultHeadline,
            subtitle: config.subtitle || templateDef.defaultSubtitle,
            timezoneShort: tz.shortLabel,
            provenanceBadge,
            pageIndex: p,
            totalPages,
            showCompetitionBranding,
            competitionHeadline
          })
          + block1.svg
          + block2.svg
          + renderBrandFooterSvg(W, H, theme, { pageIndex: p, totalPages })
        );

        pages.push({ pageNumber: p + 1, totalPages, width: W, height: H, svg });
      }
      return { pages, theme, provenanceBadge, totalPages };
    }

    // ------------------------------------------------------------------------
    // LAYOUT C: CHRONOLOGICAL MATCHDAY-GROUPED TEMPLATES (Weekend Reference Standard)
    // Covers: Multi-Day, Weekend, Today's, Tomorrow's, Individual League,
    //         Individual Country, Market-Specific & Competition-Specific Matchday
    // ------------------------------------------------------------------------
    const GROUPED_DATE_TEMPLATE_IDS = new Set([
      'multi_day_selections',
      'weekend_selections',
      'today_selections',
      'tomorrow_selections',
      'league_selections',
      'country_selections',
      'market_selections',
      'competition_matchday'
    ]);

    if (templateDef.layout === 'multi_day' || GROUPED_DATE_TEMPLATE_IDS.has(templateDef.id)) {
      const byDate = new Map();
      for (const s of selections) {
        const k = s.dateIso || anchorTodayIso || 'Upcoming';
        if (!byDate.has(k)) byDate.set(k, []);
        byDate.get(k).push(s);
      }
      const dateGroups = Array.from(byDate.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      const maxPerPage = dimDef.maxRowsPerPage;

      // Chunk date groups cleanly across slides without dropping overflow rows on busy matchdays
      const pageBuckets = [];
      let curBucket = [];
      let curCount = 0;
      for (const [dIso, grp] of dateGroups) {
        for (let offset = 0; offset < grp.length; offset += maxPerPage) {
          const chunk = grp.slice(offset, offset + maxPerPage);
          if (curCount + chunk.length > maxPerPage && curBucket.length > 0) {
            pageBuckets.push(curBucket);
            curBucket = [];
            curCount = 0;
          }
          curBucket.push([dIso, chunk]);
          curCount += chunk.length;
        }
      }
      if (curBucket.length > 0 || pageBuckets.length === 0) pageBuckets.push(curBucket);

      const defaultEmptyIso = templateDef.id === 'tomorrow_selections' ? anchorTomorrowIso : anchorTodayIso;
      const totalPages = pageBuckets.length;
      pageBuckets.forEach((bucket, p) => {
        let curY = 232;
        let bodySvg = '';
        if (bucket.length === 0) {
          const emptyBlk = renderTwoDaySectionBlock(W, curY, theme, {
            title: resolveGroupedDateHeading(templateDef.id, defaultEmptyIso, dateHeadingCtx),
            dateIso: defaultEmptyIso,
            accentHex: '#10b981',
            items: [],
            showOdds,
            showProbability,
            showTotalOdds,
            emptyMessage: 'NO QUALIFIED SELECTIONS AVAILABLE FOR THIS MATCHDAY.',
            inlineCrestMap
          });
          bodySvg = emptyBlk.svg;
          curY += emptyBlk.height + 20;
        } else {
          bucket.forEach(([dIso, grp], idx) => {
            const blk = renderTwoDaySectionBlock(W, curY, theme, {
              title: resolveGroupedDateHeading(templateDef.id, dIso, dateHeadingCtx),
              dateIso: dIso,
              accentHex: idx % 3 === 0 ? '#10b981' : (idx % 3 === 1 ? '#2563eb' : '#0ea5e9'),
              items: grp,
              showOdds,
              showProbability,
              showTotalOdds,
              inlineCrestMap
            });
            bodySvg += blk.svg;
            curY += blk.height + 22;
          });
        }
        const requiredH = curY + 114;
        const H = dimDef.height ? Math.max(dimDef.height, requiredH) : requiredH;
        const svg = wrapSvgDocument(W, H, theme,
          renderBrandHeaderSvg(W, theme, {
            headline: config.headline || templateDef.defaultHeadline,
            subtitle: config.subtitle || templateDef.defaultSubtitle,
            timezoneShort: tz.shortLabel,
            provenanceBadge,
            pageIndex: p,
            totalPages,
            showCompetitionBranding,
            competitionHeadline
          })
          + bodySvg
          + renderBrandFooterSvg(W, H, theme, { pageIndex: p, totalPages })
        );
        pages.push({
          pageNumber: p + 1,
          totalPages,
          width: W,
          height: H,
          svg,
          datesDisplayed: bucket.length > 0 ? bucket.map(([d]) => d) : [defaultEmptyIso]
        });
      });
      return { pages, theme, provenanceBadge, totalPages };
    }

    // ------------------------------------------------------------------------
    // LAYOUT B: TIMED TABLE / UPCOMING FIXTURES WITHOUT PREDICTIONS / LIVE MATCH UPDATES
    // (Prominent Universal Date Bar + Date & Kickoff/Live Status in every row!)
    // ------------------------------------------------------------------------
    const perPage = dimDef.maxRowsPerPage;
    const totalPages = Math.max(1, Math.ceil(Math.max(1, selections.length) / perPage));

    for (let p = 0; p < totalPages; p++) {
      const slice = selections.slice(p * perPage, (p + 1) * perPage);
      const table = renderTimedTableSvg(W, 232, theme, {
        items: slice,
        templateId: templateDef.id,
        timezoneShort: tz.shortLabel,
        showOdds,
        showProbability,
        showTotalOdds,
        inlineCrestMap,
        anchorTodayIso
      });
      const requiredH = table.endY + 116;
      const H = dimDef.height ? Math.max(dimDef.height, requiredH) : requiredH;
      const svg = wrapSvgDocument(W, H, theme,
        renderBrandHeaderSvg(W, theme, {
          headline: config.headline || templateDef.defaultHeadline,
          subtitle: config.subtitle || templateDef.defaultSubtitle,
          timezoneShort: tz.shortLabel,
          provenanceBadge,
          pageIndex: p,
          totalPages,
          showCompetitionBranding,
          competitionHeadline
        })
        + table.svg
        + renderBrandFooterSvg(W, H, theme, { pageIndex: p, totalPages })
      );
      pages.push({
        pageNumber: p + 1,
        totalPages,
        width: W,
        height: H,
        svg,
        datesDisplayed: Array.from(new Set(slice.map(i => i.dateIso).filter(Boolean))).sort()
      });
    }

    return { pages, theme, provenanceBadge, totalPages };
  }

  function wrapSvgDocument(W, H, theme, innerSvg) {
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="dpBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}" />
      <stop offset="52%" stop-color="${theme.bgMid}" />
      <stop offset="100%" stop-color="${theme.bgEnd}" />
    </linearGradient>
    <radialGradient id="dpTopGlow" cx="50%" cy="0%" r="70%">
      <stop offset="0%" stop-color="${theme.glowColor || theme.primary}" stop-opacity="0.24" />
      <stop offset="100%" stop-color="${theme.bgStart}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="dpAccentBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.primary}" />
      <stop offset="50%" stop-color="${theme.secondary || '#3b82f6'}" />
      <stop offset="100%" stop-color="${theme.primaryBright || '#34d399'}" />
    </linearGradient>
    <linearGradient id="dpOfficialTriBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${OFFICIAL_BRAND_COLORS.DEEP}" />
      <stop offset="50%" stop-color="${OFFICIAL_BRAND_COLORS.PREDICT}" />
      <stop offset="100%" stop-color="${OFFICIAL_BRAND_COLORS.BET}" />
    </linearGradient>
    <linearGradient id="dpOfficialTriBarVert" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${OFFICIAL_BRAND_COLORS.DEEP}" />
      <stop offset="50%" stop-color="${OFFICIAL_BRAND_COLORS.PREDICT}" />
      <stop offset="100%" stop-color="${OFFICIAL_BRAND_COLORS.BET}" />
    </linearGradient>
    <linearGradient id="dpBrandShield" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.primary}" />
      <stop offset="100%" stop-color="${theme.secondary || '#1d4ed8'}" />
    </linearGradient>
    <linearGradient id="dpHeaderBox" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="rgba(12,24,48,0.95)" />
      <stop offset="100%" stop-color="rgba(8,16,34,0.88)" />
    </linearGradient>
    <pattern id="dpGrid" width="44" height="44" patternUnits="userSpaceOnUse">
      <path d="M 44 0 L 0 0 0 44" fill="none" stroke="rgba(148,163,184,0.05)" stroke-width="1" />
    </pattern>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#dpBgGrad)" />
  <rect width="${W}" height="${H}" fill="url(#dpGrid)" />
  <rect width="${W}" height="${Math.min(540, H)}" fill="url(#dpTopGlow)" />
  ${innerSvg}
</svg>`;
  }

  // ==========================================================================
  // 4. SVG -> PNG RASTERIZATION & FILE EXPORT HELPERS
  // ==========================================================================

  function svgToUtf8DataUrl(svgString) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(String(svgString || ''));
  }

  async function exportSvgToPngDataUrl(svgString, width, height) {
    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
    if (exporter && typeof exporter.svgToPngBlob === 'function' && typeof document !== 'undefined') {
      const { blob } = await exporter.svgToPngBlob(svgString, width || 1080, height || 1350, { bgColor: '#040914' });
      const dataUrl = await exporter.blobToDataUrl(blob);
      if (dataUrl) return dataUrl;
    }
    return new Promise((resolve, reject) => {
      if (typeof document === 'undefined' || typeof Image === 'undefined') {
        reject(new Error('Canvas PNG export requires browser DOM.'));
        return;
      }
      const img = new Image();
      const svgB64 = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(String(svgString || ''))))}`;
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width || 1080;
          canvas.height = height || 1350;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#040914';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => {
        reject(new Error('Failed to rasterize SVG graphic into PNG.'));
      };
      img.src = svgB64;
    });
  }

  function triggerDownload(dataUrl, filename) {
    if (typeof document === 'undefined') return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // ==========================================================================
  // 5. ADMIN AUTHORIZATION HEADERS (STRICTLY HEADER-BASED — NEVER QUERY PARAMS)
  // ==========================================================================

  function getAdminHeaders() {
    let token = '';
    try {
      token = localStorage.getItem('dp_admin_key')
        || sessionStorage.getItem('dp_admin_key')
        || (root.Auth && typeof root.Auth.getAdminToken === 'function' ? root.Auth.getAdminToken() : '')
        || 'deep_admin_78_key';
    } catch (e) {
      token = 'deep_admin_78_key';
    }
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'X-Admin-Key': token
    };
  }

  // ==========================================================================
  // 6. FULL INTERACTIVE ADMIN MEDIA STUDIO UI (SECTIONS 8–13)
  // ==========================================================================

  const studioState = {
    loading: false,
    error: null,
    notice: null,
    template: 'three_day_selections',
    source: 'AUTO',
    kbSource: 'all',
    country: 'all',
    competition: 'all',
    market: 'all',
    horizon: 'three_day',
    baseDate: '',
    dateFrom: '',
    dateTo: '',
    timezone: 'WAT',
    dimensions: '1080x1720',
    themeId: 'auto',
    headline: 'THREE-DAY FOOTBALL SELECTIONS',
    subtitle: 'TODAY • TOMORROW • NEXT TOMORROW VERIFIED MARKET SLATE',
    showOdds: true,
    showProbability: true,
    showTotalOdds: true,
    showCompetitionBranding: true,
    search: '',
    standingsSlug: 'eng.1',
    standingsSeason: '',
    standingsMatchweek: '',
    standingsData: null,
    multiStandingsData: [],
    standingsLogoAudit: null,
    loadingStandings: false,
    exportingFormat: null,
    activePageIdx: 0,
    activeCaptionChannel: 'telegram',
    activeBottomTab: 'drafts',
    selectedChannels: ['telegram'],
    telegramTarget: 'free',
    scheduledAt: '',
    feed: null,
    selections: [],
    inlineCrestMap: {},
    captions: { telegram: '', x: '', facebook: '', instagram: '', youtube: '', tiktok: '' },
    capabilityMatrix: {},
    drafts: [],
    schedule: [],
    history: []
  };

  let studioContainerRef = null;
  let crestPreloadSeq = 0;

  async function triggerCrestPreloadForSelections() {
    const seq = ++crestPreloadSeq;
    try {
      const resolved = await preloadOfficialCrests(studioState.selections);
      if (seq !== crestPreloadSeq) return;
      if (resolved && Object.keys(resolved).length > 0) {
        studioState.inlineCrestMap = { ...studioState.inlineCrestMap, ...resolved };
        paintStudio();
      }
    } catch (e) {}
  }

  function buildSelectionFromCandidate(cand) {
    const rec = cand.recommended || {};
    return {
      fixtureId: cand.fixtureId,
      competitionId: cand.competitionId,
      competitionSlug: cand.competitionSlug,
      competitionName: cand.competitionName,
      competitionLogo: cand.competitionLogo || '',
      country: cand.country || '',
      homeTeamId: cand.homeTeamId || null,
      awayTeamId: cand.awayTeamId || null,
      homeTeam: cand.homeTeam,
      awayTeam: cand.awayTeam,
      homeLogo: cand.homeLogo || '',
      awayLogo: cand.awayLogo || '',
      homeScore: cand.homeScore ?? null,
      awayScore: cand.awayScore ?? null,
      clock: cand.clock || null,
      statusShort: cand.statusShort || 'NS',
      kickoffAt: cand.kickoffAt,
      dateIso: cand.dateIso,
      dateLabel: cand.dateLabel,
      timeLabel: cand.timeLabel,
      marketId: rec.marketId || null,
      marketLabel: rec.marketLabel || 'Scheduled Fixture',
      marketShortLabel: rec.marketShortLabel || rec.marketLabel || 'Fixture',
      odds: rec.odds ?? null,
      oddsProvider: rec.oddsProvider || cand.oddsProvider || null,
      oddsTimestamp: rec.oddsTimestamp || cand.oddsTimestamp || null,
      probability: rec.probability ?? null,
      source: rec.source || 'UPCOMING_FIXTURE',
      sourceLabel: rec.sourceLabel || 'Verified Schedule',
      isManual: Boolean(rec.isManual),
      availableMarkets: Array.isArray(cand.availableMarkets) ? cand.availableMarkets : []
    };
  }

  function autoPopulateInitialSlate() {
    if (!studioState.feed) return;
    const tpl = MEDIA_STUDIO_TEMPLATES.find(t => t.id === studioState.template) || MEDIA_STUDIO_TEMPLATES[0];

    if (tpl.id === 'live_match_updates') {
      const live = studioState.feed.liveCandidates || [];
      studioState.selections = live.slice(0, 8).map(buildSelectionFromCandidate);
    } else if (tpl.id === 'three_day_selections') {
      const pickTop = (arr, max) => {
        const list = Array.isArray(arr) ? arr : [];
        const withOdds = list.filter(c => c.hasVerifiedOdds);
        const topTipsFirst = [...withOdds].sort((a, b) => {
          const sa = a.recommended && a.recommended.source === 'TOP_TIPS_DP_V34' ? 1 : 0;
          const sb = b.recommended && b.recommended.source === 'TOP_TIPS_DP_V34' ? 1 : 0;
          return sb - sa;
        });
        return (topTipsFirst.length ? topTipsFirst : list).slice(0, max);
      };
      const d1 = pickTop(studioState.feed.todayCandidates, 4);
      const d2 = pickTop(studioState.feed.tomorrowCandidates, 4);
      const d3 = pickTop(studioState.feed.nextTomorrowCandidates, 4);
      let combined = [...d1, ...d2, ...d3];
      if (combined.length === 0) {
        combined = (studioState.feed.upcomingCandidates || []).slice(0, 9);
      }
      studioState.selections = combined.map(buildSelectionFromCandidate);
    } else if (tpl.id === 'two_day_selections') {
      const tdy = (studioState.feed.todayCandidates || []).filter(c => c.hasVerifiedOdds).slice(0, 4);
      const tmr = (studioState.feed.tomorrowCandidates || []).filter(c => c.hasVerifiedOdds).slice(0, 4);
      const fallbackToday = tdy.length ? tdy : (studioState.feed.todayCandidates || []).slice(0, 4);
      const fallbackTomorrow = tmr.length ? tmr : (studioState.feed.tomorrowCandidates || []).slice(0, 4);
      let combined = [...fallbackToday, ...fallbackTomorrow];
      if (combined.length === 0) {
        combined = (studioState.feed.upcomingCandidates || []).slice(0, 8);
      }
      studioState.selections = combined.map(buildSelectionFromCandidate);
    } else {
      const pool = studioState.feed.upcomingCandidates || [];
      const prioritized = tpl.id === 'upcoming_fixtures_only'
        ? pool.slice(0, 8)
        : (pool.filter(c => c.hasVerifiedOdds).slice(0, 8).length > 0
            ? pool.filter(c => c.hasVerifiedOdds).slice(0, 8)
            : pool.slice(0, 8));
      studioState.selections = prioritized.map(buildSelectionFromCandidate);
    }
    studioState.activePageIdx = 0;
  }

  function buildLocalCaptionsFallback() {
    const tz = resolveTz(studioState.timezone);
    const list = studioState.selections || [];
    const lines = list.slice(0, 7).map(s => {
      const o = studioState.showOdds && validOdds(s.odds) ? ` @ ${Number(s.odds).toFixed(2)}` : '';
      const man = s.isManual ? ' [Manual]' : '';
      return `• [${s.timeLabel} ${tz.code}] ${s.homeTeam} vs ${s.awayTeam} — ${s.marketShortLabel || s.marketLabel}${o}${man}`;
    }).join('\n');
    const disclaimer = '18+ | Gamble Responsibly. Statistical analysis does not guarantee match outcomes.';
    const tg = `⚽ ${studioState.headline}\n🕒 Kickoff Times: ${tz.shortLabel}\n\n${lines || 'Verified football schedule'}\n\n🔗 https://deeppredictbet.com\n⚠️ ${disclaimer}`.slice(0, 1024);
    const xBase = `⚽ ${studioState.headline} (${tz.code}): ${list.slice(0, 2).map(s => `${s.homeTeam} v ${s.awayTeam} (${s.marketShortLabel})`).join(' | ')}`;
    const xFoot = `\nhttps://deeppredictbet.com | 18+ Gamble Responsibly #DeepPredictBet`;
    const x = (xBase.length + xFoot.length <= 280 ? xBase : xBase.slice(0, Math.max(0, 279 - xFoot.length)) + '…') + xFoot;
    return {
      telegram: tg,
      x,
      facebook: `${tg}\n\nExplore live match models & verified results at https://deeppredictbet.com`,
      instagram: `${tg}\n\n#DeepPredictBet #FootballAnalytics #Matchday #FootballFixtures #SoccerStats`.slice(0, 2200),
      youtube: `${studioState.headline} (${tz.code})\n\n${lines}\n\nFull analysis: https://deeppredictbet.com\n${disclaimer}`.slice(0, 5000),
      tiktok: `⚽ ${studioState.headline} (${tz.code})\n${list.slice(0, 3).map(s => `${s.homeTeam} vs ${s.awayTeam}: ${s.marketShortLabel}`).join(' • ')}\n18+ Gamble Responsibly #DeepPredictBet #FootballTok`.slice(0, 2200)
    };
  }

  async function refreshStudioFeed(autoFill = false) {
    studioState.loading = true;
    studioState.error = null;
    paintStudio();

    try {
      const params = new URLSearchParams({
        mode: 'feed',
        timezone: studioState.timezone,
        horizon: studioState.horizon,
        source: studioState.source,
        kbSource: studioState.kbSource,
        country: studioState.country,
        competition: studioState.competition,
        market: studioState.market,
        includeLive: '1',
        limit: '150'
      });
      if (studioState.baseDate) params.set('baseDate', studioState.baseDate);
      if (studioState.dateFrom) params.set('dateFrom', studioState.dateFrom);
      if (studioState.dateTo) params.set('dateTo', studioState.dateTo);
      if (studioState.search) params.set('search', studioState.search);

      const res = await fetch(`/api/admin/media-studio?${params.toString()}`, {
        method: 'GET',
        headers: getAdminHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      studioState.feed = data;
      studioState.capabilityMatrix = data.capabilityMatrix || {};
      studioState.drafts = Array.isArray(data.drafts) ? data.drafts : [];
      studioState.schedule = Array.isArray(data.schedule) ? data.schedule : [];
      studioState.history = Array.isArray(data.history) ? data.history : [];

      if (autoFill || studioState.selections.length === 0) {
        autoPopulateInitialSlate();
        studioState.captions = buildLocalCaptionsFallback();
      }
    } catch (err) {
      studioState.error = `Could not load Media Studio feed: ${err.message}`;
    } finally {
      studioState.loading = false;
      paintStudio();
      triggerCrestPreloadForSelections();
    }
  }

  async function syncServerCaptions() {
    studioState.captions = buildLocalCaptionsFallback();
    try {
      const res = await fetch('/api/admin/media-studio', {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({
          action: 'GENERATE_CAPTIONS',
          template: studioState.template,
          headline: studioState.headline,
          subtitle: studioState.subtitle,
          selections: studioState.selections,
          timezone: studioState.timezone,
          showOdds: studioState.showOdds,
          showTotalOdds: studioState.showTotalOdds
        })
      });
      const data = await res.json();
      if (res.ok && data.success && data.captions) {
        studioState.captions = data.captions;
      }
    } catch (e) {}
    paintStudio();
  }

  function getMergedDirectoryCompetitions() {
    // Merge live operational backend competitions with UniversalCompetitionRegistry (291 total: 96 Elite + 155 Countries)
    const serverComps = (studioState.feed && studioState.feed.competitions) || [];
    const serverBySlug = new Map(serverComps.map(c => [String(c.slug).toLowerCase(), c]));
    const reg = root.UniversalCompetitionRegistry;

    if (reg && typeof reg.getAllCompetitions === 'function') {
      let all = reg.getAllCompetitions();
      if ((!all || all.length === 0) && typeof reg.syncRegistry === 'function') {
        try { reg.syncRegistry(); all = reg.getAllCompetitions(); } catch (e) {}
      }
      if (Array.isArray(all) && all.length > 0) {
        return all.map(c => {
          const srv = serverBySlug.get(String(c.slug || '').toLowerCase());
          return {
            slug: c.slug || c.id,
            apiId: c.providerId || (srv && srv.apiId) || null,
            name: c.name,
            country: c.country || 'International',
            tier: c.tier || 'TIER_1',
            inTopLeaguesElite: Boolean(c.inTopLeaguesElite),
            inCountryDirectory: Boolean(c.inCountryDirectory),
            providerOperational: Boolean(srv || c.providerOperational)
          };
        });
      }
    }
    return serverComps;
  }

  function paintStudio() {
    if (!studioContainerRef) return;

    const renderOut = renderStudioGraphicPages({
      template: studioState.template,
      headline: studioState.headline,
      subtitle: studioState.subtitle,
      timezone: studioState.timezone,
      baseDate: studioState.baseDate || '',
      dimensions: studioState.dimensions,
      themeId: studioState.themeId,
      showOdds: studioState.showOdds,
      showProbability: studioState.showProbability,
      showTotalOdds: studioState.showTotalOdds,
      showCompetitionBranding: studioState.showCompetitionBranding,
      todayIso: studioState.feed && studioState.feed.todayIso,
      tomorrowIso: studioState.feed && studioState.feed.tomorrowIso,
      nextTomorrowIso: studioState.feed && studioState.feed.nextTomorrowIso,
      inlineCrestMap: studioState.inlineCrestMap,
      selections: studioState.selections,
      standingsData: studioState.standingsData,
      multiCompetitions: studioState.multiStandingsData,
      standingsSeason: studioState.standingsSeason,
      standingsMatchweek: studioState.standingsMatchweek
    });

    if (studioState.activePageIdx >= renderOut.pages.length) {
      studioState.activePageIdx = Math.max(0, renderOut.pages.length - 1);
    }
    const currentPage = renderOut.pages[studioState.activePageIdx] || renderOut.pages[0];

    const allComps = getMergedDirectoryCompetitions();
    const filteredComps = allComps.filter(c => {
      if (studioState.kbSource === 'top_leagues' && !c.inTopLeaguesElite) return false;
      if (studioState.kbSource === 'country_directory' && !c.inCountryDirectory) return false;
      if (studioState.country !== 'all' && String(c.country).toLowerCase() !== String(studioState.country).toLowerCase()) return false;
      return true;
    });

    const countries = Array.from(new Set(allComps.map(c => c.country).filter(Boolean))).sort();
    const marketCatalog = (studioState.feed && studioState.feed.marketCatalog) || [];
    const candidatePool = studioState.template === 'live_match_updates'
      ? ((studioState.feed && studioState.feed.liveCandidates) || [])
      : ((studioState.feed && studioState.feed.upcomingCandidates) || []);

    const counts = (studioState.feed && studioState.feed.counts) || {};
    const capMatrix = studioState.capabilityMatrix || {};
    const connectedCount = Object.values(capMatrix).filter(c => c && c.connected).length;
    const activeCaptionText = studioState.captions[studioState.activeCaptionChannel] || '';
    const activeCap = capMatrix[studioState.activeCaptionChannel] || { characterLimit: 2200 };
    const charLimit = activeCap.characterLimit || 2200;
    const isOverLimit = activeCaptionText.length > charLimit;

    const themes = getAvailableThemesList();

    studioContainerRef.innerHTML = `
      <div class="dp-media-studio-root" style="background: linear-gradient(145deg, rgba(8,14,28,0.98) 0%, rgba(12,22,42,0.96) 100%); border: 1.5px solid rgba(59,130,246,0.35); border-radius: 18px; padding: 20px; color: #f8fafc; font-family: var(--font-sans, Inter, sans-serif);">

        <!-- Top Live Telemetry Strip -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 18px;">
          <div style="background: rgba(16,185,129,0.10); border: 1px solid rgba(16,185,129,0.35); border-radius: 12px; padding: 10px 14px;">
            <div style="font-size: 0.7rem; color: #6ee7b7; font-weight: 800; letter-spacing: 0.6px;">COMPETITIONS SYNCED</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: #fff;">${allComps.length} <span style="font-size:0.72rem; color:#34d399; font-weight:700;">(${counts.monitoredCompetitions || 92} Live)</span></div>
          </div>
          <div style="background: rgba(59,130,246,0.10); border: 1px solid rgba(59,130,246,0.35); border-radius: 12px; padding: 10px 14px;">
            <div style="font-size: 0.7rem; color: #93c5fd; font-weight: 800; letter-spacing: 0.6px;">FUTURE FIXTURES LEDGER</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: #fff;">${(studioState.feed && studioState.feed.totalFutureInLedger) || 0} <span style="font-size:0.72rem; color:#60a5fa; font-weight:700;">No End Date</span></div>
          </div>
          <div style="background: rgba(245,158,11,0.10); border: 1px solid rgba(245,158,11,0.35); border-radius: 12px; padding: 10px 14px;">
            <div style="font-size: 0.7rem; color: #fde68a; font-weight: 800; letter-spacing: 0.6px;">TODAY / TOMORROW / NEXT</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: #fff;">${counts.today || 0} / ${counts.tomorrow || 0} / ${counts.nextTomorrow || 0} <span style="font-size:0.72rem; color:#fbbf24; font-weight:700;">(${counts.withVerifiedOdds || 0} w/ Odds)</span></div>
          </div>
          <div style="background: rgba(139,92,246,0.12); border: 1px solid rgba(139,92,246,0.38); border-radius: 12px; padding: 10px 14px;">
            <div style="font-size: 0.7rem; color: #d8b4fe; font-weight: 800; letter-spacing: 0.6px;">CONNECTED CHANNELS</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: #fff;">${connectedCount} / 6 <span style="font-size:0.72rem; color:#c084fc; font-weight:700;">Omni-Channel</span></div>
          </div>
          <div style="background: rgba(30,41,59,0.75); border: 1px solid rgba(148,163,184,0.25); border-radius: 12px; padding: 10px 14px;">
            <div style="font-size: 0.7rem; color: #cbd5e1; font-weight: 800; letter-spacing: 0.6px;">ACTIVE GRAPHIC</div>
            <div style="font-size: 1.25rem; font-weight: 900; color: #fff;">${studioState.selections.length} <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">Picks &bull; ${renderOut.totalPages} Slide(s)</span></div>
          </div>
        </div>

        ${studioState.error ? `<div style="background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.45); color: #fecaca; padding: 10px 14px; border-radius: 10px; margin-bottom: 14px; font-size: 0.84rem; font-weight: 600;">⚠️ ${escHtml(studioState.error)}</div>` : ''}
        ${studioState.notice ? `<div style="background: rgba(16,185,129,0.14); border: 1px solid rgba(16,185,129,0.45); color: #a7f3d0; padding: 10px 14px; border-radius: 10px; margin-bottom: 14px; font-size: 0.84rem; font-weight: 600;">✅ ${escHtml(studioState.notice)}</div>` : ''}

        <!-- Main Responsive 2-Column Studio Workspace -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 20px; align-items: start;">

          <!-- LEFT COLUMN: CONTROLS, KNOWLEDGE BASE FILTERS & SELECTION BUILDER -->
          <div style="display: flex; flex-direction: column; gap: 14px;">

            <!-- 1. Template, Source & Export Dimensions -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.22); border-radius: 14px; padding: 14px; overflow: hidden;">
              <div style="font-size: 0.78rem; font-weight: 900; color: #38bdf8; letter-spacing: 0.8px; margin-bottom: 10px;">1. GRAPHIC FORMAT, SOURCE &amp; DIMENSIONS</div>
              <div style="display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 10px;">
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1; min-width:0;">
                  Graphic Template (13 Formats)
                  <select data-ms-field="template" style="width:100%; box-sizing:border-box; background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:8px; font-size:0.78rem;">
                    <optgroup label="🎯 Football Selections &amp; Fixtures (13 Formats)">
                      ${MEDIA_STUDIO_TEMPLATES.map(t => `<option value="${t.id}" ${studioState.template === t.id ? 'selected' : ''}>${escHtml(t.name)}</option>`).join('')}
                    </optgroup>
                    ${getStandingsRenderer() ? `
                    <optgroup label="📊 Standings &amp; Statistical Intelligence (9 Formats)">
                      ${Object.values(getStandingsRenderer().STANDINGS_GRAPHIC_TEMPLATES).map(t => `<option value="${t.id}" ${studioState.template === t.id ? 'selected' : ''}>${escHtml(t.name)}</option>`).join('')}
                    </optgroup>` : ''}
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1; min-width:0;">
                  Selection Provenance Source
                  <select data-ms-field="source" style="width:100%; box-sizing:border-box; background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:8px; font-size:0.78rem;">
                    <option value="AUTO" ${studioState.source === 'AUTO' ? 'selected' : ''}>Auto Best (DP-v3.4 → AI Scout → Market)</option>
                    <option value="TOP_TIPS_DP_V34" ${studioState.source === 'TOP_TIPS_DP_V34' ? 'selected' : ''}>Top Tips Algorithmic Tracker (DP-v3.4)</option>
                    <option value="AI_SCOUT" ${studioState.source === 'AI_SCOUT' ? 'selected' : ''}>AI Scout Continuous Discovery</option>
                    <option value="BET_GENERATOR" ${studioState.source === 'BET_GENERATOR' ? 'selected' : ''}>Bet Generator Verified Markets</option>
                    <option value="MANUAL" ${studioState.source === 'MANUAL' ? 'selected' : ''}>Manual Builder (Labelled MANUAL)</option>
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1; min-width:0;">
                  Export Dimensions
                  <select data-ms-field="dimensions" style="width:100%; box-sizing:border-box; background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:8px; font-size:0.78rem;">
                    ${EXPORT_DIMENSIONS.map(d => `<option value="${d.id}" ${studioState.dimensions === d.id ? 'selected' : ''}>${escHtml(d.label)}</option>`).join('')}
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1; min-width:0;">
                  Display Timezone
                  <select data-ms-field="timezone" style="width:100%; box-sizing:border-box; background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:8px; font-size:0.78rem;">
                    ${TIMEZONE_OPTIONS.map(tz => `<option value="${tz.code}" ${studioState.timezone === tz.code ? 'selected' : ''}>${escHtml(tz.label)}</option>`).join('')}
                  </select>
                </label>
              </div>
              ${isStandingsGraphicTemplate(studioState.template) ? `
                <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.09);border:1px solid rgba(16,185,129,0.32);">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap;">
                    <span style="font-size:0.72rem;font-weight:900;color:#6ee7b7;">📊 STANDINGS DATA SOURCE (REVIEW &amp; MANUAL APPROVAL REQUIRED)</span>
                    <button type="button" data-ms-action="refresh-standings" style="background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(16,185,129,0.45);border-radius:7px;padding:4px 10px;font-size:0.7rem;font-weight:800;cursor:pointer;">${studioState.loadingStandings ? '⏳ Loading…' : '🔄 Sync Standings'}</button>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
                    <label style="display:flex;flex-direction:column;gap:3px;font-size:0.7rem;color:#cbd5e1;">
                      Competition
                      <select data-ms-field="standingsSlug" style="background:#0b1325;color:#fff;border:1px solid rgba(56,189,248,0.4);border-radius:7px;padding:6px;font-size:0.74rem;">
                        ${allComps.filter(c => c.slug && c.slug.includes('.')).map(c => `<option value="${escHtml(c.slug)}" ${studioState.standingsSlug === c.slug ? 'selected' : ''}>${escHtml(c.name)} (${escHtml(c.country)})</option>`).join('')}
                      </select>
                    </label>
                    <label style="display:flex;flex-direction:column;gap:3px;font-size:0.7rem;color:#cbd5e1;">
                      Season
                      <select data-ms-field="standingsSeason" style="background:#0b1325;color:#fff;border:1px solid rgba(148,163,184,0.3);border-radius:7px;padding:6px;font-size:0.74rem;">
                        <option value="">Current Season</option>
                        ${((studioState.standingsData && studioState.standingsData.availableSeasons) || []).map(s => `<option value="${s.year}" ${String(studioState.standingsSeason) === String(s.year) ? 'selected' : ''}>${escHtml(s.displayName)}</option>`).join('')}
                      </select>
                    </label>
                    <label style="display:flex;flex-direction:column;gap:3px;font-size:0.7rem;color:#cbd5e1;">
                      Matchweek Override
                      <input type="text" data-ms-field="standingsMatchweek" value="${escHtml(studioState.standingsMatchweek)}" placeholder="Auto Matchweek" style="background:#0b1325;color:#fff;border:1px solid rgba(148,163,184,0.3);border-radius:7px;padding:6px;font-size:0.74rem;">
                    </label>
                  </div>
                  ${(() => {
                    const missingFromApi = (studioState.standingsData && Array.isArray(studioState.standingsData.missingLogoMappings)) ? studioState.standingsData.missingLogoMappings : [];
                    const missingFromLoad = (studioState.standingsLogoAudit && Array.isArray(studioState.standingsLogoAudit.missing)) ? studioState.standingsLogoAudit.missing : [];
                    const allMissing = [...missingFromApi, ...missingFromLoad.filter(m => !missingFromApi.some(a => String(a.teamId || '') === String(m.teamId || '') && a.name === m.name))];
                    if (allMissing.length > 0) {
                      return `<div style="margin-top:8px;padding:6px 9px;border-radius:7px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.38);font-size:0.68rem;color:#fde68a;">
                        <strong>⚠️ Admin Logo Review (${allMissing.length}):</strong> Clean neutral shield used for ${allMissing.slice(0, 4).map(m => `${escHtml(m.name)}${m.teamId ? ` (#${escHtml(m.teamId)})` : ''}`).join(', ')}.
                      </div>`;
                    }
                    if (studioState.standingsLogoAudit && studioState.standingsLogoAudit.loaded > 0) {
                      return `<div style="margin-top:7px;font-size:0.68rem;color:#6ee7b7;font-weight:700;">✓ Official Club Logos Verified &amp; Embedded (${studioState.standingsLogoAudit.loaded}/${studioState.standingsLogoAudit.total}) via Stable Team ID</div>`;
                    }
                    return '';
                  })()}
                </div>
              ` : ''}
            </div>

            <!-- 2. Knowledge Base, Competition, Market & Rolling Future Horizon Filters -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.22); border-radius: 14px; padding: 14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <div style="font-size: 0.78rem; font-weight: 900; color: #34d399; letter-spacing: 0.8px;">2. KNOWLEDGE BASE &amp; MARKET SYNCHRONISATION</div>
                <button type="button" data-ms-action="refresh-feed" style="background:rgba(16,185,129,0.18); color:#34d399; border:1px solid rgba(16,185,129,0.45); border-radius:7px; padding:4px 10px; font-size:0.72rem; font-weight:800; cursor:pointer;">${studioState.loading ? '⏳ Syncing…' : '🔄 Sync Live Feed'}</button>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Directory Authority
                  <select data-ms-field="kbSource" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px; font-size:0.78rem;">
                    <option value="all" ${studioState.kbSource === 'all' ? 'selected' : ''}>All Unified Competitions (${allComps.length})</option>
                    <option value="top_leagues" ${studioState.kbSource === 'top_leagues' ? 'selected' : ''}>🏆 Top Leagues — Elite</option>
                    <option value="country_directory" ${studioState.kbSource === 'country_directory' ? 'selected' : ''}>🌐 Country Directory A-Z</option>
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Country (${countries.length})
                  <select data-ms-field="country" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px; font-size:0.78rem;">
                    <option value="all">All Countries</option>
                    ${countries.map(ct => `<option value="${escHtml(ct)}" ${studioState.country === ct ? 'selected' : ''}>${escHtml(ct)}</option>`).join('')}
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Competition (${filteredComps.length})
                  <select data-ms-field="competition" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px; font-size:0.78rem;">
                    <option value="all">All Competitions</option>
                    ${filteredComps.map(c => `<option value="${escHtml(c.slug)}" ${studioState.competition === c.slug ? 'selected' : ''}>${c.providerOperational ? '🟢' : '⚪'} ${escHtml(c.name)} (${escHtml(c.country)})</option>`).join('')}
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  ${(() => {
                    const cmr = root.CentralMarketsRegistry;
                    const catsLen = cmr ? cmr.getCategories().length : 16;
                    const mktsLen = cmr ? cmr.getAllMarkets().length : marketCatalog.length;
                    return `Markets Directory (${catsLen} Cats / ${mktsLen} Opts)`;
                  })()}
                  <select data-ms-field="market" id="media-studio-market-select" style="width:100%; box-sizing:border-box; background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px; font-size:0.78rem;">
                    ${root.CentralMarketsRegistry && typeof root.CentralMarketsRegistry.buildGroupedSelectOptionsHtml === 'function'
                      ? root.CentralMarketsRegistry.buildGroupedSelectOptionsHtml({
                          selectedId: studioState.market,
                          includeAllOption: true,
                          allValue: 'all',
                          allLabel: `⭐ All Markets (${root.CentralMarketsRegistry.getAllMarkets().length})`,
                          includeCategoryFilters: true
                        })
                      : `<option value="all">All Verified Markets</option>` + marketCatalog.map(m => `<option value="${escHtml(m.id)}" ${studioState.market === m.id ? 'selected' : ''}>↳ ${escHtml(m.label || m.tip || m.id)}</option>`).join('')}
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Rolling Future Horizon
                  <select data-ms-field="horizon" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px; font-size:0.78rem;">
                    <option value="three_day" ${studioState.horizon === 'three_day' ? 'selected' : ''}>Today + Tomorrow + Next Tomorrow (3-Day)</option>
                    <option value="two_day" ${studioState.horizon === 'two_day' ? 'selected' : ''}>Today + Tomorrow (2-Day)</option>
                    <option value="today" ${studioState.horizon === 'today' ? 'selected' : ''}>Today</option>
                    <option value="tomorrow" ${studioState.horizon === 'tomorrow' ? 'selected' : ''}>Tomorrow</option>
                    <option value="7d" ${studioState.horizon === '7d' ? 'selected' : ''}>Next 7 Days</option>
                    <option value="14d" ${studioState.horizon === '14d' ? 'selected' : ''}>Next 14 Days</option>
                    <option value="30d" ${studioState.horizon === '30d' ? 'selected' : ''}>Next 30 Days</option>
                    <option value="90d" ${studioState.horizon === '90d' ? 'selected' : ''}>Next 90 Days</option>
                    <option value="365d" ${studioState.horizon === '365d' ? 'selected' : ''}>Next 365 Days</option>
                    <option value="all" ${studioState.horizon === 'all' ? 'selected' : ''}>All Available Future Fixtures</option>
                  </select>
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Anchor Matchday Date (Optional)
                  <input type="date" data-ms-field="baseDate" value="${escHtml(studioState.baseDate)}" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px 10px; font-size:0.78rem;" />
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1; grid-column: span 2;">
                  Search Teams / League
                  <input type="text" data-ms-field="search" value="${escHtml(studioState.search)}" placeholder="e.g. Arsenal, Lazio, Serie A..." style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px 10px; font-size:0.78rem;" />
                </label>
              </div>
            </div>

            <!-- 3. Headline, Theme & Graphic Visibility Toggles -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.22); border-radius: 14px; padding: 14px;">
              <div style="font-size: 0.78rem; font-weight: 900; color: #c084fc; letter-spacing: 0.8px; margin-bottom: 10px;">3. BRANDING, THEME &amp; DISPLAY OPTIONS</div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Custom Headline
                  <input type="text" data-ms-field="headline" value="${escHtml(studioState.headline)}" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px 10px; font-size:0.78rem;" />
                </label>
                <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1;">
                  Custom Subtitle
                  <input type="text" data-ms-field="subtitle" value="${escHtml(studioState.subtitle)}" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px 10px; font-size:0.78rem;" />
                </label>
              </div>
              <label style="display:flex; flex-direction:column; gap:4px; font-size:0.74rem; color:#cbd5e1; margin-bottom: 10px;">
                Competition Visual Theme Override
                <select data-ms-field="themeId" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px; font-size:0.78rem;">
                  ${themes.map(th => `<option value="${escHtml(th.id)}" ${studioState.themeId === th.id ? 'selected' : ''}>${escHtml(th.label)}</option>`).join('')}
                </select>
              </label>
              <div style="display: flex; flex-wrap: wrap; gap: 12px; font-size: 0.76rem; color: #e2e8f0;">
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" data-ms-toggle="showOdds" ${studioState.showOdds ? 'checked' : ''} /> Show Odds</label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" data-ms-toggle="showTotalOdds" ${studioState.showTotalOdds ? 'checked' : ''} /> Daily Total Odds</label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" data-ms-toggle="showProbability" ${studioState.showProbability ? 'checked' : ''} /> Model Prob %</label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" data-ms-toggle="showCompetitionBranding" ${studioState.showCompetitionBranding ? 'checked' : ''} /> Competition Badge</label>
              </div>
            </div>

            <!-- 4. Active Graphic Selections Manager (Reorder, Market Override, Provenance) -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(16,185,129,0.32); border-radius: 14px; padding: 14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom: 10px;">
                <div style="font-size: 0.78rem; font-weight: 900; color: #34d399; letter-spacing: 0.8px;">4. SELECTED FIXTURES ON GRAPHIC (${studioState.selections.length})</div>
                <div style="display:flex; gap:6px;">
                  <button type="button" data-ms-action="autofill-slate" style="background:rgba(59,130,246,0.2); color:#93c5fd; border:1px solid rgba(59,130,246,0.45); border-radius:6px; padding:4px 9px; font-size:0.72rem; font-weight:800; cursor:pointer;">✨ Auto-Fill Slate</button>
                  <button type="button" data-ms-action="clear-slate" style="background:rgba(239,68,68,0.15); color:#fca5a5; border:1px solid rgba(239,68,68,0.35); border-radius:6px; padding:4px 9px; font-size:0.72rem; font-weight:800; cursor:pointer;">Clear</button>
                </div>
              </div>
              <div style="max-height: 270px; overflow-y: auto; display: flex; flex-direction: column; gap: 7px;">
                ${studioState.selections.length === 0
                  ? `<div style="padding: 14px; text-align:center; color:#94a3b8; font-size:0.78rem; border:1px dashed rgba(148,163,184,0.25); border-radius:10px;">No fixtures selected yet. Add verified matches from the candidate list below or click Auto-Fill Slate.</div>`
                  : studioState.selections.map((sel, idx) => `
                    <div style="background: rgba(9,16,32,0.92); border: 1px solid rgba(148,163,184,0.22); border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <div style="font-size:0.78rem; font-weight:800; color:#fff;">
                          <span style="color:#60a5fa;">${escHtml(sel.timeLabel || '')}</span> ${escHtml(sel.homeTeam)} <span style="color:#64748b;">vs</span> ${escHtml(sel.awayTeam)}
                        </div>
                        <div style="display:flex; gap:4px; align-items:center;">
                          <span style="font-size:0.65rem; font-weight:800; padding:2px 6px; border-radius:99px; background:${sel.isManual ? 'rgba(245,158,11,0.2)' : 'rgba(16,185,129,0.2)'}; color:${sel.isManual ? '#fde68a' : '#6ee7b7'};">${sel.isManual ? 'MANUAL' : escHtml(sel.source)}</span>
                          <button type="button" data-ms-move-up="${idx}" title="Move up" style="background:rgba(255,255,255,0.06); color:#cbd5e1; border:none; border-radius:5px; padding:2px 6px; cursor:pointer; font-size:0.7rem;">↑</button>
                          <button type="button" data-ms-move-down="${idx}" title="Move down" style="background:rgba(255,255,255,0.06); color:#cbd5e1; border:none; border-radius:5px; padding:2px 6px; cursor:pointer; font-size:0.7rem;">↓</button>
                          <button type="button" data-ms-remove="${idx}" title="Remove" style="background:rgba(239,68,68,0.2); color:#fca5a5; border:none; border-radius:5px; padding:2px 6px; cursor:pointer; font-size:0.7rem;">✕</button>
                        </div>
                      </div>
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span style="font-size:0.7rem; color:#94a3b8;">${escHtml(sel.competitionName)} &bull; ${escHtml(sel.dateIso)}${sel.marketUnavailable ? ' &bull; <span style="color:#fbbf24; font-weight:700;">Odds Unavailable</span>' : ''}</span>
                        <select data-ms-market-idx="${idx}" aria-label="Select Market for ${escHtml(sel.homeTeam)} vs ${escHtml(sel.awayTeam)}" style="max-width:100%; background:#0b1325; color:${sel.marketUnavailable ? '#fde68a' : '#6ee7b7'}; border:1px solid ${sel.marketUnavailable ? 'rgba(245,158,11,0.5)' : 'rgba(16,185,129,0.4)'}; border-radius:6px; padding:3px 7px; font-size:0.72rem; font-weight:700;">
                          ${root.CentralMarketsRegistry && typeof root.CentralMarketsRegistry.buildGroupedSelectOptionsHtml === 'function'
                            ? root.CentralMarketsRegistry.buildGroupedSelectOptionsHtml({
                                selectedId: sel.marketId || 'win1',
                                fixture: sel
                              })
                            : (sel.availableMarkets || []).map(m => `<option value="${escHtml(m.marketId)}" ${sel.marketId === m.marketId ? 'selected' : ''}>${escHtml(m.label)} (@ ${Number(m.odds).toFixed(2)})</option>`).join('')}
                        </select>
                      </div>
                    </div>
                  `).join('')}
              </div>
            </div>

            <!-- 5. Verified Candidate Fixture Pool -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.22); border-radius: 14px; padding: 14px;">
              <div style="font-size: 0.78rem; font-weight: 900; color: #93c5fd; letter-spacing: 0.8px; margin-bottom: 8px;">5. VERIFIED CANDIDATE FIXTURES (${candidatePool.length})</div>
              <div style="max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px;">
                ${candidatePool.length === 0
                  ? `<div style="padding:12px; text-align:center; color:#94a3b8; font-size:0.78rem;">No verified fixtures match the current filter window. Expand the horizon or clear filters.</div>`
                  : candidatePool.slice(0, 45).map(cand => {
                      const alreadyAdded = studioState.selections.some(s => s.fixtureId === cand.fixtureId);
                      return `
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 10px; background:rgba(8,15,30,0.88); border:1px solid rgba(148,163,184,0.16); border-radius:9px;">
                          <div style="min-width:0;">
                            <div style="font-size:0.76rem; font-weight:800; color:#f8fafc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(cand.homeTeam)} vs ${escHtml(cand.awayTeam)}</div>
                            <div style="font-size:0.68rem; color:#94a3b8;">${escHtml(cand.dateIso)} ${escHtml(cand.timeLabel)} &bull; ${escHtml(cand.competitionName)} &bull; ${cand.hasVerifiedOdds ? `<span style="color:#fde68a;">${escHtml(cand.recommended.marketShortLabel)} @${Number(cand.recommended.odds || 0).toFixed(2)}</span>` : 'Schedule Only'}</div>
                          </div>
                          <button type="button" data-ms-add-fixture="${escHtml(cand.fixtureId)}" ${alreadyAdded ? 'disabled' : ''} style="flex-shrink:0; background:${alreadyAdded ? 'rgba(100,116,139,0.2)' : 'rgba(16,185,129,0.22)'}; color:${alreadyAdded ? '#94a3b8' : '#34d399'}; border:1px solid ${alreadyAdded ? 'rgba(148,163,184,0.2)' : 'rgba(16,185,129,0.5)'}; border-radius:7px; padding:4px 10px; font-size:0.72rem; font-weight:800; cursor:${alreadyAdded ? 'default' : 'pointer'};">${alreadyAdded ? 'Added' : '+ Add'}</button>
                        </div>
                      `;
                    }).join('')}
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN: LIVE GRAPHIC PREVIEW, EXPORT & OMNI-CHANNEL PUBLISHING -->
          <div style="display: flex; flex-direction: column; gap: 14px;">

            <!-- Live Preview Canvas & Export Bar -->
            <div style="background: rgba(9,16,32,0.94); border: 1.5px solid rgba(56,189,248,0.35); border-radius: 14px; padding: 14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <div>
                  <div style="font-size: 0.8rem; font-weight: 900; color: #fff;">LIVE GRAPHIC PREVIEW <span style="color:#38bdf8; font-size:0.72rem;">(${currentPage.width} × ${currentPage.height}px)</span></div>
                  <div style="font-size: 0.7rem; color: #94a3b8;">Provenance: <strong style="color:#34d399;">${escHtml(renderOut.provenanceBadge)}</strong> &bull; Theme: ${escHtml(renderOut.theme.label || renderOut.theme.id)}</div>
                </div>
                <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                  ${renderOut.totalPages > 1 ? `
                    <button type="button" data-ms-action="prev-page" style="background:rgba(255,255,255,0.08); color:#fff; border:none; border-radius:6px; padding:5px 9px; font-size:0.74rem; cursor:pointer;">◀</button>
                    <span style="font-size:0.74rem; font-weight:800; color:#cbd5e1;">Slide ${studioState.activePageIdx + 1} / ${renderOut.totalPages}</span>
                    <button type="button" data-ms-action="next-page" style="background:rgba(255,255,255,0.08); color:#fff; border:none; border-radius:6px; padding:5px 9px; font-size:0.74rem; cursor:pointer;">▶</button>
                  ` : ''}
                  <button type="button" data-ms-action="download-png" ${studioState.exportingFormat ? 'disabled' : ''} style="background:linear-gradient(135deg,#10b981,#059669); color:#fff; border:none; border-radius:8px; padding:6px 12px; font-size:0.74rem; font-weight:800; cursor:pointer; opacity:${studioState.exportingFormat ? '0.6' : '1'};">${studioState.exportingFormat === 'PNG' ? '⏳ Exporting PNG…' : '📥 Download PNG'}</button>
                  <button type="button" data-ms-action="download-svg" ${studioState.exportingFormat ? 'disabled' : ''} style="background:rgba(59,130,246,0.22); color:#93c5fd; border:1px solid rgba(59,130,246,0.45); border-radius:8px; padding:6px 12px; font-size:0.74rem; font-weight:800; cursor:pointer; opacity:${studioState.exportingFormat ? '0.6' : '1'};">${studioState.exportingFormat === 'SVG' ? '⏳ Exporting SVG…' : '📥 Download SVG'}</button>
                  <button type="button" data-ms-action="share-png" ${studioState.exportingFormat ? 'disabled' : ''} style="background:rgba(56,189,248,0.14); color:#7dd3fc; border:1px solid rgba(56,189,248,0.4); border-radius:8px; padding:6px 11px; font-size:0.74rem; font-weight:800; cursor:pointer; opacity:${studioState.exportingFormat ? '0.6' : '1'};">📱 Share / Save</button>
                </div>
              </div>

              <div style="background:#030712; border:1px solid rgba(148,163,184,0.22); border-radius:12px; padding:10px; display:flex; justify-content:center; align-items:center; overflow:hidden;">
                <img src="${svgToUtf8DataUrl(currentPage.svg)}" alt="DeepPredictBet Selections Graphic Preview" style="max-width:100%; max-height:540px; height:auto; border-radius:8px; box-shadow: 0 12px 32px rgba(0,0,0,0.6);" />
              </div>
            </div>

            <!-- Channel-Optimized Caption Editor (Section 12) -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.22); border-radius: 14px; padding: 14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <div style="font-size: 0.78rem; font-weight: 900; color: #fbbf24; letter-spacing: 0.8px;">6. CHANNEL-OPTIMIZED CAPTIONS (EDITABLE)</div>
                <div style="display:flex; gap:6px;">
                  <button type="button" data-ms-action="regen-captions" style="background:rgba(245,158,11,0.18); color:#fde68a; border:1px solid rgba(245,158,11,0.45); border-radius:7px; padding:4px 10px; font-size:0.72rem; font-weight:800; cursor:pointer;">✨ Auto-Generate All</button>
                  <button type="button" data-ms-action="copy-caption" style="background:rgba(255,255,255,0.08); color:#e2e8f0; border:1px solid rgba(255,255,255,0.18); border-radius:7px; padding:4px 10px; font-size:0.72rem; font-weight:800; cursor:pointer;">📋 Copy</button>
                </div>
              </div>
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                ${['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'].map(ch => `
                  <button type="button" data-ms-caption-tab="${ch}" style="background:${studioState.activeCaptionChannel === ch ? '#2563eb' : 'rgba(255,255,255,0.06)'}; color:#fff; border:1px solid ${studioState.activeCaptionChannel === ch ? '#60a5fa' : 'rgba(148,163,184,0.22)'}; border-radius:7px; padding:4px 10px; font-size:0.72rem; font-weight:800; cursor:pointer; text-transform:uppercase;">${ch}</button>
                `).join('')}
              </div>
              <textarea data-ms-caption-editor rows="5" style="width:100%; box-sizing:border-box; background:#091122; color:#f8fafc; border:1px solid ${isOverLimit ? '#ef4444' : 'rgba(148,163,184,0.3)'}; border-radius:10px; padding:10px; font-size:0.8rem; font-family:inherit; resize:vertical;">${escHtml(activeCaptionText)}</textarea>
              <div style="display:flex; justify-content:space-between; font-size:0.7rem; margin-top:5px; color:${isOverLimit ? '#fca5a5' : '#94a3b8'};">
                <span>Compliant responsible gambling disclaimer included &bull; No guaranteed-win claims</span>
                <strong>${activeCaptionText.length} / ${charLimit} chars</strong>
              </div>
            </div>

            <!-- Omni-Channel Publishing Controls (Section 11 & 13) -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(56,189,248,0.32); border-radius: 14px; padding: 14px;">
              <div style="font-size: 0.78rem; font-weight: 900; color: #38bdf8; letter-spacing: 0.8px; margin-bottom: 10px;">7. OMNI-CHANNEL PUBLISHING &amp; SCHEDULING</div>
              <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap:8px; margin-bottom:12px;">
                ${['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'].map(ch => {
                  const cap = capMatrix[ch] || { name: ch.toUpperCase(), connected: false, status: 'NOT_CONNECTED', formatSupported: true, canDirectPublish: false };
                  const checked = studioState.selectedChannels.includes(ch);
                  const badgeColor = cap.canDirectPublish ? '#34d399' : (cap.connected ? '#fbbf24' : '#94a3b8');
                  const statusLabel = cap.canDirectPublish ? 'READY' : (cap.connected && !cap.formatSupported ? 'VIDEO ONLY' : (cap.status || 'OFFLINE'));
                  return `
                    <label style="display:flex; flex-direction:column; gap:3px; padding:8px 10px; background:rgba(8,15,30,0.9); border:1px solid ${checked ? '#38bdf8' : 'rgba(148,163,184,0.2)'}; border-radius:10px; cursor:pointer;">
                      <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:0.75rem; font-weight:800; color:#fff; display:flex; align-items:center; gap:5px;">
                          <input type="checkbox" data-ms-channel="${ch}" ${checked ? 'checked' : ''} /> ${ch.toUpperCase()}
                        </span>
                        <span style="font-size:0.62rem; font-weight:900; color:${badgeColor};">${escHtml(statusLabel)}</span>
                      </div>
                      <div style="font-size:0.66rem; color:#94a3b8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escHtml(cap.capabilityNote || '')}">${escHtml(cap.accountHandle || cap.capabilityNote || 'Not connected')}</div>
                    </label>
                  `;
                }).join('')}
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <button type="button" data-ms-action="save-draft" style="background:rgba(255,255,255,0.08); color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:9px; padding:8px 14px; font-size:0.78rem; font-weight:800; cursor:pointer;">💾 Save Draft</button>
                <button type="button" data-ms-action="publish-now" style="background:linear-gradient(135deg,#2563eb,#10b981); color:#fff; border:none; border-radius:9px; padding:8px 16px; font-size:0.78rem; font-weight:900; cursor:pointer;">📢 Publish Now</button>
                <input type="datetime-local" data-ms-field="scheduledAt" value="${escHtml(studioState.scheduledAt)}" style="background:#0b1325; color:#fff; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:7px 9px; font-size:0.75rem;" />
                <button type="button" data-ms-action="schedule-pub" style="background:rgba(139,92,246,0.22); color:#e9d5ff; border:1px solid rgba(139,92,246,0.45); border-radius:9px; padding:8px 14px; font-size:0.78rem; font-weight:800; cursor:pointer;">🕒 Schedule</button>
              </div>
            </div>

            <!-- Drafts, Scheduled Queue & Immutable Publication History Tabs -->
            <div style="background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.22); border-radius: 14px; padding: 14px;">
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                <button type="button" data-ms-bottom-tab="drafts" style="background:${studioState.activeBottomTab === 'drafts' ? '#1d4ed8' : 'rgba(255,255,255,0.06)'}; color:#fff; border:none; border-radius:8px; padding:6px 12px; font-size:0.74rem; font-weight:800; cursor:pointer;">📁 Drafts (${studioState.drafts.length})</button>
                <button type="button" data-ms-bottom-tab="schedule" style="background:${studioState.activeBottomTab === 'schedule' ? '#1d4ed8' : 'rgba(255,255,255,0.06)'}; color:#fff; border:none; border-radius:8px; padding:6px 12px; font-size:0.74rem; font-weight:800; cursor:pointer;">🕒 Scheduled (${studioState.schedule.filter(s => s.status === 'SCHEDULED').length})</button>
                <button type="button" data-ms-bottom-tab="history" style="background:${studioState.activeBottomTab === 'history' ? '#1d4ed8' : 'rgba(255,255,255,0.06)'}; color:#fff; border:none; border-radius:8px; padding:6px 12px; font-size:0.74rem; font-weight:800; cursor:pointer;">📜 Immutable History (${studioState.history.length})</button>
              </div>
              ${renderBottomTabContent()}
            </div>

          </div>
        </div>
      </div>
    `;

    bindStudioEvents(renderOut, currentPage);
  }

  function renderBottomTabContent() {
    if (studioState.activeBottomTab === 'drafts') {
      if (!studioState.drafts.length) {
        return `<div style="font-size:0.76rem; color:#94a3b8; padding:10px;">No saved drafts yet.</div>`;
      }
      return studioState.drafts.slice(0, 10).map(d => `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:rgba(8,15,30,0.88); border:1px solid rgba(148,163,184,0.16); border-radius:9px; margin-bottom:6px;">
          <div>
            <div style="font-size:0.78rem; font-weight:800; color:#fff;">${escHtml(d.headline)}</div>
            <div style="font-size:0.68rem; color:#94a3b8;">${escHtml(d.template)} &bull; ${(d.selections || []).length} selections &bull; Updated ${escHtml((d.updatedAt || '').slice(0, 16).replace('T', ' '))}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" data-ms-load-draft="${escHtml(d.draftId)}" style="background:rgba(59,130,246,0.2); color:#93c5fd; border:none; border-radius:6px; padding:4px 9px; font-size:0.7rem; font-weight:800; cursor:pointer;">Load</button>
            <button type="button" data-ms-delete-draft="${escHtml(d.draftId)}" style="background:rgba(239,68,68,0.18); color:#fca5a5; border:none; border-radius:6px; padding:4px 9px; font-size:0.7rem; font-weight:800; cursor:pointer;">Delete</button>
          </div>
        </div>
      `).join('');
    }

    if (studioState.activeBottomTab === 'schedule') {
      if (!studioState.schedule.length) {
        return `<div style="font-size:0.76rem; color:#94a3b8; padding:10px;">No scheduled publications queued.</div>`;
      }
      return studioState.schedule.slice(0, 12).map(j => `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:rgba(8,15,30,0.88); border:1px solid rgba(148,163,184,0.16); border-radius:9px; margin-bottom:6px;">
          <div>
            <div style="font-size:0.78rem; font-weight:800; color:#fff;">${escHtml(j.headline)} <span style="font-size:0.66rem; color:${j.status === 'SCHEDULED' ? '#c084fc' : '#94a3b8'};">[${escHtml(j.status)}]</span></div>
            <div style="font-size:0.68rem; color:#94a3b8;">Run at: ${escHtml((j.scheduledAt || '').slice(0, 16).replace('T', ' '))} UTC &bull; Channels: ${escHtml((j.channels || []).join(', '))}</div>
          </div>
          ${j.status === 'SCHEDULED' ? `<button type="button" data-ms-cancel-job="${escHtml(j.jobId)}" style="background:rgba(239,68,68,0.18); color:#fca5a5; border:none; border-radius:6px; padding:4px 9px; font-size:0.7rem; font-weight:800; cursor:pointer;">Cancel</button>` : ''}
        </div>
      `).join('');
    }

    // Immutable Publication History
    if (!studioState.history.length) {
      return `<div style="font-size:0.76rem; color:#94a3b8; padding:10px;">No published graphics recorded yet.</div>`;
    }
    return studioState.history.slice(0, 12).map(h => {
      const hasRetryable = Object.values(h.channelResults || {}).some(r => r && (r.status === 'FAILED' || r.status === 'UNCERTAIN'));
      const drift = Array.isArray(h.postPublishAlerts) ? h.postPublishAlerts : [];
      return `
        <div style="padding:8px 10px; background:rgba(8,15,30,0.88); border:1px solid rgba(148,163,184,0.16); border-radius:9px; margin-bottom:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="font-size:0.78rem; font-weight:800; color:#fff;">${escHtml(h.headline)} <span style="font-size:0.66rem; color:${h.overallStatus === 'PUBLISHED' ? '#34d399' : '#fbbf24'};">[${escHtml(h.overallStatus)}]</span></div>
            ${hasRetryable ? `<button type="button" data-ms-retry-log="${escHtml(h.id)}" style="background:rgba(245,158,11,0.2); color:#fde68a; border:none; border-radius:6px; padding:3px 9px; font-size:0.7rem; font-weight:800; cursor:pointer;">Retry Failed</button>` : ''}
          </div>
          <div style="font-size:0.68rem; color:#94a3b8; margin-top:2px;">SHA-256: <code>${escHtml(String(h.snapshotHash || '').slice(0, 12))}</code> &bull; ${h.selectionsCount || 0} picks &bull; ${escHtml((h.publishedAt || '').slice(0, 16).replace('T', ' '))}</div>
          ${drift.length ? `<div style="margin-top:4px; font-size:0.68rem; color:#fca5a5;">⚠️ Post-publish fixture status change: ${drift.map(a => escHtml(`${a.match} (${a.newStatus})`)).join(', ')}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  function bindStudioEvents(renderOut, currentPage) {
    if (!studioContainerRef) return;

    // Select & input field bindings
    studioContainerRef.querySelectorAll('[data-ms-field]').forEach(el => {
      const field = el.getAttribute('data-ms-field');
      const evtName = el.tagName === 'INPUT' && el.type === 'text' ? 'change' : 'change';
      el.addEventListener(evtName, () => {
        studioState[field] = el.value;
        if (field === 'template') {
          if (isStandingsGraphicTemplate(el.value)) {
            const stTpl = getStandingsRenderer().STANDINGS_GRAPHIC_TEMPLATES[el.value];
            studioState.headline = stTpl ? stTpl.defaultHeadline : '';
            studioState.subtitle = '';
            studioState.dimensions = stTpl && stTpl.defaultOrientation === 'long_format' ? '1080xAuto' : '1080x1350';
            loadStudioStandingsData(false);
            return;
          }
          const tpl = MEDIA_STUDIO_TEMPLATES.find(t => t.id === el.value);
          if (tpl) {
            studioState.headline = tpl.defaultHeadline;
            studioState.subtitle = tpl.defaultSubtitle;
            studioState.horizon = tpl.defaultHorizon;
            if (tpl.defaultDimensions) studioState.dimensions = tpl.defaultDimensions;
          }
          refreshStudioFeed(true);
          return;
        }
        if (field === 'standingsSlug' || field === 'standingsSeason') {
          loadStudioStandingsData(false);
          return;
        }
        if (['source', 'kbSource', 'country', 'competition', 'market', 'horizon', 'timezone', 'baseDate', 'search'].includes(field)) {
          if (field === 'country') studioState.competition = 'all';
          refreshStudioFeed(field === 'source' || field === 'competition' || field === 'country' || field === 'baseDate' || field === 'timezone');
          return;
        }
        paintStudio();
      });
    });

    // Toggles
    studioContainerRef.querySelectorAll('[data-ms-toggle]').forEach(el => {
      const field = el.getAttribute('data-ms-toggle');
      el.addEventListener('change', () => {
        studioState[field] = Boolean(el.checked);
        paintStudio();
      });
    });

    // Channel checkboxes
    studioContainerRef.querySelectorAll('[data-ms-channel]').forEach(el => {
      const ch = el.getAttribute('data-ms-channel');
      el.addEventListener('change', () => {
        const set = new Set(studioState.selectedChannels);
        if (el.checked) set.add(ch);
        else set.delete(ch);
        studioState.selectedChannels = Array.from(set);
        paintStudio();
      });
    });

    // Caption tab switching & editor
    studioContainerRef.querySelectorAll('[data-ms-caption-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        studioState.activeCaptionChannel = btn.getAttribute('data-ms-caption-tab');
        paintStudio();
      });
    });
    const capEditor = studioContainerRef.querySelector('[data-ms-caption-editor]');
    if (capEditor) {
      capEditor.addEventListener('input', () => {
        studioState.captions[studioState.activeCaptionChannel] = capEditor.value;
      });
    }

    // Bottom tabs
    studioContainerRef.querySelectorAll('[data-ms-bottom-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        studioState.activeBottomTab = btn.getAttribute('data-ms-bottom-tab');
        paintStudio();
      });
    });

    // Add candidate fixture
    studioContainerRef.querySelectorAll('[data-ms-add-fixture]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fid = btn.getAttribute('data-ms-add-fixture');
        const pool = [
          ...((studioState.feed && studioState.feed.upcomingCandidates) || []),
          ...((studioState.feed && studioState.feed.liveCandidates) || [])
        ];
        const found = pool.find(c => c.fixtureId === fid);
        if (found && !studioState.selections.some(s => s.fixtureId === fid)) {
          const built = buildSelectionFromCandidate(found);
          if (studioState.source === 'MANUAL') {
            built.source = 'MANUAL';
            built.sourceLabel = 'MANUAL SELECTION';
            built.isManual = true;
          }
          studioState.selections.push(built);
          studioState.captions = buildLocalCaptionsFallback();
          paintStudio();
          triggerCrestPreloadForSelections();
        }
      });
    });

    // Per-selection market override (unified with CentralMarketsRegistry — NEVER invents unavailable odds!)
    studioContainerRef.querySelectorAll('[data-ms-market-idx]').forEach(sel => {
      sel.addEventListener('change', () => {
        const idx = parseInt(sel.getAttribute('data-ms-market-idx'), 10);
        const item = studioState.selections[idx];
        if (!item) return;
        const chosenVal = sel.value;

        // 1. Check exact fixture-available provider market first (handles explicit sub-outcomes like dnb_home, dnb_away, uo25_under)
        const directAvail = (item.availableMarkets || []).find(
          x => String(x.marketId || '').toLowerCase() === String(chosenVal || '').toLowerCase()
        );

        if (directAvail) {
          item.marketId = directAvail.marketId;
          item.marketLabel = directAvail.label;
          item.marketShortLabel = directAvail.shortLabel;
          item.odds = validOdds(directAvail.odds);
          item.oddsProvider = directAvail.oddsProvider || item.oddsProvider || null;
          item.oddsTimestamp = directAvail.oddsTimestamp || item.oddsTimestamp || null;
          item.marketUnavailable = !item.odds;
        } else if (root.CentralMarketsRegistry && typeof root.CentralMarketsRegistry.resolveFixtureMarketState === 'function') {
          const st = root.CentralMarketsRegistry.resolveFixtureMarketState(chosenVal, item);
          if (!st) return;
          item.marketId = st.marketId;
          item.marketLabel = st.label;
          item.marketShortLabel = st.shortLabel;
          item.odds = st.available ? st.odds : null; // STRICT: never fabricates unavailable odds!
          item.oddsProvider = st.available ? st.oddsProvider : null;
          item.oddsTimestamp = st.available ? st.oddsTimestamp : null;
          item.marketUnavailable = !st.available;
        } else {
          return;
        }

        item.source = 'MANUAL';
        item.sourceLabel = 'MANUAL SELECTION';
        item.isManual = true;
        studioState.captions = buildLocalCaptionsFallback();
        paintStudio();
      });
    });

    // Reorder & remove
    studioContainerRef.querySelectorAll('[data-ms-move-up]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.getAttribute('data-ms-move-up'), 10);
        if (i > 0) {
          const tmp = studioState.selections[i - 1];
          studioState.selections[i - 1] = studioState.selections[i];
          studioState.selections[i] = tmp;
          paintStudio();
        }
      });
    });
    studioContainerRef.querySelectorAll('[data-ms-move-down]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.getAttribute('data-ms-move-down'), 10);
        if (i < studioState.selections.length - 1) {
          const tmp = studioState.selections[i + 1];
          studioState.selections[i + 1] = studioState.selections[i];
          studioState.selections[i] = tmp;
          paintStudio();
        }
      });
    });
    studioContainerRef.querySelectorAll('[data-ms-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.getAttribute('data-ms-remove'), 10);
        studioState.selections.splice(i, 1);
        studioState.captions = buildLocalCaptionsFallback();
        paintStudio();
      });
    });

    // Primary action buttons
    const onAct = (act, fn) => {
      const btn = studioContainerRef.querySelector(`[data-ms-action="${act}"]`);
      if (btn) btn.addEventListener('click', fn);
    };

    async function loadStudioStandingsData(forceRefresh = false) {
      studioState.loadingStandings = true;
      studioState.standingsLogoAudit = null;
      paintStudio();
      try {
        if (studioState.template === 'multi_competition_standings') {
          const res = await fetch('/api/standings?mode=multi&slugs=eng.1,esp.1,ita.1,ger.1,fra.1&top=5');
          if (res.ok) {
            const j = await res.json();
            studioState.multiStandingsData = Array.isArray(j.competitions) ? j.competitions : [];
          }
        } else {
          const p = new URLSearchParams({ slug: studioState.standingsSlug || 'eng.1', includeStats: '1', includeLeaders: '1' });
          if (studioState.standingsSeason) p.set('season', studioState.standingsSeason);
          if (forceRefresh) p.set('nocache', '1');
          const res = await fetch(`/api/standings?${p.toString()}`);
          if (res.ok) studioState.standingsData = await res.json();
        }
        const sr = getStandingsRenderer();
        if (sr) {
          const cap = sr.generateStandingsCaption({
            template: studioState.template,
            standingsData: studioState.standingsData || {},
            seasonOverride: studioState.standingsSeason,
            matchweekOverride: studioState.standingsMatchweek
          });
          studioState.captions = {
            telegram: cap.fullCaption,
            x: cap.xCaption,
            facebook: cap.fullCaption,
            instagram: cap.fullCaption,
            youtube: cap.fullCaption,
            tiktok: cap.xCaption
          };
          if (typeof sr.preloadStandingsCrestsAsDataUris === 'function') {
            const loaded = await sr.preloadStandingsCrestsAsDataUris(
              studioState.standingsData || {},
              studioState.multiStandingsData || []
            );
            if (loaded && typeof loaded === 'object') {
              studioState.inlineCrestMap = { ...studioState.inlineCrestMap, ...loaded };
              if (loaded.__audit) studioState.standingsLogoAudit = loaded.__audit;
            }
          }
        }
      } catch (e) {
        studioState.error = 'Unable to retrieve verified standings right now.';
      } finally {
        studioState.loadingStandings = false;
        paintStudio();
      }
    }

    onAct('refresh-standings', () => loadStudioStandingsData(true));
    onAct('refresh-feed', () => refreshStudioFeed(false));
    onAct('autofill-slate', () => { autoPopulateInitialSlate(); studioState.captions = buildLocalCaptionsFallback(); paintStudio(); triggerCrestPreloadForSelections(); });
    onAct('clear-slate', () => { studioState.selections = []; paintStudio(); });
    onAct('prev-page', () => { studioState.activePageIdx = Math.max(0, studioState.activePageIdx - 1); paintStudio(); });
    onAct('next-page', () => { studioState.activePageIdx = Math.min(renderOut.pages.length - 1, studioState.activePageIdx + 1); paintStudio(); });
    onAct('regen-captions', () => syncServerCaptions());
    onAct('copy-caption', async () => {
      try {
        await navigator.clipboard.writeText(studioState.captions[studioState.activeCaptionChannel] || '');
        studioState.notice = `Copied ${studioState.activeCaptionChannel.toUpperCase()} caption to clipboard.`;
        paintStudio();
      } catch (e) {}
    });

    const ensureFreshCrestPage = async ({ embedOnly = true } = {}) => {
      try {
        if (isStandingsGraphicTemplate(studioState.template) && getStandingsRenderer()) {
          const loaded = await getStandingsRenderer().preloadStandingsCrestsAsDataUris(studioState.standingsData || {}, studioState.multiStandingsData || []);
          if (loaded && Object.keys(loaded).length > 0) {
            studioState.inlineCrestMap = { ...studioState.inlineCrestMap, ...loaded };
            if (loaded.__audit) studioState.standingsLogoAudit = loaded.__audit;
          }
        } else {
          const loaded = await preloadOfficialCrests(studioState.selections);
          if (loaded && Object.keys(loaded).length > 0) {
            studioState.inlineCrestMap = { ...studioState.inlineCrestMap, ...loaded };
          }
        }
      } catch (e) {}
      const fresh = renderStudioGraphicPages({
        template: studioState.template,
        headline: studioState.headline,
        subtitle: studioState.subtitle,
        timezone: studioState.timezone,
        baseDate: studioState.baseDate || '',
        dimensions: studioState.dimensions,
        themeId: studioState.themeId,
        showOdds: studioState.showOdds,
        showProbability: studioState.showProbability,
        showTotalOdds: studioState.showTotalOdds,
        showCompetitionBranding: studioState.showCompetitionBranding,
        todayIso: studioState.feed && studioState.feed.todayIso,
        tomorrowIso: studioState.feed && studioState.feed.tomorrowIso,
        nextTomorrowIso: studioState.feed && studioState.feed.nextTomorrowIso,
        inlineCrestMap: studioState.inlineCrestMap,
        embedOnly: Boolean(embedOnly),
        selections: studioState.selections,
        standingsData: studioState.standingsData,
        multiCompetitions: studioState.multiStandingsData,
        standingsSeason: studioState.standingsSeason,
        standingsMatchweek: studioState.standingsMatchweek
      });
      return fresh.pages[studioState.activePageIdx] || fresh.pages[0] || currentPage;
    };

    const runStudioPngExport = async (forceMobileSheet = false) => {
      if (studioState.exportingFormat) return;
      const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
      studioState.exportingFormat = 'PNG';
      studioState.error = null;
      studioState.notice = '⏳ Embedding official club logos & rendering high-resolution PNG…';
      paintStudio();
      try {
        const targetPage = await ensureFreshCrestPage({ embedOnly: true });
        const filename = `deeppredictbet_${studioState.template}_slide${targetPage.pageNumber}.png`;
        if (exporter && typeof exporter.runLockedExport === 'function') {
          await exporter.runLockedExport('PNG', async () => {
            return exporter.svgToPngBlob(targetPage.svg, targetPage.width, targetPage.height, { bgColor: '#040914' });
          }, {
            filename,
            width: targetPage.width,
            height: targetPage.height,
            title: studioState.headline || 'DeepPredictBet Graphic',
            forceMobileSheet: Boolean(forceMobileSheet),
            onStatus: (msg, tone) => {
              if (tone === 'error') { studioState.error = msg; studioState.notice = null; }
              else { studioState.notice = msg; studioState.error = null; }
            }
          });
        } else {
          const pngDataUrl = await exportSvgToPngDataUrl(targetPage.svg, targetPage.width, targetPage.height);
          triggerDownload(pngDataUrl, filename);
          studioState.notice = `Downloaded ${filename} (${targetPage.width}×${targetPage.height}px PNG with official club crests).`;
        }
      } catch (err) {
        studioState.error = `PNG export failed: ${err.message}`;
        studioState.notice = null;
      } finally {
        studioState.exportingFormat = null;
        paintStudio();
      }
    };

    const runStudioSvgExport = async (forceMobileSheet = false) => {
      if (studioState.exportingFormat) return;
      const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
      studioState.exportingFormat = 'SVG';
      studioState.error = null;
      studioState.notice = '⏳ Embedding official club logos into standalone SVG…';
      paintStudio();
      try {
        const targetPage = await ensureFreshCrestPage({ embedOnly: true });
        const filename = `deeppredictbet_${studioState.template}_slide${targetPage.pageNumber}.svg`;
        if (exporter && typeof exporter.runLockedExport === 'function') {
          await exporter.runLockedExport('SVG', async () => {
            const blob = exporter.createSvgBlob(targetPage.svg, targetPage.width, targetPage.height);
            return { blob, width: targetPage.width, height: targetPage.height };
          }, {
            filename,
            width: targetPage.width,
            height: targetPage.height,
            title: `${studioState.headline || 'DeepPredictBet Graphic'} (SVG)`,
            forceMobileSheet: Boolean(forceMobileSheet),
            onStatus: (msg, tone) => {
              if (tone === 'error') { studioState.error = msg; studioState.notice = null; }
              else { studioState.notice = msg; studioState.error = null; }
            }
          });
        } else {
          const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${targetPage.svg}`], { type: 'image/svg+xml;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          triggerDownload(url, filename);
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          studioState.notice = `Downloaded ${filename} (${targetPage.width}×${targetPage.height} with official club crests).`;
        }
      } catch (err) {
        studioState.error = `SVG export failed: ${err.message}`;
        studioState.notice = null;
      } finally {
        studioState.exportingFormat = null;
        paintStudio();
      }
    };

    onAct('download-svg', () => runStudioSvgExport(false));
    onAct('download-png', () => runStudioPngExport(false));
    onAct('share-png', () => runStudioPngExport(true));

    onAct('save-draft', async () => {
      try {
        const res = await fetch('/api/admin/media-studio', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({
            action: 'SAVE_DRAFT',
            template: studioState.template,
            headline: studioState.headline,
            subtitle: studioState.subtitle,
            timezone: studioState.timezone,
            dimensions: studioState.dimensions,
            themeId: studioState.themeId,
            showOdds: studioState.showOdds,
            showProbability: studioState.showProbability,
            showTotalOdds: studioState.showTotalOdds,
            selections: studioState.selections,
            captions: studioState.captions,
            channels: studioState.selectedChannels
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save draft');
        studioState.drafts = data.drafts || studioState.drafts;
        studioState.notice = 'Draft saved securely to Cloudflare KV.';
        studioState.error = null;
      } catch (err) {
        studioState.error = err.message;
      }
      paintStudio();
    });

    onAct('publish-now', async () => {
      try {
        const targetPage = await ensureFreshCrestPage();
        let pngDataUrl = '';
        try { pngDataUrl = await exportSvgToPngDataUrl(targetPage.svg, targetPage.width, targetPage.height); } catch (e) { pngDataUrl = svgToUtf8DataUrl(targetPage.svg); }
        const res = await fetch('/api/admin/media-studio', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({
            action: 'PUBLISH_NOW',
            template: studioState.template,
            headline: studioState.headline,
            subtitle: studioState.subtitle,
            timezone: studioState.timezone,
            dimensions: studioState.dimensions,
            selections: studioState.selections,
            captions: studioState.captions,
            channels: studioState.selectedChannels,
            telegramTarget: studioState.telegramTarget,
            showOdds: studioState.showOdds,
            showTotalOdds: studioState.showTotalOdds,
            graphicDataUrl: pngDataUrl
          })
        });
        const data = await res.json();
        if (data.record) studioState.history.unshift(data.record);
        if (!res.ok && !data.record) throw new Error(data.error || `HTTP ${res.status}`);
        studioState.notice = data.success
          ? `Published verified graphic! Immutable Snapshot: ${String(data.record?.snapshotHash || '').slice(0, 12)}`
          : (data.error || `Publication status: ${data.record?.overallStatus || 'MANUAL_REQUIRED'}`);
        studioState.error = null;
        studioState.activeBottomTab = 'history';
      } catch (err) {
        studioState.error = err.message;
      }
      paintStudio();
    });

    onAct('schedule-pub', async () => {
      if (!studioState.scheduledAt) {
        studioState.error = 'Choose a future date and time before scheduling.';
        paintStudio();
        return;
      }
      try {
        let pngDataUrl = '';
        try { pngDataUrl = await exportSvgToPngDataUrl(currentPage.svg, currentPage.width, currentPage.height); } catch (e) { pngDataUrl = svgToUtf8DataUrl(currentPage.svg); }
        const res = await fetch('/api/admin/media-studio', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({
            action: 'SCHEDULE',
            scheduledAt: new Date(studioState.scheduledAt).toISOString(),
            template: studioState.template,
            headline: studioState.headline,
            subtitle: studioState.subtitle,
            timezone: studioState.timezone,
            dimensions: studioState.dimensions,
            selections: studioState.selections,
            captions: studioState.captions,
            channels: studioState.selectedChannels,
            graphicDataUrl: pngDataUrl
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to schedule publication');
        studioState.schedule = data.schedule || studioState.schedule;
        studioState.notice = `Scheduled publication for ${studioState.scheduledAt}.`;
        studioState.error = null;
        studioState.activeBottomTab = 'schedule';
      } catch (err) {
        studioState.error = err.message;
      }
      paintStudio();
    });

    // Draft load/delete, job cancel, retry failed
    studioContainerRef.querySelectorAll('[data-ms-load-draft]').forEach(btn => {
      btn.addEventListener('click', () => {
        const d = studioState.drafts.find(x => x.draftId === btn.getAttribute('data-ms-load-draft'));
        if (!d) return;
        Object.assign(studioState, {
          template: d.template || studioState.template,
          headline: d.headline || studioState.headline,
          subtitle: d.subtitle || '',
          timezone: d.timezone || 'WAT',
          dimensions: d.dimensions || '1080x1350',
          themeId: d.themeId || 'auto',
          showOdds: d.showOdds !== false,
          showProbability: Boolean(d.showProbability),
          showTotalOdds: d.showTotalOdds !== false,
          selections: Array.isArray(d.selections) ? d.selections : [],
          captions: d.captions || studioState.captions,
          selectedChannels: Array.isArray(d.channels) ? d.channels : ['telegram'],
          notice: `Loaded draft "${d.headline}".`
        });
        paintStudio();
      });
    });

    studioContainerRef.querySelectorAll('[data-ms-delete-draft]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const draftId = btn.getAttribute('data-ms-delete-draft');
        const res = await fetch('/api/admin/media-studio', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({ action: 'DELETE_DRAFT', draftId })
        });
        const data = await res.json();
        if (data.success) studioState.drafts = data.drafts || [];
        paintStudio();
      });
    });

    studioContainerRef.querySelectorAll('[data-ms-cancel-job]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const jobId = btn.getAttribute('data-ms-cancel-job');
        const res = await fetch('/api/admin/media-studio', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({ action: 'CANCEL_SCHEDULED', jobId })
        });
        const data = await res.json();
        if (data.success) {
          studioState.schedule = data.schedule || [];
          studioState.notice = 'Scheduled publication cancelled.';
        }
        paintStudio();
      });
    });

    studioContainerRef.querySelectorAll('[data-ms-retry-log]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const logId = btn.getAttribute('data-ms-retry-log');
        const res = await fetch('/api/admin/media-studio', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({ action: 'RETRY_FAILED', logId })
        });
        const data = await res.json();
        if (data.success) {
          studioState.notice = `Retried failed channel(s): ${(data.retriedChannels || []).join(', ')}.`;
          refreshStudioFeed(false);
        } else {
          studioState.error = data.error || 'Retry failed.';
          paintStudio();
        }
      });
    });
  }

  function renderSelectionsMediaStudio(container, options = {}) {
    if (!container) return;
    studioContainerRef = container;
    if (options.initialFeed) {
      studioState.feed = options.initialFeed;
      studioState.capabilityMatrix = options.initialFeed.capabilityMatrix || {};
      studioState.drafts = options.initialFeed.drafts || [];
      studioState.schedule = options.initialFeed.schedule || [];
      studioState.history = options.initialFeed.history || [];
      if (options.inlineCrestMap && typeof options.inlineCrestMap === 'object') {
        studioState.inlineCrestMap = { ...studioState.inlineCrestMap, ...options.inlineCrestMap };
      }
      autoPopulateInitialSlate();
      studioState.captions = buildLocalCaptionsFallback();
      paintStudio();
      if (!options.skipCrestPreload) triggerCrestPreloadForSelections();
      return;
    }
    paintStudio();
    refreshStudioFeed(true);
  }

  // Auto-refresh Media Studio dropdowns whenever the shared CentralMarketsRegistry changes dynamically
  if (root.CentralMarketsRegistry && typeof root.CentralMarketsRegistry.subscribe === 'function') {
    root.CentralMarketsRegistry.subscribe(() => {
      if (studioContainerRef) paintStudio();
    });
  } else if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('deeppredict:markets-updated', () => {
      if (studioContainerRef) paintStudio();
    });
  }

  // Export cleanly on window / module
  const api = {
    OFFICIAL_BRAND_COLORS,
    MEDIA_STUDIO_TEMPLATES,
    STANDINGS_GRAPHIC_TEMPLATES: getStandingsRenderer() ? getStandingsRenderer().STANDINGS_GRAPHIC_TEMPLATES : {},
    EXPORT_DIMENSIONS,
    TIMEZONE_OPTIONS,
    formatKoClient,
    formatPrettyDate,
    formatCompactDate,
    resolveGroupedDateHeading,
    shiftIsoDateClient,
    validateOfficialClubCrestClient,
    resolveOfficialClubCrestUrl,
    preloadOfficialCrests,
    computeDailyCombinedOddsClient,
    renderStudioGraphicPages,
    exportSvgToPngDataUrl,
    svgToUtf8DataUrl,
    renderSelectionsMediaStudio,
    getState: () => ({ ...studioState })
  };

  root.SelectionsMediaStudioEngine = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
