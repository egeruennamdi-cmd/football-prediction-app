/**
 * DeepPredictBet — Standings & Statistical Intelligence Social Graphics Renderer
 *
 * Shared pure-vector SVG & PNG social graphics engine integrated into BOTH:
 *   1. Graphic Template (13 Formats)  — js/selectionsMediaStudioEngine.js
 *   2. Graphic Template               — js/resultsCentreEngine.js
 *
 * Supports all 9 required Standings & Statistical Graphic Formats (Section 8):
 *   1. individual_league_standings      — Individual League Standings
 *   2. individual_tournament_standings  — Individual Tournament Standings (League Phase / Major Cup)
 *   3. competition_group_standings      — Competition Group Standings (Multi-Group Cards)
 *   4. multi_competition_standings      — Multi-Competition Standings (Top Leaders Across Leagues)
 *   5. top_goal_scorers                 — Top Goal Scorers (Golden Boot)
 *   6. top_assist_providers             — Top Assist Providers (Playmakers)
 *   7. clean_sheets_ranking             — Clean Sheets Ranking
 *   8. best_defensive_teams             — Best Defensive Teams
 *   9. league_form_table                — League Form Tables (Last 5 Form)
 *
 * Architectural Guarantees:
 *   - Uses official DeepPredictBet Master Brand Identity (Green #16A34A / Blue #2563EB / Red #DC2626)
 *     via window.DeepPredictTemplateBrand.
 *   - Uses competition-specific dark obsidian/navy colour accents via window.CompetitionThemeEngine
 *     matched by stable competition ID.
 *   - Supports all export dimensions including Long-Format Auto Height (1080 × Auto) — Full Slate.
 *   - NEVER fabricates standings, points, goals, assists, or clean sheets: renders honest
 *     unavailable-data notice whenever verified provider data is absent.
 *   - Never auto-publishes: all exports route through explicit admin review & approval.
 */

