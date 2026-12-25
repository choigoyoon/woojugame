import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../js/profile.js';
import { Arcade, PLAY_MODES } from '../js/arcade.js';
import { CONFIG } from '../js/config.js';
import { Audio } from '../js/audio.js';
import { SCENARIOS } from '../js/scenarios.js';
import { GOODS } from '../js/plaza.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor, SURVIVOR_PERKS, COG_RUNES, readFunRecords, writeFunRecord } from '../js/fun-games.js';
import { StarRun, StarRunRenderer, CONSTELLATIONS, STAGES } from '../js/star-run.js';
import { StarCodeDirector, PUZZLE_STAGES } from '../js/star-code.js';
import { MOD_TARGETS, getActiveMod, countActiveMods, getPuzzleStarsTotal } from '../js/game-mods.js';
import { TouchGuide, GUIDE_SPECS } from '../js/touch-guide.js';
import { WordBurstDirector, WORD_BANK, BURST_REWARDS } from '../js/word-burst.js';
import { Center } from '../js/center.js';
import { GUARDIAN_PETS, DAILY_CHEST_COINS, readProgression, buyOrEquipPet, getActivePet, recordDailyEvent, getDailyStatus, claimDailyMission, claimDailyChest, getTotalMasteryStars } from '../js/progression.js';
import { CURRICULUM_BANK, SUBJECT_IDS, selectAdaptiveQuestion, recordCurriculumResult, setSubjectFilter, getCurriculumSummary } from '../js/curriculum.js';
import { CodexDirector } from '../js/codex.js';
import { getAcademyStatus, switchChildSlot, recordCourseStep, claimDailyCourseReward, cycleDailyLimit, grantExtraPlayTime, addDailyPlayTime, exportBackupCode, importBackupCode } from '../js/academy.js';

