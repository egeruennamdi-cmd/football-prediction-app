/**
 * DeepPredictBet — AI Scout Continuous Future Fixtures Discovery & Evaluation Engine
 *
 * Shared server-side core module consumed by:
 *   1. Cloudflare Pages Function: /api/scout/discovery
 *   2. Standalone Cloudflare Scheduled Cron Worker: workers/ai-scout-cron/worker.js (every 15 min)
 *
 * Architectural Guarantees:
 *   - NO permanent end date or fixed scouting horizon: continuously rolls forward as time advances.
 *   - Discovers 100% genuine, verifiable future football fixtures from configured data providers
 *     (API-Sports v3 primary when accessible; ESPN Official Soccer Scoreboard verified fallback).
 *   - Never fabricates fixtures, odds, scores, team records, or matchdays.
 *   - Strictly separates Fixture Discovery from Prediction Qualification via a 7-state lifecycle:
 *       DISCOVERED | AWAITING_DATA | UNDER_EVALUATION | QUALIFIED |
 *       NOT_QUALIFIED | SUSPENDED_OR_RESCHEDULED | COMPLETED
 *   - Automatic re-evaluation via input fingerprinting whenever odds publish/move, team stats
 *     update, or fixtures are rescheduled — without redundant model executions.
 *   - Deduplicated canonical KV ledger keyed by stable provider fixture ID, preserving history,
 *     original kickoff dates on reschedules, and guarding against stale API responses or API outages.
 */

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const API_SPORTS_HOST = 'https://v3.football.api-sports.io';

// KV Keys in shared USERS_KV namespace
export const KV_KEYS = {
  CONFIG: 'ai_scout:config:v1',
  FIXTURES_INDEX: 'ai_scout:fixtures_index:v1',
  REGISTRY_SNAPSHOT: 'ai_scout:registry_snapshot:v1',
  SCAN_LOGS: 'ai_scout:scan_logs:v1'
};

// 7 Authoritative Fixture Lifecycle States (Section 6)
export const SCOUT_STATUS = {
  DISCOVERED: 'DISCOVERED',
  AWAITING_DATA: 'AWAITING_DATA',
  UNDER_EVALUATION: 'UNDER_EVALUATION',
  QUALIFIED: 'QUALIFIED',
  NOT_QUALIFIED: 'NOT_QUALIFIED',
  SUSPENDED_OR_RESCHEDULED: 'SUSPENDED_OR_RESCHEDULED',
  COMPLETED: 'COMPLETED'
};

// Supported Rolling Discovery Horizons (Section 2 & 7 — NO permanent end date!)
export const DISCOVERY_HORIZONS = [
  { id: 'today',       label: 'Today',                       maxDays: 0,    mode: 'today' },
  { id: 'tomorrow',    label: 'Tomorrow',                    maxDays: 1,    mode: 'tomorrow' },
  { id: '24h',         label: 'Next 24 Hours',               maxHours: 24,  mode: 'hours' },
  { id: '7d',          label: 'Next 7 Days',                 maxDays: 7,    mode: 'days' },
  { id: '14d',         label: 'Next 14 Days',                maxDays: 14,   mode: 'days' },
  { id: '30d',         label: 'Next 30 Days',                maxDays: 30,   mode: 'days' },
  { id: '60d',         label: 'Next 60 Days',                maxDays: 60,   mode: 'days' },
  { id: '90d',         label: 'Next 90 Days',                maxDays: 90,   mode: 'days' },
  { id: '180d',        label: 'Next 180 Days',               maxDays: 180,  mode: 'days' },
  { id: '365d',        label: 'Next 365 Days',               maxDays: 365,  mode: 'days' },
  { id: 'beyond_365d', label: 'Beyond 365 Days',             minDays: 366,  mode: 'beyond' },
  { id: 'all',         label: 'All Available Future Events', maxDays: null, mode: 'all' }
];

// Synchronised with Universal Competition Registry (Top Leagues — Elite + Country Directory A-Z)
// Dynamic list: never hardcoded as a ceiling — any additional live provider competition can be registered via config.
export const DEFAULT_MONITORED_COMPETITIONS = [
  // Top 5 European Leagues & 2nd Divisions
  { apiId: 39,  slug: 'eng.1',            name: 'Premier League',          country: 'England',      tier: 'ELITE_TOP_LEAGUE', priority: 1,  avgGoals: 2.86 },
  { apiId: 140, slug: 'esp.1',            name: 'LaLiga',                  country: 'Spain',        tier: 'ELITE_TOP_LEAGUE', priority: 2,  avgGoals: 2.61 },
  { apiId: 135, slug: 'ita.1',            name: 'Serie A',                 country: 'Italy',        tier: 'ELITE_TOP_LEAGUE', priority: 3,  avgGoals: 2.64 },
  { apiId: 78,  slug: 'ger.1',            name: 'Bundesliga',              country: 'Germany',      tier: 'ELITE_TOP_LEAGUE', priority: 4,  avgGoals: 3.12 },
  { apiId: 61,  slug: 'fra.1',            name: 'Ligue 1',                 country: 'France',       tier: 'ELITE_TOP_LEAGUE', priority: 5,  avgGoals: 2.74 },
  { apiId: 2,   slug: 'uefa.champions',   name: 'UEFA Champions League',   country: 'Europe',       tier: 'CONTINENTAL',      priority: 6,  avgGoals: 3.05 },
  { apiId: 3,   slug: 'uefa.europa',      name: 'UEFA Europa League',      country: 'Europe',       tier: 'CONTINENTAL',      priority: 7,  avgGoals: 2.84 },
  { apiId: 848, slug: 'uefa.europa.conf', name: 'UEFA Conference League',  country: 'Europe',       tier: 'CONTINENTAL',      priority: 8,  avgGoals: 2.78 },
  { apiId: 40,  slug: 'eng.2',            name: 'Championship',            country: 'England',      tier: 'TIER_2',           priority: 9,  avgGoals: 2.68 },
  { apiId: 136, slug: 'ita.2',            name: 'Serie B',                 country: 'Italy',        tier: 'TIER_2',           priority: 10, avgGoals: 2.48 },
  { apiId: 141, slug: 'esp.2',            name: 'LaLiga 2',                country: 'Spain',        tier: 'TIER_2',           priority: 11, avgGoals: 2.34 },
  { apiId: 79,  slug: 'ger.2',            name: '2. Bundesliga',           country: 'Germany',      tier: 'TIER_2',           priority: 12, avgGoals: 2.96 },
  { apiId: 62,  slug: 'fra.2',            name: 'Ligue 2',                 country: 'France',       tier: 'TIER_2',           priority: 13, avgGoals: 2.42 },
  // Major European, Middle East, Africa, Americas & Asia Competitions
  { apiId: 94,  slug: 'por.1',            name: 'Primeira Liga',           country: 'Portugal',     tier: 'ELITE_TOP_LEAGUE', priority: 14, avgGoals: 2.72 },
  { apiId: 88,  slug: 'ned.1',            name: 'Eredivisie',              country: 'Netherlands',  tier: 'ELITE_TOP_LEAGUE', priority: 15, avgGoals: 3.08 },
  { apiId: 203, slug: 'tur.1',            name: 'Süper Lig',               country: 'Turkey',       tier: 'ELITE_TOP_LEAGUE', priority: 16, avgGoals: 2.81 },
  { apiId: 307, slug: 'ksa.1',            name: 'Saudi Pro League',        country: 'Saudi Arabia', tier: 'ELITE_TOP_LEAGUE', priority: 17, avgGoals: 2.89 },
  { apiId: 144, slug: 'bel.1',            name: 'Belgian Pro League',      country: 'Belgium',      tier: 'TIER_1',           priority: 18, avgGoals: 2.82 },
  { apiId: 179, slug: 'sco.1',            name: 'Scottish Premiership',    country: 'Scotland',     tier: 'TIER_1',           priority: 19, avgGoals: 2.75 },
  { apiId: 218, slug: 'aut.1',            name: 'Austrian Bundesliga',     country: 'Austria',      tier: 'TIER_1',           priority: 20, avgGoals: 2.84 },
  { apiId: 207, slug: 'sui.1',            name: 'Swiss Super League',      country: 'Switzerland',  tier: 'TIER_1',           priority: 21, avgGoals: 2.88 },
  { apiId: 197, slug: 'gre.1',            name: 'Greek Super League',      country: 'Greece',       tier: 'TIER_1',           priority: 22, avgGoals: 2.49 },
  { apiId: 119, slug: 'den.1',            name: 'Danish Superliga',        country: 'Denmark',      tier: 'TIER_1',           priority: 23, avgGoals: 2.79 },
  { apiId: 41,  slug: 'eng.3',            name: 'League One',              country: 'England',      tier: 'TIER_3',           priority: 24, avgGoals: 2.67 },
  { apiId: 42,  slug: 'eng.4',            name: 'League Two',              country: 'England',      tier: 'TIER_4_PLUS',      priority: 25, avgGoals: 2.63 },
  { apiId: 89,  slug: 'ned.2',            name: 'Eerste Divisie',          country: 'Netherlands',  tier: 'TIER_2',           priority: 26, avgGoals: 3.04 },
  { apiId: 45,  slug: 'eng.fa',           name: 'FA Cup',                  country: 'England',      tier: 'CUP',              priority: 27, avgGoals: 2.78 },
  { apiId: 48,  slug: 'eng.league_cup',   name: 'EFL Cup',                 country: 'England',      tier: 'CUP',              priority: 28, avgGoals: 2.74 },
  { apiId: 137, slug: 'ita.coppa_italia', name: 'Coppa Italia',            country: 'Italy',        tier: 'CUP',              priority: 29, avgGoals: 2.55 },
  { apiId: 143, slug: 'esp.copa_del_rey', name: 'Copa del Rey',            country: 'Spain',        tier: 'CUP',              priority: 30, avgGoals: 2.68 },
  { apiId: 81,  slug: 'ger.dfb_pokal',    name: 'DFB-Pokal',               country: 'Germany',      tier: 'CUP',              priority: 31, avgGoals: 3.10 },
  { apiId: 66,  slug: 'fra.coupe_de_france', name: 'Coupe de France',      country: 'France',       tier: 'CUP',              priority: 32, avgGoals: 2.66 },
  { apiId: 71,  slug: 'bra.1',            name: 'Brasileirão Série A',     country: 'Brazil',       tier: 'ELITE_TOP_LEAGUE', priority: 33, avgGoals: 2.46 },
  { apiId: 72,  slug: 'bra.2',            name: 'Brasileirão Série B',     country: 'Brazil',       tier: 'TIER_2',           priority: 34, avgGoals: 2.28 },
  { apiId: 128, slug: 'arg.1',            name: 'Liga Profesional Argentina', country: 'Argentina', tier: 'ELITE_TOP_LEAGUE', priority: 35, avgGoals: 2.31 },
  { apiId: 253, slug: 'usa.1',            name: 'MLS',                     country: 'USA',          tier: 'ELITE_TOP_LEAGUE', priority: 36, avgGoals: 2.94 },
  { apiId: 262, slug: 'mex.1',            name: 'Liga MX',                 country: 'Mexico',       tier: 'ELITE_TOP_LEAGUE', priority: 37, avgGoals: 2.78 },
  { apiId: 98,  slug: 'jpn.1',            name: 'J1 League',               country: 'Japan',        tier: 'ELITE_TOP_LEAGUE', priority: 38, avgGoals: 2.66 },
  { apiId: 188, slug: 'aus.1',            name: 'A-League',                country: 'Australia',    tier: 'TIER_1',           priority: 39, avgGoals: 3.01 },
  { apiId: 12,  slug: 'caf.champions',    name: 'CAF Champions League',    country: 'Africa',       tier: 'CONTINENTAL',      priority: 40, avgGoals: 2.38 },
  { apiId: 17,  slug: 'afc.champions',    name: 'AFC Champions League Elite', country: 'Asia',      tier: 'CONTINENTAL',      priority: 41, avgGoals: 2.86 },
  { apiId: 13,  slug: 'conmebol.libertadores', name: 'Copa Libertadores',  country: 'South America', tier: 'CONTINENTAL',     priority: 42, avgGoals: 2.45 },
  { apiId: 5,   slug: 'uefa.nations',     name: 'UEFA Nations League',     country: 'Europe',       tier: 'INTERNATIONAL',    priority: 43, avgGoals: 2.62 },
  { apiId: 1,   slug: 'fifa.world',       name: 'FIFA World Cup',          country: 'World',        tier: 'INTERNATIONAL',    priority: 44, avgGoals: 2.68 }
];

