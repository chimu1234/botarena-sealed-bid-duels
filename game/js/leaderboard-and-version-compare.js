// BIDFALL league + version comparison, both driven by the real engine.
// Leaderboard: round-robin, every pair plays a duel in BOTH seat orders
// (fixture seeds shown), 3 league points per win, 1 per draw.
// Version comparison: version X and Y vs the same 3 opponents on the
// same seeds; lists every order whose winner or profit changed.
(function (global) {
  'use strict';
  var E = global.BidfallEngine;
  var B = global.BidfallBots;

  function runLeaderboard(baseSeed) {
    var table = {};
    B.BOTS.forEach(function (bot) {
      table[bot.id] = { bot: bot, played: 0, won: 0, drawn: 0, lost: 0, points: 0, scoreFor: 0 };
    });
    var fixtures = [];
    for (var i = 0; i < B.BOTS.length; i++) {
      for (var j = 0; j < B.BOTS.length; j++) {
        if (i === j) continue; // both seat orders: i-as-A and j-as-A both occur
        var home = B.BOTS[i], away = B.BOTS[j];
        var seed = baseSeed + ':' + home.id + '-vs-' + away.id;
        var log = E.runDuel(home, away, seed);
        fixtures.push({ seed: seed, log: log });
        var rowHome = table[home.id], rowAway = table[away.id];
        rowHome.played++; rowAway.played++;
        rowHome.scoreFor += log.totals.A; rowAway.scoreFor += log.totals.B;
        if (log.winner === home.id) { rowHome.won++; rowAway.lost++; rowHome.points += 3; }
        else if (log.winner === away.id) { rowAway.won++; rowHome.lost++; rowAway.points += 3; }
        else { rowHome.drawn++; rowAway.drawn++; rowHome.points += 1; rowAway.points += 1; }
      }
    }
    var rows = Object.keys(table).map(function (id) {
      var r = table[id];
      r.averageScore = r.played ? r.scoreFor / r.played : 0;
      return r;
    }).sort(function (a, b) {
      return b.points - a.points || b.averageScore - a.averageScore || a.bot.name.localeCompare(b.bot.name);
    });
    return { baseSeed: String(baseSeed), rows: rows, fixtures: fixtures };
  }

  // Orders where the version bot's outcome changed between X and Y runs.
  function changedOrders(logX, logY, versionX, versionY) {
    var changed = [];
    logX.entries.forEach(function (ex, k) {
      var ey = logY.entries[k];
      var outcomeX = ex.winnerBot === versionX.id ? 'won +' + ex.profit : ex.winnerBot ? 'lost' : 'nobody';
      var outcomeY = ey.winnerBot === versionY.id ? 'won +' + ey.profit : ey.winnerBot ? 'lost' : 'nobody';
      if (outcomeX !== outcomeY) {
        changed.push({
          playing: ex.playing, order: ex.order, size: ex.size, ceiling: ex.ceiling,
          x: outcomeX, y: outcomeY,
          bidX: ex.seatA.bot === versionX.id ? ex.seatA.bid : ex.seatB.bid,
          bidY: ey.seatA.bot === versionY.id ? ey.seatA.bid : ey.seatB.bid
        });
      }
    });
    return changed;
  }

  function compareVersions(versionX, versionY, opponents, seeds) {
    var perOpponent = opponents.map(function (opponent) {
      var row = { opponent: opponent, xScore: 0, yScore: 0, oppVsX: 0, oppVsY: 0, changed: [] };
      seeds.forEach(function (seed) {
        var logX = E.runDuel(versionX, opponent, seed);
        var logY = E.runDuel(versionY, opponent, seed); // same seed, same orders
        row.xScore += logX.totals.A; row.oppVsX += logX.totals.B;
        row.yScore += logY.totals.A; row.oppVsY += logY.totals.B;
        changedOrders(logX, logY, versionX, versionY).forEach(function (c) {
          c.seed = seed; c.opponent = opponent.name; row.changed.push(c);
        });
      });
      row.diff = row.yScore - row.xScore;
      return row;
    });
    var totals = perOpponent.reduce(function (acc, r) {
      acc.x += r.xScore; acc.y += r.yScore; acc.changed += r.changed.length; return acc;
    }, { x: 0, y: 0, changed: 0 });
    return { versionX: versionX, versionY: versionY, seeds: seeds, perOpponent: perOpponent, totals: totals };
  }

  global.BidfallLeague = { runLeaderboard: runLeaderboard, compareVersions: compareVersions, changedOrders: changedOrders };
})(typeof window !== 'undefined' ? window : globalThis);
