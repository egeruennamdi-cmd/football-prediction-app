/**
 * DeepPredictBet — Dynamic League & Tournament Standings Intelligence Core (Server-Side)
 *
 * Shared authoritative standings, tournament-format, knockout-bracket, and statistical
 * intelligence engine consumed by:
 *   1. Cloudflare Pages Function: /api/standings
 *   2. Persistent Cloudflare Scheduled Cron Worker: workers/ai-scout-cron/worker.js (every 15 min)
 *
 * Architectural Guarantees:
 *   - Central Competition Authority: Synchronised directly with DEFAULT_MONITORED_COMPETITIONS
 *     (derived from 🏆 Top Leagues Elite + 🌐 Country Directory A-Z) plus API-Sports-mapped
 *     competitions without ESPN slugs.
 *   - ZERO fabricated standings, points, positions, or player statistics.
 *   - Preserves official competition ranking order, tie-breakers & qualification/promotion/relegation
 *     metadata directly from authoritative providers (ESPN Official Soccer API + API-Sports v3).
 *   - Automatic competition format detection:
 *       DOMESTIC_LEAGUE | LEAGUE_PHASE | MULTI_GROUP | KNOCKOUT_CUP
 *   - Match-verified Advanced Statistical Intelligence (computed strictly from completed matches
 *     of the exact competition & season + official provider player leaders):
 *       Top Goal Scorers, Top Assist Providers, Clean-Sheet Rankings, Best Defensive Records,
 *       Highest-Scoring / Best Attacking Teams, Home & Away Performance Rankings,
 *       Winning Streaks, Unbeaten Runs, Current Form (Last 5) Rankings, and Next Fixtures.
 *   - Postponed (PST), Abandoned (ABD), Cancelled (CANC), and Suspended (SUSP) matches are
 *     explicitly surfaced as disrupted matches and NEVER counted toward points or played totals.
 *   - Built-in subrequest budget guard (<= 40 fetches/invocation), KV snapshot caching,
 *     stale-data detection (never presenting stale data as freshly verified), retry backoff,
 *     and live provider-health telemetry.
 */

import { DEFAULT_MONITORED_COMPETITIONS } from '../scout/_discoveryEngine.js';

const ESPN_SITE_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_V2_BASE = 'https://site.api.espn.com/apis/v2/sports/soccer';
const ESPN_CORE_BASE = 'https://sports.core.api.espn.com/v2/sports/soccer';
const API_SPORTS_HOST = 'https://v3.football.api-sports.io';
const FALLBACK_API_KEY = '2a68951288bede4261ef3365fa11f2c8';

export const STANDINGS_KV_KEYS = {
  SNAPSHOT_PREFIX: 'standings:snapshot:v2:',
  REGISTRY_INDEX: 'standings:registry_index:v2',
  PROVIDER_HEALTH: 'standings:provider_health:v2',
  SYNC_STATE: 'standings:sync_state:v2'
};

export const COMPETITION_FORMAT = {
  DOMESTIC_LEAGUE: 'DOMESTIC_LEAGUE',
  LEAGUE_PHASE: 'LEAGUE_PHASE',
  MULTI_GROUP: 'MULTI_GROUP',
  KNOCKOUT_CUP: 'KNOCKOUT_CUP'
};

// Freshness TTLs (ms)
const TTL_LIVE_MS = 2 * 60 * 1000;         // 2 minutes when live matches are in play
const TTL_ACTIVE_MS = 10 * 60 * 1000;      // 10 minutes for current active season
const TTL_HISTORICAL_MS = 24 * 60 * 60 * 1000; // 24 hours for historical seasons
const STALE_GRACE_MS = 72 * 60 * 60 * 1000;    // Retain stale snapshot on provider outage, explicitly flagged isStale:true
const MAX_SUBREQUESTS_PER_CALL = 38;       // Strictly under Cloudflare Workers 50-subrequest limit

// Additional API-Sports-mapped competitions from Country Directory A-Z without ESPN slugs
const EXTRA_API_ONLY_COMPETITIONS = [
  { apiId: 138, slug: null, name: 'Serie C', country: 'Italy', tier: 'TIER_3', priority: 95, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 80,  slug: null, name: '3. Liga', country: 'Germany', tier: 'TIER_3', priority: 96, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 95,  slug: null, name: 'Liga Portugal 2', country: 'Portugal', tier: 'TIER_2', priority: 97, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 308, slug: null, name: 'Saudi First Division', country: 'Saudi Arabia', tier: 'TIER_2', priority: 98, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 204, slug: null, name: '1. Lig', country: 'Turkey', tier: 'TIER_2', priority: 99, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 145, slug: null, name: 'Challenger Pro League', country: 'Belgium', tier: 'TIER_2', priority: 100, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 208, slug: null, name: 'Challenge League', country: 'Switzerland', tier: 'TIER_2', priority: 101, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 219, slug: null, name: '2. Liga', country: 'Austria', tier: 'TIER_2', priority: 102, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 106, slug: null, name: 'Ekstraklasa', country: 'Poland', tier: 'TIER_1', priority: 103, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 345, slug: null, name: 'Czech First League', country: 'Czech Republic', tier: 'TIER_1', priority: 104, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 210, slug: null, name: 'Croatian HNL', country: 'Croatia', tier: 'TIER_1', priority: 105, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 286, slug: null, name: 'Serbian SuperLiga', country: 'Serbia', tier: 'TIER_1', priority: 106, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 333, slug: null, name: 'Ukrainian Premier League', country: 'Ukraine', tier: 'TIER_1', priority: 107, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 310, slug: null, name: 'Abissnet Superiore', country: 'Albania', tier: 'TIER_1', priority: 108, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 283, slug: null, name: 'Liga I', country: 'Romania', tier: 'TIER_1', priority: 109, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 271, slug: null, name: 'NB I', country: 'Hungary', tier: 'TIER_1', priority: 110, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 399, slug: null, name: 'NPFL', country: 'Nigeria', tier: 'TIER_1', priority: 111, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 233, slug: null, name: 'Egyptian Premier League', country: 'Egypt', tier: 'TIER_1', priority: 112, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 200, slug: null, name: 'Moroccan Botola Pro 1', country: 'Morocco', tier: 'TIER_1', priority: 113, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 186, slug: null, name: 'Algerian Ligue 1', country: 'Algeria', tier: 'TIER_1', priority: 114, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 202, slug: null, name: 'Tunisian Ligue 1', country: 'Tunisia', tier: 'TIER_1', priority: 115, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 570, slug: null, name: 'Ghana Premier League', country: 'Ghana', tier: 'TIER_1', priority: 116, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 292, slug: null, name: 'K League 1', country: 'South Korea', tier: 'TIER_1', priority: 117, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 301, slug: null, name: 'UAE Pro League', country: 'United Arab Emirates', tier: 'TIER_1', priority: 118, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 305, slug: null, name: 'Qatar Stars League', country: 'Qatar', tier: 'TIER_1', priority: 119, competitionType: 'domestic_league', inTopLeaguesElite: true, inCountryDirectory: true },
  { apiId: 99,  slug: null, name: 'J2 League', country: 'Japan', tier: 'TIER_2', priority: 120, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true }
];

// Additional women's & major leagues supported by ESPN
const EXTRA_ESPN_COMPETITIONS = [
  { apiId: 44,  slug: 'eng.w.1', name: "Women's Super League", country: 'England', tier: 'TIER_1', priority: 93, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 142, slug: 'esp.w.1', name: 'Liga F', country: 'Spain', tier: 'TIER_1', priority: 94, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 64,  slug: 'fra.w.1', name: 'Première Ligue Féminine', country: 'France', tier: 'TIER_1', priority: 95, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 525, slug: 'uefa.wchampions', name: "UEFA Women's Champions League", country: 'Europe', tier: 'CONTINENTAL', priority: 96, competitionType: 'international_club', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 254, slug: 'usa.nwsl', name: 'NWSL', country: 'USA', tier: 'TIER_1', priority: 97, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 673, slug: 'mex.w.1', name: 'Liga MX Femenil', country: 'Mexico', tier: 'TIER_1', priority: 98, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 91,  slug: 'ned.w.1', name: 'Eredivisie Vrouwen', country: 'Netherlands', tier: 'TIER_1', priority: 99, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true },
  { apiId: 190, slug: 'aus.w.1', name: 'A-League Women', country: 'Australia', tier: 'TIER_1', priority: 100, competitionType: 'domestic_league', inTopLeaguesElite: false, inCountryDirectory: true }
];

// Official tiebreaker descriptions by competition
const OFFICIAL_TIEBREAKER_RULES = {
  'eng.1': 'Points → Goal Difference → Goals Scored → Head-to-Head Points → Head-to-Head Away Goals',
  'esp.1': 'Points → Head-to-Head Points → Head-to-Head Goal Difference → Overall Goal Difference → Goals Scored',
  'ita.1': 'Points → Head-to-Head Points → Head-to-Head Goal Difference → Overall Goal Difference → Goals Scored',
  'ger.1': 'Points → Goal Difference → Goals Scored → Head-to-Head Points → Head-to-Head Away Goals',
  'fra.1': 'Points → Goal Difference → Head-to-Head Points → Head-to-Head GD → Overall Goals Scored',
  'uefa.champions': 'Points → Goal Difference → Goals Scored → Away Goals Scored → Wins → Away Wins → UEFA Coefficient',
  'uefa.europa': 'Points → Goal Difference → Goals Scored → Away Goals Scored → Wins → Away Wins → UEFA Coefficient',
  'uefa.europa.conf': 'Points → Goal Difference → Goals Scored → Away Goals Scored → Wins → Away Wins → UEFA Coefficient',
  'fifa.world': 'Points → Goal Difference → Goals Scored → Head-to-Head → Fair Play Points',
  'caf.nations': 'Points → Head-to-Head Points → Head-to-Head GD → Overall Goal Difference → Goals Scored',
  'usa.1': 'Points → Wins → Goal Difference → Goals Scored → Fewest Disciplinary Points'
};

const LEAGUE_PHASE_SLUGS = new Set([
  'uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'afc.champions'
]);

const MULTI_GROUP_SLUGS = new Set([
  'fifa.world', 'fifa.wwc', 'fifa.cwc', 'caf.nations', 'caf.champions', 'caf.confed',
  'conmebol.libertadores', 'conmebol.sudamericana', 'conmebol.america', 'uefa.euro',
  'uefa.nations', 'uefa.wchampions', 'afc.asian.cup', 'afc.cup', 'concacaf.leagues.cup',
  'usa.1', 'bra.camp.paulista'
]);

const KNOCKOUT_CUP_SLUGS = new Set([
  'eng.fa', 'eng.league_cup', 'ita.coppa_italia', 'esp.copa_del_rey', 'ger.dfb_pokal',
  'fra.coupe_de_france', 'por.taca.portugal', 'ned.cup', 'ksa.kings.cup', 'sco.tennents',
  'sco.cis', 'bra.copa_do_brazil', 'arg.copa', 'col.copa', 'chi.copa_chi', 'usa.open',
  'uefa.super_cup', 'concacaf.champions'
]);