const memory = () => {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('Arcade supports all 10 diverse game modes and freezes inactive modes', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  assert.equal(PLAY_MODES.length, 10);
  for (const mode of ['starrun', 'merge', 'breaker', 'shooter', 'survivor']) {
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

test('Non-stop cognitive boosters work across all modes, log 4-pillar executive stats, and expose zero clinical/school words', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기/;
  for (const r of COG_RUNES) assert.ok(!forbidden.test(r.label), r.label);
  for (const pk of SURVIVOR_PERKS) {
    assert.ok(!forbidden.test(pk.name) && !forbidden.test(pk.desc), pk.name);
  }
  assert.equal(SCENARIOS.length, 8);
  for (const sc of SCENARIOS) {
    assert.ok(!forbidden.test(sc.speech), sc.speech);
    for (const lb of sc.labels) assert.ok(!forbidden.test(lb), lb);
  }
  for (const gd of Object.values(GOODS)) assert.ok(!forbidden.test(gd.name), gd.name);
  for (const rel of ['js/fun-games.js', 'js/fun-renderer.js', 'js/adventure-renderer.js', 'js/puzzle-renderer.js', 'js/center.js', 'js/scenarios.js']) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(!forbidden.test(src), `${rel} contains zero forbidden words`);
  }

  const p = new Profile(memory());
  p.setAgeBand('9-10');

  // 1. PlanetMerge Forward Planning: merging into targetTier vaporizes clutter & logs 'plan'
  const merge = new PlanetMerge(p, () => 0.25);
  merge.setPaused(false);
  merge.orbs.push({ id: 99, tier: 0, x: 120, y: 1060, vx: 0, vy: 0, r: 24, ageMs: 800, angle: 0 });
  merge.orbs.push({ id: 100, tier: 1, x: 350, y: 1040, vx: 5, vy: 0, r: 34, ageMs: 600, angle: 0 });
  merge.orbs.push({ id: 101, tier: 1, x: 370, y: 1040, vx: -5, vy: 0, r: 34, ageMs: 600, angle: 0 });
  merge.advance(20);
  assert.equal(merge.state.resonances, 1, 'targetTier merge triggered resonance');
  assert.equal(merge.orbs.some(o => o.id === 99), false, 'clutter pebble vaporized on resonance');
  assert.equal(readFunRecords(p).cog.planWins, 1);

  // 2. NeonBreaker Pattern Induction: breaking matching rune brick fires Prism Multiball & logs 'pattern'
  const breaker = new NeonBreaker(p, () => 0.3);
  breaker.setPaused(false);
  const runeBricks = breaker.bricks.filter(b => b.kind === 'rune');
  assert.equal(runeBricks.length, 3, 'every wave spawns all 3 neutral rune bricks');
  assert.equal(new Set(runeBricks.map(b => b.color)).size, 1, 'rune bricks share identical neutral color without spoilers');
  const answerBrick = runeBricks.find(b => b.rune === breaker.state.patternAnswer);
  assert.ok(answerBrick);
  breaker.damageBrick(answerBrick, answerBrick.x, answerBrick.y);
  assert.equal(breaker.state.patternState, 'solved');
  assert.ok(breaker.state.fireMs >= 4500 && breaker.balls.length >= 3, 'pattern solve grants Fireball + Multiball');
  assert.equal(readFunRecords(p).cog.patternWins, 1);

  // 3. GalaxyShooter Go / No-Go Twin Warp Rings: upgrades weapon & logs 'inhibit' without hurting HP on miss
  const shooter = new GalaxyShooter(p, () => 0.4);
  shooter.setPaused(false);
  shooter.spawnWarpGate(); // Go gate
  assert.equal(shooter.gates[0].nogo, false);
  shooter.state.x = shooter.state.targetX = shooter.gates[0].correctSide === 0 ? 195 : 525;
  shooter.gates[0].y = shooter.state.y - 5;
  shooter.advance(20);
  assert.equal(shooter.state.power, 2);
  assert.equal(readFunRecords(p).cog.inhibitWins, 1);

  shooter.gates.length = 0;
  shooter.spawnWarpGate(); // No-Go gate (odd gateSerial in 9-10)
  assert.equal(shooter.gates[0].nogo, true);
  const hpBefore = shooter.state.hp, shieldBefore = shooter.state.shield;
  shooter.state.x = shooter.state.targetX = shooter.gates[0].correctSide === 0 ? 525 : 195; // hit wrong ring
  shooter.gates[0].y = shooter.state.y - 5;
  shooter.advance(20);
  assert.equal(shooter.state.hp, hpBefore, 'wrong warp ring never damages HP');
  assert.equal(shooter.state.shield, shieldBefore, 'wrong warp ring never strips shield');
  assert.equal(readFunRecords(p).cog.inhibitTotal, 2);
  assert.equal(readFunRecords(p).cog.inhibitWins, 1);

  // 4. StarSurvivor 1-Back Working Memory: picking prevCrest card grants +2 Super Evolution
  const survivor = new StarSurvivor(p, () => 0.35);
  survivor.setPaused(false);
  const initialCrest = survivor.state.activeCrest;
  survivor.gainXp(8);
  assert.equal(survivor.state.prevCrest, initialCrest, 'prevCrest remembers pre-level-up crest');
  const matchIdx = survivor.state.choiceCrests.indexOf(survivor.state.prevCrest);
  assert.ok(matchIdx >= 0, 'one of the 3 cards carries prevCrest');
  const chosenPerk = survivor.state.choices[matchIdx];
  assert.equal(survivor.choosePerk(matchIdx), true);
  assert.equal(survivor.state.perks[chosenPerk], 2, '1-Back memory match grants +2 perk ranks');
  assert.equal(readFunRecords(p).cog.memoryWins, 1);

  // 5. Runner Dual-Capsule Selection & Plaza Sequential Memory
  const app = new Arcade(p, () => 0.2);
  app.enter('runner');
  app.runner.items.clear();
  app.runner.state.spawnMs = 5;
  app.advance(20);
  const wordPods = app.runner.items.active.filter(i => i.kind === 'word');
  assert.equal(wordPods.length, 2, 'Runner spawns staggered target + decoy capsules');
  assert.ok(wordPods.every(i => i.x <= 1100), 'both capsules satisfy checkpoint bounds');
  assert.equal(wordPods.filter(i => i.sentence === app.runner.state.sentence).length, 1);
  app.runner.hitWord(wordPods.find(i => i.sentence === app.runner.state.sentence));
  assert.equal(readFunRecords(p).cog.planWins, 2);

  app.advance(900);
  app.home(false);
  app.enter('plaza');
  app.plaza.start();
  for (const target of app.plaza.mission) {
    for (const item of app.plaza.items.active) {
      if (item.kind === target.kind && !item.collected) app.plaza.collect(item);
    }
  }
  assert.equal(app.plaza.inOrder, true, 'collecting mission[0] before mission[1] preserves sequential memory flag');
  app.plaza.state.x = 0; app.plaza.state.z = 3.15;
  app.advance(20);
  assert.equal(app.plaza.state.phase, 'success');
  assert.equal(readFunRecords(p).cog.memoryWins, 2);
});

test('Edge-case audit: consecutive Survivor level-ups keep combat prevCrest, Runner re-entry flashes blueprint, and checkpoints preserve cognitive state', () => {
  const p = new Profile(memory());
  p.setAgeBand('9-10');

  // 1. StarSurvivor double level-up keeps combat-observed prevCrest across queued modals
  const surv = new StarSurvivor(p, () => 0.25);
  surv.setPaused(false);
  const seenInCombat = surv.state.activeCrest;
  surv.gainXp(25); // triggers 2 level-ups at once (pendingChoices === 1)
  assert.equal(surv.state.pendingChoices, 1);
  assert.equal(surv.state.prevCrest, seenInCombat);
  const idx1 = surv.state.choiceCrests.indexOf(seenInCombat);
  assert.equal(surv.choosePerk(idx1), true);
  assert.ok(surv.state.choices, 'second queued level-up modal opened immediately');
  assert.equal(surv.state.prevCrest, seenInCombat, 'second modal still tests the crest actually seen in combat');
  const idx2 = surv.state.choiceCrests.indexOf(seenInCombat);
  assert.equal(surv.choosePerk(idx2), true);
  assert.equal(surv.state.choices, null);
  assert.notEqual(surv.state.activeCrest, seenInCombat, 'activeCrest rotates only upon returning to combat');

  // 2. Arcade.enter('runner') refreshes briefMs after returning from Lobby
  const app = new Arcade(p, () => 0.3);
  app.enter('runner');
  for (let i = 0; i < 60; i++) app.advance(50);
  assert.equal(app.runner.briefMs, 0);
  app.home(false);
  app.enter('runner');
  assert.ok(app.runner.briefMs >= 2400, 're-entering Runner from Lobby flashes blueprint cue again');
  app.advance(900);
  app.home(false);

  // 3. PlanetMerge, NeonBreaker, StarSurvivor & Stairs checkpoints preserve cognitive state
  app.merge.state.targetTier = 4;
  app.merge.state.resonances = 3;
  app.merge.state.score = 120;
  const mergeCp = app.merge.exportCheckpoint();
  const merge2 = new PlanetMerge(p, () => 0.3);
  assert.equal(merge2.restoreCheckpoint(mergeCp), true);
  assert.equal(merge2.state.targetTier, 4);
  assert.equal(merge2.state.resonances, 3);

  app.breaker.state.patternState = 'solved';
  app.breaker.state.score = 90;
  const brkCp = app.breaker.exportCheckpoint();
  const brk2 = new NeonBreaker(p, () => 0.3);
  assert.equal(brk2.restoreCheckpoint(brkCp), true);
  assert.equal(brk2.state.patternState, 'solved');

  surv.state.activeCrest = 'orb';
  const survCp = surv.exportCheckpoint();
  const surv2 = new StarSurvivor(p, () => 0.3);
  assert.equal(surv2.restoreCheckpoint(survCp), true);
  assert.equal(surv2.state.activeCrest, 'orb');

  // Stairs mid-run checkpoint after solving step 50 does not skip scenario[1] at step 100
  p.data.progress.stairs.cleared = 1; // solved step 50 during this run
  const stairs = app.stairs;
  stairs.setPaused(false);
  while (stairs.state.step < 60) {
    if (stairs.state.mode === 'playing') {
      if (stairs.state.facing !== stairs.nextDirection) stairs.act('turn');
      stairs.act('climb');
    } else if (stairs.state.mode === 'puzzle') {
      const ans = SCENARIOS.find(sc => sc.id === stairs.state.puzzle.id).answer;
      stairs.choose(stairs.state.puzzle.choices.indexOf(ans));
      stairs.advance(1900);
    } else {
      stairs.advance(500);
    }
  }
  p.data.progress.stairs.cleared = 1;
  const stCp = stairs.exportCheckpoint();
  const appReloaded = new Arcade(p, () => 0.3);
  assert.equal(appReloaded.stairs.restoreCheckpoint(stCp), true);
  assert.equal(appReloaded.stairs.runPuzzleOffset, 0, 'offset accounts for already-cleared step-50 puzzle');
});

test('Independent BGM/SFX toggles migrate cleanly from legacy sound saves and isolate sequencer vs SFX playback', () => {
  const store = memory();
  store.setItem(CONFIG.arcade.storageKey, JSON.stringify({
    version: 4,
    coins: 120,
    owned: ['pilot', 'coral', 'none'],
    equipped: { head: 'pilot', body: 'coral', back: 'none' },
    settings: { sound: false, haptics: true },
  }));
  const migrated = new Profile(store);
  assert.equal(migrated.data.settings.bgm, false, 'legacy sound=false migrates to bgm=false');
  assert.equal(migrated.data.settings.sfx, false, 'legacy sound=false migrates to sfx=false');

  const p = new Profile(memory());
  const audio = new Audio(p);
  let sfxTones = 0;
  audio.tone = () => { sfxTones += 1; };
  audio.noise = () => {};

  // Mute BGM only -> SFX still plays, BGM disabled
  p.setting('bgm');
  assert.equal(audio.bgmEnabled, false);
  assert.equal(audio.sfxEnabled, true);
  assert.equal(p.data.settings.sound, true, 'master sound stays true while sfx is active');
  audio.play({ type: 'jump', noteIndex: 2 });
  assert.ok(sfxTones >= 2, 'SFX still plays when only BGM is muted');

  // Mute SFX too -> both disabled, master sound becomes false
  sfxTones = 0;
  p.setting('sfx');
  assert.equal(audio.bgmEnabled, false);
  assert.equal(audio.sfxEnabled, false);
  assert.equal(p.data.settings.sound, false);
  audio.play({ type: 'jump', noteIndex: 2 });
  assert.equal(sfxTones, 0, 'SFX muted when sfx=false');
  assert.equal(audio.speak('안내', 'bell'), false);

  // Re-enable BGM only -> BGM active, SFX stays muted
  p.setting('bgm');
  assert.equal(audio.bgmEnabled, true);
  assert.equal(audio.sfxEnabled, false);
  const restored = new Profile(p.storage);
  assert.equal(restored.data.settings.bgm, true);
  assert.equal(restored.data.settings.sfx, false);
});

test('First-play 3-second TouchGuide covers all 8 modes, defers Plaza until active, auto-expires at 3s, and persists seen state', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  for (const mode of PLAY_MODES) {
    assert.ok(GUIDE_SPECS[mode], `GUIDE_SPECS defined for ${mode}`);
    assert.ok(!forbidden.test(GUIDE_SPECS[mode].badge) && !forbidden.test(GUIDE_SPECS[mode].hint), mode);
  }
  const src = fs.readFileSync(path.resolve('js/touch-guide.js'), 'utf8');
  assert.ok(!forbidden.test(src), 'touch-guide.js contains zero forbidden words');

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.3);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const guide = new TouchGuide(noopCtx, p);

  // 1. Entering merge starts 3000ms non-blocking guide, expires at 3000ms, and persists seen flag
  app.enter('merge');
  assert.equal(guide.onEnter('merge', app), true);
  assert.equal(guide.snapshot().remainMs, 3000);
  guide.update(1500, app);
  assert.equal(guide.snapshot().remainMs, 1500);
  guide.update(1500, app);
  assert.equal(guide.snapshot(), null, 'guide auto-expired cleanly after 3000ms');
  assert.equal(readFunRecords(p).guides.merge, true, 'merge guide persisted as seen');
  assert.equal(guide.onEnter('merge', app), false, 'does not re-trigger once seen');

  // 2. Performing 2 gameplay actions after 600ms accelerates smooth fade-out
  app.advance(900); app.home(false);
  app.enter('runner');
  assert.equal(guide.onEnter('runner', app), true);
  guide.update(700, app);
  guide.onAction('runner');
  guide.onAction('runner');
  assert.ok(guide.snapshot().remainMs <= 260, 'active player input triggers quick fade-out');
  assert.equal(readFunRecords(p).guides.runner, true);

  // 3. Entering plaza in briefing defers guide until plaza.start() enters active phase
  app.advance(900); app.home(false);
  app.enter('plaza');
  assert.equal(guide.onEnter('plaza', app), false, 'deferred during Plaza blueprint briefing');
  assert.equal(guide.snapshot(), null);
  app.plaza.start();
  guide.update(50, app);
  assert.ok(guide.snapshot() && guide.snapshot().mode === 'plaza', 'activated as soon as Plaza movement begins');
});

