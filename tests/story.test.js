import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../js/profile.js';
import { Arcade } from '../js/arcade.js';
import { StoryDirector, PROLOGUE_PANELS, EPILOGUE_PANELS, SECTOR_EPISODES, CHAPTER_TABS, SECTOR_STORY, restorationStatus } from '../js/story.js';

const memory = () => {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('Arcade enters Story Theater cleanly and returns to Lobby without affecting 8 play modes', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  assert.equal(app.enter('story'), true);
  assert.equal(app.mode, 'story');
  assert.equal(app.home(false), true);
  assert.equal(app.mode, 'lobby');
});

test('StoryDirector provides 10 omnibus chapters (40 scenes) and launches sectors from Act 4', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const ctx = { save(){}, restore(){}, beginPath(){}, roundRect(){}, fill(){}, stroke(){}, ellipse(){}, arc(){}, clip(){}, translate(){}, scale(){}, fillText(){}, strokeText(){}, measureText: () => ({ width: 50 }), createLinearGradient: () => ({ addColorStop(){} }), fillRect(){} };
  const dir = new StoryDirector(ctx, app, p);

  assert.equal(PROLOGUE_PANELS.length, 4);
  assert.equal(EPILOGUE_PANELS.length, 4);
  assert.equal(CHAPTER_TABS.length, 10);
  assert.equal(Object.keys(SECTOR_EPISODES).length, 8);
  assert.equal(Object.keys(SECTOR_STORY).length, 12);
  assert.equal(SECTOR_STORY.starrun.beats.length, 4);
  assert.equal(SECTOR_STORY.starcode.beats.length, 4);
  assert.equal(SECTOR_STORY.prism.beats.length, 4);
  assert.equal(SECTOR_STORY.orbit.beats.length, 4);

  for (const mode of Object.keys(SECTOR_EPISODES)) {
    assert.equal(SECTOR_EPISODES[mode].length, 4, `${mode} episode has 4 acts`);
    assert.equal(SECTOR_STORY[mode].beats.length, 4, `${mode} live story has 4 stages`);
    dir.act('story-ch-' + mode);
    assert.equal(dir.chapter, mode);
    for (let i = 0; i < 3; i++) {
      assert.deepEqual(dir.act('story-next'), { type: 'select' });
    }
    assert.deepEqual(dir.act('story-next'), { type: 'launch-mode', mode });
  }

  dir.open('prologue');
  for (let i = 0; i < 3; i++) assert.deepEqual(dir.act('story-next'), { type: 'select' });
  assert.deepEqual(dir.act('story-next'), { type: 'close-story' });
});

test('All 8 games progress through 4-stage live guardian & hero dialogue arcs', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const ctx = { save(){}, restore(){}, beginPath(){}, roundRect(){}, fill(){}, stroke(){}, ellipse(){}, arc(){}, clip(){}, translate(){}, scale(){}, fillText(){}, strokeText(){}, measureText: () => ({ width: 50 }), createLinearGradient: () => ({ addColorStop(){} }), fillRect(){} };
  const dir = new StoryDirector(ctx, app, p);

  // Sector 3: GalaxyShooter strict causal 4-stage arc with Captain Xenon (never 4/4 before boss defeat!)
  app.enter('shooter');
  dir.onEnterMode('shooter');
  assert.equal(dir.bubble.speaker, '특공대 우주');
  app.shooter.state.score = 260;
  app.shooter.best = 320;
  dir.update(1500);
  assert.doesNotMatch(dir.bubble.zone, /4\/4/, '4/4 must not fire before Boss Xenon is defeated');
  assert.equal(restorationStatus(app, p).done.shooter, false, 'small fighter score alone must not mark Sector 3 restored');
  app.shooter.spawnBoss();
  dir.update(50);
  assert.equal(dir.bubble.speaker, '외계 함장 제논');
  app.shooter.state.wave = 2;
  dir.update(1500);
  assert.equal(dir.bubble.speaker, '외계 함장 제논');
  assert.match(dir.bubble.zone, /4\/4/);

  // Sector 4: StarSurvivor strict causal 4-stage arc with Golem Moss (never 4/4 on early slime score alone!)
  app.clock += 1000;
  assert.equal(app.home(false), true);
  assert.equal(app.enter('survivor'), true);
  dir.onEnterMode('survivor');
  app.survivor.state.score = 225;
  app.survivor.state.kills = 9;
  dir.update(1500);
  assert.doesNotMatch(dir.bubble.zone, /4\/4/, '4/4 must not fire before Golem Moss is purified or Lv.4');
  app.survivor.state.eliteKills = 1;
  dir.update(1500);
  assert.match(dir.bubble.zone, /4\/4/);

  // Track 8-Sector Galaxy Restoration Status (Sector 3 requires Boss Xenon defeat, not small fighter score!)
  app.merge.best = 300;
  app.breaker.best = 300;
  app.shooter.maxWave = 2;
  app.survivor.best = 300;
  p.data.progress.battle.cleared = 3;
  p.data.progress.stairs.cleared = 1;
  p.data.progress.runner.cleared = 1;
  p.data.progress.plaza.cleared = 1;
  const st = restorationStatus(app, p);
  assert.equal(st.count, 8);
  assert.equal(st.complete, true);
});