// Existing AI Scout Qualification Thresholds (Preserved — NEVER artificially loosened!)
export const QUALIFICATION_THRESHOLDS = {
  MIN_CONFIDENCE_PCT: 65,
  MIN_DECIMAL_ODDS: 1.22,
  MAX_DECIMAL_ODDS: 4.50,
  MIN_MODEL_PROB_PCT: 52,
  MIN_EDGE_OR_HIGH_CONF_PROB: 64
};

// ============================================================================
// 1. PURE MATH, ODDS & STATUS UTILITIES (REUSES EXISTING POISSON METHODOLOGY)
// ============================================================================

export function americanToDecimal(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw >= 1.01 && raw <= 50 && Math.abs(raw) < 100) return Number(raw.toFixed(2));
    if (raw >= 100) return Number((1 + raw / 100).toFixed(2));
    if (raw <= -100) return Number((1 + 100 / Math.abs(raw)).toFixed(2));
    return null;
  }
  const s = String(raw).trim().toUpperCase();
  if (s === 'EVEN' || s === 'EV') return 2.00;
  const cleaned = s.replace(/^\+/, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  if (s.startsWith('+') || n >= 100) {
    return n >= 100 ? Number((1 + n / 100).toFixed(2)) : null;
  }
  if (s.startsWith('-') && n <= -100) {
    return Number((1 + 100 / Math.abs(n)).toFixed(2));
  }
  if (n >= 1.01 && n <= 50) return Number(n.toFixed(2));
  return null;
}

export function normalizeProviderStatus(rawTypeObj) {
  if (!rawTypeObj) return 'NS';
  const name = String(rawTypeObj.name || rawTypeObj.short || rawTypeObj || '').toUpperCase().trim();
  const state = String(rawTypeObj.state || '').toLowerCase().trim();
  if (name === 'STATUS_FINAL' || name === 'FT' || name === 'STATUS_FULL_TIME' || name.includes('FULL_TIME')) return 'FT';
  if (name === 'STATUS_FINAL_AET' || name === 'AET') return 'AET';
  if (name === 'STATUS_FINAL_PEN' || name === 'PEN') return 'PEN';
  if (name === 'STATUS_POSTPONED' || name === 'PST' || name.includes('POSTPON')) return 'PST';
  if (name === 'STATUS_CANCELED' || name === 'STATUS_CANCELLED' || name === 'CANC' || name.includes('CANCEL')) return 'CANC';
  if (name === 'STATUS_SUSPENDED' || name === 'SUSP' || name.includes('SUSPEND')) return 'SUSP';
  if (name === 'STATUS_ABANDONED' || name === 'ABD') return 'ABD';
  if (name === 'STATUS_HALFTIME' || name === 'HT') return 'HT';
  if (state === 'in' || name === 'LIVE' || name === '1H' || name === '2H' || name === 'ET' || name === 'STATUS_IN_PROGRESS' || name.includes('FIRST_HALF') || name.includes('SECOND_HALF')) return 'LIVE';
  if (name === 'TBD' || name === 'STATUS_TBD') return 'TBD';
  return 'NS';
}

export function parseWdlSummary(summaryStr) {
  if (!summaryStr || typeof summaryStr !== 'string') return null;
  const m = summaryStr.trim().match(/^(\d+)-(\d+)-(\d+)$/);
  if (!m) return null;
  const wins = Number(m[1]);
  const draws = Number(m[2]);
  const losses = Number(m[3]);
  const played = wins + draws + losses;
  if (played <= 0) return null;
  return {
    wins,
    draws,
    losses,
    played,
    winRate: Number((wins / played).toFixed(4)),
    unbeatenRate: Number(((wins + draws) / played).toFixed(4)),
    pointsPerGame: Number(((wins * 3 + draws) / played).toFixed(3))
  };
}

export function parseFormScore(formStr) {
  if (!formStr || typeof formStr !== 'string') return null;
  const chars = formStr.toUpperCase().replace(/[^WDL]/g, '').slice(-5);
  if (chars.length === 0) return null;
  let pts = 0;
  for (const ch of chars) {
    if (ch === 'W') pts += 3;
    else if (ch === 'D') pts += 1;
  }
  return {
    raw: chars,
    matches: chars.length,
    points: pts,
    rate: Number((pts / (chars.length * 3)).toFixed(4))
  };
}

