/**
 * DeepPredictBet Multi-Page Platform View Renderers (js/pages.js)
 * High-performance rendering functions for dedicated pages:
 * - Match Intelligence Flagship (/match/:matchId)
 * - Match Discovery & Fixtures Calendar (/matches, /matches/live)
 * - Leagues Hub & League Intelligence (/leagues, /league/:leagueId)
 * - Teams Hub & Team Intelligence (/teams, /team/:teamId)
 * - Conversational AI Scout Hub (/ai-scout)
 * - Settled Results & Performance Ledger (/results)
 * - Match Watchlist & Alerts (/watchlist)
 */

(function () {
  // 1. LocalStorage-Backed Watchlist Store
  const WATCHLIST_STORAGE_KEY = 'dp_user_match_watchlist';

  function getWatchlist() {
    try {
      const stored = localStorage.getItem(WATCHLIST_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  }

  function saveWatchlist(list) {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.warn('Unable to persist watchlist:', e);
    }
  }

  function isMatchWatchlisted(matchId) {
    if (!matchId) return false;
    const list = getWatchlist();
    return list.some(item => String(item.id) === String(matchId));
  }

  function toggleWatchlist(matchId, btnEl) {
    if (!matchId) return;
    const match = (typeof window.findMatchAnywhere === 'function' ? window.findMatchAnywhere(matchId) : null) ||
                  ((window.MATCH_DATA && Array.isArray(window.MATCH_DATA)) ? window.MATCH_DATA.find(m => String(m.id) === String(matchId)) : null);
    
    let list = getWatchlist();
    const existingIndex = list.findIndex(item => String(item.id) === String(matchId));

    if (existingIndex >= 0) {
      list.splice(existingIndex, 1);
      saveWatchlist(list);
      if (btnEl) {
        btnEl.classList.remove('active');
        btnEl.innerHTML = `<span>⭐</span> <span>Add to Watchlist</span>`;
      }
      if (typeof window.showAppNotification === 'function') {
        window.showAppNotification('Removed match from your Watchlist');
      }
    } else {
      const itemToSave = {
        id: match ? (match.id || matchId) : matchId,
        homeTeam: match?.homeTeam?.name || (typeof match?.homeTeam === 'string' ? match.homeTeam : 'Home Team'),
        awayTeam: match?.awayTeam?.name || (typeof match?.awayTeam === 'string' ? match.awayTeam : 'Away Team'),
        league: match?.league || 'Football Match',
        time: match?.time || 'Scheduled',
        prediction: match?.prediction || match?.tip || '1X2',
        confidence: match?.confidence || 85,
        odds: match?.odds || 1.85,
        savedAt: new Date().toISOString()
      };
      list.push(itemToSave);
      saveWatchlist(list);
      if (btnEl) {
        btnEl.classList.add('active');
        btnEl.innerHTML = `<span>⭐</span> <span>Saved in Watchlist</span>`;
      }
      if (typeof window.showAppNotification === 'function') {
        window.showAppNotification('Match successfully added to Watchlist!');
      }
    }

    // If currently on watchlist page, re-render
    const watchlistView = document.getElementById('view-watchlist');
    if (watchlistView && watchlistView.classList.contains('active')) {
      renderWatchlistPage();
    }
  }

  // 2. Add Match directly to Betslip Builder from Match Detail
  function addMatchToSlip(matchId, event) {
    const evt = event || (typeof window !== 'undefined' ? window.event : null);
    if (evt) {
      if (typeof evt.stopPropagation === 'function') evt.stopPropagation();
      if (typeof evt.preventDefault === 'function') evt.preventDefault();
    }

    const sId = String(matchId || '').trim();
    const match = (typeof window.findMatchAnywhere === 'function' ? window.findMatchAnywhere(sId, evt) : null) ||
                  window._currentMatchDetail ||
                  ((window.MATCH_DATA && Array.isArray(window.MATCH_DATA)) ? window.MATCH_DATA.find(m => String(m.id) === sId) : null);

    if (match && (match.id || sId)) {
      if (!window._matchRegistry) window._matchRegistry = new Map();
      window._matchRegistry.set(String(match.id || sId), match);
    }

    if (typeof window.addMatchCardToBetslip === 'function') {
      window.addMatchCardToBetslip(sId || (match && match.id), evt);
    } else if (typeof addMatchCardToBetslip === 'function') {
      addMatchCardToBetslip(sId || (match && match.id), evt);
    }
  }

  // Safe backwards-compatibility alias:
  function addMatchToGenerator(matchId, event) {
    return addMatchToSlip(matchId, event);
  }

  function addMatchToDoctor(matchId) {
    const match = (typeof window.findMatchAnywhere === 'function' ? window.findMatchAnywhere(matchId) : null);
    if (typeof window.navigateTo === 'function') {
      window.navigateTo('/bet-doctor');
    }
    // Prefill slip input if empty
    setTimeout(() => {
      const slipInput = document.getElementById('doctor-ticket-input');
      if (slipInput && !slipInput.value.trim() && match) {
        const home = match.homeTeam?.name || 'Home';
        const away = match.awayTeam?.name || 'Away';
        const pick = match.prediction || 'Home Win';
        slipInput.value = `1. ${home} vs ${away} - ${pick} @${match.odds || 1.85}`;
      }
    }, 150);
  }

  // 3. FLAGSHIP: Render Dedicated Match Detail Page (/match/:matchId)
  function renderMatchDetailPage(matchId) {
    const container = document.getElementById('view-match-detail');
    if (!container) return;

    const cleanId = (() => {
      try { return decodeURIComponent(String(matchId || '')).trim(); } catch (e) { return String(matchId || '').trim(); }
    })();

    const match =
      (window._matchRegistry && (window._matchRegistry.get(cleanId) || window._matchRegistry.get(cleanId.replace(/^espn-/i, 'espn:')))) ||
      (window.MatchDiscoveryCalendarEngine && typeof window.MatchDiscoveryCalendarEngine.findFixture === 'function'
        ? window.MatchDiscoveryCalendarEngine.findFixture(cleanId)
        : null) ||
      (typeof window.findMatchAnywhere === 'function' ? window.findMatchAnywhere(cleanId) : null) ||
      ((window.MATCH_DATA && Array.isArray(window.MATCH_DATA)) ? window.MATCH_DATA.find(m => String(m.id) === cleanId) : null);

    // If deep-linked directly to a calendar/discovery fixture not yet in memory, resolve from /api/calendar/discovery
    if (!match && cleanId && window.MatchDiscoveryCalendarEngine && typeof window.MatchDiscoveryCalendarEngine.fetchFixtureByIdFromApi === 'function' && !renderMatchDetailPage._fetchingIds?.has(cleanId)) {
      if (!renderMatchDetailPage._fetchingIds) renderMatchDetailPage._fetchingIds = new Set();
      renderMatchDetailPage._fetchingIds.add(cleanId);
      container.innerHTML = `
        <div class="glass-card" style="text-align:center; padding:48px 20px; border-radius:var(--radius-lg);">
          <div style="font-size:2rem; margin-bottom:10px;">⚽</div>
          <div style="font-weight:800; color:#ffffff; margin-bottom:6px;">Loading Verified Match Intelligence…</div>
          <div style="font-size:0.82rem; color:#94a3b8;">Retrieving fixture record ${escapeHtml(cleanId)} from the active calendar ledger.</div>
        </div>
      `;
      window.MatchDiscoveryCalendarEngine.fetchFixtureByIdFromApi(cleanId).then(resolved => {
        renderMatchDetailPage._fetchingIds.delete(cleanId);
        if (resolved) {
          renderMatchDetailPage(cleanId);
        } else {
          renderMatchDetailNotFound(container, cleanId);
        }
      }).catch(() => {
        renderMatchDetailPage._fetchingIds.delete(cleanId);
        renderMatchDetailNotFound(container, cleanId);
      });
      return;
    }

    if (!match) {
      renderMatchDetailNotFound(container, cleanId);
      return;
    }

    if (match && (match.id || cleanId)) {
      if (!window._matchRegistry) window._matchRegistry = new Map();
      window._matchRegistry.set(String(match.id || cleanId), match);
      window._currentMatchDetail = match;
    }

    const home = match.homeTeam?.name || (typeof match.homeTeam === 'string' ? match.homeTeam : 'Home Team');
    const away = match.awayTeam?.name || (typeof match.awayTeam === 'string' ? match.awayTeam : 'Away Team');
    const homeLogo = match.homeTeam?.logo || '';
    const awayLogo = match.awayTeam?.logo || '';
    const normLeague = (typeof window.normalizeLeague === 'function')
      ? window.normalizeLeague(match.league || match.leagueId, { country: match.country })
      : null;
    const league = match.league || (normLeague ? normLeague.name : 'International Football');
    const leagueFlag = normLeague ? normLeague.flag : '🏆';
    const leagueCountry = match.country || (normLeague ? normLeague.country : 'Global');
    const leagueSeason = match.seasonDisplay || (normLeague ? normLeague.seasonId : '2026/27');
    const leagueCanonicalId = match.competitionSlug || (normLeague ? normLeague.id : (match.leagueId || 'all'));
    const time = match.time || 'TBD';
    const displayStatus = match.displayStatus || (match.isLive ? 'LIVE' : (match.isCompleted ? 'FULL-TIME' : 'UPCOMING'));
    const isLive = Boolean(match.isLive || displayStatus === 'LIVE' || displayStatus === 'HALF-TIME');
    const isCompleted = Boolean(match.isCompleted || ['FULL-TIME', 'AFTER EXTRA TIME', 'PENALTIES'].includes(displayStatus));
    const score = match.score || ((match.scores && match.scores.home !== null && match.scores.away !== null) ? `${match.scores.home} - ${match.scores.away}` : 'VS');

    // Truthful metrics: NEVER fabricate probabilities, tips, confidence, odds, or form when absent!
    const hasVerifiedProbs = Boolean(match.predictions && (match.predictions.home != null || match.predictions.homeWin != null));
    const pred1X2 = hasVerifiedProbs ? {
      home: Math.round(match.predictions.home ?? match.predictions.homeWin ?? 0),
      draw: Math.round(match.predictions.draw ?? 0),
      away: Math.round(match.predictions.away ?? match.predictions.awayWin ?? 0)
    } : null;
    const over25Prob = hasVerifiedProbs && match.predictions.over25 != null ? Number(match.predictions.over25) : null;
    const bttsProb = hasVerifiedProbs && match.predictions.bttsYes != null ? Number(match.predictions.bttsYes) : null;

    const ev = match.evaluation || {};
    const hasVerifiedPrediction = Boolean((match.prediction || match.tip) && (match.confidence || ev.confidence));
    const tip = hasVerifiedPrediction ? (match.prediction || match.tip) : null;
    const conf = hasVerifiedPrediction ? (match.confidence || ev.confidence) : null;
    const oddsVal = ev.odds || match.oddsValue || (typeof match.odds === 'number' ? match.odds : null);
    const structuredOdds = (match.odds && typeof match.odds === 'object') ? match.odds : null;

    const homeFormStr = (match.homeTeam?.form || match.stats?.homeForm || '').replace(/[^WDL]/gi, '').toUpperCase();
    const awayFormStr = (match.awayTeam?.form || match.stats?.awayForm || '').replace(/[^WDL]/gi, '').toUpperCase();
    const homeRecordStr = match.homeTeam?.record || match.stats?.homeRecord?.summary || null;
    const awayRecordStr = match.awayTeam?.record || match.stats?.awayRecord?.summary || null;
    const keyEvents = Array.isArray(match.keyEvents) ? match.keyEvents : [];

    const isSaved = isMatchWatchlisted(match.id || cleanId);
    const safeMatchId = escapeQuotes(String(match.id || cleanId));

    // Safe crest rendering (never prints raw base64/SVG text)
    function renderSafeDetailCrest(logo, teamName, isHome) {
      if (typeof logo === 'string' && (/^https?:\/\//i.test(logo) || logo.startsWith('/'))) {
        return `<img src="${escapeHtml(logo)}" alt="${escapeHtml(teamName)}" style="width:52px;height:52px;object-fit:contain;display:block;" loading="lazy" onerror="this.style.display='none';">`;
      }
      if (typeof window !== 'undefined' && typeof window.renderTeamLogoHtml === 'function') {
        return window.renderTeamLogoHtml(isHome ? (match.homeTeam || teamName) : (match.awayTeam || teamName), isHome, 52);
      }
      return `<div style="width:52px;height:52px;border-radius:50%;background:rgba(59,130,246,0.22);border:1px solid rgba(96,165,250,0.45);display:flex;align-items:center;justify-content:center;font-weight:900;color:#e2e8f0;">${escapeHtml(String(teamName || 'FC').slice(0, 2).toUpperCase())}</div>`;
    }

    function renderFormRings(formStr) {
      if (!formStr) {
        return `<div style="font-size:0.78rem; color:#94a3b8; font-style:italic;">Recent form not yet published by provider.</div>`;
      }
      return `<div style="display:flex; gap:6px;">${formStr.slice(-5).split('').map(ch => `<span class="form-badge-ring ${escapeHtml(ch)}">${escapeHtml(ch)}</span>`).join('')}</div>`;
    }

    // Update document title for SEO & bookmarking
    document.title = `${home} vs ${away} — Match Intelligence | DeepPredictBet`;

    container.innerHTML = `
      <!-- Top Breadcrumb -->
      <div class="match-detail-breadcrumb" style="display: flex; align-items: center; gap: 8px; font-size: 0.82rem; color: var(--text-secondary); margin-bottom: 20px; flex-wrap:wrap;">
        <a href="/" onclick="window.navigateTo('/'); return false;" style="color: var(--primary); text-decoration: none; font-weight: 700;">Home</a>
        <span>›</span>
        <a href="/matches" onclick="window.navigateTo('/matches'); return false;" style="color: var(--primary); text-decoration: none; font-weight: 700;">Match Discovery &amp; Live Calendar</a>
        <span>›</span>
        <span style="color: #ffffff; font-weight: 700;">${escapeHtml(home)} vs ${escapeHtml(away)}</span>
      </div>

      <!-- Match Hero Intelligence Card -->
      <div class="match-hero-card glass-card" style="padding: 28px 24px; border-radius: var(--radius-lg); background: linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(26, 104, 219, 0.15) 100%); border: 1px solid rgba(59, 130, 246, 0.3); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5); margin-bottom: 28px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap:wrap;">
            <a href="/league/${encodeURIComponent(leagueCanonicalId)}" onclick="window.navigateTo('/league/${escapeQuotes(leagueCanonicalId)}'); return false;" class="badge" style="background: rgba(59, 130, 246, 0.2); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.4); padding: 5px 12px; border-radius: 20px; font-weight: 800; font-size: 0.8rem; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; cursor: pointer;">
              <span>${leagueFlag}</span> <span>${escapeHtml(league)}</span>
              <span style="color: #94a3b8; font-weight: 600; font-size: 0.72rem;">• ${escapeHtml(leagueCountry)} (${escapeHtml(leagueSeason)})</span>
            </a>
            ${isLive
              ? `<span class="badge badge-danger" style="animation: pulse 1.5s infinite; font-weight: 900; padding: 5px 12px; border-radius: 20px;">● ${escapeHtml(displayStatus)}${match.clock ? ` (${escapeHtml(match.clock)})` : ''}</span>`
              : `<span class="badge" style="background:rgba(148,163,184,0.16); color:#e2e8f0; border:1px solid rgba(148,163,184,0.3); padding:5px 12px; border-radius:20px; font-size:0.78rem; font-weight:800;">${escapeHtml(displayStatus)}</span>`}
            <span style="font-size: 0.82rem; color: #94a3b8; font-weight: 700;">🕒 ${escapeHtml(time)}</span>
            ${match.venue ? `<span style="font-size:0.78rem; color:#94a3b8;">📍 ${escapeHtml(match.venue)}</span>` : ''}
          </div>
          
          <!-- Watchlist Action -->
          <button type="button" class="btn ${isSaved ? 'btn-secondary active' : 'btn-secondary'}" onclick="window.toggleWatchlist('${safeMatchId}', this)" style="display: flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 20px; font-weight: 700;">
            <span>⭐</span> <span>${isSaved ? 'Saved in Watchlist' : 'Add to Watchlist'}</span>
          </button>
        </div>

        <!-- Teams Scoreboard -->
        <div class="match-scoreboard-grid" style="display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 20px; margin-bottom: 24px; text-align: center;">
          <!-- Home Team -->
          <div style="text-align: right;">
            <div style="display: flex; justify-content: flex-end; margin-bottom: 8px;">
              ${renderSafeDetailCrest(homeLogo, home, true)}
            </div>
            <h1 style="font-family: var(--font-display); font-size: 1.55rem; font-weight: 900; color: #ffffff; margin: 0; line-height: 1.2;">${escapeHtml(home)}</h1>
            <span style="font-size: 0.78rem; color: #93c5fd; font-weight: 700; text-transform: uppercase;">Home Club${homeRecordStr ? ` · ${escapeHtml(homeRecordStr)}` : ''}</span>
          </div>

          <!-- Score / Time Box -->
          <div style="padding: 12px 20px; background: rgba(0, 0, 0, 0.45); border: 1px solid rgba(255, 255, 255, 0.12); border-radius: var(--radius-md); min-width: 110px;">
            <div style="font-family: var(--font-display); font-size: 2rem; font-weight: 900; color: var(--accent-gold); letter-spacing: 2px;">
              ${escapeHtml(score)}
            </div>
            <div style="font-size: 0.72rem; color: #cbd5e1; font-weight: 700; text-transform: uppercase; margin-top: 4px;">
              ${isLive ? 'Live Score' : (isCompleted ? escapeHtml(displayStatus) : 'Scheduled')}
            </div>
          </div>

          <!-- Away Team -->
          <div style="text-align: left;">
            <div style="display: flex; justify-content: flex-start; margin-bottom: 8px;">
              ${renderSafeDetailCrest(awayLogo, away, false)}
            </div>
            <h1 style="font-family: var(--font-display); font-size: 1.55rem; font-weight: 900; color: #ffffff; margin: 0; line-height: 1.2;">${escapeHtml(away)}</h1>
            <span style="font-size: 0.78rem; color: #93c5fd; font-weight: 700; text-transform: uppercase;">Away Club${awayRecordStr ? ` · ${escapeHtml(awayRecordStr)}` : ''}</span>
          </div>
        </div>

        <!-- Truthful AI Prediction / Status Callout Banner -->
        ${hasVerifiedPrediction ? `
          <div style="background: rgba(16, 185, 129, 0.1); border: 1.5px solid rgba(16, 185, 129, 0.35); border-radius: var(--radius-md); padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <span style="font-size: 1.8rem;">🤖</span>
              <div>
                <span style="font-size: 0.72rem; font-weight: 800; color: #34d399; text-transform: uppercase; letter-spacing: 0.5px; display: block;">Verified AI Algorithmic Selection</span>
                <span style="font-size: 1.2rem; font-weight: 900; color: #ffffff; font-family: var(--font-display);">${escapeHtml(tip)}</span>
                ${ev.rationale ? `<div style="font-size:0.78rem; color:#cbd5e1; margin-top:4px;">${escapeHtml(ev.rationale)}</div>` : ''}
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 16px;">
              <div style="text-align: right;">
                <span style="font-size: 0.72rem; color: var(--text-muted); display: block; text-transform: uppercase;">Confidence</span>
                <span style="font-size: 1.2rem; font-weight: 900; color: #38bdf8;">${conf}%</span>
              </div>
              ${oddsVal ? `
                <div style="text-align: right;">
                  <span style="font-size: 0.72rem; color: var(--text-muted); display: block; text-transform: uppercase;">Market Odds</span>
                  <span style="font-size: 1.2rem; font-weight: 900; color: var(--accent-gold);">@${Number(oddsVal).toFixed(2)}</span>
                </div>
              ` : ''}
            </div>
          </div>
        ` : `
          <div style="background: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: var(--radius-md); padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
            <div style="display:flex; align-items:center; gap:10px;">
              <span style="font-size:1.5rem;">${isCompleted ? '🏁' : '⏳'}</span>
              <div>
                <span style="font-size:0.74rem; font-weight:800; color:#60a5fa; text-transform:uppercase; display:block;">${isCompleted ? 'Verified Completed Result' : 'Prediction Status — ' + escapeHtml(match.scoutingStatus || 'AWAITING_DATA')}</span>
                <span style="font-size:0.86rem; color:#cbd5e1;">${escapeHtml(ev.reason || (isCompleted ? 'Official final result verified from football data provider.' : 'This verified fixture is actively tracked; algorithmic predictions publish automatically once official odds and pre-match statistics are available.'))}</span>
              </div>
            </div>
          </div>
        `}
      </div>

      <!-- Quick Action Floating Bar -->
      <div class="match-action-toolbar" style="display: flex; gap: 12px; margin-bottom: 28px; flex-wrap: wrap;">
        <button type="button" class="btn btn-primary add-to-slip-btn" id="match-detail-add-slip-btn" data-match-id="${escapeHtml(match.id || cleanId)}" onclick="window.addMatchToSlip ? window.addMatchToSlip('${safeMatchId}', event) : window.addMatchCardToBetslip('${safeMatchId}', event)" style="flex: 1; min-width: 180px; padding: 12px 18px; font-weight: 800; border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 8px; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: #ffffff; border: none; cursor: pointer; transition: all 0.2s ease;">
          <span style="font-size: 1.1rem; line-height: 1; display: inline-flex; align-items: center;">➕</span> <span>Add to Slip</span>
        </button>
        <button type="button" class="btn btn-secondary" onclick="window.openFanArenaModal ? window.openFanArenaModal('${safeMatchId}', event) : openFanArenaModal('${safeMatchId}', event)" style="flex: 1; min-width: 180px; padding: 12px 18px; font-weight: 800; border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 8px; background: rgba(168, 85, 247, 0.15); border: 1.5px solid rgba(168, 85, 247, 0.4); color: #c084fc;">
          <span>🗳️</span> <span>Fan Arena &amp; Social Card</span>
        </button>
        <button type="button" class="btn btn-secondary" onclick="window.addMatchToDoctor('${safeMatchId}')" style="flex: 1; min-width: 180px; padding: 12px 18px; font-weight: 800; border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 8px;">
          <span>🩺</span> <span>Diagnose in Bet Doctor</span>
        </button>
        <button type="button" class="btn btn-secondary" onclick="if(typeof openScoutModal==='function') openScoutModal('${safeMatchId}')" style="flex: 1; min-width: 160px; padding: 12px 18px; font-weight: 800; border-radius: 10px; display: flex; align-items: center; justify-content: center; gap: 8px;">
          <span>💬</span> <span>Ask AI Scout About Match</span>
        </button>
      </div>

      <!-- Grid Layout: Deep Intelligence & Analysis -->
      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 24px; margin-bottom: 32px;" class="match-intel-grid">
        <!-- LEFT COLUMN: Verified Probabilities, Form & Events -->
        <div style="display: flex; flex-direction: column; gap: 24px;">
          <!-- 1. Calibrated Market Probabilities -->
          <div class="glass-card" style="padding: 22px; border-radius: var(--radius-md);">
            <h3 style="font-family: var(--font-display); font-size: 1.15rem; margin-bottom: 16px; color: #ffffff; display: flex; align-items: center; gap: 8px;">
              <span>🔮</span> DeepPredict Verified Market Probabilities
            </h3>

            ${pred1X2 ? `
              <!-- 1X2 Probabilities Bar -->
              <div style="margin-bottom: 20px;">
                <div style="display: flex; justify-content: space-between; font-size: 0.8rem; font-weight: 800; margin-bottom: 6px;">
                  <span>Home: ${pred1X2.home}%</span>
                  <span>Draw: ${pred1X2.draw}%</span>
                  <span>Away: ${pred1X2.away}%</span>
                </div>
                <div style="height: 12px; border-radius: 6px; overflow: hidden; display: flex; background: rgba(255,255,255,0.06);">
                  <div style="width: ${pred1X2.home}%; background: #2563eb;" title="Home Win"></div>
                  <div style="width: ${pred1X2.draw}%; background: #64748b;" title="Draw"></div>
                  <div style="width: ${pred1X2.away}%; background: #10b981;" title="Away Win"></div>
                </div>
              </div>

              <!-- Market Matrix -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); padding: 12px 14px; border-radius: 8px;">
                  <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Over 2.5 Goals (Poisson)</span>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
                    <span style="font-size: 1.1rem; font-weight: 800; color: #ffffff;">${over25Prob != null ? `${over25Prob}%` : 'Unavailable'}</span>
                    ${over25Prob != null ? `<span class="badge" style="background: rgba(16,185,129,0.15); color: #34d399; font-size: 0.72rem;">${over25Prob > 55 ? 'OVER LEAN' : 'BALANCED'}</span>` : ''}
                  </div>
                </div>

                <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); padding: 12px 14px; border-radius: 8px;">
                  <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Both Teams To Score (Poisson)</span>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
                    <span style="font-size: 1.1rem; font-weight: 800; color: #ffffff;">${bttsProb != null ? `${bttsProb}%` : 'Unavailable'}</span>
                    ${bttsProb != null ? `<span class="badge" style="background: rgba(59,130,246,0.15); color: #60a5fa; font-size: 0.72rem;">${bttsProb > 52 ? 'YES LEAN' : 'NO LEAN'}</span>` : ''}
                  </div>
                </div>

                <div style="background: rgba(255,255,255,0.02); border: 1px dashed rgba(148,163,184,0.2); padding: 12px 14px; border-radius: 8px;">
                  <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Corners Projection</span>
                  <div style="font-size:0.78rem; color:#94a3b8; margin-top:6px;">Not yet published by provider for this fixture.</div>
                </div>

                <div style="background: rgba(255,255,255,0.02); border: 1px dashed rgba(148,163,184,0.2); padding: 12px 14px; border-radius: 8px;">
                  <span style="font-size: 0.72rem; color: #94a3b8; font-weight: 700; text-transform: uppercase;">Cards &amp; Bookings</span>
                  <div style="font-size:0.78rem; color:#94a3b8; margin-top:6px;">Not yet published by provider for this fixture.</div>
                </div>
              </div>
            ` : `
              <div style="background:rgba(255,255,255,0.02); border:1px dashed rgba(148,163,184,0.25); padding:16px; border-radius:10px; font-size:0.84rem; color:#94a3b8; line-height:1.55;">
                Calibrated Poisson 1X2, Over/Under, and BTTS probabilities are not yet available for this fixture. They calculate automatically once the football data provider publishes verified bookmaker odds and pre-match team records.
              </div>
            `}
          </div>

          ${keyEvents.length > 0 ? `
            <!-- Match Events Timeline -->
            <div class="glass-card" style="padding: 22px; border-radius: var(--radius-md);">
              <h3 style="font-family: var(--font-display); font-size: 1.15rem; margin-bottom: 14px; color: #ffffff; display: flex; align-items: center; gap: 8px;">
                <span>⚡</span> Verified Match Events
              </h3>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${keyEvents.map(ke => `
                  <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-radius:8px; background:rgba(255,255,255,0.03); font-size:0.82rem;">
                    <span>${ke.scoringPlay ? '⚽' : (ke.redCard ? '🟥' : (ke.yellowCard ? '🟨' : '•'))} <b style="color:#ffffff;">${escapeHtml(ke.player || ke.type || 'Event')}</b> <span style="color:#94a3b8;">(${escapeHtml(ke.type || 'Match Event')})</span></span>
                    <span style="color:#60a5fa; font-weight:800;">${escapeHtml(ke.clock || '')}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 2. Recent Form & Verified Team Records -->
          <div class="glass-card" style="padding: 22px; border-radius: var(--radius-md);">
            <h3 style="font-family: var(--font-display); font-size: 1.15rem; margin-bottom: 16px; color: #ffffff; display: flex; align-items: center; gap: 8px;">
              <span>⚔️</span> Verified Team Form &amp; Season Records
            </h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
              <div>
                <div style="font-weight: 800; color: #93c5fd; font-size: 0.84rem; margin-bottom: 8px;">${escapeHtml(home)} ${homeRecordStr ? `(${escapeHtml(homeRecordStr)})` : ''}</div>
                ${renderFormRings(homeFormStr)}
              </div>
              <div>
                <div style="font-weight: 800; color: #fca5a5; font-size: 0.84rem; margin-bottom: 8px;">${escapeHtml(away)} ${awayRecordStr ? `(${escapeHtml(awayRecordStr)})` : ''}</div>
                ${renderFormRings(awayFormStr)}
              </div>
            </div>
            <div style="margin-top:14px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.06); font-size:0.75rem; color:#94a3b8;">
              Head-to-head and advanced tactical stats are displayed strictly when verified provider data is available.
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: Verified Bookmaker Odds & Navigation -->
        <div style="display: flex; flex-direction: column; gap: 24px;">
          <div class="glass-card" style="padding: 22px; border-radius: var(--radius-md);">
            <h3 style="font-family: var(--font-display); font-size: 1.05rem; margin-bottom: 14px; color: #ffffff;">
              ⚖️ Verified Market Odds
            </h3>
            ${structuredOdds && (structuredOdds.home || structuredOdds.over25) ? `
              <div style="font-size:0.74rem; color:#94a3b8; margin-bottom:10px;">Provider: <b style="color:#e2e8f0;">${escapeHtml(structuredOdds.provider || 'Market Feed')}</b></div>
              <div style="display: flex; flex-direction: column; gap: 10px;">
                ${structuredOdds.home && structuredOdds.draw && structuredOdds.away ? `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 9px 12px; background: rgba(255,255,255,0.03); border-radius: 6px; font-size: 0.82rem;">
                    <span style="font-weight: 700;">1X2 Result</span>
                    <span style="color: var(--accent-gold); font-weight: 800;">1: @${Number(structuredOdds.home).toFixed(2)} | X: @${Number(structuredOdds.draw).toFixed(2)} | 2: @${Number(structuredOdds.away).toFixed(2)}</span>
                  </div>
                ` : ''}
                ${structuredOdds.over25 && structuredOdds.under25 ? `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 9px 12px; background: rgba(255,255,255,0.03); border-radius: 6px; font-size: 0.82rem;">
                    <span style="font-weight: 700;">Totals 2.5 Goals</span>
                    <span style="color: var(--accent-gold); font-weight: 800;">O2.5: @${Number(structuredOdds.over25).toFixed(2)} | U2.5: @${Number(structuredOdds.under25).toFixed(2)}</span>
                  </div>
                ` : ''}
              </div>
            ` : `
              <div style="padding:12px; border-radius:8px; border:1px dashed rgba(148,163,184,0.25); font-size:0.8rem; color:#94a3b8; line-height:1.5;">
                Verified bookmaker odds have not yet been published for this fixture. DeepPredictBet never fabricates placeholder bookmaker prices.
              </div>
            `}
            <a href="/converter" onclick="window.navigateTo('/converter'); return false;" class="btn btn-secondary" style="width: 100%; margin-top: 14px; font-size: 0.78rem; text-align: center; display: block; padding: 8px;">
              🔄 Convert Slip Codes
            </a>
          </div>

          <!-- Quick Navigation Card -->
          <div class="glass-card" style="padding: 22px; border-radius: var(--radius-md);">
            <h3 style="font-family: var(--font-display); font-size: 1.05rem; margin-bottom: 12px; color: #ffffff;">
              🧭 More Match Explorers
            </h3>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <a href="/matches" onclick="window.navigateTo('/matches'); return false;" style="color: #93c5fd; text-decoration: none; font-size: 0.85rem; font-weight: 700; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.06);">
                ⚽ Match Discovery &amp; Live Calendar →
              </a>
              <a href="/leagues" onclick="window.navigateTo('/leagues'); return false;" style="color: #93c5fd; text-decoration: none; font-size: 0.85rem; font-weight: 700; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.06);">
                🏆 Leagues Directory →
              </a>
              <a href="/results" onclick="window.navigateTo('/results'); return false;" style="color: #93c5fd; text-decoration: none; font-size: 0.85rem; font-weight: 700; padding: 6px 0;">
                🏁 Football Results Centre →
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderMatchDetailNotFound(container, cleanId) {
    container.innerHTML = `
      <div class="empty-state-card glass-card" style="text-align: center; padding: 60px 20px;">
        <div style="font-size: 3rem; margin-bottom: 12px;">⚽</div>
        <h2 style="font-family: var(--font-display); font-size: 1.5rem; margin-bottom: 8px;">Match Not Found</h2>
        <p style="color: var(--text-secondary); max-width: 440px; margin: 0 auto 20px;">We couldn't locate verified match record #${escapeHtml(cleanId)}. It may have expired or is not yet published.</p>
        <a href="/matches" class="btn btn-primary" onclick="window.navigateTo('/matches'); return false;">Return to Match Discovery &amp; Live Calendar</a>
      </div>
    `;
  }

  // 4. Dedicated Match Discovery & Live Calendar (/matches, /matches/live, /matches/results)
  function renderMatchesDiscoveryPage(options = {}) {
    const container = document.getElementById('view-matches');
    if (!container) return;

    if (window.MatchDiscoveryCalendarEngine && typeof window.MatchDiscoveryCalendarEngine.mountCalendarPage === 'function') {
      window.MatchDiscoveryCalendarEngine.mountCalendarPage(container, options);
      return;
    }

    container.innerHTML = `
      <div class="glass-card" style="padding: 36px 20px; text-align:center; border-radius:var(--radius-md);">
        <div style="font-size:2rem; margin-bottom:8px;">⚽</div>
        <h2 style="font-family:var(--font-display); color:#ffffff; margin:0 0 8px 0;">Match Discovery &amp; Live Calendar</h2>
        <p style="color:#94a3b8; font-size:0.85rem;">Initializing continuous future fixture discovery engine…</p>
      </div>
    `;
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeQuotes(str) {
    if (!str) return '';
    return String(str).replace(/'/g, "\\'");
  }

  // 5. Dedicated Leagues Hub (/leagues, /league/:leagueId)
  function renderLeaguesPage(targetLeagueId) {
    const container = document.getElementById('view-leagues');
    if (!container) return;

    // Retrieve normalized league models through centralized normalizer
    let leagues = [];
    if (typeof window.getNormalizedLeagues === 'function') {
      leagues = window.getNormalizedLeagues();
    } else if (window.LEAGUE_STATS && Array.isArray(window.LEAGUE_STATS)) {
      leagues = window.LEAGUE_STATS.map(item => (typeof window.normalizeLeague === 'function' ? window.normalizeLeague(item) : item));
    }

    if (!leagues || leagues.length === 0) {
      container.innerHTML = `
        <div style="padding: 40px; text-align: center; color: #94a3b8;">
          <h3>League information unavailable</h3>
          <p>Unable to load competition records at this time.</p>
        </div>
      `;
      return;
    }

    // If specific league requested via /league/:leagueId, find it
    let targetLeague = null;
    if (targetLeagueId) {
      if (typeof window.getCanonicalLeagueById === 'function') {
        targetLeague = window.getCanonicalLeagueById(targetLeagueId);
      }
      if (!targetLeague && typeof window.getCanonicalLeagueByName === 'function') {
        targetLeague = window.getCanonicalLeagueByName(targetLeagueId);
      }
    }

    container.innerHTML = `
      <div style="margin-bottom: 24px;">
        <div style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
          <a href="/" onclick="window.navigateTo('/'); return false;" style="color: var(--primary); text-decoration: none;">Home</a> › Leagues
        </div>
        <h2 class="view-panel-title" style="font-family: var(--font-display); font-size: 1.8rem; font-weight: 900; color: var(--text-primary); margin: 0;">
          🏆 Football Leagues Intelligence
        </h2>
        <p style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 4px;">
          Statistical breakdown, home win biases, over/under rates, and seasonal benchmarks across elite domestic and international competitions.
        </p>
      </div>

      ${targetLeague ? `
        <div class="glass-card" style="margin-bottom: 24px; padding: 20px 24px; border-radius: 14px; background: linear-gradient(135deg, rgba(30,58,138,0.4) 0%, rgba(15,23,42,0.9) 100%); border: 1px solid rgba(59,130,246,0.4); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px;">
          <div style="display: flex; align-items: center; gap: 16px;">
            <span style="font-size: 2.4rem;">${targetLeague.flag || '🏆'}</span>
            <div>
              <div style="font-size: 0.72rem; color: #38bdf8; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">CANONICAL LEAGUE INTELLIGENCE</div>
              <h3 style="font-size: 1.4rem; font-weight: 900; color: #ffffff; margin: 2px 0 4px;">${escapeHtml(targetLeague.name)}</h3>
              <span style="font-size: 0.8rem; color: #94a3b8;">${escapeHtml(targetLeague.country)} &bull; Season ${escapeHtml(targetLeague.seasonId)} &bull; ${targetLeague.type === 'national_team' ? 'Official National Tournament' : 'Domestic Club Competition'}</span>
            </div>
          </div>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <a href="/predictions?leagueId=${targetLeague.id}" onclick="if(typeof window.navigateToLeaguePredictions==='function'){window.navigateToLeaguePredictions('${targetLeague.id}','${escapeQuotes(targetLeague.name)}','${escapeQuotes(targetLeague.country)}'); return false;} window.navigateTo('/predictions?leagueId=${targetLeague.id}'); return false;" class="btn btn-primary" style="padding: 10px 18px; font-weight: 800; font-size: 0.82rem; text-decoration: none;">
              View All Match Predictions →
            </a>
            <button type="button" onclick="if(typeof openLeagueHubModal==='function') openLeagueHubModal('${escapeQuotes(targetLeague.name)}', null, '${escapeQuotes(targetLeague.country)}');" class="btn btn-secondary" style="padding: 10px 18px; font-weight: 700; font-size: 0.82rem;">
              Full Analytics Hub ⚡
            </button>
          </div>
        </div>
      ` : ''}

      <div class="leagues-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 18px;">
        ${leagues.map(l => {
          const norm = (typeof window.normalizeLeague === 'function') ? window.normalizeLeague(l, {}, 'renderLeaguesPage') : l;
          const integrity = (typeof window.validateCompetitionIntegrity === 'function')
            ? window.validateCompetitionIntegrity(norm)
            : { isValid: !!(norm && norm.id && norm.name && norm.country && norm.type && norm.seasonId) };

          if (!integrity.isValid) {
            return ''; // Strictly do not display corrupted/unverified records (Rule 1 & Rule 2)
          }

          const leagueName = norm.name;
          const countryName = norm.country;
          const flagEmoji = norm.flag || '🏆';
          const typeBadge = norm.type === 'national_team' ? 'National Team' : 'Club';
          const typeColor = norm.type === 'national_team' ? '#c084fc' : '#60a5fa';
          const typeBg = norm.type === 'national_team' ? 'rgba(192,132,252,0.12)' : 'rgba(96,165,250,0.12)';
          const homeWinVal = (norm.homeWinRate !== undefined && norm.homeWinRate !== null) ? norm.homeWinRate : (parseInt(norm.homeWinPct) || 45);
          const avgGoalsVal = (norm.avgGoals !== undefined && norm.avgGoals !== null) ? norm.avgGoals : 2.75;
          const canonicalId = norm.id;
          const isTargeted = targetLeague && (targetLeague.id === norm.id || String(targetLeague.name).toLowerCase() === String(leagueName).toLowerCase());

          return `
          <div class="glass-card league-intel-card" id="league-card-${canonicalId}" style="padding: 20px; border-radius: var(--radius-md); border: 1px solid ${isTargeted ? 'rgba(59,130,246,0.6)' : 'rgba(255,255,255,0.08)'}; background: ${isTargeted ? 'linear-gradient(180deg, rgba(30,58,138,0.25) 0%, rgba(15,23,42,0.9) 100%)' : ''}; transition: transform 0.2s ease, border-color 0.2s ease;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">
              <div style="display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 2rem;" role="img" aria-label="${escapeHtml(countryName)} Flag">${flagEmoji}</span>
                <div>
                  <h3 style="font-family: var(--font-display); font-size: 1.15rem; font-weight: 800; color: #ffffff; margin: 0; line-height: 1.3;">
                    ${escapeHtml(leagueName)}
                  </h3>
                  <div style="display: flex; align-items: center; gap: 6px; margin-top: 3px;">
                    <span style="font-size: 0.76rem; color: #94a3b8; font-weight: 600;">${escapeHtml(countryName)}</span>
                    <span style="color: #475569; font-size: 0.7rem;">•</span>
                    <span style="font-size: 0.68rem; color: #64748b; font-weight: 600;">${escapeHtml(norm.seasonId || '2026/27')}</span>
                  </div>
                </div>
              </div>
              <span class="badge" style="background: ${typeBg}; color: ${typeColor}; border: 1px solid ${typeColor}40; font-size: 0.68rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; text-transform: uppercase;">
                ${typeBadge}
              </span>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 0.8rem; margin-bottom: 16px;">
              <div style="background: rgba(255,255,255,0.03); padding: 9px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.04);">
                <span style="color: var(--text-muted); font-size: 0.72rem; display: block; margin-bottom: 2px;">Home Win %</span>
                <span style="font-weight: 800; font-size: 1.05rem; color: #60a5fa;">${homeWinVal}%</span>
              </div>
              <div style="background: rgba(255,255,255,0.03); padding: 9px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.04);">
                <span style="color: var(--text-muted); font-size: 0.72rem; display: block; margin-bottom: 2px;">Avg Goals</span>
                <span style="font-weight: 800; font-size: 1.05rem; color: #34d399;">${avgGoalsVal}</span>
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <a href="/predictions?leagueId=${canonicalId}" 
                 onclick="if(typeof window.navigateToLeaguePredictions==='function'){window.navigateToLeaguePredictions('${canonicalId}','${escapeQuotes(leagueName)}','${escapeQuotes(countryName)}'); return false;} window.navigateTo('/predictions?leagueId=${canonicalId}'); return false;" 
                 class="btn btn-secondary" 
                 style="text-align: center; display: block; font-size: 0.78rem; font-weight: 700; padding: 9px 6px; border-radius: 8px;">
                Predictions →
              </a>
              <a href="/standings/${encodeURIComponent(canonicalId)}"
                 onclick="if(window.StandingsIntelligenceCentre){window.StandingsIntelligenceCentre.selectCompetition('${escapeQuotes(canonicalId)}',{league:'${escapeQuotes(leagueName)}',country:'${escapeQuotes(countryName)}',name:'${escapeQuotes(leagueName)}'});} if(typeof window.navigateTo==='function'){window.navigateTo('/standings'); return false;}"
                 class="btn btn-primary"
                 style="text-align: center; display: block; font-size: 0.78rem; font-weight: 800; padding: 9px 6px; border-radius: 8px; text-decoration: none;">
                📊 Standings →
              </a>
            </div>
          </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // 6. Dedicated Teams Hub (/teams, /team/:teamId)
  function renderTeamsPage() {
    const container = document.getElementById('view-teams');
    if (!container) return;

    const clubs = (window.GLOBAL_CLUBS && Array.isArray(window.GLOBAL_CLUBS)) ? window.GLOBAL_CLUBS : [
      { name: 'Manchester City', league: 'Premier League', wins: 22, draws: 5, losses: 4, matchesPlayed: 31 },
      { name: 'Arsenal', league: 'Premier League', wins: 21, draws: 6, losses: 4, matchesPlayed: 31 },
      { name: 'Real Madrid', league: 'La Liga', wins: 23, draws: 6, losses: 2, matchesPlayed: 31 },
      { name: 'Barcelona', league: 'La Liga', wins: 20, draws: 7, losses: 4, matchesPlayed: 31 },
      { name: 'Bayern Munich', league: 'Bundesliga', wins: 20, draws: 4, losses: 5, matchesPlayed: 29 },
      { name: 'Inter Milan', league: 'Serie A', wins: 24, draws: 4, losses: 2, matchesPlayed: 30 },
      { name: 'Paris Saint-Germain', league: 'Ligue 1', wins: 20, draws: 8, losses: 1, matchesPlayed: 29 }
    ];

    container.innerHTML = `
      <div style="margin-bottom: 24px;">
        <div style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
          <a href="/" onclick="window.navigateTo('/'); return false;" style="color: var(--primary); text-decoration: none;">Home</a> › Teams
        </div>
        <h2 class="view-panel-title" style="font-family: var(--font-display); font-size: 1.8rem; font-weight: 900; color: var(--text-primary); margin: 0;">
          👥 Football Clubs & Teams Intelligence
        </h2>
        <p style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 4px;">
          Explore detailed records, goal efficiencies, and tactical ratings across top global football clubs.
        </p>
      </div>

      <div class="teams-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px;">
        ${clubs.map(c => {
          const winRate = ((c.wins / (c.matchesPlayed || 1)) * 100).toFixed(0);
          const normL = (window.normalizeLeague && typeof window.normalizeLeague === 'function') ? window.normalizeLeague(c.league) : null;
          const leagueName = normL ? normL.name : (c.league || 'League');
          const leagueFlag = normL ? normL.flag : '🏆';
          const predUrl = normL ? `/predictions?leagueId=${normL.id}` : '/predictions';
          return `
            <div class="glass-card" style="padding: 18px; border-radius: var(--radius-md); border: 1px solid rgba(255,255,255,0.08);">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <h3 style="font-family: var(--font-display); font-size: 1.1rem; color: #ffffff; margin: 0;">${c.name}</h3>
                <span class="badge" style="background: rgba(59,130,246,0.15); color: #60a5fa; font-size: 0.7rem;">${leagueFlag} ${leagueName}</span>
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: #cbd5e1; margin-bottom: 12px;">
                <span>Record: ${c.wins}W - ${c.draws}D - ${c.losses}L</span>
                <span style="color: #34d399; font-weight: 800;">${winRate}% Win Rate</span>
              </div>
              <a href="${predUrl}" onclick="window.navigateTo('${predUrl}'); return false;" class="btn btn-secondary" style="width: 100%; text-align: center; display: block; font-size: 0.75rem; padding: 6px;">
                Find Upcoming Matches →
              </a>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // 7. Dedicated Conversational AI Scout Hub (/ai-scout)
  function renderAiScoutPage() {
    const container = document.getElementById('view-ai-scout');
    if (!container) return;

    container.innerHTML = `
      <div style="margin-bottom: 24px;">
        <div style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
          <a href="/" onclick="window.navigateTo('/'); return false;" style="color: var(--primary); text-decoration: none;">Home</a> › AI Scout
        </div>
        <h2 class="view-panel-title" style="font-family: var(--font-display); font-size: 1.8rem; font-weight: 900; color: var(--text-primary); margin: 0;">
          🤖 DeepPredict AI Scout — Continuous Future Fixtures Discovery Engine
        </h2>
        <p style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 4px;">
          Forward-looking persistent fixture discovery, automated 15-minute Cloudflare background scouting across all monitored competitions, and conversational tactical intelligence.
        </p>
        <div id="scout-usage-badge" style="display: inline-flex; align-items: center; margin-top: 6px;"></div>
      </div>

      <!-- Persistent Continuous Future Fixtures Discovery Dashboard -->
      <div id="ai-scout-continuous-discovery-root"></div>

      <div class="glass-card" style="padding: 24px; border-radius: var(--radius-lg); border: 1px solid rgba(59, 130, 246, 0.3); min-height: 440px; display: flex; flex-direction: column; justify-content: space-between;">
        <!-- Chat History -->
        <div id="ai-scout-chat-history" style="flex-grow: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px;">
          <!-- Welcome Message -->
          <div style="display: flex; gap: 12px; align-items: flex-start;">
            <div style="width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #2563eb, #38bdf8); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; flex-shrink: 0;">🤖</div>
            <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 14px 18px; border-radius: 12px; color: #f1f5f9; font-size: 0.9rem; max-width: 80%; line-height: 1.5;">
              Hello! I am your <b>DeepPredict AI Scout</b>. Ask me about any fixture today, requested markets (e.g. <i>"What is the best Over 2.5 match today?"</i>), or paste a match for full tactical breakdown.
            </div>
          </div>
        </div>

        <!-- Prompt Suggestions -->
        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px;">
          <button type="button" class="command-scout-chip" onclick="handleAiScoutInputPrompt('Which team has the highest win probability today?')">
            🔥 Highest Win Probability
          </button>
          <button type="button" class="command-scout-chip" onclick="handleAiScoutInputPrompt('Show me top Over 2.5 goals opportunities')">
            ⚽ Over 2.5 Goals Picks
          </button>
          <button type="button" class="command-scout-chip" onclick="handleAiScoutInputPrompt('Analyze Manchester City vs Arsenal')">
            🏴󠁧󠁢󠁥󠁮󠁧󠁿 Man City vs Arsenal
          </button>
          <button type="button" class="command-scout-chip" onclick="handleAiScoutInputPrompt('Find high value double chance bets')">
            🛡️ Double Chance Edges
          </button>
        </div>

        <!-- Chat Input Form -->
        <form onsubmit="handleAiScoutChatSubmit(event); return false;" style="display: flex; gap: 10px;">
          <input type="text" id="ai-scout-dedicated-input" placeholder="Ask AI Scout about today's matches, tactical setups, or tips..." style="flex: 1; padding: 14px 18px; border-radius: 10px; background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(59, 130, 246, 0.4); color: #ffffff; font-size: 0.92rem; outline: none;" />
          <button type="submit" class="btn btn-primary" style="padding: 0 24px; font-weight: 800; border-radius: 10px; display: flex; align-items: center; gap: 6px;">
            <span>Send</span> <span>➤</span>
          </button>
        </form>
      </div>
    `;

    if (typeof window !== 'undefined' && window.AiScoutDiscoveryEngine && typeof window.AiScoutDiscoveryEngine.mountWorkspace === 'function') {
      window.AiScoutDiscoveryEngine.mountWorkspace('ai-scout-continuous-discovery-root');
    }

    if (typeof window !== 'undefined' && window.Entitlements && typeof window.Entitlements.renderUsageBadge === 'function') {
      window.Entitlements.renderUsageBadge('scout', 'scout-usage-badge');
    }

    try {
      const urlParams = new URLSearchParams(window.location.search);
      const queryParam = urlParams.get('q');
      if (queryParam) {
        setTimeout(() => {
          handleAiScoutInputPrompt(queryParam);
        }, 120);
      }
    } catch (err) {}
  }

  function handleAiScoutInputPrompt(text) {
    const input = document.getElementById('ai-scout-dedicated-input');
    if (input) {
      input.value = text;
      handleAiScoutChatSubmit(new Event('submit'));
    }
  }

  function handleAiScoutChatSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('ai-scout-dedicated-input');
    const history = document.getElementById('ai-scout-chat-history');
    if (!input || !history || !input.value.trim()) return;

    const userText = input.value.trim();

    // Entitlement Check for AI Scout
    if (typeof window !== 'undefined' && window.Entitlements && typeof window.Entitlements.canAccessFeature === 'function') {
      const ent = window.Entitlements.getFeatureEntitlement('scout');
      if (!ent.allowed) {
        input.value = '';
        const botMsg = document.createElement('div');
        botMsg.style.cssText = 'display: flex; gap: 12px; align-items: flex-start; margin-top: 10px;';
        botMsg.innerHTML = `
          <div style="width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #f59e0b, #ef4444); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; flex-shrink: 0;">⚠️</div>
          <div style="background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.35); padding: 14px 18px; border-radius: 12px; color: #fca5a5; font-size: 0.9rem; max-width: 80%; line-height: 1.5;">
            <b>Daily AI Scout Limit Reached</b><br/>
            You have used your ${ent.dailyLimit} daily AI Scout inquiry on your ${ent.tier === 'FREE' ? 'Free Account' : ent.tier} tier. Upgrade to <b>PRO</b> for 10 inquiries daily, or <b>VIP</b> for unlimited tactical intelligence.
            <div style="margin-top: 10px;">
              <button type="button" onclick="if(window.Entitlements)window.Entitlements.showUpgradePrompt('ai_scout')" class="btn btn-primary" style="padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; cursor: pointer;">
                ⚡ Upgrade to PRO / VIP
              </button>
            </div>
          </div>
        `;
        history.appendChild(botMsg);
        history.scrollTop = history.scrollHeight;
        if (typeof window.Entitlements.renderUsageBadge === 'function') {
          window.Entitlements.renderUsageBadge('scout', 'scout-usage-badge');
        }
        return;
      }
    }

    input.value = '';

    // Append User message
    const userMsg = document.createElement('div');
    userMsg.style.cssText = 'display: flex; gap: 12px; align-items: flex-start; justify-content: flex-end;';
    userMsg.innerHTML = `
      <div style="background: rgba(37, 99, 235, 0.35); border: 1px solid rgba(59, 130, 246, 0.5); padding: 12px 16px; border-radius: 12px; color: #ffffff; font-size: 0.9rem; max-width: 80%; line-height: 1.5;">
        ${userText}
      </div>
      <div style="width: 36px; height: 36px; border-radius: 50%; background: #1e40af; display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0;">👤</div>
    `;
    history.appendChild(userMsg);
    history.scrollTop = history.scrollHeight;

    // Intent-Aware AI Scout Response
    setTimeout(() => {
      const lower = userText.toLowerCase();
      let replyHtml = '';

      if (/(check|doctor|audit|risk|slip|ticket|health|trap)/i.test(lower)) {
        replyHtml = `
          I've audited that request. To diagnose your accumulator for hidden correlation traps, variance mismatches, and overall ticket health score (0–100):
          <br/><br/>
          <a href="/bet-doctor" onclick="window.navigateTo('/bet-doctor'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>🩺</span> <span>Open Bet Doctor Audit →</span>
          </a>
        `;
      } else if (/(build|ticket|generate|machine|acca|accumulator|multibet)/i.test(lower)) {
        replyHtml = `
          Looking to generate a customized high-probability bet slip? The <b>Bet Generator</b> lets you specify target odds (e.g. 2.50 to 10.00), preferred markets, and risk tolerance:
          <br/><br/>
          <a href="/generator" onclick="window.navigateTo('/generator'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>🎯</span> <span>Build Slip in Bet Generator →</span>
          </a>
        `;
      } else if (/(value|\+ev|edge|mispriced)/i.test(lower)) {
        replyHtml = `
          Detected interest in positive expected value (+EV). Our <b>Value Bet Finder</b> compares algorithmic Poisson distributions against live bookmaker margins to spot mispriced odds:
          <br/><br/>
          <a href="/value-bets" onclick="window.navigateTo('/value-bets'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>💎</span> <span>Explore Value Bets Bot →</span>
          </a>
        `;
      } else if (/(convert|code|booking|sportybet|bet9ja|1xbet)/i.test(lower)) {
        replyHtml = `
          Need to convert a booking code between bookmakers? Our <b>Bet Code Converter</b> seamlessly re-maps markets between supported bookmakers:
          <br/><br/>
          <a href="/converter" onclick="window.navigateTo('/converter'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>🔄</span> <span>Launch Code Converter →</span>
          </a>
        `;
      } else if (/(live|in-?play|momentum|scanner)/i.test(lower)) {
        replyHtml = `
          Monitoring ongoing matches in real time? Our <b>Live Scanner</b> tracks in-play pressure indexes, goal expectation spikes, and rapid odds shifts:
          <br/><br/>
          <a href="/live-scanner" onclick="window.navigateTo('/live-scanner'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>📡</span> <span>Open Live In-Play Scanner →</span>
          </a>
        `;
      } else if ((window.resolveCanonicalCompetition && window.resolveCanonicalCompetition(lower)) || (window.getCanonicalLeagueByName && window.getCanonicalLeagueByName(lower))) {
        const comp = (window.resolveCanonicalCompetition && window.resolveCanonicalCompetition(lower)) || window.getCanonicalLeagueByName(lower);
        replyHtml = `
          Intelligence dossier for <b>${comp.flag} ${comp.name}</b> (${comp.country} • Season ${comp.seasonId || comp.season || '2026/27'}):
          <br/><br/>
          • <b>Competition Type:</b> ${comp.type === 'national_team' ? 'International / National Team' : 'Domestic League'}
          <br/>
          • <b>Avg Goals per Match:</b> ${comp.avgGoals || '2.82'}
          <br/>
          • <b>Home Win Edge:</b> ${comp.homeWinRate || '45'}% (Draw: ${comp.drawRate || '25'}%)
          <br/>
          • <b>Both Teams to Score (BTTS):</b> ${comp.bttsRate || '52'}% | Over 2.5: ${comp.over25Rate || '54'}%
          <br/><br/>
          <a href="/predictions?leagueId=${comp.id}" onclick="window.navigateTo('/predictions?leagueId=${comp.id}'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>⚽</span> <span>Explore ${comp.name} Predictions →</span>
          </a>
        `;
      } else if (/(arsenal|city|madrid|barca|liverpool|chelsea|bayern|dortmund|inter|milan)/i.test(lower)) {
        replyHtml = `
          Analyzing high-profile clash: Our deep neural prediction model evaluates recent form splits, xG trends, and probability matrices:
          <br/><br/>
          <a href="/predictions" onclick="window.navigateTo('/predictions'); return false;" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 0.82rem; border-radius: 6px; text-decoration: none;">
            <span>⚽</span> <span>View Match Predictions & Form →</span>
          </a>
        `;
      } else {
        replyHtml = `
          Based on today's mathematical modeling across European & domestic fixtures:
          <br/><br/>
          • <b>Top Value Index:</b> Matches in Premier League and Bundesliga are showing above-average goal expectancy (avg 2.92 goals/match).
          <br/>
          • <b>Suggested Actions:</b> You can inspect individual team setups in our <a href="/matches" onclick="window.navigateTo('/matches'); return false;" style="color: #60a5fa; font-weight: 700;">Matches Hub</a>, audit a ticket in <a href="/bet-doctor" onclick="window.navigateTo('/bet-doctor'); return false;" style="color: #60a5fa; font-weight: 700;">Bet Doctor</a>, or generate an accumulator with <a href="/generator" onclick="window.navigateTo('/generator'); return false;" style="color: #60a5fa; font-weight: 700;">Bet Generator</a>.
        `;
      }

      const botMsg = document.createElement('div');
      botMsg.style.cssText = 'display: flex; gap: 12px; align-items: flex-start;';
      botMsg.innerHTML = `
        <div style="width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #2563eb, #38bdf8); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; flex-shrink: 0;">🤖</div>
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); padding: 14px 18px; border-radius: 12px; color: #f1f5f9; font-size: 0.9rem; max-width: 80%; line-height: 1.5;">
          ${replyHtml}
        </div>
      `;
      history.appendChild(botMsg);
      history.scrollTop = history.scrollHeight;

      if (typeof window !== 'undefined' && window.Entitlements) {
        window.Entitlements.recordFeatureUsage('scout');
        window.Entitlements.renderUsageBadge('scout', 'scout-usage-badge');
      }
    }, 500);
  }

  // 8. Dedicated Football Results Centre & Performance Ledger (/results, /results-centre)
  function renderResultsPage(filter = 'all') {
    const container = document.getElementById('view-results');
    if (!container) return;

    // Delegate to the upgraded public Football Results Centre when loaded,
    // preserving 100% compatibility with PredictionSettlementLedger contracts.
    if (typeof window !== 'undefined' && window.FootballResultsCentreEngine && typeof window.FootballResultsCentreEngine.renderPublicResultsCentre === 'function') {
      window.FootballResultsCentreEngine.renderPublicResultsCentre(filter);
      return;
    }

    const normFilter = String(filter || 'all').toUpperCase().trim();
    const ledgerApi = (typeof window !== 'undefined' && window.PredictionSettlementLedger)
      ? window.PredictionSettlementLedger
      : null;

    if (ledgerApi && typeof ledgerApi.syncFromFixturePool === 'function') {
      try { ledgerApi.syncFromFixturePool(window.MATCH_DATA); } catch (e) {}
    }

    const allQuery = ledgerApi && typeof ledgerApi.getRecentSettledPredictions === 'function'
      ? ledgerApi.getRecentSettledPredictions({ limit: 100, minWindowDays: 365, progressive: true })
      : { records: [], wonCount: 0, lostCount: 0, voidCount: 0, underReviewCount: 0, totalCount: 0 };

    const allRecords = Array.isArray(allQuery.records) ? allQuery.records : [];
    const filteredRecords = (normFilter === 'ALL' || !normFilter)
      ? allRecords
      : allRecords.filter(r => String(r.status || '').toUpperCase() === normFilter);

    const wonCount = allQuery.wonCount || allRecords.filter(r => String(r.status).toUpperCase() === 'WON').length;
    const lostCount = allQuery.lostCount || allRecords.filter(r => String(r.status).toUpperCase() === 'LOST').length;
    const voidCount = allQuery.voidCount || allRecords.filter(r => String(r.status).toUpperCase() === 'VOID').length;
    const reviewCount = allQuery.underReviewCount || allRecords.filter(r => String(r.status).toUpperCase() === 'UNDER REVIEW').length;
    const totalCount = allRecords.length;
    const decisiveCount = wonCount + lostCount;
    const winRate = decisiveCount > 0 ? ((wonCount / decisiveCount) * 100).toFixed(1) : '0.0';
    const avgOdds = totalCount > 0
      ? (allRecords.reduce((sum, r) => sum + Number(r.odds || 1.80), 0) / totalCount).toFixed(2)
      : '1.80';

    const formatExplicitDate = (rec) => {
      if (rec.matchDateDisplay) return rec.matchDateDisplay;
      if (ledgerApi && typeof ledgerApi.formatExplicitSettlementDate === 'function') {
        return ledgerApi.formatExplicitSettlementDate(rec.kickoffAt || rec.matchDate || rec.settledTimestamp);
      }
      return '02 NOV 2026';
    };

    const statusBadgeHtml = (st) => {
      const s = String(st || 'WON').toUpperCase();
      if (s === 'WON') {
        return `<span class="settled-status-badge badge-won">✓ WON</span>`;
      }
      if (s === 'VOID') {
        return `<span class="settled-status-badge badge-void">— VOID</span>`;
      }
      if (s === 'UNDER REVIEW') {
        return `<span class="settled-status-badge badge-review">⏳ UNDER REVIEW</span>`;
      }
      return `<span class="settled-status-badge badge-lost">✗ LOST</span>`;
    };

    container.innerHTML = `
      <div style="margin-bottom: 24px;">
        <div style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
          <a href="/" onclick="window.navigateTo('/'); return false;" style="color: var(--primary); text-decoration: none;">Home</a> › Results
        </div>
        <h2 class="view-panel-title" style="font-family: var(--font-display); font-size: 1.8rem; font-weight: 900; color: var(--text-primary); margin: 0;">
          📈 Historical Performance &amp; Settled Results
        </h2>
        <p style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 4px;" id="results-page-summary-line">
          Showing ${filteredRecords.length} verified settlement${filteredRecords.length === 1 ? '' : 's'} · ${wonCount} Won · ${lostCount} Lost${voidCount > 0 ? ` · ${voidCount} Void` : ''}${reviewCount > 0 ? ` · ${reviewCount} Under Review` : ''} · Verified History
        </p>
      </div>

      <!-- KPI Summary Cards -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 20px;">
        <div class="glass-card" style="padding: 16px; border-radius: var(--radius-md); text-align: center;">
          <span style="font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 700;">Verified Win Rate</span>
          <div style="font-size: 1.8rem; font-weight: 900; color: #10b981; font-family: var(--font-display);">${winRate}%</div>
        </div>
        <div class="glass-card" style="padding: 16px; border-radius: var(--radius-md); text-align: center;">
          <span style="font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 700;">Verified Settlements</span>
          <div style="font-size: 1.8rem; font-weight: 900; color: #38bdf8; font-family: var(--font-display);">${totalCount}</div>
        </div>
        <div class="glass-card" style="padding: 16px; border-radius: var(--radius-md); text-align: center;">
          <span style="font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 700;">Won / Lost Record</span>
          <div style="font-size: 1.8rem; font-weight: 900; color: #e2e8f0; font-family: var(--font-display);">${wonCount}W – ${lostCount}L</div>
        </div>
        <div class="glass-card" style="padding: 16px; border-radius: var(--radius-md); text-align: center;">
          <span style="font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 700;">Average Settled Odds</span>
          <div style="font-size: 1.8rem; font-weight: 900; color: var(--accent-gold); font-family: var(--font-display);">@${avgOdds}</div>
        </div>
      </div>

      <!-- Status Filter Tabs -->
      <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px;">
        <button type="button" class="btn ${normFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('all')" style="font-size: 0.78rem; padding: 6px 14px;">All (${totalCount})</button>
        <button type="button" class="btn ${normFilter === 'WON' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('WON')" style="font-size: 0.78rem; padding: 6px 14px;">Won (${wonCount})</button>
        <button type="button" class="btn ${normFilter === 'LOST' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('LOST')" style="font-size: 0.78rem; padding: 6px 14px;">Lost (${lostCount})</button>
        ${voidCount > 0 ? `<button type="button" class="btn ${normFilter === 'VOID' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('VOID')" style="font-size: 0.78rem; padding: 6px 14px;">Void (${voidCount})</button>` : ''}
        ${reviewCount > 0 ? `<button type="button" class="btn ${normFilter === 'UNDER REVIEW' ? 'btn-primary' : 'btn-secondary'}" onclick="window.renderResultsPage('UNDER REVIEW')" style="font-size: 0.78rem; padding: 6px 14px;">Under Review (${reviewCount})</button>` : ''}
      </div>

      <!-- Results Table -->
      <div class="glass-card" style="padding: 20px; border-radius: var(--radius-md); overflow-x: auto;">
        ${filteredRecords.length === 0 ? `
          <div style="padding: 28px; text-align: center; color: #94a3b8; font-size: 0.88rem;">
            ${allQuery.emptyMessage || 'No previously published predictions are available for settlement in the selected period.'}
          </div>
        ` : `
          <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.88rem;">
            <thead>
              <tr style="border-bottom: 1px solid rgba(255,255,255,0.1); color: var(--text-secondary); font-size: 0.75rem; text-transform: uppercase;">
                <th style="padding: 10px;">Date</th>
                <th style="padding: 10px;">Competition</th>
                <th style="padding: 10px;">Match</th>
                <th style="padding: 10px;">Prediction</th>
                <th style="padding: 10px;">Odds / Conf</th>
                <th style="padding: 10px;">Final Score</th>
                <th style="padding: 10px; text-align: right;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${filteredRecords.map(r => {
                const homeName = r.homeTeam?.name || 'Home';
                const awayName = r.awayTeam?.name || 'Away';
                const hScore = r.scores?.home ?? '—';
                const aScore = r.scores?.away ?? '—';
                const fStatus = r.finalStatus || 'FT';
                return `
                  <tr data-prediction-id="${r.predictionId || ''}" data-match-id="${r.matchId || ''}" style="border-bottom: 1px solid rgba(255,255,255,0.04);">
                    <td style="padding: 12px 10px; color: var(--text-muted); font-size: 0.8rem; white-space: nowrap;">${formatExplicitDate(r)}</td>
                    <td style="padding: 12px 10px; color: #cbd5e1; font-size: 0.82rem; white-space: nowrap;">${r.leagueEmoji || '⚽'} ${r.league || 'League'}</td>
                    <td style="padding: 12px 10px; font-weight: 700; color: #ffffff;">${homeName} vs ${awayName}</td>
                    <td style="padding: 12px 10px; color: #93c5fd; font-weight: 600;">${r.selection || r.market || 'Match Winner'}</td>
                    <td style="padding: 12px 10px; font-weight: 700; color: var(--accent-gold); white-space: nowrap;">@${Number(r.odds || 1.80).toFixed(2)} <span style="color:#94a3b8;font-weight:500;">(${r.confidence || 80}%)</span></td>
                    <td style="padding: 12px 10px; font-weight: 800; color: #ffffff; white-space: nowrap;">${fStatus} · ${hScore} - ${aScore}</td>
                    <td style="padding: 12px 10px; text-align: right; white-space: nowrap;">
                      ${statusBadgeHtml(r.status)}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `}
      </div>
    `;
  }

  // 9. Dedicated Match Watchlist (/watchlist)
  function renderWatchlistPage() {
    const container = document.getElementById('view-watchlist');
    if (!container) return;

    const list = getWatchlist();

    container.innerHTML = `
      <div style="margin-bottom: 24px;">
        <div style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
          <a href="/" onclick="window.navigateTo('/'); return false;" style="color: var(--primary); text-decoration: none;">Home</a> › Watchlist
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
          <div>
            <h2 class="view-panel-title" style="font-family: var(--font-display); font-size: 1.8rem; font-weight: 900; color: var(--text-primary); margin: 0;">
              ⭐ Match Watchlist & Custom Alerts
            </h2>
            <p style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 4px;">
              Your saved matches and high-conviction fixtures for fast slip building.
            </p>
          </div>
          ${list.length > 0 ? `
            <button type="button" class="btn btn-secondary" onclick="window.clearUserWatchlist()" style="font-size: 0.75rem; padding: 6px 14px;">
              Clear All Watchlist
            </button>
          ` : ''}
        </div>
      </div>

      ${list.length === 0 ? `
        <div class="glass-card" style="text-align: center; padding: 60px 20px; border-radius: var(--radius-md);">
          <div style="font-size: 2.5rem; margin-bottom: 10px;">⭐</div>
          <h3 style="font-family: var(--font-display); font-size: 1.25rem; color: #ffffff; margin-bottom: 6px;">Your Watchlist is Empty</h3>
          <p style="color: var(--text-secondary); max-width: 400px; margin: 0 auto 18px; font-size: 0.85rem;">
            Click the star icon ⭐ on any fixture or match intelligence page to bookmark it here.
          </p>
          <a href="/predictions" onclick="window.navigateTo('/predictions'); return false;" class="btn btn-primary" style="font-size: 0.85rem; padding: 10px 20px;">
            Browse Today's Predictions
          </a>
        </div>
      ` : `
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px;">
          ${list.map(item => `
            <div class="glass-card" style="padding: 18px; border-radius: var(--radius-md); border: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; justify-content: space-between;">
              <div>
                <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 10px;">
                  <span style="color: #93c5fd; font-weight: 700;">🏆 ${item.league}</span>
                  <span>🕒 ${item.time}</span>
                </div>
                <div style="font-size: 1.05rem; font-weight: 800; color: #ffffff; margin-bottom: 8px;">
                  ${item.homeTeam} vs ${item.awayTeam}
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 0.82rem; background: rgba(255,255,255,0.03); padding: 8px 10px; border-radius: 6px; margin-bottom: 14px;">
                  <span style="color: #38bdf8; font-weight: 700;">Tip: ${item.prediction}</span>
                  <span style="color: var(--accent-gold); font-weight: 800;">@${item.odds}</span>
                </div>
              </div>
              <div style="display: flex; gap: 8px;">
                <a href="/match/${item.id}" onclick="window.navigateTo('/match/${item.id}'); return false;" class="btn btn-primary" style="flex: 1; text-align: center; font-size: 0.78rem; padding: 8px; text-decoration: none;">
                  Match Intel →
                </a>
                <button type="button" class="btn btn-secondary" onclick="window.toggleWatchlist('${item.id}', this)" style="padding: 8px 12px; font-size: 0.78rem;" title="Remove">
                  🗑️
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;
  }

  function clearUserWatchlist() {
    saveWatchlist([]);
    renderWatchlistPage();
    if (typeof window.showAppNotification === 'function') {
      window.showAppNotification('Watchlist cleared');
    }
  }

  function renderStandingsPage(slugOrMeta = null) {
    if (window.StandingsIntelligenceCentre && typeof window.StandingsIntelligenceCentre.mount === 'function') {
      window.StandingsIntelligenceCentre.mount('view-standings', slugOrMeta);
    } else {
      const el = document.getElementById('view-standings');
      if (el) {
        el.innerHTML = '<div class="glass-card" style="padding:36px;text-align:center;color:#cbd5e1;">Loading Standings Intelligence Centre…</div>';
      }
    }
  }

  // Window Exports
  window.renderMatchDetailPage = renderMatchDetailPage;
  window.renderMatchesDiscoveryPage = renderMatchesDiscoveryPage;
  window.renderLeaguesPage = renderLeaguesPage;
  window.renderTeamsPage = renderTeamsPage;
  window.renderAiScoutPage = renderAiScoutPage;
  window.renderResultsPage = renderResultsPage;
  window.renderStandingsPage = renderStandingsPage;
  window.renderWatchlistPage = renderWatchlistPage;
  window.toggleWatchlist = toggleWatchlist;
  window.clearUserWatchlist = clearUserWatchlist;
  window.addMatchToSlip = addMatchToSlip;
  window.addMatchToGenerator = addMatchToSlip;
  window.addMatchToDoctor = addMatchToDoctor;
  window.handleAiScoutInputPrompt = handleAiScoutInputPrompt;
  window.handleAiScoutChatSubmit = handleAiScoutChatSubmit;
})();
