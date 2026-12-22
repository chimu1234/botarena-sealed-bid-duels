// BIDFALL sealed-bid duel engine: 30 orders, played twice, seats swapped.
// Rules: order size 1-5, ceiling 8-28, cost 3/unit, start capacity 24.
// Valid bid: integer, above cost, at or below ceiling, capacity enough.
// Lowest valid bid wins; equal bids go to Seat A (fixed seat priority).
// Winner spends capacity, earns bid - cost. No valid bid: nobody wins.
(function (global) {
  'use strict';

  var ORDERS_PER_PLAYING = 30;
  var START_CAPACITY = 24;
  var COST_PER_UNIT = 3;
  var SEAT_PRIORITY = 'A'; // fixed: Seat A wins every tied bid

  // FNV-1a 32-bit: turns any seed text into a stable unsigned integer.
  function hashSeedText(text) {
    var h = 0x811c9dc5;
    var s = String(text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  // mulberry32: small deterministic PRNG, same stream on every machine.
  function seededRandom(seedText) {
    var state = hashSeedText(seedText) || 1;
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // The 30 delivery orders for a seed: size 1-5, ceiling 8-28 points.
  function ordersFromSeed(seed) {
    var rand = seededRandom('orders:' + seed);
    var orders = [];
    for (var i = 0; i < ORDERS_PER_PLAYING; i++) {
      orders.push({
        index: i + 1,
        size: 1 + Math.floor(rand() * 5),
        ceiling: 8 + Math.floor(rand() * 21)
      });
    }
    return orders;
  }

  function orderCost(order) { return order.size * COST_PER_UNIT; }

  // Why a bid counts or not. Returns {valid, reason} for the replay screen.
  function judgeBid(bid, order, capacityLeft) {
    if (bid === null || bid === undefined) return { valid: false, reason: 'passed' };
    if (!Number.isInteger(bid)) return { valid: false, reason: 'not a whole number' };
    if (bid <= orderCost(order)) return { valid: false, reason: 'at or below cost ' + orderCost(order) };
    if (bid > order.ceiling) return { valid: false, reason: 'above ceiling ' + order.ceiling };
    if (order.size > capacityLeft) return { valid: false, reason: 'needs ' + order.size + ' capacity, only ' + capacityLeft + ' left' };
    return { valid: true, reason: 'valid' };
  }

  function askBot(bot, state) {
    var bid = bot.bid(state);
    return bid === undefined ? null : bid;
  }

  // One playing of the 30 orders. seatA/seatB are bot objects {id,name,bid}.
  function runPlaying(orders, seatA, seatB, seed, playingNumber) {
    var capacity = { A: START_CAPACITY, B: START_CAPACITY };
    var score = { A: 0, B: 0 };
    var entries = [];
    orders.forEach(function (order, i) {
      var stateFor = function (seat) {
        return {
          seed: String(seed), playing: playingNumber,
          orderIndex: order.index, ordersLeft: ORDERS_PER_PLAYING - i,
          size: order.size, ceiling: order.ceiling, cost: orderCost(order),
          capacityLeft: capacity[seat], seat: seat
        };
      };
      var bidA = askBot(seatA, stateFor('A'));
      var bidB = askBot(seatB, stateFor('B'));
      var verdictA = judgeBid(bidA, order, capacity.A);
      var verdictB = judgeBid(bidB, order, capacity.B);
      var winnerSeat = null, why;
      if (verdictA.valid && verdictB.valid) {
        if (bidA < bidB) { winnerSeat = 'A'; why = 'lower bid wins: ' + bidA + ' < ' + bidB; }
        else if (bidB < bidA) { winnerSeat = 'B'; why = 'lower bid wins: ' + bidB + ' < ' + bidA; }
        else { winnerSeat = SEAT_PRIORITY; why = 'tied at ' + bidA + ' — Seat ' + SEAT_PRIORITY + ' has fixed priority'; }
      } else if (verdictA.valid) {
        winnerSeat = 'A'; why = 'only valid bid (Seat B ' + verdictB.reason + ')';
      } else if (verdictB.valid) {
        winnerSeat = 'B'; why = 'only valid bid (Seat A ' + verdictA.reason + ')';
      } else {
        why = 'no valid bid — order goes to nobody';
      }
      var profit = 0;
      if (winnerSeat) {
        var winningBid = winnerSeat === 'A' ? bidA : bidB;
        profit = winningBid - orderCost(order);
        capacity[winnerSeat] -= order.size;
        score[winnerSeat] += profit;
      }
      entries.push({
        playing: playingNumber, order: order.index,
        size: order.size, ceiling: order.ceiling, cost: orderCost(order),
        seatA: { bot: seatA.id, bid: bidA, valid: verdictA.valid, note: verdictA.reason },
        seatB: { bot: seatB.id, bid: bidB, valid: verdictB.valid, note: verdictB.reason },
        winnerSeat: winnerSeat,
        winnerBot: winnerSeat === 'A' ? seatA.id : winnerSeat === 'B' ? seatB.id : null,
        profit: profit, why: why,
        capacityAfter: { A: capacity.A, B: capacity.B },
        scoreAfter: { A: score.A, B: score.B }
      });
    });
    return { entries: entries, score: score, capacityLeft: capacity };
  }

  // Short readable hash of the whole duel log (FNV-1a over canonical JSON).
  function duelLogHash(log) {
    var canonical = JSON.stringify(log.entries.map(function (e) {
      return [e.playing, e.order, e.size, e.ceiling, e.seatA.bid, e.seatB.bid,
        e.winnerBot, e.profit, e.capacityAfter.A, e.capacityAfter.B];
    }));
    return ('0000000' + hashSeedText(log.seed + '|' + log.botA + '|' + log.botB + '|' + canonical).toString(16)).slice(-8);
  }

  // A duel: same 30 orders twice, seats swapped, capacity reset to 24.
  function runDuel(botA, botB, seed) {
    var orders = ordersFromSeed(seed);
    var first = runPlaying(orders, botA, botB, seed, 1);
    var second = runPlaying(orders, botB, botA, seed, 2); // seats swapped
    var totalA = first.score.A + second.score.B;
    var totalB = first.score.B + second.score.A;
    var log = {
      format: 'bidfall-duel-log/v1',
      seed: String(seed), botA: botA.id, botB: botB.id,
      seatPriority: SEAT_PRIORITY, ordersPerPlaying: ORDERS_PER_PLAYING,
      startCapacity: START_CAPACITY, costPerUnit: COST_PER_UNIT,
      orders: orders,
      entries: first.entries.concat(second.entries),
      playingScores: [
        { seatA: first.score.A, seatB: first.score.B },
        { seatA: second.score.A, seatB: second.score.B }
      ],
      totals: { A: totalA, B: totalB },
      winner: totalA > totalB ? botA.id : totalB > totalA ? botB.id : 'draw'
    };
    log.hash = duelLogHash(log);
    return log;
  }

  global.BidfallEngine = {
    ORDERS_PER_PLAYING: ORDERS_PER_PLAYING, START_CAPACITY: START_CAPACITY,
    COST_PER_UNIT: COST_PER_UNIT, SEAT_PRIORITY: SEAT_PRIORITY,
    hashSeedText: hashSeedText, seededRandom: seededRandom,
    ordersFromSeed: ordersFromSeed, orderCost: orderCost,
    judgeBid: judgeBid, runPlaying: runPlaying, runDuel: runDuel,
    duelLogHash: duelLogHash
  };
})(typeof window !== 'undefined' ? window : globalThis);
