/**
 * DeepPredictBet — Universal Competition Registry & Synchronisation Engine
 *
 * Central data-driven competition registry dynamically unifying:
 *  A. 🏆 Top Leagues — Elite (window.TOP_LEAGUES_DATA — 96 competitions)
 *  B. 🌐 Country Directory A-Z (window.COUNTRY_LEAGUES_DATA — 150 countries / 282 entries)
 *  C. Live Football Data Provider (/api/fixtures?mode=competitions)
 *
 * Architectural Guarantees:
 *  - Reuses existing knowledge bases directly (NEVER duplicates or deletes them).
 *  - Country-scoped stable competition ID resolution (eliminates cross-country name
 *    collisions such as Brazil Série A vs Italy Serie A, Austria Bundesliga vs Germany
 *    Bundesliga, or Armenia/Egypt/Russia Premier League vs England Premier League).
 *  - Preserves separate competition IDs for men's, women's, youth, lower divisions & cups.
 *  - Consolidates duplicates across Top Leagues, Country Directory & Provider into one
 *    canonical record while retaining full source lineage & aliases.
 *  - Tracks honest live provider availability (fixtures & completed results coverage),
 *    missing logos, incomplete mappings, last synced timestamp & detailed diff reports.
 */

(function (root) {
  'use strict';

  // ==========================================================================
  // 1. COUNTRY-SCOPED AUTHORITATIVE PROVIDER MAPPING TABLE
  //    Key: "countryLower|aliasLower" -> { apiId, espnSlug, name, type, tier, structure, gender, logoUrl }
  //    Strictly isolates identical league names across different countries!
  // ==========================================================================

  const CANONICAL_PROVIDER_MAPPINGS = [
    // ── England ──
    { country: 'England', apiId: 39, espnSlug: 'eng.1', name: 'Premier League', aliases: ['Premier League', 'English Premier League', 'EPL'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'premier_league_purple_navy' },
    { country: 'England', apiId: 40, espnSlug: 'eng.2', name: 'Championship', aliases: ['Championship', 'EFL Championship', 'English Championship', 'English League Championship'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'championship_blue_amber' },
    { country: 'England', apiId: 41, espnSlug: 'eng.3', name: 'League One', aliases: ['League One', 'English League One', 'EFL League One'], type: 'domestic_league', tier: 'TIER_3', structure: 'regular_league', themeId: 'championship_blue_amber' },
    { country: 'England', apiId: 42, espnSlug: 'eng.4', name: 'League Two', aliases: ['League Two', 'English League Two', 'EFL League Two'], type: 'domestic_league', tier: 'TIER_4_PLUS', structure: 'regular_league', themeId: 'championship_blue_amber' },
    { country: 'England', apiId: 43, espnSlug: 'eng.5', name: 'National League', aliases: ['National League', 'English National League'], type: 'domestic_league', tier: 'TIER_4_PLUS', structure: 'regular_league' },
    { country: 'England', apiId: 45, espnSlug: 'eng.fa', name: 'FA Cup', aliases: ['FA Cup', 'English FA Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'England', apiId: 48, espnSlug: 'eng.league_cup', name: 'EFL Cup', aliases: ['EFL Cup', 'Carabao Cup', 'English EFL Cup', 'English Carabao Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'England', apiId: 44, espnSlug: 'eng.w.1', name: "Women's Super League", aliases: ["Women's Super League", 'English WSL', 'FA WSL'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },

    // ── Italy ──
    { country: 'Italy', apiId: 135, espnSlug: 'ita.1', name: 'Serie A', aliases: ['Serie A', 'Italian Serie A'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'serie_a_blue_navy' },
    { country: 'Italy', apiId: 136, espnSlug: 'ita.2', name: 'Serie B', aliases: ['Serie B', 'Italian Serie B'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'serie_b_blue_gold' },
    { country: 'Italy', apiId: 138, espnSlug: null, name: 'Serie C', aliases: ['Serie C', 'Italian Serie C'], type: 'domestic_league', tier: 'TIER_3', structure: 'regular_league', themeId: 'serie_b_blue_gold' },
    { country: 'Italy', apiId: 137, espnSlug: 'ita.coppa_italia', name: 'Coppa Italia', aliases: ['Coppa Italia'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'serie_a_blue_navy' },

    // ── Spain ──
    { country: 'Spain', apiId: 140, espnSlug: 'esp.1', name: 'LaLiga', aliases: ['La Liga', 'LaLiga', 'Spanish LALIGA', 'Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'laliga_red_navy' },
    { country: 'Spain', apiId: 141, espnSlug: 'esp.2', name: 'LaLiga 2', aliases: ['La Liga 2', 'LaLiga 2', 'Segunda División', 'Segunda Division', 'Spanish LALIGA 2'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'laliga2_coral_navy' },
    { country: 'Spain', apiId: 143, espnSlug: 'esp.copa_del_rey', name: 'Copa del Rey', aliases: ['Copa del Rey', 'Spanish Copa del Rey'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'laliga_red_navy' },
    { country: 'Spain', apiId: 142, espnSlug: 'esp.w.1', name: 'Liga F', aliases: ['Liga F', 'Primera División Femenina'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },

    // ── Germany ──
    { country: 'Germany', apiId: 78, espnSlug: 'ger.1', name: 'Bundesliga', aliases: ['Bundesliga', 'German Bundesliga'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'bundesliga_red_black' },
    { country: 'Germany', apiId: 79, espnSlug: 'ger.2', name: '2. Bundesliga', aliases: ['2. Bundesliga', 'German 2. Bundesliga', 'German Bundesliga 2', 'Bundesliga 2'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'bundesliga2_red_navy' },
    { country: 'Germany', apiId: 80, espnSlug: null, name: '3. Liga', aliases: ['3. Liga', 'German 3. Liga'], type: 'domestic_league', tier: 'TIER_3', structure: 'regular_league', themeId: 'bundesliga2_red_navy' },
    { country: 'Germany', apiId: 81, espnSlug: 'ger.dfb_pokal', name: 'DFB-Pokal', aliases: ['DFB-Pokal', 'DFB Pokal', 'German DFB Pokal'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'bundesliga_red_black' },

    // ── France ──
    { country: 'France', apiId: 61, espnSlug: 'fra.1', name: 'Ligue 1', aliases: ['Ligue 1', 'French Ligue 1'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'ligue1_blue_navy' },
    { country: 'France', apiId: 62, espnSlug: 'fra.2', name: 'Ligue 2', aliases: ['Ligue 2', 'French Ligue 2'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'ligue1_blue_navy' },
    { country: 'France', apiId: 66, espnSlug: 'fra.coupe_de_france', name: 'Coupe de France', aliases: ['Coupe de France', 'French Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'ligue1_blue_navy' },
    { country: 'France', apiId: 64, espnSlug: 'fra.w.1', name: 'Première Ligue Féminine', aliases: ['Division 1 Féminine', 'Première Ligue Féminine'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },

    // ── Europe / UEFA ──
    { country: 'Europe', apiId: 2, espnSlug: 'uefa.champions', name: 'UEFA Champions League', aliases: ['Champions League', 'UEFA Champions League'], type: 'international_club', tier: 'CONTINENTAL', structure: 'league_phase', themeId: 'ucl_midnight_silver', logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2.png' },
    { country: 'Europe', apiId: 3, espnSlug: 'uefa.europa', name: 'UEFA Europa League', aliases: ['Europa League', 'UEFA Europa League'], type: 'international_club', tier: 'CONTINENTAL', structure: 'league_phase', themeId: 'uel_orange_black', logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png' },
    { country: 'Europe', apiId: 848, espnSlug: 'uefa.europa.conf', name: 'UEFA Conference League', aliases: ['Conference League', 'UEFA Conference League', 'UEFA Europa Conference League'], type: 'international_club', tier: 'CONTINENTAL', structure: 'league_phase', themeId: 'uecl_green_black', logoUrl: 'https://a.espncdn.com/i/leaguelogos/soccer/500/20296.png' },
    { country: 'Europe', apiId: 5, espnSlug: 'uefa.nations', name: 'UEFA Nations League', aliases: ['UEFA Nations League', 'Nations League'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage', themeId: 'ucl_midnight_silver' },
    { country: 'Europe', apiId: 531, espnSlug: 'uefa.super_cup', name: 'UEFA Super Cup', aliases: ['UEFA Super Cup'], type: 'international_club', tier: 'CONTINENTAL', structure: 'knockout_cup', themeId: 'ucl_midnight_silver' },
    { country: 'Europe', apiId: 4, espnSlug: 'uefa.euro', name: 'UEFA Euro Championship', aliases: ['Euro Championship', 'Euros', 'UEFA Euro', 'UEFA Euro Championship'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage', themeId: 'ucl_midnight_silver' },
    { country: 'Europe', apiId: 525, espnSlug: 'uefa.wchampions', name: "UEFA Women's Champions League", aliases: ["UEFA Women's Champions League", 'UWCL'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage', gender: 'womens', themeId: 'ucl_midnight_silver' },

    // ── Portugal ──
    { country: 'Portugal', apiId: 94, espnSlug: 'por.1', name: 'Primeira Liga', aliases: ['Primeira Liga', 'Portuguese Primeira Liga', 'Liga Portugal'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'primeira_liga_green_navy' },
    { country: 'Portugal', apiId: 95, espnSlug: null, name: 'Liga Portugal 2', aliases: ['Liga Portugal 2', 'Segunda Liga'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'primeira_liga_green_navy' },
    { country: 'Portugal', apiId: 96, espnSlug: 'por.taca.portugal', name: 'Taça de Portugal', aliases: ['Taça de Portugal', 'Taca de Portugal'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'primeira_liga_green_navy' },
    { country: 'Portugal', apiId: 97, espnSlug: null, name: 'Taça da Liga', aliases: ['Taça da Liga', 'Taca da Liga'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'primeira_liga_green_navy' },

    // ── Netherlands ──
    { country: 'Netherlands', apiId: 88, espnSlug: 'ned.1', name: 'Eredivisie', aliases: ['Eredivisie', 'Dutch Eredivisie'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'eredivisie_orange_navy' },
    { country: 'Netherlands', apiId: 89, espnSlug: 'ned.2', name: 'Eerste Divisie', aliases: ['Eerste Divisie', 'Keuken Kampioen Divisie', 'Dutch Keuken Kampioen Divisie'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'eredivisie_orange_navy' },
    { country: 'Netherlands', apiId: 90, espnSlug: 'ned.cup', name: 'KNVB Cup', aliases: ['KNVB Cup', 'KNVB Beker'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'eredivisie_orange_navy' },
    { country: 'Netherlands', apiId: 91, espnSlug: 'ned.w.1', name: 'Eredivisie Vrouwen', aliases: ['Eredivisie Vrouwen'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },

    // ── Saudi Arabia & Middle East ──
    { country: 'Saudi Arabia', apiId: 307, espnSlug: 'ksa.1', name: 'Saudi Pro League', aliases: ['Saudi Pro League', 'Pro League', 'Roshn Saudi League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'saudi_green_gold' },
    { country: 'Saudi Arabia', apiId: 308, espnSlug: null, name: 'Saudi First Division', aliases: ['First Division', 'Division 1', 'Saudi First Division', 'Yelo League'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'saudi_green_gold' },
    { country: 'Saudi Arabia', apiId: 504, espnSlug: 'ksa.kings.cup', name: "King's Cup", aliases: ["King's Cup", 'King Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'saudi_green_gold' },
    { country: 'United Arab Emirates', apiId: 301, espnSlug: null, name: 'UAE Pro League', aliases: ['UAE Pro League', 'Pro League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Qatar', apiId: 305, espnSlug: null, name: 'Qatar Stars League', aliases: ['Qatar Stars League', 'Stars League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Iran', apiId: 290, espnSlug: null, name: 'Persian Gulf Pro League', aliases: ['Persian Gulf Pro League', 'Pro League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },

    // ── Other European Leagues ──
    { country: 'Turkey', apiId: 203, espnSlug: 'tur.1', name: 'Süper Lig', aliases: ['Süper Lig', 'Super Lig', 'Turkish Süper Lig', 'Turkish Super Lig'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Turkey', apiId: 204, espnSlug: null, name: '1. Lig', aliases: ['1. Lig', 'TFF First League'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Turkey', apiId: 206, espnSlug: null, name: 'Turkish Cup', aliases: ['Turkish Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'Scotland', apiId: 179, espnSlug: 'sco.1', name: 'Scottish Premiership', aliases: ['Premiership', 'Scottish Premiership'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Scotland', apiId: 180, espnSlug: 'sco.2', name: 'Scottish Championship', aliases: ['Championship', 'Scottish Championship'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Scotland', apiId: 181, espnSlug: 'sco.tennents', name: 'Scottish Cup', aliases: ['Scottish Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'Scotland', apiId: 185, espnSlug: 'sco.cis', name: 'Scottish League Cup', aliases: ['League Cup', 'Scottish League Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'Belgium', apiId: 144, espnSlug: 'bel.1', name: 'Belgian Pro League', aliases: ['Pro League', 'Belgian Pro League', 'Jupiler Pro League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Belgium', apiId: 145, espnSlug: null, name: 'Challenger Pro League', aliases: ['Challenger Pro League'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Belgium', apiId: 147, espnSlug: null, name: 'Belgian Cup', aliases: ['Belgian Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'Switzerland', apiId: 207, espnSlug: 'sui.1', name: 'Swiss Super League', aliases: ['Super League', 'Swiss Super League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Switzerland', apiId: 208, espnSlug: null, name: 'Challenge League', aliases: ['Challenge League'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Austria', apiId: 218, espnSlug: 'aut.1', name: 'Austrian Bundesliga', aliases: ['Bundesliga', 'Austrian Bundesliga'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Austria', apiId: 219, espnSlug: null, name: '2. Liga', aliases: ['2. Liga'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Greece', apiId: 197, espnSlug: 'gre.1', name: 'Greek Super League', aliases: ['Super League 1', 'Greek Super League', 'Super League Greece'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Denmark', apiId: 119, espnSlug: 'den.1', name: 'Danish Superliga', aliases: ['Superliga', 'Danish Superliga'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Norway', apiId: 103, espnSlug: 'nor.1', name: 'Eliteserien', aliases: ['Eliteserien', 'Norwegian Eliteserien'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Sweden', apiId: 113, espnSlug: 'swe.1', name: 'Allsvenskan', aliases: ['Allsvenskan', 'Swedish Allsvenskan'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Poland', apiId: 106, espnSlug: null, name: 'Ekstraklasa', aliases: ['Ekstraklasa'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Czech Republic', apiId: 345, espnSlug: null, name: 'Czech First League', aliases: ['First League', 'Czech First League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Croatia', apiId: 210, espnSlug: null, name: 'Croatian HNL', aliases: ['HNL', 'Croatian League (HNL)'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Serbia', apiId: 286, espnSlug: null, name: 'Serbian SuperLiga', aliases: ['SuperLiga', 'Serbian SuperLiga'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Russia', apiId: 235, espnSlug: 'rus.1', name: 'Russian Premier League', aliases: ['Premier League', 'Russian Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Ukraine', apiId: 333, espnSlug: null, name: 'Ukrainian Premier League', aliases: ['Premier League', 'Ukrainian Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Albania', apiId: 310, espnSlug: null, name: 'Abissnet Superiore', aliases: ['Superliga', 'Abissnet Superiore'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Romania', apiId: 283, espnSlug: null, name: 'Liga I', aliases: ['Liga I', 'SuperLiga'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Hungary', apiId: 271, espnSlug: null, name: 'NB I', aliases: ['NB I'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Bulgaria', apiId: 172, espnSlug: null, name: 'First League', aliases: ['First League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Israel', apiId: 383, espnSlug: null, name: 'Israeli Premier League', aliases: ['Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Cyprus', apiId: 318, espnSlug: null, name: 'Cypriot First Division', aliases: ['First Division'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Finland', apiId: 244, espnSlug: null, name: 'Veikkausliiga', aliases: ['Veikkausliiga'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Ireland', apiId: 357, espnSlug: null, name: 'League of Ireland Premier Division', aliases: ['Premier Division'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },

    // ── Americas ──
    { country: 'Brazil', apiId: 71, espnSlug: 'bra.1', name: 'Brasileirão Série A', aliases: ['Série A', 'Serie A', 'Brasileirão Série A', 'Brazilian Serie A'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', themeId: 'brasileirao_green_gold' },
    { country: 'Brazil', apiId: 72, espnSlug: 'bra.2', name: 'Brasileirão Série B', aliases: ['Série B', 'Serie B', 'Brasileirão Série B', 'Brazilian Serie B'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league', themeId: 'brasileirao_green_gold' },
    { country: 'Brazil', apiId: 73, espnSlug: 'bra.copa_do_brazil', name: 'Copa do Brasil', aliases: ['Copa do Brasil'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup', themeId: 'brasileirao_green_gold' },
    { country: 'Brazil', apiId: 475, espnSlug: 'bra.camp.paulista', name: 'Campeonato Paulista', aliases: ['Campeonato Paulista'], type: 'domestic_league', tier: 'TIER_2', structure: 'group_stage', themeId: 'brasileirao_green_gold' },
    { country: 'Argentina', apiId: 128, espnSlug: 'arg.1', name: 'Liga Profesional Argentina', aliases: ['Liga Profesional', 'Primera División', 'Argentine Liga Profesional'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Argentina', apiId: 129, espnSlug: 'arg.2', name: 'Primera Nacional', aliases: ['Primera B Nacional', 'Primera Nacional'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Argentina', apiId: 130, espnSlug: 'arg.copa', name: 'Copa Argentina', aliases: ['Copa Argentina'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'USA', apiId: 253, espnSlug: 'usa.1', name: 'MLS', aliases: ['MLS', 'Major League Soccer', 'Major League Soccer (MLS)'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'USA', apiId: 255, espnSlug: 'usa.usl.1', name: 'USL Championship', aliases: ['USL Championship'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'USA', apiId: 257, espnSlug: 'usa.open', name: 'US Open Cup', aliases: ['US Open Cup'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'USA', apiId: 254, espnSlug: 'usa.nwsl', name: 'NWSL', aliases: ['NWSL', "National Women's Soccer League"], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },
    { country: 'USA / Mexico', apiId: 772, espnSlug: 'concacaf.leagues.cup', name: 'Leagues Cup', aliases: ['Leagues Cup'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage' },
    { country: 'Mexico', apiId: 262, espnSlug: 'mex.1', name: 'Liga MX', aliases: ['Liga MX', 'Mexican Liga BBVA MX'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Mexico', apiId: 263, espnSlug: 'mex.2', name: 'Liga de Expansión MX', aliases: ['Liga de Expansión MX'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Mexico', apiId: 673, espnSlug: 'mex.w.1', name: 'Liga MX Femenil', aliases: ['Liga MX Femenil'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },
    { country: 'Colombia', apiId: 239, espnSlug: 'col.1', name: 'Colombia Primera A', aliases: ['Primera A', 'Colombia Primera A'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Colombia', apiId: 241, espnSlug: 'col.copa', name: 'Copa Colombia', aliases: ['Copa Colombia'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'Chile', apiId: 265, espnSlug: 'chi.1', name: 'Chile Primera División', aliases: ['Primera División', 'Chile Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Chile', apiId: 267, espnSlug: 'chi.copa_chi', name: 'Copa Chile', aliases: ['Copa Chile'], type: 'domestic_cup', tier: 'CUP', structure: 'knockout_cup' },
    { country: 'Ecuador', apiId: 242, espnSlug: 'ecu.1', name: 'Ecuador Liga Pro', aliases: ['Serie A', 'Ecuador Liga Pro'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Peru', apiId: 281, espnSlug: 'per.1', name: 'Peru Liga 1', aliases: ['Liga 1', 'Peru Liga 1'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Uruguay', apiId: 268, espnSlug: 'uru.1', name: 'Uruguay Primera División', aliases: ['Primera División', 'Uruguay Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Paraguay', apiId: 250, espnSlug: 'par.1', name: 'Paraguay Primera División', aliases: ['Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Venezuela', apiId: 299, espnSlug: 'ven.1', name: 'Venezuela Primera División', aliases: ['Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Bolivia', apiId: 344, espnSlug: 'bol.1', name: 'Bolivia Primera División', aliases: ['Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Costa Rica', apiId: 162, espnSlug: 'crc.1', name: 'Costa Rica Primera División', aliases: ['Primera División', 'Costa Rica Primera'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Honduras', apiId: 234, espnSlug: 'hon.1', name: 'Honduras Liga Nacional', aliases: ['Liga Nacional'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Guatemala', apiId: 339, espnSlug: 'gua.1', name: 'Guatemala Liga Nacional', aliases: ['Liga Nacional'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'El Salvador', apiId: 370, espnSlug: 'slv.1', name: 'El Salvador Primera División', aliases: ['Primera División'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'South America', apiId: 13, espnSlug: 'conmebol.libertadores', name: 'Copa Libertadores', aliases: ['Copa Libertadores', 'CONMEBOL Libertadores'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage' },
    { country: 'South America', apiId: 11, espnSlug: 'conmebol.sudamericana', name: 'Copa Sudamericana', aliases: ['Copa Sudamericana', 'CONMEBOL Sudamericana'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage' },
    { country: 'South America', apiId: 9, espnSlug: 'conmebol.america', name: 'Copa América', aliases: ['Copa América', 'Copa America'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage' },
    { country: 'North America', apiId: 16, espnSlug: 'concacaf.champions', name: 'CONCACAF Champions Cup', aliases: ['CONCACAF Champions Cup'], type: 'international_club', tier: 'CONTINENTAL', structure: 'two_legged_knockout' },

    // ── Africa (CAF — Strictly Isolated from UEFA!) ──
    { country: 'Africa', apiId: 12, espnSlug: 'caf.champions', name: 'CAF Champions League', aliases: ['CAF Champions League'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage', themeId: 'caf_green_gold' },
    { country: 'Africa', apiId: 20, espnSlug: 'caf.confed', name: 'CAF Confederation Cup', aliases: ['CAF Confederation Cup'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage', themeId: 'caf_green_gold' },
    { country: 'Africa', apiId: 6, espnSlug: 'caf.nations', name: 'Africa Cup of Nations', aliases: ['Africa Cup of Nations', 'AFCON', 'CAF Africa Cup of Nations'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage', themeId: 'caf_green_gold' },
    { country: 'Africa', apiId: 533, espnSlug: null, name: 'CAF Super Cup', aliases: ['CAF Super Cup'], type: 'international_club', tier: 'CONTINENTAL', structure: 'knockout_cup', themeId: 'caf_green_gold' },
    { country: 'Nigeria', apiId: 399, espnSlug: null, name: 'NPFL', aliases: ['NPFL', 'NPFL Nigeria'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'South Africa', apiId: 288, espnSlug: 'rsa.1', name: 'South African PSL', aliases: ['Premier Division', 'South African PSL', 'DStv Premiership'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Egypt', apiId: 233, espnSlug: null, name: 'Egyptian Premier League', aliases: ['Premier League', 'Egyptian Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Morocco', apiId: 200, espnSlug: null, name: 'Moroccan Botola Pro 1', aliases: ['Botola Pro 1', 'Moroccan Botola'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Algeria', apiId: 186, espnSlug: null, name: 'Algerian Ligue 1', aliases: ['Ligue Professionnelle 1', 'Algerian Ligue 1'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Tunisia', apiId: 202, espnSlug: null, name: 'Tunisian Ligue 1', aliases: ['Ligue Professionnelle 1', 'Tunisian Ligue 1'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Ghana', apiId: 570, espnSlug: null, name: 'Ghana Premier League', aliases: ['Premier League', 'Ghana Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Kenya', apiId: 276, espnSlug: null, name: 'Kenyan Premier League', aliases: ['Premier League', 'Kenyan Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Tanzania', apiId: 567, espnSlug: null, name: 'Tanzanian Premier League', aliases: ['Premier League', 'Tanzanian Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Uganda', apiId: 585, espnSlug: null, name: 'Uganda Premier League', aliases: ['Premier League', 'Uganda Premier League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Zambia', apiId: 400, espnSlug: null, name: 'Zambian Super League', aliases: ['Zambian Super League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },

    // ── Asia & Oceania ──
    { country: 'Asia', apiId: 17, espnSlug: 'afc.champions', name: 'AFC Champions League Elite', aliases: ['AFC Champions League', 'AFC Champions League Elite'], type: 'international_club', tier: 'CONTINENTAL', structure: 'league_phase' },
    { country: 'Asia', apiId: 18, espnSlug: 'afc.cup', name: 'AFC Champions League 2', aliases: ['AFC Cup', 'AFC Champions League 2'], type: 'international_club', tier: 'CONTINENTAL', structure: 'group_stage' },
    { country: 'Asia', apiId: 7, espnSlug: 'afc.asian.cup', name: 'AFC Asian Cup', aliases: ['AFC Asian Cup'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage' },
    { country: 'Japan', apiId: 98, espnSlug: 'jpn.1', name: 'J1 League', aliases: ['J-League', 'J1 League', 'Japanese J1 League', 'Japanese J.League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Japan', apiId: 99, espnSlug: null, name: 'J2 League', aliases: ['J2 League'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'South Korea', apiId: 292, espnSlug: null, name: 'K League 1', aliases: ['K-League', 'K League 1'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'South Korea', apiId: 293, espnSlug: null, name: 'K League 2', aliases: ['K League 2'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'China', apiId: 169, espnSlug: 'chn.1', name: 'Chinese Super League', aliases: ['Super League', 'Chinese Super League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'India', apiId: 323, espnSlug: 'ind.1', name: 'Indian Super League', aliases: ['Super League', 'Indian Super League'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'India', apiId: 324, espnSlug: 'ind.2', name: 'I-League', aliases: ['I-League'], type: 'domestic_league', tier: 'TIER_2', structure: 'regular_league' },
    { country: 'Thailand', apiId: 296, espnSlug: null, name: 'Thai League 1', aliases: ['Thai League 1'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Australia', apiId: 188, espnSlug: 'aus.1', name: 'A-League', aliases: ['A-League', 'A-League Men', 'Australian A-League Men'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league' },
    { country: 'Australia', apiId: 190, espnSlug: 'aus.w.1', name: 'A-League Women', aliases: ['A-League Women'], type: 'domestic_league', tier: 'TIER_1', structure: 'regular_league', gender: 'womens' },

    // ── World / FIFA ──
    { country: 'World', apiId: 1, espnSlug: 'fifa.world', name: 'FIFA World Cup', aliases: ['World Cup', 'FIFA World Cup'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage' },
    { country: 'World', apiId: 15, espnSlug: 'fifa.cwc', name: 'FIFA Club World Cup', aliases: ['Club World Cup', 'FIFA Club World Cup'], type: 'international_club', tier: 'INTERNATIONAL', structure: 'group_stage' },
    { country: 'World', apiId: 8, espnSlug: 'fifa.wwc', name: "FIFA Women's World Cup", aliases: ["Women's World Cup", "FIFA Women's World Cup"], type: 'international_national', tier: 'INTERNATIONAL', structure: 'group_stage', gender: 'womens' },
    { country: 'World', apiId: 10, espnSlug: 'fifa.friendly', name: 'International Friendlies', aliases: ['Friendlies', 'International Friendlies'], type: 'international_national', tier: 'INTERNATIONAL', structure: 'regular_league' }
  ];

  // Fast O(1) Country-Scoped Indexes
  const MAPPING_BY_API_ID = new Map();
  const MAPPING_BY_ESPN_SLUG = new Map();
  const MAPPING_BY_COUNTRY_ALIAS = new Map();

  function normCountry(c) {
    const s = String(c || '').trim().toLowerCase();
    if (s === 'uae' || s === 'united arab emirates') return 'united arab emirates';
    if (s === 'usa' || s === 'united states') return 'usa';
    if (s === 'europe / uefa' || s === 'uefa') return 'europe';
    if (s === 'international' || s === 'global') return 'world';
    return s;
  }

  function canonicalCountryDisplay(c) {
    const raw = String(c || '').trim();
    if (!raw) return 'World';
    if (/^uae$/i.test(raw)) return 'United Arab Emirates';
    if (/^europe \/ uefa$/i.test(raw)) return 'Europe';
    return raw;
  }

  function normAlias(str) {
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function slugify(str) {
    return normAlias(str).replace(/\s+/g, '-') || 'unknown';
  }

  for (const m of CANONICAL_PROVIDER_MAPPINGS) {
    if (m.apiId) MAPPING_BY_API_ID.set(Number(m.apiId), m);
    if (m.espnSlug) MAPPING_BY_ESPN_SLUG.set(m.espnSlug.toLowerCase(), m);
    const ck = normCountry(m.country);
    const allNames = new Set([m.name, ...(m.aliases || [])]);
    for (const a of allNames) {
      MAPPING_BY_COUNTRY_ALIAS.set(`${ck}|${normAlias(a)}`, m);
    }
  }

  // ==========================================================================
  // 2. CLASSIFICATION, STRUCTURE & TEMPLATE INTELLIGENCE
  // ==========================================================================

  function inferCompetitionType(name, country, rawType) {
    const n = normAlias(name);
    const c = normCountry(country);
    if (rawType === 'national_team' || /\b(world cup|euro|afcon|africa cup|asian cup|copa america|nations league|gold cup|friendlies|olympics)\b/.test(n)) {
      return 'international_national';
    }
    if (['europe', 'africa', 'asia', 'south america', 'north america', 'world', 'usa / mexico'].includes(c) ||
        /\b(champions league|europa league|conference league|libertadores|sudamericana|confederation cup|champions cup|club world cup|leagues cup|super cup)\b/.test(n)) {
      return 'international_club';
    }
    if (/\b(cup|copa|coppa|pokal|coupe|taca|taça|kupa|trophy|beker|shield|supercup|super cup|piala|hazfi|emir|king|sultan|president|nedbank|chatham|knvb|dfb|efl|fa cup)\b/.test(n)) {
      return 'domestic_cup';
    }
    return 'domestic_league';
  }

  function inferTier(name, type, inTopElite) {
    const n = normAlias(name);
    if (type === 'international_national') return 'INTERNATIONAL';
    if (type === 'international_club') return 'CONTINENTAL';
    if (type === 'domestic_cup') return 'CUP';
    if (/\b(serie b|la liga 2|laliga 2|segunda|2 bundesliga|bundesliga 2|ligue 2|championship|eerste divisie|liga portugal 2|2 liga|1 lig|1st division|1 divisjon|first division|challenge league|superettan|i liga|j2|k league 2|primera b|expansion|usl championship|challenger pro)\b/.test(n)) {
      return 'TIER_2';
    }
    if (/\b(league one|serie c|3 liga)\b/.test(n)) return 'TIER_3';
    if (/\b(league two|national league)\b/.test(n)) return 'TIER_4_PLUS';
    return inTopElite ? 'ELITE_TOP_LEAGUE' : 'TIER_1';
  }

  function inferGender(name, slug) {
    const inspect = `${name || ''} ${slug || ''}`.toLowerCase();
    if (/\b(women|womens|femenil|femenina|vrouwen|nwsl|wsl|uwcl|wwc|wchampions)\b|\.(w|wwc)\./.test(inspect)) {
      return 'womens';
    }
    return 'mens';
  }

  function inferStructure(type, apiId, espnSlug) {
    if ([2, 3, 848, 17].includes(Number(apiId)) || ['uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'afc.champions'].includes(String(espnSlug || '').toLowerCase())) {
      return 'league_phase';
    }
    if (type === 'domestic_cup') return 'knockout_cup';
    if (type === 'international_club' || type === 'international_national') return 'group_stage';
    return 'regular_league';
  }

  function selectPreferredTemplate(rec) {
    if (rec.externalProviderId === 3 || rec.espnSlug === 'uefa.europa') return 'europa_league_phase';
    if (rec.externalProviderId === 848 || rec.espnSlug === 'uefa.europa.conf') return 'conference_league_phase';
    if (rec.structure === 'league_phase') return 'competition_league_phase';
    if (rec.competitionType === 'domestic_cup') return 'cup_knockout_board';
    return 'domestic_league_matchday';
  }

  function resolveThemeId(rec) {
    if (root.CompetitionThemeEngine && typeof root.CompetitionThemeEngine.resolveThemeForCompetition === 'function') {
      const th = root.CompetitionThemeEngine.resolveThemeForCompetition({
        competitionId: rec.externalProviderId,
        slug: rec.espnSlug,
        name: rec.externalProviderId ? null : rec.name
      });
      if (th && th.id) return th.id;
    }
    return rec.themeId || 'deeppredictbet_signature';
  }

  function resolveTopLeaguesClassification(idx) {
    if (idx < 19) return 'Top 5 European Leagues & Cups';
    if (idx < 45) return 'Continental & European Elite';
    if (idx < 64) return 'Americas (CONMEBOL & CONCACAF)';
    if (idx < 84) return 'Middle East & Africa (CAF & AFC)';
    if (idx < 91) return 'Asia & Oceania';
    return 'Major International Tournaments';
  }

  // ==========================================================================
  // 3. REGISTRY STATE & UNIFIED MERGE / SYNCHRONISATION ENGINE
  // ==========================================================================

  const registryState = {
    initialized: false,
    recordsByInternalId: new Map(), // internalId -> canonical record
    indexByApiId: new Map(),        // numeric apiId -> internalId
    indexByEspnSlug: new Map(),     // slug -> internalId
    indexByCountryAlias: new Map(), // "countryLower|aliasLower" -> internalId
    countriesIndex: new Map(),      // countryName -> { country, countryId, emoji, competitionIds: Set }
    lastSyncedAt: null,
    syncCount: 0,
    syncErrors: [],
    lastDiffReport: {
      added: [],
      updated: [],
      unchanged: [],
      unavailable: [],
      failed: []
    },
    sourceCounts: {
      topLeaguesElite: 0,
      countryDirectoryCountries: 0,
      countryDirectoryEntries: 0,
      liveProviderCompetitions: 0,
      duplicatesConsolidated: 0
    }
  };

  function resolveMappingForEntry({ name, country, apiId, espnSlug }) {
    // 1. Stable numeric API-Sports ID first
    if (apiId && /^\d+$/.test(String(apiId))) {
      const hit = MAPPING_BY_API_ID.get(Number(apiId));
      if (hit) return hit;
    }
    // 2. Canonical ESPN slug second
    if (espnSlug) {
      const hit = MAPPING_BY_ESPN_SLUG.get(String(espnSlug).trim().toLowerCase());
      if (hit) return hit;
    }
    // 3. STRICT country-scoped (country + alias) lookup — NEVER matches another country's league!
    const ck = normCountry(country);
    const ak = normAlias(name);
    if (ck && ak) {
      const hit = MAPPING_BY_COUNTRY_ALIAS.get(`${ck}|${ak}`);
      if (hit) return hit;
    }
    // 4. Special handling for continental/international entries in Country Directory (e.g. World -> Copa América mapped under South America)
    if (['world', 'international', 'europe', 'africa', 'asia', 'south america', 'north america'].includes(ck)) {
      for (const m of CANONICAL_PROVIDER_MAPPINGS) {
        if (['world', 'europe', 'africa', 'asia', 'south america', 'north america'].includes(normCountry(m.country))) {
          const aliases = [m.name, ...(m.aliases || [])].map(normAlias);
          if (aliases.includes(ak)) return m;
        }
      }
    }
    return null;
  }

  function buildCanonicalId(mapped, country, name, explicitApiId, explicitSlug) {
    const apiId = (mapped && mapped.apiId) || (explicitApiId && /^\d+$/.test(String(explicitApiId)) ? Number(explicitApiId) : null);
    const espnSlug = (mapped && mapped.espnSlug) || (explicitSlug ? String(explicitSlug).trim().toLowerCase() : null);
    if (apiId) return `comp:api:${apiId}`;
    if (espnSlug) return `comp:espn:${espnSlug}`;
    return `comp:dir:${slugify(country)}:${slugify(name)}`;
  }

  /**
   * Upserts a single competition observation into the unified registry without duplicating
   * and without overwriting verified provider fields with null/incomplete data.
   */
  function upsertCompetition(entry, workingMap, workingIndexes, counters) {
    const rawName = String(entry.name || '').trim();
    if (!rawName) return null;
    const countryDisp = canonicalCountryDisplay(entry.country || 'World');
    const countryLower = normCountry(countryDisp);
    const aliasKey = `${countryLower}|${normAlias(rawName)}`;

    const mapped = resolveMappingForEntry({
      name: rawName,
      country: countryDisp,
      apiId: entry.apiId,
      espnSlug: entry.espnSlug
    });

    const resolvedApiId = (mapped && mapped.apiId) || (entry.apiId && /^\d+$/.test(String(entry.apiId)) ? Number(entry.apiId) : null);
    const resolvedSlug = (mapped && mapped.espnSlug) || (entry.espnSlug ? String(entry.espnSlug).trim().toLowerCase() : null);
    const canonicalCountry = (mapped && mapped.country) ? canonicalCountryDisplay(mapped.country) : countryDisp;
    const canonicalName = (mapped && mapped.name) ? mapped.name : rawName;

    // Look up existing record in current sync pass by stable ID -> slug -> strict country+alias
    let existingId = null;
    if (resolvedApiId && workingIndexes.byApiId.has(resolvedApiId)) {
      existingId = workingIndexes.byApiId.get(resolvedApiId);
    } else if (resolvedSlug && workingIndexes.byEspnSlug.has(resolvedSlug)) {
      existingId = workingIndexes.byEspnSlug.get(resolvedSlug);
    } else if (workingIndexes.byCountryAlias.has(aliasKey)) {
      existingId = workingIndexes.byCountryAlias.get(aliasKey);
    }

    if (existingId && workingMap.has(existingId)) {
      const rec = workingMap.get(existingId);
      counters.duplicatesConsolidated++;

      // Merge source flags & aliases without losing verified fields!
      if (entry.source === 'TOP_LEAGUES_ELITE') {
        rec.sources.inTopLeaguesElite = true;
        if (entry.topClassification) rec.sources.topLeaguesClassification = entry.topClassification;
        if (rec.tier === 'TIER_1') rec.tier = 'ELITE_TOP_LEAGUE';
      } else if (entry.source === 'COUNTRY_DIRECTORY') {
        rec.sources.inCountryDirectory = true;
      } else if (entry.source === 'LIVE_PROVIDER') {
        rec.sources.inLiveProvider = true;
      }

      if (!rec.aliases.includes(rawName)) rec.aliases.push(rawName);
      if (entry.countryEmoji && (!rec.countryEmoji || rec.countryEmoji === '🌐')) rec.countryEmoji = entry.countryEmoji;
      // Only upgrade missing provider identifiers/logos — never overwrite verified values with empty!
      if (!rec.externalProviderId && resolvedApiId) {
        rec.externalProviderId = resolvedApiId;
        workingIndexes.byApiId.set(resolvedApiId, rec.internalId);
      }
      if (!rec.espnSlug && resolvedSlug) {
        rec.espnSlug = resolvedSlug;
        workingIndexes.byEspnSlug.set(resolvedSlug, rec.internalId);
      }
      if (!rec.logoUrl && entry.logoUrl && /^https?:\/\//i.test(entry.logoUrl)) {
        rec.logoUrl = entry.logoUrl;
      }
      if (entry.season && !rec.season) rec.season = entry.season;
      if (entry.seasonDisplay && !rec.seasonDisplay) rec.seasonDisplay = entry.seasonDisplay;
      if (entry.source === 'LIVE_PROVIDER') {
        rec.seasonStatus = 'ACTIVE';
      }

      // Refresh coverage status honestly
      rec.coverage.hasProviderMapping = Boolean(rec.externalProviderId || rec.espnSlug);
      if (rec.espnSlug && (rec.sources.inLiveProvider || MAPPING_BY_ESPN_SLUG.has(rec.espnSlug))) {
        rec.coverage.availabilityStatus = rec.coverage.liveFixturesVerified || rec.coverage.liveResultsVerified
          ? 'LIVE_VERIFIED'
          : 'PROVIDER_MAPPED';
      } else if (rec.externalProviderId) {
        rec.coverage.availabilityStatus = 'API_SPORTS_ONLY';
      }

      workingIndexes.byCountryAlias.set(aliasKey, rec.internalId);
      return rec;
    }

    // Create new canonical competition record
    const internalId = buildCanonicalId(mapped, canonicalCountry, canonicalName, resolvedApiId, resolvedSlug);
    const compType = (mapped && mapped.type) || inferCompetitionType(canonicalName, canonicalCountry, entry.rawType);
    const gender = (mapped && mapped.gender) || inferGender(canonicalName, resolvedSlug);
    const tier = (mapped && mapped.tier) || inferTier(canonicalName, compType, entry.source === 'TOP_LEAGUES_ELITE');
    const structure = (mapped && mapped.structure) || inferStructure(compType, resolvedApiId, resolvedSlug);

    const officialLogo = (entry.logoUrl && /^https?:\/\//i.test(entry.logoUrl))
      ? entry.logoUrl
      : ((mapped && mapped.logoUrl)
        ? mapped.logoUrl
        : (resolvedApiId ? `https://media.api-sports.io/football/leagues/${resolvedApiId}.png` : ''));

    // Preserve previous live verification telemetry across re-syncs
    const prevRec = registryState.recordsByInternalId.get(internalId);

    const newRec = {
      internalId,
      externalProviderId: resolvedApiId,
      espnSlug: resolvedSlug,
      queryKey: resolvedSlug || (resolvedApiId ? String(resolvedApiId) : internalId),
      name: canonicalName,
      aliases: Array.from(new Set([canonicalName, rawName, ...((mapped && mapped.aliases) || [])])),
      country: canonicalCountry,
      countryId: slugify(canonicalCountry),
      countryEmoji: entry.countryEmoji || '🌐',
      competitionType: compType,
      tier: entry.source === 'TOP_LEAGUES_ELITE' && tier === 'TIER_1' ? 'ELITE_TOP_LEAGUE' : tier,
      gender,
      structure,
      logoUrl: officialLogo,
      season: entry.season || (prevRec ? prevRec.season : 2026),
      seasonDisplay: entry.seasonDisplay || (prevRec ? prevRec.seasonDisplay : '2026/27'),
      seasonStatus: entry.source === 'LIVE_PROVIDER' ? 'ACTIVE' : (resolvedSlug || resolvedApiId ? 'ACTIVE' : 'UNVERIFIED'),
      sources: {
        inTopLeaguesElite: entry.source === 'TOP_LEAGUES_ELITE',
        inCountryDirectory: entry.source === 'COUNTRY_DIRECTORY',
        inLiveProvider: entry.source === 'LIVE_PROVIDER',
        topLeaguesClassification: entry.topClassification || null
      },
      coverage: {
        hasProviderMapping: Boolean(resolvedApiId || resolvedSlug),
        liveFixturesVerified: prevRec ? prevRec.coverage.liveFixturesVerified : null,
        liveResultsVerified: prevRec ? prevRec.coverage.liveResultsVerified : null,
        lastFixtureCount: prevRec ? prevRec.coverage.lastFixtureCount : null,
        lastResultCount: prevRec ? prevRec.coverage.lastResultCount : null,
        availabilityStatus: (prevRec && prevRec.coverage.availabilityStatus === 'LIVE_VERIFIED')
          ? 'LIVE_VERIFIED'
          : (resolvedSlug ? 'PROVIDER_MAPPED' : (resolvedApiId ? 'API_SPORTS_ONLY' : 'UNMAPPED')),
        lastCheckedAt: prevRec ? prevRec.coverage.lastCheckedAt : null
      },
      themeId: (mapped && mapped.themeId) || null,
      preferredTemplate: null
    };

    newRec.themeId = resolveThemeId(newRec);
    newRec.preferredTemplate = selectPreferredTemplate(newRec);

    workingMap.set(internalId, newRec);
    if (resolvedApiId) workingIndexes.byApiId.set(resolvedApiId, internalId);
    if (resolvedSlug) workingIndexes.byEspnSlug.set(resolvedSlug, internalId);
    workingIndexes.byCountryAlias.set(aliasKey, internalId);
    workingIndexes.byCountryAlias.set(`${normCountry(canonicalCountry)}|${normAlias(canonicalName)}`, internalId);

    return newRec;
  }

  /**
   * Synchronizes the Unified Competition Registry from:
   *  1) window.TOP_LEAGUES_DATA (🏆 Top Leagues — Elite)
   *  2) window.COUNTRY_LEAGUES_DATA (🌐 Country Directory A-Z)
   *  3) Optional live provider list (/api/fixtures?mode=competitions)
   *
   * Never deletes historical competition entries; marks removed entries as UNAVAILABLE.
   */
  function syncFromSources({ topLeagues = null, countryDirectory = null, providerCompetitions = null } = {}) {
    const topSrc = Array.isArray(topLeagues)
      ? topLeagues
      : (Array.isArray(root.TOP_LEAGUES_DATA) ? root.TOP_LEAGUES_DATA : []);
    const countrySrc = Array.isArray(countryDirectory)
      ? countryDirectory
      : (Array.isArray(root.COUNTRY_LEAGUES_DATA) ? root.COUNTRY_LEAGUES_DATA : []);
    const provSrc = Array.isArray(providerCompetitions) ? providerCompetitions : [];

    const workingMap = new Map();
    const workingIndexes = {
      byApiId: new Map(),
      byEspnSlug: new Map(),
      byCountryAlias: new Map()
    };
    const counters = {
      topLeaguesElite: topSrc.length,
      countryDirectoryCountries: countrySrc.length,
      countryDirectoryEntries: 0,
      liveProviderCompetitions: provSrc.length,
      duplicatesConsolidated: 0
    };
    const syncErrors = [];

    // 1. Ingest 🏆 Top Leagues — Elite (preserving exact classifications)
    for (let i = 0; i < topSrc.length; i++) {
      const item = topSrc[i];
      if (!item || !item.name) {
        syncErrors.push(`Skipped malformed Top Leagues entry at index ${i}`);
        continue;
      }
      upsertCompetition({
        source: 'TOP_LEAGUES_ELITE',
        name: item.name,
        country: item.country || 'World',
        countryEmoji: item.emoji || item.flag || '🏆',
        apiId: /^\d+$/.test(String(item.id || '')) ? Number(item.id) : null,
        rawType: item.type || item.participantType || null,
        seasonDisplay: item.seasonId || item.season || '2026/27',
        topClassification: resolveTopLeaguesClassification(i)
      }, workingMap, workingIndexes, counters);
    }

    // 2. Ingest 🌐 Country Directory A-Z (all 150 countries & 282 league entries, strictly country-scoped!)
    const nextCountriesIndex = new Map();
    for (const cEntry of countrySrc) {
      if (!cEntry || !cEntry.country) continue;
      const cName = canonicalCountryDisplay(cEntry.country);
      const cEmoji = cEntry.emoji || '🌐';
      if (!nextCountriesIndex.has(cName)) {
        nextCountriesIndex.set(cName, {
          country: cName,
          countryId: slugify(cName),
          emoji: cEmoji,
          competitionIds: new Set()
        });
      }
      const list = Array.isArray(cEntry.leagues) ? cEntry.leagues : [];
      counters.countryDirectoryEntries += list.length;

      for (const rawLg of list) {
        const lgName = typeof rawLg === 'string' ? rawLg : (rawLg && rawLg.name ? rawLg.name : '');
        if (!lgName) continue;
        const rec = upsertCompetition({
          source: 'COUNTRY_DIRECTORY',
          name: lgName,
          country: cName,
          countryEmoji: cEmoji
        }, workingMap, workingIndexes, counters);
        if (rec) {
          nextCountriesIndex.get(cName).competitionIds.add(rec.internalId);
        }
      }
    }

    // 3. Ingest Live Provider Competitions (/api/fixtures?mode=competitions)
    for (const p of provSrc) {
      if (!p || (!p.name && !p.slug)) continue;
      const rec = upsertCompetition({
        source: 'LIVE_PROVIDER',
        name: p.name || p.slug,
        country: p.country || 'World',
        apiId: /^\d+$/.test(String(p.id || '')) ? Number(p.id) : null,
        espnSlug: p.slug || null,
        logoUrl: p.logo || '',
        season: p.season || null,
        seasonDisplay: p.seasonDisplay || null
      }, workingMap, workingIndexes, counters);
      if (rec) {
        if (!nextCountriesIndex.has(rec.country)) {
          nextCountriesIndex.set(rec.country, {
            country: rec.country,
            countryId: rec.countryId,
            emoji: rec.countryEmoji || '🌐',
            competitionIds: new Set()
          });
        }
        nextCountriesIndex.get(rec.country).competitionIds.add(rec.internalId);
      }
    }

    // Also ensure every Top Leagues record appears in countriesIndex under its country!
    for (const rec of workingMap.values()) {
      if (!nextCountriesIndex.has(rec.country)) {
        nextCountriesIndex.set(rec.country, {
          country: rec.country,
          countryId: rec.countryId,
          emoji: rec.countryEmoji || '🌐',
          competitionIds: new Set()
        });
      }
      nextCountriesIndex.get(rec.country).competitionIds.add(rec.internalId);
    }

    // Compute Sync Diff Report & retain historical unavailable competitions safely (Section 5)
    const diff = { added: [], updated: [], unchanged: [], unavailable: [], failed: syncErrors.slice() };
    const hadPrevious = registryState.recordsByInternalId.size > 0;

    for (const [id, nextRec] of workingMap.entries()) {
      const prev = registryState.recordsByInternalId.get(id);
      if (!prev) {
        diff.added.push({ internalId: id, name: nextRec.name, country: nextRec.country });
      } else if (
        prev.name !== nextRec.name ||
        prev.externalProviderId !== nextRec.externalProviderId ||
        prev.espnSlug !== nextRec.espnSlug ||
        prev.logoUrl !== nextRec.logoUrl ||
        prev.coverage.availabilityStatus !== nextRec.coverage.availabilityStatus
      ) {
        diff.updated.push({ internalId: id, name: nextRec.name, country: nextRec.country });
      } else {
        diff.unchanged.push(id);
      }
    }

    if (hadPrevious) {
      for (const [prevId, prevRec] of registryState.recordsByInternalId.entries()) {
        if (!workingMap.has(prevId)) {
          // NEVER delete historical record — mark UNAVAILABLE cleanly!
          const archived = {
            ...prevRec,
            seasonStatus: 'HISTORICAL',
            coverage: { ...prevRec.coverage, availabilityStatus: 'UNAVAILABLE' }
          };
          workingMap.set(prevId, archived);
          if (archived.externalProviderId && !workingIndexes.byApiId.has(archived.externalProviderId)) {
            workingIndexes.byApiId.set(archived.externalProviderId, prevId);
          }
          if (archived.espnSlug && !workingIndexes.byEspnSlug.has(archived.espnSlug)) {
            workingIndexes.byEspnSlug.set(archived.espnSlug, prevId);
          }
          const archCountry = normCountry(archived.country);
          for (const al of (archived.aliases || [archived.name])) {
            const k = `${archCountry}|${normAlias(al)}`;
            if (!workingIndexes.byCountryAlias.has(k)) workingIndexes.byCountryAlias.set(k, prevId);
          }
          diff.unavailable.push({ internalId: prevId, name: prevRec.name, country: prevRec.country });
        }
      }
    }

    registryState.recordsByInternalId = workingMap;
    registryState.indexByApiId = workingIndexes.byApiId;
    registryState.indexByEspnSlug = workingIndexes.byEspnSlug;
    registryState.indexByCountryAlias = workingIndexes.byCountryAlias;
    registryState.countriesIndex = nextCountriesIndex;
    registryState.sourceCounts = counters;
    registryState.lastSyncedAt = new Date().toISOString();
    registryState.syncCount++;
    registryState.syncErrors = syncErrors;
    registryState.lastDiffReport = diff;
    registryState.initialized = true;

    return getDashboardSummary();
  }

  /**
   * Async full synchronization: fetches live /api/fixtures?mode=competitions and merges
   * with window.TOP_LEAGUES_DATA + window.COUNTRY_LEAGUES_DATA.
   */
  async function syncNow(forceRefresh = true) {
    let providerComps = [];
    const errors = [];
    if (typeof root.fetch === 'function') {
      try {
        const res = await root.fetch(`/api/fixtures?mode=competitions${forceRefresh ? '&refresh=1' : ''}`, {
          headers: { 'Accept': 'application/json' }
        });
        if (res && res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.competitions)) {
            providerComps = json.competitions;
          }
        } else {
          errors.push(`Provider catalog returned HTTP ${res ? res.status : 'error'}`);
        }
      } catch (e) {
        errors.push(e && e.message ? e.message : 'Unable to fetch live provider competitions');
      }
    }

    const summary = syncFromSources({ providerCompetitions: providerComps });
    if (errors.length > 0) {
      registryState.syncErrors = registryState.syncErrors.concat(errors);
      registryState.lastDiffReport.failed = registryState.lastDiffReport.failed.concat(errors);
    }
    return getDashboardSummary();
  }

  /**
   * Records real live verification outcomes when fixtures or completed results are fetched
   * for a competition — guarantees availability indicators reflect actual verified provider data!
   */
  function recordLiveCoverageVerification(leagueKeyOrId, { fixtureCount = null, resultCount = null, logoUrl = '', seasonDisplay = '' } = {}) {
    ensureInitialized();
    const rec = findCompetition(leagueKeyOrId);
    if (!rec) return null;

    if (fixtureCount !== null) {
      rec.coverage.liveFixturesVerified = Number(fixtureCount) > 0;
      rec.coverage.lastFixtureCount = Number(fixtureCount);
    }
    if (resultCount !== null) {
      rec.coverage.liveResultsVerified = Number(resultCount) > 0;
      rec.coverage.lastResultCount = Number(resultCount);
    }
    if (logoUrl && /^https?:\/\//i.test(logoUrl)) rec.logoUrl = logoUrl;
    if (seasonDisplay) rec.seasonDisplay = seasonDisplay;
    rec.coverage.lastCheckedAt = new Date().toISOString();

    if (rec.coverage.liveFixturesVerified || rec.coverage.liveResultsVerified) {
      rec.coverage.availabilityStatus = 'LIVE_VERIFIED';
    }
    return rec;
  }

  // ==========================================================================
  // 4. QUERY, SEARCH & DIRECTORY APIS (SECTIONS 2, 3, 6 & 10)
  // ==========================================================================

  function ensureInitialized() {
    if (!registryState.initialized) {
      syncFromSources();
    }
  }

  function findCompetition(identifier, countryHint = '') {
    ensureInitialized();
    if (!identifier) return null;
    const key = String(identifier).trim();

    if (registryState.recordsByInternalId.has(key)) {
      return registryState.recordsByInternalId.get(key);
    }
    if (/^\d+$/.test(key)) {
      const idHit = registryState.indexByApiId.get(Number(key));
      if (idHit) return registryState.recordsByInternalId.get(idHit);
    }
    const slugHit = registryState.indexByEspnSlug.get(key.toLowerCase());
    if (slugHit) return registryState.recordsByInternalId.get(slugHit);

    if (countryHint) {
      const caHit = registryState.indexByCountryAlias.get(`${normCountry(countryHint)}|${normAlias(key)}`);
      if (caHit) return registryState.recordsByInternalId.get(caHit);
    }
    return null;
  }

  function getAllCompetitions(filters = {}) {
    ensureInitialized();
    const q = String(filters.search || '').trim().toLowerCase();
    const countryFilter = String(filters.country || '').trim().toLowerCase();
    const typeFilter = String(filters.competitionType || 'ALL').toLowerCase();
    const tierFilter = String(filters.tier || 'ALL').toUpperCase();
    const genderFilter = String(filters.gender || 'ALL').toLowerCase();
    const coverageFilter = String(filters.coverage || 'ALL').toUpperCase();
    const seasonFilter = String(filters.seasonStatus || 'ALL').toUpperCase();
    const sourceFilter = String(filters.source || 'ALL').toUpperCase();

    const list = Array.from(registryState.recordsByInternalId.values()).filter(rec => {
      if (sourceFilter === 'TOP_LEAGUES_ELITE' && !rec.sources.inTopLeaguesElite) return false;
      if (sourceFilter === 'COUNTRY_DIRECTORY' && !rec.sources.inCountryDirectory) return false;
      if (countryFilter && countryFilter !== 'all' && rec.country.toLowerCase() !== countryFilter && rec.countryId !== countryFilter) return false;
      if (typeFilter && typeFilter !== 'all' && rec.competitionType !== typeFilter) return false;
      if (tierFilter && tierFilter !== 'ALL') {
        if (tierFilter === 'ELITE' && !rec.sources.inTopLeaguesElite) return false;
        else if (tierFilter !== 'ELITE' && rec.tier !== tierFilter) return false;
      }
      if (genderFilter && genderFilter !== 'all' && rec.gender !== genderFilter) return false;
      if (seasonFilter && seasonFilter !== 'ALL' && rec.seasonStatus !== seasonFilter) return false;
      if (coverageFilter === 'LIVE_READY' && !['LIVE_VERIFIED', 'PROVIDER_MAPPED'].includes(rec.coverage.availabilityStatus)) return false;
      if (coverageFilter === 'MAPPED' && !rec.coverage.hasProviderMapping) return false;
      if (q) {
        const hay = `${rec.name} ${rec.country} ${rec.espnSlug || ''} ${rec.externalProviderId || ''} ${(rec.aliases || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Deterministic priority sort: Live-mapped Top Leagues first, then Mapped, then Alphabetical
    const availRank = (r) => {
      if (r.coverage.availabilityStatus === 'LIVE_VERIFIED') return 0;
      if (r.coverage.availabilityStatus === 'PROVIDER_MAPPED') return 1;
      if (r.coverage.availabilityStatus === 'API_SPORTS_ONLY') return 2;
      return 3;
    };
    list.sort((a, b) => {
      if (sourceFilter === 'TOP_LEAGUES_ELITE') {
        if (availRank(a) !== availRank(b)) return availRank(a) - availRank(b);
      } else {
        if (a.sources.inTopLeaguesElite !== b.sources.inTopLeaguesElite) return a.sources.inTopLeaguesElite ? -1 : 1;
        if (availRank(a) !== availRank(b)) return availRank(a) - availRank(b);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function getTopLeaguesElite(filters = {}) {
    return getAllCompetitions({ ...filters, source: 'TOP_LEAGUES_ELITE' });
  }

  function getCountryDirectory(searchQuery = '') {
    ensureInitialized();
    const q = String(searchQuery || '').trim().toLowerCase();
    const out = [];
    for (const c of registryState.countriesIndex.values()) {
      const comps = Array.from(c.competitionIds)
        .map(id => registryState.recordsByInternalId.get(id))
        .filter(Boolean);
      const liveReadyCount = comps.filter(r => ['LIVE_VERIFIED', 'PROVIDER_MAPPED'].includes(r.coverage.availabilityStatus)).length;
      if (q) {
        const matchC = c.country.toLowerCase().includes(q) || comps.some(r => r.name.toLowerCase().includes(q));
        if (!matchC) continue;
      }
      out.push({
        country: c.country,
        countryId: c.countryId,
        emoji: c.emoji,
        totalCompetitions: comps.length,
        liveReadyCount,
        competitions: comps
      });
    }
    out.sort((a, b) => a.country.localeCompare(b.country));
    return out;
  }

  function getCompetitionsByCountry(countryNameOrId) {
    ensureInitialized();
    const target = normCountry(countryNameOrId);
    const targetSlug = slugify(countryNameOrId);
    for (const c of registryState.countriesIndex.values()) {
      if (normCountry(c.country) === target || c.countryId === targetSlug) {
        return Array.from(c.competitionIds)
          .map(id => registryState.recordsByInternalId.get(id))
          .filter(Boolean);
      }
    }
    return [];
  }

  function getDashboardSummary() {
    ensureInitialized();
    const all = Array.from(registryState.recordsByInternalId.values());
    const mappedProviderIds = all.filter(r => r.externalProviderId !== null).length;
    const liveSlugReady = all.filter(r => Boolean(r.espnSlug)).length;
    const withVerifiedFixtures = all.filter(r => r.coverage.liveFixturesVerified === true).length;
    const withVerifiedResults = all.filter(r => r.coverage.liveResultsVerified === true).length;
    const missingLogos = all.filter(r => !r.logoUrl).length;
    const incompleteMappings = all.filter(r => !r.coverage.hasProviderMapping).length;

    return {
      totalTopLeaguesElite: registryState.sourceCounts.topLeaguesElite,
      totalCountryDirectoryCountries: registryState.sourceCounts.countryDirectoryCountries,
      totalCountryDirectoryEntries: registryState.sourceCounts.countryDirectoryEntries,
      totalLiveProviderCompetitions: registryState.sourceCounts.liveProviderCompetitions,
      totalUniqueCompetitions: all.length,
      totalMappedProviderIds: mappedProviderIds,
      totalLiveOperational: liveSlugReady,
      totalWithVerifiedFixtures: withVerifiedFixtures,
      totalWithVerifiedResults: withVerifiedResults,
      missingLogosCount: missingLogos,
      incompleteMappingsCount: incompleteMappings,
      duplicatesConsolidated: registryState.sourceCounts.duplicatesConsolidated,
      lastSyncedAt: registryState.lastSyncedAt,
      syncCount: registryState.syncCount,
      syncErrors: registryState.syncErrors.slice(),
      diffReport: {
        addedCount: registryState.lastDiffReport.added.length,
        updatedCount: registryState.lastDiffReport.updated.length,
        unchangedCount: registryState.lastDiffReport.unchanged.length,
        unavailableCount: registryState.lastDiffReport.unavailable.length,
        failedCount: registryState.lastDiffReport.failed.length,
        added: registryState.lastDiffReport.added.slice(0, 25),
        updated: registryState.lastDiffReport.updated.slice(0, 25),
        unavailable: registryState.lastDiffReport.unavailable.slice(0, 25),
        failed: registryState.lastDiffReport.failed.slice(0, 25)
      }
    };
  }

  // ==========================================================================
  // 5. SHARED 3-METHOD COMPETITION SELECTOR & ADMIN SYNC DASHBOARD UI
  //    (Reused cleanly by both League Fixtures Studio & Completed Results Studio)
  // ==========================================================================

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const uiContexts = {
    fixtures: {
      activeTab: 'top-leagues',
      topSearch: '',
      countrySearch: '',
      selectedCountry: 'Italy',
      allSearch: '',
      filterCountry: 'ALL',
      filterType: 'ALL',
      filterTier: 'ALL',
      filterGender: 'ALL',
      filterSeasonStatus: 'ALL',
      filterCoverage: 'ALL',
      syncDashboardExpanded: true,
      syncing: false,
      lastOptions: {}
    },
    results: {
      activeTab: 'top-leagues',
      topSearch: '',
      countrySearch: '',
      selectedCountry: 'Italy',
      allSearch: '',
      filterCountry: 'ALL',
      filterType: 'ALL',
      filterTier: 'ALL',
      filterGender: 'ALL',
      filterSeasonStatus: 'ALL',
      filterCoverage: 'ALL',
      syncDashboardExpanded: true,
      syncing: false,
      lastOptions: {}
    }
  };

  function getUiCtx(contextKey) {
    const key = contextKey === 'results' ? 'results' : 'fixtures';
    if (!uiContexts[key]) {
      uiContexts[key] = { ...uiContexts.fixtures, lastOptions: {} };
    }
    return uiContexts[key];
  }

  function formatAvailabilityBadge(rec) {
    const st = rec && rec.coverage ? rec.coverage.availabilityStatus : 'UNMAPPED';
    if (st === 'LIVE_VERIFIED') {
      return { text: 'Live Verified', bg: 'rgba(16,185,129,0.2)', border: 'rgba(16,185,129,0.55)', color: '#34d399', dot: '🟢' };
    }
    if (st === 'PROVIDER_MAPPED') {
      return { text: 'Live Ready', bg: 'rgba(56,189,248,0.16)', border: 'rgba(56,189,248,0.45)', color: '#7dd3fc', dot: '🟢' };
    }
    if (st === 'API_SPORTS_ONLY') {
      return { text: 'API-Sports Only', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)', color: '#fbbf24', dot: '🟡' };
    }
    if (st === 'UNAVAILABLE') {
      return { text: 'Historical', bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.35)', color: '#cbd5e1', dot: '⚪' };
    }
    return { text: 'Unmapped', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.3)', color: '#94a3b8', dot: '⚪' };
  }

  function formatTierLabel(tier) {
    const map = {
      ELITE_TOP_LEAGUE: 'Elite',
      TIER_1: 'Tier 1',
      TIER_2: 'Tier 2',
      TIER_3: 'Tier 3',
      TIER_4_PLUS: 'Lower Div',
      CUP: 'Cup',
      CONTINENTAL: 'Continental',
      INTERNATIONAL: 'International'
    };
    return map[tier] || tier || 'League';
  }

  function formatStructureLabel(structure) {
    const map = {
      league_phase: 'League Phase',
      regular_league: 'Regular League',
      knockout_cup: 'Knockout Cup',
      two_legged_knockout: 'Knockout',
      group_stage: 'Group / Tournament'
    };
    return map[structure] || 'League';
  }

  function isRecordSelected(rec, selectedKey) {
    if (!rec || !selectedKey) return false;
    const sk = String(selectedKey).trim().toLowerCase();
    return (
      String(rec.queryKey || '').toLowerCase() === sk ||
      String(rec.internalId || '').toLowerCase() === sk ||
      (rec.espnSlug && rec.espnSlug.toLowerCase() === sk) ||
      (rec.externalProviderId != null && String(rec.externalProviderId) === sk)
    );
  }

  function renderCompCardHtml(rec, selectedKey, onSelectExpr) {
    const selected = isRecordSelected(rec, selectedKey);
    const badge = formatAvailabilityBadge(rec);
    const safeQueryKey = escHtml(String(rec.queryKey || rec.internalId).replace(/'/g, "\\'"));
    const clickCall = String(onSelectExpr || '').replace(/__KEY__/g, safeQueryKey);
    const logoHtml = rec.logoUrl
      ? `<img src="${escHtml(rec.logoUrl)}" alt="" width="20" height="20" loading="lazy" style="width:20px;height:20px;object-fit:contain;border-radius:4px;background:rgba(255,255,255,0.92);padding:1px;flex-shrink:0;" onerror="this.style.display='none'">`
      : `<span style="font-size:0.9rem;flex-shrink:0;">${escHtml(rec.countryEmoji || '⚽')}</span>`;
    const idTag = rec.externalProviderId ? `ID:${rec.externalProviderId}` : (rec.espnSlug ? rec.espnSlug : 'Dir-Only');

    return `
      <button type="button" class="ucr-comp-card" data-internal-id="${escHtml(rec.internalId)}" data-query-key="${escHtml(rec.queryKey)}" data-availability="${escHtml(rec.coverage.availabilityStatus)}"
        onclick="${clickCall}"
        style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:8px 10px;border-radius:10px;cursor:pointer;transition:all 0.15s ease;background:${selected ? 'rgba(37,99,235,0.28)' : 'rgba(9,15,30,0.88)'};border:1.5px solid ${selected ? '#38bdf8' : 'rgba(148,163,184,0.18)'};color:#f8fafc;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
          ${logoHtml}
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.78rem;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${escHtml(rec.name)}
            </div>
            <div style="font-size:0.65rem;color:#94a3b8;display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              <span>${escHtml(rec.countryEmoji)} ${escHtml(rec.country)}</span>
              <span>·</span>
              <span>${escHtml(formatTierLabel(rec.tier))}</span>
              <span>·</span>
              <span style="color:#7dd3fc;">${escHtml(idTag)}</span>
              ${rec.gender === 'womens' ? '<span style="color:#f472b6;font-weight:800;">♀ Women</span>' : ''}
            </div>
          </div>
        </div>
        <span style="flex-shrink:0;font-size:0.62rem;font-weight:800;padding:2px 7px;border-radius:999px;background:${badge.bg};border:1px solid ${badge.border};color:${badge.color};white-space:nowrap;">
          ${badge.dot} ${escHtml(badge.text)}
        </span>
      </button>
    `;
  }

  function renderTopLeaguesListInner(contextKey, options) {
    const ctx = getUiCtx(contextKey);
    const items = getTopLeaguesElite({ search: ctx.topSearch });
    if (items.length === 0) {
      return `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:0.78rem;">No Top Leagues — Elite competitions match "${escHtml(ctx.topSearch)}".</div>`;
    }

    // Group by Top Leagues classification preserving authoritative section order
    const groupOrder = [
      'Top 5 European Leagues & Cups',
      'Continental & European Elite',
      'Americas (CONMEBOL & CONCACAF)',
      'Middle East & Africa (CAF & AFC)',
      'Asia & Oceania',
      'Major International Tournaments'
    ];
    const byGroup = new Map();
    for (const g of groupOrder) byGroup.set(g, []);
    for (const rec of items) {
      const grp = rec.sources.topLeaguesClassification || 'Continental & European Elite';
      if (!byGroup.has(grp)) byGroup.set(grp, []);
      byGroup.get(grp).push(rec);
    }

    let html = '';
    for (const [grpName, list] of byGroup.entries()) {
      if (list.length === 0) continue;
      const liveCnt = list.filter(r => ['LIVE_VERIFIED', 'PROVIDER_MAPPED'].includes(r.coverage.availabilityStatus)).length;
      html += `
        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;padding:4px 8px;border-radius:7px;background:rgba(56,189,248,0.1);border-left:3px solid #38bdf8;">
            <span style="font-size:0.72rem;font-weight:900;color:#7dd3fc;text-transform:uppercase;letter-spacing:0.5px;">${escHtml(grpName)}</span>
            <span style="font-size:0.66rem;color:#cbd5e1;font-weight:700;">${list.length} total · ${liveCnt} live-ready</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:7px;">
            ${list.map(r => renderCompCardHtml(r, options.selectedKey, options.onSelectExpr)).join('')}
          </div>
        </div>
      `;
    }
    return html;
  }

  function renderCountryDirectoryListInner(contextKey, options) {
    const ctx = getUiCtx(contextKey);
    const countries = getCountryDirectory(ctx.countrySearch);
    const activeCountryObj = countries.find(c => normCountry(c.country) === normCountry(ctx.selectedCountry)) || countries[0] || null;
    const activeCountryName = activeCountryObj ? activeCountryObj.country : '';
    const activeComps = activeCountryObj ? activeCountryObj.competitions : [];

    return `
      <div style="display:grid;grid-template-columns:minmax(210px,0.9fr) minmax(280px,1.5fr);gap:12px;align-items:start;">
        <!-- Country A-Z Sidebar -->
        <div style="background:rgba(7,12,24,0.92);border:1px solid rgba(148,163,184,0.2);border-radius:10px;max-height:320px;overflow-y:auto;padding:6px;">
          ${countries.length === 0
            ? `<div style="padding:14px;color:#94a3b8;font-size:0.74rem;text-align:center;">No countries match "${escHtml(ctx.countrySearch)}".</div>`
            : countries.map(c => {
                const isActive = normCountry(c.country) === normCountry(activeCountryName);
                const safeC = escHtml(c.country.replace(/'/g, "\\'"));
                return `
                  <button type="button" class="ucr-country-btn" data-country="${escHtml(c.country)}"
                    onclick="window.UniversalCompetitionRegistry.uiSelectCountry('${escHtml(contextKey)}', '${safeC}')"
                    style="display:flex;align-items:center;justify-content:space-between;width:100%;padding:6px 9px;margin-bottom:3px;border-radius:7px;cursor:pointer;text-align:left;background:${isActive ? 'rgba(56,189,248,0.22)' : 'transparent'};border:1px solid ${isActive ? 'rgba(56,189,248,0.55)' : 'transparent'};color:${isActive ? '#ffffff' : '#cbd5e1'};font-size:0.75rem;font-weight:${isActive ? '800' : '600'};">
                    <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(c.emoji)} ${escHtml(c.country)}</span>
                    <span style="font-size:0.65rem;padding:1px 6px;border-radius:999px;background:${c.liveReadyCount > 0 ? 'rgba(16,185,129,0.18);color:#34d399' : 'rgba(148,163,184,0.15);color:#94a3b8'};font-weight:800;flex-shrink:0;">
                      ${c.totalCompetitions}${c.liveReadyCount > 0 ? ` (${c.liveReadyCount} live)` : ''}
                    </span>
                  </button>
                `;
              }).join('')}
        </div>

        <!-- Competitions for Selected Country -->
        <div style="background:rgba(7,12,24,0.92);border:1px solid rgba(56,189,248,0.24);border-radius:10px;padding:12px;min-height:220px;max-height:320px;overflow-y:auto;">
          ${activeCountryObj ? `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <div style="font-size:0.84rem;font-weight:900;color:#ffffff;">
                ${escHtml(activeCountryObj.emoji)} ${escHtml(activeCountryObj.country)} — Competitions (${activeComps.length})
              </div>
              <span style="font-size:0.68rem;color:#7dd3fc;font-weight:700;">
                ${activeCountryObj.liveReadyCount} Live-Ready · Country-Scoped IDs
              </span>
            </div>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${activeComps.map(r => renderCompCardHtml(r, options.selectedKey, options.onSelectExpr)).join('')}
            </div>
          ` : `<div style="padding:20px;text-align:center;color:#94a3b8;font-size:0.78rem;">Select a country from the A-Z directory to view its competitions.</div>`}
        </div>
      </div>
    `;
  }

  function renderAllCompetitionsListInner(contextKey, options) {
    const ctx = getUiCtx(contextKey);
    const list = getAllCompetitions({
      search: ctx.allSearch,
      country: ctx.filterCountry === 'ALL' ? '' : ctx.filterCountry,
      competitionType: ctx.filterType,
      tier: ctx.filterTier,
      gender: ctx.filterGender,
      seasonStatus: ctx.filterSeasonStatus,
      coverage: ctx.filterCoverage
    });

    if (list.length === 0) {
      return `<div style="padding:18px;text-align:center;color:#94a3b8;font-size:0.78rem;">No competitions match the selected filters. Try resetting Country, Type, Tier, or Coverage.</div>`;
    }

    return `
      <div style="font-size:0.7rem;color:#94a3b8;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
        <span>Showing <strong style="color:#ffffff;">${list.length}</strong> unique competition(s) from unified registry</span>
        <span>🟢 Live Verified/Ready · 🟡 API-Sports Only · ⚪ Unmapped</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(255px,1fr));gap:7px;max-height:310px;overflow-y:auto;padding-right:4px;">
        ${list.slice(0, 180).map(r => renderCompCardHtml(r, options.selectedKey, options.onSelectExpr)).join('')}
      </div>
      ${list.length > 180 ? `<div style="margin-top:8px;font-size:0.68rem;color:#7dd3fc;text-align:center;">Refine search or filter by country to inspect all ${list.length} matching competitions.</div>` : ''}
    `;
  }

  function renderUniversalCompetitionSelectorHtml(options = {}) {
    ensureInitialized();
    const contextKey = options.contextKey === 'results' ? 'results' : 'fixtures';
    const ctx = getUiCtx(contextKey);
    ctx.lastOptions = { ...options, contextKey };

    const summary = getDashboardSummary();
    const selectedRec = options.selectedKey ? findCompetition(options.selectedKey) : null;
    const countriesAll = getCountryDirectory('');

    const activeBadge = selectedRec ? formatAvailabilityBadge(selectedRec) : null;

    let tabControlsHtml = '';
    let tabBodyHtml = '';

    if (ctx.activeTab === 'top-leagues') {
      tabControlsHtml = `
        <div style="margin-bottom:10px;">
          <input type="search" id="ucr-top-search-${contextKey}" value="${escHtml(ctx.topSearch)}"
            placeholder="Search all ${summary.totalTopLeaguesElite} Top Leagues — Elite (e.g. Serie A, Serie B, LaLiga, 2. Bundesliga, Saudi Pro League, CAF)..."
            oninput="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'topSearch', this.value)"
            style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(56,189,248,0.38);color:#ffffff;padding:8px 12px;border-radius:9px;font-size:0.78rem;">
        </div>
      `;
      tabBodyHtml = `<div id="ucr-list-${contextKey}" style="max-height:330px;overflow-y:auto;padding-right:4px;">${renderTopLeaguesListInner(contextKey, options)}</div>`;
    } else if (ctx.activeTab === 'country-directory') {
      tabControlsHtml = `
        <div style="margin-bottom:10px;">
          <input type="search" id="ucr-country-search-${contextKey}" value="${escHtml(ctx.countrySearch)}"
            placeholder="Search ${summary.totalCountryDirectoryCountries} countries A-Z or domestic competitions (Italy, Spain, Germany, England, Portugal, Brazil, Saudi Arabia)..."
            oninput="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'countrySearch', this.value)"
            style="width:100%;box-sizing:border-box;background:#0b1224;border:1px solid rgba(56,189,248,0.38);color:#ffffff;padding:8px 12px;border-radius:9px;font-size:0.78rem;">
        </div>
      `;
      tabBodyHtml = `<div id="ucr-list-${contextKey}">${renderCountryDirectoryListInner(contextKey, options)}</div>`;
    } else {
      tabControlsHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:7px;margin-bottom:10px;">
          <input type="search" id="ucr-all-search-${contextKey}" value="${escHtml(ctx.allSearch)}"
            placeholder="Search name, country, ID, slug..."
            oninput="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'allSearch', this.value)"
            style="grid-column:span 2;background:#0b1224;border:1px solid rgba(56,189,248,0.38);color:#ffffff;padding:7px 10px;border-radius:8px;font-size:0.76rem;">
          <select aria-label="Filter by Country" onchange="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'filterCountry', this.value)"
            style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
            <option value="ALL">🌐 All Countries (${countriesAll.length})</option>
            ${countriesAll.map(c => `<option value="${escHtml(c.country)}" ${ctx.filterCountry === c.country ? 'selected' : ''}>${escHtml(c.emoji)} ${escHtml(c.country)} (${c.totalCompetitions})</option>`).join('')}
          </select>
          <select aria-label="Filter by Type" onchange="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'filterType', this.value)"
            style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
            <option value="ALL" ${ctx.filterType === 'ALL' ? 'selected' : ''}>All Types</option>
            <option value="domestic_league" ${ctx.filterType === 'domestic_league' ? 'selected' : ''}>Domestic Leagues</option>
            <option value="domestic_cup" ${ctx.filterType === 'domestic_cup' ? 'selected' : ''}>Domestic Cups</option>
            <option value="international_club" ${ctx.filterType === 'international_club' ? 'selected' : ''}>International Club</option>
            <option value="international_national" ${ctx.filterType === 'international_national' ? 'selected' : ''}>National Teams</option>
          </select>
          <select aria-label="Filter by Tier" onchange="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'filterTier', this.value)"
            style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
            <option value="ALL" ${ctx.filterTier === 'ALL' ? 'selected' : ''}>All Tiers</option>
            <option value="ELITE" ${ctx.filterTier === 'ELITE' ? 'selected' : ''}>🏆 Top Leagues Elite</option>
            <option value="TIER_1" ${ctx.filterTier === 'TIER_1' ? 'selected' : ''}>1st Division</option>
            <option value="TIER_2" ${ctx.filterTier === 'TIER_2' ? 'selected' : ''}>2nd Division</option>
            <option value="TIER_3" ${ctx.filterTier === 'TIER_3' ? 'selected' : ''}>3rd Division</option>
            <option value="TIER_4_PLUS" ${ctx.filterTier === 'TIER_4_PLUS' ? 'selected' : ''}>4th+ / Lower</option>
            <option value="CUP" ${ctx.filterTier === 'CUP' ? 'selected' : ''}>Domestic Cups</option>
            <option value="CONTINENTAL" ${ctx.filterTier === 'CONTINENTAL' ? 'selected' : ''}>Continental</option>
          </select>
          <select aria-label="Filter by Gender" onchange="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'filterGender', this.value)"
            style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
            <option value="ALL" ${ctx.filterGender === 'ALL' ? 'selected' : ''}>All Genders</option>
            <option value="mens" ${ctx.filterGender === 'mens' ? 'selected' : ''}>Men's</option>
            <option value="womens" ${ctx.filterGender === 'womens' ? 'selected' : ''}>Women's</option>
          </select>
          <select aria-label="Filter by Coverage" onchange="window.UniversalCompetitionRegistry.uiSetFilter('${contextKey}', 'filterCoverage', this.value)"
            style="background:#0b1224;border:1px solid rgba(148,163,184,0.3);color:#e2e8f0;padding:7px 8px;border-radius:8px;font-size:0.73rem;font-weight:700;">
            <option value="ALL" ${ctx.filterCoverage === 'ALL' ? 'selected' : ''}>All Coverage (${summary.totalUniqueCompetitions})</option>
            <option value="LIVE_READY" ${ctx.filterCoverage === 'LIVE_READY' ? 'selected' : ''}>🟢 Live Provider Ready (${summary.totalLiveOperational})</option>
            <option value="MAPPED" ${ctx.filterCoverage === 'MAPPED' ? 'selected' : ''}>🟡 Provider Mapped (${summary.totalMappedProviderIds})</option>
          </select>
        </div>
      `;
      tabBodyHtml = `<div id="ucr-list-${contextKey}">${renderAllCompetitionsListInner(contextKey, options)}</div>`;
    }

    return `
      <div id="ucr-selector-host-${contextKey}" data-active-tab="${escHtml(ctx.activeTab)}" style="background:rgba(12,20,38,0.92);border:1px solid rgba(56,189,248,0.32);border-radius:14px;padding:15px;margin-bottom:16px;">
        <!-- Header & Active Selection Summary -->
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:0.84rem;font-weight:900;color:#38bdf8;text-transform:uppercase;letter-spacing:0.6px;">
              🌍 Universal Competition Selector (${summary.totalUniqueCompetitions} Competitions · ${summary.totalCountryDirectoryCountries} Countries)
            </div>
            <div style="font-size:0.71rem;color:#94a3b8;margin-top:2px;">
              Synchronised directly with 🏆 Top Leagues — Elite (${summary.totalTopLeaguesElite}), 🌐 Country Directory A-Z (${summary.totalCountryDirectoryEntries} entries), and Live Data Provider (${summary.totalLiveOperational} live-ready).
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${options.showAllCompetitionsReset ? `
              <button type="button" onclick="${escHtml(options.onClearAllExpr || '')}" class="btn ${!options.selectedKey ? 'btn-primary' : 'btn-secondary'}" style="font-size:0.72rem;padding:5px 11px;font-weight:800;">
                🌐 All Competitions (Daily Board)
              </button>
            ` : ''}
            ${selectedRec ? `
              <span style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:rgba(37,99,235,0.22);border:1px solid rgba(56,189,248,0.5);font-size:0.72rem;color:#ffffff;font-weight:800;">
                <span>${escHtml(selectedRec.countryEmoji)} ${escHtml(selectedRec.name)}</span>
                <span style="color:#7dd3fc;">(${escHtml(formatStructureLabel(selectedRec.structure))})</span>
                <span style="color:${activeBadge.color};">${activeBadge.dot} ${escHtml(activeBadge.text)}</span>
              </span>
            ` : ''}
          </div>
        </div>

        <!-- 3 Selection Method Tabs (Section 6) -->
        <div role="tablist" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.08);">
          <button type="button" role="tab" id="ucr-tab-top-${contextKey}" data-ucr-tab="top-leagues"
            onclick="window.UniversalCompetitionRegistry.uiSetTab('${contextKey}', 'top-leagues')"
            class="btn ${ctx.activeTab === 'top-leagues' ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.75rem;padding:7px 13px;border-radius:9px;font-weight:800;">
            🏆 Top Leagues — Elite (${summary.totalTopLeaguesElite})
          </button>
          <button type="button" role="tab" id="ucr-tab-country-${contextKey}" data-ucr-tab="country-directory"
            onclick="window.UniversalCompetitionRegistry.uiSetTab('${contextKey}', 'country-directory')"
            class="btn ${ctx.activeTab === 'country-directory' ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.75rem;padding:7px 13px;border-radius:9px;font-weight:800;">
            🌐 Country Directory A-Z (${summary.totalCountryDirectoryCountries} Countries)
          </button>
          <button type="button" role="tab" id="ucr-tab-all-${contextKey}" data-ucr-tab="all-competitions"
            onclick="window.UniversalCompetitionRegistry.uiSetTab('${contextKey}', 'all-competitions')"
            class="btn ${ctx.activeTab === 'all-competitions' ? 'btn-primary' : 'btn-secondary'}"
            style="font-size:0.75rem;padding:7px 13px;border-radius:9px;font-weight:800;">
            🔎 All Competitions (${summary.totalUniqueCompetitions})
          </button>
        </div>

        ${tabControlsHtml}
        ${tabBodyHtml}
      </div>
    `;
  }

  /**
   * Renders the Administrative Synchronisation Dashboard (Section 10)
   * with all 11 KPI metrics, manual "Sync Now" button & detailed diff report.
   */
  function renderAdminSyncDashboardHtml(options = {}) {
    ensureInitialized();
    const contextKey = options.contextKey === 'results' ? 'results' : 'fixtures';
    const ctx = getUiCtx(contextKey);
    const s = getDashboardSummary();
    const diff = s.diffReport || { addedCount: 0, updatedCount: 0, unchangedCount: 0, unavailableCount: 0, failedCount: 0 };
    const lastSyncFmt = s.lastSyncedAt ? s.lastSyncedAt.replace('T', ' ').slice(0, 19) + ' UTC' : 'Never';

    const kpis = [
      { label: 'Top Leagues — Elite', value: s.totalTopLeaguesElite, color: '#38bdf8' },
      { label: 'Country Directory', value: `${s.totalCountryDirectoryCountries} / ${s.totalCountryDirectoryEntries}`, color: '#60a5fa', sub: 'Countries / Entries' },
      { label: 'Unique Unified Registry', value: s.totalUniqueCompetitions, color: '#ffffff' },
      { label: 'Mapped Provider IDs', value: s.totalMappedProviderIds, color: '#34d399' },
      { label: 'Live Provider Operational', value: s.totalLiveOperational, color: '#10b981' },
      { label: 'Verified Fixtures', value: s.totalWithVerifiedFixtures, color: '#7dd3fc' },
      { label: 'Verified Results', value: s.totalWithVerifiedResults, color: '#a78bfa' },
      { label: 'Duplicates Consolidated', value: s.duplicatesConsolidated, color: '#fbbf24' },
      { label: 'Missing Official Logos', value: s.missingLogosCount, color: s.missingLogosCount > 0 ? '#f59e0b' : '#34d399' },
      { label: 'Incomplete Mappings', value: s.incompleteMappingsCount, color: s.incompleteMappingsCount > 0 ? '#94a3b8' : '#34d399' },
      { label: 'Sync Errors', value: s.syncErrors.length, color: s.syncErrors.length > 0 ? '#f87171' : '#34d399' }
    ];

    return `
      <div id="rc-admin-registry-sync-dashboard-${contextKey}" class="ucr-sync-dashboard" style="background:rgba(8,14,28,0.94);border:1px solid rgba(16,185,129,0.32);border-radius:14px;padding:14px 16px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="color:#34d399;font-size:0.82rem;text-transform:uppercase;letter-spacing:0.6px;">
              📊 Competition Registry Synchronisation Dashboard
            </strong>
            <span style="font-size:0.69rem;color:#94a3b8;background:rgba(255,255,255,0.05);padding:3px 9px;border-radius:999px;">
              Last Synced: <strong style="color:#e2e8f0;">${escHtml(lastSyncFmt)}</strong> (Pass #${s.syncCount})
            </span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" id="ucr-sync-now-btn-${contextKey}" ${ctx.syncing ? 'disabled' : ''}
              onclick="window.UniversalCompetitionRegistry.uiSyncNow('${contextKey}')"
              class="btn btn-primary" style="font-size:0.72rem;padding:5px 12px;font-weight:800;">
              ${ctx.syncing ? '⏳ Syncing...' : '🔄 Sync Now'}
            </button>
            <button type="button" onclick="window.UniversalCompetitionRegistry.uiToggleSyncDashboard('${contextKey}')"
              class="btn btn-secondary" style="font-size:0.71rem;padding:5px 10px;">
              ${ctx.syncDashboardExpanded ? 'Hide Details' : 'Show Details'}
            </button>
          </div>
        </div>

        ${ctx.syncDashboardExpanded ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin-top:12px;">
            ${kpis.map(k => `
              <div style="background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.16);border-radius:9px;padding:8px 10px;">
                <div style="font-size:1.05rem;font-weight:900;color:${k.color};line-height:1.15;">${escHtml(k.value)}</div>
                <div style="font-size:0.65rem;color:#94a3b8;font-weight:700;margin-top:2px;">${escHtml(k.label)}</div>
              </div>
            `).join('')}
          </div>

          <div style="margin-top:10px;padding-top:9px;border-top:1px solid rgba(255,255,255,0.07);display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;font-size:0.71rem;color:#cbd5e1;">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <strong style="color:#7dd3fc;">Sync Diff Report:</strong>
              <span style="padding:2px 8px;border-radius:999px;background:rgba(16,185,129,0.15);color:#34d399;font-weight:800;">+${diff.addedCount} Added</span>
              <span style="padding:2px 8px;border-radius:999px;background:rgba(56,189,248,0.15);color:#7dd3fc;font-weight:800;">↻ ${diff.updatedCount} Updated</span>
              <span style="padding:2px 8px;border-radius:999px;background:rgba(148,163,184,0.14);color:#cbd5e1;font-weight:800;">= ${diff.unchangedCount} Unchanged</span>
              <span style="padding:2px 8px;border-radius:999px;background:rgba(245,158,11,0.15);color:#fbbf24;font-weight:800;">📦 ${diff.unavailableCount} Historical/Unavailable</span>
              <span style="padding:2px 8px;border-radius:999px;background:${diff.failedCount > 0 ? 'rgba(239,68,68,0.18);color:#fca5a5' : 'rgba(16,185,129,0.12);color:#6ee7b7'};font-weight:800;">⚠ ${diff.failedCount} Failed</span>
            </div>
            <span style="font-size:0.67rem;color:#64748b;">Verified mappings preserved · Historical records retained</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  function refreshParentStudio() {
    if (root.FootballResultsCentreEngine && typeof root.FootballResultsCentreEngine.renderAdminStudioDom === 'function') {
      root.FootballResultsCentreEngine.renderAdminStudioDom();
    }
  }

  function uiSetTab(contextKey, tab) {
    const ctx = getUiCtx(contextKey);
    if (!['top-leagues', 'country-directory', 'all-competitions'].includes(tab)) return;
    ctx.activeTab = tab;
    const host = typeof document !== 'undefined' ? document.getElementById(`ucr-selector-host-${contextKey}`) : null;
    if (host && host.parentElement) {
      host.outerHTML = renderUniversalCompetitionSelectorHtml(ctx.lastOptions);
    } else {
      refreshParentStudio();
    }
  }

  function uiSetFilter(contextKey, field, value) {
    const ctx = getUiCtx(contextKey);
    if (!(field in ctx)) return;
    ctx[field] = String(value == null ? '' : value);
    // Update ONLY the list pane in-place so search inputs keep focus without jank!
    const listEl = typeof document !== 'undefined' ? document.getElementById(`ucr-list-${contextKey}`) : null;
    if (listEl) {
      if (ctx.activeTab === 'top-leagues') {
        listEl.innerHTML = renderTopLeaguesListInner(contextKey, ctx.lastOptions);
      } else if (ctx.activeTab === 'country-directory') {
        listEl.innerHTML = renderCountryDirectoryListInner(contextKey, ctx.lastOptions);
      } else {
        listEl.innerHTML = renderAllCompetitionsListInner(contextKey, ctx.lastOptions);
      }
    } else {
      refreshParentStudio();
    }
  }

  function uiSelectCountry(contextKey, countryName) {
    const ctx = getUiCtx(contextKey);
    ctx.selectedCountry = String(countryName || '');
    const listEl = typeof document !== 'undefined' ? document.getElementById(`ucr-list-${contextKey}`) : null;
    if (listEl) {
      listEl.innerHTML = renderCountryDirectoryListInner(contextKey, ctx.lastOptions);
    } else {
      refreshParentStudio();
    }
  }

  function uiToggleSyncDashboard(contextKey) {
    const ctx = getUiCtx(contextKey);
    ctx.syncDashboardExpanded = !ctx.syncDashboardExpanded;
    const el = typeof document !== 'undefined' ? document.getElementById(`rc-admin-registry-sync-dashboard-${contextKey}`) : null;
    if (el && el.parentElement) {
      el.outerHTML = renderAdminSyncDashboardHtml({ contextKey });
    } else {
      refreshParentStudio();
    }
  }

  async function uiSyncNow(contextKey) {
    const ctx = getUiCtx(contextKey);
    ctx.syncing = true;
    refreshParentStudio();
    try {
      await syncNow(true);
    } finally {
      ctx.syncing = false;
      refreshParentStudio();
    }
  }

  // Auto-initialize immediately from existing TOP_LEAGUES_DATA + COUNTRY_LEAGUES_DATA
  syncFromSources();

  const api = {
    CANONICAL_PROVIDER_MAPPINGS,
    syncFromSources,
    syncNow,
    recordLiveCoverageVerification,
    findCompetition,
    getAllCompetitions,
    getTopLeaguesElite,
    getCountryDirectory,
    getCompetitionsByCountry,
    getDashboardSummary,
    renderUniversalCompetitionSelectorHtml,
    renderAdminSyncDashboardHtml,
    uiSetTab,
    uiSetFilter,
    uiSelectCountry,
    uiToggleSyncDashboard,
    uiSyncNow,
    getUiState: (contextKey = 'fixtures') => ({ ...getUiCtx(contextKey) })
  };

  root.UniversalCompetitionRegistry = api;
  if (root.FootballResultsCentreEngine) {
    root.FootballResultsCentreEngine.registry = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
