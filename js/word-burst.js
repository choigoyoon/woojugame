import { Art, accessibleBadgeFill } from './art.js';
import { CONFIG, MODE } from './config.js';
import { PLAY_MODES } from './arcade.js';
import { CURRICULUM_BANK, SUBJECT_META, selectAdaptiveQuestion, recordCurriculumResult } from './curriculum.js';
import { getActivePet, recordDailyEvent } from './progression.js';
import { drawSpriteFit, ensureSprites } from './sprites.js';

export const WORD_BANK = Object.freeze({
  '7-8': Object.freeze(CURRICULUM_BANK['7-8'].filter(q => q.subject === 'korean').slice(0, 24)),
  '9-10': Object.freeze(CURRICULUM_BANK['9-10'].filter(q => q.subject === 'korean').slice(0, 24)),
  '11': Object.freeze(CURRICULUM_BANK['11'].filter(q => q.subject === 'korean').slice(0, 24)),
});

export const BURST_REWARDS = Object.freeze({
  starcode: { badge: '알고리즘 통찰 찬스', rewardText: '보너스 코인 + 코딩 공방 응원 에너지 충전!' },
  prism: { badge: '프리즘 광학 통찰 찬스', rewardText: '보너스 코인 + 발사기 광선 가이드 공명!' },
  orbit: { badge: '스윙바이 항법 통찰 찬스', rewardText: '보너스 코인 + 천체 중력장 에너지 충전!' },
  starrun: { badge: '별바다 광속 질주 필살기', rewardText: '생명 회복 + 거대 광속 질주 + 별조각 1개 즉시 획득!' },
  merge: { badge: '중력 정화 필살기', rewardText: '잔해 행성 3개 소멸 + 푸른지구 충전!' },
  breaker: { badge: '프리즘 멀티볼 필살기', rewardText: '관통 파이어볼 + 와이드 패들 + 볼 2개 추가!' },
  shooter: { badge: '전탄 유도 미사일 필살기', rewardText: '무기 강화 + 실드 충전 + 유도탄 8발 발사!' },
  survivor: { badge: '초신성 낙뢰 필살기', rewardText: '태양광 충격파 + 6연속 번개 + 체력·경험치!' },
  battle: { badge: '분대 증원 피버 필살기', rewardText: '지원군 +4명 합류 + 스타 피버 화력 폭주!' },
  stairs: { badge: '15층 초신성 폭격 돌파', rewardText: '궤도 레이저 폭격 + 15계단 초광속 무적 돌파 (+30코인 폭우)!' },
  runner: { badge: '도킹 부스터 합체 찬스', rewardText: '객차 부스터 1단 즉시 장착 (또는 황금 질주)!' },
  plaza: { badge: '스타 자석 레이더 찬스', rewardText: '목표 부품 1개 즉시 자석 수거 + 가속!' },
});

function wrapLines(text, maxChars = 25) {
  const safe = text.replace(/\[\s*\?\s*\]/g, '[\u00A0?\u00A0]');
  const words = safe.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= 3) return lines;
  return [lines[0], lines[1], lines.slice(2).join(' ')];
}

const BURST_KEY_GUARD_MS = 380;
const BURST_DIGIT_GUARD_MS = 240;
const BURST_MOVE_GUARD_MS = 180;

