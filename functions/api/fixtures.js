/**
 * Cloudflare Pages Function: /api/fixtures
 * Edge Proxy with Cloudflare native Cache API (5-minute TTL)
 * Hardened with Zero-Downtime Environment Variables
 */

const FALLBACK_API_KEY = '2a68951288bede4261ef3365fa11f2c8';
const API_HOST = 'https://v3.football.api-sports.io';

export async function onRequest(context) {
  const cache = caches.default;
  const url = new URL(context.request.url);
  const live = url.searchParams.get('live');
  const fixtureId = url.searchParams.get('id') || url.searchParams.get('fixture');
  const dateParam = (url.searchParams.get('date') || '').trim();
  const timezoneParam = (url.searchParams.get('timezone') || '').trim();
  const isValidDateParam = /^\d{4}-\d{2}-\d{2}$/.test(dateParam);
  const country = (url.searchParams.get('country') || '').toLowerCase().trim();
  const league = url.searchParams.get('league') || (live || fixtureId || isValidDateParam ? '' : (!country || country === 'england' ? '39' : ''));
  const next = url.searchParams.get('next') || '15';

  const cacheKey = new Request(url.toString());
  const cachedResponse = await cache.match(cacheKey);
  if (cachedResponse) {
    return cachedResponse;
  }

  const activeApiKey = (context.env && (context.env.FOOTBALL_API_KEY || context.env.API_FOOTBALL_KEY)) || FALLBACK_API_KEY;

  const headers = {
    'x-apisports-key': activeApiKey,
    'User-Agent': 'DeepPredictBet/1.0',
    'Accept': 'application/json'
  };

  try {
    let fixtures = [];

    if (fixtureId) {
      // Fetch specific fixture details, including score, status, and timeline events
      const resFixture = await fetch(`${API_HOST}/fixtures?id=${fixtureId}`, { headers });
      if (resFixture.ok) {
        const jsonFixture = await resFixture.json();
        if (Array.isArray(jsonFixture.response)) {
          fixtures = jsonFixture.response;
        }
      }
    } else if (live === 'all' || live === 'true') {
      // Fetch all currently in-play live matches across global leagues
      const resLive = await fetch(`${API_HOST}/fixtures?live=all`, { headers });
      if (resLive.ok) {
        const jsonLive = await resLive.json();
        if (Array.isArray(jsonLive.response)) {
          fixtures = jsonLive.response;
        }
      }
    } else if (isValidDateParam) {
      // Fetch verified multi-competition fixtures/results for a specific date (YYYY-MM-DD)
      let apiUrl = `${API_HOST}/fixtures?date=${encodeURIComponent(dateParam)}`;
      if (league) {
        apiUrl += `&league=${encodeURIComponent(league)}`;
      }
      if (timezoneParam && /^[A-Za-z0-9_\/+\-]+$/.test(timezoneParam)) {
        apiUrl += `&timezone=${encodeURIComponent(timezoneParam)}`;
      }
      const resDate = await fetch(apiUrl, { headers });
      if (resDate.ok) {
        const jsonDate = await resDate.json();
        if (Array.isArray(jsonDate.response)) {
          fixtures = jsonDate.response;
        }
      }
    } else if (league) {
      // Fetch upcoming and recent fixtures for the specified league
      const [resNext, resLast] = await Promise.allSettled([
        fetch(`${API_HOST}/fixtures?league=${league}&next=${next}`, { headers }),
        fetch(`${API_HOST}/fixtures?league=${league}&last=15`, { headers })
      ]);

      let upcomingFixtures = [];
      let pastFixtures = [];

      if (resNext.status === 'fulfilled' && resNext.value.ok) {
        const jsonNext = await resNext.value.json();
        if (Array.isArray(jsonNext.response)) upcomingFixtures = jsonNext.response;
      }

      if (resLast.status === 'fulfilled' && resLast.value.ok) {
        const jsonLast = await resLast.value.json();
        if (Array.isArray(jsonLast.response)) pastFixtures = jsonLast.response;
      }

      fixtures = [...upcomingFixtures, ...pastFixtures];
    }

    const payload = {
      success: true,
      league: league || 'all',
      date: isValidDateParam ? dateParam : undefined,
      live: !!live,
      fetchedAt: new Date().toISOString(),
      count: fixtures.length,
      response: fixtures
    };

    const todayIso = new Date().toISOString().slice(0, 10);
    const isLiveFixture = (live === 'all' || live === 'true') || (fixtures[0] && ['1H','HT','2H','ET','BT','P','LIVE'].includes(fixtures[0].fixture?.status?.short));
    const isHistoricalDate = isValidDateParam && dateParam < todayIso;
    const ttl = isLiveFixture ? 30 : (isValidDateParam && !isHistoricalDate ? 60 : (isHistoricalDate ? 600 : 300));
    const response = new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttl}, s-maxage=${ttl}`,
        'Access-Control-Allow-Origin': '*'
      }
    });

    if (fixtures.length > 0) {
      context.waitUntil(cache.put(cacheKey, response.clone()));
    }

    return response;
  } catch (err) {
    return new Response(JSON.stringify({
      success: false,
      error: err.message,
      response: []
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
}
