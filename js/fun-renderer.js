import { Art, accessibleBadgeFill } from './art.js';
import { PLANET_TIERS, SURVIVOR_PERKS, COG_RUNES } from './fun-games.js';
import { MOD_SPECS, getActiveMod, getPassStatus } from './game-mods.js';
import { drawSprite, drawBg, ensureSprites, SPRITE_RECTS } from './sprites.js';
import { restorationStatus, SECTOR_STORY } from './story.js';

export function gameOverRemixSpec(profile, mode) {
  const spec = MOD_SPECS[mode];
  const gName = spec?.name ?? '이 게임';
  const activeMod = getActiveMod(profile, mode);
  const trialLocked = getPassStatus(profile).restricted && mode !== 'starrun';
  if (activeMod?.imported) {
    return {
      label: trialLocked ? `🔒 [${gName}] 복수전 개조 (패스)` : `★ [${gName}] 복수전 개조하기 ▶`,
      bg: '#6d28d9',
    };
  }
  if (activeMod) {
    return {
      label: `★ 내 [${gName}] 수정 · 코드 공유 ▶`,
      bg: '#047857',
    };
  }
  return {
    label: trialLocked ? `🔒 [${gName}] 내 맘대로 개조 (패스)` : `★ [${gName}] 내 맘대로 개조하기 ▶`,
    bg: '#be185d',
  };
}

export function drawFocusRing(c, x, y, w, h, r = 28) {
  c.save();
  c.strokeStyle = '#fde047';
  c.lineWidth = 5.5;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.stroke();
  c.strokeStyle = '#38bdf8';
  c.lineWidth = 2.6;
  c.beginPath();
  c.roundRect(x + 3, y + 3, Math.max(8, w - 6), Math.max(8, h - 6), Math.max(4, r - 3));
  c.stroke();
  c.restore();
}

export function stepGameOverCursor(view, gameState, action = '', recordId = '') {
  if ((gameState?.overMs ?? 0) < 420) return { type: 'guard' };
  if (action === 'fun-remix') {
    view.overFocus = 0;
    view.overCursorActive = false;
    return { type: 'remix' };
  }
  if (typeof recordId === 'string' && recordId.startsWith('key:')) {
    if (recordId === 'key:Space' || recordId === 'key:Enter') {
      const pick = view.overFocus === 2 ? 'remix' : view.overFocus === 1 ? 'home' : 'restart';
      view.overFocus = 0;
      view.overCursorActive = false;
      return { type: pick };
    }
    if (action === 'up' || action === 'left') {
      const next = view.overCursorActive ? Math.max(0, (view.overFocus ?? 0) - 1) : 0;
      view.overCursorActive = true;
      view.overFocus = next;
      return { type: 'focus', focus: next };
    }
    if (action === 'down' || action === 'right') {
      const next = view.overCursorActive ? Math.min(2, (view.overFocus ?? 0) + 1) : 1;
      view.overCursorActive = true;
      view.overFocus = next;
      return { type: 'focus', focus: next };
    }
    if (action === 'digit-1') {
      view.overFocus = 0;
      view.overCursorActive = false;
      return { type: 'restart' };
    }
    if (action === 'digit-2') {
      view.overFocus = 0;
      view.overCursorActive = false;
      return { type: 'home' };
    }
    if (action === 'digit-3') {
      view.overFocus = 0;
      view.overCursorActive = false;
      return { type: 'remix' };
    }
    return { type: 'ignore' };
  }
  view.overFocus = 0;
  view.overCursorActive = false;
  return { type: 'restart' };
}