const NEUTRAL_CREST_SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCIgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4Ij48cGF0aCBkPSJNMjQgNCBMNDAgMTAgTDQwIDI0IEM0MCAzMyAzMyA0MSAyNCA0NCBDMTUgNDEgOCAzMyA4IDI0IEw4IDEwIFoiIGZpbGw9IiMxZTI5M2IiIHN0cm9rZT0iIzM4YmRmOCIgc3Ryb2tlLXdpZHRoPSIyIi8+PGNpcmNsZSBjeD0iMjQiIGN5PSIyMiIgcj0iOSIgZmlsbD0iIzBmMTcyYSIgc3Ryb2tlPSIjNjBhNWZhIiBzdHJva2Utd2lkdGg9IjEuNSIvPjxjaXJjbGUgY3g9IjI0IiBjeT0iMjIiIHI9IjMiIGZpbGw9IiM2MGE1ZmEiLz48L3N2Zz4=';

function normStr(s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getMasterCompetitionCatalog() {
  const seenKey = new Set();
  const list = [];
  const merged = [
    ...DEFAULT_MONITORED_COMPETITIONS,
    ...EXTRA_ESPN_COMPETITIONS,
    ...EXTRA_API_ONLY_COMPETITIONS
  ];

  for (const c of merged) {
    const key = c.slug ? `slug:${c.slug.toLowerCase()}` : `api:${c.apiId}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);

    const slug = c.slug ? String(c.slug).toLowerCase() : null;
    const expectedFormat = detectExpectedFormat(c);
    list.push({
      id: slug || `api-${c.apiId}`,
      apiId: c.apiId != null ? Number(c.apiId) : null,
      espnSlug: slug,
      name: c.name,
      country: c.country,
      tier: c.tier || 'TIER_1',
      priority: c.priority || 99,
      competitionType: c.competitionType || 'domestic_league',
      expectedFormat,
      inTopLeaguesElite: Boolean(c.inTopLeaguesElite),
      inCountryDirectory: Boolean(c.inCountryDirectory),
      providers: [
        ...(slug ? ['espn'] : []),
        ...(c.apiId ? ['api-sports'] : [])
      ],
      tiebreakerRule: (slug && OFFICIAL_TIEBREAKER_RULES[slug]) || 'Official Competition Ranking Rules (Points → Goal Difference → Goals Scored)'
    });
  }
  return list;
}

export function detectExpectedFormat(comp) {
  const slug = String(comp?.espnSlug || comp?.slug || '').toLowerCase();
  const type = String(comp?.competitionType || '').toLowerCase();
  const name = normStr(comp?.name || '');

  if (LEAGUE_PHASE_SLUGS.has(slug) || /\b(champions league|europa league|conference league)\b/.test(name) && !/caf|women|concacaf/.test(name)) {
    return COMPETITION_FORMAT.LEAGUE_PHASE;
  }
  if (KNOCKOUT_CUP_SLUGS.has(slug) || type === 'domestic_cup') {
    return COMPETITION_FORMAT.KNOCKOUT_CUP;
  }
  if (MULTI_GROUP_SLUGS.has(slug) || type === 'international_national' || type === 'international_club') {
    return COMPETITION_FORMAT.MULTI_GROUP;
  }
  return COMPETITION_FORMAT.DOMESTIC_LEAGUE;
}

/**
 * Resolves any incoming competition query (slug, API numeric ID, name + country)
 * into a canonical competition descriptor without cross-country collisions.
 */
export function resolveCompetitionDescriptor({ slug, league, country, name } = {}) {
  const catalog = getMasterCompetitionCatalog();
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const cleanLeague = String(league || '').trim();
  const cleanCountry = normStr(country || '');
  const cleanName = normStr(name || cleanLeague || '');

  // 1. Exact ESPN slug match
  if (cleanSlug) {
    const bySlug = catalog.find(c => c.espnSlug === cleanSlug);
    if (bySlug) return bySlug;
    // Allow dynamic pass-through of ANY valid ESPN soccer slug (future competitions added automatically!)
    if (/^[a-z]{2,12}\.[a-z0-9._-]{1,32}$/i.test(cleanSlug)) {
      return {
        id: cleanSlug,
        apiId: /^\d+$/.test(cleanLeague) ? Number(cleanLeague) : null,
        espnSlug: cleanSlug,
        name: name || cleanSlug.toUpperCase(),
        country: country || 'International',
        tier: 'TIER_1',
        priority: 150,
        competitionType: 'domestic_league',
        expectedFormat: detectExpectedFormat({ slug: cleanSlug, name }),
        inTopLeaguesElite: false,
        inCountryDirectory: true,
        providers: ['espn'],
        tiebreakerRule: 'Official Competition Ranking Rules'
      };
    }
  }

  // 2. Exact stable numeric API-Sports ID match
  if (/^\d+$/.test(cleanLeague)) {
    const numId = Number(cleanLeague);
    const byId = catalog.find(c => c.apiId === numId);
    if (byId) return byId;
    return {
      id: `api-${numId}`,
      apiId: numId,
      espnSlug: null,
      name: name || `Competition #${numId}`,
      country: country || 'International',
      tier: 'TIER_1',
      priority: 160,
      competitionType: 'domestic_league',
      expectedFormat: COMPETITION_FORMAT.DOMESTIC_LEAGUE,
      inTopLeaguesElite: false,
      inCountryDirectory: true,
      providers: ['api-sports'],
      tiebreakerRule: 'Official Competition Ranking Rules'
    };
  }

  // 3. Country-scoped exact name match (prevents Italy Serie A vs Brazil Série A collisions!)
  if (cleanName && cleanCountry) {
    const exactCountryHit = catalog.find(c =>
      normStr(c.country) === cleanCountry &&
      (normStr(c.name) === cleanName || normStr(c.name).includes(cleanName) || cleanName.includes(normStr(c.name)))
    );
    if (exactCountryHit) return exactCountryHit;
  }

  // 4. Exact global name / common alias match
  const aliasToSlug = {
    'epl': 'eng.1', 'premier league': 'eng.1', 'english premier league': 'eng.1',
    'la liga': 'esp.1', 'laliga': 'esp.1', 'spanish laliga': 'esp.1',
    'serie a': 'ita.1', 'italian serie a': 'ita.1',
    'bundesliga': 'ger.1', 'german bundesliga': 'ger.1',
    'ligue 1': 'fra.1', 'french ligue 1': 'fra.1',
    'champions league': 'uefa.champions', 'ucl': 'uefa.champions', 'uefa champions league': 'uefa.champions',
    'europa league': 'uefa.europa', 'uel': 'uefa.europa', 'uefa europa league': 'uefa.europa',
    'conference league': 'uefa.europa.conf', 'uecl': 'uefa.europa.conf', 'uefa conference league': 'uefa.europa.conf',
    'championship': 'eng.2', 'efl championship': 'eng.2', 'english championship': 'eng.2',
    'world cup': 'fifa.world', 'fifa world cup': 'fifa.world',
    'afcon': 'caf.nations', 'africa cup of nations': 'caf.nations',
    'caf champions league': 'caf.champions', 'caf cl': 'caf.champions',
    'saudi pro league': 'ksa.1', 'spl': 'ksa.1',
    'mls': 'usa.1', 'major league soccer': 'usa.1',
    'fa cup': 'eng.fa', 'efl cup': 'eng.league_cup', 'carabao cup': 'eng.league_cup',
    'copa del rey': 'esp.copa_del_rey', 'coppa italia': 'ita.coppa_italia', 'dfb pokal': 'ger.dfb_pokal',
    'coupe de france': 'fra.coupe_de_france',
    'south african psl': 'rsa.1', 'dstv premiership': 'rsa.1', 'psl': 'rsa.1',
    'brasileirao': 'bra.1', 'brasileirao serie a': 'bra.1',
    'primeira liga': 'por.1', 'eredivisie': 'ned.1', 'super lig': 'tur.1'
  };

  if (cleanName && aliasToSlug[cleanName]) {
    // Only use alias when country does not contradict it
    const candidate = catalog.find(c => c.espnSlug === aliasToSlug[cleanName]);
    if (candidate && (!cleanCountry || normStr(candidate.country) === cleanCountry)) {
      return candidate;
    }
  }

  if (cleanName) {
    const direct = catalog.find(c => normStr(c.name) === cleanName);
    if (direct && (!cleanCountry || normStr(direct.country) === cleanCountry)) {
      return direct;
    }
  }

  // 5. Unmapped competition — return honest descriptor (never default to Premier League when foreign country specified!)
  if (cleanLeague || cleanName || cleanCountry) {
    return {
      id: `unmapped:${normStr(cleanCountry || 'global').replace(/\s+/g, '-')}:${normStr(cleanName || cleanLeague || 'unknown').replace(/\s+/g, '-')}`,
      apiId: null,
      espnSlug: null,
      name: name || cleanLeague || 'Unknown Competition',
      country: country || 'International',
      tier: 'UNMAPPED',
      priority: 999,
      competitionType: 'domestic_league',
      expectedFormat: COMPETITION_FORMAT.DOMESTIC_LEAGUE,
      inTopLeaguesElite: false,
      inCountryDirectory: true,
      providers: [],
      tiebreakerRule: 'Official Competition Ranking Rules'
    };
  }

  // Default landing competition when no parameter supplied: English Premier League
  return catalog.find(c => c.espnSlug === 'eng.1') || catalog[0];
}

// ============================================================================
// 2. RESILIENT FETCH WITH RETRIES, TIMEOUT & SUBREQUEST BUDGET GUARD
// ============================================================================

async function budgetedFetchJson(url, { headers = {}, timeoutMs = 8000, retries = 1, budget = null } = {}) {
  if (budget) {
    if (budget.used >= budget.limit) {
      return { ok: false, status: 429, error: 'Subrequest budget cap reached', data: null, budgetCapped: true };
    }
    budget.used += 1;
  }

  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const started = Date.now();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'DeepPredictBet-StandingsEngine/2.0',
          'Accept': 'application/json',
          ...headers
        },
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      const latencyMs = Date.now() - started;
      if (res.ok) {
        const data = await res.json();
        return { ok: true, status: res.status, latencyMs, data };
      }
      lastErr = `HTTP ${res.status}`;
      if (res.status === 404 || res.status === 400) {
        return { ok: false, status: res.status, latencyMs, error: lastErr, data: null };
      }
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastErr = err && err.message ? err.message : 'Network error';
    }
    if (attempt < retries) {
      await new Promise(r => setTimeout(r, 150 * (attempt + 1)));
    }
  }
  return { ok: false, status: 0, error: lastErr || 'Fetch failed', data: null };
}

async function runWithConcurrency(items, concurrency, workerFn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await workerFn(items[idx], idx);
    }
  }
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

// ============================================================================
// 3. ZONE & QUALIFICATION CLASSIFICATION FROM OFFICIAL PROVIDER NOTES
// ============================================================================

