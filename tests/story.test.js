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
  assert.equal(Object.keys(SECTOR_STORY).length, 8);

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

  // Sector 3: GalaxyShooter 4-stage arc with Captain Xenon
  app.enter('shooter');
  dir.onEnterMode('shooter');
  assert.equal(dir.bubble.speaker, '특공대 우주');
  dir.update(1500);
  app.shooter.spawnBoss();
  dir.update(50);
  assert.equal(dir.bubble.speaker, '외계 함장 제논');
  app.shooter.state.wave = 2;
  dir.update(1500);
  assert.equal(dir.bubble.speaker, '외계 함장 제논');
  assert.match(dir.bubble.zone, /4\/4/);

  // Track 8-Sector Galaxy Restoration Status
  app.merge.best = 300;
  app.breaker.best = 300;
  app.shooter.best = 300;
  app.survivor.best = 300;
  p.data.progress.battle.cleared = 3;
  p.data.progress.stairs.cleared = 1;
  p.data.progress.runner.cleared = 1;
  p.data.progress.plaza.cleared = 1;
  const st = restorationStatus(app, p);
  assert.equal(st.count, 8);
  assert.equal(st.complete, true);
});
