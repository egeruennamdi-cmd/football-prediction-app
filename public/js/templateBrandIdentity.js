/**
 * DeepPredictBet — Template-Scoped Master Brand Identity Module
 *
 * STRICT SCOPE: Used exclusively by DeepPredictBet Graphic Template systems:
 *   1. Graphic Template (13 Formats) — js/selectionsMediaStudioEngine.js
 *   2. Graphic Template (Results, League Fixtures & Competition-Specific) —
 *      js/resultsCentreEngine.js, js/leagueFixturesGraphics.js, js/competitionThemeEngine.js
 *
 * Does NOT modify global website navigation, dashboards, favicons, app icons,
 * shared logo assets, betting tools, or unrelated social components.
 *
 * Official Wordmark Colours:
 *   - DEEP    : #16A34A (Royal Green)
 *   - PREDICT : #2563EB (Royal Blue)
 *   - BET     : #DC2626 (Royal Red)
 */

(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.DeepPredictTemplateBrand = api;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.DeepPredictTemplateBrand = api;
  }
  if (typeof window !== 'undefined') {
    window.DeepPredictTemplateBrand = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  const BRAND_STANDARD_ID = 'deeppredictbet-master-v1';

  const OFFICIAL_BRAND_COLORS = Object.freeze({
    DEEP: '#16A34A',
    PREDICT: '#2563EB',
    BET: '#DC2626'
  });

  // Approved master DeepPredictBet 3D metallic logo (derived from assets/logo-3d.png, 420x83 transparent PNG)
  // Self-contained inline data URI guarantees crisp rendering in live previews, SVG downloads, Canvas/Sharp PNG exports & social publishing.
  const MASTER_LOGO_3D_DATA_URI = 'data:image/png;base64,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';
  const MASTER_LOGO_WIDTH = 420;
  const MASTER_LOGO_HEIGHT = 83;
  const MASTER_LOGO_ASPECT_RATIO = 5.0602;

  function escXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Emits reusable horizontal & vertical official tri-colour SVG gradients (#16A34A -> #2563EB -> #DC2626).
   */
  function renderTriColourGradientDefs(idPrefix = 'dpMasterTri') {
    const clean = String(idPrefix || 'dpMasterTri').replace(/[^a-zA-Z0-9_-]/g, '');
    return `
      <linearGradient id="${clean}H" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${OFFICIAL_BRAND_COLORS.DEEP}" />
        <stop offset="50%" stop-color="${OFFICIAL_BRAND_COLORS.PREDICT}" />
        <stop offset="100%" stop-color="${OFFICIAL_BRAND_COLORS.BET}" />
      </linearGradient>
      <linearGradient id="${clean}V" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${OFFICIAL_BRAND_COLORS.DEEP}" />
        <stop offset="50%" stop-color="${OFFICIAL_BRAND_COLORS.PREDICT}" />
        <stop offset="100%" stop-color="${OFFICIAL_BRAND_COLORS.BET}" />
      </linearGradient>
      <linearGradient id="${clean}Diag" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${OFFICIAL_BRAND_COLORS.DEEP}" />
        <stop offset="50%" stop-color="${OFFICIAL_BRAND_COLORS.PREDICT}" />
        <stop offset="100%" stop-color="${OFFICIAL_BRAND_COLORS.BET}" />
      </linearGradient>
    `;
  }

  /**
   * Emits the exact official three-colour DeepPredictBet wordmark tspans.
   */
  function renderOfficialWordmarkTspans(suffix = '', suffixFill = '#e2e8f0') {
    const base = `<tspan fill="${OFFICIAL_BRAND_COLORS.DEEP}">DEEP</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.PREDICT}">PREDICT</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.BET}">BET</tspan>`;
    if (!suffix) return base;
    return `${base}<tspan fill="${escXml(suffixFill)}">${escXml(suffix)}</tspan>`;
  }

  /**
   * Emits an officially branded social handle / channel line (never monochrome white or cyan @DeepPredictBet).
   */
  function renderBrandedHandleTspans(prefix = '', suffix = '', outerFill = '#e2e8f0') {
    const pre = prefix ? `<tspan fill="${escXml(outerFill)}">${escXml(prefix)}</tspan>` : '';
    const post = suffix ? `<tspan fill="${escXml(outerFill)}">${escXml(suffix)}</tspan>` : '';
    return `${pre}<tspan fill="${escXml(outerFill)}">@</tspan>${renderOfficialWordmarkTspans()}${post}`;
  }

  /**
   * Compact Circular Master Emblem adapted from DeepPredictBet's master tri-colour ring identity.
   * Used consistently in headers and compact footer lockups across ALL graphic templates.
   */
  function renderCompactBrandEmblemSvg(x, y, size = 44, uniqueId = 'dpEmb') {
    const s = size / 48;
    const gid = String(uniqueId || 'dpEmb').replace(/[^a-zA-Z0-9_-]/g, '');
    return `
      <g transform="translate(${Number(x).toFixed(1)}, ${Number(y).toFixed(1)}) scale(${s.toFixed(4)})" data-brand-standard="${BRAND_STANDARD_ID}" data-brand-asset="compact-emblem">
        <defs>
          <linearGradient id="${gid}_ring" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${OFFICIAL_BRAND_COLORS.DEEP}" />
            <stop offset="50%" stop-color="${OFFICIAL_BRAND_COLORS.PREDICT}" />
            <stop offset="100%" stop-color="${OFFICIAL_BRAND_COLORS.BET}" />
          </linearGradient>
          <linearGradient id="${gid}_bg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0f1c36" />
            <stop offset="100%" stop-color="#050b18" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22.5" fill="url(#${gid}_bg)" stroke="url(#${gid}_ring)" stroke-width="3" />
        <path d="M 10 13 A 18 18 0 0 1 38 13" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.4" stroke-linecap="round" />
        <text x="23.5" y="29.5" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-style="italic" font-size="16.5" letter-spacing="-0.4"><tspan fill="${OFFICIAL_BRAND_COLORS.DEEP}">D</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.PREDICT}">P</tspan><tspan fill="${OFFICIAL_BRAND_COLORS.BET}">B</tspan></text>
        <rect x="11" y="34.5" width="8.5" height="2.8" rx="1.4" fill="${OFFICIAL_BRAND_COLORS.DEEP}" />
        <rect x="20" y="34.5" width="8.5" height="2.8" rx="1.4" fill="${OFFICIAL_BRAND_COLORS.PREDICT}" />
        <rect x="29" y="34.5" width="8.5" height="2.8" rx="1.4" fill="${OFFICIAL_BRAND_COLORS.BET}" />
      </g>
    `;
  }

  /**
   * Authoritative Header Brand Lockup shared by BOTH:
   *  - Graphic Template (13 Formats)
   *  - Graphic Template (Results, League Fixtures & Competition-Specific)
   *
   * Combines the Compact Master Circular Emblem + the Approved Master 3D DeepPredictBet Logo
   * (preserving exact 5.06:1 proportions & transparency) + crisp studio descriptor.
   */
  function renderHeaderBrandLockupSvg(x, y, options = {}) {
    const emblemSize = Number(options.emblemSize || 46);
    const subtitle = String(options.subtitle || 'MATCH & MARKET INTELLIGENCE STUDIO');
    const subtitleColor = options.subtitleColor || '#cbd5e1';
    const uniqueId = String(options.uniqueId || 'dpHdr').replace(/[^a-zA-Z0-9_-]/g, '');

    const logoH = Math.round(emblemSize * 0.72);
    const logoW = Math.round(logoH * MASTER_LOGO_ASPECT_RATIO);
    const logoX = x + emblemSize + 12;
    const logoY = y - 1;
    const subtitleY = y + emblemSize - 1;
    const subtitleFontSize = emblemSize <= 42 ? 10.5 : 11.5;

    return `
      <g data-brand-standard="${BRAND_STANDARD_ID}" data-brand-placement="header-lockup">
        ${renderCompactBrandEmblemSvg(x, y, emblemSize, uniqueId)}
        <image href="${MASTER_LOGO_3D_DATA_URI}" xlink:href="${MASTER_LOGO_3D_DATA_URI}" x="${logoX}" y="${logoY}" width="${logoW}" height="${logoH}" preserveAspectRatio="xMinYMid meet" data-brand-asset="master-logo-3d" />
        <text x="${logoX + 2}" y="${subtitleY}" fill="${escXml(subtitleColor)}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="800" font-size="${subtitleFontSize}" letter-spacing="1.9">${escXml(subtitle)}</text>
      </g>
    `;
  }

  /**
   * Authoritative Compact Footer Brand Lockup combining the Compact Circular Master Emblem
   * and the Official Three-Colour Wordmark (#16A34A / #2563EB / #DC2626).
   */
  function renderFooterBrandLockupSvg(x, y, options = {}) {
    const emblemSize = Number(options.emblemSize || 26);
    const fontSize = Number(options.fontSize || 18.5);
    const suffix = options.suffix !== undefined ? options.suffix : '.COM';
    const suffixFill = options.suffixFill || '#e2e8f0';
    const uniqueId = String(options.uniqueId || 'dpFtr').replace(/[^a-zA-Z0-9_-]/g, '');

    const textX = x + emblemSize + 9;
    const textY = y + Math.round(emblemSize * 0.76);

    return `
      <g data-brand-standard="${BRAND_STANDARD_ID}" data-brand-placement="footer-lockup">
        ${renderCompactBrandEmblemSvg(x, y, emblemSize, uniqueId)}
        <text x="${textX}" y="${textY}" font-family="Segoe UI, Inter, Arial, sans-serif" font-weight="900" font-size="${fontSize}" letter-spacing="0.9">${renderOfficialWordmarkTspans(suffix, suffixFill)}</text>
      </g>
    `;
  }

  return {
    BRAND_STANDARD_ID,
    OFFICIAL_BRAND_COLORS,
    MASTER_LOGO_3D_DATA_URI,
    MASTER_LOGO_WIDTH,
    MASTER_LOGO_HEIGHT,
    MASTER_LOGO_ASPECT_RATIO,
    renderTriColourGradientDefs,
    renderOfficialWordmarkTspans,
    renderBrandedHandleTspans,
    renderCompactBrandEmblemSvg,
    renderHeaderBrandLockupSvg,
    renderFooterBrandLockupSvg
  };
});