(function (root) {
  'use strict';

  const STANDINGS_GRAPHIC_TEMPLATES = {
    individual_league_standings: {
      id: 'individual_league_standings',
      name: '📊 Individual League Standings',
      shortName: 'League Standings',
      category: 'STANDINGS',
      defaultHeadline: 'LEAGUE STANDINGS',
      defaultOrientation: 'long_format',
      description: 'Full or top-half verified league table with official club crests, qualification zones, P/W/D/L/GD/PTS & recent form.'
    },
    individual_tournament_standings: {
      id: 'individual_tournament_standings',
      name: '🏆 Individual Tournament Standings',
      shortName: 'Tournament Table',
      category: 'STANDINGS',
      defaultHeadline: 'TOURNAMENT STANDINGS',
      defaultOrientation: 'long_format',
      description: 'Dedicated UEFA League Phase (UCL, UEL, UECL) and major continental tournament table with Round of 16 & Playoff zones.'
    },
    competition_group_standings: {
      id: 'competition_group_standings',
      name: '🌐 Competition Group Standings',
      shortName: 'Group Tables',
      category: 'STANDINGS',
      defaultHeadline: 'GROUP STAGE STANDINGS',
      defaultOrientation: 'long_format',
      description: 'Multi-group cards displaying every tournament group separately (FIFA World Cup, AFCON, CAF CL, Copa Libertadores, MLS).'
    },
    multi_competition_standings: {
      id: 'multi_competition_standings',
      name: '🌍 Multi-Competition Standings',
      shortName: 'Multi-League Top 5',
      category: 'STANDINGS',
      defaultHeadline: 'TOP LEAGUES STANDINGS SNAPSHOT',
      defaultOrientation: 'long_format',
      description: 'Side-by-side verified top-5 leaders across Europe & global elite competitions.'
    },
    top_goal_scorers: {
      id: 'top_goal_scorers',
      name: '⚽ Top Goal Scorers (Golden Boot)',
      shortName: 'Top Scorers',
      category: 'STATS',
      defaultHeadline: 'TOP GOAL SCORERS',
      defaultOrientation: 'portrait_4_5',
      description: 'Verified Golden Boot race leaderboard showing rank, player, official club crest, appearances & goals.'
    },
    top_assist_providers: {
      id: 'top_assist_providers',
      name: '🎯 Top Assist Providers (Playmakers)',
      shortName: 'Top Assists',
      category: 'STATS',
      defaultHeadline: 'TOP ASSIST PROVIDERS',
      defaultOrientation: 'portrait_4_5',
      description: 'Verified Playmaker leaderboard showing rank, player, official club crest, appearances & assists.'
    },
    clean_sheets_ranking: {
      id: 'clean_sheets_ranking',
      name: '🧤 Clean Sheets Ranking',
      shortName: 'Clean Sheets',
      category: 'STATS',
      defaultHeadline: 'CLEAN SHEETS LEADERBOARD',
      defaultOrientation: 'portrait_4_5',
      description: 'Match-verified clubs with the most clean sheets, clean-sheet percentage & goals conceded.'
    },
    best_defensive_teams: {
      id: 'best_defensive_teams',
      name: '🛡️ Best Defensive Teams',
      shortName: 'Best Defense',
      category: 'STATS',
      defaultHeadline: 'BEST DEFENSIVE TEAMS',
      defaultOrientation: 'portrait_4_5',
      description: 'Verified clubs ranked by fewest goals conceded and lowest goals-against per match.'
    },
    league_form_table: {
      id: 'league_form_table',
      name: '📈 League Form Table (Last 5)',
      shortName: 'Form Table',
      category: 'STATS',
      defaultHeadline: 'CURRENT FORM TABLE (LAST 5)',
      defaultOrientation: 'portrait_4_5',
      description: 'Verified Last-5 matches form leaderboard with colour-coded W/D/L badges, form GD & points.'
    }
  };

  const DIMENSION_MAP = {
    square_1_1:          { id: 'square_1_1',          width: 1080, height: 1080, dynamicHeight: false },
    '1080x1080':         { id: '1080x1080',           width: 1080, height: 1080, dynamicHeight: false },
    portrait_4_5:        { id: 'portrait_4_5',        width: 1080, height: 1350, dynamicHeight: false },
    '1080x1350':         { id: '1080x1350',           width: 1080, height: 1350, dynamicHeight: false },
    '1080x1720':         { id: '1080x1720',           width: 1080, height: 1720, dynamicHeight: false },
    vertical_9_16:       { id: 'vertical_9_16',       width: 1080, height: 1920, dynamicHeight: false },
    '1080x1920':         { id: '1080x1920',           width: 1080, height: 1920, dynamicHeight: false },
    landscape_16_9:      { id: 'landscape_16_9',      width: 1600, height: 900,  dynamicHeight: false },
    landscape_1920_1080: { id: 'landscape_1920_1080', width: 1920, height: 1080, dynamicHeight: false },
    '1920x1080':         { id: '1920x1080',           width: 1920, height: 1080, dynamicHeight: false },
    long_format:         { id: 'long_format',         width: 1080, height: null, dynamicHeight: true },
    '1080xAuto':         { id: '1080xAuto',           width: 1080, height: null, dynamicHeight: true }
  };

  const crestInlineCache = new Map();
  const NEUTRAL_SHIELD_DATA_URI = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCIgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4Ij48cGF0aCBkPSJNMjQgNCBMNDAgMTAgTDQwIDI0IEM0MCAzMyAzMyA0MSAyNCA0NCBDMTUgNDEgOCAzMyA4IDI0IEw4IDEwIFoiIGZpbGw9IiMxZTI5M2IiIHN0cm9rZT0iIzY0NzQ4YiIgc3Ryb2tlLXdpZHRoPSIyIi8+PGNpcmNsZSBjeD0iMjQiIGN5PSIyMyIgcj0iNyIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjOTRhM2I4IiBzdHJva2Utd2lkdGg9IjEuOCIvPjwvc3ZnPg==';
  const lastCrestAuditByComp = new Map();

  function escXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function truncate(str, maxLen) {
    const s = String(str || '').trim();
    if (s.length <= maxLen) return s;
    return s.slice(0, Math.max(1, maxLen - 1)).trim() + '…';
  }

  function teamInitials(name) {
    const clean = String(name || 'FC').replace(/[^A-Za-z0-9\s]/g, ' ').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 3).toUpperCase() || 'FC';
  }

  function teamAccent(name) {
    const pal = ['#2563eb', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#14b8a6', '#f97316'];
    let h = 0;
    const s = String(name || 'club');
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i);
    return pal[Math.abs(h) % pal.length];
  }

  function isStandingsTemplate(templateId) {
    return Boolean(templateId && STANDINGS_GRAPHIC_TEMPLATES[String(templateId)]);
  }

  function resolveTheme(competition = {}, themeOverride = 'auto') {
    const cte = root.CompetitionThemeEngine || (typeof globalThis !== 'undefined' ? globalThis.CompetitionThemeEngine : null);
    if (cte && typeof cte.resolveThemeForCompetition === 'function') {
      const th = cte.resolveThemeForCompetition({
        competitionId: competition.apiId ?? competition.id ?? null,
        slug: competition.espnSlug || competition.slug || '',
        name: competition.name || '',
        themeOverride: themeOverride || 'auto'
      });
      if (th) return th;
    }
    return {
      id: 'deeppredictbet_signature',
      bgStart: '#040915',
      bgMid: '#0b162f',
      bgEnd: '#040812',
      primary: '#2563eb',
      primaryBright: '#38bdf8',
      secondary: '#10b981',
      glowColor: '#2563eb',
      cardBg: 'rgba(13, 24, 48, 0.92)',
      cardBorder: 'rgba(56, 189, 248, 0.30)'
    };
  }

  /**
   * Resolves an official club crest strictly by stable team ID first, then verified logo URL,
   * never substituting generic team initials, fabricated club badges, or unrelated clubs!
   *
   * Lookup priority:
   *  1. Preloaded base64 data URI matched by stable provider teamId (`id:<teamId>`)
   *  2. Preloaded base64 data URI matched by exact verified logo URL (`url:<logoUrl>`)
   *  3. Preloaded base64 data URI matched by club name (only populated from that exact club record)
   *  4. Direct verified HTTPS official provider URL (for live browser SVG preview while preloading)
   *  5. Clean neutral vector shield fallback (zero letters/initials, zero fabricated colours)
   */
  function resolveOfficialCrestHref(teamId, teamName, logoUrl, inlineCrestMap = {}, { embedOnly = false } = {}) {
    const cleanId = teamId != null && String(teamId).trim() ? String(teamId).trim() : '';
    const cleanUrl = typeof logoUrl === 'string' && /^https?:\/\//i.test(logoUrl.trim()) ? logoUrl.trim() : '';

    if (inlineCrestMap && typeof inlineCrestMap === 'object') {
      if (cleanId && /^data:image\//i.test(inlineCrestMap[`id:${cleanId}`] || '')) {
        return { href: inlineCrestMap[`id:${cleanId}`], verified: true, embedded: true, matchedBy: 'teamId' };
      }
      if (cleanUrl && /^data:image\//i.test(inlineCrestMap[`url:${cleanUrl}`] || '')) {
        return { href: inlineCrestMap[`url:${cleanUrl}`], verified: true, embedded: true, matchedBy: 'logoUrl' };
      }
      if (cleanUrl && /^data:image\//i.test(inlineCrestMap[cleanUrl] || '')) {
        return { href: inlineCrestMap[cleanUrl], verified: true, embedded: true, matchedBy: 'logoUrl' };
      }
      if (teamName && /^data:image\//i.test(inlineCrestMap[teamName] || '')) {
        return { href: inlineCrestMap[teamName], verified: true, embedded: true, matchedBy: 'teamName' };
      }
    }

    if (typeof logoUrl === 'string' && /^data:image\//i.test(logoUrl) && logoUrl !== NEUTRAL_SHIELD_DATA_URI) {
      return { href: logoUrl, verified: true, embedded: true, matchedBy: 'inlineDataUri' };
    }

    if (!embedOnly && cleanUrl) {
      return { href: cleanUrl, verified: true, embedded: false, matchedBy: 'providerHttps' };
    }

    return { href: null, verified: false, embedded: false, matchedBy: 'neutralFallback' };
  }

  function renderCrestSvg(cx, cy, r, teamName, logoUrl, inlineCrestMap = {}, teamId = null, opts = {}) {
    const resolved = resolveOfficialCrestHref(teamId, teamName, logoUrl, inlineCrestMap, opts);
    const d = r * 2;
    const safeIdAttr = teamId != null ? ` data-team-id="${escXml(String(teamId))}"` : '';

    if (resolved.href) {
      // Preserve authentic club crest aspect ratio without distorting or clipping non-circular crests!
      const imgSize = Math.round(d * 0.96);
      const half = imgSize / 2;
      return `
        <g${safeIdAttr} data-logo-source="${escXml(resolved.matchedBy)}" data-logo-verified="true">
          <circle cx="${cx}" cy="${cy}" r="${r + 2.2}" fill="rgba(15,23,42,0.72)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
          <image href="${escXml(resolved.href)}" xlink:href="${escXml(resolved.href)}" x="${(cx - half).toFixed(1)}" y="${(cy - half).toFixed(1)}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet"/>
        </g>
      `;
    }

    // Clean, neutral shield fallback (NEVER displays generic team initials or fabricated club badges!)
    const s = (r / 20).toFixed(3);
    return `
      <g${safeIdAttr} data-logo-source="neutralFallback" data-logo-verified="false" data-missing-logo-club="${escXml(String(teamName || 'Unknown'))}">
        <circle cx="${cx}" cy="${cy}" r="${r + 1.2}" fill="#0f172a" stroke="rgba(148,163,184,0.35)" stroke-width="1.3"/>
        <g transform="translate(${(cx - r).toFixed(1)}, ${(cy - r).toFixed(1)}) scale(${s})">
          <path d="M20 4 L33 9 L33 20 C33 27.5 27.5 34 20 36.5 C12.5 34 7 27.5 7 20 L7 9 Z" fill="#1e293b" stroke="#64748b" stroke-width="1.8"/>
          <circle cx="20" cy="19" r="5" fill="none" stroke="#94a3b8" stroke-width="1.6"/>
        </g>
      </g>
    `;
  }

  function renderFormBadgesSvg(formArr, startX, centerY) {
    const arr = Array.isArray(formArr) ? formArr.slice(-5) : [];
    if (arr.length === 0) {
      return `<text x="${startX + 44}" y="${centerY + 4}" text-anchor="middle" fill="#64748b" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700">—</text>`;
    }
    return arr.map((ch, idx) => {
      const c = String(ch).toUpperCase();
      const fill = c === 'W' ? '#16a34a' : (c === 'L' ? '#dc2626' : '#64748b');
      const bx = startX + idx * 20;
      return `
        <rect x="${bx}" y="${centerY - 9}" width="17" height="18" rx="4" fill="${fill}"/>
        <text x="${bx + 8.5}" y="${centerY + 4}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="10.5" font-weight="900">${escXml(c)}</text>
      `;
    }).join('');
  }

  function formatDateBadge(isoStr) {
    const d = isoStr ? new Date(isoStr) : new Date();
    if (isNaN(d.getTime())) return 'LIVE VERIFIED';
    try {
      return new Intl.DateTimeFormat('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      }).format(d).toUpperCase();
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  function renderBrandHeaderSvg(W, padX, headerTop, subtitleBadge, theme, compLogoUri, uniqueSuffix) {
    const brandApi = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    const leftBrand = brandApi && typeof brandApi.renderHeaderBrandLockupSvg === 'function'
      ? brandApi.renderHeaderBrandLockupSvg(padX, headerTop, {
          emblemSize: 46,
          subtitle: 'STANDINGS INTELLIGENCE CENTRE',
          subtitleColor: '#94a3b8',
          uniqueId: `stHdr_${uniqueSuffix}`
        })
      : `<g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="header-lockup">
          <circle cx="${padX + 23}" cy="${headerTop + 23}" r="22" fill="#070f23" stroke="url(#dpStTriBar)" stroke-width="3"/>
          <text x="${padX + 23}" y="${headerTop + 28}" text-anchor="middle" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="900" font-style="italic"><tspan fill="#16A34A">D</tspan><tspan fill="#2563EB">P</tspan><tspan fill="#DC2626">B</tspan></text>
          <text x="${padX + 56}" y="${headerTop + 24}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="25" font-weight="900" font-style="italic" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan></text>
          <text x="${padX + 56}" y="${headerTop + 42}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="1.8">STANDINGS INTELLIGENCE CENTRE</text>
        </g>`;

    const compLogoBox = compLogoUri && (/^data:image\//i.test(compLogoUri) || /^https?:\/\//i.test(compLogoUri))
      ? `<rect x="${W / 2 - 26}" y="${headerTop - 2}" width="52" height="52" rx="13" fill="rgba(255,255,255,0.95)" stroke="${theme.primaryBright}" stroke-width="2"/>
         <image href="${escXml(compLogoUri)}" xlink:href="${escXml(compLogoUri)}" x="${W / 2 - 21}" y="${headerTop + 3}" width="42" height="42" preserveAspectRatio="xMidYMid meet"/>`
      : '';

    return `
      ${leftBrand}
      ${compLogoBox}
      <rect x="${W - padX - 280}" y="${headerTop + 4}" width="280" height="38" rx="19" fill="rgba(16,185,129,0.14)" stroke="rgba(16,185,129,0.50)" stroke-width="1.5"/>
      <text x="${W - padX - 140}" y="${headerTop + 28}" text-anchor="middle" fill="#6ee7b7" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900" letter-spacing="1">${escXml(truncate(subtitleBadge, 30))}</text>
    `;
  }

  function renderBrandFooterSvg(W, H, padX, footerH, templateName, dateBadge, pageNum, totalPages, uniqueSuffix) {
    const footerY = H - footerH;
    const brandApi = root.DeepPredictTemplateBrand || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictTemplateBrand : null);
    const footerLeft = brandApi && typeof brandApi.renderFooterBrandLockupSvg === 'function'
      ? brandApi.renderFooterBrandLockupSvg(padX, footerY + 36, {
          emblemSize: 24,
          fontSize: 18,
          suffix: '.COM/STANDINGS',
          suffixFill: '#e2e8f0',
          uniqueId: `stFtr_${uniqueSuffix}`
        })
      : `<text x="${padX}" y="${footerY + 56}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="18" font-weight="900" letter-spacing="0.8"><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#e2e8f0">.COM/STANDINGS</tspan></text>`;
    const handleTspans = brandApi && typeof brandApi.renderBrandedHandleTspans === 'function'
      ? brandApi.renderBrandedHandleTspans('', ' · t.me/DeepPredictBetFree', '#cbd5e1')
      : `<tspan fill="#cbd5e1">@</tspan><tspan fill="#16A34A">DEEP</tspan><tspan fill="#2563EB">PREDICT</tspan><tspan fill="#DC2626">BET</tspan><tspan fill="#cbd5e1"> · t.me/DeepPredictBetFree</tspan>`;

    return `
      <g data-brand-standard="deeppredictbet-master-v1" data-brand-placement="footer-bar">
        <rect x="0" y="${footerY}" width="${W}" height="${footerH}" fill="rgba(4,9,20,0.97)"/>
        <rect x="0" y="${footerY}" width="${W}" height="3" fill="url(#dpStTriBar)"/>
        <text x="${padX}" y="${footerY + 24}" fill="#7dd3fc" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing="1">VERIFIED STANDINGS DATA · ${escXml(dateBadge)}${totalPages > 1 ? ` · PAGE ${pageNum} OF ${totalPages}` : ''}</text>
        ${footerLeft}
        <text x="${padX}" y="${footerY + 84}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="700">deeppredictbet.com/standings · Dynamic League &amp; Tournament Standings Intelligence · 18+</text>
        <text x="${W - padX}" y="${footerY + 52}" text-anchor="end" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14.5" font-weight="800">${handleTspans}</text>
        <text x="${W - padX}" y="${footerY + 78}" text-anchor="end" fill="#64748b" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="700">${escXml(templateName)} (${W}×${H})</text>
      </g>
    `;
  }

  function renderCanvasShellSvg(W, H, theme) {
    return `
      <defs>
        <linearGradient id="dpStBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${theme.bgStart || '#040915'}"/>
          <stop offset="50%" stop-color="${theme.bgMid || '#0b162f'}"/>
          <stop offset="100%" stop-color="${theme.bgEnd || '#040812'}"/>
        </linearGradient>
        <radialGradient id="dpStCompGlow" cx="50%" cy="10%" r="55%">
          <stop offset="0%" stop-color="${theme.glowColor || theme.primary || '#2563eb'}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${theme.glowColor || theme.primary || '#2563eb'}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="dpStTriBar" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#16A34A"/>
          <stop offset="50%" stop-color="#2563EB"/>
          <stop offset="100%" stop-color="#DC2626"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpStBg)"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#dpStCompGlow)"/>
      <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="24" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="1.5"/>
      <rect x="0" y="0" width="${W}" height="7" fill="url(#dpStTriBar)"/>
    `;
  }

  /**
   * Main generator: Renders 1 or more publication-grade SVG pages for any of the 9 Standings
   * & Statistical Intelligence graphic templates.
   */
  function renderStandingsGraphicPages(config = {}) {
    const rawTpl = String(config.template || 'individual_league_standings');
    const tpl = STANDINGS_GRAPHIC_TEMPLATES[rawTpl] || STANDINGS_GRAPHIC_TEMPLATES.individual_league_standings;
    const dimKey = DIMENSION_MAP[config.orientation || config.dimensions] ? (config.orientation || config.dimensions) : tpl.defaultOrientation;
    const dim = DIMENSION_MAP[dimKey] || DIMENSION_MAP.long_format;
    const W = dim.width;
    const isAutoHeight = Boolean(dim.dynamicHeight || dim.height == null);
    const isLandscape = !isAutoHeight && W > (dim.height || 0);
    const padX = Math.round(W * 0.044);
    const headerTop = !isAutoHeight && (dim.height || 0) >= 1900 ? 58 : 36;
    const footerH = 100;
    const contentTopY = headerTop + (isLandscape ? 148 : 176);

    const payload = config.standingsData || {};
    const comp = payload.competition || config.competitionMeta || { name: config.competitionName || 'Football Competition' };
    const theme = resolveTheme(comp, config.themeOverride || 'auto');
    const seasonDisplay = String(config.seasonOverride || payload.seasonDisplay || (payload.season ? `${payload.season}` : '')).trim();
    const matchweek = String(config.matchweekOverride || payload.matchweek || '').trim();
    const dateBadge = formatDateBadge(config.date || payload.syncMeta?.lastSyncedAt || new Date().toISOString());
    const crestMap = config.inlineCrestMap || {};
    const embedOnly = Boolean(config.embedOnly);
    const compLogoUri = crestMap.__COMP_LOGO__ ||
      (comp.logo && crestMap[`url:${comp.logo}`]) ||
      (typeof comp.logo === 'string' && /^data:image\//i.test(comp.logo) ? comp.logo : (!embedOnly && typeof comp.logo === 'string' && /^https?:\/\//i.test(comp.logo) ? comp.logo : null));

    const compUpper = String(comp.name || 'FOOTBALL').toUpperCase();
    const defaultHeadline = tpl.id === 'multi_competition_standings'
      ? 'TOP LEAGUES STANDINGS'
      : `${compUpper} · ${tpl.defaultHeadline}`;
    const defaultSubtitleParts = [];
    if (seasonDisplay) defaultSubtitleParts.push(seasonDisplay.toUpperCase());
    if (matchweek) defaultSubtitleParts.push(matchweek.toUpperCase());
    defaultSubtitleParts.push(dateBadge);

    const headline = String(config.headline || defaultHeadline).trim().toUpperCase();
    const subtitle = String(config.subtitle !== undefined && config.subtitle !== '' ? config.subtitle : defaultSubtitleParts.join(' · ')).trim().toUpperCase();

    function buildTitleSvg() {
      const titleY = headerTop + (isLandscape ? 94 : 104);
      const hSize = isLandscape ? 38 : (headline.length > 34 ? 30 : (headline.length > 24 ? 36 : 42));
      return `
        <text x="${W / 2}" y="${titleY}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="${hSize}" font-weight="900" letter-spacing="1.4">${escXml(truncate(headline, 48))}</text>
        <rect x="${W / 2 - 140}" y="${titleY + 12}" width="280" height="4" rx="2" fill="url(#dpStTriBar)"/>
        <text x="${W / 2}" y="${titleY + 38}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14.5" font-weight="800" letter-spacing="2">${escXml(truncate(subtitle, 64))}</text>
      `;
    }

    function makePage(svgBody, H, pageNum, totalPages, rowCount, overflowCount = 0, dataVerified = true) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escXml(headline)}">${svgBody}</svg>`;
      return {
        pageNumber: pageNum,
        totalPages,
        svg,
        width: W,
        height: H,
        autoHeight: isAutoHeight,
        template: tpl.id,
        templateName: tpl.name,
        orientation: dimKey,
        headline,
        subtitle,
        competitionName: comp.name || '',
        seasonDisplay,
        matchweek,
        dateBadge,
        rowCount,
        overflowCount,
        dataVerified
      };
    }

    function renderEmptyPage(reasonText) {
      const H = isAutoHeight ? 960 : (dim.height || 1350);
      const body = `
        ${renderCanvasShellSvg(W, H, theme)}
        ${renderBrandHeaderSvg(W, padX, headerTop, 'DATA AVAILABILITY CHECK', theme, compLogoUri, 'empty')}
        ${buildTitleSvg()}
        <rect x="${padX}" y="${contentTopY + 50}" width="${W - padX * 2}" height="240" rx="22" fill="rgba(15,23,42,0.88)" stroke="rgba(245,158,11,0.45)" stroke-width="1.8"/>
        <text x="${W / 2}" y="${contentTopY + 148}" text-anchor="middle" fill="#fde68a" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="900">VERIFIED STANDINGS DATA UNAVAILABLE</text>
        <text x="${W / 2}" y="${contentTopY + 190}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15.5" font-weight="600">${escXml(truncate(reasonText || 'Select a competition & season with published official provider standings.', 76))}</text>
        <text x="${W / 2}" y="${contentTopY + 228}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700">DeepPredictBet never fabricates table positions, points, or player statistics.</text>
        ${renderBrandFooterSvg(W, H, padX, footerH, tpl.shortName, dateBadge, 1, 1, 'empty')}
      `;
      return [makePage(body, H, 1, 1, 0, 0, false)];
    }

    // ── ROUTE 1: MULTI-COMPETITION STANDINGS ──────────────────────────────
    if (tpl.id === 'multi_competition_standings') {
      const multiList = (Array.isArray(config.multiCompetitions) ? config.multiCompetitions : [])
        .filter(c => c && Array.isArray(c.standings) && c.standings.length > 0);
      if (multiList.length === 0) {
        return renderEmptyPage('Load verified multi-competition standings to generate a multi-league snapshot.');
      }
      const perCompMax = Math.min(6, Math.max(3, Number(config.rowsPerCompetition) || 5));
      const rowH = 44;
      const cardHeaderH = 48;
      const cardGap = 18;
      const cols = isLandscape ? 2 : 1;
      const colW = cols === 2 ? (W - padX * 2 - 22) / 2 : (W - padX * 2);

      // Compute exact auto-height
      let totalContentH = 0;
      const cardsMeta = multiList.map(mc => {
        const rows = mc.standings.slice(0, perCompMax);
        const cardH = cardHeaderH + 26 + rows.length * rowH + 12;
        return { mc, rows, cardH };
      });
      if (cols === 2) {
        let lh = 0, rh = 0;
        cardsMeta.forEach((c, idx) => {
          if (idx % 2 === 0) lh += c.cardH + cardGap;
          else rh += c.cardH + cardGap;
        });
        totalContentH = Math.max(lh, rh);
      } else {
        totalContentH = cardsMeta.reduce((s, c) => s + c.cardH + cardGap, 0);
      }

      const H = isAutoHeight ? Math.max(1080, contentTopY + totalContentH + 26 + footerH) : (dim.height || 1350);
      const contentBottomY = H - footerH - 14;
      let body = `
        ${renderCanvasShellSvg(W, H, theme)}
        ${renderBrandHeaderSvg(W, padX, headerTop, `${multiList.length} VERIFIED LEAGUES`, theme, null, 'multi')}
        ${buildTitleSvg()}
      `;

      let renderedRows = 0;
      const colY = [contentTopY, contentTopY];
      cardsMeta.forEach(({ mc, rows, cardH }, idx) => {
        const colIdx = cols === 2 ? (idx % 2) : 0;
        const x = padX + colIdx * (colW + 22);
        const y = colY[colIdx];
        if (!isAutoHeight && y + cardH > contentBottomY) return;

        const cTheme = resolveTheme(mc.competition || {}, 'auto');
        const cTitle = String(mc.competition?.name || mc.slug || 'LEAGUE').toUpperCase();
        const cSub = String(mc.matchweek || mc.seasonDisplay || '').toUpperCase();

        body += `
          <rect x="${x}" y="${y}" width="${colW}" height="${cardH}" rx="16" fill="rgba(10,19,38,0.92)" stroke="${cTheme.primaryBright || '#38bdf8'}" stroke-opacity="0.45" stroke-width="1.5"/>
          <rect x="${x}" y="${y}" width="${colW}" height="${cardHeaderH}" rx="16" fill="${cTheme.primary || '#2563eb'}" fill-opacity="0.28"/>
          <text x="${x + 18}" y="${y + 30}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="18" font-weight="900" letter-spacing="1">${escXml(truncate(cTitle, 28))}</text>
          <text x="${x + colW - 18}" y="${y + 29}" text-anchor="end" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="800">${escXml(cSub)}</text>
          <text x="${x + 26}" y="${y + cardHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800">#</text>
          <text x="${x + 76}" y="${y + cardHeaderH + 17}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800">CLUB</text>
          <text x="${x + colW - 185}" y="${y + cardHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800">P</text>
          <text x="${x + colW - 135}" y="${y + cardHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800">W-D-L</text>
          <text x="${x + colW - 76}" y="${y + cardHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="800">GD</text>
          <text x="${x + colW - 28}" y="${y + cardHeaderH + 17}" text-anchor="middle" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11" font-weight="900">PTS</text>
        `;

        rows.forEach((r, rIdx) => {
          const ry = y + cardHeaderH + 24 + rIdx * rowH;
          const cy = ry + rowH / 2;
          const gdStr = r.goalDiff > 0 ? `+${r.goalDiff}` : `${r.goalDiff}`;
          const gdCol = r.goalDiff > 0 ? '#34d399' : (r.goalDiff < 0 ? '#f87171' : '#94a3b8');
          body += `
            <rect x="${x + 10}" y="${ry + 2}" width="${colW - 20}" height="${rowH - 5}" rx="8" fill="${rIdx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.012)'}"/>
            ${r.zoneColor ? `<rect x="${x + 10}" y="${ry + 5}" width="4" height="${rowH - 11}" rx="2" fill="${r.zoneColor}"/>` : ''}
            <text x="${x + 28}" y="${cy + 5}" text-anchor="middle" fill="${r.zoneColor || '#e2e8f0'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="900">${r.rank}</text>
            ${renderCrestSvg(x + 56, cy, 13, r.name, r.logo, crestMap, r.providerTeamId || r.teamId, { embedOnly })}
            <text x="${x + 78}" y="${cy + 5}" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15.5" font-weight="800">${escXml(truncate(r.name, cols === 2 ? 18 : 26))}</text>
            <text x="${x + colW - 185}" y="${cy + 5}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="700">${r.matchesPlayed}</text>
            <text x="${x + colW - 135}" y="${cy + 5}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700">${r.wins}-${r.draws}-${r.losses}</text>
            <text x="${x + colW - 76}" y="${cy + 5}" text-anchor="middle" fill="${gdCol}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="800">${gdStr}</text>
            <text x="${x + colW - 28}" y="${cy + 5}" text-anchor="middle" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="900">${r.points}</text>
          `;
          renderedRows++;
        });
        colY[colIdx] += cardH + cardGap;
      });

      const totalExpected = cardsMeta.reduce((s, c) => s + c.rows.length, 0);
      body += renderBrandFooterSvg(W, H, padX, footerH, tpl.shortName, dateBadge, 1, 1, 'multi');
      return [makePage(body, H, 1, 1, renderedRows, Math.max(0, totalExpected - renderedRows), true)];
    }

    // ── ROUTE 2: COMPETITION GROUP STANDINGS (WORLD CUP / AFCON / CAF CL / LIBERTADORES / MLS) ─
    if (tpl.id === 'competition_group_standings') {
      const groups = (Array.isArray(payload.groups) ? payload.groups : []).filter(g => Array.isArray(g.standings) && g.standings.length > 0);
      if (groups.length === 0) {
        return renderEmptyPage(`No group-stage standings published for ${comp.name || 'selected competition'}.`);
      }

      const rowH = 44;
      const gHeaderH = 44;
      const cardGap = 16;
      const twoCol = groups.length >= 2 && groups.every(g => g.standings.length <= 6);
      const colW = twoCol ? (W - padX * 2 - 20) / 2 : (W - padX * 2);

      // Paginate for fixed-height dimensions; keep ALL groups on 1 canvas for Full Slate auto-height
      const maxUsableH = isAutoHeight ? 999999 : Math.max(420, (dim.height || 1350) - contentTopY - footerH - 20);
      const groupPages = [];
      if (isAutoHeight) {
        groupPages.push(groups);
      } else {
        let cur = [];
        let curH = 0;
        const step = twoCol ? 2 : 1;
        for (let i = 0; i < groups.length; i += step) {
          const slice = groups.slice(i, i + step);
          const blockH = Math.max(...slice.map(g => gHeaderH + 26 + g.standings.length * rowH + 12)) + cardGap;
          if (cur.length > 0 && curH + blockH > maxUsableH) {
            groupPages.push(cur);
            cur = [];
            curH = 0;
          }
          cur.push(...slice);
          curH += blockH;
        }
        if (cur.length > 0) groupPages.push(cur);
      }

      return groupPages.map((pgGroups, pIdx) => {
        const pNum = pIdx + 1;
        const totalP = groupPages.length;
        let calcH = 0;
        if (twoCol) {
          for (let i = 0; i < pgGroups.length; i += 2) {
            const h1 = gHeaderH + 26 + pgGroups[i].standings.length * rowH + 12;
            const h2 = pgGroups[i + 1] ? (gHeaderH + 26 + pgGroups[i + 1].standings.length * rowH + 12) : 0;
            calcH += Math.max(h1, h2) + cardGap;
          }
        } else {
          calcH = pgGroups.reduce((s, g) => s + (gHeaderH + 26 + g.standings.length * rowH + 12) + cardGap, 0);
        }
        const H = isAutoHeight ? Math.max(1080, contentTopY + calcH + 24 + footerH) : (dim.height || 1350);

        let body = `
          ${renderCanvasShellSvg(W, H, theme)}
          ${renderBrandHeaderSvg(W, padX, headerTop, `${groups.length} GROUPS · VERIFIED`, theme, compLogoUri, `grp_${pNum}`)}
          ${buildTitleSvg()}
        `;

        let rendered = 0;
        let curY = contentTopY;
        const step = twoCol ? 2 : 1;
        for (let i = 0; i < pgGroups.length; i += step) {
          const pair = pgGroups.slice(i, i + step);
          const pairMaxH = Math.max(...pair.map(g => gHeaderH + 26 + g.standings.length * rowH + 12));
          pair.forEach((grp, cIdx) => {
            const x = padX + cIdx * (colW + 20);
            const y = curY;
            const cardH = gHeaderH + 26 + grp.standings.length * rowH + 12;
            body += `
              <rect x="${x}" y="${y}" width="${colW}" height="${cardH}" rx="15" fill="rgba(10,19,38,0.92)" stroke="${theme.primaryBright || '#38bdf8'}" stroke-opacity="0.4" stroke-width="1.5"/>
              <rect x="${x}" y="${y}" width="${colW}" height="${gHeaderH}" rx="15" fill="${theme.primary || '#2563eb'}" fill-opacity="0.30"/>
              <text x="${x + 16}" y="${y + 28}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16.5" font-weight="900" letter-spacing="0.8">${escXml(truncate(String(grp.groupName || '').toUpperCase(), 30))}</text>
              <text x="${x + 24}" y="${y + gHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="10.5" font-weight="800">#</text>
              <text x="${x + 68}" y="${y + gHeaderH + 17}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="10.5" font-weight="800">TEAM</text>
              <text x="${x + colW - 122}" y="${y + gHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="10.5" font-weight="800">P</text>
              <text x="${x + colW - 76}" y="${y + gHeaderH + 17}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="10.5" font-weight="800">GD</text>
              <text x="${x + colW - 28}" y="${y + gHeaderH + 17}" text-anchor="middle" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="10.5" font-weight="900">PTS</text>
            `;
            grp.standings.forEach((r, rIdx) => {
              const ry = y + gHeaderH + 24 + rIdx * rowH;
              const cy = ry + rowH / 2;
              const gdStr = r.goalDiff > 0 ? `+${r.goalDiff}` : `${r.goalDiff}`;
              const gdCol = r.goalDiff > 0 ? '#34d399' : (r.goalDiff < 0 ? '#f87171' : '#94a3b8');
              body += `
                <rect x="${x + 8}" y="${ry + 2}" width="${colW - 16}" height="${rowH - 5}" rx="7" fill="${rIdx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent'}"/>
                ${r.zoneColor ? `<rect x="${x + 8}" y="${ry + 5}" width="4" height="${rowH - 11}" rx="2" fill="${r.zoneColor}"/>` : ''}
                <text x="${x + 24}" y="${cy + 5}" text-anchor="middle" fill="${r.zoneColor || '#e2e8f0'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="900">${r.rank}</text>
                ${renderCrestSvg(x + 48, cy, 12, r.name, r.logo, crestMap, r.providerTeamId || r.teamId, { embedOnly })}
                <text x="${x + 68}" y="${cy + 5}" fill="#f8fafc" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14.5" font-weight="800">${escXml(truncate(r.name, twoCol ? 16 : 28))}</text>
                <text x="${x + colW - 122}" y="${cy + 5}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="700">${r.matchesPlayed}</text>
                <text x="${x + colW - 76}" y="${cy + 5}" text-anchor="middle" fill="${gdCol}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="800">${gdStr}</text>
                <text x="${x + colW - 28}" y="${cy + 5}" text-anchor="middle" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15.5" font-weight="900">${r.points}</text>
              `;
              rendered++;
            });
          });
          curY += pairMaxH + cardGap;
        }

        body += renderBrandFooterSvg(W, H, padX, footerH, tpl.shortName, dateBadge, pNum, totalP, `grp_${pNum}`);
        return makePage(body, H, pNum, totalP, rendered, 0, true);
      });
    }

    // ── ROUTE 3: STATISTICAL LEADERBOARDS (SCORERS / ASSISTS / CLEAN SHEETS / DEFENSE / FORM) ─
    if (['top_goal_scorers', 'top_assist_providers', 'clean_sheets_ranking', 'best_defensive_teams', 'league_form_table'].includes(tpl.id)) {
      const adv = payload.advancedStats || {};
      let rows = [];
      let colTitle = 'STAT';
      let subMetricTitle = 'MATCHES';
      let emptyMsg = `No verified ${tpl.shortName.toLowerCase()} published by the provider for ${comp.name || 'this competition'}.`;

      if (tpl.id === 'top_goal_scorers') {
        rows = Array.isArray(payload.topScorers) && payload.topScorers.length > 0 ? payload.topScorers : (adv.topScorers || []);
        colTitle = 'GOALS';
        subMetricTitle = 'APPS';
      } else if (tpl.id === 'top_assist_providers') {
        rows = Array.isArray(payload.topAssists) && payload.topAssists.length > 0 ? payload.topAssists : (adv.topAssists || []);
        colTitle = 'ASSISTS';
        subMetricTitle = 'APPS';
      } else if (tpl.id === 'clean_sheets_ranking') {
        rows = adv.cleanSheetsRanking || [];
        colTitle = 'CLEAN SHEETS';
        subMetricTitle = 'CS % / GA';
      } else if (tpl.id === 'best_defensive_teams') {
        rows = adv.bestDefense || [];
        colTitle = 'CONCEDED';
        subMetricTitle = 'GA / MATCH';
      } else if (tpl.id === 'league_form_table') {
        rows = adv.currentFormRanking || [];
        colTitle = 'FORM PTS';
        subMetricTitle = 'LAST 5 FORM';
      }

      if (!rows || rows.length === 0) {
        return renderEmptyPage(emptyMsg);
      }

      const maxRows = isAutoHeight ? rows.length : Math.min(rows.length, isLandscape ? 8 : ((dim.height || 1350) >= 1700 ? 14 : 10));
      const slice = rows.slice(0, maxRows);
      const rowH = isLandscape ? 58 : 74;
      const headerRowH = 38;
      const H = isAutoHeight ? Math.max(1080, contentTopY + headerRowH + slice.length * rowH + 34 + footerH) : (dim.height || 1350);
      const boardW = W - padX * 2;
      const isPlayerStat = tpl.id === 'top_goal_scorers' || tpl.id === 'top_assist_providers';

      let body = `
        ${renderCanvasShellSvg(W, H, theme)}
        ${renderBrandHeaderSvg(W, padX, headerTop, `${tpl.shortName.toUpperCase()} · VERIFIED`, theme, compLogoUri, tpl.id)}
        ${buildTitleSvg()}
        <rect x="${padX}" y="${contentTopY}" width="${boardW}" height="${headerRowH}" rx="10" fill="${theme.primary || '#2563eb'}" fill-opacity="0.30" stroke="${theme.primaryBright || '#38bdf8'}" stroke-opacity="0.4" stroke-width="1.2"/>
        <text x="${padX + 36}" y="${contentTopY + 24}" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="900">RANK</text>
        <text x="${padX + 114}" y="${contentTopY + 24}" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="900">${isPlayerStat ? 'PLAYER &amp; CLUB' : 'CLUB'}</text>
        <text x="${padX + boardW - 230}" y="${contentTopY + 24}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="900">${subMetricTitle}</text>
        <text x="${padX + boardW - 72}" y="${contentTopY + 24}" text-anchor="middle" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="900">${colTitle}</text>
      `;

      let curY = contentTopY + headerRowH + 10;
      slice.forEach((r, idx) => {
        const cy = curY + (rowH - 8) / 2;
        const rankAccent = idx === 0 ? '#fbbf24' : (idx === 1 ? '#e2e8f0' : (idx === 2 ? '#f97316' : '#94a3b8'));
        const clubName = isPlayerStat ? (r.teamName || '') : (r.name || '');
        const clubLogo = isPlayerStat ? r.teamLogo : r.logo;
        const primaryTitle = isPlayerStat ? r.playerName : r.name;
        const primaryVal = tpl.id === 'top_goal_scorers' ? r.goals
          : tpl.id === 'top_assist_providers' ? r.assists
          : tpl.id === 'clean_sheets_ranking' ? r.cleanSheets
          : tpl.id === 'best_defensive_teams' ? r.goalsAgainst
          : `${r.last5Points} pts`;

        let subCellSvg = '';
        if (tpl.id === 'league_form_table') {
          subCellSvg = renderFormBadgesSvg(r.form, padX + boardW - 282, cy);
        } else if (tpl.id === 'clean_sheets_ranking') {
          subCellSvg = `<text x="${padX + boardW - 230}" y="${cy + 6}" text-anchor="middle" fill="#7dd3fc" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="800">${r.cleanSheetPct}% · ${r.goalsAgainst} GA</text>`;
        } else if (tpl.id === 'best_defensive_teams') {
          subCellSvg = `<text x="${padX + boardW - 230}" y="${cy + 6}" text-anchor="middle" fill="#34d399" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="800">${r.concededPerMatch} / game (${r.matchesPlayed}P)</text>`;
        } else {
          subCellSvg = `<text x="${padX + boardW - 230}" y="${cy + 6}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="800">${r.matches != null ? `${r.matches} apps` : '—'}</text>`;
        }

        body += `
          <rect x="${padX}" y="${curY}" width="${boardW}" height="${rowH - 8}" rx="13" fill="${idx === 0 ? 'rgba(251,191,36,0.10)' : 'rgba(13,23,44,0.90)'}" stroke="${idx === 0 ? 'rgba(251,191,36,0.5)' : 'rgba(148,163,184,0.18)'}" stroke-width="1.3"/>
          <rect x="${padX}" y="${curY}" width="5" height="${rowH - 8}" rx="2.5" fill="${rankAccent}"/>
          <text x="${padX + 36}" y="${cy + 7}" text-anchor="middle" fill="${rankAccent}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="900">${r.rank || (idx + 1)}</text>
          ${renderCrestSvg(padX + 82, cy, 19, clubName || primaryTitle, clubLogo, crestMap, r.providerTeamId || r.teamId, { embedOnly })}
          <text x="${padX + 114}" y="${isPlayerStat ? cy - 2 : cy + 7}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="20" font-weight="900">${escXml(truncate(primaryTitle, 26))}</text>
          ${isPlayerStat ? `<text x="${padX + 114}" y="${cy + 19}" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="700">${escXml(truncate(`${clubName}${r.position ? ` · ${r.position}` : ''}`, 32))}</text>` : ''}
          ${subCellSvg}
          <rect x="${padX + boardW - 122}" y="${curY + 10}" width="100" height="${rowH - 28}" rx="10" fill="${idx === 0 ? 'rgba(251,191,36,0.22)' : 'rgba(37,99,235,0.22)'}" stroke="${idx === 0 ? '#fbbf24' : (theme.primaryBright || '#38bdf8')}" stroke-width="1.5"/>
          <text x="${padX + boardW - 72}" y="${cy + 7}" text-anchor="middle" fill="${idx === 0 ? '#fde68a' : '#ffffff'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="22" font-weight="900">${escXml(String(primaryVal))}</text>
        `;
        curY += rowH;
      });

      body += renderBrandFooterSvg(W, H, padX, footerH, tpl.shortName, dateBadge, 1, 1, tpl.id);
      return [makePage(body, H, 1, 1, slice.length, Math.max(0, rows.length - slice.length), true)];
    }

    // ── ROUTE 4: INDIVIDUAL LEAGUE STANDINGS & INDIVIDUAL TOURNAMENT STANDINGS (LEAGUE PHASE) ─
    const allRows = Array.isArray(payload.standings) ? payload.standings : [];
    if (allRows.length === 0) {
      return renderEmptyPage(`No verified standings rows available for ${comp.name || 'selected competition'}.`);
    }

    const rowH = isLandscape ? 44 : 52;
    const tableHeaderH = 40;
    const legendH = 38;
    const boardW = W - padX * 2;
    const hasForm = allRows.some(r => Array.isArray(r.form) && r.form.length > 0);

    // Collect distinct official qualification/relegation zones for clean legend
    const legendMap = new Map();
    for (const r of allRows) {
      if (r.zoneColor && r.zoneLabel && !legendMap.has(r.zoneLabel)) {
        legendMap.set(r.zoneLabel, r.zoneColor);
      }
    }
    const legendEntries = Array.from(legendMap.entries()).slice(0, 5);

    // Paginate cleanly for fixed-height dimensions; put ALL rows on 1 Full-Slate canvas for auto-height!
    const rowPages = [];
    if (isAutoHeight) {
      rowPages.push(allRows);
    } else {
      const usableH = Math.max(260, (dim.height || 1350) - contentTopY - tableHeaderH - legendH - footerH - 26);
      const rowsPerPage = Math.max(5, Math.floor(usableH / rowH));
      for (let i = 0; i < allRows.length; i += rowsPerPage) {
        rowPages.push(allRows.slice(i, i + rowsPerPage));
      }
    }

    return rowPages.map((pgRows, pIdx) => {
      const pNum = pIdx + 1;
      const totalP = rowPages.length;
      const exactTableH = tableHeaderH + 8 + pgRows.length * rowH + (legendEntries.length > 0 ? legendH : 8);
      const H = isAutoHeight ? Math.max(1080, contentTopY + exactTableH + 24 + footerH) : (dim.height || 1350);

      // Column X positions (clean responsive horizontal proportions)
      const colPtsX = padX + boardW - (hasForm ? 162 : 42);
      const colFormX = padX + boardW - 116;
      const colGdX = colPtsX - 58;
      const colGaX = colGdX - 52;
      const colGfX = colGaX - 50;
      const colLX = colGfX - 46;
      const colDX = colLX - 44;
      const colWX = colDX - 44;
      const colPX = colWX - 46;

      let body = `
        ${renderCanvasShellSvg(W, H, theme)}
        ${renderBrandHeaderSvg(W, padX, headerTop, `${allRows.length} CLUBS · OFFICIAL TABLE`, theme, compLogoUri, `tbl_${pNum}`)}
        ${buildTitleSvg()}

        <!-- Table Column Header -->
        <rect x="${padX}" y="${contentTopY}" width="${boardW}" height="${tableHeaderH}" rx="11" fill="${theme.primary || '#2563eb'}" fill-opacity="0.34" stroke="${theme.primaryBright || '#38bdf8'}" stroke-opacity="0.45" stroke-width="1.2"/>
        <text x="${padX + 28}" y="${contentTopY + 25}" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">POS</text>
        <text x="${padX + 94}" y="${contentTopY + 25}" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">CLUB</text>
        <text x="${colPX}" y="${contentTopY + 25}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">P</text>
        <text x="${colWX}" y="${contentTopY + 25}" text-anchor="middle" fill="#86efac" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">W</text>
        <text x="${colDX}" y="${contentTopY + 25}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">D</text>
        <text x="${colLX}" y="${contentTopY + 25}" text-anchor="middle" fill="#fca5a5" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">L</text>
        <text x="${colGfX}" y="${contentTopY + 25}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">GF</text>
        <text x="${colGaX}" y="${contentTopY + 25}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">GA</text>
        <text x="${colGdX}" y="${contentTopY + 25}" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="900">GD</text>
        <text x="${colPtsX}" y="${contentTopY + 25}" text-anchor="middle" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="900">PTS</text>
        ${hasForm ? `<text x="${colFormX + 46}" y="${contentTopY + 25}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="900">FORM</text>` : ''}
      `;

      let curY = contentTopY + tableHeaderH + 8;
      pgRows.forEach((r, idx) => {
        const cy = curY + (rowH - 5) / 2;
        const gdStr = r.goalDiff > 0 ? `+${r.goalDiff}` : `${r.goalDiff}`;
        const gdCol = r.goalDiff > 0 ? '#34d399' : (r.goalDiff < 0 ? '#f87171' : '#94a3b8');
        const rowBg = idx % 2 === 0 ? 'rgba(13,23,44,0.88)' : 'rgba(9,16,33,0.82)';

        body += `
          <rect x="${padX}" y="${curY}" width="${boardW}" height="${rowH - 5}" rx="10" fill="${rowBg}" stroke="rgba(148,163,184,0.14)" stroke-width="1"/>
          ${r.zoneColor ? `<rect x="${padX}" y="${curY + 3}" width="5" height="${rowH - 11}" rx="2.5" fill="${r.zoneColor}"/>` : ''}
          <text x="${padX + 28}" y="${cy + 6}" text-anchor="middle" fill="${r.zoneColor || '#e2e8f0'}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16" font-weight="900">${r.rank}</text>
          ${renderCrestSvg(padX + 64, cy, 15, r.name, r.logo, crestMap, r.providerTeamId || r.teamId, { embedOnly })}
          <text x="${padX + 94}" y="${cy + 6}" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="16.5" font-weight="800">${escXml(truncate(r.name, hasForm ? 21 : 28))}</text>
          <text x="${colPX}" y="${cy + 6}" text-anchor="middle" fill="#e2e8f0" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="700">${r.matchesPlayed}</text>
          <text x="${colWX}" y="${cy + 6}" text-anchor="middle" fill="#34d399" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="800">${r.wins}</text>
          <text x="${colDX}" y="${cy + 6}" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="700">${r.draws}</text>
          <text x="${colLX}" y="${cy + 6}" text-anchor="middle" fill="#f87171" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="700">${r.losses}</text>
          <text x="${colGfX}" y="${cy + 6}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="700">${r.goalsFor}</text>
          <text x="${colGaX}" y="${cy + 6}" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="700">${r.goalsAgainst}</text>
          <text x="${colGdX}" y="${cy + 6}" text-anchor="middle" fill="${gdCol}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15" font-weight="900">${gdStr}</text>
          <rect x="${colPtsX - 24}" y="${curY + 6}" width="48" height="${rowH - 17}" rx="8" fill="rgba(251,191,36,0.16)" stroke="rgba(251,191,36,0.45)" stroke-width="1"/>
          <text x="${colPtsX}" y="${cy + 6}" text-anchor="middle" fill="#fde68a" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="17" font-weight="900">${r.points}</text>
          ${hasForm ? renderFormBadgesSvg(r.form, colFormX, cy) : ''}
        `;
        curY += rowH;
      });

      if (legendEntries.length > 0) {
        let lx = padX + 8;
        const ly = curY + 20;
        legendEntries.forEach(([label, color]) => {
          const shortLbl = truncate(label, 26);
          if (lx + 110 > W - padX) return;
          body += `
            <rect x="${lx}" y="${ly - 10}" width="11" height="11" rx="3" fill="${color}"/>
            <text x="${lx + 16}" y="${ly}" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.2" font-weight="700">${escXml(shortLbl)}</text>
          `;
          lx += Math.min(220, 32 + shortLbl.length * 6.7);
        });
      }

      body += renderBrandFooterSvg(W, H, padX, footerH, tpl.shortName, dateBadge, pNum, totalP, `tbl_${pNum}`);
      return makePage(body, H, pNum, totalP, pgRows.length, 0, true);
    });
  }

  async function fetchImageUrlAsDataUri(url, timeoutMs = 4500) {
    if (!url || typeof root.fetch !== 'function') return null;
    if (/^data:image\//i.test(url)) return url;
    if (crestInlineCache.has(url)) return crestInlineCache.get(url);

    async function attemptFetch(targetUrl) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const res = await root.fetch(targetUrl, { mode: 'cors', signal: ctrl ? ctrl.signal : undefined });
        if (timer) clearTimeout(timer);
        if (!res || !res.ok) return null;
        const ct = String(res.headers && res.headers.get ? (res.headers.get('content-type') || '') : '').toLowerCase();
        if (ct && !ct.startsWith('image/')) return null;

        if (typeof FileReader !== 'undefined') {
          const blob = await res.blob();
          const dataUri = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
          return dataUri && /^data:image\//i.test(dataUri) ? dataUri : null;
        }
        // Node.js runtime support (for verification tests & server-side rendering)
        if (typeof Buffer !== 'undefined' && typeof res.arrayBuffer === 'function') {
          const buf = Buffer.from(await res.arrayBuffer());
          const mime = ct && ct.startsWith('image/') ? ct.split(';')[0] : 'image/png';
          return `data:${mime};base64,${buf.toString('base64')}`;
        }
        return null;
      } catch (e) {
        if (timer) clearTimeout(timer);
        return null;
      }
    }

    // Optimize 500x500px ESPN PNG crests to crisp 96x96px (3x retina for 30px badges, ~10x smaller
    // SVG payload so iPhone/iPad Safari decodes 36-club graphics instantly without memory pressure!)
    let optimizedUrl = url;
    try {
      const parsed = new URL(String(url));
      if (parsed.hostname.toLowerCase() === 'a.espncdn.com' && /^\/i\/(teamlogos|leaguelogos)\/soccer\/500\//i.test(parsed.pathname)) {
        optimizedUrl = `https://a.espncdn.com/combiner/i?img=${encodeURIComponent(parsed.pathname)}&w=96&h=96`;
      }
    } catch (e) {}

    // 1. Direct provider CDN fetch (fast path: a.espncdn.com & media.api-sports.io send ACAO: *)
    let dataUri = await attemptFetch(optimizedUrl);
    if (!dataUri && optimizedUrl !== url) {
      dataUri = await attemptFetch(url);
    }

    // 2. Same-origin Cloudflare Edge Crest Proxy fallback (guarantees zero CORS blocks on Safari/iPad/mobile!)
    if (!dataUri && typeof location !== 'undefined' && /^https?:/i.test(String(location.protocol || ''))) {
      dataUri = await attemptFetch(`/api/media/crest-proxy?url=${encodeURIComponent(optimizedUrl)}`);
      if (!dataUri && optimizedUrl !== url) {
        dataUri = await attemptFetch(`/api/media/crest-proxy?url=${encodeURIComponent(url)}`);
      }
    }

    if (dataUri) {
      crestInlineCache.set(url, dataUri);
    }
    return dataUri;
  }

  /**
   * Reliably preloads ALL official club crests & competition logos into base64 data URIs,
   * keyed primarily by stable teamId (`id:<teamId>`) and verified logoUrl (`url:<logoUrl>`).
   * Flags any missing or unretrievable club logo mappings in `map.__audit.missing` for admin review.
   */
  async function preloadStandingsCrestsAsDataUris(payload = {}, multiCompetitions = []) {
    const map = {};
    const missing = [];
    const compKey = String(payload.competition?.espnSlug || payload.competition?.id || 'global');
    if (typeof root.fetch !== 'function') {
      Object.defineProperty(map, '__audit', { value: { total: 0, loaded: 0, missing }, enumerable: false });
      return map;
    }

    const tasks = [];
    const seenUrls = new Map();

    const registerAsset = ({ id = null, name = '', url = '', isCompLogo = false }) => {
      const cleanUrl = typeof url === 'string' && /^https?:\/\//i.test(url.trim()) ? url.trim() : '';
      if (!cleanUrl) {
        if (!isCompLogo && name) {
          missing.push({ teamId: id || null, name, reason: 'No official provider logo URL supplied' });
        }
        return;
      }
      const existing = seenUrls.get(cleanUrl);
      if (existing) {
        if (id) existing.ids.add(String(id));
        if (name) existing.names.add(name);
        if (isCompLogo) existing.isCompLogo = true;
        return;
      }
      const item = {
        url: cleanUrl,
        ids: new Set(id ? [String(id)] : []),
        names: new Set(name ? [name] : []),
        isCompLogo: Boolean(isCompLogo)
      };
      seenUrls.set(cleanUrl, item);
      tasks.push(item);
    };

    if (payload.competition?.logo) {
      registerAsset({ url: payload.competition.logo, isCompLogo: true });
    }
    const collectRow = (r) => {
      if (!r) return;
      const tid = r.providerTeamId || r.teamId || null;
      const name = r.teamName || r.name || '';
      const url = r.teamLogo || r.logo || '';
      registerAsset({ id: tid, name, url });
    };
    (payload.standings || []).forEach(collectRow);
    (payload.groups || []).forEach(g => (g.standings || []).forEach(collectRow));
    (payload.topScorers || []).forEach(collectRow);
    (payload.topAssists || []).forEach(collectRow);
    (multiCompetitions || []).forEach(mc => {
      if (mc && mc.competition?.logo) registerAsset({ url: mc.competition.logo, isCompLogo: true });
      (mc && mc.standings || []).slice(0, 8).forEach(collectRow);
    });

    // Concurrency-capped batch preload (supports up to 64 crests cleanly for 36-club UCL & 48-nation World Cup)
    const slice = tasks.slice(0, 64);
    let cursor = 0;
    let loadedCount = 0;
    const workers = Array.from({ length: Math.min(10, slice.length) }, async () => {
      while (cursor < slice.length) {
        const item = slice[cursor++];
        const dataUri = await fetchImageUrlAsDataUri(item.url);
        if (dataUri) {
          loadedCount++;
          map[`url:${item.url}`] = dataUri;
          map[item.url] = dataUri;
          if (item.isCompLogo) map.__COMP_LOGO__ = dataUri;
          for (const id of item.ids) map[`id:${id}`] = dataUri;
          for (const nm of item.names) map[nm] = dataUri;
        } else if (!item.isCompLogo) {
          missing.push({
            teamId: Array.from(item.ids)[0] || null,
            name: Array.from(item.names)[0] || 'Unknown Club',
            url: item.url,
            reason: 'Logo failed direct & proxy image retrieval'
          });
        }
      }
    });
    await Promise.allSettled(workers);

    const audit = { total: slice.length, loaded: loadedCount, missing };
    lastCrestAuditByComp.set(compKey, audit);
    Object.defineProperty(map, '__audit', { value: audit, enumerable: false });
    return map;
  }

  async function renderStandingsGraphicPngDataUrl(config = {}, pageIndex = 0) {
    const inlineCrestMap = (config.inlineCrestMap && Object.keys(config.inlineCrestMap).length > 0)
      ? config.inlineCrestMap
      : await preloadStandingsCrestsAsDataUris(config.standingsData || {}, config.multiCompetitions || []);
    const pages = renderStandingsGraphicPages({ ...config, inlineCrestMap, embedOnly: true });
    const page = pages[Math.min(Math.max(0, pageIndex), pages.length - 1)] || pages[0];
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(page.svg)}`;

    const exporter = root.DeepPredictMobileExport || (typeof globalThis !== 'undefined' ? globalThis.DeepPredictMobileExport : null);
    if (exporter && typeof exporter.svgToPngBlob === 'function' && typeof document !== 'undefined') {
      const { blob, width, height } = await exporter.svgToPngBlob(page.svg, page.width, page.height, { bgColor: '#040915' });
      const pngDataUrl = await exporter.blobToDataUrl(blob);
      return { ...page, width, height, pngBlob: blob, pngDataUrl, svgDataUrl, inlineCrestMap };
    }

    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      return { ...page, pngBlob: null, pngDataUrl: null, svgDataUrl, inlineCrestMap };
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
          ctx.fillStyle = '#040915';
          ctx.fillRect(0, 0, page.width, page.height);
          ctx.drawImage(img, 0, 0, page.width, page.height);
          resolve(canvas.toDataURL('image/png'));
        } catch (err) { reject(err); }
      };
      img.onerror = () => reject(new Error('Failed to rasterize Standings SVG'));
      img.src = svgB64;
    });
    return { ...page, pngBlob: null, pngDataUrl, svgDataUrl, inlineCrestMap };
  }

  function generateStandingsCaption(config = {}) {
    const tpl = STANDINGS_GRAPHIC_TEMPLATES[config.template] || STANDINGS_GRAPHIC_TEMPLATES.individual_league_standings;
    const payload = config.standingsData || {};
    const compName = payload.competition?.name || config.competitionName || 'Football';
    const season = config.seasonOverride || payload.seasonDisplay || '';
    const mw = config.matchweekOverride || payload.matchweek || '';
    const topRows = (payload.standings || []).slice(0, 5);
    const lines = [
      `📊 ${compName.toUpperCase()} — ${tpl.shortName.toUpperCase()}${mw ? ` (${mw})` : ''}`,
      season ? `🏆 ${season}` : ''
    ].filter(Boolean);

    if (tpl.id === 'top_goal_scorers' && (payload.topScorers || []).length > 0) {
      lines.push('');
      payload.topScorers.slice(0, 5).forEach((s, i) => lines.push(`${i + 1}. ${s.playerName} (${s.teamName}) — ${s.goals} Goals`));
    } else if (tpl.id === 'top_assist_providers' && (payload.topAssists || []).length > 0) {
      lines.push('');
      payload.topAssists.slice(0, 5).forEach((a, i) => lines.push(`${i + 1}. ${a.playerName} (${a.teamName}) — ${a.assists} Assists`));
    } else if (topRows.length > 0) {
      lines.push('');
      topRows.forEach(r => lines.push(`${r.rank}. ${r.name} — ${r.points} pts (${r.matchesPlayed}P, GD ${r.goalDiff > 0 ? '+' : ''}${r.goalDiff})`));
    }

    lines.push('');
    lines.push('🔗 Live Tables, Form, Clean Sheets & Stats: https://deeppredictbet.com/standings');
    lines.push(`#DeepPredictBet #${compName.replace(/[^A-Za-z0-9]/g, '')} #FootballStandings #FootballAnalytics`);

    return {
      fullCaption: lines.join('\n'),
      xCaption: `📊 ${compName} ${tpl.shortName}${mw ? ` (${mw})` : ''} — live verified tables & stats on https://deeppredictbet.com/standings #DeepPredictBet`
    };
  }

  const api = {
    STANDINGS_GRAPHIC_TEMPLATES,
    DIMENSION_MAP,
    NEUTRAL_SHIELD_DATA_URI,
    isStandingsTemplate,
    resolveOfficialCrestHref,
    fetchImageUrlAsDataUri,
    renderStandingsGraphicPages,
    preloadStandingsCrestsAsDataUris,
    renderStandingsGraphicPngDataUrl,
    generateStandingsCaption,
    getLastCrestAudit: (compKey) => lastCrestAuditByComp.get(String(compKey || '')) || null
  };

  root.StandingsGraphicsRenderer = api;
  if (typeof globalThis !== 'undefined') globalThis.StandingsGraphicsRenderer = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
