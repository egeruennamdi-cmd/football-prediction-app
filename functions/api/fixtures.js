/**
 * Cloudflare Pages Function: /api/fixtures
 *
 * Resilient Multi-Competition Football Fixtures & Results Edge Proxy
 * - Primary Provider: API-Sports v3 (with full json.errors inspection + pagination support)
 * - Verified Secondary Fallback: ESPN Official Multi-Competition Soccer Scoreboard API
 *   (automatically engaged ONLY when API-Sports v3 returns a network/HTTP failure or provider error
 *    such as IP allowlist rejection from Cloudflare dynamic edge IPs — never fabricates fixtures)
 * - Exact IANA timezone-aware date filtering (YYYY-MM-DD)
 * - Rich non-secret pipeline diagnostics for Admin Results Graphics Studio
 * - Never caches empty error responses
 */

const FALLBACK_API_KEY = '2a68951288bede4261ef3365fa11f2c8';
const API_HOST = 'https://v3.football.api-sports.io';
const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_CORE_LEAGUES = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues?limit=300';
const MAX_API_SPORTS_PAGES = 5;

// Authoritative featured mapping between API-Sports League IDs and ESPN Official Competition Slugs
// (Dynamic catalog at ?mode=competitions loads ALL 200+ live provider competitions beyond this featured set)
const VERIFIED_SECONDARY_LEAGUES = [
  { slug: 'eng.1',             id: 39,  name: 'Premier League',            country: 'England' },
  { slug: 'esp.1',             id: 140, name: 'LaLiga',                    country: 'Spain' },
  { slug: 'ita.1',             id: 135, name: 'Serie A',                   country: 'Italy' },
  { slug: 'ger.1',             id: 78,  name: 'Bundesliga',                country: 'Germany' },
  { slug: 'fra.1',             id: 61,  name: 'Ligue 1',                   country: 'France' },
  { slug: 'uefa.champions',    id: 2,   name: 'UEFA Champions League',     country: 'Europe' },
  { slug: 'uefa.europa',       id: 3,   name: 'UEFA Europa League',        country: 'Europe' },
  { slug: 'uefa.europa.conf',  id: 848, name: 'UEFA Conference League',    country: 'Europe' },
  { slug: 'eng.2',             id: 40,  name: 'English Championship',      country: 'England' },
  { slug: 'ksa.1',             id: 307, name: 'Saudi Pro League',          country: 'Saudi Arabia' },
  { slug: 'por.1',             id: 94,  name: 'Portuguese Primeira Liga',  country: 'Portugal' },
  { slug: 'ned.1',             id: 88,  name: 'Eredivisie',                country: 'Netherlands' },
  { slug: 'tur.1',             id: 203, name: 'Turkish Süper Lig',         country: 'Turkey' },
  { slug: 'caf.champions',     id: 12,  name: 'CAF Champions League',      country: 'Africa' },
  { slug: 'caf.confed',        id: 20,  name: 'CAF Confederation Cup',     country: 'Africa' },
  { slug: 'caf.nations',       id: 6,   name: 'CAF Africa Cup of Nations', country: 'Africa' },
  { slug: 'sco.1',             id: 179, name: 'Scottish Premiership',      country: 'Scotland' },
  { slug: 'bel.1',             id: 144, name: 'Jupiler Pro League',        country: 'Belgium' }
];

// Verified metadata for additional live ESPN soccer slugs (aligned 1-to-1 with UniversalCompetitionRegistry)
const EXTRA_SLUG_META = {
  'eng.3': { id: 41, name: 'English League One', country: 'England' },
  'eng.4': { id: 42, name: 'English League Two', country: 'England' },
  'eng.5': { id: 43, name: 'National League', country: 'England' },
  'eng.fa': { id: 45, name: 'FA Cup', country: 'England' },
  'eng.league_cup': { id: 48, name: 'EFL Cup', country: 'England' },
  'eng.w.1': { id: 44, name: "Women's Super League", country: 'England' },
  'esp.2': { id: 141, name: 'LaLiga 2', country: 'Spain' },
  'esp.copa_del_rey': { id: 143, name: 'Copa del Rey', country: 'Spain' },
  'esp.w.1': { id: 142, name: 'Liga F', country: 'Spain' },
  'ita.2': { id: 136, name: 'Serie B', country: 'Italy' },
  'ita.coppa_italia': { id: 137, name: 'Coppa Italia', country: 'Italy' },
  'ger.2': { id: 79, name: '2. Bundesliga', country: 'Germany' },
  'ger.dfb_pokal': { id: 81, name: 'DFB-Pokal', country: 'Germany' },
  'fra.2': { id: 62, name: 'Ligue 2', country: 'France' },
  'fra.coupe_de_france': { id: 66, name: 'Coupe de France', country: 'France' },
  'fra.w.1': { id: 64, name: 'Première Ligue Féminine', country: 'France' },
  'ned.2': { id: 89, name: 'Eerste Divisie', country: 'Netherlands' },
  'ned.cup': { id: 90, name: 'KNVB Cup', country: 'Netherlands' },
  'ned.w.1': { id: 91, name: 'Eredivisie Vrouwen', country: 'Netherlands' },
  'por.taca.portugal': { id: 96, name: 'Taça de Portugal', country: 'Portugal' },
  'sco.2': { id: 180, name: 'Scottish Championship', country: 'Scotland' },
  'sco.tennents': { id: 181, name: 'Scottish Cup', country: 'Scotland' },
  'sco.cis': { id: 185, name: 'Scottish League Cup', country: 'Scotland' },
  'ksa.kings.cup': { id: 504, name: "King's Cup", country: 'Saudi Arabia' },
  'bra.1': { id: 71, name: 'Brasileirão Série A', country: 'Brazil' },
  'bra.2': { id: 72, name: 'Brasileirão Série B', country: 'Brazil' },
  'bra.copa_do_brazil': { id: 73, name: 'Copa do Brasil', country: 'Brazil' },
  'bra.camp.paulista': { id: 475, name: 'Campeonato Paulista', country: 'Brazil' },
  'arg.1': { id: 128, name: 'Liga Profesional Argentina', country: 'Argentina' },
  'arg.2': { id: 129, name: 'Primera Nacional', country: 'Argentina' },
  'arg.copa': { id: 130, name: 'Copa Argentina', country: 'Argentina' },
  'usa.1': { id: 253, name: 'MLS', country: 'USA' },
  'usa.usl.1': { id: 255, name: 'USL Championship', country: 'USA' },
  'usa.open': { id: 257, name: 'US Open Cup', country: 'USA' },
  'usa.nwsl': { id: 254, name: 'NWSL', country: 'USA' },
  'mex.1': { id: 262, name: 'Liga MX', country: 'Mexico' },
  'mex.2': { id: 263, name: 'Liga de Expansión MX', country: 'Mexico' },
  'mex.w.1': { id: 673, name: 'Liga MX Femenil', country: 'Mexico' },
  'col.1': { id: 239, name: 'Colombia Primera A', country: 'Colombia' },
  'col.copa': { id: 241, name: 'Copa Colombia', country: 'Colombia' },
  'chi.1': { id: 265, name: 'Chile Primera División', country: 'Chile' },
  'chi.copa_chi': { id: 267, name: 'Copa Chile', country: 'Chile' },
  'ecu.1': { id: 242, name: 'Ecuador Liga Pro', country: 'Ecuador' },
  'per.1': { id: 281, name: 'Peru Liga 1', country: 'Peru' },
  'uru.1': { id: 268, name: 'Uruguay Primera División', country: 'Uruguay' },
  'par.1': { id: 250, name: 'Paraguay Primera División', country: 'Paraguay' },
  'ven.1': { id: 299, name: 'Venezuela Primera División', country: 'Venezuela' },
  'bol.1': { id: 344, name: 'Bolivia Primera División', country: 'Bolivia' },
  'crc.1': { id: 162, name: 'Costa Rica Primera División', country: 'Costa Rica' },
  'hon.1': { id: 234, name: 'Honduras Liga Nacional', country: 'Honduras' },
  'gua.1': { id: 339, name: 'Guatemala Liga Nacional', country: 'Guatemala' },
  'slv.1': { id: 370, name: 'El Salvador Primera División', country: 'El Salvador' },
  'jpn.1': { id: 98, name: 'J1 League', country: 'Japan' },
  'chn.1': { id: 169, name: 'Chinese Super League', country: 'China' },
  'ind.1': { id: 323, name: 'Indian Super League', country: 'India' },
  'ind.2': { id: 324, name: 'I-League', country: 'India' },
  'aus.1': { id: 188, name: 'A-League', country: 'Australia' },
  'aus.w.1': { id: 190, name: 'A-League Women', country: 'Australia' },
  'rsa.1': { id: 288, name: 'South African PSL', country: 'South Africa' },
  'rus.1': { id: 235, name: 'Russian Premier League', country: 'Russia' },
  'gre.1': { id: 197, name: 'Greek Super League', country: 'Greece' },
  'aut.1': { id: 218, name: 'Austrian Bundesliga', country: 'Austria' },
  'sui.1': { id: 207, name: 'Swiss Super League', country: 'Switzerland' },
  'den.1': { id: 119, name: 'Danish Superliga', country: 'Denmark' },
  'nor.1': { id: 103, name: 'Eliteserien', country: 'Norway' },
  'swe.1': { id: 113, name: 'Allsvenskan', country: 'Sweden' },
  'conmebol.libertadores': { id: 13, name: 'Copa Libertadores', country: 'South America' },
  'conmebol.sudamericana': { id: 11, name: 'Copa Sudamericana', country: 'South America' },
  'conmebol.america': { id: 9, name: 'Copa América', country: 'South America' },
  'concacaf.champions': { id: 16, name: 'CONCACAF Champions Cup', country: 'North America' },
  'concacaf.leagues.cup': { id: 772, name: 'Leagues Cup', country: 'USA / Mexico' },
  'afc.champions': { id: 17, name: 'AFC Champions League Elite', country: 'Asia' },
  'afc.cup': { id: 18, name: 'AFC Champions League 2', country: 'Asia' },
  'afc.asian.cup': { id: 7, name: 'AFC Asian Cup', country: 'Asia' },
  'uefa.nations': { id: 5, name: 'UEFA Nations League', country: 'Europe' },
  'uefa.super_cup': { id: 531, name: 'UEFA Super Cup', country: 'Europe' },
  'uefa.euro': { id: 4, name: 'UEFA Euro Championship', country: 'Europe' },
  'uefa.wchampions': { id: 525, name: "UEFA Women's Champions League", country: 'Europe' },
  'fifa.world': { id: 1, name: 'FIFA World Cup', country: 'World' },
  'fifa.wwc': { id: 8, name: "FIFA Women's World Cup", country: 'World' },
  'fifa.cwc': { id: 15, name: 'FIFA Club World Cup', country: 'World' },
  'fifa.friendly': { id: 10, name: 'International Friendlies', country: 'World' }
};

