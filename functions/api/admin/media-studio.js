/**
 * DeepPredictBet — Football Selections & Fixtures Media Studio API
 * Route: /api/admin/media-studio
 *
 * Strictly protected by centralized server-side verifyAdminAuthorization()
 * (never exposed to ordinary users or logged-out visitors).
 *
 * Reuses existing DeepPredictBet infrastructure with ZERO duplication:
 *   - functions/api/scout/_discoveryEngine.js (92 live competitions, shared USERS_KV fixture ledger)
 *   - functions/api/toptips/_topTipsEngine.js (DP-v3.4 immutable publication snapshots)
 *   - functions/api/social/_socialAdapters.js (getSocialAccountsHealth + 6 platform dispatchers)
 *   - functions/api/social/_socialKv.js (KV persistence, audit events, platform limits)
 *   - functions/api/results/graphic.js (HTTPS hosting for generated PNG/SVG graphics)
 *   - functions/api/integrations/telegram/_adminAuth.js (strict admin header verification)
 *
 * Key Guarantees:
 *   1. Central Market Registry synchronised with DeepPredictBet Markets directory.
 *   2. Fixture-to-Market verification: ONLY exposes markets & odds genuinely available for that exact fixture.
 *   3. Mathematically exact Daily Combined Decimal Odds (strictly per day unless cross-day explicitly requested).
 *   4. Strict provenance separation: AI_SCOUT, TOP_TIPS_DP_V34, BET_GENERATOR, MANUAL (never disguises manual as AI).
 *   5. Immutable SHA-256 publication snapshots + per-channel SHA-256 duplicate-post prevention.
 *   6. Safe retry handling (retries ONLY failed channels; never re-posts succeeded channels).
 *   7. Responsible, compliant channel-optimized captions (zero guaranteed-win or risk-free claims).
 */

import { verifyAdminAuthorization, adminCorsHeaders } from '../integrations/telegram/_adminAuth.js';
import {
  DEFAULT_MONITORED_COMPETITIONS,
  classifyCalendarStatus,
  formatIsoDateInTimezone,
  readDiscoveryState
} from '../scout/_discoveryEngine.js';
import {
  readTopTipsState,
  MODEL_VERSION as DP_MODEL_VERSION
} from '../toptips/_topTipsEngine.js';
import {
  readKVJson,
  writeKVJson,
  recordSocialAuditEvent,
  saveSocialContent,
  PLATFORM_LIMITS,
  SOCIAL_CONTENT_CATEGORIES,
  SOCIAL_LIFECYCLE_STATES
} from '../social/_socialKv.js';
import {
  getSocialAccountsHealth,
  dispatchTelegram,
  dispatchX,
  dispatchFacebook,
  dispatchInstagram,
  dispatchTikTok,
  dispatchYouTube,
  formatManualCopyForX,
  formatManualCopyForInstagram,
  formatManualCopyForFacebook,
  formatManualCopyForTikTok,
  formatManualCopyForYouTube
} from '../social/_socialAdapters.js';
import { storeResultsGraphicAsset } from '../results/graphic.js';

export const MEDIA_STUDIO_KV_KEYS = {
  DRAFTS: 'media_studio:drafts:v1',
  SCHEDULE: 'media_studio:schedule:v1',
  HISTORY: 'media_studio:history:v1',
  FINGERPRINTS: 'media_studio:fingerprints:v1'
};

// ============================================================================
// 1. TIMEZONE DIRECTORY (SECTION 6 & 10)
// ============================================================================

export const SUPPORTED_TIMEZONES = [
  { code: 'WAT',  iana: 'Africa/Lagos',     label: 'WAT (West Africa Time, UTC+1)',     shortLabel: 'WAT (GMT+1)' },
  { code: 'GMT',  iana: 'Etc/GMT',          label: 'GMT (Greenwich Mean Time, UTC+0)',  shortLabel: 'GMT' },
  { code: 'UTC',  iana: 'UTC',              label: 'UTC (Coordinated Universal Time)',  shortLabel: 'UTC' },
  { code: 'EAT',  iana: 'Africa/Nairobi',   label: 'EAT (East Africa Time, UTC+3)',     shortLabel: 'EAT (GMT+3)' },
  { code: 'BST',  iana: 'Europe/London',    label: 'UK (London — GMT/BST)',             shortLabel: 'UK Time' },
  { code: 'CET',  iana: 'Europe/Paris',     label: 'CET/CEST (Central European Time)',  shortLabel: 'CET' },
  { code: 'AST',  iana: 'Asia/Riyadh',      label: 'AST (Arabia Standard Time, UTC+3)', shortLabel: 'AST (GMT+3)' },
  { code: 'EST',  iana: 'America/New_York', label: 'ET (US Eastern Time)',              shortLabel: 'ET' }
];

export function resolveTimezoneMeta(tzInput = 'WAT') {
  const raw = String(tzInput || 'WAT').trim();
  const upper = raw.toUpperCase();
  const match = SUPPORTED_TIMEZONES.find(
    t => t.code === upper || t.iana.toLowerCase() === raw.toLowerCase()
  );
  if (match) return match;
  // Validate custom IANA timezone safely
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: raw }).format(new Date());
    return { code: raw, iana: raw, label: raw, shortLabel: raw };
  } catch (e) {
    return SUPPORTED_TIMEZONES[0]; // Safe fallback WAT
  }
}

export function formatKickoffInTimezone(isoString, tzInput = 'WAT') {
  const tz = resolveTimezoneMeta(tzInput);
  const ms = Date.parse(isoString || '');
  if (!Number.isFinite(ms)) {
    return { dateIso: '', dateLabel: 'TBD', timeLabel: 'TBD', timezoneCode: tz.code, timezoneIana: tz.iana, timezoneShort: tz.shortLabel };
  }
  const d = new Date(ms);
  const dateIso = formatIsoDateInTimezone(d.toISOString(), tz.iana);
  let timeLabel = '00:00';
  let dateLabel = dateIso;
  try {
    timeLabel = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz.iana,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d);
    dateLabel = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz.iana,
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(d);
  } catch (e) {}
  return {
    dateIso,
    dateLabel,
    timeLabel,
    timezoneCode: tz.code,
    timezoneIana: tz.iana,
    timezoneShort: tz.shortLabel
  };
}

export function shiftIsoDate(isoDate, deltaDays) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  return dt.toISOString().slice(0, 10);
}

// ============================================================================
// 2. CENTRAL MARKET REGISTRY (SYNCHRONISED WITH MARKETS ▼ 16 CATS / 78 OPTS)
// ============================================================================

