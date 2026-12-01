import { Art } from './art.js';
import { drawSpriteFit, drawStoryPanel, ensureSprites } from './sprites.js';
import { trainParts } from './harbor-art.js';

export const PROLOGUE_PANELS = Object.freeze([
  {
    idx: 0,
    speaker: '역장 코코',
    portrait: 'buddy_coco',
    badgeCol: '#10b981',
    title: '제1장 · 별빛이 흐르던 하늘 항구',
    line1: '구름 위 하늘 항구에는 밤마다 은하수 철도를 달리는',
    line2: '별빛특급의 따뜻한 기적 소리가 울려 퍼졌어요.',
    sub: '수습 파일럿 우주와 코코가 가장 사랑하던 반짝이는 고향이었죠.',
  },
  {
    idx: 1,
    speaker: '별요정 피코',
    portrait: 'buddy_pico',
    badgeCol: '#0ea5e9',
    title: '제2장 · 폭주한 유성과 꺼져버린 등불',
    line1: '어느 날 어둠의 유성 폭풍이 쏟아지며 슬라임이 폭주하고,',
    line2: '놀란 심해의 크라켄마저 하늘대교를 감싸 버렸어요!',
    sub: '충격으로 8개 정거장의 별불이 꺼지고 별빛특급도 멈춰 섰답니다.',
  },
  {
    idx: 2,
    speaker: '특공대 우주',
    portrait: 'hero',
    badgeCol: '#f43f5e',
    title: '제3장 · 손바닥 위의 마지막 별씨앗',
    line1: '어둠 속에 주저앉은 피코의 희미한 별빛을 두 손으로 감싸며,',
    line2: '우주는 떨리는 목소리로 따뜻하게 약속했어요.',
    sub: '“울지 마, 피코. 작은 불씨라도 우리가 모으면 다시 아침이 올 거야!”',
  },
  {
    idx: 3,
    speaker: '특공대 우주',
    portrait: 'pilot_jump',
    badgeCol: '#f59e0b',
    title: '제4장 · 출동! 은하계 재건 수호대',
    line1: '멈춰버린 하늘 항구와 8개 우주 정거장에 다시 빛을 켜기 위해!',
    line2: '우주와 피코, 코코의 설레는 재건 모험이 시작됩니다!',
    sub: '원하는 구역부터 자유롭게 출동해 은하의 별불을 하나씩 밝혀 주세요!',
  },
]);

export const EPILOGUE_PANELS = Object.freeze([
  {
    idx: 0,
    speaker: '특공대 우주',
    portrait: 'hero',
    badgeCol: '#0284c7',
    title: '종장 1 · 여덟 번째 별불이 켜지던 순간',
    line1: '마지막 스타 코어가 중앙 시계탑에 맞물리자,',
    line2: '시린 어둠을 녹이는 황금빛 오로라가 온 항구로 퍼져 나갔어요.',
    sub: '멈춰 있던 하늘 항구의 시계바늘이 다시 힘차게 뛰기 시작했답니다.',
  },
  {
    idx: 1,
    speaker: '역장 코코',
    portrait: 'buddy_coco',
    badgeCol: '#10b981',
    title: '종장 2 · 다시 미소 짓는 은하의 이웃들',
    line1: '유성에 겁먹었던 대왕 크라켄도 잔잔한 바다에서 눈인사를 건네고,',
    line2: '수리된 UFO의 외계 함장님과 아기 슬라임도 손을 흔들었어요.',
    sub: '모두가 나쁜 마음이 아니라, 따뜻한 별빛을 기다리고 있었던 거예요.',
  },
  {
    idx: 2,
    speaker: '별요정 피코',
    portrait: 'buddy_pico',
    badgeCol: '#8b5cf6',
    title: '종장 3 · 밤하늘을 수놓은 수천 개의 등불',
    line1: '뿌우우—! 힘찬 기적과 함께 별빛특급이 은하수 철길로 날아오르자,',
    line2: '복구된 8개 정거장이 반딧불이처럼 일제히 반짝이며 화답했어요.',
    sub: '작은 손으로 켠 불빛 하나하나가 모여 은하 전체의 새벽이 되었습니다.',
  },
  {
    idx: 3,
    speaker: '태양 기사 우주',
    portrait: 'pilot_gold',
    badgeCol: '#f59e0b',
    title: '종장 4 · 언제나 네 곁에서 반짝일게',
    line1: '별똥별이 내리는 새벽 열차 위에서 우주는 친구들을 꼭 안았어요.',
    line2: '“함께해 줘서 고마워! 네가 밝혀 준 이 은하는 영원히 따뜻할 거야!”',
    sub: '★ 은하계 재건 수호대 대단원 클리어 · 모든 정거장에 평화가 찾아왔습니다 ★',
  },
]);

