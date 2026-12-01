import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION, CONFIG, MODE, AGE_BANDS, AGE_PRESETS, ageRules } from '../js/config.js';
import { Profile } from '../js/profile.js';
import { Arcade } from '../js/arcade.js';
import { Game } from '../js/game.js';
import { CampaignBattle, validCheckpoint } from '../js/campaign.js';
import { Runner } from '../js/runner.js';
import { Plaza } from '../js/plaza.js';
import { Center } from '../js/center.js';
import { Lobby } from '../js/lobby.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

function climbOne(game) {
  if (game.state.facing !== game.nextDirection) game.act(ACTION.TURN);
  return game.act(ACTION.CLIMB);
}

test('Profile persists ageBand, isolates corrupt primary saves, and normalizes malformed activeRun safely', () => {
  const store = memoryStorage();
  const p = new Profile(store);
  assert.equal(p.ageBand, '9-10');
  assert.equal(p.data.activeRun, null);
  assert.equal(p.setAgeBand('invalid'), false);
  assert.equal(p.setAgeBand('7-8'), true);
  p.credit(240);

  const reopened = new Profile(store);
  assert.equal(reopened.ageBand, '7-8');
  assert.equal(reopened.coins, 240);

  // Corrupt primary is isolated to .corrupt while .backup restores wallet and ageBand
  store.setItem(CONFIG.arcade.storageKey, '{corrupt-json');
  const recovered = new Profile(store);
  assert.equal(recovered.status, 'recovered');
  assert.equal(recovered.coins, 240);
  assert.equal(recovered.ageBand, '7-8');
  assert.equal(store.getItem(CONFIG.arcade.storageKey + '.corrupt'), '{corrupt-json');

  // Malformed activeRun never discards wallet
  const raw = JSON.parse(store.getItem(CONFIG.arcade.storageKey + '.backup'));
  raw.activeRun = { mode: 'unknown-mode', updatedAt: -5, state: 'bad' };
  store.setItem(CONFIG.arcade.storageKey, JSON.stringify(raw));
  const sanitized = new Profile(store);
  assert.equal(sanitized.coins, 240);
  assert.equal(sanitized.data.activeRun, null);
});

test('6-axis age presets scale speed, brake timing, math gates, decoys, paddle width, and boss HP while keeping checkpoints valid', () => {
  const banned = /교육|훈련|집중력|치료|학습|선생님/;
  for (const band of AGE_BANDS) {
    assert.ok(!banned.test(AGE_PRESETS[band].label));
    assert.ok(!banned.test(AGE_PRESETS[band].badge));
    assert.ok(!banned.test(AGE_PRESETS[band].summary));
  }

  const measureBand = band => {
    const store = memoryStorage();
    const p = new Profile(store);
    p.setAgeBand(band);
    const app = new Arcade(p, () => 0);

    // 1. Stairs brake warning window
    app.enter('stairs');
    for (let i = 0; i < 15; i++) climbOne(app.stairs);
    assert.equal(app.stairs.state.mode, MODE.BRAKE_WARNING);
    const brakeWarn = app.stairs.state.brakeRemainingMs;

    // 2. Battle boss HP, round-0 gate, and checkpoint validity
    const b = new CampaignBattle(() => 0.35, p);
    b.setPaused(false);
    const gate = b.createGate();
    b.advance(500);
    const cpValid = validCheckpoint(p.data.progress.battle.checkpoint, b.state, b.progress);

    // 3. Runner scroll distance over 2s
    const r = new Runner(p);
    r.setPaused(false);
    r.advance(2000);

    // 4. Plaza workbench decoy count + checkpoint validity
    const plaza = new Plaza(p);
    plaza.save();
    const plazaRestored = new Plaza(new Profile(store));

    return {
      brakeWarn,
      bossHp: b.rules.bossHp,
      gate,
      cpValid,
      runnerDist: r.state.distance,
      plazaItems: plaza.items.active.length,
      plazaRecovered: plazaRestored.recovered,
      paddleWidth: app.breaker.paddleWidth,
      clueRadius: ageRules(p).clueRadius,
    };
  };

  const young = measureBand('7-8');
  const mid = measureBand('9-10');
  const ace = measureBand('11');

  assert.ok(young.brakeWarn > mid.brakeWarn && mid.brakeWarn > ace.brakeWarn);
  assert.equal(mid.brakeWarn, 500);
  assert.ok(young.bossHp < mid.bossHp && mid.bossHp < ace.bossHp);
  assert.ok(young.gate.options.every(o => o.op === '+'));
  assert.equal(young.gate.speedMultiplier, 0.75);
  assert.equal(young.cpValid, true);
  assert.equal(mid.cpValid, true);
  assert.equal(ace.cpValid, true);
  assert.ok(young.runnerDist < mid.runnerDist && mid.runnerDist < ace.runnerDist);
  assert.ok(young.plazaItems < mid.plazaItems && mid.plazaItems < ace.plazaItems);
  assert.equal(young.plazaRecovered, false);
  assert.equal(mid.plazaRecovered, false);
  assert.equal(ace.plazaRecovered, false);
  assert.ok(young.paddleWidth > mid.paddleWidth && mid.paddleWidth > ace.paddleWidth);
  assert.ok(young.clueRadius > mid.clueRadius && mid.clueRadius > ace.clueRadius);
});

