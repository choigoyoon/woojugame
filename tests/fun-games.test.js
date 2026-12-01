import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../js/profile.js';
import { Arcade, PLAY_MODES } from '../js/arcade.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor } from '../js/fun-games.js';

const memory = () => {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('Arcade supports all 8 diverse game modes and freezes inactive modes', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  assert.equal(PLAY_MODES.length, 8);
  for (const mode of ['merge', 'breaker', 'shooter', 'survivor']) {
    assert.equal(app.enter(mode), true, mode);
    app.advance(900);
    assert.ok(app[mode].state.elapsedMs > 0, `${mode} advanced`);
    assert.equal(app.home(false), true, `${mode} returned home`);
    const frozen = app[mode].state.elapsedMs;
    app.advance(1000);
    assert.equal(app[mode].state.elapsedMs, frozen, `${mode} frozen in lobby`);
  }
});

test('PlanetMerge drops orbs, merges matching planets into next tier, and credits shared coins', () => {
  const p = new Profile(memory());
  const g = new PlanetMerge(p, () => 0.2);
  g.setPaused(false);
  g.state.currentTier = 1;
  g.state.nextTier = 1;
  assert.equal(g.drop(360), true);
  for (let i = 0; i < 65; i++) g.advance(25);
  assert.equal(g.drop(360), true);
  for (let i = 0; i < 65; i++) g.advance(25);
  assert.ok(g.state.merges >= 1, 'two tier-1 moons merged into tier-2 Mars');
  assert.ok(g.orbs.some(o => o.tier >= 2));
  assert.ok(p.coins >= 3);
});

test('NeonBreaker bounces balls, splits multiball capsules, and chains bomb bricks', () => {
  const p = new Profile(memory());
  const g = new NeonBreaker(p, () => 0.1);
  g.setPaused(false);
  const initialBricks = g.bricks.filter(b => b.hp > 0).length;
  g.drops.push({ x: 360, y: 1088, vy: 200, kind: 'multiball' });
  g.advance(25);
  assert.equal(g.balls.length, 3, 'multiball tripled active balls');
  const bomb = g.bricks.find(b => b.kind === 'bomb');
  g.damageBrick(bomb, bomb.x, bomb.y);
  assert.ok(g.bricks.filter(b => b.hp > 0).length < initialBricks - 2, 'bomb brick triggered 3x3 chain blast');
  assert.ok(p.coins > 0);
});

test('GalaxyShooter evolves weapons to 5-way + homing missiles and defeats UFO boss', () => {
  const p = new Profile(memory());
  const g = new GalaxyShooter(p, () => 0.3);
  g.setPaused(false);
  g.items.push({ x: g.state.x, y: g.state.y, vy: 0, kind: 'power' });
  g.items.push({ x: g.state.x, y: g.state.y, vy: 0, kind: 'power' });
  g.advance(20);
  assert.equal(g.state.power, 3);
  g.spawnBoss();
  const boss = g.enemies.find(e => e.kind === 'boss');
  assert.ok(boss);
  boss.x = g.state.x;
  boss.y = g.state.y - 120;
  boss.hp = 10;
  for (let i = 0; i < 20; i++) g.advance(20);
  assert.equal(g.enemies.some(e => e.kind === 'boss'), false, 'boss destroyed');
  assert.equal(g.state.wave, 2);
  assert.ok(p.coins >= 35);
});

test('StarSurvivor slices swarm with orbiting blades, vacuums XP gems, and levels up', () => {
  const p = new Profile(memory());
  const g = new StarSurvivor(p, () => 0.5);
  g.setPaused(false);
  for (let i = 0; i < 8; i++) {
    g.gems.push({ x: g.state.x + 10, y: g.state.y - 10, value: 2, kind: 'xp' });
  }
  for (let i = 0; i < 15; i++) g.advance(20);
  assert.ok(g.state.level >= 2, 'leveled up from vacuumed XP gems');
  assert.ok(p.coins >= 5);
});

test('GalaxyShooter Nova Bomb boss kill advances wave without infinite boss respawn loop', () => {
  const p = new Profile(memory());
  const g = new GalaxyShooter(p, () => 0.3);
  g.setPaused(false);
  g.state.bossTimerMs = 0;
  g.spawnBoss();
  const boss = g.enemies.find(e => e.kind === 'boss');
  boss.hp = 100;
  g.items.push({ x: g.state.x, y: g.state.y, vy: 0, kind: 'bomb' });
  g.advance(20);
  assert.equal(g.state.wave, 2, 'wave incremented when Nova Bomb killed boss');
  assert.ok(g.state.bossTimerMs >= 19000, 'boss timer reset cleanly');
  g.advance(20);
  assert.equal(g.enemies.some(e => e.kind === 'boss'), false, 'no duplicate boss respawned on next tick');
});