function classifyQualificationZone(noteObj, rank, totalTeams, format) {
  const desc = String(noteObj?.description || '').trim();
  const lower = desc.toLowerCase();
  const providerColor = noteObj?.color || null;

  if (lower.includes('champions league') && lower.includes('qualif')) {
    return { zone: 'ucl-q', zoneColor: '#60a5fa', zoneLabel: desc };
  }
  if (lower.includes('champions league') || lower.includes('libertadores') || lower.includes('caf champions') || lower.includes('afc champions')) {
    return { zone: 'ucl', zoneColor: '#38bdf8', zoneLabel: desc };
  }
  if (lower.includes('europa league') || lower.includes('sudamericana') || lower.includes('confederation cup')) {
    return { zone: 'uel', zoneColor: '#f59e0b', zoneLabel: desc };
  }
  if (lower.includes('conference league')) {
    return { zone: 'uecl', zoneColor: '#10b981', zoneLabel: desc };
  }
  if (lower.includes('round of 16') || lower.includes('round of 32') || lower.includes('advance') || lower.includes('quarterfinal') || lower.includes('direct')) {
    return { zone: 'knockout', zoneColor: '#10b981', zoneLabel: desc };
  }
  if (lower.includes('promotion') && !lower.includes('playoff') && !lower.includes('play-off')) {
    return { zone: 'promo', zoneColor: '#10b981', zoneLabel: desc };
  }
  if (lower.includes('relegation') && (lower.includes('playoff') || lower.includes('play-off'))) {
    return { zone: 'relegation-playoff', zoneColor: '#fb923c', zoneLabel: desc };
  }
  if (lower.includes('relegation') || lower.includes('eliminated')) {
    return { zone: 'relegation', zoneColor: '#ef4444', zoneLabel: desc };
  }
  if (lower.includes('playoff') || lower.includes('play-off') || lower.includes('wildcard') || lower.includes('wild card')) {
    return { zone: 'playoff', zoneColor: '#a855f7', zoneLabel: desc };
  }
  if (desc) {
    return { zone: 'qualified', zoneColor: providerColor || '#38bdf8', zoneLabel: desc };
  }

  // For UEFA 36-team League Phase where 25-36 have no provider note -> explicitly mark Eliminated
  if (format === COMPETITION_FORMAT.LEAGUE_PHASE && totalTeams >= 32 && rank >= 25) {
    return { zone: 'relegation', zoneColor: '#ef4444', zoneLabel: 'Eliminated' };
  }

  return { zone: 'normal', zoneColor: null, zoneLabel: '' };
}