function formatDynamicSlugToDisplay(slug) {
  const known = VERIFIED_SECONDARY_LEAGUES.find(l => l.slug === slug);
  if (known) return { ...known, featuredPriority: VERIFIED_SECONDARY_LEAGUES.indexOf(known) + 1 };
  if (EXTRA_SLUG_META[slug]) return { slug, ...EXTRA_SLUG_META[slug], featuredPriority: 50 };
  const parts = String(slug || '').split('.');
  const prefixMap = {
    eng: 'England', esp: 'Spain', ita: 'Italy', ger: 'Germany', fra: 'France',
    ned: 'Netherlands', por: 'Portugal', tur: 'Turkey', sco: 'Scotland', bel: 'Belgium',
    bra: 'Brazil', arg: 'Argentina', mex: 'Mexico', usa: 'USA', ksa: 'Saudi Arabia',
    jpn: 'Japan', aus: 'Australia', gre: 'Greece', aut: 'Austria', sui: 'Switzerland',
    den: 'Denmark', nor: 'Norway', swe: 'Sweden', col: 'Colombia', chi: 'Chile',
    uefa: 'Europe', caf: 'Africa', conmebol: 'South America', concacaf: 'North America',
    afc: 'Asia', fifa: 'World'
  };
  const country = prefixMap[parts[0]] || parts[0].toUpperCase();
  const label = parts.map(p => p.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())).join(' · ');
  return { slug, id: null, name: label, country, featuredPriority: 100 };
}

/**
 * Extracts readable error string from API-Sports v3 `errors` object or array.
 */
export function extractApiSportsErrors(errorsField) {
  if (!errorsField) return null;
  if (Array.isArray(errorsField)) {
    const msgs = errorsField.map(e => String(e || '').trim()).filter(Boolean);
    return msgs.length > 0 ? msgs.join('; ') : null;
  }
  if (typeof errorsField === 'object') {
    const entries = Object.entries(errorsField)
      .map(([k, v]) => `${k}: ${String(v || '').trim()}`)
      .filter(s => !s.endsWith(': '));
    return entries.length > 0 ? entries.join(' | ') : null;
  }
  const s = String(errorsField).trim();
  return s || null;
}

/**
 * Formats an ISO timestamp into YYYY-MM-DD in the specified IANA timezone (defaults to UTC).
 */