export const SECTOR_STORY = Object.freeze({
  merge: {
    zone: '제1구역 · 인공태양 중력로',
    intro: ['buddy_coco', '역장 코코', '#10b981', '부서진 아기 별조각들을 합쳐 꺼져가는 인공 태양에 온기를 불어넣어 줘!'],
    milestone: ['hero', '특공대 우주', '#f43f5e', '우와! 차가웠던 별조각들이 다시 따뜻한 행성으로 깨어나고 있어!'],
  },
  breaker: {
    zone: '제2구역 · 얼어붙은 운석 방벽',
    intro: ['hero', '특공대 우주', '#0284c7', '정거장 항로를 막아버린 운석 결정 장벽이야! 스타 볼로 길을 열자!'],
    milestone: ['buddy_pico', '별요정 피코', '#0ea5e9', '장벽 너머로 은하수 철길이 다시 보이기 시작했어! 그대로 밀어붙여!'],
  },
  shooter: {
    zone: '제3구역 · 보랏빛 성운 항로',
    intro: ['hero', '특공대 우주', '#8b5cf6', '운석 안개에 갇힌 성운 항로를 돌파해 통신 등불을 되살리자!'],
    boss: ['ufo_boss', '폭주 모선 함장', '#ef4444', '크르르… 유성 폭풍에 조종간이 고장 났다! 다 비켜라, 충돌한다!!'],
    clear: ['buddy_pico', '별요정 피코', '#10b981', '모선의 폭주 코어를 진정시켰어! 함장님이 고맙다고 무전을 보냈어!'],
  },
  survivor: {
    zone: '제4구역 · 별꽃 생태 초원',
    intro: ['buddy_pico', '별요정 피코', '#10b981', '정거장 꽃밭이 놀란 슬라임 무리에 뒤덮였어! 초원을 정화해 줘!'],
    boss: ['golem', '정원 수호골렘', '#d97706', '우우웅… 어둠의 운석 파편이… 내 수호 코어를… 폭주시킨다…!'],
    awaken: ['pilot_gold', '태양 기사 우주', '#f59e0b', '별빛이 내 심장에 모이고 있어! 이 초원의 꽃들을 절대 지지 않게 할게!'],
  },
  battle: {
    zone: '제5구역 · 하늘대교 해협',
    intro: ['buddy_coco', '역장 코코', '#f97316', '유성 소리에 놀란 바다 수호자 크라켄이 다리를 막고 있어! 진정시키자!'],
    boss: ['kraken', '심해 수호자 크라켄', '#e11d48', '크오오오…! 하늘에서 불덩이가 떨어진다… 내 바다에 가까이 오지 마라!'],
    clear: ['hero', '특공대 우주', '#10b981', '괜찮아 크라켄, 이제 유성은 우리가 막을게! 별빛특급 기관차 확보 완료!'],
  },
  stairs: {
    zone: '제6구역 · 구름 등대 첨탑',
    intro: ['hero', '특공대 우주', '#0ea5e9', '등대 불이 꺼져서 별배들이 길을 잃었대! 구름 끝 첨탑까지 뛰어오르자!'],
    milestone: ['buddy_pico', '별요정 피코', '#f59e0b', '우리 발걸음이 닿을 때마다 하늘 계단에 따뜻한 별불이 켜지고 있어!'],
  },
  runner: {
    zone: '제7구역 · 은하수 외곽 선로',
    intro: ['buddy_coco', '역장 코코', '#22c55e', '충격파로 떨어져 나간 객차가 홀로 달리고 있어! 부스터로 따라잡자!'],
    milestone: ['pilot_gold', '태양 기사 우주', '#f59e0b', '손을 뻗어, 별빛특급! 다시는 누구도 어둠 속에 홀로 두지 않아!'],
  },
  plaza: {
    zone: '제8구역 · 하늘 항구 심장 광장',
    intro: ['buddy_pico', '별요정 피코', '#a855f7', '하늘 항구 중앙 광장이야! 흩어진 스타 코어를 모아 엔진에 도킹해 줘!'],
    clear: ['buddy_coco', '역장 코코', '#f59e0b', '두근두근… 들려?! 멈췄던 하늘 항구의 심장이 다시 뛰기 시작했어!!'],
  },
});

