/**
 * DeepPredictBet — Competition-Specific Visual Theme Registry,
 * Stage/Matchday Intelligence, Kickoff-Time Grouping & Adaptive Graphics Engine
 *
 * Shared engine integrated into BOTH:
 *  - Completed Results Graphics Generator (js/resultsCentreEngine.js)
 *  - League-Specific Fixtures Graphics Generator (js/leagueFixturesGraphics.js)
 *
 * Capabilities:
 *  - Stable Competition ID -> Visual Theme auto-detection (never relies on fuzzy names when ID exists)
 *  - 10 Configurable DeepPredictBet Brand Themes (UEFA Europa League Orange/Black,
 *    UEFA Conference League Green/Black, UEFA Champions League Midnight/Silver,
 *    Serie A Blue/Navy, Premier League Purple/Navy, Bundesliga Red/Black,
 *    LaLiga Red/Navy, Ligue 1 Blue/Navy, Saudi Pro League Green/Gold, DeepPredictBet Signature)
 *  - Admin Theme Override support ('auto' or any named theme)
 *  - Structured League Phase & Matchday Intelligence (NEVER fabricates matchdays or seasons)
 *  - Timezone-aware Kickoff-Time Grouping (e.g. 15:30, 17:45, 20:00) for BOTH Fixtures & Results
 *  - Adaptive 1-column / 2-column Broadcast Layout + Auto Multi-Page Pagination (Zero unreadable compression)
 *  - Supports all 5 export dimensions: 1080x1080, 1080x1350, 1080x1920, 1920x1080, Long-Format (1080xAuto)
 */