export function formatDateInTimezone(isoTimestamp, timezone = 'UTC') {
  if (!isoTimestamp) return '';
  const d = new Date(isoTimestamp);
  if (isNaN(d.getTime())) return '';
  const tz = (timezone && timezone !== 'local') ? timezone : 'UTC';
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

/**
 * Shifts a YYYY-MM-DD date string by deltaDays (in pure UTC calendar arithmetic, no DST drift).
 */
function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Maps ESPN official status objects cleanly into canonical API-Sports status codes.
 */
export function normalizeEspnStatus(statusObj = {}) {
  const type = statusObj.type || {};
  const rawName = String(type.name || '').toUpperCase().trim();
  const shortDetail = String(type.shortDetail || '').toUpperCase().trim();
  const detail = String(type.detail || '').toUpperCase().trim();
  const state = String(type.state || '').toLowerCase().trim();
  const clockVal = Number(statusObj.clock || 0);
  const elapsed = clockVal > 0 ? Math.floor(clockVal / 60) : null;

  // 1. Confirmed completed statuses (FT / AET / PEN only)
  if (rawName === 'STATUS_FINAL_PEN' || rawName === 'STATUS_FINAL_PENALTIES' || shortDetail.includes('PEN') && type.completed) {
    return { short: 'PEN', long: 'Match Finished (Penalties)', elapsed: 120, providerRawStatus: rawName || shortDetail };
  }
  if (rawName === 'STATUS_FINAL_AET' || shortDetail === 'AET' || shortDetail === 'FT-AET' || detail.includes('EXTRA TIME') && type.completed) {
    return { short: 'AET', long: 'Match Finished (After Extra Time)', elapsed: 120, providerRawStatus: rawName || shortDetail };
  }
  if (rawName === 'STATUS_FULL_TIME' || rawName === 'STATUS_FINAL' || (type.completed && (shortDetail === 'FT' || state === 'post'))) {
    // Guard against postponed/canceled/abandoned events that ESPN marks completed:false or post
    if (!/POSTP|CANCEL|ABAND|SUSP|FORFEIT|AWARD/i.test(`${rawName} ${shortDetail} ${detail}`)) {
      return { short: 'FT', long: 'Match Finished', elapsed: 90, providerRawStatus: rawName || shortDetail || 'FT' };
    }
  }

  // 2. Unusual non-completed statuses (NEVER classified as completed)
  if (rawName === 'STATUS_POSTPONED' || /POSTP/i.test(shortDetail)) {
    return { short: 'PST', long: 'Match Postponed', elapsed: null, providerRawStatus: rawName || 'PST' };
  }
  if (rawName === 'STATUS_CANCELED' || rawName === 'STATUS_CANCELLED' || /CANCEL/i.test(shortDetail)) {
    return { short: 'CANC', long: 'Match Cancelled', elapsed: null, providerRawStatus: rawName || 'CANC' };
  }
  if (rawName === 'STATUS_ABANDONED' || /ABAND/i.test(shortDetail)) {
    return { short: 'ABD', long: 'Match Abandoned', elapsed, providerRawStatus: rawName || 'ABD' };
  }
  if (rawName === 'STATUS_SUSPENDED' || /SUSP/i.test(shortDetail)) {
    return { short: 'SUSP', long: 'Match Suspended', elapsed, providerRawStatus: rawName || 'SUSP' };
  }
  if (rawName === 'STATUS_DELAYED' || rawName === 'STATUS_RAIN_DELAY') {
    return { short: 'INT', long: 'Match Interrupted', elapsed, providerRawStatus: rawName || 'INT' };
  }

  // 3. In-Play statuses (NEVER classified as completed)
  if (rawName === 'STATUS_HALFTIME' || shortDetail === 'HT') {
    return { short: 'HT', long: 'Halftime', elapsed: 45, providerRawStatus: rawName || 'HT' };
  }
  if (rawName === 'STATUS_FIRST_HALF') {
    return { short: '1H', long: 'First Half', elapsed: elapsed || 1, providerRawStatus: rawName };
  }
  if (rawName === 'STATUS_SECOND_HALF') {
    return { short: '2H', long: 'Second Half', elapsed: elapsed || 46, providerRawStatus: rawName };
  }
  if (rawName === 'STATUS_OVERTIME' || rawName === 'STATUS_EXTRA_TIME') {
    return { short: 'ET', long: 'Extra Time', elapsed: elapsed || 91, providerRawStatus: rawName };
  }
  if (rawName === 'STATUS_SHOOTOUT') {
    return { short: 'P', long: 'Penalty In Progress', elapsed: 120, providerRawStatus: rawName };
  }
  if (state === 'in' || rawName === 'STATUS_IN_PROGRESS') {
    return { short: 'LIVE', long: 'In Play', elapsed, providerRawStatus: rawName || 'LIVE' };
  }

  // 4. Scheduled / Not Started
  if (rawName === 'STATUS_TBD') {
    return { short: 'TBD', long: 'Time To Be Defined', elapsed: null, providerRawStatus: rawName };
  }
  return { short: 'NS', long: 'Not Started', elapsed: null, providerRawStatus: rawName || 'NS' };
}

/**
 * Computes verified half-time score from official ESPN scoring details when available.
 */
function extractEspnHalfTimeScore(comp, homeTeamId, awayTeamId, statusShort) {
  if (!['FT', 'AET', 'PEN', 'HT', '2H', 'ET', 'P'].includes(statusShort)) return { home: null, away: null };
  const details = Array.isArray(comp?.details) ? comp.details : [];
  if (details.length === 0) return { home: null, away: null };

  let h = 0;
  let a = 0;
  let sawAnyScoringPlay = false;
  for (const d of details) {
    if (!d || !d.scoringPlay || d.shootout) continue;
    sawAnyScoringPlay = true;
    const clockSec = Number(d.clock?.value ?? 99999);
    const disp = String(d.clock?.displayValue || '').trim();
    const isFirstHalf = clockSec <= 2700 || /^([0-3]?[0-9]|4[0-5])(\+\d+)?'$/.test(disp);
    if (!isFirstHalf) continue;
    const tid = String(d.team?.id || '');
    if (tid === String(homeTeamId)) h += Number(d.scoreValue || 1);
    else if (tid === String(awayTeamId)) a += Number(d.scoreValue || 1);
  }
  // Only return computed HT score if we observed details or match finished 0-0
  const finalHome = Number(comp?.competitors?.find(c => c.homeAway === 'home')?.score);
  const finalAway = Number(comp?.competitors?.find(c => c.homeAway === 'away')?.score);
  if (!sawAnyScoringPlay && finalHome === 0 && finalAway === 0) {
    return { home: 0, away: 0 };
  }
  return sawAnyScoringPlay ? { home: h, away: a } : { home: null, away: null };
}

/**
 * Parses official provider-supplied round/stage strings into structured
 * { stage, matchday, round } WITHOUT EVER fabricating matchday numbers.
 */
function parseStructuredRoundMetadata(rawRound, rawStage) {
  const cleanRound = String(rawRound || '').trim();
  const cleanStage = String(rawStage || '').trim();
  const combined = cleanRound || cleanStage;

  let stage = null;
  let matchday = null;

  const inspect = `${cleanStage} | ${cleanRound}`;
  if (/league\s*(phase|stage)/i.test(inspect)) stage = 'League Phase';
  else if (/knockout\s*(round\s*)?play[-\s]?offs?/i.test(inspect)) stage = 'Knockout Round Playoffs';
  else if (/round\s*of\s*16|rd\s*of\s*16/i.test(inspect)) stage = 'Round of 16';
  else if (/quarter[-\s]?finals?/i.test(inspect)) stage = 'Quarter-Finals';
  else if (/semi[-\s]?finals?/i.test(inspect)) stage = 'Semi-Finals';
  else if (/\bfinal\b/i.test(inspect) && !/semi|quarter/i.test(inspect)) stage = 'Final';
  else if (/group\s*stage/i.test(inspect)) stage = 'Group Stage';
  else if (/qualif/i.test(inspect)) stage = 'Qualifying';
  else if (cleanStage && !/^(standard|regular season)$/i.test(cleanStage)) stage = cleanStage;

  // Extract official matchday number ONLY when explicitly present in provider string
  const mdMatch = cleanRound.match(/(?:matchday|matchweek|round|league\s*stage|league\s*phase|regular\s*season|group\s*[a-z]?)[\s\-:#]*(\d{1,2})\b/i);
  if (mdMatch && mdMatch[1]) {
    matchday = `Matchday ${Number(mdMatch[1])}`;
  } else if (/^\d{1,2}$/.test(cleanRound)) {
    matchday = `Matchday ${Number(cleanRound)}`;
  }

  return {
    stage,
    matchday,
    round: combined || null
  };
}

/**
 * Converts an ESPN Soccer Event into the exact canonical API-Sports v3 fixture shape.
 */
export function convertEspnEventToCanonicalFixture(event, leagueConfig, leaguePayloadMeta = {}) {
  const comp = Array.isArray(event?.competitions) ? event.competitions[0] : null;
  if (!comp || !Array.isArray(comp.competitors)) return null;

  const homeComp = comp.competitors.find(c => c.homeAway === 'home');
  const awayComp = comp.competitors.find(c => c.homeAway === 'away');
  if (!homeComp || !awayComp) return null;

  const statusNorm = normalizeEspnStatus(comp.status || event.status || {});
  const isScheduledOrCancelled = ['NS', 'TBD', 'PST', 'CANC'].includes(statusNorm.short);

  const parseScore = (val) => {
    if (isScheduledOrCancelled) return null;
    if (val === undefined || val === null || val === '') return null;
    const n = Number(val);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };

  const homeScore = parseScore(homeComp.score);
  const awayScore = parseScore(awayComp.score);
  const penHome = homeComp.shootoutScore !== undefined && homeComp.shootoutScore !== null ? Number(homeComp.shootoutScore) : null;
  const penAway = awayComp.shootoutScore !== undefined && awayComp.shootoutScore !== null ? Number(awayComp.shootoutScore) : null;
  const htScore = extractEspnHalfTimeScore(comp, homeComp.team?.id, awayComp.team?.id, statusNorm.short);

  const isoDate = comp.date || event.date || null;
  const tsSec = isoDate ? Math.floor(Date.parse(isoDate) / 1000) : null;
  const leagueLogo = leaguePayloadMeta?.logos?.[0]?.href || (leagueConfig.id ? `https://media.api-sports.io/football/leagues/${leagueConfig.id}.png` : '');

  // Extract official venue (only when provided by feed)
  const venueName = comp.venue?.fullName || comp.venue?.shortName || null;
  const venueCity = comp.venue?.address?.city || null;

  // Extract official season & round/stage (NEVER invent matchday numbers if provider omits them!)
  const seasonYear = event.season?.year || leaguePayloadMeta?.season?.year || null;
  const seasonDisplay = leaguePayloadMeta?.season?.displayName || (seasonYear ? `${seasonYear}-${String(Number(seasonYear) + 1).slice(-2)}` : null);
  const seasonTypeName = leaguePayloadMeta?.season?.type?.name || '';
  const rawCompType = comp.type?.text || '';
  const compTypeStage = rawCompType && !/^(standard|regular season)$/i.test(rawCompType.trim()) ? rawCompType.trim() : '';
  const eventNote = Array.isArray(comp.notes) && comp.notes[0]?.headline ? String(comp.notes[0].headline).trim() : '';
  const weekNum = event.week?.number ? `Matchday ${event.week.number}` : (typeof event.week === 'number' ? `Matchday ${event.week}` : '');
  // Only treat seasonTypeName as round when it describes a real phase/stage (not just repeating the season name)
  const stageLabel = seasonTypeName && !seasonTypeName.includes(String(seasonYear || '')) && !/regular season/i.test(seasonTypeName)
    ? seasonTypeName
    : '';
  const officialRound = weekNum || eventNote || compTypeStage || stageLabel || null;
  const structuredMeta = parseStructuredRoundMetadata(officialRound, stageLabel || compTypeStage);

  return {
    fixture: {
      id: Number(event.id) || String(event.id),
      date: isoDate,
      timestamp: Number.isFinite(tsSec) ? tsSec : null,
      venue: (venueName || venueCity) ? { name: venueName, city: venueCity } : null,
      status: {
        short: statusNorm.short,
        long: statusNorm.long,
        elapsed: statusNorm.elapsed,
        providerRawStatus: statusNorm.providerRawStatus
      }
    },
    league: {
      id: leagueConfig.id || leagueConfig.slug || null,
      slug: leagueConfig.slug || null,
      name: leagueConfig.name || leaguePayloadMeta?.name || 'Football Competition',
      country: leagueConfig.country || '',
      logo: leagueLogo,
      season: seasonYear,
      seasonDisplay,
      round: structuredMeta.round,
      stage: structuredMeta.stage,
      matchday: structuredMeta.matchday
    },
    teams: {
      home: {
        id: Number(homeComp.team?.id) || homeComp.team?.id || null,
        name: homeComp.team?.displayName || homeComp.team?.shortDisplayName || homeComp.team?.name || '',
        logo: homeComp.team?.logo || ''
      },
      away: {
        id: Number(awayComp.team?.id) || awayComp.team?.id || null,
        name: awayComp.team?.displayName || awayComp.team?.shortDisplayName || awayComp.team?.name || '',
        logo: awayComp.team?.logo || ''
      }
    },
    goals: {
      home: homeScore,
      away: awayScore
    },
    score: {
      halftime: htScore,
      fulltime: { home: homeScore, away: awayScore },
      extratime: statusNorm.short === 'AET' || statusNorm.short === 'PEN' ? { home: homeScore, away: awayScore } : { home: null, away: null },
      penalty: (Number.isInteger(penHome) && Number.isInteger(penAway)) ? { home: penHome, away: penAway } : { home: null, away: null }
    },
    _provider: 'ESPN_OFFICIAL_SCOREBOARD'
  };
}

/**
 * Queries API-Sports v3 with full error detection AND multi-page pagination support.
 */
async function fetchApiSportsPaginated(baseUrl, headers) {
  let allFixtures = [];
  let pagesFetched = 0;
  let totalPages = 1;
  let httpStatus = 200;
  let errorMessage = null;

  for (let page = 1; page <= MAX_API_SPORTS_PAGES; page++) {
    const sep = baseUrl.includes('?') ? '&' : '?';
    const pagedUrl = page === 1 ? baseUrl : `${baseUrl}${sep}page=${page}`;
    const res = await fetch(pagedUrl, { headers });
    httpStatus = res.status;

    if (!res.ok) {
      errorMessage = `API-Sports HTTP ${res.status} ${res.statusText || ''}`.trim();
      break;
    }

    const json = await res.json();
    const apiErr = extractApiSportsErrors(json.errors);
    if (apiErr) {
      errorMessage = apiErr;
      break;
    }

    pagesFetched++;
    if (Array.isArray(json.response)) {
      allFixtures = allFixtures.concat(json.response);
    }

    const curPage = Number(json.paging?.current || page);
    totalPages = Number(json.paging?.total || 1);
    if (!Number.isFinite(totalPages) || curPage >= totalPages) {
      break;
    }
  }

  return {
    ok: !errorMessage && httpStatus >= 200 && httpStatus < 300,
    httpStatus,
    errorMessage,
    paging: { current: pagesFetched, total: totalPages, pagesFetched },
    response: allFixtures
  };
}

/**
 * Determines which single YYYYMMDD date(s) to query from ESPN (note: ESPN returns empty
 * on hyphenated ranges for current soccer seasons, so single-date queries are required).
 * Keeps total Worker subrequests safely below Cloudflare's 50-subrequest limit.
 */
function buildEspnQueryDates(dateParam, targetTz) {
  const primary = dateParam.replace(/-/g, '');
  if (!targetTz || targetTz === 'UTC' || targetTz === 'GMT' || targetTz === 'Europe/London') {
    return [primary];
  }
  // For non-UTC timezones, also query the adjacent single day so midnight-crossing fixtures are captured accurately
  const isWestOfUtc = /America\/|Pacific\/|Atlantic\//i.test(targetTz);
  const adjacent = shiftIsoDate(dateParam, isWestOfUtc ? 1 : -1).replace(/-/g, '');
  return [primary, adjacent];
}

/**
 * Fetches verified official results from ESPN Scoreboard API across configured competitions
 * for an exact YYYY-MM-DD date in the requested timezone.
 */
async function fetchEspnFixturesForDate(dateParam, timezoneParam, leagueFilterId = '') {
  const targetTz = (timezoneParam && timezoneParam !== 'local') ? timezoneParam : 'UTC';
  const queryDates = buildEspnQueryDates(dateParam, targetTz);

  const leaguesToQuery = leagueFilterId
    ? [resolveLeagueTargetConfig(leagueFilterId)]
    : VERIFIED_SECONDARY_LEAGUES;

  const tasks = [];
  for (const lg of leaguesToQuery) {
    for (const qDate of queryDates) {
      tasks.push({ lg, qDate });
    }
  }

  const settled = await Promise.allSettled(tasks.map(async ({ lg, qDate }) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 6500) : null;
    try {
      const res = await fetch(`${ESPN_BASE}/${lg.slug}/scoreboard?dates=${qDate}`, {
        headers: { 'User-Agent': 'DeepPredictBet/1.0', 'Accept': 'application/json' },
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) return [];
      const json = await res.json();
      const leagueMeta = Array.isArray(json.leagues) ? json.leagues[0] : {};
      const events = Array.isArray(json.events) ? json.events : [];

      const converted = [];
      for (const ev of events) {
        const fx = convertEspnEventToCanonicalFixture(ev, lg, leagueMeta);
        if (!fx) continue;
        // Strict timezone-accurate date matching: NEVER shift dates or pull other days
        const fxLocalDate = formatDateInTimezone(fx.fixture.date, targetTz);
        if (fxLocalDate === dateParam) {
          converted.push(fx);
        }
      }
      return converted;
    } catch (e) {
      if (timer) clearTimeout(timer);
      return [];
    }
  }));

  const dedup = new Map();
  let leaguesSucceeded = 0;
  for (const r of settled) {
    if (r.status === 'fulfilled') {
      leaguesSucceeded++;
      for (const fx of r.value) {
        const key = String(fx.fixture.id);
        if (!dedup.has(key)) dedup.set(key, fx);
      }
    }
  }

  return {
    fixtures: Array.from(dedup.values()),
    leaguesQueried: leaguesToQuery.length,
    leaguesSucceeded
  };
}

/**
 * Fetches recent & current league fixtures from ESPN when API-Sports rejects edge IPs.
 */
async function fetchEspnFixturesForLeague(leagueId) {
  const lg = VERIFIED_SECONDARY_LEAGUES.find(l => String(l.id) === String(leagueId));
  if (!lg) return [];
  const todayIso = new Date().toISOString().slice(0, 10);
  const datesToQuery = [
    '', // Default current matchweek scoreboard
    todayIso.replace(/-/g, ''),
    shiftIsoDate(todayIso, -1).replace(/-/g, ''),
    shiftIsoDate(todayIso, 1).replace(/-/g, '')
  ];
  const dedup = new Map();
  await Promise.allSettled(datesToQuery.map(async (qDate) => {
    try {
      const url = qDate ? `${ESPN_BASE}/${lg.slug}/scoreboard?dates=${qDate}` : `${ESPN_BASE}/${lg.slug}/scoreboard`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'DeepPredictBet/1.0', 'Accept': 'application/json' }
      });
      if (!res.ok) return;
      const json = await res.json();
      const leagueMeta = Array.isArray(json.leagues) ? json.leagues[0] : {};
      const events = Array.isArray(json.events) ? json.events : [];
      for (const ev of events) {
        const fx = convertEspnEventToCanonicalFixture(ev, lg, leagueMeta);
        if (fx && !dedup.has(String(fx.fixture.id))) {
          dedup.set(String(fx.fixture.id), fx);
        }
      }
    } catch (e) {}
  }));
  return Array.from(dedup.values());
}