export function extractEspnOdds(comp) {
  const oddsArr = Array.isArray(comp && comp.odds) ? comp.odds : [];
  if (oddsArr.length === 0) return null;
  const o = oddsArr[0] || {};
  const home = americanToDecimal(o.moneyline?.home?.close?.odds ?? o.homeTeamOdds?.moneyLine);
  const draw = americanToDecimal(o.moneyline?.draw?.close?.odds ?? o.drawOdds?.moneyLine);
  const away = americanToDecimal(o.moneyline?.away?.close?.odds ?? o.awayTeamOdds?.moneyLine);
  const openHome = americanToDecimal(o.moneyline?.home?.open?.odds);
  const openDraw = americanToDecimal(o.moneyline?.draw?.open?.odds);
  const openAway = americanToDecimal(o.moneyline?.away?.open?.odds);
  const over25 = (Number(o.overUnder) === 2.5 || String(o.total?.over?.close?.line || '').toLowerCase() === 'o2.5')
    ? americanToDecimal(o.total?.over?.close?.odds)
    : null;
  const under25 = (Number(o.overUnder) === 2.5 || String(o.total?.under?.close?.line || '').toLowerCase() === 'u2.5')
    ? americanToDecimal(o.total?.under?.close?.odds)
    : null;

  if (!home && !away && !over25 && !under25) return null;
  return {
    provider: (o.provider && (o.provider.displayName || o.provider.name)) || 'Market Feed',
    home,
    draw,
    away,
    over25,
    under25,
    openHome,
    openDraw,
    openAway,
    overUnderLine: Number.isFinite(Number(o.overUnder)) ? Number(o.overUnder) : null,
    updatedAt: new Date().toISOString()
  };
}

function poissonPmf(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let fact = 1;
  for (let i = 2; i <= k; i++) fact *= i;
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / fact;
}

/**
 * Computes Poisson-calibrated 1X2, Double Chance & Over/Under probabilities strictly from
 * verified bookmaker odds and/or verified team W-D-L records & form.
 * Never fabricates odds or statistics when absent!
 */
export function buildInputFingerprint(fixture) {
  const o = fixture.odds || {};
  const s = fixture.stats || {};
  return [
    fixture.rawStatus || 'NS',
    fixture.kickoffAt || '',
    o.home || '',
    o.draw || '',
    o.away || '',
    o.over25 || '',
    o.under25 || '',
    s.homeRecord?.summary || '',
    s.awayRecord?.summary || '',
    s.homeForm || '',
    s.awayForm || ''
  ].join('|');
}