function getStatValue(statsArr, name, fallback = 0) {
  if (!Array.isArray(statsArr)) return fallback;
  const hit = statsArr.find(s => s && (s.name === name || s.type === name));
  if (!hit) return fallback;
  if (hit.value !== undefined && hit.value !== null && Number.isFinite(Number(hit.value))) {
    return Number(hit.value);
  }
  if (hit.displayValue !== undefined && hit.displayValue !== null && hit.displayValue !== '') {
    const parsed = Number(String(hit.displayValue).replace(/[^0-9.-]/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function getStatDisplay(statsArr, name, fallback = '') {
  if (!Array.isArray(statsArr)) return fallback;
  const hit = statsArr.find(s => s && (s.name === name || s.type === name));
  return hit && hit.displayValue != null ? String(hit.displayValue) : fallback;
}

// ============================================================================
// 4. MATCH-VERIFIED ADVANCED STATISTICS CALCULATOR (ZERO FABRICATION!)
// ============================================================================

export function computeSeasonMatchIntelligence(dedupedEvents = [], officialRows = []) {
  const byTeam = new Map();
  const teamMeta = new Map();

  for (const r of officialRows) {
    const tid = String(r.teamId || r.name);
    teamMeta.set(tid, { teamId: tid, name: r.name, logo: r.logo, abbreviation: r.abbreviation || '' });
    byTeam.set(tid, {
      teamId: tid,
      name: r.name,
      logo: r.logo,
      completedMatches: [],
      upcomingMatches: [],
      liveMatches: [],
      home: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, cs: 0 },
      away: { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, cs: 0 },
      cleanSheets: 0
    });
  }

  const disruptedMatches = [];
  const liveMatches = [];

  for (const ev of dedupedEvents) {
    const comp = ev.competitions?.[0];
    if (!comp || !Array.isArray(comp.competitors) || comp.competitors.length < 2) continue;
    const statusType = comp.status?.type || ev.status?.type || {};
    const statusName = String(statusType.name || '').toUpperCase();
    const state = String(statusType.state || '').toLowerCase();

    const homeC = comp.competitors.find(c => c.homeAway === 'home') || comp.competitors[0];
    const awayC = comp.competitors.find(c => c.homeAway === 'away') || comp.competitors[1];
    const hId = String(homeC.team?.id || homeC.id || homeC.team?.displayName || '');
    const aId = String(awayC.team?.id || awayC.id || awayC.team?.displayName || '');
    const hName = homeC.team?.displayName || homeC.team?.name || 'Home';
    const aName = awayC.team?.displayName || awayC.team?.name || 'Away';
    const hLogo = homeC.team?.logos?.[0]?.href || homeC.team?.logo || NEUTRAL_CREST_SVG;
    const aLogo = awayC.team?.logos?.[0]?.href || awayC.team?.logo || NEUTRAL_CREST_SVG;
    const kickoffIso = ev.date || comp.date || null;
    const kickoffMs = kickoffIso ? Date.parse(kickoffIso) : 0;

    // 1. Disrupted matches (PST / ABD / CANC / SUSP) — NEVER count toward points/played!
    if (/POSTP|CANCEL|ABAND|SUSP|FORFEIT/.test(statusName)) {
      const code = statusName.includes('POSTP') ? 'PST'
        : statusName.includes('CANCEL') ? 'CANC'
        : statusName.includes('ABAND') ? 'ABD' : 'SUSP';
      disruptedMatches.push({
        fixtureId: String(ev.id || `${hId}_${aId}_${kickoffIso}`),
        date: kickoffIso,
        status: code,
        statusDetail: statusType.shortDetail || statusType.description || code,
        homeTeam: { id: hId, name: hName, logo: hLogo },
        awayTeam: { id: aId, name: aName, logo: aLogo }
      });
      continue;
    }

    const hScoreRaw = homeC.score?.value !== undefined ? Number(homeC.score.value) : Number(homeC.score?.displayValue ?? homeC.score);
    const aScoreRaw = awayC.score?.value !== undefined ? Number(awayC.score.value) : Number(awayC.score?.displayValue ?? awayC.score);
    const hasScore = Number.isFinite(hScoreRaw) && Number.isFinite(aScoreRaw);

    // 2. Live in-play matches
    if (state === 'in' || /FIRST_HALF|SECOND_HALF|HALFTIME|IN_PROGRESS|OVERTIME|SHOOTOUT/.test(statusName)) {
      const lm = {
        fixtureId: String(ev.id || ''),
        date: kickoffIso,
        clock: comp.status?.displayClock || statusType.shortDetail || 'LIVE',
        status: statusName.includes('HALF') && !statusName.includes('FIRST') && !statusName.includes('SECOND') ? 'HT' : 'LIVE',
        homeTeam: { id: hId, name: hName, logo: hLogo, score: hasScore ? hScoreRaw : 0 },
        awayTeam: { id: aId, name: aName, logo: aLogo, score: hasScore ? aScoreRaw : 0 }
      };
      liveMatches.push(lm);
      if (byTeam.has(hId)) byTeam.get(hId).liveMatches.push({ ...lm, isHome: true, opponent: aName, opponentLogo: aLogo, score: `${lm.homeTeam.score} - ${lm.awayTeam.score}` });
      if (byTeam.has(aId)) byTeam.get(aId).liveMatches.push({ ...lm, isHome: false, opponent: hName, opponentLogo: hLogo, score: `${lm.awayTeam.score} - ${lm.homeTeam.score}` });
      continue;
    }

    // 3. Completed matches (FT / AET / PEN)
    if ((statusType.completed === true || state === 'post' || /FINAL|FULL_TIME/.test(statusName)) && hasScore) {
      const hRec = byTeam.get(hId);
      const aRec = byTeam.get(aId);
      const hRes = hScoreRaw > aScoreRaw ? 'W' : (hScoreRaw < aScoreRaw ? 'L' : 'D');
      const aRes = aScoreRaw > hScoreRaw ? 'W' : (aScoreRaw < hScoreRaw ? 'L' : 'D');

      if (hRec) {
        hRec.completedMatches.push({
          fixtureId: String(ev.id || ''),
          date: kickoffIso,
          ts: kickoffMs,
          isHome: true,
          opponentId: aId,
          opponentName: aName,
          opponentLogo: aLogo,
          gf: hScoreRaw,
          ga: aScoreRaw,
          result: hRes
        });
        hRec.home.p += 1;
        hRec.home.gf += hScoreRaw;
        hRec.home.ga += aScoreRaw;
        hRec.home.gd += (hScoreRaw - aScoreRaw);
        if (hRes === 'W') { hRec.home.w += 1; hRec.home.pts += 3; }
        else if (hRes === 'D') { hRec.home.d += 1; hRec.home.pts += 1; }
        else { hRec.home.l += 1; }
        if (aScoreRaw === 0) { hRec.cleanSheets += 1; hRec.home.cs += 1; }
      }
      if (aRec) {
        aRec.completedMatches.push({
          fixtureId: String(ev.id || ''),
          date: kickoffIso,
          ts: kickoffMs,
          isHome: false,
          opponentId: hId,
          opponentName: hName,
          opponentLogo: hLogo,
          gf: aScoreRaw,
          ga: hScoreRaw,
          result: aRes
        });
        aRec.away.p += 1;
        aRec.away.gf += aScoreRaw;
        aRec.away.ga += hScoreRaw;
        aRec.away.gd += (aScoreRaw - hScoreRaw);
        if (aRes === 'W') { aRec.away.w += 1; aRec.away.pts += 3; }
        else if (aRes === 'D') { aRec.away.d += 1; aRec.away.pts += 1; }
        else { aRec.away.l += 1; }
        if (hScoreRaw === 0) { aRec.cleanSheets += 1; aRec.away.cs += 1; }
      }
      continue;
    }

    // 4. Upcoming scheduled matches (NS / TBD)
    if (state === 'pre' || /SCHEDULED|TBD/.test(statusName)) {
      if (byTeam.has(hId)) {
        byTeam.get(hId).upcomingMatches.push({
          fixtureId: String(ev.id || ''),
          date: kickoffIso,
          ts: kickoffMs,
          isHome: true,
          opponentId: aId,
          opponentName: aName,
          opponentLogo: aLogo,
          status: 'NS'
        });
      }
      if (byTeam.has(aId)) {
        byTeam.get(aId).upcomingMatches.push({
          fixtureId: String(ev.id || ''),
          date: kickoffIso,
          ts: kickoffMs,
          isHome: false,
          opponentId: hId,
          opponentName: hName,
          opponentLogo: hLogo,
          status: 'NS'
        });
      }
    }
  }

  // Finalize per-team form, streaks, unbeaten runs, and next fixture
  const perTeamEnrichment = new Map();
  const nowMs = Date.now();

  for (const [tid, rec] of byTeam.entries()) {
    rec.completedMatches.sort((a, b) => a.ts - b.ts);
    rec.upcomingMatches.sort((a, b) => a.ts - b.ts);

    const last5 = rec.completedMatches.slice(-5);
    const formArray = last5.map(m => m.result);
    const formDetails = last5.map(m => ({
      result: m.result,
      opponent: m.opponentName,
      score: `${m.gf}-${m.ga}`,
      venue: m.isHome ? 'H' : 'A',
      date: m.date
    }));
    const last5Points = last5.reduce((s, m) => s + (m.result === 'W' ? 3 : (m.result === 'D' ? 1 : 0)), 0);
    const last5Gf = last5.reduce((s, m) => s + m.gf, 0);
    const last5Ga = last5.reduce((s, m) => s + m.ga, 0);
    const last5Gd = last5Gf - last5Ga;

    // Current Winning Streak (from most recent backwards)
    let winStreak = 0;
    for (let i = rec.completedMatches.length - 1; i >= 0; i--) {
      if (rec.completedMatches[i].result === 'W') winStreak++;
      else break;
    }

    // Current Unbeaten Run (W or D from most recent backwards)
    let unbeatenRun = 0;
    for (let i = rec.completedMatches.length - 1; i >= 0; i--) {
      if (rec.completedMatches[i].result === 'W' || rec.completedMatches[i].result === 'D') unbeatenRun++;
      else break;
    }

    const nextFixture = rec.upcomingMatches.find(u => u.ts >= nowMs - 2 * 3600 * 1000) || rec.upcomingMatches[0] || null;
    const liveMatch = rec.liveMatches[0] || null;

    perTeamEnrichment.set(tid, {
      form: formArray,
      formDetails,
      last5Points,
      last5Gf,
      last5Ga,
      last5Gd,
      cleanSheets: rec.cleanSheets,
      completedSampleCount: rec.completedMatches.length,
      winStreak,
      unbeatenRun,
      homeRecord: rec.home,
      awayRecord: rec.away,
      nextFixture,
      liveMatch
    });
  }

  return { perTeamEnrichment, disruptedMatches, liveMatches };
}

export function buildAdvancedStatsFromRows(allRows = [], { topScorers = [], topAssists = [], hasMatchSchedules = false } = {}) {
  const validRows = allRows.filter(r => r && r.matchesPlayed > 0);

  const highestScoring = [...validRows]
    .sort((a, b) => (b.goalsFor - a.goalsFor) || (b.goalDiff - a.goalDiff) || (a.rank - b.rank))
    .slice(0, 12)
    .map((r, i) => ({
      rank: i + 1,
      teamId: r.teamId,
      name: r.name,
      logo: r.logo,
      matchesPlayed: r.matchesPlayed,
      goalsFor: r.goalsFor,
      goalsPerMatch: Number((r.goalsFor / Math.max(1, r.matchesPlayed)).toFixed(2)),
      goalDiff: r.goalDiff
    }));

  const bestDefense = [...validRows]
    .sort((a, b) => (a.goalsAgainst - b.goalsAgainst) || ((a.goalsAgainst / Math.max(1, a.matchesPlayed)) - (b.goalsAgainst / Math.max(1, b.matchesPlayed))) || (b.goalDiff - a.goalDiff))
    .slice(0, 12)
    .map((r, i) => ({
      rank: i + 1,
      teamId: r.teamId,
      name: r.name,
      logo: r.logo,
      matchesPlayed: r.matchesPlayed,
      goalsAgainst: r.goalsAgainst,
      concededPerMatch: Number((r.goalsAgainst / Math.max(1, r.matchesPlayed)).toFixed(2)),
      cleanSheets: r.cleanSheets != null ? r.cleanSheets : null
    }));

  const cleanSheetsRanking = hasMatchSchedules
    ? [...validRows]
        .filter(r => r.cleanSheets != null)
        .sort((a, b) => (b.cleanSheets - a.cleanSheets) || (a.goalsAgainst - b.goalsAgainst) || (a.rank - b.rank))
        .slice(0, 12)
        .map((r, i) => ({
          rank: i + 1,
          teamId: r.teamId,
          name: r.name,
          logo: r.logo,
          matchesPlayed: r.matchesPlayed,
          cleanSheets: r.cleanSheets,
          cleanSheetPct: Math.round((r.cleanSheets / Math.max(1, r.matchesPlayed)) * 100),
          goalsAgainst: r.goalsAgainst
        }))
    : [];

  const homePerformance = hasMatchSchedules
    ? [...validRows]
        .filter(r => r.homeRecord && r.homeRecord.p > 0)
        .sort((a, b) => (b.homeRecord.pts - a.homeRecord.pts) || (b.homeRecord.gd - a.homeRecord.gd) || (b.homeRecord.gf - a.homeRecord.gf))
        .map((r, i) => ({
          rank: i + 1,
          teamId: r.teamId,
          name: r.name,
          logo: r.logo,
          ...r.homeRecord
        }))
    : [];

  const awayPerformance = hasMatchSchedules
    ? [...validRows]
        .filter(r => r.awayRecord && r.awayRecord.p > 0)
        .sort((a, b) => (b.awayRecord.pts - a.awayRecord.pts) || (b.awayRecord.gd - a.awayRecord.gd) || (b.awayRecord.gf - a.awayRecord.gf))
        .map((r, i) => ({
          rank: i + 1,
          teamId: r.teamId,
          name: r.name,
          logo: r.logo,
          ...r.awayRecord
        }))
    : [];

  const currentFormRanking = hasMatchSchedules
    ? [...validRows]
        .filter(r => Array.isArray(r.form) && r.form.length > 0)
        .sort((a, b) => ((b.last5Points || 0) - (a.last5Points || 0)) || ((b.last5Gd || 0) - (a.last5Gd || 0)) || ((b.last5Gf || 0) - (a.last5Gf || 0)) || (a.rank - b.rank))
        .map((r, i) => ({
          rank: i + 1,
          teamId: r.teamId,
          name: r.name,
          logo: r.logo,
          form: r.form,
          formDetails: r.formDetails || [],
          last5Points: r.last5Points || 0,
          last5Gf: r.last5Gf || 0,
          last5Ga: r.last5Ga || 0,
          last5Gd: r.last5Gd || 0,
          overallRank: r.rank
        }))
    : [];

  const winningStreaks = hasMatchSchedules
    ? [...validRows]
        .filter(r => (r.winStreak || 0) >= 2)
        .sort((a, b) => (b.winStreak - a.winStreak) || (b.points - a.points))
        .slice(0, 10)
        .map((r, i) => ({
          rank: i + 1,
          teamId: r.teamId,
          name: r.name,
          logo: r.logo,
          winStreak: r.winStreak,
          form: r.form || [],
          points: r.points
        }))
    : [];

  const unbeatenRuns = hasMatchSchedules
    ? [...validRows]
        .filter(r => (r.unbeatenRun || 0) >= 3)
        .sort((a, b) => (b.unbeatenRun - a.unbeatenRun) || (b.points - a.points))
        .slice(0, 10)
        .map((r, i) => ({
          rank: i + 1,
          teamId: r.teamId,
          name: r.name,
          logo: r.logo,
          unbeatenRun: r.unbeatenRun,
          form: r.form || [],
          points: r.points
        }))
    : [];

  return {
    topScorers,
    topAssists,
    cleanSheetsRanking,
    bestDefense,
    highestScoring,
    bestAttack: highestScoring,
    homePerformance,
    awayPerformance,
    currentFormRanking,
    winningStreaks,
    unbeatenRuns,
    metricsCoverage: {
      standingsVerified: validRows.length > 0,
      matchSchedulesEnriched: hasMatchSchedules,
      playerLeadersAvailable: topScorers.length > 0 || topAssists.length > 0
    }
  };
}

// ============================================================================
// 5. ESPN LIVE PROVIDER: STANDINGS, KNOCKOUT BRACKETS & PLAYER LEADERS
// ============================================================================

async function fetchEspnPlayerLeaders(slug, seasonYear, teamById, budget) {
  const topScorers = [];
  const topAssists = [];
  if (!slug || !seasonYear || (budget && budget.used >= budget.limit - 2)) {
    return { topScorers, topAssists };
  }

  // Try season type 1 (standard league/tournament)
  const ldRes = await budgetedFetchJson(
    `${ESPN_CORE_BASE}/leagues/${encodeURIComponent(slug)}/seasons/${seasonYear}/types/1/leaders`,
    { budget, timeoutMs: 6000, retries: 0 }
  );
  if (!ldRes.ok || !ldRes.data || !Array.isArray(ldRes.data.categories)) {
    return { topScorers, topAssists };
  }

  const goalsCat = ldRes.data.categories.find(c => c.name === 'goalsLeaders' || c.name === 'goals');
  const assistsCat = ldRes.data.categories.find(c => c.name === 'assistsLeaders' || c.name === 'assists');

  const rawGoals = (goalsCat?.leaders || []).slice(0, 8);
  const rawAssists = (assistsCat?.leaders || []).slice(0, 8);

  // Deduplicate athlete refs so players appearing in both Goals & Assists only cost 1 subrequest
  const uniqueRefs = new Map();
  for (const item of [...rawGoals, ...rawAssists]) {
    const ref = item?.athlete?.$ref ? String(item.athlete.$ref).replace('http://', 'https://') : null;
    if (ref && !uniqueRefs.has(ref)) uniqueRefs.set(ref, null);
  }

  const refEntries = Array.from(uniqueRefs.keys()).slice(0, Math.max(0, (budget ? budget.limit - budget.used : 14)));
  const resolved = await runWithConcurrency(refEntries, 6, async (refUrl) => {
    const r = await budgetedFetchJson(refUrl, { budget, timeoutMs: 4500, retries: 0 });
    return { refUrl, data: r.ok ? r.data : null };
  });

  for (const item of resolved) {
    if (item && item.data) uniqueRefs.set(item.refUrl, item.data);
  }

  function mapLeader(item, idx, statType) {
    const ref = item?.athlete?.$ref ? String(item.athlete.$ref).replace('http://', 'https://') : null;
    const ath = ref ? uniqueRefs.get(ref) : null;
    const teamRef = item?.team?.$ref || '';
    const teamIdMatch = String(teamRef).match(/\/teams\/(\d+)/);
    const teamId = teamIdMatch ? teamIdMatch[1] : '';
    const teamInfo = teamById.get(teamId) || {};

    const shortStr = String(item?.shortDisplayValue || item?.displayValue || '');
    const mMatch = shortStr.match(/M(?:atches)?:\s*(\d+)/i);
    const gMatch = shortStr.match(/G(?:oals)?:\s*(\d+)/i);
    const aMatch = shortStr.match(/A(?:ssists)?:\s*(\d+)/i);

    const val = Number(item?.value || 0);
    return {
      rank: idx + 1,
      playerId: ath?.id || (ref ? (ref.match(/\/athletes\/(\d+)/)?.[1] || `ath_${idx}`) : `ath_${idx}`),
      playerName: ath?.displayName || ath?.fullName || `Player #${idx + 1}`,
      position: ath?.position?.abbreviation || '',
      nationality: ath?.citizenshipCountry?.abbreviation || ath?.citizenship || '',
      teamId: teamId || null,
      teamName: teamInfo.name || '',
      teamLogo: teamInfo.logo || (teamId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${teamId}.png` : NEUTRAL_CREST_SVG),
      matches: mMatch ? Number(mMatch[1]) : null,
      goals: statType === 'goals' ? val : (gMatch ? Number(gMatch[1]) : null),
      assists: statType === 'assists' ? val : (aMatch ? Number(aMatch[1]) : null),
      value: val,
      displayStat: shortStr
    };
  }

  rawGoals.forEach((item, i) => {
    const mapped = mapLeader(item, i, 'goals');
    if (mapped.playerName && !mapped.playerName.startsWith('Player #')) topScorers.push(mapped);
  });
  rawAssists.forEach((item, i) => {
    const mapped = mapLeader(item, i, 'assists');
    if (mapped.playerName && !mapped.playerName.startsWith('Player #')) topAssists.push(mapped);
  });

  return { topScorers, topAssists };
}

async function fetchEspnKnockoutBracket(comp, seasonYear, budget) {
  const slug = comp.espnSlug;
  if (!slug) return null;

  const year = seasonYear || (new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1);
  const seasonRes = await budgetedFetchJson(
    `${ESPN_CORE_BASE}/leagues/${encodeURIComponent(slug)}/seasons/${year}`,
    { budget, timeoutMs: 7000, retries: 1 }
  );

  // Also grab current scoreboard for live/recent cup ties
  const sbRes = await budgetedFetchJson(
    `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/scoreboard?limit=100`,
    { budget, timeoutMs: 7000, retries: 0 }
  );

  const rawTypes = seasonRes.ok && Array.isArray(seasonRes.data?.types?.items)
    ? seasonRes.data.types.items
    : [];

  const rounds = [];
  // Fetch the most recent/active rounds (up to 4 rounds to stay comfortably inside subrequest budget)
  const orderedRounds = [...rawTypes].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

  // First check scoreboard events grouped by round/note
  const scoreboardEvents = sbRes.ok && Array.isArray(sbRes.data?.events) ? sbRes.data.events : [];
  const leagueInfo = sbRes.ok && sbRes.data?.leagues?.[0] ? sbRes.data.leagues[0] : null;
  const compLogo = leagueInfo?.logos?.[0]?.href || null;

  // Resolve up to 16 knockout ties across active rounds from Core API if available
  const activeRounds = orderedRounds.filter(t => t && t.id && (t.hasStandings === false || /round|quarter|semi|final|playoff|knockout/i.test(String(t.name || '')))).slice(0, 5);

  for (const rt of activeRounds) {
    if (budget && budget.used >= budget.limit - 4) break;
    const evListRes = await budgetedFetchJson(
      `${ESPN_CORE_BASE}/leagues/${encodeURIComponent(slug)}/seasons/${year}/types/${rt.id}/events?limit=16`,
      { budget, timeoutMs: 5500, retries: 0 }
    );
    const count = evListRes.ok ? Number(evListRes.data?.count || 0) : 0;
    const items = evListRes.ok && Array.isArray(evListRes.data?.items) ? evListRes.data.items : [];
    const ties = [];

    if (items.length > 0 && rounds.length < 2) {
      const sampleRefs = items.slice(0, Math.min(8, Math.max(0, (budget ? budget.limit - budget.used - 2 : 8)))).map(i => String(i.$ref || '').replace('http://', 'https://')).filter(Boolean);
      const evDetails = await runWithConcurrency(sampleRefs, 6, async (u) => {
        const r = await budgetedFetchJson(u, { budget, timeoutMs: 4500, retries: 0 });
        return r.ok ? r.data : null;
      });
      for (const ev of evDetails.filter(Boolean)) {
        const c = ev.competitions?.[0];
        const comps = c?.competitors || [];
        const h = comps.find(x => x.homeAway === 'home') || comps[0];
        const a = comps.find(x => x.homeAway === 'away') || comps[1];
        const hId = h?.id || '';
        const aId = a?.id || '';
        const nameParts = String(ev.name || '').split(/\s+at\s+|\s+vs\.?\s+/i);
        const awayName = nameParts.length === 2 ? nameParts[0].trim() : `Club ${aId}`;
        const homeName = nameParts.length === 2 ? nameParts[1].trim() : `Club ${hId}`;
        ties.push({
          fixtureId: String(ev.id || ''),
          name: ev.name || `${homeName} vs ${awayName}`,
          date: ev.date || null,
          roundName: rt.name,
          homeTeam: {
            id: hId,
            name: homeName,
            logo: hId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${hId}.png` : NEUTRAL_CREST_SVG,
            winner: Boolean(h?.winner)
          },
          awayTeam: {
            id: aId,
            name: awayName,
            logo: aId ? `https://a.espncdn.com/i/teamlogos/soccer/500/${aId}.png` : NEUTRAL_CREST_SVG,
            winner: Boolean(a?.winner)
          }
        });
      }
    }

    rounds.push({
      roundId: String(rt.id),
      roundName: rt.name || `Round ${rt.id}`,
      startDate: rt.startDate || null,
      endDate: rt.endDate || null,
      totalTies: count,
      ties
    });
  }

  // Enrich from live scoreboard events (exact scores, statuses, winners, AET/PEN!)
  const liveScoreboardTies = scoreboardEvents.map(ev => {
    const c = ev.competitions?.[0] || {};
    const comps = c.competitors || [];
    const h = comps.find(x => x.homeAway === 'home') || comps[0];
    const a = comps.find(x => x.homeAway === 'away') || comps[1];
    const st = c.status?.type || ev.status?.type || {};
    return {
      fixtureId: String(ev.id || ''),
      name: ev.name || '',
      date: ev.date || null,
      roundName: c.notes?.[0]?.headline || ev.season?.slug || 'Current Knockout Round',
      status: st.shortDetail || st.description || 'Scheduled',
      completed: Boolean(st.completed),
      isLive: st.state === 'in',
      homeTeam: {
        id: String(h?.team?.id || ''),
        name: h?.team?.displayName || h?.team?.name || 'TBD',
        logo: h?.team?.logo || h?.team?.logos?.[0]?.href || NEUTRAL_CREST_SVG,
        score: h?.score != null ? String(h.score) : null,
        winner: Boolean(h?.winner)
      },
      awayTeam: {
        id: String(a?.team?.id || ''),
        name: a?.team?.displayName || a?.team?.name || 'TBD',
        logo: a?.team?.logo || a?.team?.logos?.[0]?.href || NEUTRAL_CREST_SVG,
        score: a?.score != null ? String(a.score) : null,
        winner: Boolean(a?.winner)
      },
      advancingTeam: h?.winner ? (h.team?.displayName || '') : (a?.winner ? (a.team?.displayName || '') : null)
    };
  });

  if (rounds.length === 0 && liveScoreboardTies.length === 0) {
    return null;
  }

  return {
    seasonDisplay: seasonRes.data?.displayName || leagueInfo?.season?.displayName || `${year}/${String(year + 1).slice(-2)}`,
    seasonYear: year,
    competitionLogo: compLogo,
    totalRounds: rawTypes.length || rounds.length,
    rounds: rounds.reverse(),
    currentRoundTies: liveScoreboardTies
  };
}