/**
 * Dynamically loads ALL available competitions from the configured football data provider:
 * - Primary: API-Sports v3 /leagues?current=true
 * - Verified Fallback: ESPN Core Soccer Leagues (200+ live slugs) + ESPN Scorepanel metadata
 */
async function fetchDynamicCompetitionsList(headers) {
  const diag = {
    primaryProvider: 'API-Sports v3',
    primaryStatus: 'OK',
    primaryError: null,
    activeProvider: 'API-Sports v3',
    fallbackActivated: false
  };

  // 1. Try API-Sports v3 /leagues?current=true
  try {
    const res = await fetch(`${API_HOST}/leagues?current=true`, { headers });
    if (res.ok) {
      const json = await res.json();
      const apiErr = extractApiSportsErrors(json.errors);
      if (!apiErr && Array.isArray(json.response) && json.response.length > 0) {
        const mapped = json.response.map(item => {
          const lg = item.league || {};
          const ct = item.country || {};
          const curSeason = Array.isArray(item.seasons) ? item.seasons.find(s => s.current) || item.seasons[item.seasons.length - 1] : null;
          const featuredIdx = VERIFIED_SECONDARY_LEAGUES.findIndex(f => f.id === Number(lg.id));
          return {
            key: String(lg.id),
            id: Number(lg.id),
            slug: featuredIdx !== -1 ? VERIFIED_SECONDARY_LEAGUES[featuredIdx].slug : String(lg.id),
            name: lg.name || 'Competition',
            country: ct.name || '',
            type: lg.type || 'League',
            logo: lg.logo || `https://media.api-sports.io/football/leagues/${lg.id}.png`,
            season: curSeason ? curSeason.year : null,
            seasonDisplay: curSeason ? `${curSeason.year}-${String(Number(curSeason.year) + 1).slice(-2)}` : null,
            featuredPriority: featuredIdx !== -1 ? featuredIdx + 1 : 200,
            source: 'API_SPORTS_V3'
          };
        });
        mapped.sort((a, b) => (a.featuredPriority !== b.featuredPriority ? a.featuredPriority - b.featuredPriority : a.name.localeCompare(b.name)));
        return { competitions: mapped, diagnostics: diag };
      }
      diag.primaryStatus = 'ERROR';
      diag.primaryError = apiErr || 'Empty leagues list from API-Sports v3';
    } else {
      diag.primaryStatus = 'ERROR';
      diag.primaryError = `API-Sports HTTP ${res.status}`;
    }
  } catch (e) {
    diag.primaryStatus = 'ERROR';
    diag.primaryError = e.message;
  }

  // 2. Verified Secondary Provider: Live Dynamic ESPN Soccer Directory (200+ competitions)
  diag.fallbackActivated = true;
  diag.activeProvider = 'ESPN Official Soccer Directory (Verified Fallback)';

  const compMap = new Map();
  // Seed featured priority order + enriched secondary leagues (live ESPN Core directory expands to 220+)
  for (let i = 0; i < VERIFIED_SECONDARY_LEAGUES.length; i++) {
    const f = VERIFIED_SECONDARY_LEAGUES[i];
    compMap.set(f.slug, {
      key: f.slug,
      id: f.id,
      slug: f.slug,
      name: f.name,
      country: f.country,
      logo: `https://media.api-sports.io/football/leagues/${f.id}.png`,
      season: null,
      seasonDisplay: null,
      featuredPriority: i + 1,
      source: 'ESPN_OFFICIAL_DIRECTORY'
    });
  }

  for (const [slug, meta] of Object.entries(EXTRA_SLUG_META)) {
    if (!compMap.has(slug)) {
      compMap.set(slug, {
        key: slug,
        id: meta.id || null,
        slug,
        name: meta.name,
        country: meta.country || '',
        logo: meta.id ? `https://media.api-sports.io/football/leagues/${meta.id}.png` : '',
        season: null,
        seasonDisplay: null,
        featuredPriority: 30,
        source: 'ESPN_OFFICIAL_DIRECTORY'
      });
    }
  }

  const espnHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    'Accept': 'application/json'
  };
  const [coreRes, panelRes] = await Promise.allSettled([
    fetch(ESPN_CORE_LEAGUES, { headers: espnHeaders }),
    fetch(`${ESPN_BASE}/scorepanel?limit=250`, { headers: espnHeaders })
  ]);
  diag.espnCoreStatus = coreRes.status === 'fulfilled' ? coreRes.value.status : 'FETCH_ERROR';
  diag.espnPanelStatus = panelRes.status === 'fulfilled' ? panelRes.value.status : 'FETCH_ERROR';

  if (panelRes.status === 'fulfilled' && panelRes.value.ok) {
    try {
      const panelJson = await panelRes.value.json();
      for (const sc of (Array.isArray(panelJson.scores) ? panelJson.scores : [])) {
        for (const lg of (Array.isArray(sc.leagues) ? sc.leagues : [])) {
          if (!lg || !lg.slug) continue;
          const existing = compMap.get(lg.slug) || formatDynamicSlugToDisplay(lg.slug);
          compMap.set(lg.slug, {
            key: lg.slug,
            id: existing.id || null,
            slug: lg.slug,
            name: existing.featuredPriority <= 18 ? existing.name : (lg.name || existing.name),
            country: existing.country || '',
            logo: lg.logos?.[0]?.href || existing.logo || '',
            season: lg.season?.year || null,
            seasonDisplay: lg.season?.displayName || null,
            featuredPriority: existing.featuredPriority || 40,
            source: 'ESPN_OFFICIAL_DIRECTORY'
          });
        }
      }
    } catch (e) {}
  }

  if (coreRes.status === 'fulfilled' && coreRes.value.ok) {
    try {
      const coreJson = await coreRes.value.json();
      for (const item of (Array.isArray(coreJson.items) ? coreJson.items : [])) {
        const ref = item && item.$ref ? String(item.$ref) : '';
        const match = ref.match(/\/leagues\/([^?\/]+)/);
        if (!match) continue;
        const slug = match[1].trim();
        if (!slug || compMap.has(slug)) continue;
        const meta = formatDynamicSlugToDisplay(slug);
        compMap.set(slug, {
          key: slug,
          id: meta.id || null,
          slug,
          name: meta.name,
          country: meta.country,
          logo: meta.id ? `https://media.api-sports.io/football/leagues/${meta.id}.png` : '',
          season: null,
          seasonDisplay: null,
          featuredPriority: meta.featuredPriority || 100,
          source: 'ESPN_OFFICIAL_DIRECTORY'
        });
      }
    } catch (e) {}
  }

  const list = Array.from(compMap.values()).sort((a, b) => {
    if (a.featuredPriority !== b.featuredPriority) return a.featuredPriority - b.featuredPriority;
    return a.name.localeCompare(b.name);
  });

  return { competitions: list, diagnostics: diag };
}

