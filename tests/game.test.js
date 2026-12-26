import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION, CONFIG, MODE } from '../js/config.js';
import { Game } from '../js/game.js';
import { actionAt, toGamePoint } from '../js/input.js';

const coreGame = (random = Math.random) => new Game(random, { events: false });

function climb(game) {
  return game.act(game.state.facing === game.nextDirection ? ACTION.CLIMB : ACTION.TURN);
}

test('core stair action starts ready with full urgency gauge; only released arcade features are enabled', () => {
  const game = coreGame(() => 0.5);
  assert.equal(game.state.mode, MODE.PLAYING);
  assert.equal(game.state.facing, game.nextDirection);
  assert.equal(game.state.step, 0);
  assert.equal(game.state.gauge, 1);
  assert.equal(CONFIG.features.brake, true);
  assert.equal(CONFIG.features.puzzle, true);
  assert.equal(CONFIG.features.shop, true);
  assert.equal(CONFIG.features.pwa, true);
  assert.ok(Object.values(game.state.future).every((value) => value === null));
});

test('Infinite Stairs 1-tap turn+climb: TURN flips facing AND climbs 1 step immediately; ten and twenty steps award exact coin bonuses', () => {
  // Force a corner at step 3 (openingStraightSteps === 2, random() === 0 < turnChance)
  const game = coreGame(() => 0);
  assert.equal(game.act(ACTION.CLIMB).step, 1);
  assert.equal(game.act(ACTION.CLIMB).step, 2);
  // Step 3 turns to the opposite direction! Single ACTION.TURN must flip facing AND climb to step 3 in 1 tap!
  assert.notEqual(game.state.facing, game.nextDirection);
  const prevFacing = game.state.facing;
  const turnJump = game.act(ACTION.TURN);
  assert.equal(turnJump.type, 'jump');
  assert.equal(turnJump.turned, true);
  assert.equal(game.state.facing, -prevFacing);
  assert.equal(game.state.step, 3);
  assert.equal(game.state.coins, 3);

  const g2 = coreGame();
  for (let n = 1; n <= 20; n += 1) {
    const event = climb(g2);
    assert.equal(g2.state.step, n);
    assert.equal(g2.state.coins, n + Math.floor(n / 10) * 5);
    assert.equal(event.bonus, n % 10 === 0 ? 5 : 0);
  }
});

test('urgency gauge stays full at step 0, drains faster at higher floors, refills on climb, and collapses run to step 0 on timeout while keeping coins & best', () => {
  const gLow = new Game(() => 0.5);
  gLow.advance(5000);
  assert.equal(gLow.state.gauge, 1, 'gauge never drains before first step');

  climb(gLow);
  assert.equal(gLow.state.step, 1);
  gLow.advance(600);
  const lowAfter600 = gLow.state.gauge;
  assert.ok(lowAfter600 < 1 && lowAfter600 > 0.7);

  // High altitude drains faster than low altitude
  const gHigh = new Game(() => 0.5, { events: false });
  for (let i = 0; i < 160; i += 1) climb(gHigh);
  gHigh.state.gauge = 1;
  gHigh.advance(600);
  assert.ok(gHigh.state.gauge < lowAfter600 - 0.12, 'higher floor drains urgency gauge significantly faster');

  // Climbing refills the gauge
  const beforeClimb = gHigh.state.gauge;
  climb(gHigh);
  assert.ok(gHigh.state.gauge > beforeClimb + 0.15, 'climbing a step refills urgency gauge');

  // Hesitating until gauge hits 0 collapses the staircase back to step 0 while preserving earned coins and all-time best
  const savedCoins = gLow.state.coins;
  for (let i = 0; i < 14; i += 1) climb(gLow);
  const earnedCoins = gLow.state.coins;
  const bestStep = gLow.state.best;
  assert.ok(earnedCoins > savedCoins && bestStep >= 15);
  gLow.state.mode = MODE.PLAYING;
  gLow.advance(6000);
  const evs = gLow.takeEvents();
  assert.ok(evs.some((e) => e.type === 'collapse'), 'emits collapse event when gauge hits 0');
  assert.equal(gLow.state.step, 0, 'collapses current climb back to floor 0');
  assert.equal(gLow.state.coins, earnedCoins, 'preserves earned coins');
  assert.equal(gLow.state.best, bestStep, 'preserves best floor record');
  assert.equal(gLow.state.gauge, 1, 'resets gauge to full for immediate retry');
});

test('wrong button (CLIMB on corner OR TURN on straight) keeps coins and position, resets combo, and recovers at 1000ms', () => {
  const game = coreGame();
  for (let n = 0; n < 12; n += 1) climb(game);
  const { coins, step } = game.state;
  const current = game.current;
  const wrongAction = game.state.facing === game.nextDirection ? ACTION.TURN : ACTION.CLIMB;
  assert.equal(game.act(wrongAction).type, 'stumble');
  assert.equal(game.current, current);
  assert.equal(game.state.step, step);
  assert.equal(game.state.coins, coins);
  assert.equal(game.state.combo, 0);
  assert.equal(game.act(ACTION.TURN), null);
  assert.equal(game.act(ACTION.CLIMB), null);
  game.advance(999);
  assert.equal(game.state.mode, MODE.STUMBLE);
  game.advance(1);
  assert.equal(game.state.mode, MODE.PLAYING);
  assert.equal(game.state.step, step); // Blocked presses must not be replayed.
  climb(game);
  assert.equal(game.state.coins, coins + 1);
  assert.equal(game.state.combo, 1);
});