async function fetchFromEspn(comp, { season = null, includeStats = true, includeLeaders = true, env = null } = {}) {
  const slug = comp.espnSlug;
  if (!slug) return { ok: false, reason: 'No ESPN slug mapped for this competition' };

  const budget = { used: 0, limit: MAX_SUBREQUESTS_PER_CALL };
  const seasonQuery = season ? `?season=${encodeURIComponent(season)}` : '';
  const stUrl = `${ESPN_V2_BASE}/${encodeURIComponent(slug)}/standings${seasonQuery}`;
  const stRes = await budgetedFetchJson(stUrl, { budget, timeoutMs: 8000, retries: 1 });

  if (!stRes.ok) {
    return { ok: false, reason: `ESPN standings HTTP ${stRes.status}: ${stRes.error}`, providerLatencyMs: stRes.latencyMs || 0 };
  }

  const raw = stRes.data || {};
  const availableSeasons = Array.isArray(raw.seasons)
    ? raw.seasons.slice(0, 8).map(s => ({
        year: Number(s.year),
        displayName: s.displayName || String(s.year),
        startDate: s.startDate || null,
        endDate: s.endDate || null
      }))
    : [];

  const children = Array.isArray(raw.children) ? raw.children : [];
  const hasGroupTables = children.some(ch => Array.isArray(ch?.standings?.entries) && ch.standings.entries.length > 0);
  const directEntries = Array.isArray(raw.standings?.entries) ? raw.standings.entries : [];

  // Handle Knockout Cups cleanly (NEVER invent a league table for FA Cup / Copa del Rey / DFB-Pokal!)
  if (!hasGroupTables && directEntries.length === 0) {
    if (comp.expectedFormat === COMPETITION_FORMAT.KNOCKOUT_CUP || comp.competitionType === 'domestic_cup') {
      const bracket = await fetchEspnKnockoutBracket(comp, season || availableSeasons[0]?.year || null, budget);
      if (bracket) {
        return {
          ok: true,
          provider: 'ESPN Official Soccer API',
          format: COMPETITION_FORMAT.KNOCKOUT_CUP,
          seasonYear: bracket.seasonYear,
          seasonDisplay: bracket.seasonDisplay,
          availableSeasons,
          competitionLogo: bracket.competitionLogo,
          groups: [],
          standings: [],
          knockoutBracket: bracket,
          disruptedMatches: [],
          liveMatches: [],
          advancedStats: buildAdvancedStatsFromRows([], { topScorers: [], topAssists: [], hasMatchSchedules: false }),
          subrequestsUsed: budget.used,
          providerLatencyMs: stRes.latencyMs || 0
        };
      }
    }
    return {
      ok: false,
      reason: 'Provider returned zero standings entries for this competition/season',
      availableSeasons,
      providerLatencyMs: stRes.latencyMs || 0
    };
  }

  // Determine exact tournament format from live structure
  const rawGroups = hasGroupTables
    ? children.filter(ch => Array.isArray(ch?.standings?.entries) && ch.standings.entries.length > 0)
    : [{ id: 'overall', name: raw.name || comp.name, abbreviation: raw.abbreviation || '', standings: raw.standings }];

  const totalTeamsCount = rawGroups.reduce((s, g) => s + (g.standings?.entries?.length || 0), 0);
  let detectedFormat = COMPETITION_FORMAT.DOMESTIC_LEAGUE;
  if (rawGroups.length >= 2) {
    detectedFormat = COMPETITION_FORMAT.MULTI_GROUP;
  } else if (LEAGUE_PHASE_SLUGS.has(slug) || totalTeamsCount >= 32) {
    detectedFormat = COMPETITION_FORMAT.LEAGUE_PHASE;
  }

  const resolvedSeasonYear = Number(
    rawGroups[0]?.standings?.season ||
    season ||
    availableSeasons[0]?.year ||
    (new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1)
  );
  const resolvedSeasonDisplay =
    rawGroups[0]?.standings?.seasonDisplayName ||
    availableSeasons.find(s => s.year === resolvedSeasonYear)?.displayName ||
    `${resolvedSeasonYear}/${String(resolvedSeasonYear + 1).slice(-2)}`;

  const teamById = new Map();
  const parsedGroups = rawGroups.map((g, gIdx) => {
    const entries = Array.isArray(g.standings?.entries) ? g.standings.entries : [];
    const rows = entries.map((entry, idx) => {
      const team = entry.team || {};
      const stats = Array.isArray(entry.stats) ? entry.stats : [];
      const rank = getStatValue(stats, 'rank', idx + 1) || (idx + 1);
      const played = getStatValue(stats, 'gamesPlayed', 0);
      const wins = getStatValue(stats, 'wins', 0);
      const draws = getStatValue(stats, 'ties', 0);
      const losses = getStatValue(stats, 'losses', 0);
      const gf = getStatValue(stats, 'pointsFor', 0);
      const ga = getStatValue(stats, 'pointsAgainst', 0);
      const gd = getStatValue(stats, 'pointDifferential', gf - ga);
      const pts = getStatValue(stats, 'points', wins * 3 + draws);
      const ppgRaw = getStatValue(stats, 'ppg', 0);
      const ppg = ppgRaw > 0 ? Number(ppgRaw.toFixed(2)) : (played > 0 ? Number((pts / played).toFixed(2)) : 0);
      const deductions = getStatDisplay(stats, 'deductions', '');
      const rankChange = getStatValue(stats, 'rankChange', 0);

      const zoneMeta = classifyQualificationZone(entry.note, rank, entries.length, detectedFormat);
      const teamId = String(team.id || `${slug}_${gIdx}_${idx}`);
      const logo = team.logos?.[0]?.href || (team.id ? `https://a.espncdn.com/i/teamlogos/soccer/500/${team.id}.png` : NEUTRAL_CREST_SVG);

      const row = {
        rank,
        position: rank,
        teamId,
        name: team.displayName || team.name || 'Unknown Club',
        shortName: team.shortDisplayName || team.displayName || team.name || '',
        abbreviation: team.abbreviation || '',
        logo,
        matchesPlayed: played,
        wins,
        draws,
        losses,
        goalsFor: gf,
        goalsAgainst: ga,
        goalDiff: gd,
        points: pts,
        ppg,
        deductions: deductions || null,
        rankChange,
        groupName: rawGroups.length > 1 ? (g.name || `Group ${String.fromCharCode(65 + gIdx)}`) : null,
        zone: zoneMeta.zone,
        zoneColor: zoneMeta.zoneColor,
        zoneLabel: zoneMeta.zoneLabel,
        qualificationNote: entry.note?.description || zoneMeta.zoneLabel || '',
        form: [],
        formDetails: [],
        nextFixture: null,
        cleanSheets: null,
        homeRecord: null,
        awayRecord: null,
        winStreak: 0,
        unbeatenRun: 0,
        last5Points: null,
        isLive: false,
        liveMatchInfo: null
      };
      teamById.set(teamId, row);
      return row;
    });

    // Preserve official provider ranking order strictly (NEVER overwrite official tie-breakers!)
    rows.sort((a, b) => a.rank - b.rank);

    return {
      groupId: String(g.id || `group_${gIdx + 1}`),
      groupName: g.name || (rawGroups.length > 1 ? `Group ${String.fromCharCode(65 + gIdx)}` : comp.name),
      abbreviation: g.abbreviation || '',
      standings: rows
    };
  });

  const allFlatRows = parsedGroups.flatMap(g => g.standings);

  // Enrich with real match schedules (for Form, Clean Sheets, Home/Away, Streaks, Disrupted Matches)
  // & upcoming fixtures from Scoreboard + KV discovery ledger — strictly within subrequest budget!
  let hasMatchSchedules = false;
  let disruptedMatches = [];
  let liveMatches = [];
  let compLogo = null;

  const dedupedEventsMap = new Map();

  // A. Current scoreboard (1 fetch: gives competition logo, live in-play matches, and upcoming matchweek!)
  const sbRes = await budgetedFetchJson(
    `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/scoreboard?limit=100`,
    { budget, timeoutMs: 6000, retries: 0 }
  );
  if (sbRes.ok && sbRes.data) {
    compLogo = sbRes.data.leagues?.[0]?.logos?.[0]?.href || null;
    for (const ev of (sbRes.data.events || [])) {
      if (ev && ev.id) dedupedEventsMap.set(String(ev.id), ev);
    }
  }

  // B. Season completed schedules for verified Form, Home/Away, Clean Sheets, Streaks!
  // For N <= 22 teams (every domestic top league!), N - 1 schedules guarantees 100% of ALL matches in the league!
  // For larger leagues/36-team UCL, cap at 20 schedules to respect Cloudflare's 50-subrequest budget.
  if (includeStats && allFlatRows.length > 0 && budget.used < budget.limit - 6) {
    const reserveForLeaders = includeLeaders ? 11 : 1;
    const maxTeamSchedules = Math.min(
      allFlatRows.length <= 22 ? Math.max(1, allFlatRows.length - 1) : 20,
      Math.max(0, budget.limit - budget.used - reserveForLeaders)
    );

    // Pick spread across table (every team for <=22, or top/mid/bottom stratified for 36-team UCL)
    const teamIdsToFetch = [];
    if (allFlatRows.length <= maxTeamSchedules + 1) {
      for (let i = 0; i < Math.min(allFlatRows.length, maxTeamSchedules); i++) {
        if (/^\d+$/.test(allFlatRows[i].teamId)) teamIdsToFetch.push(allFlatRows[i].teamId);
      }
    } else {
      const step = allFlatRows.length / maxTeamSchedules;
      for (let i = 0; i < maxTeamSchedules; i++) {
        const idx = Math.min(allFlatRows.length - 1, Math.floor(i * step));
        if (/^\d+$/.test(allFlatRows[idx].teamId)) teamIdsToFetch.push(allFlatRows[idx].teamId);
      }
    }

    const schedResponses = await runWithConcurrency(teamIdsToFetch, 8, async (tid) => {
      const r = await budgetedFetchJson(
        `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/teams/${encodeURIComponent(tid)}/schedule?season=${resolvedSeasonYear}`,
        { budget, timeoutMs: 5500, retries: 0 }
      );
      return r.ok && Array.isArray(r.data?.events) ? r.data.events : [];
    });

    for (const evList of schedResponses) {
      for (const ev of evList) {
        if (ev && ev.id) dedupedEventsMap.set(String(ev.id), ev);
      }
    }
    if (dedupedEventsMap.size > 0) hasMatchSchedules = true;
  }

  // C. Pull upcoming next fixtures from shared AI Scout / Calendar KV index (ZERO external subrequests!)
  let kvUpcomingCount = 0;
  if (env && env.USERS_KV) {
    try {
      const rawIdx = await env.USERS_KV.get('ai_scout:fixtures_index:v1', { type: 'json' });
      const fixturesMap = rawIdx && typeof rawIdx === 'object' ? (rawIdx.fixturesMap || rawIdx) : null;
      if (fixturesMap && typeof fixturesMap === 'object') {
        const nowMs = Date.now();
        for (const fx of Object.values(fixturesMap)) {
          if (!fx || String(fx.competitionSlug || '').toLowerCase() !== slug) continue;
          const kMs = Date.parse(fx.kickoffAt || '');
          if (!Number.isFinite(kMs) || kMs < nowMs - 3600 * 1000) continue;
          const statusShort = String(fx.statusShort || 'NS').toUpperCase();
          if (!['NS', 'TBD'].includes(statusShort)) continue;
          const evId = String(fx.providerFixtureId || fx.fixtureId || '');
          if (!evId || dedupedEventsMap.has(evId)) continue;
          dedupedEventsMap.set(evId, {
            id: evId,
            date: fx.kickoffAt,
            competitions: [{
              status: { type: { name: 'STATUS_SCHEDULED', state: 'pre', completed: false } },
              competitors: [
                { homeAway: 'home', team: { id: String(fx.homeTeam?.id || ''), displayName: fx.homeTeam?.name || '', logo: fx.homeTeam?.logo || '' } },
                { homeAway: 'away', team: { id: String(fx.awayTeam?.id || ''), displayName: fx.awayTeam?.name || '', logo: fx.awayTeam?.logo || '' } }
              ]
            }]
          });
          kvUpcomingCount++;
        }
      }
    } catch (e) {}
  }

  // C2. If KV did not provide upcoming fixtures yet, probe next 2 calendar days via ESPN scoreboard (at most 2 subrequests)
  if (includeStats && kvUpcomingCount < 4 && budget.used < budget.limit - 3) {
    const nowDt = new Date();
    const nextDays = [1, 2].map(offset => {
      const d = new Date(Date.UTC(nowDt.getUTCFullYear(), nowDt.getUTCMonth(), nowDt.getUTCDate() + offset));
      return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
    });
    const nextSbRes = await Promise.all(nextDays.map(dayStr =>
      budgetedFetchJson(`${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/scoreboard?dates=${dayStr}&limit=50`, { budget, timeoutMs: 4500, retries: 0 })
    ));
    for (const r of nextSbRes) {
      if (r.ok && Array.isArray(r.data?.events)) {
        for (const ev of r.data.events) {
          if (ev && ev.id && !dedupedEventsMap.has(String(ev.id))) dedupedEventsMap.set(String(ev.id), ev);
        }
      }
    }
  }

  if (dedupedEventsMap.size > 0) {
    const intel = computeSeasonMatchIntelligence(Array.from(dedupedEventsMap.values()), allFlatRows);
    disruptedMatches = intel.disruptedMatches;
    liveMatches = intel.liveMatches;

    for (const row of allFlatRows) {
      const enr = intel.perTeamEnrichment.get(row.teamId);
      if (!enr) continue;
      if (hasMatchSchedules && enr.form.length > 0) {
        row.form = enr.form;
        row.formDetails = enr.formDetails;
        row.last5Points = enr.last5Points;
        row.last5Gf = enr.last5Gf;
        row.last5Ga = enr.last5Ga;
        row.last5Gd = enr.last5Gd;
      }
      if (hasMatchSchedules && enr.completedSampleCount > 0) {
        row.cleanSheets = enr.cleanSheets;
        row.homeRecord = enr.homeRecord;
        row.awayRecord = enr.awayRecord;
        row.winStreak = enr.winStreak;
        row.unbeatenRun = enr.unbeatenRun;
      }
      if (enr.nextFixture) {
        row.nextFixture = enr.nextFixture;
      }
      if (enr.liveMatch) {
        row.isLive = true;
        row.liveMatchInfo = {
          opponent: enr.liveMatch.opponent,
          opponentLogo: enr.liveMatch.opponentLogo,
          score: enr.liveMatch.score,
          isHome: enr.liveMatch.isHome,
          minute: enr.liveMatch.clock,
          status: enr.liveMatch.status
        };
      }
    }
  }

  // D. Fetch real official Top Scorers & Top Assists from ESPN Core Leaders
  let topScorers = [];
  let topAssists = [];
  if (includeLeaders && budget.used < budget.limit - 2) {
    const leaders = await fetchEspnPlayerLeaders(slug, resolvedSeasonYear, teamById, budget);
    topScorers = leaders.topScorers;
    topAssists = leaders.topAssists;
  }

  const advancedStats = buildAdvancedStatsFromRows(allFlatRows, {
    topScorers,
    topAssists,
    hasMatchSchedules
  });

  // Compute matchweek indicator from max games played in official table
  const maxPlayed = allFlatRows.reduce((mx, r) => Math.max(mx, r.matchesPlayed || 0), 0);

  return {
    ok: true,
    provider: 'ESPN Official Soccer API',
    format: detectedFormat,
    seasonYear: resolvedSeasonYear,
    seasonDisplay: resolvedSeasonDisplay,
    matchweek: maxPlayed > 0 ? `Matchweek ${maxPlayed}` : null,
    availableSeasons,
    competitionLogo: compLogo,
    groups: parsedGroups,
    standings: allFlatRows,
    knockoutBracket: null,
    disruptedMatches,
    liveMatches,
    advancedStats,
    subrequestsUsed: budget.used,
    providerLatencyMs: stRes.latencyMs || 0
  };
}

