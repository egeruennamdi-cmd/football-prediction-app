/**
 * DeepPredictBet — Automated Football Results Graphics Publisher & Governance API
 * Route: /api/admin/results-publisher
 *
 * Strictly protected by centralized server-side verifyAdminAuthorization()
 * (or x-cron-secret for scheduled background sweeps).
 *
 * Reuses existing Omni-Channel Social Media Integrations & Connection Health:
 * - functions/api/social/_socialAdapters.js (getSocialAccountsHealth + platform dispatchers)
 * - functions/api/social/_socialKv.js (KV persistence, audit log, content model)
 * - functions/api/results/graphic.js (HTTPS hosting for generated PNG/SVG graphics)
 *
 * Key Guarantees:
 * 1. Never assumes a connected account supports every content format (explicit IMAGE vs VIDEO matrix).
 * 2. Strict server-side Results Data Verification before manual, scheduled, or automatic publish.
 * 3. SHA-256 idempotency fingerprinting prevents duplicate posts across retries or double-clicks.
 * 4. Automatic publishing is DISABLED BY DEFAULT and guarded by a Global Emergency Stop.
 * 5. Safe retry handling (only failed/uncertain channels are retried; never re-posts successful channels).
 */

import { verifyAdminAuthorization, adminCorsHeaders } from '../integrations/telegram/_adminAuth.js';
import {
  readKVJson,
  writeKVJson,
  recordSocialAuditEvent,
  saveSocialContent,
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

const KV_KEY_RESULTS_LOGS = 'results_publisher_logs';
const KV_KEY_RESULTS_SCHEDULE = 'results_publisher_schedule_queue';
const KV_KEY_RESULTS_AUTOMATION = 'results_publisher_automation_config';
const KV_KEY_RESULTS_FINGERPRINTS = 'results_publisher_fingerprints';
const KV_KEY_GRAPHICS_INDEX = 'results_graphics_recent_index';

const COMPLETED_STATUS_CODES = ['FT', 'AET', 'PEN'];
const SCHEDULED_STATUS_CODES = ['NS', 'TBD'];
const NON_COMPLETED_STATUS_CODES = ['NS', 'TBD', '1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'PST', 'ABD', 'SUSP', 'CANC', 'INT', 'WO', 'AWD'];
const MAX_SCHEDULE_RETRIES = 3;

export const DEFAULT_AUTOMATION_CONFIG = {
  autoPublishEnabled: false, // MANDATORY: disabled by default
  emergencyStop: false,
  allowedCompetitions: [
    'Premier League',
    'LaLiga',
    'Serie A',
    'Bundesliga',
    'Ligue 1',
    'UEFA Champions League',
    'UEFA Europa League',
    'UEFA Conference League',
    'Saudi Pro League'
  ],
  defaultTemplate: 'multi_competition_daily',
  defaultOrientation: 'portrait_4_5',
  defaultChannels: ['telegram'],
  minMatchesRequired: 1,
  updatedAt: null,
  updatedBy: null
};

/**
 * Computes deterministic SHA-256 hex digest for idempotent duplicate-post prevention
 */
export async function computeGraphicIdempotencyHash({ graphicType = 'RESULTS', date, template, orientation, matches, caption }) {
  const isFixtures = String(graphicType || 'RESULTS').toUpperCase() === 'LEAGUE_FIXTURES';
  const canonicalMatches = (Array.isArray(matches) ? matches : [])
    .map(m => isFixtures
      ? `${m.fixtureId || m.matchId}|${m.kickoffAt || ''}|${String(m.status || '').toUpperCase()}`
      : `${m.matchId}|${m.homeScore}-${m.awayScore}|${String(m.status || '').toUpperCase()}`)
    .sort()
    .join(';');

  const raw = [
    String(graphicType || 'RESULTS').toUpperCase(),
    String(date || ''),
    String(template || 'multi_competition_daily'),
    String(orientation || 'portrait_4_5'),
    canonicalMatches,
    String(caption || '').trim().slice(0, 240)
  ].join('::');

  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(raw);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {}

  // Deterministic fallback hash if SubtleCrypto is unavailable
  let h1 = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h1 ^= raw.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fnv_${(h1 >>> 0).toString(16).padStart(8, '0')}_${raw.length}`;
}

/**
 * Server-side Results Data Verification Engine
 * Rejects incomplete, postponed, abandoned, live, duplicate, or malformed matches.
 */
export function verifyMatchesForPublication(matches = []) {
  const verified = [];
  const rejected = [];
  const seenIds = new Set();

  if (!Array.isArray(matches) || matches.length === 0) {
    return {
      valid: false,
      verified: [],
      rejected: [{ reason: 'No matches supplied for results graphic publication.' }],
      errors: ['At least one verified completed match is required.']
    };
  }

  for (const m of matches) {
    const reasons = [];
    if (!m || typeof m !== 'object') {
      rejected.push({ match: m, reasons: ['Malformed match entry'] });
      continue;
    }

    const matchId = String(m.matchId || m.id || '').trim();
    const homeTeam = String(m.homeTeam || m.home || '').trim();
    const awayTeam = String(m.awayTeam || m.away || '').trim();
    const competition = String(m.competition || m.league || '').trim();
    const status = String(m.status || m.statusShort || '').trim().toUpperCase();
    const homeScore = m.homeScore !== undefined && m.homeScore !== null ? Number(m.homeScore) : NaN;
    const awayScore = m.awayScore !== undefined && m.awayScore !== null ? Number(m.awayScore) : NaN;

    if (!matchId) reasons.push('Missing stable matchId');
    if (matchId && seenIds.has(matchId)) reasons.push(`Duplicate matchId (${matchId})`);
    if (!homeTeam) reasons.push('Missing homeTeam');
    if (!awayTeam) reasons.push('Missing awayTeam');
    if (!competition) reasons.push('Missing competition');
    if (!Number.isInteger(homeScore) || homeScore < 0) reasons.push('Unverified or non-integer homeScore');
    if (!Number.isInteger(awayScore) || awayScore < 0) reasons.push('Unverified or non-integer awayScore');

    if (!COMPLETED_STATUS_CODES.includes(status)) {
      const label = NON_COMPLETED_STATUS_CODES.includes(status)
        ? `Match status "${status}" is not completed (only FT, AET, PEN are eligible)`
        : `Unknown or unconfirmed match status "${status || 'EMPTY'}"`;
      reasons.push(label);
    }

    if (reasons.length > 0) {
      rejected.push({ matchId: matchId || null, homeTeam, awayTeam, status, reasons });
      continue;
    }

    seenIds.add(matchId);
    verified.push({
      matchId,
      homeTeam,
      awayTeam,
      competition,
      homeScore,
      awayScore,
      status,
      kickoffAt: m.kickoffAt || m.date || null,
      scoreSignature: `${matchId}:${homeScore}-${awayScore}:${status}`
    });
  }

  const errors = [];
  if (verified.length === 0) {
    errors.push('Zero matches passed server-side Full-Time verification.');
  }
  if (rejected.length > 0) {
    errors.push(`${rejected.length} match(es) failed verification and cannot be published as Full-Time results.`);
  }

  return {
    valid: verified.length > 0 && rejected.length === 0,
    verified,
    rejected,
    errors
  };
}

/**
 * Server-side Upcoming Fixtures Data Verification Engine (Section 7)
 * Accepts ONLY verified scheduled fixtures (NS / TBD) with valid fixtureId, teams, competition & kickoffAt.
 * Strictly rejects PST, CANC, ABD, SUSP, LIVE, FT/AET/PEN, duplicates, or malformed records.
 */
export function verifyFixturesForPublication(fixtures = []) {
  const verified = [];
  const rejected = [];
  const seenIds = new Set();

  if (!Array.isArray(fixtures) || fixtures.length === 0) {
    return {
      valid: false,
      verified: [],
      rejected: [{ reason: 'No upcoming fixtures supplied for publication.' }],
      errors: ['At least one verified scheduled fixture is required.']
    };
  }

  for (const f of fixtures) {
    const reasons = [];
    if (!f || typeof f !== 'object') {
      rejected.push({ fixture: f, reasons: ['Malformed fixture entry'] });
      continue;
    }

    const fixtureId = String(f.fixtureId || f.matchId || f.id || '').trim();
    const homeTeam = String(f.homeTeam || f.home || '').trim();
    const awayTeam = String(f.awayTeam || f.away || '').trim();
    const competition = String(f.competition || f.league || '').trim();
    const status = String(f.status || f.statusShort || '').trim().toUpperCase();
    const kickoffAt = f.kickoffAt || f.date || '';

    if (!fixtureId) reasons.push('Missing stable fixtureId');
    if (fixtureId && seenIds.has(fixtureId)) reasons.push(`Duplicate fixtureId (${fixtureId})`);
    if (!homeTeam) reasons.push('Missing homeTeam');
    if (!awayTeam) reasons.push('Missing awayTeam');
    if (!competition) reasons.push('Missing competition');
    if (!kickoffAt || isNaN(Date.parse(kickoffAt))) reasons.push('Missing or invalid kickoffAt timestamp');
    if (!SCHEDULED_STATUS_CODES.includes(status)) {
      reasons.push(`Fixture status "${status || 'EMPTY'}" is not scheduled (only NS / TBD are eligible for Upcoming Fixtures graphics)`);
    }

    if (reasons.length > 0) {
      rejected.push({ fixtureId: fixtureId || null, homeTeam, awayTeam, status, reasons });
      continue;
    }

    seenIds.add(fixtureId);
    verified.push({
      fixtureId,
      matchId: fixtureId,
      homeTeam,
      awayTeam,
      competition,
      status,
      kickoffAt,
      round: f.round || null,
      venue: f.venue || null
    });
  }

  const errors = [];
  if (verified.length === 0) errors.push('Zero fixtures passed server-side Upcoming Schedule verification.');
  if (rejected.length > 0) errors.push(`${rejected.length} fixture(s) failed verification and cannot be published as upcoming fixtures.`);

  return {
    valid: verified.length > 0 && rejected.length === 0,
    verified,
    rejected,
    errors
  };
}

/**
 * Truthful Per-Channel Format & Publishing Capability Matrix.
 * Explicitly checks BOTH account connection AND whether the channel API permits static IMAGE graphics vs VIDEO.
 */
export function buildChannelCapabilityMatrix(accountsHealth = {}, mediaType = 'IMAGE') {
  const isVideo = String(mediaType || 'IMAGE').toUpperCase() === 'VIDEO';
  const platforms = ['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'];
  const matrix = {};

  for (const key of platforms) {
    const h = accountsHealth[key] || { connected: false, status: 'DISCONNECTED', mode: 'MANUAL_ASSISTED' };
    const connected = !!h.connected;

    if (key === 'telegram') {
      matrix[key] = {
        platform: 'telegram',
        label: 'Telegram',
        connected,
        status: h.status || (connected ? 'CONNECTED' : 'DISCONNECTED'),
        supportsImage: true,
        supportsVideo: true,
        canAutoPublishCurrentFormat: connected,
        publishCapability: connected ? 'API_IMAGE_READY' : 'DISCONNECTED',
        capabilityNote: connected
          ? 'Verified Telegram Bot API supports PNG photo + HTML caption dispatch.'
          : 'Telegram bot token or channel ID not configured.'
      };
    } else if (key === 'facebook') {
      matrix[key] = {
        platform: 'facebook',
        label: 'Facebook Pages',
        connected,
        status: h.status || (connected ? 'CONNECTED' : 'DISCONNECTED'),
        supportsImage: true,
        supportsVideo: true,
        canAutoPublishCurrentFormat: connected,
        publishCapability: connected ? 'API_IMAGE_READY' : 'DISCONNECTED',
        capabilityNote: connected
          ? 'Facebook Graph API /photos supports HTTPS-hosted PNG results graphics.'
          : 'Connect Facebook Page in Omni-Channel Integrations to enable automated photo posting.'
      };
    } else if (key === 'instagram') {
      matrix[key] = {
        platform: 'instagram',
        label: 'Instagram',
        connected,
        status: h.status || (connected ? 'CONNECTED' : 'DISCONNECTED'),
        supportsImage: true,
        supportsVideo: true,
        canAutoPublishCurrentFormat: connected,
        publishCapability: connected ? 'API_IMAGE_READY' : 'DISCONNECTED',
        capabilityNote: connected
          ? 'Instagram Content Publishing API supports HTTPS-hosted PNG/JPEG feed graphics.'
          : 'Connect Instagram Business Account to enable automated feed publishing.'
      };
    } else if (key === 'x') {
      matrix[key] = {
        platform: 'x',
        label: 'X (Twitter)',
        connected,
        status: h.status || (connected ? 'CONNECTED' : 'DISCONNECTED'),
        supportsImage: false,
        supportsTextWithGraphicLink: true,
        supportsVideo: false,
        canAutoPublishCurrentFormat: connected,
        publishCapability: connected ? 'API_TEXT_AND_LINK_READY' : 'DISCONNECTED',
        capabilityNote: connected
          ? 'X API v2 posts verified 280-char caption with DeepPredictBet results link (attach downloaded PNG for native media card if v1.1 media scope is inactive).'
          : 'Connect X OAuth 2.0 credentials or use one-click manual copy + PNG download.'
      };
    } else if (key === 'youtube') {
      matrix[key] = {
        platform: 'youtube',
        label: 'YouTube',
        connected,
        status: h.status || (connected ? 'CONNECTED' : 'DISCONNECTED'),
        supportsImage: false,
        supportsVideo: true,
        canAutoPublishCurrentFormat: connected && isVideo,
        publishCapability: !connected
          ? 'DISCONNECTED'
          : (isVideo ? 'API_VIDEO_READY' : 'FORMAT_VIDEO_REQUIRED'),
        capabilityNote: !connected
          ? 'YouTube Data API v3 requires OAuth connection and video format (.mp4).'
          : (isVideo
            ? 'YouTube Data API v3 ready for video upload.'
            : 'Connected for video uploads only — YouTube Data API does not support static PNG Community posts; export graphic manually or attach MP4 Short.')
      };
    } else if (key === 'tiktok') {
      matrix[key] = {
        platform: 'tiktok',
        label: 'TikTok',
        connected,
        status: h.status || (connected ? 'CONNECTED' : 'DISCONNECTED'),
        supportsImage: false,
        supportsVideo: true,
        canAutoPublishCurrentFormat: connected && isVideo,
        publishCapability: !connected
          ? 'DISCONNECTED'
          : (isVideo ? 'API_VIDEO_READY' : 'FORMAT_VIDEO_REQUIRED'),
        capabilityNote: !connected
          ? 'TikTok Content Posting API requires OAuth connection and video format.'
          : (isVideo
            ? 'TikTok Content Posting API v2 ready for video upload.'
            : 'Connected for video reels only — static PNG results graphics require manual upload or video reel conversion.')
      };
    }
  }

  return matrix;
}

function buildXSafeCaption(caption, resultsUrl = 'https://deeppredictbet.com/results') {
  const plain = String(caption || '').replace(/<[^>]+>/g, '').trim();
  const suffix = plain.includes('deeppredictbet.com') ? '' : `\n${resultsUrl}`;
  const budget = 280 - suffix.length;
  if (plain.length <= budget) {
    return `${plain}${suffix}`.trim();
  }
  return `${plain.slice(0, Math.max(0, budget - 1)).trim()}…${suffix}`;
}

async function dispatchToSingleChannel(env, channel, { caption, hostedImageUrl, dataUrl, mediaType = 'IMAGE', telegramTarget = 'free', resultsUrl = 'https://deeppredictbet.com/results', headline = 'Football Results' }, capabilityMatrix) {
  const cap = capabilityMatrix[channel];
  const isVideo = String(mediaType || 'IMAGE').toUpperCase() === 'VIDEO';

  // Enforce truthful format capability check BEFORE calling adapters
  if ((channel === 'youtube' || channel === 'tiktok') && !isVideo) {
    const manualPayload = channel === 'youtube'
      ? formatManualCopyForYouTube({ copy: caption, title: headline, linkUrl: resultsUrl })
      : formatManualCopyForTikTok({ copy: caption, linkUrl: resultsUrl });
    return {
      status: 'FORMAT_UNSUPPORTED',
      platform: channel,
      code: 'FORMAT_VIDEO_REQUIRED',
      message: cap ? cap.capabilityNote : `${channel} requires video format for API publishing.`,
      manualPayload,
      dispatchedAt: new Date().toISOString()
    };
  }

  if (channel === 'telegram') {
    const mediaForTelegram = hostedImageUrl || dataUrl || undefined;
    return await dispatchTelegram(env, {
      target: telegramTarget,
      copy: caption,
      mediaUrl: mediaForTelegram,
      mediaType,
      buttons: [{ text: '⚽ Full Football Results Centre', url: resultsUrl }]
    });
  }

  if (channel === 'facebook') {
    if (!hostedImageUrl && dataUrl) {
      return {
        status: 'MANUAL_REQUIRED',
        platform: 'facebook',
        message: 'Facebook Graph API /photos requires an HTTPS image URL. Save/host graphic first or post downloaded PNG manually.',
        manualPayload: formatManualCopyForFacebook({ copy: caption, linkUrl: resultsUrl }),
        dispatchedAt: new Date().toISOString()
      };
    }
    return await dispatchFacebook(env, {
      copy: caption,
      mediaUrl: hostedImageUrl || undefined,
      linkUrl: resultsUrl,
      mediaType
    });
  }

  if (channel === 'instagram') {
    if (!hostedImageUrl) {
      return {
        status: 'MANUAL_REQUIRED',
        platform: 'instagram',
        message: 'Instagram Graph API requires a publicly reachable HTTPS PNG URL.',
        manualPayload: formatManualCopyForInstagram({ copy: caption, linkUrl: resultsUrl }),
        dispatchedAt: new Date().toISOString()
      };
    }
    return await dispatchInstagram(env, {
      copy: caption,
      mediaUrl: hostedImageUrl,
      mediaType
    });
  }

  if (channel === 'x') {
    const xCopy = buildXSafeCaption(caption, resultsUrl);
    return await dispatchX(env, {
      copy: xCopy,
      linkUrl: resultsUrl,
      mediaUrl: hostedImageUrl || undefined,
      mediaType
    });
  }

  if (channel === 'youtube') {
    return await dispatchYouTube(env, {
      title: headline,
      copy: caption,
      videoUrl: hostedImageUrl,
      mediaType: 'VIDEO'
    });
  }

  if (channel === 'tiktok') {
    return await dispatchTikTok(env, {
      copy: caption,
      videoUrl: hostedImageUrl,
      mediaType: 'VIDEO'
    });
  }

  return {
    status: 'FAILED',
    platform: channel,
    error: `Unsupported channel: ${channel}`,
    dispatchedAt: new Date().toISOString()
  };
}

async function getAutomationConfig(env) {
  const stored = await readKVJson(env, KV_KEY_RESULTS_AUTOMATION, null);
  return {
    ...DEFAULT_AUTOMATION_CONFIG,
    ...(stored && typeof stored === 'object' ? stored : {})
  };
}

async function appendPublishLog(env, logEntry) {
  const logs = await readKVJson(env, KV_KEY_RESULTS_LOGS, []);
  const next = [logEntry, ...(Array.isArray(logs) ? logs : [])].slice(0, 100);
  await writeKVJson(env, KV_KEY_RESULTS_LOGS, next);
  return logEntry;
}

async function updatePublishLog(env, logId, updaterFn) {
  const logs = await readKVJson(env, KV_KEY_RESULTS_LOGS, []);
  const arr = Array.isArray(logs) ? logs : [];
  const idx = arr.findIndex(l => l && l.id === logId);
  if (idx === -1) return null;
  arr[idx] = updaterFn(arr[idx]);
  await writeKVJson(env, KV_KEY_RESULTS_LOGS, arr);
  return arr[idx];
}

async function executePublicationJob(env, {
  origin,
  adminEmail,
  mode = 'MANUAL',
  graphicType = 'RESULTS',
  date,
  template = 'multi_competition_daily',
  orientation = 'portrait_4_5',
  headline = 'FOOTBALL RESULTS',
  subtitle = 'ACROSS COMPETITIONS',
  matches = [],
  caption = '',
  channels = [],
  telegramTarget = 'free',
  mediaType = 'IMAGE',
  graphicDataUrl = '',
  graphicUrl = '',
  existingLogId = null,
  skipVerification = false
}) {
  const normGraphicType = String(graphicType || 'RESULTS').toUpperCase() === 'LEAGUE_FIXTURES' ? 'LEAGUE_FIXTURES' : 'RESULTS';

  // 1. Server-side Verification (Results FT/AET/PEN vs Upcoming Fixtures NS/TBD)
  const verification = skipVerification
    ? { valid: true, verified: matches, rejected: [], errors: [] }
    : (normGraphicType === 'LEAGUE_FIXTURES'
      ? verifyFixturesForPublication(matches)
      : verifyMatchesForPublication(matches));

  if (!verification.valid) {
    return {
      success: false,
      statusCode: 422,
      error: normGraphicType === 'LEAGUE_FIXTURES'
        ? 'Upcoming Fixtures Data Verification failed. Publication aborted.'
        : 'Results Data Verification failed. Publication aborted.',
      verification
    };
  }

  const normalizedChannels = Array.from(new Set(
    (Array.isArray(channels) ? channels : [])
      .map(c => String(c || '').toLowerCase().trim())
      .filter(c => ['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'].includes(c))
  ));

  if (normalizedChannels.length === 0) {
    return {
      success: false,
      statusCode: 400,
      error: 'Select at least one destination publishing channel.'
    };
  }

  const cleanCaption = String(caption || '').trim();
  if (!cleanCaption) {
    return {
      success: false,
      statusCode: 400,
      error: 'A verified caption is required before publishing.'
    };
  }

  // 2. Idempotency & Duplicate-Post Protection (per channel)
  const idempotencyHash = await computeGraphicIdempotencyHash({
    graphicType: normGraphicType,
    date: date || new Date().toISOString().slice(0, 10),
    template,
    orientation,
    matches: verification.verified,
    caption: cleanCaption
  });

  const fingerprints = await readKVJson(env, KV_KEY_RESULTS_FINGERPRINTS, {});
  const fpMap = (fingerprints && typeof fingerprints === 'object') ? fingerprints : {};

  const duplicateChannels = [];
  const eligibleChannels = [];
  for (const ch of normalizedChannels) {
    const channelFpKey = `${idempotencyHash}:${ch}`;
    if (fpMap[channelFpKey]) {
      duplicateChannels.push({ channel: ch, previousPublish: fpMap[channelFpKey] });
    } else {
      eligibleChannels.push(ch);
    }
  }

  if (eligibleChannels.length === 0) {
    return {
      success: false,
      statusCode: 409,
      code: 'DUPLICATE_PREVENTED',
      error: `Duplicate publication blocked: This verified results graphic was already published to ${duplicateChannels.map(d => d.channel).join(', ')}.`,
      idempotencyHash,
      duplicateChannels
    };
  }

  // 3. Host Graphic Over HTTPS in KV if dataUrl was provided and no graphicUrl exists yet
  let resolvedGraphicUrl = graphicUrl || '';
  let resolvedGraphicId = null;
  if (!resolvedGraphicUrl && graphicDataUrl) {
    const hosted = await storeResultsGraphicAsset(env, {
      dataUrl: graphicDataUrl,
      origin,
      adminEmail,
      metadata: {
        template,
        orientation,
        headline,
        date: date || new Date().toISOString().slice(0, 10),
        matchCount: verification.verified.length
      }
    });
    if (hosted.success) {
      resolvedGraphicUrl = hosted.url;
      resolvedGraphicId = hosted.graphicId;
    }
  }

  // 4. Inspect real-time Connection Health + Format Compatibility Matrix
  const accountsHealth = await getSocialAccountsHealth(env);
  const capabilityMatrix = buildChannelCapabilityMatrix(accountsHealth, mediaType);

  const resultsUrl = `${(origin && /^https?:\/\//i.test(origin)) ? origin.replace(/\/$/, '') : 'https://deeppredictbet.com'}/results`;

  // 5. Dispatch sequentially/safely to eligible channels
  const channelResults = {};
  for (const dup of duplicateChannels) {
    channelResults[dup.channel] = {
      status: 'SKIPPED_DUPLICATE',
      platform: dup.channel,
      message: `Already published at ${dup.previousPublish.publishedAt}`,
      externalPostId: dup.previousPublish.externalPostId || null
    };
  }

  let successCount = 0;
  let failureCount = 0;
  let manualCount = 0;

  for (const ch of eligibleChannels) {
    const res = await dispatchToSingleChannel(env, ch, {
      caption: cleanCaption,
      hostedImageUrl: resolvedGraphicUrl,
      dataUrl: graphicDataUrl,
      mediaType,
      telegramTarget,
      resultsUrl,
      headline
    }, capabilityMatrix);

    channelResults[ch] = res;

    if (res.status === 'SUCCESS') {
      successCount++;
      fpMap[`${idempotencyHash}:${ch}`] = {
        publishedAt: new Date().toISOString(),
        externalPostId: res.externalPostId || null,
        graphicId: resolvedGraphicId,
        publishedBy: adminEmail
      };
    } else if (res.status === 'MANUAL_REQUIRED' || res.status === 'FORMAT_UNSUPPORTED') {
      manualCount++;
    } else {
      failureCount++;
    }
  }

  // Persist updated duplicate fingerprints (cap size at 500 entries)
  const fpEntries = Object.entries(fpMap);
  const trimmedFp = fpEntries.length > 500 ? Object.fromEntries(fpEntries.slice(-500)) : fpMap;
  await writeKVJson(env, KV_KEY_RESULTS_FINGERPRINTS, trimmedFp);

  const overallStatus = successCount > 0 && failureCount === 0
    ? 'PUBLISHED'
    : (successCount > 0 && failureCount > 0
      ? 'PARTIAL_FAILURE'
      : (manualCount > 0 && failureCount === 0 ? 'MANUAL_ASSISTED' : 'FAILED'));

  const logRecord = {
    id: existingLogId || `rpub_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
    mode,
    graphicType: normGraphicType,
    date: date || new Date().toISOString().slice(0, 10),
    template,
    orientation,
    headline,
    subtitle,
    matchCount: verification.verified.length,
    verifiedMatches: verification.verified,
    caption: cleanCaption,
    graphicId: resolvedGraphicId,
    graphicUrl: resolvedGraphicUrl,
    mediaType,
    channels: normalizedChannels,
    telegramTarget,
    channelResults,
    overallStatus,
    idempotencyHash,
    publishedBy: adminEmail,
    retryCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (existingLogId) {
    await updatePublishLog(env, existingLogId, (prev) => ({
      ...prev,
      channelResults: { ...(prev.channelResults || {}), ...channelResults },
      overallStatus,
      retryCount: Number(prev.retryCount || 0) + 1,
      updatedAt: new Date().toISOString()
    }));
  } else {
    await appendPublishLog(env, logRecord);
  }

  // Also register in unified Social Content Library for cross-hub visibility
  try {
    const platformsObj = {};
    for (const ch of normalizedChannels) {
      platformsObj[ch] = {
        enabled: true,
        copy: ch === 'x' ? buildXSafeCaption(cleanCaption, resultsUrl) : cleanCaption,
        mediaUrl: resolvedGraphicUrl || undefined,
        linkUrl: resultsUrl
      };
    }
    await saveSocialContent(env, {
      id: logRecord.id,
      title: headline,
      category: normGraphicType === 'LEAGUE_FIXTURES'
        ? SOCIAL_CONTENT_CATEGORIES.LEAGUE_FIXTURES_GRAPHIC
        : SOCIAL_CONTENT_CATEGORIES.RESULTS_GRAPHIC,
      state: overallStatus === 'PUBLISHED' ? SOCIAL_LIFECYCLE_STATES.PUBLISHED : (overallStatus === 'FAILED' ? SOCIAL_LIFECYCLE_STATES.FAILED : SOCIAL_LIFECYCLE_STATES.APPROVED),
      sourceLineage: {
        source: 'FOOTBALL_RESULTS_CENTRE',
        graphicType: normGraphicType,
        date: logRecord.date,
        template,
        orientation,
        verifiedMatches: normGraphicType === 'RESULTS' ? verification.verified : undefined,
        verifiedFixtures: normGraphicType === 'LEAGUE_FIXTURES' ? verification.verified : undefined
      },
      platforms: platformsObj,
      publishResults: channelResults
    }, adminEmail);
  } catch (e) {}

  await recordSocialAuditEvent(env, {
    action: `${normGraphicType === 'LEAGUE_FIXTURES' ? 'LEAGUE_FIXTURES_GRAPHIC' : 'RESULTS_GRAPHIC'}_${mode}_${overallStatus}`,
    contentId: logRecord.id,
    user: adminEmail,
    details: `${headline} (${verification.verified.length} verified ${normGraphicType === 'LEAGUE_FIXTURES' ? 'fixtures' : 'matches'}) -> [${normalizedChannels.join(', ')}] | ${overallStatus}`
  });

  return {
    success: overallStatus === 'PUBLISHED' || overallStatus === 'MANUAL_ASSISTED' || overallStatus === 'PARTIAL_FAILURE',
    statusCode: 200,
    log: logRecord,
    overallStatus,
    graphicUrl: resolvedGraphicUrl,
    idempotencyHash,
    channelResults
  };
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: adminCorsHeaders() });
  }

  // Allow scheduled cron sweep with matching CRON_SECRET header OR full Admin Authorization
  const cronSecret = request.headers.get('X-Cron-Secret') || '';
  const hasValidCronSecret = Boolean(env && env.CRON_SECRET && cronSecret && cronSecret === env.CRON_SECRET);

  let auth = { authorized: false, statusCode: 401, error: 'Unauthorized' };
  if (hasValidCronSecret) {
    auth = { authorized: true, isCron: true };
  } else {
    auth = await verifyAdminAuthorization(context);
  }

  if (!auth.authorized) {
    return new Response(JSON.stringify({
      success: false,
      error: auth.error || 'Forbidden: Administrator authorization required.'
    }), {
      status: auth.statusCode || 403,
      headers: adminCorsHeaders()
    });
  }

  const origin = new URL(request.url).origin;

  // ========================================================================
  // GET: Fetch Channel Capability Matrix, Automation Config, Queue & Logs
  // ========================================================================
  if (request.method === 'GET') {
    const url = new URL(request.url);
    const mediaType = (url.searchParams.get('mediaType') || 'IMAGE').toUpperCase();

    const [accountsHealth, automationConfig, scheduledQueue, publishLogs, recentGraphics] = await Promise.all([
      getSocialAccountsHealth(env),
      getAutomationConfig(env),
      readKVJson(env, KV_KEY_RESULTS_SCHEDULE, []),
      readKVJson(env, KV_KEY_RESULTS_LOGS, []),
      readKVJson(env, KV_KEY_GRAPHICS_INDEX, [])
    ]);

    const channels = buildChannelCapabilityMatrix(accountsHealth, mediaType);

    return new Response(JSON.stringify({
      success: true,
      channels,
      accountsHealth,
      automationConfig,
      scheduledQueue: Array.isArray(scheduledQueue) ? scheduledQueue : [],
      publishLogs: Array.isArray(publishLogs) ? publishLogs : [],
      recentGraphics: Array.isArray(recentGraphics) ? recentGraphics : []
    }), {
      status: 200,
      headers: adminCorsHeaders()
    });
  }

  // ========================================================================
  // POST: Manual Publish, Schedule, Cancel, Retry, Process Queue, Automation, Emergency Stop
  // ========================================================================
  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid JSON request body.' }), {
        status: 400,
        headers: adminCorsHeaders()
      });
    }

    const action = String(body.action || 'PUBLISH_MANUAL').toUpperCase().trim();
    const adminEmail = body.adminEmail || (auth.isCron ? 'system-cron@deeppredictbet.com' : 'admin@deeppredictbet.com');

    // 1. GLOBAL EMERGENCY STOP
    if (action === 'EMERGENCY_STOP') {
      const current = await getAutomationConfig(env);
      const updated = {
        ...current,
        emergencyStop: true,
        autoPublishEnabled: false,
        emergencyStoppedAt: new Date().toISOString(),
        emergencyStoppedBy: adminEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: adminEmail
      };
      await writeKVJson(env, KV_KEY_RESULTS_AUTOMATION, updated);
      await recordSocialAuditEvent(env, {
        action: 'RESULTS_PUBLISHER_EMERGENCY_STOP',
        user: adminEmail,
        details: 'Global Emergency Stop activated. Automatic and scheduled results publishing halted immediately.'
      });
      return new Response(JSON.stringify({
        success: true,
        automationConfig: updated,
        message: 'Global Emergency Stop activated. Automatic and scheduled publishing are now halted.'
      }), { status: 200, headers: adminCorsHeaders() });
    }

    // 2. CLEAR EMERGENCY STOP (keeps autoPublishEnabled false until explicitly re-enabled)
    if (action === 'CLEAR_EMERGENCY_STOP') {
      const current = await getAutomationConfig(env);
      const updated = {
        ...current,
        emergencyStop: false,
        autoPublishEnabled: false,
        updatedAt: new Date().toISOString(),
        updatedBy: adminEmail
      };
      await writeKVJson(env, KV_KEY_RESULTS_AUTOMATION, updated);
      await recordSocialAuditEvent(env, {
        action: 'RESULTS_PUBLISHER_EMERGENCY_STOP_CLEARED',
        user: adminEmail,
        details: 'Emergency Stop cleared by administrator. Auto-publishing remains disabled until explicitly enabled.'
      });
      return new Response(JSON.stringify({
        success: true,
        automationConfig: updated,
        message: 'Emergency Stop cleared. Automatic publishing remains disabled until you explicitly enable it.'
      }), { status: 200, headers: adminCorsHeaders() });
    }

    // 3. UPDATE AUTOMATION CONFIG
    if (action === 'UPDATE_AUTOMATION') {
      const current = await getAutomationConfig(env);
      const requestedAuto = Boolean(body.autoPublishEnabled);
      if (requestedAuto && current.emergencyStop && body.clearEmergencyStop !== true) {
        return new Response(JSON.stringify({
          success: false,
          error: 'Cannot enable automatic publishing while Global Emergency Stop is active. Clear Emergency Stop first.'
        }), { status: 409, headers: adminCorsHeaders() });
      }
      const updated = {
        ...current,
        autoPublishEnabled: requestedAuto,
        emergencyStop: body.clearEmergencyStop === true ? false : current.emergencyStop,
        allowedCompetitions: Array.isArray(body.allowedCompetitions) ? body.allowedCompetitions : current.allowedCompetitions,
        defaultTemplate: body.defaultTemplate || current.defaultTemplate,
        defaultOrientation: body.defaultOrientation || current.defaultOrientation,
        defaultChannels: Array.isArray(body.defaultChannels) && body.defaultChannels.length > 0 ? body.defaultChannels : current.defaultChannels,
        minMatchesRequired: Math.max(1, Number(body.minMatchesRequired || current.minMatchesRequired || 1)),
        updatedAt: new Date().toISOString(),
        updatedBy: adminEmail
      };
      await writeKVJson(env, KV_KEY_RESULTS_AUTOMATION, updated);
      await recordSocialAuditEvent(env, {
        action: 'RESULTS_PUBLISHER_AUTOMATION_UPDATED',
        user: adminEmail,
        details: `autoPublishEnabled=${updated.autoPublishEnabled}, channels=[${updated.defaultChannels.join(',')}]`
      });
      return new Response(JSON.stringify({
        success: true,
        automationConfig: updated
      }), { status: 200, headers: adminCorsHeaders() });
    }

    // 4. MANUAL PUBLISHING
    if (action === 'PUBLISH_MANUAL') {
      const result = await executePublicationJob(env, {
        origin,
        adminEmail,
        mode: 'MANUAL',
        graphicType: body.graphicType || 'RESULTS',
        date: body.date,
        template: body.template,
        orientation: body.orientation,
        headline: body.headline,
        subtitle: body.subtitle,
        matches: body.fixtures || body.matches,
        caption: body.caption,
        channels: body.channels,
        telegramTarget: body.telegramTarget || 'free',
        mediaType: body.mediaType || 'IMAGE',
        graphicDataUrl: body.graphicDataUrl || '',
        graphicUrl: body.graphicUrl || ''
      });

      return new Response(JSON.stringify(result), {
        status: result.statusCode || (result.success ? 200 : 400),
        headers: adminCorsHeaders()
      });
    }

    // 5. RETRY FAILED CHANNELS ONLY (Idempotent — never re-publishes SUCCESS channels)
    if (action === 'RETRY_FAILED') {
      const logId = String(body.logId || '').trim();
      const logs = await readKVJson(env, KV_KEY_RESULTS_LOGS, []);
      const existing = (Array.isArray(logs) ? logs : []).find(l => l && l.id === logId);
      if (!existing) {
        return new Response(JSON.stringify({ success: false, error: 'Publish log entry not found.' }), {
          status: 404,
          headers: adminCorsHeaders()
        });
      }

      const failedChannels = Object.entries(existing.channelResults || {})
        .filter(([, r]) => r && (r.status === 'FAILED' || r.status === 'UNCERTAIN'))
        .map(([ch]) => ch);

      if (failedChannels.length === 0) {
        return new Response(JSON.stringify({
          success: false,
          error: 'No failed or uncertain channels to retry on this log entry.'
        }), { status: 400, headers: adminCorsHeaders() });
      }

      const result = await executePublicationJob(env, {
        origin,
        adminEmail,
        mode: 'RETRY',
        graphicType: existing.graphicType || 'RESULTS',
        date: existing.date,
        template: existing.template,
        orientation: existing.orientation,
        headline: existing.headline,
        subtitle: existing.subtitle,
        matches: existing.verifiedMatches || [],
        caption: existing.caption,
        channels: failedChannels,
        telegramTarget: existing.telegramTarget || 'free',
        mediaType: existing.mediaType || 'IMAGE',
        graphicUrl: existing.graphicUrl || '',
        existingLogId: existing.id
      });

      return new Response(JSON.stringify(result), {
        status: result.statusCode || 200,
        headers: adminCorsHeaders()
      });
    }

    // 6. SCHEDULE PUBLICATION
    if (action === 'SCHEDULE') {
      const autoCfg = await getAutomationConfig(env);
      if (autoCfg.emergencyStop) {
        return new Response(JSON.stringify({
          success: false,
          error: 'Global Emergency Stop is active. Clear Emergency Stop before scheduling new publications.'
        }), { status: 409, headers: adminCorsHeaders() });
      }

      const schedGraphicType = String(body.graphicType || 'RESULTS').toUpperCase() === 'LEAGUE_FIXTURES' ? 'LEAGUE_FIXTURES' : 'RESULTS';
      const verification = schedGraphicType === 'LEAGUE_FIXTURES'
        ? verifyFixturesForPublication(body.fixtures || body.matches)
        : verifyMatchesForPublication(body.matches);
      if (!verification.valid) {
        return new Response(JSON.stringify({
          success: false,
          error: schedGraphicType === 'LEAGUE_FIXTURES'
            ? 'Upcoming Fixtures Data Verification failed. Cannot schedule unverified fixtures.'
            : 'Results Data Verification failed. Cannot schedule unverified results.',
          verification
        }), { status: 422, headers: adminCorsHeaders() });
      }

      const scheduledAtRaw = body.scheduledAt;
      const scheduledMs = Date.parse(scheduledAtRaw);
      if (!scheduledAtRaw || isNaN(scheduledMs)) {
        return new Response(JSON.stringify({
          success: false,
          error: 'Valid ISO scheduledAt date/time is required.'
        }), { status: 400, headers: adminCorsHeaders() });
      }

      const channels = Array.from(new Set(
        (Array.isArray(body.channels) ? body.channels : [])
          .map(c => String(c || '').toLowerCase().trim())
          .filter(c => ['telegram', 'x', 'facebook', 'instagram', 'youtube', 'tiktok'].includes(c))
      ));
      if (channels.length === 0) {
        return new Response(JSON.stringify({ success: false, error: 'Select at least one destination channel.' }), {
          status: 400,
          headers: adminCorsHeaders()
        });
      }

      const cleanCaption = String(body.caption || '').trim();
      if (!cleanCaption) {
        return new Response(JSON.stringify({ success: false, error: 'Caption is required to schedule publication.' }), {
          status: 400,
          headers: adminCorsHeaders()
        });
      }

      const idempotencyHash = await computeGraphicIdempotencyHash({
        graphicType: schedGraphicType,
        date: body.date || new Date().toISOString().slice(0, 10),
        template: body.template || 'multi_competition_daily',
        orientation: body.orientation || 'portrait_4_5',
        matches: verification.verified,
        caption: cleanCaption
      });

      const queue = await readKVJson(env, KV_KEY_RESULTS_SCHEDULE, []);
      const queueArr = Array.isArray(queue) ? queue : [];

      const duplicateQueued = queueArr.find(q =>
        q && q.status === 'SCHEDULED' && q.idempotencyHash === idempotencyHash &&
        channels.some(ch => Array.isArray(q.channels) && q.channels.includes(ch))
      );
      if (duplicateQueued) {
        return new Response(JSON.stringify({
          success: false,
          code: 'DUPLICATE_SCHEDULE_PREVENTED',
          error: `An identical results graphic is already scheduled (${duplicateQueued.scheduleId}) for ${duplicateQueued.scheduledAt}.`
        }), { status: 409, headers: adminCorsHeaders() });
      }

      let hostedUrl = body.graphicUrl || '';
      let graphicId = null;
      if (!hostedUrl && body.graphicDataUrl) {
        const hosted = await storeResultsGraphicAsset(env, {
          dataUrl: body.graphicDataUrl,
          origin,
          adminEmail,
          metadata: {
            template: body.template || 'multi_competition_daily',
            orientation: body.orientation || 'portrait_4_5',
            headline: body.headline || 'FOOTBALL RESULTS',
            date: body.date || new Date().toISOString().slice(0, 10),
            matchCount: verification.verified.length
          }
        });
        if (hosted.success) {
          hostedUrl = hosted.url;
          graphicId = hosted.graphicId;
        }
      }

      const scheduleItem = {
        scheduleId: `rsch_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
        graphicType: schedGraphicType,
        status: 'SCHEDULED',
        scheduledAt: new Date(scheduledMs).toISOString(),
        date: body.date || new Date().toISOString().slice(0, 10),
        template: body.template || 'multi_competition_daily',
        orientation: body.orientation || 'portrait_4_5',
        headline: body.headline || 'FOOTBALL RESULTS',
        subtitle: body.subtitle || 'ACROSS COMPETITIONS',
        verifiedMatches: verification.verified,
        caption: cleanCaption,
        channels,
        telegramTarget: body.telegramTarget || 'free',
        mediaType: body.mediaType || 'IMAGE',
        graphicId,
        graphicUrl: hostedUrl,
        idempotencyHash,
        retryCount: 0,
        maxRetries: MAX_SCHEDULE_RETRIES,
        createdBy: adminEmail,
        createdAt: new Date().toISOString(),
        lastError: null
      };

      const nextQueue = [scheduleItem, ...queueArr].slice(0, 100);
      await writeKVJson(env, KV_KEY_RESULTS_SCHEDULE, nextQueue);

      await recordSocialAuditEvent(env, {
        action: 'RESULTS_GRAPHIC_SCHEDULED',
        contentId: scheduleItem.scheduleId,
        user: adminEmail,
        details: `Scheduled for ${scheduleItem.scheduledAt} across [${channels.join(', ')}]`
      });

      return new Response(JSON.stringify({
        success: true,
        scheduleItem
      }), { status: 201, headers: adminCorsHeaders() });
    }

    // 7. CANCEL SCHEDULED JOB
    if (action === 'CANCEL_SCHEDULED') {
      const scheduleId = String(body.scheduleId || '').trim();
      const queue = await readKVJson(env, KV_KEY_RESULTS_SCHEDULE, []);
      const queueArr = Array.isArray(queue) ? queue : [];
      const item = queueArr.find(q => q && q.scheduleId === scheduleId);
      if (!item) {
        return new Response(JSON.stringify({ success: false, error: 'Scheduled item not found.' }), {
          status: 404,
          headers: adminCorsHeaders()
        });
      }
      item.status = 'CANCELLED';
      item.cancelledAt = new Date().toISOString();
      item.cancelledBy = adminEmail;
      await writeKVJson(env, KV_KEY_RESULTS_SCHEDULE, queueArr);

      await recordSocialAuditEvent(env, {
        action: 'RESULTS_GRAPHIC_SCHEDULE_CANCELLED',
        contentId: scheduleId,
        user: adminEmail,
        details: 'Cancelled scheduled results publication.'
      });

      return new Response(JSON.stringify({ success: true, scheduleItem: item }), {
        status: 200,
        headers: adminCorsHeaders()
      });
    }

    // 8. PROCESS DUE SCHEDULED JOBS (Safe retry ceiling & Global Emergency Stop guard)
    if (action === 'PROCESS_SCHEDULED') {
      const autoCfg = await getAutomationConfig(env);
      if (autoCfg.emergencyStop) {
        return new Response(JSON.stringify({
          success: false,
          code: 'EMERGENCY_STOP_ACTIVE',
          error: 'Scheduled processing halted because Global Emergency Stop is active.',
          processed: []
        }), { status: 200, headers: adminCorsHeaders() });
      }

      const nowMs = body.nowMs ? Number(body.nowMs) : Date.now();
      const queue = await readKVJson(env, KV_KEY_RESULTS_SCHEDULE, []);
      const queueArr = Array.isArray(queue) ? queue : [];
      const processed = [];

      for (const job of queueArr) {
        if (!job || (job.status !== 'SCHEDULED' && job.status !== 'RETRY_PENDING')) continue;
        const dueMs = Date.parse(job.scheduledAt);
        if (isNaN(dueMs) || dueMs > nowMs) continue;

        if (Number(job.retryCount || 0) >= Number(job.maxRetries || MAX_SCHEDULE_RETRIES)) {
          job.status = 'FAILED_MAX_RETRIES';
          continue;
        }

        // Lock status to prevent concurrent double execution
        job.status = 'PUBLISHING';
        job.lastAttemptAt = new Date(nowMs).toISOString();
        await writeKVJson(env, KV_KEY_RESULTS_SCHEDULE, queueArr);

        const execResult = await executePublicationJob(env, {
          origin,
          adminEmail: job.createdBy || adminEmail,
          mode: 'SCHEDULED',
          graphicType: job.graphicType || 'RESULTS',
          date: job.date,
          template: job.template,
          orientation: job.orientation,
          headline: job.headline,
          subtitle: job.subtitle,
          matches: job.verifiedMatches || [],
          caption: job.caption,
          channels: job.channels || [],
          telegramTarget: job.telegramTarget || 'free',
          mediaType: job.mediaType || 'IMAGE',
          graphicUrl: job.graphicUrl || ''
        });

        if (execResult.code === 'DUPLICATE_PREVENTED') {
          job.status = 'COMPLETED_ALREADY_PUBLISHED';
          job.completedAt = new Date(nowMs).toISOString();
        } else if (execResult.overallStatus === 'PUBLISHED' || execResult.overallStatus === 'MANUAL_ASSISTED') {
          job.status = 'PUBLISHED';
          job.completedAt = new Date(nowMs).toISOString();
          job.publishLogId = execResult.log ? execResult.log.id : null;
        } else {
          job.retryCount = Number(job.retryCount || 0) + 1;
          job.lastError = execResult.error || 'Channel dispatch failure';
          job.status = job.retryCount >= Number(job.maxRetries || MAX_SCHEDULE_RETRIES)
            ? 'FAILED_MAX_RETRIES'
            : 'RETRY_PENDING';
        }

        processed.push({
          scheduleId: job.scheduleId,
          status: job.status,
          retryCount: job.retryCount
        });
      }

      await writeKVJson(env, KV_KEY_RESULTS_SCHEDULE, queueArr);

      return new Response(JSON.stringify({
        success: true,
        processedCount: processed.length,
        processed
      }), { status: 200, headers: adminCorsHeaders() });
    }

    return new Response(JSON.stringify({ success: false, error: `Unknown action: ${action}` }), {
      status: 400,
      headers: adminCorsHeaders()
    });
  }

  return new Response(JSON.stringify({ success: false, error: 'Method Not Allowed' }), {
    status: 405,
    headers: adminCorsHeaders()
  });
}
