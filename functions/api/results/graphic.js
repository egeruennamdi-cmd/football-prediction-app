/**
 * DeepPredictBet — Generated Results Graphics Storage & HTTPS Serving Endpoint
 * Route: /api/results/graphic
 *
 * - GET /api/results/graphic?id=<graphicId>
 *   Public read-only endpoint returning verified DeepPredictBet PNG/SVG results graphics
 *   over HTTPS so Meta (Instagram/Facebook), Telegram, X, and web previews can fetch them reliably.
 *
 * - POST /api/results/graphic
 *   Strictly ADMIN-ONLY endpoint (verified via Authorization / X-Admin-Key headers).
 *   Stores validated PNG or SVG results graphic payload in Cloudflare KV and returns its public HTTPS URL.
 */

import { verifyAdminAuthorization, adminCorsHeaders } from '../integrations/telegram/_adminAuth.js';
import { readKVJson, writeKVJson, recordSocialAuditEvent } from '../social/_socialKv.js';

const KV_PREFIX_GRAPHIC = 'results_graphic_asset:';
const KV_KEY_GRAPHICS_INDEX = 'results_graphics_recent_index';
const MAX_GRAPHIC_BYTES = 4 * 1024 * 1024; // 4 MB safety ceiling

function base64ToUint8Array(base64Str) {
  const clean = String(base64Str || '').replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(clean, 'base64'));
  }
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function parseAndValidateGraphicDataUrl(dataUrl) {
  const raw = String(dataUrl || '').trim();
  if (!raw) {
    return { valid: false, error: 'Missing graphic dataUrl payload.' };
  }

  // PNG base64 data URL
  const pngMatch = raw.match(/^data:(image\/png);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (pngMatch) {
    const base64Body = pngMatch[2].replace(/\s+/g, '');
    const estimatedBytes = Math.floor((base64Body.length * 3) / 4);
    if (estimatedBytes <= 0 || estimatedBytes > MAX_GRAPHIC_BYTES) {
      return { valid: false, error: `PNG graphic size (${estimatedBytes} bytes) exceeds allowed limit.` };
    }
    return {
      valid: true,
      mimeType: 'image/png',
      encoding: 'base64',
      body: base64Body,
      bytes: estimatedBytes
    };
  }

  // SVG base64 or UTF-8 data URL
  const svgB64Match = raw.match(/^data:(image\/svg\+xml);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (svgB64Match) {
    const base64Body = svgB64Match[2].replace(/\s+/g, '');
    const estimatedBytes = Math.floor((base64Body.length * 3) / 4);
    if (estimatedBytes <= 0 || estimatedBytes > MAX_GRAPHIC_BYTES) {
      return { valid: false, error: `SVG graphic size (${estimatedBytes} bytes) exceeds allowed limit.` };
    }
    return {
      valid: true,
      mimeType: 'image/svg+xml',
      encoding: 'base64',
      body: base64Body,
      bytes: estimatedBytes
    };
  }

  const svgUtfMatch = raw.match(/^data:(image\/svg\+xml)(?:;charset=[^,]+)?,([\s\S]+)$/i);
  if (svgUtfMatch) {
    let decoded = svgUtfMatch[2];
    try {
      decoded = decodeURIComponent(decoded);
    } catch (e) {}
    if (!decoded.includes('<svg') || /<script[\s>]/i.test(decoded)) {
      return { valid: false, error: 'Invalid or unsafe SVG markup.' };
    }
    if (decoded.length > MAX_GRAPHIC_BYTES) {
      return { valid: false, error: 'SVG payload exceeds allowed size limit.' };
    }
    return {
      valid: true,
      mimeType: 'image/svg+xml',
      encoding: 'utf8',
      body: decoded,
      bytes: decoded.length
    };
  }

  return { valid: false, error: 'Unsupported graphic format. Only PNG or sanitized SVG data URLs are permitted.' };
}

export async function storeResultsGraphicAsset(env, { dataUrl, origin, metadata = {}, adminEmail = 'admin@deeppredictbet.com' }) {
  const parsed = parseAndValidateGraphicDataUrl(dataUrl);
  if (!parsed.valid) {
    return { success: false, error: parsed.error };
  }

  const graphicId = `rg_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
  const now = new Date().toISOString();

  const record = {
    graphicId,
    mimeType: parsed.mimeType,
    encoding: parsed.encoding,
    body: parsed.body,
    bytes: parsed.bytes,
    template: metadata.template || 'multi_competition_daily',
    orientation: metadata.orientation || 'portrait_4_5',
    headline: metadata.headline || 'FOOTBALL RESULTS',
    date: metadata.date || now.slice(0, 10),
    matchCount: Number(metadata.matchCount || 0),
    createdBy: adminEmail,
    createdAt: now
  };

  await writeKVJson(env, `${KV_PREFIX_GRAPHIC}${graphicId}`, record);

  // Update lightweight index (last 50 graphics metadata only, no image bytes)
  const index = await readKVJson(env, KV_KEY_GRAPHICS_INDEX, []);
  const nextIndex = [
    {
      graphicId,
      mimeType: record.mimeType,
      bytes: record.bytes,
      template: record.template,
      orientation: record.orientation,
      headline: record.headline,
      date: record.date,
      matchCount: record.matchCount,
      createdBy: adminEmail,
      createdAt: now
    },
    ...(Array.isArray(index) ? index : [])
  ].slice(0, 50);
  await writeKVJson(env, KV_KEY_GRAPHICS_INDEX, nextIndex);

  const safeOrigin = (origin && /^https?:\/\//i.test(origin)) ? origin.replace(/\/$/, '') : 'https://deeppredictbet.com';
  const publicUrl = `${safeOrigin}/api/results/graphic?id=${encodeURIComponent(graphicId)}`;

  return {
    success: true,
    graphicId,
    url: publicUrl,
    mimeType: record.mimeType,
    bytes: record.bytes,
    createdAt: now
  };
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: adminCorsHeaders() });
  }

  // PUBLIC READ-ONLY IMAGE SERVING
  if (request.method === 'GET') {
    const url = new URL(request.url);
    const graphicId = (url.searchParams.get('id') || '').trim();
    if (!graphicId || !/^rg_[a-z0-9_]+$/i.test(graphicId)) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid or missing graphic ID.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const record = await readKVJson(env, `${KV_PREFIX_GRAPHIC}${graphicId}`, null);
    if (!record || !record.body || !record.mimeType) {
      return new Response(JSON.stringify({ success: false, error: 'Graphic not found.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    const bodyPayload = record.encoding === 'base64'
      ? base64ToUint8Array(record.body)
      : record.body;

    return new Response(bodyPayload, {
      status: 200,
      headers: {
        'Content-Type': record.mimeType,
        'Cache-Control': 'public, max-age=86400, immutable',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }

  // ADMIN-ONLY GRAPHIC UPLOAD
  if (request.method === 'POST') {
    const auth = await verifyAdminAuthorization(context);
    if (!auth.authorized) {
      return new Response(JSON.stringify({
        success: false,
        error: auth.error || 'Forbidden: Administrator authorization required.'
      }), {
        status: auth.statusCode || 403,
        headers: adminCorsHeaders()
      });
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid JSON payload.' }), {
        status: 400,
        headers: adminCorsHeaders()
      });
    }

    const origin = new URL(request.url).origin;
    const adminEmail = body.adminEmail || 'admin@deeppredictbet.com';
    const result = await storeResultsGraphicAsset(env, {
      dataUrl: body.dataUrl,
      origin,
      metadata: body.metadata || {},
      adminEmail
    });

    if (!result.success) {
      return new Response(JSON.stringify(result), {
        status: 400,
        headers: adminCorsHeaders()
      });
    }

    await recordSocialAuditEvent(env, {
      action: 'RESULTS_GRAPHIC_UPLOADED',
      contentId: result.graphicId,
      user: adminEmail,
      details: `Hosted ${result.mimeType} (${result.bytes} bytes) for social distribution.`
    });

    return new Response(JSON.stringify(result), {
      status: 201,
      headers: adminCorsHeaders()
    });
  }

  return new Response(JSON.stringify({ success: false, error: 'Method Not Allowed' }), {
    status: 405,
    headers: adminCorsHeaders()
  });
}