// ============================================================================
// 6. API-SPORTS V3 FALLBACK PROVIDER (FOR API-ID-ONLY COMPETITIONS)
// ============================================================================

async function fetchFromApiSports(comp, { season = null, env = null, includeLeaders = true } = {}) {
  if (!comp.apiId) return { ok: false, reason: 'No API-Sports ID mapped' };
  const apiKey = (env && (env.FOOTBALL_API_KEY || env.API_FOOTBALL_KEY)) || FALLBACK_API_KEY;
  if (!apiKey) return { ok: false, reason: 'API-Sports key not configured' };

  const now = new Date();
  const year = season || (now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1);
  const headers = { 'x-apisports-key': apiKey };

  const res = await budgetedFetchJson(
    `${API_SPORTS_HOST}/standings?league=${comp.apiId}&season=${year}`,
    { headers, timeoutMs: 7000, retries: 0 }
  );
  if (!res.ok || !res.data) {
    return { ok: false, reason: `API-Sports HTTP ${res.status}: ${res.error}`, providerLatencyMs: res.latencyMs || 0 };
  }
  if (res.data.errors && Object.keys(res.data.errors).length > 0) {
    const errMsg = Array.isArray(res.data.errors) ? res.data.errors.join('; ') : Object.values(res.data.errors).join('; ');
    return { ok: false, reason: `API-Sports error: ${errMsg}`, providerLatencyMs: res.latencyMs || 0 };
  }

  const leagueObj = res.data.response?.[0]?.league;
  const rawStandingsGroups = Array.isArray(leagueObj?.standings) ? leagueObj.standings : [];
  if (rawStandingsGroups.length === 0) {
    return { ok: false, reason: 'API-Sports returned no standings for this competition/season', providerLatencyMs: res.latencyMs || 0 };
  }

  const normalizedGroups = Array.isArray(rawStandingsGroups[0]) ? rawStandingsGroups : [rawStandingsGroups];
  const detectedFormat = normalizedGroups.length > 1
    ? COMPETITION_FORMAT.MULTI_GROUP
    : (comp.expectedFormat === COMPETITION_FORMAT.LEAGUE_PHASE ? COMPETITION_FORMAT.LEAGUE_PHASE : COMPETITION_FORMAT.DOMESTIC_LEAGUE);

  const groups = normalizedGroups.map((grpRows, gIdx) => {
    const rows = grpRows.map((item, idx) => {
      const rank = item.rank ?? (idx + 1);
      const played = item.all?.played ?? 0;
      const pts = item.points ?? 0;
      const zoneMeta = classifyQualificationZone({ description: item.description || '' }, rank, grpRows.length, detectedFormat);
      const formArr = typeof item.form === 'string' ? item.form.toUpperCase().replace(/[^WDL]/g, '').split('').slice(-5) : [];
      const h = item.home || {};
      const a = item.away || {};
      return {
        rank,
        position: rank,
        teamId: String(item.team?.id || `${comp.apiId}_${gIdx}_${idx}`),
        name: item.team?.name || 'Unknown Club',
        shortName: item.team?.name || '',
        abbreviation: '',
        logo: item.team?.logo || NEUTRAL_CREST_SVG,
        matchesPlayed: played,
        wins: item.all?.win ?? 0,
        draws: item.all?.draw ?? 0,
        losses: item.all?.lose ?? 0,
        goalsFor: item.all?.goals?.for ?? 0,
        goalsAgainst: item.all?.goals?.against ?? 0,
        goalDiff: item.goalsDiff ?? 0,
        points: pts,
        ppg: played > 0 ? Number((pts / played).toFixed(2)) : 0,
        deductions: null,
        rankChange: 0,
        groupName: item.group || (normalizedGroups.length > 1 ? `Group ${String.fromCharCode(65 + gIdx)}` : null),
        zone: zoneMeta.zone,
        zoneColor: zoneMeta.zoneColor,
        zoneLabel: zoneMeta.zoneLabel,
        qualificationNote: item.description || zoneMeta.zoneLabel || '',
        form: formArr,
        formDetails: [],
        nextFixture: null,
        cleanSheets: null,
        homeRecord: h.played != null ? { p: h.played, w: h.win || 0, d: h.draw || 0, l: h.lose || 0, gf: h.goals?.for || 0, ga: h.goals?.against || 0, gd: (h.goals?.for || 0) - (h.goals?.against || 0), pts: (h.win || 0) * 3 + (h.draw || 0) } : null,
        awayRecord: a.played != null ? { p: a.played, w: a.win || 0, d: a.draw || 0, l: a.lose || 0, gf: a.goals?.for || 0, ga: a.goals?.against || 0, gd: (a.goals?.for || 0) - (a.goals?.against || 0), pts: (a.win || 0) * 3 + (a.draw || 0) } : null,
        winStreak: 0,
        unbeatenRun: 0,
        last5Points: formArr.reduce((s, ch) => s + (ch === 'W' ? 3 : (ch === 'D' ? 1 : 0)), 0),
        isLive: false,
        liveMatchInfo: null
      };
    });
    return {
      groupId: `group_${gIdx + 1}`,
      groupName: grpRows[0]?.group || (normalizedGroups.length > 1 ? `Group ${String.fromCharCode(65 + gIdx)}` : comp.name),
      abbreviation: '',
      standings: rows
    };
  });

  const flatRows = groups.flatMap(g => g.standings);
  let topScorers = [];
  let topAssists = [];

  if (includeLeaders) {
    const [scRes, asRes] = await Promise.all([
      budgetedFetchJson(`${API_SPORTS_HOST}/players/topscorers?league=${comp.apiId}&season=${year}`, { headers, timeoutMs: 5000, retries: 0 }),
      budgetedFetchJson(`${API_SPORTS_HOST}/players/topassists?league=${comp.apiId}&season=${year}`, { headers, timeoutMs: 5000, retries: 0 })
    ]);
    if (scRes.ok && Array.isArray(scRes.data?.response)) {
      topScorers = scRes.data.response.slice(0, 8).map((p, i) => ({
        rank: i + 1,
        playerId: String(p.player?.id || i),
        playerName: p.player?.name || '',
        position: p.statistics?.[0]?.games?.position || '',
        nationality: p.player?.nationality || '',
        teamId: String(p.statistics?.[0]?.team?.id || ''),
        teamName: p.statistics?.[0]?.team?.name || '',
        teamLogo: p.statistics?.[0]?.team?.logo || NEUTRAL_CREST_SVG,
        matches: p.statistics?.[0]?.games?.appearences ?? null,
        goals: p.statistics?.[0]?.goals?.total ?? 0,
        assists: p.statistics?.[0]?.goals?.assists ?? 0,
        value: p.statistics?.[0]?.goals?.total ?? 0
      }));
    }
    if (asRes.ok && Array.isArray(asRes.data?.response)) {
      topAssists = asRes.data.response.slice(0, 8).map((p, i) => ({
        rank: i + 1,
        playerId: String(p.player?.id || i),
        playerName: p.player?.name || '',
        position: p.statistics?.[0]?.games?.position || '',
        nationality: p.player?.nationality || '',
        teamId: String(p.statistics?.[0]?.team?.id || ''),
        teamName: p.statistics?.[0]?.team?.name || '',
        teamLogo: p.statistics?.[0]?.team?.logo || NEUTRAL_CREST_SVG,
        matches: p.statistics?.[0]?.games?.appearences ?? null,
        goals: p.statistics?.[0]?.goals?.total ?? 0,
        assists: p.statistics?.[0]?.goals?.assists ?? 0,
        value: p.statistics?.[0]?.goals?.assists ?? 0
      }));
    }
  }

  const hasHomeAway = flatRows.some(r => r.homeRecord && r.homeRecord.p > 0);
  const maxPlayed = flatRows.reduce((mx, r) => Math.max(mx, r.matchesPlayed || 0), 0);

  return {
    ok: true,
    provider: 'API-Sports Football v3',
    format: detectedFormat,
    seasonYear: year,
    seasonDisplay: `${year}/${String(year + 1).slice(-2)}`,
    matchweek: maxPlayed > 0 ? `Matchweek ${maxPlayed}` : null,
    availableSeasons: [year, year - 1, year - 2].map(y => ({ year: y, displayName: `${y}/${String(y + 1).slice(-2)}` })),
    competitionLogo: leagueObj?.logo || null,
    groups,
    standings: flatRows,
    knockoutBracket: null,
    disruptedMatches: [],
    liveMatches: [],
    advancedStats: buildAdvancedStatsFromRows(flatRows, { topScorers, topAssists, hasMatchSchedules: hasHomeAway }),
    subrequestsUsed: includeLeaders ? 3 : 1,
    providerLatencyMs: res.latencyMs || 0
  };
}