/**
 * Resolves a league parameter (either numeric API-Sports ID or ESPN slug) to canonical config.
 */
function resolveLeagueTargetConfig(leagueParam) {
  const raw = String(leagueParam || '').trim();
  if (!raw) return VERIFIED_SECONDARY_LEAGUES[0];
  const byId = VERIFIED_SECONDARY_LEAGUES.find(l => String(l.id) === raw);
  if (byId) return byId;
  const bySlug = VERIFIED_SECONDARY_LEAGUES.find(l => l.slug.toLowerCase() === raw.toLowerCase());
  if (bySlug) return bySlug;
  for (const [slug, meta] of Object.entries(EXTRA_SLUG_META)) {
    if (String(meta.id) === raw || slug.toLowerCase() === raw.toLowerCase()) {
      return { slug, ...meta };
    }
  }
  return formatDynamicSlugToDisplay(raw.toLowerCase());
}

/**
 * Computes date window [fromDate, toDate] and optional hour cap for league-fixtures mode.
 */
function computeFixtureWindow(rangeMode, fromParam, toParam, safeTimezone) {
  const now = new Date();
  const todayInTz = formatDateInTimezone(now.toISOString(), safeTimezone) || now.toISOString().slice(0, 10);
  const mode = String(rangeMode || 'matchweek').toLowerCase().trim();

  if (mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(fromParam)) {
    return { mode, from: fromParam, to: fromParam, maxHoursAhead: null };
  }
  if (mode === 'daterange' && /^\d{4}-\d{2}-\d{2}$/.test(fromParam) && /^\d{4}-\d{2}-\d{2}$/.test(toParam)) {
    const start = fromParam <= toParam ? fromParam : toParam;
    const end = fromParam <= toParam ? toParam : fromParam;
    return { mode, from: start, to: end, maxHoursAhead: null };
  }
  if (mode === '24h') {
    return { mode, from: todayInTz, to: shiftIsoDate(todayInTz, 2), maxHoursAhead: 24 };
  }
  if (mode === '48h') {
    return { mode, from: todayInTz, to: shiftIsoDate(todayInTz, 3), maxHoursAhead: 48 };
  }
  if (mode === '7d') {
    return { mode, from: todayInTz, to: shiftIsoDate(todayInTz, 7), maxHoursAhead: null };
  }
  if (mode === 'weekend') {
    // Upcoming Friday through Monday window from todayInTz
    const [y, m, d] = todayInTz.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    let friOffset = (5 - dow + 7) % 7;
    if (dow === 6) friOffset = -1; // Saturday -> include Fri-Mon
    if (dow === 0) friOffset = -2; // Sunday -> include Fri-Mon
    const start = shiftIsoDate(todayInTz, Math.max(0, friOffset));
    const end = shiftIsoDate(todayInTz, dow === 0 ? 1 : (dow === 6 ? 2 : friOffset + 3));
    return { mode, from: start, to: end, maxHoursAhead: null };
  }
  // Default: matchweek or round -> inspect next 14 days via provider calendar
  return { mode, from: todayInTz, to: shiftIsoDate(todayInTz, 14), maxHoursAhead: null };
}

/**
 * Fetches league-specific upcoming fixtures schedule (with verified season, round, venue, logo).
 */
