/**
 * DeepPredictBet — Shared Central Markets Registry (Single Source of Truth)
 *
 * Unifies EVERY market dropdown across the entire DeepPredictBet platform:
 *  - Omni-Channel Social & Telegram Command Center ("Markets ▼" — 16 Categories / 78+ Markets)
 *  - Football Selections & Fixtures Media Studio (Markets Directory Filter + Per-Fixture Selector)
 *  - Top Tips Algorithmic Tracker (Target Market Filter)
 *  - Advanced Filters & Match Tip Selectors
 *  - Bet Generator / Active Betslip / Bet Doctor / AI Scout market-ID resolution
 *
 * Guarantees:
 *  1. Zero duplicated or reduced market lists — adding, renaming, or removing a market in
 *     CentralMarketsRegistry automatically propagates to every synchronised dropdown.
 *  2. Preserves ALL 16 canonical categories & ALL 78 existing Markets ▼ identifiers and aliases.
 *  3. Strictly fixture-specific odds resolution — NEVER fabricates odds and NEVER bleeds odds
 *     across fixtures or unrelated markets; clearly marks unavailable fixture markets.
 */

(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.CentralMarketsRegistry = api;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.CentralMarketsRegistry = api;
  }
  if (typeof window !== 'undefined') {
    window.CentralMarketsRegistry = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  // 16 Authoritative DeepPredictBet Market Categories (Exact Order matching Markets ▼)
  const MARKET_CATEGORIES = [
    { id: '1x2',          label: '1X2 Tips',                     icon: '⚽' },
    { id: 'doublechance', label: 'Double Chance',                icon: '🛡️' },
    { id: 'dnb',          label: 'Draw No Bet (DNB)',            icon: '⚖️' },
    { id: 'overunder',    label: 'Over/Under Goals',             icon: '🎯' },
    { id: 'overunder_ht', label: 'Over/Under HT',                icon: '⏱️' },
    { id: 'overunder_2h', label: 'Over/Under 2H',                icon: '⏱️' },
    { id: 'multigoals',   label: 'Multi-Goals & Ranges',         icon: '📊' },
    { id: 'exactgoals',   label: 'Exact Goals',                  icon: '🎯' },
    { id: 'btts',         label: 'Both Teams to Score (BTTS)',   icon: '🔄' },
    { id: 'combo',        label: 'Combos (1X2 + Goals / GG)',    icon: '⚡' },
    { id: 'htft',         label: 'HT / FT (Half Time/Full Time)',icon: '⏱️' },
    { id: 'halves',       label: 'Halves',                       icon: '🏃' },
    { id: 'teamspec',     label: 'Team Goals & Clean Sheet',     icon: '🥅' },
    { id: 'corners',      label: 'Corners Tips',                 icon: '📐' },
    { id: 'cards',        label: 'Cards & Bookings',             icon: '🟨' },
    { id: 'handicap',     label: 'Asian / Euro Handicap',        icon: '🏅' }
  ];

  // All 78 Authoritative Markets from the existing DeepPredictBet "Markets ▼" Catalogue
  // Plus canonical provider field mappings & aliases for zero-loss odds synchronisation
  const BASE_MARKETS = [
    // 1. 1X2 Tips (3)
    { id: 'win1',          category: '1x2',          categoryLabel: '1X2 Tips',                      icon: '⚽', tip: '1X2: Home Win (1)',           name: 'Home Win (1)',                  shortLabel: 'Home Win',   providerField: 'home',       aliases: ['1x2_home', 'home_win', '1'] },
    { id: 'draw',          category: '1x2',          categoryLabel: '1X2 Tips',                      icon: '⚽', tip: '1X2: Draw (X)',               name: 'Draw (X)',                      shortLabel: 'Draw',       providerField: 'draw',       aliases: ['1x2_draw', 'x'] },
    { id: 'win2',          category: '1x2',          categoryLabel: '1X2 Tips',                      icon: '⚽', tip: '1X2: Away Win (2)',           name: 'Away Win (2)',                  shortLabel: 'Away Win',   providerField: 'away',       aliases: ['1x2_away', 'away_win', '2'] },

    // 2. Double Chance (3)
    { id: 'dc1x',          category: 'doublechance', categoryLabel: 'Double Chance',                 icon: '🛡️', tip: 'Double Chance: 1X',           name: 'Double Chance 1X',              shortLabel: '1X',         providerField: 'dc1x',       aliases: ['dc_1x', 'double_chance_1x'] },
    { id: 'dc12',          category: 'doublechance', categoryLabel: 'Double Chance',                 icon: '🛡️', tip: 'Double Chance: 12',           name: 'Double Chance 12',              shortLabel: '12',         providerField: 'dc12',       aliases: ['dc_12', 'double_chance_12'] },
    { id: 'dcx2',          category: 'doublechance', categoryLabel: 'Double Chance',                 icon: '🛡️', tip: 'Double Chance: X2',           name: 'Double Chance X2',              shortLabel: 'X2',         providerField: 'dcx2',       aliases: ['dc_x2', 'double_chance_x2'] },

    // 3. Draw No Bet (DNB) (1 canonical + explicit Home/Away outcome aliases)
    { id: 'dnb',           category: 'dnb',          categoryLabel: 'Draw No Bet (DNB)',             icon: '⚖️', tip: 'Draw No Bet (DNB)',           name: 'Draw No Bet (DNB)',             shortLabel: 'DNB',        providerField: 'dnbHome',    aliases: ['dnb_home', 'dnb_away', 'draw_no_bet'] },

    // 4. Over/Under Goals (6)
    { id: 'uo05',          category: 'overunder',    categoryLabel: 'Over/Under Goals',              icon: '🎯', tip: 'Under/Over: 0.5',             name: 'Over 0.5 Goals',                shortLabel: 'Over 0.5',   providerField: 'over05',     aliases: ['uo05_over', 'over_05'] },
    { id: 'uo15',          category: 'overunder',    categoryLabel: 'Over/Under Goals',              icon: '🎯', tip: 'Under/Over: 1.5',             name: 'Over 1.5 Goals',                shortLabel: 'Over 1.5',   providerField: 'over15',     aliases: ['uo15_over', 'uo15_under', 'over_15'] },
    { id: 'uo25',          category: 'overunder',    categoryLabel: 'Over/Under Goals',              icon: '🎯', tip: 'Under/Over: 2.5',             name: 'Over 2.5 Goals',                shortLabel: 'Over 2.5',   providerField: 'over25',     aliases: ['uo25_over', 'uo25_under', 'over_25'] },
    { id: 'uo35',          category: 'overunder',    categoryLabel: 'Over/Under Goals',              icon: '🎯', tip: 'Under/Over: 3.5',             name: 'Under/Over 3.5 Goals',          shortLabel: 'Over 3.5',   providerField: 'over35',     aliases: ['uo35_over', 'uo35_under', 'over_35'] },
    { id: 'uo45',          category: 'overunder',    categoryLabel: 'Over/Under Goals',              icon: '🎯', tip: 'Under/Over: 4.5',             name: 'Under/Over 4.5 Goals',          shortLabel: 'Over 4.5',   providerField: 'over45',     aliases: ['uo45_over', 'uo45_under'] },
    { id: 'uo55',          category: 'overunder',    categoryLabel: 'Over/Under Goals',              icon: '🎯', tip: 'Under/Over: 5.5',             name: 'Under/Over 5.5 Goals',          shortLabel: 'Over 5.5',   providerField: 'over55',     aliases: ['uo55_over', 'uo55_under'] },

    // 5. Over/Under HT (3)
    { id: 'uoht05',        category: 'overunder_ht', categoryLabel: 'Over/Under HT',                 icon: '⏱️', tip: 'Under/Over HT: 0.5',          name: 'HT Over 0.5 Goals',             shortLabel: '1H O0.5',    providerField: 'htOver05',   aliases: ['ht_o05'] },
    { id: 'uoht15',        category: 'overunder_ht', categoryLabel: 'Over/Under HT',                 icon: '⏱️', tip: 'Under/Over HT: 1.5',          name: 'HT Over 1.5 Goals',             shortLabel: '1H O1.5',    providerField: 'htOver15',   aliases: ['ht_o15'] },
    { id: 'uoht25',        category: 'overunder_ht', categoryLabel: 'Over/Under HT',                 icon: '⏱️', tip: 'Under/Over HT: 2.5',          name: 'HT Over 2.5 Goals',             shortLabel: '1H O2.5',    providerField: 'htOver25',   aliases: ['ht_o25'] },

    // 6. Over/Under 2H (3)
    { id: 'uo2h05',        category: 'overunder_2h', categoryLabel: 'Over/Under 2H',                 icon: '⏱️', tip: 'Under/Over 2nd Half: 0.5',    name: '2H Over 0.5 Goals',             shortLabel: '2H O0.5',    providerField: 'h2Over05',   aliases: [] },
    { id: 'uo2h15',        category: 'overunder_2h', categoryLabel: 'Over/Under 2H',                 icon: '⏱️', tip: 'Under/Over 2nd Half: 1.5',    name: '2H Over 1.5 Goals',             shortLabel: '2H O1.5',    providerField: 'h2Over15',   aliases: [] },
    { id: 'uo2h25',        category: 'overunder_2h', categoryLabel: 'Over/Under 2H',                 icon: '⏱️', tip: 'Under/Over 2nd Half: 2.5',    name: '2H Over 2.5 Goals',             shortLabel: '2H O2.5',    providerField: 'h2Over25',   aliases: [] },

    // 7. Multi-Goals & Ranges (7)
    { id: 'mg12',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 1-2 Goals',      name: 'Multi-Goals 1-2',               shortLabel: 'MG 1-2',     providerField: 'mg12',       aliases: [] },
    { id: 'mg13',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 1-3 Goals',      name: 'Multi-Goals 1-3',               shortLabel: 'MG 1-3',     providerField: 'mg13',       aliases: [] },
    { id: 'mg23',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 2-3 Goals',      name: 'Multi-Goals 2-3',               shortLabel: 'MG 2-3',     providerField: 'mg23',       aliases: [] },
    { id: 'mg24',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 2-4 Goals',      name: 'Multi-Goals 2-4',               shortLabel: 'MG 2-4',     providerField: 'mg24',       aliases: [] },
    { id: 'mg25',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 2-5 Goals',      name: 'Multi-Goals 2-5',               shortLabel: 'MG 2-5',     providerField: 'mg25',       aliases: [] },
    { id: 'mg35',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 3-5 Goals',      name: 'Multi-Goals 3-5',               shortLabel: 'MG 3-5',     providerField: 'mg35',       aliases: [] },
    { id: 'mg46',          category: 'multigoals',   categoryLabel: 'Multi-Goals & Ranges',          icon: '📊', tip: 'Multi-Goals: 4-6 Goals',      name: 'Multi-Goals 4-6',               shortLabel: 'MG 4-6',     providerField: 'mg46',       aliases: [] },

    // 8. Exact Goals (5)
    { id: 'eg0',           category: 'exactgoals',   categoryLabel: 'Exact Goals',                   icon: '🎯', tip: 'Exact Goals: 0 Goals',        name: 'Exact Goals: 0',                shortLabel: 'Exact 0',    providerField: 'eg0',        aliases: [] },
    { id: 'eg1',           category: 'exactgoals',   categoryLabel: 'Exact Goals',                   icon: '🎯', tip: 'Exact Goals: 1 Goal',         name: 'Exact Goals: 1',                shortLabel: 'Exact 1',    providerField: 'eg1',        aliases: [] },
    { id: 'eg2',           category: 'exactgoals',   categoryLabel: 'Exact Goals',                   icon: '🎯', tip: 'Exact Goals: 2 Goals',        name: 'Exact Goals: 2',                shortLabel: 'Exact 2',    providerField: 'eg2',        aliases: [] },
    { id: 'eg3',           category: 'exactgoals',   categoryLabel: 'Exact Goals',                   icon: '🎯', tip: 'Exact Goals: 3 Goals',        name: 'Exact Goals: 3',                shortLabel: 'Exact 3',    providerField: 'eg3',        aliases: [] },
    { id: 'eg4',           category: 'exactgoals',   categoryLabel: 'Exact Goals',                   icon: '🎯', tip: 'Exact Goals: 4+ Goals',       name: 'Exact Goals: 4+',               shortLabel: 'Exact 4+',   providerField: 'eg4',        aliases: [] },

    // 9. Both Teams to Score (BTTS) (5)
    { id: 'btts',          category: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    icon: '🔄', tip: 'BTTS / GG (Both Score)',      name: 'BTTS (Both Teams To Score)',    shortLabel: 'BTTS Yes',   providerField: 'bttsYes',    aliases: ['btts_yes', 'gg'] },
    { id: 'bttsno',        category: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    icon: '🔄', tip: 'BTTS No / NG',                name: 'BTTS No (Clean Sheet One Side)',shortLabel: 'BTTS No',    providerField: 'bttsNo',     aliases: ['btts_no', 'ng'] },
    { id: 'bttsht',        category: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    icon: '🔄', tip: 'BTTS - Half Time',            name: 'BTTS 1st Half',                 shortLabel: 'BTTS HT',    providerField: 'bttsHt',     aliases: [] },
    { id: 'btts2h',        category: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    icon: '🔄', tip: 'BTTS - 2nd Half',             name: 'BTTS 2nd Half',                 shortLabel: 'BTTS 2H',    providerField: 'btts2h',     aliases: [] },
    { id: 'bttsboth',      category: 'btts',         categoryLabel: 'Both Teams to Score (BTTS)',    icon: '🔄', tip: 'BTTS Both Halves',            name: 'BTTS Both Halves',              shortLabel: 'BTTS Both',  providerField: 'bttsBoth',   aliases: ['btts_both'] },

    // 10. Combos (1X2 + Goals / GG) (5)
    { id: 'combo_1x2_o25', category: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     icon: '⚡', tip: '1X2 + Over 2.5 Combo',        name: '1X2 + Over 2.5 Combo',          shortLabel: '1X2 + O2.5', providerField: 'combo1x2O25',aliases: ['combo_1x2_uo'] },
    { id: 'combo_1x2_u25', category: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     icon: '⚡', tip: '1X2 + Under 2.5 Combo',       name: '1X2 + Under 2.5 Combo',         shortLabel: '1X2 + U2.5', providerField: 'combo1x2U25',aliases: ['combo_1x2_under'] },
    { id: 'combo_1x2_gg',  category: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     icon: '⚡', tip: '1X2 + GG Combo',              name: '1X2 + GG Combo',                shortLabel: '1X2 + GG',   providerField: 'combo1x2Gg', aliases: [] },
    { id: 'combo_dc_o25',  category: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     icon: '⚡', tip: 'Double Chance + Over 2.5',    name: 'Double Chance + Over 2.5',      shortLabel: 'DC + O2.5',  providerField: 'comboDcO25', aliases: ['combo_dc_uo'] },
    { id: 'combo_dc_gg',   category: 'combo',        categoryLabel: 'Combos (1X2 + Goals / GG)',     icon: '⚡', tip: 'Double Chance + GG',          name: 'Double Chance + GG',            shortLabel: 'DC + GG',    providerField: 'comboDcGg',  aliases: [] },

    // 11. HT / FT (Half Time/Full Time) (9)
    { id: 'htft_11',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: 1/1 (Home/Home)',      name: 'HT/FT 1/1',                     shortLabel: 'HT/FT 1/1',  providerField: 'htft11',     aliases: [] },
    { id: 'htft_x1',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: X/1 (Draw/Home)',      name: 'HT/FT X/1',                     shortLabel: 'HT/FT X/1',  providerField: 'htftX1',     aliases: [] },
    { id: 'htft_21',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: 2/1 (Away/Home)',      name: 'HT/FT 2/1',                     shortLabel: 'HT/FT 2/1',  providerField: 'htft21',     aliases: [] },
    { id: 'htft_1x',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: 1/X (Home/Draw)',      name: 'HT/FT 1/X',                     shortLabel: 'HT/FT 1/X',  providerField: 'htft1x',     aliases: [] },
    { id: 'htft_xx',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: X/X (Draw/Draw)',      name: 'HT/FT X/X',                     shortLabel: 'HT/FT X/X',  providerField: 'htftXx',     aliases: [] },
    { id: 'htft_2x',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: 2/X (Away/Draw)',      name: 'HT/FT 2/X',                     shortLabel: 'HT/FT 2/X',  providerField: 'htft2x',     aliases: [] },
    { id: 'htft_12',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: 1/2 (Home/Away)',      name: 'HT/FT 1/2',                     shortLabel: 'HT/FT 1/2',  providerField: 'htft12',     aliases: [] },
    { id: 'htft_x2',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: X/2 (Draw/Away)',      name: 'HT/FT X/2',                     shortLabel: 'HT/FT X/2',  providerField: 'htftX2',     aliases: [] },
    { id: 'htft_22',       category: 'htft',         categoryLabel: 'HT / FT (Half Time/Full Time)', icon: '⏱️', tip: 'HT/FT: 2/2 (Away/Away)',      name: 'HT/FT 2/2',                     shortLabel: 'HT/FT 2/2',  providerField: 'htft22',     aliases: [] },

    // 12. Halves (2)
    { id: 'weitherh',      category: 'halves',       categoryLabel: 'Halves',                        icon: '🏃', tip: 'Win Either Half',             name: 'Win Either Half',               shortLabel: 'Win 1H/2H',  providerField: 'winEither',  aliases: ['wineither'] },
    { id: 'wbothh',        category: 'halves',       categoryLabel: 'Halves',                        icon: '🏃', tip: 'Win Both Halves',             name: 'Win Both Halves',               shortLabel: 'Win Both H', providerField: 'winBoth',    aliases: ['winboth'] },

    // 13. Team Goals & Clean Sheet (9)
    { id: 'ho05',          category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🥅', tip: 'Home Over 0.5 Goals',         name: 'Home Over 0.5 Goals',           shortLabel: 'Home O0.5',  providerField: 'homeOver05', aliases: ['huo05'] },
    { id: 'ho15',          category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🥅', tip: 'Home Over 1.5 Goals',         name: 'Home Over 1.5 Goals',           shortLabel: 'Home O1.5',  providerField: 'homeOver15', aliases: ['huo15'] },
    { id: 'ao05',          category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🥅', tip: 'Away Over 0.5 Goals',         name: 'Away Over 0.5 Goals',           shortLabel: 'Away O0.5',  providerField: 'awayOver05', aliases: ['auo05'] },
    { id: 'ao15',          category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🥅', tip: 'Away Over 1.5 Goals',         name: 'Away Over 1.5 Goals',           shortLabel: 'Away O1.5',  providerField: 'awayOver15', aliases: ['auo15'] },
    { id: 'hcs',           category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🛡️', tip: 'Home Clean Sheet',            name: 'Home Clean Sheet',              shortLabel: 'Home CS',    providerField: 'homeCs',     aliases: [] },
    { id: 'acs',           category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🛡️', tip: 'Away Clean Sheet',            name: 'Away Clean Sheet',              shortLabel: 'Away CS',    providerField: 'awayCs',     aliases: [] },
    { id: 'hwn',           category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🏅', tip: 'Home Win to Nil',             name: 'Home Win to Nil',               shortLabel: 'Home W2N',   providerField: 'homeW2n',    aliases: ['hw2n'] },
    { id: 'awn',           category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '🏅', tip: 'Away Win to Nil',             name: 'Away Win to Nil',               shortLabel: 'Away W2N',   providerField: 'awayW2n',    aliases: ['aw2n'] },
    { id: 'fts',           category: 'teamspec',     categoryLabel: 'Team Goals & Clean Sheet',      icon: '⚽', tip: 'First Team to Score',         name: 'First Team to Score',           shortLabel: '1st Goal',   providerField: 'firstGoal',  aliases: ['first_goal'] },

    // 14. Corners Tips (9)
    { id: 'c65',           category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 6.5',          name: 'Total Corners Over 6.5',        shortLabel: 'Corners 6.5',providerField: 'corners65',  aliases: [] },
    { id: 'c75',           category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 7.5',          name: 'Total Corners Over 7.5',        shortLabel: 'Corners 7.5',providerField: 'corners75',  aliases: [] },
    { id: 'c85',           category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 8.5',          name: 'Total Corners Over 8.5',        shortLabel: 'Corners 8.5',providerField: 'corners85',  aliases: [] },
    { id: 'c95',           category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 9.5',          name: 'Total Corners Over 9.5',        shortLabel: 'Corners 9.5',providerField: 'corners95',  aliases: [] },
    { id: 'c105',          category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 10.5',         name: 'Total Corners Over 10.5',       shortLabel: 'Corners 10.5',providerField: 'corners105',aliases: [] },
    { id: 'c115',          category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 11.5',         name: 'Total Corners Over 11.5',       shortLabel: 'Corners 11.5',providerField: 'corners115',aliases: [] },
    { id: 'c125',          category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Total Corners: 12.5',         name: 'Total Corners Over 12.5',       shortLabel: 'Corners 12.5',providerField: 'corners125',aliases: [] },
    { id: 'cht45',         category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: '1st Half Corners: 4.5',       name: '1st Half Corners Over 4.5',     shortLabel: '1H Corn 4.5',providerField: 'cornersHt45',aliases: ['c45ht'] },
    { id: 'cmost',         category: 'corners',      categoryLabel: 'Corners Tips',                  icon: '📐', tip: 'Most Corners 1X2',            name: 'Most Corners 1X2',              shortLabel: 'Most Corners',providerField: 'mostCorners',aliases: ['c1x2'] },

    // 15. Cards & Bookings (5)
    { id: 'cards35',       category: 'cards',        categoryLabel: 'Cards & Bookings',              icon: '🟨', tip: 'Total Cards: Over 3.5',       name: 'Total Cards Over 3.5',          shortLabel: 'Cards 3.5',  providerField: 'cards35',    aliases: [] },
    { id: 'cards45',       category: 'cards',        categoryLabel: 'Cards & Bookings',              icon: '🟨', tip: 'Total Cards: Over 4.5',       name: 'Total Cards Over 4.5',          shortLabel: 'Cards 4.5',  providerField: 'cards45',    aliases: [] },
    { id: 'cards55',       category: 'cards',        categoryLabel: 'Cards & Bookings',              icon: '🟨', tip: 'Total Cards: Over 5.5',       name: 'Total Cards Over 5.5',          shortLabel: 'Cards 5.5',  providerField: 'cards55',    aliases: [] },
    { id: 'redcard',       category: 'cards',        categoryLabel: 'Cards & Bookings',              icon: '🟥', tip: 'Red Card (Yes/No)',           name: 'Red Card (Yes/No)',             shortLabel: 'Red Card',   providerField: 'redCard',    aliases: [] },
    { id: 'penalty',       category: 'cards',        categoryLabel: 'Cards & Bookings',              icon: '🥅', tip: 'Penalty Awarded',             name: 'Penalty Awarded (Yes/No)',      shortLabel: 'Penalty',    providerField: 'penalty',    aliases: [] },

    // 16. Asian / Euro Handicap (3)
    { id: 'eh1',           category: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         icon: '🏅', tip: 'European Handicap (-1)',      name: 'European Handicap (-1)',        shortLabel: 'EH -1',      providerField: 'ehHome',     aliases: ['eh_home'] },
    { id: 'ah05',          category: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         icon: '🏅', tip: 'Asian Handicap (-0.5 / +0.5)',name: 'Asian Handicap (-0.5 / +0.5)',  shortLabel: 'AH ±0.5',    providerField: 'ahHome',     aliases: ['ah_home', 'ah_away'] },
    { id: 'ah15',          category: 'handicap',     categoryLabel: 'Asian / Euro Handicap',         icon: '🏅', tip: 'Asian Handicap (-1.5 / +1.5)',name: 'Asian Handicap (-1.5 / +1.5)',  shortLabel: 'AH ±1.5',    providerField: 'ah15',       aliases: [] }
  ];

  // Runtime mutable registry layer (supports dynamic additions, renames, removals)
  const registeredExtraMarkets = [];
  const marketOverrides = new Map();
  const removedMarketIds = new Set();
  const listeners = new Set();

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function validOdds(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 1.0 && n <= 200 ? Number(n.toFixed(2)) : null;
  }

  function notifyListeners(eventType, detail) {
    for (const fn of listeners) {
      try { fn(eventType, detail); } catch (e) {}
    }
    const CEvent = (typeof window !== 'undefined' && typeof window.CustomEvent === 'function')
      ? window.CustomEvent
      : (typeof CustomEvent === 'function' ? CustomEvent : null);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && CEvent) {
      try {
        window.dispatchEvent(new CEvent('deeppredict:markets-updated', { detail: { eventType, ...detail } }));
      } catch (e) {}
    }
  }

  function normalizeMarketRecord(m) {
    const id = String(m.id || m.key || '').trim();
    const catId = String(m.category || 'specials').trim();
    const catMeta = MARKET_CATEGORIES.find(c => c.id === catId);
    const tip = String(m.tip || m.name || m.label || id).trim();
    const name = String(m.name || m.label || m.tip || id).trim();
    return {
      id,
      key: id,
      category: catId,
      categoryLabel: m.categoryLabel || (catMeta ? catMeta.label : 'Additional Markets'),
      icon: m.icon || (catMeta ? catMeta.icon : '🎯'),
      tip,
      name,
      label: name,
      shortLabel: m.shortLabel || name,
      shortCode: m.shortCode || id.toUpperCase(),
      providerField: m.providerField || null,
      aliases: Array.isArray(m.aliases) ? m.aliases.slice() : []
    };
  }

  /**
   * Returns the complete, live authoritative Markets catalogue (Base 78 + Dynamic Runtime Markets),
   * reflecting any dynamic additions, updates, or removals immediately.
   */
  function getAllMarkets() {
    const seen = new Set();
    const out = [];

    const appendRecord = (raw) => {
      if (!raw) return;
      const id = String(raw.id || raw.key || '').trim();
      if (!id || removedMarketIds.has(id) || seen.has(id)) return;
      const override = marketOverrides.get(id);
      const merged = override ? { ...raw, ...override, id } : raw;
      seen.add(id);
      out.push(normalizeMarketRecord(merged));
    };

    BASE_MARKETS.forEach(appendRecord);
    registeredExtraMarkets.forEach(appendRecord);

    // Also include legacy window.DYNAMIC_CUSTOM_MARKETS seamlessly
    const winDyn = (typeof window !== 'undefined' && Array.isArray(window.DYNAMIC_CUSTOM_MARKETS))
      ? window.DYNAMIC_CUSTOM_MARKETS
      : ((typeof globalThis !== 'undefined' && Array.isArray(globalThis.DYNAMIC_CUSTOM_MARKETS)) ? globalThis.DYNAMIC_CUSTOM_MARKETS : []);
    winDyn.forEach(appendRecord);

    return out;
  }

  function getCategories() {
    const markets = getAllMarkets();
    const groups = [];
    const byCat = new Map();

    // Seed official categories in authoritative order
    for (const c of MARKET_CATEGORIES) {
      const entry = { id: c.id, label: c.label, icon: c.icon, markets: [] };
      byCat.set(c.id, entry);
      groups.push(entry);
    }

    for (const m of markets) {
      if (!byCat.has(m.category)) {
        const dynCat = { id: m.category, label: m.categoryLabel || m.category, icon: m.icon || '🎯', markets: [] };
        byCat.set(m.category, dynCat);
        groups.push(dynCat);
      }
      byCat.get(m.category).markets.push(m);
    }

    return groups.filter(g => g.markets.length > 0);
  }

  function resolveMarketById(idOrAlias) {
    const q = String(idOrAlias || '').trim();
    if (!q) return null;
    const ql = q.toLowerCase();
    const all = getAllMarkets();
    return all.find(m => m.id.toLowerCase() === ql)
      || all.find(m => m.aliases.some(a => String(a).toLowerCase() === ql))
      || all.find(m => m.tip.toLowerCase() === ql || m.name.toLowerCase() === ql)
      || null;
  }

  // Explicit sub-outcome provider field & label mappings (prevents cross-outcome odds bleed)
  const SUB_OUTCOME_META = {
    dnb_home:   { providerField: 'dnbHome', label: 'Draw No Bet: Home (DNB 1)', shortLabel: 'DNB 1' },
    dnb_away:   { providerField: 'dnbAway', label: 'Draw No Bet: Away (DNB 2)', shortLabel: 'DNB 2' },
    uo05_over:  { providerField: 'over05',  label: 'Over 0.5 Goals',            shortLabel: 'Over 0.5' },
    uo15_over:  { providerField: 'over15',  label: 'Over 1.5 Goals',            shortLabel: 'Over 1.5' },
    uo15_under: { providerField: 'under15', label: 'Under 1.5 Goals',           shortLabel: 'Under 1.5' },
    uo25_over:  { providerField: 'over25',  label: 'Over 2.5 Goals',            shortLabel: 'Over 2.5' },
    uo25_under: { providerField: 'under25', label: 'Under 2.5 Goals',           shortLabel: 'Under 2.5' },
    uo35_over:  { providerField: 'over35',  label: 'Over 3.5 Goals',            shortLabel: 'Over 3.5' },
    uo35_under: { providerField: 'under35', label: 'Under 3.5 Goals',           shortLabel: 'Under 3.5' },
    btts_yes:   { providerField: 'bttsYes', label: 'BTTS: Yes (GG)',            shortLabel: 'BTTS Yes' },
    btts_no:    { providerField: 'bttsNo',  label: 'BTTS: No (NG)',             shortLabel: 'BTTS No' },
    ah_home:    { providerField: 'ahHome',  label: 'Asian Handicap Home',       shortLabel: 'AH Home' },
    ah_away:    { providerField: 'ahAway',  label: 'Asian Handicap Away',       shortLabel: 'AH Away' }
  };

  /**
   * Resolves fixture-specific availability and verified bookmaker odds for ANY market
   * in the central catalogue without EVER inventing or transferring odds across fixtures
   * or bleeding opposite sub-outcomes (e.g. Over 2.5 vs Under 2.5, DNB Home vs DNB Away).
   */
  function resolveFixtureMarketState(marketIdOrObj, fixture) {
    const market = typeof marketIdOrObj === 'string'
      ? resolveMarketById(marketIdOrObj)
      : (marketIdOrObj && marketIdOrObj.id ? normalizeMarketRecord(marketIdOrObj) : null);
    if (!market) return null;

    const fxAvail = Array.isArray(fixture && fixture.availableMarkets) ? fixture.availableMarkets : [];
    const rawId = typeof marketIdOrObj === 'string' ? marketIdOrObj.trim() : market.id;
    const rawLower = rawId.toLowerCase();
    const canonLower = market.id.toLowerCase();
    const subMeta = SUB_OUTCOME_META[rawLower] || null;
    const isExplicitSubOutcome = Boolean(subMeta && rawLower !== canonLower);

    const sameFixtureGuard = (am) => {
      if (!am) return false;
      if (am.fixtureId && fixture && fixture.fixtureId && am.fixtureId !== fixture.fixtureId) return false;
      return true;
    };

    // 1. Exact ID match first (guarantees dnb_away never matches dnb_home, uo25_under never matches uo25_over)
    let matched = fxAvail.find(am => sameFixtureGuard(am) && String(am.marketId || am.id || '').toLowerCase() === rawLower);

    // 2. If user asked for canonical base ID (e.g. 'uo25', 'dnb', 'btts'), check canonical ID or primary aliases
    if (!matched && !isExplicitSubOutcome) {
      matched = fxAvail.find(am => sameFixtureGuard(am) && String(am.marketId || am.id || '').toLowerCase() === canonLower);
      if (!matched && market.aliases.length > 0) {
        for (const alias of market.aliases) {
          const al = String(alias).toLowerCase();
          const hit = fxAvail.find(am => sameFixtureGuard(am) && String(am.marketId || am.id || '').toLowerCase() === al);
          if (hit) {
            matched = hit;
            break;
          }
        }
      }
    }

    // 3. Fallback to direct provider field on fixture.odds (ONLY on this exact fixture!)
    let directOdds = null;
    if (!matched && fixture && fixture.odds && typeof fixture.odds === 'object') {
      const targetField = isExplicitSubOutcome ? subMeta.providerField : market.providerField;
      if (targetField) {
        directOdds = validOdds(fixture.odds[targetField]);
      }
    }

    const resolvedOdds = matched ? validOdds(matched.odds) : directOdds;
    const available = Boolean(resolvedOdds);

    return {
      marketId: matched ? (matched.marketId || rawId) : (isExplicitSubOutcome ? rawId : market.id),
      canonicalId: market.id,
      category: market.category,
      categoryLabel: market.categoryLabel,
      icon: market.icon,
      tip: isExplicitSubOutcome ? subMeta.label : market.tip,
      label: (matched && matched.label) || (isExplicitSubOutcome ? subMeta.label : market.tip),
      name: isExplicitSubOutcome ? subMeta.label : market.name,
      shortLabel: (matched && matched.shortLabel) || (isExplicitSubOutcome ? subMeta.shortLabel : market.shortLabel),
      available,
      odds: available ? resolvedOdds : null,
      oddsOrigin: matched ? (matched.oddsOrigin || 'PROVIDER_DIRECT') : (available ? 'PROVIDER_DIRECT' : 'UNAVAILABLE'),
      oddsProvider: available ? ((matched && matched.oddsProvider) || (fixture && fixture.oddsProvider) || null) : null,
      oddsTimestamp: available ? ((matched && matched.oddsTimestamp) || (fixture && fixture.oddsTimestamp) || null) : null,
      fixtureId: fixture ? (fixture.fixtureId || null) : null,
      reason: available ? null : 'Market odds unavailable for this fixture'
    };
  }

  /**
   * Builds categorised <optgroup> HTML options from the single Central Markets Registry.
   * Shared by:
   *  - Telegram / Social Command Center "Markets ▼" dropdown
   *  - Media Studio Markets Directory Filter dropdown
   *  - Media Studio Per-Fixture Market Selector dropdown (with live fixture odds vs Unavailable label!)
   *  - Top Tips Tracker Target Market dropdown
   *  - Match Tip Modal dropdown
   */
  function buildGroupedSelectOptionsHtml(options = {}) {
    const {
      selectedId = 'all',
      includeAllOption = false,
      allValue = 'all',
      allLabel = null,
      includeCategoryFilters = false,
      fixture = null,
      searchQuery = '',
      valueMode = 'id' // 'id' | 'name'
    } = options;

    const groups = getCategories();
    const totalCount = groups.reduce((acc, g) => acc + g.markets.length, 0);
    const q = String(searchQuery || '').trim().toLowerCase();
    const resolvedSelected = selectedId && selectedId !== allValue ? resolveMarketById(selectedId) : null;
    const selectedCanonicalId = resolvedSelected ? resolvedSelected.id : String(selectedId || '');

    let html = '';

    if (includeAllOption) {
      const label = allLabel || `⭐ All Markets (${groups.length} Categories / ${totalCount} Options)`;
      html += `<option value="${escHtml(allValue)}" ${selectedId === allValue ? 'selected' : ''}>${escHtml(label)}</option>`;
    }

    if (includeCategoryFilters && !q) {
      html += `<optgroup label="── Main Market Categories (${groups.length}) ──">`;
      for (const g of groups) {
        html += `<option value="${escHtml(g.id)}" ${selectedId === g.id ? 'selected' : ''}>${g.icon} ${escHtml(g.label)} (${g.markets.length})</option>`;
      }
      html += `</optgroup>`;
    }

    // If fixture is supplied, also add a quick top group of markets WITH verified live odds on this fixture,
    // followed by EVERY SINGLE market in all 16 categories!
    const fxAvailList = fixture ? (Array.isArray(fixture.availableMarkets) ? fixture.availableMarkets : []) : [];

    for (const g of groups) {
      const matching = q
        ? g.markets.filter(m =>
            m.tip.toLowerCase().includes(q)
            || m.name.toLowerCase().includes(q)
            || m.categoryLabel.toLowerCase().includes(q)
            || m.id.toLowerCase().includes(q)
          )
        : g.markets;

      if (matching.length === 0) continue;

      html += `<optgroup label="${escHtml(`${g.icon} ${g.label} (${matching.length})`)}">`;
      for (const m of matching) {
        const optVal = valueMode === 'name' ? m.name : m.id;
        let isSelected = (String(selectedId || '').toLowerCase() === optVal.toLowerCase())
          || (selectedCanonicalId && selectedCanonicalId.toLowerCase() === m.id.toLowerCase());

        if (fixture) {
          const selLower = String(selectedId || '').toLowerCase();
          const dnbH = m.id === 'dnb' ? fxAvailList.find(a => a && a.marketId === 'dnb_home') : null;
          const dnbA = m.id === 'dnb' ? fxAvailList.find(a => a && a.marketId === 'dnb_away') : null;
          const u25 = m.id === 'uo25' ? fxAvailList.find(a => a && a.marketId === 'uo25_under') : null;
          const matchedExplicitChild = (dnbH && selLower === 'dnb_home')
            || (dnbA && selLower === 'dnb_away')
            || (u25 && selLower === 'uo25_under');
          const parentSelected = !matchedExplicitChild && isSelected;

          const st = resolveFixtureMarketState(m, fixture);
          const oddsTag = st && st.available
            ? ` (@ ${Number(st.odds).toFixed(2)})`
            : ' — [Odds Unavailable]';
          const availDot = st && st.available ? '🟢 ' : '⚪ ';
          html += `<option value="${escHtml(m.id)}" data-market-id="${escHtml(m.id)}" data-available="${st && st.available ? 'true' : 'false'}" ${parentSelected ? 'selected' : ''}>${availDot}${escHtml(m.tip)}${escHtml(oddsTag)}</option>`;

          // Expose explicit outcome sub-options when provider supplies distinct outcomes (e.g. DNB Home/Away, Under 2.5)
          if (dnbH) {
            const selH = selLower === 'dnb_home';
            html += `<option value="dnb_home" data-market-id="dnb_home" data-available="true" ${selH ? 'selected' : ''}>🟢 Draw No Bet: Home (DNB 1) (@ ${Number(dnbH.odds).toFixed(2)})</option>`;
          }
          if (dnbA) {
            const selA = selLower === 'dnb_away';
            html += `<option value="dnb_away" data-market-id="dnb_away" data-available="true" ${selA ? 'selected' : ''}>🟢 Draw No Bet: Away (DNB 2) (@ ${Number(dnbA.odds).toFixed(2)})</option>`;
          }
          if (u25) {
            const selU = selLower === 'uo25_under';
            html += `<option value="uo25_under" data-market-id="uo25_under" data-available="true" ${selU ? 'selected' : ''}>🟢 Under 2.5 Goals (@ ${Number(u25.odds).toFixed(2)})</option>`;
          }
        } else {
          html += `<option value="${escHtml(optVal)}" data-market-id="${escHtml(m.id)}" ${isSelected ? 'selected' : ''}>${m.icon} ${escHtml(m.tip)}</option>`;
        }
      }
      html += `</optgroup>`;
    }

    return html;
  }

  function registerMarket(marketDef) {
    if (!marketDef || (!marketDef.id && !marketDef.key)) return null;
    const norm = normalizeMarketRecord(marketDef);
    removedMarketIds.delete(norm.id);
    const idx = registeredExtraMarkets.findIndex(m => m.id === norm.id);
    if (idx >= 0) registeredExtraMarkets[idx] = norm;
    else registeredExtraMarkets.push(norm);
    notifyListeners('register', { market: norm });
    return norm;
  }

  function updateMarket(marketId, patch = {}) {
    const id = String(marketId || '').trim();
    if (!id) return null;
    const prev = marketOverrides.get(id) || {};
    marketOverrides.set(id, { ...prev, ...patch });
    const updated = resolveMarketById(id);
    notifyListeners('update', { marketId: id, market: updated });
    return updated;
  }

  function removeMarket(marketId) {
    const id = String(marketId || '').trim();
    if (!id) return false;
    removedMarketIds.add(id);
    const idx = registeredExtraMarkets.findIndex(m => m.id === id);
    if (idx >= 0) registeredExtraMarkets.splice(idx, 1);
    notifyListeners('remove', { marketId: id });
    return true;
  }

  function resetDynamicChanges() {
    registeredExtraMarkets.length = 0;
    marketOverrides.clear();
    removedMarketIds.clear();
    notifyListeners('reset', {});
  }

  function subscribe(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    MARKET_CATEGORIES,
    BASE_MARKETS,
    getAllMarkets,
    getCategories,
    resolveMarketById,
    resolveFixtureMarketState,
    buildGroupedSelectOptionsHtml,
    registerMarket,
    updateMarket,
    removeMarket,
    resetDynamicChanges,
    subscribe
  };
});