export function restorationStatus(arcade, profile) {
  const tp = trainParts(profile.data);
  const done = {
    merge: (arcade.merge?.best ?? 0) >= 150 || (arcade.merge?.state?.merges ?? 0) >= 4,
    breaker: (arcade.breaker?.best ?? 0) >= 150 || (arcade.breaker?.state?.wave ?? 1) >= 2,
    shooter: (arcade.shooter?.best ?? 0) >= 150 || (arcade.shooter?.state?.wave ?? 1) >= 2,
    survivor: (arcade.survivor?.best ?? 0) >= 200 || (arcade.survivor?.state?.level ?? 1) >= 3,
    battle: tp.loco,
    stairs: tp.beacon || (arcade.stairs?.state?.best ?? 0) >= 25,
    runner: tp.coach,
    plaza: tp.reactor,
  };
  const count = Object.values(done).filter(Boolean).length;
  return { done, count, total: 8, complete: count >= 8 };
}

export class StoryDirector {
  constructor(ctx, arcade, profile) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.time = 0;
    this.chapter = 'prologue'; // 'prologue' | 'epilogue'
    this.page = 0;
    this.pageMs = 0;
    this.bubble = null;
    this.flags = {};
    ensureSprites();
  }

  open(chapter = 'prologue') {
    this.chapter = chapter === 'epilogue' ? 'epilogue' : 'prologue';
    this.page = 0;
    this.pageMs = 0;
  }

  get panels() {
    return this.chapter === 'epilogue' ? EPILOGUE_PANELS : PROLOGUE_PANELS;
  }

  act(action) {
    if (action === 'story-tab-prologue') {
      this.open('prologue');
      return { type: 'select' };
    }
    if (action === 'story-tab-epilogue') {
      this.open('epilogue');
      return { type: 'select' };
    }
    if (action === 'story-prev') {
      if (this.page > 0) {
        this.page -= 1;
        this.pageMs = 0;
        return { type: 'select' };
      }
      return null;
    }
    if (action === 'story-next') {
      if (this.page < this.panels.length - 1) {
        this.page += 1;
        this.pageMs = 0;
        return { type: 'select' };
      }
      if (this.chapter === 'prologue') {
        return { type: 'close-story' };
      }
      return { type: 'close-story' };
    }
    return null;
  }

  onEnterMode(mode) {
    this.flags = {};
    const info = SECTOR_STORY[mode];
    if (!info?.intro) {
      this.bubble = null;
      return;
    }
    const [portrait, speaker, color, text] = info.intro;
    this.say(portrait, speaker, color, info.zone, text, 3700);
  }

  say(portrait, speaker, color, zone, text, duration = 3400) {
    this.bubble = { portrait, speaker, color, zone, text, life: duration, duration };
  }

  update(ms) {
    this.time += ms;
    this.pageMs += ms;
    if (this.bubble && this.bubble.life > 0) {
      this.bubble.life = Math.max(0, this.bubble.life - ms);
    }
    const m = this.arcade.mode;
    const info = SECTOR_STORY[m];
    if (!info) return;

    // Contextual Live Boss & Awakening Story Cut-ins!
    if (m === 'merge' && !this.flags.milestone && this.arcade.merge.orbs.some(o => o.tier >= 4)) {
      this.flags.milestone = true;
      const [p, sp, col, txt] = info.milestone;
      this.say(p, sp, col, info.zone, txt, 3400);
    } else if (m === 'breaker' && !this.flags.milestone && (this.arcade.breaker.balls.length >= 3 || this.arcade.breaker.state.wave >= 2)) {
      this.flags.milestone = true;
      const [p, sp, col, txt] = info.milestone;
      this.say(p, sp, col, info.zone, txt, 3400);
    } else if (m === 'shooter') {
      const hasBoss = this.arcade.shooter.enemies.some(e => e.kind === 'boss');
      if (hasBoss && !this.flags.boss) {
        this.flags.boss = true;
        const [p, sp, col, txt] = info.boss;
        this.say(p, sp, col, '⚠ 폭주 모선 조우!', txt, 3800);
      } else if (this.flags.boss && !hasBoss && !this.flags.clear && this.arcade.shooter.state.wave >= 2) {
        this.flags.clear = true;
        const [p, sp, col, txt] = info.clear;
        this.say(p, sp, col, '★ 성운 항로 복구!', txt, 3800);
      }
    } else if (m === 'survivor') {
      const hasElite = this.arcade.survivor.mobs.some(e => e.elite);
      if (hasElite && !this.flags.boss) {
        this.flags.boss = true;
        const [p, sp, col, txt] = info.boss;
        this.say(p, sp, col, '⚠ 수호골렘 폭주!', txt, 3600);
      } else if (!this.flags.awaken && this.arcade.survivor.state.level >= 5) {
        this.flags.awaken = true;
        const [p, sp, col, txt] = info.awaken;
        this.say(p, sp, col, '★ 태양 기사 각성!', txt, 3800);
      }
    } else if (m === 'battle') {
      if (this.arcade.battle.state.boss && !this.flags.boss) {
        this.flags.boss = true;
        const [p, sp, col, txt] = info.boss;
        this.say(p, sp, col, '⚠ 심해 수호자 출현!', txt, 3800);
      } else if (this.arcade.battle.state.phase === 'result' && !this.flags.clear) {
        this.flags.clear = true;
        const [p, sp, col, txt] = info.clear;
        this.say(p, sp, col, '★ 하늘대교 복구!', txt, 3800);
      }
    } else if (m === 'stairs' && !this.flags.milestone && this.arcade.stairs.state.step >= 15) {
      this.flags.milestone = true;
      const [p, sp, col, txt] = info.milestone;
      this.say(p, sp, col, info.zone, txt, 3500);
    } else if (m === 'runner' && !this.flags.milestone && this.arcade.runner.state.goldMs > 0) {
      this.flags.milestone = true;
      const [p, sp, col, txt] = info.milestone;
      this.say(p, sp, col, '★ 별빛 도킹 질주!', txt, 3600);
    } else if (m === 'plaza' && !this.flags.clear && this.arcade.plaza.state.phase === 'success') {
      this.flags.clear = true;
      const [p, sp, col, txt] = info.clear;
      this.say(p, sp, col, '★ 심장 코어 재가동!', txt, 4000);
    }
  }

  // Render Live Non-Blocking Character/Boss Speech Bubble during Gameplay!
  renderBubble() {
    const b = this.bubble;
    if (!b || b.life <= 0 || !SECTOR_STORY[this.arcade.mode]) return;
    const a = this.art, c = a.c;
    const enter = Math.min(1, (b.duration - b.life) / 220);
    const exit = Math.min(1, b.life / 260);
    const k = Math.min(enter, exit);
    const yOff = (1 - k) * -32;

    c.save();
    c.globalAlpha = k * 0.96;
    c.translate(0, yOff);

    const byBase = (this.arcade.mode === 'plaza' && this.arcade.plaza?.state?.phase === 'briefing')
      ? 246
      : (this.arcade.mode === 'survivor' ? 130 : 102);
    const bx = 28, by = byBase, bw = 664, bh = 84;
    a.rect(bx + 3, by + 5, bw, bh, '#14102666', 22);
    a.rect(bx, by, bw, bh, '#fffdf9f2', 22, '#141026', 3.2);
    a.rect(bx + 6, by + 6, 72, 72, b.color + '26', 17);
    drawSpriteFit(c, b.portrait, bx + 42, by + 42, 70);

    // Speaker Badge & Zone Tag
    a.rect(bx + 88, by + 10, 134, 24, b.color, 12, '#141026', 2.2);
    a.label(b.speaker, bx + 155, by + 22, 13, '#ffffff', '#141026');
    a.text(b.zone, bx + 234, by + 22, 13, '#64748b', 'left', 850);

    // Crisp Story Dialogue Line
    a.counter(b.text, bx + 90, by + 57, 554, 16.5, '#141026', 'left');
    c.restore();
  }

  // Render Full-Screen 2D Hand-Illustrated Storybook Cutscene Theater!
  renderTheater() {
    const a = this.art, c = a.c;
    const status = restorationStatus(this.arcade, this.profile);
    const panel = this.panels[this.page] ?? this.panels[0];

    // Atmospheric Storybook Night-to-Dawn Backdrop
    c.fillStyle = a.gradient(0, 0, 0, 1280, this.chapter === 'epilogue'
      ? ['#1e1b4b', '#312e81', '#701a75']
      : ['#0f172a', '#1e1b4b', '#312e81']);
    c.fillRect(0, 0, 720, 1280);
    for (let i = 0; i < 24; i++) {
      const sx = (i * 179 + 31) % 720, sy = (i * 137 + 47) % 1280;
      c.globalAlpha = 0.25 + Math.sin(this.time / 500 + i) * 0.18;
      a.star(sx, sy, 3 + (i % 3), '#fde047');
    }
    c.globalAlpha = 1;

    // Top Header & Chapter Switch Tabs
    a.home(true);
    a.label('은하계 재건 수호대 극장', 292, 52, 26, '#fde047', '#141026');
    a.rect(492, 30, 198, 44, '#141026cc', 22, '#fbbf24', 2.8);
    a.label(`★ 은하 재건 ${status.count}/8`, 591, 52, 16, '#ffffff', '#141026');

    // Prologue / Epilogue Chapter Tabs (y: 102..154)
    const isPro = this.chapter === 'prologue';
    a.rect(36, 102, 316, 52, isPro ? '#fbbf24' : '#1e293b', 20, '#141026', 3.2);
    a.label('📖 오프닝 · 별빛의 약속', 194, 128, 17.5, '#ffffff', '#141026');

    a.rect(368, 102, 316, 52, !isPro ? '#f43f5e' : '#1e293b', 20, '#141026', 3.2);
    a.label('✨ 엔딩 · 은하수의 새벽', 526, 128, 17.5, '#ffffff', '#141026');

    // Grand Storybook Comic Panel Frame (x: 36, y: 168, w: 648, h: 596)
    a.rect(40, 174, 648, 596, '#14102688', 32);
    a.rect(36, 168, 648, 596, '#fffdf9', 32, '#fbbf24', 4.5);

    c.save();
    c.beginPath();
    c.roundRect(48, 180, 624, 572, 24);
    c.clip();
    // Subtle living Ken-Burns gentle zoom on the hand-painted panel!
    const zoom = 1.0 + Math.min(0.045, (this.pageMs / 5000) * 0.045);
    const sheetKey = this.chapter === 'epilogue' ? 'storyEpilogue' : 'storyPrologue';
    c.translate(360, 466);
    c.scale(zoom, zoom);
    if (!drawStoryPanel(c, sheetKey, panel.idx, -312, -286, 624, 572)) {
      a.rect(-312, -286, 624, 572, '#312e81');
      drawSpriteFit(c, panel.portrait, 0, 0, 220);
    }
    c.restore();

    // Crisp Inner Ink Frame + Chapter Title Ribbon at Top of Panel
    a.rect(48, 180, 624, 572, '#00000000', 24, '#141026', 3.5);
    a.rect(130, 194, 460, 40, '#141026d9', 20, '#fbbf24', 2.5);
    a.label(panel.title, 360, 214, 17.5, '#fde047', '#141026');

    // Page Indicator Dots at Bottom of Panel
    for (let i = 0; i < 4; i++) {
      const dx = 315 + i * 30, dy = 730;
      a.ellipse(dx, dy, i === this.page ? 10 : 6, i === this.page ? 10 : 6, i === this.page ? '#fbbf24' : '#ffffffaa', '#141026', 2.5);
    }

    // Guardian-Tales / Kirby Storybook Dialogue Card (x: 36, y: 782, w: 648, h: 274)
    a.rect(40, 788, 648, 274, '#14102677', 28);
    a.rect(36, 782, 648, 274, '#fffdf9', 28, '#141026', 4);
    a.rect(54, 804, 138, 152, panel.badgeCol + '22', 22, '#141026', 2.5);
    drawSpriteFit(c, panel.portrait, 123, 880 + Math.sin(this.time / 280) * 3, 134);

    // Speaker Name Pill
    a.rect(208, 802, 168, 34, panel.badgeCol, 17, '#141026', 2.8);
    a.label(panel.speaker, 292, 819, 16, '#ffffff', '#141026');

    // Warm Storybook Dialogue Lines
    a.counter(panel.line1, 210, 868, 452, 20, '#141026', 'left');
    a.counter(panel.line2, 210, 904, 452, 20, '#141026', 'left');

    a.rect(54, 972, 612, 64, '#fef3c7', 18, '#f59e0b', 2.5);
    a.counter(panel.sub, 360, 1004, 580, 16.5, '#92400e', 'center');

    // Bottom Navigation Buttons (y: 1082..1178)
    const canPrev = this.page > 0;
    a.rect(36, 1084, 204, 92, canPrev ? '#e2e8f0' : '#475569', 26, '#141026', 3.5);
    a.label('◀ 이전 장면', 138, 1130, 22, '#ffffff', '#141026');

    const isLast = this.page >= this.panels.length - 1;
    const nextLabel = !isLast ? '다음 장면 ▶' : (isPro ? '🚀 재건 작전 출동!' : '★ 오락실로 돌아가기');
    const nextCol = !isLast ? '#fbbf24' : '#f43f5e';
    a.rect(258, 1084, 426, 92, nextCol, 26, '#141026', 4);
    a.label(nextLabel, 471, 1130, 26, '#ffffff', '#141026');
  }
}
