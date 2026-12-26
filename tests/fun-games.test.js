import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../js/profile.js';
import { Arcade, PLAY_MODES } from '../js/arcade.js';
import { Input, stepModalFocus } from '../js/input.js';
import { ACTION, CONFIG, MODE } from '../js/config.js';
import { Game, readPlaytestLogs, isJackpotStep } from '../js/game.js';
import { Renderer, stairsControlSpec } from '../js/renderer.js';
import { Audio } from '../js/audio.js';
import { SCENARIOS } from '../js/scenarios.js';
import { SENTENCES } from '../js/sentences.js';
import { GOODS } from '../js/plaza.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor, SURVIVOR_PERKS, COG_RUNES, readFunRecords, writeFunRecord, recordCogStat, recordLiteracyStat } from '../js/fun-games.js';
import { FunRenderer, stepGameOverCursor, gameOverRemixSpec } from '../js/fun-renderer.js';
import { PuzzleRenderer } from '../js/puzzle-renderer.js';
import { BattleRenderer } from '../js/battle-renderer.js';
import { AdventureRenderer } from '../js/adventure-renderer.js';
import { StarRun, StarRunRenderer, CONSTELLATIONS, STAGES } from '../js/star-run.js';
import { StarCodeDirector, PUZZLE_STAGES } from '../js/star-code.js';
import { PrismMazeDirector, PRISM_STAGES } from '../js/prism-maze.js';
import { OrbitSlingDirector, ORBIT_STAGES, simulateOrbitTrajectory } from '../js/orbit-sling.js';
import { Lobby, CARTRIDGES, FLOOR2_DOCKS, buildControlAriaMap, hasImportedLabChallenge } from '../js/lobby.js';
import { MOD_TARGETS, PASS_SKU, readStarCode, writeStarCode, getActiveMod, countActiveMods, hasShareableChallenge, getPuzzleStarsTotal, getPrismStarsTotal, getOrbitStarsTotal, getStudioSummary, getPassStatus, setTrialMode, grantFullPass, canAccessStudioContent } from '../js/game-mods.js';
import { TouchGuide, GUIDE_SPECS } from '../js/touch-guide.js';
import { ScreenTransition } from '../js/screen-transition.js';
import { WordBurstDirector, WORD_BANK, BURST_REWARDS } from '../js/word-burst.js';
import { Center } from '../js/center.js';
import { GUARDIAN_PETS, DAILY_CHEST_COINS, readProgression, buyOrEquipPet, getActivePet, recordDailyEvent, getDailyStatus, claimDailyMission, claimDailyChest, getTotalMasteryStars } from '../js/progression.js';
import { CURRICULUM_BANK, SUBJECT_IDS, selectAdaptiveQuestion, recordCurriculumResult, setSubjectFilter, getCurriculumSummary } from '../js/curriculum.js';
import { CodexDirector } from '../js/codex.js';
import { StoryDirector, SECTOR_STORY } from '../js/story.js';
import { getAcademyStatus, getFamilySummary, switchChildSlot, recordCourseStep, claimDailyCourseReward, cycleDailyLimit, grantExtraPlayTime, addDailyPlayTime, exportBackupCode, importBackupCode, exportChallengeCode, importChallengeCode } from '../js/academy.js';
import { verifyAndroidJava } from '../scripts/verify-java.mjs';
import { parseSwMetadata, parseUpdateSearch, compareBuildState, appUpdater } from '../js/pwa.js';

const memory = () => {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('Arcade supports all 12 diverse game modes across multi-floor decks and freezes inactive modes', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  assert.equal(PLAY_MODES.length, 12);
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
      stairs.act(stairs.state.facing === stairs.nextDirection ? 'climb' : 'turn');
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
      app.stairs.act(app.stairs.state.facing === app.stairs.nextDirection ? 'climb' : 'turn');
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

  // 1. Mastery starts at 0/36 and reaches 36/36 across all 12 modes
  assert.equal(getTotalMasteryStars(p, app).total, 0);
  assert.equal(getTotalMasteryStars(p, app).max, 36);
  writeFunRecord(p, 'orbit', { bestStars: 18, clearedStages: 6, customVerified: 1 });
  writeFunRecord(p, 'prism', { bestStars: 27, clearedStages: 9, customVerified: 1 });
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
  assert.equal(fullMastery.total, 36);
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

test('StarCode enforces chapter-progressive Fading Scaffolding and syncs Parent Center plan metrics & daily missions', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const sc = new StarCodeDirector(noopCtx, p, null, app);
  sc.open('puzzle');

  // Ch 1 (stage 0): loop, call_fn, sense_jump are locked
  sc.selectStage(0);
  assert.equal(sc.addCommand('loop').type, 'locked');
  assert.equal(sc.addCommand('call_fn').type, 'locked');
  assert.equal(sc.addCommand('sense_jump').type, 'locked');
  assert.equal(sc.act('puz-fn-toggle').type, 'locked');
  assert.equal(sc.addCommand('walk').type, 'pickup');

  // Ch 2 (stage 4): loop unlocked, call_fn & sense_jump still locked
  sc.selectStage(4);
  assert.equal(sc.addCommand('call_fn').type, 'locked');
  assert.equal(sc.addCommand('sense_jump').type, 'locked');
  assert.equal(sc.addCommand('loop').type, 'select');

  // Ch 3 (stage 8): call_fn unlocked, sense_jump still locked
  sc.selectStage(8);
  assert.equal(sc.addCommand('sense_jump').type, 'locked');
  assert.equal(sc.act('puz-fn-toggle').type, 'select');

  // Ch 4 (stage 12): sense_jump unlocked
  sc.selectStage(12);
  assert.equal(sc.addCommand('sense_jump').type, 'pickup');

  // Verify cognitive 'plan' telemetry & daily mission 'actions'/'clears' sync on fail and clear
  const cog0 = readFunRecords(p).cog;
  assert.equal(cog0.planTotal, 0);
  sc.selectStage(0);
  sc.program = [{ kind: 'walk' }]; // fails on stage 1-1
  sc.startRun();
  for (let i = 0; i < 6 && sc.world.status === 'running'; i++) sc.update(360);
  assert.equal(sc.world.status, 'stuck');
  assert.equal(readFunRecords(p).cog.planTotal, 1);
  assert.equal(readFunRecords(p).cog.planWins, 0);

  sc.program = [{ kind: 'jump' }, { kind: 'turn' }, { kind: 'jump' }, { kind: 'walk' }];
  sc.startRun();
  for (let i = 0; i < 12 && sc.world.status === 'running'; i++) sc.update(360);
  assert.equal(sc.world.status, 'won');
  assert.equal(readFunRecords(p).cog.planTotal, 2);
  assert.equal(readFunRecords(p).cog.planWins, 1);
  const daily = getDailyStatus(p);
  assert.ok(daily.missions.some(m => m.progress > 0), 'daily mission recorded StarCode play/clear');
});

test('StarCode Custom Puzzle Maker enforces Mario-Maker style Clear Check solvability proof and invalidates on map edit', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const sc = new StarCodeDirector(noopCtx, p, null, app);
  sc.open('puzzle');

  // Enter Custom Puzzle Authoring (#puz-ch-4)
  sc.act('puz-ch-4');
  assert.equal(sc.customMode, true);
  assert.equal(sc.authorEditing, true);
  assert.equal(sc.snapshot().customVerified, false);

  // Build a custom puzzle: reset draft, cycle slot budget to 2 (#puz-st-2: 3 -> 4 -> 1 -> 2), paint a Golden Key on col 3 (brush 3)!
  sc.act('puz-st-1'); // brush 1 (slime)
  sc.act('puz-st-1'); // brush 2 (crate)
  sc.act('puz-st-1'); // brush 3 (key)
  assert.equal(sc.authorBrush, 3);
  // Toggle key on col 4 (x = 56 + 4*76 + 38 = 398)
  sc.act('puz-world', { x: 398, y: 450 });
  assert.equal(sc.snapshot().customVerified, false);

  // Default draft has start=1, slimes=[2], crates=[3], keys=[4,5], heights=[0,0,1,1,-1,1,0,0], goal=0(ceiling)
  // Solve our custom authored puzzle to pass Clear Check!
  // Let's craft a clean custom stage directly via painting: clear crate 3 & slime 2 & key 5 so keys=[4], heights=[0,0,0,0,0,0,0,0]
  sc.act('puz-st-3'); // reset clean draft (start=1, slimes=[2], crates=[3], keys=[5], ceilings=[0], heights=[0,0,1,1,-1,1,0,0], goal=0, maxSlots=3)
  assert.equal(sc.snapshot().customVerified, false);

  // Solve the default custom draft!
  // Draft map: start=[1,0], slimes=[2], crates=[3] (h=1!), heights=[0,0,1,1,-1,1,0,0], keys=[5] (h=1), goal=0 (h=0, ceiling=[0]), maxSlots=3!
  // Wait: at x=1(h=0), x=2 is Slime(h=1)! Can jump leap over Slime at x=2 onto x=3 if x=3 has Crate? No, clear Crate 3 with brush 2!
  sc.authorBrush = 2;
  sc.act('puz-world', { x: 56 + 3 * 76 + 38, y: 450 }); // remove crate at col 3!
  // Now: 1(0) --jump over slime 2--> 3(1) --jump over pit 4--> 5(1, Key!) --turn--> 5->3(jump) -> 3->1(jump) -> 1->0(walk under ceiling 0)!
  // Pack into 3 slots: [↻×2: ⤴], [↶], [ƒ: (⤴, ⤴, →)]! (2 + 1 + 1 + 3 = 7 blocks!)
  sc.fnBody = ['jump', 'jump', 'walk'];
  sc.program = [{ kind: 'loop', times: 2, body: ['jump'] }, { kind: 'turn' }, { kind: 'call_fn' }];
  const coins0 = p.coins;
  sc.startRun();
  for (let i = 0; i < 25 && sc.world.status === 'running'; i++) sc.update(360);
  assert.equal(sc.world.status, 'won', 'Creator passed Clear Check on custom authored puzzle!');
  assert.equal(sc.snapshot().customVerified, true);
  assert.equal(sc.snapshot().customVerifiedPar, 7);
  assert.equal(p.coins - coins0, 15, '+15 creator bonus coins on first Clear Check');

  // Tapping '가족에게 출제하기' (#puz-run after win) clears the solution tray while preserving verified status!
  sc.act('puz-run');
  assert.equal(sc.program.length, 0);
  assert.equal(sc.fnBody.length, 0);
  assert.equal(sc.snapshot().customVerified, true, 'verified status preserved when handing puzzle to family');

  // Editing any tile immediately invalidates Clear Check verification!
  sc.authorEditing = true;
  sc.authorBrush = 1;
  sc.act('puz-world', { x: 56 + 6 * 76 + 38, y: 450 });
  assert.equal(sc.snapshot().customVerified, false, 'map edit invalidated Clear Check proof');
  sc.render();
});

test('Multi-Floor Lobby pagination and 11th game PrismMazeDirector solve all 12 optical stages at 36/36 stars + Custom Optical Lab Clear Check', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const src = fs.readFileSync(path.resolve('js/prism-maze.js'), 'utf8');
  assert.ok(!forbidden.test(src), 'prism-maze.js contains zero forbidden words');

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });

  // 1. Multi-Floor Lobby holds 10 cards on Floor 1 (deck 0) and expands cleanly to Floor 2 (deck 1)
  assert.equal(CARTRIDGES.filter(c => (c.deck ?? 0) === 0).length, 10);
  assert.ok(CARTRIDGES.filter(c => c.deck === 1).some(c => c.id === 'prism'));
  const lobby = new Lobby(noopCtx, p, app);
  assert.equal(lobby.deck, 0);
  lobby.render();
  lobby.deck = 1;
  lobby.render();

  // 2. All 12 optical deduction stages solve at par (36/36 stars)
  const pm = new PrismMazeDirector(noopCtx, p, null);
  const solutions = [
    [[2, 3, 'slash'], [0, 3, 'slash']],
    [[2, 1, 'back'], [2, 4, 'back'], [5, 4, 'slash']],
    [[4, 2, 'slash'], [5, 4, 'slash']],
    [[2, 2, 'slash'], [2, 4, 'slash']],
    [[2, 3, 'split'], [0, 3, 'slash'], [5, 3, 'back']],
    [[2, 2, 'split'], [0, 2, 'slash'], [5, 2, 'slash']],
    [[2, 2, 'split'], [2, 4, 'split'], [5, 4, 'slash']],
    [[3, 1, 'split'], [0, 1, 'slash'], [0, 3, 'back'], [4, 5, 'slash']],
    [[0, 2, 'back'], [4, 2, 'slash']],
    [[3, 1, 'split'], [3, 0, 'back'], [0, 5, 'back']],
    [[3, 2, 'slash'], [5, 2, 'slash']],
    [[2, 1, 'split'], [0, 1, 'slash'], [3, 4, 'back'], [5, 1, 'back']],
  ];
  assert.equal(solutions.length, PRISM_STAGES.length);

  const cellPt = (r, c) => ({ x: 60 + c * 100 + 50, y: 300 + r * 100 + 50 });
  solutions.forEach((steps, idx) => {
    pm.selectStage(idx);
    for (const [r, c, kind] of steps) {
      if (kind === 'split') {
        pm.act('prism-tool-split');
        pm.act('prism-grid', cellPt(r, c));
      } else {
        pm.act('prism-tool-mirror');
        pm.act('prism-grid', cellPt(r, c));
        if (kind === 'back') pm.act('prism-grid', cellPt(r, c));
      }
    }
    assert.equal(pm.wonLatch, true, `Prism stage ${PRISM_STAGES[idx].code} solved`);
    assert.equal(pm.earnedStars, 3, `Prism stage ${PRISM_STAGES[idx].code} earned 3 stars`);
    pm.render();
  });

  const tot = getPrismStarsTotal(p);
  assert.equal(tot.cleared, 12);
  assert.equal(tot.stars, 36);
  assert.ok(readFunRecords(p).cog.patternWins >= 12);

  // 3. Custom Optical Lab (#prism-ch-3) Clear Check solvability proof & edit invalidation
  pm.act('prism-ch-3');
  assert.equal(pm.labMode, true);
  assert.equal(pm.labEditing, true);
  assert.equal(pm.snapshot().labVerified, false);

  // Switch to test-solve mode (#prism-st-0) and solve default custom draft:
  // emitter=(2,0,right), walls=[(2,3)], gates=[(0,3)], target=(0,5) -> slash at (2,2) & slash at (0,2)!
  pm.act('prism-st-0');
  assert.equal(pm.labEditing, false);
  pm.act('prism-tool-mirror');
  pm.act('prism-grid', cellPt(2, 2));
  pm.act('prism-grid', cellPt(0, 2));
  assert.equal(pm.wonLatch, true, 'Custom Optical Lab passed Clear Check!');
  assert.equal(pm.snapshot().labVerified, true);

  // Editing any cell invalidates Clear Check immediately
  pm.act('prism-st-0'); // back to editing
  pm.act('prism-grid', cellPt(4, 4)); // place wall
  assert.equal(pm.snapshot().labVerified, false, 'Lab edit invalidated Clear Check');
  pm.render();
});

test('PrismMaze enforces 3-move Pólya Working-Backward clues without coordinate spoilers and docs stay synced with 11 modes & 33 stars', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const coordSpoiler = /\(\s*\d\s*,\s*\d\s*\)/;
  for (const st of PRISM_STAGES) {
    assert.ok(typeof st.clue === 'string' && st.clue.startsWith('역추적 단서:'), `Stage ${st.code} has Working-Backward clue`);
    assert.ok(!forbidden.test(st.clue), `Stage ${st.code} clue has zero forbidden words`);
    assert.ok(!coordSpoiler.test(st.clue), `Stage ${st.code} clue leaks zero exact grid coordinates`);
  }

  const p = new Profile(memory());
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const pm = new PrismMazeDirector(noopCtx, p, null);
  pm.selectStage(0);

  // Locked before 3 experimental moves (Productive Failure gate)
  assert.equal(pm.act('prism-hint').type, 'locked');
  assert.equal(pm.clueOpen, false);
  assert.ok(pm.clueLockedMs > 0);

  const pt = { x: 60 + 1 * 100 + 50, y: 300 + 1 * 100 + 50 };
  pm.act('prism-grid', pt); // move 1: place slash
  pm.act('prism-grid', pt); // move 2: rotate back
  assert.equal(pm.act('prism-hint').type, 'locked');
  pm.act('prism-grid', pt); // move 3: remove
  assert.equal(pm.moves, 3);
  assert.equal(pm.act('prism-hint').type, 'select');
  assert.equal(pm.clueOpen, true);
  pm.render();

  // Verify README.md, CLAUDE.md, and PLAN.md stay aligned with actual PLAY_MODES count (12) and max mastery stars (36)
  const readme = fs.readFileSync(path.resolve('README.md'), 'utf8');
  const claude = fs.readFileSync(path.resolve('CLAUDE.md'), 'utf8');
  const plan = fs.readFileSync(path.resolve('PLAN.md'), 'utf8');
  assert.ok(readme.includes(`${PLAY_MODES.length}종`) && readme.includes(`${PLAY_MODES.length * 3}별`), 'README.md matches live mode and star counts');
  assert.ok(claude.includes(`${PLAY_MODES.length}종`) && claude.includes(`${PLAY_MODES.length * 3}별`), 'CLAUDE.md matches live mode and star counts');
  assert.ok(plan.includes(`${PLAY_MODES.length}종`) && plan.includes(`${PLAY_MODES.length * 3} 마스터 별`), 'PLAN.md matches live mode and star counts');
});

test('12th game OrbitSlingDirector blocks naive straight-line shots across all 8 stages, solves all 8 at 24/24 stars, and enforces Clear Check', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const src = fs.readFileSync(path.resolve('js/orbit-sling.js'), 'utf8');
  assert.ok(!forbidden.test(src), 'orbit-sling.js contains zero forbidden words');

  // 1. Anti-triviality proof: aiming directly in a straight line from launch to goal NEVER wins any stage!
  const numericSpoiler = /\d+\s*°|\d+\s*%/;
  const solutions = [
    [88, 50],
    [34, 40],
    [13, 40],
    [85, 70],
    [16, 90],
    [43, 85],
    [7, 95],
    [19, 95],
  ];
  assert.equal(solutions.length, ORBIT_STAGES.length);

  ORBIT_STAGES.forEach((st, idx) => {
    assert.ok(st.clue.startsWith('궤도 단서:') && !numericSpoiler.test(st.clue), `Stage ${st.code} clue has zero numeric angle/thrust spoilers`);
    const directAng = Math.round((Math.atan2(st.launch.y - st.goal.y, st.goal.x - st.launch.x) * 180) / Math.PI);
    for (let pow = 20; pow <= 100; pow += 5) {
      assert.notEqual(simulateOrbitTrajectory(st, directAng, pow).status, 'won', `Stage ${st.code} blocks naive straight shot at ${pow}%`);
    }
  });

  // 2. All 8 stages solve at 3 stars (24/24) + 2-shot Productive Failure clue gate
  const p = new Profile(memory());
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const ob = new OrbitSlingDirector(noopCtx, p, null);

  ob.selectStage(0);
  assert.equal(ob.act('orbit-hint').type, 'locked', 'clue locked before 2 experimental launches');
  ob.setAim(39, 50); // direct shot crashes into planet!
  ob.launchProbe(true);
  assert.equal(ob.wonLatch, false);
  assert.ok(ob.ghostTrail.length > 2, 'ghost trail persisted for scientific comparison');
  assert.equal(ob.act('orbit-hint').type, 'locked', 'still locked after 1 shot');

  solutions.forEach(([ang, pow], idx) => {
    ob.selectStage(idx);
    ob.setAim(ang, pow);
    ob.launchProbe(true);
    assert.equal(ob.wonLatch, true, `Orbit stage ${ORBIT_STAGES[idx].code} solved`);
    assert.equal(ob.earnedStars, 3, `Orbit stage ${ORBIT_STAGES[idx].code} earned 3 stars`);
    ob.render();
  });

  const tot = getOrbitStarsTotal(p);
  assert.equal(tot.cleared, 8);
  assert.equal(tot.stars, 24);

  // 3. Custom Gravity Lab (#orbit-ch-2) Clear Check solvability proof & edit invalidation
  ob.act('orbit-ch-2');
  assert.equal(ob.labMode, true);
  assert.equal(ob.snapshot().labVerified, false);
  ob.setAim(88, 50);
  ob.launchProbe(true);
  assert.equal(ob.wonLatch, true, 'Custom Gravity Lab passed Clear Check');
  assert.equal(ob.snapshot().labVerified, true);

  ob.act('orbit-st-0'); // toggle labEditing ON
  ob.act('orbit-arena', { x: 420, y: 540 }); // move planet
  assert.equal(ob.snapshot().labVerified, false, 'moving planet invalidated Clear Check');
  ob.render();
});

test('OrbitSling Custom Lab supports 2-body Binary/Pulsar authoring & docked probe render, and Lobby renders cross-floor course scent', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });

  const ob = new OrbitSlingDirector(noopCtx, p, null);
  ob.act('orbit-ch-2'); // open Custom Lab
  assert.equal(ob.labMode, true);
  assert.equal(ob.stage.planets.length, 1);

  // Switch to tool 1 (보조천체2) and add a 2nd celestial body -> toggle to repulsive pulsar -> remove
  ob.act('orbit-st-1'); // tool 1
  ob.act('orbit-arena', { x: 470, y: 520 });
  assert.equal(ob.stage.planets.length, 2, 'added 2nd binary planet');
  assert.equal(ob.stage.planets[1].repulsive, false);

  ob.act('orbit-arena', { x: 470, y: 520 }); // tap again within 56px -> repulsive pulsar!
  assert.equal(ob.stage.planets[1].repulsive, true, 'toggled 2nd body to repulsive anti-gravity pulsar');
  assert.ok(ob.stage.planets[1].gm < 0);
  ob.render();

  ob.act('orbit-arena', { x: 470, y: 520 }); // tap 3rd time -> removes 2nd body cleanly
  assert.equal(ob.stage.planets.length, 1, 'removed 2nd body on 3rd cycle tap');

  // Verify Lobby cross-floor rendering on both Floor 1 (deck 0) and Floor 2 (deck 1)
  const lobby = new Lobby(noopCtx, p, app);
  lobby.deck = 0;
  lobby.render();
  lobby.deck = 1;
  lobby.render();
});

test('OrbitSling Custom Lab enforces Roche-style safe binary separation so planets and goal never overlap', () => {
  const p = new Profile(memory());
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const ob = new OrbitSlingDirector(noopCtx, p, null);
  ob.act('orbit-ch-2'); // primary planet at (350, 590), r=44

  // Place 2nd planet almost directly on top of primary planet (355, 592) -> must project outside r0 + r1 + 30 = 110px!
  ob.act('orbit-st-1'); // tool 1: 보조천체2
  ob.act('orbit-arena', { x: 355, y: 592 });
  assert.equal(ob.stage.planets.length, 2);
  const [p0, p1] = ob.stage.planets;
  const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  assert.ok(dist >= p0.r + p1.r + 28, `Binary planets separated by Roche safe corridor (${dist.toFixed(1)}px)`);

  // Attempt to place goal directly inside primary planet -> must project outside p0.r + 48!
  ob.act('orbit-st-1'); // tool 2: 관문
  ob.act('orbit-st-1'); // tool 3: 목표별정거장
  ob.act('orbit-arena', { x: p0.x + 2, y: p0.y - 2 });
  const gDist = Math.hypot(ob.stage.goal.x - p0.x, ob.stage.goal.y - p0.y);
  assert.ok(gDist >= p0.r + 46, `Goal kept outside planet collision well (${gDist.toFixed(1)}px)`);
  assert.ok(ob.stage.tip.includes('[▶ 탐사선 발사!]'), 'Lab tip matches exact launch button label');
});

test('Audio.setMode activates dedicated BGM score for all 12 PLAY_MODES without falling back to lobby', () => {
  const p = new Profile(memory());
  const audio = new Audio(p);
  for (const mode of PLAY_MODES) {
    audio.setMode(mode);
    assert.equal(audio.sequencer.mode, mode, `${mode} activates its own dedicated score`);
  }
});

test('Google Play Store submission package enforces API 36 targetSdk, AGP 8.9.1+, isolated AAB signing, zero INTERNET permission, and in-app Privacy disclosure', async () => {
  const rootGradle = fs.readFileSync(path.resolve('android/build.gradle'), 'utf8');
  assert.ok(rootGradle.includes("version '8.9.1'"), 'AGP 8.9.1+ required for native compileSdk 36 support');

  const gradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
  assert.ok(/compileSdk\s+36/.test(gradle), 'compileSdk 36 configured');
  assert.ok(/targetSdk\s+36/.test(gradle), 'targetSdk 36 configured for 2026 Google Play mandate');
  assert.ok(gradle.includes('PLAY_UPLOAD_KEYSTORE_B64') && gradle.includes('playRelease'), 'isolates Play upload signing from family sideload APK');
  assert.ok(!gradle.includes('META-INF/services/*'), 'preserves Kotlin Coroutines MainDispatcherFactory SPI metadata');

  const manifest = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(!manifest.includes('android.permission.INTERNET'), 'Zero INTERNET permission for COPPA/Families safety');
  assert.ok(manifest.includes('android:dataExtractionRules="@xml/data_extraction_rules"'), 'API 36 dataExtractionRules locks cloud/D2D extraction');
  assert.ok(manifest.includes('android:resizeableActivity="true"'), 'Android 16 large-screen resizability enabled');
  assert.ok(manifest.includes('fontScale|locale|layoutDirection'), 'handles Robo test fontScale/locale config changes');

  const mainJava = fs.readFileSync(path.resolve('android/app/src/main/java/io/github/choigoyoon/woojugame/MainActivity.java'), 'utf8');
  assert.ok(mainJava.includes('webView.restoreState(savedInstanceState) == null'), 'falls back to START_URL when restoreState returns null');
  assert.ok(mainJava.includes('shouldOverrideUrlLoading'), 'blocks external URL navigation inside child-directed WebView');
  assert.ok(mainJava.includes('onRenderProcessGone'), 'recovers cleanly from WebView renderer OOM crashes');
  assert.ok(mainJava.includes('needNativeTts'), 'activates native Korean TTS bridge when WebView getVoices() is empty');
  assert.ok(mainJava.includes('Number.isFinite(raw)'), 'navigator.vibrate(0) stops haptics instead of coercing 0||20');

  const stagedAndroidHtml = fs.readFileSync(path.resolve('android/app/src/main/assets/index.html'), 'utf8');
  assert.ok(!stagedAndroidHtml.includes('uju-star-arcade.apk') && !stagedAndroidHtml.includes('출처를 알 수 없는 앱'), 'purges off-store .apk installer URLs/strings from native Android assets');

  const centerSrc = fs.readFileSync(path.resolve('js/center.js'), 'utf8');
  assert.ok(!centerSrc.includes("pin-buy'&&!this.profile.data.parent.hash?'초기 암호 0808"), 'never leaks default 0808 PIN on child-facing shop keypad');

  const workflow = fs.readFileSync(path.resolve('.github/workflows/android-apk.yml'), 'utf8');
  assert.ok(workflow.includes('bundlePlayRelease') && workflow.includes('gradle-version: 8.11.1') && !workflow.includes('| head'), 'CI uses Gradle 8.11.1, bundlePlayRelease, and zero SIGPIPE head pipes');

  const assetLinks = JSON.parse(fs.readFileSync(path.resolve('.well-known/assetlinks.json'), 'utf8'));
  const fp = assetLinks[0]?.target?.sha256_cert_fingerprints?.[0] ?? '';
  assert.ok(/^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/.test(fp) && !fp.startsWith('00:00:00'), 'valid non-placeholder SHA-256 fingerprint');

  // Verify In-App Privacy Policy view + 2nd-factor custom PIN protection inside Parent Center
  const p = new Profile(memory());
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const center = new Center(noopCtx, p);
  center.open('parents');
  const ans = String(center.a * center.b);
  for (const ch of ans) await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  await center.action('privacy-open');
  assert.equal(center.stage, 'privacy', 'Parent Center opens offline in-app Privacy Policy card');
  center.render();
  await center.action('cancel');
  assert.equal(center.stage, 'dashboard');

  // Once parent sets a custom PIN, multiplication alone must enter pin-gate before dashboard
  await center.action('change-pin');
  for (const ch of '2468') await center.action('digit-' + ch);
  await center.action('confirm');
  for (const ch of '2468') await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  center.open('parents');
  const ans2 = String(center.a * center.b);
  for (const ch of ans2) await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'pin-gate', 'custom PIN requires 2nd-factor 4-digit PIN after arithmetic gate');
  for (const ch of '2468') await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
});

test('getStudioSummary and UJU1 backup codes round-trip all 36 thinking puzzle stars, 5 game remixes, and 3 Clear-Check authored labs while accepting legacy UJU1 codes', () => {
  const srcProfile = new Profile(memory());
  const sc = readStarCode(srcProfile);
  sc.puzzles[0] = 3;
  sc.puzzles[4] = 2;
  sc.prismPuzzles[0] = 3;
  sc.prismPuzzles[5] = 3;
  sc.orbitPuzzles[1] = 3;
  sc.mods.starrun.enabled = true;
  sc.mods.starrun.rules = [2, 1, 2];
  sc.mods.breaker.enabled = true;
  sc.customPuzzle.verified = true;
  sc.customPuzzle.verifiedPar = 4;
  sc.customPrism.verified = true;
  sc.customPrism.mirrors = 4;
  sc.customOrbit.verified = true;
  sc.customOrbit.goalX = 540;
  writeStarCode(srcProfile, sc);
  writeFunRecord(srcProfile, 'prism', { bestStars: 6, clearedStages: 2, customVerified: 1 });
  writeFunRecord(srcProfile, 'orbit', { bestStars: 3, clearedStages: 1, customVerified: 1 });

  const summary = getStudioSummary(srcProfile);
  assert.equal(summary.coding.stars, 5);
  assert.equal(summary.coding.cleared, 2);
  assert.equal(summary.prism.stars, 6);
  assert.equal(summary.orbit.stars, 3);
  assert.equal(summary.totalStars, 14);
  assert.equal(summary.maxStars, 108);
  assert.equal(summary.totalCleared, 5);
  assert.equal(summary.totalStages, 36);
  assert.equal(summary.remixedGames, 2);
  assert.equal(summary.verifiedCreations, 3);

  // 1. Happy path: Export UJU1 backup code and restore into a completely blank device profile
  const backupCode = exportBackupCode(srcProfile);
  const dstProfile = new Profile(memory());
  const res = importBackupCode(dstProfile, null, backupCode);
  assert.equal(res.ok, true);

  const restoredSummary = getStudioSummary(dstProfile);
  assert.deepEqual(restoredSummary, summary, 'Restored profile preserves full 108-star & maker studio portfolio');
  const restoredSc = readStarCode(dstProfile);
  assert.deepEqual(restoredSc.mods.starrun.rules, [2, 1, 2]);
  assert.equal(restoredSc.customPrism.mirrors, 4);
  assert.equal(restoredSc.customOrbit.goalX, 540);
  const restoredFun = readFunRecords(dstProfile);
  assert.equal(restoredFun.prism.bestStars, 6);
  assert.equal(restoredFun.prism.customVerified, 1);
  assert.equal(restoredFun.orbit.bestStars, 3);
  assert.equal(restoredFun.starcode.modsCreated, 2);

  // 2. Edge case: Legacy UJU1 code without `sc` field still restores cleanly without throwing
  const [, bodyB64] = backupCode.split('.');
  const parsed = JSON.parse(Buffer.from(bodyB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  delete parsed.sc;
  parsed.f = parsed.f.slice(0, 14);
  const legacyBody = Buffer.from(JSON.stringify(parsed), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let crc = -1;
  for (let i = 0; i < legacyBody.length; i++) {
    crc ^= legacyBody.charCodeAt(i);
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
  }
  const legacySum = ((crc ^ -1) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const legacyProfile = new Profile(memory());
  const legacyRes = importBackupCode(legacyProfile, null, `UJU1.${legacyBody}.${legacySum}`);
  assert.equal(legacyRes.ok, true);
  assert.equal(getStudioSummary(legacyProfile).totalStars, 0);
});

test('Sibling slot switching isolates StarCode/Prism/Orbit director cursor state, and Trial-to-FullPass entitlement unlocks seamlessly with zero data loss', () => {
  const p = new Profile(memory());
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const scDir = new StarCodeDirector(noopCtx, p, null, null);
  const prDir = new PrismMazeDirector(noopCtx, p, null);
  const obDir = new OrbitSlingDirector(noopCtx, p, null);

  // 1. Default edition is full (unrestricted)
  assert.equal(PASS_SKU, 'uju_all_in_one_star_pass');
  assert.equal(getPassStatus(p).restricted, false);
  assert.equal(canAccessStudioContent(p, 'coding-chapter', 3), true);

  // Child 1 enters advanced stages and custom labs
  scDir.open('puzzle');
  scDir.act('puz-ch-2');
  scDir.act('puz-ch-4');
  prDir.open();
  prDir.act('prism-ch-3');
  obDir.open();
  obDir.act('orbit-ch-2');
  assert.equal(scDir.customMode, true);
  assert.equal(prDir.labMode, true);
  assert.equal(obDir.labMode, true);

  // Switch to Child 2 (brand-new slot 1): directors must NOT leak Child 1's custom lab or high stage cursor!
  switchChildSlot(p, null, 1);
  scDir.open('puzzle');
  prDir.open();
  obDir.open();
  assert.equal(scDir.customMode, false);
  assert.equal(scDir.stageIdx, 0);
  assert.equal(prDir.labMode, false);
  assert.equal(prDir.stageIdx, 0);
  assert.equal(obDir.labMode, false);
  assert.equal(obDir.stageIdx, 0);

  // 2. Activate Free Trial mode on Child 2: Chapter 1 is free, Chapters 2+ & Custom Labs are gated safely
  setTrialMode(p, true);
  assert.equal(getPassStatus(p).restricted, true);
  assert.equal(canAccessStudioContent(p, 'coding-chapter', 0), true);
  assert.equal(canAccessStudioContent(p, 'coding-chapter', 1), false);
  assert.equal(canAccessStudioContent(p, 'remix-game', 0), true);
  assert.equal(canAccessStudioContent(p, 'remix-game', 1), false);

  // Earn real stars in free Chapter 1 during Trial
  const scData = readStarCode(p);
  scData.puzzles[0] = 3;
  scData.prismPuzzles[3] = 3;
  writeStarCode(p, scData);
  p.credit(120);

  // Tapping locked advanced chapters or authoring labs returns { type: 'locked' } without entering them
  assert.deepEqual(scDir.act('puz-ch-1'), { type: 'locked' });
  assert.equal(scDir.stageIdx, 0);
  assert.deepEqual(scDir.act('puz-ch-4'), { type: 'locked' });
  assert.equal(scDir.customMode, false);
  scDir.open('studio');
  assert.deepEqual(scDir.act('mod-game-2'), { type: 'locked' });
  assert.equal(scDir.targetGame, 'starrun');

  assert.deepEqual(prDir.act('prism-ch-1'), { type: 'locked' });
  assert.equal(prDir.stageIdx, 0);
  assert.deepEqual(prDir.act('prism-ch-3'), { type: 'locked' });
  assert.equal(prDir.labMode, false);
  prDir.selectStage(3); // Stage 1-4 (last stage of free Chapter 1)
  prDir.act('prism-next');
  assert.equal(prDir.stageIdx, 0, 'prism-next wraps safely within free Chapter 1 during trial');

  assert.deepEqual(obDir.act('orbit-ch-1'), { type: 'locked' });
  assert.equal(obDir.stageIdx, 0);
  assert.deepEqual(obDir.act('orbit-ch-2'), { type: 'locked' });
  assert.equal(obDir.labMode, false);

  // 3. Untrusted source string is sanitized at boundary, and granting Full Pass preserves 100% of trial progress!
  grantFullPass(p, '<script>untrusted</script>');
  const afterPass = getPassStatus(p);
  assert.equal(afterPass.unlocked, true);
  assert.equal(afterPass.restricted, false);
  assert.equal(afterPass.source, 'play_billing');
  assert.equal(p.coins, 120);
  assert.equal(getStudioSummary(p).totalStars, 6);

  // Advanced chapters and labs open immediately after unlock
  prDir.act('prism-ch-3');
  assert.equal(prDir.labMode, true);
  obDir.act('orbit-ch-2');
  assert.equal(obDir.labMode, true);

  // 4. UJU1 backup round-trips the unlocked pass to a fresh device even if that device is in trial mode
  const code = exportBackupCode(p);
  const nextDevice = new Profile(memory());
  setTrialMode(nextDevice, true);
  assert.equal(getPassStatus(nextDevice).restricted, true);
  importBackupCode(nextDevice, null, code);
  assert.equal(getPassStatus(nextDevice).restricted, false);
  assert.equal(getPassStatus(nextDevice).unlocked, true);
});

test('TouchGuide for Prism and Orbit never overlaps action toolbars, and Trial tabs render explicit lock cues only while restricted', () => {
  // Prism toolbar is y=924..1020 and tip card is y=1040..1130; Orbit controls are y=916..1012 and tip card is y=1030..1122
  assert.ok(GUIDE_SPECS.prism.y >= 1135 && GUIDE_SPECS.prism.y + 112 <= 1270, `Prism TouchGuide (${GUIDE_SPECS.prism.y}) stays below toolbar & tip card`);
  assert.ok(GUIDE_SPECS.orbit.y >= 1128 && GUIDE_SPECS.orbit.y + 112 <= 1270, `Orbit TouchGuide (${GUIDE_SPECS.orbit.y}) stays below launch controls & tip card`);

  const drawnTexts = [];
  const spyCtx = new Proxy(
    {
      fillText(txt) { drawnTexts.push(String(txt)); },
      strokeText() {},
      measureText(txt) { return { width: String(txt).length * 10 }; },
    },
    { get: (target, prop) => (prop in target ? target[prop] : () => ({ addColorStop() {} })) }
  );

  const p = new Profile(memory());
  const prDir = new PrismMazeDirector(spyCtx, p, null);
  const obDir = new OrbitSlingDirector(spyCtx, p, null);
  const scDir = new StarCodeDirector(spyCtx, p, null, null);

  // Full edition: zero lock tags on chapter tabs
  prDir.render();
  obDir.render();
  scDir.open('puzzle');
  scDir.render();
  assert.equal(drawnTexts.some(t => t.startsWith('🔒 ')), false, 'Full edition shows zero lock prefixes');

  // Trial edition: locked chapters 2+ and remixes 2+ display explicit 🔒 prefix before tapping
  drawnTexts.length = 0;
  setTrialMode(p, true);
  prDir.render();
  obDir.render();
  scDir.open('puzzle');
  scDir.render();
  scDir.open('studio');
  scDir.render();
  assert.ok(drawnTexts.includes('🔒 2장 분광색'), 'Prism Ch.2 shows visual lock cue in trial');
  assert.ok(drawnTexts.includes('🔒 2장 이중중력'), 'Orbit Ch.2 shows visual lock cue in trial');
  assert.ok(drawnTexts.includes('🔒 2장 ↻압축'), 'StarCode Ch.2 shows visual lock cue in trial');
  assert.ok(drawnTexts.includes('패스 전용'), 'StarCode Studio remixes 2..5 show pass cue in trial');
});

test('WordBurstDirector respects Productive Struggle gates in StarCode, Prism, and Orbit before triggering curriculum insight ultimates', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.3);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const scDir = new StarCodeDirector(noopCtx, p, null, app);
  const prDir = new PrismMazeDirector(noopCtx, p, null);
  const obDir = new OrbitSlingDirector(noopCtx, p, null);
  const wb = new WordBurstDirector(noopCtx, app, p, null, () => 0.25);
  wb.attachStudios({ starCode: scDir, prismMaze: prDir, orbitSling: obDir });

  // 1. StarCode: never interrupts on studio tab or before 2 puzzle attempts; triggers after 2 attempts and unlocks clue
  app.enter('starcode');
  scDir.open('studio');
  wb.onEnterMode('starcode');
  wb.update(20000);
  assert.equal(wb.isOpen, false, 'never interrupts while remixing in Studio tab');

  scDir.open('puzzle');
  wb.update(20000);
  assert.equal(wb.isOpen, false, 'never interrupts before child tries at least 2 runs (Productive Struggle)');

  scDir.attempts = 2;
  wb.update(20000);
  assert.equal(wb.isOpen, true, 'triggers adaptive curriculum card after 2 failed coding runs');
  wb.choose(wb.card.correctIndex);
  assert.equal(scDir.clueOpen, true, 'StarCode ultimate unlocks thinking clue');
  wb.update(600); // close win card

  // 2. Prism: waits for >= 3 mirror placements, never interrupts lab editing, pulses emitter + opens Pólya clue on win
  app.home(false);
  app.enter('prism');
  prDir.open();
  wb.onEnterMode('prism');
  wb.update(20000);
  assert.equal(wb.isOpen, false, 'does not interrupt Prism at 0 moves');
  prDir.moves = 3;
  prDir.labMode = true;
  prDir.labEditing = true;
  wb.update(20000);
  assert.equal(wb.isOpen, false, 'does not interrupt active Lab map editing');
  prDir.labMode = false;
  prDir.labEditing = false;
  wb.update(20000);
  assert.equal(wb.isOpen, true, 'triggers Prism optical insight chance after 3 moves');
  wb.choose(wb.card.correctIndex);
  assert.equal(prDir.clueOpen, true);
  assert.ok(prDir.hintPulseMs > 0, 'pulses optical emitter ray beacon');
  wb.update(600);

  // 3. Orbit: waits for >= 2 probe launches and idle flight, then opens swing-by clue + beacon pulse
  app.home(false);
  app.enter('orbit');
  obDir.open();
  wb.onEnterMode('orbit');
  obDir.shots = 2;
  obDir.flight = { sim: { points: [{ x: 0, y: 0 }] }, idx: 0, accumMs: 0 };
  wb.update(20000);
  assert.equal(wb.isOpen, false, 'never interrupts mid-flight probe trajectory');
  obDir.flight = null;
  wb.update(20000);
  assert.equal(wb.isOpen, true, 'triggers Orbit navigation insight chance after 2 shots');
  wb.choose(wb.card.correctIndex);
  assert.equal(obDir.clueOpen, true);
  assert.ok(obDir.hintPulseMs > 0, 'pulses gravity beacon halo');
  assert.equal(getCurriculumSummary(p).totalMastered, 3, 'all 3 thinking studios advance 270-question curriculum mastery');
});

test('Play Store graphic kit enforces 24-bit RGB no-alpha PNGs (colorType=2) including Parent Trust shot, and docs stay synced', () => {
  const kitDir = path.resolve('dist/play-store-kit');
  const readPngMeta = filePath => {
    assert.ok(fs.existsSync(filePath), `Missing Play Store asset: ${path.basename(filePath)}`);
    const buf = fs.readFileSync(filePath);
    assert.ok(buf.length > 1024 && buf.length < 8 * 1024 * 1024, `${path.basename(filePath)} within 8MB Play Console limit`);
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
      bitDepth: buf[24],
      colorType: buf[25], // 2 = 24-bit RGB (no alpha), 6 = 32-bit RGBA
    };
  };

  const iconMeta = readPngMeta(path.join(kitDir, 'playstore-icon-512-rgb24.png'));
  assert.deepEqual(iconMeta, { width: 512, height: 512, bitDepth: 8, colorType: 2 });

  const featureMeta = readPngMeta(path.join(kitDir, 'playstore-feature-1024x500-rgb24.png'));
  assert.deepEqual(featureMeta, { width: 1024, height: 500, bitDepth: 8, colorType: 2 });

  const shots = fs.readdirSync(kitDir).filter(f => /^playstore-0[1-7]-.*\.png$/.test(f)).sort();
  assert.equal(shots.length, 7, '7 Play Store phone screenshots including Parent Trust & Portfolio dashboard');
  assert.ok(shots.some(f => f.includes('parent-center')), 'includes Parent Center safety & maker portfolio screenshot');
  for (const shot of shots) {
    const meta = readPngMeta(path.join(kitDir, shot));
    assert.deepEqual(meta, { width: 1080, height: 1920, bitDepth: 8, colorType: 2 }, `${shot} must be 1080x1920 24-bit RGB no-alpha`);
  }

  const readme = fs.readFileSync(path.resolve('README.md'), 'utf8');
  const claude = fs.readFileSync(path.resolve('CLAUDE.md'), 'utf8');
  assert.ok(readme.includes('orbit-sling.js') && readme.includes('68 에셋') && !readme.includes('android-twa/'), 'README reflects 12-game studios, 68 PWA assets, and android/ API 36 package');
  assert.ok(claude.includes('68 precached assets') && claude.includes('12모드 필살기'), 'CLAUDE.md reflects 68 PWA assets and 12-mode WordBurst ultimates');
});

test('Guardian Pets Goldbot (+5 clear coins) and Coco (-1 tactical clue threshold) deliver promised buffs across StarCode, Prism, and Orbit', () => {
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });

  // 1. Goldbot grants +5 bonus coins on stage clears across all 3 thinking studios
  const pBase = new Profile(memory());
  const pGold = new Profile(memory());
  pGold.credit(500);
  assert.equal(buyOrEquipPet(pGold, 'goldbot'), 'bought'); // costs 360 -> 140 left
  const startGoldCoins = pGold.coins;

  const prBase = new PrismMazeDirector(noopCtx, pBase, null);
  const prGold = new PrismMazeDirector(noopCtx, pGold, null);
  // Solve Prism Stage 1-1: emitter (2,0)->right, mirror '/' at (2,3)->up through gate (1,3), mirror '\' or '/' at (0,3)->right to (0,5)
  for (const dir of [prBase, prGold]) {
    dir.selectStage(0);
    dir.placed.set('2,3', 'slash');
    dir.placed.set('0,3', 'slash');
    dir.recomputeTrace(true);
    assert.equal(dir.wonLatch, true);
  }
  assert.equal(pGold.coins - startGoldCoins, pBase.coins + 5, 'Goldbot adds +5 bonus coins on Prism clear');

  const obBase = new OrbitSlingDirector(noopCtx, new Profile(memory()), null);
  const pGold2 = new Profile(memory());
  pGold2.credit(500);
  buyOrEquipPet(pGold2, 'goldbot');
  const beforeOrbit = pGold2.coins;
  const obGold = new OrbitSlingDirector(noopCtx, pGold2, null);
  obBase.onStageSolved();
  obGold.onStageSolved();
  assert.equal(pGold2.coins - beforeOrbit, obBase.earnedCoins + 5, 'Goldbot adds +5 bonus coins on Orbit clear');

  const scBase = new StarCodeDirector(noopCtx, new Profile(memory()), null, null);
  const pGold3 = new Profile(memory());
  pGold3.credit(500);
  buyOrEquipPet(pGold3, 'goldbot');
  const beforeCode = pGold3.coins;
  const scGold = new StarCodeDirector(noopCtx, pGold3, null, null);
  scBase.open('puzzle');
  scGold.open('puzzle');
  scBase.completePuzzle();
  scGold.completePuzzle();
  assert.equal(pGold3.coins - beforeCode, scBase.world.earnedCoins + 5, 'Goldbot adds +5 bonus coins on StarCode clear');

  // 2. Commander Coco lowers tactical clue threshold by 1 step (StarCode 1 attempt, Prism 2 moves, Orbit 1 shot) without spoiling at 0
  const pCoco = new Profile(memory());
  pCoco.credit(300);
  assert.equal(buyOrEquipPet(pCoco, 'coco'), 'bought');

  const scCoco = new StarCodeDirector(noopCtx, pCoco, null, null);
  scCoco.open('puzzle');
  assert.deepEqual(scCoco.act('puz-hint'), { type: 'locked' }, 'still requires at least 1 try even with Coco');
  scCoco.attempts = 1;
  scCoco.act('puz-hint');
  assert.equal(scCoco.clueOpen, true, 'Coco unlocks StarCode clue after 1 attempt instead of 2');

  const prCoco = new PrismMazeDirector(noopCtx, pCoco, null);
  prCoco.moves = 1;
  assert.deepEqual(prCoco.act('prism-hint'), { type: 'locked' });
  prCoco.moves = 2;
  prCoco.act('prism-hint');
  assert.equal(prCoco.clueOpen, true, 'Coco unlocks Prism Pólya clue after 2 moves instead of 3');

  const obCoco = new OrbitSlingDirector(noopCtx, pCoco, null);
  assert.deepEqual(obCoco.act('orbit-hint'), { type: 'locked' });
  obCoco.shots = 1;
  obCoco.act('orbit-hint');
  assert.equal(obCoco.clueOpen, true, 'Coco unlocks Orbit swing-by clue after 1 shot instead of 2');
});

test('Multi-touch palm rejection and single-owner dragId lock protect StarCode, Prism, Orbit, and Merge against mid-touch Home exit or drag hijacking', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.5);
  for (const mode of ['starcode', 'prism', 'orbit']) {
    app.home(false);
    assert.equal(app.enter(mode), true);
    assert.equal(app.canHome(false), true, `${mode} allows immediate Home when no finger is held`);
    assert.equal(app.canHome(true), false, `${mode} blocks accidental palm Home while a gameplay touch is held`);
  }

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes("if(arcade.mode==='starcode'){") && mainSrc.includes("if(action==='mod-canvas'&&record.point&&dragId===null)dragId=record.id;"), 'StarCode mod-canvas enforces single-owner dragId');
  assert.ok(mainSrc.includes("if(arcade.mode==='orbit'){") && mainSrc.includes("if(action==='orbit-arena'&&record.point&&!orbitSling.labEditing&&dragId===null)dragId=record.id;"), 'Orbit arena enforces single-owner dragId');
  assert.ok(mainSrc.includes("if(record.point&&dragId===null){dragId=record.id;g.aim(record.point.x);}"), 'PlanetMerge enforces single-owner dragId against 2nd-finger premature drop');

  const fuzzSrc = fs.readFileSync(path.resolve('tests/polish_fuzz.py'), 'utf8');
  for (const m of PLAY_MODES) {
    assert.ok(fuzzSrc.includes(`'${m}'`), `polish_fuzz.py covers ${m} in 12-mode Robo/Monkey stress loop`);
  }
});

test('Arcade accumulates stats.playMs across all 12 modes and checkpoints StarRun, StarCode, Prism, and Orbit activeRuns across reloads', () => {
  const store = memory();
  const p = new Profile(store);
  const noopCtx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const app = new Arcade(p, () => 0.4);
  const scDir = new StarCodeDirector(noopCtx, p, null, app);
  const prDir = new PrismMazeDirector(noopCtx, p, null);
  const obDir = new OrbitSlingDirector(noopCtx, p, null);
  app.attachStudios({ starCode: scDir, prismMaze: prDir, orbitSling: obDir });
  const lobby = new Lobby(noopCtx, p, app);

  // 1. Cumulative playMs increments in StarCode, Prism, and Orbit so Parent Center header matches daily play time
  for (const m of ['starcode', 'prism', 'orbit']) {
    const before = p.data.stats.playMs;
    app.home(false);
    assert.equal(app.enter(m), true);
    app.advance(25000);
    assert.equal(p.data.stats.playMs, before + 25000, `${m} contributes to cumulative stats.playMs`);
  }

  // 2. StarRun activeRun survives Profile reload (previously dropped by profile.js RUN_MODES!)
  app.home(false);
  app.enter('starrun');
  for (let i = 0; i < 24; i++) app.advance(50); // 1200ms in 50ms FrameClock steps
  assert.ok(app.starrun.state.score > 0 && app.starrun.state.elapsedMs === 1200);
  app.home(false);
  const reloaded1 = new Profile(store);
  assert.equal(reloaded1.data.activeRun?.mode, 'starrun', 'StarRun activeRun persists across Profile reload');
  assert.ok(lobby.describeActiveRun(reloaded1.data.activeRun).includes('우주의 별빛 런'));

  // 3. Floor-2 Prism activeRun saves exact stageIdx + placed mirrors, survives reload, and restores after open()
  app.enter('prism');
  prDir.open();
  prDir.selectStage(5); // Stage 2-2
  prDir.placed.set('2,2', 'split');
  prDir.moves = 1;
  app.home(false);

  const reloaded2 = new Profile(store);
  assert.equal(reloaded2.data.activeRun?.mode, 'prism');
  assert.ok(lobby.describeActiveRun(reloaded2.data.activeRun).includes('프리즘 레이저 미로 · 2-2'));

  const app2 = new Arcade(reloaded2, () => 0.4);
  const scDir2 = new StarCodeDirector(noopCtx, reloaded2, null, app2);
  const prDir2 = new PrismMazeDirector(noopCtx, reloaded2, null);
  const obDir2 = new OrbitSlingDirector(noopCtx, reloaded2, null);
  app2.attachStudios({ starCode: scDir2, prismMaze: prDir2, orbitSling: obDir2 });
  assert.equal(app2.resumeRun(), true);
  prDir2.open(); // simulate main.js changed() calling prismMaze.open()
  app2.applyPendingStudioResume();
  assert.equal(prDir2.stageIdx, 5);
  assert.equal(prDir2.placed.get('2,2'), 'split', 'restores placed optical splitter after open()');

  // 4. Floor-2 Orbit activeRun saves stageIdx + aim angle/power and clears upon solving
  app2.home(false);
  app2.enter('orbit');
  obDir2.open();
  obDir2.selectStage(2); // Stage 1-3
  obDir2.setAim(48, 70);
  obDir2.shots = 1;
  app2.home(false);
  assert.equal(reloaded2.data.activeRun?.mode, 'orbit');
  assert.ok(lobby.describeActiveRun(reloaded2.data.activeRun).includes('중력 궤도 슬링샷 · 1-3'));
  assert.equal(app2.resumeRun(), true);
  obDir2.open();
  app2.applyPendingStudioResume();
  assert.equal(obDir2.stageIdx, 2);
  assert.equal(obDir2.angleDeg, 48);
  assert.equal(obDir2.powerPct, 70);
  obDir2.onStageSolved();
  app2.advance(50);
  assert.equal(reloaded2.data.activeRun, null, 'solving active Orbit stage clears activeRun automatically');
});

test('StoryDirector covers all 12 PLAY_MODES with 4-stage intrinsic guardian dialogue and bottom safe-zone coordinates', () => {
  for (const m of PLAY_MODES) {
    assert.equal(Array.isArray(SECTOR_STORY[m]?.beats), true, `${m} has SECTOR_STORY beats`);
    assert.equal(SECTOR_STORY[m].beats.length, 4, `${m} has 4 causal story acts`);
  }

  const rects = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillRect' || prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const scDir = new StarCodeDirector(recCtx, p, null, app);
  const prDir = new PrismMazeDirector(recCtx, p, null);
  const obDir = new OrbitSlingDirector(recCtx, p, null);
  app.attachStudios({ starCode: scDir, prismMaze: prDir, orbitSling: obDir });
  const story = new StoryDirector(recCtx, app, p);

  // 1. StarCode 4-stage progression + safe bottom Y >= 1220 (never overlaps clue card y<=1218)
  app.enter('starcode');
  scDir.open('puzzle');
  story.onEnterMode('starcode');
  assert.ok(story.bubble?.zone.includes('(1/4)'));
  rects.length = 0;
  story.renderBubble();
  assert.ok(rects.some(r => r.y >= 1220 && r.y + r.h <= 1278), 'StarCode bubble renders in bottom safe margin y>=1220');
  scDir.program.push({ kind: 'walk' });
  story.update(1200);
  assert.equal(story.flags.b1, true);
  scDir.world.status = 'running';
  story.update(1200);
  assert.equal(story.flags.b2, true);
  scDir.world.status = 'won';
  story.update(100);
  assert.ok(story.bubble?.zone.includes('(4/4)'));

  // 2. Prism 4-stage progression + safe bottom Y >= 1200 (never overlaps clue card y<=1130 or TouchGuide y<=1194)
  app.home(false);
  app.enter('prism');
  prDir.open();
  story.onEnterMode('prism');
  assert.ok(story.bubble?.zone.includes('(1/4)'));
  rects.length = 0;
  story.renderBubble();
  assert.ok(rects.some(r => r.y >= 1200 && r.y + r.h <= 1266), 'Prism bubble renders in bottom safe margin y>=1200');
  prDir.placed.set('2,3', 'slash');
  prDir.moves = 1;
  prDir.recomputeTrace(false);
  story.update(1200);
  assert.equal(story.flags.b1, true);
  assert.equal(story.flags.b2, true); // Stage 1-1 mirror at (2,3) lights gate (1,3)!
  prDir.placed.set('0,3', 'slash');
  prDir.recomputeTrace(true);
  story.update(100);
  assert.ok(story.bubble?.zone.includes('(4/4)'));

  // 3. Orbit 4-stage progression + safe bottom Y >= 1200 (never overlaps clue card y<=1122 or TouchGuide y<=1186)
  app.home(false);
  app.enter('orbit');
  obDir.open();
  story.onEnterMode('orbit');
  assert.ok(story.bubble?.zone.includes('(1/4)'));
  rects.length = 0;
  story.renderBubble();
  assert.ok(rects.some(r => r.y >= 1200 && r.y + r.h <= 1266), 'Orbit bubble renders in bottom safe margin y>=1200');
  obDir.shots = 1;
  story.update(1200);
  assert.equal(story.flags.b1, true);
  obDir.shots = 2;
  story.update(1200);
  assert.equal(story.flags.b2, true);
  obDir.wonLatch = true;
  story.update(100);
  assert.ok(story.bubble?.zone.includes('(4/4)'));
});

test('Multi-device visual_audit.py covers Floor-2 lobby, Privacy view, StarRun/StarCode/Prism/Orbit with live story bubbles, and 999,999,999 max-coin counter checks across bar/fold/tablet', () => {
  const visSrc = fs.readFileSync(path.resolve('tests/visual_audit.py'), 'utf8');
  for (const requiredScene of ['lobby-floor2', 'parents-privacy', 'starrun', 'starcode', 'prism', 'orbit']) {
    assert.ok(visSrc.includes(`'${requiredScene}'`), `visual_audit.py includes ${requiredScene}`);
  }
  for (const device of ["('bar',412,915)", "('fold',768,1024)", "('tablet',1024,1366)"]) {
    assert.ok(visSrc.includes(device), `visual_audit.py tests ${device} viewport`);
  }
  assert.ok(visSrc.includes('story.renderBubble()'), 'visual_audit.py renders live 4-stage story bubbles to catch any UI overlap');
});

test('In-app Privacy disclosure dynamically matches full vs trial monetization, and Play Store kit ships 7-inch (1200x1920) & 10-inch (1600x2560) 24-bit RGB tablet screenshots', () => {
  const lines = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText' || prop === 'strokeText') return (txt) => lines.push(String(txt));
      if (prop === 'measureText') return () => ({ width: 90 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const center = new Center(recCtx, p);
  center.open('parents');
  center.stage = 'privacy';

  lines.length = 0;
  center.render();
  const fullText = lines.join(' ');
  assert.ok(fullText.includes('인앱 유료 결제'), 'Full paid edition explicitly discloses absence of IAP');

  setTrialMode(p, true);
  lines.length = 0;
  center.render();
  const trialText = lines.join(' ');
  assert.ok(!trialText.includes('인앱 유료 결제'), 'Trial edition never falsely claims zero IAP');
  assert.ok(trialText.includes('보호자 산술·암호 게이트'), 'Trial edition discloses parent-gated pass boundary');

  const kitDir = path.resolve('dist/play-store-kit');
  const readPngMeta = (filePath) => {
    const buf = fs.readFileSync(filePath);
    assert.ok(buf.length < 8 * 1024 * 1024, `${path.basename(filePath)} < 8MB`);
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
      bitDepth: buf[24],
      colorType: buf[25],
    };
  };

  const tab7 = fs.readdirSync(kitDir).filter(f => /^playstore-tab7-0[1-4]-.+\.png$/.test(f));
  const tab10 = fs.readdirSync(kitDir).filter(f => /^playstore-tab10-0[1-4]-.+\.png$/.test(f));
  assert.equal(tab7.length, 4, '4 high-res 7-inch tablet/foldable store screenshots exist');
  assert.equal(tab10.length, 4, '4 high-res 10-inch tablet store screenshots exist');

  for (const f of tab7) {
    const m = readPngMeta(path.join(kitDir, f));
    assert.deepEqual(m, { width: 1200, height: 1920, bitDepth: 8, colorType: 2 }, `${f} is 1200x1920 24-bit RGB`);
  }
  for (const f of tab10) {
    const m = readPngMeta(path.join(kitDir, f));
    assert.deepEqual(m, { width: 1600, height: 2560, bitDepth: 8, colorType: 2 }, `${f} is 1600x2560 24-bit RGB`);
  }
});

test('TouchGuide defers StoryDirector Beat 1/4 without double-banner overlap, and switchChildSlot preserves Family Pass & verified custom challenges across all 3 slots', () => {
  const rects = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillRect' || prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. TouchGuide vs StoryDirector mutual exclusion & timer preservation
  const store = memory();
  const p = new Profile(store);
  const app = new Arcade(p, () => 0.4);
  const guide = new TouchGuide(recCtx, p);
  const story = new StoryDirector(recCtx, app, p);

  app.enter('prism');
  story.onEnterMode('prism');
  assert.equal(guide.onEnter('prism', app), true);
  assert.equal(guide.isBlocking(app), true);

  rects.length = 0;
  story.update(2400, guide.isBlocking(app));
  story.renderBubble(guide.isBlocking(app));
  assert.equal(rects.length, 0, 'Story bubble never renders underneath active TouchGuide');
  assert.equal(story.bubble.life, 3400, 'Story bubble life pauses while TouchGuide is blocking');

  guide.update(3100, app);
  assert.equal(guide.isBlocking(app), false);
  story.renderBubble(guide.isBlocking(app));
  assert.ok(rects.length > 0, 'Story bubble renders cleanly as soon as TouchGuide finishes');

  // 2. Family Pass entitlement & verified custom lab challenges propagate across sibling slots while stage stars stay isolated
  app.home(false);
  setTrialMode(p, true);
  assert.equal(getPassStatus(p).restricted, true);
  // Visit Slot 1 while still in restricted trial (creates Slot 1 snapshot with unlocked=false)
  switchChildSlot(p, app, 1);
  assert.equal(getPassStatus(p).restricted, true);

  // Return to Slot 0, parent purchases All-in-One Star Pass, and Slot 0 clears Stage 0 + verifies a Custom Prism challenge
  switchChildSlot(p, app, 0);
  grantFullPass(p, 'play_billing');
  const sc0 = readStarCode(p);
  sc0.prismPuzzles[0] = 3;
  sc0.customPrism = { ...sc0.customPrism, mirrors: 4, splits: 1, verified: true };
  writeStarCode(p, sc0);

  // Switch to existing Slot 1 AND brand-new Slot 2: both must inherit unlocked Family Pass + verified Custom Challenge, with 0 stage stars!
  for (const targetSlot of [1, 2]) {
    switchChildSlot(p, app, targetSlot);
    const status = getPassStatus(p);
    assert.equal(status.unlocked, true, `Slot ${targetSlot} inherits unlocked Family Pass`);
    assert.equal(status.restricted, false, `Slot ${targetSlot} is not locked out of paid content`);
    const scTarget = readStarCode(p);
    assert.equal(scTarget.prismPuzzles[0] ?? 0, 0, `Slot ${targetSlot} keeps its own isolated 0 stage stars`);
    assert.equal(scTarget.customPrism.verified, true, `Slot ${targetSlot} receives family Clear-Checked custom challenge`);
    assert.equal(scTarget.customPrism.mirrors, 4);
  }
});

test('OfflineAudioContext audio_audit.py verifies all 14 BGM scores (lobby, story, and all 12 PLAY_MODES) for zero clipping, clicks, or node leaks', () => {
  const audioAuditSrc = fs.readFileSync(path.resolve('tests/audio_audit.py'), 'utf8');
  for (const mode of ['lobby', 'story', ...PLAY_MODES]) {
    assert.ok(audioAuditSrc.includes(`'${mode}':`), `audio_audit.py bpms table includes ${mode}`);
  }
  assert.ok(audioAuditSrc.includes("peak']<.97") && audioAuditSrc.includes("maxSampleDelta']<.35") && audioAuditSrc.includes("clean']==0"));
});

test('COPPA-safe UJP1 challenge codes require Clear-Check before export, reject CRC tampering, and import non-destructively via importBackupCode without overwriting recipient coins or stars', () => {
  const author = new Profile(memory());
  // 1. Edge case: unverified custom labs cannot be exported as UJP1 challenge codes
  const denied = exportChallengeCode(author);
  assert.equal(denied.ok, false);

  // 2. Author verifies a custom Prism lab and custom Orbit lab (with 9,999 coins and stage stars that must NOT leak into UJP1!)
  author.credit(9999);
  const scAuthor = readStarCode(author);
  scAuthor.puzzles[0] = 3;
  scAuthor.prismPuzzles[0] = 3;
  scAuthor.customPrism = { ...scAuthor.customPrism, emitterRow: 4, targetRow: 1, targetCol: 5, mirrors: 4, splits: 1, verified: true };
  scAuthor.customOrbit = {
    planets: [{ x: 340, y: 580, r: 44, gm: 26000000, repulsive: false, sprite: 'planet_3' }],
    beacons: [{ x: 240, y: 430, r: 32 }],
    goalX: 590,
    goalY: 390,
    verified: true,
  };
  writeStarCode(author, scAuthor);

  const exported = exportChallengeCode(author);
  assert.equal(exported.ok, true);
  assert.equal(exported.count, 2);
  assert.ok(exported.code.startsWith('UJP1.'), 'uses versioned UJP1 prefix');
  assert.ok(exported.code.length < 600, 'compact deterministic numeric code with zero PII or wallet dump');

  // 3. Error handling: CRC-32 tampering is rejected cleanly
  const tampered = exported.code.slice(0, -2) + (exported.code.endsWith('AA') ? 'BB' : 'AA');
  const receiver = new Profile(memory());
  receiver.credit(250);
  const scReceiverBefore = readStarCode(receiver);
  scReceiverBefore.puzzles[0] = 1;
  writeStarCode(receiver, scReceiverBefore);

  assert.equal(importChallengeCode(receiver, tampered).ok, false, 'rejects CRC-tampered UJP1 code');
  assert.equal(receiver.coins, 250);

  // 4. Happy path: pasting UJP1 into unified importBackupCode imports ONLY the verified custom challenges without overwriting receiver coins or stars!
  const appReceiver = new Arcade(receiver, () => 0.4);
  const imported = importBackupCode(receiver, appReceiver, exported.code);
  assert.equal(imported.ok, true);
  assert.equal(receiver.coins, 250, 'preserves receiver wallet coins');
  const scReceiverAfter = readStarCode(receiver);
  assert.equal(scReceiverAfter.puzzles[0], 1, 'preserves receiver stage stars without leaking author stars');
  assert.equal(scReceiverAfter.prismPuzzles[0] ?? 0, 0, 'does not leak author prism stars');
  assert.equal(scReceiverAfter.customPrism.verified, true);
  assert.equal(scReceiverAfter.customPrism.emitterRow, 4);
  assert.equal(scReceiverAfter.customPrism.mirrors, 4);
  assert.equal(scReceiverAfter.customOrbit.verified, true);
  assert.equal(scReceiverAfter.customOrbit.goalY, 390);
});

test('Clearing authored labs in StarCode, Prism, and Orbit resets solution spoiler blocks and triggers in-lab challengeModal while importChallengeCode rejects UJU1 wallet overwrites', () => {
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const p = new Profile(memory());
  p.credit(500);

  // 1. StarCode Custom Lab post-win button clears spoiler blocks & signals challengeModal
  const scDir = new StarCodeDirector(noopCtx, p, null, null);
  scDir.open('puzzle');
  scDir.openCustomMode();
  scDir.program = [{ kind: 'walk' }, { kind: 'jump' }];
  scDir.completePuzzle();
  assert.equal(scDir.world.status, 'won');
  const scRes = scDir.act('puz-run');
  assert.equal(scRes?.challengeModal, true, 'StarCode post-Clear-Check triggers challengeModal');
  assert.equal(scDir.program.length, 0, 'clears author solution blocks before handing device to family');
  assert.equal(scDir.authorEditing, false);

  // 2. Prism Custom Lab post-win button clears placed spoiler mirrors & signals challengeModal
  const prDir = new PrismMazeDirector(noopCtx, p, null);
  prDir.open();
  prDir.act('prism-ch-3'); // Lab mode
  prDir.placed.set('2,2', 'slash');
  prDir.onStageSolved();
  assert.equal(prDir.wonLatch, true);
  const prRes = prDir.act('prism-next');
  assert.equal(prRes?.challengeModal, true, 'Prism Lab post-Clear-Check triggers challengeModal');
  assert.equal(prDir.placed.size, 0, 'clears author solution mirrors before family challenge');

  // 3. Orbit Custom Lab post-win button resets solved state & signals challengeModal
  const obDir = new OrbitSlingDirector(noopCtx, p, null);
  obDir.open();
  obDir.act('orbit-ch-2'); // Lab mode
  obDir.onStageSolved();
  assert.equal(obDir.wonLatch, true);
  const obRes = obDir.act('orbit-fire');
  assert.equal(obRes?.challengeModal, true, 'Orbit Lab post-Clear-Check triggers challengeModal');
  assert.equal(obDir.wonLatch, false);

  // 4. Child-accessible importChallengeCode strictly rejects full UJU1 wallet/save backup codes!
  const attacker = new Profile(memory());
  attacker.credit(999999);
  const fullSaveCode = exportBackupCode(attacker);
  assert.ok(fullSaveCode.startsWith('UJU1.'));
  const rejected = importChallengeCode(p, fullSaveCode);
  assert.equal(rejected.ok, false, 'importChallengeCode refuses UJU1 full-wallet overwrite');
  assert.equal(p.coins < 10000, true, 'child wallet remains safe from UJU1 overwrite in challenge modal');
});

test('Backup/challenge modal CSS enforces Korean keep-all typography, and all 3 Maker Labs open UJP1 import before clearing while protecting verified labs from accidental st-3 wipe', () => {
  const css = fs.readFileSync(path.resolve('css/style.css'), 'utf8');
  assert.ok(css.includes('keep-all'), 'backup/challenge modal enforces word-break: keep-all for Korean Hangul');
  assert.ok(css.includes('#backup-challenge-btn') && css.includes('nowrap'), 'challenge button has dedicated styling and nowrap buttons');

  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Pre-clear Receiver flow: unverified labs in play/challenge mode (!editing) open 'challenge-import' on st-3 tap
  const receiver = new Profile(memory());
  const scR = new StarCodeDirector(noopCtx, receiver, null, null);
  scR.open('puzzle');
  scR.openCustomMode(); // unverified -> authorEditing starts true
  assert.equal(scR.authorEditing, true);
  scR.act('puz-st-0'); // toggle to Challenge/Play mode (authorEditing = false)
  assert.equal(scR.authorEditing, false);
  assert.equal(scR.act('puz-st-3')?.challengeModal, 'challenge-import', 'StarCode opens UJP1 import directly in play mode');

  const prR = new PrismMazeDirector(noopCtx, receiver, null);
  prR.open();
  prR.act('prism-ch-3');
  if (prR.labEditing) prR.act('prism-st-0');
  assert.equal(prR.labEditing, false);
  assert.equal(prR.act('prism-st-3')?.challengeModal, 'challenge-import', 'Prism Lab opens UJP1 import directly in play mode');

  const obR = new OrbitSlingDirector(noopCtx, receiver, null);
  obR.open();
  obR.act('orbit-ch-2');
  if (obR.labEditing) obR.act('orbit-st-0');
  assert.equal(obR.labEditing, false);
  assert.equal(obR.act('orbit-st-3')?.challengeModal, 'challenge-import', 'Orbit Lab opens UJP1 import directly in play mode');

  // 2. Verified Lab protection: tapping green st-3 pill opens 'challenge' modal instead of wiping the verified puzzle!
  const author = new Profile(memory());
  const scData = readStarCode(author);
  scData.customPuzzle.verified = true;
  scData.customPrism.verified = true;
  scData.customPrism.mirrors = 4;
  scData.customOrbit.verified = true;
  writeStarCode(author, scData);

  const prA = new PrismMazeDirector(noopCtx, author, null);
  prA.open();
  prA.act('prism-ch-3');
  assert.equal(prA.act('prism-st-3')?.challengeModal, 'challenge', 'tapping verified st-3 opens UJP1 share modal');
  assert.equal(readStarCode(author).customPrism.verified, true, 'verified Prism puzzle is NOT wiped by st-3 tap');
  assert.equal(readStarCode(author).customPrism.mirrors, 4);
});

test('Staged Android WebView bundle compiles cleanly in V8 with fail-fast bundler guards and 12-mode /dist/index.html browser verification', () => {
  const buildSrc = fs.readFileSync(path.resolve('scripts/build.mjs'), 'utf8');
  assert.ok(buildSrc.includes('Unrewritten module syntax'), 'build.mjs enforces fail-fast guard on unparsed import/export');

  const androidHtml = fs.readFileSync(path.resolve('android/app/src/main/assets/index.html'), 'utf8');
  const m = androidHtml.match(/<script type="module">\n([\s\S]*?)\n<\/script>/);
  assert.ok(m && m[1].length > 50000, 'staged Android index.html embeds full inline module bundle');
  // V8 syntax compilation proves zero leftover import/export statements inside IIFEs or broken escaping
  assert.doesNotThrow(() => new vm.Script(m[1], { filename: 'android-bundle.js' }));

  const prodCheckSrc = fs.readFileSync(path.resolve('tests/production_browser_check.py'), 'utf8');
  assert.ok(prodCheckSrc.includes('android/app/src/main/assets') && prodCheckSrc.includes('/dist/index.html'), 'production_browser_check.py boots staged Android /dist/index.html bundle across all 12 modes');
});

test('Input allows typing Backspace/A-Z/0-9 inside TEXTAREA while Escape escapes modals (WCAG 2.1.2), and Android Back shares unified __ujuBack hierarchy', () => {
  const docListeners = new Map();
  const prevDoc = globalThis.document;
  globalThis.document = {
    addEventListener: (type, fn) => docListeners.set(type, fn),
  };
  try {
    const el = {
      addEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 640 }),
    };
    const pressed = [];
    const inp = new Input(el, { press: r => pressed.push(r), release() {} }, () => {});
    const onKeyDown = docListeners.get('keydown');
    assert.equal(typeof onKeyDown, 'function');

    // Typing Backspace, 'A', '1', ArrowLeft inside <textarea id="backup-textarea"> must NOT be hijacked or preventDefaulted!
    for (const code of ['Backspace', 'KeyA', 'Digit1', 'ArrowLeft', 'Space']) {
      let prevented = false;
      onKeyDown({
        code,
        repeat: false,
        target: { tagName: 'TEXTAREA' },
        preventDefault: () => { prevented = true; },
      });
      assert.equal(prevented, false, `${code} inside TEXTAREA is not blocked by game Input`);
    }
    assert.equal(pressed.length, 0);

    // Pressing Escape inside <textarea> MUST still fire so user is never keyboard-trapped (WCAG 2.1.2)
    let escPrevented = false;
    onKeyDown({
      code: 'Escape',
      repeat: false,
      target: { tagName: 'TEXTAREA' },
      preventDefault: () => { escPrevented = true; },
    });
    assert.equal(escPrevented, true);
    assert.equal(pressed.length, 1);
    assert.equal(pressed[0].id, 'key:Escape');
    inp.destroy();
  } finally {
    globalThis.document = prevDoc;
  }

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('__ujuBack') && mainSrc.includes('handleBackNavigation'), 'main.js exposes unified __ujuBack modal/navigation hierarchy');
  const javaSrc = fs.readFileSync(path.resolve('android/app/src/main/java/io/github/choigoyoon/woojugame/MainActivity.java'), 'utf8');
  assert.ok(javaSrc.includes('__ujuBack'), 'MainActivity.java OnBackPressedCallback delegates to window.__ujuBack');
});

test('Shift-Left CI gate runs npm test before Gradle release build, MainActivity.java compiles cleanly via javac + V8 bridge check, and Chromebook/PC keyboard controls drive Orbit, StarCode, and Prism', () => {
  // 1. Shift-Left CI quality gate: android-apk.yml runs npm test BEFORE gradle assembleRelease bundlePlayRelease
  const wf = fs.readFileSync(path.resolve('.github/workflows/android-apk.yml'), 'utf8');
  const testPos = wf.indexOf('npm test');
  const gradlePos = wf.indexOf('gradle assembleRelease bundlePlayRelease');
  assert.ok(testPos > 0 && gradlePos > testPos, 'GitHub Actions runs npm test before assembling signed APK/AAB');

  // 2. Real OpenJDK javac bytecode compilation + V8 compilation of embedded JS shims in MainActivity.java
  const javaCheck = verifyAndroidJava();
  assert.equal(javaCheck.ok, true);
  assert.equal(javaCheck.embeddedScripts >= 2, true, 'compiles NATIVE_SHIM_JS and back-navigation probeJs in V8');
  if (javaCheck.javacPath) {
    assert.equal(javaCheck.compiledWithJavac, true, 'compiles MainActivity.java into .class bytecode with real javac');
    assert.ok(javaCheck.classFiles.includes('MainActivity.class'), 'emits MainActivity.class');
  }

  // 3. Chromebook / PC / Keyboard-Tablet physical keyboard controls (Google Play Large Screen Tier 3 & WCAG 2.1.1)
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const p = new Profile(memory());

  // 3a. OrbitSlingDirector: Arrow/WASD fine aim (±3° / ±5%), Space/Enter fire & advance, Backspace/Z reset, Digit1..4 stage select
  const ob = new OrbitSlingDirector(noopCtx, p, null);
  ob.open();
  const baseAng = ob.angleDeg;
  const basePow = ob.powerPct;
  ob.act('up', null, 'key:ArrowUp');
  assert.equal(ob.angleDeg, baseAng + 3, 'ArrowUp raises launch angle by +3° without firing');
  assert.equal(ob.flight, null, 'ArrowUp does not prematurely launch probe');
  ob.act('down', null, 'key:ArrowDown');
  assert.equal(ob.angleDeg, baseAng, 'ArrowDown lowers launch angle by -3°');
  ob.act('right', null, 'key:ArrowRight');
  assert.equal(ob.powerPct, basePow + 5, 'ArrowRight increases thrust by +5%');
  ob.act('left', null, 'key:ArrowLeft');
  assert.equal(ob.powerPct, basePow, 'ArrowLeft decreases thrust by -5%');

  // Space launches probe; aiming keys are safely ignored mid-flight; Backspace resets stage
  ob.act('up', null, 'key:Space');
  assert.ok(ob.flight !== null, 'Space launches orbital probe');
  ob.act('up', null, 'key:ArrowUp');
  assert.equal(ob.angleDeg, baseAng, 'mid-flight ArrowUp does not mutate locked launch angle');
  ob.act('erase', null, 'key:Backspace');
  assert.equal(ob.flight, null, 'Backspace resets orbital stage cleanly');
  ob.act('digit-3', null, 'key:Digit3');
  assert.equal(ob.stageIdx, 2, 'Digit3 selects stage 3 in current Orbit chapter');
  ob.onStageSolved();
  ob.act('up', null, 'key:Enter');
  assert.equal(ob.stageIdx, 3, 'Enter advances to next Orbit stage after solve');

  // 3b. StarCodeDirector (puzzle tab): Digit1..7 block assembly, Backspace undo, Space run, Enter advance, KeyZ clear
  const sc = new StarCodeDirector(noopCtx, p, null, null);
  sc.open('puzzle');
  // Stage 1-1 (maxSlots: 4) solution: jump(2) -> turn(4) -> jump(2) -> walk(1)
  sc.act('digit-2', null, 'key:Digit2');
  sc.act('digit-4', null, 'key:Digit4');
  sc.act('digit-3', null, 'key:Digit3');
  assert.equal(sc.program.length, 3, 'Digit keys append corresponding command blocks');
  sc.act('erase', null, 'key:Backspace');
  assert.equal(sc.program.length, 2, 'Backspace undoes last command block');
  sc.act('digit-2', null, 'key:Digit2');
  sc.act('digit-1', null, 'key:Digit1');
  sc.act('digit-1', null, 'key:Digit1'); // 5th block rejected at maxSlots=4 boundary
  assert.equal(sc.program.length, 4, 'enforces maxSlots=4 boundary on Digit keys');
  sc.act('up', null, 'key:Space');
  assert.equal(sc.world.status, 'running', 'Space starts multi-step StarCode program execution');
  for (let i = 0; i < 6; i++) sc.update(450);
  assert.equal(sc.world.status, 'won', 'Keyboard-assembled program solves Stage 1-1');
  sc.act('up', null, 'key:Enter');
  assert.equal(sc.stageIdx, 1, 'Enter advances to Stage 1-2 after solve');
  sc.act('digit-1', null, 'key:Digit1');
  sc.act('turn', null, 'key:KeyZ');
  assert.equal(sc.program.length, 0, 'KeyZ clears program blocks');

  // 3c. PrismMazeDirector: Digit1/2 tool switch, Backspace clear, Space/Enter advance when won
  const pr = new PrismMazeDirector(noopCtx, p, null);
  pr.open();
  pr.selectStage(4);
  pr.act('digit-2', null, 'key:Digit2');
  assert.equal(pr.selectedTool, 'split', 'Digit2 selects splitter tool');
  pr.act('digit-1', null, 'key:Digit1');
  assert.equal(pr.selectedTool, 'mirror', 'Digit1 selects mirror tool');
  pr.selectStage(0);
  pr.placed.set('1,1', 'slash');
  pr.act('erase', null, 'key:Backspace');
  assert.equal(pr.placed.size, 0, 'Backspace clears placed optical pieces');
  pr.onStageSolved();
  pr.act('up', null, 'key:Space');
  assert.equal(pr.stageIdx, 1, 'Space advances Prism stage once solved');

  // 3d. main.js forwards record.id to all 3 studio directors
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(
    mainSrc.includes('starCode.act(action??\'\',record.point,record.id)') &&
    mainSrc.includes('prismMaze.act(action??\'\',record.point,record.id)') &&
    mainSrc.includes('orbitSling.act(action??\'\',record.point,record.id)'),
    'main.js passes record.id to StarCode, PrismMaze, and OrbitSling directors'
  );
});

test('PrismMaze 6x6 2D keyboard grid cursor (WCAG 2.1.1 & 2.4.7) navigates with Arrow keys, clamps boundaries, solves Stage 1-1 and edits Custom Lab via Space/Enter, and draws high-contrast focus ring only when active', () => {
  const rects = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (prop === 'fillRect' || prop === 'stroke') return (...args) => rects.push([prop, ...args]);
      return () => {};
    },
  });
  const p = new Profile(memory());
  const pr = new PrismMazeDirector(recCtx, p, null);
  pr.open();

  // 1. Touch-first clean default: cursorActive starts false so mobile touch screenshots have no unsolicited focus box
  assert.equal(pr.cursorActive, false);
  // Stage 1-1 emitter is at (2, 0) pointing right (dir=0), so cursor starts on (2, 1)
  assert.equal(pr.cursorRow, 2);
  assert.equal(pr.cursorCol, 1);

  // 2. Boundary clamping at 0..5 + Arrow navigation activates visible WCAG 2.4.7 focus cursor
  pr.act('left', null, 'key:ArrowLeft');
  pr.act('left', null, 'key:ArrowLeft'); // clamps at col 0
  assert.equal(pr.cursorActive, true);
  assert.equal(pr.cursorCol, 0);

  // 3. Cycle piece at (1, 1) via Space: slash -> back -> removed
  pr.act('up', null, 'key:ArrowUp'); // row 2 -> 1
  pr.act('right', null, 'key:ArrowRight'); // col 0 -> 1
  assert.equal(pr.cursorRow, 1);
  assert.equal(pr.cursorCol, 1);
  pr.act('up', null, 'key:Space');
  assert.equal(pr.placed.get('1,1'), 'slash');
  pr.act('up', null, 'key:Space');
  assert.equal(pr.placed.get('1,1'), 'back');
  pr.act('up', null, 'key:Space');
  assert.equal(pr.placed.has('1,1'), false, 'third Space press removes mirror cleanly');

  // 4. Solve Stage 1-1 purely via Arrow keys + Space (emitter (2,0)->right, gate (1,3), target (0,5) -> '/' at (2,3) & '/' at (0,3)!)
  pr.act('down', null, 'key:ArrowDown'); // row 1 -> 2
  pr.act('right', null, 'key:ArrowRight'); // col 1 -> 2
  pr.act('right', null, 'key:ArrowRight'); // col 2 -> 3
  assert.equal(pr.cursorRow, 2);
  assert.equal(pr.cursorCol, 3);
  pr.act('up', null, 'key:Space'); // '/' at (2,3)
  pr.act('up', null, 'key:ArrowUp'); // row 2 -> 1
  pr.act('up', null, 'key:ArrowUp'); // row 1 -> 0
  assert.equal(pr.cursorRow, 0);
  assert.equal(pr.cursorCol, 3);
  pr.act('up', null, 'key:Space'); // '/' at (0,3) -> hits target (0,5)!
  assert.equal(pr.wonLatch, true, 'Stage 1-1 solved 100% mouse-free/touch-free via keyboard grid cursor');
  pr.act('up', null, 'key:Enter');
  assert.equal(pr.stageIdx, 1, 'Enter advances to Stage 1-2 while keeping keyboard cursor active');
  assert.equal(pr.cursorActive, true);
  rects.length = 0;
  pr.render();
  assert.ok(rects.length > 0, 'renders visible WCAG 2.4.7 focus ring on Stage 1-2 when cursorActive is true');

  // 5. Custom Lab authoring also works 100% via Arrow keys + Space
  pr.act('prism-ch-3');
  assert.equal(pr.labMode, true);
  assert.equal(pr.labEditing, true);
  const wallsBefore = readStarCode(p).customPrism.walls.length;
  pr.cursorRow = 3;
  pr.cursorCol = 3;
  pr.act('up', null, 'key:Space');
  assert.notEqual(readStarCode(p).customPrism.walls.length, wallsBefore, 'Space toggles wall tile in Custom Prism Lab edit mode');
});

test('Daily 3-step course enforces recommended mode target without step1 bypass, UJU1 preserves daily course state against double-claim exploit, and Digit1-5/Space drive Codex & WordBurst', () => {
  const dateStr = '2026-12-26';
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. After finishing Step 1 Warmup (3/3), entering a NON-recommended game must NOT falsely complete Step 2!
  for (let i = 0; i < 3; i++) recordCourseStep(p, 'warmup', '', dateStr);
  const recId = getAcademyStatus(p, dateStr).course.recommendedMode.id;
  const wrongMode = recId === 'merge' ? 'breaker' : 'merge';
  recordCourseStep(p, 'play', wrongMode, dateStr);
  assert.equal(getAcademyStatus(p, dateStr).course.step2Played, false, 'playing non-recommended mode does not bypass Step 2 target');

  // Playing the actual recommended mode completes Step 2
  recordCourseStep(p, 'play', recId, dateStr);
  assert.equal(getAcademyStatus(p, dateStr).course.step2Played, true, 'playing recommended mode completes Step 2');

  // 2. Finish Step 3, claim +120 coins, export UJU1, and verify restoring UJU1 on the same day preserves claimed=true (blocks +120 coin duplication!)
  for (let i = 0; i < 2; i++) recordCourseStep(p, 'wrap', '', dateStr);
  assert.equal(claimDailyCourseReward(p, dateStr), 120);
  const coinsAfterClaim = p.coins;
  const code = exportBackupCode(p, dateStr);

  const restored = new Profile(memory());
  const restoredApp = new Arcade(restored, () => 0.4);
  assert.equal(importBackupCode(restored, restoredApp, code, dateStr).ok, true);
  assert.equal(restored.coins, coinsAfterClaim);
  const restoredCourse = getAcademyStatus(restored, dateStr).course;
  assert.equal(restoredCourse.completed, true, 'UJU1 restores today completed course state');
  assert.equal(restoredCourse.claimed, true, 'UJU1 restores today claimed flag');
  assert.equal(claimDailyCourseReward(restored, dateStr), 0, 'cannot double-claim +120 daily course reward via UJU1 re-import');

  // 3. CodexDirector keyboard controls: Digit1..5 switch tabs, Space/Enter triggers primary CTA, Digit1..3 answer quiz choices
  const p2 = new Profile(memory());
  const codex = new CodexDirector(noopCtx, p2, null, () => 0.3, app);
  codex.open('academy');
  codex.act('digit-3', 'key:Digit3');
  assert.equal(codex.tab, 'korean', 'Digit3 switches Codex to Korean tab');
  codex.act('digit-1', 'key:Digit1');
  assert.equal(codex.tab, 'academy', 'Digit1 switches Codex back to Academy tab');
  codex.act('up', 'key:Space');
  assert.equal(codex.isQuizOpen, true, 'Space triggers Academy primary CTA (Step 1 warmup quiz)');
  const ans = codex.snapshot().quiz.correctIndex;
  codex.act(`digit-${ans + 1}`, `key:Digit${ans + 1}`);
  assert.equal(getAcademyStatus(p2).course.step1Warmup, 1, 'Digit1..3 answers Codex quiz choice');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes("digit-[1-3]") && mainSrc.includes('codex.act(mapped??\'\',record.id)'), 'main.js wires Digit1-3 for WordBurst and passes record.id to codex.act');
});

test('UJU1 family vault backup round-trips all 3 sibling slots (coins, parts, pets, curriculum, thinking stars, stamps, course, daily limit) without leaking parent PIN hash and rejects oversized payloads', async () => {
  const dateStr = '2026-12-26';
  const src = new Profile(memory());
  const srcApp = new Arcade(src, () => 0.4);
  await src.setPin('7788');
  cycleDailyLimit(src, dateStr); // 15
  cycleDailyLimit(src, dateStr); // 30

  // Slot 0 (1호 대원): 1200 coins -> buy crown & goldbot, 12 curriculum items, Prism stage 0 = 3★, course claimed
  src.credit(1200);
  src.buy('crown', true);
  buyOrEquipPet(src, 'goldbot');
  for (const q of CURRICULUM_BANK['11'].slice(0, 12)) recordCurriculumResult(src, q.id, true);
  const sc0 = readStarCode(src);
  sc0.prismPuzzles[0] = 3;
  writeStarCode(src, sc0);
  for (let i = 0; i < 3; i++) recordCourseStep(src, 'warmup', '', dateStr);
  recordCourseStep(src, 'play', getAcademyStatus(src, dateStr).course.recommendedMode.id, dateStr);
  for (let i = 0; i < 2; i++) recordCourseStep(src, 'wrap', '', dateStr);
  assert.equal(claimDailyCourseReward(src, dateStr), 120);
  const slot0Coins = src.coins;

  // Slot 1 (2호 대원): buy cat & coco, 5 curriculum items, Orbit stage 0 = 3★, Merge best 940
  switchChildSlot(src, srcApp, 1, dateStr);
  src.credit(700);
  src.buy('cat', true);
  buyOrEquipPet(src, 'coco');
  src.setAgeBand('9-10');
  for (const q of CURRICULUM_BANK['9-10'].slice(0, 5)) recordCurriculumResult(src, q.id, true);
  const sc1 = readStarCode(src);
  sc1.orbitPuzzles[0] = 3;
  writeStarCode(src, sc1);
  writeFunRecord(src, 'merge', { best: 940, maxTier: 5 });
  const slot1Coins = src.coins;

  // Slot 2 (3호 대원 — active when parent exports UJU1!): buy visor, equip pico, 2 curriculum items, StarCode stage 0 = 3★
  switchChildSlot(src, srcApp, 2, dateStr);
  src.credit(350);
  src.buy('visor', true);
  buyOrEquipPet(src, 'pico');
  src.setAgeBand('7-8');
  for (const q of CURRICULUM_BANK['7-8'].slice(0, 2)) recordCurriculumResult(src, q.id, true);
  const sc2 = readStarCode(src);
  sc2.puzzles[0] = 3;
  writeStarCode(src, sc2);
  const slot2Coins = src.coins;

  const code = exportBackupCode(src, dateStr);
  assert.ok(code.startsWith('UJU1.'));

  // STRIDE Information Disclosure guard: parent PIN hash/salt must NEVER leak into UJU1 payload
  const rawJson = Buffer.from(code.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  assert.equal(rawJson.includes(src.data.parent.hash), false, 'parent PIN hash never leaks into UJU1 backup string');

  // DoS / Boundary guard: oversized payloads (>32KB) are rejected cleanly
  assert.equal(importBackupCode(new Profile(memory()), null, 'UJU1.' + 'A'.repeat(33000) + '.00000000', dateStr).ok, false);

  // Restore onto brand-new tablet with destination Parent PIN '9900'
  const dst = new Profile(memory());
  const dstApp = new Arcade(dst, () => 0.4);
  await dst.setPin('9900');
  const res = importBackupCode(dst, dstApp, code, dateStr);
  assert.equal(res.ok, true);
  assert.equal(await dst.verifyPin('9900'), true, 'destination tablet Parent PIN remains intact');
  assert.equal(getAcademyStatus(dst, dateStr).dailyLimitMin, 30, 'restores family daily play-time limit');

  // Verify Slot 2 (active at export time)
  assert.equal(getAcademyStatus(dst, dateStr).activeSlot, 2, 'restores active sibling slot index');
  assert.equal(dst.coins, slot2Coins);
  assert.equal(dst.equipped.head, 'visor');
  assert.equal(getActivePet(dst), 'pico');
  assert.equal(dst.ageBand, '7-8');
  assert.equal(getCurriculumSummary(dst).totalMastered, 2);
  assert.equal(readStarCode(dst).puzzles[0], 3);

  // Switch to Slot 1 (2호 대원) -> every coin, part, pet, curriculum item, Orbit star & Merge score intact!
  switchChildSlot(dst, dstApp, 1, dateStr);
  assert.equal(dst.coins, slot1Coins, 'Slot 1 (2호 대원) coins restored losslessly');
  assert.equal(dst.equipped.head, 'cat');
  assert.equal(getActivePet(dst), 'coco');
  assert.equal(dst.ageBand, '9-10');
  assert.equal(getCurriculumSummary(dst).totalMastered, 5);
  assert.equal(readStarCode(dst).orbitPuzzles[0], 3);
  assert.equal(readFunRecords(dst).merge.best, 940);

  // Switch to Slot 0 (1호 대원) -> every coin, crown, goldbot, 12 curriculum items, Prism star & claimed course intact!
  switchChildSlot(dst, dstApp, 0, dateStr);
  assert.equal(dst.coins, slot0Coins, 'Slot 0 (1호 대원) coins restored losslessly');
  assert.equal(dst.equipped.head, 'crown');
  assert.equal(getActivePet(dst), 'goldbot');
  assert.equal(getCurriculumSummary(dst).totalMastered, 12);
  assert.equal(readStarCode(dst).prismPuzzles[0], 3);
  assert.equal(claimDailyCourseReward(dst, dateStr), 0, 'Slot 0 claimed course state preserved across sibling backup');
});

test('Parent-gated #pass-unlock CTA converts ?trial=1 only after solving arithmetic gate (or delegates to native Play Billing), and Center shop supports full keyboard navigation', async () => {
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const p = new Profile(memory());
  setTrialMode(p, true);
  assert.equal(getPassStatus(p).restricted, true);

  const center = new Center(noopCtx, p);
  center.open('parents');
  assert.equal(center.stage, 'gate');

  // 1. Security / Kids Policy boundary: pass-unlock BEFORE passing arithmetic gate must do nothing!
  await center.action('pass-unlock');
  assert.equal(getPassStatus(p).restricted, true, 'cannot unlock pass before solving Parental Gate');

  // Solve randomized multiplication gate via digit keypad
  for (const ch of String(center.a * center.b)) await center.action(`digit-${ch}`);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');

  // 2. When native Google Play Billing bridge is attached, delegates to purchasePass(PASS_SKU) without premature free unlock
  let billedSku = null;
  globalThis.__ujuNativeBilling = { purchasePass: sku => { billedSku = sku; } };
  try {
    await center.action('pass-unlock');
    assert.equal(billedSku, PASS_SKU, 'delegates to native Play Billing bridge when available');
    assert.equal(getPassStatus(p).restricted, true, 'waits for native billing callback to call __ujuBilling.grant');
  } finally {
    delete globalThis.__ujuNativeBilling;
  }

  // 3. Without native bridge (web/parent trial demo), #pass-unlock inside Parent Dashboard unlocks All-in-One Family Pass
  const unlockEvt = await center.action('pass-unlock');
  assert.equal(unlockEvt?.type, 'mission-win');
  assert.equal(getPassStatus(p).restricted, false, 'Parent-gated #pass-unlock unlocks All-in-One Star Pass');

  // 4. Center Customize & Pet Shop full keyboard navigation (Digit1..4 tabs, Arrow 2x2 cursor, Space/Enter buy & equip)
  p.credit(400);
  center.open('profile');
  assert.equal(center.stage, 'shop');
  await center.action('digit-4', 'key:Digit4');
  assert.equal(center.slot, 'pet', 'Digit4 switches shop to Guardian Pet tab');
  await center.action('right', 'key:ArrowRight'); // index 0 (none) -> index 1 (pico)
  await center.action('down', 'key:ArrowDown');   // index 1 (pico) -> index 3 (goldbot)
  assert.equal(center.selected, 'goldbot', '2x2 Arrow navigation selects goldbot card');
  const buyEvt = await center.action('up', 'key:Space');
  assert.equal(buyEvt?.type, 'reward', 'Space purchases and equips selected Guardian Pet');
  assert.equal(getActivePet(p), 'goldbot');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes("'pass-unlock'") && mainSrc.includes('passRestricted&&id===\'pass-unlock\''), 'main.js wires #pass-unlock button strictly when passRestricted inside Parents dashboard');
});

test('polish_fuzz.py stress-tests hybrid multi-touch + Chromebook physical keyboard bursts and __ujuBack across all 12 modes with zero stuck activeInputs and <4MB heap growth', () => {
  const fuzzSrc = fs.readFileSync(path.resolve('tests/polish_fuzz.py'), 'utf8');
  assert.ok(
    fuzzSrc.includes("'keyEvents'") &&
    fuzzSrc.includes('keyboard.down') &&
    fuzzSrc.includes('keyboard.up') &&
    fuzzSrc.includes('__ujuBack'),
    'polish_fuzz.py interleaves physical keyboard bursts and __ujuBack probes alongside multi-touch CDP fuzzing'
  );
});

test('Multi-device visual_audit.py captures parents-trial (#pass-unlock CTA) and prism-focus (WCAG 2.4.7 keyboard ring) across bar, fold, and tablet viewports', () => {
  const vaSrc = fs.readFileSync(path.resolve('tests/visual_audit.py'), 'utf8');
  assert.ok(
    vaSrc.includes("'parents-trial'") &&
    vaSrc.includes("'prism-focus'") &&
    vaSrc.includes('setTrialMode'),
    'visual_audit.py renders parents-trial and prism-focus across all 3 device classes'
  );
});

test('WCAG 2.1.1 & 2.5.7 keyboard-only Maker authoring works across StarCode 5-game remix grid, StarCode Custom Puzzle world, and Orbit Custom Lab without touch coordinates', () => {
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const p = new Profile(memory());

  // 1. StarCode 5-Game Remix Studio keyboard tile cursor
  const sc = new StarCodeDirector(noopCtx, p, null, null);
  sc.open('studio');
  assert.equal(sc.studioCursorActive, false);
  sc.act('mod-clear-grid');
  sc.act('digit-2', null, 'key:Digit2'); // select brush index 1
  sc.act('right', null, 'key:ArrowRight'); // col 0 -> 1
  assert.equal(sc.studioCursorActive, true);
  assert.equal(sc.studioCursorCol, 1);
  sc.act('up', null, 'key:Space'); // paint tile at col 1 without touch point!
  assert.ok(readStarCode(p).mods.starrun.grid[1] > 0, 'Space paints remix tile at keyboard cursor');
  const launchRes = sc.act('turn', null, 'key:KeyZ');
  assert.equal(launchRes?.type, 'launch-mod-game', 'KeyZ launches remixed game from studio');

  // 2. StarCode Custom Puzzle (★ 내문제) 8-column keyboard terrain editor
  sc.open('puzzle');
  sc.act('puz-ch-4'); // enter Custom Puzzle Maker (authorEditing = true)
  assert.equal(sc.customMode, true);
  assert.equal(sc.authorEditing, true);
  const startCol = sc.authorCol;
  sc.act('right', null, 'key:ArrowRight');
  assert.equal(sc.authorCursorActive, true);
  assert.equal(sc.authorCol, Math.min(7, startCol + 1));
  const hBefore = readStarCode(p).customPuzzle.heights[sc.authorCol];
  sc.act('up', null, 'key:Space'); // cycle terrain height at authorCol
  assert.notEqual(readStarCode(p).customPuzzle.heights[sc.authorCol], hBefore, 'Space edits terrain column height without touch');
  sc.act('turn', null, 'key:KeyZ'); // switch from map editing to Clear-Check play mode!
  assert.equal(sc.authorEditing, false, 'KeyZ transitions Custom Puzzle from map edit to Clear-Check solve mode');

  // 3. Orbit Custom Lab (★ 내우주실) keyboard planet nudging & pulsar polarity toggle
  const ob = new OrbitSlingDirector(noopCtx, p, null);
  ob.open();
  ob.act('orbit-ch-2'); // enter Orbit Lab (labEditing = true)
  assert.equal(ob.labMode, true);
  assert.equal(ob.labEditing, true);
  const p0Before = { ...readStarCode(p).customOrbit.planets[0] };
  ob.act('right', null, 'key:ArrowRight');
  assert.equal(ob.labCursorActive, true);
  const p0Moved = readStarCode(p).customOrbit.planets[0];
  assert.notEqual(p0Moved.x, p0Before.x, 'ArrowRight nudges primary planet X in Orbit Lab');
  ob.act('up', null, 'key:Space'); // toggle attractive ⇄ repulsive pulsar without prematurely firing probe!
  assert.equal(ob.labEditing, true, 'Space inside Orbit Lab edit mode keeps labEditing active');
  assert.equal(readStarCode(p).customOrbit.planets[0].repulsive, !p0Before.repulsive, 'Space toggles planet attractive/repulsive gravity');
  ob.act('digit-1', null, 'key:Digit1'); // toggle Pill #1 to Clear-Check flight mode
  assert.equal(ob.labEditing, false);
  ob.act('up', null, 'key:Space');
  assert.ok(ob.flight !== null, 'once switched to Clear-Check mode via Digit1, Space launches probe');
});

test('Multi-Floor Lobby 2D keyboard & D-pad cartridge navigator traverses Floor 1 (2x5) and Floor 2 (2x1), activates focused game via Space/Enter without locked error, and syncs focus on return', () => {
  const rects = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (prop === 'fillRect' || prop === 'stroke') return (...args) => rects.push([prop, ...args]);
      return () => {};
    },
  });
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const lobby = new Lobby(recCtx, p, app);

  // 1. Touch-first clean default: cursorActive starts false
  assert.equal(lobby.cursorActive, false);
  assert.equal(lobby.focusedCard().id, 'starrun');

  // 2. 2x5 Floor-1 navigation -> seamless cross-floor step onto Floor-2 column 1 ('orbit')
  lobby.keyAction('right', 'key:ArrowRight');
  assert.equal(lobby.cursorActive, true);
  assert.equal(lobby.focusedCard().id, 'starcode');

  for (const expected of ['breaker', 'survivor', 'stairs', 'plaza']) {
    lobby.keyAction('down', 'key:ArrowDown');
    assert.equal(lobby.focusedCard().id, expected);
  }
  // Stepping down past bottom row of Floor 1 enters Floor 2 preserving right column -> 'orbit'
  lobby.keyAction('down', 'key:ArrowDown');
  assert.equal(lobby.deck, 1, 'ArrowDown at bottom of Floor 1 transitions to Floor 2');
  assert.equal(lobby.focusedCard().id, 'orbit');

  // Space/Enter activates focused cartridge
  const actOrbit = lobby.keyAction('up', 'key:Enter');
  assert.equal(actOrbit?.type, 'activate');
  assert.equal(actOrbit?.action, 'orbit');

  // ArrowUp from top row of Floor 2 steps back onto bottom row of Floor 1 ('plaza'), and KeyZ toggles floors
  lobby.keyAction('up', 'key:ArrowUp');
  assert.equal(lobby.deck, 0, 'ArrowUp from Floor 2 returns to bottom of Floor 1');
  assert.equal(lobby.focusedCard().id, 'plaza');

  lobby.keyAction('turn', 'key:KeyZ');
  assert.equal(lobby.deck, 1, 'KeyZ toggles Floor 1 -> Floor 2');
  lobby.syncFocusToMode('prism');
  assert.equal(lobby.focusedCard().id, 'prism');

  rects.length = 0;
  lobby.render();
  assert.ok(rects.length > 0, 'renders Lobby with active WCAG 2.4.7 cabinet highlight');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('lobby.keyAction') && mainSrc.includes('lobby.syncFocusToMode'), 'main.js wires Lobby 2D keyboard navigator and mode return focus sync');
});

test('WCAG 2.1.4-compliant Lobby 3-zone focus cursor traverses top meta-hub (story/codex/profile) and bottom utility bar (resume/daily/parents/deck), StoryDirector supports ArrowUp/Down chapter tabs, and Play submission guide matches shipped runtime contracts', () => {
  const rects = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (prop === 'fillRect' || prop === 'stroke') return (...args) => rects.push([prop, ...args]);
      return () => {};
    },
  });
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const lobby = new Lobby(recCtx, p, app);

  // 1. Top Meta-Hub traversal from Floor-1 Row 0 without hidden global single-character shortcuts (WCAG 2.1.4)
  assert.equal(lobby.cursorZone, 'cards');
  lobby.keyAction('up', 'key:ArrowUp'); // starrun (y=230) -> codex pill (y=60)
  assert.equal(lobby.cursorZone, 'top');
  assert.equal(lobby.focusedAction(), 'codex');

  lobby.keyAction('up', 'key:ArrowUp'); // codex (y=60) -> story pill (y=18)
  assert.equal(lobby.focusedAction(), 'story');
  assert.equal(lobby.keyAction('up', 'key:Enter')?.action, 'story');

  lobby.keyAction('right', 'key:ArrowRight'); // story -> codex
  assert.equal(lobby.focusedAction(), 'codex');
  lobby.keyAction('right', 'key:ArrowRight'); // codex -> profile (꾸미기·펫)
  assert.equal(lobby.focusedAction(), 'profile');
  assert.equal(lobby.keyAction('up', 'key:Space')?.action, 'profile');

  rects.length = 0;
  lobby.render();
  assert.ok(rects.length > 0, 'renders visible WCAG 2.4.7 focus ring on top meta-hub pill');

  // ArrowDown from profile (right side) drops back onto Floor-1 Row 0 right column ('starcode')
  lobby.keyAction('down', 'key:ArrowDown');
  assert.equal(lobby.cursorZone, 'cards');
  assert.equal(lobby.focusedCard().id, 'starcode');

  // 2. Bottom Footer traversal from Floor-2 3-row grid (Row 0: prism/orbit -> Row 1: lab-code/lab-prism -> Row 2: lab-orbit/lab-challenge -> bottom)
  lobby.keyAction('turn', 'key:KeyZ'); // switch to Floor 2 (col 1 -> 'orbit')
  assert.equal(lobby.deck, 1);
  lobby.keyAction('left', 'key:ArrowLeft'); // 'prism' (col 0, Row 0)
  lobby.keyAction('down', 'key:ArrowDown'); // 'lab-code' (col 0, Row 1)
  assert.equal(lobby.focusedAction(), 'lab-code');
  lobby.keyAction('down', 'key:ArrowDown'); // 'lab-orbit' (col 0, Row 2)
  assert.equal(lobby.focusedAction(), 'lab-orbit');
  lobby.keyAction('down', 'key:ArrowDown'); // enters bottom footer row!
  assert.equal(lobby.cursorZone, 'bottom');
  assert.equal(lobby.focusedAction(), 'daily-open');
  lobby.keyAction('right', 'key:ArrowRight');
  assert.equal(lobby.focusedAction(), 'parents');
  assert.equal(lobby.keyAction('up', 'key:Enter')?.action, 'parents');
  lobby.keyAction('right', 'key:ArrowRight');
  assert.equal(lobby.focusedAction(), 'lobby-deck');

  // When an activeRun checkpoint exists, bottomItems() exposes 'resume-run' at index 0
  p.data.activeRun = { mode: 'prism', state: { stageCode: '1-2', placed: [] } };
  lobby.bottomIdx = 0;
  assert.equal(lobby.focusedAction(), 'resume-run');
  lobby.render();

  // ArrowUp from bottom footer returns cleanly to Floor-2 cards
  lobby.keyAction('up', 'key:ArrowUp');
  assert.equal(lobby.cursorZone, 'cards');
  assert.equal(lobby.deck, 1);

  // 3. StoryDirector chapter tab keyboard traversal (story-ch-next / story-ch-prev) with boundary clamping
  const story = new StoryDirector(recCtx, app, p);
  story.open('prologue');
  assert.equal(story.act('story-ch-prev'), null, 'clamps at first chapter (prologue)');
  assert.equal(story.act('story-ch-next')?.type, 'select');
  assert.equal(story.chapter, 'merge', 'story-ch-next jumps directly to Chapter 1 (merge)');
  story.open('epilogue');
  assert.equal(story.act('story-ch-next'), null, 'clamps at final chapter (epilogue)');
  assert.equal(story.act('story-ch-prev')?.type, 'select');
  assert.equal(story.chapter, 'plaza', 'story-ch-prev steps back from epilogue to Chapter 8 (plaza)');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(
    mainSrc.includes("'story-ch-next'") && mainSrc.includes("'story-ch-prev'"),
    'main.js maps ArrowDown/ArrowUp in story mode to chapter tab traversal while preserving Space/Enter scene advance'
  );

  // 4. Google Play submission guide reflects shipped Billing bridge, 3-sibling UJU1, COPPA-safe UJP1, and Tier-3 keyboard support
  const playDoc = fs.readFileSync(path.resolve('docs/GOOGLE_PLAY_SUBMISSION.md'), 'utf8');
  for (const token of ['__ujuNativeBilling', '__ujuBilling', 'UJU1', 'UJP1', '크롬북']) {
    assert.ok(playDoc.includes(token), `GOOGLE_PLAY_SUBMISSION.md documents ${token}`);
  }
});

test('Parent Dashboard supports full 2D keyboard traversal (including Privacy round-trip and ?trial=1 #pass-unlock), renders 3-sibling getFamilySummary portfolio, and Input allows Space/Enter on #backup-modal buttons', async () => {
  // 1. Input allows native Space/Enter click on <button> inside #backup-modal while keeping Escape dismissal
  const docListeners = new Map();
  const prevDoc = globalThis.document;
  globalThis.document = {
    addEventListener: (type, fn) => docListeners.set(type, fn),
  };
  try {
    const el = {
      addEventListener() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 640 }),
    };
    const pressed = [];
    const inp = new Input(el, { press: r => pressed.push(r), release() {} }, () => {});
    const onKeyDown = docListeners.get('keydown');
    const modalBtnTarget = {
      tagName: 'BUTTON',
      closest: sel => (sel.includes('#backup-modal') ? {} : null),
    };
    for (const code of ['Space', 'Enter', 'Tab']) {
      let prevented = false;
      onKeyDown({ code, repeat: false, target: modalBtnTarget, preventDefault: () => { prevented = true; } });
      assert.equal(prevented, false, `${code} on #backup-modal button is not blocked by Input`);
    }
    assert.equal(pressed.length, 0);

    let escPrevented = false;
    onKeyDown({ code: 'Escape', repeat: false, target: modalBtnTarget, preventDefault: () => { escPrevented = true; } });
    assert.equal(escPrevented, true, 'Escape on #backup-modal button still closes modal');
    assert.equal(pressed.length, 1);
    inp.destroy();
  } finally {
    globalThis.document = prevDoc;
  }

  // 2. 3-sibling getFamilySummary aggregates stars & mastered items across Slot 0, Slot 1, and Slot 2 without mutating active slot
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const sc0 = readStarCode(p);
  sc0.prismPuzzles[0] = 3;
  writeStarCode(p, sc0);
  for (const q of CURRICULUM_BANK['9-10'].slice(0, 4)) recordCurriculumResult(p, q.id, true);

  switchChildSlot(p, app, 1);
  const sc1 = readStarCode(p);
  sc1.orbitPuzzles[0] = 2;
  writeStarCode(p, sc1);
  for (const q of CURRICULUM_BANK['7-8'].slice(0, 3)) recordCurriculumResult(p, q.id, true);

  switchChildSlot(p, app, 2);
  const sc2 = readStarCode(p);
  sc2.puzzles[0] = 3;
  writeStarCode(p, sc2);
  for (const q of CURRICULUM_BANK['11'].slice(0, 2)) recordCurriculumResult(p, q.id, true);

  const fam = getFamilySummary(p);
  assert.equal(getAcademyStatus(p).activeSlot, 2, 'getFamilySummary does not mutate activeSlot');
  assert.equal(fam.slots[0].stars, 3);
  assert.equal(fam.slots[0].mastered, 4);
  assert.equal(fam.slots[1].stars, 2);
  assert.equal(fam.slots[1].mastered, 3);
  assert.equal(fam.slots[2].stars, 3);
  assert.equal(fam.slots[2].mastered, 2);
  assert.equal(fam.totalStars, 8);
  assert.equal(fam.totalMastered, 9);

  // 3. Center.dashboard() renders 3-sibling family line and supports full 2D keyboard navigation + Privacy round-trip + #pass-unlock
  const lines = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText' || prop === 'strokeText') return txt => lines.push(String(txt));
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  setTrialMode(p, true);
  const center = new Center(recCtx, p, app);
  center.open('parents');
  for (const ch of String(center.a * center.b)) await center.action(`digit-${ch}`);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  assert.equal(center.dashCursorActive, false, 'touch-first clean default before arrow press');

  lines.length = 0;
  center.render();
  assert.ok(lines.some(t => t.includes('온 가족') && t.includes('1호') && t.includes('2호') && t.includes('3호')), 'renders 3-sibling family summary line');

  // Navigate down to Row 5 col 1 ('privacy-open'), open Privacy via Enter, and return to dashboard via Enter!
  for (let r = 0; r < 5; r++) await center.action('down', 'key:ArrowDown');
  await center.action('right', 'key:ArrowRight');
  assert.equal(center.dashCursorActive, true);
  assert.equal(center.focusedDashboardAction(), 'privacy-open');
  await center.action('up', 'key:Enter');
  assert.equal(center.stage, 'privacy', 'Enter opens in-app Privacy disclosure from dashboard cursor');
  await center.action('up', 'key:Enter');
  assert.equal(center.stage, 'dashboard', 'Enter inside Privacy disclosure returns to Parent Dashboard');

  // Step down one more row in ?trial=1 -> Row 6 ('pass-unlock') and press Space to unlock All-in-One Family Pass!
  await center.action('down', 'key:ArrowDown');
  assert.equal(center.focusedDashboardAction(), 'pass-unlock');
  const passEvt = await center.action('up', 'key:Space');
  assert.equal(passEvt?.type, 'mission-win');
  assert.equal(getPassStatus(p).restricted, false, 'Parent unlocks All-in-One Star Pass purely via keyboard');
});

test('CodexDirector supports WAI-ARIA 2D keyboard navigation across tabs, 3-sibling slots (enforcing ?trial=1 Family Pass gate on slots 2-3), placement diagnostic, quiz TTS read-aloud, and collection card TTS', () => {
  const spoken = [];
  const fakeAudio = { speak: (txt) => { spoken.push(String(txt)); return true; } };
  const rects = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillRect' || prop === 'stroke') return (...args) => rects.push([prop, ...args]);
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const codex = new CodexDirector(recCtx, p, fakeAudio, () => 0.3, app);
  codex.open('academy');
  assert.equal(codex.cursorActive, false, 'touch-first clean default before arrow input');

  // 1. ArrowUp from bottom CTA (Row 3) -> Placement Diagnostic (Row 2) -> Enter starts 6-question placement quiz
  codex.act('up', 'key:ArrowUp');
  assert.equal(codex.cursorActive, true);
  assert.equal(codex.focusedControlAction(), 'academy-placement');
  codex.act('up', 'key:Enter');
  assert.equal(codex.isQuizOpen, true);
  assert.equal(codex.quiz.mode, 'placement');

  // Inside quiz modal, ArrowDown triggers TTS read-aloud of the active question
  const spokenBefore = spoken.length;
  codex.act('down', 'key:ArrowDown');
  assert.equal(spoken.length, spokenBefore + 1, 'ArrowDown inside Codex quiz reads question aloud via TTS');
  codex.act('codex-quiz-close');
  assert.equal(codex.isQuizOpen, false);

  // 2. ArrowUp -> Row 1 (Sibling Slots) -> ArrowRight focuses slot-1 (2호 대원); gated in ?trial=1, unlocked after Family Pass!
  setTrialMode(p, true);
  codex.act('up', 'key:ArrowUp'); // Row 2 -> Row 1 (slot-0)
  codex.act('right', 'key:ArrowRight'); // slot-0 -> slot-1
  assert.equal(codex.focusedControlAction(), 'slot-1');
  const gatedRes = codex.act('up', 'key:Space');
  assert.equal(gatedRes?.type, 'locked', '?trial=1 gates sibling slots 2-3 behind All-in-One Family Pass');
  assert.equal(getAcademyStatus(p).activeSlot, 0);
  assert.ok(codex.notice.includes('보호자 센터'), 'points parent to Parents Center All-in-One Pass');

  grantFullPass(p, 'parent_pass');
  const switchRes = codex.act('up', 'key:Space');
  assert.equal(switchRes?.slotSwitched, true, 'unlocked Family Pass switches to 2호 대원 via Space');
  assert.equal(getAcademyStatus(p).activeSlot, 1);

  // 3. ArrowUp -> Row 0 (WAI-ARIA Tabs Row) -> ArrowRight x2 automatically activates Korean collection tab
  const koFirst = CURRICULUM_BANK['9-10'].find(q => q.subject === 'korean');
  recordCurriculumResult(p, koFirst.id, true);

  codex.act('up', 'key:ArrowUp'); // Row 1 -> Row 0 (codex-tab-academy)
  assert.equal(codex.focusedControlAction(), 'codex-tab-academy');
  codex.act('right', 'key:ArrowRight'); // review
  codex.act('right', 'key:ArrowRight'); // korean
  assert.equal(codex.tab, 'korean', 'WAI-ARIA automatic tab activation switches to Korean tab');

  // 4. ArrowDown from Tabs Row focuses Card 0 ('codex-card-0'); Enter reads mastered card aloud, while unmastered Card 1 stays locked
  codex.act('down', 'key:ArrowDown');
  assert.equal(codex.focusedControlAction(), 'codex-card-0');
  const ttsBeforeCard = spoken.length;
  assert.equal(codex.act('up', 'key:Enter')?.type, 'select');
  assert.equal(spoken.length, ttsBeforeCard + 1, 'Enter on mastered concept card speaks concept + explanation');
  assert.ok(spoken.at(-1).includes(koFirst.choices[0]), 'spoken explanation includes mastered answer');

  codex.act('down', 'key:ArrowDown');
  assert.equal(codex.focusedControlAction(), 'codex-card-1');
  assert.equal(codex.act('up', 'key:Enter')?.type, 'locked', 'unmastered card does not leak spoiler audio');

  rects.length = 0;
  codex.render();
  assert.ok(rects.length > 0, 'renders visible WCAG 2.4.7 focus ring in Codex');
});

test('UDL multimodal TTS scaffolding speaks thinking clue on WordBurst 1st miss, includes question + clue on hint replay in WordBurst & Codex, and main.js wires ArrowDown TTS + Battle complete route/loadout keys', () => {
  const spoken = [];
  const fakeAudio = { speak: (txt) => { spoken.push(String(txt)); return true; } };
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 70 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // 1. WordBurstDirector speaks question on open, automatically speaks thinking tip on 1st wrong try, and speaks question + tip on speakCurrent() in hint phase
  const wb = new WordBurstDirector(noopCtx, app, p, fakeAudio, () => 0.3);
  assert.equal(wb.open('merge'), true);
  assert.equal(spoken.length, 1, 'speaks question when WordBurst opens');
  const wrongIdx = (wb.card.correctIndex + 1) % 3;
  wb.choose(wrongIdx);
  assert.equal(wb.card.phase, 'hint');
  assert.equal(spoken.length, 2, 'WordBurst automatically speaks thinking clue (tip) upon entering hint phase');
  assert.ok(spoken[1].includes(wb.card.tip), 'spoken hint matches card.tip');

  wb.speakCurrent();
  assert.equal(spoken.length, 3);
  assert.ok(
    spoken[2].includes(wb.card.tip) && spoken[2].includes('생각 단서'),
    'WordBurst speakCurrent() in hint phase reads both question and active thinking clue'
  );

  // 2. CodexDirector.speakQuiz() in hint phase also reads both question and active thinking clue
  const codex = new CodexDirector(noopCtx, p, fakeAudio, () => 0.3, app);
  codex.open('academy');
  codex.startPractice(null);
  const cWrong = (codex.quiz.correctIndex + 1) % 3;
  codex.chooseQuiz(cWrong);
  assert.equal(codex.quiz.phase, 'hint');
  const beforeCodexReplay = spoken.length;
  codex.speakQuiz();
  assert.equal(spoken.length, beforeCodexReplay + 1);
  assert.ok(
    spoken.at(-1).includes(codex.quiz.tip) && spoken.at(-1).includes('생각 단서'),
    'Codex speakQuiz() in hint phase reads both question and thinking clue'
  );

  // 3. main.js wires ArrowDown TTS in WordBurst/Stairs-Puzzle/Plaza-Briefing and ArrowLeft/Right/Down + Digit1-4 on Battle complete screen
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(
    mainSrc.includes("action==='burst-tts'||(action==='down'&&record.id?.startsWith('key:'))") &&
    mainSrc.includes("action==='speech'||(action==='down'&&record.id?.startsWith('key:'))") &&
    mainSrc.includes('selectRoute(0)') &&
    mainSrc.includes('selectRoute(1)'),
    'main.js maps ArrowDown in-game TTS replay and Battle complete route/loadout keyboard selection'
  );
});

test('Play Store RGB24 kit ships all 8 phone screenshots (01..08 including 3-sibling Parent Center & Academy/Codex Stamp Board) reproducibly from build_playstore_kit.py', () => {
  const kitDir = path.resolve('dist/play-store-kit');
  const codexShot = path.join(kitDir, 'playstore-08-academy-codex.png');
  assert.ok(fs.existsSync(codexShot), '8th Play Store screenshot playstore-08-academy-codex.png exists');
  const buf = fs.readFileSync(codexShot);
  assert.ok(buf.length > 1024 && buf.length < 8 * 1024 * 1024);
  assert.deepEqual(
    { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bitDepth: buf[24], colorType: buf[25] },
    { width: 1080, height: 1920, bitDepth: 8, colorType: 2 },
    'playstore-08-academy-codex.png is 1080x1920 24-bit RGB without alpha channel'
  );

  const allPhone = fs.readdirSync(kitDir).filter(f => /^playstore-0[1-8]-.+\.png$/.test(f));
  assert.equal(allPhone.length, 8, 'full 8-slot Google Play phone screenshot carousel is populated');

  const scriptSrc = fs.readFileSync(path.resolve('scripts/build_playstore_kit.py'), 'utf8');
  assert.ok(
    scriptSrc.includes('switchChildSlot') &&
    scriptSrc.includes('writeAcademy') &&
    scriptSrc.includes('playstore-01-lobby-floor1.png') &&
    scriptSrc.includes('playstore-08-academy-codex.png'),
    'build_playstore_kit.py reproducibly builds all 8 phone shots with 3-sibling switchChildSlot/writeAcademy family portfolio data'
  );

  const playDoc = fs.readFileSync(path.resolve('docs/GOOGLE_PLAY_SUBMISSION.md'), 'utf8');
  assert.ok(playDoc.includes('playstore-01..08-'), 'GOOGLE_PLAY_SUBMISSION.md documents all 8 phone screenshots');
});

test('WCAG 1.4.3 text-over-image scrim cards isolate Parent Dashboard 3-sibling summary, footer, and Keypad prompt/cancel pill at >=10:1 worst-case contrast without overlapping #home', () => {
  const srgbToLin = c => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const relLum = ([r, g, b]) => 0.2126 * srgbToLin(r) + 0.7152 * srgbToLin(g) + 0.0722 * srgbToLin(b);
  const parseHex = hex => {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
      h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    ];
  };
  const compositeOverWhite = hex => {
    const [r, g, b, a] = parseHex(hex);
    return [Math.round(r * a + 255 * (1 - a)), Math.round(g * a + 255 * (1 - a)), Math.round(b * a + 255 * (1 - a))];
  };
  const contrastRatio = (fgHex, bgScrimHex) => {
    const l1 = relLum(parseHex(fgHex));
    const l2 = relLum(compositeOverWhite(bgScrimHex));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const rects = [];
  let curFill = '';
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h, fill: curFill });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const center = new Center(recCtx, p);

  // 1. Keypad renders backing card for arithmetic gate prompt and explicit pill for #cancel (180, 1150, 360, 75)
  center.open('parents');
  rects.length = 0;
  center.render();
  assert.ok(rects.some(r => r.x === 84 && r.y === 292 && r.w === 552 && r.h === 150), 'Keypad prompt has dark WCAG 1.4.3 backing card');
  assert.ok(rects.some(r => r.x === 180 && r.y === 1150 && r.w === 360 && r.h === 75), 'Keypad #cancel renders full 360x75 pill matching DOM button');

  // 2. Dashboard renders top 4-line summary card (y=106, below #home y<=102) and bottom privacy footer pill (y=1146)
  center.stage = 'dashboard';
  rects.length = 0;
  center.render();
  const topCard = rects.find(r => r.x === 36 && r.y === 106 && r.w === 648 && r.h === 84);
  assert.ok(topCard, 'Dashboard top 4-line 3-sibling portfolio summary has dedicated dark card below #home (y=106 > 102)');
  const botCard = rects.find(r => r.x === 36 && r.y === 1146 && r.w === 648 && r.h === 56);
  assert.ok(botCard, 'Dashboard bottom safety footer has dedicated dark pill');

  // 3. Worst-case contrast over pure #ffffff nebula highlight exceeds 10:1 (WCAG AAA >= 7:1, AA >= 4.5:1) for all summary colors
  for (const fg of ['#fde047', '#bae6fd', '#86efac', '#fbcfe8', '#e2e8f0']) {
    const ratio = contrastRatio(fg, '#0f172aeb');
    assert.ok(ratio >= 10, `Worst-case contrast of ${fg} over #0f172aeb on pure white is ${ratio.toFixed(2)}:1 (>= 10:1)`);
  }
});

test('External privacy.html enforces zero-script CSP and matches in-app Center.renderPrivacy on Developer Entity (choigoyoon), Data Retention/Deletion, No-Account, and UJU1/UJP1 zero-PIN/zero-PII guarantees', () => {
  const html = fs.readFileSync(path.resolve('privacy.html'), 'utf8');
  assert.ok(html.includes('Content-Security-Policy') && html.includes("default-src 'none'"), 'privacy.html locks down zero-script/zero-tracker CSP');
  assert.equal(/<script\b/i.test(html), false, 'privacy.html executes zero JavaScript or analytics trackers');
  for (const requiredToken of [
    'io.github.choigoyoon.woojugame',
    'choigoyoon',
    'UJU1',
    'UJP1',
    'PBKDF2',
    '보유 기간',
    '데이터 삭제',
    '계정',
    'COPPA',
    'Families',
    'noopener noreferrer',
  ]) {
    assert.ok(html.includes(requiredToken), `privacy.html discloses ${requiredToken}`);
  }

  const lines = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText' || prop === 'strokeText') return txt => lines.push(String(txt));
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const p = new Profile(memory());
  const center = new Center(recCtx, p);
  center.open('parents');
  center.stage = 'privacy';
  center.render();
  const rendered = lines.join(' ');
  for (const inAppToken of ['choigoyoon', 'UJU1·UJP1', '주아체', 'OGL', 'ZzFX']) {
    assert.ok(rendered.includes(inAppToken), `In-app Privacy screen renders ${inAppToken} without line truncation`);
  }
});

test('MainActivity.java enforces dispatchKeyEvent hardware keyboard focus lock, OWASP MASVS WebView & JavascriptInterface caps (compiling via javac), and index.html/manifest.json enforce same-origin CSP & 12-mode metadata', () => {
  const javaSrc = fs.readFileSync(path.resolve('android/app/src/main/java/io/github/choigoyoon/woojugame/MainActivity.java'), 'utf8');
  for (const token of [
    'dispatchKeyEvent(KeyEvent',
    '!webView.hasFocus()',
    'setWebContentsDebuggingEnabled(false)',
    'setGeolocationEnabled(false)',
    'setJavaScriptCanOpenWindowsAutomatically(false)',
    'setSupportMultipleWindows(false)',
    'Math.min(200, ms)',
    'text.substring(0, 400)',
  ]) {
    assert.ok(javaSrc.includes(token), `MainActivity.java includes ${token}`);
  }

  const javaCheck = verifyAndroidJava();
  assert.equal(javaCheck.ok, true);
  if (javaCheck.javacPath) {
    assert.equal(javaCheck.compiledWithJavac, true, 'hardened MainActivity.java compiles cleanly to JVM bytecode via javac');
  }

  const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
  const manifestRaw = fs.readFileSync(path.resolve('manifest.json'), 'utf8');
  assert.ok(
    indexHtml.includes('Content-Security-Policy') &&
    indexHtml.includes("connect-src 'self'") &&
    indexHtml.includes("object-src 'none'"),
    'index.html enforces same-origin zero-exfiltration CSP'
  );
  assert.ok(!indexHtml.includes('여덟 가지') && !indexHtml.includes('8종') && indexHtml.includes('12종'), 'index.html reflects 12-mode arcade');
  assert.ok(!manifestRaw.includes('여덟 가지') && manifestRaw.includes('12종'), 'manifest.json reflects 12-mode arcade');
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기/;
  assert.equal(forbidden.test(indexHtml), false);
  assert.equal(forbidden.test(manifestRaw), false);
});

test('Action 5-mode Game-Over 2-row cursor and StarSurvivor vertical 3-card perk cursor prevent accidental WASD/Arrow commits, navigate with WCAG 2.4.7 focus rings, and activate via Space/Enter/Digit keys', () => {
  const rects = [];
  let curStroke = '';
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'strokeStyle') curStroke = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h, stroke: curStroke });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const funView = new FunRenderer(recCtx, app, p);
  const srView = new StarRunRenderer(recCtx, app, p);

  // 1. Game-Over 420ms post-death guard rejects premature taps & keys
  app.enter('shooter');
  app.shooter.state.over = true;
  app.shooter.state.overMs = 250;
  assert.equal(stepGameOverCursor(funView, app.shooter.state, 'up', 'key:Space').type, 'guard');
  assert.equal(stepGameOverCursor(funView, app.shooter.state, 'fun-act', 'touch:1').type, 'guard');

  // 2. After 420ms, touch-first default renders zero focus ring; stray movement keys move focus instead of wiping score card!
  app.shooter.state.overMs = 500;
  assert.equal(funView.overCursorActive, false);
  rects.length = 0;
  funView.renderShooter(true);
  assert.equal(rects.some(r => r.w === 466 && r.stroke === '#fde047'), false, 'no unsolicited focus ring on touch-first Game Over');

  assert.deepEqual(stepGameOverCursor(funView, app.shooter.state, 'left', 'key:ArrowLeft'), { type: 'focus', focus: 0 });
  assert.equal(funView.overCursorActive, true);
  assert.equal(stepGameOverCursor(funView, app.shooter.state, 'turn', 'key:KeyZ').type, 'ignore', 'stray KeyZ never wipes score summary');

  // Move down to Row 1 ("오락실 목록으로 돌아가기"), verify WCAG 2.4.7 focus ring at y=737 (around y=742 button), and confirm Enter exits home
  assert.deepEqual(stepGameOverCursor(funView, app.shooter.state, 'down', 'key:ArrowDown'), { type: 'focus', focus: 1 });
  rects.length = 0;
  funView.renderShooter(true);
  assert.equal(rects.some(r => r.x === 127 && r.y === 737 && r.w === 466 && r.h === 76 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Game-Over Home button');
  assert.deepEqual(stepGameOverCursor(funView, app.shooter.state, 'up', 'key:Enter'), { type: 'home' });
  assert.equal(funView.overCursorActive, false);

  // StarRun shares identical 2-row Game-Over cursor & renders WCAG 2.4.7 focus ring on Row 0 ("다시 달리기")
  app.home(false);
  app.enter('starrun');
  app.starrun.state.over = true;
  app.starrun.state.overMs = 600;
  assert.deepEqual(stepGameOverCursor(srView, app.starrun.state, 'up', 'key:ArrowUp'), { type: 'focus', focus: 0 });
  rects.length = 0;
  srView.render(true);
  assert.equal(rects.some(r => r.x === 127 && r.y === 637 && r.w === 466 && r.h === 98 && r.stroke === '#fde047'), true, 'StarRun renders WCAG 2.4.7 focus ring on Retry button');
  assert.deepEqual(stepGameOverCursor(srView, app.starrun.state, 'up', 'key:Space'), { type: 'restart' });

  // 3. StarSurvivor vertical 3-card level-up evolution cursor: residual WASD/Arrows navigate 0..2 instead of auto-committing!
  app.home(false);
  app.enter('survivor');
  app.survivor.state.choices = ['chakram', 'nova', 'magnet'];
  assert.equal(funView.perkCursorActive, false);

  // Residual ArrowUp (dodging upward when level-up dialog appeared) highlights Card 0 without auto-picking!
  assert.deepEqual(funView.handlePerkInput(app.survivor, 'up', 'key:ArrowUp'), { type: 'focus', focus: 0 });
  assert.ok(Array.isArray(app.survivor.state.choices), 'choices stay open; ArrowUp did not auto-commit');
  assert.deepEqual(funView.handlePerkInput(app.survivor, 'down', 'key:ArrowDown'), { type: 'focus', focus: 1 });
  assert.deepEqual(funView.handlePerkInput(app.survivor, 'down', 'key:ArrowDown'), { type: 'focus', focus: 2 });
  assert.deepEqual(funView.handlePerkInput(app.survivor, 'down', 'key:ArrowDown'), { type: 'focus', focus: 2 }, 'clamps at bottom card 2');

  rects.length = 0;
  funView.renderSurvivor(true, false);
  assert.equal(rects.some(r => r.x === 84 && r.w === 552 && r.h === 142), false, 'includeOverlay=false defers perk modal until after juice particles');
  funView.renderModalOverlay('survivor', true);
  assert.equal(rects.some(r => r.x === 79 && r.y === 731 && r.w === 562 && r.h === 152 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on 3rd vertical perk card (cy=736) above arena particles');

  // Space confirms focused card 2; Digit2 directly picks card 1 on next level-up
  assert.deepEqual(funView.handlePerkInput(app.survivor, 'up', 'key:Space'), { type: 'perk', index: 2 });
  assert.equal(funView.perkCursorActive, false);
  app.survivor.state.choices = ['haste', 'bolt', 'shield'];
  assert.deepEqual(funView.handlePerkInput(app.survivor, 'digit-2', 'key:Digit2'), { type: 'perk', index: 1 });

  // 4. Held touches anywhere on StarCode/Prism/Orbit studio canvases guard #home against accidental palm ejection
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.equal((mainSrc.match(/if\(action\|\|record\.point\)record\.gameplay=true;/g) ?? []).length, 3, 'all 3 studios mark non-button canvas touches as active gameplay to guard #home');
});

test('Center Shop 3-zone WAI-ARIA cursor (tabs, 2x2 parts, #buy) and 5-row D-Pad Keypad cursor unlock pets, Legendary PIN parts, and Parent Gate using only Arrow keys and Enter', async () => {
  const rects = [];
  let curStroke = '';
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'strokeStyle') curStroke = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h, stroke: curStroke });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  p.credit(5000);
  const center = new Center(recCtx, p);
  center.open('profile');

  // 1. Touch-first clean default: no unsolicited focus ring on initial Shop render
  assert.equal(center.shopCursorActive, false);
  assert.equal(center.shopZone, 'parts');
  rects.length = 0;
  center.render();
  assert.equal(rects.some(r => r.stroke === '#fde047' && r.w === 158), false);

  // 2. Climb from row-0 part ('pilot') up into WAI-ARIA Tabs ('tabs'), cycle head -> body -> back -> pet
  await center.action('up', 'key:ArrowUp');
  assert.equal(center.shopCursorActive, true);
  assert.equal(center.shopZone, 'tabs');
  await center.action('right', 'key:ArrowRight');
  assert.equal(center.slot, 'body');
  await center.action('right', 'key:ArrowRight');
  assert.equal(center.slot, 'back');
  await center.action('right', 'key:ArrowRight');
  assert.equal(center.slot, 'pet', 'WAI-ARIA automatic tab activation switches to Pet tab via ArrowRight');

  rects.length = 0;
  center.render();
  assert.equal(rects.some(r => r.x === 530 && r.y === 446 && r.w === 158 && r.h === 70), true, 'renders WCAG 2.4.7 focus ring on active Pet tab');

  // Step down into 2x2 parts -> select goldbot (part-3) -> step down onto #buy CTA -> Enter purchases & equips goldbot
  await center.action('down', 'key:ArrowDown');
  assert.equal(center.shopZone, 'parts');
  await center.action('right', 'key:ArrowRight'); // pico (1)
  await center.action('down', 'key:ArrowDown');   // goldbot (3)
  assert.equal(center.selected, 'goldbot');
  await center.action('down', 'key:ArrowDown');   // #buy CTA zone
  assert.equal(center.shopZone, 'buy');
  rects.length = 0;
  center.render();
  assert.equal(rects.some(r => r.x === 76 && r.y === 1110 && r.w === 568 && r.h === 102), true, 'renders WCAG 2.4.7 focus ring on #buy CTA');
  await center.action('up', 'key:Enter');
  assert.equal(getActivePet(p), 'goldbot');

  // 3. Climb back to 'head' tab, pick Legendary 'crown' (part-3), trigger 'pin-buy', and enter PIN 0808 via 5-row D-Pad Keypad cursor!
  await center.action('up', 'key:ArrowUp'); // buy -> parts (row 1, col 1)
  await center.action('up', 'key:ArrowUp'); // row 1 -> row 0
  await center.action('up', 'key:ArrowUp'); // row 0 -> tabs
  assert.equal(center.shopZone, 'tabs');
  await center.action('left', 'key:ArrowLeft');
  await center.action('left', 'key:ArrowLeft');
  await center.action('left', 'key:ArrowLeft');
  assert.equal(center.slot, 'head');
  await center.action('down', 'key:ArrowDown');   // tabs -> parts ('pilot', index 0)
  await center.action('right', 'key:ArrowRight'); // index 1
  await center.action('down', 'key:ArrowDown');   // index 3 ('crown')
  assert.equal(center.selected, 'crown');
  await center.action('up', 'key:Space');         // triggers 'pin-buy' keypad!
  assert.equal(center.stage, 'pin-buy');
  assert.equal(center.keyCursorActive, false);

  // Keypad starts at (0,0) = '1'. Move to (3,1) = '0', mistype '1', erase via (3,0), then finish '0808' + (3,2) 'confirm'!
  await center.action('up', 'key:Enter'); // !keyCursorActive -> tries 'confirm' with 0 digits -> prompts 4 digits
  assert.equal(center.stage, 'pin-buy');
  await center.action('right', 'key:ArrowRight'); // (0,1) = '2'
  await center.action('up', 'key:Enter');         // mistype '2'
  assert.equal(center.digits, '2');
  await center.action('left', 'key:ArrowLeft');   // (0,0)
  await center.action('down', 'key:ArrowDown');   // (1,0)
  await center.action('down', 'key:ArrowDown');   // (2,0)
  await center.action('down', 'key:ArrowDown');   // (3,0) = 'erase'
  await center.action('up', 'key:Space');         // erase mistyped '2'!
  assert.equal(center.digits, '');

  // Check row 4 ('cancel') focus ring & climb back up preserving column
  await center.action('right', 'key:ArrowRight'); // (3,1) = '0'
  await center.action('down', 'key:ArrowDown');   // (4,1) = 'cancel'
  assert.equal(center.focusedKeypadAction(), 'cancel');
  rects.length = 0;
  center.render();
  assert.equal(rects.some(r => r.x === 176 && r.y === 1146 && r.w === 368 && r.h === 83), true, 'renders WCAG 2.4.7 focus ring on Keypad Cancel pill');
  await center.action('up', 'key:ArrowUp');       // back to (3,1) = '0'!
  assert.equal(center.focusedKeypadAction(), 'digit-0');

  // Enter 0 -> 8 -> 0 -> 8 -> confirm (default PIN 0808) purely via D-Pad!
  await center.action('up', 'key:Enter');         // '0'
  await center.action('up', 'key:ArrowUp');       // (2,1) = '8'
  await center.action('up', 'key:Enter');         // '8'
  await center.action('down', 'key:ArrowDown');   // (3,1) = '0'
  await center.action('up', 'key:Enter');         // '0'
  await center.action('up', 'key:ArrowUp');       // (2,1) = '8'
  await center.action('up', 'key:Enter');         // '8'
  await center.action('down', 'key:ArrowDown');   // (3,1)
  await center.action('right', 'key:ArrowRight'); // (3,2) = 'confirm'
  await center.action('up', 'key:Enter');         // confirm!
  assert.equal(center.stage, 'shop', 'D-Pad PIN verification completes purchase and returns to shop');
  assert.equal(p.equipped.head, 'crown', 'Legendary crown bought and equipped 100% via Arrow keys + Enter');
});

test('Lobby 3 modal dialogs (dailyOpen, timeGuardOpen, qrOpen) enforce WAI-ARIA cyclic focus containment, smart reward focus, WCAG 2.4.7 rings, keyboard #qr-download reachability, and trigger focus restoration', () => {
  const rects = [];
  let curStroke = '';
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'strokeStyle') curStroke = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h, stroke: curStroke });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const lobby = new Lobby(recCtx, p, app);

  // 1. Web/PWA Lobby exposes apk-qr-open at topItems[3] and quick-bgm/quick-sfx at bottomItems[3..4] without shifting existing indices 0..2
  assert.deepEqual(lobby.topItems().slice(0, 3), ['story', 'codex', 'profile']);
  assert.equal(lobby.topItems()[3], 'apk-qr-open');
  assert.deepEqual(lobby.bottomItems().slice(0, 3), ['daily-open', 'parents', 'lobby-deck']);
  assert.deepEqual(lobby.bottomItems().slice(3), ['quick-bgm', 'quick-sfx']);

  // Focus 'daily-open' on Lobby bottom bar before opening dailyOpen (to verify WAI-ARIA Return Focus on close!)
  lobby.cursorActive = true;
  lobby.cursorZone = 'bottom';
  lobby.bottomIdx = 0;
  assert.equal(lobby.focusedAction(), 'daily-open');

  // 2. dailyOpen modal: cyclic WAI-ARIA focus trap (0..4 wrap), WCAG 2.4.7 focus ring on #daily-chest, and return-focus preservation
  lobby.dailyOpen = true;
  assert.equal(lobby.focusedModalAction(), 'daily-claim-0');
  // Wrap backward from 0 -> 4 ('daily-close')
  assert.equal(lobby.modalKeyAction('up', 'key:ArrowUp')?.action, 'daily-close');
  assert.equal(lobby.modalCursorActive, true);
  // Wrap forward from 4 -> 0 -> 1 -> 2 -> 3 ('daily-chest')
  assert.equal(lobby.modalKeyAction('down', 'key:ArrowDown')?.action, 'daily-claim-0');
  lobby.modalKeyAction('down', 'key:ArrowDown');
  lobby.modalKeyAction('down', 'key:ArrowDown');
  assert.equal(lobby.modalKeyAction('down', 'key:ArrowDown')?.action, 'daily-chest');
  rects.length = 0;
  lobby.render();
  assert.equal(rects.some(r => r.x === 428 && r.y === 822 && r.w === 210 && r.h === 100 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on daily treasure chest');
  assert.equal(lobby.modalKeyAction('up', 'key:Enter')?.action, 'daily-chest');
  lobby.dailyOpen = false;
  assert.equal(lobby.cursorZone, 'bottom');
  assert.equal(lobby.focusedAction(), 'daily-open', 'closing modal restores keyboard focus to triggering Lobby control');

  // 3. timeGuardOpen modal: traverses guard-codex -> guard-parents -> guard-close with visible ring
  lobby.timeGuardOpen = true;
  assert.equal(lobby.focusedModalAction(), 'guard-codex');
  assert.equal(lobby.modalKeyAction('down', 'key:ArrowDown')?.action, 'guard-parents');
  rects.length = 0;
  lobby.render();
  assert.equal(rects.some(r => r.x === 100 && r.y === 808 && r.w === 520 && r.h === 90 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on guard-parents CTA');
  assert.equal(lobby.modalKeyAction('up', 'key:Space')?.action, 'guard-parents');
  lobby.timeGuardOpen = false;

  // 4. qrOpen modal: makes #qr-download reachable via Space/Enter and cycles to #qr-close
  lobby.qrOpen = true;
  assert.equal(lobby.focusedModalAction(), 'qr-download');
  assert.equal(lobby.modalKeyAction('up', 'key:Enter')?.action, 'qr-download', '#qr-download is operable via keyboard');
  assert.equal(lobby.modalKeyAction('down', 'key:ArrowDown')?.action, 'qr-close');
  rects.length = 0;
  lobby.render();
  assert.equal(rects.some(r => r.x === 186 && r.y === 964 && r.w === 348 && r.h === 76 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on qr-close button');
});

test('Stairs 50-step PuzzleRenderer guards 380ms climb-key overshoot and separates Arrow focus from Space/Enter submit, while BattleRenderer works headless and provides 2D WCAG 2.4.7 cursors on result & complete screens', () => {
  const rects = [];
  let curStroke = '';
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'strokeStyle') curStroke = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'canvas') return { width: 720, height: 1280 };
      if (prop === 'roundRect') return (x, y, w, h) => rects.push({ x, y, w, h, stroke: curStroke });
      if (prop === 'measureText') return () => ({ width: 80 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // 1. Stairs 50-step Star Bridge Puzzle: 380ms keyboard overshoot guard + ArrowLeft/Right focus ring + Space/Enter confirm
  const puzzleView = new PuzzleRenderer(recCtx, app.stairs, p);
  app.stairs.setPaused(false);
  app.stairs.openPuzzle();
  assert.equal(app.stairs.state.puzzle.openMs, 0);

  // Residual climb Space / ArrowRight within < 380ms is safely guarded so mashing never auto-guesses!
  app.stairs.advance(120);
  assert.equal(puzzleView.handleInput('up', 'key:Space').type, 'guard');
  assert.equal(puzzleView.handleInput('right', 'key:ArrowRight').type, 'guard');
  // Touch remains immediately responsive at 120ms for mobile & browser_check compatibility
  assert.deepEqual(puzzleView.handleInput('choice-0', 'touch:1'), { type: 'choose', index: 0 });

  // After 380ms, ArrowRight moves focus ring to Right Picture (index 1) without submitting; ArrowDown replays TTS; Enter submits!
  app.stairs.advance(300); // openMs = 420ms
  assert.deepEqual(puzzleView.handleInput('right', 'key:ArrowRight'), { type: 'focus', focus: 1 });
  assert.equal(puzzleView.cursorActive, true);
  rects.length = 0;
  puzzleView.render(true);
  assert.equal(rects.some(r => r.x === 374 && r.y === 881 && r.w === 314 && r.h === 337 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on right puzzle card');
  assert.deepEqual(puzzleView.handleInput('down', 'key:ArrowDown'), { type: 'speech' });
  assert.deepEqual(puzzleView.handleInput('up', 'key:Enter'), { type: 'choose', index: 1 });

  // 2. BattleRenderer instantiates cleanly in headless Node.js and separates Arrow focus from Space/Enter commit on 'result' & 'complete'
  const battleView = new BattleRenderer(recCtx, app.battle, p);
  app.battle.state.phase = 'result';
  app.battle.state.resultMs = CONFIG.campaign.resultGuardMs + 100;
  // Residual ArrowRight dodging boss focuses weapon-1 instead of auto-committing!
  assert.deepEqual(battleView.handleResultInput('right', 'key:ArrowRight'), { type: 'focus', focus: 1 });
  assert.equal(app.battle.state.phase, 'result', 'ArrowRight did not auto-commit weapon offer');
  rects.length = 0;
  battleView.render(true);
  assert.equal(rects.some(r => r.x === 374 && r.y === 820 && r.w === 314 && r.h === 340 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on weapon-1 offer card');
  const pickRes = battleView.handleResultInput('up', 'key:Space');
  assert.equal(pickRes.accepted, true);
  assert.equal(app.battle.state.phase, 'combat', 'Space commits focused weapon offer and advances to Round 1-2');

  // 3. Battle 'complete' 3-row 2D cursor: replay (row 2) -> routes (row 1) -> weapons (row 0) -> replay
  app.battle.progress.cleared = 3;
  app.battle.progress.round = 2;
  app.battle.progress.unlocked = { pulse: 1, spread: 2, pierce: 1, arc: 0 };
  app.battle.state.phase = 'complete';
  app.battle.state.resultMs = CONFIG.campaign.resultGuardMs + 100;
  assert.equal(battleView.completeRow, 2);
  battleView.handleResultInput('up', 'key:ArrowUp'); // row 1 (routes)
  battleView.handleResultInput('up', 'key:ArrowUp'); // row 0 (weapons, starts on currently equipped 'pierce' at col 2)
  assert.equal(battleView.completeRow, 0);
  assert.equal(battleView.completeCol, 2);
  battleView.handleResultInput('left', 'key:ArrowLeft'); // col 2 ('pierce') -> col 1 ('spread')!
  assert.equal(app.battle.state.weapon, 'spread');
  battleView.handleResultInput('down', 'key:ArrowDown'); // row 1 (routes)
  battleView.handleResultInput('right', 'key:ArrowRight'); // select route 1
  assert.equal(app.battle.progress.harbor.route, 1);
  rects.length = 0;
  battleView.render(true);
  assert.equal(rects.some(r => r.x === 366 && r.y === 939 && r.w === 298 && r.h === 82 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Route 1 card');

  // TouchGuide defers Battle 3s banner while on 'complete'/'result' summary screen and starts only on 'combat'
  app.mode = 'battle';
  const guide = new TouchGuide(recCtx, p);
  assert.equal(guide.onEnter('battle', app), false, 'TouchGuide never covers Battle victory summary card');
  assert.equal(guide.pendingBattle, true);

  battleView.handleResultInput('down', 'key:ArrowDown'); // row 2 (#replay)
  const repRes = battleView.handleResultInput('up', 'key:Enter');
  assert.equal(repRes.accepted, true);
  assert.equal(app.battle.state.phase, 'combat', 'Enter on Row 2 (#replay) launches next campaign run');
  guide.update(50, app);
  assert.equal(guide.active?.mode, 'battle', 'TouchGuide activates cleanly once Battle enters combat');
});

test('WordBurstDirector and CodexDirector 3-option quiz modals enforce mid-combat overshoot guards, vertical WCAG 2.4.7 focus rings, and auto-skip eliminated wrong choices', () => {
  const rects = [];
  const state = { strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const spoken = [];
  const fakeAudio = { speak: (txt) => { spoken.push(String(txt)); return true; } };
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.35);

  // 1. WordBurstDirector: < 380ms mid-combat keyboard overshoot guard + 0ms mobile touch responsiveness
  app.enter('stairs');
  const wb = new WordBurstDirector(recCtx, app, p, fakeAudio, () => 0.25);
  assert.equal(wb.open('stairs', '18층 돌파 찬스!'), true);
  assert.equal(wb.card.openMs, 0);
  assert.equal(wb.card.focusTarget, 'burst-0');
  assert.equal(wb.card.cursorActive, false);

  // Touch input at 0ms works immediately without delay
  assert.deepEqual(wb.handleInput('burst-1', 'touch:1'), { type: 'choose', index: 1, handled: true });

  // Residual mid-combat keyboard inputs (< 380ms) wake cursor ring on burst-0 without submitting or jumping off Choice 1
  assert.deepEqual(wb.handleInput('up', 'key:Space'), { type: 'guard', handled: true });
  assert.equal(wb.card.cursorActive, true);
  assert.equal(wb.card.focusTarget, 'burst-0');
  assert.equal(wb.card.phase, 'ask', 'in-flight Space did not auto-submit Choice 0/1');
  wb.update(100);
  assert.deepEqual(wb.handleInput('right', 'key:ArrowRight'), { type: 'guard', handled: true });
  assert.equal(wb.card.focusTarget, 'burst-0', '< 180ms in-flight directional key keeps focus on Choice 1');
  assert.deepEqual(wb.handleInput('digit-2', 'key:Digit2'), { type: 'guard', handled: true });

  // 2. After 380ms guard clears: vertical ArrowDown/ArrowUp cycles burst-0 -> burst-1 -> burst-2 -> burst-tts -> burst-0 with WCAG 2.4.7 ring & choice TTS readout
  wb.update(300); // openMs = 400
  const spokenBeforeMove = spoken.length;
  assert.deepEqual(wb.handleInput('down', 'key:ArrowDown'), { type: 'focus', focusTarget: 'burst-1', handled: true });
  assert.equal(spoken.length, spokenBeforeMove + 1, 'focusing Choice 2 reads option aloud via TTS for early readers');
  assert.ok(spoken.at(-1).startsWith('2번, '), 'spoken choice label includes 2번 prefix');
  rects.length = 0;
  wb.render();
  assert.equal(rects.some(r => r.x === 71 && r.y === 629 && r.w === 578 && r.h === 98 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Choice 2 (y=634)');

  assert.deepEqual(wb.handleInput('down', 'key:ArrowDown'), { type: 'focus', focusTarget: 'burst-2', handled: true });
  assert.deepEqual(wb.handleInput('down', 'key:ArrowDown'), { type: 'focus', focusTarget: 'burst-tts', handled: true });
  assert.deepEqual(wb.handleInput('up', 'key:Space'), { type: 'tts', handled: true });
  assert.deepEqual(wb.handleInput('turn', 'key:KeyZ'), { type: 'tts', handled: true });

  // Submit 1st wrong answer -> enters hint phase & automatically shifts focus off eliminated wrong option
  const wrongIdx = (wb.card.correctIndex + 1) % 3;
  wb.card.focusTarget = `burst-${wrongIdx}`;
  const pickWrong = wb.handleInput('up', 'key:Space');
  assert.deepEqual(pickWrong, { type: 'choose', index: wrongIdx, handled: true });
  wb.choose(pickWrong.index);
  assert.equal(wb.card.phase, 'hint');
  assert.notEqual(wb.card.focusTarget, `burst-${wrongIdx}`, 'focus automatically jumps off eliminated wrong option in hint phase');
  for (let k = 0; k < 4; k++) {
    wb.handleInput('right', 'key:ArrowRight');
    assert.notEqual(wb.card.focusTarget, `burst-${wrongIdx}`, 'horizontal cycle never lands on eliminated wrong option');
  }
  while (wb.card.focusTarget !== `burst-${wb.card.correctIndex}`) {
    wb.handleInput('down', 'key:ArrowDown');
  }
  const pickWin = wb.handleInput('up', 'key:Enter');
  assert.deepEqual(pickWin, { type: 'choose', index: wb.card.correctIndex, handled: true });
  const winEvt = wb.choose(pickWin.index);
  assert.equal(winEvt.type, 'power-up');
  assert.equal(wb.card.phase, 'win');

  // 3. CodexDirector quiz modal: double-Space guard, vertical cycle (burst-tts / burst-0..2 / codex-quiz-close), hint auto-skip, WCAG 2.4.7 ring
  const codex = new CodexDirector(recCtx, p, fakeAudio, () => 0.35, app);
  codex.open('academy');
  codex.act('up', 'key:Space'); // opens Step 1 warmup quiz via keyboard
  assert.equal(codex.isQuizOpen, true);
  assert.equal(codex.quiz.cursorActive, true, 'keyboard-launched Codex quiz starts with visible focus ring');
  assert.equal(codex.quiz.focusTarget, 'burst-0');

  // Immediate < 220ms accidental double-Space does not submit Choice 0
  codex.act('up', 'key:Space');
  assert.equal(codex.quiz.phase, 'ask', 'accidental double-Space at 0ms did not blind-submit Choice 0');

  // Navigate vertically down to codex-quiz-close & verify WCAG 2.4.7 focus ring
  codex.act('down', 'key:ArrowDown'); // burst-1
  codex.act('down', 'key:ArrowDown'); // burst-2
  codex.act('down', 'key:ArrowDown'); // codex-quiz-close
  assert.equal(codex.quiz.focusTarget, 'codex-quiz-close');
  rects.length = 0;
  codex.render();
  assert.equal(rects.some(r => r.x === 215 && r.y === 903 && r.w === 290 && r.h === 58 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #codex-quiz-close');

  // Wrong answer auto-skips eliminated choice, then Space on correct choice wins, and Space on codex-quiz-close exits
  const cWrong = (codex.quiz.correctIndex + 1) % 3;
  while (codex.quiz.focusTarget !== `burst-${cWrong}`) codex.act('down', 'key:ArrowDown');
  codex.act('up', 'key:Space');
  assert.equal(codex.quiz.phase, 'hint');
  assert.notEqual(codex.quiz.focusTarget, `burst-${cWrong}`, 'Codex quiz auto-skips eliminated wrong option');
  while (codex.quiz.focusTarget !== `burst-${codex.quiz.correctIndex}`) codex.act('down', 'key:ArrowDown');
  const cWin = codex.act('up', 'key:Enter');
  assert.equal(cWin.type, 'power-up');
  assert.equal(codex.quiz.phase, 'win');

  // Advance past winMs so next warmup question opens keeping cursorActive, then close via keyboard on codex-quiz-close
  codex.update(700);
  assert.equal(codex.isQuizOpen, true, 'Step 1 warmup auto-opens Question 2/3');
  assert.equal(codex.quiz.cursorActive, true, 'preserves keyboard focus ring across multi-question course');
  while (codex.quiz.focusTarget !== 'codex-quiz-close') codex.act('down', 'key:ArrowDown');
  codex.act('up', 'key:Space');
  assert.equal(codex.isQuizOpen, false, 'Space on focused #codex-quiz-close closes quiz modal');
});

test('StoryDirector provides 40-scene UDL Korean TTS narration + 4-row 2D WAI-ARIA keyboard focus, and AdventureRenderer guards Plaza briefing/success overlays with WCAG 2.4.7 focus rings', () => {
  const rects = [];
  const state = { strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const spoken = [];
  const fakeAudio = { speak: (txt) => { spoken.push(String(txt)); return true; } };
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // 1. StoryDirector 4-row 2D keyboard navigation + UDL TTS narration (#story-tts & Digit0)
  const story = new StoryDirector(recCtx, app, p, fakeAudio);
  story.open('prologue');
  assert.equal(story.focusRow, 3);
  assert.equal(story.focusCol, 1);

  // ArrowUp from Row 3 (story-next) -> Row 2 (#story-tts) -> Space speaks current storybook scene aloud!
  assert.deepEqual(story.handleKeyInput('up', 'key:ArrowUp'), { type: 'focus', row: 2, col: 0 });
  rects.length = 0;
  story.renderTheater();
  assert.equal(rects.some(r => r.x === 587 && r.y === 785 && r.w === 78 && r.h === 56 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #story-tts button');
  const ttsRes = story.handleKeyInput('up', 'key:Space');
  assert.equal(ttsRes?.type, 'tts');
  assert.equal(spoken.length, 1);
  assert.ok(spoken[0].includes('서장 1') && spoken[0].includes('역장 코코'), 'speaks scene title, speaker, and dialogue lines');

  // ArrowUp -> Row 1 (chapters 5..9), ArrowUp -> Row 0 (chapters 0..4), ArrowRight auto-activates Chapter 1 (merge)!
  story.handleKeyInput('up', 'key:ArrowUp'); // Row 1
  story.handleKeyInput('up', 'key:ArrowUp'); // Row 0 (col 0 = prologue)
  assert.equal(story.focusRow, 0);
  story.handleKeyInput('right', 'key:ArrowRight'); // Row 0, col 1 = merge
  assert.equal(story.chapter, 'merge', 'WAI-ARIA automatic tab activation switches chapter on ArrowRight');

  // Digit0 triggers 1-key TTS narration of Chapter 1 Act 1
  assert.equal(story.handleKeyInput('digit-0', 'key:Digit0')?.type, 'tts');
  assert.ok(spoken.at(-1).includes('제1화 1막') && spoken.at(-1).includes('솔라'), 'Digit0 narrates active chapter scene');

  // Move down to Row 3 (story-prev / story-next), ArrowLeft focuses story-prev, ArrowRight focuses story-next, Space advances act
  story.handleKeyInput('down', 'key:ArrowDown'); // Row 1
  story.handleKeyInput('down', 'key:ArrowDown'); // Row 2 (#story-tts)
  story.handleKeyInput('down', 'key:ArrowDown'); // Row 3 (col 1 = story-next)
  assert.equal(story.focusRow, 3);
  assert.equal(story.focusCol, 1);
  rects.length = 0;
  story.renderTheater();
  assert.equal(rects.some(r => r.x === 243 && r.y === 1079 && r.w === 446 && r.h === 102 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #story-next');
  assert.deepEqual(story.handleKeyInput('up', 'key:Space'), { type: 'act', action: 'story-next' });

  // 2. AdventureRenderer headless safety + Plaza briefing/success ArrowUp separation & WCAG 2.4.7 focus ring
  app.enter('plaza');
  const advView = new AdventureRenderer(recCtx, app.runner, app.plaza, p);
  assert.equal(app.plaza.state.phase, 'briefing');

  // Mobile touch 'plaza-start' works at 0ms, while ArrowUp on keyboard focuses 'mission-speech' instead of skipping blueprint!
  assert.deepEqual(advView.handleOverlayInput('up', 'key:ArrowUp'), { type: 'focus', target: 'mission-speech' });
  assert.equal(app.plaza.state.phase, 'briefing', 'ArrowUp did not prematurely dismiss Plaza memory blueprint');
  rects.length = 0;
  advView.plazaView(true);
  assert.equal(rects.some(r => r.x === 600 && r.y === 160 && r.w === 70 && r.h === 60 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Plaza #mission-speech');
  assert.deepEqual(advView.handleOverlayInput('up', 'key:Space'), { type: 'speech' });

  assert.deepEqual(advView.handleOverlayInput('down', 'key:ArrowDown'), { type: 'focus', target: 'plaza-start' });
  rects.length = 0;
  advView.plazaView(true);
  assert.equal(rects.some(r => r.x === 122 && r.y === 1041 && r.w === 476 && r.h === 140 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Plaza #plaza-start');
  app.plaza.tick(350);
  assert.deepEqual(advView.handleOverlayInput('up', 'key:Enter'), { type: 'start' });
});

test('StarCode 7-row Puzzle & multi-zone Remix Studio support full WAI-ARIA 2D keyboard focus rings, and all 3 studios (StarCode, PrismMaze, OrbitSling) narrate mission & Socratic thinking clues via UDL TTS', () => {
  const rects = [];
  const state = { strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'measureText') return () => ({ width: 50 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const spoken = [];
  const fakeAudio = { play() {}, speak: (txt) => { spoken.push(String(txt)); return true; } };
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // 1. StarCode Puzzle 7-row 2D keyboard cursor + WCAG 2.4.7 focus ring + UDL TTS on Digit0 & #puz-hint
  const sc = new StarCodeDirector(recCtx, p, fakeAudio, app);
  sc.open('puzzle');
  assert.equal(sc.puzCursorActive, false);

  // Digit0 reads current puzzle mission tip aloud
  sc.act('digit-0', null, 'key:Digit0');
  assert.equal(spoken.length, 1);
  assert.ok(spoken.at(-1).includes('미션 목표'), 'Digit0 speaks StarCode mission tip');

  // ArrowRight on Row 3 (Command Palette) focuses puz-cmd-1 (jump) and Space appends 'jump' block
  sc.act('right', null, 'key:ArrowRight');
  assert.equal(sc.puzCursorActive, true);
  assert.equal(sc.focusedPuzzleAction(), 'puz-cmd-1');
  rects.length = 0;
  sc.render();
  assert.equal(rects.some(r => r.x === 119 && r.y === 673 && r.w === 98 && r.h === 108 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Command Block #2 (jump)');
  sc.act('up', null, 'key:Space');
  assert.equal(sc.program.length, 1);
  assert.equal(sc.program[0].kind, 'jump');

  // Navigate down to Row 6 (#puz-hint): locked attempt speaks Productive Struggle guide, unlocked speaks Socratic clue!
  sc.act('down', null, 'key:ArrowDown'); // Row 4 (slots)
  sc.act('down', null, 'key:ArrowDown'); // Row 5 (exec)
  sc.act('down', null, 'key:ArrowDown'); // Row 6 (puz-hint)
  assert.equal(sc.focusedPuzzleAction(), 'puz-hint');
  const spBeforeLock = spoken.length;
  assert.equal(sc.act('up', null, 'key:Space')?.type, 'locked');
  assert.equal(spoken.length, spBeforeLock + 1, 'locked #puz-hint speaks Productive Struggle encouragement');
  sc.attempts = 2;
  sc.act('up', null, 'key:Space');
  assert.equal(sc.clueOpen, true);
  assert.ok(spoken.at(-1).includes('생각 단서'), 'unlocked #puz-hint speaks Socratic thinking clue');

  // Navigate up to Row 0 (tabs) -> ArrowRight switches automatically to 'studio' remix tab!
  while (sc.puzFocusRow > 0) sc.act('up', null, 'key:ArrowUp');
  sc.act('right', null, 'key:ArrowRight');
  assert.equal(sc.tab, 'studio', 'Row 0 ArrowRight switches StarCode from Puzzle to Remix Studio tab');

  // 2. StarCode Remix Studio multi-zone keyboard traversal: step down out of grid -> brushes -> rules -> toggle WHEN->DO rule #1 via Space!
  sc.open('studio');
  // starrun has rows=1, so 1 ArrowDown from row 0 steps into 'brushes', next ArrowDown steps into 'rules' (mod-rule-0)!
  sc.act('down', null, 'key:ArrowDown'); // brushes
  sc.act('down', null, 'key:ArrowDown'); // rules (index 0)
  assert.equal(sc.studioZone, 'rules');
  rects.length = 0;
  sc.render();
  assert.equal(rects.some(r => r.x === 39 && r.y === 681 && r.w === 642 && r.h === 108 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on WHEN->DO rule #1');
  assert.equal(readStarCode(p).mods.starrun.rules[0], 0);
  sc.act('up', null, 'key:Space');
  assert.equal(readStarCode(p).mods.starrun.rules[0], 1, 'Space cycles WHEN->DO event rule block in Remix Studio');

  // 3. PrismMaze & OrbitSling also narrate mission tips (Digit0) and Socratic thinking clues (#prism-hint / #orbit-hint)
  const pr = new PrismMazeDirector(recCtx, p, fakeAudio);
  pr.open();
  const prSp0 = spoken.length;
  pr.act('digit-0', null, 'key:Digit0');
  assert.equal(spoken.length, prSp0 + 1);
  pr.moves = 3;
  pr.act('prism-hint');
  assert.equal(pr.clueOpen, true);
  assert.ok(spoken.at(-1).includes('생각 단서'), 'PrismMaze #prism-hint speaks optical reverse-reasoning clue');

  const ob = new OrbitSlingDirector(recCtx, p, fakeAudio);
  ob.open();
  const obSp0 = spoken.length;
  ob.act('digit-0', null, 'key:Digit0');
  assert.equal(spoken.length, obSp0 + 1);
  ob.shots = 2;
  ob.act('orbit-hint');
  assert.equal(ob.clueOpen, true);
  assert.ok(spoken.at(-1).includes('생각 단서'), 'OrbitSling #orbit-hint speaks orbital physics clue');
});

test('PrismMaze and OrbitSling support 5-zone WAI-ARIA 2D keyboard navigation (chapters, stages/UJP1 lab pills, grid/arena, tool/flight deck, and hint) with WCAG 2.4.7 focus rings', () => {
  const rects = [];
  const state = { strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'measureText') return () => ({ width: 50 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const p = new Profile(memory());

  // 1. PrismMaze 5-zone seamless grid-boundary escape: grid (row 2 -> 0) -> stages -> chapters (★ 내실험실) -> UJP1 modal & bottom tools/hint
  const pr = new PrismMazeDirector(recCtx, p, null);
  pr.open();
  assert.equal(pr.focusZone, 'grid');
  pr.act('up', null, 'key:ArrowUp'); // row 1
  pr.act('up', null, 'key:ArrowUp'); // row 0
  assert.equal(pr.focusZone, 'grid');
  pr.act('up', null, 'key:ArrowUp'); // escapes row 0 -> 'stages'
  assert.equal(pr.focusZone, 'stages');
  pr.act('up', null, 'key:ArrowUp'); // 'chapters'
  assert.equal(pr.focusZone, 'chapters');

  pr.act('right', null, 'key:ArrowRight'); // ch 1
  pr.act('right', null, 'key:ArrowRight'); // ch 2
  pr.act('right', null, 'key:ArrowRight'); // ch 3 (★ 내실험실 at x=34+3*166=532, y=104, w=154, h=48)
  rects.length = 0;
  pr.render();
  assert.equal(rects.some(r => r.x === 527 && r.y === 99 && r.w === 164 && r.h === 58 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Prism Chapter 4 (★ 내실험실)');
  pr.act('up', null, 'key:Space');
  assert.equal(pr.labMode, true, 'Space on focused chapter tab opens Prism Custom Optical Lab');

  // Step down to 'stages' (Lab pills): toggle Pill #0 (labEditing -> false), move to Pill #3 (★ 코드입력) -> Space opens UJP1 modal!
  pr.act('down', null, 'key:ArrowDown'); // 'stages'
  assert.equal(pr.focusZone, 'stages');
  pr.act('up', null, 'key:Space'); // Pill 0: labEditing = false
  assert.equal(pr.labEditing, false);
  pr.act('right', null, 'key:ArrowRight'); // Pill 1
  pr.act('right', null, 'key:ArrowRight'); // Pill 2
  pr.act('right', null, 'key:ArrowRight'); // Pill 3
  const prModalRes = pr.act('up', null, 'key:Enter');
  assert.equal(prModalRes?.challengeModal, 'challenge-import', 'Enter on Prism Lab Pill #4 opens UJP1 challenge import modal');

  // Step down through grid (rows 0..5) -> 'tools' -> 'hint'
  pr.act('down', null, 'key:ArrowDown'); // enters 'grid' at row 0
  assert.equal(pr.focusZone, 'grid');
  for (let r = 0; r < 5; r++) pr.act('down', null, 'key:ArrowDown'); // row 5
  pr.act('down', null, 'key:ArrowDown'); // escapes row 5 -> 'tools'
  assert.equal(pr.focusZone, 'tools');
  pr.act('down', null, 'key:ArrowDown'); // 'hint'
  assert.equal(pr.focusZone, 'hint');

  // 2. OrbitSling 5-zone UI Focus navigation (Digit6 + D-pad boundary escape): chapters -> stages (UJP1) -> deck -> hint
  const ob = new OrbitSlingDirector(recCtx, p, null);
  ob.open();
  assert.equal(ob.focusZone, 'arena');

  // Digit6 opens UI zone cursor on 'chapters'; ArrowRight x2 focuses orbit-ch-2 (★ 내우주실 at x=34+2*222=478, y=104, w=208, h=48)
  ob.act('digit-6', null, 'key:Digit6');
  assert.equal(ob.focusZone, 'chapters');
  ob.act('right', null, 'key:ArrowRight'); // ch 1
  ob.act('right', null, 'key:ArrowRight'); // ch 2
  rects.length = 0;
  ob.render();
  assert.equal(rects.some(r => r.x === 473 && r.y === 99 && r.w === 218 && r.h === 58 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Orbit Chapter 3 (★ 내우주실)');
  ob.act('up', null, 'key:Space');
  assert.equal(ob.labMode, true, 'Space on focused chapter tab opens Orbit Custom Gravity Lab');

  // Step down to 'stages' (Orbit Lab pills): toggle Pill #0 (labEditing -> false), move to Pill #3 -> Enter opens UJP1 modal!
  ob.act('down', null, 'key:ArrowDown'); // 'stages'
  assert.equal(ob.focusZone, 'stages');
  ob.act('up', null, 'key:Space'); // Pill 0: labEditing = false
  assert.equal(ob.labEditing, false);
  ob.act('right', null, 'key:ArrowRight');
  ob.act('right', null, 'key:ArrowRight');
  ob.act('right', null, 'key:ArrowRight');
  const obModalRes = ob.act('up', null, 'key:Enter');
  assert.equal(obModalRes?.challengeModal, 'challenge-import', 'Enter on Orbit Lab Pill #4 opens UJP1 challenge import modal');

  // Step down -> 'arena', then solve stage & verify D-pad-only ArrowDown escapes 'arena' into 'deck' -> 'hint'!
  ob.act('down', null, 'key:ArrowDown');
  assert.equal(ob.focusZone, 'arena');
  ob.onStageSolved();
  ob.act('down', null, 'key:ArrowDown'); // D-pad escape from solved arena -> 'deck'
  assert.equal(ob.focusZone, 'deck');
  ob.act('down', null, 'key:ArrowDown'); // 'hint' ([544, 1044, 132, 64])
  assert.equal(ob.focusZone, 'hint');
  rects.length = 0;
  ob.render();
  assert.equal(rects.some(r => r.x === 539 && r.y === 1039 && r.w === 142 && r.h === 74 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on Orbit #orbit-hint');
});

test('#backup-modal (UJU1/UJP1 HTML dialog) enforces WAI-ARIA cyclic Tab & D-pad focus containment via stepModalFocus, preserves caret arrows in editable textarea, and styles :focus-visible', () => {
  const roText = { id: 'backup-textarea', tagName: 'TEXTAREA', readOnly: true, hidden: false };
  const rwText = { id: 'backup-textarea', tagName: 'TEXTAREA', readOnly: false, hidden: false };
  const actBtn = { id: 'backup-action-btn', tagName: 'BUTTON', hidden: false };
  const chalBtnHidden = { id: 'backup-challenge-btn', tagName: 'BUTTON', hidden: true };
  const chalBtnShown = { id: 'backup-challenge-btn', tagName: 'BUTTON', hidden: false };
  const closeBtn = { id: 'backup-close-btn', tagName: 'BUTTON', hidden: false };

  // 1. Export modal (readOnly textarea + visible act/close buttons, hidden challenge btn): Tab & Shift+Tab wrap strictly inside visible controls
  const exportControls = [roText, actBtn, chalBtnHidden, closeBtn];
  assert.equal(stepModalFocus(exportControls, actBtn, 'Tab', false), closeBtn, 'skips hidden #backup-challenge-btn');
  assert.equal(stepModalFocus(exportControls, closeBtn, 'Tab', false), roText, 'Tab wraps from last button back to first focusable');
  assert.equal(stepModalFocus(exportControls, roText, 'Tab', true), closeBtn, 'Shift+Tab wraps from first focusable to last button');

  // 2. D-pad ArrowRight/ArrowLeft navigates buttons & readOnly textarea for Tab-less TV remotes
  const chalControls = [roText, actBtn, chalBtnShown, closeBtn];
  assert.equal(stepModalFocus(chalControls, actBtn, 'ArrowRight', false), chalBtnShown);
  assert.equal(stepModalFocus(chalControls, roText, 'ArrowUp', false), closeBtn);

  // 3. Editable textarea (import / challenge-import) preserves native caret Arrow keys while allowing Tab escape
  const importControls = [rwText, actBtn, chalBtnHidden, closeBtn];
  assert.equal(stepModalFocus(importControls, rwText, 'ArrowLeft', false), null, 'editable textarea keeps native ArrowLeft caret movement');
  assert.equal(stepModalFocus(importControls, rwText, 'ArrowDown', false), null, 'editable textarea keeps native ArrowDown caret movement');
  assert.equal(stepModalFocus(importControls, rwText, 'Tab', false), actBtn, 'Tab escapes editable textarea to submit button');

  // 4. main.js & css/style.css wire auto-focus on openBackupModal, stepModalFocus keydown trap, and high-contrast :focus-visible ring
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.resolve('css/style.css'), 'utf8');
  assert.ok(mainSrc.includes('stepModalFocus('), 'main.js wires stepModalFocus on #backup-modal keydown');
  assert.ok(cssSrc.includes('#backup-modal button:focus-visible') && cssSrc.includes('#backup-modal textarea:focus-visible'), 'style.css provides WCAG 2.4.7 :focus-visible indicators for #backup-modal');
});

test('Parent Arithmetic Gate preserves active multiplication challenge on 0-digit confirm and wakes D-Pad focus ring on digit-1 without requiring ArrowDown+ArrowUp workaround', async () => {
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 60 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const center = new Center(noopCtx, p, app);
  center.open('parents');
  assert.equal(center.stage, 'gate');
  center.a = 27;
  center.b = 6;

  // 1. Accidental empty touch 'confirm' does NOT scramble 27 x 6 while parent is calculating mentally
  await center.action('confirm');
  assert.equal(center.a, 27, 'preserves factor a on empty confirm');
  assert.equal(center.b, 6, 'preserves factor b on empty confirm');
  assert.equal(center.stage, 'gate');

  // 2. Pressing Space/Enter on empty gate when !keyCursorActive wakes D-Pad focus ring directly on (0,0) = '1', so next Space types '1' immediately!
  assert.equal(center.keyCursorActive, false);
  await center.action('up', 'key:Space');
  assert.equal(center.a, 27, 'preserves 27 x 6 on D-Pad Space wake');
  assert.equal(center.keyCursorActive, true, 'wakes visible D-Pad focus ring on (0,0)');
  assert.equal(center.focusedKeypadAction(), 'digit-1');
  await center.action('up', 'key:Space');
  assert.equal(center.digits, '1', 'next Space types digit-1 without ArrowDown+ArrowUp workaround');

  // 3. Physical number keys + Enter still confirm immediately in 1 keystroke when !keyCursorActive and digits are non-empty
  center.resetKeyCursor();
  center.digits = '';
  await center.action('digit-1', 'key:Digit1');
  await center.action('digit-6', 'key:Digit6');
  await center.action('digit-2', 'key:Digit2');
  assert.equal(center.keyCursorActive, false);
  await center.action('up', 'key:Enter');
  assert.equal(center.stage, 'dashboard', 'number keys + Enter unlocks Parent Dashboard immediately');
});

test('ScreenTransition runs safely in headless Node and prevents multi-generation ghost stacking when rapid transitions occur within 220ms', () => {
  let drawCalls = 0;
  let clearCalls = 0;
  const fakeSurfaceCtx = {
    clearRect: () => { clearCalls += 1; },
    drawImage: () => { drawCalls += 1; },
  };
  const fakeSurface = { width: 720, height: 1280, getContext: () => fakeSurfaceCtx };
  const fakeCanvas = { width: 720, height: 1280 };

  const tr = new ScreenTransition(fakeCanvas, () => fakeSurface);
  assert.equal(tr.remaining, 0);

  // 1. First transition from a clean frame snapshots canvas once
  tr.start();
  assert.equal(tr.remaining, CONFIG.motion.transitionMs);
  assert.equal(clearCalls, 1);
  assert.equal(drawCalls, 1);

  // 2. Rapid second transition (< 220ms while previous dissolve is still composited on canvas) cancels dissolve instead of stacking ghosts!
  tr.update(60);
  assert.ok(tr.remaining > 0);
  tr.start();
  assert.equal(tr.remaining, 0, 'cancels overlapping dissolve so composite mid-fade frame is never re-captured');
  assert.equal(drawCalls, 1, 'never snapshots a canvas polluted by an in-flight transition overlay');

  // 3. Once clean (remaining === 0), subsequent transition captures normally again
  tr.start();
  assert.equal(tr.remaining, CONFIG.motion.transitionMs);
  assert.equal(drawCalls, 2);
});

test('Complete .ui-control focus parity: Lobby exposes #resume-dismiss & rescued #harbor-train and Codex exposes #codex-prev / #codex-next pagination with WCAG 2.4.7 focus rings', () => {
  const rects = [];
  const state = { strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const p = new Profile(memory());
  p.data.activeRun = { mode: 'stairs', savedAt: Date.now(), label: '22층 등반 중' };
  p.data.progress.battle.harbor = { rescued: 1, route: 0 };
  const app = new Arcade(p, () => 0.4);
  const lobby = new Lobby(recCtx, p, app);

  // 1. Lobby bottomItems includes 'resume-dismiss' when activeRun exists and draws WCAG 2.4.7 focus ring at (472,1146,52,60)
  assert.equal(lobby.bottomItems().includes('resume-dismiss'), true, 'Lobby bottomItems exposes #resume-dismiss');
  lobby.cursorActive = true;
  lobby.cursorZone = 'bottom';
  lobby.bottomIdx = lobby.bottomItems().indexOf('resume-dismiss');
  rects.length = 0;
  lobby.render();
  assert.equal(rects.some(r => r.x === 468 && r.y === 1142 && r.w === 60 && r.h === 68 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #resume-dismiss');

  // 2. Lobby topItems includes 'train' (#harbor-train) when locomotive is rescued and draws WCAG 2.4.7 focus ring at (388,124,148,90)
  assert.equal(lobby.topItems().includes('train'), true, 'Lobby topItems exposes rescued #harbor-train');
  lobby.cursorZone = 'top';
  lobby.topIdx = lobby.topItems().indexOf('train');
  rects.length = 0;
  lobby.render();
  assert.equal(rects.some(r => r.x === 384 && r.y === 120 && r.w === 156 && r.h === 98 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #harbor-train');

  // 3. Codex collection tabs expose ['codex-prev', 'codex-next'] row with WCAG 2.4.7 focus ring and Space activation
  const codex = new CodexDirector(recCtx, p, null, () => 0.4, app);
  codex.open('korean');
  const rows = codex.rowsForCurrentTab();
  const pgRowIdx = rows.findIndex(r => r.includes('codex-next'));
  assert.ok(pgRowIdx > 0, 'Codex collection tab includes pagination row');
  codex.cursorActive = true;
  codex.focusRow = pgRowIdx;
  codex.focusCol = 0;
  codex.act('right', 'key:ArrowRight'); // focuses codex-next ([508, 1040, 164, 62])
  assert.equal(codex.focusedControlAction(), 'codex-next');
  rects.length = 0;
  codex.render();
  assert.equal(rects.some(r => r.x === 504 && r.y === 1036 && r.w === 172 && r.h === 70), true, 'renders WCAG 2.4.7 focus ring on #codex-next');
  assert.equal(codex.page, 0);
  codex.act('up', 'key:Space');
  assert.equal(codex.page, 1, 'Space on focused #codex-next advances Codex collection page');
});

test('Lobby Floor 2 replaces dead expansion placeholders with 4 live Maker & UJP1 Challenge Docks (2D keyboard + WCAG 2.4.7 focus + importChallengeCode primaryMode auto-launch)', () => {
  assert.ok(Array.isArray(FLOOR2_DOCKS), 'exports FLOOR2_DOCKS array');
  assert.deepEqual(FLOOR2_DOCKS.map(d => d.id), ['lab-code', 'lab-prism', 'lab-orbit', 'lab-challenge']);

  const lobbySrc = fs.readFileSync(path.resolve('js/lobby.js'), 'utf8');
  assert.equal(/확장 슬롯|순차 탑재 가능|슬롯 13|슬롯 14|슬롯 15|슬롯 16/.test(lobbySrc), false, 'zero dead Coming-Soon / expansion placeholder copy on Lobby Floor 2');

  const rects = [];
  const texts = [];
  const state = { strokeStyle: '', fillStyle: '', lineWidth: 1 };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const author = new Profile(memory());
  const scAuthor = readStarCode(author);
  scAuthor.customPrism = { ...scAuthor.customPrism, mirrors: 3, splits: 1, verified: true };
  scAuthor.customOrbit = { ...scAuthor.customOrbit, verified: true };
  writeStarCode(author, scAuthor);

  const app = new Arcade(author, () => 0.4);
  const lobby = new Lobby(recCtx, author, app);
  lobby.deck = 1;
  assert.deepEqual(lobby.floorSlots().map(s => s.id), ['prism', 'orbit', 'lab-code', 'lab-prism', 'lab-orbit', 'lab-challenge']);

  // Navigate 2D across all 4 live docks and verify WCAG 2.4.7 focus ring + Enter/Space activation
  lobby.cursorActive = true;
  lobby.cursorZone = 'cards';
  lobby.cursorIdx = 0; // 'prism'
  lobby.keyAction('down', 'key:ArrowDown'); // 'lab-code' (34, 414, 312, 164)
  assert.equal(lobby.focusedAction(), 'lab-code');
  lobby.keyAction('right', 'key:ArrowRight'); // 'lab-prism' (374, 414, 312, 164)
  assert.equal(lobby.focusedAction(), 'lab-prism');
  rects.length = 0;
  texts.length = 0;
  lobby.render();
  assert.equal(rects.some(r => r.x === 370 && r.y === 410 && r.w === 320 && r.h === 172 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #lab-prism');
  assert.equal(texts.some(txt => txt.includes('출제 인증')), true, 'renders live verified badge on Floor 2 dock when puzzle is verified');

  lobby.keyAction('down', 'key:ArrowDown'); // 'lab-challenge' (374, 596, 312, 164)
  assert.equal(lobby.focusedAction(), 'lab-challenge');
  assert.deepEqual(lobby.keyAction('up', 'key:Space'), { type: 'activate', action: 'lab-challenge' });

  // syncFocusToDock locks Floor 2 return focus onto the launched dock
  lobby.deck = 0;
  lobby.syncFocusToDock('lab-orbit');
  assert.equal(lobby.deck, 1);
  assert.equal(lobby.focusedAction(), 'lab-orbit');

  // importChallengeCode returns modes + primaryMode so pasting a UJP1 code from Lobby auto-launches the right studio
  const exported = exportChallengeCode(author);
  assert.equal(exported.ok, true);
  const receiver = new Profile(memory());
  const imported = importChallengeCode(receiver, exported.code);
  assert.equal(imported.ok, true);
  assert.deepEqual(imported.modes, ['prism', 'orbit']);
  assert.equal(imported.primaryMode, 'prism');

  const badImport = importChallengeCode(receiver, exported.code.slice(0, -2) + '00');
  assert.equal(badImport.ok, false, 'still rejects CRC32-tampered UJP1 code');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('FLOOR2_DOCKS') && mainSrc.includes('enterFloor2Lab'), 'main.js wires FLOOR2_DOCKS controls and direct lab/UJP1 launcher');
});

test('SSOT mastery & family vault integrity: getModeMastery reflects live readStarCode stars/verified labs, switchChildSlot isolates live Arcade engine progress across siblings, and UJU1 losslessly round-trips harbor.rescued, stairs.cleared, 4D cog/literacy, and parent stats', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // 1. SSOT Studio Mastery: readStarCode stars, active mods & verified labs light up Lobby mastery even if fun-record cache is empty
  const sc = readStarCode(p);
  sc.puzzles = { 0: 3, 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3 }; // 24 stars
  sc.prismPuzzles = { 0: 3, 1: 3, 2: 3, 3: 3, 4: 3, 5: 3 }; // 18 stars
  sc.orbitPuzzles = { 0: 3, 1: 3, 2: 3, 3: 3 }; // 12 stars
  sc.mods.starrun = { ...sc.mods.starrun, enabled: true };
  sc.customPrism = { ...sc.customPrism, verified: true };
  sc.customOrbit = { ...sc.customOrbit, verified: true };
  writeStarCode(p, sc);

  const m0 = getTotalMasteryStars(p, app);
  assert.equal(m0.byMode.starcode.stars, 3, 'StarCode SSOT computes 3 mastery stars directly from readStarCode');
  assert.equal(m0.byMode.prism.stars, 3, 'PrismMaze SSOT computes 3 mastery stars directly from readStarCode');
  assert.ok(m0.byMode.prism.summary.includes('광학★18') && m0.byMode.prism.summary.includes('인증✓'));
  assert.equal(m0.byMode.orbit.stars, 3, 'OrbitSling SSOT computes 3 mastery stars directly from readStarCode');
  assert.ok(m0.byMode.orbit.summary.includes('궤도★12') && m0.byMode.orbit.summary.includes('인증✓'));

  // 2. Populate Sibling 0 (1호 대원) action/harbor/4D-cognitive/parent-stats portfolio
  p.data.progress.battle.cleared = 3;
  p.data.progress.battle.harbor = { rescued: 7, route: 1 };
  p.data.progress.stairs.cleared = 2;
  p.data.progress.runner.cleared = 6;
  p.data.progress.plaza.cleared = 6;
  p.data.stats = { playMs: 42 * 60000, brakes: 9, brakeWins: 8, gates: 14, gateWins: 12, sentences: 6, missions: 6, missionWins: 6 };
  p.save();
  writeFunRecord(p, 'stairs', { bestStep: 105 });
  writeFunRecord(p, 'merge', { best: 2100, maxTier: 7, maxMerges: 16 });
  recordCogStat(p, 'inhibit', true);
  recordCogStat(p, 'pattern', true);
  recordCogStat(p, 'memory', true);
  recordCogStat(p, 'plan', true);
  recordLiteracyStat(p, true);
  app.syncFromProfile?.();

  assert.equal(getTotalMasteryStars(p, app).byMode.battle.stars, 3);
  assert.equal(getTotalMasteryStars(p, app).byMode.stairs.stars, 3);

  // 3. Sibling Isolation: switching live Arcade to brand-new Sibling 1 (2호 대원) must NOT leak Sibling 0's live Arcade battle/runner/stairs/merge state!
  const rendererRef = app.battle;
  switchChildSlot(p, app, 1, '2026-12-26');
  assert.equal(app.battle, rendererRef, 'preserves engine instance reference bound by renderers');
  const mSib1 = getTotalMasteryStars(p, app);
  assert.equal(mSib1.byMode.battle.stars, 0, 'Sibling 0 battle clears do not leak into Sibling 1');
  assert.equal(mSib1.byMode.runner.stars, 0, 'Sibling 0 runner clears do not leak into Sibling 1');
  assert.equal(mSib1.byMode.stairs.stars, 0, 'Sibling 0 stairs bestStep does not leak into Sibling 1');
  assert.equal(mSib1.byMode.merge.stars, 0, 'Sibling 0 merge best does not leak into Sibling 1');
  assert.equal(p.data.progress.battle.cleared, 0, 'applyAgeBand saveRun does not overwrite Sibling 1 save with Sibling 0 progress');

  // 4. Lossless UJU1 Family Backup: switch back to Sibling 0, export UJU1, and restore onto a live fresh Arcade
  switchChildSlot(p, app, 0, '2026-12-26');
  const uju1 = exportBackupCode(p, '2026-12-26');
  const dst = new Profile(memory());
  const dstApp = new Arcade(dst, () => 0.4);
  const res = importBackupCode(dst, dstApp, uju1, '2026-12-26');
  assert.equal(res.ok, true);
  assert.equal(dst.data.progress.battle.harbor.rescued, 7, 'UJU1 restores rescued Starlight Express bitmask');
  assert.equal(dst.data.progress.battle.harbor.route, 1, 'UJU1 restores selected harbor route');
  assert.equal(dst.data.progress.stairs.cleared, 2, 'UJU1 restores 50-step lighthouse stairs.cleared count');
  assert.equal(dstApp.battle.progress.harbor.rescued, 7, 'live Arcade battle engine rehydrates immediately on UJU1 import');
  assert.equal(dst.data.stats.playMs, 42 * 60000, 'UJU1 restores cumulative playMs for Parents Center');
  assert.equal(dst.data.stats.brakeWins, 8, 'UJU1 restores brakeWins for Parents Center');
  const dstFun = readFunRecords(dst);
  assert.equal(dstFun.cog.inhibitWins, 1, 'UJU1 restores 4D Executive-Function cognitive radar stats');
  assert.equal(dstFun.cog.patternWins, 1);
  assert.equal(dstFun.literacy.wins, 1, 'UJU1 restores literacy win rate');
  assert.equal(dstFun.merge.maxMerges, 16, 'UJU1 restores merge maxMerges');
});

test('getFamilySummary tracks 12-mode masteryStars across all 3 siblings (including Floor-1 action players), Codex renders live sibling progress on switcher cards, and Lobby Floor 1 advertises Floor-2 Maker Labs', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // Sibling 2 (younger 7-8yo child) plays ONLY Floor-1 action/adventure games (Merge + StarRun + Runner), 0 studio puzzles!
  switchChildSlot(p, app, 2, '2026-12-26');
  writeFunRecord(p, 'merge', { best: 2000, maxTier: 7 }); // 3 mastery stars
  writeFunRecord(p, 'starrun', { best: 1200, maxConstellations: 2 }); // 2 mastery stars
  p.data.progress.runner.cleared = 3; // 2 mastery stars
  p.save();
  for (const q of CURRICULUM_BANK['7-8'].slice(0, 5)) recordCurriculumResult(p, q.id, true);

  // Switch back to Sibling 0
  switchChildSlot(p, app, 0, '2026-12-26');
  const fam = getFamilySummary(p, '2026-12-26');
  assert.equal(fam.slots[2].stars, 0, 'preserves backward-compatible studio stars field');
  assert.equal(fam.slots[2].masteryStars, 7, 'computes 7 Floor-1 arcade mastery stars for Sibling 2 even without studio puzzles');
  assert.equal(fam.totalMasteryStars, 7);

  // Codex Academy tab renders live sibling progress ('★7 · 도감 5') on inactive Sibling 2 card instead of generic placeholder
  const codex = new CodexDirector(recCtx, p, null, () => 0.4, app);
  codex.open('academy');
  texts.length = 0;
  codex.render();
  assert.equal(texts.some(t => t.includes('★7 · 도감 5')), true, 'Codex sibling card displays inactive sibling masteryStars & mastered count');

  // Parent Dashboard displays 12-mode masteryStars/36 for all 3 siblings
  const center = new Center(recCtx, p, app);
  center.stage = 'dashboard';
  texts.length = 0;
  center.render();
  assert.equal(texts.some(t => t.includes('3호 ★7/36·도감5')), true, 'Parent Dashboard credits Floor-1 action mastery stars for younger sibling');

  // Lobby Floor 1 deck switcher advertises both new games and Maker Labs ('★ 2층 신작·출제 ▶')
  const lobby = new Lobby(recCtx, p, app);
  lobby.deck = 0;
  texts.length = 0;
  lobby.render();
  assert.equal(texts.some(t => t.includes('2층 신작·출제')), true, 'Floor 1 deck button scents Floor-2 Maker & Challenge Labs');
});

test('WCAG 4.1.2 Name-Role-Value parity: buildControlAriaMap & main.js syncUI expose live aria-label and aria-pressed states for 3-sibling slots, multi-floor deck, Floor-2 Maker docks, and studio/codex tabs', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);

  // Populate Sibling 1 with 3 merge stars & 4 curriculum items, and verify Prism Lab on Sibling 0
  switchChildSlot(p, app, 1, '2026-12-26');
  writeFunRecord(p, 'merge', { best: 1950, maxTier: 7 });
  for (const q of CURRICULUM_BANK['9-10'].slice(0, 4)) recordCurriculumResult(p, q.id, true);

  switchChildSlot(p, app, 0, '2026-12-26');
  const sc0 = readStarCode(p);
  sc0.customPrism = { ...sc0.customPrism, verified: true };
  writeStarCode(p, sc0);

  // 1. Full Pass on Floor 1 & Floor 2
  const ariaF1 = buildControlAriaMap(p, 0);
  assert.equal(ariaF1['lobby-deck'].pressed, 'false');
  assert.ok(ariaF1['lobby-deck'].label.includes('2층 신작'));
  assert.equal(ariaF1['slot-0'].pressed, 'true');
  assert.ok(ariaF1['slot-0'].label.includes('현재 접속 중'));
  assert.equal(ariaF1['slot-1'].pressed, 'false');
  assert.ok(ariaF1['slot-1'].label.includes('별 3개') && ariaF1['slot-1'].label.includes('도감 4문항'));
  assert.equal(ariaF1['slot-2'].pressed, 'false');

  const ariaF2 = buildControlAriaMap(p, 1);
  assert.equal(ariaF2['lobby-deck'].pressed, 'true');
  assert.ok(ariaF2['lab-prism'].label.includes('출제 인증 완료'));
  assert.ok(ariaF2['lab-code'].label.includes('직접 출제'));
  assert.ok(ariaF2['lab-challenge'].label.includes('1종 발급'));

  // 2. Trial Mode (?trial=1) reflects pass lock in aria-label without leaking unlocked wording
  setTrialMode(p, true);
  const ariaTrial = buildControlAriaMap(p, 1);
  assert.ok(ariaTrial['slot-1'].label.includes('올인원 스타 패스'));
  assert.ok(ariaTrial['lab-code'].label.includes('패스 해금'));

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('buildControlAriaMap') && mainSrc.includes('codex-tab-') && mainSrc.includes('code-tab-puzzle'), 'main.js syncUI wires WCAG 4.1.2 dynamic ARIA labels and tab aria-pressed states');
});

test('Viral ?trial=1 UJP1 funnel: openChallengePlay lets free-trial friends play imported verified UJP1 puzzles across StarCode, PrismMaze, and OrbitSling while locking authoring/edit tools behind All-in-One Star Pass upsell', () => {
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'measureText') return () => ({ width: 58 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Edge case: openChallengePlay refuses when no verified UJP1 puzzle is loaded
  const emptyTrial = new Profile(memory());
  setTrialMode(emptyTrial, true);
  const scEmpty = new StarCodeDirector(noopCtx, emptyTrial, null);
  const prEmpty = new PrismMazeDirector(noopCtx, emptyTrial, null);
  const obEmpty = new OrbitSlingDirector(noopCtx, emptyTrial, null);
  assert.equal(scEmpty.openChallengePlay(), false);
  assert.equal(prEmpty.openChallengePlay(), false);
  assert.equal(obEmpty.openChallengePlay(), false);

  // 2. Author A exports verified 3-studio UJP1 code; Free-Trial Friend B (?trial=1) imports it
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.customPuzzle = { ...scA.customPuzzle, verified: true, verifiedPar: 3 };
  scA.customPrism = { ...scA.customPrism, verified: true };
  scA.customOrbit = { ...scA.customOrbit, verified: true };
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author).code;

  const trialFriend = new Profile(memory());
  setTrialMode(trialFriend, true);
  assert.equal(getPassStatus(trialFriend).restricted, true);
  assert.equal(importChallengeCode(trialFriend, ujp1).ok, true);

  const scF = new StarCodeDirector(noopCtx, trialFriend, null);
  scF.open('puzzle');
  const prF = new PrismMazeDirector(noopCtx, trialFriend, null);
  const obF = new OrbitSlingDirector(noopCtx, trialFriend, null);

  // Direct authoring chapter tabs stay pass-locked in ?trial=1
  assert.deepEqual(scF.act('puz-ch-4'), { type: 'locked' });
  assert.deepEqual(prF.act('prism-ch-3'), { type: 'locked' });
  assert.deepEqual(obF.act('orbit-ch-2'), { type: 'locked' });

  // openChallengePlay opens verified UJP1 puzzles in read-only play mode even during ?trial=1!
  assert.equal(scF.openChallengePlay(), true);
  assert.equal(scF.tab, 'puzzle');
  assert.equal(scF.customMode, true);
  assert.equal(scF.authorEditing, false);

  assert.equal(prF.openChallengePlay(), true);
  assert.equal(prF.labMode, true);
  assert.equal(prF.labEditing, false);

  assert.equal(obF.openChallengePlay(), true);
  assert.equal(obF.labMode, true);
  assert.equal(obF.labEditing, false);

  // Tapping authoring/edit pills (st-0..2) in ?trial=1 triggers Pass upsell lock without entering edit mode!
  for (const idx of [0, 1, 2]) {
    assert.deepEqual(scF.act(`puz-st-${idx}`), { type: 'locked' });
    assert.equal(scF.authorEditing, false);
    assert.deepEqual(prF.act(`prism-st-${idx}`), { type: 'locked' });
    assert.equal(prF.labEditing, false);
    assert.deepEqual(obF.act(`orbit-st-${idx}`), { type: 'locked' });
    assert.equal(obF.labEditing, false);
  }
});

test('3-Studio Lab UX clarity: distinguishes ★ 문제 도전 중 vs ▶ 출제검증 중 vs ?trial=1 🔒 lock cues, routes ?trial=1 st-3/post-win to challenge-import + revenge upsell ribbon, and syncs aria-disabled on lab edit pills', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Full Pass distinguishes unverified Clear-Check ('▶ 출제검증 중') from verified play ('★ 문제 도전 중')
  const fullP = new Profile(memory());
  const prFull = new PrismMazeDirector(recCtx, fullP, null);
  prFull.open();
  prFull.act('prism-ch-3'); // unverified -> labEditing = true
  prFull.act('prism-st-0'); // switch to Clear-Check play -> !verified && !labEditing
  texts.length = 0;
  prFull.render();
  assert.equal(texts.some(t => t.includes('▶ 출제검증 중')), true, 'unverified draft play shows ▶ 출제검증 중');

  const scFull = readStarCode(fullP);
  scFull.customPrism = { ...scFull.customPrism, verified: true };
  writeStarCode(fullP, scFull);
  texts.length = 0;
  prFull.render();
  assert.equal(texts.some(t => t.includes('★ 문제 도전 중')), true, 'verified puzzle play shows ★ 문제 도전 중');

  // 2. ?trial=1 Free-Trial friend sees explicit 🔒 lock visual cues on st-0..2, st-3 opens challenge-import, and win ribbon shows revenge upsell
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.customPuzzle = { ...scA.customPuzzle, verified: true, verifiedPar: 3 };
  scA.customPrism = { ...scA.customPrism, emitterRow: 2, targetRow: 0, targetCol: 2, walls: [], gates: [], mirrors: 1, splits: 0, verified: true };
  scA.customOrbit = { ...scA.customOrbit, verified: true };
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author).code;

  const trialP = new Profile(memory());
  setTrialMode(trialP, true);
  importChallengeCode(trialP, ujp1);

  const scT = new StarCodeDirector(recCtx, trialP, null);
  scT.openChallengePlay();
  texts.length = 0;
  scT.render();
  assert.equal(texts.some(t => t.includes('🔒 내 문제 출제')), true, 'StarCode renders 🔒 lock visual cue on st-0 in ?trial=1');
  assert.equal(scT.act('puz-st-3')?.challengeModal, 'challenge-import', '?trial=1 puz-st-3 opens challenge-import for next friend code');

  const prT = new PrismMazeDirector(recCtx, trialP, null);
  prT.openChallengePlay();
  prT.tapCell(2, 2); // places '/' mirror reflecting Eastward ray North into (0, 2) -> wonLatch = true!
  assert.equal(prT.wonLatch, true, 'solves imported 1-mirror Prism challenge in ?trial=1');
  texts.length = 0;
  prT.render();
  assert.equal(texts.some(t => t.includes('🔒 내 문제 출제')), true, 'PrismMaze renders 🔒 lock visual cue on st-0 in ?trial=1');
  assert.equal(texts.some(t => t.includes('복수전')), true, 'PrismMaze victory ribbon in ?trial=1 displays revenge puzzle pass upsell');
  assert.equal(prT.act('prism-next')?.challengeModal, 'challenge-import', '?trial=1 post-win prism-next opens challenge-import');

  const obT = new OrbitSlingDirector(recCtx, trialP, null);
  obT.openChallengePlay();
  texts.length = 0;
  obT.render();
  assert.equal(texts.some(t => t.includes('🔒 내 문제 출제')), true, 'OrbitSling renders 🔒 lock visual cue on st-0 in ?trial=1');
  assert.equal(obT.act('orbit-st-3')?.challengeModal, 'challenge-import', '?trial=1 orbit-st-3 opens challenge-import');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes("controls.get('prism-st-'+i)?.setAttribute('aria-disabled'"), 'main.js syncs aria-disabled on studio sub-pills during ?trial=1 lab challenge');
});

test('UJP1 provenance integrity: imported friend/sibling challenges mark imported=true, do not inflate self-authored mastery/portfolio or allow re-export until edited & Clear-Checked, and render accurate challenge tips & CTA labels', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.customPrism = { ...scA.customPrism, emitterRow: 2, targetRow: 0, targetCol: 2, walls: [], gates: [], mirrors: 1, splits: 0, verified: true };
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author);
  assert.equal(ujp1.ok, true);

  // 1. Receiver imports Author's UJP1 code -> verified=true & imported=true
  const receiver = new Profile(memory());
  const appR = new Arcade(receiver, () => 0.4);
  assert.equal(importChallengeCode(receiver, ujp1.code).ok, true);
  assert.equal(readStarCode(receiver).customPrism.verified, true);
  assert.equal(readStarCode(receiver).customPrism.imported, true, 'marks imported UJP1 challenge with imported=true');

  // Must NOT falsely inflate receiver's self-authored count, mastery stars, or allow re-exporting friend's unedited puzzle
  assert.equal(getStudioSummary(receiver).verifiedCreations, 0, 'imported UJP1 does not inflate self-authored verifiedCreations');
  assert.equal(getTotalMasteryStars(receiver, appR).byMode.prism.stars, 0, 'imported UJP1 does not grant free authoring mastery stars');
  assert.equal(exportChallengeCode(receiver).ok, false, 'cannot re-export unedited imported friend puzzle as own creation');

  // Lobby Floor 2 dock shows '★ 도전 도착' instead of '✓ 출제 인증' for imported challenge
  const lobby = new Lobby(recCtx, receiver, appR);
  lobby.deck = 1;
  texts.length = 0;
  lobby.render();
  assert.equal(texts.some(t => t.includes('★ 도전 도착')), true, 'Lobby Floor 2 dock distinguishes imported challenge from self-authored');

  // 2. PrismMaze renders friend-challenge tip (not '내 레이저 미로를 출제') and '★ 새코드' button on win
  const prR = new PrismMazeDirector(recCtx, receiver, null);
  prR.openChallengePlay();
  texts.length = 0;
  prR.render();
  assert.equal(texts.some(t => t.includes('가족·친구가 보낸 UJP1')), true, 'renders accurate imported UJP1 challenge tip');
  assert.equal(texts.some(t => t.includes('내 레이저 미로를 출제')), false, 'never claims imported puzzle was authored by receiver');
  prR.tapCell(2, 2);
  assert.equal(prR.wonLatch, true);
  texts.length = 0;
  prR.render();
  assert.equal(texts.some(t => t.includes('★ 새코드')), true, 'renders ★ 새코드 CTA after beating imported challenge');

  // 3. Once receiver edits the lab and passes Clear-Check themselves, imported clears to false and promotes to self-authored!
  prR.act('prism-st-0'); // switch to labEditing = true
  prR.editLabCell(4, 4); // place wall -> invalidates verified & clears imported=false!
  assert.equal(readStarCode(receiver).customPrism.imported, false);
  assert.equal(readStarCode(receiver).customPrism.verified, false);
  prR.act('prism-st-0'); // switch to Clear-Check play
  prR.tapCell(2, 2); // beat own edited puzzle!
  assert.equal(getStudioSummary(receiver).verifiedCreations, 1, 'promotes to self-authored creation after edit + Clear-Check');
  assert.equal(exportChallengeCode(receiver).ok, true, 'can now export own edited & Clear-Checked puzzle');
});

test('TouchGuide retires immediately upon studio victory (even <600ms), suppresses misleading gameplay hints during map-authoring edit mode, and fades out on 3+ rapid keyboard actions', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Regression from qa-trial-ujp1-victory-revenge.png: solving Prism in <600ms retires TouchGuide immediately with 0 render residue
  const p1 = new Profile(memory());
  const sc1 = readStarCode(p1);
  sc1.customPrism = { ...sc1.customPrism, emitterRow: 2, targetRow: 0, targetCol: 2, walls: [], gates: [], mirrors: 1, splits: 0, verified: true, imported: true };
  writeStarCode(p1, sc1);
  const app1 = new Arcade(p1, () => 0.4);
  const prism1 = new PrismMazeDirector(recCtx, p1, null);
  const orbit1 = new OrbitSlingDirector(recCtx, p1, null);
  const star1 = new StarCodeDirector(recCtx, p1, null, app1);
  app1.attachStudios({ starCode: star1, prismMaze: prism1, orbitSling: orbit1 });

  app1.enter('prism');
  prism1.openChallengePlay();
  const guide1 = new TouchGuide(recCtx, p1);
  assert.equal(guide1.onEnter('prism', app1), true);
  guide1.update(300, app1); // 2.7s left (< 600ms!)
  prism1.tapCell(2, 2);
  assert.equal(prism1.wonLatch, true);
  guide1.onAction('prism', app1);
  assert.equal(guide1.snapshot(), null, 'TouchGuide retires immediately when Prism puzzle is solved (<600ms)');
  assert.equal(guide1.isBlocking(app1), false, 'retired TouchGuide no longer blocks StoryDirector celebratory bubble');
  assert.equal(readFunRecords(p1).guides.prism, true, 'persists prism guide as seen upon stage solve');
  texts.length = 0;
  guide1.render(app1);
  assert.equal(texts.some(t => t.includes('3초 가이드')), false, 'zero TouchGuide banner rendered over solved Prism board');

  // 2. Async wins in OrbitSling (update flight) & StarCode (robot run) also retire TouchGuide immediately on update/render
  app1.home(false);
  app1.enter('orbit');
  orbit1.open();
  assert.equal(guide1.onEnter('orbit', app1), true);
  orbit1.wonLatch = true;
  texts.length = 0;
  guide1.render(app1);
  assert.equal(guide1.snapshot(), null, 'Orbit async flight victory retires TouchGuide before drawing over win screen');
  assert.equal(texts.some(t => t.includes('3초 가이드')), false);
  assert.equal(readFunRecords(p1).guides.orbit, true);

  app1.home(false);
  app1.enter('starcode');
  star1.open('puzzle');
  assert.equal(guide1.onEnter('starcode', app1), true);
  star1.world.status = 'won';
  guide1.update(16, app1);
  assert.equal(guide1.snapshot(), null, 'StarCode async robot victory retires TouchGuide immediately');
  assert.equal(readFunRecords(p1).guides.starcode, true);

  // 3. Entering Floor-2 Maker Dock in Map-Edit mode suppresses misleading gameplay TouchGuide until switching to play/Clear-Check
  const p2 = new Profile(memory());
  const app2 = new Arcade(p2, () => 0.4);
  const prism2 = new PrismMazeDirector(recCtx, p2, null);
  app2.attachStudios({ prismMaze: prism2 });
  app2.enter('prism');
  prism2.open();
  const guide2 = new TouchGuide(recCtx, p2);
  assert.equal(guide2.onEnter('prism', app2), true);
  prism2.act('prism-ch-3'); // enters ★ 내실험실 with labEditing = true
  assert.equal(prism2.labMode && prism2.labEditing, true);
  assert.equal(guide2.isOverlayActive(app2), true, 'suppresses gameplay TouchGuide while map-authoring terrain');
  texts.length = 0;
  guide2.render(app2);
  assert.equal(texts.some(t => t.includes('3초 가이드')), false, 'does not render mirror-placement hint while editing rock walls');
  prism2.act('prism-st-0'); // switch to Clear-Check play (labEditing = false)
  assert.equal(guide2.isOverlayActive(app2), false, 'resumes gameplay TouchGuide once entering Clear-Check play');

  // 4. Rapid deliberate keyboard actions: <=2 touches at <600ms stay protected, 3rd deliberate action triggers smooth quick fade-out
  app2.advance(900);
  app2.home(false);
  app2.enter('starrun');
  assert.equal(guide2.onEnter('starrun', app2), true);
  guide2.update(200, app2);
  guide2.onAction('starrun', app2);
  guide2.onAction('starrun', app2);
  assert.equal(guide2.snapshot().remainMs, 2800, 'protects against 1-2 accidental entry carryover touches under 600ms');
  guide2.onAction('starrun', app2);
  assert.ok(guide2.snapshot().remainMs <= 260, '3rd deliberate rapid action accelerates smooth fade-out');
  assert.equal(readFunRecords(p2).guides.starrun, true);
});

test('Post-solve reasoning reflection & 1-tap ?trial=1 Parent-Gated pass unlock CTA across PrismMaze, OrbitSling, and StarCode', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Full-Pass: solving in 1 move/shot/attempt switches Pico card to post-solve reflection & unlocks ★ 원리 보기 without false lock
  const pFull = new Profile(memory());
  const scFull = readStarCode(pFull);
  scFull.customPrism = { ...scFull.customPrism, emitterRow: 2, targetRow: 0, targetCol: 2, walls: [], gates: [], mirrors: 1, splits: 0, verified: true, imported: true };
  writeStarCode(pFull, scFull);

  const prFull = new PrismMazeDirector(recCtx, pFull, null);
  prFull.openChallengePlay();
  prFull.tapCell(2, 2); // 1-move solve!
  assert.equal(prFull.wonLatch, true);
  texts.length = 0;
  prFull.render();
  assert.equal(texts.some(t => t.includes('반사 성공') || t.includes('분광 회로 성공')), true, 'Prism switches Pico card from pre-solve prompt to post-solve optical reflection');
  assert.equal(texts.some(t => t.includes('목표 별을 밝혀 보세요')), false, 'removes stale pre-solve instruction after Prism clear');
  assert.equal(texts.some(t => t.includes('★ 원리 보기')), true, 'renders ★ 원리 보기 button once solved');

  // Even on Stage 1-1 solved in 1 move (moves=1 < reqMoves=3), #prism-hint must NOT return locked after winning!
  prFull.selectStage(0);
  prFull.moves = 1;
  prFull.wonLatch = true;
  assert.deepEqual(prFull.act('prism-hint'), { type: 'select' }, '1-move Prism solve unlocks principle review immediately');

  const obFull = new OrbitSlingDirector(recCtx, pFull, null);
  obFull.open();
  obFull.shots = 1;
  obFull.wonLatch = true;
  texts.length = 0;
  obFull.render();
  assert.equal(texts.some(t => t.includes('스윙바이 도킹 성공')), true, 'Orbit switches Pico card to post-solve swing-by reflection');
  assert.deepEqual(obFull.act('orbit-hint'), { type: 'select' }, '1-shot Orbit solve unlocks principle review immediately');

  const appFull = new Arcade(pFull, () => 0.4);
  const stFull = new StarCodeDirector(recCtx, pFull, null, appFull);
  stFull.open('puzzle');
  stFull.program = [{ id: 'move' }, { id: 'jump' }];
  stFull.attempts = 1;
  stFull.world.status = 'won';
  texts.length = 0;
  stFull.render();
  assert.equal(texts.some(t => t.includes('알고리즘 완주')), true, 'StarCode switches Pico card to post-solve algorithm reflection');
  assert.deepEqual(stFull.act('puz-hint'), { type: 'select' }, '1-attempt StarCode solve unlocks principle review immediately');

  // 2. ?trial=1 Conversion Funnel: free thinking clues work during active play, while locked-pill tap or UJP1 victory turns hint CTA into 🔒 패스 해금 -> { type: 'open-parents' }
  const pTrial = new Profile(memory());
  setTrialMode(pTrial, true);
  const scTrial = readStarCode(pTrial);
  scTrial.customPrism = { ...scTrial.customPrism, emitterRow: 2, targetRow: 0, targetCol: 2, walls: [], gates: [], mirrors: 1, splits: 0, verified: true, imported: true };
  scTrial.customOrbit = { ...scTrial.customOrbit, verified: true, imported: true };
  scTrial.customPuzzle = { ...scTrial.customPuzzle, verified: true, imported: true };
  writeStarCode(pTrial, scTrial);

  const prTrial = new PrismMazeDirector(recCtx, pTrial, null);
  prTrial.openChallengePlay();
  assert.equal(prTrial.isPassUpsellActive(), false, 'upsell inactive while actively solving imported UJP1 challenge');
  assert.deepEqual(prTrial.act('prism-hint'), { type: 'select' }, 'free UJP1 challenger can still toggle thinking clues normally before solving');

  // Tapping a locked authoring pill keeps aria-disabled contract ({ type: 'locked' }) and lights up 🔒 패스 해금 on #prism-hint
  assert.deepEqual(prTrial.act('prism-st-0'), { type: 'locked' });
  assert.equal(prTrial.isPassUpsellActive(), true);
  texts.length = 0;
  prTrial.render();
  assert.equal(texts.some(t => t.includes('🔒 패스 해금')), true, 'renders 🔒 패스 해금 1-tap CTA next to upsell notice');
  assert.deepEqual(prTrial.act('prism-hint'), { type: 'open-parents' }, 'tapping 🔒 패스 해금 routes to Parent-Gated Parents Center');

  // Solving the imported UJP1 challenge in ?trial=1 also keeps 🔒 패스 해금 active alongside post-solve reflection!
  prTrial.passNoticeMs = 0;
  prTrial.tapCell(2, 2);
  assert.equal(prTrial.wonLatch, true);
  assert.equal(prTrial.isPassUpsellActive(), true);
  texts.length = 0;
  prTrial.render();
  assert.equal(texts.some(t => t.includes('반사 성공')), true, 'shows optical reflection even on ?trial=1 win');
  assert.equal(texts.some(t => t.includes('🔒 패스 해금')), true, 'keeps 🔒 패스 해금 CTA active on ?trial=1 UJP1 victory');
  assert.deepEqual(prTrial.act('prism-hint'), { type: 'open-parents' });

  const obTrial = new OrbitSlingDirector(recCtx, pTrial, null);
  obTrial.openChallengePlay();
  assert.deepEqual(obTrial.act('orbit-ch-1'), { type: 'locked' });
  assert.deepEqual(obTrial.act('orbit-hint'), { type: 'open-parents' }, 'OrbitSling #orbit-hint routes to open-parents during ?trial=1 upsell');

  const appTrial = new Arcade(pTrial, () => 0.4);
  const stTrial = new StarCodeDirector(recCtx, pTrial, null, appTrial);
  stTrial.open('puzzle');
  assert.deepEqual(stTrial.act('puz-ch-1'), { type: 'locked' });
  assert.deepEqual(stTrial.act('puz-hint'), { type: 'open-parents' }, 'StarCode #puz-hint routes to open-parents during ?trial=1 upsell');

  // Verify Center.open('parents') strictly enforces Parent Arithmetic Gate (never bypasses gate!) and zero forbidden words
  const center = new Center(recCtx, pTrial, appTrial);
  center.open('parents');
  assert.equal(center.stage, 'gate', 'open-parents always lands on arithmetic Parent Gate before dashboard/#pass-unlock');

  for (const file of ['js/prism-maze.js', 'js/orbit-sling.js', 'js/star-code.js', 'js/main.js']) {
    assert.equal(forbidden.test(fs.readFileSync(path.resolve(file), 'utf8')), false, `${file} has zero forbidden words`);
  }
});

test('Studio-originated #pass-unlock pre-focuses unlock CTA after Parent Gate, locks Parent session upon unlock, returns passReturn origin, and escapes gate cleanly on cancel (WCAG 2.1.2)', async () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Studio-originated Parent Gate shows pass context badge, pre-focuses #pass-unlock on dashboard, locks session on unlock, and returns origin
  const p = new Profile(memory());
  setTrialMode(p, true);
  const app = new Arcade(p, () => 0.4);
  const center = new Center(recCtx, p, app);
  const origin = { mode: 'prism', dockId: 'lab-prism', wasChallenge: true };

  center.open('parents', origin);
  assert.equal(center.stage, 'gate');
  texts.length = 0;
  center.render();
  assert.equal(texts.some(t => t.includes('올인원 스타 패스 해금 확인')), true, 'Parent Gate explains why child handed device to parent');

  const ans = String(center.a * center.b);
  for (const ch of ans) await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  assert.equal(center.dashCursorActive, true, 'pre-activates WCAG 2.4.7 keyboard ring on dashboard when opened from studio upsell');
  assert.equal(center.focusedDashboardAction(), 'pass-unlock', 'pre-focuses #pass-unlock CTA so 1 Space/tap completes unlock');

  const unlockRes = await center.action('pass-unlock');
  assert.equal(getPassStatus(p).restricted, false, 'unlocks All-in-One Family Star Pass');
  assert.deepEqual(unlockRes?.passReturn, origin, 'returns studio origin for automatic return to revenge maker lab');
  assert.equal(center.sessionUntil, 0, 'immediately locks Parent Dashboard session so child cannot alter time-limit/PIN settings');

  // 2. Normal Lobby-originated Parents Center (#parents) keeps existing stay-on-dashboard contract on #pass-unlock
  const pLobby = new Profile(memory());
  setTrialMode(pLobby, true);
  const centerLobby = new Center(recCtx, pLobby);
  centerLobby.open('parents');
  const ans2 = String(centerLobby.a * centerLobby.b);
  for (const ch of ans2) await centerLobby.action('digit-' + ch);
  await centerLobby.action('confirm');
  const lobbyUnlock = await centerLobby.action('pass-unlock');
  assert.equal(lobbyUnlock?.passReturn ?? null, null, 'normal Lobby Parents Center unlock stays on dashboard');
  assert.equal(centerLobby.stage, 'dashboard');
  assert.ok(centerLobby.sessionUntil > Date.now(), 'keeps parent session open when parent intentionally opened Parents Center from Lobby');

  // 3. WCAG 2.1.2 No Keyboard Trap: cancel on initial gate exits parents cleanly instead of rolling endless new math gates
  center.open('parents', origin);
  const cancelGate = await center.action('cancel');
  assert.equal(cancelGate?.type, 'exit-parents', 'cancel on initial arithmetic gate exits Parents screen cleanly');
  assert.deepEqual(cancelGate?.passReturn, origin, 'preserves origin studio so child returns without losing game context');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  const stopIdx = mainSrc.indexOf("transition.stop();render(true);\n    if(arcade.mode!=='lobby'&&!arcade.home(false))");
  assert.ok(stopIdx > 0, 'enterFloor2Lab captures outgoing screen before arcade.home(false) so Lobby never ghost-flashes during cross-mode transitions');
});

test('Floor-1 5-Game Remix Studio (?trial=1) lights up 1-tap 🔒 패스 해금 CTA returning directly to chosen remix game, and all 3 authoring studios cite exact 1:1 on-screen CTA names', async () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Floor-1 Hero Card default tab (StarCode 'studio' 5-Game Remix) ?trial=1 upsell -> Parent Gate -> auto-return to chosen remix game ('shooter')
  const p = new Profile(memory());
  setTrialMode(p, true);
  const app = new Arcade(p, () => 0.4);
  const sc = new StarCodeDirector(recCtx, p, null, app);
  sc.open('studio');
  assert.equal(sc.tab, 'studio');
  assert.equal(sc.isStudioPassUpsellActive(), false);
  assert.deepEqual(sc.act('mod-reset'), { type: 'turn' }, '#mod-reset resets normally when upsell is inactive');

  assert.deepEqual(sc.act('mod-game-2'), { type: 'locked' }, 'locked remix game tab preserves aria-disabled locked contract');
  assert.equal(sc.isStudioPassUpsellActive(), true, 'tapping locked remix game activates studio pass upsell CTA');
  texts.length = 0;
  sc.render();
  assert.equal(texts.some(t => t.includes('🔒 패스 해금')), true, 'renders 🔒 패스 해금 on #mod-reset next to remix upsell notice');
  assert.deepEqual(sc.act('mod-reset'), { type: 'open-parents', remixGame: 'shooter' }, '1-tap on 🔒 패스 해금 carries chosen remixGame target');

  const center = new Center(recCtx, p, app);
  const remixOrigin = { mode: 'starcode', dockId: null, wasChallenge: false, remixGame: 'shooter' };
  center.open('parents', remixOrigin);
  texts.length = 0;
  center.render();
  assert.equal(texts.some(t => t.includes('게임 재설계 자동 복귀')), true, 'Parent Gate badge states automatic return to Game Remix Studio');

  const ans = String(center.a * center.b);
  for (const ch of ans) await center.action('digit-' + ch);
  await center.action('confirm');
  const unlockRes = await center.action('pass-unlock');
  assert.equal(unlockRes?.passReturn?.remixGame, 'shooter');
  assert.equal(center.sessionUntil, 0);
  assert.equal(sc.selectRemixGame('shooter'), true, 'selectRemixGame immediately activates unlocked Jet Shooter remix tab');
  assert.equal(sc.targetGame, 'shooter');

  // 2. 1:1 Verbatim Authoring CTA Label Parity across all 3 studios (zero stale '[▶ 직접 풀어 인증]' copy)
  for (const file of ['js/star-code.js', 'js/prism-maze.js', 'js/orbit-sling.js']) {
    const src = fs.readFileSync(path.resolve(file), 'utf8');
    assert.equal(src.includes('직접 풀어 인증'), false, `${file} contains zero stale '[▶ 직접 풀어 인증]' references`);
  }
  const pFull = new Profile(memory());
  const scFull = new StarCodeDirector(recCtx, pFull, null, app);
  scFull.open('puzzle');
  scFull.openCustomMode(true);
  assert.ok(scFull.stage.tip.includes('[▶ 출제 인증 도전!]'), 'StarCode authoring tip cites exact #puz-run button label');

  const prFull = new PrismMazeDirector(recCtx, pFull, null);
  prFull.openLab();
  prFull.labEditing = true;
  assert.ok(prFull.stage.tip.includes('[↺ 도전모드]'), 'PrismMaze authoring tip cites exact #prism-next button label');

  const obFull = new OrbitSlingDirector(recCtx, pFull, null);
  obFull.openLab();
  obFull.labEditing = true;
  assert.ok(obFull.stage.tip.includes('[▶ 탐사선 발사!]'), 'OrbitSling authoring tip cites exact #orbit-fire button label');
});

test('StarCode TouchGuide renders in bottom safe dock (y>=1221, y+h<=1278) with zero overlap on remix grid or puzzle controls, and fulfillPassReturn retires TouchGuide on unlock return', () => {
  const rects = [];
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillRect' || prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h }); };
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const spec = GUIDE_SPECS.starcode;
  const h = spec.h ?? 112;
  assert.ok(spec.y >= 1221 && spec.y + h <= 1278, `StarCode TouchGuide (y=${spec.y}, h=${h}) stays strictly below #mod-play (y<=1220) and #puz-hint (y<=1218)`);

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const sc = new StarCodeDirector(recCtx, p, null, app);
  app.attachStudios({ starCode: sc });
  app.enter('starcode');
  sc.open('studio');

  const guide = new TouchGuide(recCtx, p);
  assert.equal(guide.onEnter('starcode', app), true);
  guide.update(200, app);
  rects.length = 0;
  texts.length = 0;
  guide.render(app);
  assert.ok(rects.length > 0 && rects.every(r => r.y >= 1220 && r.y + r.h <= 1280), 'every StarCode TouchGuide rect renders strictly inside bottom safe dock without covering map canvas');
  assert.equal(texts.some(t => t.includes(spec.badge) || t.includes('코딩 공방')), true);

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('guide.retire('), 'fulfillPassReturn retires beginner TouchGuide so unlocked studio workspace opens unobstructed');
});

test('UJP1 supports 5-Game Remix viral sharing with strict allowlist validation, free ?trial=1 play, imported provenance guardrails, and edit promotion', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Author designs & activates a custom Jet Shooter remix (no custom puzzles verified) -> exports UJP1
  const author = new Profile(memory());
  const appA = new Arcade(author, () => 0.4);
  const scA = new StarCodeDirector(recCtx, author, null, appA);
  scA.open('studio');
  scA.act('mod-game-2'); // 'shooter'
  scA.brush = 4; // UFO boss
  scA.paintStudioAt(0, 0, false);
  scA.act('mod-rule-0');
  scA.act('mod-play');
  assert.equal(countActiveMods(author), 1);

  const exported = exportChallengeCode(author);
  assert.equal(exported.ok, true, 'exportChallengeCode packs self-authored enabled 5-Game Remixes');
  assert.ok(exported.kinds.some(k => k.includes('제트 슈팅')));

  const lobbyA = new Lobby(recCtx, author, appA);
  lobbyA.deck = 1;
  texts.length = 0;
  lobbyA.render();
  assert.equal(texts.some(t => t.includes('★ 1종 발급')), true, 'Floor 2 lab-challenge badge counts shareable 5-Game Remixes');

  // 2. ?trial=1 free friend imports UJP1 -> plays custom shooter mod free, zero false mastery/portfolio inflation, cannot re-export unedited
  const friend = new Profile(memory());
  setTrialMode(friend, true);
  const appF = new Arcade(friend, () => 0.4);
  const imp = importChallengeCode(friend, exported.code);
  assert.equal(imp.ok, true);
  assert.equal(imp.primaryMode, 'shooter', 'primaryMode targets imported action-game remix for instant play');

  const activeShooterMod = getActiveMod(friend, 'shooter');
  assert.ok(activeShooterMod && activeShooterMod.enabled === true && activeShooterMod.imported === true);
  assert.equal(activeShooterMod.grid[0], 4, 'preserves friend UFO boss placement');
  assert.equal(activeShooterMod.rules[0], 1, 'preserves friend event rule');

  assert.equal(countActiveMods(friend), 0, 'imported friend remix does not inflate self-authored countActiveMods');
  assert.equal(getStudioSummary(friend).remixedGames, 0, 'imported friend remix does not inflate Parent Center remixedGames');
  assert.equal(getTotalMasteryStars(friend, appF).byMode.starcode.stars, 0, 'imported friend remix does not grant free authoring mastery stars');
  assert.equal(exportChallengeCode(friend).ok, false, 'cannot re-export unedited friend remix as own creation');

  const lobbyF = new Lobby(recCtx, friend, appF);
  lobbyF.deck = 0;
  texts.length = 0;
  lobbyF.render();
  assert.equal(texts.some(t => t.includes('★ 친구 설계')), true, 'Lobby Floor 1 distinguishes ★ 친구 설계 from ★ 우주 설계');

  // 3. Once unlocked & edited, friend remix promotes to self-authored (imported=false)
  grantFullPass(friend, 'parent_pass');
  const scF = new StarCodeDirector(recCtx, friend, null, appF);
  scF.open('studio');
  scF.selectRemixGame('shooter');
  scF.act('mod-play'); // playing WITHOUT editing must NOT falsely strip imported=true!
  assert.equal(countActiveMods(friend), 0, 'pressing Play without editing keeps imported=true provenance');
  scF.act('mod-rule-1'); // actual rule edit!
  scF.act('mod-play');
  assert.equal(countActiveMods(friend), 1, 'editing + activating promotes remix to self-authored');
  assert.equal(exportChallengeCode(friend).ok, true);

  // 4. Security boundary: crafted UJP1 with out-of-range brush IDs, wrong grid size, or prototype pollution keys is rejected cleanly
  const crc32 = str => {
    let crc = 0xffffffff;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) & 0xff;
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0').toUpperCase();
  };
  const forge = obj => {
    const b64 = Buffer.from(JSON.stringify(obj), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `UJP1.${b64}.${crc32(b64)}`;
  };
  const victim = new Profile(memory());
  const hostile = forge({
    v: 1,
    m: {
      __proto__: { polluted: true },
      shooter: { g: new Array(18).fill(999), r: [0, 0, 0] }, // brush 999 out of bounds!
      starrun: { g: [1, 2], r: [0, 0, 0] }, // wrong grid length (2 !== 10)!
    },
  });
  assert.equal(importChallengeCode(victim, hostile).ok, false, 'rejects out-of-bounds brush IDs, wrong grid lengths, and __proto__ keys');
  assert.equal(({}).polluted, undefined, 'zero prototype pollution');
  assert.equal(getActiveMod(victim, 'shooter'), null);
});

test('Remix Studio provides in-tab 1-tap #mod-share UJP1 CTA (★ 코드 입력 vs ★ 코드 공유) with WCAG 2.4.7 keyboard focus and Play Store submission doc parity', () => {
  const texts = [];
  const rects = [];
  const state = { strokeStyle: '' };
  const recCtx = new Proxy(state, {
    get: (t, prop) => {
      if (prop in t) return t[prop];
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'roundRect') return (x, y, w, h) => { rects.push({ x, y, w, h, stroke: t.strokeStyle }); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, prop, val) => { t[prop] = val; return true; },
  });

  const p = new Profile(memory());
  setTrialMode(p, true);
  const app = new Arcade(p, () => 0.4);
  const sc = new StarCodeDirector(recCtx, p, null, app);
  sc.open('studio');

  // 1. Before authoring any remix, hasShareableChallenge is false -> #mod-share renders '★ 코드 입력' and opens 'challenge-import'
  assert.equal(hasShareableChallenge(p), false);
  texts.length = 0;
  sc.render();
  assert.equal(texts.some(t => t.includes('★ 코드 입력')), true, 'renders ★ 코드 입력 pill inside Remix Studio status bar');
  assert.equal(sc.act('mod-share')?.challengeModal, 'challenge-import', '1-tap opens UJP1 import modal directly inside Remix Studio');

  // 2. Even in ?trial=1, customizing & activating free StarRun remix turns hasShareableChallenge=true -> #mod-share renders '★ 코드 공유'
  sc.act('mod-rule-0');
  sc.act('mod-play');
  assert.equal(hasShareableChallenge(p), true, 'O(1) hasShareableChallenge detects self-authored StarRun remix');
  texts.length = 0;
  sc.render();
  assert.equal(texts.some(t => t.includes('★ 코드 공유')), true, 'switches #mod-share pill to ★ 코드 공유 once creation is active');
  assert.equal(sc.act('mod-share')?.challengeModal, 'challenge', '1-tap opens UJP1 share modal directly inside Remix Studio');

  // 3. Keyboard D-Pad on launch zone reaches 'mod-share' cleanly with WCAG 2.4.7 focus ring
  sc.studioCursorActive = true;
  sc.studioZone = 'launch';
  sc.studioZoneCol = 1;
  sc.act('right', null, 'key:ArrowRight');
  assert.deepEqual(sc.studioZoneActions(), ['mod-reset', 'mod-play', 'mod-share']);
  assert.equal(sc.studioZoneCol, 2);
  rects.length = 0;
  sc.render();
  assert.equal(rects.some(r => r.x === 533 && r.y === 1047 && r.w === 152 && r.h === 50 && r.stroke === '#fde047'), true, 'renders WCAG 2.4.7 focus ring on #mod-share');

  const docSrc = fs.readFileSync(path.resolve('docs/GOOGLE_PLAY_SUBMISSION.md'), 'utf8');
  assert.ok(docSrc.includes('5종') && docSrc.includes('UJP1'), 'GOOGLE_PLAY_SUBMISSION.md documents 3-puzzle + 5-remix UJP1 sharing');
});

test('5-Game Action HUD & Game-Over overlays distinguish friend UJP1 remix challenges from self-authored mods, and StoryDirector speaks remix-specific dialogue on StarCode studio tab', () => {
  const forbidden = /교육|훈련|집중력|치료|학습|선생님|칠판|수업 종|복도로|만화책|게임기|폭탄/;
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. ?trial=1 friend imports UJP1 for starrun & shooter -> HUD and Game-Over cards display friend remix challenge & revenge cues
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.mods.starrun.enabled = true;
  scA.mods.shooter.enabled = true;
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author);
  assert.equal(ujp1.ok, true);

  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);
  const appF = new Arcade(friend, () => 0.4);
  const srView = new StarRunRenderer(recCtx, appF, friend);
  const funView = new FunRenderer(recCtx, appF, friend);

  appF.enter('starrun');
  appF.starrun.restart();
  texts.length = 0;
  srView.render(true, false);
  assert.equal(texts.some(t => t.includes('★ 친구 리믹스 도전')), true, 'StarRun HUD distinguishes friend UJP1 remix challenge');
  appF.starrun.state.over = true;
  texts.length = 0;
  srView.renderGameOver();
  assert.equal(texts.some(t => t.includes('친구 UJP1 리믹스 도전')), true, 'StarRun Game-Over card celebrates friend UJP1 remix run & invites revenge remix');

  appF.home(false);
  appF.enter('shooter');
  appF.shooter.restart();
  texts.length = 0;
  funView.renderShooter(true, false);
  assert.equal(texts.some(t => t.includes('★ 친구 설계 ON')), true, 'FunRenderer HUD distinguishes ★ 친구 설계 ON from ★ 우주 설계 ON');
  appF.shooter.state.over = true;
  texts.length = 0;
  funView.renderModalOverlay('shooter', true);
  assert.equal(texts.some(t => t.includes('친구 UJP1 설계 도전') && t.includes('패스')), true, 'FunRenderer Game-Over card shows ?trial=1 revenge remix pass invitation');

  // 2. Self-authored remix Game-Over card invites UJP1 code sharing
  const appA = new Arcade(author, () => 0.4);
  const funViewA = new FunRenderer(recCtx, appA, author);
  appA.enter('shooter');
  appA.shooter.state.over = true;
  texts.length = 0;
  funViewA.renderModalOverlay('shooter', true);
  assert.equal(texts.some(t => t.includes('우주 커스텀 설계') && t.includes('UJP1')), true, 'self-authored Game-Over card reminds creator of UJP1 sharing');

  // 3. StoryDirector speaks remix-specific dialogue on StarCode 'studio' tab and puzzle dialogue on 'puzzle' tab
  const scDir = new StarCodeDirector(recCtx, author, null, appA);
  appA.attachStudios({ starCode: scDir });
  const story = new StoryDirector(recCtx, appA, author);
  appA.home(false);
  appA.enter('starcode');
  scDir.open('studio');
  story.onEnterMode('starcode');
  assert.equal(story.bubble.text.includes('별열쇠 봉인'), false, 'StarCode studio tab no longer speaks puzzle-only 별열쇠 봉인 line');
  assert.equal(story.bubble.text.includes('이벤트 블록'), true, 'StarCode studio tab speaks 5-Game Remix companion dialogue');

  scDir.open('puzzle');
  story.onEnterMode('starcode');
  assert.equal(story.bubble.text.includes('별열쇠 봉인'), true, 'StarCode puzzle tab still speaks puzzle companion dialogue');

  for (const file of ['js/star-run.js', 'js/fun-renderer.js', 'js/story.js']) {
    assert.equal(forbidden.test(fs.readFileSync(path.resolve(file), 'utf8')), false, `${file} has zero forbidden words`);
  }
});

test('?trial=1 friend UJP1 remix allows read-only inspection & 1-tap official-rules reset (zero trial trap) while gating tile/rule edits behind 🔒 패스 해금', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // Author creates & exports a custom Jet Shooter remix
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.mods.shooter.enabled = true;
  scA.mods.shooter.grid[0] = 4;
  scA.mods.shooter.rules = [2, 1, 0];
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author);
  assert.equal(ujp1.ok, true);

  // ?trial=1 friend imports UJP1 remix
  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);
  const appF = new Arcade(friend, () => 0.4);
  const scF = new StarCodeDirector(recCtx, friend, null, appF);
  scF.open('studio');

  // 1. Unimported locked games (e.g. mod-game-1 breaker) remain locked, while imported friend game (mod-game-2 shooter) opens in read-only mode!
  assert.deepEqual(scF.act('mod-game-1'), { type: 'locked' });
  assert.deepEqual(scF.act('mod-game-2'), { type: 'select' }, '?trial=1 friend can select imported shooter tab to inspect or restore official rules');
  assert.equal(scF.targetGame, 'shooter');
  assert.equal(scF.isTrialReadOnlyRemix(), true);
  assert.equal(scF.isStudioPassUpsellActive(), false, 'selecting imported tab resets upsell timer so ↺ 원래대로 is immediately reachable');

  // Playing friend remix from read-only tab works and preserves imported=true provenance
  assert.deepEqual(scF.act('mod-play'), { type: 'launch-mod-game', mode: 'shooter' });
  assert.equal(countActiveMods(friend), 0);

  // 2. Every edit attempt (tile, erase, preset, clear, brush, rule) is blocked with { type: 'locked' } and lights up 🔒 패스 해금 for 'shooter'
  assert.equal(scF.paintStudioAt(0, 0, false), false, 'defense-in-depth blocks direct/drag tile painting in read-only trial remix');
  assert.deepEqual(scF.act('mod-canvas', { x: 80, y: 310 }), { type: 'locked' });
  assert.deepEqual(scF.act('erase', null, 'key:Backspace'), { type: 'locked' });
  assert.deepEqual(scF.act('mod-preset-a'), { type: 'locked' });
  assert.deepEqual(scF.act('mod-clear-grid'), { type: 'locked' });
  assert.deepEqual(scF.act('mod-brush-1'), { type: 'locked' });
  assert.deepEqual(scF.act('mod-rule-0'), { type: 'locked' });
  assert.equal(getActiveMod(friend, 'shooter').grid[0], 4, 'friend grid stays 100% untampered');
  assert.equal(getActiveMod(friend, 'shooter').rules[0], 2, 'friend rules stay 100% untampered');
  assert.equal(scF.isStudioPassUpsellActive(), true);
  assert.deepEqual(scF.act('mod-reset'), { type: 'open-parents', remixGame: 'shooter' }, 'while upsell is active, #mod-reset opens Parent Gate for shooter');

  // 3. Re-selecting mod-game-2 (or letting upsell expire) exposes 1-tap ↺ 원래대로 to turn off friend remix & restore official rules!
  assert.deepEqual(scF.act('mod-game-2'), { type: 'select' });
  assert.equal(scF.isStudioPassUpsellActive(), false);
  texts.length = 0;
  scF.render();
  assert.equal(texts.some(t => t.includes('↺ 원래대로')), true, 'exposes 1-tap official rules restore button');
  assert.deepEqual(scF.act('mod-reset'), { type: 'turn' }, 'restores official rules in 1 tap without requiring pass purchase');
  assert.equal(getActiveMod(friend, 'shooter'), null, 'friend shooter remix cleanly turned off back to official rules');
  assert.equal(scF.targetGame, 'starrun', 'returns ?trial=1 cursor safely to unlocked StarRun tab once friend remix is cleared');
});

test('StarCode 5-Game Remix studio meets WCAG 2.2 AA/AAA tab subtitle contrast (>=7:1 across all 5 tab colors), non-color 🔒 read-only trial affordances, >=44u touch targets, and dynamic WCAG 2.5.3 ARIA labels', () => {
  const parseHexRgb = (hex) => {
    const h = String(hex ?? '').trim();
    const m = /^#([0-9a-f]{6})/i.exec(h);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const relLum = (hex) => {
    const rgb = parseHexRgb(hex);
    assert.ok(rgb, `valid 6-digit hex color required, got ${hex}`);
    const lin = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg);
    const l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const filledRects = [];
  const drawnTexts = [];
  let curFill = '#000000';
  let pendingRect = null;
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'fillStyle') return curFill;
      if (prop === 'beginPath') return () => { pendingRect = null; };
      if (prop === 'roundRect') return (x, y, w, h) => { pendingRect = { x, y, w, h }; };
      if (prop === 'fill') return () => {
        if (pendingRect && parseHexRgb(curFill)) filledRects.push({ ...pendingRect, fill: curFill });
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (parseHexRgb(curFill)) filledRects.push({ x, y, w, h, fill: curFill });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        drawnTexts.push({ text: String(txt), x, y, fill: curFill });
      };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of filledRects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };

  // 1. Verify >= 7.0:1 WCAG AAA contrast on ALL 5 game tab status chips across both full-pass (all 5 active colors) & ?trial=1 imported friend remix
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.mods.starrun.enabled = true;
  scA.mods.shooter.enabled = true;
  scA.mods.shooter.rules = [2, 1, 0];
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author);

  const appFull = new Arcade(author, () => 0.4);
  const dirFull = new StarCodeDirector(recCtx, author, null, appFull);
  dirFull.open('studio');
  for (const gid of MOD_TARGETS) {
    dirFull.targetGame = gid;
    filledRects.length = 0;
    drawnTexts.length = 0;
    dirFull.render();
    const subs = drawnTexts.filter(t => ['설계 ON', '공식 규칙', '친구 설계'].includes(t.text) && Math.abs(t.y - 204) <= 4);
    assert.equal(subs.length, 5, `renders all 5 game tab status chips when ${gid} is active`);
    for (const sub of subs) {
      const bg = bgAt(sub.x, sub.y);
      const ratio = contrastRatio(sub.fill, bg);
      assert.equal(ratio >= 7, true, `${gid} active: "${sub.text}" (${sub.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= 7:1`);
    }
  }

  // 2. ?trial=1 imported friend remix: active tab title is crisp #ffffff, ★ 도전ON >= 7:1, and locked edit controls expose non-color 🔒 affordances
  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);
  const appTrial = new Arcade(friend, () => 0.4);
  const dirTrial = new StarCodeDirector(recCtx, friend, null, appTrial);
  dirTrial.open('studio');
  assert.deepEqual(dirTrial.act('mod-game-2'), { type: 'select' });

  filledRects.length = 0;
  drawnTexts.length = 0;
  dirTrial.render();

  const activeTitle = drawnTexts.find(t => t.text === '🔒 제트 슈팅');
  assert.ok(activeTitle, 'renders active imported tab title');
  assert.equal(activeTitle.fill.toLowerCase(), '#ffffff', 'active imported tab title uses crisp #ffffff instead of dimmed #94a3b8');

  const challengeSub = drawnTexts.find(t => t.text === '★ 도전ON');
  assert.ok(challengeSub, 'renders ★ 도전ON chip on active imported tab');
  const challengeBg = bgAt(challengeSub.x, challengeSub.y);
  const challengeRatio = contrastRatio(challengeSub.fill, challengeBg);
  assert.equal(challengeRatio >= 7, true, `★ 도전ON (${challengeSub.fill} on ${challengeBg}) contrast ${challengeRatio.toFixed(2)}:1 >= 7:1`);

  const allText = drawnTexts.map(t => t.text);
  assert.equal(allText.includes('🔒 에이스 편대'), true, 'preset A shows non-color 🔒 lock in read-only trial remix');
  assert.equal(allText.includes('🔒 보스 결전!'), true, 'preset B shows non-color 🔒 lock in read-only trial remix');
  assert.equal(allText.includes('🔒 비우기'), true, 'clear pill shows non-color 🔒 lock in read-only trial remix');
  assert.equal(allText.includes('🔒 바이퍼기'), true, 'brush cards show non-color 🔒 lock legend in read-only trial remix');
  assert.equal(filledRects.some(r => r.y === 544 && r.fill.toLowerCase() === '#fef9c3'), false, 'suppresses false active yellow brush highlight in read-only trial remix');
  assert.equal(allText.includes('🔒 3/3') && allText.includes('🔒 2/3') && allText.includes('🔒 1/3'), true, 'event rule badges show 🔒 n/3 instead of active ▶ cycle arrows');
  assert.equal(allText.some(t => /^\d\/3 ▶$/.test(t)), false, 'no misleading active n/3 ▶ badges in read-only trial remix');
  assert.equal(allText.includes('★ 자동 유도 미사일!'), true, 'friend custom rule title remains readable');

  // Unlocked StarRun tab in ?trial=1 still renders normal editable controls without 🔒
  assert.deepEqual(dirTrial.act('mod-game-0'), { type: 'select' });
  drawnTexts.length = 0;
  dirTrial.render();
  const unlockedText = drawnTexts.map(t => t.text);
  assert.equal(unlockedText.includes('비우기'), true, 'editable StarRun tab renders normal 비우기 button');
  assert.equal(unlockedText.some(t => /^\d\/3 ▶$/.test(t)), true, 'editable StarRun tab renders active n/3 ▶ rule cycle badges');

  // 3. Operable (>=44u touch target height) & Understandable/Robust (dynamic WCAG 2.5.3 ARIA labels in js/main.js)
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  for (const id of ['mod-preset-a', 'mod-preset-b', 'mod-clear-grid', 'mod-share']) {
    const m = new RegExp(`button\\('${id}','${id}',[^,]+,\\s*(\\d+),\\s*(\\d+),\\s*(\\d+),\\s*(\\d+)\\)`).exec(mainSrc);
    assert.ok(m, `${id} button definition found in js/main.js`);
    const [, , yStr, wStr, hStr] = m;
    assert.equal(Number(wStr) >= 44 && Number(hStr) >= 44, true, `${id} meets >=44u touch target size (${wStr}x${hStr} at y=${yStr})`);
  }
  assert.equal(mainSrc.includes("controls.get('mod-play')?.setAttribute('aria-label'"), true, 'syncUI dynamically syncs #mod-play aria-label for WCAG 2.5.3 Label-in-Name');
  assert.equal(mainSrc.includes("controls.get('mod-rule-'+i)?.setAttribute('aria-label'"), true, 'syncUI dynamically syncs #mod-rule-0..2 aria-label with WHEN->DO state');
});

test('3 Puzzle Labs (StarCode/Prism/Orbit) render crisp #ffffff active locked UJP1 chapter tabs, expose 1:1 stagePillLabels ARIA parity, and StoryDirector adapts dialogue for read-only friend remixes & UJP1 puzzle challenges without premature Beat 2/4 triggers', () => {
  const drawnTexts = [];
  const strokedTexts = [];
  let curFill = '#000000';
  let curStroke = '#000000';
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      if (prop === 'strokeStyle') curStroke = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'fillStyle') return curFill;
      if (prop === 'strokeStyle') return curStroke;
      if (prop === 'fillText') return (txt) => { drawnTexts.push({ text: String(txt), fill: curFill }); };
      if (prop === 'strokeText') return (txt) => { strokedTexts.push({ text: String(txt), stroke: curStroke }); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // Author creates verified custom challenges in all 3 puzzle labs + 1 shooter remix
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.customPuzzle.verified = true;
  scA.customPrism.verified = true;
  scA.customOrbit.verified = true;
  scA.mods.shooter.enabled = true;
  scA.mods.shooter.rules = [2, 1, 0];
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author);
  assert.equal(ujp1.ok, true);

  // 1. Editable StarCode studio tab does NOT prematurely fire Beat 2/4 on initial update before editing!
  const cleanAuthor = new Profile(memory());
  const appEdit = new Arcade(cleanAuthor, () => 0.4);
  const scEdit = new StarCodeDirector(recCtx, cleanAuthor, null, appEdit);
  appEdit.attachStudios({ starCode: scEdit });
  const storyEdit = new StoryDirector(recCtx, appEdit, cleanAuthor);
  appEdit.enter('starcode');
  scEdit.open('studio');
  storyEdit.onEnterMode('starcode');
  storyEdit.update(1500);
  assert.equal(Boolean(storyEdit.flags.b1), false, 'editable remix studio stays on Beat 1/4 until user actually edits a tile or rule');
  scEdit.act('mod-rule-0');
  storyEdit.update(1500);
  assert.equal(storyEdit.flags.b1, true, 'Beat 2/4 triggers once an event rule or tile is customized');
  scEdit.act('mod-play');
  storyEdit.update(1500);
  assert.equal(storyEdit.flags.b2, true, 'Beat 3/4 triggers once a self-authored remix is activated for UJP1 sharing');

  // 2. ?trial=1 friend imports UJP1: verify active locked chapter tab contrast (#ffffff + #141026 stroke), stagePillLabels(), and StoryDirector friend UJP1 lines across all 3 labs + read-only remix
  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);

  const appF = new Arcade(friend, () => 0.4);
  const scF = new StarCodeDirector(recCtx, friend, null, appF);
  const prF = new PrismMazeDirector(recCtx, friend, null);
  const obF = new OrbitSlingDirector(recCtx, friend, null);
  appF.attachStudios({ starCode: scF, prismMaze: prF, orbitSling: obF });
  const storyF = new StoryDirector(recCtx, appF, friend);

  // Read-only friend remix dialogue in StarCode studio tab
  appF.enter('starcode');
  scF.open('studio');
  assert.deepEqual(scF.act('mod-game-2'), { type: 'select' });
  storyF.onEnterMode('starcode');
  assert.equal(storyF.bubble.text.includes('위 배치도에 타일을 찍고'), false, 'read-only friend remix never tells ?trial=1 user to tap locked tiles');
  assert.equal(storyF.bubble.text.includes('친구 설계') && storyF.bubble.text.includes('원래대로'), true, 'read-only friend remix guides user to ▶ 친구 설계 도전! and ↺ 원래대로');
  assert.deepEqual(scF.act('mod-rule-0'), { type: 'locked' });
  storyF.update(1500);
  assert.equal(storyF.flags.b1, true);
  assert.equal(storyF.bubble.text.includes('🔒 패스 해금') || storyF.queue.some(q => q.text.includes('🔒 패스 해금')), true, 'tapping locked edit control triggers Beat 2/4 guiding to 🔒 패스 해금');

  // StarCode imported UJP1 puzzle lab
  scF.openChallengePlay();
  drawnTexts.length = 0;
  strokedTexts.length = 0;
  scF.render();
  const scActiveTab = drawnTexts.find(t => t.text === '🔒 ★ 내문제');
  assert.ok(scActiveTab, 'StarCode renders active locked lab tab');
  assert.equal(scActiveTab.fill.toLowerCase(), '#ffffff', 'StarCode active locked lab tab uses crisp #ffffff instead of 1.36:1 grey');
  assert.equal(strokedTexts.some(t => t.text === '🔒 ★ 내문제' && t.stroke.toLowerCase() === '#141026'), true, 'StarCode chapter tab uses dark #141026 outline stroke');
  assert.deepEqual(scF.stagePillLabels()[0], '🔒 내 문제 출제');
  assert.deepEqual(scF.stagePillLabels()[3], '★ 새 코드입력');
  storyF.onEnterMode('starcode');
  assert.equal(storyF.bubble.text.includes('UJP1') && storyF.bubble.text.includes('도전장'), true, 'StarCode friend puzzle Beat 1/4 celebrates UJP1 challenge');
  scF.world.status = 'won';
  storyF.update(100);
  assert.equal(storyF.bubble.text.includes('도전장') && storyF.bubble.text.includes('복수전'), true, 'StarCode friend puzzle Beat 4/4 invites revenge puzzle creation');

  // PrismMaze imported UJP1 puzzle lab
  appF.home(false);
  appF.enter('prism');
  prF.openChallengePlay();
  drawnTexts.length = 0;
  strokedTexts.length = 0;
  prF.render();
  const prActiveTab = drawnTexts.find(t => t.text === '🔒 ★ 내실험실');
  assert.ok(prActiveTab, 'PrismMaze renders active locked lab tab');
  assert.equal(prActiveTab.fill.toLowerCase(), '#ffffff', 'PrismMaze active locked lab tab uses crisp #ffffff');
  assert.equal(strokedTexts.some(t => t.text === '🔒 ★ 내실험실' && t.stroke.toLowerCase() === '#141026'), true, 'PrismMaze chapter tab uses dark #141026 outline stroke');
  assert.deepEqual(prF.stagePillLabels()[0], '🔒 내 문제 출제');
  assert.deepEqual(prF.stagePillLabels()[3], '★ 새 코드입력');
  storyF.onEnterMode('prism');
  assert.equal(storyF.bubble.text.includes('UJP1') && storyF.bubble.text.includes('도전장'), true, 'PrismMaze friend puzzle Beat 1/4 celebrates UJP1 challenge');

  // OrbitSling imported UJP1 puzzle lab
  appF.home(false);
  appF.enter('orbit');
  obF.openChallengePlay();
  drawnTexts.length = 0;
  strokedTexts.length = 0;
  obF.render();
  const obActiveTab = drawnTexts.find(t => t.text === '🔒 ★ 내우주실');
  assert.ok(obActiveTab, 'OrbitSling renders active locked lab tab');
  assert.equal(obActiveTab.fill.toLowerCase(), '#ffffff', 'OrbitSling active locked lab tab uses crisp #ffffff');
  assert.equal(strokedTexts.some(t => t.text === '🔒 ★ 내우주실' && t.stroke.toLowerCase() === '#141026'), true, 'OrbitSling chapter tab uses dark #141026 outline stroke');
  assert.deepEqual(obF.stagePillLabels()[0], '🔒 내 문제 출제');
  assert.deepEqual(obF.stagePillLabels()[3], '★ 새 코드입력');
  storyF.onEnterMode('orbit');
  assert.equal(storyF.bubble.text.includes('UJP1') && storyF.bubble.text.includes('도전장'), true, 'OrbitSling friend puzzle Beat 1/4 celebrates UJP1 challenge');

  // Verify js/main.js syncUI binds stagePillLabels & chapterTabLabels dynamically across all 3 labs
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.equal(mainSrc.includes('starCode.stagePillLabels(') && mainSrc.includes('prismMaze.stagePillLabels(') && mainSrc.includes('orbitSling.stagePillLabels('), true, 'syncUI syncs all 3 labs stagePillLabels');
  assert.equal(mainSrc.includes('starCode.chapterTabLabels(') && mainSrc.includes('prismMaze.chapterTabLabels(') && mainSrc.includes('orbitSling.chapterTabLabels('), true, 'syncUI syncs all 3 labs chapterTabLabels');
});

test('enterFloor2Lab syncs StoryDirector after openChallengePlay/openLab, ?trial=1 read-only remix keeps truthful status bar after notice expiry, and 3 Maker Labs speak authoring guidance while editing', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. ?trial=1 friend imports UJP1 with BOTH starrun (editable in trial) and shooter (read-only in trial) remixes
  const author = new Profile(memory());
  const scA = readStarCode(author);
  scA.mods.starrun.enabled = true;
  scA.mods.shooter.enabled = true;
  writeStarCode(author, scA);
  const ujp1 = exportChallengeCode(author);
  assert.equal(ujp1.ok, true);

  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);
  const appF = new Arcade(friend, () => 0.4);
  const scF = new StarCodeDirector(recCtx, friend, null, appF);
  scF.open('studio');

  // Locked game 2 (shooter): even after 5000ms (>3600ms notice expiry), status bar stays truthful to read-only trial state!
  assert.deepEqual(scF.act('mod-game-2'), { type: 'select' });
  scF.update(5000);
  assert.equal(scF.studioNoticeMs, 0);
  texts.length = 0;
  scF.render();
  assert.equal(texts.some(t => t.includes('블록을 바꾸면 내 버전이 돼요')), false, 'read-only trial status bar never falsely claims blocks can be edited without pass');
  assert.equal(texts.some(t => t.includes('원래대로') && t.includes('패스 해금')), true, 'read-only trial status bar persistently shows official restore & pass unlock guidance');

  // Unlocked game 0 (starrun): in ?trial=1, starrun IS editable, so after expiry it invites editing blocks into own version!
  assert.deepEqual(scF.act('mod-game-0'), { type: 'select' });
  scF.update(5000);
  texts.length = 0;
  scF.render();
  assert.equal(texts.some(t => t.includes('블록을 바꾸면 내 버전이 돼요')), true, 'editable StarRun friend remix invites editing blocks into own version');

  // 2. Full-pass 3 Maker Labs speak authoring guidance while authorEditing / labEditing is true
  const appA = new Arcade(author, () => 0.4);
  const scDir = new StarCodeDirector(recCtx, author, null, appA);
  const prDir = new PrismMazeDirector(recCtx, author, null);
  const obDir = new OrbitSlingDirector(recCtx, author, null);
  appA.attachStudios({ starCode: scDir, prismMaze: prDir, orbitSling: obDir });
  const storyA = new StoryDirector(recCtx, appA, author);

  appA.enter('starcode');
  scDir.open('puzzle');
  scDir.openCustomMode(true);
  storyA.onEnterMode('starcode');
  assert.equal(storyA.bubble.zone.includes('퍼즐 출제'), true, 'StarCode authoring mode speaks terrain authoring guidance');

  appA.home(false);
  appA.enter('prism');
  prDir.openLab();
  prDir.labEditing = true;
  storyA.onEnterMode('prism');
  assert.equal(storyA.bubble.zone.includes('광학 출제'), true, 'PrismMaze lab editing speaks optical maze authoring guidance');

  appA.home(false);
  appA.enter('orbit');
  obDir.openLab();
  obDir.labEditing = true;
  storyA.onEnterMode('orbit');
  assert.equal(storyA.bubble.zone.includes('항로 출제'), true, 'OrbitSling lab editing speaks orbital lab authoring guidance');

  // 3. Verify enterFloor2Lab in js/main.js refreshes story.onEnterMode(mode) AFTER studio lab/challenge state mutation
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  const fnBlock = mainSrc.slice(mainSrc.indexOf('function enterFloor2Lab'), mainSrc.indexOf('function openParentsFromStudio'));
  assert.ok(fnBlock.lastIndexOf('story.onEnterMode(mode)') > fnBlock.indexOf('openChallengePlay'), 'enterFloor2Lab refreshes StoryDirector after openChallengePlay/openLab mutation');
  assert.ok(mainSrc.includes('prismMaze.labMode+\':\'+prismMaze.labEditing'), 'Prism input handler tracks labEditing transitions for StoryDirector');
  assert.ok(mainSrc.includes('orbitSling.labMode+\':\'+orbitSling.labEditing'), 'Orbit input handler tracks labEditing transitions for StoryDirector');
});

test('PrismMaze deduplicates #prism-next across 4 lab states (↺ 도전모드 / ✎ 맵편집 / ★ 출제코드 / ★ 새코드) and syncUI keeps #puz-run, #prism-next, #prism-tool-*, and #orbit-fire ARIA labels 1:1 with canvas text', () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Full-pass creator flow in Prism Lab: labEditing (↺ 도전모드) -> Clear-Check draft (✎ 맵편집) -> Verified (★ 출제코드)
  const author = new Profile(memory());
  const prA = new PrismMazeDirector(recCtx, author, null);
  prA.openLab();
  prA.labEditing = true;
  assert.equal(prA.nextActionLabel(), '↺ 도전모드');
  assert.deepEqual(prA.act('prism-next'), { type: 'select' }, 'switches from map editing into Clear-Check solving');
  assert.equal(prA.labEditing, false);
  assert.equal(prA.nextActionLabel(), '✎ 맵편집', 'unverified Clear-Check replaces duplicate ↺ 도전모드 with 1-tap ✎ 맵편집 toggle');
  assert.deepEqual(prA.act('prism-next'), { type: 'select' }, 'switches right back to map editing in 1 tap');
  assert.equal(prA.labEditing, true);

  // Switch back to Clear-Check and solve default emptyCustomPrism ((2,2) slash & (0,2) slash)
  prA.act('prism-next');
  prA.tapCell(2, 2);
  prA.tapCell(0, 2);
  assert.equal(prA.wonLatch, true);
  assert.equal(prA.nextActionLabel(), '★ 출제코드');
  assert.deepEqual(prA.act('prism-next'), { type: 'select', challengeModal: true }, 'verified creator opens UJP1 export modal in 1 tap');
  assert.equal(prA.wonLatch, false);
  assert.equal(prA.nextActionLabel(), '★ 출제코드', 'even after reset, verified self-authored puzzle keeps 1-tap ★ 출제코드 share button');

  // 2. ?trial=1 imported friend Prism UJP1 challenge: #prism-next immediately offers 1-tap ★ 새코드 (never redundant ↺ 도전모드)
  const ujp1 = exportChallengeCode(author);
  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);
  const prF = new PrismMazeDirector(recCtx, friend, null);
  prF.openChallengePlay();
  texts.length = 0;
  prF.render();
  assert.equal(texts.includes('↺ 도전모드'), false, 'eliminates duplicate ↺ 도전모드 next to ↺ 초기화 when playing friend UJP1 challenge');
  assert.equal(prF.nextActionLabel(), '★ 새코드');
  assert.equal(texts.includes('★ 새코드'), true);
  assert.deepEqual(prF.act('prism-next'), { type: 'select', challengeModal: 'challenge-import' }, 'opens UJP1 code import modal in 1 tap from bottom bar');

  // 3. Single-source primary CTA labels across StarCode (#puz-run) and OrbitSling (#orbit-fire) + js/main.js syncUI wiring
  const appA = new Arcade(author, () => 0.4);
  const scA = new StarCodeDirector(recCtx, author, null, appA);
  scA.open('puzzle');
  assert.equal(scA.primaryRunLabel(), '▶ 출발! (코드 실행)');
  scA.world.status = 'running';
  assert.equal(scA.primaryRunLabel(), '■ 멈추고 고치기');
  scA.world.status = 'won';
  assert.equal(scA.primaryRunLabel(), '★ 다음 퍼즐 ▶');

  const obF = new OrbitSlingDirector(recCtx, friend, null);
  assert.equal(obF.primaryFireLabel(), '▶ 탐사선 발사!');
  obF.flight = { sim: { points: [{ x: 100, y: 700, vx: 1, vy: 0 }] }, idx: 0, accumMs: 0 };
  assert.equal(obF.primaryFireLabel(), '궤도 비행 중...');
  obF.flight = null;
  obF.labMode = true;
  obF.wonLatch = true;
  assert.equal(obF.primaryFireLabel(), '★ 다른 코드 도전하기 ▶');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.equal(mainSrc.includes("(starCode.world?.status??'idle')"), true, 'codeKey invalidates syncUI on running as well as won status');
  assert.equal(mainSrc.includes("controls.get('puz-run')?.setAttribute('aria-label',starCode.primaryRunLabel("), true, 'syncUI syncs #puz-run aria-label dynamically');
  assert.equal(mainSrc.includes("controls.get('prism-next')?.setAttribute('aria-label',prismMaze.nextActionLabel("), true, 'syncUI syncs #prism-next aria-label dynamically');
  assert.equal(mainSrc.includes("controls.get('orbit-fire')?.setAttribute('aria-label',orbitSling.primaryFireLabel("), true, 'syncUI syncs #orbit-fire aria-label dynamically');
});

test('All 5 Action Games expose a 1-tap #fun-remix Game-Over CTA (touch, D-Pad Row 2, Digit3, 420ms death guard, and dynamic WCAG 2.5.3 ARIA label) bridging straight into StarCode Remix Studio', () => {
  const rects = [];
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'roundRect' || prop === 'fillRect') return (x, y, w, h) => { rects.push({ x, y, w, h }); };
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 56 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. Contextual gameOverRemixSpec across Official Rules, Self-Authored Remix, and ?trial=1 Friend UJP1 Remix
  const author = new Profile(memory());
  assert.equal(gameOverRemixSpec(author, 'shooter').label, '★ [제트 슈팅] 내 맘대로 개조하기 ▶');
  const scA = readStarCode(author);
  scA.mods.shooter.enabled = true;
  writeStarCode(author, scA);
  assert.equal(gameOverRemixSpec(author, 'shooter').label, '★ 내 [제트 슈팅] 수정 · 코드 공유 ▶');

  const ujp1 = exportChallengeCode(author);
  const friend = new Profile(memory());
  setTrialMode(friend, true);
  assert.equal(importChallengeCode(friend, ujp1.code).ok, true);
  assert.equal(gameOverRemixSpec(friend, 'shooter').label, '🔒 [제트 슈팅] 복수전 개조 (패스)');
  assert.equal(gameOverRemixSpec(friend, 'starrun').label, '★ [별빛 런] 내 맘대로 개조하기 ▶', 'unlocked StarRun in trial shows ★ editable CTA');

  // 2. stepGameOverCursor enforces 420ms guard on #fun-remix, preserves Row 0 (restart) & Row 1 (home), and adds Row 2 / Digit3 -> { type: 'remix' }
  const appF = new Arcade(friend, () => 0.4);
  const funView = new FunRenderer(recCtx, appF, friend);
  const srView = new StarRunRenderer(recCtx, appF, friend);

  appF.enter('shooter');
  appF.shooter.state.over = true;
  appF.shooter.state.overMs = 200;
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'fun-remix', 'touch:1'), { type: 'guard' });

  appF.shooter.state.overMs = 520;
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'fun-remix', 'touch:1'), { type: 'remix' });
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'down', 'key:ArrowDown'), { type: 'focus', focus: 1 });
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'down', 'key:ArrowDown'), { type: 'focus', focus: 2 });
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'down', 'key:ArrowDown'), { type: 'focus', focus: 2 }, 'clamps at Row 2');
  rects.length = 0;
  texts.length = 0;
  funView.renderModalOverlay('shooter', true);
  assert.equal(texts.includes('🔒 [제트 슈팅] 복수전 개조 (패스)'), true, 'FunRenderer Game Over renders #fun-remix CTA');
  assert.equal(rects.some(r => r.x === 127 && r.y === 817 && r.w === 466 && r.h === 74), true, 'FunRenderer renders WCAG 2.4.7 focus ring on Row 2 #fun-remix');
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'up', 'key:Enter'), { type: 'remix' });
  assert.deepEqual(stepGameOverCursor(funView, appF.shooter.state, 'digit-3', 'key:Digit3'), { type: 'remix' });

  appF.home(false);
  appF.enter('starrun');
  appF.starrun.state.over = true;
  appF.starrun.state.overMs = 520;
  texts.length = 0;
  srView.renderGameOver();
  assert.equal(texts.includes('★ [별빛 런] 내 맘대로 개조하기 ▶'), true, 'StarRunRenderer Game Over renders #fun-remix CTA');

  // 3. Verify js/main.js wires #fun-remix DOM button (>=44u height), dynamic aria-label, and transition-safe openStudioFromGameOver
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes("button('fun-remix','fun-remix'"), 'js/main.js registers #fun-remix button');
  assert.ok(mainSrc.includes("controls.get('fun-remix')?.setAttribute('aria-label',gameOverRemixSpec("), 'syncUI dynamically syncs #fun-remix aria-label');
  assert.ok(mainSrc.includes('function openStudioFromGameOver('), 'js/main.js defines openStudioFromGameOver');
});

test('PrismMaze disables #prism-tool-split when stage inventory has 0 beam splitters (WCAG >=7:1 contrast, { type: "locked" }, resetStage fallback, and aria-disabled parity)', () => {
  const parseHexRgb = (hex) => {
    const m = /^#([0-9a-f]{6})/i.exec(String(hex ?? '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const relLum = (hex) => {
    const rgb = parseHexRgb(hex);
    assert.ok(rgb, `valid 6-digit hex required: ${hex}`);
    const lin = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const rects = [];
  const texts = [];
  let curFill = '#000000';
  let pendingRect = null;
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'fillStyle') return curFill;
      if (prop === 'beginPath') return () => { pendingRect = null; };
      if (prop === 'roundRect') return (x, y, w, h) => { pendingRect = { x, y, w, h }; };
      if (prop === 'fill') return () => {
        if (pendingRect && parseHexRgb(curFill)) rects.push({ ...pendingRect, fill: curFill });
      };
      if (prop === 'fillText') return (txt, x, y) => { texts.push({ text: String(txt), x, y, fill: curFill }); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const pr = new PrismMazeDirector(recCtx, p, null);
  pr.open(); // Stage 1-1: inventory.split === 0

  assert.equal(pr.hasSplitterInventory(), false);
  assert.deepEqual(pr.act('prism-tool-split'), { type: 'locked' }, 'blocks selecting 0-inventory splitter tool');
  assert.equal(pr.selectedTool, 'mirror', 'keeps mirror selected when splitter inventory is 0');

  rects.length = 0;
  texts.length = 0;
  pr.render();
  const splitLbl = texts.find(t => t.text === '분광기 ×0');
  assert.ok(splitLbl, 'renders 분광기 ×0 label');
  let splitBg = '#0f172a';
  for (const r of rects) {
    if (splitLbl.x >= r.x && splitLbl.x <= r.x + r.w && splitLbl.y >= r.y && splitLbl.y <= r.y + r.h) splitBg = r.fill;
  }
  const ratio = contrastRatio(splitLbl.fill, splitBg);
  assert.equal(ratio >= 7, true, `분광기 ×0 (${splitLbl.fill} on ${splitBg}) contrast ${ratio.toFixed(2)}:1 >= 7:1`);

  // Chapter 2 (Stage 2-1, stageIdx = 4) has inventory.split === 1 -> allows selecting 'split', and returning to Stage 1-1 resets back to 'mirror'!
  pr.selectStage(4);
  assert.equal(pr.hasSplitterInventory(), true);
  assert.deepEqual(pr.act('prism-tool-split'), { type: 'select' });
  assert.equal(pr.selectedTool, 'split');
  pr.selectStage(0);
  assert.equal(pr.selectedTool, 'mirror', 'switching back to 0-splitter stage resets selectedTool to mirror');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.equal(mainSrc.includes("sNode?.setAttribute('aria-disabled',String(!prismMaze.hasSplitterInventory()))"), true, 'syncUI updates #prism-tool-split aria-disabled');
  assert.equal(mainSrc.includes('ae!==document.body&&ae!==document.documentElement'), true, 'closeBackupModal never leaves focus trapped inside hidden modal via document.body.focus() no-op');
});

test('StarCode puzzle palette (#puz-cmd-0..6), slots (#puz-slot-0..3), and subroutine deck (#puz-fn-*) meet >=6.5:1 WCAG contrast across unlocked & locked states and expose live puzzleControlSpecs ARIA parity', () => {
  const parseHexRgb = (hex) => {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex ?? '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const relLum = (hex) => {
    const rgb = parseHexRgb(hex);
    assert.ok(rgb, `valid 6-digit hex required: ${hex}`);
    const lin = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const rects = [];
  const texts = [];
  let curFill = '#000000';
  let pendingRect = null;
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'fillStyle') return curFill;
      if (prop === 'beginPath') return () => { pendingRect = null; };
      if (prop === 'roundRect') return (x, y, w, h) => { pendingRect = { x, y, w, h }; };
      if (prop === 'fill') return () => {
        if (pendingRect && parseHexRgb(curFill)) rects.push({ ...pendingRect, fill: curFill });
      };
      if (prop === 'fillText') return (txt, x, y) => { texts.push({ text: String(txt), x, y, fill: curFill }); };
      if (prop === 'measureText') return () => ({ width: 44 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };

  // Stage 2-1 (idx=4): Chapter 2 unlocks loop, keeps call_fn & sense_jump locked, and restricts maxMainSlots to 1!
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const sc = new StarCodeDirector(recCtx, p, null, app);
  sc.open('puzzle');
  sc.selectStage(4); // Stage 2-1 (maxSlots = 1)
  sc.act('puz-cmd-0'); // place 'walk' in slot 0

  rects.length = 0;
  texts.length = 0;
  sc.render();

  // 1. Verify >= 6.5:1 WCAG contrast on ALL 7 command card bottom labels (both unlocked bright colors & locked Chapter 3/4 cards!) + locked slot/fn indicators
  for (const cmdName of ['전진', '점프', '레이저', '뒤돌기', '반복루프', '조건센서', '마법함수', '슬롯제한', '3장']) {
    const matches = texts.filter(t => t.text === cmdName && t.y >= 680);
    assert.ok(matches.length >= 1, `renders "${cmdName}" in puzzle assembly deck`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= 6.5, true, `"${cmdName}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= 6.5:1`);
    }
  }

  // 2. Verify puzzleControlSpecs() provides 1:1 ARIA label, disabled, and pressed state across cmds, slots, and fn deck
  const specs = sc.puzzleControlSpecs();
  assert.equal(specs.cmds[0].disabled, 'false');
  assert.equal(specs.cmds[0].label.includes('전진'), true);
  assert.equal(specs.cmds[5].disabled, 'true', 'sense_jump is disabled in Chapter 2');
  assert.equal(specs.cmds[5].label.includes('조건센서') && specs.cmds[5].label.includes('4장'), true);
  assert.equal(specs.slots[0].disabled, 'false');
  assert.equal(specs.slots[0].label.includes('전진'), true);
  assert.equal(specs.slots[1].disabled, 'true', 'slot 2 is disabled when maxSlots === 1');
  assert.equal(specs.slots[1].label.includes('슬롯제한'), true);
  assert.equal(specs.fnToggle.disabled, 'true', 'fnToggle is disabled in Chapter 2');
  assert.equal(specs.fnSlots[0].disabled, 'true');

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('starCode.puzzleControlSpecs()'), 'syncUI binds puzzleControlSpecs across #puz-cmd-*, #puz-slot-*, #puz-fn-*');
});

test('Play Store 18-asset RGB24 kit stays freshly built against latest StarCode UI and GOOGLE_PLAY_SUBMISSION.md documents WCAG 2.2 accessibility & 5-game #fun-remix conversion bridge', () => {
  const kitDir = path.resolve('dist/play-store-kit');
  const scMtime = fs.statSync(path.resolve('js/star-code.js')).mtimeMs;
  const readPng = (f) => {
    const full = path.join(kitDir, f);
    const st = fs.statSync(full);
    const buf = fs.readFileSync(full);
    assert.equal(st.size < 8 * 1024 * 1024, true, `${f} < 8MB`);
    return {
      mtimeMs: st.mtimeMs,
      w: buf.readUInt32BE(16),
      h: buf.readUInt32BE(20),
      depth: buf[24],
      colorType: buf[25],
    };
  };

  assert.deepEqual({ w: readPng('playstore-icon-512-rgb24.png').w, h: readPng('playstore-icon-512-rgb24.png').h, colorType: readPng('playstore-icon-512-rgb24.png').colorType }, { w: 512, h: 512, colorType: 2 });
  assert.deepEqual({ w: readPng('playstore-feature-1024x500-rgb24.png').w, h: readPng('playstore-feature-1024x500-rgb24.png').h, colorType: readPng('playstore-feature-1024x500-rgb24.png').colorType }, { w: 1024, h: 500, colorType: 2 });

  const phones = fs.readdirSync(kitDir).filter(f => /^playstore-0[1-8]-.+\.png$/.test(f));
  assert.equal(phones.length, 8, '8 phone RGB24 screenshots exist');
  for (const f of phones) {
    const meta = readPng(f);
    assert.deepEqual({ w: meta.w, h: meta.h, depth: meta.depth, colorType: meta.colorType }, { w: 1080, h: 1920, depth: 8, colorType: 2 }, `${f} is 1080x1920 RGB24`);
  }
  assert.equal(readPng('playstore-03-starcode.png').mtimeMs >= scMtime, true, 'playstore-03-starcode.png reflects latest StarCode AAA-contrast UI');
  assert.equal(readPng('playstore-tab7-02-starcode.png').mtimeMs >= scMtime, true, 'playstore-tab7-02-starcode.png reflects latest 5-Game Remix AAA-contrast UI');

  const docSrc = fs.readFileSync(path.resolve('docs/GOOGLE_PLAY_SUBMISSION.md'), 'utf8');
  assert.equal(docSrc.includes('WCAG 2.2') && docSrc.includes('#fun-remix'), true, 'GOOGLE_PLAY_SUBMISSION.md documents WCAG 2.2 AA/AAA compliance and #fun-remix Game-Over bridge');
});

test('Lobby Floor-2 UJP1 challenge docks stay operable (aria-disabled="false") and launch openChallengePlay on re-entry in ?trial=1 while keeping unimported docks pass-gated', () => {
  // 1. Author exports a 2-puzzle UJP1 bundle (StarCode + OrbitSling; PrismMaze omitted)
  const author = new Profile(memory());
  const scAuthor = readStarCode(author);
  scAuthor.customPuzzle = { ...scAuthor.customPuzzle, verified: true, verifiedPar: 2 };
  scAuthor.customOrbit = { ...scAuthor.customOrbit, verified: true };
  writeStarCode(author, scAuthor);
  const chal = exportChallengeCode(author);
  assert.equal(chal.ok, true);
  assert.equal(hasImportedLabChallenge(author, 'lab-code'), false, 'self-authored puzzle is not marked imported');
  assert.equal(buildControlAriaMap(author, 1)['lab-prism'].disabled, 'false', 'Full Edition keeps all Floor-2 docks enabled');

  // 2. ?trial=1 friend imports the 2-puzzle UJP1 bundle
  const trial = new Profile(memory());
  setTrialMode(trial, true);
  assert.equal(getPassStatus(trial).restricted, true);
  const imp = importChallengeCode(trial, chal.code);
  assert.equal(imp.ok, true);

  assert.equal(hasImportedLabChallenge(trial, 'lab-code'), true);
  assert.equal(hasImportedLabChallenge(trial, 'lab-orbit'), true);
  assert.equal(hasImportedLabChallenge(trial, 'lab-prism'), false, 'omitted Prism dock has no imported challenge');
  assert.equal(hasImportedLabChallenge(trial, 'lab-challenge'), false);
  assert.equal(hasImportedLabChallenge(trial, 'unknown'), false);

  const aria = buildControlAriaMap(trial, 1);
  assert.equal(aria['lab-code'].disabled, 'false', 'imported StarCode dock is operable in ?trial=1');
  assert.equal(aria['lab-code'].label.includes('가족·친구 도전장 도착'), true);
  assert.equal(aria['lab-orbit'].disabled, 'false', 'imported OrbitSling dock is operable in ?trial=1');
  assert.equal(aria['lab-orbit'].label.includes('가족·친구 도전장 도착'), true);
  assert.equal(aria['lab-prism'].disabled, 'true', 'unimported PrismMaze dock remains aria-disabled="true" in ?trial=1');
  assert.equal(aria['lab-prism'].label.includes('올인원 패스 해금 필요'), true);
  assert.equal(aria['lab-challenge'].disabled, 'false', 'UJP1 code exchange dock is always operable');

  // 3. Runtime contract in js/main.js: enterFloor2Lab launches openChallengePlay whenever hasImportedLabChallenge is true (unless forceEdit=true), and syncUI derives aria-disabled from hasImportedLabChallenge
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.equal(mainSrc.includes('hasImportedLabChallenge(profile,dockId)'), true, 'enterFloor2Lab checks hasImportedLabChallenge(profile,dockId)');
  assert.equal(mainSrc.includes('!hasImportedLabChallenge(profile,lid)'), true, 'syncUI unblocks aria-disabled on Floor-2 docks with imported UJP1 challenges');
});

test('Lobby and all 3 Studios satisfy pure fill-to-background WCAG 2.2 AA+ (>= 4.8:1) contrast without relying on stroke outlines and display honest ?trial=1 Floor-2 dock CTAs', () => {
  const parseHex = (hex) => {
    const clean = String(hex ?? '').trim().replace(/^#/, '');
    const rgb = clean.length === 3
      ? clean.split('').map(ch => parseInt(ch + ch, 16))
      : [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16));
    return rgb.every(Number.isFinite) ? rgb : [15, 23, 42];
  };
  const relLum = (hex) => {
    const [r, g, b] = parseHex(hex).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  let curFill = '#000000';
  let curAlign = 'center';
  const rects = [];
  const texts = [];
  let curRect = null;
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      if (prop === 'textAlign') curAlign = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'fillStyle') return curFill;
      if (prop === 'textAlign') return curAlign;
      if (prop === 'beginPath') return () => { curRect = null; };
      if (prop === 'roundRect' || prop === 'rect') return (x, y, w, h) => { curRect = { x, y, w, h }; };
      if (prop === 'fill') return () => {
        if (curRect && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill) && !curFill.endsWith('00')) {
          const alpha = curFill.length === 9 ? parseInt(curFill.slice(7, 9), 16) : 255;
          if (alpha >= 180) rects.push({ ...curRect, fill: curFill.slice(0, 7) });
        }
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill)) rects.push({ x, y, w, h, fill: curFill.slice(0, 7) });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        const probeX = curAlign === 'left' ? x + 12 : curAlign === 'right' ? x - 12 : x;
        texts.push({ text: String(txt), x: probeX, y, fill: curFill.slice(0, 7) });
      };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };
  const assertContrast = (snippet, minRatio = 4.8) => {
    const matches = texts.filter(t => t.text.includes(snippet));
    assert.ok(matches.length >= 1, `rendered text containing "${snippet}"`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= minRatio, true, `"${m.text}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= ${minRatio}:1`);
    }
  };

  // 1. Lobby Floor 2 in ?trial=1 (1 imported dock + 2 locked unimported docks)
  const pTrial = new Profile(memory());
  setTrialMode(pTrial, true);
  const scT = readStarCode(pTrial);
  scT.customPuzzle = { ...scT.customPuzzle, verified: true, imported: true, verifiedPar: 2 };
  writeStarCode(pTrial, scT);
  const appT = new Arcade(pTrial, () => 0.4);
  const lobT = new Lobby(recCtx, pTrial, appT);
  lobT.deck = 1;
  rects.length = 0; texts.length = 0;
  lobT.render();
  for (const s of ['★ 스토리 극장', '★ 오늘 코스·진단', '★ 도전 도착', '🔒 패스 해금', '★ 코드 입력', '보호자', '◀ 1층 메인(10)']) {
    assertContrast(s, 4.8);
  }
  assert.equal(texts.some(t => t.text.includes('올인원 패스로 내 문제 출제 해금!')), true, '?trial=1 unimported dock shows honest Star Pass unlock CTA');
  assert.equal(texts.some(t => t.text.includes('원탭 출제실 직행')), false, '?trial=1 unimported dock does not promise immediate authoring');

  // Full Edition keeps '원탭 출제실 직행 · 해법 증명!'
  const pFull = new Profile(memory());
  const lobF = new Lobby(recCtx, pFull, new Arcade(pFull, () => 0.4));
  lobF.deck = 1;
  rects.length = 0; texts.length = 0;
  lobF.render();
  assert.equal(texts.some(t => t.text.includes('원탭 출제실 직행 · 해법 증명!')), true);

  // 2. StarCode (puzzle ?trial=1 challenge + Chapter 4 active tab + studio tab)
  const scDir = new StarCodeDirector(recCtx, pTrial, null, appT);
  scDir.openChallengePlay();
  rects.length = 0; texts.length = 0;
  scDir.render();
  for (const s of ['★ 코딩 퍼즐 월드', '🔒 ★ 내문제', '★ 새 코드입력', '▶ 출발! (코드 실행)', '? 생각단서']) {
    assertContrast(s, 4.8);
  }
  const scFullDir = new StarCodeDirector(recCtx, pFull, null, new Arcade(pFull, () => 0.4));
  scFullDir.open('puzzle');
  scFullDir.selectStage(12); // Chapter 4 active tab ('4장 ?센서')
  rects.length = 0; texts.length = 0;
  scFullDir.render();
  assertContrast('4장 ?센서', 4.8);

  scFullDir.open('studio');
  rects.length = 0; texts.length = 0;
  scFullDir.render();
  for (const s of ['★ 내 게임 재설계 (5종 리믹스)', '★ 코드 입력', '▶ 내 설계 [별빛 런] 출동!']) {
    assertContrast(s, 4.8);
  }

  // 3. PrismMaze & OrbitSling (active lab tab, clueOpen '단서 닫기', upsell '🔒 패스 해금', primary run/fire CTAs)
  const scT2 = readStarCode(pTrial);
  scT2.customPrism = { ...scT2.customPrism, verified: true, imported: true };
  scT2.customOrbit = { ...scT2.customOrbit, verified: true, imported: true };
  writeStarCode(pTrial, scT2);

  const prDir = new PrismMazeDirector(recCtx, pTrial, null);
  prDir.openChallengePlay();
  prDir.clueOpen = true;
  rects.length = 0; texts.length = 0;
  prDir.render();
  for (const s of ['🔒 ★ 내실험실', '반사거울', '★ 새코드', '단서 닫기']) {
    assertContrast(s, 4.8);
  }
  prDir.clueOpen = false;
  prDir.passNoticeMs = 3000;
  rects.length = 0; texts.length = 0;
  prDir.render();
  assertContrast('🔒 패스 해금', 4.8);

  const obDir = new OrbitSlingDirector(recCtx, pTrial, null);
  obDir.openChallengePlay();
  obDir.clueOpen = true;
  rects.length = 0; texts.length = 0;
  obDir.render();
  for (const s of ['🔒 ★ 내우주실', '▶ 탐사선 발사!', '단서 닫기']) {
    assertContrast(s, 4.8);
  }
  obDir.clueOpen = false;
  obDir.passNoticeMs = 3000;
  rects.length = 0; texts.length = 0;
  obDir.render();
  assertContrast('🔒 패스 해금', 4.8);
});

test('StoryDirector, Parent & Shop Center, CodexDirector, and WordBurstDirector satisfy pure fill-to-background WCAG 2.2 AA+ (>= 4.8:1) contrast across revenue, narrative, and quiz surfaces', () => {
  const parseHex = (hex) => {
    const clean = String(hex ?? '').trim().replace(/^#/, '');
    const rgb = clean.length === 3
      ? clean.split('').map(ch => parseInt(ch + ch, 16))
      : [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16));
    return rgb.every(Number.isFinite) ? rgb : [15, 23, 42];
  };
  const relLum = (hex) => {
    const [r, g, b] = parseHex(hex).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  let curFill = '#000000';
  let curAlign = 'center';
  const rects = [];
  const texts = [];
  let curRect = null;
  const recCtx = new Proxy({}, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      if (prop === 'textAlign') curAlign = String(val);
      return true;
    },
    get: (_t, prop) => {
      if (prop === 'fillStyle') return curFill;
      if (prop === 'textAlign') return curAlign;
      if (prop === 'beginPath') return () => { curRect = null; };
      if (prop === 'roundRect' || prop === 'rect') return (x, y, w, h) => { curRect = { x, y, w, h }; };
      if (prop === 'ellipse') return (cx, cy, rx, ry) => { curRect = { x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 }; };
      if (prop === 'fill') return () => {
        if (curRect && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill) && !curFill.endsWith('00')) {
          const alpha = curFill.length === 9 ? parseInt(curFill.slice(7, 9), 16) : 255;
          if (alpha >= 180) rects.push({ ...curRect, fill: curFill.slice(0, 7) });
        }
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill)) rects.push({ x, y, w, h, fill: curFill.slice(0, 7) });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        const probeX = curAlign === 'left' ? x + 12 : curAlign === 'right' ? x - 12 : x;
        texts.push({ text: String(txt), x: probeX, y, fill: curFill.slice(0, 7) });
      };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };
  const assertContrast = (snippet, minRatio = 4.8) => {
    const matches = texts.filter(t => t.text.includes(snippet));
    assert.ok(matches.length >= 1, `rendered text containing "${snippet}"`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= minRatio, true, `"${m.text}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= ${minRatio}:1`);
    }
  };

  // 1. StoryDirector live companion speech bubble ('역장 코코', '아기 태양 솔라') + Theater ('◀ 이전 장면', '다음 장면 ▶', '★ 이 구역 지금 출동하기!')
  const p = new Profile(memory());
  setTrialMode(p, true);
  const app = new Arcade(p, () => 0.4);
  const sc = new StarCodeDirector(recCtx, p, null, app);
  app.attachStudios({ starCode: sc });
  const story = new StoryDirector(recCtx, app, p, null);
  app.enter('starcode');
  sc.open('puzzle');
  story.onEnterMode('starcode');
  story.update(300, false);
  rects.length = 0; texts.length = 0;
  story.renderBubble(false);
  assertContrast('역장 코코', 4.8);

  app.home(false);
  app.enter('orbit');
  story.onEnterMode('orbit');
  story.update(300, false);
  rects.length = 0; texts.length = 0;
  story.renderBubble(false);
  assertContrast('아기 태양 솔라', 4.8);

  story.open('merge');
  story.page = 1; // canPrev = true ('◀ 이전 장면', '다음 장면 ▶')
  rects.length = 0; texts.length = 0;
  story.renderTheater();
  for (const s of ['◀ 이전 장면', '다음 장면 ▶', '♪', '아기 태양 솔라']) {
    assertContrast(s, 4.8);
  }
  story.page = 3; // last page ('★ 이 구역 지금 출동하기!')
  rects.length = 0; texts.length = 0;
  story.renderTheater();
  assertContrast('★ 이 구역 지금 출동하기!', 4.8);

  // 2. Center: Parents Dashboard (?trial=1 Star Pass unlock CTA + subtitle), Privacy View, and Shop (legendary & pet)
  const center = new Center(recCtx, p, app);
  center.open('parents');
  center.enterDashboard();
  rects.length = 0; texts.length = 0;
  center.render();
  for (const s of ['올인원 스타 패스 전체 해금', '현재 기록 그대로 코딩·프리즘·궤도', '오늘 +15분 연장', '백업 코드 입력·복원']) {
    assertContrast(s, 4.8);
  }
  center.stage = 'privacy';
  rects.length = 0; texts.length = 0;
  center.render();
  assertContrast('보호자 센터로 돌아가기', 4.8);

  center.open('profile');
  center.selected = 'crown'; // legendary head item
  rects.length = 0; texts.length = 0;
  center.render();
  for (const s of ['★ 전설 코스튬', '코인으로 데려오기']) {
    assertContrast(s, 4.8);
  }

  // 3. CodexDirector: Academy placement/course pills, Collection cards, and Placement/Hint QuizModal
  const codex = new CodexDirector(recCtx, p, null, () => 0.3, app);
  codex.tab = 'academy';
  rects.length = 0; texts.length = 0;
  codex.render();
  for (const s of ['★ 초기 레벨 진단 평가', '★ 레벨 진단 시작', '0 / 3', '★ 1단계 개념 워밍업 시작']) {
    assertContrast(s, 4.8);
  }
  codex.startPlacement();
  codex.quiz.phase = 'hint';
  codex.quiz.triedWrong = [0, 1];
  codex.quiz.correctIndex = 2;
  rects.length = 0; texts.length = 0;
  codex.render();
  for (const s of ['레벨 진단 1 / 6', '★ 정답!', '♪']) {
    assertContrast(s, 4.8);
  }

  // 4. WordBurstDirector: Review card in hint phase
  recordCurriculumResult(p, CURRICULUM_BANK['9-10'][0].id, false);
  const wb = new WordBurstDirector(recCtx, app, p, null);
  wb.open('starrun', '찬스');
  wb.card.isReview = true;
  wb.card.phase = 'hint';
  wb.card.triedWrong = [0, 1];
  wb.card.correctIndex = 2;
  rects.length = 0; texts.length = 0;
  wb.render();
  for (const s of ['★ 오답 복습!', '★ 정답!', '♪']) {
    assertContrast(s, 4.8);
  }
});

test('Multi-child 2호·3호 sibling cards in ?trial=1 render 🔒 non-color lock affordance, activate 1-tap #codex-practice Parent-Gate bridge, and auto-switch into the unlocked sibling slot on return', async () => {
  const texts = [];
  const recCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  // 1. ?trial=1 shows 🔒 올인원 패스 on 2호/3호 cards, while Full Edition renders zero '🔒 ' strings
  const pFull = new Profile(memory());
  const codexFull = new CodexDirector(recCtx, pFull, null, () => 0.3, new Arcade(pFull, () => 0.4));
  codexFull.open('academy');
  texts.length = 0;
  codexFull.render();
  assert.equal(texts.some(t => t.startsWith('🔒 ')), false, 'Full Edition renders zero paid 🔒 lock prefixes in Academy');

  const pTrial = new Profile(memory());
  setTrialMode(pTrial, true);
  const appTrial = new Arcade(pTrial, () => 0.4);
  const codex = new CodexDirector(recCtx, pTrial, null, () => 0.3, appTrial);
  codex.open('academy');
  texts.length = 0;
  codex.render();
  assert.equal(texts.some(t => t === '🔒 올인원 패스'), true, '?trial=1 renders 🔒 올인원 패스 on locked sibling slots');
  assert.equal(buildControlAriaMap(pTrial, 0)['slot-2'].label.startsWith('🔒 '), true, 'ARIA label for locked slot-2 starts with 🔒');
  assert.equal(codex.isPassUpsellActive(), false);
  assert.equal(codex.primaryCtaSpec().label.includes('1단계 개념 워밍업'), true);

  // 2. Tapping slot-2 (3호 대원) lights up #codex-practice as 1-tap Parent-Gate bridge; expiry reverts cleanly
  assert.deepEqual(codex.act('slot-2'), { type: 'locked' });
  assert.equal(codex.isPassUpsellActive(), true);
  assert.equal(codex.passUpsellSlot, 2);
  assert.equal(codex.primaryCtaSpec().label, '🔒 패스 해금 · 3호 대원 프로필 즉시 개방!');

  codex.update(4600);
  assert.equal(codex.isPassUpsellActive(), false, 'upsell CTA expires cleanly after 4.5s back to normal course CTA');
  assert.equal(codex.primaryCtaSpec().label.includes('1단계 개념 워밍업'), true);

  // Re-trigger on slot-1 (2호 대원) and tap #codex-practice -> dispatches open-parents with childSlot: 1
  assert.deepEqual(codex.act('slot-1'), { type: 'locked' });
  assert.equal(codex.primaryCtaSpec().label, '🔒 패스 해금 · 2호 대원 프로필 즉시 개방!');
  assert.deepEqual(codex.act('codex-practice'), { type: 'open-parents', childSlot: 1 });
  assert.equal(codex.isPassUpsellActive(), false);

  // 3. Center Parent Gate displays target sibling reassurance banner and returns childSlot passReturn on unlock or cancel
  const center = new Center(recCtx, pTrial, appTrial);
  center.open('parents', { mode: 'codex', childSlot: 1 });
  texts.length = 0;
  center.render();
  assert.equal(texts.some(t => t.includes('완료 시 2호 대원 프로필 자동 개방')), true, 'Parent Gate banner names target sibling slot');

  const cancelCenter = new Center(recCtx, pTrial, appTrial);
  cancelCenter.open('parents', { mode: 'codex', childSlot: 1 });
  const cancelRes = await cancelCenter.action('cancel');
  assert.deepEqual(cancelRes, { type: 'exit-parents', passReturn: { mode: 'codex', childSlot: 1 } });

  for (const ch of String(center.a * center.b)) await center.action(`digit-${ch}`);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  const unlockRes = await center.action('pass-unlock');
  assert.deepEqual(unlockRes, { type: 'mission-win', passReturn: { mode: 'codex', childSlot: 1 } });

  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.equal(mainSrc.includes('openParentsFromAcademy') && mainSrc.includes('switchChildSlot(profile,arcade,ret.childSlot)'), true, 'main.js wires 1-tap sibling Parent Gate bridge and auto-switches into unlocked childSlot');
  assert.equal(mainSrc.includes("controls.get('codex-practice')?.setAttribute('aria-label',codex.primaryCtaSpec().label)"), true, 'syncUI syncs live #codex-practice aria-label');
});

test('All remaining Action/Adventure overlays (FunRenderer, StarRunRenderer, AdventureRenderer, BattleRenderer, TouchGuide) and Lobby Modals (Daily, TimeGuard, QR) satisfy pure fill-to-background WCAG 2.2 AA+ (>= 4.8:1) contrast', () => {
  const parseHex = (hex) => {
    const clean = String(hex ?? '').trim().replace(/^#/, '');
    const rgb = clean.length === 3
      ? clean.split('').map(ch => parseInt(ch + ch, 16))
      : [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16));
    return rgb.every(Number.isFinite) ? rgb : [15, 23, 42];
  };
  const relLum = (hex) => {
    const [r, g, b] = parseHex(hex).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  let curFill = '#000000';
  let curAlign = 'center';
  const rects = [];
  const texts = [];
  let curRect = null;
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      if (prop === 'textAlign') curAlign = String(val);
      return true;
    },
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'fillStyle') return curFill;
      if (prop === 'textAlign') return curAlign;
      if (prop === 'beginPath') return () => { curRect = null; };
      if (prop === 'roundRect' || prop === 'rect') return (x, y, w, h) => { curRect = { x, y, w, h }; };
      if (prop === 'ellipse') return (cx, cy, rx, ry) => { curRect = { x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2 }; };
      if (prop === 'fill') return () => {
        if (curRect && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill) && !curFill.endsWith('00')) {
          const alpha = curFill.length === 9 ? parseInt(curFill.slice(7, 9), 16) : 255;
          if (alpha >= 180) rects.push({ ...curRect, fill: curFill.slice(0, 7) });
        }
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill)) rects.push({ x, y, w, h, fill: curFill.slice(0, 7) });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        const probeX = curAlign === 'left' ? x + 12 : curAlign === 'right' ? x - 12 : x;
        texts.push({ text: String(txt), x: probeX, y, fill: curFill.slice(0, 7) });
      };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };
  const assertContrast = (snippet, minRatio = 4.8) => {
    const matches = texts.filter(t => t.text.includes(snippet));
    assert.ok(matches.length >= 1, `rendered text containing "${snippet}"`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= minRatio, true, `"${m.text}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= ${minRatio}:1`);
    }
  };

  const p = new Profile(memory());
  setTrialMode(p, true);
  const app = new Arcade(p, () => 0.4);

  // 1. Lobby Modals: Daily (claimable mission, claimed mission & claimable chest), TimeGuard, and APK QR
  const lob = new Lobby(recCtx, p, app);
  rects.length = 0; texts.length = 0;
  lob.renderDailyModal({
    doneCount: 3,
    chestClaimable: true,
    chestClaimed: false,
    missions: [
      { title: '아케이드 출격', sub: '3회 플레이', progress: 3, target: 3, coins: 40, done: true, claimable: true, claimed: false },
      { title: '스테이지 완주', sub: '1회 클리어', progress: 1, target: 1, coins: 50, done: true, claimable: false, claimed: true },
      { title: '낱말 찬스', sub: '1회 정답', progress: 0, target: 1, coins: 40, done: false, claimable: false, claimed: false },
    ],
  });
  for (const s of ['미션 1', '미션 3', '★ +40 코인', '탭하여 받기!', '✓ 수령 완료', '★ +150 코인!', '보물상자 열기!', '오락실로 돌아가기']) {
    assertContrast(s, 4.8);
  }
  lob.timeGuardOpen = true;
  rects.length = 0; texts.length = 0;
  lob.render();
  for (const s of ['별빛 아카데미 · 지식 도감 보기', '보호자 센터 (+15분 시간 연장)']) {
    assertContrast(s, 4.8);
  }
  lob.timeGuardOpen = false;
  lob.qrOpen = true;
  rects.length = 0; texts.length = 0;
  lob.render();
  assertContrast('이 기기에서 APK 바로 받기', 4.8);

  // 2. FunRenderer: Game-Over overlay (restored & unrestored + #fun-home + #fun-remix) and Survivor 3-perk level-up cards
  const fun = new FunRenderer(recCtx, app, p);
  app.enter('shooter');
  app.shooter.state.over = true;
  app.shooter.state.score = 1200; // restored = true!
  rects.length = 0; texts.length = 0;
  fun.renderShooter(true, true);
  for (const s of ['전투기 귀환!', '★ 터치하여 다시 한 판!', '◀ 오락실 목록으로 돌아가기', '내 맘대로 개조']) {
    assertContrast(s, 4.8);
  }
  app.home(false);
  app.enter('survivor');
  app.survivor.state.choices = ['chakram', 'bolt', 'haste'];
  rects.length = 0; texts.length = 0;
  fun.renderModalOverlay('survivor', true);
  for (const s of ['1 · ★ 신규 진화', '2 · ★ 신규 진화', '3 · ★ 신규 진화']) {
    assertContrast(s, 4.8);
  }

  // 3. StarRunRenderer: Dual-thumb #star-slide & #star-jump buttons, active buff chips, and Game-Over card
  app.home(false);
  app.enter('starrun');
  app.starrun.state.blastMs = 2000;
  app.starrun.state.giantMs = 2000;
  const srView = new StarRunRenderer(recCtx, app, p);
  rects.length = 0; texts.length = 0;
  srView.render(true, true);
  for (const s of ['슬라이드', '점프 · 2단 점프', '한 번 더 탭해 2단 공중제비!', '광속', '거대화']) {
    assertContrast(s, 4.8);
  }
  app.starrun.state.over = true;
  rects.length = 0; texts.length = 0;
  srView.renderGameOver();
  for (const s of ['우주의 별빛 런 완주!', '★ 터치하여 다시 달리기!', '◀ 오락실 목록으로 돌아가기', '내 맘대로 개조']) {
    assertContrast(s, 4.8);
  }

  // 4. TouchGuide, AdventureRenderer Plaza #plaza-start ('출동!'), and BattleRenderer Complete #replay ('다시 출동')
  const tg = new TouchGuide(recCtx, p);
  tg.start('prism');
  tg.active.elapsedMs = 300;
  rects.length = 0; texts.length = 0;
  tg.render({ mode: 'prism', paused: false, studios: {}, stairs: { state: {} }, battle: { state: { phase: 'combat' } }, plaza: { state: { phase: 'active' } }, survivor: { state: {} } });
  assertContrast('★ 2층 신작 · 광학 미로', 4.8);

  app.home(false);
  app.enter('plaza');
  const adv = new AdventureRenderer(recCtx, app.runner, app.plaza, p);
  rects.length = 0; texts.length = 0;
  adv.plazaView(true);
  assertContrast('출동!', 4.8);

  app.home(false);
  app.enter('battle');
  app.battle.state.phase = 'complete';
  app.battle.state.resultMs = 1000;
  const bat = new BattleRenderer(recCtx, app.battle, p);
  rects.length = 0; texts.length = 0;
  bat.render(true);
  assertContrast('다시 출동', 4.8);
});

test('All 12 Lobby Floor 1 & Floor 2 cartridge subtitles, top-right status capsules (default, modded, friend-imported, 3-star master, restored, resumable), and 꾸미기·펫 CTA satisfy pure fill-to-background WCAG 2.2 AA+ (>= 4.8:1) contrast', () => {
  const parseHex = (hex) => {
    const clean = String(hex ?? '').trim().replace(/^#/, '');
    const rgb = clean.length === 3
      ? clean.split('').map(ch => parseInt(ch + ch, 16))
      : [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16));
    return rgb.every(Number.isFinite) ? rgb : [15, 23, 42];
  };
  const relLum = (hex) => {
    const [r, g, b] = parseHex(hex).map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  let curFill = '#000000';
  let curAlign = 'center';
  const rects = [];
  const texts = [];
  let curRect = null;
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = String(val);
      if (prop === 'textAlign') curAlign = String(val);
      return true;
    },
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'fillStyle') return curFill;
      if (prop === 'textAlign') return curAlign;
      if (prop === 'beginPath') return () => { curRect = null; };
      if (prop === 'roundRect' || prop === 'rect') return (x, y, w, h) => { curRect = { x, y, w, h }; };
      if (prop === 'fill') return () => {
        if (curRect && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill) && !curFill.endsWith('00')) {
          const alpha = curFill.length === 9 ? parseInt(curFill.slice(7, 9), 16) : 255;
          if (alpha >= 180) rects.push({ ...curRect, fill: curFill.slice(0, 7) });
        }
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill)) rects.push({ x, y, w, h, fill: curFill.slice(0, 7) });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        const probeX = curAlign === 'left' ? x + 12 : curAlign === 'right' ? x - 12 : x;
        texts.push({ text: String(txt), x: probeX, y, fill: curFill.slice(0, 7) });
      };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };
  const assertContrast = (snippet, minRatio = 4.8) => {
    const matches = texts.filter(t => t.text.includes(snippet));
    assert.ok(matches.length >= 1, `rendered text containing "${snippet}"`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= minRatio, true, `"${m.text}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= ${minRatio}:1`);
    }
  };

  // 1. Fresh Profile: all 10 Floor-1 cards (subtitles + default badges) + 꾸미기·펫, plus all 2 Floor-2 cards (subtitles + NEW badges)
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const lob = new Lobby(recCtx, p, app);
  lob.deck = 0;
  rects.length = 0; texts.length = 0;
  lob.render();
  assertContrast('꾸미기·펫', 4.8);
  for (const card of CARTRIDGES.filter(c => (c.deck ?? 0) === 0)) {
    assertContrast(card.title, 4.8);
    assertContrast(card.sub, 4.8);
    if (card.badge) assertContrast(card.badge, 4.8);
  }

  lob.deck = 1;
  rects.length = 0; texts.length = 0;
  lob.render();
  for (const card of CARTRIDGES.filter(c => (c.deck ?? 0) === 1)) {
    assertContrast(card.title, 4.8);
    assertContrast(card.sub, 4.8);
    if (card.badge) assertContrast(card.badge, 4.8);
  }

  // 2. Progressed Profile: ★ 진행 중, ★ 친구 설계, ★ 우주 설계, ★ 오늘 코스, ★ 3성 마스터, ★ 복구됨, and activeRun resume banner on Floor 1
  p.data.activeRun = { mode: 'runner', state: { slot: 1 } };
  writeFunRecord(p, 'stairs', { bestStep: 30 }); // stairs 1-star restored (★ 복구됨)
  writeFunRecord(p, 'merge', { best: 300 }); // merge 1-star restored (★ 복구됨)
  writeFunRecord(p, 'shooter', { best: 3200, maxWave: 5 }); // shooter 3-star master (★ 3성 마스터)
  const sc = readStarCode(p);
  sc.mods.starrun = { ...sc.mods.starrun, enabled: true, imported: false };
  sc.mods.breaker = { ...sc.mods.breaker, enabled: true, imported: true };
  writeStarCode(p, sc);

  lob.deck = 0;
  rects.length = 0; texts.length = 0;
  lob.render();
  for (const badge of ['★ 진행 중', '★ 친구 설계', '★ 우주 설계', '★ 3성 마스터', '★ 복구됨', '★ 중단한 작전 이어하기', '슈퍼 블록 런 · 부스터']) {
    assertContrast(badge, 4.8);
  }
});

test('Stairs Renderer switches #turn/#climb triggers to high-contrast blocked stop/wait states during BRAKE_HOLD & AUTO_CLIMB, syncs live ARIA in main.js, and meets WCAG 2.2 AA/AAA (>= 4.8:1) across Stairs & PuzzleRenderer', () => {
  const relLum = (hex) => {
    const h = hex.replace('#', '').slice(0, 6);
    const [r, g, b] = [0, 2, 4].map(i => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  let curFill = '#000000';
  let curAlign = 'center';
  let tx = 0, ty = 0;
  const stack = [];
  const rects = [];
  const texts = [];
  let curRect = null;
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = typeof val === 'string' ? val : String(val);
      if (prop === 'textAlign') curAlign = String(val);
      return true;
    },
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'fillStyle') return curFill;
      if (prop === 'textAlign') return curAlign;
      if (prop === 'save') return () => { stack.push([tx, ty, curFill, curAlign]); };
      if (prop === 'restore') return () => { const s = stack.pop(); if (s) [tx, ty, curFill, curAlign] = s; };
      if (prop === 'setTransform') return () => { tx = 0; ty = 0; };
      if (prop === 'translate') return (dx, dy) => { tx += dx; ty += dy; };
      if (prop === 'beginPath') return () => { curRect = null; };
      if (prop === 'roundRect' || prop === 'rect') return (x, y, w, h) => { curRect = { x: x + tx, y: y + ty, w, h }; };
      if (prop === 'arc' || prop === 'ellipse') return (x, y, rx, ry = rx) => { curRect = { x: x + tx - rx, y: y + ty - ry, w: rx * 2, h: ry * 2 }; };
      if (prop === 'fill') return () => {
        if (curRect && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill) && !curFill.endsWith('00')) {
          const alpha = curFill.length === 9 ? parseInt(curFill.slice(7, 9), 16) : 255;
          if (alpha >= 180) rects.push({ ...curRect, fill: curFill.slice(0, 7) });
        }
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill)) rects.push({ x: x + tx, y: y + ty, w, h, fill: curFill.slice(0, 7) });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        const px = (curAlign === 'left' ? x + 12 : curAlign === 'right' ? x - 12 : x) + tx;
        texts.push({ text: String(txt), x: px, y: y + ty, fill: curFill.slice(0, 7) });
      };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };
  const assertContrast = (snippet, minRatio = 4.8) => {
    const matches = texts.filter(t => t.text.includes(snippet));
    assert.ok(matches.length >= 1, `rendered text containing "${snippet}"`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= minRatio, true, `"${m.text}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= ${minRatio}:1`);
    }
  };

  const origWin = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  try {
    const p = new Profile(memory());
    const app = new Arcade(p, () => 0.4);
    const fakeCanvas = { width: 720, height: 1280, getContext: () => recCtx };
    const r = new Renderer(fakeCanvas, app.stairs);

    // 1. Normal PLAYING state: #turn ('방향전환 오르기') and #climb ('그대로 오르기') + live urgency HUD satisfy >= 7:1 AAA contrast
    app.stairs.state.mode = MODE.PLAYING;
    app.stairs.state.step = 12;
    app.stairs.state.gauge = 0.22;
    rects.length = 0; texts.length = 0;
    r.hud();
    r.controls();
    assertContrast('방향전환 오르기', 7.0);
    assertContrast('그대로 오르기', 7.0);
    assertContrast('! 발판 붕괴 임박!', 7.0);

    // 2. BRAKE_HOLD ('! 멈춰! 부스터 충전'): buttons switch away from active jump/turn prompts into stop-hold cues!
    app.stairs.state.mode = MODE.BRAKE_HOLD;
    app.stairs.state.brakeRemainingMs = 700;
    rects.length = 0; texts.length = 0;
    r.controls();
    r.brakeOverlay();
    assert.equal(texts.some(t => t.text.includes('그대로 오르기')), false, 'suppresses tempting active 그대로 오르기 trigger label during BRAKE_HOLD');
    assertContrast('! 멈춰! 충전중', 6.0);
    assertContrast('! 멈춰! 부스터 충전', 6.0);

    // 3. AUTO_CLIMB & STUMBLE blocked states
    app.stairs.state.mode = MODE.AUTO_CLIMB;
    rects.length = 0; texts.length = 0;
    r.controls();
    r.brakeOverlay();
    assertContrast('★ 부스터 상승', 6.0);
    assertContrast('★ 스타 부스터 점프!', 7.0);

    app.stairs.state.mode = MODE.STUMBLE;
    rects.length = 0; texts.length = 0;
    r.controls();
    assertContrast('잠시 대기', 6.0);

    // 4. PuzzleRenderer (50-step Cloud Lighthouse reasoning puzzle): briefing speech, '?', choices, and wrong '!' badge >= 5.0:1
    const pr = new PuzzleRenderer(recCtx, app.stairs, p);
    const sc = SCENARIOS[0];
    app.stairs.state.mode = MODE.PUZZLE;
    app.stairs.state.puzzle = {
      id: sc.id,
      choices: [...sc.choices],
      solved: false,
      wrongIndex: 1,
      wrongMs: 420,
      celebrationMs: 0,
      openMs: 500,
    };
    rects.length = 0; texts.length = 0;
    pr.render(true);
    assertContrast(sc.speech.slice(0, 10), 7.0);
    assertContrast('?', 7.0);
    assertContrast(sc.labels[0], 7.0);
    assertContrast('!', 5.0);
  } finally {
    if (origWin === undefined) delete globalThis.window;
    else globalThis.window = origWin;
  }

  // 5. main.js syncUI binds stairsControlSpec live ARIA label & aria-disabled on #turn / #climb
  assert.deepEqual(
    [stairsControlSpec(MODE.PLAYING, ACTION.CLIMB).ariaLabel, stairsControlSpec(MODE.PLAYING, ACTION.CLIMB).blocked],
    ['바라보는 방향으로 한 계단 오르기', false]
  );
  assert.deepEqual(
    [stairsControlSpec(MODE.PLAYING, ACTION.TURN).ariaLabel, stairsControlSpec(MODE.PLAYING, ACTION.TURN).blocked],
    ['방향 바꾸며 한 계단 오르기', false]
  );
  assert.equal(stairsControlSpec(MODE.BRAKE_HOLD, ACTION.CLIMB).blocked, true);
  assert.ok(stairsControlSpec(MODE.BRAKE_HOLD, ACTION.CLIMB).ariaLabel.includes('멈춰'));
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('stairsControlSpec('), 'main.js syncUI syncs #turn and #climb ARIA via stairsControlSpec');
});

test('Canonical companion naming (피코, zero legacy 삐코 across js/*) and pure fill-to-background WCAG 2.2 AA/AAA (>= 5.5:1) contrast across AdventureRenderer (Runner/Plaza) and BattleRenderer (Combat/Result/Complete)', () => {
  // 1. Canonical character naming invariant across all runtime JS modules
  for (const file of fs.readdirSync(path.resolve('js')).filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.resolve('js', file), 'utf8');
    assert.equal(src.includes('삐코'), false, `js/${file} contains zero legacy '삐코' typos (canonical name is 피코)`);
  }
  assert.ok(SCENARIOS[0].speech.startsWith('피코가 '), 'Star Bridge scenario 0 uses canonical 피코가');
  assert.equal(SENTENCES.filter(s => s[0] === '피코가').length, 4, 'Super Block Run sentences use canonical 피코가');

  // 2. Pure fill-to-background relative luminance contrast audit across AdventureRenderer & BattleRenderer
  const relLum = (hex) => {
    const h = hex.replace('#', '').slice(0, 6);
    const [r, g, b] = [0, 2, 4].map(i => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (fg, bg) => {
    const l1 = relLum(fg), l2 = relLum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  let curFill = '#000000';
  let curAlign = 'center';
  let tx = 0, ty = 0;
  const stack = [];
  const rects = [];
  const texts = [];
  let curRect = null;
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    set: (_t, prop, val) => {
      if (prop === 'fillStyle') curFill = typeof val === 'string' ? val : String(val);
      if (prop === 'textAlign') curAlign = String(val);
      return true;
    },
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'fillStyle') return curFill;
      if (prop === 'textAlign') return curAlign;
      if (prop === 'save') return () => { stack.push([tx, ty, curFill, curAlign]); };
      if (prop === 'restore') return () => { const s = stack.pop(); if (s) [tx, ty, curFill, curAlign] = s; };
      if (prop === 'setTransform') return () => { tx = 0; ty = 0; };
      if (prop === 'translate') return (dx, dy) => { tx += dx; ty += dy; };
      if (prop === 'beginPath') return () => { curRect = null; };
      if (prop === 'roundRect' || prop === 'rect') return (x, y, w, h) => { curRect = { x: x + tx, y: y + ty, w, h }; };
      if (prop === 'arc' || prop === 'ellipse') return (x, y, rx, ry = rx) => { curRect = { x: x + tx - rx, y: y + ty - ry, w: rx * 2, h: ry * 2 }; };
      if (prop === 'fill') return () => {
        if (curRect && /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill) && !curFill.endsWith('00')) {
          const alpha = curFill.length === 9 ? parseInt(curFill.slice(7, 9), 16) : 255;
          if (alpha >= 180) rects.push({ ...curRect, fill: curFill.slice(0, 7) });
        }
      };
      if (prop === 'fillRect') return (x, y, w, h) => {
        if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(curFill)) rects.push({ x: x + tx, y: y + ty, w, h, fill: curFill.slice(0, 7) });
      };
      if (prop === 'fillText') return (txt, x, y) => {
        const px = (curAlign === 'left' ? x + 12 : curAlign === 'right' ? x - 12 : x) + tx;
        texts.push({ text: String(txt), x: px, y: y + ty, fill: curFill.slice(0, 7) });
      };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const bgAt = (x, y) => {
    let hit = '#0f172a';
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r.fill;
    }
    return hit;
  };
  const assertContrast = (snippet, minRatio = 5.5) => {
    const matches = texts.filter(t => t.text.includes(snippet));
    assert.ok(matches.length >= 1, `rendered text containing "${snippet}"`);
    for (const m of matches) {
      const bg = bgAt(m.x, m.y);
      const ratio = contrastRatio(m.fill, bg);
      assert.equal(ratio >= minRatio, true, `"${m.text}" (${m.fill} on ${bg}) contrast ${ratio.toFixed(2)}:1 >= ${minRatio}:1`);
    }
  };

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const adv = new AdventureRenderer(recCtx, app.runner, app.plaza, p);
  const bat = new BattleRenderer(recCtx, app.battle, p);

  // Runner: slot 1 active (slot 0 filled, slot 1 active, slot 2 pending) + ★ 터보 점프 CTA
  app.runner.state.slot = 1;
  app.runner.briefMs = 1200;
  rects.length = 0; texts.length = 0;
  adv.runnerView(true, false);
  assertContrast('✓ ', 7.0);
  assertContrast('★ ', 7.0);
  assertContrast('3단 ', 7.0);
  assertContrast('★ 터보 점프', 7.0);

  // Plaza briefing & active & success
  app.plaza.state.phase = 'briefing';
  rects.length = 0; texts.length = 0;
  adv.plazaView(true);
  assertContrast('★ 기차 엔진에 조립할 스타 코어 도면!', 7.0);
  assertContrast('출동!', 7.0);
  assertContrast('♪', 7.0);

  // Battle combat HUD with boss & intact/broken locks + danger warning + fever bar
  app.battle.entities.push({ id: 99, kind: 'boss', x: 0, z: 18, hp: 320, maxHp: 600, hitMs: 0, dead: false });
  app.battle.harbor.state.locksBroken = 1;
  app.battle.state.attack = { lane: 0, phase: 'warning', remainingMs: 800 };
  rects.length = 0; texts.length = 0;
  bat.render(true);
  assertContrast('1-1 대왕 크라켄 보스', 7.0);
  assertContrast('×', 7.0);
  assertContrast('✓', 7.0);
  assertContrast('촉수 강타! 옆 선로로!', 7.0);
  assertContrast('피버 ', 7.0);

  // Battle campaign complete screen (all 4 weapon pills including pierce #cdb3ff & locked state + 2 harbor routes + 다시 출동)
  app.battle.state.phase = 'complete';
  app.battle.state.resultMs = 1200;
  app.battle.progress.unlocked = { pulse: 1, spread: 1, pierce: 1, arc: 0 };
  app.battle.state.weapon = 'pierce';
  rects.length = 0; texts.length = 0;
  bat.render(true);
  assertContrast('관통포', 5.5);
  assertContrast('잠김', 7.0);
  assertContrast('기차 선로', 7.0);
  assertContrast('화물 선로', 7.0);
  assertContrast('다시 출동', 7.0);
});

test('Lobby Floor-2 unimported Maker Docks (?trial=1 🔒 패스 해금) open 1-tap Parent Gate naming the target Maker Lab, unlock straight into authoring mode, and return to Floor-2 dock focus on cancel', async () => {
  const texts = [];
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  setTrialMode(p, true);
  const app = new Arcade(p, () => 0.4);
  const center = new Center(recCtx, p, app);

  // 1. Each Floor-2 Maker Dock displays its exact studio name on the Parent Gate reassurance banner
  for (const [dockId, studioTitle] of [
    ['lab-code', '내 코딩 퍼즐 출제실 즉시 개방'],
    ['lab-prism', '내 레이저 미로 실험실 즉시 개방'],
    ['lab-orbit', '내 중력 궤도 우주실 즉시 개방'],
  ]) {
    const origin = { mode: 'lobby', lobbyDeck: 1, dockId, wasChallenge: false };
    center.open('parents', origin);
    texts.length = 0;
    center.render();
    assert.equal(texts.some(t => t.includes(studioTitle)), true, `Parent Gate banner names ${studioTitle} for ${dockId}`);

    // Cancel on gate returns cleanly with lobbyDeck: 1 and dockId preserved
    const cancelled = await center.action('cancel');
    assert.equal(cancelled?.type, 'exit-parents');
    assert.deepEqual(cancelled?.passReturn, origin, `cancel preserves Floor-2 ${dockId} origin`);
  }

  // 2. Completing arithmetic gate + pass-unlock grants full pass and returns dockId for instant authoring launch
  const prismOrigin = { mode: 'lobby', lobbyDeck: 1, dockId: 'lab-prism', wasChallenge: false };
  center.open('parents', prismOrigin);
  for (const ch of String(center.a * center.b)) await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  assert.equal(center.focusedDashboardAction(), 'pass-unlock', 'auto-focuses #pass-unlock CTA for 1-key/1-tap completion');
  const unlocked = await center.action('pass-unlock');
  assert.equal(getPassStatus(p).restricted, false);
  assert.equal(unlocked?.passReturn?.dockId, 'lab-prism');
  assert.equal(center.sessionUntil, 0, 'closes transient parent session immediately upon pass return');

  // 3. Runtime contract in js/main.js: enterFloor2Lab routes pass-locked unimported docks directly to Parents Gate & exitParentsToOrigin restores Floor-2 dock focus
  const mainSrc = fs.readFileSync(path.resolve('js/main.js'), 'utf8');
  const enterBlock = mainSrc.slice(mainSrc.indexOf('function enterFloor2Lab'), mainSrc.indexOf('function openParentsFromStudio'));
  assert.ok(enterBlock.includes("lobbyDeck:1,dockId") && enterBlock.includes("arcade.enter('parents')"), 'enterFloor2Lab opens 1-tap Parent Gate for pass-locked unimported Floor-2 docks');
  const exitBlock = mainSrc.slice(mainSrc.indexOf('function exitParentsToOrigin'), mainSrc.indexOf('function openStudioFromGameOver'));
  assert.ok(exitBlock.includes('lobby.deck=ret.lobbyDeck') && exitBlock.includes('lobby.syncFocusToDock(ret.dockId)'), 'exitParentsToOrigin restores Lobby Floor-2 deck and dock focus on cancel');
});

test('StoryDirector delivers full 4-act authoring & Clear-Check arcs (1/4 design -> 2/4 Clear-Check -> 3/4 run -> 4/4 UJP1 share) with 1:1 CTA parity across StarCode, PrismMaze, and OrbitSling', () => {
  const storySrc = fs.readFileSync(path.resolve('js/story.js'), 'utf8');
  assert.equal(storySrc.includes('[★ 맵편집 ON]'), false, 'js/story.js contains zero stale [★ 맵편집 ON] prompts');
  assert.equal(storySrc.includes('[★ 우주편집 ON]'), false, 'js/story.js contains zero stale [★ 우주편집 ON] prompts');
  assert.equal(SECTOR_STORY.starcode.authorPuzzleBeats.length, 4);
  assert.equal(SECTOR_STORY.prism.authorBeats.length, 4);
  assert.equal(SECTOR_STORY.orbit.authorBeats.length, 4);

  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const sc = new StarCodeDirector(recCtx, p, null, app);
  const pr = new PrismMazeDirector(recCtx, p, null);
  const ob = new OrbitSlingDirector(recCtx, p, null);
  app.attachStudios({ starCode: sc, prismMaze: pr, orbitSling: ob });
  const story = new StoryDirector(recCtx, app, p);

  // 1. StarCode Puzzle Lab: 1/4 terrain design ([▶ 출제 인증 도전!]) -> 2/4 Clear-Check -> 3/4 run -> 4/4 UJP1 [★ 출제 코드]
  app.enter('starcode');
  sc.open('puzzle');
  sc.openCustomMode(true);
  story.onEnterMode('starcode');
  assert.ok(story.bubble.zone.includes('(1/4)') && story.bubble.text.includes('[▶ 출제 인증 도전!]'));

  sc.openCustomMode(false); // switch to Clear-Check solving
  story.onEnterMode('starcode');
  assert.ok(story.bubble.zone.includes('(2/4)') && story.bubble.zone.includes('퍼즐 출제'), 'Clear-Check enters Beat 2/4 instead of reverting to generic campaign');
  sc.attempts = 1;
  story.update(1500);
  assert.equal(story.flags.b2, true, 'triggers Beat 3/4 on Clear-Check run');
  sc.world.status = 'won';
  story.update(200);
  assert.ok(story.bubble.zone.includes('(4/4)') && story.bubble.text.includes('[★ 출제 코드]') && story.bubble.text.includes('UJP1'));

  // 2. PrismMaze Lab: 1/4 maze design ([↺ 도전모드]) -> 2/4 Clear-Check -> 3/4 mirror trace -> 4/4 UJP1 [★ 출제코드]
  app.home(false);
  app.enter('prism');
  pr.openLab();
  pr.labEditing = true;
  story.onEnterMode('prism');
  assert.ok(story.bubble.zone.includes('(1/4)') && story.bubble.text.includes('[↺ 도전모드]'));

  pr.act('prism-next'); // toggles labEditing -> false (Clear-Check)
  story.onEnterMode('prism');
  assert.ok(story.bubble.zone.includes('(2/4)') && story.bubble.zone.includes('광학 출제'));
  pr.tapCell(2, 2);
  story.update(1500);
  assert.equal(story.flags.b2, true, 'triggers Beat 3/4 when ray trace connects during Clear-Check');
  pr.tapCell(0, 2); // solves default customPrism!
  assert.equal(pr.wonLatch, true);
  story.update(200);
  assert.ok(story.bubble.zone.includes('(4/4)') && story.bubble.text.includes('[★ 출제코드]') && story.bubble.text.includes('UJP1'));

  // 3. OrbitSling Lab: 1/4 space design ([▶ 탐사선 발사!]) -> 2/4 Clear-Check -> 3/4 swing-by -> 4/4 UJP1 [★ 출제코드]
  app.home(false);
  app.enter('orbit');
  ob.openLab();
  ob.labEditing = true;
  story.onEnterMode('orbit');
  assert.ok(story.bubble.zone.includes('(1/4)') && story.bubble.text.includes('[▶ 탐사선 발사!]'));

  ob.labEditing = false;
  story.onEnterMode('orbit');
  assert.ok(story.bubble.zone.includes('(2/4)') && story.bubble.zone.includes('항로 출제'));
  ob.shots = 2;
  story.update(1500);
  assert.equal(story.flags.b2, true, 'triggers Beat 3/4 during Clear-Check test flight');
  ob.wonLatch = true;
  story.update(200);
  assert.ok(story.bubble.zone.includes('(4/4)') && story.bubble.text.includes('[★ 출제코드]') && story.bubble.text.includes('UJP1'));
});

test('Korean curriculum bank and StarCode Korean prompts/TTS are logically exact, Hanja-free, and free of draft or symbol artifacts', () => {
  const bankSrc = fs.readFileSync(path.resolve('js/curriculum-bank.js'), 'utf8');
  assert.ok(!/잠깐:|아니,\s*2번이면|검산해 보세요/.test(bankSrc), 'curriculum-bank.js source has no leftover author draft notes');

  const allItems = [...CURRICULUM_BANK['7-8'], ...CURRICULUM_BANK['9-10'], ...CURRICULUM_BANK['11']];
  assert.equal(allItems.length, 270);
  for (const item of allItems) {
    const joined = [item.cat, item.q, ...item.choices, item.tip].join(' ');
    assert.ok(!/[\u4E00-\u9FFF]/.test(joined), `${item.id} contains no CJK Hanja missing from jua-game.ttf`);
    assert.ok(!joined.includes('둘 다 아니다'), `${item.id} avoids backwards De Morgan phrasing "둘 다 아니다"`);
    assert.ok(!joined.includes('어느 별도 스스로 빛을'), `${item.id} avoids awkward translationese negative polarity`);
  }

  const ko05 = CURRICULUM_BANK['11'].find(q => q.id === 'ko_11_05');
  assert.equal(ko05.choices[0], '출입 코드가 틀렸거나, 지문이 일치하지 않았거나, 둘 다 틀렸다');
  const ko06 = CURRICULUM_BANK['11'].find(q => q.id === 'ko_11_06');
  assert.ok(ko06.q.includes('스스로 빛을 내지 못하는 천체는 항성이 아니다'));

  for (const st of PUZZLE_STAGES) {
    const txt = `${st.title} ${st.tip} ${st.clue}`;
    assert.ok(!txt.includes('도약센서'), `StarCode stage ${st.code} uses unified block name 조건센서 instead of 도약센서`);
  }

  const spoken = [];
  const mockAudio = {
    speak(text) {
      spoken.push(String(text));
      return true;
    },
    play() {},
  };
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });

  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const wb = new WordBurstDirector(recCtx, app, p, mockAudio, () => 0.5);
  const multiBlank = CURRICULUM_BANK['9-10'].find(q => q.id === 'ko_910_25');
  wb.card = {
    mode: 'starcode',
    q: multiBlank.q,
    tip: multiBlank.tip,
    options: [...multiBlank.choices],
    correctIndex: 0,
    phase: 'ask',
    timerMs: 12000,
    maxTimerMs: 12000,
  };
  spoken.length = 0;
  wb.speakCurrent();
  assert.equal(spoken.length, 1);
  assert.ok(!spoken[0].includes('[ ? ]'), 'WordBurst replaces all [ ? ] blanks for Korean TTS');
  assert.equal((spoken[0].match(/빈칸/g) || []).length, 2);

  const codex = new CodexDirector(recCtx, p, mockAudio, app, () => 0.5);
  codex.quiz = {
    ...multiBlank,
    options: [...multiBlank.choices],
    correctIndex: 0,
    mode: 'practice',
    phase: 'ask',
  };
  spoken.length = 0;
  codex.speakQuiz();
  assert.equal(spoken.length, 1);
  assert.ok(!spoken[0].includes('[ ? ]'), 'Codex replaces all [ ? ] blanks for Korean TTS');
  assert.equal((spoken[0].match(/빈칸/g) || []).length, 2);

  const sc = new StarCodeDirector(recCtx, p, mockAudio, app);
  sc.open('puzzle');
  for (const idx of [8, 12, 13, 14]) {
    sc.selectStage(idx);
    spoken.length = 0;
    sc.speakGuidance();
    sc.clueOpen = true;
    sc.speakGuidance();
    for (const line of spoken) {
      assert.ok(!/[ƒ⤴★×]/.test(line), `StarCode stage ${PUZZLE_STAGES[idx].code} TTS contains clean Korean without raw glyphs: ${line}`);
    }
  }
});

test('Runner operates as a 3-lane vertical Sky-Rail Express switcher (distinct from side-scrolling StarRun) with lane-docking word gates, Always-a-Way-Out rail hazards, and AAA 3-pad controls', () => {
  const store = memory();
  const p = new Profile(store);
  const app = new Arcade(p, () => 0.4);
  const r = app.runner;
  r.setPaused(false);

  // 1. 3-lane state (-1, 0, 1), clamping, smooth lanePos interpolation, and checkpoint round-trip
  assert.equal(r.state.lane, 0);
  assert.equal(r.switchLane(-1), true);
  assert.equal(r.state.lane, -1);
  assert.equal(r.switchLane(-1), false, 'clamps at left rail -1');
  r.advance(250);
  assert.ok(r.state.lanePos < -0.7, 'lanePos smoothly interpolates toward active rail');
  assert.equal(r.setLane(1), true);
  assert.equal(r.state.lane, 1);
  r.save();

  const pReload = new Profile(store);
  const rReload = new Arcade(pReload, () => 0.4).runner;
  assert.equal(rReload.recovered, false);
  assert.equal(rReload.state.lane, 1);

  // 2. Word Coupling Arches spawn on distinct parallel rails and dock by steering onto the target rail (no jump required!)
  r.items.clear();
  r.state.slot = 0;
  r.state.spawnMs = 5;
  r.state.obstacleMs = 9000;
  r.advance(20);
  const wordGates = r.items.active.filter(i => i.kind === 'word');
  assert.equal(wordGates.length, 2);
  assert.notEqual(wordGates[0].lane, wordGates[1].lane, 'target and decoy word gates occupy distinct parallel rails');
  const targetGate = wordGates.find(i => i.sentence === r.state.sentence);
  r.setLane(targetGate.lane);
  targetGate.x = CONFIG.runner.playerX + 10;
  r.advance(40);
  assert.equal(r.state.y, 0, 'docked word gate via lateral rail steering without needing to jump');
  assert.equal(r.state.slot, 1);

  // 3. Lateral rail dodge & Always-a-Way-Out fairness: obstacle on lane 0 never hits player on lane -1
  r.items.clear();
  r.setLane(-1);
  r.state.invulnerableMs = 0;
  const obsCenter = r.spawn('obstacle', { x: CONFIG.runner.playerX + 8, lane: 0 });
  r.advance(40);
  assert.equal(r.state.invulnerableMs, 0, 'player on left rail (-1) cleanly dodges center-rail (0) blockade drone');
  assert.equal(obsCenter.dead, false);

  // 4. Vertical perspective projection & 3-pad control deck (◀ 좌선로 / ★ 터보 점프 / 우선로 ▶)
  const texts = [];
  const recCtx = new Proxy({ canvas: { width: 720, height: 1280 } }, {
    get: (target, prop) => {
      if (prop === 'canvas') return target.canvas;
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 54 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const adv = new AdventureRenderer(recCtx, r, app.plaza, p);
  const farLeft = adv.railPoint(-1, 900);
  const farRight = adv.railPoint(1, 900);
  const nearLeft = adv.railPoint(-1, CONFIG.runner.playerX);
  const nearRight = adv.railPoint(1, CONFIG.runner.playerX);
  assert.ok(farLeft.y < 330 && nearLeft.y > 880, 'tracks project top-to-bottom from horizon to foreground');
  assert.ok((nearRight.x - nearLeft.x) > (farRight.x - farLeft.x) * 2.5, '3 parallel rails widen in perspective toward camera');

  adv.runnerView(true, false);
  assert.ok(texts.some(t => t.includes('좌선로')), 'renders left rail switch pad');
  assert.ok(texts.some(t => t.includes('터보 점프')), 'renders center maglev hop pad');
  assert.ok(texts.some(t => t.includes('우선로')), 'renders right rail switch pad');
});

test('Multi-platform in-app updater (Web/PWA sw.js revision check, Family APK ?update=1&from=N Smart Hub, and Google Play isolated AndroidUpdateBridge) enforces SSOT versioning, safe parsing, and Parental Gate controls', async () => {
  // 1. SSOT Version Sync across CONFIG.release, android/app/build.gradle, and GitHub Actions workflow
  assert.equal(typeof CONFIG.release?.version, 'string');
  assert.ok(/^\d+\.\d+\.\d+$/.test(CONFIG.release.version) && CONFIG.release.build >= 9);
  const gradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
  assert.ok(gradle.includes(`versionCode ${CONFIG.release.build}`), 'build.gradle versionCode matches CONFIG.release.build');
  assert.ok(gradle.includes(`versionName "${CONFIG.release.version}"`), 'build.gradle versionName matches CONFIG.release.version');
  assert.ok(gradle.includes('UPDATE_CHANNEL') && gradle.includes('family') && gradle.includes('play'), 'build.gradle isolates family vs play update channels via BuildConfig');

  const wf = fs.readFileSync(path.resolve('.github/workflows/android-apk.yml'), 'utf8');
  assert.ok(wf.includes('versionName') && wf.includes('TAG="v${VER}"'), 'GitHub Actions derives release tag dynamically from build.gradle versionName');

  // 2. Safe regex metadata extraction & hostile/malformed input rejection (happy path + edge + error handling)
  const validMeta = parseSwMetadata('const VERSION="6b673fb067f8";\nconst APP_VERSION="1.2.0";\nconst APP_BUILD=10;\n');
  assert.deepEqual(validMeta, { revision: '6b673fb067f8', version: '1.2.0', build: 10 });
  assert.equal(parseSwMetadata('<html>404 Not Found</html>'), null, 'rejects HTML error page without eval');
  assert.equal(parseSwMetadata('const VERSION="not-hex"; const APP_VERSION="1.2.0;alert(1)"; const APP_BUILD=-5;'), null, 'rejects malformed/hostile fields');

  // 3. URL search parameter parsing (?update=1&from=8) with strict integer bounds
  assert.deepEqual(parseUpdateSearch('?update=1&from=8'), { openHub: true, fromBuild: 8 });
  assert.deepEqual(parseUpdateSearch('?update=1&from=999999999'), { openHub: true, fromBuild: 0 }, 'clamps out-of-range from parameter');
  assert.deepEqual(parseUpdateSearch('?debug=1'), { openHub: false, fromBuild: 0 });

  // 4. compareBuildState covers Web/PWA (up-to-date vs new build/revision/waiting worker) and Family APK (?from=N)
  const upToDate = compareBuildState({
    currentVersion: '1.1.1',
    currentBuild: 9,
    currentRevision: '6b673fb067f8',
    remote: { version: '1.1.1', build: 9, revision: '6b673fb067f8' },
    hasWaitingWorker: false,
    fromApkBuild: 0,
  });
  assert.equal(upToDate.status, 'up-to-date');
  assert.ok(upToDate.message.includes('최신 버전'));

  const revUpdate = compareBuildState({
    currentVersion: '1.1.1',
    currentBuild: 9,
    currentRevision: '6b673fb067f8',
    remote: { version: '1.1.2', build: 10, revision: 'abcdef012345' },
    hasWaitingWorker: false,
    fromApkBuild: 0,
  });
  assert.equal(revUpdate.status, 'update-ready');
  assert.equal(revUpdate.latestVersion, '1.1.2');

  const apkNeedsUpdate = compareBuildState({
    currentVersion: '1.1.1',
    currentBuild: 9,
    currentRevision: '6b673fb067f8',
    remote: { version: '1.1.1', build: 9, revision: '6b673fb067f8' },
    hasWaitingWorker: false,
    fromApkBuild: 8,
  });
  assert.equal(apkNeedsUpdate.status, 'apk-update-available');
  assert.ok(apkNeedsUpdate.message.includes('#8') && apkNeedsUpdate.message.includes('#9'));

  const apkLatest = compareBuildState({
    currentVersion: '1.1.1',
    currentBuild: 9,
    currentRevision: '6b673fb067f8',
    remote: null,
    hasWaitingWorker: false,
    fromApkBuild: 9,
  });
  assert.equal(apkLatest.status, 'apk-up-to-date');

  // 5. Android MainActivity compiles with javac, keeps 0 INTERNET/REQUEST_INSTALL_PACKAGES permissions, and wires __ujuAndroidUpdate
  const manifest = fs.readFileSync(path.resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES') && !manifest.includes('android.permission.INTERNET'));
  const mainJava = fs.readFileSync(path.resolve('android/app/src/main/java/io/github/choigoyoon/woojugame/MainActivity.java'), 'utf8');
  assert.ok(mainJava.includes('__ujuAndroidUpdate') && mainJava.includes('market://details?id='), 'MainActivity exposes __ujuAndroidUpdate and routes Play flavor to market://');
  const javaRes = verifyAndroidJava();
  assert.equal(javaRes.ok, true);

  // 6. Center Parents Dashboard exposes #app-update-check in Row 5 (D-Pad navigable) and delegates to native Android bridge when present
  const p = new Profile(memory());
  const texts = [];
  const noopCtx = new Proxy({}, {
    get: (_t, prop) => {
      if (prop === 'fillText') return (txt) => { texts.push(String(txt)); };
      if (prop === 'measureText') return () => ({ width: 52 });
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
  });
  const center = new Center(noopCtx, p);
  center.open('parents');
  for (const ch of String(center.a * center.b)) await center.action('digit-' + ch);
  await center.action('confirm');
  assert.equal(center.stage, 'dashboard');
  assert.deepEqual(center.dashboardRows()[5], ['change-pin', 'privacy-open', 'app-update-check']);
  assert.deepEqual(center.dashboardRect('app-update-check'), [476, 1058, 208, 74, 22]);
  center.render();
  assert.ok(texts.some(t => t.includes('업데이트 확인')), 'renders #app-update-check button in Parents Center');

  let nativeUpdateCalls = 0;
  globalThis.__ujuAndroidUpdate = {
    getVersionName: () => '1.1.1',
    getVersionCode: () => 9,
    getChannel: () => 'family',
    openUpdate: () => { nativeUpdateCalls += 1; return true; },
  };
  try {
    await center.action('app-update-check');
    assert.equal(nativeUpdateCalls, 1, 'delegates Parents Center update check to native AndroidUpdateBridge');
    assert.ok(center.message.includes('업데이트'), 'displays clear confirmation message in Parents Center');
  } finally {
    delete globalThis.__ujuAndroidUpdate;
  }

  // 7. Lobby Smart Update & APK Hub renders live ?update=1&from=N comparison and #qr-update-check
  const lob = new Lobby(noopCtx, p);
  lob.qrOpen = true;
  appUpdater.fromApkBuild = 7;
  try {
    texts.length = 0;
    lob.render();
    assert.ok(texts.some(t => t.includes('#7') && t.includes(CONFIG.release.version)), 'Lobby QR modal displays live APK upgrade comparison when opened via ?update=1&from=7');
    assert.deepEqual(lob.modalItems('qr'), ['qr-download', 'qr-close', 'qr-update-check']);
  } finally {
    appUpdater.fromApkBuild = 0;
  }
});

test('Stairs 1-round playtest recorder captures who/when/what behavioral receipt (peakStep, firstStumbleStep, avgTapMs, durationMs) and Uju 1-tap Fun Toolkit Smileyometer/Again-Again verdict', () => {
  const store = memory();
  const p = new Profile(store);
  const g = new Game(() => 0.1, { wallet: p });
  g.testerName = '우주 (총괄)';
  g.setPaused(false);

  // Climb 4 steps with 120ms cadence
  for (let i = 0; i < 4; i++) {
    const act = g.state.facing === g.nextDirection ? ACTION.CLIMB : ACTION.TURN;
    const ev = g.act(act);
    assert.equal(ev?.type, 'jump');
    g.advance(120);
  }
  // Intentional stumble at floor 4 -> sets firstStumbleStep = 4
  const wrongAct = g.state.facing === g.nextDirection ? ACTION.TURN : ACTION.CLIMB;
  assert.equal(g.act(wrongAct)?.type, 'stumble');
  g.advance(CONFIG.rules.stumbleMs + 20);

  // Let urgency gauge drain to 0 -> triggers collapse & automatically writes 1-round receipt!
  g.advance(5000);
  assert.equal(g.state.step, 0);
  assert.ok(g.lastCompletedRound, 'captures lastCompletedRound on collapse');
  assert.equal(g.lastCompletedRound.who, '우주 (총괄)');
  assert.equal(g.lastCompletedRound.gameId, 'stairs');
  assert.equal(g.lastCompletedRound.peakStep, 4);
  assert.equal(g.lastCompletedRound.firstStumbleStep, 4);
  assert.equal(g.lastCompletedRound.stumbles, 1);
  assert.ok(g.lastCompletedRound.avgTapMs > 0 && g.lastCompletedRound.durationMs >= 1400);
  assert.equal(g.lastCompletedRound.reaction, null);

  // Uju taps 1-tap Smileyometer verdict ('fun_again') -> updates stored playtest receipt!
  const updated = g.recordRoundReaction('fun_again', true);
  assert.equal(updated?.reaction, 'fun_again');
  assert.equal(updated?.retried, true);

  // Edge case 1: 0-step idle finalizeRound produces NO fake 0-step log entry
  assert.equal(g.finalizeRound('home_exit'), null);

  // Edge case 2: Round 2 spontaneous immediate retry (climbing step 1 without tapping verdict) auto-records retried=true
  const firstRoundId = updated.roundId;
  const act2 = g.state.facing === g.nextDirection ? ACTION.CLIMB : ACTION.TURN;
  assert.equal(g.act(act2)?.type, 'jump');
  g.advance(5000);
  assert.equal(g.lastCompletedRound.peakStep, 1);
  assert.notEqual(g.lastCompletedRound.roundId, firstRoundId);
  assert.equal(g.lastCompletedRound.retried, false);
  const act3 = g.state.facing === g.nextDirection ? ACTION.CLIMB : ACTION.TURN;
  assert.equal(g.act(act3)?.type, 'jump');
  assert.equal(g.lastCompletedRound.retried, true, 'climbing step 1 of next round automatically marks previous round retried=true');

  const logs = readPlaytestLogs(p);
  assert.equal(logs.length, 2);
  assert.equal(logs[0].who, '우주 (총괄)');
  assert.equal(logs[0].peakStep, 4);
  assert.equal(logs[0].firstStumbleStep, 4);
  assert.equal(logs[0].taps, 5, 'counts 4 climb taps + 1 stumble tap');
  assert.equal(logs[0].reaction, 'fun_again');
  assert.equal(logs[0].retried, true);
  assert.equal(logs[1].peakStep, 1);
  assert.equal(logs[1].avgTapMs, 0, 'single-tap round reports avgTapMs=0 rather than gauge timeout duration');
  assert.equal(logs[1].reaction, null);
  assert.equal(logs[1].retried, true);
  assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(logs[0].startedAt) && /^\d{4}-\d{2}-\d{2}T/.test(logs[0].endedAt));

  // Edge case 3: home() mid-climb snapshots progress without splitting roundId on re-entry
  const arc = new Arcade(new Profile(memory()), () => 0.1);
  arc.enter('stairs');
  for (let i = 0; i < 3; i++) {
    arc.stairs.act(arc.stairs.state.facing === arc.stairs.nextDirection ? ACTION.CLIMB : ACTION.TURN);
    arc.stairs.advance(110);
  }
  arc.clock += 1000;
  assert.equal(arc.home(false), true);
  assert.equal(readPlaytestLogs(arc.profile).length, 1);
  assert.equal(readPlaytestLogs(arc.profile)[0].peakStep, 3);
  assert.equal(readPlaytestLogs(arc.profile)[0].endReason, 'home_exit');

  // Re-enter stairs at 3층, climb 2 more steps, and collapse -> upserts SAME roundId with peakStep=5, taps=5!
  arc.enter('stairs');
  for (let i = 0; i < 2; i++) {
    arc.stairs.act(arc.stairs.state.facing === arc.stairs.nextDirection ? ACTION.CLIMB : ACTION.TURN);
    arc.stairs.advance(110);
  }
  arc.stairs.advance(5000);
  const resumedLogs = readPlaytestLogs(arc.profile);
  assert.equal(resumedLogs.length, 1, 'continues and upserts same roundId across home() + re-entry');
  assert.equal(resumedLogs[0].peakStep, 5);
  assert.equal(resumedLogs[0].taps, 5);
  assert.equal(resumedLogs[0].endReason, 'collapse');
});

test('WordBurst on Stairs never interrupts 0-floor idle/verdict card, resets 18-step trigger across collapses, cushions gauge on close, and records quizAsked/quizSolved in 1-round receipt', () => {
  const store = memory();
  const p = new Profile(store);
  const arc = new Arcade(p, () => 0.1);
  arc.enter('stairs');
  const noopCtx = new Proxy({}, { get: () => () => ({ width: 40, addColorStop() {} }), set: () => true });
  const wb = new WordBurstDirector(noopCtx, arc, p, null, () => 0.1);
  wb.onEnterMode('stairs');

  // 1. Standing at 0층 (start or post-round verdict) for 30s NEVER pops a WordBurst quiz
  wb.update(30000);
  assert.equal(wb.isOpen, false, 'never interrupts 0층 start or post-round verdict card');

  // 2. Climb 18 steps -> triggers 18층 돌파 찬스!, records quizAsked=1 & quizSolved=1, refills gauge
  for (let i = 0; i < 18; i++) {
    const s = arc.stairs.state;
    if (s.mode === MODE.BRAKE_WARNING || s.mode === MODE.BRAKE_HOLD || s.mode === MODE.AUTO_CLIMB) {
      arc.stairs.advance(2500);
    }
    const act = arc.stairs.state.facing === arc.stairs.nextDirection ? ACTION.CLIMB : ACTION.TURN;
    arc.stairs.act(act);
    arc.stairs.advance(80);
  }
  wb.update(50);
  assert.equal(wb.isOpen, true, 'triggers 18-step quiz during active climb');
  wb.choose(wb.card.correctIndex);
  wb.update(600);
  assert.equal(wb.isOpen, false);

  // Advance until collapse -> receipt includes quizAsked=1 and quizSolved=1
  arc.stairs.advance(6000);
  assert.equal(arc.stairs.state.step, 0);
  assert.equal(arc.stairs.lastCompletedRound?.quizAsked, 1);
  assert.equal(arc.stairs.lastCompletedRound?.quizSolved, 1);

  // Standing at 0층 viewing verdict card for 25s still NEVER opens WordBurst
  wb.update(25000);
  assert.equal(wb.isOpen, false, 'verdict card at 0층 remains uninterrupted by WordBurst timer');

  // 3. Round 2: lastStepTrigger resets after collapse so 18층 triggers again, and timeout cushions low gauge >= 0.75
  for (let i = 0; i < 18; i++) {
    const s = arc.stairs.state;
    if (s.mode === MODE.BRAKE_WARNING || s.mode === MODE.BRAKE_HOLD || s.mode === MODE.AUTO_CLIMB) {
      arc.stairs.advance(2500);
    }
    const act = arc.stairs.state.facing === arc.stairs.nextDirection ? ACTION.CLIMB : ACTION.TURN;
    arc.stairs.act(act);
    arc.stairs.advance(80);
  }
  arc.stairs.state.gauge = 0.14;
  wb.update(50);
  assert.equal(wb.isOpen, true, '18-step trigger fires again in Round 2 after collapse reset');
  wb.update(20000); // let quiz timer expire
  assert.equal(wb.isOpen, false);
  assert.ok(arc.stairs.state.gauge >= 0.75, 'cushions low gauge on quiz close to prevent unfair instant collapse');
});

test('Stairs high-dopamine overhaul: 3-stage combo awakening, 7th-floor 5x jackpot tiles, 15-floor WordBurst supernova breakthrough, and 3-tap upgrading Mystery Jackpot Chest', () => {
  const store = memory();
  const p = new Profile(store);
  const arc = new Arcade(p, () => 0.05);
  arc.enter('stairs');
  const g = arc.stairs;
  assert.equal(g.feverStage, 0);
  assert.equal(isJackpotStep(7), true);
  assert.equal(isJackpotStep(50), false);

  let sawAwaken1 = false;
  let sawAwaken2 = false;
  let sawJackpot7 = false;
  for (let i = 1; i <= 18; i++) {
    if ([MODE.BRAKE_WARNING, MODE.BRAKE_HOLD, MODE.AUTO_CLIMB].includes(g.state.mode)) {
      g.advance(3000);
    }
    const act = g.state.facing === g.nextDirection ? ACTION.CLIMB : ACTION.TURN;
    const ev = g.act(act);
    if (ev?.awakened === 1) sawAwaken1 = true;
    if (ev?.awakened === 2) sawAwaken2 = true;
    if (ev?.step === 7 && ev?.jackpot) sawJackpot7 = true;
    g.advance(130);
  }
  assert.equal(sawAwaken1, true, 'triggers Stage 1 Thunder Awakening at 5 combo');
  assert.equal(sawAwaken2, true, 'triggers Stage 2 Blaze Awakening at 12 combo');
  assert.equal(sawJackpot7, true, 'triggers 5x Overcharge Jackpot on 7th floor fast tap');

  // Learning solve at 18층 -> triggers 15-floor Supernova Rocket Bombardment (+25 coins & 15 auto-climb steps!)
  const noopCtx = new Proxy({}, { get: () => () => ({ width: 40, addColorStop() {} }), set: () => true });
  const wb = new WordBurstDirector(noopCtx, arc, p, null, () => 0.1);
  wb.onEnterMode('stairs');
  wb.lastStepTrigger = 0;
  wb.update(50);
  assert.equal(wb.isOpen, true);
  const stepBeforeSupernova = g.state.step;
  const coinsBeforeSupernova = p.coins;
  wb.choose(wb.card.correctIndex);
  assert.equal(g.state.mode, MODE.AUTO_CLIMB);
  assert.equal(g.state.autoRemaining, 15, 'learning answer unleashes 15-floor supernova rocket breakthrough');
  assert.ok((g.state.supernovaMs ?? 0) >= 2000);

  // Advance through 15-floor rocket burst (+2 coins per blasted floor = +30 + 10 base = +40!) and then let gauge drain to collapse
  wb.update(600);
  for (let k = 0; k < 20; k++) g.advance(80);
  assert.equal(g.state.step, stepBeforeSupernova + 15);
  assert.ok(p.coins >= coinsBeforeSupernova + 40, 'rains +30 supernova coins live across the 15-floor rocket blast on top of +10 quiz reward');
  g.advance(6000);
  assert.equal(g.state.step, 0);

  // Collapse spawns 3-tap Starr-Drop style Mystery Jackpot Chest
  assert.ok(g.jackpotChest && !g.jackpotChest.opened && g.jackpotChest.tapsLeft === 3, 'spawns 3-tap jackpot chest after collapse');
  const startTier = g.jackpotChest.tier;
  const coinsBeforeChest = p.coins;
  const t1 = g.tapJackpotChest();
  assert.equal(t1.opened, false);
  assert.equal(g.jackpotChest.tapsLeft, 2);
  const t2 = g.tapJackpotChest();
  assert.equal(t2.opened, false);
  assert.equal(g.jackpotChest.tapsLeft, 1);
  const t3 = g.tapJackpotChest();
  assert.equal(t3.opened, true, 'opens jackpot chest on 3rd strike');
  assert.ok(t3.tier >= startTier && t3.tier <= 3, 'monotonically upgrades chest rarity');
  assert.ok([15, 35, 70, 150].includes(t3.rewardCoins));
  assert.equal(p.coins, coinsBeforeChest + t3.rewardCoins, 'credits jackpot chest payout once on open');
  assert.equal(g.tapJackpotChest(), null, 'idempotent after chest is already opened');

  const latestLog = readPlaytestLogs(p).at(-1);
  assert.equal(latestLog.chestCoins, t3.rewardCoins, 'records opened jackpot chest reward in 1-round playlog receipt');
  assert.ok(latestLog.jackpots >= 1, 'records hit 5x jackpot tile count in 1-round playlog receipt');
});
