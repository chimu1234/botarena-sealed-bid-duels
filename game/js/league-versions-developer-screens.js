// BIDFALL screens 3-5: Leaderboard, Version comparison, Developer page
// (bot interface + duel-log JSON export/import with hash verification).
(function (global) {
  'use strict';
  var E = global.BidfallEngine, B = global.BidfallBots, L = global.BidfallLeague;
  var S = global.BidfallScreens;
  var $ = function (id) { return document.getElementById(id); };
  var esc = S.esc;

  // --- 3 · Leaderboard ---
  function renderLeaderboard() {
    var league = L.runLeaderboard($('league-seed').value || 'league-1');
    var top = league.rows[0];
    $('league-champion').innerHTML = 'Champion: <b>' + esc(top.bot.name) + '</b> · ' + top.points +
      ' league points · seed <b>' + esc(league.baseSeed) + '</b> replays all ' + league.fixtures.length + ' duels';
    $('league-table').innerHTML =
      '<tr><th># · BOT</th><th>PLAYED</th><th>W</th><th>D</th><th>L</th><th>LEAGUE PTS</th><th>AVG SCORE</th></tr>' +
      league.rows.map(function (r, i) {
        return '<tr' + (i === 0 ? ' class="top"' : '') + '><td class="bot-cell">' + (i + 1) + ' · ' + esc(r.bot.name) +
          '<span class="style-cell">' + esc(r.bot.style) + '</span></td><td>' + r.played + '</td><td>' + r.won +
          '</td><td>' + r.drawn + '</td><td>' + r.lost + '</td><td class="pts">' + r.points + '</td><td>' +
          r.averageScore.toFixed(1) + '</td></tr>';
      }).join('');
    return league;
  }

  // --- 4 · Version comparison ---
  function renderVersions() {
    var versionX = B.botById($('version-x').value);
    var versionY = B.botById($('version-y').value);
    var opponents = [$('version-opp-1').value, $('version-opp-2').value, $('version-opp-3').value]
      .map(function (id) { return B.botById(id); });
    var base = $('version-seed').value || 'tune-3';
    var seeds = [1, 2, 3, 4, 5].map(function (n) { return base + '-' + n; });
    var result = L.compareVersions(versionX, versionY, opponents, seeds);
    var diff = result.totals.y - result.totals.x;
    $('version-summary').innerHTML = esc(versionY.name) + ' vs ' + esc(versionX.name) + ': <b>' +
      (diff >= 0 ? '+' : '') + diff + ' points</b> over ' + (opponents.length * seeds.length) +
      ' duels each · same 3 opponents, same 5 seeds · ' + result.totals.changed + ' orders changed';
    $('version-table').innerHTML =
      '<tr><th>OPPONENT (5 SEEDS)</th><th>' + esc(versionX.name.toUpperCase()) + '</th><th>' +
      esc(versionY.name.toUpperCase()) + '</th><th>DIFF Y−X</th><th>CHANGED ORDERS</th></tr>' +
      result.perOpponent.map(function (r) {
        return '<tr><td class="bot-cell">' + esc(r.opponent.name) + '</td><td>' + r.xScore + '</td><td>' +
          r.yScore + '</td><td class="pts">' + (r.diff >= 0 ? '+' : '') + r.diff + '</td><td>' +
          r.changed.length + '</td></tr>';
      }).join('') +
      '<tr class="top"><td class="bot-cell">TOTAL</td><td>' + result.totals.x + '</td><td>' +
      result.totals.y + '</td><td class="pts">' + (diff >= 0 ? '+' : '') + diff + '</td><td>' +
      result.totals.changed + '</td></tr>';
    var allChanged = [];
    result.perOpponent.forEach(function (r) { allChanged = allChanged.concat(r.changed); });
    $('version-changed').innerHTML = allChanged.slice(0, 8).map(function (c) {
      return '<li>' + esc(c.opponent) + ' · ' + esc(c.seed) + ' P' + c.playing + ' #' + c.order +
        ' size ' + c.size + ' ceil ' + c.ceiling + ': ' + esc(c.x) + ' → ' + esc(c.y) + '</li>';
    }).join('');
    return result;
  }

  // --- 5 · Developer: export / import ---
  function exportDuelLog() {
    var log = S.arena.log;
    $('dev-json').value = JSON.stringify(log, null, 1);
    $('dev-status').textContent = 'Exported seed ' + log.seed + ' · log #' + log.hash + ' · 60 entries';
    return log;
  }

  // Import verifies the hash, then re-runs the duel from seed+bots and
  // checks the imported log matches the engine exactly before loading it.
  function importDuelLog() {
    var parsed;
    try { parsed = JSON.parse($('dev-json').value); }
    catch (err) { $('dev-status').textContent = 'Import failed: not valid JSON'; return null; }
    if (!parsed || parsed.format !== 'bidfall-duel-log/v1' || !Array.isArray(parsed.entries)) {
      $('dev-status').textContent = 'Import failed: not a bidfall-duel-log/v1 log'; return null;
    }
    var botA = B.botById(parsed.botA), botB = B.botById(parsed.botB);
    if (!botA || !botB) { $('dev-status').textContent = 'Import failed: unknown bot id'; return null; }
    if (E.duelLogHash(parsed) !== parsed.hash) {
      $('dev-status').textContent = 'Import failed: hash mismatch (log was edited)'; return null;
    }
    var rerun = E.runDuel(botA, botB, parsed.seed);
    if (rerun.hash !== parsed.hash || JSON.stringify(rerun.entries) !== JSON.stringify(parsed.entries)) {
      $('dev-status').textContent = 'Import failed: log does not match seed + bots'; return null;
    }
    $('replay-bot-a').value = parsed.botA; $('replay-bot-b').value = parsed.botB;
    $('replay-seed').value = parsed.seed;
    S.replayOpen(rerun);
    S.replay.cursor = 60; S.replayRender();
    $('dev-status').textContent = 'Imported ✓ hash #' + parsed.hash + ' verified — loaded into Replay';
    return rerun;
  }

  function initLeagueVersionsDeveloper() {
    S.fillBotSelect($('version-x'), true); S.fillBotSelect($('version-y'), true);
    ['version-opp-1', 'version-opp-2', 'version-opp-3'].forEach(function (id) { S.fillBotSelect($(id)); });
    $('version-x').value = 'taktik'; $('version-y').value = 'taktik-v2';
    $('version-opp-1').value = 'sprint'; $('version-opp-2').value = 'marge'; $('version-opp-3').value = 'sniper';
    $('league-run').addEventListener('click', renderLeaderboard);
    $('version-run').addEventListener('click', renderVersions);
    $('dev-export').addEventListener('click', exportDuelLog);
    $('dev-import').addEventListener('click', importDuelLog);
    $('dev-bot-list').innerHTML = '<b>Shipped bots:</b> ' + B.BOTS.map(function (bot) {
      return '<b>' + esc(bot.name) + '</b> (' + esc(bot.style) + ')';
    }).join(' · ') + '<br><b>Version variants:</b> ' + B.VERSION_BOTS.map(function (bot) {
      return '<b>' + esc(bot.name) + '</b>';
    }).join(' · ');
    renderLeaderboard();
    renderVersions();
  }

  global.BidfallScreens2 = {
    initLeagueVersionsDeveloper: initLeagueVersionsDeveloper,
    renderLeaderboard: renderLeaderboard, renderVersions: renderVersions,
    exportDuelLog: exportDuelLog, importDuelLog: importDuelLog
  };
})(window);