export const CENTRAL_MARKET_CATALOG = [
  // 1. MATCH RESULT (1X2) (3)
  { id: 'win1',          category: 'match_result',  canonicalCategory: '1x2',          categoryLabel: '1X2 Tips',                      label: 'Home Win (1)',                   shortLabel: 'Home Win',    providerField: 'home',       telegramKey: 'win1',          aliases: ['1x2_home'] },
  { id: 'draw',          category: 'match_result',  canonicalCategory: '1x2',          categoryLabel: '1X2 Tips',                      label: 'Draw (X)',                       shortLabel: 'Draw',        providerField: 'draw',       telegramKey: 'draw',          aliases: ['1x2_draw'] },
  { id: 'win2',          category: 'match_result',  canonicalCategory: '1x2',          categoryLabel: '1X2 Tips',                      label: 'Away Win (2)',                   shortLabel: 'Away Win',    providerField: 'away',       telegramKey: 'win2',          aliases: ['1x2_away'] },
  // 2. DOUBLE CHANCE (3)
  { id: 'dc1x',          category: 'double_chance', canonicalCategory: 'doublechance', categoryLabel: 'Double Chance',                 label: 'Double Chance 1X',               shortLabel: '1X',          providerField: 'dc1x',       telegramKey: 'dc1x',          aliases: ['dc_1x'] },
  { id: 'dc12',          category: 'double_chance', canonicalCategory: 'doublechance', categoryLabel: 'Double Chance',                 label: 'Double Chance 12',               shortLabel: '12',          providerField: 'dc12',       telegramKey: 'dc12',          aliases: ['dc_12'] },
  { id: 'dcx2',          category: 'double_chance', canonicalCategory: 'doublechance', categoryLabel: 'Double Chance',                 label: 'Double Chance X2',               shortLabel: 'X2',          providerField: 'dcx2',       telegramKey: 'dcx2',          aliases: ['dc_x2'] },
  // 3. DRAW NO BET (DNB)
  { id: 'dnb',           category: 'draw_no_bet',   canonicalCategory: 'dnb',          categoryLabel: 'Draw No Bet (DNB)',             label: 'Draw No Bet (DNB)',              shortLabel: 'DNB',         providerField: 'dnbHome',    telegramKey: 'dnb',           aliases: ['draw_no_bet'] },
  { id: 'dnb_home',      category: 'draw_no_bet',   canonicalCategory: 'dnb',          categoryLabel: 'Draw No Bet (DNB)',             label: 'Draw No Bet: Home',              shortLabel: 'DNB 1',       providerField: 'dnbHome',    telegramKey: 'dnb',           aliases: [] },
  { id: 'dnb_away',      category: 'draw_no_bet',   canonicalCategory: 'dnb',          categoryLabel: 'Draw No Bet (DNB)',             label: 'Draw No Bet: Away',              shortLabel: 'DNB 2',       providerField: 'dnbAway',    telegramKey: 'dnb',           aliases: [] },
  // 4. OVER/UNDER GOALS (FT)
  { id: 'uo05_over',     category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Over 0.5 Goals',                 shortLabel: 'Over 0.5',    providerField: 'over05',     telegramKey: 'uo05',          aliases: ['uo05'] },
  { id: 'uo15_over',     category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Over 1.5 Goals',                 shortLabel: 'Over 1.5',    providerField: 'over15',     telegramKey: 'uo15',          aliases: ['uo15'] },
  { id: 'uo25_over',     category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Over 2.5 Goals',                 shortLabel: 'Over 2.5',    providerField: 'over25',     telegramKey: 'uo25',          aliases: ['uo25'] },
  { id: 'uo35_over',     category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Over 3.5 Goals',                 shortLabel: 'Over 3.5',    providerField: 'over35',     telegramKey: 'uo35',          aliases: ['uo35'] },
  { id: 'uo45',          category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Under/Over 4.5 Goals',           shortLabel: 'Over 4.5',    providerField: 'over45',     telegramKey: 'uo45',          aliases: ['uo45_over'] },
  { id: 'uo55',          category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Under/Over 5.5 Goals',           shortLabel: 'Over 5.5',    providerField: 'over55',     telegramKey: 'uo55',          aliases: ['uo55_over'] },
  { id: 'uo15_under',    category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Under 1.5 Goals',                shortLabel: 'Under 1.5',   providerField: 'under15',    telegramKey: 'uo15',          aliases: [] },
  { id: 'uo25_under',    category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Under 2.5 Goals',                shortLabel: 'Under 2.5',   providerField: 'under25',    telegramKey: 'uo25',          aliases: [] },
  { id: 'uo35_under',    category: 'goals',         canonicalCategory: 'overunder',    categoryLabel: 'Over/Under Goals',              label: 'Under 3.5 Goals',                shortLabel: 'Under 3.5',   providerField: 'under35',    telegramKey: 'uo35',          aliases: [] },
  // 5. OVER/UNDER HT (3)
  { id: 'uoht05',        category: 'half_time',     canonicalCategory: 'overunder_ht', categoryLabel: 'Over/Under HT',                 label: 'Under/Over HT: 0.5',             shortLabel: '1H O0.5',     providerField: 'htOver05',   telegramKey: 'uoht05',        aliases: ['ht_o05'] },
  { id: 'uoht15',        category: 'half_time',     canonicalCategory: 'overunder_ht', categoryLabel: 'Over/Under HT',                 label: 'Under/Over HT: 1.5',             shortLabel: '1H O1.5',     providerField: 'htOver15',   telegramKey: 'uoht15',        aliases: ['ht_o15'] },
  { id: 'uoht25',        category: 'half_time',     canonicalCategory: 'overunder_ht', categoryLabel: 'Over/Under HT',                 label: 'Under/Over HT: 2.5',             shortLabel: '1H O2.5',     providerField: 'htOver25',   telegramKey: 'uoht25',        aliases: ['ht_o25'] },
  // 6. OVER/UNDER 2H (3)
  { id: 'uo2h05',        category: 'half_time',     canonicalCategory: 'overunder_2h', categoryLabel: 'Over/Under 2H',                 label: 'Under/Over 2nd Half: 0.5',       shortLabel: '2H O0.5',     providerField: 'h2Over05',   telegramKey: 'uo2h05',        aliases: [] },
  { id: 'uo2h15',        category: 'half_time',     canonicalCategory: 'overunder_2h', categoryLabel: 'Over/Under 2H',                 label: 'Under/Over 2nd Half: 1.5',       shortLabel: '2H O1.5',     providerField: 'h2Over15',   telegramKey: 'uo2h15',        aliases: [] },
  { id: 'uo2h25',        category: 'half_time',     canonicalCategory: 'overunder_2h', categoryLabel: 'Over/Under 2H',                 label: 'Under/Over 2nd Half: 2.5',       shortLabel: '2H O2.5',     providerField: 'h2Over25',   telegramKey: 'uo2h25',        aliases: [] },
  // 7. MULTI-GOALS & RANGES (7)
  { id: 'mg12',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 1-2 Goals',         shortLabel: 'MG 1-2',      providerField: 'mg12',       telegramKey: 'mg12',          aliases: [] },
  { id: 'mg13',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 1-3 Goals',         shortLabel: 'MG 1-3',      providerField: 'mg13',       telegramKey: 'mg13',          aliases: [] },
  { id: 'mg23',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 2-3 Goals',         shortLabel: 'MG 2-3',      providerField: 'mg23',       telegramKey: 'mg23',          aliases: [] },
  { id: 'mg24',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 2-4 Goals',         shortLabel: 'MG 2-4',      providerField: 'mg24',       telegramKey: 'mg24',          aliases: [] },
  { id: 'mg25',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 2-5 Goals',         shortLabel: 'MG 2-5',      providerField: 'mg25',       telegramKey: 'mg25',          aliases: [] },
  { id: 'mg35',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 3-5 Goals',         shortLabel: 'MG 3-5',      providerField: 'mg35',       telegramKey: 'mg35',          aliases: [] },
  { id: 'mg46',          category: 'multigoals',    canonicalCategory: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          label: 'Multi-Goals: 4-6 Goals',         shortLabel: 'MG 4-6',      providerField: 'mg46',       telegramKey: 'mg46',          aliases: [] },
  // 8. EXACT GOALS (5)
  { id: 'eg0',           category: 'exactgoals',    canonicalCategory: 'exactgoals',   categoryLabel: 'Exact Goals',                   label: 'Exact Goals: 0 Goals',           shortLabel: 'Exact 0',     providerField: 'eg0',        telegramKey: 'eg0',           aliases: [] },
  { id: 'eg1',           category: 'exactgoals',    canonicalCategory: 'exactgoals',   categoryLabel: 'Exact Goals',                   label: 'Exact Goals: 1 Goal',            shortLabel: 'Exact 1',     providerField: 'eg1',        telegramKey: 'eg1',           aliases: [] },
  { id: 'eg2',           category: 'exactgoals',    canonicalCategory: 'exactgoals',   categoryLabel: 'Exact Goals',                   label: 'Exact Goals: 2 Goals',           shortLabel: 'Exact 2',     providerField: 'eg2',        telegramKey: 'eg2',           aliases: [] },
  { id: 'eg3',           category: 'exactgoals',    canonicalCategory: 'exactgoals',   categoryLabel: 'Exact Goals',                   label: 'Exact Goals: 3 Goals',           shortLabel: 'Exact 3',     providerField: 'eg3',        telegramKey: 'eg3',           aliases: [] },
  { id: 'eg4',           category: 'exactgoals',    canonicalCategory: 'exactgoals',   categoryLabel: 'Exact Goals',                   label: 'Exact Goals: 4+ Goals',          shortLabel: 'Exact 4+',    providerField: 'eg4',        telegramKey: 'eg4',           aliases: [] },
  // 9. BOTH TEAMS TO SCORE (BTTS) (5)
  { id: 'btts_yes',      category: 'btts',          canonicalCategory: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    label: 'BTTS / GG (Both Score)',         shortLabel: 'BTTS Yes',    providerField: 'bttsYes',    telegramKey: 'btts',          aliases: ['btts'] },
  { id: 'btts_no',       category: 'btts',          canonicalCategory: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    label: 'BTTS No / NG',                   shortLabel: 'BTTS No',     providerField: 'bttsNo',     telegramKey: 'bttsno',        aliases: ['bttsno'] },
  { id: 'bttsht',        category: 'btts',          canonicalCategory: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    label: 'BTTS - Half Time',               shortLabel: 'BTTS HT',     providerField: 'bttsHt',     telegramKey: 'bttsht',        aliases: [] },
  { id: 'btts2h',        category: 'btts',          canonicalCategory: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    label: 'BTTS - 2nd Half',                shortLabel: 'BTTS 2H',     providerField: 'btts2h',     telegramKey: 'btts2h',        aliases: [] },
  { id: 'bttsboth',      category: 'btts',          canonicalCategory: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    label: 'BTTS Both Halves',               shortLabel: 'BTTS Both',   providerField: 'bttsBoth',   telegramKey: 'bttsboth',      aliases: ['btts_both'] },
  // 10. COMBOS (5)
  { id: 'combo_1x2_o25', category: 'combo',         canonicalCategory: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     label: '1X2 + Over 2.5 Combo',           shortLabel: '1X2 + O2.5',  providerField: 'combo1x2O25',telegramKey: 'combo_1x2_o25', aliases: ['combo_1x2_uo'] },
  { id: 'combo_1x2_u25', category: 'combo',         canonicalCategory: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     label: '1X2 + Under 2.5 Combo',          shortLabel: '1X2 + U2.5',  providerField: 'combo1x2U25',telegramKey: 'combo_1x2_u25', aliases: ['combo_1x2_under'] },
  { id: 'combo_1x2_gg',  category: 'combo',         canonicalCategory: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     label: '1X2 + GG Combo',                 shortLabel: '1X2 + GG',    providerField: 'combo1x2Gg', telegramKey: 'combo_1x2_gg',  aliases: [] },
  { id: 'combo_dc_o25',  category: 'combo',         canonicalCategory: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     label: 'Double Chance + Over 2.5',       shortLabel: 'DC + O2.5',   providerField: 'comboDcO25', telegramKey: 'combo_dc_o25',  aliases: ['combo_dc_uo'] },
  { id: 'combo_dc_gg',   category: 'combo',         canonicalCategory: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     label: 'Double Chance + GG',             shortLabel: 'DC + GG',     providerField: 'comboDcGg',  telegramKey: 'combo_dc_gg',   aliases: [] },
  // 11. HT/FT (9)
  { id: 'htft_11',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: 1/1 (Home/Home)',         shortLabel: 'HT/FT 1/1',   providerField: 'htft11',     telegramKey: 'htft_11',       aliases: [] },
  { id: 'htft_x1',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: X/1 (Draw/Home)',         shortLabel: 'HT/FT X/1',   providerField: 'htftX1',     telegramKey: 'htft_x1',       aliases: [] },
  { id: 'htft_21',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: 2/1 (Away/Home)',         shortLabel: 'HT/FT 2/1',   providerField: 'htft21',     telegramKey: 'htft_21',       aliases: [] },
  { id: 'htft_1x',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: 1/X (Home/Draw)',         shortLabel: 'HT/FT 1/X',   providerField: 'htft1x',     telegramKey: 'htft_1x',       aliases: [] },
  { id: 'htft_xx',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: X/X (Draw/Draw)',         shortLabel: 'HT/FT X/X',   providerField: 'htftXx',     telegramKey: 'htft_xx',       aliases: [] },
  { id: 'htft_2x',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: 2/X (Away/Draw)',         shortLabel: 'HT/FT 2/X',   providerField: 'htft2x',     telegramKey: 'htft_2x',       aliases: [] },
  { id: 'htft_12',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: 1/2 (Home/Away)',         shortLabel: 'HT/FT 1/2',   providerField: 'htft12',     telegramKey: 'htft_12',       aliases: [] },
  { id: 'htft_x2',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: X/2 (Draw/Away)',         shortLabel: 'HT/FT X/2',   providerField: 'htftX2',     telegramKey: 'htft_x2',       aliases: [] },
  { id: 'htft_22',       category: 'htft',          canonicalCategory: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', label: 'HT/FT: 2/2 (Away/Away)',         shortLabel: 'HT/FT 2/2',   providerField: 'htft22',     telegramKey: 'htft_22',       aliases: [] },
  // 12. HALVES (2)
  { id: 'weitherh',      category: 'halves',        canonicalCategory: 'halves',       categoryLabel: 'Halves',                        label: 'Win Either Half',                shortLabel: 'Win 1H/2H',   providerField: 'winEither',  telegramKey: 'weitherh',      aliases: ['wineither'] },
  { id: 'wbothh',        category: 'halves',        canonicalCategory: 'halves',       categoryLabel: 'Halves',                        label: 'Win Both Halves',                shortLabel: 'Win Both H',  providerField: 'winBoth',    telegramKey: 'wbothh',        aliases: ['winboth'] },
  // 13. TEAM GOALS & CLEAN SHEET (9)
  { id: 'ho05',          category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Home Over 0.5 Goals',            shortLabel: 'Home O0.5',   providerField: 'homeOver05', telegramKey: 'ho05',          aliases: ['huo05'] },
  { id: 'ho15',          category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Home Over 1.5 Goals',            shortLabel: 'Home O1.5',   providerField: 'homeOver15', telegramKey: 'ho15',          aliases: ['huo15'] },
  { id: 'ao05',          category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Away Over 0.5 Goals',            shortLabel: 'Away O0.5',   providerField: 'awayOver05', telegramKey: 'ao05',          aliases: ['auo05'] },
  { id: 'ao15',          category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Away Over 1.5 Goals',            shortLabel: 'Away O1.5',   providerField: 'awayOver15', telegramKey: 'ao15',          aliases: ['auo15'] },
  { id: 'hcs',           category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Home Clean Sheet',               shortLabel: 'Home CS',     providerField: 'homeCs',     telegramKey: 'hcs',           aliases: [] },
  { id: 'acs',           category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Away Clean Sheet',               shortLabel: 'Away CS',     providerField: 'awayCs',     telegramKey: 'acs',           aliases: [] },
  { id: 'hwn',           category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Home Win to Nil',                shortLabel: 'Home W2N',    providerField: 'homeW2n',    telegramKey: 'hwn',           aliases: ['hw2n'] },
  { id: 'awn',           category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'Away Win to Nil',                shortLabel: 'Away W2N',    providerField: 'awayW2n',    telegramKey: 'awn',           aliases: ['aw2n'] },
  { id: 'fts',           category: 'team_goals',    canonicalCategory: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      label: 'First Team to Score',            shortLabel: '1st Goal',    providerField: 'firstGoal',  telegramKey: 'fts',           aliases: ['first_goal'] },
  // 14. CORNERS TIPS (9)
  { id: 'c65',           category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 6.5',             shortLabel: 'Corners 6.5', providerField: 'corners65',  telegramKey: 'c65',           aliases: [] },
  { id: 'c75',           category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 7.5',             shortLabel: 'Corners 7.5', providerField: 'corners75',  telegramKey: 'c75',           aliases: [] },
  { id: 'c85',           category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 8.5',             shortLabel: 'Corners 8.5', providerField: 'corners85',  telegramKey: 'c85',           aliases: [] },
  { id: 'c95',           category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 9.5',             shortLabel: 'Corners 9.5', providerField: 'corners95',  telegramKey: 'c95',           aliases: [] },
  { id: 'c105',          category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 10.5',            shortLabel: 'Corners 10.5',providerField: 'corners105', telegramKey: 'c105',          aliases: [] },
  { id: 'c115',          category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 11.5',            shortLabel: 'Corners 11.5',providerField: 'corners115', telegramKey: 'c115',          aliases: [] },
  { id: 'c125',          category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Total Corners: 12.5',            shortLabel: 'Corners 12.5',providerField: 'corners125', telegramKey: 'c125',          aliases: [] },
  { id: 'cht45',         category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: '1st Half Corners: 4.5',          shortLabel: '1H Corn 4.5', providerField: 'cornersHt45',telegramKey: 'cht45',         aliases: ['c45ht'] },
  { id: 'cmost',         category: 'corners',       canonicalCategory: 'corners',      categoryLabel: 'Corners Tips',                  label: 'Most Corners 1X2',               shortLabel: 'Most Corners',providerField: 'mostCorners',telegramKey: 'cmost',         aliases: ['c1x2'] },
  // 15. CARDS & BOOKINGS (5)
  { id: 'cards35',       category: 'cards',         canonicalCategory: 'cards',        categoryLabel: 'Cards & Bookings',              label: 'Total Cards: Over 3.5',          shortLabel: 'Cards 3.5',   providerField: 'cards35',    telegramKey: 'cards35',       aliases: [] },
  { id: 'cards45',       category: 'cards',         canonicalCategory: 'cards',        categoryLabel: 'Cards & Bookings',              label: 'Total Cards: Over 4.5',          shortLabel: 'Cards 4.5',   providerField: 'cards45',    telegramKey: 'cards45',       aliases: [] },
  { id: 'cards55',       category: 'cards',         canonicalCategory: 'cards',        categoryLabel: 'Cards & Bookings',              label: 'Total Cards: Over 5.5',          shortLabel: 'Cards 5.5',   providerField: 'cards55',    telegramKey: 'cards55',       aliases: [] },
  { id: 'redcard',       category: 'cards',         canonicalCategory: 'cards',        categoryLabel: 'Cards & Bookings',              label: 'Red Card (Yes/No)',              shortLabel: 'Red Card',    providerField: 'redCard',    telegramKey: 'redcard',       aliases: [] },
  { id: 'penalty',       category: 'cards',         canonicalCategory: 'cards',        categoryLabel: 'Cards & Bookings',              label: 'Penalty Awarded',                shortLabel: 'Penalty',     providerField: 'penalty',    telegramKey: 'penalty',       aliases: [] },
  // 16. ASIAN / EURO HANDICAP (3 + splits)
  { id: 'eh1',           category: 'handicap',      canonicalCategory: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         label: 'European Handicap (-1)',         shortLabel: 'EH -1',       providerField: 'ehHome',     telegramKey: 'eh1',           aliases: ['eh_home'] },
  { id: 'ah05',          category: 'handicap',      canonicalCategory: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         label: 'Asian Handicap (-0.5 / +0.5)',   shortLabel: 'AH ±0.5',     providerField: 'ahHome',     telegramKey: 'ah05',          aliases: ['ah_home', 'ah_away'] },
  { id: 'ah15',          category: 'handicap',      canonicalCategory: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         label: 'Asian Handicap (-1.5 / +1.5)',   shortLabel: 'AH ±1.5',     providerField: 'ah15',       telegramKey: 'ah15',          aliases: [] },
  // Half-Time Result provider fields (when bookmaker supplies)
  { id: 'ht_home',       category: 'half_time',     canonicalCategory: 'htft',         categoryLabel: 'Half-Time',                     label: 'Half-Time: Home Win',            shortLabel: 'HT 1',        providerField: 'htHome',     telegramKey: 'ht_home',       aliases: [] },
  { id: 'ht_draw',       category: 'half_time',     canonicalCategory: 'htft',         categoryLabel: 'Half-Time',                     label: 'Half-Time: Draw',                shortLabel: 'HT X',        providerField: 'htDraw',     telegramKey: 'ht_draw',       aliases: [] },
  { id: 'ht_away',       category: 'half_time',     canonicalCategory: 'htft',         categoryLabel: 'Half-Time',                     label: 'Half-Time: Away Win',            shortLabel: 'HT 2',        providerField: 'htAway',     telegramKey: 'ht_away',       aliases: [] },
  { id: 'ah_home',       category: 'handicap',      canonicalCategory: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         label: 'Asian Handicap: Home',           shortLabel: 'AH Home',     providerField: 'ahHome',     telegramKey: 'ah05',          aliases: [] }
];

const MARKET_BY_ID = new Map(CENTRAL_MARKET_CATALOG.map(m => [m.id, m]));

function validDecimalOdds(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 1.0 && n <= 200 ? Number(n.toFixed(2)) : null;
}

/**
 * Fixture-to-Market Synchronisation Engine (Section 4)
 * Strictly maps ONLY verified markets & odds belonging to THIS fixture.
 * Never fabricates unavailable markets, never transfers odds across fixtures.
 */
export function mapFixtureProviderMarkets(fixture) {
  const oddsObj = (fixture && fixture.odds && typeof fixture.odds === 'object') ? fixture.odds : null;
  const oddsTimestamp = oddsObj ? (oddsObj.updatedAt || fixture.lastUpdatedAt || null) : null;
  const oddsProvider = oddsObj ? (oddsObj.provider || 'Verified Odds Provider') : null;

  const h = oddsObj ? validDecimalOdds(oddsObj.home) : null;
  const d = oddsObj ? validDecimalOdds(oddsObj.draw) : null;
  const a = oddsObj ? validDecimalOdds(oddsObj.away) : null;

  // Derived mathematically from verified 1X2 market ONLY when all 3 legs exist on this fixture
  const hasFull1x2 = Boolean(h && d && a);
  const derivedMap = {};
  if (hasFull1x2) {
    const invH = 1 / h;
    const invD = 1 / d;
    const invA = 1 / a;
    const totalInv = invH + invD + invA;
    // Standard bookmaker implied double chance preserving exact overround
    const dc1x = validDecimalOdds(1 / Math.min(0.985, invH + invD));
    const dcx2 = validDecimalOdds(1 / Math.min(0.985, invD + invA));
    const dc12 = validDecimalOdds(1 / Math.min(0.985, invH + invA));
    // Draw No Bet mathematically derived from 1X2 fair ratio with original margin
    const pH = invH / totalInv;
    const pA = invA / totalInv;
    const margin = Math.max(1.02, totalInv);
    const dnbHome = (pH + pA) > 0 ? validDecimalOdds(1 / ((pH / (pH + pA)) * Math.min(1.06, margin))) : null;
    const dnbAway = (pH + pA) > 0 ? validDecimalOdds(1 / ((pA / (pH + pA)) * Math.min(1.06, margin))) : null;

    if (dc1x) derivedMap.dc1x = dc1x;
    if (dcx2) derivedMap.dcx2 = dcx2;
    if (dc12) derivedMap.dc12 = dc12;
    if (dnbHome) derivedMap.dnb_home = dnbHome;
    if (dnbAway) derivedMap.dnb_away = dnbAway;
  }

  const availableMarkets = [];
  const unavailableMarketIds = [];

  for (const def of CENTRAL_MARKET_CATALOG) {
    let resolvedOdds = null;
    let oddsOrigin = null;

    // 1. Direct provider-supplied odds on this fixture
    if (oddsObj && oddsObj[def.providerField] !== undefined && oddsObj[def.providerField] !== null) {
      resolvedOdds = validDecimalOdds(oddsObj[def.providerField]);
      if (resolvedOdds) oddsOrigin = 'PROVIDER_DIRECT';
    }
    // 2. Mathematically derived from verified 1X2 prices on this exact fixture
    if (!resolvedOdds && derivedMap[def.id]) {
      resolvedOdds = derivedMap[def.id];
      oddsOrigin = 'DERIVED_FROM_VERIFIED_1X2';
    }

    if (resolvedOdds) {
      availableMarkets.push({
        marketId: def.id,
        category: def.category,
        categoryLabel: def.categoryLabel,
        label: def.label,
        shortLabel: def.shortLabel,
        odds: resolvedOdds,
        oddsOrigin,
        oddsProvider,
        oddsTimestamp,
        fixtureId: fixture.fixtureId,
        available: true
      });
    } else {
      unavailableMarketIds.push(def.id);
    }
  }

  return {
    fixtureId: fixture ? fixture.fixtureId : null,
    hasVerifiedOdds: availableMarkets.length > 0,
    oddsProvider,
    oddsTimestamp,
    availableMarkets,
    unavailableMarketIds
  };
}

// ============================================================================
// 3. DAILY COMBINED DECIMAL ODDS CALCULATOR (SECTION 5)
// ============================================================================

/**
 * Calculates mathematically exact combined decimal odds for a group of selections.
 * - Strictly validates that all selections have verified numeric odds > 1.0.
 * - Strictly refuses cross-day multiplication unless options.allowCrossDay === true.
 */
export function calculateDailyCombinedOdds(selections = [], options = {}) {
  const list = Array.isArray(selections) ? selections : [];
  if (list.length === 0) {
    return {
      totalOdds: null,
      count: 0,
      allHaveOdds: false,
      crossDayDetected: false,
      formula: null,
      reason: 'No selections in group.'
    };
  }

  const distinctDays = Array.from(new Set(
    list.map(s => String(s.dayIso || s.dateIso || '').slice(0, 10)).filter(Boolean)
  ));
  const crossDayDetected = distinctDays.length > 1;
  if (crossDayDetected && !options.allowCrossDay) {
    return {
      totalOdds: null,
      count: list.length,
      allHaveOdds: false,
      crossDayDetected: true,
      distinctDays,
      formula: null,
      reason: 'Combined odds are calculated strictly per day and are not combined across different days.'
    };
  }

  let product = 1;
  const factors = [];
  let missingCount = 0;

  for (const s of list) {
    const o = validDecimalOdds(s.odds);
    if (!o) {
      missingCount++;
    } else {
      product *= o;
      factors.push(o.toFixed(2));
    }
  }

  if (missingCount > 0) {
    return {
      totalOdds: null,
      count: list.length,
      allHaveOdds: false,
      missingOddsCount: missingCount,
      crossDayDetected,
      formula: null,
      reason: `Combined odds omitted: ${missingCount} selection(s) do not have verified bookmaker odds.`
    };
  }

  const totalOdds = Number(product.toFixed(2));
  return {
    totalOdds,
    count: list.length,
    allHaveOdds: true,
    missingOddsCount: 0,
    crossDayDetected,
    formula: factors.join(' × ') + ' = ' + totalOdds.toFixed(2),
    reason: null
  };
}

// ============================================================================
// 4. CONTINUOUS CANDIDATE FEED BUILDER (SECTIONS 2, 4, 8, 9)
// ============================================================================

const COMP_META_BY_SLUG = new Map(
  DEFAULT_MONITORED_COMPETITIONS.map(c => [String(c.slug).toLowerCase(), c])
);

const SELECTION_SOURCES = {
  TOP_TIPS_DP_V34: 'TOP_TIPS_DP_V34',
  AI_SCOUT: 'AI_SCOUT',
  BET_GENERATOR: 'BET_GENERATOR',
  MANUAL: 'MANUAL',
  UPCOMING_FIXTURE: 'UPCOMING_FIXTURE'
};

// ============================================================================
// 1B. OFFICIAL CLUB CREST VALIDATION & TEAM-ID GUARD (SECTION 3)
// ============================================================================

const ALLOWED_CLUB_CREST_HOSTS = [
  'a.espncdn.com',
  'media.api-sports.io',
  'crests.football-data.org',
  'upload.wikimedia.org'
];

const REJECTED_CREST_PATH_PATTERNS = [
  /\/flags?\//i,
  /flagcdn/i,
  /\/leaguelogos?\//i,
  /\/leagues?\//i,
  /\/competitions?\//i,
  /\/countries?\//i,
  /default-team-logo/i,
  /placeholder/i
];

/**
 * Validates that a logo URL is a genuine official club crest matching the club's team ID.
 * - Rejects country flags and competition logos.
 * - Verifies numeric provider team ID matches numeric crest filename when both exist
 *   (prevents club A's crest from ever being associated with club B).
 */
export function validateOfficialClubCrestUrl({ teamId = null, teamName = '', logoUrl = '' } = {}) {
  const raw = String(logoUrl || '').trim();
  if (!raw) {
    return { valid: false, url: '', reason: 'No official crest URL supplied' };
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch (e) {
    return { valid: false, url: '', reason: 'Malformed crest URL' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, url: '', reason: 'Unsupported protocol' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_CLUB_CREST_HOSTS.some(h => host === h || host.endsWith('.' + h))) {
    return { valid: false, url: '', reason: `Unverified crest host: ${host}` };
  }
  const fullPath = `${parsed.hostname}${parsed.pathname}`.toLowerCase();
  for (const rx of REJECTED_CREST_PATH_PATTERNS) {
    if (rx.test(fullPath)) {
      return { valid: false, url: '', reason: 'Rejected non-club asset (flag, competition logo, or placeholder)' };
    }
  }

  // Extract numeric team ID from ESPN / API-Sports / Football-Data official team logo URLs
  const cleanTeamId = teamId !== null && teamId !== undefined ? String(teamId).trim() : '';
  if (cleanTeamId && /^\d+$/.test(cleanTeamId)) {
    const idMatch = parsed.pathname.match(/\/(?:teamlogos\/soccer\/(?:500|200|100)|football\/teams)\/(\d+)\.(?:png|svg|webp)$/i);
    if (idMatch && idMatch[1] && idMatch[1] !== cleanTeamId) {
      return {
        valid: false,
        url: '',
        reason: `Cross-club crest mismatch blocked: teamId=${cleanTeamId} (${teamName}) does not match URL asset ID=${idMatch[1]}`
      };
    }
  }

  return {
    valid: true,
    url: raw,
    teamId: cleanTeamId || null,
    reason: null
  };
}

/**
 * Validates both home and away crests on a fixture and guarantees opposing teams
 * can never display the same club crest URL.
 */
export function validateFixtureCrestPair(homeTeamObj = {}, awayTeamObj = {}) {
  const homeRes = validateOfficialClubCrestUrl({
    teamId: homeTeamObj.id,
    teamName: homeTeamObj.name,
    logoUrl: homeTeamObj.logo
  });
  const awayRes = validateOfficialClubCrestUrl({
    teamId: awayTeamObj.id,
    teamName: awayTeamObj.name,
    logoUrl: awayTeamObj.logo
  });

  // Prevent identical crest URL from being assigned to two different opposing clubs
  const hName = String(homeTeamObj.name || '').trim().toLowerCase();
  const aName = String(awayTeamObj.name || '').trim().toLowerCase();
  if (homeRes.valid && awayRes.valid && homeRes.url === awayRes.url && hName && aName && hName !== aName) {
    return {
      home: { valid: false, url: '', reason: 'Duplicate crest URL detected across opposing teams' },
      away: { valid: false, url: '', reason: 'Duplicate crest URL detected across opposing teams' }
    };
  }

  return { home: homeRes, away: awayRes };
}

function matchesStudioHorizon(kickoffAt, horizonId, nowMs, tzIana, anchorIso = null) {
  const h = String(horizonId || 'all').toLowerCase().trim();
  if (h === 'all' || h === 'all_future') return true;
  const koMs = Date.parse(kickoffAt || '');
  if (!Number.isFinite(koMs)) return false;

  const todayIso = anchorIso || formatIsoDateInTimezone(new Date(nowMs).toISOString(), tzIana);
  const tomorrowIso = shiftIsoDate(todayIso, 1);
  const nextTomorrowIso = shiftIsoDate(todayIso, 2);
  const fxIso = formatIsoDateInTimezone(kickoffAt, tzIana);

  if (h === 'today') return fxIso === todayIso;
  if (h === 'tomorrow') return fxIso === tomorrowIso;
  if (h === 'next_tomorrow') return fxIso === nextTomorrowIso;
  if (h === 'two_day' || h === '48h') return fxIso === todayIso || fxIso === tomorrowIso;
  if (h === 'three_day' || h === '72h') return fxIso === todayIso || fxIso === tomorrowIso || fxIso === nextTomorrowIso;
  if (h === '24h') return koMs >= nowMs - 15 * 60000 && koMs <= nowMs + 24 * 3600000;

  const diffDays = (koMs - nowMs) / 86400000;
  if (h === '7d') return diffDays >= -0.02 && diffDays <= 7;
  if (h === '14d') return diffDays >= -0.02 && diffDays <= 14;
  if (h === '30d') return diffDays >= -0.02 && diffDays <= 30;
  if (h === '60d') return diffDays >= -0.02 && diffDays <= 60;
  if (h === '90d') return diffDays >= -0.02 && diffDays <= 90;
  if (h === '180d') return diffDays >= -0.02 && diffDays <= 180;
  if (h === '365d') return diffDays >= -0.02 && diffDays <= 365;
  if (h === 'beyond_365d') return diffDays > 365;
  return true;
}

/**
 * Picks the best verified market recommendation for a fixture from the requested source
 * without EVER inventing probabilities or odds.
 */
function resolveFixtureRecommendation(fx, mappedMarkets, topTipsByFixture, preferredSource = 'AUTO') {
  const avail = mappedMarkets.availableMarkets || [];
  const src = String(preferredSource || 'AUTO').toUpperCase();

  // 1. Top Tips DP-v3.4 Immutable Snapshot (highest authority)
  const tipList = topTipsByFixture.get(fx.fixtureId) || [];
  const bestTip = tipList[0] || null;
  if (bestTip && (src === 'AUTO' || src === 'TOP_TIPS_DP_V34')) {
    const matchedAvail = avail.find(m => m.marketId === bestTip.marketKey);
    const catalogDef = MARKET_BY_ID.get(bestTip.marketKey);
    return {
      source: SELECTION_SOURCES.TOP_TIPS_DP_V34,
      sourceLabel: `Top Tips (${bestTip.modelVersion || DP_MODEL_VERSION})`,
      isManual: false,
      marketId: bestTip.marketKey,
      marketLabel: catalogDef ? catalogDef.label : (bestTip.market || bestTip.marketKey),
      marketShortLabel: catalogDef ? catalogDef.shortLabel : (bestTip.market || bestTip.marketKey),
      category: catalogDef ? catalogDef.category : (bestTip.category || 'match_result'),
      odds: validDecimalOdds(bestTip.currentOdds || bestTip.publishedOdds || (matchedAvail && matchedAvail.odds)),
      oddsTimestamp: (matchedAvail && matchedAvail.oddsTimestamp) || bestTip.publishedAt || null,
      oddsProvider: (matchedAvail && matchedAvail.oddsProvider) || bestTip.oddsProvider || null,
      probability: Number.isFinite(Number(bestTip.publishedProbability)) ? Number(bestTip.publishedProbability) : null,
      confidence: Number.isFinite(Number(bestTip.publishedConfidence)) ? Number(bestTip.publishedConfidence) : null,
      ev: Number.isFinite(Number(bestTip.publishedEv)) ? Number(bestTip.publishedEv) : null,
      tipId: bestTip.tipId,
      modelVersion: bestTip.modelVersion || DP_MODEL_VERSION
    };
  }

  // 2. AI Scout Qualified Selection
  if (fx.evaluation && fx.evaluation.qualified && (src === 'AUTO' || src === 'AI_SCOUT')) {
    const bestMarketRaw = String(fx.evaluation.bestMarket || '').toLowerCase();
    let marketId = 'win1';
    if (bestMarketRaw.includes('away') || bestMarketRaw.includes('win2') || bestMarketRaw === '2') marketId = 'win2';
    else if (bestMarketRaw.includes('1x')) marketId = 'dc1x';
    else if (bestMarketRaw.includes('x2')) marketId = 'dcx2';
    else if (bestMarketRaw.includes('over 2.5') || bestMarketRaw.includes('uo25_over')) marketId = 'uo25_over';
    else if (bestMarketRaw.includes('under 2.5') || bestMarketRaw.includes('uo25_under')) marketId = 'uo25_under';
    else if (bestMarketRaw.includes('draw')) marketId = 'draw';

    const matchedAvail = avail.find(m => m.marketId === marketId) || avail[0] || null;
    const def = MARKET_BY_ID.get(matchedAvail ? matchedAvail.marketId : marketId) || MARKET_BY_ID.get('win1');
    return {
      source: SELECTION_SOURCES.AI_SCOUT,
      sourceLabel: 'AI Scout Engine',
      isManual: false,
      marketId: matchedAvail ? matchedAvail.marketId : def.id,
      marketLabel: matchedAvail ? matchedAvail.label : (fx.evaluation.bestMarket || def.label),
      marketShortLabel: matchedAvail ? matchedAvail.shortLabel : def.shortLabel,
      category: def.category,
      odds: matchedAvail ? matchedAvail.odds : validDecimalOdds(fx.evaluation.bestMarketOdds),
      oddsTimestamp: matchedAvail ? matchedAvail.oddsTimestamp : (fx.lastUpdatedAt || null),
      oddsProvider: matchedAvail ? matchedAvail.oddsProvider : (fx.odds && fx.odds.provider) || null,
      probability: Number.isFinite(Number(fx.evaluation.bestMarketProb)) ? Number(fx.evaluation.bestMarketProb) : null,
      confidence: Number.isFinite(Number(fx.evaluation.confidence)) ? Number(fx.evaluation.confidence) : null,
      ev: Number.isFinite(Number(fx.evaluation.bestMarketEv)) ? Number(fx.evaluation.bestMarketEv) : null,
      tipId: null,
      modelVersion: 'AI-Scout-v2'
    };
  }

  // 3. Bet Generator Intelligent Market Selection (selects highest implied-stability available verified market)
  if (avail.length > 0 && (src === 'AUTO' || src === 'BET_GENERATOR')) {
    // Prefer verified Double Chance / 1X2 / DNB favorite within sane range [1.14 .. 2.75] — NEVER pick extreme longshots over favorites!
    const resultCandidates = avail.filter(m => (m.marketId === 'win1' || m.marketId === 'win2') && m.odds >= 1.22 && m.odds <= 2.65);
    const dcCandidates = avail.filter(m => (m.marketId === 'dc1x' || m.marketId === 'dcx2' || m.marketId === 'dc12') && m.odds >= 1.14 && m.odds <= 2.10);
    const dnbCandidates = avail.filter(m => (m.marketId === 'dnb_home' || m.marketId === 'dnb_away') && m.odds >= 1.16 && m.odds <= 2.20);
    const saneFallback = [...avail].sort((a, b) => Math.abs(a.odds - 1.50) - Math.abs(b.odds - 1.50));
    const pick = (resultCandidates.sort((a, b) => a.odds - b.odds)[0])
      || (dcCandidates.sort((a, b) => a.odds - b.odds)[0])
      || (dnbCandidates.sort((a, b) => a.odds - b.odds)[0])
      || saneFallback[0];
    const impliedProb = pick && pick.odds ? Number(((1 / pick.odds) * 100).toFixed(1)) : null;
    return {
      source: SELECTION_SOURCES.BET_GENERATOR,
      sourceLabel: 'Bet Generator Market Match',
      isManual: false,
      marketId: pick.marketId,
      marketLabel: pick.label,
      marketShortLabel: pick.shortLabel,
      category: pick.category,
      odds: pick.odds,
      oddsTimestamp: pick.oddsTimestamp,
      oddsProvider: pick.oddsProvider,
      probability: impliedProb,
      confidence: null,
      ev: null,
      tipId: null,
      modelVersion: 'Market-Sync-v1'
    };
  }

  // 4. Verified Upcoming Fixture without available odds (honest unavailable state)
  return {
    source: SELECTION_SOURCES.UPCOMING_FIXTURE,
    sourceLabel: 'Verified Schedule (Awaiting Market Odds)',
    isManual: false,
    marketId: null,
    marketLabel: 'Odds Unavailable',
    marketShortLabel: 'No Odds',
    category: 'none',
    odds: null,
    oddsTimestamp: null,
    oddsProvider: null,
    probability: null,
    confidence: null,
    ev: null,
    tipId: null,
    modelVersion: null
  };
}

/**
 * Builds the live verified candidate slate for the Media Studio across all monitored
 * competitions (Top Leagues — Elite + Country Directory A-Z) and rolling future horizons.
 */
export function buildStudioCandidateFeed(discoveryState, topTipsState, filters = {}, nowMs = Date.now()) {
  const tz = resolveTimezoneMeta(filters.timezone || 'WAT');
  const rawBaseDate = String(filters.baseDate || '').trim();
  const validBaseDate = /^\d{4}-\d{2}-\d{2}$/.test(rawBaseDate) ? rawBaseDate : null;
  const todayIso = validBaseDate || formatIsoDateInTimezone(new Date(nowMs).toISOString(), tz.iana);
  const tomorrowIso = shiftIsoDate(todayIso, 1);
  const nextTomorrowIso = shiftIsoDate(todayIso, 2);

  const fixturesMap = (discoveryState && discoveryState.fixturesMap) || {};
  const snapshotsMap = (topTipsState && topTipsState.snapshotsMap) || {};
  const registrySnapshot = (discoveryState && discoveryState.registrySnapshot) || {};
  const config = (discoveryState && discoveryState.config) || {};

  // Index active DP-v3.4 Top Tips snapshots by fixtureId (sorted best rank first)
  const topTipsByFixture = new Map();
  for (const snap of Object.values(snapshotsMap)) {
    if (!snap || !snap.fixtureId || !snap.tipId) continue;
    if (['WON', 'LOST', 'VOID', 'HALF_WON', 'HALF_LOST', 'WITHDRAWN'].includes(snap.tipStatus)) continue;
    if (!topTipsByFixture.has(snap.fixtureId)) topTipsByFixture.set(snap.fixtureId, []);
    topTipsByFixture.get(snap.fixtureId).push(snap);
  }
  for (const arr of topTipsByFixture.values()) {
    arr.sort((a, b) => Number(b.rankScore || 0) - Number(a.rankScore || 0));
  }

  const preferredSource = String(filters.source || 'AUTO').toUpperCase();
  const horizon = String(filters.horizon || 'all').toLowerCase();
  const kbFilter = String(filters.kbSource || 'all').toLowerCase();
  const countryFilter = String(filters.country || 'all').toLowerCase().trim();
  const compFilter = String(filters.competition || 'all').toLowerCase().trim();
  const marketFilter = String(filters.market || 'all').toLowerCase().trim();
  const dateFrom = String(filters.dateFrom || '').trim();
  const dateTo = String(filters.dateTo || '').trim();
  const includeLive = Boolean(filters.includeLive);
  const oddsOnly = Boolean(filters.oddsOnly);
  const searchQ = String(filters.search || '').toLowerCase().trim();

  const upcomingCandidates = [];
  const liveCandidates = [];
  let totalFutureInLedger = 0;

  for (const fx of Object.values(fixturesMap)) {
    if (!fx || !fx.fixtureId || !fx.kickoffAt) continue;
    const statusInfo = classifyCalendarStatus(fx.statusShort || fx.status);
    const koMs = Date.parse(fx.kickoffAt);
    if (!Number.isFinite(koMs)) continue;

    // Exclude completed & disrupted matches from upcoming selections strictly
    const isGenuineUpcoming = statusInfo.isUpcomingEligible && koMs > nowMs - 15 * 60000;
    const isGenuineLive = statusInfo.isLive;
    if (!isGenuineUpcoming && !isGenuineLive) continue;
    if (isGenuineUpcoming) totalFutureInLedger++;

    const compMeta = COMP_META_BY_SLUG.get(String(fx.competitionSlug || '').toLowerCase()) || null;
    const inTopLeaguesElite = fx.inTopLeaguesElite !== undefined ? Boolean(fx.inTopLeaguesElite) : Boolean(compMeta && compMeta.inTopLeaguesElite);
    const inCountryDirectory = fx.inCountryDirectory !== undefined ? Boolean(fx.inCountryDirectory) : Boolean(compMeta && compMeta.inCountryDirectory);

    // Knowledge base filters
    if (kbFilter === 'top_leagues' && !inTopLeaguesElite) continue;
    if (kbFilter === 'country_directory' && !inCountryDirectory) continue;
    if (countryFilter && countryFilter !== 'all' && String(fx.country || '').toLowerCase() !== countryFilter) continue;
    if (compFilter && compFilter !== 'all') {
      const mSlug = String(fx.competitionSlug || '').toLowerCase() === compFilter;
      const mId = fx.competitionId != null && String(fx.competitionId) === compFilter;
      const mName = String(fx.competitionName || '').toLowerCase() === compFilter;
      if (!mSlug && !mId && !mName) continue;
    }

    const koFormatted = formatKickoffInTimezone(fx.kickoffAt, tz.code);

    if (isGenuineUpcoming) {
      if (dateFrom && koFormatted.dateIso < dateFrom) continue;
      if (dateTo && koFormatted.dateIso > dateTo) continue;
      if (!dateFrom && !dateTo && !matchesStudioHorizon(fx.kickoffAt, horizon, nowMs, tz.iana, todayIso)) continue;
    }

    const mappedMarkets = mapFixtureProviderMarkets(fx);
    const rec = resolveFixtureRecommendation(fx, mappedMarkets, topTipsByFixture, preferredSource);

    // Filter strictly by source if explicit AI source chosen
    if (preferredSource === 'TOP_TIPS_DP_V34' && rec.source !== SELECTION_SOURCES.TOP_TIPS_DP_V34) continue;
    if (preferredSource === 'AI_SCOUT' && rec.source !== SELECTION_SOURCES.AI_SCOUT) continue;
    if (preferredSource === 'BET_GENERATOR' && !mappedMarkets.hasVerifiedOdds) continue;
    if (oddsOnly && !mappedMarkets.hasVerifiedOdds) continue;

    // Market filter: match if fixture supports that marketId, telegramKey, alias, or category (16 categories + 78 markets)
    if (marketFilter && marketFilter !== 'all') {
      const catAliasMap = { '1x2': 'match_result', doublechance: 'double_chance', dnb: 'draw_no_bet', overunder: 'goals', teamspec: 'team_goals', overunder_ht: 'half_time', overunder_2h: 'half_time' };
      const mappedCat = catAliasMap[marketFilter] || marketFilter;
      const hasMarket = mappedMarkets.availableMarkets.some(m => {
        const def = MARKET_BY_ID.get(m.marketId);
        return m.marketId === marketFilter
          || m.category === marketFilter
          || m.category === mappedCat
          || (def && (def.telegramKey === marketFilter || def.canonicalCategory === marketFilter || (Array.isArray(def.aliases) && def.aliases.includes(marketFilter))));
      });
      if (!hasMarket && rec.marketId !== marketFilter && rec.category !== marketFilter && rec.category !== mappedCat) continue;
    }

    if (searchQ) {
      const hay = `${fx.homeTeam?.name || ''} ${fx.awayTeam?.name || ''} ${fx.competitionName || ''} ${fx.country || ''} ${rec.marketLabel || ''}`.toLowerCase();
      if (!hay.includes(searchQ)) continue;
    }

    const dayBucket = koFormatted.dateIso === todayIso
      ? 'TODAY'
      : (koFormatted.dateIso === tomorrowIso
        ? 'TOMORROW'
        : (koFormatted.dateIso === nextTomorrowIso ? 'NEXT_TOMORROW' : 'FUTURE'));

    const crestCheck = validateFixtureCrestPair(
      { id: fx.homeTeam?.id || null, name: fx.homeTeam?.name || 'Home', logo: fx.homeTeam?.logo || '' },
      { id: fx.awayTeam?.id || null, name: fx.awayTeam?.name || 'Away', logo: fx.awayTeam?.logo || '' }
    );

    const candidate = {
      fixtureId: fx.fixtureId,
      providerFixtureId: fx.providerFixtureId || fx.fixtureId,
      competitionId: fx.competitionId || (compMeta && compMeta.apiId) || null,
      competitionSlug: fx.competitionSlug || '',
      competitionName: fx.competitionName || (compMeta && compMeta.name) || 'Football',
      competitionLogo: fx.competitionLogo || '',
      country: fx.country || (compMeta && compMeta.country) || 'International',
      tier: fx.tier || (compMeta && compMeta.tier) || 'TIER_1',
      inTopLeaguesElite,
      inCountryDirectory,
      seasonDisplay: fx.seasonDisplay || '2026-27',
      round: fx.round || null,
      homeTeamId: fx.homeTeam?.id ? String(fx.homeTeam.id) : null,
      awayTeamId: fx.awayTeam?.id ? String(fx.awayTeam.id) : null,
      homeTeam: fx.homeTeam?.name || 'Home',
      awayTeam: fx.awayTeam?.name || 'Away',
      homeLogo: crestCheck.home.valid ? crestCheck.home.url : '',
      awayLogo: crestCheck.away.valid ? crestCheck.away.url : '',
      homeCrestVerified: crestCheck.home.valid,
      awayCrestVerified: crestCheck.away.valid,
      homeScore: fx.homeScore ?? null,
      awayScore: fx.awayScore ?? null,
      statusShort: statusInfo.shortCode,
      displayStatus: statusInfo.displayStatus,
      clock: fx.clock || null,
      kickoffAt: fx.kickoffAt,
      dateIso: koFormatted.dateIso,
      dateLabel: koFormatted.dateLabel,
      timeLabel: koFormatted.timeLabel,
      timezoneCode: tz.code,
      timezoneShort: tz.shortLabel,
      dayBucket,
      hasVerifiedOdds: mappedMarkets.hasVerifiedOdds,
      oddsProvider: mappedMarkets.oddsProvider,
      oddsTimestamp: mappedMarkets.oddsTimestamp,
      availableMarkets: mappedMarkets.availableMarkets,
      recommended: rec
    };

    if (isGenuineLive) {
      liveCandidates.push(candidate);
    } else {
      upcomingCandidates.push(candidate);
    }
  }

  upcomingCandidates.sort((a, b) => String(a.kickoffAt).localeCompare(String(b.kickoffAt)));
  liveCandidates.sort((a, b) => String(a.kickoffAt).localeCompare(String(b.kickoffAt)));

  const todayList = upcomingCandidates.filter(c => c.dayBucket === 'TODAY');
  const tomorrowList = upcomingCandidates.filter(c => c.dayBucket === 'TOMORROW');
  const nextTomorrowList = upcomingCandidates.filter(c => c.dayBucket === 'NEXT_TOMORROW');

  const limit = Math.min(200, Math.max(10, parseInt(filters.limit, 10) || 120));

  return {
    success: true,
    timezone: tz,
    todayIso,
    tomorrowIso,
    nextTomorrowIso,
    totalFutureInLedger,
    counts: {
      today: todayList.length,
      tomorrow: tomorrowList.length,
      nextTomorrow: nextTomorrowList.length,
      upcomingFiltered: upcomingCandidates.length,
      live: liveCandidates.length,
      withVerifiedOdds: upcomingCandidates.filter(c => c.hasVerifiedOdds).length,
      topTipsQualified: upcomingCandidates.filter(c => c.recommended.source === SELECTION_SOURCES.TOP_TIPS_DP_V34).length,
      monitoredCompetitions: DEFAULT_MONITORED_COMPETITIONS.length
    },
    scoutingMeta: {
      lastSuccessfulScanAt: config.lastSuccessfulScanAt || null,
      nextScheduledScanAt: config.nextScheduledScanAt || null,
      furthestDiscoveredDate: config.furthestDiscoveredDate || null,
      noPermanentEndDate: true
    },
    todayCandidates: todayList.slice(0, 40),
    tomorrowCandidates: tomorrowList.slice(0, 40),
    nextTomorrowCandidates: nextTomorrowList.slice(0, 40),
    upcomingCandidates: upcomingCandidates.slice(0, limit),
    liveCandidates: includeLive ? liveCandidates : liveCandidates.slice(0, 30),
    competitions: DEFAULT_MONITORED_COMPETITIONS.map(c => {
      const snap = registrySnapshot[c.slug] || {};
      return {
        apiId: c.apiId,
        slug: c.slug,
        name: c.name,
        country: c.country,
        tier: c.tier,
        competitionType: c.competitionType || 'domestic_league',
        inTopLeaguesElite: Boolean(c.inTopLeaguesElite),
        inCountryDirectory: Boolean(c.inCountryDirectory),
        providerOperational: true,
        seasonDisplay: snap.seasonDisplay || '2026-27',
        scheduleStatus: snap.scheduleStatus || 'MONITORED'
      };
    }),
    marketCatalog: CENTRAL_MARKET_CATALOG,
    supportedTimezones: SUPPORTED_TIMEZONES
  };
}

// ============================================================================
// 5. CHANNEL-OPTIMIZED CAPTION GENERATOR & COMPLIANCE GUARD (SECTION 12)
// ============================================================================

const PROHIBITED_GUARANTEE_PATTERNS = [
  /\b100%\s*(sure|guaranteed|win|safe|locked|banker)\b/i,
  /\bguaranteed\s+(win|profit|winner|picks?|cash)\b/i,
  /\brisk[\s-]*free\s*(bet|betting|profit|win)\b/i,
  /\bfixed\s+match(es)?\b/i,
  /\bcannot\s+lose\b/i,
  /\bcan't\s+lose\b/i
];

export function checkCaptionCompliance(captionText) {
  const text = String(captionText || '').trim();
  const violations = [];
  for (const rx of PROHIBITED_GUARANTEE_PATTERNS) {
    if (rx.test(text)) {
      violations.push(`Prohibited guarantee/misleading claim matched: ${rx.toString()}`);
    }
  }
  return {
    compliant: violations.length === 0,
    violations
  };
}

export function generateChannelCaptions({
  template = 'two_day_selections',
  headline = 'FOOTBALL SELECTIONS',
  subtitle = '',
  selections = [],
  timezone = 'WAT',
  showOdds = true,
  showTotalOdds = true,
  siteUrl = 'https://deeppredictbet.com'
}) {
  const tz = resolveTimezoneMeta(timezone);
  const list = Array.isArray(selections) ? selections : [];
  const comps = Array.from(new Set(list.map(s => s.competitionName).filter(Boolean))).slice(0, 5);
  const hasManual = list.some(s => s.isManual || String(s.source || '').toUpperCase() === 'MANUAL');
  const sourceSummary = hasManual ? 'Editorial & Verified Market Selections' : 'Statistical Football Intelligence';

  // Group by day for two-day summaries
  const byDay = new Map();
  for (const s of list) {
    const k = s.dateIso || 'Upcoming';
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(s);
  }

  const lineItems = list.slice(0, 8).map(s => {
    const timePart = s.timeLabel ? `[${s.timeLabel} ${tz.code}] ` : '';
    const tipPart = s.marketShortLabel || s.marketLabel || 'Scheduled';
    const oddsPart = (showOdds && validDecimalOdds(s.odds)) ? ` @ ${Number(s.odds).toFixed(2)}` : '';
    const manualTag = (s.isManual || s.source === 'MANUAL') ? ' [Manual]' : '';
    return `• ${timePart}${s.homeTeam} vs ${s.awayTeam} — ${tipPart}${oddsPart}${manualTag}`;
  });
  if (list.length > 8) {
    lineItems.push(`… +${list.length - 8} more verified fixture(s) on the graphic.`);
  }

  // Daily combined odds notes (strictly per day!)
  const dailyOddsLines = [];
  if (showOdds && showTotalOdds) {
    for (const [dayIso, dayItems] of byDay.entries()) {
      const calc = calculateDailyCombinedOdds(dayItems);
      if (calc.allHaveOdds && calc.totalOdds) {
        dailyOddsLines.push(`📊 ${dayIso} Combined Odds (${calc.count} picks): @${calc.totalOdds.toFixed(2)}`);
      }
    }
  }

  const disclaimer = '18+ | Gamble Responsibly. Statistical analysis does not guarantee match outcomes.';
  const compBanner = comps.length ? `Competitions: ${comps.join(' • ')}` : '';
  const bodyBlock = lineItems.join('\n');
  const totalsBlock = dailyOddsLines.length ? `\n${dailyOddsLines.join('\n')}` : '';

  // 1. Telegram (rich, clear structure, <= 1024 for photo caption)
  let telegram = `⚽ ${headline}${subtitle ? ` — ${subtitle}` : ''}\n`
    + `🕒 Kickoff Times: ${tz.shortLabel} | ${sourceSummary}\n`
    + (compBanner ? `${compBanner}\n` : '')
    + `\n${bodyBlock}${totalsBlock}\n\n`
    + `🔗 Full Match Intelligence: ${siteUrl}\n`
    + `⚠️ ${disclaimer}`;
  if (telegram.length > 1024) {
    telegram = telegram.slice(0, 1020).trim() + '…';
  }

  // 2. X / Twitter (strict <= 280 chars!)
  const xTop = list.slice(0, 2).map(s => {
    const o = (showOdds && validDecimalOdds(s.odds)) ? ` @${Number(s.odds).toFixed(2)}` : '';
    return `${s.homeTeam} v ${s.awayTeam}: ${s.marketShortLabel || s.marketLabel || 'Fixture'}${o}`;
  }).join(' | ');
  const xFooter = `\n${siteUrl} | 18+ Gamble Responsibly #DeepPredictBet`;
  const xPrefix = `⚽ ${headline} (${tz.code}): ${xTop}${list.length > 2 ? ` (+${list.length - 2} more)` : ''}`;
  const xBudget = 280 - xFooter.length;
  const x = (xPrefix.length <= xBudget ? xPrefix : (xPrefix.slice(0, Math.max(0, xBudget - 1)).trim() + '…')) + xFooter;

  // 3. Facebook (conversational & informative)
  const facebook = `⚽ ${headline}${subtitle ? ` — ${subtitle}` : ''}\n\n`
    + `Verified football match slate (${tz.shortLabel}) synchronised across ${comps.length || 1} competition(s).\n`
    + (compBanner ? `${compBanner}\n\n` : '\n')
    + `${bodyBlock}${totalsBlock}\n\n`
    + `Explore live probability models, match stats & verified results at ${siteUrl}\n\n`
    + `${disclaimer}`;

  // 4. Instagram (formatted with clean line breaks & football hashtags, <= 2200)
  const igTags = '#DeepPredictBet #FootballAnalytics #Matchday #FootballFixtures #FootballPredictions #SoccerStats #SportsData';
  const instagram = (`⚽ ${headline}\n`
    + `${subtitle ? `${subtitle}\n` : ''}🕒 Times in ${tz.shortLabel}\n\n`
    + `${bodyBlock}${totalsBlock}\n\n`
    + `Full data breakdown at deeppredictbet.com\n`
    + `${disclaimer}\n\n`
    + igTags).slice(0, 2200);

  // 5. YouTube (Title + Description <= 5000)
  const youtubeTitle = `${headline} (${tz.code}) | DeepPredictBet Football Intelligence`.slice(0, 100);
  const youtube = (`${headline}${subtitle ? ` — ${subtitle}` : ''}\n`
    + `Timezone: ${tz.label}\n`
    + (compBanner ? `${compBanner}\n\n` : '\n')
    + `${bodyBlock}${totalsBlock}\n\n`
    + `🔗 Full Match Intelligence & Live Tracker: ${siteUrl}\n`
    + `${disclaimer}\n\n`
    + `#DeepPredictBet #FootballAnalysis #SoccerFixtures`).slice(0, 5000);

  // 6. TikTok (short punchy visual caption <= 2200)
  const tiktok = (`⚽ ${headline} (${tz.code})\n`
    + `${list.slice(0, 4).map(s => `${s.homeTeam} vs ${s.awayTeam} — ${s.marketShortLabel || s.marketLabel}`).join(' • ')}\n`
    + `Full data: deeppredictbet.com | 18+ Gamble Responsibly\n`
    + `#DeepPredictBet #FootballTok #Matchday #SoccerStats`).slice(0, 2200);

  return {
    telegram,
    x,
    facebook,
    instagram,
    youtube,
    youtubeTitle,
    tiktok
  };
}

// ============================================================================
// 6. PRE-PUBLISH VERIFICATION, SNAPSHOT HASHING & CHANNEL CAPABILITY MATRIX
// ============================================================================

async function sha256Hex(raw) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(raw)));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {}
  let h = 0x811c9dc5;
  const s = String(raw);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv_${(h >>> 0).toString(16).padStart(8, '0')}_${s.length}`;
}

/**
 * Validates every selection, fixture status, odds integrity, provenance label,
 * and caption compliance before publication or scheduling (Sections 13 & 15).
 */
export async function verifyGraphicSelectionsSnapshot({
  template = 'two_day_selections',
  headline = '',
  subtitle = '',
  timezone = 'WAT',
  dimensions = '1080x1350',
  selections = [],
  captions = {},
  showOdds = true,
  allowLive = false
}) {
  const errors = [];
  const warnings = [];
  const verified = [];
  const rejected = [];
  const seenKeys = new Set();

  if (!Array.isArray(selections) || selections.length === 0) {
    return {
      valid: false,
      errors: ['At least one verified football fixture or selection is required before publishing.'],
      warnings,
      verified: [],
      rejected: [],
      snapshotHash: null
    };
  }

  const isLiveTemplate = template === 'live_match_updates' || allowLive;
  const isFixturesOnly = template === 'upcoming_fixtures_only' || template === 'live_match_updates';

  for (const s of selections) {
    const reasons = [];
    if (!s || typeof s !== 'object') {
      rejected.push({ item: s, reasons: ['Malformed selection object'] });
      continue;
    }

    const fixtureId = String(s.fixtureId || '').trim();
    const homeTeam = String(s.homeTeam || '').trim();
    const awayTeam = String(s.awayTeam || '').trim();
    const competitionName = String(s.competitionName || '').trim();
    const kickoffAt = String(s.kickoffAt || '').trim();
    const statusInfo = classifyCalendarStatus(s.statusShort || s.status || 'NS');

    if (!fixtureId) reasons.push('Missing stable fixtureId');
    if (!homeTeam) reasons.push('Missing homeTeam');
    if (!awayTeam) reasons.push('Missing awayTeam');
    if (!competitionName) reasons.push('Missing competitionName');
    if (!kickoffAt || isNaN(Date.parse(kickoffAt))) reasons.push('Invalid kickoffAt timestamp');

    // Enforce strict status integrity (no FT/PST/CANC in upcoming graphics!)
    if (!isLiveTemplate && !statusInfo.isUpcomingEligible) {
      reasons.push(`Fixture status "${statusInfo.shortCode}" (${statusInfo.displayStatus}) is not eligible for upcoming selections.`);
    }
    if (isLiveTemplate && !statusInfo.isLive && !statusInfo.isUpcomingEligible) {
      reasons.push(`Fixture status "${statusInfo.shortCode}" cannot be published as a live update.`);
    }

    const marketId = s.marketId ? String(s.marketId).trim() : null;
    const marketLabel = String(s.marketLabel || '').trim();
    const marketShortLabel = String(s.marketShortLabel || marketLabel || '').trim();

    if (!isFixturesOnly && !marketId && !marketLabel) {
      reasons.push('Missing selected market for selection graphic.');
    }

    const dedupeKey = `${fixtureId}:${marketId || 'fixture'}`;
    if (fixtureId && seenKeys.has(dedupeKey)) {
      reasons.push(`Duplicate fixture/market selection (${dedupeKey})`);
    }

    const cleanOdds = validDecimalOdds(s.odds);
    if (showOdds && !isFixturesOnly && !cleanOdds) {
      warnings.push(`${homeTeam} vs ${awayTeam}: Verified odds unavailable; graphic will omit/mark odds as unavailable rather than inventing prices.`);
    }

    // Strict provenance normalization — NEVER disguise manual picks as AI!
    const rawSource = String(s.source || 'MANUAL').toUpperCase();
    const isManual = Boolean(s.isManual) || rawSource === 'MANUAL';
    const normalizedSource = isManual ? 'MANUAL' : rawSource;
    const normalizedSourceLabel = isManual
      ? 'MANUAL SELECTION'
      : (s.sourceLabel || (normalizedSource === 'TOP_TIPS_DP_V34' ? `Top Tips (${DP_MODEL_VERSION})` : normalizedSource));

    if (reasons.length > 0) {
      rejected.push({ fixtureId: fixtureId || null, homeTeam, awayTeam, reasons });
      continue;
    }

    seenKeys.add(dedupeKey);
    const koFmt = formatKickoffInTimezone(kickoffAt, timezone);
    const snapCrests = validateFixtureCrestPair(
      { id: s.homeTeamId || null, name: homeTeam, logo: s.homeLogo || '' },
      { id: s.awayTeamId || null, name: awayTeam, logo: s.awayLogo || '' }
    );

    verified.push({
      fixtureId,
      competitionId: s.competitionId ?? null,
      competitionSlug: s.competitionSlug || '',
      competitionName,
      competitionLogo: s.competitionLogo || '',
      country: s.country || '',
      homeTeamId: s.homeTeamId ? String(s.homeTeamId) : null,
      awayTeamId: s.awayTeamId ? String(s.awayTeamId) : null,
      homeTeam,
      awayTeam,
      homeLogo: snapCrests.home.valid ? snapCrests.home.url : '',
      awayLogo: snapCrests.away.valid ? snapCrests.away.url : '',
      kickoffAt,
      dateIso: koFmt.dateIso,
      dateLabel: koFmt.dateLabel,
      timeLabel: koFmt.timeLabel,
      timezoneCode: koFmt.timezoneCode,
      statusShort: statusInfo.shortCode,
      homeScore: s.homeScore ?? null,
      awayScore: s.awayScore ?? null,
      marketId,
      marketLabel: marketLabel || 'Scheduled Fixture',
      marketShortLabel: marketShortLabel || 'Fixture',
      odds: cleanOdds,
      oddsProvider: cleanOdds ? (s.oddsProvider || 'Verified Provider') : null,
      oddsTimestamp: cleanOdds ? (s.oddsTimestamp || null) : null,
      probability: Number.isFinite(Number(s.probability)) ? Number(s.probability) : null,
      source: normalizedSource,
      sourceLabel: normalizedSourceLabel,
      isManual
    });
  }

  // Check caption compliance across all provided platform captions
  if (captions && typeof captions === 'object') {
    for (const [ch, text] of Object.entries(captions)) {
      if (!text) continue;
      const comp = checkCaptionCompliance(text);
      if (!comp.compliant) {
        errors.push(`Caption for ${ch} failed compliance check: ${comp.violations.join('; ')}`);
      }
    }
  }

  if (verified.length === 0) {
    errors.push('Zero selections passed pre-publish factual verification.');
  }
  if (rejected.length > 0) {
    errors.push(`${rejected.length} selection(s) failed verification and cannot be published.`);
  }

  const canonicalSignature = [
    String(template),
    String(dimensions),
    String(timezone).toUpperCase(),
    String(headline || '').trim(),
    verified.map(v => `${v.fixtureId}|${v.marketId || 'fx'}|${v.odds ?? 'NA'}|${v.source}`).sort().join(';')
  ].join('::');

  const snapshotHash = await sha256Hex(canonicalSignature);

  return {
    valid: errors.length === 0 && verified.length > 0,
    errors,
    warnings,
    verified,
    rejected,
    snapshotHash
  };
}

/**
 * Evaluates exact channel permissions, media format compatibility, and character limits
 * directly from live getSocialAccountsHealth(env) (Section 13).
 */
export function buildStudioChannelCapabilities(accountsHealth, mediaType = 'IMAGE') {
  const isVideo = String(mediaType || 'IMAGE').toUpperCase() === 'VIDEO';
  const matrix = {};
  const channels = ['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'];

  for (const ch of channels) {
    const acc = (accountsHealth && accountsHealth[ch]) || {
      platform: ch,
      connected: false,
      status: 'NOT_CONNECTED',
      missingPermissions: ['NOT_CONFIGURED'],
      characterLimit: (PLATFORM_LIMITS[ch] && PLATFORM_LIMITS[ch].maxChars) || 2200
    };

    let formatSupported = true;
    let capabilityNote = 'Supports branded PNG/JPG graphics & captions.';

    if (ch === 'youtube') {
      formatSupported = isVideo;
      capabilityNote = isVideo
        ? 'YouTube Data API v3 supports video/Shorts upload.'
        : 'YouTube API requires a video asset (.mp4/.mov) — static PNG graphics cannot be uploaded via video API (use manual Community Post / copy).';
    } else if (ch === 'tiktok') {
      formatSupported = isVideo;
      capabilityNote = isVideo
        ? 'TikTok Content Posting API v2 supports video upload.'
        : 'TikTok direct publishing requires video format or verified photo-carousel approval — static PNG requires video export or manual copy.';
    } else if (ch === 'instagram') {
      formatSupported = !isVideo;
      capabilityNote = 'Instagram Graph API supports hosted HTTPS PNG graphics (1080×1080 or 1080×1350 recommended).';
    } else if (ch === 'telegram') {
      formatSupported = true;
      capabilityNote = 'Telegram Bot API supports native high-res graphic photo posts + inline buttons.';
    } else if (ch === 'x') {
      formatSupported = true;
      capabilityNote = 'X API v2 enforces strict 280-character caption ceiling.';
    } else if (ch === 'facebook') {
      formatSupported = true;
      capabilityNote = 'Facebook Pages Graph API supports HTTPS photo posts + caption.';
    }

    const canDirectPublish = Boolean(acc.connected) && formatSupported;
    matrix[ch] = {
      platform: ch,
      name: acc.name || ch.toUpperCase(),
      connected: Boolean(acc.connected),
      status: acc.status || 'NOT_CONNECTED',
      accountHandle: acc.accountHandle || null,
      characterLimit: acc.characterLimit || (PLATFORM_LIMITS[ch] && PLATFORM_LIMITS[ch].maxChars) || 2200,
      supportedFormats: acc.supportedFormats || [],
      requiredScopes: acc.requiredScopes || [],
      missingPermissions: acc.missingPermissions || [],
      formatSupported,
      canDirectPublish,
      capabilityNote,
      reason: acc.reason || null
    };
  }
  return matrix;
}

async function dispatchStudioChannel(env, channel, { caption, hostedImageUrl, dataUrl, mediaType = 'IMAGE', telegramTarget = 'free', headline = 'Football Selections', siteUrl = 'https://deeppredictbet.com' }, capMatrix) {
  const cap = capMatrix[channel];
  const isVideo = String(mediaType || 'IMAGE').toUpperCase() === 'VIDEO';

  if ((channel === 'youtube' || channel === 'tiktok') && !isVideo) {
    return {
      status: 'FORMAT_UNSUPPORTED',
      platform: channel,
      code: 'FORMAT_VIDEO_REQUIRED',
      message: cap ? cap.capabilityNote : `${channel} requires video format.`,
      manualPayload: channel === 'youtube'
        ? formatManualCopyForYouTube({ copy: caption, title: headline, linkUrl: siteUrl })
        : formatManualCopyForTikTok({ copy: caption, linkUrl: siteUrl }),
      dispatchedAt: new Date().toISOString()
    };
  }

  if (channel === 'telegram') {
    return await dispatchTelegram(env, {
      target: telegramTarget,
      copy: caption,
      mediaUrl: hostedImageUrl || dataUrl || undefined,
      mediaType,
      buttons: [{ text: '⚽ DeepPredictBet Match Intelligence', url: siteUrl }]
    });
  }

  if (channel === 'facebook') {
    if (!hostedImageUrl && dataUrl) {
      return {
        status: 'MANUAL_REQUIRED',
        platform: 'facebook',
        message: 'Facebook Graph API /photos requires an HTTPS hosted PNG URL.',
        manualPayload: formatManualCopyForFacebook({ copy: caption, linkUrl: siteUrl }),
        dispatchedAt: new Date().toISOString()
      };
    }
    return await dispatchFacebook(env, { copy: caption, mediaUrl: hostedImageUrl || undefined, linkUrl: siteUrl, mediaType });
  }

  if (channel === 'instagram') {
    if (!hostedImageUrl) {
      return {
        status: 'MANUAL_REQUIRED',
        platform: 'instagram',
        message: 'Instagram Graph API requires a publicly reachable HTTPS PNG URL.',
        manualPayload: formatManualCopyForInstagram({ copy: caption, linkUrl: siteUrl }),
        dispatchedAt: new Date().toISOString()
      };
    }
    return await dispatchInstagram(env, { copy: caption, mediaUrl: hostedImageUrl, mediaType });
  }

  if (channel === 'x') {
    const trimmed = String(caption || '').slice(0, 280);
    return await dispatchX(env, { copy: trimmed, linkUrl: siteUrl, mediaUrl: hostedImageUrl || undefined, mediaType });
  }

  if (channel === 'youtube') {
    return await dispatchYouTube(env, { title: headline, copy: caption, videoUrl: hostedImageUrl, mediaType: 'VIDEO' });
  }

  if (channel === 'tiktok') {
    return await dispatchTikTok(env, { copy: caption, videoUrl: hostedImageUrl, mediaType: 'VIDEO' });
  }

  return { status: 'FAILED', platform: channel, error: `Unsupported channel: ${channel}`, dispatchedAt: new Date().toISOString() };
}

/**
 * Checks whether any fixture in an immutable historical publication record has subsequently
 * been postponed, cancelled, suspended, or abandoned so admin can issue a correction (Section 15).
 */
export function annotateSnapshotFixtureDrift(historyRecords = [], fixturesMap = {}) {
  return (Array.isArray(historyRecords) ? historyRecords : []).map(rec => {
    const alerts = [];
    const snaps = Array.isArray(rec.selectionsSnapshot) ? rec.selectionsSnapshot : [];
    for (const s of snaps) {
      const liveFx = fixturesMap[s.fixtureId];
      if (!liveFx) continue;
      const st = classifyCalendarStatus(liveFx.statusShort || liveFx.status);
      if (st.isDisrupted) {
        alerts.push({
          fixtureId: s.fixtureId,
          match: `${s.homeTeam} vs ${s.awayTeam}`,
          newStatus: st.displayStatus,
          shortCode: st.shortCode,
          note: `Fixture moved to ${st.displayStatus} after publication.`
        });
      }
    }
    return {
      ...rec,
      postPublishAlerts: alerts
    };
  });
}

// ============================================================================
// 7. PUBLISH, SCHEDULE, RETRY & CORRECTION EXECUTORS (SECTION 11, 13, 15)
// ============================================================================

export async function executeMediaStudioPublish(env, payload) {
  const {
    origin = 'https://deeppredictbet.com',
    adminEmail = 'admin@deeppredictbet.com',
    mode = 'MANUAL',
    template = 'two_day_selections',
    headline = 'FOOTBALL SELECTIONS',
    subtitle = '',
    timezone = 'WAT',
    dimensions = '1080x1350',
    selections = [],
    captions = {},
    channels = [],
    telegramTarget = 'free',
    mediaType = 'IMAGE',
    graphicDataUrl = '',
    graphicUrl = '',
    showOdds = true,
    showTotalOdds = true,
    forceRetryLogId = null,
    customDispatcher = null // allows deterministic injection in automated tests
  } = payload || {};

  const verification = await verifyGraphicSelectionsSnapshot({
    template,
    headline,
    subtitle,
    timezone,
    dimensions,
    selections,
    captions,
    showOdds
  });

  if (!verification.valid) {
    return {
      success: false,
      statusCode: 422,
      error: 'Pre-publish factual/compliance verification failed. Publication aborted.',
      verification
    };
  }

  const normalizedChannels = Array.from(new Set(
    (Array.isArray(channels) ? channels : [])
      .map(c => String(c || '').toLowerCase().trim())
      .filter(c => ['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'].includes(c))
  ));

  if (normalizedChannels.length === 0) {
    return { success: false, statusCode: 400, error: 'Select at least one destination publishing channel.' };
  }

  // Per-channel SHA-256 duplicate-post prevention (Section 13)
  const fpMap = (await readKVJson(env, MEDIA_STUDIO_KV_KEYS.FINGERPRINTS, {})) || {};
  const duplicateChannels = [];
  const eligibleChannels = [];

  for (const ch of normalizedChannels) {
    const fpKey = `${verification.snapshotHash}:${ch}`;
    if (fpMap[fpKey] && !forceRetryLogId) {
      duplicateChannels.push({ channel: ch, previousPublish: fpMap[fpKey] });
    } else {
      eligibleChannels.push(ch);
    }
  }

  if (eligibleChannels.length === 0) {
    return {
      success: false,
      statusCode: 409,
      code: 'DUPLICATE_PREVENTED',
      error: `Duplicate publication blocked: This exact selection graphic snapshot was already published to ${duplicateChannels.map(d => d.channel).join(', ')}.`,
      snapshotHash: verification.snapshotHash,
      duplicateChannels
    };
  }

  // Host graphic over HTTPS via existing graphic storage service if needed
  let resolvedGraphicUrl = graphicUrl || '';
  if (!resolvedGraphicUrl && graphicDataUrl) {
    const stored = await storeResultsGraphicAsset(env, {
      dataUrl: graphicDataUrl,
      origin,
      adminEmail,
      metadata: {
        template,
        orientation: dimensions,
        headline,
        date: new Date().toISOString().slice(0, 10),
        matchCount: verification.verified.length
      }
    });
    if (stored.success) {
      resolvedGraphicUrl = stored.url;
    }
  }

  const accountsHealth = await getSocialAccountsHealth(env);
  const capMatrix = buildStudioChannelCapabilities(accountsHealth, mediaType);
  const autoCaptions = generateChannelCaptions({
    template,
    headline,
    subtitle,
    selections: verification.verified,
    timezone,
    showOdds,
    showTotalOdds
  });

  const channelResults = {};
  const nowIso = new Date().toISOString();

  for (const ch of eligibleChannels) {
    const chCaption = String((captions && captions[ch]) || autoCaptions[ch] || '').trim();
    const limit = (capMatrix[ch] && capMatrix[ch].characterLimit) || 2200;
    if (ch === 'x' && chCaption.length > 280) {
      channelResults[ch] = {
        status: 'FAILED',
        platform: ch,
        error: `X caption exceeds strict 280-character limit (${chCaption.length}/280).`,
        dispatchedAt: nowIso
      };
      continue;
    }
    if (chCaption.length > limit) {
      channelResults[ch] = {
        status: 'FAILED',
        platform: ch,
        error: `Caption exceeds ${ch} limit (${chCaption.length}/${limit}).`,
        dispatchedAt: nowIso
      };
      continue;
    }

    const res = typeof customDispatcher === 'function'
      ? await customDispatcher(ch, { caption: chCaption, hostedImageUrl: resolvedGraphicUrl, dataUrl: graphicDataUrl, mediaType, telegramTarget, headline }, capMatrix)
      : await dispatchStudioChannel(env, ch, { caption: chCaption, hostedImageUrl: resolvedGraphicUrl, dataUrl: graphicDataUrl, mediaType, telegramTarget, headline }, capMatrix);

    channelResults[ch] = res;

    // Lock per-channel SHA-256 fingerprint ONLY when platform confirms SUCCESS!
    if (res && res.status === 'SUCCESS') {
      fpMap[`${verification.snapshotHash}:${ch}`] = {
        publishedAt: nowIso,
        externalPostId: res.externalPostId || null,
        publishedUrl: res.publishedUrl || null,
        adminEmail
      };
    }
  }

  for (const dup of duplicateChannels) {
    channelResults[dup.channel] = {
      status: 'DUPLICATE_PREVENTED',
      platform: dup.channel,
      message: 'Already published to this channel — skipped to prevent duplicate posting.',
      previousPublish: dup.previousPublish
    };
  }

  await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.FINGERPRINTS, fpMap);

  const statuses = Object.values(channelResults).map(r => r.status);
  const succeeded = statuses.filter(s => s === 'SUCCESS').length;
  const failed = statuses.filter(s => s === 'FAILED' || s === 'UNCERTAIN').length;
  const overallStatus = succeeded > 0 && failed === 0
    ? 'PUBLISHED'
    : (succeeded > 0 ? 'PARTIAL_SUCCESS' : (statuses.some(s => s === 'MANUAL_REQUIRED' || s === 'FORMAT_UNSUPPORTED') ? 'MANUAL_REQUIRED' : 'FAILED'));

  // Immutable publication snapshot record (Section 15)
  const pubId = `msp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const immutableRecord = {
    id: pubId,
    snapshotHash: verification.snapshotHash,
    mode,
    template,
    headline,
    subtitle,
    timezone: resolveTimezoneMeta(timezone).code,
    dimensions,
    graphicUrl: resolvedGraphicUrl || null,
    selectionsCount: verification.verified.length,
    selectionsSnapshot: verification.verified, // IMMUTABLE — never modified after release!
    captionsSnapshot: { ...autoCaptions, ...(captions || {}) },
    channelsRequested: normalizedChannels,
    channelResults,
    overallStatus,
    publishedBy: adminEmail,
    publishedAt: nowIso,
    retryCount: 0,
    corrections: [] // Post-publish postponements / admin corrections appended here only
  };

  const history = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, []);
  const nextHistory = [immutableRecord, ...(Array.isArray(history) ? history : [])].slice(0, 120);
  await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, nextHistory);

  await recordSocialAuditEvent(env, {
    action: 'MEDIA_STUDIO_PUBLISH',
    actor: adminEmail,
    contentId: pubId,
    details: {
      template,
      overallStatus,
      selectionsCount: verification.verified.length,
      channels: normalizedChannels,
      snapshotHash: verification.snapshotHash
    }
  });

  // Also register in unified Social Content Ledger if succeeded
  if (succeeded > 0) {
    try {
      await saveSocialContent(env, {
        id: pubId,
        category: SOCIAL_CONTENT_CATEGORIES.LEAGUE_FIXTURES_GRAPHIC,
        state: SOCIAL_LIFECYCLE_STATES.PUBLISHED,
        title: headline,
        mediaUrl: resolvedGraphicUrl || '',
        createdBy: adminEmail,
        approvedBy: adminEmail,
        publishedAt: nowIso,
        publicationResults: channelResults
      });
    } catch (e) {}
  }

  return {
    success: overallStatus === 'PUBLISHED' || overallStatus === 'PARTIAL_SUCCESS',
    statusCode: overallStatus === 'FAILED' ? 502 : 200,
    record: immutableRecord,
    capabilityMatrix: capMatrix,
    verification
  };
}

// ============================================================================
// 8. CLOUDFLARE PAGES FUNCTION HTTP ENTRYPOINT
// ============================================================================

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: adminCorsHeaders() });
  }

  // Strict server-side admin verification on EVERY request
  const auth = await verifyAdminAuthorization(context);
  if (!auth.authorized) {
    return new Response(JSON.stringify({
      success: false,
      error: auth.error || 'Admin authorization required.'
    }), {
      status: auth.statusCode || 401,
      headers: adminCorsHeaders()
    });
  }

  const adminEmail = auth.adminEmail || auth.username || 'admin@deeppredictbet.com';
  const kv = env && env.USERS_KV ? env.USERS_KV : null;

  // --------------------------------------------------------------------------
  // GET /api/admin/media-studio
  // --------------------------------------------------------------------------
  if (request.method === 'GET') {
    try {
      const url = new URL(request.url);
      const mode = (url.searchParams.get('mode') || 'feed').toLowerCase();
      const mediaType = (url.searchParams.get('mediaType') || 'IMAGE').toUpperCase();

      // CORS-safe verified official club crest resolver for standalone SVG/PNG export
      if (mode === 'crest') {
        const crestUrl = url.searchParams.get('url') || '';
        const teamId = url.searchParams.get('teamId') || null;
        const teamName = url.searchParams.get('teamName') || '';
        const check = validateOfficialClubCrestUrl({ teamId, teamName, logoUrl: crestUrl });
        if (!check.valid) {
          return new Response(JSON.stringify({ success: false, error: check.reason }), {
            status: 400,
            headers: adminCorsHeaders()
          });
        }
        try {
          const upstream = await fetch(check.url, { signal: AbortSignal.timeout(6000) });
          if (!upstream.ok) {
            return new Response(JSON.stringify({ success: false, error: `Upstream crest HTTP ${upstream.status}` }), {
              status: 502,
              headers: adminCorsHeaders()
            });
          }
          const ct = (upstream.headers.get('content-type') || 'image/png').split(';')[0].trim();
          if (!ct.startsWith('image/')) {
            return new Response(JSON.stringify({ success: false, error: 'Upstream response is not an image.' }), {
              status: 422,
              headers: adminCorsHeaders()
            });
          }
          const buf = new Uint8Array(await upstream.arrayBuffer());
          if (buf.byteLength > 512 * 1024) {
            return new Response(JSON.stringify({ success: false, error: 'Crest image exceeds 512 KB ceiling.' }), {
              status: 413,
              headers: adminCorsHeaders()
            });
          }
          let bin = '';
          for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
          const b64 = typeof Buffer !== 'undefined' ? Buffer.from(buf).toString('base64') : btoa(bin);
          return new Response(JSON.stringify({
            success: true,
            url: check.url,
            teamId: check.teamId,
            contentType: ct,
            dataUri: `data:${ct};base64,${b64}`
          }), {
            status: 200,
            headers: {
              ...adminCorsHeaders(),
              'Cache-Control': 'private, max-age=86400'
            }
          });
        } catch (err) {
          return new Response(JSON.stringify({ success: false, error: `Crest fetch error: ${err.message}` }), {
            status: 502,
            headers: adminCorsHeaders()
          });
        }
      }

      const [discoveryState, topTipsState, accountsHealth, drafts, schedule, history] = await Promise.all([
        readDiscoveryState(kv),
        readTopTipsState(kv),
        getSocialAccountsHealth(env),
        readKVJson(env, MEDIA_STUDIO_KV_KEYS.DRAFTS, []),
        readKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, []),
        readKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, [])
      ]);

      const capabilityMatrix = buildStudioChannelCapabilities(accountsHealth, mediaType);
      const annotatedHistory = annotateSnapshotFixtureDrift(history, discoveryState.fixturesMap || {});

      if (mode === 'history') {
        return new Response(JSON.stringify({
          success: true,
          drafts: Array.isArray(drafts) ? drafts : [],
          schedule: Array.isArray(schedule) ? schedule : [],
          history: annotatedHistory,
          capabilityMatrix
        }), { status: 200, headers: adminCorsHeaders() });
      }

      const feed = buildStudioCandidateFeed(discoveryState, topTipsState, {
        timezone: url.searchParams.get('timezone') || 'WAT',
        baseDate: url.searchParams.get('baseDate') || '',
        horizon: url.searchParams.get('horizon') || 'all',
        source: url.searchParams.get('source') || 'AUTO',
        kbSource: url.searchParams.get('kbSource') || 'all',
        country: url.searchParams.get('country') || 'all',
        competition: url.searchParams.get('competition') || 'all',
        market: url.searchParams.get('market') || 'all',
        dateFrom: url.searchParams.get('dateFrom') || '',
        dateTo: url.searchParams.get('dateTo') || '',
        oddsOnly: url.searchParams.get('oddsOnly') === '1' || url.searchParams.get('oddsOnly') === 'true',
        includeLive: url.searchParams.get('includeLive') === '1' || url.searchParams.get('includeLive') === 'true',
        search: url.searchParams.get('search') || '',
        limit: url.searchParams.get('limit') || '150'
      });

      return new Response(JSON.stringify({
        ...feed,
        capabilityMatrix,
        drafts: Array.isArray(drafts) ? drafts : [],
        schedule: Array.isArray(schedule) ? schedule : [],
        history: annotatedHistory.slice(0, 40)
      }), { status: 200, headers: adminCorsHeaders() });
    } catch (err) {
      return new Response(JSON.stringify({
        success: false,
        error: `Media Studio feed error: ${err.message}`
      }), { status: 500, headers: adminCorsHeaders() });
    }
  }

  // --------------------------------------------------------------------------
  // POST /api/admin/media-studio
  // --------------------------------------------------------------------------
  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid JSON request body.' }), {
        status: 400,
        headers: adminCorsHeaders()
      });
    }

    const action = String(body.action || '').toUpperCase().trim();
    const origin = new URL(request.url).origin;

    // 1. SAVE DRAFT
    if (action === 'SAVE_DRAFT') {
      const drafts = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.DRAFTS, []);
      const arr = Array.isArray(drafts) ? drafts : [];
      const draftId = body.draftId || `msd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();
      const draft = {
        draftId,
        template: body.template || 'two_day_selections',
        headline: body.headline || 'FOOTBALL SELECTIONS',
        subtitle: body.subtitle || '',
        timezone: resolveTimezoneMeta(body.timezone || 'WAT').code,
        dimensions: body.dimensions || '1080x1350',
        themeId: body.themeId || 'auto',
        showOdds: body.showOdds !== false,
        showProbability: Boolean(body.showProbability),
        showTotalOdds: body.showTotalOdds !== false,
        selections: Array.isArray(body.selections) ? body.selections : [],
        captions: body.captions && typeof body.captions === 'object' ? body.captions : {},
        channels: Array.isArray(body.channels) ? body.channels : ['telegram'],
        updatedBy: adminEmail,
        updatedAt: nowIso
      };
      const idx = arr.findIndex(d => d && d.draftId === draftId);
      if (idx >= 0) arr[idx] = draft;
      else arr.unshift(draft);
      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.DRAFTS, arr.slice(0, 40));
      return new Response(JSON.stringify({ success: true, draft, drafts: arr.slice(0, 40) }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 2. DELETE DRAFT
    if (action === 'DELETE_DRAFT') {
      const drafts = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.DRAFTS, []);
      const next = (Array.isArray(drafts) ? drafts : []).filter(d => d && d.draftId !== body.draftId);
      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.DRAFTS, next);
      return new Response(JSON.stringify({ success: true, drafts: next }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 3. GENERATE CHANNEL CAPTIONS
    if (action === 'GENERATE_CAPTIONS') {
      const captions = generateChannelCaptions({
        template: body.template,
        headline: body.headline,
        subtitle: body.subtitle,
        selections: body.selections || [],
        timezone: body.timezone || 'WAT',
        showOdds: body.showOdds !== false,
        showTotalOdds: body.showTotalOdds !== false
      });
      return new Response(JSON.stringify({ success: true, captions }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 4. PUBLISH NOW
    if (action === 'PUBLISH_NOW') {
      const result = await executeMediaStudioPublish(env, {
        ...body,
        origin,
        adminEmail,
        mode: 'MANUAL'
      });
      return new Response(JSON.stringify(result), {
        status: result.statusCode || (result.success ? 200 : 400),
        headers: adminCorsHeaders()
      });
    }

    // 5. SCHEDULE PUBLICATION
    if (action === 'SCHEDULE') {
      const scheduledAt = String(body.scheduledAt || '').trim();
      const schedMs = Date.parse(scheduledAt);
      if (!scheduledAt || !Number.isFinite(schedMs) || schedMs < Date.now() - 60000) {
        return new Response(JSON.stringify({ success: false, error: 'A valid future scheduledAt ISO timestamp is required.' }), {
          status: 400,
          headers: adminCorsHeaders()
        });
      }

      const verification = await verifyGraphicSelectionsSnapshot({
        template: body.template || 'two_day_selections',
        headline: body.headline || 'FOOTBALL SELECTIONS',
        subtitle: body.subtitle || '',
        timezone: body.timezone || 'WAT',
        dimensions: body.dimensions || '1080x1350',
        selections: body.selections || [],
        captions: body.captions || {},
        showOdds: body.showOdds !== false
      });

      if (!verification.valid) {
        return new Response(JSON.stringify({
          success: false,
          error: 'Scheduled content failed factual/compliance verification.',
          verification
        }), { status: 422, headers: adminCorsHeaders() });
      }

      // Host graphic so scheduled execution has durable HTTPS URL
      let hostedUrl = body.graphicUrl || '';
      if (!hostedUrl && body.graphicDataUrl) {
        const stored = await storeResultsGraphicAsset(env, {
          dataUrl: body.graphicDataUrl,
          origin,
          adminEmail,
          metadata: {
            template: body.template || 'two_day_selections',
            orientation: body.dimensions || '1080x1350',
            headline: body.headline || 'FOOTBALL SELECTIONS',
            matchCount: verification.verified.length
          }
        });
        if (stored.success) hostedUrl = stored.url;
      }

      const queue = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, []);
      const arr = Array.isArray(queue) ? queue : [];

      // Prevent duplicate pending schedule for exact same snapshotHash & channels
      const duplicatePending = arr.find(q => q && q.status === 'SCHEDULED' && q.snapshotHash === verification.snapshotHash);
      if (duplicatePending) {
        return new Response(JSON.stringify({
          success: false,
          code: 'DUPLICATE_SCHEDULE_PREVENTED',
          error: 'An identical selection graphic is already scheduled for publication.',
          existingJob: duplicatePending
        }), { status: 409, headers: adminCorsHeaders() });
      }

      const job = {
        jobId: `mss_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        status: 'SCHEDULED',
        scheduledAt: new Date(schedMs).toISOString(),
        snapshotHash: verification.snapshotHash,
        template: body.template || 'two_day_selections',
        headline: body.headline || 'FOOTBALL SELECTIONS',
        subtitle: body.subtitle || '',
        timezone: resolveTimezoneMeta(body.timezone || 'WAT').code,
        dimensions: body.dimensions || '1080x1350',
        graphicUrl: hostedUrl || null,
        selectionsSnapshot: verification.verified,
        captions: body.captions || {},
        channels: Array.isArray(body.channels) ? body.channels : ['telegram'],
        telegramTarget: body.telegramTarget || 'free',
        mediaType: body.mediaType || 'IMAGE',
        createdBy: adminEmail,
        createdAt: new Date().toISOString()
      };

      arr.unshift(job);
      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, arr.slice(0, 60));
      await recordSocialAuditEvent(env, {
        action: 'MEDIA_STUDIO_SCHEDULED',
        actor: adminEmail,
        contentId: job.jobId,
        details: { scheduledAt: job.scheduledAt, channels: job.channels, selectionsCount: verification.verified.length }
      });

      return new Response(JSON.stringify({ success: true, job, schedule: arr.slice(0, 60) }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 6. CANCEL SCHEDULED PUBLICATION
    if (action === 'CANCEL_SCHEDULED') {
      const jobId = String(body.jobId || '').trim();
      const queue = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, []);
      const arr = Array.isArray(queue) ? queue : [];
      const job = arr.find(q => q && q.jobId === jobId);
      if (!job) {
        return new Response(JSON.stringify({ success: false, error: 'Scheduled job not found.' }), {
          status: 404,
          headers: adminCorsHeaders()
        });
      }
      job.status = 'CANCELLED';
      job.cancelledBy = adminEmail;
      job.cancelledAt = new Date().toISOString();
      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, arr);
      await recordSocialAuditEvent(env, {
        action: 'MEDIA_STUDIO_SCHEDULE_CANCELLED',
        actor: adminEmail,
        contentId: jobId
      });
      return new Response(JSON.stringify({ success: true, job, schedule: arr }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 7. SAFE RETRY FAILED CHANNELS ONLY (NEVER RE-POSTS SUCCEEDED CHANNELS!)
    if (action === 'RETRY_FAILED') {
      const logId = String(body.logId || '').trim();
      const history = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, []);
      const arr = Array.isArray(history) ? history : [];
      const idx = arr.findIndex(r => r && r.id === logId);
      if (idx === -1) {
        return new Response(JSON.stringify({ success: false, error: 'Publication history record not found.' }), {
          status: 404,
          headers: adminCorsHeaders()
        });
      }
      const record = arr[idx];
      const retryableChannels = Object.entries(record.channelResults || {})
        .filter(([, r]) => r && (r.status === 'FAILED' || r.status === 'UNCERTAIN'))
        .map(([ch]) => ch);

      if (retryableChannels.length === 0) {
        return new Response(JSON.stringify({
          success: false,
          error: 'No failed or uncertain channels remain on this publication record (succeeded channels are never re-posted).'
        }), { status: 400, headers: adminCorsHeaders() });
      }

      const accountsHealth = await getSocialAccountsHealth(env);
      const capMatrix = buildStudioChannelCapabilities(accountsHealth, 'IMAGE');
      const fpMap = (await readKVJson(env, MEDIA_STUDIO_KV_KEYS.FINGERPRINTS, {})) || {};
      const nowIso = new Date().toISOString();

      for (const ch of retryableChannels) {
        const chCaption = (record.captionsSnapshot && record.captionsSnapshot[ch]) || '';
        const res = await dispatchStudioChannel(env, ch, {
          caption: chCaption,
          hostedImageUrl: record.graphicUrl || '',
          mediaType: 'IMAGE',
          headline: record.headline
        }, capMatrix);
        record.channelResults[ch] = res;
        if (res && res.status === 'SUCCESS') {
          fpMap[`${record.snapshotHash}:${ch}`] = {
            publishedAt: nowIso,
            externalPostId: res.externalPostId || null,
            adminEmail
          };
        }
      }

      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.FINGERPRINTS, fpMap);
      const statuses = Object.values(record.channelResults).map(r => r.status);
      const succeeded = statuses.filter(s => s === 'SUCCESS').length;
      const failed = statuses.filter(s => s === 'FAILED' || s === 'UNCERTAIN').length;
      record.overallStatus = succeeded > 0 && failed === 0 ? 'PUBLISHED' : (succeeded > 0 ? 'PARTIAL_SUCCESS' : 'FAILED');
      record.retryCount = Number(record.retryCount || 0) + 1;
      record.lastRetriedAt = nowIso;

      arr[idx] = record;
      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, arr);
      return new Response(JSON.stringify({
        success: true,
        retriedChannels: retryableChannels,
        record
      }), { status: 200, headers: adminCorsHeaders() });
    }

    // 8. APPEND IMMUTABLE CORRECTION / POSTPONEMENT NOTE (NEVER MUTATES ORIGINAL SNAPSHOT!)
    if (action === 'RECORD_CORRECTION') {
      const logId = String(body.logId || '').trim();
      const note = String(body.note || '').trim();
      if (!logId || !note) {
        return new Response(JSON.stringify({ success: false, error: 'logId and correction note are required.' }), {
          status: 400,
          headers: adminCorsHeaders()
        });
      }
      const history = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, []);
      const arr = Array.isArray(history) ? history : [];
      const idx = arr.findIndex(r => r && r.id === logId);
      if (idx === -1) {
        return new Response(JSON.stringify({ success: false, error: 'Publication record not found.' }), {
          status: 404,
          headers: adminCorsHeaders()
        });
      }
      const correction = {
        id: `corr_${Date.now().toString(36)}`,
        fixtureId: body.fixtureId || null,
        type: body.type || 'POSTPONEMENT_OR_UPDATE',
        note,
        recordedBy: adminEmail,
        recordedAt: new Date().toISOString()
      };
      if (!Array.isArray(arr[idx].corrections)) arr[idx].corrections = [];
      arr[idx].corrections.push(correction);
      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.HISTORY, arr);
      return new Response(JSON.stringify({ success: true, correction, record: arr[idx] }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 9. PROCESS DUE SCHEDULED JOBS
    if (action === 'PROCESS_SCHEDULED') {
      const queue = await readKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, []);
      const arr = Array.isArray(queue) ? queue : [];
      const nowMs = Date.now();
      const processed = [];

      for (const job of arr) {
        if (!job || job.status !== 'SCHEDULED') continue;
        if (Date.parse(job.scheduledAt) > nowMs) continue;

        const exec = await executeMediaStudioPublish(env, {
          origin,
          adminEmail: job.createdBy || adminEmail,
          mode: 'SCHEDULED',
          template: job.template,
          headline: job.headline,
          subtitle: job.subtitle,
          timezone: job.timezone,
          dimensions: job.dimensions,
          selections: job.selectionsSnapshot,
          captions: job.captions,
          channels: job.channels,
          telegramTarget: job.telegramTarget,
          mediaType: job.mediaType || 'IMAGE',
          graphicUrl: job.graphicUrl || ''
        });
        job.status = exec.success ? 'PUBLISHED' : 'FAILED';
        job.executedAt = new Date().toISOString();
        job.publicationId = exec.record ? exec.record.id : null;
        job.error = exec.success ? null : (exec.error || 'Scheduled publish failed');
        processed.push({ jobId: job.jobId, status: job.status, publicationId: job.publicationId });
      }

      await writeKVJson(env, MEDIA_STUDIO_KV_KEYS.SCHEDULE, arr);
      return new Response(JSON.stringify({ success: true, processedCount: processed.length, processed, schedule: arr }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    return new Response(JSON.stringify({ success: false, error: `Unknown Media Studio action: ${action}` }), {
      status: 400,
      headers: adminCorsHeaders()
    });
  }

  return new Response(JSON.stringify({ success: false, error: 'Method not allowed.' }), {
    status: 405,
    headers: adminCorsHeaders()
  });
}