// ============================================================================
// 7. KV HEALTH TELEMETRY & UNIFIED STANDINGS ORCHESTRATOR
// ============================================================================

async function recordProviderHealth(kv, providerKey, { ok, latencyMs = 0, error = null }) {
  if (!kv) return;
  try {
    const existing = (await kv.get(STANDINGS_KV_KEYS.PROVIDER_HEALTH, { type: 'json' })) || {
      providers: {},
      updatedAt: null
    };
    const prev = existing.providers[providerKey] || {
      successCount: 0,
      errorCount: 0,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastError: null,
      avgLatencyMs: 0,
      status: 'UNKNOWN'
    };
    const nowIso = new Date().toISOString();
    if (ok) {
      prev.successCount += 1;
      prev.lastSuccessAt = nowIso;
      prev.avgLatencyMs = prev.avgLatencyMs ? Math.round((prev.avgLatencyMs * 0.7) + (latencyMs * 0.3)) : Math.round(latencyMs);
      prev.status = 'HEALTHY';
    } else {
      prev.errorCount += 1;
      prev.lastErrorAt = nowIso;
      prev.lastError = String(error || 'Provider failure').slice(0, 180);
      prev.status = prev.lastSuccessAt ? 'DEGRADED' : 'UNAVAILABLE';
    }
    existing.providers[providerKey] = prev;
    existing.updatedAt = nowIso;
    await kv.put(STANDINGS_KV_KEYS.PROVIDER_HEALTH, JSON.stringify(existing));
  } catch (e) {}
}

export async function getStandingsProviderHealth(env) {
  const kv = env && env.USERS_KV ? env.USERS_KV : null;
  if (!kv) {
    return {
      status: 'ONLINE',
      providers: {
        espn: { status: 'HEALTHY', label: 'ESPN Official Soccer API' },
        apiSports: { status: 'SECONDARY', label: 'API-Sports Football v3' }
      },
      syncState: null
    };
  }
  const [health, syncState, regIndex] = await Promise.all([
    kv.get(STANDINGS_KV_KEYS.PROVIDER_HEALTH, { type: 'json' }).catch(() => null),
    kv.get(STANDINGS_KV_KEYS.SYNC_STATE, { type: 'json' }).catch(() => null),
    kv.get(STANDINGS_KV_KEYS.REGISTRY_INDEX, { type: 'json' }).catch(() => null)
  ]);
  return {
    status: health?.providers?.espn?.status || 'HEALTHY',
    providers: health?.providers || {},
    updatedAt: health?.updatedAt || null,
    syncState: syncState || null,
    cachedCompetitionsCount: regIndex && regIndex.entries ? Object.keys(regIndex.entries).length : 0
  };
}