test('All 8 sector restorations survive a fresh Profile + Arcade reload from storage', () => {
  const store = memory();
  const p1 = new Profile(store);
  const app1 = new Arcade(p1, () => 0.2);

  // Clear Sectors 1-4 via real game progression methods
  app1.enter('merge');
  app1.merge.state.currentTier = 3;
  app1.merge.state.nextTier = 3;
  app1.merge.drop(360);
  for (let i = 0; i < 65; i++) app1.merge.advance(25);
  app1.merge.drop(360);
  for (let i = 0; i < 65; i++) app1.merge.advance(25);
  app1.clock += 1000; app1.home(false);

  app1.enter('breaker');
  for (const b of app1.breaker.bricks) b.hp = 0;
  app1.breaker.advance(25);
  app1.clock += 1000; app1.home(false);

  app1.enter('shooter');
  app1.shooter.spawnBoss();
  const boss = app1.shooter.enemies.find(e => e.kind === 'boss');
  boss.x = app1.shooter.state.x; boss.y = app1.shooter.state.y - 100; boss.hp = 5;
  for (let i = 0; i < 15; i++) app1.shooter.advance(20);
  app1.clock += 1000; app1.home(false);

  app1.enter('survivor');
  for (let i = 0; i < 14; i++) app1.survivor.gems.push({ x: app1.survivor.state.x, y: app1.survivor.state.y - 20, value: 3, kind: 'xp' });
  for (let i = 0; i < 10; i++) app1.survivor.advance(20);
  app1.clock += 1000; app1.home(false);

  // Clear Sector 6 via 26-step climb (persisted even before step-50 puzzle!)
  app1.enter('stairs');
  while (app1.stairs.state.step < 26) {
    if (app1.stairs.state.mode === 'playing') {
      if (app1.stairs.state.facing !== app1.stairs.nextDirection) app1.stairs.act('turn');
      app1.stairs.act('climb');
    } else {
      app1.stairs.advance(500);
    }
  }
  app1.clock += 1000; app1.home(false);

  // Clear Sectors 5, 7, 8
  p1.data.progress.battle.cleared = 3;
  p1.data.progress.runner.cleared = 1;
  p1.data.progress.plaza.cleared = 1;
  p1.save();

  assert.equal(restorationStatus(app1, p1).count, 8);

  // Simulate full browser reload (F5): brand-new Profile & Arcade reading from same storage!
  const p2 = new Profile(store);
  const app2 = new Arcade(p2, () => 0.2);
  const reloaded = restorationStatus(app2, p2);
  assert.equal(reloaded.count, 8, 'all 8 sectors stay restored after reload');
  assert.equal(reloaded.complete, true);
  assert.ok(app2.merge.best >= 150);
  assert.ok(app2.breaker.best >= 250);
  assert.ok(app2.shooter.best >= 1000);
  assert.ok(app2.survivor.maxLevel >= 3);
  assert.ok(app2.stairs.state.best >= 26);
});