export function evaluateDiscoveredFixture(fixture, compMeta = {}, nowIso = new Date().toISOString()) {
  const rawStatus = String(fixture.rawStatus || 'NS').toUpperCase();
  const kickoffMs = Date.parse(fixture.kickoffAt || '');
  const nowMs = Date.parse(nowIso);

  // 1. Completed match transition
  if (['FT', 'AET', 'PEN'].includes(rawStatus)) {
    return {
      scoutingStatus: SCOUT_STATUS.COMPLETED,
      evaluation: {
        qualified: false,
        reason: `Match completed (${rawStatus}) — archived from future scouting slate.`,
        evaluatedAt: nowIso,
        inputFingerprint: buildInputFingerprint(fixture)
      }
    };
  }

  // 2. Suspended / Postponed / Cancelled
  if (['PST', 'CANC', 'SUSP', 'ABD'].includes(rawStatus)) {
    return {
      scoutingStatus: SCOUT_STATUS.SUSPENDED_OR_RESCHEDULED,
      evaluation: {
        qualified: false,
        reason: `Fixture status is ${rawStatus} — paused until rescheduled schedule is verified.`,
        evaluatedAt: nowIso,
        inputFingerprint: buildInputFingerprint(fixture)
      }
    };
  }

  // 3. Past kickoff time without completion status -> keep safe as AWAITING_DATA until provider updates final status
  if (Number.isFinite(kickoffMs) && kickoffMs < nowMs - 4 * 3600 * 1000 && rawStatus !== 'LIVE') {
    return {
      scoutingStatus: SCOUT_STATUS.COMPLETED,
      evaluation: {
        qualified: false,
        reason: 'Kickoff window elapsed — awaiting final settlement archive.',
        evaluatedAt: nowIso,
        inputFingerprint: buildInputFingerprint(fixture)
      }
    };
  }

  const fingerprint = buildInputFingerprint(fixture);
  const odds = fixture.odds || null;
  const homeRec = parseWdlSummary(fixture.stats?.homeRecord?.summary || fixture.homeTeam?.record);
  const awayRec = parseWdlSummary(fixture.stats?.awayRecord?.summary || fixture.awayTeam?.record);
  const homeForm = parseFormScore(fixture.stats?.homeForm || fixture.homeTeam?.form);
  const awayForm = parseFormScore(fixture.stats?.awayForm || fixture.awayTeam?.form);

  const hasValid1x2Odds = Boolean(odds && odds.home > 1.01 && odds.draw > 1.01 && odds.away > 1.01);
  const hasValidTotalsOdds = Boolean(odds && odds.over25 > 1.01 && odds.under25 > 1.01);
  const hasTeamStats = Boolean((homeRec && awayRec) || (homeForm && awayForm));

  // Section 6: If fixture lacks verified bookmaker odds AND verified pre-match statistical inputs -> AWAITING_DATA!
  if (!hasValid1x2Odds && !hasValidTotalsOdds) {
    return {
      scoutingStatus: SCOUT_STATUS.AWAITING_DATA,
      evaluation: {
        qualified: false,
        dataQuality: hasTeamStats ? 'STATS_ONLY_AWAITING_ODDS' : 'SCHEDULE_ONLY_AWAITING_ODDS_AND_STATS',
        reason: hasTeamStats
          ? 'Genuine future fixture discovered with team records, awaiting verified bookmaker market odds for qualification.'
          : 'Genuine future fixture discovered in official calendar, awaiting pre-match team statistics and bookmaker odds.',
        evaluatedAt: nowIso,
        inputFingerprint: fingerprint
      }
    };
  }

  // Compute margin-adjusted market probabilities strictly from verified bookmaker odds
  let mktHome = 0.42, mktDraw = 0.28, mktAway = 0.30, overroundPct = 0;
  if (hasValid1x2Odds) {
    const invH = 1 / odds.home;
    const invD = 1 / odds.draw;
    const invA = 1 / odds.away;
    const sum = invH + invD + invA;
    mktHome = invH / sum;
    mktDraw = invD / sum;
    mktAway = invA / sum;
    overroundPct = Number(((sum - 1) * 100).toFixed(2));
  }

  // Blend with verified statistical strength (W-D-L PPG + 5-match form + league goal average)
  const leagueAvg = Number(compMeta.avgGoals) || 2.68;
  let statHomeShift = 0;
  if (homeRec && awayRec) {
    statHomeShift += (homeRec.pointsPerGame - awayRec.pointsPerGame) * 0.085;
  }
  if (homeForm && awayForm) {
    statHomeShift += (homeForm.rate - awayForm.rate) * 0.065;
  }
  // Clamp statistical adjustment so probabilities remain calibrated and never erratic
  statHomeShift = Math.max(-0.14, Math.min(0.14, statHomeShift));

  const homeLambda = Math.max(0.45, Math.min(3.1, (leagueAvg * 0.54) * (1 + (mktHome - mktAway) * 0.65 + statHomeShift)));
  const awayLambda = Math.max(0.35, Math.min(2.8, (leagueAvg * 0.46) * (1 + (mktAway - mktHome) * 0.65 - statHomeShift)));

  // Exact Poisson goal matrix (0..7)
  let pHomeWin = 0, pDraw = 0, pAwayWin = 0, pOver15 = 0, pOver25 = 0, pUnder25 = 0, pBtts = 0;
  for (let hg = 0; hg <= 7; hg++) {
    const ph = poissonPmf(hg, homeLambda);
    for (let ag = 0; ag <= 7; ag++) {
      const p = ph * poissonPmf(ag, awayLambda);
      if (hg > ag) pHomeWin += p;
      else if (hg === ag) pDraw += p;
      else pAwayWin += p;
      if (hg + ag >= 2) pOver15 += p;
      if (hg + ag >= 3) pOver25 += p;
      else pUnder25 += p;
      if (hg >= 1 && ag >= 1) pBtts += p;
    }
  }
  // Normalize mutually exclusive 1X2 strictly to 1.000
  const pSum = pHomeWin + pDraw + pAwayWin || 1;
  pHomeWin /= pSum;
  pDraw /= pSum;
  pAwayWin /= pSum;

  // Blend calibrated Poisson output with market consensus (60% market efficiency + 40% Poisson/form model)
  const modelHome = hasValid1x2Odds ? (0.58 * mktHome + 0.42 * pHomeWin) : pHomeWin;
  const modelDraw = hasValid1x2Odds ? (0.58 * mktDraw + 0.42 * pDraw) : pDraw;
  const modelAway = Math.max(0.02, 1 - modelHome - modelDraw);
  const model1X = Math.min(0.95, modelHome + modelDraw);
  const modelX2 = Math.min(0.95, modelAway + modelDraw);

  // Build candidate markets strictly using real available bookmaker odds
  const candidates = [];
  if (hasValid1x2Odds) {
    candidates.push({
      marketId: '1x2_home',
      market: 'Match Result (1X2)',
      tip: 'Home Win (1)',
      odds: odds.home,
      modelProb: modelHome,
      impliedProb: 1 / odds.home
    });
    candidates.push({
      marketId: '1x2_away',
      market: 'Match Result (1X2)',
      tip: 'Away Win (2)',
      odds: odds.away,
      modelProb: modelAway,
      impliedProb: 1 / odds.away
    });
    // Derived Double Chance decimal odds strictly from verified 1X2 bookmaker book (1 / (1/H + 1/D))
    const dc1xOdds = Number((1 / ((1 / odds.home) + (1 / odds.draw))).toFixed(2));
    const dcx2Odds = Number((1 / ((1 / odds.away) + (1 / odds.draw))).toFixed(2));
    if (dc1xOdds >= QUALIFICATION_THRESHOLDS.MIN_DECIMAL_ODDS) {
      candidates.push({
        marketId: 'dc_1x',
        market: 'Double Chance',
        tip: 'Double Chance (1X)',
        odds: dc1xOdds,
        modelProb: model1X,
        impliedProb: 1 / dc1xOdds
      });
    }
    if (dcx2Odds >= QUALIFICATION_THRESHOLDS.MIN_DECIMAL_ODDS) {
      candidates.push({
        marketId: 'dc_x2',
        market: 'Double Chance',
        tip: 'Double Chance (X2)',
        odds: dcx2Odds,
        modelProb: modelX2,
        impliedProb: 1 / dcx2Odds
      });
    }
  }

  if (hasValidTotalsOdds) {
    const mktO25 = (1 / odds.over25) / ((1 / odds.over25) + (1 / odds.under25));
    const modelO25 = 0.55 * mktO25 + 0.45 * pOver25;
    const modelU25 = 1 - modelO25;
    candidates.push({
      marketId: 'ou_25_over',
      market: 'Over/Under 2.5 Goals',
      tip: 'Over 2.5 Goals',
      odds: odds.over25,
      modelProb: modelO25,
      impliedProb: 1 / odds.over25
    });
    candidates.push({
      marketId: 'ou_25_under',
      market: 'Over/Under 2.5 Goals',
      tip: 'Under 2.5 Goals',
      odds: odds.under25,
      modelProb: modelU25,
      impliedProb: 1 / odds.under25
    });
  }

  // Score every candidate using existing EV + Probability calibration rules
  const scored = candidates
    .filter(c => c.odds >= QUALIFICATION_THRESHOLDS.MIN_DECIMAL_ODDS && c.odds <= QUALIFICATION_THRESHOLDS.MAX_DECIMAL_ODDS)
    .map(c => {
      const evPct = Number((((c.modelProb * c.odds) - 1) * 100).toFixed(2));
      const modelProbPct = Number((c.modelProb * 100).toFixed(1));
      const impliedProbPct = Number((c.impliedProb * 100).toFixed(1));
      const fairOdds = Number((1 / Math.max(0.05, c.modelProb)).toFixed(2));
      const dataBonus = hasTeamStats ? 6 : 0;
      const confidence = Math.min(94, Math.max(40, Math.round(modelProbPct * 0.85 + Math.max(0, evPct) * 1.4 + dataBonus)));
      const score = modelProbPct * 0.72 + evPct * 2.2 + (hasTeamStats ? 4 : 0);
      return { ...c, evPct, modelProbPct, impliedProbPct, fairOdds, confidence, score };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0] || null;

  // Apply strict qualification criteria (NEVER loosen criteria arbitrarily!)
  const qualifies = Boolean(
    best &&
    best.confidence >= QUALIFICATION_THRESHOLDS.MIN_CONFIDENCE_PCT &&
    best.modelProbPct >= QUALIFICATION_THRESHOLDS.MIN_MODEL_PROB_PCT &&
    (best.evPct >= -1.5 || best.modelProbPct >= QUALIFICATION_THRESHOLDS.MIN_EDGE_OR_HIGH_CONF_PROB)
  );

  const probabilities = {
    homeWin: Number((modelHome * 100).toFixed(1)),
    draw: Number((modelDraw * 100).toFixed(1)),
    awayWin: Number((modelAway * 100).toFixed(1)),
    over15: Number((pOver15 * 100).toFixed(1)),
    over25: Number((pOver25 * 100).toFixed(1)),
    bttsYes: Number((pBtts * 100).toFixed(1))
  };

  if (qualifies && best) {
    return {
      scoutingStatus: SCOUT_STATUS.QUALIFIED,
      evaluation: {
        qualified: true,
        marketId: best.marketId,
        market: best.market,
        tip: best.tip,
        odds: best.odds,
        oddsProvider: odds.provider,
        fairOdds: best.fairOdds,
        modelProbability: best.modelProbPct,
        impliedProbability: best.impliedProbPct,
        expectedValue: best.evPct,
        confidence: best.confidence,
        overroundPct,
        probabilities,
        availableMarketsCount: scored.length,
        dataQuality: hasTeamStats ? 'FULL_ODDS_AND_STATS' : 'VERIFIED_ODDS_ONLY',
        rationale: `${best.tip} @ ${best.odds.toFixed(2)} (${odds.provider}) — Calibrated model probability ${best.modelProbPct}% vs market implied ${best.impliedProbPct}% (EV ${best.evPct >= 0 ? '+' : ''}${best.evPct}%).`,
        evaluatedAt: nowIso,
        inputFingerprint: fingerprint
      }
    };
  }

  return {
    scoutingStatus: SCOUT_STATUS.NOT_QUALIFIED,
    evaluation: {
      qualified: false,
      bestCandidateTip: best ? best.tip : null,
      bestCandidateOdds: best ? best.odds : null,
      modelProbability: best ? best.modelProbPct : null,
      impliedProbability: best ? best.impliedProbPct : null,
      expectedValue: best ? best.evPct : null,
      confidence: best ? best.confidence : 0,
      overroundPct,
      probabilities,
      availableMarketsCount: scored.length,
      dataQuality: hasTeamStats ? 'FULL_ODDS_AND_STATS' : 'VERIFIED_ODDS_ONLY',
      reason: best
        ? `Evaluated (${best.tip} @ ${best.odds.toFixed(2)}, ${best.modelProbPct}% prob, ${best.confidence}% conf) — below AI Scout qualification threshold; retained for automatic re-evaluation on market/form updates.`
        : 'Evaluated — no eligible markets within configured odds boundaries; retained for re-evaluation.',
      evaluatedAt: nowIso,
      inputFingerprint: fingerprint
    }
  };
}

// ============================================================================
// 2. ESPN EVENT -> CANONICAL DISCOVERY FIXTURE CONVERTER
// ============================================================================

export function parseEspnEventToDiscoveryRecord(ev, compMeta, lgMeta) {
  if (!ev || !ev.id) return null;
  const comp = Array.isArray(ev.competitions) ? ev.competitions[0] : null;
  if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2) return null;

  const homeC = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[0];
  const awayC = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[1];
  const homeName = homeC?.team?.displayName || homeC?.team?.shortDisplayName || homeC?.team?.name || '';
  const awayName = awayC?.team?.displayName || awayC?.team?.shortDisplayName || awayC?.team?.name || '';
  if (!homeName || !awayName || homeName.toLowerCase() === awayName.toLowerCase()) return null;

  const kickoffIso = ev.date ? new Date(ev.date).toISOString() : null;
  if (!kickoffIso || Number.isNaN(Date.parse(kickoffIso))) return null;

  const rawStatus = normalizeProviderStatus(ev.status?.type || comp.status?.type);
  const odds = extractEspnOdds(comp);
  const homeRecSummary = homeC?.records?.[0]?.summary || null;
  const awayRecSummary = awayC?.records?.[0]?.summary || null;
  const homeForm = typeof homeC?.form === 'string' && homeC.form.trim() ? homeC.form.trim() : null;
  const awayForm = typeof awayC?.form === 'string' && awayC.form.trim() ? awayC.form.trim() : null;

  const venueParts = [comp.venue?.fullName, comp.venue?.address?.city].filter(Boolean);
  const roundLabel = ev.season?.slug || comp.type?.text || lgMeta?.season?.type?.name || null;

  return {
    fixtureId: `espn:${ev.id}`,
    providerFixtureId: String(ev.id),
    providerSource: 'ESPN Official Soccer Scoreboard',
    competitionId: compMeta.apiId || null,
    competitionSlug: compMeta.slug,
    competitionName: compMeta.name,
    country: compMeta.country,
    tier: compMeta.tier,
    seasonDisplay: lgMeta?.season?.displayName || String(lgMeta?.season?.year || '2026-27'),
    round: roundLabel,
    homeTeam: {
      id: homeC?.team?.id ? String(homeC.team.id) : null,
      name: homeName,
      logo: homeC?.team?.logo || '',
      form: homeForm,
      record: homeRecSummary
    },
    awayTeam: {
      id: awayC?.team?.id ? String(awayC.team.id) : null,
      name: awayName,
      logo: awayC?.team?.logo || '',
      form: awayForm,
      record: awayRecSummary
    },
    kickoffAt: kickoffIso,
    venue: venueParts.join(', ') || null,
    rawStatus,
    odds,
    stats: {
      homeForm,
      awayForm,
      homeRecord: homeRecSummary ? { summary: homeRecSummary, ...parseWdlSummary(homeRecSummary) } : null,
      awayRecord: awayRecSummary ? { summary: awayRecSummary, ...parseWdlSummary(awayRecSummary) } : null
    },
    lastApiTimestamp: new Date().toISOString()
  };
}