test('activeRun checkpoints interrupted Stairs and Fun runs across reloads and clears on completion or dismiss', () => {
  const store = memoryStorage();
  const p = new Profile(store);
  const app = new Arcade(p, () => 0.42);

  // Climb 12 steps in Stairs and simulate tab backgrounding (setPaused(true))
  assert.equal(app.enter('stairs'), true);
  for (let i = 0; i < 12; i++) climbOne(app.stairs);
  assert.equal(app.stairs.state.step, 12);
  app.setPaused(true);
  assert.equal(p.data.activeRun?.mode, 'stairs');
  assert.equal(p.data.activeRun?.state.count, 12);

  // Fresh browser session: Lobby starts with step 0 until Resume Banner is tapped
  const p2 = new Profile(store);
  const app2 = new Arcade(p2, () => 0.42);
  assert.equal(app2.stairs.state.step, 0);
  assert.equal(p2.data.activeRun?.mode, 'stairs');
  assert.equal(app2.resumeRun(), true);
  assert.equal(app2.mode, 'stairs');
  assert.equal(app2.stairs.state.step, 12);
  climbOne(app2.stairs);
  assert.equal(app2.stairs.state.step, 13);

  // Fun mode (NeonBreaker) mid-run checkpoint & resume across reload, then clear on game over
  app2.advance(900);
  assert.equal(app2.home(), true);
  assert.equal(app2.enter('breaker'), true);
  for (let t = 0; t < 1200; t += 50) app2.advance(50);
  app2.breaker.state.score = 340;
  assert.equal(app2.home(), true);
  assert.equal(p2.data.activeRun?.mode, 'breaker');

  const p3 = new Profile(store);
  const app3 = new Arcade(p3, () => 0.42);
  assert.equal(app3.resumeRun(), true);
  assert.equal(app3.mode, 'breaker');
  assert.equal(app3.breaker.state.score, 340);

  // Game over automatically clears activeRun
  app3.breaker.balls.length = 0;
  app3.breaker.state.lives = 1;
  app3.advance(50);
  assert.equal(app3.breaker.state.over, true);
  assert.equal(p3.data.activeRun, null);
});

test('Parents Center dashboard switches ageBand and Lobby describes active runs for all 8 modes', async () => {
  const store = memoryStorage();
  const p = new Profile(store);
  const app = new Arcade(p, () => 0.4);
  const noopCtx = {
    canvas: { width: 720, height: 1280 },
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, roundRect() {}, rect() {}, clip() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, fillText() {}, strokeText() {},
    drawImage() {}, setTransform() {}, measureText: t => ({ width: String(t).length * 12 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  const center = new Center(noopCtx, p);
  center.open('parents');
  const answer = String(center.a * center.b);
  for (const ch of answer) await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');

  const res = await center.action('age-11');
  assert.equal(res?.ageChanged, true);
  assert.equal(p.ageBand, '11');
  app.applyAgeBand();
  assert.equal(app.battle.rules.bossHp, Math.round(600 * 1.2));

  const lobby = new Lobby(noopCtx, p, app);
  for (const mode of ['stairs', 'battle', 'runner', 'plaza', 'merge', 'breaker', 'shooter', 'survivor']) {
    const desc = lobby.describeActiveRun({ mode, updatedAt: 1, state: { count: 18, score: 500, wave: 2, level: 3 } });
    assert.ok(desc.length > 4, mode);
  }
});