export async function fetchStandingsIntelligence(env, query = {}) {
  const kv = env && env.USERS_KV ? env.USERS_KV : null;
  const comp = resolveCompetitionDescriptor(query);
  const requestedSeason = query.season ? Number(query.season) : null;
  const forceRefresh = query.refresh === true || query.refresh === '1' || query.refresh === 'true';
  const includeStats = query.includeStats !== false && query.includeStats !== '0';
  const includeLeaders = query.includeLeaders !== false && query.includeLeaders !== '0';
  const snapshotKey = `${STANDINGS_KV_KEYS.SNAPSHOT_PREFIX}${comp.id}:${requestedSeason || 'current'}`;
  const nowMs = Date.now();

  // 1. Check KV cache first (unless explicit Admin forceRefresh)
  let cachedSnapshot = null;
  if (kv) {
    try {
      cachedSnapshot = await kv.get(snapshotKey, { type: 'json' });
    } catch (e) {}
  }

  if (cachedSnapshot && !forceRefresh) {
    const freshUntilMs = Date.parse(cachedSnapshot.syncMeta?.freshUntil || '');
    if (Number.isFinite(freshUntilMs) && nowMs < freshUntilMs) {
      return {
        ...cachedSnapshot,
        syncMeta: {
          ...cachedSnapshot.syncMeta,
          fromCache: true,
          isStale: false,
          ageSeconds: Math.max(0, Math.round((nowMs - Date.parse(cachedSnapshot.syncMeta.lastSyncedAt || nowMs)) / 1000))
        }
      };
    }
  }

  // 2. Fetch live verified data from configured providers (ESPN first when slug mapped, then API-Sports v3)
  const checkedProviders = [];
  let liveResult = null;
  let lastReason = 'No provider mapping available for this competition.';

  if (comp.espnSlug) {
    const espnRes = await fetchFromEspn(comp, { season: requestedSeason, includeStats, includeLeaders, env });
    checkedProviders.push({ provider: 'espn', ok: espnRes.ok, reason: espnRes.reason || null, latencyMs: espnRes.providerLatencyMs || 0 });
    await recordProviderHealth(kv, 'espn', { ok: espnRes.ok, latencyMs: espnRes.providerLatencyMs, error: espnRes.reason });
    if (espnRes.ok) liveResult = espnRes;
    else lastReason = espnRes.reason || lastReason;
  }

  if (!liveResult && comp.apiId) {
    const apiRes = await fetchFromApiSports(comp, { season: requestedSeason, env, includeLeaders });
    checkedProviders.push({ provider: 'api-sports', ok: apiRes.ok, reason: apiRes.reason || null, latencyMs: apiRes.providerLatencyMs || 0 });
    await recordProviderHealth(kv, 'api-sports', { ok: apiRes.ok, latencyMs: apiRes.providerLatencyMs, error: apiRes.reason });
    if (apiRes.ok) liveResult = apiRes;
    else lastReason = apiRes.reason || lastReason;
  }

  // 3. If live fetch succeeded, assemble authoritative response & persist snapshot to KV
  if (liveResult) {
    const nowIso = new Date().toISOString();
    const isHistorical = Boolean(requestedSeason && liveResult.availableSeasons?.[0]?.year && requestedSeason < liveResult.availableSeasons[0].year);
    const hasLiveGames = Array.isArray(liveResult.liveMatches) && liveResult.liveMatches.length > 0;
    const ttlMs = isHistorical ? TTL_HISTORICAL_MS : (hasLiveGames ? TTL_LIVE_MS : TTL_ACTIVE_MS);

    const payload = {
      success: true,
      standingsAvailable: true,
      availabilityStatus: liveResult.format === COMPETITION_FORMAT.KNOCKOUT_CUP ? 'KNOCKOUT_BRACKET_VERIFIED' : 'LIVE_STANDINGS_VERIFIED',
      league: comp.apiId ? String(comp.apiId) : comp.id,
      slug: comp.espnSlug,
      season: liveResult.seasonYear,
      seasonDisplay: liveResult.seasonDisplay,
      matchweek: liveResult.matchweek || null,
      count: liveResult.standings.length,
      competition: {
        id: comp.id,
        apiId: comp.apiId,
        espnSlug: comp.espnSlug,
        name: comp.name,
        country: comp.country,
        tier: comp.tier,
        competitionType: comp.competitionType,
        format: liveResult.format,
        logo: liveResult.competitionLogo || (comp.apiId ? `https://media.api-sports.io/football/leagues/${comp.apiId}.png` : null),
        tiebreakerRule: comp.tiebreakerRule,
        inTopLeaguesElite: comp.inTopLeaguesElite,
        inCountryDirectory: comp.inCountryDirectory
      },
      format: liveResult.format,
      groups: liveResult.groups,
      standings: liveResult.standings,
      knockoutBracket: liveResult.knockoutBracket,
      disruptedMatches: liveResult.disruptedMatches || [],
      liveMatches: liveResult.liveMatches || [],
      advancedStats: liveResult.advancedStats,
      topScorers: liveResult.advancedStats?.topScorers || [],
      topAssists: liveResult.advancedStats?.topAssists || [],
      availableSeasons: liveResult.availableSeasons || [],
      syncMeta: {
        provider: liveResult.provider,
        providerStatus: 'VERIFIED_LIVE',
        lastSyncedAt: nowIso,
        freshUntil: new Date(nowMs + ttlMs).toISOString(),
        ttlSeconds: Math.round(ttlMs / 1000),
        isStale: false,
        staleReason: null,
        fromCache: false,
        checkedProviders,
        subrequestsUsed: liveResult.subrequestsUsed || 1
      }
    };

    if (kv) {
      try {
        await kv.put(snapshotKey, JSON.stringify(payload), { expirationTtl: Math.round(STALE_GRACE_MS / 1000) });
        const idx = (await kv.get(STANDINGS_KV_KEYS.REGISTRY_INDEX, { type: 'json' })) || { entries: {}, updatedAt: null };
        idx.entries[comp.id] = {
          id: comp.id,
          apiId: comp.apiId,
          espnSlug: comp.espnSlug,
          name: comp.name,
          country: comp.country,
          format: liveResult.format,
          season: liveResult.seasonYear,
          seasonDisplay: liveResult.seasonDisplay,
          standingsAvailable: true,
          availabilityStatus: payload.availabilityStatus,
          teamCount: liveResult.standings.length,
          groupCount: liveResult.groups.length,
          hasLeaders: (liveResult.advancedStats?.topScorers?.length || 0) > 0,
          provider: liveResult.provider,
          lastSyncedAt: nowIso
        };
        idx.updatedAt = nowIso;
        await kv.put(STANDINGS_KV_KEYS.REGISTRY_INDEX, JSON.stringify(idx));
      } catch (e) {}
    }

    return payload;
  }

  // 4. Stale-while-error fallback (ONLY if a real prior verified snapshot exists — explicitly flagged isStale:true!)
  if (cachedSnapshot && cachedSnapshot.standingsAvailable) {
    return {
      ...cachedSnapshot,
      syncMeta: {
        ...cachedSnapshot.syncMeta,
        providerStatus: 'STALE_CACHED_FALLBACK',
        isStale: true,
        staleReason: lastReason,
        fromCache: true,
        checkedProviders,
        ageSeconds: Math.max(0, Math.round((nowMs - Date.parse(cachedSnapshot.syncMeta?.lastSyncedAt || nowMs)) / 1000))
      }
    };
  }

  // 5. Honest Unavailable State (Section 9 — NEVER fabricate points, positions, or rows!)
  const nowIso = new Date().toISOString();
  return {
    success: false,
    standingsAvailable: false,
    availabilityStatus: comp.providers.length === 0 ? 'UNMAPPED_COMPETITION' : 'PROVIDER_NO_STANDINGS',
    message: comp.providers.length === 0
      ? `Official live standings are not currently supplied by the configured football data providers for ${comp.name} (${comp.country}).`
      : `The configured football data providers did not return published standings for ${comp.name}${requestedSeason ? ` (${requestedSeason})` : ''}. ${lastReason}`,
    league: comp.apiId ? String(comp.apiId) : comp.id,
    slug: comp.espnSlug,
    season: requestedSeason || null,
    seasonDisplay: requestedSeason ? `${requestedSeason}` : null,
    count: 0,
    competition: {
      id: comp.id,
      apiId: comp.apiId,
      espnSlug: comp.espnSlug,
      name: comp.name,
      country: comp.country,
      tier: comp.tier,
      competitionType: comp.competitionType,
      format: comp.expectedFormat,
      logo: comp.apiId ? `https://media.api-sports.io/football/leagues/${comp.apiId}.png` : null,
      tiebreakerRule: comp.tiebreakerRule,
      inTopLeaguesElite: comp.inTopLeaguesElite,
      inCountryDirectory: comp.inCountryDirectory
    },
    format: comp.expectedFormat,
    groups: [],
    standings: [],
    knockoutBracket: null,
    disruptedMatches: [],
    liveMatches: [],
    advancedStats: buildAdvancedStatsFromRows([], { topScorers: [], topAssists: [], hasMatchSchedules: false }),
    topScorers: [],
    topAssists: [],
    availableSeasons: [],
    syncMeta: {
      provider: comp.providers.join(', ') || 'None',
      providerStatus: 'UNAVAILABLE',
      lastSyncedAt: null,
      lastAttemptAt: nowIso,
      isStale: false,
      staleReason: lastReason,
      fromCache: false,
      checkedProviders
    }
  };
}

/**
 * Background Cloudflare Cron synchronisation (runs every 15 minutes in workers/ai-scout-cron/worker.js).
 * Rotates through the central competition registry so top leagues, continental tournaments,
 * and domestic divisions stay continuously fresh following completed matches.
 */
export async function runScheduledStandingsSync(env, { trigger = 'CRON', batchSize = 3 } = {}) {
  const kv = env && env.USERS_KV ? env.USERS_KV : null;
  const catalog = getMasterCompetitionCatalog().filter(c => c.espnSlug);
  const nowIso = new Date().toISOString();

  let syncState = {
    cursor: 0,
    totalCycles: 0,
    lastRunAt: null,
    lastSuccessfulSyncAt: null,
    lastBatch: []
  };
  if (kv) {
    try {
      const stored = await kv.get(STANDINGS_KV_KEYS.SYNC_STATE, { type: 'json' });
      if (stored && typeof stored === 'object') syncState = { ...syncState, ...stored };
    } catch (e) {}
  }

  // Always include 1 top-priority league + (batchSize - 1) rotating competitions
  const topPriority = catalog.slice(0, 12);
  const start = syncState.cursor % catalog.length;
  const selected = [];
  const seen = new Set();

  // Pick 1 rotating top-12 league first so flagship leagues refresh frequently
  const topPick = topPriority[syncState.totalCycles % topPriority.length];
  if (topPick) { selected.push(topPick); seen.add(topPick.id); }

  for (let i = 0; i < catalog.length && selected.length < batchSize; i++) {
    const c = catalog[(start + i) % catalog.length];
    if (!seen.has(c.id)) {
      selected.push(c);
      seen.add(c.id);
    }
  }

  const results = [];
  for (const comp of selected) {
    try {
      // Keep cron invocations fast & strictly within subrequest limits (includeStats: false in multi-comp batch; full stats cached on demand & for top pick)
      const isTop = topPick && comp.id === topPick.id;
      const res = await fetchStandingsIntelligence(env, {
        slug: comp.espnSlug,
        refresh: true,
        includeStats: isTop,
        includeLeaders: isTop
      });
      results.push({
        id: comp.id,
        name: comp.name,
        ok: Boolean(res.standingsAvailable),
        format: res.format,
        count: res.count,
        provider: res.syncMeta?.provider || null
      });
    } catch (err) {
      results.push({ id: comp.id, name: comp.name, ok: false, error: err?.message || 'Sync error' });
    }
  }

  const anySuccess = results.some(r => r.ok);
  const nextState = {
    cursor: (start + Math.max(1, batchSize - 1)) % catalog.length,
    totalCycles: (syncState.totalCycles || 0) + 1,
    trigger,
    lastRunAt: nowIso,
    lastSuccessfulSyncAt: anySuccess ? nowIso : syncState.lastSuccessfulSyncAt,
    nextScheduledSyncAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    lastBatch: results
  };

  if (kv) {
    try {
      await kv.put(STANDINGS_KV_KEYS.SYNC_STATE, JSON.stringify(nextState));
    } catch (e) {}
  }

  return { ok: anySuccess, syncState: nextState, results };
}