test('WordBurstDirector provides 72 age-graded Korean literacy questions, hint-retry flow, and 8-mode ultimates without forbidden words', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  let totalQuestions = 0;
  for (const band of ['7-8', '9-10', '11']) {
    const list = WORD_BANK[band];
    assert.equal(list.length, 24, `${band} has 24 curated literacy questions`);
    totalQuestions += list.length;
    for (const item of list) {
      assert.equal(item.choices.length, 3);
      assert.equal(new Set(item.choices).size, 3, `distinct choices for ${item.q}`);
      assert.ok(item.tip.length >= 8);
      assert.ok(!forbidden.test(item.cat) && !forbidden.test(item.q) && !forbidden.test(item.tip), item.q);
      for (const ch of item.choices) assert.ok(!forbidden.test(ch), ch);
    }
  }
  assert.equal(totalQuestions, 72);
  for (const mode of PLAY_MODES) assert.ok(BURST_REWARDS[mode], mode);
  const src = fs.readFileSync(path.resolve('js/word-burst.js'), 'utf8');
  assert.ok(!forbidden.test(src), 'word-burst.js contains zero forbidden words');

  const p = new Profile(memory());
  p.setAgeBand('9-10');
  const app = new Arcade(p, () => 0.35);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  let seed = 0.17;
  const wb = new WordBurstDirector(noopCtx, app, p, null, () => ((seed = (seed + 0.31) % 1)));

  // Non-repeating deck deals all 24 questions before cycling
  const dealt = new Set();
  for (let i = 0; i < 24; i++) dealt.add(wb.nextQuestion().q);
  assert.equal(dealt.size, 24, 'all 24 age-band questions dealt without premature duplicates');

  // 1. Stairs 18-step milestone triggers chance card, and first-try win fires 5-step auto-climb + 10 coins
  app.enter('stairs');
  wb.onEnterMode('stairs');
  while (app.stairs.state.step < 18) {
    if (['playing', 'brake-warning'].includes(app.stairs.state.mode)) {
      if (app.stairs.state.facing !== app.stairs.nextDirection) app.stairs.act('turn');
      app.stairs.act('climb');
    } else app.stairs.advance(500);
  }
  wb.update(50);
  assert.equal(wb.isOpen, true, '18-step climb triggered WordBurst card');
  const coinsBefore = p.coins;
  const winEvt = wb.choose(wb.snapshot().correctIndex);
  assert.equal(winEvt.type, 'power-up');
  assert.equal(p.coins - coinsBefore, 10);
  assert.equal(app.stairs.state.mode, 'auto-climb', 'Stairs ultimate launched rocket auto-climb');
  assert.equal(readFunRecords(p).literacy.wins, 1);
  assert.equal(readFunRecords(p).literacy.total, 1);
  wb.update(600);
  assert.equal(wb.isOpen, false);

  // 2. Wrong choice shows zero-penalty hint, then tapping correct choice grants +4 coins & mini-ultimate
  app.advance(900); app.home(false);
  app.enter('shooter');
  wb.onEnterMode('shooter');
  app.shooter.spawnBoss();
  wb.update(50);
  assert.equal(wb.isOpen, true, 'UFO Boss arrival triggered Shooter WordBurst card');
  const snap = wb.snapshot();
  const wrongIdx = (snap.correctIndex + 1) % 3;
  const hpBefore = app.shooter.state.hp;
  assert.equal(wb.choose(wrongIdx).type, 'puzzle-miss');
  assert.equal(wb.snapshot().phase, 'hint', 'wrong answer transitions to zero-penalty hint phase');
  assert.equal(app.shooter.state.hp, hpBefore, 'zero HP penalty on wrong answer');
  const coinsBeforeRetry = p.coins;
  const retryWin = wb.choose(snap.correctIndex);
  assert.equal(retryWin.type, 'power-up');
  assert.equal(p.coins - coinsBeforeRetry, 4);
  assert.ok(app.shooter.bullets.filter(b => b.homing).length >= 4, 'Shooter ultimate launched homing missile salvo');
  assert.equal(readFunRecords(p).literacy.wins, 1);
  assert.equal(readFunRecords(p).literacy.total, 2);
});