test('background time and input do not alter the game, drain gauge, or expire a stumble', () => {
  const game = coreGame();
  // Step 1 is always straight ahead (openingStraightSteps = 2), so ACTION.TURN immediately stumbles!
  assert.equal(game.act(ACTION.TURN).type, 'stumble');
  game.advance(300);
  const gaugeBeforePause = game.state.gauge;
  game.setPaused(true);
  game.advance(100_000);
  assert.equal(game.act(ACTION.TURN), null);
  assert.equal(game.state.stumbleRemainingMs, 700);
  assert.equal(game.state.elapsedMs, 300);
  assert.equal(game.state.gauge, gaugeBeforePause);
  game.setPaused(false); game.advance(700);
  assert.equal(game.state.mode, MODE.PLAYING);
});

test('every same-frame action is processed in order without animation locking', () => {
  const game = coreGame();
  for (let n = 0; n < 200; n += 1) climb(game); // No advance/render between inputs.
  assert.equal(game.state.step, 200);
  assert.equal(game.state.coins, 300);
  assert.equal(game.metrics.received, game.metrics.accepted);
  assert.equal(game.metrics.blocked, 0);
  assert.equal(game.state.mode, MODE.PLAYING);
  assert.ok(Object.values(game.state.future).every((value) => value === null));
});

test('10,000 steps reuse a fixed pool and every platform remains reachable inside the screen', () => {
  let seed = 7;
  const game = coreGame(() => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32));
  for (let n = 0; n < 20; n += 1) climb(game);
  const pool = new Set(game.steps);
  for (let n = 0; n < 10_000; n += 1) {
    assert.equal(Math.abs(game.next.x - game.current.x), CONFIG.stairs.stepX);
    assert.equal(game.current.y - game.next.y, CONFIG.stairs.stepY);
    assert.ok(game.next.column >= CONFIG.stairs.minColumn && game.next.column <= CONFIG.stairs.maxColumn);
    climb(game);
    assert.equal(game.steps.length, CONFIG.stairs.ahead + CONFIG.stairs.behind + 1);
    assert.ok(game.steps.every((step) => pool.has(step)));
  }
  assert.equal(game.state.coins, 15_030);
});

test('invalid actions and invalid time cannot corrupt state', () => {
  const game = coreGame();
  const before = game.snapshot();
  game.act('shop'); game.advance(NaN); game.advance(-100); game.advance(Infinity);
  assert.deepEqual(game.snapshot(), before);
});

test('hit testing uses the full bottom 22 percent after scaling and centering', () => {
  for (const scale of [0.3, 0.5, 0.75, 1]) {
    const bounds = { left: 50, top: 48, width: 720 * scale, height: 1280 * scale };
    const point = (x, y) => toGamePoint(bounds.left + x * scale, bounds.top + y * scale, bounds);
    assert.equal(actionAt(point(1, 1000)), ACTION.TURN);
    assert.equal(actionAt(point(719, 1279)), ACTION.CLIMB);
    assert.equal(actionAt(point(360, 1100)), ACTION.CLIMB);
    assert.equal(actionAt(point(180, 990)), null);
    assert.equal(actionAt(point(-1, 1100)), null);
    assert.equal(actionAt(point(720, 1100)), null);
    assert.equal(actionAt(point(360, 1280)), null);
  }
});

test('fast climbs ascend the scale across both straight and turn-climb steps; pauses and slow climbs restart it', () => {
  const game = coreGame();
  for (let n = 0; n < 20; n += 1) {
    const event = climb(game);
    assert.equal(event.noteIndex, Math.min(n, 7));
    game.advance(125);
  }
  game.advance(CONFIG.rhythm.chainWindowMs);
  assert.equal(climb(game).noteIndex, 0);
  game.setPaused(true); game.advance(20_000); game.setPaused(false);
  assert.equal(climb(game).noteIndex, 0);
});

test('star eyes start at ten; dizziness overrides them and recovery resets the melody', () => {
  const game = coreGame();
  for (let n = 0; n < 9; n += 1) climb(game);
  assert.equal(game.expression, 'smile');
  climb(game);
  assert.equal(game.expression, 'star');
  const wrongAction = game.state.facing === game.nextDirection ? ACTION.TURN : ACTION.CLIMB;
  game.act(wrongAction);
  assert.equal(game.expression, 'dizzy');
  game.advance(CONFIG.rules.stumbleMs);
  assert.equal(game.expression, 'smile');
  assert.equal(climb(game).noteIndex, 0);
});
