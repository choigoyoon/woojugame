import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile } from '../js/profile.js';
import { Arcade } from '../js/arcade.js';
import { StoryDirector, PROLOGUE_PANELS, EPILOGUE_PANELS, SECTOR_STORY, restorationStatus } from '../js/story.js';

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

test('StoryDirector steps through 4 Prologue panels, 4 Epilogue panels, and triggers live Boss speech bubbles', () => {
  const p = new Profile(memory());
  const app = new Arcade(p, () => 0.4);
  const ctx = { save(){}, restore(){}, beginPath(){}, roundRect(){}, fill(){}, stroke(){}, ellipse(){}, arc(){}, clip(){}, translate(){}, scale(){}, fillText(){}, strokeText(){}, measureText: () => ({ width: 50 }), createLinearGradient: () => ({ addColorStop(){} }), fillRect(){} };
  const dir = new StoryDirector(ctx, app, p);

  assert.equal(PROLOGUE_PANELS.length, 4);
  assert.equal(EPILOGUE_PANELS.length, 4);
  assert.equal(Object.keys(SECTOR_STORY).length, 8);

  dir.open('prologue');
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(dir.act('story-next'), { type: 'select' });
  }
  assert.equal(dir.page, 3);
  assert.deepEqual(dir.act('story-next'), { type: 'close-story' });

  dir.act('story-tab-epilogue');
  assert.equal(dir.chapter, 'epilogue');
  assert.equal(dir.page, 0);

  // Live Boss Cut-in Speech Bubble in GalaxyShooter
  app.enter('shooter');
  dir.onEnterMode('shooter');
  assert.equal(dir.bubble.speaker, '특공대 우주');
  app.shooter.spawnBoss();
  dir.update(50);
  assert.equal(dir.bubble.speaker, '폭주 모선 함장');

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