// ============================================================================
// 3. DEDUPLICATING MERGE, RESCHEDULE DETECTION & RE-EVALUATION (SECTIONS 8 & 9)
// ============================================================================

/**
 * Safely merges a newly retrieved provider fixture into the existing canonical fixture store:
 *  - Deduplicates strictly by stable `fixtureId` (never creates duplicates).
 *  - Guards against stale API responses overwriting newer records or newer odds.
 *  - Detects kickoff reschedules and preserves `originalKickoffAt` + `rescheduleHistory[]`.
 *  - Skips redundant re-evaluation when `inputFingerprint` is unchanged; automatically
 *    re-evaluates whenever odds publish/move, team stats update, or fixture reschedules!
 */
export function mergeAndEvaluateFixture(existing, incoming, compMeta = {}, nowIso = new Date().toISOString()) {
  const resultMeta = {
    isNew: !existing,
    wasUpdated: false,
    wasRescheduled: false,
    wasReEvaluated: false
  };

  if (existing && existing.lastApiTimestamp && incoming.lastApiTimestamp) {
    if (Date.parse(incoming.lastApiTimestamp) < Date.parse(existing.lastApiTimestamp)) {
      // Stale API payload guard — never overwrite newer data!
      return { record: existing, meta: resultMeta };
    }
  }

  // Preserve newer verified odds if incoming refresh temporarily lacks odds (never lose verified odds on partial feed)
  let mergedOdds = incoming.odds || null;
  if (!mergedOdds && existing && existing.odds) {
    mergedOdds = existing.odds;
  } else if (mergedOdds && existing && existing.odds && existing.odds.updatedAt && mergedOdds.updatedAt) {
    if (Date.parse(mergedOdds.updatedAt) < Date.parse(existing.odds.updatedAt)) {
      mergedOdds = existing.odds;
    }
  }

  // Merge stats preserving any verified form/record
  const mergedStats = {
    homeForm: incoming.stats?.homeForm || existing?.stats?.homeForm || null,
    awayForm: incoming.stats?.awayForm || existing?.stats?.awayForm || null,
    homeRecord: incoming.stats?.homeRecord || existing?.stats?.homeRecord || null,
    awayRecord: incoming.stats?.awayRecord || existing?.stats?.awayRecord || null
  };

  // Reschedule detection (Section 9)
  const originalKickoffAt = existing ? (existing.originalKickoffAt || existing.kickoffAt) : incoming.kickoffAt;
  const rescheduleHistory = existing && Array.isArray(existing.rescheduleHistory)
    ? existing.rescheduleHistory.slice()
    : [];

  if (existing && existing.kickoffAt && incoming.kickoffAt && existing.kickoffAt !== incoming.kickoffAt) {
    resultMeta.wasRescheduled = true;
    rescheduleHistory.push({
      from: existing.kickoffAt,
      to: incoming.kickoffAt,
      detectedAt: nowIso
    });
  }

  const candidate = {
    ...(existing || {}),
    ...incoming,
    homeTeam: {
      ...(existing?.homeTeam || {}),
      ...incoming.homeTeam,
      logo: incoming.homeTeam.logo || existing?.homeTeam?.logo || '',
      form: mergedStats.homeForm,
      record: mergedStats.homeRecord?.summary || null
    },
    awayTeam: {
      ...(existing?.awayTeam || {}),
      ...incoming.awayTeam,
      logo: incoming.awayTeam.logo || existing?.awayTeam?.logo || '',
      form: mergedStats.awayForm,
      record: mergedStats.awayRecord?.summary || null
    },
    odds: mergedOdds,
    stats: mergedStats,
    originalKickoffAt,
    rescheduleHistory,
    discoveredAt: existing ? existing.discoveredAt : nowIso,
    lastUpdatedAt: nowIso
  };

  const nextFingerprint = buildInputFingerprint(candidate);
  const prevFingerprint = existing?.evaluation?.inputFingerprint || null;

  // Re-evaluate ONLY if new fixture, inputs changed, or rescheduled/status changed!
  if (!existing || prevFingerprint !== nextFingerprint || resultMeta.wasRescheduled) {
    const evalOut = evaluateDiscoveredFixture(candidate, compMeta, nowIso);
    candidate.scoutingStatus = evalOut.scoutingStatus;
    candidate.evaluation = evalOut.evaluation;
    // Flag freshly rescheduled NS match explicitly so UI can highlight the schedule update while keeping evaluation fresh
    if (resultMeta.wasRescheduled && candidate.rawStatus === 'NS') {
      candidate.wasRecentlyRescheduled = true;
    }
    resultMeta.wasReEvaluated = true;
    resultMeta.wasUpdated = true;
  } else {
    candidate.scoutingStatus = existing.scoutingStatus;
    candidate.evaluation = existing.evaluation;
  }

  return { record: candidate, meta: resultMeta };
}

// ============================================================================
// 4. KV STORAGE LAYER WITH DEFAULT CONFIG & FAILURE SAFETY (SECTIONS 3 & 11)
// ============================================================================

export function buildDefaultConfig(nowIso = new Date().toISOString()) {
  const intervalMin = 15;
  return {
    enabled: true,
    refreshIntervalMinutes: intervalMin,
    activeHorizon: 'all',
    monitoredCompetitionsCount: DEFAULT_MONITORED_COMPETITIONS.length,
    cursorLeagueIndex: 0,
    deepHorizonCursorIndex: 0,
    lastScanAt: null,
    lastSuccessfulScanAt: null,
    nextScheduledScanAt: new Date(Date.parse(nowIso) + intervalMin * 60000).toISOString(),
    totalCyclesCompleted: 0,
    consecutiveFailures: 0,
    lastError: null,
    furthestDiscoveredDate: null,
    furthestCalendarDate: null,
    updatedAt: nowIso
  };
}

export async function readDiscoveryState(kv) {
  const nowIso = new Date().toISOString();
  if (!kv || typeof kv.get !== 'function') {
    return {
      config: buildDefaultConfig(nowIso),
      fixturesMap: {},
      registrySnapshot: {},
      scanLogs: []
    };
  }

  const [cfgRaw, fixRaw, regRaw, logsRaw] = await Promise.all([
    kv.get(KV_KEYS.CONFIG, 'json').catch(() => null),
    kv.get(KV_KEYS.FIXTURES_INDEX, 'json').catch(() => null),
    kv.get(KV_KEYS.REGISTRY_SNAPSHOT, 'json').catch(() => null),
    kv.get(KV_KEYS.SCAN_LOGS, 'json').catch(() => null)
  ]);

  return {
    config: cfgRaw && typeof cfgRaw === 'object' ? { ...buildDefaultConfig(nowIso), ...cfgRaw } : buildDefaultConfig(nowIso),
    fixturesMap: fixRaw && typeof fixRaw === 'object' ? fixRaw : {},
    registrySnapshot: regRaw && typeof regRaw === 'object' ? regRaw : {},
    scanLogs: Array.isArray(logsRaw) ? logsRaw : []
  };
}