test('StarSurvivor prevents corner spawn telefragging and never skips Elite Golem on multi-kills', () => {
  const p = new Profile(memory());
  let seed = 0;
  const g = new StarSurvivor(p, () => ((seed = (seed + 0.137) % 1)));
  g.setPaused(false);
  // Park player right in top-left corner and spawn 40 mobs across all angles
  g.state.x = 62;
  g.state.y = 172;
  for (let i = 0; i < 40; i++) g.spawnMob();
  for (const m of g.mobs) {
    assert.ok(Math.hypot(m.x - g.state.x, m.y - g.state.y) >= 220, 'mob spawned at safe distance from cornered player');
  }
  // Jump kills from 15 -> 17 (skipping 16 & 18) and verify Elite Golem still spawns!
  g.mobs.length = 0;
  g.state.kills = 17;
  g.spawnMob();
  assert.equal(g.mobs.some(m => m.elite), true, 'Elite Golem spawned even when multi-kill skipped exact modulo');
});

test('Game Over state in all 4 fun modes ignores residual drag/movement inputs until explicit restart()', () => {
  const p = new Profile(memory());
  const merge = new PlanetMerge(p, () => 0.2);
  merge.setPaused(false); merge.state.score = 180; merge.state.over = true;
  assert.equal(merge.drop(360), false);
  assert.equal(merge.state.over, true);
  assert.equal(merge.state.score, 180);
  merge.restart();
  assert.equal(merge.state.over, false);
  assert.equal(merge.state.score, 0);

  const breaker = new NeonBreaker(p, () => 0.2);
  breaker.setPaused(false); breaker.state.score = 220; breaker.state.over = true;
  breaker.steer(420);
  assert.equal(breaker.state.over, true);
  assert.equal(breaker.state.score, 220);

  const shooter = new GalaxyShooter(p, () => 0.2);
  shooter.setPaused(false); shooter.state.score = 450; shooter.state.over = true;
  shooter.moveTo(300, 900);
  assert.equal(shooter.state.over, true);
  assert.equal(shooter.state.score, 450);

  const survivor = new StarSurvivor(p, () => 0.2);
  survivor.setPaused(false); survivor.state.score = 310; survivor.state.over = true;
  survivor.move(0, 0);
  survivor.move(1, 0);
  assert.equal(survivor.state.over, true, 'idle or held movement must never wipe Game Over');
  assert.equal(survivor.state.score, 310);
});

test('PlanetMerge Tier-7 Supernova awards jackpot once without spawning duplicate orb or overwriting callout, and GalaxyShooter homing ignores rear enemies', () => {
  const p = new Profile(memory());
  const merge = new PlanetMerge(p, () => 0.2);
  merge.setPaused(false);
  merge.orbs.push({ id: 1, tier: 7, x: 300, y: 900, vx: 10, vy: 0, r: 132, ageMs: 500, angle: 0 });
  merge.orbs.push({ id: 2, tier: 7, x: 420, y: 900, vx: -10, vy: 0, r: 132, ageMs: 500, angle: 0 });
  const beforeCoins = p.coins;
  merge.advance(10);
  const evts = merge.takeEvents();
  assert.equal(merge.orbs.length, 0, 'two Tier-7 supernova stars annihilate cleanly');
  assert.equal(merge.state.score, 1500);
  assert.equal(p.coins - beforeCoins, 50);
  assert.equal(evts.length, 1);
  assert.deepEqual(evts[0].callout, ['★ 초신성 대폭발! ★', '#fde047']);

  const shooter = new GalaxyShooter(p, () => 0.3);
  shooter.setPaused(false);
  shooter.enemies.push({ kind: 'fighter', x: 360, y: 1300, vx: 0, vy: 100, hp: 20, maxHp: 20, r: 32, shootMs: 999, hitMs: 0, phase: 0 });
  shooter.bullets.push({ x: 360, y: 900, vx: 0, vy: -720, dmg: 18, homing: true });
  shooter.advance(20);
  assert.ok(shooter.bullets[0].vy < -700, 'homing missile must not U-turn toward enemies already behind player');
});
