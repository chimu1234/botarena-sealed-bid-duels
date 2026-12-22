// BIDFALL boot: tab navigation, deterministic ?shot=1..4 staging for the
// four screenshots, and ?test=1 engine self-tests rendered into the page.
(function (global) {
  'use strict';
  var E = global.BidfallEngine, B = global.BidfallBots, L = global.BidfallLeague;
  var S = global.BidfallScreens, S2 = global.BidfallScreens2;
  var $ = function (id) { return document.getElementById(id); };

  function showScreen(name) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      tab.classList.toggle('active', tab.dataset.screen === name);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (section) {
      section.classList.toggle('active', section.id === 'screen-' + name);
    });
  }

  // Screenshot staging: same seed/bots/cursor every time, real engine log.
  function stageShot(n) {
    document.body.classList.add('shot');
    if (n === 1) {           // live duel peak: playing 1, order 17 revealed
      showScreen('arena');
      $('arena-bot-a').value = 'marge'; $('arena-bot-b').value = 'sniper';
      $('arena-seed').value = 'arena-27'; S.arenaNew(); S.arena.cursor = 15; S.arenaRender();
    } else if (n === 2) {    // replay stepped to playing 2, order 9
      showScreen('replay');
      $('replay-bot-a').value = 'marge'; $('replay-bot-b').value = 'sniper';
      $('replay-seed').value = 'arena-27'; S.replayOpen(); S.replay.cursor = 34; S.replayRender();
    } else if (n === 3) {    // leaderboard
      showScreen('league'); S2.renderLeaderboard();
    } else if (n === 4) {    // version comparison
      showScreen('versions'); S2.renderVersions();
    } else if (n === 5) {    // developer (visual check, not a deliverable shot)
      showScreen('developer'); S2.exportDuelLog();
    }
  }

  function selfTest() {
    var results = [];
    function check(name, ok) { results.push((ok ? 'PASS ' : 'FAIL ') + name); }
    var taktik = B.botById('taktik'), sprint = B.botById('sniper');
    // bid validity edges
    var order = { index: 1, size: 4, ceiling: 20 }; // cost 12
    check('bid at cost invalid', !E.judgeBid(12, order, 24).valid);
    check('bid above ceiling invalid', !E.judgeBid(21, order, 24).valid);
    check('bid without capacity invalid', !E.judgeBid(13, order, 3).valid);
    check('pass invalid', !E.judgeBid(null, order, 24).valid);
    check('valid bid accepted', E.judgeBid(13, order, 24).valid);
    // determinism: same seed + bots = identical log and hash
    var log1 = E.runDuel(taktik, sprint, 'arena-47');
    var log2 = E.runDuel(taktik, sprint, 'arena-47');
    check('determinism identical log+hash',
      JSON.stringify(log1) === JSON.stringify(log2) && log1.hash === log2.hash);
    check('60 entries, 30 orders x2', log1.entries.length === 60 && log1.orders.length === 30);
    check('orders in range', log1.orders.every(function (o) {
      return o.size >= 1 && o.size <= 5 && o.ceiling >= 8 && o.ceiling <= 28;
    }));
    check('seats swapped in playing 2',
      log1.entries[0].seatA.bot === 'taktik' && log1.entries[30].seatA.bot === 'sniper');
    check('capacity reset to 24 in playing 2',
      log1.entries[30].capacityAfter.A >= 19 && log1.entries[30].capacityAfter.B >= 19);
    check('totals reconcile', log1.totals.A === log1.playingScores[0].seatA + log1.playingScores[1].seatB &&
      log1.totals.B === log1.playingScores[0].seatB + log1.playingScores[1].seatA);
    // tie goes to Seat A
    var always13 = { id: 'x13', name: 'X13', style: '', bid: function () { return 13; } };
    var tie = E.runPlaying([{ index: 1, size: 4, ceiling: 20 }], always13, always13, 'tie', 1);
    check('tie won by Seat A priority', tie.entries[0].winnerSeat === 'A');
    // no valid bid -> nobody
    var passer = { id: 'pass', name: 'Pass', style: '', bid: function () { return null; } };
    var none = E.runPlaying([{ index: 1, size: 5, ceiling: 8 }], passer, passer, 'none', 1);
    check('no valid bid, nobody wins', none.entries[0].winnerBot === null && none.score.A === 0);
    // leaderboard reconciles: 30 fixtures, each bot 10 played, points sum
    var league = L.runLeaderboard('league-1');
    check('league 30 fixtures', league.fixtures.length === 30);
    check('league each played 10', league.rows.every(function (r) { return r.played === 10; }));
    var decisive = league.fixtures.filter(function (f) { return f.log.winner !== 'draw'; }).length;
    var draws = league.fixtures.length - decisive;
    var points = league.rows.reduce(function (a, r) { return a + r.points; }, 0);
    check('league points reconcile', points === decisive * 3 + draws * 2);
    // version comparison diff + changed orders
    var cmp = L.compareVersions(taktik, B.botById('taktik-v2'),
      [sprint, B.botById('marge'), B.botById('sniper')], ['tune-3-1', 'tune-3-2']);
    check('version diff reconciles', cmp.totals.y - cmp.totals.x ===
      cmp.perOpponent.reduce(function (a, r) { return a + r.diff; }, 0));
    check('version changed orders listed', cmp.totals.changed > 0);
    // export/import round-trip through the developer screen
    S2.exportDuelLog();
    var imported = S2.importDuelLog();
    check('export/import round-trip', !!imported && imported.hash === S.arena.log.hash);
    // UI click-through: every screen and control, real DOM clicks
    document.querySelector('[data-screen="league"]').click();
    check('tab click leaderboard', $('screen-league').classList.contains('active'));
    $('league-run').click();
    check('league run renders 7 rows', $('league-table').rows.length === 7);
    document.querySelector('[data-screen="versions"]').click();
    $('version-run').click();
    check('versions run renders changed list', $('version-changed').children.length > 0);
    document.querySelector('[data-screen="arena"]').click();
    $('arena-new').click(); $('arena-fwd').click(); $('arena-fwd').click(); $('arena-back').click();
    check('arena step fwd/back cursor', S.arena.cursor === 1);
    $('arena-play').click();
    check('arena play starts timer', !!S.arena.timer);
    $('arena-play').click();
    check('arena pause stops timer', !S.arena.timer);
    document.querySelector('[data-screen="replay"]').click();
    $('replay-open').click(); $('replay-fwd').click();
    check('replay step + why text', S.replay.cursor === 1 && $('replay-why').textContent.length > 10);
    document.querySelector('[data-screen="developer"]').click();
    check('tab click developer', $('screen-developer').classList.contains('active'));
    var box = $('selftest-results');
    box.hidden = false;
    box.textContent = results.join('\n') + '\n' +
      results.filter(function (r) { return r.indexOf('PASS') === 0; }).length + '/' + results.length + ' PASS';
    document.title = box.textContent.indexOf('FAIL') === -1 ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  }

  S.initArenaReplay();
  S2.initLeagueVersionsDeveloper();
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
    tab.addEventListener('click', function () { showScreen(tab.dataset.screen); });
  });
  var params = new URLSearchParams(global.location.search);
  if (params.has('shot')) stageShot(Number(params.get('shot')));
  if (params.has('test')) selfTest();

  global.BidfallBoot = { showScreen: showScreen, stageShot: stageShot, selfTest: selfTest };
})(window);