(function (root) {
  'use strict';

  // ==========================================================================
  // 1. CONFIGURABLE COMPETITION VISUAL THEME REGISTRY (SECTION C)
  // ==========================================================================

  const COMPETITION_VISUAL_THEMES = {
    uel_orange_black: {
      id: 'uel_orange_black',
      label: 'UEFA Europa League (Orange / Black)',
      competitionName: 'UEFA Europa League',
      competitionIds: [3],
      slugs: ['uefa.europa'],
      bgStart: '#06070a',
      bgMid: '#0d0f15',
      bgEnd: '#050608',
      primary: '#ff6b00',
      primaryBright: '#ff8a1f',
      secondary: '#f97316',
      glowColor: '#ff6b00',
      ribbonColor: '#ff6b00',
      ribbonSecondary: '#fb923c',
      cardBg: 'rgba(15, 17, 23, 0.94)',
      cardBorder: 'rgba(255, 107, 0, 0.34)',
      pillBgStart: '#2a1205',
      pillBgEnd: '#140903',
      pillText: '#ffffff',
      stageBadgeBg: '#ff6b00',
      stageBadgeText: '#06070a',
      slotBg: 'rgba(255, 107, 0, 0.18)',
      slotBorder: '#ff6b00',
      slotText: '#ff9e44',
      trophyStyle: 'europa_chalice',
      defaultStageHeading: 'LEAGUE PHASE',
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png'
    },
    uecl_green_black: {
      id: 'uecl_green_black',
      label: 'UEFA Conference League (Green / Black)',
      competitionName: 'UEFA Conference League',
      competitionIds: [848],
      slugs: ['uefa.europa.conf'],
      bgStart: '#050908',
      bgMid: '#0a1410',
      bgEnd: '#040706',
      primary: '#00e676',
      primaryBright: '#34d399',
      secondary: '#10b981',
      glowColor: '#00e676',
      ribbonColor: '#00e676',
      ribbonSecondary: '#10b981',
      cardBg: 'rgba(11, 20, 16, 0.94)',
      cardBorder: 'rgba(0, 230, 118, 0.34)',
      pillBgStart: '#05291a',
      pillBgEnd: '#03150e',
      pillText: '#ffffff',
      stageBadgeBg: '#00e676',
      stageBadgeText: '#04120b',
      slotBg: 'rgba(0, 230, 118, 0.16)',
      slotBorder: '#00e676',
      slotText: '#4ade80',
      trophyStyle: 'conference_column',
      defaultStageHeading: 'LEAGUE PHASE',
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/20296.png'
    },
    ucl_midnight_silver: {
      id: 'ucl_midnight_silver',
      label: 'UEFA Champions League (Midnight Blue / Silver)',
      competitionName: 'UEFA Champions League',
      competitionIds: [2],
      slugs: ['uefa.champions'],
      bgStart: '#04081a',
      bgMid: '#0b163d',
      bgEnd: '#040714',
      primary: '#3b82f6',
      primaryBright: '#93c5fd',
      secondary: '#cbd5e1',
      glowColor: '#2563eb',
      ribbonColor: '#3b82f6',
      ribbonSecondary: '#e2e8f0',
      cardBg: 'rgba(11, 21, 52, 0.92)',
      cardBorder: 'rgba(148, 163, 184, 0.38)',
      pillBgStart: '#172554',
      pillBgEnd: '#0a122e',
      pillText: '#ffffff',
      stageBadgeBg: '#e2e8f0',
      stageBadgeText: '#0b163d',
      slotBg: 'rgba(59, 130, 246, 0.20)',
      slotBorder: '#93c5fd',
      slotText: '#e2e8f0',
      trophyStyle: 'champions_cup',
      defaultStageHeading: 'LEAGUE PHASE',
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2.png'
    },
    serie_a_blue_navy: {
      id: 'serie_a_blue_navy',
      label: 'Serie A (Blue / Dark Navy)',
      competitionName: 'Serie A',
      competitionIds: [135],
      slugs: ['ita.1'],
      bgStart: '#050b1a',
      bgMid: '#0a1936',
      bgEnd: '#040915',
      primary: '#0284c7',
      primaryBright: '#38bdf8',
      secondary: '#2563eb',
      glowColor: '#0284c7',
      ribbonColor: '#0284c7',
      ribbonSecondary: '#38bdf8',
      cardBg: 'rgba(11, 24, 50, 0.92)',
      cardBorder: 'rgba(56, 189, 248, 0.34)',
      pillBgStart: '#0c2c52',
      pillBgEnd: '#071830',
      pillText: '#ffffff',
      stageBadgeBg: '#38bdf8',
      stageBadgeText: '#050b1a',
      slotBg: 'rgba(56, 189, 248, 0.16)',
      slotBorder: '#38bdf8',
      slotText: '#7dd3fc',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png'
    },
    premier_league_purple_navy: {
      id: 'premier_league_purple_navy',
      label: 'Premier League (Purple / Dark Navy)',
      competitionName: 'Premier League',
      competitionIds: [39],
      slugs: ['eng.1'],
      bgStart: '#0c061c',
      bgMid: '#180c36',
      bgEnd: '#080514',
      primary: '#8b5cf6',
      primaryBright: '#c084fc',
      secondary: '#ec4899',
      glowColor: '#7c3aed',
      ribbonColor: '#8b5cf6',
      ribbonSecondary: '#00ff87',
      cardBg: 'rgba(22, 13, 46, 0.93)',
      cardBorder: 'rgba(167, 139, 250, 0.36)',
      pillBgStart: '#2e1065',
      pillBgEnd: '#190a38',
      pillText: '#ffffff',
      stageBadgeBg: '#a855f7',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(139, 92, 246, 0.22)',
      slotBorder: '#c084fc',
      slotText: '#e9d5ff',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png'
    },
    bundesliga_red_black: {
      id: 'bundesliga_red_black',
      label: 'Bundesliga (Red / Black)',
      competitionName: 'Bundesliga',
      competitionIds: [78],
      slugs: ['ger.1'],
      bgStart: '#090607',
      bgMid: '#160a0c',
      bgEnd: '#060506',
      primary: '#dc2626',
      primaryBright: '#f87171',
      secondary: '#ef4444',
      glowColor: '#dc2626',
      ribbonColor: '#dc2626',
      ribbonSecondary: '#f87171',
      cardBg: 'rgba(22, 12, 14, 0.94)',
      cardBorder: 'rgba(239, 68, 68, 0.36)',
      pillBgStart: '#3d0c10',
      pillBgEnd: '#1c0709',
      pillText: '#ffffff',
      stageBadgeBg: '#dc2626',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(220, 38, 38, 0.20)',
      slotBorder: '#ef4444',
      slotText: '#fca5a5',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/10.png'
    },
    laliga_red_navy: {
      id: 'laliga_red_navy',
      label: 'LaLiga (Red / Dark Navy)',
      competitionName: 'LaLiga',
      competitionIds: [140],
      slugs: ['esp.1'],
      bgStart: '#080c1c',
      bgMid: '#121830',
      bgEnd: '#060914',
      primary: '#ff4b4b',
      primaryBright: '#fb7185',
      secondary: '#ef4444',
      glowColor: '#ff4b4b',
      ribbonColor: '#ff4b4b',
      ribbonSecondary: '#fb7185',
      cardBg: 'rgba(15, 22, 42, 0.93)',
      cardBorder: 'rgba(255, 75, 75, 0.36)',
      pillBgStart: '#3a1019',
      pillBgEnd: '#190c1c',
      pillText: '#ffffff',
      stageBadgeBg: '#ff4b4b',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(255, 75, 75, 0.18)',
      slotBorder: '#ff4b4b',
      slotText: '#fda4af',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/15.png'
    },
    ligue1_blue_navy: {
      id: 'ligue1_blue_navy',
      label: 'Ligue 1 (Blue / Dark Navy)',
      competitionName: 'Ligue 1',
      competitionIds: [61],
      slugs: ['fra.1'],
      bgStart: '#061024',
      bgMid: '#0c1e42',
      bgEnd: '#040a18',
      primary: '#2563eb',
      primaryBright: '#60a5fa',
      secondary: '#38bdf8',
      glowColor: '#2563eb',
      ribbonColor: '#2563eb',
      ribbonSecondary: '#60a5fa',
      cardBg: 'rgba(12, 26, 54, 0.93)',
      cardBorder: 'rgba(96, 165, 250, 0.35)',
      pillBgStart: '#172e64',
      pillBgEnd: '#0b1838',
      pillText: '#ffffff',
      stageBadgeBg: '#3b82f6',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(37, 99, 235, 0.22)',
      slotBorder: '#60a5fa',
      slotText: '#bfdbfe',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/9.png'
    },
    saudi_green_gold: {
      id: 'saudi_green_gold',
      label: 'Saudi Pro League (Green / Gold)',
      competitionName: 'Saudi Pro League',
      competitionIds: [307],
      slugs: ['ksa.1'],
      bgStart: '#05120d',
      bgMid: '#0b241a',
      bgEnd: '#040c09',
      primary: '#10b981',
      primaryBright: '#f59e0b',
      secondary: '#fbbf24',
      glowColor: '#059669',
      ribbonColor: '#10b981',
      ribbonSecondary: '#fbbf24',
      cardBg: 'rgba(10, 28, 21, 0.94)',
      cardBorder: 'rgba(251, 191, 36, 0.36)',
      pillBgStart: '#123626',
      pillBgEnd: '#091f16',
      pillText: '#ffffff',
      stageBadgeBg: '#f59e0b',
      stageBadgeText: '#05120d',
      slotBg: 'rgba(245, 158, 11, 0.16)',
      slotBorder: '#fbbf24',
      slotText: '#fde68a',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/307.png'
    },
    serie_b_blue_gold: {
      id: 'serie_b_blue_gold',
      label: 'Serie B (Blue / Gold)',
      competitionName: 'Serie B',
      competitionIds: [136],
      slugs: ['ita.2'],
      bgStart: '#050c1d',
      bgMid: '#0b1b3a',
      bgEnd: '#040914',
      primary: '#0284c7',
      primaryBright: '#fbbf24',
      secondary: '#f59e0b',
      glowColor: '#0284c7',
      ribbonColor: '#0284c7',
      ribbonSecondary: '#f59e0b',
      cardBg: 'rgba(10, 22, 46, 0.93)',
      cardBorder: 'rgba(251, 191, 36, 0.36)',
      pillBgStart: '#0c284a',
      pillBgEnd: '#081830',
      pillText: '#ffffff',
      stageBadgeBg: '#f59e0b',
      stageBadgeText: '#050c1d',
      slotBg: 'rgba(245, 158, 11, 0.16)',
      slotBorder: '#fbbf24',
      slotText: '#fde68a',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/136.png'
    },
    bundesliga2_red_navy: {
      id: 'bundesliga2_red_navy',
      label: '2. Bundesliga (Red / Dark Navy)',
      competitionName: '2. Bundesliga',
      competitionIds: [79],
      slugs: ['ger.2'],
      bgStart: '#070b18',
      bgMid: '#121830',
      bgEnd: '#050812',
      primary: '#dc2626',
      primaryBright: '#f87171',
      secondary: '#38bdf8',
      glowColor: '#dc2626',
      ribbonColor: '#dc2626',
      ribbonSecondary: '#3b82f6',
      cardBg: 'rgba(15, 21, 40, 0.94)',
      cardBorder: 'rgba(239, 68, 68, 0.38)',
      pillBgStart: '#36101b',
      pillBgEnd: '#14172b',
      pillText: '#ffffff',
      stageBadgeBg: '#dc2626',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(220, 38, 38, 0.18)',
      slotBorder: '#ef4444',
      slotText: '#fca5a5',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/79.png'
    },
    primeira_liga_green_navy: {
      id: 'primeira_liga_green_navy',
      label: 'Primeira Liga (Green / Dark Navy)',
      competitionName: 'Primeira Liga',
      competitionIds: [94],
      slugs: ['por.1'],
      bgStart: '#050d1c',
      bgMid: '#0a1f2c',
      bgEnd: '#040914',
      primary: '#16a34a',
      primaryBright: '#4ade80',
      secondary: '#22c55e',
      glowColor: '#16a34a',
      ribbonColor: '#16a34a',
      ribbonSecondary: '#38bdf8',
      cardBg: 'rgba(10, 24, 40, 0.93)',
      cardBorder: 'rgba(34, 197, 94, 0.36)',
      pillBgStart: '#0c3326',
      pillBgEnd: '#081b24',
      pillText: '#ffffff',
      stageBadgeBg: '#22c55e',
      stageBadgeText: '#04120b',
      slotBg: 'rgba(22, 163, 74, 0.18)',
      slotBorder: '#4ade80',
      slotText: '#86efac',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/94.png'
    },
    championship_blue_amber: {
      id: 'championship_blue_amber',
      label: 'EFL Championship / English Leagues (Blue / Amber)',
      competitionName: 'Championship',
      competitionIds: [40, 41, 42],
      slugs: ['eng.2', 'eng.3', 'eng.4'],
      bgStart: '#060c1f',
      bgMid: '#0d1b3e',
      bgEnd: '#040814',
      primary: '#2563eb',
      primaryBright: '#f59e0b',
      secondary: '#38bdf8',
      glowColor: '#1d4ed8',
      ribbonColor: '#2563eb',
      ribbonSecondary: '#f59e0b',
      cardBg: 'rgba(12, 23, 52, 0.93)',
      cardBorder: 'rgba(245, 158, 11, 0.34)',
      pillBgStart: '#172e64',
      pillBgEnd: '#0b1838',
      pillText: '#ffffff',
      stageBadgeBg: '#f59e0b',
      stageBadgeText: '#060c1f',
      slotBg: 'rgba(37, 99, 235, 0.20)',
      slotBorder: '#60a5fa',
      slotText: '#fde68a',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/40.png'
    },
    laliga2_coral_navy: {
      id: 'laliga2_coral_navy',
      label: 'LaLiga 2 / Segunda División (Coral / Dark Navy)',
      competitionName: 'LaLiga 2',
      competitionIds: [141],
      slugs: ['esp.2'],
      bgStart: '#080c1a',
      bgMid: '#121932',
      bgEnd: '#050812',
      primary: '#f43f5e',
      primaryBright: '#fb7185',
      secondary: '#38bdf8',
      glowColor: '#f43f5e',
      ribbonColor: '#f43f5e',
      ribbonSecondary: '#fb923c',
      cardBg: 'rgba(15, 22, 42, 0.93)',
      cardBorder: 'rgba(244, 63, 94, 0.36)',
      pillBgStart: '#381224',
      pillBgEnd: '#171024',
      pillText: '#ffffff',
      stageBadgeBg: '#f43f5e',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(244, 63, 94, 0.18)',
      slotBorder: '#fb7185',
      slotText: '#fda4af',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/141.png'
    },
    brasileirao_green_gold: {
      id: 'brasileirao_green_gold',
      label: 'Brasileirão Série A & B (Green / Gold)',
      competitionName: 'Brasileirão',
      competitionIds: [71, 72],
      slugs: ['bra.1', 'bra.2'],
      bgStart: '#04120b',
      bgMid: '#092416',
      bgEnd: '#040c08',
      primary: '#16a34a',
      primaryBright: '#facc15',
      secondary: '#eab308',
      glowColor: '#16a34a',
      ribbonColor: '#16a34a',
      ribbonSecondary: '#facc15',
      cardBg: 'rgba(9, 28, 18, 0.94)',
      cardBorder: 'rgba(250, 204, 21, 0.38)',
      pillBgStart: '#123822',
      pillBgEnd: '#091f13',
      pillText: '#ffffff',
      stageBadgeBg: '#facc15',
      stageBadgeText: '#04120b',
      slotBg: 'rgba(234, 179, 8, 0.16)',
      slotBorder: '#facc15',
      slotText: '#fef08a',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/71.png'
    },
    eredivisie_orange_navy: {
      id: 'eredivisie_orange_navy',
      label: 'Eredivisie (Orange / Dark Navy)',
      competitionName: 'Eredivisie',
      competitionIds: [88, 89],
      slugs: ['ned.1', 'ned.2'],
      bgStart: '#060c1c',
      bgMid: '#0d1a38',
      bgEnd: '#040814',
      primary: '#ea580c',
      primaryBright: '#fb923c',
      secondary: '#38bdf8',
      glowColor: '#ea580c',
      ribbonColor: '#ea580c',
      ribbonSecondary: '#38bdf8',
      cardBg: 'rgba(12, 22, 46, 0.93)',
      cardBorder: 'rgba(251, 146, 60, 0.36)',
      pillBgStart: '#3a1a0a',
      pillBgEnd: '#101a34',
      pillText: '#ffffff',
      stageBadgeBg: '#ea580c',
      stageBadgeText: '#ffffff',
      slotBg: 'rgba(234, 88, 12, 0.18)',
      slotBorder: '#fb923c',
      slotText: '#fed7aa',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: 'https://media.api-sports.io/football/leagues/88.png'
    },
    deeppredictbet_signature: {
      id: 'deeppredictbet_signature',
      label: 'DeepPredictBet Obsidian Signature',
      competitionName: 'Football Competition',
      competitionIds: [],
      slugs: [],
      bgStart: '#050a16',
      bgMid: '#0a1428',
      bgEnd: '#050914',
      primary: '#10b981',
      primaryBright: '#38bdf8',
      secondary: '#ef4444',
      glowColor: '#2563eb',
      ribbonColor: '#10b981',
      ribbonSecondary: '#38bdf8',
      cardBg: 'rgba(13, 23, 44, 0.92)',
      cardBorder: 'rgba(56, 189, 248, 0.30)',
      pillBgStart: '#0f2544',
      pillBgEnd: '#0a162c',
      pillText: '#ffffff',
      stageBadgeBg: '#38bdf8',
      stageBadgeText: '#050a16',
      slotBg: 'rgba(56, 189, 248, 0.16)',
      slotBorder: '#38bdf8',
      slotText: '#7dd3fc',
      trophyStyle: 'shield_emblem',
      defaultStageHeading: null,
      officialLogoUrl: ''
    }
  };

  // Strict O(1) lookup indexes built from stable competition IDs & canonical slugs
  const ID_TO_THEME = new Map();
  const SLUG_TO_THEME = new Map();
  for (const theme of Object.values(COMPETITION_VISUAL_THEMES)) {
    for (const cid of theme.competitionIds) ID_TO_THEME.set(Number(cid), theme);
    for (const sl of theme.slugs) SLUG_TO_THEME.set(String(sl).toLowerCase(), theme);
  }

  // Export Dimensions supporting Portrait, Square, Vertical, Landscape HD, and Long-Format
  const ADAPTIVE_DIMENSIONS = {
    square_1_1:          { id: 'square_1_1',          label: 'Square 1:1 (1080×1080)',          width: 1080, height: 1080, dynamicHeight: false },
    portrait_4_5:        { id: 'portrait_4_5',        label: 'Portrait 4:5 (1080×1350)',        width: 1080, height: 1350, dynamicHeight: false },
    vertical_9_16:       { id: 'vertical_9_16',       label: 'Vertical 9:16 (1080×1920)',       width: 1080, height: 1920, dynamicHeight: false },
    landscape_16_9:      { id: 'landscape_16_9',      label: 'Landscape 16:9 (1600×900)',       width: 1600, height: 900,  dynamicHeight: false },
    landscape_1920_1080: { id: 'landscape_1920_1080', label: 'Landscape HD (1920×1080)',        width: 1920, height: 1080, dynamicHeight: false },
    long_format:         { id: 'long_format',         label: 'Long-Format Auto Height (1080 × Auto) — Full Slate', width: 1080, height: 1800, dynamicHeight: true }
  };

  const TIMEZONE_SHORT = {
    UTC: 'UTC',
    'Africa/Lagos': 'WAT (UTC+1)',
    'Europe/London': 'GMT/BST',
    'Europe/Paris': 'CET/CEST',
    'Asia/Riyadh': 'AST (UTC+3)',
    'America/New_York': 'EST/EDT',
    local: 'LOCAL TIME'
  };

  // ==========================================================================
  // 2. STRICT STABLE-ID COMPETITION DETECTION & THEME RESOLUTION (SECTION C)
  // ==========================================================================

  /**
   * Resolves the visual theme for a competition strictly by:
   *  1) Explicit admin themeOverride (unless 'auto')
   *  2) Explicit template lock ('europa_league_phase' -> uel_orange_black, 'conference_league_phase' -> uecl_green_black)
   *  3) Stable numeric competitionId (NEVER uses approximate name matching when competitionId exists!)
   *  4) Canonical provider slug ('uefa.europa', 'uefa.europa.conf', etc.)
   *  5) Exact canonical name ONLY when neither ID nor slug was supplied
   */
  function resolveThemeForCompetition({ competitionId, slug, name, templateId, themeOverride } = {}) {
    // 1. Admin explicit override
    if (themeOverride && themeOverride !== 'auto' && COMPETITION_VISUAL_THEMES[themeOverride]) {
      return {
        ...COMPETITION_VISUAL_THEMES[themeOverride],
        resolvedBy: 'ADMIN_OVERRIDE',
        overrideActive: true
      };
    }

    // 2. Dedicated competition-specific templates when override is 'auto'
    if (templateId === 'europa_league_phase') {
      return { ...COMPETITION_VISUAL_THEMES.uel_orange_black, resolvedBy: 'TEMPLATE_EUROPA', overrideActive: false };
    }
    if (templateId === 'conference_league_phase') {
      return { ...COMPETITION_VISUAL_THEMES.uecl_green_black, resolvedBy: 'TEMPLATE_CONFERENCE', overrideActive: false };
    }

    // 3. Stable numeric competition ID FIRST (strictly isolates CAF ID 12 vs UEFA ID 2, UEL 3 vs UECL 848)
    const hasStableId = competitionId !== undefined && competitionId !== null && /^\d+$/.test(String(competitionId).trim());
    if (hasStableId) {
      const numericId = Number(competitionId);
      if (ID_TO_THEME.has(numericId)) {
        return { ...ID_TO_THEME.get(numericId), resolvedBy: `STABLE_ID:${numericId}`, overrideActive: false };
      }
      // Stable ID was explicitly supplied and is NOT one of the mapped themed leagues -> DO NOT fuzzy match by name!
      return { ...COMPETITION_VISUAL_THEMES.deeppredictbet_signature, resolvedBy: `STABLE_ID_UNMAPPED:${numericId}`, overrideActive: false };
    }

    // 4. Canonical provider slug
    const cleanSlug = String(slug || '').trim().toLowerCase();
    if (cleanSlug && SLUG_TO_THEME.has(cleanSlug)) {
      return { ...SLUG_TO_THEME.get(cleanSlug), resolvedBy: `SLUG:${cleanSlug}`, overrideActive: false };
    }

    // 5. Exact name fallback ONLY when no stable ID or slug was supplied
    const cleanName = String(name || '').trim().toLowerCase();
    if (cleanName) {
      if (cleanName === 'uefa europa league' || cleanName === 'europa league') {
        return { ...COMPETITION_VISUAL_THEMES.uel_orange_black, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'uefa conference league' || cleanName === 'uefa europa conference league' || cleanName === 'conference league') {
        return { ...COMPETITION_VISUAL_THEMES.uecl_green_black, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'uefa champions league') {
        return { ...COMPETITION_VISUAL_THEMES.ucl_midnight_silver, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'serie a' || cleanName === 'italian serie a') {
        return { ...COMPETITION_VISUAL_THEMES.serie_a_blue_navy, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'premier league' || cleanName === 'english premier league') {
        return { ...COMPETITION_VISUAL_THEMES.premier_league_purple_navy, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'bundesliga' || cleanName === 'german bundesliga') {
        return { ...COMPETITION_VISUAL_THEMES.bundesliga_red_black, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'laliga' || cleanName === 'la liga' || cleanName === 'spanish laliga') {
        return { ...COMPETITION_VISUAL_THEMES.laliga_red_navy, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'ligue 1' || cleanName === 'french ligue 1') {
        return { ...COMPETITION_VISUAL_THEMES.ligue1_blue_navy, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
      if (cleanName === 'saudi pro league') {
        return { ...COMPETITION_VISUAL_THEMES.saudi_green_gold, resolvedBy: 'EXACT_NAME', overrideActive: false };
      }
    }

    return { ...COMPETITION_VISUAL_THEMES.deeppredictbet_signature, resolvedBy: 'DEFAULT', overrideActive: false };
  }

  /**
   * Recommends the ideal competition-specific template for ANY stable competition ID / slug / structure.
   * Never forces a European League Phase template onto domestic regular-season leagues!
   */
  function recommendTemplateForCompetition({ competitionId, slug, structure, competitionType } = {}) {
    const numId = /^\d+$/.test(String(competitionId || '')) ? Number(competitionId) : null;
    const sl = String(slug || '').trim().toLowerCase();
    if (numId === 3 || sl === 'uefa.europa') return 'europa_league_phase';
    if (numId === 848 || sl === 'uefa.europa.conf') return 'conference_league_phase';
    if (numId === 2 || sl === 'uefa.champions' || structure === 'league_phase') return 'competition_league_phase';
    if (competitionType === 'domestic_cup' || structure === 'knockout_cup' || structure === 'two_legged_knockout') return 'cup_knockout_board';
    return 'domestic_league_matchday';
  }

  // ==========================================================================
  // 3. LEAGUE PHASE & MATCHDAY INTELLIGENCE (SECTION D — ZERO FABRICATION)
  // ==========================================================================

  function parseProviderStageAndMatchday(rawRound, rawStage) {
    const cleanRound = String(rawRound || '').trim();
    const cleanStage = String(rawStage || '').trim();
    const inspect = `${cleanStage} | ${cleanRound}`;

    let stage = null;
    let matchday = null;

    if (/league\s*(phase|stage)/i.test(inspect)) stage = 'LEAGUE PHASE';
    else if (/knockout\s*(round\s*)?play[-\s]?offs?/i.test(inspect)) stage = 'KNOCKOUT PLAY-OFFS';
    else if (/round\s*of\s*16|rd\s*of\s*16/i.test(inspect)) stage = 'ROUND OF 16';
    else if (/quarter[-\s]?finals?/i.test(inspect)) stage = 'QUARTER-FINALS';
    else if (/semi[-\s]?finals?/i.test(inspect)) stage = 'SEMI-FINALS';
    else if (/\bfinal\b/i.test(inspect) && !/semi|quarter/i.test(inspect)) stage = 'FINAL';
    else if (/group\s*stage/i.test(inspect)) stage = 'GROUP STAGE';
    else if (/qualif/i.test(inspect)) stage = 'QUALIFYING';
    else if (cleanStage && !/^(standard|regular season)$/i.test(cleanStage)) stage = cleanStage.toUpperCase();

    const mdMatch = cleanRound.match(/(?:matchday|matchweek|round|league\s*stage|league\s*phase|regular\s*season|group\s*[a-z]?)[\s\-:#]*(\d{1,2})\b/i);
    if (mdMatch && mdMatch[1]) {
      matchday = `MATCHDAY ${Number(mdMatch[1])}`;
    } else if (/^\d{1,2}$/.test(cleanRound)) {
      matchday = `MATCHDAY ${Number(cleanRound)}`;
    }

    return { stage, matchday, round: cleanRound || cleanStage || null };
  }

  /**
   * Extracts verified season, tournament stage (e.g. LEAGUE PHASE), and matchday number
   * strictly from provider fields (or explicit admin input). NEVER invents matchdays or seasons.
   */
  function extractStageAndMatchdayIntelligence(items = [], { competitionMeta = null, season = '', round = '', matchday = '' } = {}) {
    const arr = Array.isArray(items) ? items : [];
    const firstWithRound = arr.find(x => x && (x.round || x.stage || x.matchday));
    const rawRound = String(round || firstWithRound?.round || '').trim();
    const rawStage = String(firstWithRound?.stage || competitionMeta?.stage || '').trim();
    const parsed = parseProviderStageAndMatchday(rawRound, rawStage);

    const verifiedMatchday = String(matchday || firstWithRound?.matchday || parsed.matchday || '').trim().toUpperCase() || null;
    const verifiedStage = parsed.stage || (rawStage && !/regular season/i.test(rawStage) ? rawStage.toUpperCase() : null);

    let seasonDisplay = String(
      season ||
      competitionMeta?.seasonDisplay ||
      arr.find(x => x && x.seasonDisplay)?.seasonDisplay ||
      ''
    ).trim();
    if (!seasonDisplay) {
      const yr = competitionMeta?.season || arr.find(x => x && x.season)?.season;
      if (yr && /^\d{4}$/.test(String(yr))) {
        seasonDisplay = `${yr}/${String(Number(yr) + 1).slice(-2)}`;
      }
    }

    return {
      stage: verifiedStage,
      matchday: verifiedMatchday,
      round: parsed.round,
      seasonDisplay: seasonDisplay || null
    };
  }

  // ==========================================================================
  // 4. TIMEZONE-CONSISTENT KICKOFF-TIME GROUPING (SECTION E)
  // ==========================================================================

  function resolveEffectiveTz(tz) {
    if (tz && tz !== 'local' && /^[A-Za-z0-9_\/+\-]+$/.test(String(tz))) return String(tz);
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected && /^[A-Za-z0-9_\/+\-]+$/.test(detected)) return detected;
    } catch (e) {}
    return 'UTC';
  }

  function getTzLabel(tz) {
    if (TIMEZONE_SHORT[tz]) return TIMEZONE_SHORT[tz];
    const eff = resolveEffectiveTz(tz);
    return TIMEZONE_SHORT[eff] || eff;
  }

  function formatDateInTz(isoInput, tz = 'UTC') {
    if (!isoInput) return '';
    const d = isoInput instanceof Date ? isoInput : new Date(isoInput);
    if (isNaN(d.getTime())) return '';
    const eff = resolveEffectiveTz(tz);
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: eff,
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

  function formatKickoffInTz(isoInput, tz = 'UTC') {
    if (!isoInput) return 'TBD';
    const d = new Date(isoInput);
    if (isNaN(d.getTime())) return 'TBD';
    const eff = resolveEffectiveTz(tz);
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: eff,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d);
    } catch (e) {
      return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    }
  }

  function formatDisplayDateLong(isoDateStr) {
    if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDateStr))) return String(isoDateStr || '');
    const [y, m, d] = String(isoDateStr).slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${days[dt.getUTCDay()]} · ${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
  }

  function formatDisplayDateShort(isoDateStr) {
    if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDateStr))) return String(isoDateStr || '');
    const [y, m, d] = String(isoDateStr).slice(0, 10).split('-').map(Number);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
  }

  /**
   * Groups verified matches or upcoming fixtures by (date, kickoffTime) in the selected IANA timezone,
   * preserving non-mutating display order.
   * Returns array of slot groups: [{ slotKey, date, dateLabel, kickoffTime, items: [...] }, ...]
   */
  function groupItemsByDateAndKickoffTime(items = [], { timezone = 'UTC', dateOrder = [], itemOrderByDate = {} } = {}) {
    const effTz = resolveEffectiveTz(timezone);
    const slotMap = new Map();

    for (const rawItem of (Array.isArray(items) ? items : [])) {
      if (!rawItem) continue;
      const dateStr = rawItem.kickoffAt ? formatDateInTz(rawItem.kickoffAt, effTz) : (rawItem.matchDate || 'TBD');
      const koTime = rawItem.kickoffAt ? formatKickoffInTz(rawItem.kickoffAt, effTz) : (rawItem.kickoffTime || 'TBD');
      const slotKey = `${dateStr}|${koTime}`;
      if (!slotMap.has(slotKey)) {
        slotMap.set(slotKey, {
          slotKey,
          date: dateStr,
          dateLabel: formatDisplayDateLong(dateStr),
          kickoffTime: koTime,
          items: []
        });
      }
      // Clone shallow display wrapper ONLY — never mutate source object!
      slotMap.get(slotKey).items.push({
        ...rawItem,
        _displayDate: dateStr,
        _displayKickoffTime: koTime
      });
    }

    const slots = Array.from(slotMap.values());
    slots.sort((a, b) => {
      if (a.date !== b.date) {
        const ia = dateOrder.indexOf(a.date);
        const ib = dateOrder.indexOf(b.date);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.date.localeCompare(b.date);
      }
      if (a.kickoffTime === 'TBD') return 1;
      if (b.kickoffTime === 'TBD') return -1;
      return a.kickoffTime.localeCompare(b.kickoffTime);
    });

    for (const s of slots) {
      const customIds = Array.isArray(itemOrderByDate[s.date]) ? itemOrderByDate[s.date] : [];
      if (customIds.length > 0) {
        s.items = s.items.slice().sort((a, b) => {
          const idA = a.fixtureId || a.matchId;
          const idB = b.fixtureId || b.matchId;
          const ia = customIds.indexOf(idA);
          const ib = customIds.indexOf(idB);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return 0;
        });
      }
    }

    return slots;
  }

  // ==========================================================================
  // 5. ADAPTIVE LAYOUT & MULTI-PAGE PAGINATION (SECTION F)
  // ==========================================================================

  function computeAdaptiveLayoutSpec(dim, totalItems, showVenues) {
    const isLandscape = dim.width > dim.height && !dim.dynamicHeight;
    const isTall = dim.height >= 1800 || dim.dynamicHeight;
    // Use 2-column broadcast layout when Landscape OR when 9+ matches fit comfortably on Tall/Long-Format or Portrait/Square
    const useTwoColumns = isLandscape || (totalItems >= 9 && (dim.width >= 1080));

    // Readability floors: NEVER compress fonts below crisp broadcast readability
    const headerChrome = isLandscape ? 225 : (dim.height >= 1900 && !dim.dynamicHeight ? 305 : 272);
    const footerChrome = 102;
    const slotHeaderH = 38;
    const rowH = useTwoColumns
      ? (showVenues ? 68 : 60)
      : (showVenues ? 76 : 66);

    const usableH = dim.dynamicHeight
      ? 99999
      : Math.max(320, dim.height - headerChrome - footerChrome - 14);

    return {
      isLandscape,
      isTall,
      useTwoColumns,
      headerChrome,
      footerChrome,
      slotHeaderH,
      rowH,
      usableH
    };
  }

  /**
   * Splits kickoff-time slot groups across 1 or more numbered pages so every club name,
   * score, kickoff time, and crest remains crisp and readable without clipping or overlap.
   */
  function paginateKickoffSlots(slots, dim, totalItems, showVenues) {
    const spec = computeAdaptiveLayoutSpec(dim, totalItems, showVenues);
    if (dim.dynamicHeight) {
      return { pages: [slots], spec };
    }

    const cols = spec.useTwoColumns ? 2 : 1;
    const pages = [];
    let currentSlots = [];
    let usedH = 0;

    for (const slot of slots) {
      let remaining = slot.items.slice();
      let partIdx = 0;

      // If this entire kickoff-time block fits on a fresh page but overflows the current page, start it cleanly on the next page!
      const fullSlotRows = Math.ceil(remaining.length / cols);
      const fullSlotH = spec.slotHeaderH + fullSlotRows * spec.rowH + 14;
      if (usedH > 0 && fullSlotH <= spec.usableH && usedH + fullSlotH > spec.usableH) {
        pages.push(currentSlots);
        currentSlots = [];
        usedH = 0;
      }

      while (remaining.length > 0) {
        const minNeed = spec.slotHeaderH + spec.rowH + 14;
        if (usedH > 0 && usedH + minNeed > spec.usableH) {
          pages.push(currentSlots);
          currentSlots = [];
          usedH = 0;
        }
        const availH = Math.max(spec.rowH, spec.usableH - usedH - spec.slotHeaderH - 12);
        const rowsFit = Math.max(1, Math.floor(availH / spec.rowH));
        const itemsFit = rowsFit * cols;
        const chunk = remaining.slice(0, itemsFit);
        remaining = remaining.slice(itemsFit);

        const chunkRows = Math.ceil(chunk.length / cols);
        currentSlots.push({
          ...slot,
          isContinuation: partIdx > 0,
          items: chunk
        });
        usedH += spec.slotHeaderH + chunkRows * spec.rowH + 14;
        partIdx++;

        if (remaining.length > 0) {
          pages.push(currentSlots);
          currentSlots = [];
          usedH = 0;
        }
      }
    }

    if (currentSlots.length > 0 || pages.length === 0) {
      pages.push(currentSlots);
    }

    return { pages, spec };
  }

  // ==========================================================================
  // 6. SVG VECTOR ARTWORK (BRAND SHIELD, ORIGINAL TROPHIES & CLUB BADGES)
  // ==========================================================================

  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function truncate(str, maxLen) {
    const s = String(str || '').trim();
    return s.length <= maxLen ? s : s.slice(0, Math.max(1, maxLen - 1)).trim() + '…';
  }

  function getTeamInitials(name) {
    const parts = String(name || 'FC').replace(/[^A-Za-z0-9\s]/g, '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'FC';
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
    return (parts[0][0] + parts[1][0] + (parts[2] ? parts[2][0] : '')).slice(0, 3).toUpperCase();
  }

  function getTeamTint(name) {
    const pal = ['#ff6b00', '#00e676', '#3b82f6', '#a855f7', '#ef4444', '#f59e0b', '#06b6d4', '#10b981'];
    let s = 0;
    for (let i = 0; i < String(name || '').length; i++) s += String(name).charCodeAt(i);
    return pal[s % pal.length];
  }

  function renderBrandShieldSvg(x, y, size) {
    const brand = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    if (brand && typeof brand.renderCompactBrandEmblemSvg === 'function') {
      return brand.renderCompactBrandEmblemSvg(x, y, size, 'ctEmb');
    }
    const s = size / 48;
    return `
      <g transform="translate(${x}, ${y}) scale(${s.toFixed(3)})" data-brand-standard="deeppredictbet-master-v1" data-brand-asset="compact-emblem">
        <defs>
          <linearGradient id="ctDpShield" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#16A34A"/>
            <stop offset="50%" stop-color="#2563EB"/>
            <stop offset="100%" stop-color="#DC2626"/>
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22.5" fill="#070f23" stroke="url(#ctDpShield)" stroke-width="3"/>
        <text x="23.5" y="29.5" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="16.5" letter-spacing="-0.4"><tspan fill="#16A34A">D</tspan><tspan fill="#2563EB">P</tspan><tspan fill="#DC2626">B</tspan></text>
        <rect x="11" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#16A34A"/>
        <rect x="20" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#2563EB"/>
        <rect x="29" y="34.5" width="8.5" height="2.8" rx="1.4" fill="#DC2626"/>
      </g>
    `;
  }

  /**
   * Renders an original geometric trophy/competition emblem silhouette tailored to the theme
   * (respecting IP/licensing while delivering unmistakable competition prestige).
   */
  function renderCompetitionEmblemSvg(cx, cy, size, theme, inlineCompLogo) {
    const r = size / 2;
    if (inlineCompLogo && /^data:image\//i.test(inlineCompLogo)) {
      const d = size - 10;
      return `
        <g>
          <circle cx="${cx}" cy="${cy}" r="${r + 2}" fill="#0a0c12" stroke="${theme.primary}" stroke-width="2.4"/>
          <circle cx="${cx}" cy="${cy}" r="${r - 2}" fill="rgba(255,255,255,0.94)"/>
          <image href="${escapeXml(inlineCompLogo)}" xlink:href="${escapeXml(inlineCompLogo)}" x="${cx - d / 2}" y="${cy - d / 2}" width="${d}" height="${d}" preserveAspectRatio="xMidYMid meet"/>
        </g>
      `;
    }

    const s = size / 64;
    let glyph = '';
    if (theme.trophyStyle === 'europa_chalice') {
      // Original geometric sculpted chalice (inspired by Europa League orange/black motif)
      glyph = `
        <path d="M21 12 H43 L39 36 C38 41 35 44 32 44 C29 44 26 41 25 36 Z" fill="${theme.primary}" fill-opacity="0.22" stroke="${theme.primaryBright}" stroke-width="2.4"/>
        <path d="M24 18 H40 M25.5 25 H38.5 M27 32 H37" stroke="${theme.primary}" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="27" y="44" width="10" height="5" rx="1.5" fill="${theme.primary}"/>
        <path d="M20 51 H44 L46 56 H18 Z" fill="#e2e8f0"/>
      `;
    } else if (theme.trophyStyle === 'conference_column') {
      // Original geometric fluted column trophy (inspired by Conference League green/black motif)
      glyph = `
        <path d="M22 13 C22 13 24 38 32 44 C40 38 42 13 42 13 Z" fill="${theme.primary}" fill-opacity="0.20" stroke="${theme.primaryBright}" stroke-width="2.4"/>
        <path d="M26 15 C27 28 29 36 32 41 M32 14 V42 M38 15 C37 28 35 36 32 41" stroke="${theme.primary}" stroke-width="2" stroke-linecap="round"/>
        <rect x="25" y="45" width="14" height="4" rx="1.5" fill="${theme.primary}"/>
        <path d="M20 51 H44 L46 56 H18 Z" fill="#e2e8f0"/>
      `;
    } else if (theme.trophyStyle === 'champions_cup') {
      // Original geometric double-handled star cup
      glyph = `
        <path d="M22 14 H42 L39 35 C38 41 35 44 32 44 C29 44 26 41 25 35 Z" fill="${theme.primary}" fill-opacity="0.25" stroke="#e2e8f0" stroke-width="2.2"/>
        <path d="M22 19 C15 19 14 29 24 32 M42 19 C49 19 50 29 40 32" fill="none" stroke="#e2e8f0" stroke-width="2.2"/>
        <circle cx="32" cy="26" r="4" fill="${theme.primaryBright}"/>
        <path d="M21 50 H43 L45 55 H19 Z" fill="#cbd5e1"/>
      `;
    } else {
      glyph = `
        <path d="M32 10 L50 17 V32 C50 43 42 50 32 54 C22 50 14 43 14 32 V17 Z" fill="${theme.primary}" fill-opacity="0.24" stroke="${theme.primaryBright}" stroke-width="2.4"/>
        <circle cx="32" cy="31" r="8" fill="none" stroke="#ffffff" stroke-width="2.2"/>
        <circle cx="32" cy="31" r="3" fill="${theme.primary}"/>
      `;
    }

    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${r + 1}" fill="#0a0c12" stroke="${theme.primary}" stroke-width="2.2"/>
        <g transform="translate(${cx - r}, ${cy - r}) scale(${s.toFixed(3)})">
          ${glyph}
        </g>
      </g>
    `;
  }

  function renderClubBadgeSvg(cx, cy, radius, teamName, crestMap = {}, theme) {
    const inlineUri = crestMap && crestMap[teamName];
    const tint = getTeamTint(teamName);
    const initials = escapeXml(getTeamInitials(teamName));
    const clipId = `ctclip_${Math.round(cx)}_${Math.round(cy)}_${initials.replace(/[^A-Z0-9]/g, '')}`;

    if (inlineUri && /^data:image\//i.test(inlineUri)) {
      const d = radius * 2;
      return `
        <g>
          <circle cx="${cx}" cy="${cy}" r="${radius + 2}" fill="#0b0e15" stroke="rgba(255,255,255,0.22)" stroke-width="1.3"/>
          <clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${radius}"/></clipPath>
          <image href="${escapeXml(inlineUri)}" xlink:href="${escapeXml(inlineUri)}" x="${cx - radius}" y="${cy - radius}" width="${d}" height="${d}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipId})"/>
        </g>
      `;
    }

    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${radius + 1.2}" fill="#0c1018" stroke="${tint}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="${radius - 2.2}" fill="${tint}" fill-opacity="0.22"/>
        <text x="${cx}" y="${cy + Math.round(radius * 0.35)}" text-anchor="middle" fill="#f8fafc" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${Math.max(10, Math.round(radius * 0.68))}" font-weight="900">${initials}</text>
      </g>
    `;
  }

  // ==========================================================================
  // 7. PREMIUM COMPETITION-SPECIFIC LEAGUE PHASE GRAPHICS RENDERER (SECTIONS A-F)
  // ==========================================================================

  /**
   * Renders 1 or more crisp, adaptive, competition-themed broadcast graphics for BOTH:
   *   - mode: 'FIXTURES' (Upcoming scheduled matches grouped by kickoff time)
   *   - mode: 'RESULTS'  (Verified completed FT/AET/PEN results grouped by kickoff time)
   */
  function renderCompetitionLeaguePhasePages(config = {}) {
    const mode = String(config.mode || 'FIXTURES').toUpperCase() === 'RESULTS' ? 'RESULTS' : 'FIXTURES';
    const templateId = String(config.template || 'competition_league_phase');
    const dimKey = ADAPTIVE_DIMENSIONS[config.orientation]
      ? config.orientation
      : 'portrait_4_5';
    const baseDim = ADAPTIVE_DIMENSIONS[dimKey];
    const tz = resolveEffectiveTz(config.timezone || 'UTC');
    const tzLabel = getTzLabel(config.timezone || tz);
    const showVenues = config.showVenues === true; // Off by default in dense 2-col UEFA cards unless enabled

    // Strictly verify input items by mode (Section G: never allow wrong statuses into graphic!)
    const rawItems = Array.isArray(config.items) ? config.items : (Array.isArray(config.matches) ? config.matches : (Array.isArray(config.fixtures) ? config.fixtures : []));
    const validItems = rawItems.filter(it => {
      if (!it || !(it.fixtureId || it.matchId) || !it.homeTeam || !it.awayTeam) return false;
      const st = String(it.status || '').toUpperCase();
      if (mode === 'RESULTS') {
        return ['FT', 'AET', 'PEN'].includes(st) && Number.isInteger(Number(it.homeScore)) && Number.isInteger(Number(it.awayScore));
      }
      return ['NS', 'TBD'].includes(st) && Boolean(it.kickoffAt);
    });

    // Identify competition strictly by stable competition ID first (Section C)
    const sampleItem = validItems[0] || {};
    const compId = config.competitionId ?? config.competitionMeta?.id ?? sampleItem.competitionId ?? sampleItem.competitionMeta?.id ?? null;
    const compSlug = config.competitionSlug || config.competitionMeta?.slug || sampleItem.competitionSlug || '';
    const compNameRaw = config.competitionName || config.competitionMeta?.name || sampleItem.competition || '';

    const theme = resolveThemeForCompetition({
      competitionId: compId,
      slug: compSlug,
      name: compNameRaw,
      templateId,
      themeOverride: config.themeOverride || 'auto'
    });

    const displayCompName = (compNameRaw || theme.competitionName || 'FOOTBALL COMPETITION').toUpperCase();

    // Extract verified Stage, Matchday & Season (Section D — ZERO fabrication!)
    const stageInfo = extractStageAndMatchdayIntelligence(validItems, {
      competitionMeta: config.competitionMeta,
      season: config.season || '',
      round: config.round || '',
      matchday: config.matchday || ''
    });

    // Adapt stage badge cleanly to actual competition structure (Section 8 — NEVER force "LEAGUE PHASE" on domestic leagues!)
    const isDomesticTemplate = templateId === 'domestic_league_matchday';
    const isCupTemplate = templateId === 'cup_knockout_board';
    let effectiveStage = stageInfo.stage || null;
    if (isDomesticTemplate && effectiveStage === 'LEAGUE PHASE') {
      effectiveStage = null;
    } else if (!effectiveStage && isCupTemplate) {
      effectiveStage = 'KNOCKOUT CUP';
    } else if (!effectiveStage && isDomesticTemplate && config.competitionStructure === 'regular_league') {
      effectiveStage = 'REGULAR SEASON';
    } else if (!effectiveStage && !isDomesticTemplate && !isCupTemplate && theme.defaultStageHeading) {
      effectiveStage = theme.defaultStageHeading;
    }
    const effectiveMatchday = stageInfo.matchday || null;
    const effectiveSeason = stageInfo.seasonDisplay || null;

    // Group strictly by (date, kickoffTime) in active display timezone (Section E)
    const kickoffSlots = groupItemsByDateAndKickoffTime(validItems, {
      timezone: config.timezone || tz,
      dateOrder: Array.isArray(config.dateOrder) ? config.dateOrder : [],
      itemOrderByDate: config.fixtureOrderByDate || config.matchOrderByDate || {}
    });

    const distinctDates = Array.from(new Set(kickoffSlots.map(s => s.date).filter(Boolean)));
    const dateSpanLabel = distinctDates.length === 0
      ? (config.date ? formatDisplayDateShort(config.date) : (mode === 'RESULTS' ? 'VERIFIED FULL-TIME' : 'UPCOMING SCHEDULE'))
      : (distinctDates.length === 1
        ? formatDisplayDateLong(distinctDates[0])
        : `${formatDisplayDateShort(distinctDates[0])} – ${formatDisplayDateShort(distinctDates[distinctDates.length - 1])}`);

    const defaultHeadline = displayCompName;
    const headline = String(config.headline && String(config.headline).trim() ? config.headline : defaultHeadline).trim().toUpperCase();

    const defaultSubtitleParts = [];
    if (effectiveSeason) defaultSubtitleParts.push(effectiveSeason.toUpperCase());
    defaultSubtitleParts.push(mode === 'RESULTS' ? 'VERIFIED FULL-TIME RESULTS' : 'MATCHDAY FIXTURES');
    const subtitle = String(config.subtitle !== undefined && String(config.subtitle).trim() !== '' ? config.subtitle : defaultSubtitleParts.join(' · ')).trim().toUpperCase();

    const crestMap = config.inlineCrestMap || {};
    const { pages: pagedSlots, spec } = paginateKickoffSlots(kickoffSlots, baseDim, validItems.length, showVenues);
    const totalPages = pagedSlots.length;
    const showDateOnSlots = distinctDates.length > 1;

    return pagedSlots.map((pageSlots, pageIdx) => {
      const pageNum = pageIdx + 1;
      const W = baseDim.width;
      const padX = Math.round(W * 0.044);
      const cols = spec.useTwoColumns ? 2 : 1;
      const colGap = 18;
      const boardW = W - padX * 2;
      const cardW = cols === 2 ? (boardW - colGap) / 2 : boardW;

      // Dynamic height for Long-Format Full Slate mode (exact content-driven height, zero truncation!)
      let H = baseDim.height;
      if (baseDim.dynamicHeight) {
        let neededBody = 24;
        for (const sl of pageSlots) {
          const rowsInSlot = Math.ceil(sl.items.length / cols);
          neededBody += spec.slotHeaderH + rowsInSlot * spec.rowH + 20;
        }
        H = Math.max(1350, spec.headerChrome + neededBody + spec.footerChrome + 24);
      }

      const pageItemCount = pageSlots.reduce((sum, s) => sum + s.items.length, 0);
      const headerTop = baseDim.height >= 1900 && !baseDim.dynamicHeight ? 52 : 34;

      // Broadcast Energy Backdrop + Signature Competition Diagonal Stripes
      let svgBody = `
        <defs>
          <linearGradient id="ctBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${theme.bgStart}"/>
            <stop offset="52%" stop-color="${theme.bgMid}"/>
            <stop offset="100%" stop-color="${theme.bgEnd}"/>
          </linearGradient>
          <radialGradient id="ctGlowTop" cx="50%" cy="6%" r="58%">
            <stop offset="0%" stop-color="${theme.glowColor}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${theme.glowColor}" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="ctGlowCorner" cx="92%" cy="88%" r="48%">
            <stop offset="0%" stop-color="${theme.secondary}" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="${theme.secondary}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="ctAccentBar" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${theme.primary}"/>
            <stop offset="55%" stop-color="${theme.primaryBright}"/>
            <stop offset="100%" stop-color="${theme.ribbonSecondary}"/>
          </linearGradient>
          <linearGradient id="ctPillGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${theme.pillBgStart}"/>
            <stop offset="100%" stop-color="${theme.pillBgEnd}"/>
          </linearGradient>
          <linearGradient id="ctDpTri" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#16A34A"/>
            <stop offset="50%" stop-color="#2563EB"/>
            <stop offset="100%" stop-color="#DC2626"/>
          </linearGradient>
        </defs>

        <!-- Canvas Background -->
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#ctBg)"/>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#ctGlowTop)"/>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#ctGlowCorner)"/>

        <!-- Subtle Broadcast Diagonal Energy Stripes (UEL / UECL Signature Geometric Accent) -->
        <g opacity="0.11">
          <polygon points="${W - 340},0 ${W - 220},0 ${W},260 ${W},380" fill="${theme.ribbonColor}"/>
          <polygon points="${W - 190},0 ${W - 120},0 ${W},150 ${W},220" fill="${theme.ribbonSecondary}"/>
          <polygon points="0,${H - 310} 0,${H - 220} 210,${H} 120,${H}" fill="${theme.ribbonColor}"/>
        </g>

        <!-- Crisp Frame & Competition Top Bar -->
        <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="24" fill="none" stroke="${theme.cardBorder}" stroke-width="1.6"/>
        <rect x="0" y="0" width="${W}" height="8" fill="url(#ctAccentBar)"/>
      `;

      // Top Utility Bar: Master DeepPredictBet Brand (Left) + Date & Timezone Pill (Right)
      const brandApi = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
      svgBody += brandApi && typeof brandApi.renderHeaderBrandLockupSvg === 'function'
        ? brandApi.renderHeaderBrandLockupSvg(padX, headerTop, {
            emblemSize: 42,
            subtitle: mode === 'RESULTS' ? 'VERIFIED MATCHDAY RESULTS' : 'VERIFIED MATCHDAY FIXTURES',
            subtitleColor: '#94a3b8',
            uniqueId: `ctHdr_${pageNum}`
          })
        : `${renderBrandShieldSvg(padX, headerTop, 42)}
          <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="header-lockup">
            <text x="${padX + 54}" y="${headerTop + 23}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="900" font-style="italic" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan></text>
            <text x="${padX + 54}" y="${headerTop + 39}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="1.9">${mode === 'RESULTS' ? 'VERIFIED MATCHDAY RESULTS' : 'VERIFIED MATCHDAY FIXTURES'}</text>
          </g>`;
      svgBody += `
        <!-- Date, Timezone & Page Pill -->
        <rect x="${W - padX - 330}" y="${headerTop + 2}" width="330" height="38" rx="19" fill="${theme.slotBg}" stroke="${theme.slotBorder}" stroke-width="1.5"/>
        <circle cx="${W - padX - 306}" cy="${headerTop + 21}" r="7" fill="none" stroke="${theme.primaryBright}" stroke-width="1.8"/>
        <path d="M${W - padX - 306} ${headerTop + 17} V${headerTop + 21} L${W - padX - 303} ${headerTop + 23}" fill="none" stroke="${theme.primaryBright}" stroke-width="1.8" stroke-linecap="round"/>
        <text x="${W - padX - 156}" y="${headerTop + 26}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="900" letter-spacing="0.9">${escapeXml(tzLabel.toUpperCase())}${totalPages > 1 ? ` · PAGE ${pageNum}/${totalPages}` : ''}</text>
      `;

      // Center Competition Hero Lockup: Trophy / Official Logo + Title + LEAGUE PHASE + Matchday + Date
      const heroY = headerTop + (spec.isLandscape ? 88 : 100);
      const emblemSize = spec.isLandscape ? 60 : 66;
      const titleFontSize = spec.isLandscape ? 38 : (headline.length > 26 ? 34 : 42);
      const inlineCompLogo = crestMap['__COMP_LOGO__'] || null;

      // Position emblem left of centered headline block
      const emblemCx = padX + emblemSize / 2 + 10;
      const emblemCy = heroY + 14;
      svgBody += renderCompetitionEmblemSvg(emblemCx, emblemCy, emblemSize, theme, inlineCompLogo);

      const textStartX = emblemCx + emblemSize / 2 + 24;
      svgBody += `
        <text x="${textStartX}" y="${heroY + 4}" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${titleFontSize}" font-weight="900" letter-spacing="1.4">${escapeXml(truncate(headline, 32))}</text>
        <text x="${textStartX}" y="${heroY + 30}" fill="#cbd5e1" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="800" letter-spacing="1.8">${escapeXml(truncate(subtitle, 62))}</text>
      `;

      // Stage + Matchday + Date Badge Strip right beneath Hero Lockup
      const badgeRowY = heroY + 48;
      let curBadgeX = textStartX;

      if (effectiveStage) {
        const stageW = Math.max(150, effectiveStage.length * 11.5 + 34);
        svgBody += `
          <rect x="${curBadgeX}" y="${badgeRowY}" width="${stageW}" height="32" rx="8" fill="${theme.stageBadgeBg}"/>
          <text x="${curBadgeX + stageW / 2}" y="${badgeRowY + 21}" text-anchor="middle" fill="${theme.stageBadgeText}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15" font-weight="900" letter-spacing="1.8">${escapeXml(effectiveStage)}</text>
        `;
        curBadgeX += stageW + 10;
      }

      if (effectiveMatchday) {
        const mdW = Math.max(134, effectiveMatchday.length * 10.5 + 28);
        svgBody += `
          <rect x="${curBadgeX}" y="${badgeRowY}" width="${mdW}" height="32" rx="8" fill="rgba(255,255,255,0.08)" stroke="${theme.primary}" stroke-width="1.6"/>
          <text x="${curBadgeX + mdW / 2}" y="${badgeRowY + 21}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="900" letter-spacing="1.3">${escapeXml(effectiveMatchday)}</text>
        `;
        curBadgeX += mdW + 10;
      }

      if (dateSpanLabel) {
        const dtText = `${dateSpanLabel}`;
        const dtW = Math.max(180, Math.min(W - padX - curBadgeX, dtText.length * 9.2 + 30));
        if (dtW >= 120) {
          svgBody += `
            <rect x="${curBadgeX}" y="${badgeRowY}" width="${dtW}" height="32" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" stroke-width="1.2"/>
            <text x="${curBadgeX + dtW / 2}" y="${badgeRowY + 21}" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="0.9">${escapeXml(truncate(dtText, 32))}</text>
          `;
        }
      }

      // Accent divider below hero
      const bodyStartY = badgeRowY + 48;
      svgBody += `<rect x="${padX}" y="${bodyStartY - 12}" width="${boardW}" height="2.5" rx="1.2" fill="url(#ctAccentBar)" opacity="0.85"/>`;

      const footerY = H - spec.footerChrome;
      const contentBottomY = footerY - 12;

      if (pageItemCount === 0) {
        svgBody += `
          <rect x="${padX}" y="${bodyStartY + 30}" width="${boardW}" height="210" rx="20" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.6"/>
          <text x="${W / 2}" y="${bodyStartY + 122}" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" font-weight="900">NO VERIFIED ${mode === 'RESULTS' ? 'COMPLETED RESULTS' : 'UPCOMING FIXTURES'} SELECTED</text>
          <text x="${W / 2}" y="${bodyStartY + 158}" text-anchor="middle" fill="#94a3b8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="15" font-weight="700">Select verified ${mode === 'RESULTS' ? 'FT / AET / PEN matches' : 'NS / TBD scheduled fixtures'} to generate this competition graphic.</text>
        `;
      } else {
        let curY = bodyStartY + 4;

        for (const slot of pageSlots) {
          if (curY + spec.slotHeaderH + spec.rowH > contentBottomY && !baseDim.dynamicHeight) break;

          // Kickoff-Time Section Header Bar (e.g. 🕒 17:45 WAT · 9 FIXTURES)
          const slotTitle = `${slot.kickoffTime} ${tzLabel.toUpperCase()}${showDateOnSlots ? ` · ${formatDisplayDateShort(slot.date)}` : ''}${slot.isContinuation ? ' (CONT.)' : ''}`;
          const countWord = mode === 'RESULTS'
            ? (slot.items.length === 1 ? 'RESULT' : 'RESULTS')
            : (slot.items.length === 1 ? 'FIXTURE' : 'FIXTURES');

          svgBody += `
            <rect x="${padX}" y="${curY}" width="${boardW}" height="${spec.slotHeaderH}" rx="10" fill="${theme.slotBg}" stroke="${theme.slotBorder}" stroke-width="1.4"/>
            <rect x="${padX}" y="${curY}" width="8" height="${spec.slotHeaderH}" rx="3" fill="${theme.primary}"/>
            <circle cx="${padX + 26}" cy="${curY + 19}" r="7.5" fill="none" stroke="${theme.primaryBright}" stroke-width="1.8"/>
            <path d="M${padX + 26} ${curY + 15} V${curY + 19} L${padX + 29} ${curY + 21}" fill="none" stroke="${theme.primaryBright}" stroke-width="1.8" stroke-linecap="round"/>
            <text x="${padX + 42}" y="${curY + 25}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="17" font-weight="900" letter-spacing="1.4">${escapeXml(slotTitle)}</text>
            <text x="${padX + boardW - 18}" y="${curY + 24}" text-anchor="end" fill="${theme.slotText}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="900" letter-spacing="1.1">${slot.items.length} ${countWord}</text>
          `;
          curY += spec.slotHeaderH + 8;

          // Render Match Rows in Adaptive 1-Column or 2-Column Broadcast Cards
          for (let i = 0; i < slot.items.length; i += cols) {
            if (curY + spec.rowH > contentBottomY && !baseDim.dynamicHeight) break;

            for (let c = 0; c < cols; c++) {
              const item = slot.items[i + c];
              if (!item) continue;

              const isLoneRowCard = cols === 2 && (slot.items.length === 1 || (c === 0 && !slot.items[i + 1]));
              const effCardW = isLoneRowCard && slot.items.length === 1 ? boardW : cardW;
              const cardX = isLoneRowCard && slot.items.length > 1
                ? padX + (boardW - cardW) / 2
                : padX + c * (cardW + colGap);
              const cardH = spec.rowH - 6;
              const cy = curY + cardH / 2;
              const midX = cardX + effCardW / 2;
              const isFullWidth = effCardW >= boardW - 10;
              const badgeR = isFullWidth ? 19 : 15;
              const teamFont = isFullWidth ? 20 : (W >= 1600 ? 18 : 14.5);
              const maxTeamChars = isFullWidth ? 24 : (W >= 1600 ? 22 : 16);
              const centerW = isFullWidth ? (mode === 'RESULTS' ? 124 : 114) : (mode === 'RESULTS' ? 84 : 76);
              const centerFont = isFullWidth ? (mode === 'RESULTS' ? 27 : 21) : (mode === 'RESULTS' ? 20 : 15.5);
              const hasVenue = showVenues && item.venue && isFullWidth;
              const nameY = hasVenue ? cy - 6 : cy + Math.round(teamFont * 0.35);
              const pillH = hasVenue ? (cardH - 28) : (cardH - 12);
              const pillY = hasVenue ? (curY + 5) : (curY + 6);
              const pillCenterY = pillY + pillH / 2;

              const centerLabel = mode === 'RESULTS'
                ? `${item.homeScore} - ${item.awayScore}`
                : (item._displayKickoffTime || item.kickoffTime || 'VS');
              const subTag = mode === 'RESULTS'
                ? (item.status && item.status !== 'FT' ? item.status : (item.halfTimeScore ? `HT ${item.halfTimeScore.home}-${item.halfTimeScore.away}` : 'FT'))
                : '';

              svgBody += `
                <rect x="${cardX}" y="${curY}" width="${effCardW}" height="${cardH}" rx="12" fill="${theme.cardBg}" stroke="${theme.cardBorder}" stroke-width="1.2"/>
                <rect x="${cardX}" y="${curY}" width="4" height="${cardH}" rx="2" fill="${theme.primary}"/>

                <!-- Home Crest & Club Name -->
                ${renderClubBadgeSvg(cardX + badgeR + 14, hasVenue ? cy - 5 : cy, badgeR, item.homeTeam, crestMap, theme)}
                <text x="${midX - centerW / 2 - 12}" y="${nameY}" text-anchor="end" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="${teamFont}" font-weight="800">${escapeXml(truncate(item.homeTeam, maxTeamChars))}</text>

                <!-- Center Score Box (Results) or Kickoff Badge (Fixtures) -->
                <rect x="${midX - centerW / 2}" y="${pillY}" width="${centerW}" height="${pillH}" rx="9" fill="url(#ctPillGrad)" stroke="${theme.primary}" stroke-width="1.6"/>
                <text x="${midX}" y="${pillCenterY + (subTag ? 2 : Math.round(centerFont * 0.34))}" text-anchor="middle" fill="${theme.pillText}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="${centerFont}" font-weight="900" letter-spacing="1.2">${escapeXml(centerLabel)}</text>
                ${subTag ? `<text x="${midX}" y="${pillY + pillH - 4}" text-anchor="middle" fill="${theme.primaryBright}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="9.5" font-weight="900" letter-spacing="0.8">${escapeXml(subTag)}</text>` : ''}

                <!-- Away Club Name & Crest -->
                <text x="${midX + centerW / 2 + 12}" y="${nameY}" text-anchor="start" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="${teamFont}" font-weight="800">${escapeXml(truncate(item.awayTeam, maxTeamChars))}</text>
                ${renderClubBadgeSvg(cardX + effCardW - badgeR - 14, hasVenue ? cy - 5 : cy, badgeR, item.awayTeam, crestMap, theme)}
                ${hasVenue ? `<text x="${midX}" y="${curY + cardH - 6}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="700">${escapeXml(truncate(item.venue, 56))}</text>` : ''}
              `;
            }
            curY += spec.rowH;
          }
          curY += 10;
        }
      }

      // Branded DeepPredictBet Footer (Standardised Master Identity)
      const ctFooterLeft = brandApi && typeof brandApi.renderFooterBrandLockupSvg === 'function'
        ? brandApi.renderFooterBrandLockupSvg(padX, footerY + 38, { emblemSize: 26, fontSize: 19, suffix: '.COM/RESULTS', suffixFill: '#e2e8f0', uniqueId: `ctFtr_${pageNum}` })
        : `<text x="${padX}" y="${footerY + 60}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="19" font-weight="900" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#e2e8f0">.COM/RESULTS</tspan></text>`;
      const ctHandleTspans = brandApi && typeof brandApi.renderBrandedHandleTspans === 'function'
        ? brandApi.renderBrandedHandleTspans('', ' · t.me/DeepPredictBetFree', '#cbd5e1')
        : `<tspan fill="#cbd5e1">@</tspan><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#cbd5e1"> · t.me/DeepPredictBetFree</tspan>`;
      svgBody += `
        <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="footer-bar">
          <rect x="0" y="${footerY}" width="${W}" height="${spec.footerChrome}" fill="rgba(4, 6, 10, 0.96)"/>
          <rect x="0" y="${footerY}" width="${W}" height="3" fill="url(#ctAccentBar)"/>
          <text x="${padX}" y="${footerY + 26}" fill="${theme.slotText}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="900" letter-spacing="1">KICKOFF TIMES IN ${escapeXml(tzLabel.toUpperCase())}${totalPages > 1 ? ` · PAGE ${pageNum} OF ${totalPages}` : ''}</text>
          ${ctFooterLeft}
          <text x="${padX}" y="${footerY + 86}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="700">deeppredictbet.com/results · AI Football Intelligence · Verified Official Scores &amp; Fixtures · 18+</text>
          <text x="${W - padX}" y="${footerY + 52}" text-anchor="end" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="800">${ctHandleTspans}</text>
          <text x="${W - padX}" y="${footerY + 78}" text-anchor="end" fill="#64748b" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="700">${escapeXml(theme.label)} (${W}×${H})</text>
        </g>
      `;

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(headline)}">${svgBody}</svg>`;

      return {
        pageNumber: pageNum,
        totalPages,
        svg,
        width: W,
        height: H,
        mode,
        template: templateId,
        orientation: dimKey,
        themeId: theme.id,
        themeLabel: theme.label,
        themeResolvedBy: theme.resolvedBy,
        headline,
        subtitle,
        stage: effectiveStage,
        matchday: effectiveMatchday,
        seasonDisplay: effectiveSeason,
        timezone: tz,
        timezoneLabel: tzLabel,
        kickoffSlotCount: pageSlots.length,
        kickoffTimes: pageSlots.map(s => s.kickoffTime),
        itemCount: pageItemCount,
        fixtureCount: pageItemCount,
        matchCount: pageItemCount,
        totalItemCount: validItems.length,
        totalFixtureCount: validItems.length,
        useTwoColumns: spec.useTwoColumns
      };
    });
  }

  // ==========================================================================
  // 8. MODULE EXPORTS
  // ==========================================================================

  const api = {
    COMPETITION_VISUAL_THEMES,
    ADAPTIVE_DIMENSIONS,
    resolveThemeForCompetition,
    recommendTemplateForCompetition,
    parseProviderStageAndMatchday,
    extractStageAndMatchdayIntelligence,
    groupItemsByDateAndKickoffTime,
    paginateKickoffSlots,
    renderCompetitionLeaguePhasePages
  };

  root.CompetitionThemeEngine = api;
  if (root.FootballResultsCentreEngine) {
    root.FootballResultsCentreEngine.themes = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
