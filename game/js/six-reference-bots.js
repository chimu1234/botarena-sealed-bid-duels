// BIDFALL bot interface + six deterministic reference bots (+ v2 variants).
//
// BOT INTERFACE — a bot is a plain object:
//   { id: 'my-bot', name: 'My Bot', style: 'one line', bid: function (state) {...} }
// bid(state) receives ONLY what a bot may see on this order:
//   state = { seed, playing (1|2), orderIndex (1-30), ordersLeft,
//             size (1-5), ceiling (8-28), cost (= 3 * size),
//             capacityLeft (own, starts at 24), seat ('A'|'B') }
// and returns a whole-number bid, or null to pass.
// A bid counts only if cost < bid <= ceiling and size <= capacityLeft.
// To add a bot: copy one below, change id/name/bid, push it into BOTS.
(function (global) {
  'use strict';
  var E = global.BidfallEngine;

  function clampBid(state, wanted) {
    if (state.size > state.capacityLeft) return null;
    var bid = Math.min(state.ceiling, Math.max(state.cost + 1, Math.round(wanted)));
    return bid > state.cost && bid <= state.ceiling ? bid : null;
  }

  // Sprint: bids the lowest profitable price to win volume early.
  function sprintBid(state) { return clampBid(state, state.cost + 2); }

  // Marge: bids for margin — wants about 2.2 points profit per unit,
  // passes when the ceiling leaves less than 1 point per unit.
  function margeBid(state) {
    if (state.ceiling - state.cost < state.size) return null;
    return clampBid(state, state.cost + Math.ceil(state.size * 2.2));
  }

  // Taktik: adapts to capacity scarcity. Plenty of capacity and few
  // orders left -> bid low; scarce capacity -> charge more or pass small.
  function taktikBid(state, aggression) {
    var expectedDemand = state.ordersLeft * 3; // mean order size is 3
    var scarcity = expectedDemand / Math.max(1, state.capacityLeft);
    if (scarcity > 2.4 && state.size <= 2 && state.ordersLeft > 6) return null;
    var margin = 1 + Math.floor(scarcity * aggression);
    return clampBid(state, state.cost + margin);
  }

  // Zufall-fix: seeded pseudo-random. The roll is a pure function of
  // seed+playing+order+seat, so replays reproduce it exactly.
  function zufallBid(state) {
    var rand = E.seededRandom(state.seed + ':' + state.playing + ':' +
      state.orderIndex + ':' + state.seat + ':zufall');
    if (rand() < 0.15) return null;
    var room = state.ceiling - state.cost;
    if (room < 1) return null;
    return clampBid(state, state.cost + 1 + Math.floor(rand() * room));
  }

  // Sniper: ignores small orders, waits for big ones, then bids low.
  function sniperBid(state) {
    var rich = state.ceiling - state.cost >= 10;
    if (state.size < 3 && !rich && state.ordersLeft > 5) return null;
    return clampBid(state, state.cost + state.size + 3);
  }

  // CostPlus: always cost + 3, whatever the order. The honest baseline.
  function costPlusBid(state) { return clampBid(state, state.cost + 3); }

  var BOTS = [
    { id: 'sprint', name: 'Sprint', style: 'volume-low: cost + 2, wins early, starves late', bid: sprintBid },
    { id: 'marge', name: 'Marge', style: 'margin: ~2.2 pts/unit or pass', bid: margeBid },
    { id: 'taktik', name: 'Taktik', style: 'capacity-adaptive: price follows scarcity', bid: function (s) { return taktikBid(s, 2.8); } },
    { id: 'zufall-fix', name: 'Zufall-fix', style: 'seeded-random: same seed, same bids', bid: zufallBid },
    { id: 'sniper', name: 'Sniper', style: 'waits for size 3-5 or rich ceilings, then strikes', bid: sniperBid },
    { id: 'costplus', name: 'CostPlus', style: 'cost + 3 flat, the honest baseline', bid: costPlusBid }
  ];

  // Tuned v2 variants, used by the version-comparison screen.
  var VERSION_BOTS = [
    { id: 'taktik-v2', name: 'Taktik v2', style: 'scarcity priced harder (aggression 3.6)', bid: function (s) { return taktikBid(s, 3.6); } },
    { id: 'marge-v2', name: 'Marge v2', style: 'margin 1.6 pts/unit, passes less', bid: function (s) {
        if (s.ceiling - s.cost < 2) return null;
        return clampBid(s, s.cost + Math.ceil(s.size * 1.6));
      } },
    { id: 'sprint-v2', name: 'Sprint v2', style: 'cost + 2, rising to +4 when capacity is scarce', bid: function (s) {
        return clampBid(s, s.cost + (s.capacityLeft < 8 ? 4 : 2));
      } }
  ];

  var ALL_BOTS = BOTS.concat(VERSION_BOTS);
  function botById(id) {
    for (var i = 0; i < ALL_BOTS.length; i++) if (ALL_BOTS[i].id === id) return ALL_BOTS[i];
    return null;
  }

  global.BidfallBots = { BOTS: BOTS, VERSION_BOTS: VERSION_BOTS, ALL_BOTS: ALL_BOTS, botById: botById };
})(typeof window !== 'undefined' ? window : globalThis);
