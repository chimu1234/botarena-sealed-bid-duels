// BIDFALL screens 1-2: Arena (live duel) and Replay (from seed).
// Both render the same stage from a real engine log; cursor = orders shown.
(function (global) {
  'use strict';
  var E = global.BidfallEngine, B = global.BidfallBots;
  var $ = function (id) { return document.getElementById(id); };

  function fillBotSelect(select, includeVersions) {
    (includeVersions ? B.ALL_BOTS : B.BOTS).forEach(function (bot) {
      var opt = document.createElement('option');
      opt.value = bot.id; opt.textContent = bot.name;
      select.appendChild(opt);
    });
  }
  function esc(text) {
    return String(text).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // Running totals per bot identity over the first `cursor` entries.
  function totalsAt(log, cursor) {
    var totals = {}; totals[log.botA] = 0; totals[log.botB] = 0;
    log.entries.slice(0, cursor).forEach(function (e) {
      if (e.winnerBot) totals[e.winnerBot] += e.profit;
    });
    return totals;
  }

  function botCard(seat, bot, side, entry, capacity, total, isWinner) {
    var bidHtml, note;
    if (!entry) { bidHtml = '<div class="bid-value pass">SEALED</div>'; note = 'hidden bid, not yet revealed'; }
    else if (side.bid === null) { bidHtml = '<div class="bid-value pass">PASS</div>'; note = 'passed on this order'; }
    else {
      bidHtml = '<div class="bid-value bid-reveal">' + side.bid + '</div>';
      var otherBid = seat === 'A' ? entry.seatB.bid : entry.seatA.bid;
      note = side.valid ? (isWinner ? 'wins · earns +' + entry.profit + ' (bid − cost ' + entry.cost + ')'
                                     : side.bid === otherBid ? 'tied — Seat A priority decides'
                                                             : 'valid, but not the lowest')
                        : 'invalid — ' + side.note;
    }
    return '<div class="bot-card seat-' + seat.toLowerCase() + (isWinner ? ' winner' : '') + '">' +
      (isWinner ? '<div class="winner-stamp">WINS ORDER</div>' : '') +
      '<div class="seat-line">SEAT ' + seat + (seat === E.SEAT_PRIORITY ? ' · WINS TIES' : '') + '</div>' +
      '<div class="bot-name">' + esc(bot.name) + '</div>' +
      '<div class="bot-style">' + esc(bot.style) + '</div>' +
      '<div class="bid-label">SEALED BID</div>' + bidHtml +
      '<div class="bid-note">' + esc(note) + '</div>' +
      '<div class="capacity-row"><span>CAPACITY</span><div class="capacity-bar">' +
      '<div class="capacity-fill" style="width:' + Math.round(capacity / E.START_CAPACITY * 100) + '%"></div></div>' +
      '<span>' + capacity + ' / ' + E.START_CAPACITY + '</span></div>' +
      '<div class="score-row"><span class="score-label">TOTAL SCORE</span>' +
      '<span class="score-value">' + total + '</span></div></div>';
  }

  // Render the duel stage at cursor (0 = sealed, 60 = finished).
  function renderStage(container, log, cursor, hideSeedBar) {
    var entry = cursor > 0 ? log.entries[cursor - 1] : null;
    var next = log.entries[Math.min(cursor, 59)];
    var shown = entry || next;
    var seatABot = B.botById(shown.seatA.bot), seatBBot = B.botById(shown.seatB.bot);
    var totals = totalsAt(log, cursor);
    var capA = entry ? entry.capacityAfter.A : E.START_CAPACITY;
    var capB = entry ? entry.capacityAfter.B : E.START_CAPACITY;
    var crates = '';
    for (var i = 0; i < shown.size; i++) crates += '<div class="crate" style="animation-delay:' + (i * 70) + 'ms">▦</div>';
    var finished = cursor >= 60;
    var orderCard = '<div class="order-card">' +
      '<div class="order-kicker">PLAYING ' + shown.playing + ' OF 2' +
      (shown.playing === 2 ? ' · SEATS SWAPPED' : '') + '</div>' +
      '<div class="order-title">Order ' + shown.order + ' / 30</div>' +
      '<div class="crates">' + crates + '</div>' +
      '<div class="order-nums">' +
      '<div class="order-num"><div class="n">' + shown.size + '</div><div class="l">SIZE UNITS</div></div>' +
      '<div class="order-num"><div class="n">' + shown.ceiling + '</div><div class="l">CEILING PTS</div></div>' +
      '<div class="order-num"><div class="n">' + shown.cost + '</div><div class="l">COST 3×SIZE</div></div></div>' +
      '<div class="order-why">' + (finished
        ? (log.winner === 'draw' ? 'DUEL DRAWN ' + log.totals.A + ' – ' + log.totals.B
          : esc(B.botById(log.winner).name) + ' WINS THE DUEL ' + Math.max(log.totals.A, log.totals.B) +
            ' – ' + Math.min(log.totals.A, log.totals.B))
        : entry ? esc(entry.why) : 'Both bids are sealed. Step forward to reveal.') + '</div></div>';
    container.innerHTML = '<div class="stage">' +
      botCard('A', seatABot, shown.seatA, entry, capA, totals[seatABot.id], !!entry && entry.winnerSeat === 'A') +
      orderCard +
      botCard('B', seatBBot, shown.seatB, entry, capB, totals[seatBBot.id], !!entry && entry.winnerSeat === 'B') +
      '</div>' + (hideSeedBar ? '' :
      '<div class="seed-hash-bar"><span>SEED <b>' + esc(log.seed) + '</b></span>' +
      '<span>LOG HASH <b>#' + log.hash + '</b></span>' +
      '<span>' + esc(B.botById(log.botA).name) + ' <b>' + totals[log.botA] + '</b> — <b>' +
      totals[log.botB] + '</b> ' + esc(B.botById(log.botB).name) + '</span></div>');
  }

  function renderStrip(container, log, cursor) {
    container.innerHTML = log.entries.map(function (e, i) {
      var cls = i >= cursor ? '' : e.winnerSeat === 'A' ? 'a' : e.winnerSeat === 'B' ? 'b' : 'none';
      return '<div class="cell ' + cls + (i === cursor - 1 ? ' now' : '') +
        '" title="Playing ' + e.playing + ' order ' + e.order + '"></div>';
    }).join('');
  }

  // --- Arena state ---
  var arena = { log: null, cursor: 0, timer: null };
  function arenaRender() {
    renderStage($('arena-stage'), arena.log, arena.cursor);
    renderStrip($('arena-strip'), arena.log, arena.cursor);
    $('arena-progress').textContent = arena.cursor >= 60 ? 'Duel finished · 60/60 orders'
      : 'Order ' + (arena.cursor + 1) + ' of 60 (playing ' + (arena.cursor < 30 ? 1 : 2) + ')';
    $('arena-play').textContent = arena.timer ? '⏸ Pause' : '▶ Play';
  }
  function arenaNew() {
    arenaStop();
    arena.log = E.runDuel(B.botById($('arena-bot-a').value), B.botById($('arena-bot-b').value), $('arena-seed').value || 'arena-7');
    arena.cursor = 0;
    arenaRender();
  }
  function arenaStop() { if (arena.timer) { clearInterval(arena.timer); arena.timer = null; } }
  function arenaStep(delta) {
    arena.cursor = Math.max(0, Math.min(60, arena.cursor + delta));
    if (arena.cursor >= 60) arenaStop();
    arenaRender();
  }

  // --- Replay state ---
  var replay = { log: null, cursor: 0 };
  function replayRender() {
    var log = replay.log;
    $('replay-seed-hash').innerHTML = '<span>SEED <b>' + esc(log.seed) + '</b></span>' +
      '<span>LOG HASH <b>#' + log.hash + '</b></span>';
    renderStage($('replay-stage'), log, replay.cursor, true);
    var entry = replay.cursor > 0 ? log.entries[replay.cursor - 1] : null;
    $('replay-why').textContent = entry
      ? 'Playing ' + entry.playing + ', order ' + entry.order + ': ' + entry.why +
        (entry.winnerBot ? ' — ' + B.botById(entry.winnerBot).name + ' spends ' + entry.size +
          ' capacity, earns +' + entry.profit + '.' : '.')
      : 'Step forward to walk the finished duel order by order.';
    $('replay-progress').textContent = replay.cursor + ' / 60 orders';
    $('replay-log').innerHTML = log.entries.map(function (e, i) {
      var winner = e.winnerBot ? '<span class="w' + e.winnerSeat.toLowerCase() + '">' +
        esc(B.botById(e.winnerBot).name) + ' +' + e.profit + '</span>' : 'nobody';
      return '<li data-i="' + i + '"' + (i === replay.cursor - 1 ? ' class="now"' : '') + '>P' + e.playing +
        ' #' + e.order + ' s' + e.size + ' c' + e.ceiling + ' · ' +
        (e.seatA.bid === null ? 'pass' : e.seatA.bid) + '/' + (e.seatB.bid === null ? 'pass' : e.seatB.bid) +
        ' → ' + winner + '</li>';
    }).join('');
    Array.prototype.forEach.call($('replay-log').children, function (li) {
      li.addEventListener('click', function () { replay.cursor = Number(li.dataset.i) + 1; replayRender(); });
    });
    var now = $('replay-log').querySelector('.now');
    if (now) $('replay-log').scrollTop = Math.max(0, now.offsetTop - $('replay-log').offsetTop - 140);
  }
  function replayOpen(log) {
    replay.log = log || E.runDuel(B.botById($('replay-bot-a').value), B.botById($('replay-bot-b').value), $('replay-seed').value || 'arena-7');
    replay.cursor = 0;
    replayRender();
  }

  function initArenaReplay() {
    fillBotSelect($('arena-bot-a')); fillBotSelect($('arena-bot-b'));
    fillBotSelect($('replay-bot-a')); fillBotSelect($('replay-bot-b'));
    $('arena-bot-a').value = 'marge'; $('arena-bot-b').value = 'sniper';
    $('replay-bot-a').value = 'marge'; $('replay-bot-b').value = 'sniper';
    $('arena-new').addEventListener('click', arenaNew);
    $('arena-fwd').addEventListener('click', function () { arenaStep(1); });
    $('arena-back').addEventListener('click', function () { arenaStep(-1); });
    $('arena-play').addEventListener('click', function () {
      if (arena.timer) { arenaStop(); arenaRender(); return; }
      if (arena.cursor >= 60) arena.cursor = 0;
      arena.timer = setInterval(function () { arenaStep(1); }, 900);
      arenaRender();
    });
    $('replay-open').addEventListener('click', function () { replayOpen(); });
    $('replay-fwd').addEventListener('click', function () { replay.cursor = Math.min(60, replay.cursor + 1); replayRender(); });
    $('replay-back').addEventListener('click', function () { replay.cursor = Math.max(0, replay.cursor - 1); replayRender(); });
    arenaNew();
    replayOpen();
  }

  global.BidfallScreens = {
    initArenaReplay: initArenaReplay, arena: arena, replay: replay,
    arenaNew: arenaNew, arenaStep: arenaStep, arenaRender: arenaRender,
    replayOpen: replayOpen, replayRender: replayRender, esc: esc, fillBotSelect: fillBotSelect
  };
})(window);