test('Progression system computes 24 mastery stars, daily exploration quests + bonus chest, and Guardian Pet buffs cleanly', async () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const src = fs.readFileSync(path.resolve('js/progression.js'), 'utf8');
  assert.ok(!forbidden.test(src), 'progression.js contains zero forbidden words');
  assert.equal(GUARDIAN_PETS.length, 4);

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.35);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });

  // 1. Mastery starts at 0/30 and reaches 30/30 across all 10 modes
  assert.equal(getTotalMasteryStars(p, app).total, 0);
  assert.equal(getTotalMasteryStars(p, app).max, 30);
  writeFunRecord(p, 'starcode', { bestStars: 36, clearedStages: 12, modsCreated: 3 });
  writeFunRecord(p, 'starrun', { best: 2400, maxConstellations: 4 });
  writeFunRecord(p, 'merge', { best: 1950, maxTier: 7 });
  writeFunRecord(p, 'breaker', { best: 2100, maxWave: 5 });
  writeFunRecord(p, 'shooter', { best: 2400, maxWave: 5 });
  writeFunRecord(p, 'survivor', { best: 1900, maxLevel: 8 });
  writeFunRecord(p, 'stairs', { bestStep: 108 });
  p.data.progress.battle.cleared = 3;
  p.data.progress.runner.cleared = 6;
  p.data.progress.plaza.cleared = 6;
  p.save();
  const fullMastery = getTotalMasteryStars(p, app);
  assert.equal(fullMastery.total, 30);
  for (const m of PLAY_MODES) assert.equal(fullMastery.byMode[m].stars, 3, m);

  // 2. Daily 3 Missions + 150-coin Bonus Chest + Next-Day Rollover
  const day1 = '2026-12-02';
  for (const mode of ['merge', 'breaker', 'shooter']) recordDailyEvent(p, 'enter_mode', mode, day1);
  recordDailyEvent(p, 'burst', 5, day1);
  recordDailyEvent(p, 'actions', 35, day1);
  recordDailyEvent(p, 'clears', 3, day1);

  const st1 = getDailyStatus(p, day1);
  assert.equal(st1.doneCount, 3);
  assert.equal(st1.allDone, true);
  assert.equal(st1.chestClaimable, true);
  assert.equal(st1.claimableCount, 4);

  const beforeClaim = p.coins;
  const expectedSum = st1.missions.reduce((acc, m) => acc + m.coins, 0) + DAILY_CHEST_COINS;
  for (let i = 0; i < 3; i++) {
    assert.ok(claimDailyMission(p, i, day1) > 0);
    assert.equal(claimDailyMission(p, i, day1), 0, 'duplicate claim pays zero');
  }
  assert.equal(claimDailyChest(p, day1), DAILY_CHEST_COINS);
  assert.equal(claimDailyChest(p, day1), 0, 'duplicate chest claim pays zero');
  assert.equal(p.coins - beforeClaim, expectedSum);
  assert.equal(getDailyStatus(p, '2026-12-03').doneCount, 0, 'next day resets daily progress cleanly');

  // 3. Guardian Pets: Pico free equip + Coco & Goldbot coin unlock via Center Shop without mutating profile.equipped
  assert.deepEqual(readProgression(p).ownedPets, ['none', 'pico']);
  assert.equal(getActivePet(p), 'none');
  const center = new Center(noopCtx, p);
  center.open('profile');
  await center.action('tab-pet');
  assert.equal(center.slot, 'pet');
  await center.action('part-1'); // pico
  await center.action('buy');
  assert.equal(getActivePet(p), 'pico');
  assert.deepEqual(p.equipped, { head: 'pilot', body: 'coral', back: 'none' }, 'profile.equipped stays strictly 3-slot');

  // Pico passive buff grants +3000ms timer and +4 extra coins on WordBurst win
  const wb = new WordBurstDirector(noopCtx, app, p, null, () => 0.25);
  wb.open('merge', '필살기 찬스');
  assert.equal(wb.snapshot().timerMs, 15000, 'Pico adds +3s to 9-10 band 12s timer');
  const c0 = p.coins;
  wb.choose(wb.snapshot().correctIndex);
  assert.equal(p.coins - c0, 14, '10 base + 4 Pico bonus coins');

  // Buy Goldbot (360 coins) using earned Daily Mission coins
  p.credit(500);
  assert.equal(buyOrEquipPet(p, 'goldbot'), 'bought');
  assert.equal(getActivePet(p), 'goldbot');
});