export class FunRenderer {
  constructor(ctx, arcade, profile) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.time = 0;
    this.joystick = null;
    this.overFocus = 0;
    this.overCursorActive = false;
    this.perkFocus = 0;
    this.perkCursorActive = false;
    this._lastChoices = null;
    this.reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    ensureSprites();
  }
  update(ms) { this.time += ms; }
  resetOverCursor() { this.overFocus = 0; this.overCursorActive = false; }
  resetPerkCursor() { this.perkFocus = 0; this.perkCursorActive = false; this._lastChoices = null; }

  handlePerkInput(survivor, action = '', recordId = '') {
    const choices = survivor?.state?.choices;
    if (!Array.isArray(choices) || choices.length === 0) return { type: 'ignore' };
    if (this._lastChoices !== choices) {
      this._lastChoices = choices;
      this.perkFocus = 0;
      this.perkCursorActive = false;
    }
    if (typeof action === 'string' && action.startsWith('perk-')) {
      const idx = Number(action.slice(5));
      this.resetPerkCursor();
      return { type: 'perk', index: idx };
    }
    if (typeof recordId === 'string' && recordId.startsWith('key:')) {
      if (/^digit-[1-3]$/.test(action)) {
        const idx = Number(action.slice(6)) - 1;
        if (idx < choices.length) {
          this.resetPerkCursor();
          return { type: 'perk', index: idx };
        }
      }
      if (recordId === 'key:Space' || recordId === 'key:Enter') {
        const idx = Math.max(0, Math.min(choices.length - 1, this.perkFocus));
        this.resetPerkCursor();
        return { type: 'perk', index: idx };
      }
      if (action === 'up' || action === 'left') {
        this.perkCursorActive = true;
        this.perkFocus = Math.max(0, this.perkFocus - 1);
        return { type: 'focus', focus: this.perkFocus };
      }
      if (action === 'down' || action === 'right') {
        this.perkCursorActive = true;
        this.perkFocus = Math.min(choices.length - 1, this.perkFocus + 1);
        return { type: 'focus', focus: this.perkFocus };
      }
    }
    return { type: 'ignore' };
  }

  drawSpriteFit(name, cx, cy, maxDim, angle = 0, flipX = false) {
    const rect = SPRITE_RECTS[name];
    if (!rect) return false;
    const scale = maxDim / Math.max(rect.w, rect.h);
    return drawSprite(this.art.c, name, cx, cy, rect.w * scale, rect.h * scale, angle, flipX);
  }

  hudBar(mode, title, subtitle, score, canHome, accent = '#fde047') {
    const a = this.art;
    const restored = restorationStatus(this.arcade, this.profile).done[mode];
    const activeMod = getActiveMod(this.profile, mode);
    const modded = Boolean(activeMod);
    const info = SECTOR_STORY[mode];
    a.home(canHome);
    a.rect(134, 29, 378, 58, '#14102644', 29);
    a.rect(131, 26, 378, 58, restored ? '#ecfdf5' : '#fffdf9', 29, activeMod?.imported ? '#0284c7' : modded ? '#ec4899' : restored ? '#10b981' : '#141026', 3.5);
    const headTitle = activeMod?.imported ? `${title} · ★ 친구 설계 ON` : modded ? `${title} · ★ 우주 설계 ON` : restored ? `${title} · ★ 복구됨` : title;
    a.counter(headTitle, 320, 44, 340, 19.5, activeMod?.imported ? '#0369a1' : modded ? '#be185d' : restored ? '#047857' : '#141026');
    const goalHint = restored ? `${subtitle} · 점수 ${score}` : `${info?.goalText ?? subtitle} · 점수 ${score}`;
    a.counter(goalHint, 320, 68, 348, 14, restored ? '#047857' : '#0369a1');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, accent);
  }

  gameOverOverlay(mode, title, score, best, canHome = true) {
    const a = this.art;
    const restored = restorationStatus(this.arcade, this.profile).done[mode];
    const activeMod = getActiveMod(this.profile, mode);
    const info = SECTOR_STORY[mode];
    a.rect(0, 0, 720, 1280, '#141026cc');
    a.home(canHome);
    if (activeMod) {
      const trialLocked = getPassStatus(this.profile).restricted;
      const pillTxt = activeMod.imported
        ? (trialLocked ? '★ 친구 UJP1 설계 도전! 나만의 개조 복수전은 [코딩 공방] 패스!' : '★ 친구 UJP1 설계 도전 기록! [코딩 공방]에서 복수전 개조!')
        : '★ 우주 커스텀 설계 기록 · [코딩 공방]에서 UJP1 코드 공유 가능!';
      a.rect(104, 318, 512, 36, activeMod.imported ? '#0369a1' : '#047857', 18, '#fde047', 2.8);
      a.counter(pillTxt, 360, 336, 484, 13.5, '#ffffff');
    }
    a.rect(76, 364, 568, 550, '#fffdf9', 34, '#141026', 4);
    a.rect(94, 382, 532, 86, restored ? '#047857' : '#fbbf24', 24, '#141026', 3.5);
    a.counter(title, 360, 425, 496, 30, restored ? '#ffffff' : '#141026');
    a.text(`이번 점수  ${score}`, 360, 514, 36, '#141026', 'center', 900);
    a.text(`최고 기록  ${Math.max(best, score)}`, 360, 566, 23, '#0369a1', 'center', 850);
    a.counter(restored ? (info?.clearText ?? '★ 이 구역 복구 완료!') : (info?.goalText ?? ''), 360, 608, 490, 16.5, restored ? '#047857' : '#b45309');
    a.rect(132, 638, 456, 90, '#c2410c', 28, '#141026', 4);
    a.label('★ 터치하여 다시 한 판!', 360, 683, 30, '#ffffff', '#141026');
    a.rect(132, 742, 456, 66, '#0369a1', 22, '#141026', 3.5);
    a.label('◀ 오락실 목록으로 돌아가기', 360, 775, 22, '#ffffff', '#141026');
    const rSpec = gameOverRemixSpec(this.profile, mode);
    a.rect(132, 822, 456, 64, rSpec.bg, 22, '#141026', 3.5);
    a.label(rSpec.label, 360, 854, 20.5, '#ffffff', '#141026');
    if (this.overCursorActive) {
      if (this.overFocus === 2) drawFocusRing(a.c, 127, 817, 466, 74, 26);
      else if (this.overFocus === 1) drawFocusRing(a.c, 127, 737, 466, 76, 26);
      else drawFocusRing(a.c, 127, 633, 466, 100, 32);
    }
  }

  // ==========================================================================
  // Hand-Painted Kawaii Planet Sprites (Suika x Cookie Run Quality + Jelly Squash!)
  // ==========================================================================
  drawPlanetOrb(x, y, tier, angle = 0, scale = 1, squash = 0) {
    const info = PLANET_TIERS[tier] ?? PLANET_TIERS[0];
    const r = info.r * scale;
    const name = `planet_${tier}`;
    const rect = SPRITE_RECTS[name];
    const mult =
      tier === 4 ? 2.86 :
      tier === 5 ? 2.82 :
      tier === 6 ? 2.42 :
      tier === 7 ? 2.28 :
      tier === 0 ? 2.22 :
      tier === 3 ? 2.14 : 2.06;
    const sx = 1 + squash, sy = 1 - squash * 0.78;
    const c = this.art.c;
    if (tier >= 5) {
      this.art.ellipse(x, y, r * 1.16 * sx, r * 1.16 * sy, info.color + '33');
    }
    if (rect) {
      c.save();
      c.translate(x, y);
      c.scale(sx, sy);
      const ok = drawSprite(c, name, 0, 0, r * mult, r * mult * (rect.h / rect.w), angle);
      c.restore();
      if (ok) return;
    }
    this.art.ellipse(x, y, r * sx, r * sy, info.color, '#141026', 3.5);
  }

  // ==========================================================================
  // 1. 행성 팡팡 머지 — Deep Cosmic Crystal Jar + Jelly Bounce + Merge Shockwaves!
  // ==========================================================================
  renderMerge(canHome, includeOverlay = true) {
    const a = this.art, c = a.c, g = this.arcade.merge, s = g.state;
    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#312e81');
    }

    // Overhead UFO Crane Rail & Next Planet Bubble (Zero overlap with y=92..152 Speech Bubble!)
    a.rect(44, 172, 632, 10, '#e2e8f0', 5, '#141026', 3);
    a.rect(34, 92, 150, 60, '#fffdf9', 20, '#141026', 3.2);
    a.text('다음', 72, 122, 17, '#141026', 'center', 900);
    this.drawPlanetOrb(140, 122, s.nextTier, 0, 0.52);

    // Sleek Deep-Space Crystal Gravity Chamber (rich cosmic contrast instead of washed-out white!)
    a.rect(38, 1094, 644, 24, '#f59e0b', 12, '#141026', 3.5);
    a.rect(52, 272, 616, 828, '#0f172a88', 28, '#38bdf8', 4.2);
    a.rect(56, 276, 608, 820, '#00000000', 25, '#141026', 3);
    a.rect(68, 298, 12, 768, '#ffffff28', 6);
    a.rect(640, 320, 7, 720, '#38bdf822', 3.5);
    a.rect(44, 262, 632, 18, '#38bdf8', 9, '#141026', 3.5);

    // Danger Dashed Line with Warning Glow
    const dangerPulse = s.dangerMs > 0 ? 0.95 : 0.45 + Math.sin(this.time / 280) * 0.1;
    c.save(); c.globalAlpha = dangerPulse;
    if (s.dangerMs > 0) a.rect(58, 282, 604, 28, '#f43f5e33', 8);
    for (let lx = 76; lx < 640; lx += 34) {
      a.line([[lx, 296], [lx + 18, 296]], s.dangerMs > 0 ? '#fda4af' : '#f43f5e', 4);
    }
    c.restore();

    // Hand-Painted UFO Claw Crane & Aim Laser Guide!
    if (!s.over) {
      const curInfo = PLANET_TIERS[s.currentTier] ?? PLANET_TIERS[0];
      c.save(); c.globalAlpha = 0.55;
      for (let ly = 258; ly < 1082; ly += 24) {
        a.line([[s.aimX, ly], [s.aimX, ly + 11]], '#38bdf8', 3.5);
      }
      a.ellipse(s.aimX, 1088, curInfo.r * 0.85, 8, '#38bdf844');
      c.restore();
      const cx = s.aimX;
      if (!this.drawSpriteFit('claw', cx, 206, 88)) {
        a.ellipse(cx, 198, 40, 14, '#fde047', '#141026', 3);
      }
      if (s.cooldownMs <= 120) {
        this.drawPlanetOrb(cx, 248, s.currentTier, 0, 1, Math.sin(this.time / 180) * 0.04);
      }
    }

    for (const o of g.orbs) {
      a.ellipse(o.x, Math.min(1092, o.y + o.r * 0.92), o.r * 0.68, 7, '#060b1855');
      this.drawPlanetOrb(o.x, o.y, o.tier, o.angle, 1, o.squash ?? 0);
    }

    for (const sp of (g.sparks ?? [])) {
      c.save();
      c.globalAlpha = Math.min(1, sp.life / 200);
      a.star(sp.x, sp.y, sp.r, sp.color, '#141026', 1.8);
      c.restore();
    }

    for (const p of g.pops) {
      const prog = 1 - p.life / 520;
      c.save();
      c.globalAlpha = Math.min(1, p.life / 220);
      c.strokeStyle = p.color;
      c.lineWidth = 7 * (1 - prog) + 2;
      c.beginPath(); c.arc(p.x, p.y, p.r * (0.65 + prog * 1.05), 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#fde047';
      c.lineWidth = 3 * (1 - prog) + 1;
      c.beginPath(); c.arc(p.x, p.y, p.r * (0.4 + prog * 0.72), 0, Math.PI * 2); c.stroke();
      a.label(p.text, p.x, p.y - 24 - prog * 38, 30, '#fde047', '#141026');
      c.restore();
    }
    if (s.combo >= 2 && s.comboMs > 0) {
      a.rect(504, 96, 178, 46, '#f43f5e', 23, '#fde047', 3);
      a.label(`★ 연쇄 ×${s.combo}!`, 593, 119, 19, '#ffffff', '#141026');
    }

    // Illustrated Planet Evolution Guide Card + Forward-Planning Resonance Target Highlight!
    const targetInfo = PLANET_TIERS[s.targetTier] ?? PLANET_TIERS[2];
    a.rect(45, 1134, 630, 110, '#fffdf9', 26, '#141026', 3.5);
    a.rect(128, 1141, 464, 28, '#0f172a', 14, '#2dd4bf', 2.4);
    a.counter(`★ 공명 목표 [${targetInfo.name}] 합체 시 잔해 정화 · 보너스!`, 360, 1155, 436, 14, '#2dd4bf');
    PLANET_TIERS.forEach((t, idx) => {
      const px = 94 + idx * 76, py = 1199;
      const isTarget = idx === s.targetTier;
      if (isTarget) {
        const pulse = 22 + Math.sin(this.time / 160) * 2;
        a.ellipse(px, py, pulse, pulse, '#2dd4bf33', '#0d9488', 2.8);
      }
      const sc = Math.min(0.72, 18 / t.r) * (isTarget ? 1.12 : 1);
      this.drawPlanetOrb(px, py, idx, 0, sc);
      if (isTarget) a.label('★ 목표', px, py + 29, 11, '#fde047', '#141026');
      if (idx < PLANET_TIERS.length - 1) {
        a.poly([[px + 28, py - 5], [px + 38, py], [px + 28, py + 5]], '#94a3b8');
      }
    });

    this.hudBar('merge', '★ 행성 팡팡 머지', `최고 ${Math.max(g.best, s.best, s.score)}`, s.score, canHome, '#fde047');
    if (s.over) {
      if (includeOverlay) this.gameOverOverlay('merge', '유리병이 가득 찼어요!', s.score, Math.max(g.best, s.best), canHome);
    } else if (this.overCursorActive) this.resetOverCursor();
  }

  // ==========================================================================
  // 2. 멀티볼 벽돌깨기 — Painted Space Pinball + Illustrated Bomb/Gem Bricks & Hero!
  // ==========================================================================
  renderBreaker(canHome, includeOverlay = true) {
    const a = this.art, c = a.c, g = this.arcade.breaker, s = g.state;
    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#1e1b4b');
    }
    a.rect(26, 108, 668, 1020, '#0f172a99', 26, '#141026', 4);

    // Bumper Side Rails
    a.rect(18, 108, 16, 1020, '#fbbf24', 8, '#141026', 3.2);
    a.rect(686, 108, 16, 1020, '#fbbf24', 8, '#141026', 3.2);
    for (const by of [280, 560, 840]) {
      a.ellipse(26, by, 11, 22, '#f43f5e', '#141026', 3);
      a.ellipse(694, by, 11, 22, '#f43f5e', '#141026', 3);
    }

    // Lives, Pattern Code Strip & Status (100% visible at top of pinball arena; Speech Bubble renders below arena at y=1134!)
    a.rect(44, 122, 144, 40, '#141026cc', 20, '#fbbf24', 2.2);
    for (let i = 0; i < 3; i++) {
      if (i < s.lives) this.drawSpriteFit('star_coin', 74 + i * 39, 142, 25);
      else a.star(74 + i * 39, 142, 10, '#475569');
    }
    const pSolved = s.patternState === 'solved';
    a.rect(198, 120, 214, 44, '#141026dd', 22, pSolved ? '#2dd4bf' : '#818cf8', 2.4);
    if (pSolved) {
      a.label('✓ 패턴 공명 완료!', 305, 142, 15, '#2dd4bf', '#141026');
    } else {
      const seq = s.patternSeq ?? ['star', 'gem', 'star'];
      seq.forEach((rid, idx) => {
        const rune = COG_RUNES.find(r => r.id === rid) ?? COG_RUNES[0];
        this.drawSpriteFit(rune.sprite, 226 + idx * 38, 142, 24);
      });
      a.text('→', 338, 142, 16, '#cbd5e1', 'center', 900);
      a.rect(356, 128, 40, 28, s.patternState === 'missed' ? '#334155' : '#4338ca', 9, '#c7d2fe', 2);
      a.label(s.patternState === 'missed' ? '−' : '?', 376, 142, 16, '#fde047', '#141026');
    }
    a.rect(422, 122, 252, 40, '#141026cc', 20, s.combo >= 3 ? '#f43f5e' : '#2dd4bf', 2.2);
    if (s.fireMs > 0) a.label('★ 관통 파이어볼!', 548, 142, 16.5, '#fde047', '#141026');
    else if (s.wideMs > 0) a.label('↔ 와이드 패들 가동!', 548, 142, 16.5, '#2dd4bf', '#141026');
    else if (s.combo >= 3) a.label(`★ 연쇄 콤보 ×${s.combo}!`, 548, 142, 16.5, '#fde047', '#141026');
    else a.label(`활성 볼 ${g.balls.length}개 · 드래그`, 548, 142, 16, '#ffffff', '#141026');

    // Illustrated Bricks, Bomb Sprites, Neutral Rune Crystals & Gem Core Vaults
    for (const b of g.bricks) {
      if (b.hp <= 0) continue;
      const pop = b.hitMs > 0 ? 3 : 0;
      const bx = b.x - b.w * 0.5 - pop, by = b.y - b.h * 0.5 - pop, bw = b.w + pop * 2, bh = b.h + pop * 2;
      if (b.kind === 'bomb') {
        a.rect(bx, by, bw, bh, b.hitMs > 0 ? '#ffffff' : '#fb7185', 10, '#141026', 3.2);
        this.drawSpriteFit('bomb_brick', b.x, b.y - 2, 46);
      } else if (b.kind === 'core') {
        a.rect(bx, by, bw, bh, b.hitMs > 0 ? '#ffffff' : '#fde047', 10, '#141026', 3.2);
        this.drawSpriteFit('xp_gem', b.x - 16, b.y, 30);
        a.label(b.hp, b.x + 14, b.y + 1, 17, '#ffffff', '#141026');
      } else if (b.kind === 'rune') {
        const rune = COG_RUNES.find(r => r.id === b.rune) ?? COG_RUNES[0];
        a.rect(bx, by, bw, bh, b.hitMs > 0 ? '#ffffff' : '#4f46e5', 10, '#c7d2fe', 3);
        this.drawSpriteFit(rune.sprite, b.x, b.y, 30);
      } else {
        const col = b.hitMs > 0 ? '#ffffff' : b.color;
        a.rect(bx, by, bw, bh, col, 10);
        if (!b.hitMs) {
          c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.clip();
          a.rect(bx, by + bh - 8, bw, 8, '#1410262b');
          a.rect(bx + 8, by + 5, bw * 0.44, 5, '#ffffffbb', 2.5);
          c.restore();
        }
        a.rect(bx, by, bw, bh, '#00000000', 10, b.vx ? '#7dd3fc' : '#141026', 3.2);
        if (b.vx) {
          a.poly([[b.x - 28, b.y], [b.x - 20, b.y - 5], [b.x - 20, b.y + 5]], '#ffffffbb');
          a.poly([[b.x + 28, b.y], [b.x + 20, b.y - 5], [b.x + 20, b.y + 5]], '#ffffffbb');
        }
        if (b.hp > 1) a.label(b.hp, b.x, b.y + 1, 16, '#ffffff', '#141026');
      }
    }

    for (const sh of (g.shards ?? [])) {
      c.save();
      c.globalAlpha = Math.min(1, sh.life / 220);
      c.translate(sh.x, sh.y);
      c.rotate(sh.angle);
      a.rect(-sh.size * 0.5, -sh.size * 0.35, sh.size, sh.size * 0.7, sh.color, 3, '#141026', 2);
      c.restore();
    }

    for (const d of g.drops) {
      const col = d.kind === 'multiball' ? '#fbbf24' : d.kind === 'wide' ? '#2dd4bf' : '#f43f5e';
      const txt = d.kind === 'multiball' ? '×3 멀티볼' : d.kind === 'wide' ? '↔ 와이드' : '★ 관통볼';
      a.rect(d.x - 48, d.y - 17, 96, 34, col, 17, '#141026', 3.2);
      a.label(txt, d.x, d.y, 14.5, '#ffffff', '#141026');
    }

    // Hover Paddle with Bounce Squash + Illustrated Star Pilot Uju!
    const bounce = Math.sin(((s.paddleBounceMs ?? 0) / 180) * Math.PI);
    const pw = g.paddleWidth * (1 + bounce * 0.08), ph = 26 * (1 - bounce * 0.18), px = s.paddleX;
    if (bounce > 0.05) a.ellipse(px, 1086, pw * 0.56, 20, '#2dd4bf44');
    a.rect(px - pw * 0.5, 1075 + bounce * 4, pw, ph, '#fffdf9', 13, '#141026', 3.5);
    a.rect(px - pw * 0.5 + 16, 1080 + bounce * 3, pw - 32, Math.max(8, ph - 10), s.fireMs > 0 ? '#ff595e' : '#2dd4bf', 8);
    a.ellipse(px - pw * 0.5 + 9, 1088 + bounce * 2, 9, 9, '#f43f5e', '#141026', 2.5);
    a.ellipse(px + pw * 0.5 - 9, 1088 + bounce * 2, 9, 9, '#f43f5e', '#141026', 2.5);
    a.toy(px, 1264, 0.44, { time: this.time, run: Math.abs(s.axis) > 0.1, jump: bounce * 0.4, palette: this.profile.palette });

    for (const ball of g.balls) {
      const col = s.fireMs > 0 ? '#ff595e' : '#fde047';
      const trailCol = s.fireMs > 0 ? '#fb923c77' : '#38bdf877';
      for (let t = 4; t >= 1; t--) {
        const sc = 1 - t * 0.18;
        a.ellipse(ball.x - ball.vx * 0.0065 * t, ball.y - ball.vy * 0.0065 * t, ball.r * sc, ball.r * sc, trailCol);
      }
      a.ellipse(ball.x, ball.y, ball.r + 3, ball.r + 3, col + '44');
      a.ellipse(ball.x, ball.y, ball.r, ball.r, col, '#141026', 3.2);
      a.ellipse(ball.x - 3, ball.y - 3, 4, 4, '#ffffff');
    }

    this.hudBar('breaker', '★ 멀티볼 벽돌깨기', `${s.wave}단계`, s.score, canHome, '#fde047');
    if (s.over) {
      if (includeOverlay) this.gameOverOverlay('breaker', '아깝다! 다시 부숴볼까?', s.score, Math.max(g.best, s.best), canHome);
    } else if (this.overCursorActive) this.resetOverCursor();
  }

  // ==========================================================================
  // 3. 은하 제트 슈팅 — Scrolling Painted Nebula + Illustrated Starfighter, Vipers, Meteors & UFO Boss!
  // ==========================================================================
  renderShooter(canHome, includeOverlay = true) {
    const a = this.art, c = a.c, g = this.arcade.shooter, s = g.state;
    const bossActive = g.enemies.some(e => e.kind === 'boss');
    const rawScroll = this.reduced ? 0 : this.time * (bossActive ? 0.28 : 0.22);
    const period = 2560;
    const offset = rawScroll % period;
    // Seamless mirrored vertical scroll (top meets top, bottom meets bottom — zero horizontal seam!)
    const drawMirroredBg = (yPos, flipY) => {
      if (yPos <= -1280 || yPos >= 1280) return true;
      if (!flipY) return drawBg(c, 'bgSpace', 0, yPos, 720, 1280);
      c.save();
      c.translate(0, yPos + 1280);
      c.scale(1, -1);
      const ok = drawBg(c, 'bgSpace', 0, 0, 720, 1280);
      c.restore();
      return ok;
    };
    if (!drawMirroredBg(offset, false)) {
      a.rect(0, 0, 720, 1280, '#1e1b4b');
    } else {
      drawMirroredBg(offset - 1280, true);
      drawMirroredBg(offset - 2560, false);
    }
    // High-speed 2-layer Parallax Warp Star Streaks!
    if (!this.reduced) {
      const warpMult = bossActive ? 1.32 : 1;
      for (let i = 0; i < 28; i++) {
        const fast = i % 3 === 0;
        const sx = (i * 157 + 31) % 696 + 12;
        const sy = ((i * 211 + this.time * (fast ? 0.96 : 0.44) * warpMult) % 1360) - 60;
        a.line([[sx, sy], [sx, sy + (fast ? 46 : 18) * warpMult]], fast ? '#7dd3fcaa' : '#fde04766', fast ? 3.2 : 2);
      }
    }

    // Lasers & Homing Star Coins
    for (const b of g.bullets) {
      if (b.homing) {
        a.ellipse(b.x, b.y + 12, 6, 14, '#fde04755');
        this.drawSpriteFit('star_coin', b.x, b.y, 26, this.time / 90);
      } else {
        const lCol = s.power >= 3 ? '#2dd4bf' : '#fde047';
        a.ellipse(b.x, b.y, 10, 24, lCol + '38');
        a.rect(b.x - 4.5, b.y - 17, 9, 34, lCol, 4.5, '#141026', 2.5);
        a.rect(b.x - 1.5, b.y - 12, 3, 22, '#ffffff', 1.5);
      }
    }

    // Go / No-Go Twin Holographic Warp Rings (Identical neutral ring styling — zero color spoilers!)
    for (const gt of (g.gates ?? [])) {
      c.save();
      if (gt.resolved) c.globalAlpha = 0.25;
      a.line([[279, gt.y], [441, gt.y]], '#38bdf877', 3);
      for (const [sideIdx, gx] of [[0, 195], [1, 525]]) {
        const rid = sideIdx === 0 ? gt.leftRune : gt.rightRune;
        const rune = COG_RUNES.find(r => r.id === rid) ?? COG_RUNES[0];
        a.ellipse(gx, gt.y, 86, 31, '#38bdf833', '#38bdf8', 3.5);
        a.ellipse(gx, gt.y, 74, 23, '#0f172acc', '#bae6fd', 2);
        this.drawSpriteFit(rune.sprite, gx - 24, gt.y, 32);
        a.label(rune.label, gx + 18, gt.y + 1, 17.5, '#ffffff', '#141026');
      }
      if (!gt.resolved) {
        const cue = COG_RUNES.find(r => r.id === gt.cueRune) ?? COG_RUNES[0];
        a.rect(164, gt.y - 72, 392, 36, '#141026ee', 18, gt.nogo ? '#f472b6' : '#38bdf8', 2.6);
        this.drawSpriteFit(cue.sprite, 190, gt.y - 54, 24);
        a.counter(gt.prompt, 372, gt.y - 54, 336, 15, '#fde047');
      }
      c.restore();
    }

    // Power-up Orbs
    for (const it of g.items) {
      const col = it.kind === 'power' ? '#fbbf24' : it.kind === 'shield' ? '#2dd4bf' : '#f43f5e';
      const label = it.kind === 'power' ? '★ 진화' : it.kind === 'shield' ? '★ 실드' : '★ 노바';
      a.ellipse(it.x, it.y, 35, 35, col + '44');
      a.ellipse(it.x, it.y, 29, 29, col, '#141026', 3.5);
      a.label(label, it.x, it.y + 1, 14.5, '#ffffff', '#141026');
    }

    // Hand-Painted UFO Mothership (+ Tractor Laser Beam!), Alien Vipers & Lava Meteors!
    for (const e of g.enemies) {
      c.save();
      if (e.kind === 'boss') {
        if ((e.laserWarnMs ?? 0) > 0) {
          c.save(); c.globalAlpha = 0.55 + Math.sin(this.time / 45) * 0.35;
          a.rect(e.x - 36, e.y + 52, 72, 1140 - e.y, '#f43f5e33');
          for (let ly = e.y + 64; ly < 1160; ly += 36) a.line([[e.x, ly], [e.x, ly + 18]], '#fb7185', 5);
          a.rect(e.x - 74, e.y + 124, 148, 30, '#141026ee', 12, '#fb7185', 2.5);
          a.label('! 레이저 회피!', e.x, e.y + 139, 14.5, '#fde047', '#141026');
          c.restore();
        } else if ((e.laserFireMs ?? 0) > 0) {
          a.rect(e.x - 42, e.y + 46, 84, 1160 - e.y, '#2dd4bf55');
          a.rect(e.x - 24, e.y + 46, 48, 1160 - e.y, '#2dd4bf', 12, '#141026', 3);
          a.rect(e.x - 10, e.y + 46, 20, 1160 - e.y, '#ffffff');
        } else {
          a.poly([[e.x - 42, e.y + 38], [e.x + 42, e.y + 38], [e.x + 82, e.y + 116], [e.x - 82, e.y + 116]], '#2dd4bf28');
        }
        if (e.hitMs > 0) c.filter = 'brightness(1.7)';
        this.drawSpriteFit('ufo_boss', e.x, e.y, 248);
        c.filter = 'none';
        a.rect(e.x - 94, e.y - 108, 188, 18, '#141026', 9);
        a.rect(e.x - 90, e.y - 104, 180 * Math.max(0, e.hp / e.maxHp), 10, '#2dd4bf', 5);
      } else {
        if (e.hitMs > 0) c.filter = 'brightness(1.7)';
        if (e.kind === 'meteor') {
          this.drawSpriteFit('meteor', e.x, e.y, 92, this.time / 420 + (e.phase ?? 0));
        } else if (e.kind === 'cruiser') {
          this.drawSpriteFit('viper', e.x, e.y, 112);
        } else {
          this.drawSpriteFit('viper', e.x, e.y, 82);
        }
      }
      c.restore();
    }

    // Visceral Arcade Shockwave Explosions & Score Popups!
    for (const ex of (g.explosions ?? [])) {
      const prog = 1 - ex.life / ex.maxLife;
      const maxR = ex.boss ? 148 : 58;
      c.save();
      c.globalAlpha = Math.min(1, ex.life / 180);
      c.strokeStyle = ex.boss ? '#fde047' : '#fb7185';
      c.lineWidth = (ex.boss ? 10 : 6) * (1 - prog) + 2;
      c.beginPath(); c.arc(ex.x, ex.y, maxR * (0.25 + prog * 0.85), 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < (ex.boss ? 8 : 4); k++) {
        const ang = (Math.PI * 2 * k) / (ex.boss ? 8 : 4) + prog * 1.4;
        const r = maxR * (0.3 + prog * 0.8);
        a.star(ex.x + Math.cos(ang) * r, ex.y + Math.sin(ang) * r, ex.boss ? 12 : 7, k % 2 ? '#fde047' : '#2dd4bf');
      }
      if (ex.pts > 0) a.label(`+${ex.pts}`, ex.x, ex.y - 18 - prog * 30, ex.boss ? 30 : 20, '#fde047', '#141026');
      c.restore();
    }

    for (const b of g.enemyBullets) {
      a.ellipse(b.x, b.y, 13, 13, '#f43f5e44');
      a.ellipse(b.x, b.y, 10, 10, '#f43f5e', '#141026', 2.8);
      a.ellipse(b.x, b.y, 4, 4, '#fde047');
    }

    // Hand-Painted Open-Cockpit Starfighter Jet + Muzzle Flash + Winged Star-Drone Escorts!
    if (!s.over) {
      c.save();
      if (s.invulnMs > 0 && Math.floor(this.time / 70) % 2 === 0) c.globalAlpha = 0.5;
      const jetBob = Math.sin(this.time / 120) * 3;
      if ((s.muzzleMs ?? 0) > 0) {
        a.star(s.x, s.y - 68 + jetBob, s.power >= 3 ? 22 : 15, '#fde047');
        a.star(s.x, s.y - 68 + jetBob, 9, '#ffffff');
      }
      if (s.power >= 2) {
        const bob = Math.sin(this.time / 140) * 5;
        this.drawSpriteFit('buddy_pico', s.x - 82, s.y + 8 + bob, 50);
        this.drawSpriteFit('buddy_pico', s.x + 82, s.y + 8 - bob, 50, 0, true);
      }
      this.drawSpriteFit('jet', s.x, s.y + jetBob, 158);
      if (s.shield > 0) {
        c.strokeStyle = '#2dd4bfcc'; c.lineWidth = 5;
        c.beginPath(); c.arc(s.x, s.y - 2, 78, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }

    a.rect(28, 1198, 664, 54, '#141026dd', 27, '#fbbf24', 3);
    for (let i = 0; i < s.maxHp; i++) {
      a.rect(52 + i * 40, 1215, 32, 20, i < s.hp ? '#2dd4bf' : '#334155', 8, '#141026', 2.5);
    }
    a.label(`무기 ${s.power}단 · 실드 ${s.shield} · 드래그 조종`, 478, 1225, 16.5, '#fde047', '#141026');

    this.hudBar('shooter', '★ 은하 제트 슈팅', `${s.wave}웨이브`, s.score, canHome, '#fde047');
    if (s.over) {
      if (includeOverlay) this.gameOverOverlay('shooter', '전투기 귀환! 다시 출격할까?', s.score, Math.max(g.best, s.best), canHome);
    } else if (this.overCursorActive) this.resetOverCursor();
  }

  // ==========================================================================
  // 4. 스타 서바이벌 — Hand-Painted Meadow Arena + Illustrated Hero, Chakrams, Slimes, Bats & Golems!
  // ==========================================================================
  renderSurvivor(canHome, includeOverlay = true) {
    const a = this.art, c = a.c, g = this.arcade.survivor, s = g.state;
    if (!drawBg(c, 'bgMeadow', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#22c55e');
    }

    // XP Level Progress Bar + 1-Back Working-Memory Crest Indicator (Zero overlap with y=128 Speech Bubble!)
    a.rect(44, 96, 412, 26, '#141026', 13);
    a.rect(48, 100, Math.max(18, 404 * (s.xp / Math.max(1, s.xpNeeded))), 18, '#fde047', 9);
    a.label(`Lv.${s.level} · 격파 ${s.kills}`, 250, 109, 14.5, '#ffffff', '#141026');
    const activeRune = COG_RUNES.find(r => r.id === s.activeCrest) ?? COG_RUNES[0];
    a.rect(468, 94, 212, 30, '#141026ee', 15, '#38bdf8', 2.4);
    if (s.choices) {
      a.counter('직전 문양 카드 = +2단!', 574, 109, 192, 13.5, '#fde047');
    } else {
      this.drawSpriteFit(activeRune.sprite, 492, 109, 22);
      a.counter(`기억 문양: ${activeRune.label}`, 584, 109, 156, 14, '#7dd3fc');
    }

    // Illustrated XP Gems & Pickups
    for (const gm of g.gems) {
      if (gm.kind === 'magnet') {
        a.ellipse(gm.x, gm.y, 17, 17, '#fbbf24', '#141026', 3);
        a.label('자석', gm.x, gm.y, 11.5, '#ffffff', '#141026');
      } else if (gm.kind === 'heal') {
        this.drawSpriteFit('star_coin', gm.x, gm.y, 32);
      } else {
        this.drawSpriteFit('xp_gem', gm.x, gm.y, 30);
      }
    }

    // Hand-Painted Monsters: Horned Purple Jelly Slimes, Crimson Bat-Bots & Golden Crusher Golems!
    for (const m of g.mobs) {
      const bounce = Math.sin(this.time / 130 + (m.id ?? m.x * 0.05)) * 3;
      a.ellipse(m.x, m.y + m.r * 0.78, m.r * 0.78, m.r * 0.24, '#14102644');
      c.save();
      if (m.hitMs > 0) c.filter = 'brightness(1.75)';
      const flip = m.x > s.x;
      if (m.elite) {
        this.drawSpriteFit('golem', m.x, m.y + bounce - 6, m.r * 2.5, 0, flip);
        c.filter = 'none';
        a.rect(m.x - 32, m.y - m.r - 28, 64, 11, '#141026', 5.5);
        a.rect(m.x - 29, m.y - m.r - 25.5, 58 * Math.max(0, m.hp / m.maxHp), 6, '#fde047', 3);
      } else if (m.speeder) {
        this.drawSpriteFit('bat', m.x, m.y + bounce, m.r * 2.7, 0, flip);
      } else {
        this.drawSpriteFit('slime', m.x, m.y + bounce, m.r * 2.35, 0, flip);
      }
      c.restore();
    }

    // Solar Nova Shockwave Rings
    for (const nv of (g.novas ?? [])) {
      const prog = 1 - nv.life / nv.maxLife;
      c.save();
      c.globalAlpha = Math.min(0.85, nv.life / 220);
      c.strokeStyle = '#fb923c';
      c.lineWidth = 9 * (1 - prog) + 2;
      c.beginPath(); c.arc(nv.x, nv.y, nv.r * (0.25 + prog * 0.85), 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#fde047';
      c.lineWidth = 4 * (1 - prog) + 1;
      c.beginPath(); c.arc(nv.x, nv.y, nv.r * (0.15 + prog * 0.72), 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    // Chain Lightning Arcs
    for (const b of g.bolts) {
      const mx = (b.x1 + b.x2) * 0.5 + Math.sin(this.time) * 18;
      const my = (b.y1 + b.y2) * 0.5 - 16;
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#141026', 11);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#2dd4bf', 6);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#ffffff', 2.5);
    }

    for (const sh of g.shots) {
      a.ellipse(sh.x, sh.y, 14, 14, '#fde04744');
      this.drawSpriteFit('star_coin', sh.x, sh.y, 24, this.time / 70);
    }

    // Floating Arcade Damage Numbers
    for (const dn of (g.dmgNums ?? [])) {
      c.save();
      c.globalAlpha = Math.min(1, dn.life / 180);
      a.label(dn.val, dn.x, dn.y, dn.crit ? 22 : 17, dn.crit ? '#fde047' : '#ffffff', '#141026');
      c.restore();
    }

    // Spinning Hand-Painted 6-Bladed Mecha Chakram Sawblades!
    const perks = s.perks ?? {};
    const bladeCount = Math.min(7, 2 + Math.floor(s.level / 2) + (perks.chakram ?? 0));
    const bladeRadius = 102 + (s.level >= 5 ? 18 : 0) + (perks.chakram ?? 0) * 10;
    c.save(); c.strokeStyle = '#ffffff77'; c.lineWidth = 3;
    c.beginPath(); c.arc(s.x, s.y - 18, bladeRadius, 0, Math.PI * 2); c.stroke(); c.restore();
    for (let b = 0; b < bladeCount; b++) {
      const ang = s.bladeAngle + (b * Math.PI * 2) / bladeCount;
      const bx = s.x + Math.cos(ang) * bladeRadius, by = s.y - 18 + Math.sin(ang) * bladeRadius;
      this.drawSpriteFit('sawblade', bx, by, 54, this.time / 48);
    }

    // Hand-Painted Star Pilot Uju with Dynamic 2-Frame Run Animation, Speed Afterimage & Hurt/Solar Forms!
    const moving = Math.hypot(s.vx, s.vz) > 0.05;
    if (!this.reduced && moving) {
      c.save();
      c.globalAlpha = 0.26;
      a.toy(s.x - s.vx * 22, s.y + 22 - s.vz * 22, 0.65, {
        time: this.time - 45,
        run: true,
        gold: s.level >= 7 || (perks.haste ?? 0) > 0,
        turn: s.vx < -0.08 ? -0.35 : s.vx > 0.08 ? 0.12 : 0,
        palette: this.profile.palette,
      });
      c.restore();
    }
    a.toy(s.x, s.y + 22, 0.68, {
      time: this.time,
      run: moving,
      hurt: s.invulnMs > 600,
      gold: s.level >= 7,
      turn: s.vx < -0.08 ? -0.35 : s.vx > 0.08 ? 0.12 : 0,
      palette: this.profile.palette,
    });
    a.rect(s.x - 34, s.y + 28, 68, 11, '#141026', 5.5);
    a.rect(s.x - 31, s.y + 30.5, 62 * Math.max(0, s.hp / s.maxHp), 6, '#fde047', 3);

    if (!s.choices) {
      const joy = this.joystick;
      const jx = joy ? joy.x : 360, jy = joy ? joy.y : 1138;
      a.ellipse(jx, jy, 42, 42, '#14102655');
      a.ellipse(joy ? joy.knobX : jx, joy ? joy.knobY : jy, 19, 19, '#fbbf24', '#141026', 3);
      a.rect(136, 1204, 448, 42, '#141026dd', 21, '#fbbf24', 2.5);
      a.label('드래그하여 360° 이동 · 레벨업 스킬 진화!', 360, 1225, 16.5, '#ffffff', '#141026');
    }

    this.hudBar('survivor', '★ 스타 서바이벌', `Lv.${s.level}`, s.score, canHome, '#fde047');
    if (!s.choices && this.perkCursorActive) this.resetPerkCursor();
    if (!s.over && this.overCursorActive) this.resetOverCursor();
    if (includeOverlay) this.renderModalOverlay('survivor', canHome);
  }

  renderModalOverlay(mode, canHome = true) {
    if (mode === 'merge') {
      const g = this.arcade.merge, s = g.state;
      if (s.over) this.gameOverOverlay('merge', '유리병이 가득 찼어요!', s.score, Math.max(g.best, s.best), canHome);
      return;
    }
    if (mode === 'breaker') {
      const g = this.arcade.breaker, s = g.state;
      if (s.over) this.gameOverOverlay('breaker', '아깝다! 다시 부숴볼까?', s.score, Math.max(g.best, s.best), canHome);
      return;
    }
    if (mode === 'shooter') {
      const g = this.arcade.shooter, s = g.state;
      if (s.over) this.gameOverOverlay('shooter', '전투기 귀환! 다시 출격할까?', s.score, Math.max(g.best, s.best), canHome);
      return;
    }
    if (mode !== 'survivor') return;
    const a = this.art, g = this.arcade.survivor, s = g.state, perks = s.perks ?? {};
    // Roguelite 3-Card Skill Evolution Selection Overlay + Neutral 1-Back Crest Badges!
    if (s.choices && !s.over) {
      if (this._lastChoices !== s.choices) {
        this._lastChoices = s.choices;
        this.perkFocus = 0;
        this.perkCursorActive = false;
      }
      a.rect(0, 126, 720, 1154, '#0f172abb');
      a.rect(64, 308, 592, 86, '#141026f5', 26, '#fde047', 3.5);
      a.label(`★ Lv.${s.level} 무기 진화! 카드 1장을 선택하세요`, 360, 338, 21.5, '#fde047', '#141026');
      a.counter('직전 기억 문양과 같은 문양 카드는 +2단 슈퍼 진화!', 360, 372, 540, 15, '#7dd3fc');
      const hasCrests = s.choiceCrestsOwner === s.choices && Array.isArray(s.choiceCrests);
      s.choices.forEach((pid, idx) => {
        const info = SURVIVOR_PERKS.find(p => p.id === pid) ?? SURVIVOR_PERKS[0];
        const curRank = perks[pid] ?? 0;
        const cy = 412 + idx * 162;
        a.rect(88, cy + 6, 552, 142, '#14102666', 26);
        a.rect(84, cy, 552, 142, '#fffdf9', 26, info.color, 4);
        a.rect(104, cy + 21, 100, 100, info.color + '28', 22, '#141026', 2.8);
        this.drawSpriteFit(info.sprite, 154, cy + 71, 74);
        a.rect(224, cy + 20, 134, 26, accessibleBadgeFill(info.color), 13, '#141026', 2.2);
        a.label(`${idx + 1} · ${curRank === 0 ? '★ 신규 진화' : `Lv.${curRank} → ${curRank + 1}`}`, 291, cy + 33, 13, '#ffffff', '#141026');
        if (hasCrests) {
          const cRune = COG_RUNES.find(r => r.id === s.choiceCrests[idx]) ?? COG_RUNES[0];
          a.rect(468, cy + 17, 148, 32, '#1e293b', 16, '#94a3b8', 2.2);
          this.drawSpriteFit(cRune.sprite, 490, cy + 33, 21);
          a.label(`문양 · ${cRune.label}`, 554, cy + 33, 13.5, '#e2e8f0', '#141026');
        }
        a.text(info.name, 224, cy + 74, 24, '#141026', 'left', 900);
        a.counter(info.desc, 224, cy + 110, 386, 15.5, '#334155', 'left');
        if (this.perkCursorActive && this.perkFocus === idx) {
          drawFocusRing(a.c, 79, cy - 5, 562, 152, 30);
        }
      });
    }
    if (s.over) this.gameOverOverlay('survivor', '포위망 돌파 종료! 다시 도전!', s.score, Math.max(g.best, s.best), canHome);
  }
}
