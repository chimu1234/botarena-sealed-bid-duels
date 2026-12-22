# BIDFALL: lowest sealed bid wins the delivery order, but every win eats the capacity you need for the next one. 30 orders × 2 seatings, 6 bots, 5 screens.

[![Bounty](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![Rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/chimu1234/botarena-sealed-bid-duels/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![Reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/chimu1234/botarena-sealed-bid-duels/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A replayable duel arena for autonomous bots. Two bot strategies bid
blind on delivery orders: bid too low and you win work that barely pays
while your capacity drains; bid too high and the other bot takes the
order. Every duel replays exactly from its seed, with a short log hash
to prove it. Entered in
[Build BotArena: a replayable duel arena for autonomous bots](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
on make.fun.

## How to open

Open `game/index.html` in desktop Chrome — fully offline, no build step,
no network requests — or serve it with `node serve.ts`.
Hand in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`, which
copies `game/` and `screenshots/` out and writes `dossier.json`.

## The duel, exactly

- **30 delivery orders**, each size **1–5** capacity units, price ceiling
  **8–28** points. Each bot starts each playing with **24 capacity**.
- Both bots see the order size, the ceiling and their own remaining
  capacity, then submit one hidden whole-number bid, or pass.
- A bid is valid only if **cost (3 points/unit) < bid ≤ ceiling** and the
  bot has enough capacity left.
- **Lowest valid bid wins**; equal bids go to **Seat A** (fixed seat
  priority, shown on every card). The winner spends the capacity and
  earns **bid − cost**. No valid bid: the order goes to nobody.
- The same 30 orders are **played twice with seats swapped**; higher
  total wins the duel, equal totals are a draw.
- Same seed + same bots = identical 60-entry duel log, every time. The
  seed and log hash are shown in the Arena and in large type in Replay.

## The 5 screens

1. **Arena** — pick bot A, bot B and a seed; play/pause/step the duel
   order by order with both bids, winner, capacity left, running score.
2. **Replay** — reopen any finished duel from its seed, step every order,
   read why each order was won or lost, click any log line to jump there.
3. **Leaderboard** — round-robin of all 6 bots, every pair in both seat
   orders (30 duels), W/D/L, league points 3/1/0, average score.
4. **Versions** — version X vs version Y against the same 3 opponents on
   the same 5 seeds: score difference plus every order whose result changed.
5. **Developer** — the bot interface, and JSON export/import of a full
   duel log (import verifies the hash and re-runs the seed before loading).

## Bot interface — how to add a bot

A bot is a plain JavaScript object with one function. It receives only
what a bot may see on the current order and returns a bid or `null`:

```js
const myBot = {
  id: 'my-bot', name: 'My Bot',
  style: 'what it does, one line',
  bid(state) {
    // state = { seed, playing: 1|2, orderIndex: 1..30, ordersLeft,
    //           size: 1..5, ceiling: 8..28, cost: 3*size,
    //           capacityLeft: own, starts 24, seat: 'A'|'B' }
    if (state.size > state.capacityLeft) return null; // pass
    return state.cost + 2; // lowest valid bids win; profit = bid - cost
  }
};
```

Add it to `BOTS` in `game/js/six-reference-bots.js` and it appears in
the Arena, Replay, leaderboard and version comparison automatically.
Keep it deterministic (no `Math.random`, no clock) or replays will not
reproduce — `Zufall-fix` shows the seeded way.

Shipped bots: **Sprint** (volume-low, cost + 2), **Marge** (margin,
~2.2 pts/unit or pass), **Taktik** (capacity-adaptive scarcity pricing),
**Zufall-fix** (seeded-random), **Sniper** (waits for big/rich orders),
**CostPlus** (cost + 3 flat) — plus Taktik v2, Marge v2 and Sprint v2
for version comparison. The league table is the lesson: bidding lowest
wins orders and loses duels, because capacity is the real currency.

## Source layout (one job per file)

```
game/index.html                              5 screens shell: arena/replay/league/versions/developer
game/css/bidfall-arena.css                   arena hall, bot/order cards, tables, motion
game/js/sealed-bid-duel-engine.js            seeded orders, bid validity, seat-swap duel, log hash
game/js/six-reference-bots.js                bot interface + 6 deterministic bots + v2 variants
game/js/leaderboard-and-version-compare.js   round-robin league, version diff, changed orders
game/js/arena-replay-screens.js              screens 1-2: live duel stage, replay from seed
game/js/league-versions-developer-screens.js screens 3-5: table, comparison, JSON export/import
game/js/shot-staging-and-selftest.js         tabs, ?shot=1..4 staging, ?test=1 self-tests
main.ts                                      hand-in: copies game/ + screenshots/, writes dossier
vendor/makefun-game.ts                       kit library, copied unchanged
screenshots/                                 4 real renders, 1280x720 (first is the cover)
```