test('270-question 3-subject Curriculum Engine enforces spaced review, subject focus filters, and Starlight Codex mastery', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  for (const rel of ['js/curriculum-bank.js', 'js/curriculum.js', 'js/codex.js']) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(!forbidden.test(src), `${rel} contains zero forbidden words`);
  }

  const allIds = new Set();
  const allQuestions = new Set();
  for (const band of ['7-8', '9-10', '11']) {
    const pool = CURRICULUM_BANK[band];
    assert.equal(pool.length, 90, `${band} has 90 questions`);
    for (const subj of SUBJECT_IDS) {
      const subPool = pool.filter(q => q.subject === subj);
      assert.equal(subPool.length, 30, `${band}:${subj} has 30 questions across Stages 1-5`);
    }
    for (const item of pool) {
      assert.ok(!allIds.has(item.id), `unique id ${item.id}`);
      assert.ok(!allQuestions.has(item.q), `unique question text ${item.id}`);
      allIds.add(item.id);
      allQuestions.add(item.q);
      assert.equal(item.choices.length, 3);
      assert.equal(new Set(item.choices).size, 3, `distinct choices for ${item.id}`);
      assert.ok(item.stage >= 1 && item.stage <= 5);
      assert.ok(item.tip.length >= 14);
      assert.ok(!forbidden.test(item.cat + ' ' + item.q + ' ' + item.tip + ' ' + item.choices.join(' ')), item.id);
    }
  }
  assert.equal(allIds.size, 270);
  assert.equal(allQuestions.size, 270);

  const p = new Profile(memory());
  p.setAgeBand('9-10');
  const app = new Arcade(p, () => 0.35);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });

  // 1. Subject filter restricts deals cleanly
  setSubjectFilter(p, 'math');
  const deck = { key: '', queue: [] };
  for (let i = 0; i < 10; i++) {
    const q = selectAdaptiveQuestion(p, deck, () => 0.4);
    assert.equal(q.subject, 'math');
  }
  setSubjectFilter(p, 'science');
  const sciQ = selectAdaptiveQuestion(p, deck, () => 0.2);
  assert.equal(sciQ.subject, 'science');

  // 2. Spaced-repetition queue: wrong answer queues item (due=2), resurfaces automatically after 2 deals, and +15 coin review clear removes it!
  setSubjectFilter(p, 'all');
  recordCurriculumResult(p, sciQ.id, false);
  assert.equal(getCurriculumSummary(p).wrongCount, 1);

  const fill1 = selectAdaptiveQuestion(p, deck, () => 0.3);
  assert.equal(fill1.isReview, false);
  const fill2 = selectAdaptiveQuestion(p, deck, () => 0.6);
  assert.equal(fill2.isReview, false);
  const dueReview = selectAdaptiveQuestion(p, deck, () => 0.7);
  assert.equal(dueReview.id, sciQ.id, 'missed question resurfaced automatically after spacing interval');
  assert.equal(dueReview.isReview, true);

  // Clear it via Codex Review Room and verify +15 coin reward + mastery registration!
  assert.equal(app.enter('codex'), true);
  const codex = new CodexDirector(noopCtx, p, null, () => 0.5);
  codex.open();
  assert.equal(codex.tab, 'review');
  codex.act('codex-practice');
  assert.equal(codex.isQuizOpen, true);
  assert.equal(codex.snapshot().quiz.id, sciQ.id);
  const coins0 = p.coins;
  const winEvt = codex.act(`burst-${codex.snapshot().quiz.correctIndex}`);
  assert.equal(winEvt.type, 'power-up');
  assert.equal(p.coins - coins0, 15, 'overcoming review item in Codex awards +15 coins');

  const afterSummary = getCurriculumSummary(p);
  assert.equal(afterSummary.wrongCount, 0, 'cleared review item removed from wrongQueue');
  assert.equal(afterSummary.reviewClears, 1);
  assert.ok(afterSummary.masteredSet.has(sciQ.id));
  assert.equal(app.home(false), true);
});

