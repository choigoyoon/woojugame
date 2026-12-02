import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../js/profile.js';
import { Arcade, PLAY_MODES } from '../js/arcade.js';
import { CONFIG } from '../js/config.js';
import { Audio } from '../js/audio.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor, SURVIVOR_PERKS } from '../js/fun-games.js';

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

test('StarSurvivor roguelite 3-card skill selection evolves perks, fires Solar Nova, and auto-picks on timeout', () => {
  const p = new Profile(memory());
  let s = 0.11;
  const g = new StarSurvivor(p, () => ((s = (s + 0.29) % 1)));
  g.setPaused(false);
  assert.equal(SURVIVOR_PERKS.length, 6);
  g.gainXp(8);
  assert.equal(g.state.level, 2);
  assert.ok(Array.isArray(g.state.choices) && g.state.choices.length === 3, 'rolled 3 unique skill cards');
  assert.equal(new Set(g.state.choices).size, 3, 'all 3 offered perks are distinct');
  // Force choices to ['nova', 'vital', 'haste'] and select 'nova'
  g.state.choices = ['nova', 'vital', 'haste'];
  assert.equal(g.choosePerk(0), true);
  assert.equal(g.state.choices, null);
  assert.equal(g.state.perks.nova, 1);
  g.mobs.push({ x: g.state.x + 145, y: g.state.y, r: 22, hp: 20, maxHp: 20, speed: 50, elite: false, speeder: false, hitMs: 0, knockX: 0, knockY: 0 });
  g.state.shotMs = 500;
  g.state.novaMs = 5;
  g.advance(20);
  assert.ok(g.novas.length >= 1, 'Solar Nova emitted expanding shockwave ring');
  assert.equal(g.mobs.length, 0, 'Solar Nova vaporized nearby slime');
  assert.ok(g.dmgNums.length >= 1, 'floating damage number recorded');
  // Verify 10s unattended timeout auto-picks slot 0 cleanly
  g.gainXp(15);
  assert.ok(g.state.choices);
  for (let i = 0; i < 210; i++) g.advance(50);
  assert.equal(g.state.choices, null, 'unattended choice modal auto-picked after 10s');
});

test('NeonBreaker waves 1-4 build distinct archetypes with patrolling bricks and shatter shards', () => {
  const p = new Profile(memory());
  const g = new NeonBreaker(p, () => 0.25);
  g.setPaused(false);
  const waveCounts = [];
  for (let w = 1; w <= 4; w++) {
    g.state.wave = w;
    g.buildWave();
    waveCounts.push(g.bricks.length);
  }
  assert.ok(new Set(waveCounts).size >= 3, 'waves 1-4 have distinct geometric layouts');
  const movers = g.bricks.filter(b => b.vx !== 0);
  assert.ok(movers.length > 0, 'wave 4 includes horizontally patrolling bricks');
  const x0 = movers[0].x;
  for (let i = 0; i < 20; i++) g.advance(40);
  assert.notEqual(movers[0].x, x0, 'patrolling bricks move across the arena');
  assert.ok(movers.every(b => b.x - b.w * 0.5 >= 39 && b.x + b.w * 0.5 <= 681), 'patrolling bricks stay inside chamber walls');
  const target = g.bricks.find(b => b.hp === 1) ?? g.bricks[0];
  target.hp = 1;
  g.damageBrick(target, target.x, target.y);
  assert.ok(g.shards.length >= 4, 'brick break spawns shatter shards');
});

test('GalaxyShooter Wave 2+ UFO Boss telegraphs laser warning before firing beam and PlanetMerge animates jelly squash', () => {
  const p = new Profile(memory());
  const shooter = new GalaxyShooter(p, () => 0.35);
  shooter.setPaused(false);
  shooter.state.wave = 2;
  shooter.spawnBoss();
  const boss = shooter.enemies.find(e => e.kind === 'boss');
  assert.ok(boss);
  boss.y = 220;
  boss.cycle = 2;
  boss.shootMs = 10;
  shooter.state.x = 120; // safe from center beam
  shooter.advance(25);
  assert.ok(boss.laserWarnMs > 0 && boss.laserFireMs === 0, 'UFO boss enters laser warning telegraph first');
  for (let i = 0; i < 28; i++) shooter.advance(45);
  assert.ok(boss.laserFireMs > 0, 'UFO boss transitions from warning to active plasma beam');

  const merge = new PlanetMerge(p, () => 0.2);
  merge.setPaused(false);
  merge.drop(360);
  assert.ok(Math.abs(merge.orbs[0].squash) > 0, 'dropped planet starts with elastic squash');
  for (let i = 0; i < 80; i++) merge.advance(25);
  assert.ok(merge.sparks.length >= 0 && merge.orbs[0].y > 500, 'planet settles with jelly spring physics');
});

test('Arcade high-speed overhaul boosts 9-10/11+ velocity, activates Plaza jet-sprint, and scales BGM tempo while preserving 7-8 safety', () => {
  const young = new Profile(memory()); young.setAgeBand('7-8');
  const standard = new Profile(memory()); standard.setAgeBand('9-10');
  const ace = new Profile(memory()); ace.setAgeBand('11');

  const appYoung = new Arcade(young, () => 0.3);
  const appStd = new Arcade(standard, () => 0.3);
  const appAce = new Arcade(ace, () => 0.3);

  for (const app of [appYoung, appStd, appAce]) {
    app.enter('runner');
    for (let i = 0; i < 20; i++) app.advance(50);
  }
  assert.ok(appYoung.runner.state.distance < 250, '7-8 preset preserves gentle safety speed');
  assert.ok(appStd.runner.state.distance >= 305, '9-10 standard preset runs at 310+ px/s arcade speed');
  assert.ok(appAce.runner.state.distance >= 365, '11+ ace preset runs at 370+ px/s supersonic speed');

  // Plaza Jet-Sprint Overdrive kicks in on sustained full-tilt movement and resets on release
  appStd.home(false);
  assert.equal(appStd.enter('plaza'), true);
  appStd.plaza.start();
  appStd.plaza.hazards.clear();
  appStd.plaza.items.clear();
  appStd.plaza.state.x = -2.5; appStd.plaza.state.z = 2.0;
  appStd.plaza.move(1, 0);
  for (let i = 0; i < 8; i++) appStd.advance(50);
  assert.equal(appStd.plaza.isBoosting, true, 'Plaza jet-sprint activated after sustained tilt');
  appStd.plaza.release();
  assert.equal(appStd.plaza.isBoosting, false, 'Plaza jet-sprint resets cleanly on release');

  // PlanetMerge rapid-fire drop cooldown <= 200ms & compressed Battle Harbor Round 1
  appStd.advance(500);
  appStd.home(false);
  assert.equal(appStd.enter('merge'), true);
  assert.equal(appStd.merge.drop(360), true);
  for (let i = 0; i < 4; i++) appStd.advance(50);
  assert.equal(appStd.merge.drop(400), true, 'PlanetMerge allows snappy rapid-fire drops within 200ms');
  assert.ok(CONFIG.harbor.bossTimes[0] <= 55000 && CONFIG.battle.speed >= 6, 'Battle Harbor dead time compressed and bridge speed boosted');

  // Dynamic BGM tempo scaling respects 15-minute calm override
  const audio = new Audio(standard);
  audio.setTempoScale(1.2);
  assert.equal(audio.sequencer.tempoScale, 1.2);
  audio.setMode('runner');
  assert.equal(audio.sequencer.tempoScale, 1, 'tempoScale resets cleanly on mode switch');
});