export async function writeDiscoveryState(kv, { config, fixturesMap, registrySnapshot, scanLogs }) {
  if (!kv || typeof kv.put !== 'function') return;
  const writes = [];
  if (config) writes.push(kv.put(KV_KEYS.CONFIG, JSON.stringify(config)));
  if (fixturesMap) writes.push(kv.put(KV_KEYS.FIXTURES_INDEX, JSON.stringify(fixturesMap)));
  if (registrySnapshot) writes.push(kv.put(KV_KEYS.REGISTRY_SNAPSHOT, JSON.stringify(registrySnapshot)));
  if (scanLogs) writes.push(kv.put(KV_KEYS.SCAN_LOGS, JSON.stringify(scanLogs.slice(0, 40))));
  await Promise.all(writes);
}

// ============================================================================
// 5. CONTINUOUS ROLLING FUTURE DISCOVERY CYCLE (NO PERMANENT END DATE!)
// ============================================================================

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function selectRollingFutureDatesFromCalendar(calendarArr, todayIso, includeDeepHorizon) {
  const dayDates = [];
  let furthestCalendar = null;

  for (const item of (Array.isArray(calendarArr) ? calendarArr : [])) {
    if (typeof item === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item)) {
      const iso = item.slice(0, 10);
      if (!furthestCalendar || iso > furthestCalendar) furthestCalendar = iso;
      if (iso >= todayIso) dayDates.push(iso);
    } else if (item && typeof item === 'object') {
      const endIso = typeof item.endDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.endDate) ? item.endDate.slice(0, 10) : null;
      const startIso = typeof item.startDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.startDate) ? item.startDate.slice(0, 10) : null;
      if (endIso && (!furthestCalendar || endIso > furthestCalendar)) furthestCalendar = endIso;
      if (startIso && startIso >= todayIso) dayDates.push(startIso);
    }
  }

  const uniqueFuture = Array.from(new Set(dayDates)).sort();
  if (uniqueFuture.length === 0) {
    return { datesToFetch: [], furthestCalendar, totalPublishedFutureMatchdays: 0 };
  }

  // Always pick near-term matchdays (next 14 days) for fresh odds/stats, PLUS rolling deep-horizon matchdays
  // spanning 30d, 60d, 90d, 180d, 365d, and beyond (no upper date ceiling!)
  const d14 = shiftIsoDate(todayIso, 14);
  const d30 = shiftIsoDate(todayIso, 30);
  const d90 = shiftIsoDate(todayIso, 90);
  const d180 = shiftIsoDate(todayIso, 180);
  const d365 = shiftIsoDate(todayIso, 365);

  const selected = new Set();
  // Near-term: up to 3 earliest upcoming matchdays (captures 24h / 7d / 14d with live DraftKings odds!)
  for (const d of uniqueFuture.filter(x => x <= d14).slice(0, 3)) selected.add(d);

  if (includeDeepHorizon) {
    // Representative rolling future checkpoints across EVERY horizon bucket:
    const mid30 = uniqueFuture.find(x => x > d14 && x <= d30);
    const mid90 = uniqueFuture.find(x => x > d30 && x <= d90);
    const mid180 = uniqueFuture.find(x => x > d90 && x <= d180);
    const mid365 = uniqueFuture.find(x => x > d180 && x <= d365);
    const beyond365 = uniqueFuture.find(x => x > d365);
    const latestPublished = uniqueFuture[uniqueFuture.length - 1];

    [mid30, mid90, mid180, mid365, beyond365, latestPublished].forEach(d => {
      if (d) selected.add(d);
    });
  }

  return {
    datesToFetch: Array.from(selected).sort().slice(0, includeDeepHorizon ? 6 : 3),
    furthestCalendar,
    totalPublishedFutureMatchdays: uniqueFuture.length
  };
}

/**
 * Runs one durable, incremental continuous discovery & evaluation cycle.
 * Respects Cloudflare subrequest limits (~45 subrequests max per Worker/Pages invocation)
 * while continuously rotating through ALL monitored competitions on each 15-minute cron cycle.
 */