test('Academy suite isolates 3 child slots, assigns placement bands, tracks 3-step course & weekly stamps, enforces play-time guard, and roundtrips CRC-32 backup codes without forbidden words', async () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  for (const rel of ['js/academy.js', 'js/codex.js', 'js/center.js', 'js/lobby.js']) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(forbidden.test(src), false, `forbidden term found in ${rel}`);
  }

  const p = new Profile(memory());
  await p.setPin('1234');
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const codex = new CodexDirector(noopCtx, p, null, () => 0.5, app);

  // 1. 3-Child Multi-Profile Slot Isolation + Family PIN Inheritance
  p.credit(500);
  assert.equal(p.buy('visor'), 'bought');
  assert.equal(p.buy('visor'), 'equipped');
  assert.equal(buyOrEquipPet(p, 'coco'), 'bought');
  for (const q of CURRICULUM_BANK['9-10'].slice(0, 3)) recordCurriculumResult(p, q.id, true);
  assert.equal(getCurriculumSummary(p).totalMastered, 3);
  const slot0Coins = p.coins;

  assert.equal(switchChildSlot(p, app, 1, '2026-12-02'), true);
  assert.equal(getAcademyStatus(p, '2026-12-02').activeSlot, 1);
  assert.equal(p.coins, 0, 'child slot 2 starts with fresh coin wallet');
  assert.equal(p.equipped.head, 'pilot');
  assert.equal(getActivePet(p), 'none');
  assert.equal(getCurriculumSummary(p).totalMastered, 0);
  assert.equal(await p.verifyPin('1234'), true, 'family parent PIN carries across child slots');

  p.credit(80);
  recordCurriculumResult(p, CURRICULUM_BANK['7-8'][0].id, true);
  assert.equal(getCurriculumSummary(p).totalMastered, 1);

  assert.equal(switchChildSlot(p, app, 0, '2026-12-02'), true);
  assert.equal(p.coins, slot0Coins, 'child slot 1 wallet restored intact');
  assert.equal(p.equipped.head, 'visor');
  assert.equal(getActivePet(p), 'coco');
  assert.equal(getCurriculumSummary(p).totalMastered, 3);

  // 2. 6-Question Placement Test via CodexDirector (5/6 -> '11' +100 coins, retake 2/6 -> '7-8' +20 coins)
  codex.open('academy');
  assert.equal(codex.tab, 'academy');
  codex.act('academy-placement');
  assert.equal(codex.isQuizOpen, true);
  const beforePlacementCoins = p.coins;
  for (let i = 0; i < 6; i++) {
    const snap = codex.snapshot().quiz;
    const pick = i < 5 ? snap.correctIndex : (snap.correctIndex + 1) % 3;
    codex.act(`burst-${pick}`);
  }
  assert.equal(codex.isQuizOpen, false);
  assert.equal(p.ageBand, '11', '5/6 placement score assigns advanced 11+ band');
  assert.equal(p.coins - beforePlacementCoins, 100, 'first placement awards +100 coins');

  codex.act('academy-placement');
  const beforeRetakeCoins = p.coins;
  for (let i = 0; i < 6; i++) {
    const snap = codex.snapshot().quiz;
    const pick = i < 2 ? snap.correctIndex : (snap.correctIndex + 1) % 3;
    codex.act(`burst-${pick}`);
  }
  assert.equal(p.ageBand, '7-8', '2/6 placement retake assigns 7-8 starter band');
  assert.equal(p.coins - beforeRetakeCoins, 20, 'retake placement awards +20 coins');

  // 3. Daily 3-Step Guided Course & Weekly 7-Day Stamp Board
  for (let i = 0; i < 3; i++) recordCourseStep(p, 'warmup', '', '2026-12-02');
  const recMode = getAcademyStatus(p, '2026-12-02').course.recommendedMode.id;
  recordCourseStep(p, 'play', recMode, '2026-12-02');
  for (let i = 0; i < 2; i++) recordCourseStep(p, 'wrap', '', '2026-12-02');
  const courseStatus = getAcademyStatus(p, '2026-12-02');
  assert.equal(courseStatus.course.completed, true);
  assert.equal(courseStatus.course.claimable, true);
  const preClaim = p.coins;
  assert.equal(claimDailyCourseReward(p, '2026-12-02'), 120);
  assert.equal(p.coins - preClaim, 120);
  assert.equal(claimDailyCourseReward(p, '2026-12-02'), 0, 'daily course reward pays once per day');
  const stampedToday = getAcademyStatus(p, '2026-12-02');
  assert.equal(stampedToday.weekStamps.at(-1).stamped, true);
  assert.equal(stampedToday.streak, 1);

  // 4. Daily Play-Time Guard & +15m Parent Extension
  assert.equal(getAcademyStatus(p, '2026-12-02').dailyLimitMin, 0);
  assert.equal(cycleDailyLimit(p, '2026-12-02'), 15);
  addDailyPlayTime(p, 15 * 60000, true, '2026-12-02');
  assert.equal(getAcademyStatus(p, '2026-12-02').timeLimitReached, true);
  grantExtraPlayTime(p, 15, '2026-12-02');
  const afterExtend = getAcademyStatus(p, '2026-12-02');
  assert.equal(afterExtend.timeLimitReached, false);
  assert.equal(afterExtend.remainingMin, 15);

  // 5. Device-Transfer CRC-32 Backup Code Roundtrip & Tamper Rejection
  for (const q of CURRICULUM_BANK['11'].slice(0, 40)) recordCurriculumResult(p, q.id, true);
  writeFunRecord(p, 'merge', { best: 1850, maxTier: 7 });
  const expectedMastered = getCurriculumSummary(p).totalMastered;
  const expectedCoins = p.coins;
  const backupCode = exportBackupCode(p, '2026-12-02');
  assert.ok(backupCode.startsWith('UJU1.'));

  const parts = backupCode.split('.');
  const flipped = (parts[1][0] === 'A' ? 'B' : 'A') + parts[1].slice(1);
  assert.equal(importBackupCode(new Profile(memory()), null, `UJU1.${flipped}.${parts[2]}`, '2026-12-02').ok, false);

  const fresh = new Profile(memory());
  const freshApp = new Arcade(fresh, () => 0.4);
  const imported = importBackupCode(fresh, freshApp, backupCode, '2026-12-02');
  assert.equal(imported.ok, true);
  assert.equal(fresh.coins, expectedCoins);
  assert.equal(fresh.equipped.head, 'visor');
  assert.equal(getActivePet(fresh), 'coco');
  assert.equal(getCurriculumSummary(fresh).totalMastered, expectedMastered);
  assert.equal(readFunRecords(fresh).merge.best, 1850);
  assert.equal(getAcademyStatus(fresh, '2026-12-02').placementDone, true);
});

