import { Art } from './art.js';
import { PLANET_TIERS } from './fun-games.js';
import { drawSprite, drawBg, ensureSprites, SPRITE_RECTS } from './sprites.js';
import { restorationStatus, SECTOR_STORY } from './story.js';

export class FunRenderer {
  constructor(ctx, arcade, profile) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.time = 0;
    this.joystick = null;
    this.reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    ensureSprites();
  }
  update(ms) { this.time += ms; }

  drawSpriteFit(name, cx, cy, maxDim, angle = 0, flipX = false) {
    const rect = SPRITE_RECTS[name];
    if (!rect) return false;
    const scale = maxDim / Math.max(rect.w, rect.h);
    return drawSprite(this.art.c, name, cx, cy, rect.w * scale, rect.h * scale, angle, flipX);
  }

  hudBar(mode, title, subtitle, score, canHome, accent = '#fde047') {
    const a = this.art;
    const restored = restorationStatus(this.arcade, this.profile).done[mode];
    const info = SECTOR_STORY[mode];
    a.home(canHome);
    a.rect(134, 29, 378, 58, '#14102644', 29);
    a.rect(131, 26, 378, 58, restored ? '#ecfdf5' : '#fffdf9', 29, restored ? '#10b981' : '#141026', 3.5);
    a.counter(restored ? `${title} · ★ 복구됨` : title, 320, 44, 340, 19.5, restored ? '#047857' : '#141026');
    const goalHint = restored ? `${subtitle} · 점수 ${score}` : `${info?.goalText ?? subtitle} · 점수 ${score}`;
    a.counter(goalHint, 320, 68, 348, 14, restored ? '#059669' : '#0284c7');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, accent);
  }

  gameOverOverlay(mode, title, score, best, canHome = true) {
    const a = this.art;
    const restored = restorationStatus(this.arcade, this.profile).done[mode];
    const info = SECTOR_STORY[mode];
    a.rect(0, 0, 720, 1280, '#141026cc');
    a.home(canHome);
    a.rect(76, 364, 568, 474, '#fffdf9', 34, '#141026', 4);
    a.rect(94, 382, 532, 86, restored ? '#10b981' : '#fbbf24', 24, '#141026', 3.5);
    a.counter(title, 360, 425, 496, 30, restored ? '#ffffff' : '#141026');
    a.text(`이번 점수  ${score}`, 360, 514, 36, '#141026', 'center', 900);
    a.text(`최고 기록  ${Math.max(best, score)}`, 360, 566, 23, '#0284c7', 'center', 850);
    a.counter(restored ? (info?.clearText ?? '★ 이 구역 복구 완료!') : (info?.goalText ?? ''), 360, 608, 490, 16.5, restored ? '#059669' : '#d97706');
    a.rect(132, 638, 456, 90, '#f97316', 28, '#141026', 4);
    a.label('★ 터치하여 다시 한 판!', 360, 683, 30, '#ffffff', '#141026');
    a.rect(132, 742, 456, 66, '#0284c7', 22, '#141026', 3.5);
    a.label('◀ 오락실 목록으로 돌아가기', 360, 775, 22, '#ffffff', '#141026');
  }

  // ==========================================================================
  // Hand-Painted Kawaii Planet Sprites (Suika x Cookie Run Quality!)
  // ==========================================================================
  drawPlanetOrb(x, y, tier, angle = 0, scale = 1) {
    const info = PLANET_TIERS[tier] ?? PLANET_TIERS[0];
    const r = info.r * scale;
    const name = `planet_${tier}`;
    const rect = SPRITE_RECTS[name];
    // Calibrate sprite outer width so spherical body matches exact physics radius r!
    const mult =
      tier === 4 ? 2.86 :
      tier === 5 ? 2.82 :
      tier === 6 ? 2.42 :
      tier === 7 ? 2.28 :
      tier === 0 ? 2.22 :
      tier === 3 ? 2.14 : 2.06;
    if (rect && drawSprite(this.art.c, name, x, y, r * mult, r * mult * (rect.h / rect.w), angle)) {
      return;
    }
    this.art.ellipse(x, y, r, r, info.color, '#141026', 3.5);
  }

  // ==========================================================================
  // 1. 행성 팡팡 머지 — Hand-Painted Cosmic Nebula + UFO Claw Grabber + 8 Planet Sprites!
  // ==========================================================================
  renderMerge(canHome) {
    const a = this.art, c = a.c, g = this.arcade.merge, s = g.state;
    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#312e81');
    }

    // Overhead UFO Crane Rail & Next Planet Bubble (Zero overlap with y=92..152 Speech Bubble!)
    a.rect(44, 172, 632, 10, '#e2e8f0', 5, '#141026', 3);
    a.rect(34, 92, 150, 60, '#fffdf9', 20, '#141026', 3.2);
    a.text('다음', 72, 122, 17, '#141026', 'center', 900);
    this.drawPlanetOrb(140, 122, s.nextTier, 0, 0.52);

    // Warm Frosted-Ivory Crystal Gravity Jar over Painted Nebula
    a.rect(38, 1094, 644, 24, '#f59e0b', 12, '#141026', 3.5);
    a.rect(52, 272, 616, 828, '#fffdf7d8', 28, '#141026', 4.5);
    a.rect(68, 296, 12, 774, '#ffffffaa', 6);
    a.rect(44, 262, 632, 18, '#7dd3fc', 9, '#141026', 3.5);

    // Danger Dashed Line
    const dangerPulse = s.dangerMs > 0 ? 0.9 : 0.45;
    c.save(); c.globalAlpha = dangerPulse;
    for (let lx = 76; lx < 640; lx += 34) {
      a.line([[lx, 296], [lx + 18, 296]], '#f43f5e', 4);
    }
    c.restore();

    // Hand-Painted UFO Claw Crane & Aim Dotted Line!
    if (!s.over) {
      c.save(); c.globalAlpha = 0.5;
      for (let ly = 258; ly < 1082; ly += 26) {
        a.line([[s.aimX, ly], [s.aimX, ly + 11]], '#0284c7', 4);
      }
      c.restore();
      const cx = s.aimX;
      if (!this.drawSpriteFit('claw', cx, 206, 88)) {
        a.ellipse(cx, 198, 40, 14, '#fde047', '#141026', 3);
      }
      if (s.cooldownMs <= 120) {
        this.drawPlanetOrb(cx, 248, s.currentTier, 0, 1);
      }
    }

    for (const o of g.orbs) {
      this.drawPlanetOrb(o.x, o.y, o.tier, o.angle, 1);
    }

    for (const p of g.pops) {
      const prog = 1 - p.life / 520;
      c.save();
      c.globalAlpha = Math.min(1, p.life / 220);
      c.strokeStyle = p.color;
      c.lineWidth = 6 * (1 - prog) + 2;
      c.beginPath(); c.arc(p.x, p.y, p.r * (0.7 + prog * 0.9), 0, Math.PI * 2); c.stroke();
      a.label(p.text, p.x, p.y - 24 - prog * 36, 30, '#fde047', '#141026');
      c.restore();
    }

    // Illustrated Planet Evolution Guide Card
    a.rect(45, 1134, 630, 110, '#fffdf9', 26, '#141026', 3.5);
    a.text('행성 진화 순서 · 같은 행성끼리 닿으면 합체 폭발!', 360, 1157, 15.5, '#db2777', 'center', 900);
    PLANET_TIERS.forEach((t, idx) => {
      const px = 94 + idx * 76, py = 1203;
      const sc = Math.min(0.72, 18 / t.r);
      this.drawPlanetOrb(px, py, idx, 0, sc);
      if (idx < PLANET_TIERS.length - 1) {
        a.poly([[px + 28, py - 5], [px + 38, py], [px + 28, py + 5]], '#94a3b8');
      }
    });

    this.hudBar('merge', '★ 행성 팡팡 머지', `최고 ${Math.max(g.best, s.best, s.score)}`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('merge', '유리병이 가득 찼어요!', s.score, Math.max(g.best, s.best), canHome);
  }

  // ==========================================================================
  // 2. 멀티볼 벽돌깨기 — Painted Space Pinball + Illustrated Bomb/Gem Bricks & Hero!
  // ==========================================================================
  renderBreaker(canHome) {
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

    // Lives & Status (100% visible at top of pinball arena; Speech Bubble renders below arena at y=1146!)
    a.rect(48, 122, 146, 40, '#141026cc', 20, '#fbbf24', 2.2);
    for (let i = 0; i < 3; i++) {
      if (i < s.lives) this.drawSpriteFit('star_coin', 78 + i * 40, 142, 26);
      else a.star(78 + i * 40, 142, 10, '#475569');
    }
    a.rect(416, 122, 252, 40, '#141026cc', 20, '#2dd4bf', 2.2);
    if (s.fireMs > 0) a.label('★ 관통 파이어볼!', 542, 142, 16.5, '#fde047', '#141026');
    else if (s.wideMs > 0) a.label('↔ 와이드 패들 가동!', 542, 142, 16.5, '#2dd4bf', '#141026');
    else a.label(`활성 볼 ${g.balls.length}개 · 드래그`, 542, 142, 16, '#ffffff', '#141026');

    // Illustrated Bricks, Bomb Sprites & Gem Core Vaults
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
      } else {
        const col = b.hitMs > 0 ? '#ffffff' : b.color;
        a.rect(bx, by, bw, bh, col, 10);
        if (!b.hitMs) {
          c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.clip();
          a.rect(bx, by + bh - 8, bw, 8, '#1410262b');
          a.rect(bx + 8, by + 5, bw * 0.44, 5, '#ffffffbb', 2.5);
          c.restore();
        }
        a.rect(bx, by, bw, bh, '#00000000', 10, '#141026', 3.2);
        if (b.hp > 1) a.label(b.hp, b.x, b.y + 1, 16, '#ffffff', '#141026');
      }
    }

    for (const d of g.drops) {
      const col = d.kind === 'multiball' ? '#fbbf24' : d.kind === 'wide' ? '#2dd4bf' : '#f43f5e';
      const txt = d.kind === 'multiball' ? '×3 멀티볼' : d.kind === 'wide' ? '↔ 와이드' : '★ 관통볼';
      a.rect(d.x - 48, d.y - 17, 96, 34, col, 17, '#141026', 3.2);
      a.label(txt, d.x, d.y, 14.5, '#ffffff', '#141026');
    }

    // Hover Paddle + Illustrated Star Pilot Uju!
    const pw = g.paddleWidth, px = s.paddleX;
    a.rect(px - pw * 0.5, 1075, pw, 26, '#fffdf9', 13, '#141026', 3.5);
    a.rect(px - pw * 0.5 + 16, 1080, pw - 32, 16, s.fireMs > 0 ? '#ff595e' : '#2dd4bf', 8);
    a.ellipse(px - pw * 0.5 + 9, 1088, 9, 9, '#f43f5e', '#141026', 2.5);
    a.ellipse(px + pw * 0.5 - 9, 1088, 9, 9, '#f43f5e', '#141026', 2.5);
    a.toy(px, 1264, 0.38, { time: this.time, run: Math.abs(s.axis) > 0.1, palette: this.profile.palette });

    for (const ball of g.balls) {
      const col = s.fireMs > 0 ? '#ff595e' : '#fde047';
      const trailCol = s.fireMs > 0 ? '#fb923c88' : '#7dd3fc88';
      for (let t = 2; t >= 1; t--) {
        a.ellipse(ball.x - ball.vx * 0.008 * t, ball.y - ball.vy * 0.008 * t, ball.r * (1 - t * 0.25), ball.r * (1 - t * 0.25), trailCol);
      }
      a.ellipse(ball.x, ball.y, ball.r, ball.r, col, '#141026', 3.2);
      a.ellipse(ball.x - 3, ball.y - 3, 3.5, 3.5, '#ffffff');
    }

    this.hudBar('breaker', '★ 멀티볼 벽돌깨기', `${s.wave}단계`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('breaker', '아깝다! 다시 부숴볼까?', s.score, Math.max(g.best, s.best), canHome);
  }

  // ==========================================================================
  // 3. 은하 제트 슈팅 — Scrolling Painted Nebula + Illustrated Starfighter, Vipers, Meteors & UFO Boss!
  // ==========================================================================
  renderShooter(canHome) {
    const a = this.art, c = a.c, g = this.arcade.shooter, s = g.state;
    const rawScroll = this.reduced ? 0 : this.time * 0.085;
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

    // Lasers & Homing Star Coins
    for (const b of g.bullets) {
      if (b.homing) {
        this.drawSpriteFit('star_coin', b.x, b.y, 26, this.time / 90);
      } else {
        a.rect(b.x - 4.5, b.y - 17, 9, 34, s.power >= 3 ? '#2dd4bf' : '#fde047', 4.5, '#141026', 2.5);
        a.rect(b.x - 1.5, b.y - 12, 3, 22, '#ffffff', 1.5);
      }
    }

    // Power-up Orbs
    for (const it of g.items) {
      const col = it.kind === 'power' ? '#fbbf24' : it.kind === 'shield' ? '#2dd4bf' : '#f43f5e';
      const label = it.kind === 'power' ? '★ 진화' : it.kind === 'shield' ? '★ 실드' : '★ 폭탄';
      a.ellipse(it.x, it.y, 29, 29, col, '#141026', 3.5);
      a.label(label, it.x, it.y + 1, 14.5, '#ffffff', '#141026');
    }

    // Hand-Painted UFO Mothership, Alien Vipers & Lava Meteors!
    for (const e of g.enemies) {
      c.save();
      if (e.hitMs > 0) c.filter = 'brightness(1.7)';
      if (e.kind === 'boss') {
        a.poly([[e.x - 42, e.y + 38], [e.x + 42, e.y + 38], [e.x + 82, e.y + 116], [e.x - 82, e.y + 116]], '#2dd4bf28');
        this.drawSpriteFit('ufo_boss', e.x, e.y, 248);
        c.filter = 'none';
        a.rect(e.x - 94, e.y - 108, 188, 18, '#141026', 9);
        a.rect(e.x - 90, e.y - 104, 180 * Math.max(0, e.hp / e.maxHp), 10, '#2dd4bf', 5);
      } else if (e.kind === 'meteor') {
        this.drawSpriteFit('meteor', e.x, e.y, 92, this.time / 420 + (e.phase ?? 0));
      } else if (e.kind === 'cruiser') {
        this.drawSpriteFit('viper', e.x, e.y, 112);
      } else {
        this.drawSpriteFit('viper', e.x, e.y, 82);
      }
      c.restore();
    }

    for (const b of g.enemyBullets) {
      a.ellipse(b.x, b.y, 10, 10, '#f43f5e', '#141026', 2.8);
      a.ellipse(b.x, b.y, 4, 4, '#fde047');
    }

    // Hand-Painted Open-Cockpit Starfighter Jet + Winged Star-Drone Escorts!
    if (!s.over) {
      c.save();
      if (s.invulnMs > 0 && Math.floor(this.time / 70) % 2 === 0) c.globalAlpha = 0.5;
      if (s.power >= 2) {
        const bob = Math.sin(this.time / 140) * 5;
        this.drawSpriteFit('buddy_pico', s.x - 82, s.y + 8 + bob, 50);
        this.drawSpriteFit('buddy_pico', s.x + 82, s.y + 8 - bob, 50, 0, true);
      }
      this.drawSpriteFit('jet', s.x, s.y + Math.sin(this.time / 120) * 3, 158);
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
    if (s.over) this.gameOverOverlay('shooter', '전투기 귀환! 다시 출격할까?', s.score, Math.max(g.best, s.best), canHome);
  }

  // ==========================================================================
  // 4. 스타 서바이벌 — Hand-Painted Meadow Arena + Illustrated Hero, Chakrams, Slimes, Bats & Golems!
  // ==========================================================================
  renderSurvivor(canHome) {
    const a = this.art, c = a.c, g = this.arcade.survivor, s = g.state;
    if (!drawBg(c, 'bgMeadow', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#22c55e');
    }

    // XP Level Progress Bar
    a.rect(128, 96, 464, 26, '#141026', 13);
    a.rect(132, 100, Math.max(18, 456 * (s.xp / Math.max(1, s.xpNeeded))), 18, '#fde047', 9);
    a.label(`Lv.${s.level} · 격파 ${s.kills}`, 360, 109, 14.5, '#ffffff', '#141026');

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

    // Chain Lightning Arcs
    for (const b of g.bolts) {
      const mx = (b.x1 + b.x2) * 0.5 + Math.sin(this.time) * 18;
      const my = (b.y1 + b.y2) * 0.5 - 16;
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#141026', 11);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#2dd4bf', 6);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#ffffff', 2.5);
    }

    for (const sh of g.shots) {
      this.drawSpriteFit('star_coin', sh.x, sh.y, 24, this.time / 70);
    }

    // Spinning Hand-Painted 6-Bladed Mecha Chakram Sawblades!
    const bladeCount = Math.min(5, 2 + Math.floor(s.level / 2));
    const bladeRadius = 102 + (s.level >= 5 ? 18 : 0);
    c.save(); c.strokeStyle = '#ffffff77'; c.lineWidth = 3;
    c.beginPath(); c.arc(s.x, s.y - 18, bladeRadius, 0, Math.PI * 2); c.stroke(); c.restore();
    for (let b = 0; b < bladeCount; b++) {
      const ang = s.bladeAngle + (b * Math.PI * 2) / bladeCount;
      const bx = s.x + Math.cos(ang) * bladeRadius, by = s.y - 18 + Math.sin(ang) * bladeRadius;
      this.drawSpriteFit('sawblade', bx, by, 54, this.time / 48);
    }

    // Hand-Painted Star Pilot Uju with Dynamic 2-Frame Run Animation & Hurt/Solar Forms!
    const moving = Math.hypot(s.vx, s.vz) > 0.05;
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

    const joy = this.joystick;
    const jx = joy ? joy.x : 360, jy = joy ? joy.y : 1138;
    a.ellipse(jx, jy, 42, 42, '#14102655');
    a.ellipse(joy ? joy.knobX : jx, joy ? joy.knobY : jy, 19, 19, '#fbbf24', '#141026', 3);
    a.rect(136, 1204, 448, 42, '#141026dd', 21, '#fbbf24', 2.5);
    a.label('드래그하여 360° 이동 · 무기 자동 진화!', 360, 1225, 16.5, '#ffffff', '#141026');

    this.hudBar('survivor', '★ 스타 서바이벌', `Lv.${s.level}`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('survivor', '포위망 돌파 종료! 다시 도전!', s.score, Math.max(g.best, s.best), canHome);
  }
}