async function fetchLeagueFixturesSchedule({ leagueParam, rangeMode, fromParam, toParam, roundParam, seasonParam, safeTimezone, headers }) {
  const lgConfig = resolveLeagueTargetConfig(leagueParam);
  const win = computeFixtureWindow(rangeMode, fromParam, toParam, safeTimezone);
  const nowMs = Date.now();

  const diag = {
    requestedLeague: leagueParam,
    requestedRange: win.mode,
    requestedFrom: win.from,
    requestedTo: win.to,
    requestedRound: roundParam || null,
    requestedTimezone: safeTimezone,
    httpStatus: 200,
    primaryProvider: 'API-Sports v3',
    primaryStatus: 'OK',
    primaryError: null,
    activeProvider: 'API-Sports v3',
    fallbackActivated: false,
    paging: { current: 1, total: 1, pagesFetched: 1 },
    retrievedCount: 0,
    fetchedAt: new Date().toISOString()
  };

  let fixtures = [];
  let competitionMeta = {
    id: lgConfig.id || lgConfig.slug,
    slug: lgConfig.slug,
    name: lgConfig.name,
    country: lgConfig.country,
    logo: lgConfig.id ? `https://media.api-sports.io/football/leagues/${lgConfig.id}.png` : '',
    season: seasonParam ? Number(seasonParam) : null,
    seasonDisplay: null,
    availableRounds: [],
    calendarDates: []
  };

  // 1. Primary API-Sports v3 query (when numeric league ID is available)
  let primarySucceeded = false;
  if (lgConfig.id && /^\d+$/.test(String(lgConfig.id))) {
    const seasonYear = seasonParam && /^\d{4}$/.test(seasonParam)
      ? seasonParam
      : String(new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1);

    let apiUrl = `${API_HOST}/fixtures?league=${encodeURIComponent(lgConfig.id)}&season=${encodeURIComponent(seasonYear)}&timezone=${encodeURIComponent(safeTimezone)}`;
    if (roundParam) {
      apiUrl += `&round=${encodeURIComponent(roundParam)}`;
    } else {
      apiUrl += `&from=${encodeURIComponent(win.from)}&to=${encodeURIComponent(win.to)}`;
    }

    const [primaryFx, roundsRes] = await Promise.allSettled([
      fetchApiSportsPaginated(apiUrl, headers),
      fetch(`${API_HOST}/fixtures/rounds?league=${encodeURIComponent(lgConfig.id)}&season=${encodeURIComponent(seasonYear)}`, { headers })
    ]);

    if (primaryFx.status === 'fulfilled' && primaryFx.value.ok) {
      primarySucceeded = true;
      fixtures = primaryFx.value.response.map(fx => {
        if (!fx || !fx.league) return fx;
        const parsed = parseStructuredRoundMetadata(fx.league.round, null);
        return {
          ...fx,
          league: {
            ...fx.league,
            slug: fx.league.slug || lgConfig.slug || null,
            seasonDisplay: fx.league.seasonDisplay || `${seasonYear}-${String(Number(seasonYear) + 1).slice(-2)}`,
            stage: fx.league.stage || parsed.stage,
            matchday: fx.league.matchday || parsed.matchday
          }
        };
      });
      diag.httpStatus = primaryFx.value.httpStatus;
      diag.paging = primaryFx.value.paging;
      competitionMeta.season = Number(seasonYear);
      competitionMeta.seasonDisplay = `${seasonYear}-${String(Number(seasonYear) + 1).slice(-2)}`;
      competitionMeta.stage = fixtures.find(f => f.league?.stage)?.league?.stage || null;
      competitionMeta.matchday = fixtures.find(f => f.league?.matchday)?.league?.matchday || null;

      if (roundsRes.status === 'fulfilled' && roundsRes.value.ok) {
        try {
          const rJson = await roundsRes.value.json();
          if (!extractApiSportsErrors(rJson.errors) && Array.isArray(rJson.response)) {
            competitionMeta.availableRounds = rJson.response;
          }
        } catch (e) {}
      }
    } else {
      diag.primaryStatus = 'ERROR';
      diag.primaryError = (primaryFx.status === 'fulfilled' && primaryFx.value.errorMessage)
        ? primaryFx.value.errorMessage
        : 'API-Sports v3 request failed';
    }
  } else {
    diag.primaryStatus = 'SKIPPED_DYNAMIC_SLUG';
  }

  // 2. Verified Secondary Fallback: ESPN Single-League Scoreboard + Official Calendar Discovery
  if (!primarySucceeded) {
    diag.fallbackActivated = true;
    diag.activeProvider = 'ESPN Official Soccer Scoreboard (Verified Fallback)';

    const baseRes = await fetch(`${ESPN_BASE}/${encodeURIComponent(lgConfig.slug)}/scoreboard`, {
      headers: { 'User-Agent': 'DeepPredictBet/1.0', 'Accept': 'application/json' }
    });

    if (baseRes.ok) {
      const baseJson = await baseRes.json();
      const lgMeta = Array.isArray(baseJson.leagues) ? baseJson.leagues[0] : {};
      competitionMeta.name = lgConfig.featuredPriority <= 18 ? lgConfig.name : (lgMeta.name || lgConfig.name);
      competitionMeta.logo = lgMeta.logos?.[0]?.href || competitionMeta.logo;
      competitionMeta.season = lgMeta.season?.year || competitionMeta.season;
      competitionMeta.seasonDisplay = lgMeta.season?.displayName || competitionMeta.seasonDisplay;

      const rawCalendar = Array.isArray(lgMeta.calendar) ? lgMeta.calendar : [];
      const calendarDays = Array.from(new Set(
        rawCalendar.map(d => (typeof d === 'string' ? d.slice(0, 10) : '')).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
      )).sort();
      competitionMeta.calendarDates = calendarDays;

      // Capture structured tournament stages from list-based UEFA calendars (League Phase, Knockouts, etc.)
      const listStages = [];
      for (const calItem of rawCalendar) {
        if (calItem && typeof calItem === 'object' && Array.isArray(calItem.entries)) {
          for (const entry of calItem.entries) {
            if (entry && entry.label) listStages.push(String(entry.label).trim());
          }
        }
      }
      competitionMeta.availableStages = Array.from(new Set(listStages));
      competitionMeta.stage = lgMeta.season?.type?.name || null;

      // Determine exact single dates to fetch from calendar (bounded <= 10 subrequests!)
      let datesToFetch = [];
      if (win.mode === 'matchweek' && calendarDays.length > 0) {
        // Capture full upcoming matchweek (up to 7 days ahead so Monday->Sunday/Monday matchweeks never cut off mid-weekend)
        const upcomingCal = calendarDays.filter(d => d >= win.from);
        if (upcomingCal.length > 0) {
          const anchor = upcomingCal[0];
          const clusterEnd = shiftIsoDate(anchor, 7);
          datesToFetch = upcomingCal.filter(d => d <= clusterEnd).slice(0, 8);
          win.from = datesToFetch[0];
          win.to = datesToFetch[datesToFetch.length - 1];
        }
      } else if (win.mode === 'matchweek' && calendarDays.length === 0 && Array.isArray(baseJson.events) && baseJson.events.length > 0) {
        // For list-calendar UEFA tournaments (UEL/UECL/UCL), baseJson.events already holds the active matchday slate!
        const baseEventDates = Array.from(new Set(
          baseJson.events.map(ev => formatDateInTimezone(ev.date, safeTimezone)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
        )).sort();
        if (baseEventDates.length > 0) {
          win.from = baseEventDates[0];
          win.to = baseEventDates[baseEventDates.length - 1];
          datesToFetch = baseEventDates.slice(0, 6);
        }
      } else if (calendarDays.length > 0) {
        // Include ±1 day around [win.from, win.to] for timezone boundary accuracy
        const padStart = shiftIsoDate(win.from, -1);
        const padEnd = shiftIsoDate(win.to, 1);
        datesToFetch = calendarDays.filter(d => d >= padStart && d <= padEnd).slice(0, 10);
      }

      // Fallback if calendar array is empty (e.g. cup or tournament)
      if (datesToFetch.length === 0) {
        let cur = win.from;
        for (let i = 0; i < 8 && cur <= win.to; i++) {
          datesToFetch.push(cur);
          cur = shiftIsoDate(cur, 1);
        }
      }

      const dedup = new Map();
      // Also parse events already present on base scoreboard response
      for (const ev of (Array.isArray(baseJson.events) ? baseJson.events : [])) {
        const fx = convertEspnEventToCanonicalFixture(ev, { ...lgConfig, name: competitionMeta.name }, lgMeta);
        if (fx) dedup.set(String(fx.fixture.id), fx);
      }

      const dateResults = await Promise.allSettled(datesToFetch.map(async (isoD) => {
        const ymd = isoD.replace(/-/g, '');
        const r = await fetch(`${ESPN_BASE}/${encodeURIComponent(lgConfig.slug)}/scoreboard?dates=${ymd}`, {
          headers: { 'User-Agent': 'DeepPredictBet/1.0', 'Accept': 'application/json' }
        });
        if (!r.ok) return [];
        const j = await r.json();
        const m = Array.isArray(j.leagues) ? j.leagues[0] : lgMeta;
        return (Array.isArray(j.events) ? j.events : [])
          .map(ev => convertEspnEventToCanonicalFixture(ev, { ...lgConfig, name: competitionMeta.name }, m))
          .filter(Boolean);
      }));

      for (const dr of dateResults) {
        if (dr.status === 'fulfilled') {
          for (const fx of dr.value) {
            dedup.set(String(fx.fixture.id), fx);
          }
        }
      }

      // Apply strict timezone date range + optional 24h/48h horizon filtering
      const allFetched = Array.from(dedup.values());
      const roundsSet = new Set();
      for (const fx of allFetched) {
        if (fx.league?.round) roundsSet.add(fx.league.round);
      }
      competitionMeta.availableRounds = Array.from(roundsSet);

      fixtures = allFetched.filter(fx => {
        const fxDateTz = formatDateInTimezone(fx.fixture?.date, safeTimezone);
        if (!fxDateTz) return false;
        if (roundParam && fx.league?.round !== roundParam) return false;
        if (win.maxHoursAhead) {
          const koMs = Date.parse(fx.fixture?.date || '');
          if (!Number.isFinite(koMs)) return false;
          const diffHrs = (koMs - nowMs) / 3600000;
          return diffHrs >= -1 && diffHrs <= win.maxHoursAhead;
        }
        return fxDateTz >= win.from && fxDateTz <= win.to;
      });

      fixtures.sort((a, b) => String(a.fixture?.date || '').localeCompare(String(b.fixture?.date || '')));
    } else {
      diag.httpStatus = baseRes.status;
    }
  } else if (win.maxHoursAhead) {
    // Also apply exact 24h / 48h horizon filter for primary API-Sports results
    fixtures = fixtures.filter(fx => {
      const koMs = Date.parse(fx.fixture?.date || '');
      if (!Number.isFinite(koMs)) return false;
      const diffHrs = (koMs - nowMs) / 3600000;
      return diffHrs >= -1 && diffHrs <= win.maxHoursAhead;
    });
  }

  diag.retrievedCount = fixtures.length;
  diag.fetchedAt = new Date().toISOString();

  return {
    success: primarySucceeded || diag.httpStatus < 400,
    mode: 'league-fixtures',
    competition: competitionMeta,
    window: { rangeMode: win.mode, from: win.from, to: win.to, timezone: safeTimezone },
    fetchedAt: diag.fetchedAt,
    count: fixtures.length,
    diagnostics: diag,
    response: fixtures
  };
}

/**
 * Fetches verified completed results for ANY single competition (by API-Sports ID or ESPN slug),
 * supporting either an explicit date (YYYY-MM-DD) or automatic latest-completed matchweek lookup.
 */
async function fetchLeagueCompletedResults({ leagueParam, dateParam, roundParam, seasonParam, safeTimezone, headers }) {
  const lgConfig = resolveLeagueTargetConfig(leagueParam);
  const todayInTz = formatDateInTimezone(new Date().toISOString(), safeTimezone) || new Date().toISOString().slice(0, 10);
  const hasExplicitDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam);

  const diag = {
    requestedLeague: leagueParam,
    resolvedSlug: lgConfig.slug,
    resolvedId: lgConfig.id || null,
    requestedDate: hasExplicitDate ? dateParam : 'LATEST_COMPLETED',
    requestedTimezone: safeTimezone,
    httpStatus: 200,
    primaryProvider: 'API-Sports v3',
    primaryStatus: 'OK',
    primaryError: null,
    activeProvider: 'API-Sports v3',
    fallbackActivated: false,
    retrievedCount: 0,
    fetchedAt: new Date().toISOString()
  };

  let competitionMeta = {
    id: lgConfig.id || lgConfig.slug,
    slug: lgConfig.slug,
    name: lgConfig.name,
    country: lgConfig.country,
    logo: lgConfig.id ? `https://media.api-sports.io/football/leagues/${lgConfig.id}.png` : '',
    season: seasonParam ? Number(seasonParam) : null,
    seasonDisplay: null,
    stage: null,
    availableRounds: []
  };

  let fixtures = [];
  let primarySucceeded = false;

  if (lgConfig.id && /^\d+$/.test(String(lgConfig.id))) {
    const seasonYear = seasonParam && /^\d{4}$/.test(seasonParam)
      ? seasonParam
      : String(new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1);

    let apiUrl = `${API_HOST}/fixtures?league=${encodeURIComponent(lgConfig.id)}&season=${encodeURIComponent(seasonYear)}&timezone=${encodeURIComponent(safeTimezone)}`;
    if (hasExplicitDate) {
      apiUrl += `&date=${encodeURIComponent(dateParam)}`;
    } else if (roundParam) {
      apiUrl += `&round=${encodeURIComponent(roundParam)}`;
    } else {
      apiUrl += `&status=FT-AET-PEN&last=20`;
    }

    const primaryFx = await fetchApiSportsPaginated(apiUrl, headers);
    if (primaryFx.ok) {
      primarySucceeded = true;
      fixtures = primaryFx.response.map(fx => {
        if (!fx || !fx.league) return fx;
        const parsed = parseStructuredRoundMetadata(fx.league.round, null);
        return {
          ...fx,
          league: {
            ...fx.league,
            slug: fx.league.slug || lgConfig.slug || null,
            seasonDisplay: fx.league.seasonDisplay || `${seasonYear}-${String(Number(seasonYear) + 1).slice(-2)}`,
            stage: fx.league.stage || parsed.stage,
            matchday: fx.league.matchday || parsed.matchday
          }
        };
      });
      competitionMeta.season = Number(seasonYear);
      competitionMeta.seasonDisplay = `${seasonYear}-${String(Number(seasonYear) + 1).slice(-2)}`;
    } else {
      diag.primaryStatus = 'ERROR';
      diag.primaryError = primaryFx.errorMessage || 'API-Sports v3 request failed';
    }
  } else {
    diag.primaryStatus = 'SKIPPED_DYNAMIC_SLUG';
  }

  if (!primarySucceeded) {
    diag.fallbackActivated = true;
    diag.activeProvider = 'ESPN Official Soccer Scoreboard (Verified Fallback)';
    const baseRes = await fetch(`${ESPN_BASE}/${encodeURIComponent(lgConfig.slug)}/scoreboard`, {
      headers: { 'User-Agent': 'DeepPredictBet/1.0', 'Accept': 'application/json' }
    });

    if (baseRes.ok) {
      const baseJson = await baseRes.json();
      const lgMeta = Array.isArray(baseJson.leagues) ? baseJson.leagues[0] : {};
      competitionMeta.name = lgConfig.featuredPriority <= 18 ? lgConfig.name : (lgMeta.name || lgConfig.name);
      competitionMeta.logo = lgMeta.logos?.[0]?.href || competitionMeta.logo;
      competitionMeta.season = lgMeta.season?.year || competitionMeta.season;
      competitionMeta.seasonDisplay = lgMeta.season?.displayName || competitionMeta.seasonDisplay;
      competitionMeta.stage = lgMeta.season?.type?.name || null;

      const rawCalendar = Array.isArray(lgMeta.calendar) ? lgMeta.calendar : [];
      const calendarDays = Array.from(new Set(
        rawCalendar.map(d => (typeof d === 'string' ? d.slice(0, 10) : '')).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
      )).sort();

      let datesToFetch = [];
      if (hasExplicitDate) {
        datesToFetch = buildEspnQueryDates(dateParam, safeTimezone).map(ymd => `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`);
      } else if (calendarDays.length > 0) {
        // Grab the last 5 past match dates from official calendar to retrieve the most recent completed matchweek
        const pastDays = calendarDays.filter(d => d <= todayInTz);
        datesToFetch = pastDays.slice(-5);
      } else {
        // For list-calendar cups/UEFA tournaments, probe recent consecutive 7 days plus any calendar entry start/end dates
        const extraDates = new Set();
        for (let offset = 0; offset <= 7; offset++) {
          extraDates.add(shiftIsoDate(todayInTz, -offset));
        }
        for (const entry of rawCalendar) {
          if (entry && typeof entry === 'object' && typeof entry.startDate === 'string' && entry.startDate.slice(0, 10) <= todayInTz) {
            extraDates.add(entry.startDate.slice(0, 10));
          }
        }
        datesToFetch = Array.from(extraDates).sort().slice(-8);
      }

      const dedup = new Map();
      // Include completed events already present on the base scoreboard response
      for (const ev of (Array.isArray(baseJson.events) ? baseJson.events : [])) {
        const fx = convertEspnEventToCanonicalFixture(ev, { ...lgConfig, name: competitionMeta.name }, lgMeta);
        if (fx) dedup.set(String(fx.fixture.id), fx);
      }
      const dateResults = await Promise.allSettled(datesToFetch.map(async (isoD) => {
        const ymd = isoD.replace(/-/g, '');
        const r = await fetch(`${ESPN_BASE}/${encodeURIComponent(lgConfig.slug)}/scoreboard?dates=${ymd}`, {
          headers: { 'User-Agent': 'DeepPredictBet/1.0', 'Accept': 'application/json' }
        });
        if (!r.ok) return [];
        const j = await r.json();
        const m = Array.isArray(j.leagues) ? j.leagues[0] : lgMeta;
        return (Array.isArray(j.events) ? j.events : [])
          .map(ev => convertEspnEventToCanonicalFixture(ev, { ...lgConfig, name: competitionMeta.name }, m))
          .filter(Boolean);
      }));

      for (const dr of dateResults) {
        if (dr.status === 'fulfilled') {
          for (const fx of dr.value) dedup.set(String(fx.fixture.id), fx);
        }
      }

      const COMPLETED = new Set(['FT', 'AET', 'PEN']);
      const allCompleted = Array.from(dedup.values()).filter(fx => {
        const st = String(fx.fixture?.status?.short || '').toUpperCase();
        if (!COMPLETED.has(st)) return false;
        if (hasExplicitDate) {
          return formatDateInTimezone(fx.fixture?.date, safeTimezone) === dateParam;
        }
        return true;
      });
      allCompleted.sort((a, b) => String(b.fixture?.date || '').localeCompare(String(a.fixture?.date || '')));
      fixtures = allCompleted;
    } else {
      diag.httpStatus = baseRes.status;
    }
  }

  diag.retrievedCount = fixtures.length;
  diag.fetchedAt = new Date().toISOString();

  return {
    success: primarySucceeded || diag.httpStatus < 400,
    mode: 'league-results',
    competition: competitionMeta,
    date: hasExplicitDate ? dateParam : (fixtures[0]?.fixture?.date ? formatDateInTimezone(fixtures[0].fixture.date, safeTimezone) : todayInTz),
    timezone: safeTimezone,
    fetchedAt: diag.fetchedAt,
    count: fixtures.length,
    diagnostics: diag,
    response: fixtures
  };
}

