import { Art } from './art.js';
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
  starrun: { badge: '별바다 광속 질주 필살기', rewardText: '생명 회복 + 거대 광속 질주 + 별조각 1개 즉시 획득!' },
  merge: { badge: '중력 정화 필살기', rewardText: '잔해 행성 3개 소멸 + 푸른지구 충전!' },
  breaker: { badge: '프리즘 멀티볼 필살기', rewardText: '관통 파이어볼 + 와이드 패들 + 볼 2개 추가!' },
  shooter: { badge: '전탄 유도 미사일 필살기', rewardText: '무기 강화 + 실드 충전 + 유도탄 8발 발사!' },
  survivor: { badge: '초신성 낙뢰 필살기', rewardText: '태양광 충격파 + 6연속 번개 + 체력·경험치!' },
  battle: { badge: '분대 증원 피버 필살기', rewardText: '지원군 +4명 합류 + 스타 피버 화력 폭주!' },
  stairs: { badge: '5계단 로켓 점프 찬스', rewardText: '5계단 무적 초고속 자동 상승 발동!' },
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
    ensureSprites();
  }

  get isOpen() {
    return Boolean(this.card);
  }

  close() {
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
      timerMs: limitMs,
      maxTimerMs: limitMs,
      winMs: 0,
    };
    this.audio?.speak(q.q.replace('[ ? ]', '빈칸'), 'friend');
    return true;
  }

  onOutsideTap(point) {
    const c = this.card;
    if (!c || c.phase !== 'ask' || c.interacted || !point || point.y <= 960) return false;
    if (c.maxTimerMs - c.timerMs < 650) return false;
    c.outsideTaps += 1;
    if (c.outsideTaps >= 3) {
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
    return Boolean(this.audio?.speak(this.card.q.replace('[ ? ]', '빈칸'), 'friend'));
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
      return { type: 'puzzle-miss' };
    }
    c.wrongIndex = index;
    c.timerMs = Math.max(c.timerMs, 12000);
    return { type: 'puzzle-miss' };
  }

  applyModeUltimate(mode, fullPower = true) {
    const a = this.arcade;
    if (!a) return {};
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
      if ([MODE.PLAYING, MODE.BRAKE_WARNING].includes(s.mode) && s.nextPuzzle - s.step > 6) {
        s.mode = MODE.AUTO_CLIMB;
        s.autoRemaining = fullPower ? 5 : 3;
        s.brakeRemainingMs = CONFIG.brake.autoStepMs;
      }
      return { x: 360, y: 680 };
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
      return [MODE.PLAYING, MODE.BRAKE_WARNING].includes(s.mode) && Math.abs(s.nextPuzzle - s.step) > 6;
    }
    if (mode === 'runner') return a.runner.state.goldMs <= 0 && a.runner.state.y <= 4;
    if (mode === 'plaza') return a.plaza.state.phase === 'active' && !a.plaza.ready;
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
          this.card = null;
          this.cooldownMs = 17500;
        }
        return;
      }
      this.card.timerMs -= ms;
      if (this.card.timerMs <= 0) {
        this.card = null;
        this.cooldownMs = 18500;
      }
      return;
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

    const hdrCol = cCard.phase === 'win' ? '#059669' : cCard.phase === 'hint' ? '#0284c7' : '#1e1b4b';
    a.rect(68, 268, 584, 92, hdrCol, 24, '#141026', 3.2);
    drawSpriteFit(ctx, 'buddy_pico', 112, 314, 64);

    // Subject Badge + Stage/Category/Review Chip + Age Chip
    a.rect(152, 280, 108, 28, sMeta.color, 14, '#141026', 2);
    a.label(`★ ${sMeta.name}`, 206, 294, 13, '#ffffff', '#141026');

    const midLabel = cCard.isReview ? '★ 오답 복습!' : `S${cCard.stage} · ${cCard.cat}`;
    const midCol = cCard.isReview ? '#f59e0b' : '#334155';
    a.rect(266, 280, 140, 28, midCol, 14, '#141026', 2);
    a.text(midLabel, 336, 294, 12, '#ffffff', 'center', 900);

    a.rect(412, 280, 74, 28, '#fbbf24', 14, '#141026', 2);
    a.text(cCard.band === '11' ? '11세+' : `${cCard.band}세`, 449, 294, 12.5, '#141026', 'center', 900);

    a.rect(582, 278, 56, 52, '#0284c7', 16, '#fde047', 2.4);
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

      const numFill = showHint ? '#10b981' : isWrong ? '#94a3b8' : sMeta.color;
      a.ellipse(bx + 46, by + 44, 24, 24, numFill, '#141026', 2.6);
      a.label(showHint ? '✓' : isWrong ? '×' : String(i + 1), bx + 46, by + 45, 20, '#ffffff', '#141026');

      a.counter(cCard.options[i], bx + 92, by + 45, showHint ? bw - 214 : bw - 116, 22.5, isWrong ? '#94a3b8' : '#0f172a', 'left');
      if (showHint) {
        a.rect(bx + bw - 116, by + 24, 96, 40, '#10b981', 14, '#141026', 2.2);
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
      timerMs: Math.round(this.card.timerMs),
    };
  }
}