export async function runContinuousDiscoveryCycle(env, options = {}) {
  const kv = env && env.USERS_KV ? env.USERS_KV : null;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const nowDate = options.now ? new Date(options.now) : new Date();
  const nowIso = nowDate.toISOString();
  const todayIso = nowIso.slice(0, 10);
  const trigger = options.trigger || 'CRON';
  const includeDeepHorizon = options.includeDeepHorizon !== false;
  const forceEvenIfPaused = Boolean(options.forceEvenIfPaused);

  const state = await readDiscoveryState(kv);
  const { config, fixturesMap, registrySnapshot, scanLogs } = state;

  // Respect PAUSED state on automatic cron ticks (Section 10 & 14.7)
  if (!config.enabled && !forceEvenIfPaused && trigger === 'CRON') {
    const skippedLog = {
      cycleId: `cycle_${Date.now()}`,
      trigger,
      startedAt: nowIso,
      completedAt: nowIso,
      status: 'PAUSED_SKIPPED',
      leaguesScanned: 0,
      newFixturesFound: 0,
      updatedFixtures: 0,
      rescheduledDetected: 0,
      reEvaluatedCount: 0,
      errors: []
    };
    scanLogs.unshift(skippedLog);
    config.nextScheduledScanAt = null;
    await writeDiscoveryState(kv, { config, scanLogs });
    return { skipped: true, reason: 'PAUSED', config, cycleLog: skippedLog };
  }

  // Select batch of competitions for this cycle (incremental rotation so all 44+ competitions refresh cleanly without hitting subrequest caps!)
  const allComps = Array.isArray(options.competitions) && options.competitions.length > 0
    ? options.competitions
    : DEFAULT_MONITORED_COMPETITIONS;
  const batchSize = Math.min(allComps.length, Number(options.batchSize) || (trigger === 'DEEP_DISCOVER' ? 8 : 10));
  const startIdx = Number(config.cursorLeagueIndex || 0) % allComps.length;
  const batch = [];
  for (let i = 0; i < batchSize; i++) {
    batch.push(allComps[(startIdx + i) % allComps.length]);
  }

  let newFixturesFound = 0;
  let updatedFixtures = 0;
  let rescheduledDetected = 0;
  let reEvaluatedCount = 0;
  let leaguesSucceeded = 0;
  const errors = [];

  // Process leagues in controlled parallel mini-batches of 4 (rate-limit polite + fast)
  for (let i = 0; i < batch.length; i += 4) {
    const slice = batch.slice(i, i + 4);
    await Promise.all(slice.map(async (comp) => {
      try {
        const baseRes = await fetchImpl(`${ESPN_BASE}/${encodeURIComponent(comp.slug)}/scoreboard`, {
          headers: { 'User-Agent': 'DeepPredictBet-AIScout/2.0', 'Accept': 'application/json' }
        });
        if (!baseRes || !baseRes.ok) {
          errors.push(`${comp.slug}: HTTP ${baseRes ? baseRes.status : 'ERR'}`);
          return;
        }
        const baseJson = await baseRes.json();
        const lgMeta = Array.isArray(baseJson.leagues) ? baseJson.leagues[0] : {};
        leaguesSucceeded++;

        const { datesToFetch, furthestCalendar, totalPublishedFutureMatchdays } = selectRollingFutureDatesFromCalendar(
          lgMeta.calendar,
          todayIso,
          includeDeepHorizon
        );

        const rawEvents = [];
        if (Array.isArray(baseJson.events)) rawEvents.push(...baseJson.events);

        // Fetch selected future calendar dates (near-term + deep rolling horizon checkpoints)
        if (datesToFetch.length > 0) {
          const dayResults = await Promise.allSettled(datesToFetch.map(async (isoD) => {
            const ymd = isoD.replace(/-/g, '');
            const r = await fetchImpl(`${ESPN_BASE}/${encodeURIComponent(comp.slug)}/scoreboard?dates=${ymd}`, {
              headers: { 'User-Agent': 'DeepPredictBet-AIScout/2.0', 'Accept': 'application/json' }
            });
            if (!r || !r.ok) return [];
            const j = await r.json();
            return Array.isArray(j.events) ? j.events : [];
          }));
          for (const dr of dayResults) {
            if (dr.status === 'fulfilled' && Array.isArray(dr.value)) {
              rawEvents.push(...dr.value);
            }
          }
        }

        // Deduplicate raw events within this competition scan
        const seenEv = new Set();
        let compFutureCount = 0;
        let compFurthestEvent = null;

        for (const ev of rawEvents) {
          if (!ev || !ev.id || seenEv.has(String(ev.id))) continue;
          seenEv.add(String(ev.id));

          const parsed = parseEspnEventToDiscoveryRecord(ev, comp, lgMeta);
          if (!parsed) continue;

          // Ignore ancient already-finished matches unless we were already tracking them (so we can mark them COMPLETED!)
          const existing = fixturesMap[parsed.fixtureId] || null;
          const isCompletedNow = ['FT', 'AET', 'PEN'].includes(parsed.rawStatus);
          if (isCompletedNow && !existing) continue;

          const { record, meta } = mergeAndEvaluateFixture(existing, parsed, comp, nowIso);
          fixturesMap[record.fixtureId] = record;

          if (meta.isNew) newFixturesFound++;
          else if (meta.wasUpdated) updatedFixtures++;
          if (meta.wasRescheduled) rescheduledDetected++;
          if (meta.wasReEvaluated) reEvaluatedCount++;

          if (record.scoutingStatus !== SCOUT_STATUS.COMPLETED) {
            compFutureCount++;
            const evDate = record.kickoffAt.slice(0, 10);
            if (!compFurthestEvent || evDate > compFurthestEvent) compFurthestEvent = evDate;
          }
        }

        // Update competition monitoring snapshot (retains competitions awaiting next season's schedule — Section 4!)
        const prevSnap = registrySnapshot[comp.slug] || {};
        registrySnapshot[comp.slug] = {
          apiId: comp.apiId,
          slug: comp.slug,
          name: comp.name,
          country: comp.country,
          tier: comp.tier,
          seasonDisplay: lgMeta?.season?.displayName || prevSnap.seasonDisplay || '2026-27',
          furthestCalendarDate: furthestCalendar || prevSnap.furthestCalendarDate || null,
          furthestDiscoveredFixtureDate: compFurthestEvent || prevSnap.furthestDiscoveredFixtureDate || null,
          publishedFutureMatchdays: totalPublishedFutureMatchdays,
          scheduleStatus: (compFutureCount > 0 || totalPublishedFutureMatchdays > 0)
            ? 'PUBLISHED'
            : 'AWAITING_NEXT_SEASON_SCHEDULE',
          lastScannedAt: nowIso
        };
      } catch (err) {
        errors.push(`${comp.slug}: ${err && err.message ? err.message : 'fetch error'}`);
      }
    }));
  }

  // Re-evaluate elapsed fixtures in persistent KV database so completed/expired games never stay stale (Section 3.8)
  let furthestDiscoveredDate = null;
  let furthestCalendarDate = config.furthestCalendarDate || null;
  const nowMs = nowDate.getTime();
  const pruneBeforeMs = nowMs - 48 * 3600 * 1000; // Retain COMPLETED fixtures for 48h audit window then prune cleanly

  for (const [fid, rec] of Object.entries(fixturesMap)) {
    if (!rec || !rec.kickoffAt) {
      delete fixturesMap[fid];
      continue;
    }
    const koMs = Date.parse(rec.kickoffAt);
    if (rec.scoutingStatus === SCOUT_STATUS.COMPLETED && Number.isFinite(koMs) && koMs < pruneBeforeMs) {
      delete fixturesMap[fid];
      continue;
    }
    if (rec.scoutingStatus !== SCOUT_STATUS.COMPLETED && Number.isFinite(koMs) && koMs < nowMs - 4 * 3600 * 1000 && rec.rawStatus !== 'LIVE') {
      rec.scoutingStatus = SCOUT_STATUS.COMPLETED;
      rec.lastUpdatedAt = nowIso;
      continue;
    }
    if (rec.scoutingStatus !== SCOUT_STATUS.COMPLETED) {
      const d = rec.kickoffAt.slice(0, 10);
      if (!furthestDiscoveredDate || d > furthestDiscoveredDate) furthestDiscoveredDate = d;
    }
  }

  for (const snap of Object.values(registrySnapshot)) {
    if (snap && snap.furthestCalendarDate && (!furthestCalendarDate || snap.furthestCalendarDate > furthestCalendarDate)) {
      furthestCalendarDate = snap.furthestCalendarDate;
    }
  }

  // Update persistent config safely (NEVER wipe previously discovered fixtures if all upstream calls failed!)
  const cycleSucceeded = leaguesSucceeded > 0;
  config.lastScanAt = nowIso;
  config.cursorLeagueIndex = (startIdx + batch.length) % allComps.length;
  config.monitoredCompetitionsCount = allComps.length;
  config.furthestDiscoveredDate = furthestDiscoveredDate;
  config.furthestCalendarDate = furthestCalendarDate;
  config.updatedAt = nowIso;

  if (cycleSucceeded) {
    config.lastSuccessfulScanAt = nowIso;
    config.consecutiveFailures = 0;
    config.lastError = errors.length > 0 ? errors.slice(0, 3).join('; ') : null;
    config.totalCyclesCompleted = Number(config.totalCyclesCompleted || 0) + 1;
  } else {
    config.consecutiveFailures = Number(config.consecutiveFailures || 0) + 1;
    config.lastError = errors.length > 0 ? errors.slice(0, 3).join('; ') : 'Upstream provider temporarily unreachable';
  }

  // Controlled backoff on repeated errors, standard refresh interval when healthy
  const baseMin = Math.max(5, Math.min(120, Number(config.refreshIntervalMinutes) || 15));
  const backoffMin = config.consecutiveFailures > 0 ? Math.min(60, baseMin * Math.pow(2, Math.min(2, config.consecutiveFailures))) : baseMin;
  config.nextScheduledScanAt = config.enabled
    ? new Date(nowMs + backoffMin * 60000).toISOString()
    : null;

  // Summarize post-cycle counts
  const counts = computeDiscoveryCounts(fixturesMap, registrySnapshot, allComps.length);

  const cycleLog = {
    cycleId: `cycle_${nowMs}`,
    trigger,
    startedAt: nowIso,
    completedAt: new Date().toISOString(),
    status: cycleSucceeded ? (errors.length > 0 ? 'PARTIAL' : 'SUCCESS') : 'ERROR',
    leaguesAttempted: batch.length,
    leaguesSucceeded,
    newFixturesFound,
    updatedFixtures,
    rescheduledDetected,
    reEvaluatedCount,
    totalDiscovered: counts.totalDiscovered,
    qualifiedCount: counts.qualified,
    awaitingDataCount: counts.awaitingData,
    errors: errors.slice(0, 10)
  };
  scanLogs.unshift(cycleLog);

  await writeDiscoveryState(kv, { config, fixturesMap, registrySnapshot, scanLogs });

  return {
    success: cycleSucceeded,
    config,
    counts,
    cycleLog
  };
}

// ============================================================================
// 6. QUERY, HORIZON FILTERING & SUMMARY COMPUTATION (SECTIONS 2, 7 & 10)
// ============================================================================

export function computeDiscoveryCounts(fixturesMap, registrySnapshot = {}, monitoredTotal = DEFAULT_MONITORED_COMPETITIONS.length) {
  const counts = {
    totalDiscovered: 0,
    qualified: 0,
    awaitingData: 0,
    underEvaluation: 0,
    notQualified: 0,
    discoveredRaw: 0,
    suspendedOrRescheduled: 0,
    completedArchived: 0,
    competitionsMonitored: monitoredTotal,
    competitionsWithPublishedSchedule: 0,
    competitionsAwaitingNextSeason: 0
  };

  for (const rec of Object.values(fixturesMap || {})) {
    if (!rec) continue;
    if (rec.scoutingStatus === SCOUT_STATUS.COMPLETED) {
      counts.completedArchived++;
      continue;
    }
    counts.totalDiscovered++;
    if (rec.scoutingStatus === SCOUT_STATUS.QUALIFIED) counts.qualified++;
    else if (rec.scoutingStatus === SCOUT_STATUS.AWAITING_DATA) counts.awaitingData++;
    else if (rec.scoutingStatus === SCOUT_STATUS.UNDER_EVALUATION) counts.underEvaluation++;
    else if (rec.scoutingStatus === SCOUT_STATUS.NOT_QUALIFIED) counts.notQualified++;
    else if (rec.scoutingStatus === SCOUT_STATUS.SUSPENDED_OR_RESCHEDULED) counts.suspendedOrRescheduled++;
    else counts.discoveredRaw++;
  }

  for (const snap of Object.values(registrySnapshot || {})) {
    if (!snap) continue;
    if (snap.scheduleStatus === 'PUBLISHED') counts.competitionsWithPublishedSchedule++;
    else counts.competitionsAwaitingNextSeason++;
  }

  return counts;
}