export async function onRequest(context) {
  const cache = caches.default;
  const url = new URL(context.request.url);
  const modeParam = (url.searchParams.get('mode') || '').toLowerCase().trim();
  const live = url.searchParams.get('live');
  const fixtureId = url.searchParams.get('id') || url.searchParams.get('fixture');
  const dateParam = (url.searchParams.get('date') || '').trim();
  const fromParam = (url.searchParams.get('from') || '').trim();
  const toParam = (url.searchParams.get('to') || '').trim();
  const rangeParam = (url.searchParams.get('range') || '').trim();
  const roundParam = (url.searchParams.get('round') || '').trim();
  const seasonParam = (url.searchParams.get('season') || '').trim();
  const timezoneParam = (url.searchParams.get('timezone') || 'UTC').trim();
  const safeTimezone = /^[A-Za-z0-9_\/+\-]+$/.test(timezoneParam) ? timezoneParam : 'UTC';
  const isValidDateParam = /^\d{4}-\d{2}-\d{2}$/.test(dateParam);
  const noCache = url.searchParams.get('refresh') === '1' || url.searchParams.get('nocache') === '1';
  const country = (url.searchParams.get('country') || '').toLowerCase().trim();
  const league = url.searchParams.get('league') || (modeParam || live || fixtureId || isValidDateParam ? '' : (!country || country === 'england' ? '39' : ''));
  const next = url.searchParams.get('next') || '15';

  const cacheKey = new Request(url.toString());
  if (!noCache) {
    const cachedResponse = await cache.match(cacheKey);
    if (cachedResponse) {
      return cachedResponse;
    }
  }

  const activeApiKey = (context.env && (context.env.FOOTBALL_API_KEY || context.env.API_FOOTBALL_KEY)) || FALLBACK_API_KEY;

  const headers = {
    'x-apisports-key': activeApiKey,
    'User-Agent': 'DeepPredictBet/1.0',
    'Accept': 'application/json'
  };

  // NEW MODE A: Dynamic Competitions Catalog (?mode=competitions)
  if (modeParam === 'competitions') {
    try {
      const { competitions, diagnostics: compDiag } = await fetchDynamicCompetitionsList(headers);
      const payload = {
        success: competitions.length > 0,
        mode: 'competitions',
        count: competitions.length,
        fetchedAt: new Date().toISOString(),
        diagnostics: compDiag,
        competitions
      };
      const response = new Response(JSON.stringify(payload), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': competitions.length > 0 ? 'public, max-age=3600, s-maxage=3600' : 'no-cache',
          'Access-Control-Allow-Origin': '*'
        }
      });
      if (competitions.length > 0 && !noCache) {
        context.waitUntil(cache.put(cacheKey, response.clone()));
      }
      return response;
    } catch (err) {
      return new Response(JSON.stringify({ success: false, error: err.message, competitions: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  }

  // NEW MODE C: League-Specific Completed Full-Time Results (?mode=league-results)
  if (modeParam === 'league-results') {
    try {
      const resultsPayload = await fetchLeagueCompletedResults({
        leagueParam: league || 'ita.1',
        dateParam: isValidDateParam ? dateParam : '',
        roundParam,
        seasonParam,
        safeTimezone,
        headers
      });
      const response = new Response(JSON.stringify(resultsPayload), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': resultsPayload.count > 0 ? 'public, max-age=180, s-maxage=180' : 'no-cache',
          'Access-Control-Allow-Origin': '*'
        }
      });
      if (resultsPayload.count > 0 && !noCache) {
        context.waitUntil(cache.put(cacheKey, response.clone()));
      }
      return response;
    } catch (err) {
      return new Response(JSON.stringify({ success: false, mode: 'league-results', error: err.message, response: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  }

  // NEW MODE B: League-Specific Upcoming Fixtures & Matchday Schedule (?mode=league-fixtures)
  if (modeParam === 'league-fixtures') {
    try {
      const schedulePayload = await fetchLeagueFixturesSchedule({
        leagueParam: league || 'ita.1',
        rangeMode: rangeParam || (fromParam && toParam ? 'daterange' : (fromParam ? 'date' : 'matchweek')),
        fromParam,
        toParam,
        roundParam,
        seasonParam,
        safeTimezone,
        headers
      });
      const response = new Response(JSON.stringify(schedulePayload), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': schedulePayload.success && schedulePayload.count > 0
            ? 'public, max-age=180, s-maxage=180'
            : 'no-cache, no-store, must-revalidate',
          'Access-Control-Allow-Origin': '*'
        }
      });
      if (schedulePayload.success && schedulePayload.count > 0 && !noCache) {
        context.waitUntil(cache.put(cacheKey, response.clone()));
      }
      return response;
    } catch (err) {
      return new Response(JSON.stringify({ success: false, mode: 'league-fixtures', error: err.message, response: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }
  }

  const diagnostics = {
    requestedDate: isValidDateParam ? dateParam : null,
    requestedTimezone: safeTimezone,
    httpStatus: 200,
    primaryProvider: 'API-Sports v3',
    primaryStatus: 'OK',
    primaryError: null,
    activeProvider: 'API-Sports v3',
    fallbackActivated: false,
    paging: { current: 1, total: 1, pagesFetched: 1 },
    retrievedCount: 0,
    fetchedAt: new Date().toISOString()
  };

  try {
    let fixtures = [];

    if (fixtureId) {
      const primary = await fetchApiSportsPaginated(`${API_HOST}/fixtures?id=${encodeURIComponent(fixtureId)}`, headers);
      diagnostics.httpStatus = primary.httpStatus;
      diagnostics.paging = primary.paging;
      if (primary.ok) {
        fixtures = primary.response;
      } else {
        diagnostics.primaryStatus = 'ERROR';
        diagnostics.primaryError = primary.errorMessage;
      }
    } else if (live === 'all' || live === 'true') {
      const primary = await fetchApiSportsPaginated(`${API_HOST}/fixtures?live=all`, headers);
      diagnostics.httpStatus = primary.httpStatus;
      diagnostics.paging = primary.paging;
      if (primary.ok) {
        fixtures = primary.response;
      } else {
        diagnostics.primaryStatus = 'ERROR';
        diagnostics.primaryError = primary.errorMessage;
        // Fallback to verified live fixtures across major competitions
        const todayIso = new Date().toISOString().slice(0, 10);
        const fb = await fetchEspnFixturesForDate(todayIso, 'UTC', league);
        const liveOnly = fb.fixtures.filter(f => ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(f.fixture?.status?.short));
        fixtures = liveOnly;
        diagnostics.fallbackActivated = true;
        diagnostics.activeProvider = 'ESPN Official Soccer Scoreboard (Verified Fallback)';
      }
    } else if (isValidDateParam) {
      let apiUrl = `${API_HOST}/fixtures?date=${encodeURIComponent(dateParam)}`;
      if (league) {
        apiUrl += `&league=${encodeURIComponent(league)}`;
      }
      if (safeTimezone && safeTimezone !== 'local') {
        apiUrl += `&timezone=${encodeURIComponent(safeTimezone)}`;
      }

      const primary = await fetchApiSportsPaginated(apiUrl, headers);
      diagnostics.httpStatus = primary.httpStatus;
      diagnostics.paging = primary.paging;

      if (primary.ok) {
        fixtures = primary.response;
      } else {
        diagnostics.primaryStatus = 'ERROR';
        diagnostics.primaryError = primary.errorMessage;
        // Engage verified multi-competition secondary feed ONLY when primary API reports an error
        const fb = await fetchEspnFixturesForDate(dateParam, safeTimezone, league);
        fixtures = fb.fixtures;
        diagnostics.fallbackActivated = true;
        diagnostics.activeProvider = 'ESPN Official Soccer Scoreboard (Verified Fallback)';
        diagnostics.secondaryLeaguesQueried = fb.leaguesQueried;
        diagnostics.secondaryLeaguesSucceeded = fb.leaguesSucceeded;
      }
    } else if (league) {
      const [resNext, resLast] = await Promise.allSettled([
        fetchApiSportsPaginated(`${API_HOST}/fixtures?league=${encodeURIComponent(league)}&next=${encodeURIComponent(next)}`, headers),
        fetchApiSportsPaginated(`${API_HOST}/fixtures?league=${encodeURIComponent(league)}&last=15`, headers)
      ]);

      let upcomingFixtures = [];
      let pastFixtures = [];
      let anyPrimaryOk = false;
      const errMsgs = [];

      if (resNext.status === 'fulfilled') {
        if (resNext.value.ok) {
          anyPrimaryOk = true;
          upcomingFixtures = resNext.value.response;
        } else if (resNext.value.errorMessage) {
          errMsgs.push(resNext.value.errorMessage);
        }
      }
      if (resLast.status === 'fulfilled') {
        if (resLast.value.ok) {
          anyPrimaryOk = true;
          pastFixtures = resLast.value.response;
        } else if (resLast.value.errorMessage) {
          errMsgs.push(resLast.value.errorMessage);
        }
      }

      if (anyPrimaryOk) {
        fixtures = [...upcomingFixtures, ...pastFixtures];
      } else {
        diagnostics.primaryStatus = 'ERROR';
        diagnostics.primaryError = errMsgs[0] || 'Primary API-Sports v3 request failed';
        fixtures = await fetchEspnFixturesForLeague(league);
        diagnostics.fallbackActivated = true;
        diagnostics.activeProvider = 'ESPN Official Soccer Scoreboard (Verified Fallback)';
      }
    }

    diagnostics.retrievedCount = fixtures.length;
    diagnostics.fetchedAt = new Date().toISOString();

    const apiSucceeded = diagnostics.primaryStatus === 'OK' || (diagnostics.fallbackActivated && (diagnostics.secondaryLeaguesSucceeded === undefined || diagnostics.secondaryLeaguesSucceeded > 0));

    const payload = {
      success: apiSucceeded,
      league: league || 'all',
      date: isValidDateParam ? dateParam : undefined,
      timezone: safeTimezone,
      live: !!live,
      fetchedAt: diagnostics.fetchedAt,
      count: fixtures.length,
      error: !apiSucceeded ? (diagnostics.primaryError || 'Unable to retrieve fixtures from data provider.') : undefined,
      diagnostics,
      response: fixtures
    };

    const todayIso = new Date().toISOString().slice(0, 10);
    const isLiveFixture = (live === 'all' || live === 'true') || fixtures.some(f => ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(f.fixture?.status?.short));
    const isHistoricalDate = isValidDateParam && dateParam < todayIso;
    const ttl = isLiveFixture ? 30 : (isValidDateParam && !isHistoricalDate ? 60 : (isHistoricalDate ? 600 : 300));

    const response = new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': apiSucceeded && fixtures.length > 0
          ? `public, max-age=${ttl}, s-maxage=${ttl}`
          : 'no-cache, no-store, must-revalidate',
        'Access-Control-Allow-Origin': '*'
      }
    });

    // Never cache empty or errored responses (prevents empty-state lockouts)
    if (apiSucceeded && fixtures.length > 0 && !noCache) {
      context.waitUntil(cache.put(cacheKey, response.clone()));
    }

    return response;
  } catch (err) {
    diagnostics.primaryStatus = 'ERROR';
    diagnostics.primaryError = err.message;
    diagnostics.httpStatus = 502;
    return new Response(JSON.stringify({
      success: false,
      error: err.message,
      diagnostics,
      response: []
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
}