export class WordBurstDirector {
  constructor(ctx, arcade, profile, audio = null, random = Math.random) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.audio = audio;
    this.random = random;
    this.card = null;
    this.cooldownMs = 15500;
    this.lastStepTrigger = 0;
    this.bossTriggeredWave = -1;
    this.deckState = { key: '', queue: [] };
    this.studios = null;
    ensureSprites();
  }

  attachStudios(studios = null) {
    this.studios = studios;
    return this;
  }

  get isOpen() {
    return Boolean(this.card);
  }

  cushionStairsGauge(minGauge = 0.78) {
    const s = this.arcade?.stairs?.state;
    if (s && s.step > 0) s.gauge = Math.max(s.gauge, minGauge);
  }

  close() {
    if (this.card) {
      if (this.card.mode === 'stairs') this.cushionStairsGauge(this.card.phase === 'win' ? 1 : 0.78);
      this.cooldownMs = Math.max(this.cooldownMs, 18500);
    }
    this.card = null;
  }

  onEnterMode(mode) {
    this.card = null;
    this.cooldownMs = mode === 'stairs' ? 14000 : 15500;
    this.lastStepTrigger = mode === 'stairs' ? (this.arcade?.stairs?.state?.step ?? 0) : 0;
    this.bossTriggeredWave = -1;
  }

  nextQuestion() {
    return selectAdaptiveQuestion(this.profile, this.deckState, this.random);
  }

  open(mode, reason = '필살기 찬스') {
    if (!PLAY_MODES.includes(mode) || this.card) return false;
    const q = this.nextQuestion();
    const spec = BURST_REWARDS[mode] ?? BURST_REWARDS.merge;
    const pet = getActivePet(this.profile);
    const limitMs = (q.band === '7-8' ? 15000 : 12000) + (pet === 'pico' ? 3000 : 0);
    this.card = {
      mode,
      reason: q.isReview ? '★ 오답 복습 필살기 찬스!' : reason,
      badge: spec.badge,
      rewardText: spec.rewardText,
      ...q,
      phase: 'ask',
      wrongIndex: -1,
      triedWrong: [],
      interacted: false,
      outsideTaps: 0,
      openMs: 0,
      cursorActive: false,
      focusTarget: 'burst-0',
      timerMs: limitMs,
      maxTimerMs: limitMs,
      winMs: 0,
    };
    if (mode === 'stairs') this.arcade?.stairs?.recordRoundQuiz?.(false);
    this.audio?.speak(q.q.replace(/\[\s*\?\s*\]/g, '빈칸'), 'friend');
    return true;
  }

  validChoiceTargets() {
    const c = this.card;
    if (!c) return ['burst-0'];
    const valid = [0, 1, 2].filter(i => !(c.triedWrong ?? []).includes(i) && i !== c.wrongIndex);
    return (valid.length > 0 ? valid : [c.correctIndex ?? 0]).map(i => `burst-${i}`);
  }

  focusOrder() {
    return [...this.validChoiceTargets(), 'burst-tts'];
  }

  syncFocusTarget(fromWrongIdx = -1) {
    const c = this.card;
    if (!c) return 'burst-0';
    const choices = this.validChoiceTargets();
    const all = [...choices, 'burst-tts'];
    if (fromWrongIdx >= 0) {
      for (let step = 1; step <= 3; step++) {
        const cand = `burst-${(fromWrongIdx + step) % 3}`;
        if (choices.includes(cand)) {
          c.focusTarget = cand;
          return c.focusTarget;
        }
      }
    }
    if (!all.includes(c.focusTarget)) {
      c.focusTarget = choices[0] ?? 'burst-0';
    }
    return c.focusTarget;
  }

  focusRect(target) {
    if (target === 'burst-tts') return [582, 278, 56, 52, 16];
    if (/^burst-[0-2]$/.test(target ?? '')) {
      const i = Number(target.slice(6));
      return [76, 532 + i * 102, 568, 88, 22];
    }
    return null;
  }

  speakFocusedTarget() {
    const c = this.card;
    if (!c) return false;
    c.timerMs = Math.max(c.timerMs, 9000);
    if (c.focusTarget === 'burst-tts') return this.speakCurrent();
    if (/^burst-[0-2]$/.test(c.focusTarget ?? '')) {
      const idx = Number(c.focusTarget.slice(6));
      const opt = c.options?.[idx];
      if (opt) return Boolean(this.audio?.speak(`${idx + 1}번, ${opt}`, 'friend'));
    }
    return false;
  }

  handleInput(action = '', recordId = '') {
    const c = this.card;
    if (!c || c.phase === 'win') return { type: 'noop', handled: false };
    const isKey = typeof recordId === 'string' && recordId.startsWith('key:');
    if (!isKey) {
      if (action === 'burst-tts') return { type: 'tts', handled: true };
      if (/^burst-[0-2]$/.test(action)) return { type: 'choose', index: Number(action.slice(6)), handled: true };
      return { type: 'noop', handled: false };
    }
    const openMs = c.openMs ?? 0;
    const isActKey = recordId === 'key:Space' || recordId === 'key:Enter';
    this.syncFocusTarget();
    if (action === 'burst-tts' || action === 'digit-0' || action === 'turn') {
      c.cursorActive = true;
      if (openMs < BURST_KEY_GUARD_MS) return { type: 'guard', handled: true };
      return { type: 'tts', handled: true };
    }
    if (/^digit-[1-3]$/.test(action)) {
      const idx = Number(action.slice(6)) - 1;
      c.cursorActive = true;
      if (openMs < BURST_DIGIT_GUARD_MS) return { type: 'guard', handled: true };
      const cand = `burst-${idx}`;
      if (this.validChoiceTargets().includes(cand)) c.focusTarget = cand;
      return { type: 'choose', index: idx, handled: true };
    }
    if (isActKey) {
      c.cursorActive = true;
      if (openMs < BURST_KEY_GUARD_MS) return { type: 'guard', handled: true };
      if (c.focusTarget === 'burst-tts') return { type: 'tts', handled: true };
      if (/^burst-[0-2]$/.test(c.focusTarget)) {
        return { type: 'choose', index: Number(c.focusTarget.slice(6)), handled: true };
      }
      return { type: 'guard', handled: true };
    }
    if (['up', 'down', 'left', 'right'].includes(action)) {
      c.cursorActive = true;
      if (openMs < BURST_MOVE_GUARD_MS) return { type: 'guard', handled: true };
      if (action === 'left' || action === 'right') {
        const choices = this.validChoiceTargets();
        const cur = Math.max(0, choices.indexOf(c.focusTarget));
        const next = action === 'right' ? (cur + 1) % choices.length : (cur + choices.length - 1) % choices.length;
        c.focusTarget = choices[next];
      } else {
        const all = this.focusOrder();
        const cur = Math.max(0, all.indexOf(c.focusTarget));
        const next = action === 'down' ? (cur + 1) % all.length : (cur + all.length - 1) % all.length;
        c.focusTarget = all[next];
      }
      this.speakFocusedTarget();
      return { type: 'focus', focusTarget: c.focusTarget, handled: true };
    }
    return { type: 'noop', handled: false };
  }

  onOutsideTap(point) {
    const c = this.card;
    if (!c || c.phase !== 'ask' || c.interacted || !point || point.y <= 960) return false;
    if (c.maxTimerMs - c.timerMs < 650) return false;
    c.outsideTaps += 1;
    if (c.outsideTaps >= 3) {
      if (c.mode === 'stairs') this.cushionStairsGauge(0.78);
      this.card = null;
      this.cooldownMs = 18500;
      return true;
    }
    return false;
  }

  speakCurrent() {
    if (!this.card) return false;
    this.card.interacted = true;
    this.card.timerMs = Math.max(this.card.timerMs, 9000);
    const qTxt = this.card.q.replace(/\[\s*\?\s*\]/g, '빈칸');
    const text = this.card.phase === 'hint' && this.card.tip ? `${qTxt}. 생각 단서. ${this.card.tip}` : qTxt;
    return Boolean(this.audio?.speak(text, 'friend'));
  }

  choose(index) {
    const c = this.card;
    if (!c || c.phase === 'win' || ![0, 1, 2].includes(index)) return null;
    c.interacted = true;
    if (index === c.correctIndex) {
      const firstTry = c.phase === 'ask';
      let overcameReview = Boolean(c.isReview) && firstTry;
      if (firstTry) {
        const res = recordCurriculumResult(this.profile, c.id, true);
        overcameReview = overcameReview || res.overcameReview;
      }
      recordDailyEvent(this.profile, 'burst', 1);
      if (c.mode === 'stairs') this.arcade?.stairs?.recordRoundQuiz?.(true);
      c.phase = 'win';
      c.winMs = 520;
      const pet = getActivePet(this.profile);
      const petBonus = pet === 'pico' ? 4 : pet === 'goldbot' ? 5 : 0;
      const baseCoins = firstTry ? (overcameReview ? 15 : 10) : 4;
      const bonusCoins = baseCoins + petBonus;
      this.profile?.credit(bonusCoins);
      const fx = this.applyModeUltimate(c.mode, firstTry);
      const calloutTxt = overcameReview ? `★ 약점 완벽 극복! ${c.badge}!` : `★ 정답! ${c.badge}!`;
      return { type: 'power-up', coins: bonusCoins, firstTry, overcameReview, callout: [calloutTxt, '#fde047'], ...fx };
    }
    if (!Array.isArray(c.triedWrong)) c.triedWrong = [];
    if (!c.triedWrong.includes(index)) c.triedWrong.push(index);
    if (c.phase === 'ask') {
      recordCurriculumResult(this.profile, c.id, false);
      c.phase = 'hint';
      c.wrongIndex = index;
      c.timerMs = Math.max(c.timerMs, 15000);
      this.syncFocusTarget(index);
      if (c.tip) this.audio?.speak(c.tip, 'friend');
      return { type: 'puzzle-miss' };
    }
    c.wrongIndex = index;
    c.timerMs = Math.max(c.timerMs, 12000);
    this.syncFocusTarget(index);
    return { type: 'puzzle-miss' };
  }

  applyModeUltimate(mode, fullPower = true) {
    const a = this.arcade;
    if (!a) return {};
    if (mode === 'starcode') {
      const sc = this.studios?.starCode;
      if (sc) {
        sc.clueOpen = true;
        sc.clueLockedMs = 0;
      }
      if (fullPower) this.profile?.credit(6);
      return { x: 360, y: 520 };
    }
    if (mode === 'prism') {
      const pr = this.studios?.prismMaze;
      if (pr) {
        pr.grantUltimateHint?.();
        pr.clueOpen = true;
        pr.clueLockedMs = 0;
      }
      return { x: 360, y: 580 };
    }
    if (mode === 'orbit') {
      const ob = this.studios?.orbitSling;
      if (ob) {
        ob.grantUltimateHint?.();
        ob.clueOpen = true;
        ob.clueLockedMs = 0;
      }
      return { x: 360, y: 580 };
    }
    if (mode === 'starrun') {
      const g = a.starrun, s = g.state;
      s.energy = Math.min(s.maxEnergy, s.energy + (fullPower ? 30 : 18));
      s.blastMs = Math.max(s.blastMs, fullPower ? 4200 : 2400);
      if (fullPower) s.giantMs = Math.max(s.giantMs, 4600);
      s.magnetMs = Math.max(s.magnetMs, fullPower ? 4800 : 2800);
      s.score += fullPower ? 220 : 90;
      g.best = s.best = Math.max(g.best, s.score);
      g.collectShard(220, 740);
      return { x: 220, y: 740 };
    }
    if (mode === 'merge') {
      const g = a.merge, s = g.state;
      let cleared = 0;
      for (let i = g.orbs.length - 1; i >= 0 && cleared < (fullPower ? 3 : 1); i--) {
        if (g.orbs[i].tier <= 2) {
          const o = g.orbs.splice(i, 1)[0];
          cleared += 1;
          g.pops.push({ x: o.x, y: o.y, r: o.r * 1.2, color: '#2dd4bf', text: '★정화!', life: 480 });
        }
      }
      if (fullPower) s.currentTier = Math.max(s.currentTier, 3);
      s.score += fullPower ? 220 : 80;
      g.best = s.best = Math.max(g.best, s.score);
      return { x: 360, y: 540 };
    }
    if (mode === 'breaker') {
      const g = a.breaker, s = g.state;
      s.fireMs = Math.max(s.fireMs, fullPower ? 6000 : 3200);
      s.wideMs = Math.max(s.wideMs, fullPower ? 7500 : 4000);
      g.spawnBall(s.paddleX, 1040, -250, -640);
      if (fullPower) g.spawnBall(s.paddleX, 1040, 250, -640);
      s.score += fullPower ? 200 : 80;
      g.best = s.best = Math.max(g.best, s.score);
      return { x: s.paddleX, y: 980 };
    }
    if (mode === 'shooter') {
      const g = a.shooter, s = g.state;
      if (fullPower) s.power = Math.min(3, s.power + 1);
      s.shield = Math.min(3, s.shield + 1);
      g.enemyBullets.length = 0;
      const count = fullPower ? 8 : 4;
      for (let i = 0; i < count && g.bullets.length < 88; i++) {
        const side = (i - (count - 1) * 0.5) * 65;
        g.bullets.push({ x: s.x + side * 0.4, y: s.y - 28, vx: side * 2.2, vy: -780, dmg: 26, homing: true });
      }
      s.score += fullPower ? 220 : 90;
      g.best = s.best = Math.max(g.best, s.score);
      return { x: s.x, y: s.y - 40 };
    }
    if (mode === 'survivor') {
      const g = a.survivor, s = g.state;
      s.hp = Math.min(s.maxHp, s.hp + 1);
      const radius = fullPower ? 260 : 180;
      g.novas.push({ x: s.x, y: s.y - 16, r: radius, life: 420, maxLife: 420 });
      const targets = g.mobs.slice(0, fullPower ? 6 : 3);
      for (const m of targets) {
        g.bolts.push({ x1: s.x, y1: s.y - 28, x2: m.x, y2: m.y, life: 260 });
        m.hp -= fullPower ? 65 : 35;
        m.hitMs = 140;
      }
      for (let j = g.mobs.length - 1; j >= 0; j--) {
        if (g.mobs[j].hp <= 0) g.killMob(j);
      }
      if (fullPower) g.gems.push({ x: s.x, y: s.y - 18, value: 3, kind: 'xp' });
      return { x: s.x, y: s.y - 24 };
    }
    if (mode === 'battle') {
      const b = a.battle, s = b.state;
      s.squad = Math.min(CONFIG.battle.maxSquad ?? 60, s.squad + (fullPower ? 4 : 2));
      s.powerMs = Math.max(s.powerMs ?? 0, fullPower ? 4500 : 2500);
      return { x: 360, y: 760 };
    }
    if (mode === 'stairs') {
      const st = a.stairs, s = st.state;
      s.gauge = 1;
      s.lastClimbAt = null;
      const safeCap = Math.max(0, s.nextPuzzle - s.step);
      const blastSteps = Math.min(fullPower ? 15 : 8, safeCap > 0 ? safeCap : (fullPower ? 15 : 8));
      if ([MODE.PLAYING, MODE.BRAKE_WARNING].includes(s.mode) && blastSteps >= 1) {
        s.supernovaMs = fullPower ? 2600 : 1800;
        s.mode = MODE.AUTO_CLIMB;
        s.autoRemaining = blastSteps;
        s.brakeRemainingMs = 55;
      }
      return { x: 360, y: 640, supernova: true };
    }
    if (mode === 'runner') {
      const r = a.runner, s = r.state;
      if (!s.goldMs) {
        if (s.slot < 2) {
          s.slot += 1;
          s.message = `★ 필살기 발동! ${s.slot}단 합체!`;
          s.messageMs = 1100;
        } else {
          s.slot = 3;
          s.goldMs = CONFIG.runner.goldMs;
          s.completed += 1;
          r.progress.cleared += 1;
          s.message = '★ 필살기 발동! 황금 질주!';
          s.messageMs = 1800;
        }
      }
      return { x: 240, y: 740 };
    }
    if (mode === 'plaza') {
      const pl = a.plaza, s = pl.state;
      if (s.phase === 'active') {
        for (const item of pl.items.active) {
          const needed = pl.mission.some((m, idx) => m.kind === item.kind && (idx === 0 ? s.collectedA : s.collectedB) < m.count);
          if (!item.collected && needed) {
            pl.collect(item);
            break;
          }
        }
        pl.sprintMs = 1000;
      }
      return { x: 360, y: 620 };
    }
    return {};
  }

  canTriggerInMode(mode) {
    const a = this.arcade;
    if (!a || !PLAY_MODES.includes(mode)) return false;
    if (mode === 'starrun') return !a.starrun.state.over && a.starrun.state.bonusMs <= 0;
    if (['merge', 'breaker', 'shooter', 'survivor'].includes(mode)) {
      const g = a[mode];
      if (g.state.over) return false;
      if (mode === 'survivor' && g.state.choices) return false;
      return true;
    }
    if (mode === 'battle') return a.battle.state.phase === 'combat' && !a.battle.state.attack;
    if (mode === 'stairs') {
      const s = a.stairs.state;
      return s.step > 0 && [MODE.PLAYING, MODE.BRAKE_WARNING].includes(s.mode) && Math.abs(s.nextPuzzle - s.step) > 6;
    }
    if (mode === 'runner') return a.runner.state.goldMs <= 0 && a.runner.state.y <= 4;
    if (mode === 'plaza') return a.plaza.state.phase === 'active' && !a.plaza.ready;
    if (mode === 'starcode') {
      const sc = this.studios?.starCode;
      return Boolean(sc && sc.tab === 'puzzle' && !sc.authorEditing && sc.world?.status !== 'running' && sc.world?.status !== 'won' && sc.attempts >= 2);
    }
    if (mode === 'prism') {
      const pr = this.studios?.prismMaze;
      return Boolean(pr && !pr.labEditing && !pr.wonLatch && pr.moves >= 3);
    }
    if (mode === 'orbit') {
      const ob = this.studios?.orbitSling;
      return Boolean(ob && !ob.labEditing && !ob.flight && !ob.wonLatch && ob.shots >= 2);
    }
    return false;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0 || this.arcade?.paused) return;
    const mode = this.arcade?.mode;
    if (!PLAY_MODES.includes(mode)) {
      this.card = null;
      return;
    }
    if (this.card) {
      if (this.card.mode !== mode) {
        this.card = null;
        return;
      }
      if (this.card.phase === 'win') {
        this.card.winMs -= ms;
        if (this.card.winMs <= 0) {
          if (this.card.mode === 'stairs') this.cushionStairsGauge(1);
          this.card = null;
          this.cooldownMs = 17500;
        }
        return;
      }
      this.card.openMs = (this.card.openMs ?? 0) + ms;
      this.card.timerMs -= ms;
      if (this.card.timerMs <= 0) {
        if (this.card.mode === 'stairs') this.cushionStairsGauge(0.78);
        this.card = null;
        this.cooldownMs = 18500;
      }
      return;
    }

    if (mode === 'stairs') {
      const stStep = this.arcade.stairs.state.step;
      if (stStep === 0) {
        this.lastStepTrigger = 0;
        this.cooldownMs = Math.max(this.cooldownMs, 14000);
      } else if (stStep < this.lastStepTrigger) {
        this.lastStepTrigger = 0;
      }
    }

    if (!this.canTriggerInMode(mode)) return;

    if (mode === 'stairs') {
      const step = this.arcade.stairs.state.step;
      if (step >= this.lastStepTrigger + 18) {
        this.lastStepTrigger = step;
        this.cooldownMs = 17500;
        this.open('stairs', `${step}층 돌파 찬스!`);
        return;
      }
    }
    if (mode === 'shooter') {
      const hasBoss = this.arcade.shooter.enemies.some(e => e.kind === 'boss');
      if (hasBoss && this.bossTriggeredWave !== this.arcade.shooter.state.wave) {
        this.bossTriggeredWave = this.arcade.shooter.state.wave;
        this.cooldownMs = 18000;
        this.open('shooter', '보스 조우 필살기 찬스!');
        return;
      }
    }
    if (mode === 'battle') {
      const hasBoss = this.arcade.battle.entities.some(e => e.kind === 'boss');
      const rKey = (this.arcade.battle.state.round ?? 0) + 100;
      if (hasBoss && this.bossTriggeredWave !== rKey && this.cooldownMs < 9000) {
        this.bossTriggeredWave = rKey;
        this.cooldownMs = 18500;
        this.open('battle', '크라켄 봉인 해독 찬스!');
        return;
      }
    }

    this.cooldownMs -= ms;
    if (this.cooldownMs <= 0) {
      this.cooldownMs = 17500;
      this.open(mode, '필살기 스마트 찬스!');
    }
  }

  render() {
    const cCard = this.card;
    if (!cCard) return;
    const a = this.art, ctx = a.c;
    const sMeta = SUBJECT_META[cCard.subject] ?? SUBJECT_META.korean;

    ctx.save();
    a.rect(0, 108, 720, 1172, '#0b132bcc');

    a.rect(52, 256, 624, 688, '#14102699', 34);
    a.rect(48, 248, 624, 688, '#fffdf9', 34, cCard.phase === 'win' ? '#10b981' : cCard.isReview ? '#f59e0b' : '#fbbf24', 4.5);

    const hdrCol = cCard.phase === 'win' ? '#065f46' : cCard.phase === 'hint' ? '#075985' : '#1e1b4b';
    a.rect(68, 268, 584, 92, hdrCol, 24, '#141026', 3.2);
    drawSpriteFit(ctx, 'buddy_pico', 112, 314, 64);

    // Subject Badge + Stage/Category/Review Chip + Age Chip
    a.rect(152, 280, 108, 28, accessibleBadgeFill(sMeta.color), 14, '#141026', 2);
    a.label(`★ ${sMeta.name}`, 206, 294, 13, '#ffffff', '#141026');

    const midLabel = cCard.isReview ? '★ 오답 복습!' : `S${cCard.stage} · ${cCard.cat}`;
    const midCol = cCard.isReview ? '#b45309' : '#334155';
    a.rect(266, 280, 140, 28, midCol, 14, '#141026', 2);
    a.text(midLabel, 336, 294, 12, '#ffffff', 'center', 900);

    a.rect(412, 280, 74, 28, '#fbbf24', 14, '#141026', 2);
    a.text(cCard.band === '11' ? '11세+' : `${cCard.band}세`, 449, 294, 12.5, '#141026', 'center', 900);

    a.rect(582, 278, 56, 52, '#0369a1', 16, '#fde047', 2.4);
    a.label('♪', 610, 304, 24, '#ffffff', '#141026');

    const revealAnswer = cCard.phase === 'win' || (cCard.triedWrong?.length ?? 0) >= 2;
    const titleLine =
      cCard.phase === 'win' ? `✓ 정답! ${cCard.badge} 발동!`
      : revealAnswer ? '정답이 열렸어요! 초록색 정답을 확인해 보세요!'
      : cCard.phase === 'hint' ? '아래 생각 단서를 읽고 남은 두 보기 중 추론해 보세요!'
      : `${cCard.reason} · 맞히면 ${cCard.badge}!`;
    a.counter(titleLine, 154, 334, 416, 15.5, '#fde047', 'left');

    a.rect(68, 376, 584, 136, '#eff6ff', 24, '#0284c7', 3);
    const qLines = wrapLines(cCard.q, 26);
    if (qLines.length >= 3) {
      a.counter(qLines[0], 360, 408, 548, 20, '#0f172a');
      a.counter(qLines[1], 360, 444, 548, 20, '#0f172a');
      a.counter(qLines[2], 360, 480, 548, 20, '#0f172a');
    } else if (qLines.length === 2) {
      a.counter(qLines[0], 360, 424, 548, 22.5, '#0f172a');
      a.counter(qLines[1], 360, 468, 548, 22.5, '#0f172a');
    } else {
      a.counter(qLines[0] ?? '', 360, 444, 548, 24.5, '#0f172a');
    }

    for (let i = 0; i < 3; i++) {
      const bx = 76, by = 532 + i * 102, bw = 568, bh = 88;
      const isCorrect = i === cCard.correctIndex;
      const isWrong = (cCard.triedWrong ?? []).includes(i) || i === cCard.wrongIndex;
      const showHint = revealAnswer && isCorrect;

      const fill = showHint ? '#dcfce7' : isWrong ? '#f1f5f9' : '#ffffff';
      const stroke = showHint ? '#10b981' : isWrong ? '#94a3b8' : '#1e293b';

      a.rect(bx + 3, by + 5, bw, bh, '#14102633', 22);
      a.rect(bx, by, bw, bh, fill, 22, stroke, showHint ? 4.5 : 3.2);

      const numFill = showHint ? '#047857' : isWrong ? '#475569' : accessibleBadgeFill(sMeta.color);
      a.ellipse(bx + 46, by + 44, 24, 24, numFill, '#141026', 2.6);
      a.label(showHint ? '✓' : isWrong ? '×' : String(i + 1), bx + 46, by + 45, 20, '#ffffff', '#141026');

      a.counter(cCard.options[i], bx + 92, by + 45, showHint ? bw - 214 : bw - 116, 22.5, isWrong ? '#64748b' : '#0f172a', 'left');
      if (showHint) {
        a.rect(bx + bw - 116, by + 24, 96, 40, '#047857', 14, '#141026', 2.2);
        a.label('★ 정답!', bx + bw - 68, by + 44, 16, '#ffffff', '#141026');
      }
    }

    a.rect(68, 846, 584, 68, cCard.phase === 'hint' ? '#fef3c7' : '#0f172a', 20, cCard.phase === 'hint' ? '#f59e0b' : '#38bdf8', 2.5);
    const footerTxt = cCard.phase === 'hint' ? `★ 생각 단서: ${cCard.tip}` : `★ 보상: ${cCard.rewardText}`;
    a.counter(footerTxt, 360, 874, 548, 16, cCard.phase === 'hint' ? '#92400e' : '#7dd3fc');

    if (cCard.phase !== 'win') {
      const ratio = Math.max(0, Math.min(1, cCard.timerMs / cCard.maxTimerMs));
      a.rect(96, 900, 528, 7, '#1e293b', 3.5);
      a.rect(96, 900, Math.max(10, 528 * ratio), 7, cCard.phase === 'hint' ? '#10b981' : '#fbbf24', 3.5);
    }
    if (cCard.cursorActive && cCard.phase !== 'win') {
      const rect = this.focusRect(this.syncFocusTarget());
      if (rect) {
        const [rx, ry, rw, rh, rr] = rect;
        ctx.strokeStyle = '#fde047';
        a.rect(rx - 5, ry - 5, rw + 10, rh + 10, 'transparent', rr + 5, '#fde047', 4.5);
        ctx.strokeStyle = '#38bdf8';
        a.rect(rx - 9, ry - 9, rw + 18, rh + 18, 'transparent', rr + 8, '#38bdf8', 2.2);
      }
    }
    ctx.restore();
  }

  snapshot() {
    if (!this.card) return null;
    return {
      id: this.card.id,
      mode: this.card.mode,
      subject: this.card.subject,
      stage: this.card.stage,
      isReview: Boolean(this.card.isReview),
      cat: this.card.cat,
      band: this.card.band,
      q: this.card.q,
      options: [...this.card.options],
      correctIndex: this.card.correctIndex,
      phase: this.card.phase,
      focusTarget: this.card.focusTarget,
      cursorActive: Boolean(this.card.cursorActive),
      timerMs: Math.round(this.card.timerMs),
    };
  }
}