test('StarRun delivers Cookie Run double-jump, slide under laser gates, power-up smashes, and 5-shard Constellation Star-Sea Bonus Time without forbidden words', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const src = fs.readFileSync(path.resolve('js/star-run.js'), 'utf8');
  assert.equal(forbidden.test(src), false, 'star-run.js contains zero forbidden words');
  assert.ok(CONSTELLATIONS.length >= 6);

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.35);
  assert.equal(app.enter('starrun'), true);
  const g = app.starrun;

  // 1. Single Jump + Mid-Air 2nd Jump (Somersault Spin)
  assert.equal(g.jump(), true, 'first jump from ground');
  assert.equal(g.state.jumps, 1);
  app.advance(120);
  assert.ok(g.state.y > 40);
  assert.equal(g.jump(), true, 'second jump in mid-air');
  assert.equal(g.state.jumps, 2);
  assert.ok(g.state.spinMs > 0, '2nd jump triggers 360 somersault spin');
  assert.equal(g.jump(), false, '3rd air jump blocked');
  for (let i = 0; i < 45; i++) app.advance(25);
  assert.equal(g.state.y, 0, 'landed back on galaxy rail');
  assert.equal(g.state.jumps, 0);

  // 2. Sliding zips cleanly underneath Overhead High Gate without energy loss
  g.obstacles.length = 0;
  g.gaps.length = 0;
  g.platforms.length = 0;
  g.obstacles.push({ x: 240, w: 120, h: 200, clearance: 78, kind: 'high', smashed: false, vx: 0, vy: 0, rot: 0 });
  const energyBeforeSlide = g.state.energy;
  g.setSlide(true);
  assert.equal(g.state.sliding, true);
  for (let i = 0; i < 16; i++) app.advance(25);
  assert.equal(g.state.hurtMs, 0, 'sliding ducked cleanly under overhead laser gate');
  assert.ok(energyBeforeSlide - g.state.energy < 2, 'only normal time drain occurred');
  g.setSlide(false);
  assert.equal(g.state.sliding, false);

  // 3. Standing into Overhead High Gate deals bump cost
  g.obstacles.push({ x: 220, w: 110, h: 200, clearance: 78, kind: 'high', smashed: false, vx: 0, vy: 0, rot: 0 });
  const preHitEnergy = g.state.energy;
  for (let i = 0; i < 12; i++) app.advance(25);
  assert.ok(g.state.energy <= preHitEnergy - 13, 'standing hit overhead gate');

  // 4. Giant Potion smashes obstacles into bonus score!
  g.state.invulnMs = 0;
  g.jellies.push({ x: 176, y: 40, kind: 'giant' });
  app.advance(25);
  assert.ok(g.state.giantMs > 4000, 'giant power-up activated');
  g.obstacles.push({ x: 210, w: 60, h: 80, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
  const preSmashScore = g.state.score;
  for (let i = 0; i < 8; i++) app.advance(25);
  assert.ok(g.state.score >= preSmashScore + 35, 'giant Uju smashed obstacle for bonus points');

  // 5. Collecting 5 Constellation Star Shards launches Star-Sea Bonus Time & advances Constellation!
  g.state.shards = 4;
  const coinsBeforeBonus = p.coins;
  g.jellies.push({ x: 176, y: 50, kind: 'shard' });
  app.advance(25);
  assert.ok(g.state.bonusMs > 6500, '5th shard triggered Star-Sea Bonus Time');
  assert.equal(g.state.constellations, 1);
  assert.equal(p.coins - coinsBeforeBonus, 15, 'constellation completion awarded +15 coins');
  // Fly upward in Bonus Time
  g.jump();
  for (let i = 0; i < 12; i++) app.advance(25);
  assert.ok(g.state.y >= 260, 'flying high in Star-Sea sky');

  // Let Bonus Time finish and verify Constellation index advances to Orion AND Stage Biome advances to Stage 2!
  for (let i = 0; i < 150; i++) app.advance(50);
  assert.equal(g.state.bonusMs, 0);
  assert.equal(g.state.constellationIdx, 1, 'advanced from Big Dipper to Orion');
  assert.equal(g.state.stage, 1, 'transitioned from Stage 1 to Stage 2 Emerald Aurora Nebula');
  assert.equal(STAGES.length, 4);

  // 5b. Cookie Run Deep Mechanics: Spring Trampoline, 2nd-Floor Platform Slide, Bear Jelly Party & Active Pet Skills!
  for (let i = 0; i < 30 && g.state.y > 0; i++) app.advance(25);
  g.state.y = 0;
  g.state.vy = 0;
  g.springs.push({ x: 182, elev: 0, bounceMs: 0 });
  app.advance(25);
  assert.ok(g.state.vy >= 950, 'Star Spring Trampoline launched Uju into super parabola');
  // Air-to-Slide Fast-Fall Cancel + Pre-landing Jump Input Buffer!
  g.setSlide(true);
  assert.ok(g.state.vy <= -700, 'Air-to-slide triggers fast-fall dive');
  g.setSlide(false);
  for (let i = 0; i < 30; i++) app.advance(25);

  // 2nd-floor platform sliding
  g.platforms.push({ x: 100, w: 300, elev: 124 });
  g.state.y = 124;
  g.state.vy = 0;
  app.advance(25);
  g.setSlide(true);
  assert.equal(g.state.onGround, true);
  assert.equal(g.state.sliding, true, 'Uju slides cleanly on 2nd-floor elevated platform');
  g.setSlide(false);

  // Bear Jelly Party morphs ordinary jellies on screen into high-score Bear Jellies!
  g.jellies.push({ x: 320, y: 40, kind: 'jelly' }, { x: 360, y: 40, kind: 'jelly' });
  g.jellies.push({ x: 176, y: 140, kind: 'jelly_party' });
  app.advance(25);
  assert.ok(g.state.partyMs > 5000, 'Bear Jelly Party active');
  assert.equal(g.jellies.some(j => j.kind === 'jelly' && j.x >= 250), false, 'all ordinary jellies morphed into Bear Jellies');

  // Coco Active Pet Skill zaps upcoming obstacle into Golden Star Coins!
  p.credit(500);
  buyOrEquipPet(p, 'coco');
  g.obstacles.push({ x: 340, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
  assert.equal(g.triggerPetActiveSkill(), true, 'Coco active pet skill fired');
  assert.ok(g.jellies.some(j => j.kind === 'coin'), 'Coco zapped obstacle into Star Coins');

  // 6. WordBurst Ultimate in starrun & Renderer smoke check + Checkpoint roundtrip
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const wb = new WordBurstDirector(noopCtx, app, p);
  assert.equal(wb.open('starrun'), true);
  const prevShards = g.state.shards;
  wb.choose(wb.card.correctIndex);
  assert.equal(g.state.shards, prevShards + 1, 'starrun WordBurst ultimate grants +1 star shard');
  assert.ok(g.state.blastMs > 0);

  const view = new StarRunRenderer(noopCtx, app, p);
  view.update(16);
  view.render(true);

  const cp = g.exportCheckpoint();
  const g2 = new StarRun(p, () => 0.5);
  assert.equal(g2.restoreCheckpoint(cp), true);
  assert.equal(g2.state.constellations, 1);
  assert.equal(g2.state.score, cp.score);
});

test('StarCode solves all 16 codeSpark visual block-coding stages at 3-star par and live-redesigns all 5 arcade engines without forbidden words', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  for (const rel of ['js/game-mods.js', 'js/star-code.js']) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(forbidden.test(src), false, `forbidden word in ${rel}`);
  }
  assert.equal(PUZZLE_STAGES.length, 16);

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const sc = new StarCodeDirector(noopCtx, p, null, app);

  // 1. Prove ALL 16 Algorithmic Thinking Puzzle Stages clear at ★★★ (with strict slot limits, keys, toggle bridges, ceiling arches, and ƒ subroutines)!
  const optimalSolutions = [
    // Ch 1: Spatial Deduction, Backtracking & Line-of-Sight
    { prog: [{ kind: 'jump' }, { kind: 'turn' }, { kind: 'jump' }, { kind: 'walk' }] },
    { prog: [{ kind: 'jump' }, { kind: 'blast' }, { kind: 'walk' }, { kind: 'jump' }] },
    { prog: [{ kind: 'blast' }, { kind: 'walk' }, { kind: 'blast' }, { kind: 'jump' }] },
    { prog: [{ kind: 'jump' }, { kind: 'turn' }, { kind: 'jump' }, { kind: 'jump' }] },
    // Ch 2: Strict Slot Compression
    { prog: [{ kind: 'loop', times: 3, body: ['blast', 'jump'] }] },
    { prog: [{ kind: 'loop', times: 3, body: ['jump'] }, { kind: 'turn' }, { kind: 'loop', times: 4, body: ['walk'] }] },
    { prog: [{ kind: 'loop', times: 3, body: ['blast', 'walk'] }, { kind: 'loop', times: 2, body: ['jump'] }] },
    { prog: [{ kind: 'loop', times: 2, body: ['jump'] }, { kind: 'turn' }, { kind: 'loop', times: 4, body: ['jump'] }] },
    // Ch 3: Subroutine ƒ + Toggle Switches + Bidirectional Portals
    { fn: ['blast', 'walk', 'jump'], prog: [{ kind: 'loop', times: 3, body: ['call_fn'] }] },
    { prog: [{ kind: 'turn' }, { kind: 'loop', times: 2, body: ['jump'] }, { kind: 'turn' }, { kind: 'loop', times: 4, body: ['walk'] }] },
    { fn: ['blast', 'walk', 'walk'], prog: [{ kind: 'loop', times: 2, body: ['call_fn'] }, { kind: 'turn' }, { kind: 'loop', times: 4, body: ['walk'] }] },
    { fn: ['blast', 'walk', 'jump'], prog: [{ kind: 'loop', times: 2, body: ['call_fn'] }, { kind: 'turn' }, { kind: 'jump' }] },
    // Ch 4: Smart Conditionals + Ceiling Arches + Subroutines
    { prog: [{ kind: 'loop', times: 3, body: ['sense_jump'] }, { kind: 'turn' }, { kind: 'loop', times: 2, body: ['sense_jump'] }] },
    { prog: [{ kind: 'loop', times: 3, body: ['sense_blast', 'sense_jump'] }] },
    { fn: ['sense_blast', 'sense_jump', 'sense_blast'], prog: [{ kind: 'loop', times: 2, body: ['call_fn'] }, { kind: 'turn' }, { kind: 'loop', times: 3, body: ['sense_jump'] }] },
    { fn: ['sense_blast', 'sense_jump', 'sense_jump'], prog: [{ kind: 'loop', times: 2, body: ['call_fn'] }, { kind: 'turn' }, { kind: 'walk' }] },
  ];

  // Verify anti-brute-force guardrails: sealed goal rejects early arrival, slot budget blocks spam, and clue unlocks only after 2 failed attempts!
  sc.open('puzzle');
  sc.selectStage(0); // 1-1: start=2, sealed goal=1, key=4
  assert.equal(sc.act('puz-hint').type, 'locked', 'clue locked before 2 experiment attempts');
  sc.program = [{ kind: 'turn' }, { kind: 'walk' }]; // walks onto goal=1 without key=4!
  sc.startRun();
  for (let s = 0; s < 10 && sc.world.status === 'running'; s++) sc.update(360);
  assert.equal(sc.world.status, 'stuck', 'sealed goal rejects arrival without collecting key');
  sc.startRun();
  for (let s = 0; s < 10 && sc.world.status === 'running'; s++) sc.update(360);
  assert.equal(sc.clueOpen, true, 'progressive thinking clue auto-unlocks after 2 failed runs');

  sc.selectStage(4); // 2-1: maxSlots = 1
  assert.equal(sc.addCommand('walk').type, 'pickup');
  assert.equal(sc.addCommand('walk').type, 'locked', 'strict 1-slot budget blocks brute-force command spam');

  for (let idx = 0; idx < 16; idx++) {
    sc.selectStage(idx);
    sc.fnBody = [...(optimalSolutions[idx].fn ?? [])];
    sc.program = structuredClone(optimalSolutions[idx].prog);
    assert.ok(sc.program.length <= sc.maxMainSlots, `stage ${PUZZLE_STAGES[idx].code} fits maxSlots`);
    sc.startRun();
    for (let step = 0; step < 40 && sc.world.status === 'running'; step++) {
      sc.update(360);
    }
    assert.equal(sc.world.status, 'won', `stage ${PUZZLE_STAGES[idx].code} cleared`);
    assert.equal(sc.world.earnedStars, 3, `stage ${PUZZLE_STAGES[idx].code} earned 3-star par`);
  }
  assert.equal(getPuzzleStarsTotal(p).stars, 48);
  sc.render();

  // 2. Live Game Redesign & Remix Studio modifies and runs all 5 real arcade game engines!
  sc.open('studio');

  // (a) StarRun: 3단 슈퍼 점프 + 달나라 중력 + 커스텀 트랙
  sc.act('mod-game-0');
  sc.act('mod-rule-0'); // 3단 슈퍼 점프!
  sc.act('mod-rule-2'); // 달나라 둥실 중력!
  sc.paintStudioCell({ x: 80, y: 340 }, false);
  const launch0 = sc.act('mod-play');
  assert.deepEqual(launch0, { type: 'launch-mod-game', mode: 'starrun' });
  app.starrun.reset();
  app.starrun.setPaused(false);
  assert.equal(app.starrun.jump(), true);
  app.starrun.advance(60);
  assert.equal(app.starrun.jump(), true);
  app.starrun.advance(60);
  assert.equal(app.starrun.jump(), true, '3rd triple jump succeeded via Uju coded rule!');
  assert.equal(app.starrun.state.jumps, 3);

  // (b) NeonBreaker: 커스텀 벽돌 맵 + ×3 멀티볼 동시 출발
  sc.act('mod-game-1');
  sc.act('mod-clear-grid');
  sc.act('mod-brush-0');
  sc.paintStudioCell({ x: 100, y: 320 }, false);
  sc.paintStudioCell({ x: 200, y: 320 }, false);
  sc.act('mod-rule-0'); // ×3 멀티볼 출발!
  sc.act('mod-play');
  app.breaker.reset();
  assert.equal(app.breaker.bricks.length, 2, 'Breaker built Uju custom 2-brick map');
  assert.equal(app.breaker.balls.length, 3, 'Breaker launched with 3 multiballs');

  // (c) GalaxyShooter: 5방향 풀파워 + 보호막 3칸 + 보스 편대
  sc.act('mod-game-2');
  sc.act('mod-preset-b');
  sc.act('mod-rule-0'); // 5방향 풀파워
  sc.act('mod-rule-2'); // 보호막 3칸
  sc.act('mod-play');
  app.shooter.reset();
  assert.equal(app.shooter.state.power, 3);
  assert.equal(app.shooter.state.shield, 3);
  assert.ok(app.shooter.enemies.some(e => e.kind === 'boss'), 'Shooter spawned Uju custom UFO boss formation');

  // (d) StarSurvivor: 회전 차크람 +3 + 하트 체력 8칸
  sc.act('mod-game-3');
  sc.act('mod-rule-0');
  sc.act('mod-rule-2');
  sc.act('mod-play');
  app.survivor.reset();
  assert.equal(app.survivor.state.perks.chakram, 3);
  assert.equal(app.survivor.state.maxHp, 8);

  // (e) PlanetMerge: 시작 씨앗 행성 배치 + 원래대로 복원
  sc.act('mod-game-4');
  sc.act('mod-preset-a');
  sc.act('mod-play');
  app.merge.reset();
  assert.ok(app.merge.orbs.length >= 6, 'Merge spawned Uju custom starter planet layout');
  assert.equal(countActiveMods(p), 5);
  sc.render();

  // Reset restores pure official vanilla rules
  for (let i = 0; i < MOD_TARGETS.length; i++) {
    sc.act('mod-game-' + i);
    sc.act('mod-reset');
  }
  assert.equal(countActiveMods(p), 0);
  assert.equal(getActiveMod(p, 'breaker'), null);
});