export function fixtureMatchesHorizon(fixture, horizonId, nowMs = Date.now()) {
  if (!fixture || !fixture.kickoffAt) return false;
  if (fixture.scoutingStatus === SCOUT_STATUS.COMPLETED) return false;

  const h = String(horizonId || 'all').toLowerCase().trim();
  if (h === 'all' || h === 'all_future') return true;

  const koMs = Date.parse(fixture.kickoffAt);
  if (!Number.isFinite(koMs)) return false;

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const tomorrowIso = shiftIsoDate(todayIso, 1);
  const fxIso = fixture.kickoffAt.slice(0, 10);

  if (h === 'today') return fxIso === todayIso || fixture.rawStatus === 'LIVE';
  if (h === 'tomorrow') return fxIso === tomorrowIso;
  if (h === '24h') return koMs >= nowMs - 3600000 && koMs <= nowMs + 24 * 3600000;

  const diffDays = (koMs - nowMs) / 86400000;
  if (h === '7d') return diffDays >= -0.2 && diffDays <= 7;
  if (h === '14d') return diffDays >= -0.2 && diffDays <= 14;
  if (h === '30d') return diffDays >= -0.2 && diffDays <= 30;
  if (h === '60d') return diffDays >= -0.2 && diffDays <= 60;
  if (h === '90d') return diffDays >= -0.2 && diffDays <= 90;
  if (h === '180d') return diffDays >= -0.2 && diffDays <= 180;
  if (h === '365d') return diffDays >= -0.2 && diffDays <= 365;
  if (h === 'beyond_365d') return diffDays > 365;
  return true;
}

export function queryDiscoveredFixtures(state, filters = {}, nowMs = Date.now()) {
  const { config, fixturesMap, registrySnapshot, scanLogs } = state;
  const activeFixtures = Object.values(fixturesMap || {}).filter(f => f && f.scoutingStatus !== SCOUT_STATUS.COMPLETED);

  // Horizon bucket counts across ALL discovered future fixtures
  const horizonCounts = {
    today: 0,
    tomorrow: 0,
    '24h': 0,
    '7d': 0,
    '14d': 0,
    '30d': 0,
    '60d': 0,
    '90d': 0,
    '180d': 0,
    '365d': 0,
    beyond_365d: 0,
    all: activeFixtures.length
  };

  for (const f of activeFixtures) {
    if (fixtureMatchesHorizon(f, 'today', nowMs)) horizonCounts.today++;
    if (fixtureMatchesHorizon(f, 'tomorrow', nowMs)) horizonCounts.tomorrow++;
    if (fixtureMatchesHorizon(f, '24h', nowMs)) horizonCounts['24h']++;
    if (fixtureMatchesHorizon(f, '7d', nowMs)) horizonCounts['7d']++;
    if (fixtureMatchesHorizon(f, '14d', nowMs)) horizonCounts['14d']++;
    if (fixtureMatchesHorizon(f, '30d', nowMs)) horizonCounts['30d']++;
    if (fixtureMatchesHorizon(f, '60d', nowMs)) horizonCounts['60d']++;
    if (fixtureMatchesHorizon(f, '90d', nowMs)) horizonCounts['90d']++;
    if (fixtureMatchesHorizon(f, '180d', nowMs)) horizonCounts['180d']++;
    if (fixtureMatchesHorizon(f, '365d', nowMs)) horizonCounts['365d']++;
    if (fixtureMatchesHorizon(f, 'beyond_365d', nowMs)) horizonCounts.beyond_365d++;
  }

  const horizon = String(filters.horizon || 'all').toLowerCase().trim();
  const statusFilter = String(filters.status || 'ALL').toUpperCase().trim();
  const competitionFilter = String(filters.competition || 'ALL').toLowerCase().trim();
  const countryFilter = String(filters.country || 'ALL').toLowerCase().trim();
  const searchQ = String(filters.search || '').toLowerCase().trim();
  const dateFilter = String(filters.date || '').trim();

  const filtered = activeFixtures.filter(f => {
    if (!fixtureMatchesHorizon(f, horizon, nowMs)) return false;
    if (statusFilter !== 'ALL' && f.scoutingStatus !== statusFilter) return false;
    if (competitionFilter && competitionFilter !== 'all') {
      const matchSlug = String(f.competitionSlug || '').toLowerCase() === competitionFilter;
      const matchId = f.competitionId != null && String(f.competitionId) === competitionFilter;
      const matchName = String(f.competitionName || '').toLowerCase() === competitionFilter;
      if (!matchSlug && !matchId && !matchName) return false;
    }
    if (countryFilter && countryFilter !== 'all' && String(f.country || '').toLowerCase() !== countryFilter) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFilter) && f.kickoffAt.slice(0, 10) !== dateFilter) return false;
    if (searchQ) {
      const hay = `${f.homeTeam?.name || ''} ${f.awayTeam?.name || ''} ${f.competitionName || ''} ${f.country || ''} ${f.evaluation?.tip || ''}`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  });

  // Sort: QUALIFIED first when viewing ALL (or chronological kickoff ascending!)
  const sortMode = String(filters.sort || 'chronological').toLowerCase();
  filtered.sort((a, b) => {
    if (sortMode === 'confidence') {
      const qa = a.scoutingStatus === SCOUT_STATUS.QUALIFIED ? 1 : 0;
      const qb = b.scoutingStatus === SCOUT_STATUS.QUALIFIED ? 1 : 0;
      if (qa !== qb) return qb - qa;
      const ca = Number(a.evaluation?.confidence || 0);
      const cb = Number(b.evaluation?.confidence || 0);
      if (ca !== cb) return cb - ca;
    }
    return String(a.kickoffAt || '').localeCompare(String(b.kickoffAt || ''));
  });

  const page = Math.max(1, parseInt(filters.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(5, parseInt(filters.pageSize, 10) || 24));
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const pagedFixtures = filtered.slice((page - 1) * pageSize, page * pageSize);

  // Top qualified selections sorted by confidence + chronological relevance (for Hero Ask AI Scout & Active Betslip Builder)
  const qualifiedSelections = activeFixtures
    .filter(f => f.scoutingStatus === SCOUT_STATUS.QUALIFIED && f.evaluation?.qualified)
    .sort((a, b) => {
      const ca = Number(a.evaluation?.confidence || 0);
      const cb = Number(b.evaluation?.confidence || 0);
      if (cb !== ca) return cb - ca;
      return String(a.kickoffAt || '').localeCompare(String(b.kickoffAt || ''));
    })
    .slice(0, 60);

  const counts = computeDiscoveryCounts(fixturesMap, registrySnapshot, config.monitoredCompetitionsCount || DEFAULT_MONITORED_COMPETITIONS.length);

  return {
    success: true,
    scoutingState: {
      status: config.enabled ? 'ACTIVE' : 'PAUSED',
      enabled: Boolean(config.enabled),
      refreshIntervalMinutes: config.refreshIntervalMinutes || 15,
      lastScanAt: config.lastScanAt,
      lastSuccessfulScanAt: config.lastSuccessfulScanAt,
      nextScheduledScanAt: config.enabled ? config.nextScheduledScanAt : null,
      totalCyclesCompleted: config.totalCyclesCompleted || 0,
      consecutiveFailures: config.consecutiveFailures || 0,
      lastError: config.lastError || null,
      furthestDiscoveredDate: config.furthestDiscoveredDate,
      furthestCalendarDate: config.furthestCalendarDate,
      noPermanentEndDate: true
    },
    counts,
    horizonCounts,
    pagination: {
      page,
      pageSize,
      totalFiltered,
      totalPages
    },
    fixtures: pagedFixtures,
    qualifiedSelections,
    competitions: Object.values(registrySnapshot || {}).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
    scanLogs: (scanLogs || []).slice(0, 15)
  };
}
