import { Art } from './art.js';
import { PLANET_TIERS } from './fun-games.js';
import { picoToy } from './harbor-art.js';

export class FunRenderer {
  constructor(ctx, arcade, profile) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.time = 0;
    this.joystick = null;
    this.reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  }
  update(ms) { this.time += ms; }

  hudBar(title, subtitle, score, canHome, accent = '#fde047') {
    const a = this.art;
    a.home(canHome);
    // Pure 2D Flat White HUD Pill + Flat Dark Coin Pill (zero bevels or muddy gradients!)
    a.rect(134, 29, 378, 58, '#0b132b28', 29);
    a.rect(131, 26, 378, 58, '#ffffff', 29, '#0b132b', 3.5);
    a.text(title, 320, 44, 19, '#0b132b', 'center', 900);
    a.text(`${subtitle} · 점수 ${score}`, 320, 68, 15, '#0284c7', 'center', 850);

    a.rect(533, 28, 160, 54, '#1e293b', 27, '#0b132b', 3.5);
    a.coin(565, 55, 0.58);
    a.counter(this.profile.coins, 634, 56, 92, 26, accent);
  }

  gameOverOverlay(title, score, best) {
    const a = this.art;
    a.rect(0, 0, 720, 1280, '#0b132bcc');
    a.rect(76, 388, 568, 426, '#ffffff', 34, '#0b132b', 4);
    a.rect(94, 406, 532, 92, '#fde047', 24, '#0b132b', 3.5);
    a.label(title, 360, 452, 35, '#ffffff', '#0b132b');
    a.text(`이번 점수  ${score}`, 360, 554, 36, '#0f172a', 'center', 900);
    a.text(`최고 기록  ${best}`, 360, 612, 24, '#0284c7', 'center', 850);
    a.rect(132, 662, 456, 104, '#ff9f1c', 30, '#0b132b', 4);
    a.label('★ 터치하여 다시 한 판!', 360, 714, 32, '#ffffff', '#0b132b');
  }

  // ==========================================================================
  // 100% Pure 2D Cel-Shaded Planets (Suika Game Style: Flat Color + Crisp Hard Crescent Shadow + Bean Shine!)
  // ==========================================================================
  drawPlanetOrb(x, y, tier, angle = 0, scale = 1) {
    const a = this.art, c = a.c, info = PLANET_TIERS[tier] ?? PLANET_TIERS[0];
    const r = info.r * scale;
    const flatPalette = ['#ff70a6', '#fde047', '#ff595e', '#38bdf8', '#fb923c', '#2dd4bf', '#facc15', '#a855f7'];
    const baseCol = flatPalette[tier] ?? info.color;

    c.save();
    c.translate(x, y);
    c.rotate(angle);

    // Tier 0: Pure 2D Konpeito Candy bumps
    if (tier === 0) {
      for (let i = 0; i < 8; i++) {
        const ba = (i * Math.PI) / 4;
        a.ellipse(Math.cos(ba) * r * 0.88, Math.sin(ba) * r * 0.88, r * 0.28, r * 0.28, baseCol, '#0b132b', 3.5);
      }
    }

    // Tier 4 & Tier 5: Back Half of Flat 2D Ring
    if (tier === 4 || tier === 5) {
      const tilt = tier === 4 ? -0.24 : 0.32;
      const ringCol = tier === 4 ? '#fde047' : '#bae6fd';
      c.save(); c.rotate(tilt);
      c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(6, r * 0.22);
      c.beginPath(); c.ellipse(0, 0, r * 1.4, r * 0.34, 0, Math.PI, Math.PI * 2); c.stroke();
      c.strokeStyle = ringCol; c.lineWidth = Math.max(3.5, r * 0.12);
      c.beginPath(); c.ellipse(0, 0, r * 1.4, r * 0.34, 0, Math.PI, Math.PI * 2); c.stroke();
      c.restore();
    }

    // Tier 6 & Tier 7: Pure 2D Scalloped Corona Petals
    if (tier >= 6) {
      for (let i = 0; i < 12; i++) {
        const sa = (i * Math.PI) / 6 + (this.reduced ? 0 : this.time / 650);
        a.ellipse(Math.cos(sa) * r * 0.94, Math.sin(sa) * r * 0.94, r * 0.23, r * 0.23, tier === 7 ? (i % 2 ? '#2dd4bf' : '#f472b6') : (i % 2 ? '#ff595e' : '#fb923c'), '#0b132b', 3);
      }
    }

    // Pure Flat 2D Circle + Clipped 2D Surface Illustrations + Hard-Edged Cel Shadow!
    a.ellipse(0, 0, r, r, baseCol);
    c.save();
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.clip();

    if (tier === 1) {
      a.ellipse(-r * 0.42, -r * 0.2, r * 0.18, r * 0.14, '#f59e0b55');
      a.ellipse(r * 0.44, r * 0.22, r * 0.2, r * 0.16, '#f59e0b55');
    } else if (tier === 2) {
      a.ellipse(0, -r * 0.88, r * 0.65, r * 0.34, '#ffffff');
      a.rect(-r, r * 0.24, r * 2, r * 0.16, '#e11d4855');
    } else if (tier === 3) {
      a.ellipse(-r * 0.38, -r * 0.18, r * 0.42, r * 0.28, '#22c55e');
      a.ellipse(r * 0.38, r * 0.26, r * 0.44, r * 0.3, '#22c55e');
      a.ellipse(0, -r * 0.86, r * 0.6, r * 0.22, '#ffffff');
    } else if (tier === 4) {
      a.rect(-r, -r * 0.44, r * 2, r * 0.18, '#fed7aa');
      a.rect(-r, r * 0.2, r * 2, r * 0.2, '#ea580c66');
    } else if (tier === 5) {
      a.rect(-r, -r * 0.42, r * 2, r * 0.2, '#99f6e4');
      a.rect(-r, r * 0.22, r * 2, r * 0.18, '#0d948855');
    }

    // Crisp Hard-Edged 2D Crescent Cel-Shadow along bottom-right (ZERO blurry gradient!)
    c.fillStyle = '#0b132b1a';
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.arc(-r * 0.22, -r * 0.24, r * 0.96, 0, Math.PI * 2, true);
    c.fill();

    // Crisp Flat White Bean Highlight on top-left
    c.save(); c.translate(-r * 0.36, -r * 0.38); c.rotate(-0.55);
    a.ellipse(0, 0, Math.max(4, r * 0.24), Math.max(2.5, r * 0.11), '#ffffffdd');
    c.restore();
    c.restore();

    // Bold Uniform 2D Comic Ink Outline around Planet Sphere
    c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(3, Math.min(4.5, r * 0.09));
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();

    // Kawaii 2D Face
    const eyeOff = Math.max(7, r * 0.28), eyeR = Math.max(3.5, r * 0.125);
    a.ellipse(-eyeOff * 1.4, r * 0.1, eyeR * 0.9, eyeR * 0.5, '#fb7185');
    a.ellipse(eyeOff * 1.4, r * 0.1, eyeR * 0.9, eyeR * 0.5, '#fb7185');
    for (const side of [-1, 1]) {
      if (tier === 1 && side === 1) {
        a.line([[side * eyeOff - eyeR * 0.8, -r * 0.04], [side * eyeOff, -r * 0.12], [side * eyeOff + eyeR * 0.8, -r * 0.04]], '#0b132b', Math.max(2.5, r * 0.08));
      } else {
        a.ellipse(side * eyeOff, -r * 0.04, eyeR, eyeR * 1.12, '#0b132b');
        if (tier >= 6) a.star(side * eyeOff, -r * 0.04, eyeR * 0.7, '#fde047');
        else a.ellipse(side * eyeOff - eyeR * 0.28, -r * 0.09, eyeR * 0.38, eyeR * 0.4, '#ffffff');
      }
    }
    if (tier === 3 || tier >= 5) {
      c.fillStyle = '#f43f5e'; c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(2, r * 0.06);
      c.beginPath(); c.arc(0, r * 0.08, eyeR * 0.92, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
    } else {
      a.line([[-eyeR * 0.7, r * 0.12], [0, r * 0.21], [eyeR * 0.7, r * 0.12]], '#0b132b', Math.max(2.4, r * 0.07));
    }

    // Front Half of Flat 2D Planetary Ring
    if (tier === 4 || tier === 5) {
      const tilt = tier === 4 ? -0.24 : 0.32;
      const ringCol = tier === 4 ? '#fde047' : '#bae6fd';
      c.save(); c.rotate(tilt);
      c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(6, r * 0.22);
      c.beginPath(); c.ellipse(0, 0, r * 1.4, r * 0.34, 0, 0.08, Math.PI - 0.08); c.stroke();
      c.strokeStyle = ringCol; c.lineWidth = Math.max(3.5, r * 0.12);
      c.beginPath(); c.ellipse(0, 0, r * 1.4, r * 0.34, 0, 0.08, Math.PI - 0.08); c.stroke();
      c.restore();
    }
    if (tier === 7) {
      a.poly([[-16, -r - 2], [-20, -r - 22], [-6, -r - 12], [0, -r - 26], [6, -r - 12], [20, -r - 22], [16, -r - 2]], '#fde047', '#0b132b', 3);
    }
    c.restore();
  }

  // ==========================================================================
  // 1. 행성 팡팡 머지 — Pure 2D Pastel Illustration (Suika Game Style!)
  // ==========================================================================
  renderMerge(canHome) {
    const a = this.art, c = a.c, g = this.arcade.merge, s = g.state;
    // Pure Flat 2D Pastel Cosmos Bands (no smooth gradient!)
    a.rect(0, 0, 720, 1280, '#4c1d95');
    a.rect(0, 480, 720, 800, '#6d28d9');
    a.rect(0, 860, 720, 420, '#8b5cf6');
    for (let i = 0; i < 16; i++) {
      a.star((i * 167 + 29) % 720, 104 + ((i * 61) % 340), 3.5 + (i % 3), '#fde047');
    }

    // 2D Crane Rail & Next Planet Pill
    a.rect(44, 152, 632, 10, '#e2e8f0', 5, '#0b132b', 3);
    a.rect(34, 108, 154, 62, '#ffffff', 22, '#0b132b', 3.5);
    a.text('다음', 76, 139, 17, '#0f172a', 'center', 900);
    this.drawPlanetOrb(142, 139, s.nextTier, 0, 0.55);

    // Pure 2D Flat Jar & Warm Cream Interior + Flat Wooden Shelf
    a.rect(38, 1094, 644, 24, '#f59e0b', 12, '#0b132b', 3.5);
    a.rect(52, 262, 616, 838, '#fffbeb', 26, '#0b132b', 4.5);
    a.rect(68, 286, 12, 784, '#ffffff', 6);
    a.rect(44, 252, 632, 18, '#7dd3fc', 9, '#0b132b', 3.5);

    // 2D Danger Dashed Line
    const dangerPulse = s.dangerMs > 0 ? 0.85 : 0.45;
    c.save(); c.globalAlpha = dangerPulse;
    for (let lx = 76; lx < 640; lx += 34) {
      a.line([[lx, 288], [lx + 18, 288]], '#f43f5e', 4);
    }
    c.restore();

    // 2D UFO Claw Crane & Aim Dotted Line
    if (!s.over) {
      c.save(); c.globalAlpha = 0.45;
      for (let ly = 248; ly < 1082; ly += 26) {
        a.line([[s.aimX, ly], [s.aimX, ly + 11]], '#38bdf8', 4);
      }
      c.restore();
      const open = s.cooldownMs > 120 ? 16 : 0;
      const cx = s.aimX;
      a.line([[cx - 18, 186], [cx - 34 - open, 218], [cx - 20 - open, 244]], '#0b132b', 9);
      a.line([[cx - 18, 186], [cx - 34 - open, 218], [cx - 20 - open, 244]], '#e2e8f0', 4.5);
      a.line([[cx + 18, 186], [cx + 34 + open, 218], [cx + 20 + open, 244]], '#0b132b', 9);
      a.line([[cx + 18, 186], [cx + 34 + open, 218], [cx + 20 + open, 244]], '#e2e8f0', 4.5);
      a.toy(cx, 166, 0.36, { time: this.time, run: false, palette: this.profile.palette });
      a.ellipse(cx, 178, 42, 13, '#fde047', '#0b132b', 3.5);
      for (const lx of [-20, 0, 20]) a.ellipse(cx + lx, 178, 4, 4, '#2dd4bf', '#0b132b', 1.8);
      if (s.cooldownMs <= 120) {
        this.drawPlanetOrb(cx, 232, s.currentTier, 0, 1);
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
      a.label(p.text, p.x, p.y - 24 - prog * 36, 28, '#fde047', '#0b132b');
      c.restore();
    }

    // Pure 2D Evolution Guide Bar
    a.rect(45, 1134, 630, 110, '#ffffff', 26, '#0b132b', 3.5);
    a.text('행성 진화 순서 · 같은 행성끼리 닿으면 합체 폭발!', 360, 1157, 15, '#e11d48', 'center', 900);
    PLANET_TIERS.forEach((t, idx) => {
      const px = 94 + idx * 76, py = 1203;
      const sc = Math.min(0.72, 18 / t.r);
      this.drawPlanetOrb(px, py, idx, 0, sc);
      if (idx < PLANET_TIERS.length - 1) {
        a.poly([[px + 28, py - 5], [px + 38, py], [px + 28, py + 5]], '#94a3b8');
      }
    });

    this.hudBar('🪐 행성 팡팡 머지', `최고 ${s.best}`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('유리병이 가득 찼어요!', s.score, s.best);
  }

  // ==========================================================================
  // 2. 멀티볼 벽돌깨기 — 100% Pure 2D Cel-Shaded Candy Bricks (ZERO LEGO Studs!)
  // ==========================================================================
  renderBreaker(canHome) {
    const a = this.art, c = a.c, g = this.arcade.breaker, s = g.state;
    // Pure Flat 2D Sky-Blue Arcade Playfield
    a.rect(0, 0, 720, 1280, '#0284c7');
    a.rect(28, 114, 664, 1024, '#0369a1', 24, '#0b132b', 4);

    // Crisp Flat 2D Playfield Center Emblem
    a.ellipse(360, 690, 120, 120, '#0284c7');
    a.star(360, 690, 56, '#0ea5e9');
    for (let i = 0; i < 3; i++) {
      const cy = 885 - i * 42;
      a.line([[320, cy + 15], [360, cy], [400, cy + 15]], '#38bdf866', 6);
    }

    // Flat 2D Side Rails
    a.rect(18, 114, 18, 1024, '#fde047', 9, '#0b132b', 3.5);
    a.rect(684, 114, 18, 1024, '#fde047', 9, '#0b132b', 3.5);
    for (const by of [280, 560, 840]) {
      a.ellipse(27, by, 11, 22, '#ff4d8d', '#0b132b', 3);
      a.ellipse(693, by, 11, 22, '#ff4d8d', '#0b132b', 3);
    }

    // Flat 2D Lives & Status Pills
    a.rect(54, 126, 136, 38, '#0b132b66', 19);
    for (let i = 0; i < 3; i++) {
      a.star(84 + i * 38, 145, 11.5, i < s.lives ? '#ff4d8d' : '#475569', '#0b132b', 2.5);
    }
    a.rect(424, 126, 240, 38, '#0b132b66', 19);
    if (s.fireMs > 0) a.label('★ 관통 파이어볼!', 544, 145, 16, '#fde047', '#0b132b');
    else if (s.wideMs > 0) a.label('↔ 와이드 패들 가동!', 544, 145, 16, '#2dd4bf', '#0b132b');
    else a.label(`활성 볼 ${g.balls.length}개 · 드래그`, 544, 145, 15.5, '#ffffff', '#0b132b');

    // Pure 2D Flat Cel-Shaded Candy Bricks (NO 3D LEGO studs!)
    for (const b of g.bricks) {
      if (b.hp <= 0) continue;
      const pop = b.hitMs > 0 ? 3 : 0;
      const bx = b.x - b.w * 0.5 - pop, by = b.y - b.h * 0.5 - pop, bw = b.w + pop * 2, bh = b.h + pop * 2;
      const col = b.hitMs > 0 ? '#ffffff' : b.kind === 'bomb' ? '#f43f5e' : b.kind === 'core' ? '#fde047' : b.color;
      a.rect(bx, by, bw, bh, col, 9);
      // Crisp 2D bottom cel-shadow strip + top-left white pill highlight!
      if (!b.hitMs) {
        c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, 9); c.clip();
        a.rect(bx, by + bh - 7, bw, 7, '#0b132b24');
        a.rect(bx + 8, by + 5, bw * 0.42, 4.5, '#ffffffaa', 2.2);
        c.restore();
      }
      a.rect(bx, by, bw, bh, '#00000000', 9, '#0b132b', 3.2);

      if (b.kind === 'bomb') {
        a.ellipse(b.x, b.y + 2, 11, 11, '#0b132b');
        a.line([[b.x + 5, b.y - 7], [b.x + 12, b.y - 13]], '#fde047', 3);
        a.star(b.x + 13, b.y - 14, 5.5, '#ffffff');
      } else if (b.kind === 'core') {
        a.star(b.x - 16, b.y, 8.5, '#2dd4bf', '#0b132b', 2);
        a.label(b.hp, b.x + 12, b.y + 1, 16, '#ffffff', '#0b132b');
      } else if (b.hp > 1) {
        a.label(b.hp, b.x, b.y + 1, 15, '#ffffff', '#0b132b');
      }
    }

    // Flat 2D Power-Up Capsules
    for (const d of g.drops) {
      const col = d.kind === 'multiball' ? '#fde047' : d.kind === 'wide' ? '#2dd4bf' : '#ff4d8d';
      const txt = d.kind === 'multiball' ? '×3 멀티볼' : d.kind === 'wide' ? '↔ 와이드' : '★ 관통볼';
      a.rect(d.x - 48, d.y - 17, 96, 34, col, 17, '#0b132b', 3.2);
      a.label(txt, d.x, d.y, 14, '#ffffff', '#0b132b');
    }

    // Pure 2D Hover Paddle + Astro-bot
    const pw = g.paddleWidth, px = s.paddleX;
    a.rect(px - pw * 0.5, 1075, pw, 26, '#ffffff', 13, '#0b132b', 3.5);
    a.rect(px - pw * 0.5 + 16, 1080, pw - 32, 16, s.fireMs > 0 ? '#ff595e' : '#2dd4bf', 8);
    a.ellipse(px - pw * 0.5 + 9, 1088, 9, 9, '#ff4d8d', '#0b132b', 2.5);
    a.ellipse(px + pw * 0.5 - 9, 1088, 9, 9, '#ff4d8d', '#0b132b', 2.5);
    a.toy(px, 1222, 0.62, { time: this.time, run: false, palette: this.profile.palette });

    // Pure 2D Balls + Flat Trail Dots
    for (const ball of g.balls) {
      const col = s.fireMs > 0 ? '#ff595e' : '#fde047';
      const trailCol = s.fireMs > 0 ? '#fb923c88' : '#7dd3fc88';
      for (let t = 2; t >= 1; t--) {
        a.ellipse(ball.x - ball.vx * 0.008 * t, ball.y - ball.vy * 0.008 * t, ball.r * (1 - t * 0.25), ball.r * (1 - t * 0.25), trailCol);
      }
      a.ellipse(ball.x, ball.y, ball.r, ball.r, col, '#0b132b', 3.2);
      a.ellipse(ball.x - 3, ball.y - 3, 3.5, 3.5, '#ffffff');
    }

    this.hudBar('🧱 멀티볼 벽돌깨기', `${s.wave}단계`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('아깝다! 다시 부숴볼까?', s.score, s.best);
  }

  // ==========================================================================
  // 3. 은하 제트 슈팅 — Pure 2D Cute-Em-Up Space Illustration!
  // ==========================================================================
  renderShooter(canHome) {
    const a = this.art, c = a.c, g = this.arcade.shooter, s = g.state;
    // Pure Flat 2D Deep-Space Color Bands
    a.rect(0, 0, 720, 1280, '#1e1b4b');
    a.rect(0, 480, 720, 800, '#312e81');
    a.rect(0, 920, 720, 360, '#3b0764');

    // Crisp Flat 2D Outlined Background Planet
    const py = 240 + ((this.time * 0.025) % 860);
    c.save(); c.translate(588, py); c.rotate(-0.22);
    a.ellipse(0, 0, 58, 13, '#fde047', '#0b132b', 3);
    a.ellipse(0, 0, 34, 34, '#fb7185', '#0b132b', 3);
    a.ellipse(-10, -10, 9, 5, '#ffffffaa');
    c.restore();

    for (let i = 0; i < 28; i++) {
      const sx = (i * 193 + 41) % 720;
      const sy = ((i * 137 + this.time * (0.2 + (i % 3) * 0.14)) % 1280);
      a.rect(sx, sy, 3.5, 12 + (i % 3) * 6, i % 3 === 0 ? '#2dd4bf' : '#c7d2fe', 2);
    }

    // Pure 2D Lasers & Homing Stars
    for (const b of g.bullets) {
      if (b.homing) {
        a.star(b.x, b.y, 11, '#fde047', '#0b132b', 2.5);
      } else {
        a.rect(b.x - 4.5, b.y - 16, 9, 32, s.power >= 3 ? '#2dd4bf' : '#fde047', 4.5, '#0b132b', 2.5);
      }
    }

    // Pure 2D Power-up Badges
    for (const it of g.items) {
      const col = it.kind === 'power' ? '#fde047' : it.kind === 'shield' ? '#2dd4bf' : '#ff4d8d';
      const label = it.kind === 'power' ? '★ 진화' : it.kind === 'shield' ? '★ 실드' : '★ 폭탄';
      a.ellipse(it.x, it.y, 28, 28, col, '#0b132b', 3.5);
      a.label(label, it.x, it.y + 1, 14, '#ffffff', '#0b132b');
    }

    // Pure 2D Alien Enemies & UFO Boss
    for (const e of g.enemies) {
      const flash = e.hitMs > 0;
      if (e.kind === 'boss') {
        a.poly([[e.x - 40, e.y + 28], [e.x + 40, e.y + 28], [e.x + 72, e.y + 88], [e.x - 72, e.y + 88]], '#2dd4bf28');
        // 2D Glass Dome + Alien King
        a.ellipse(e.x, e.y - 24, 60, 40, flash ? '#ffffff' : '#bae6fd', '#0b132b', 4);
        a.ellipse(e.x, e.y - 18, 25, 20, '#22c55e', '#0b132b', 3);
        a.poly([[e.x - 14, e.y - 35], [e.x - 18, e.y - 49], [e.x, e.y - 39], [e.x + 18, e.y - 49], [e.x + 14, e.y - 35]], '#fde047', '#0b132b', 2.5);
        a.ellipse(e.x - 8, e.y - 18, 4.5, 5.5, '#0b132b');
        a.ellipse(e.x + 8, e.y - 18, 4.5, 5.5, '#0b132b');
        // 2D Flat Saucer Body
        a.ellipse(e.x, e.y + 10, 118, 36, flash ? '#fde047' : '#f43f5e', '#0b132b', 4.5);
        a.ellipse(e.x, e.y + 3, 92, 14, '#fb7185');
        for (const lx of [-74, -37, 0, 37, 74]) {
          a.ellipse(e.x + lx, e.y + 12, 8.5, 8.5, '#fde047', '#0b132b', 2.5);
        }
        for (const tx of [-62, 0, 62]) {
          a.rect(e.x + tx - 9, e.y + 38, 18, 18, '#64748b', 5, '#0b132b', 3);
          a.ellipse(e.x + tx, e.y + 55, 6, 6, '#2dd4bf', '#0b132b', 2);
        }
        a.rect(e.x - 90, e.y - 88, 180, 16, '#0b132b', 8);
        a.rect(e.x - 86, e.y - 84, 172 * Math.max(0, e.hp / e.maxHp), 8, '#2dd4bf', 4);
      } else if (e.kind === 'meteor') {
        a.poly([
          [e.x - 6, e.y - 36], [e.x + 30, e.y - 18], [e.x + 36, e.y + 14],
          [e.x + 12, e.y + 34], [e.x - 24, e.y + 28], [e.x - 36, e.y - 8]
        ], flash ? '#ffffff' : '#94a3b8', '#0b132b', 4);
        a.ellipse(e.x - 10, e.y - 8, 9, 7, '#64748b');
        a.ellipse(e.x + 11, e.y + 9, 6, 5, '#64748b');
      } else if (e.kind === 'cruiser') {
        a.poly([[e.x - 46, e.y - 26], [e.x + 46, e.y - 26], [e.x + 54, e.y + 12], [e.x + 22, e.y + 32], [e.x, e.y + 15], [e.x - 22, e.y + 32], [e.x - 54, e.y + 12]], flash ? '#ffffff' : '#a855f7', '#0b132b', 4);
        a.ellipse(e.x, e.y - 2, 13, 15, '#fde047', '#0b132b', 3);
      } else {
        a.poly([[e.x, e.y + 32], [e.x - 36, e.y - 18], [e.x - 14, e.y - 26], [e.x, e.y - 12], [e.x + 14, e.y - 26], [e.x + 36, e.y - 18]], flash ? '#ffffff' : '#fb7185', '#0b132b', 4);
        a.ellipse(e.x - 9, e.y + 2, 4.5, 4, '#fde047', '#0b132b', 2);
        a.ellipse(e.x + 9, e.y + 2, 4.5, 4, '#fde047', '#0b132b', 2);
      }
    }

    for (const b of g.enemyBullets) {
      a.ellipse(b.x, b.y, 9.5, 9.5, '#ff4d8d', '#0b132b', 2.8);
      a.ellipse(b.x, b.y, 4, 4, '#fde047');
    }

    // Pure 2D Chibi Starfighter + Wingman Bit-Drones
    if (!s.over) {
      c.save();
      c.translate(s.x, s.y);
      if (s.invulnMs > 0 && Math.floor(this.time / 70) % 2 === 0) c.globalAlpha = 0.5;
      if (s.power >= 2) {
        const bob = Math.sin(this.time / 140) * 5;
        picoToy(a, -74, 8 + bob, 0.34, this.time);
        picoToy(a, 74, 8 - bob, 0.34, this.time);
      }
      const flame = 24 + Math.sin(this.time / 38) * 8;
      for (const sx of [-17, 17]) {
        a.poly([[sx - 8, 28], [sx + 8, 28], [sx, 28 + flame]], '#fb923c', '#0b132b', 3);
        a.poly([[sx - 4, 28], [sx + 4, 28], [sx, 28 + flame * 0.58]], '#fde047');
      }
      a.rect(-54, -8, 10, 26, '#2dd4bf', 4, '#0b132b', 3);
      a.rect(44, -8, 10, 26, '#2dd4bf', 4, '#0b132b', 3);
      a.poly([[0, -56], [56, 22], [24, 30], [0, 19], [-24, 30], [-56, 22]], '#ffffff', '#0b132b', 4.5);
      a.poly([[-50, 20], [-22, -5], [22, -5], [50, 20], [25, 25], [-25, 25]], '#3b82f6', '#0b132b', 3);
      a.poly([[0, -52], [12, -25], [-12, -25]], '#ff4d8d', '#0b132b', 2.5);
      a.ellipse(0, -4, 19, 22, '#38bdf8', '#0b132b', 3.5);
      a.ellipse(0, -2, 14, 12, '#0b132b');
      a.star(-5, -2, 4.5, '#fde047');
      a.star(5, -2, 4.5, '#fde047');
      if (s.shield > 0) {
        c.strokeStyle = '#2dd4bf'; c.lineWidth = 4.5;
        c.beginPath(); c.arc(0, 0, 64, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }

    a.rect(28, 1198, 664, 54, '#0f172a', 27, '#0b132b', 3.5);
    for (let i = 0; i < s.maxHp; i++) {
      a.rect(52 + i * 40, 1215, 32, 20, i < s.hp ? '#2dd4bf' : '#334155', 8, '#0b132b', 2.5);
    }
    a.label(`무기 ${s.power}단 · 실드 ${s.shield} · 드래그 조종`, 478, 1225, 16, '#fde047', '#0b132b');

    this.hudBar('🚀 은하 제트 슈팅', `${s.wave}웨이브`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('전투기 귀환! 다시 출격할까?', s.score, s.best);
  }

  // ==========================================================================
  // 4. 스타 서바이벌 — Pure 2D Flat Turf + 2-Tone Cel-Shaded Monsters!
  // ==========================================================================
  renderSurvivor(canHome) {
    const a = this.art, c = a.c, g = this.arcade.survivor, s = g.state;
    a.cached('pure-2d-survivor-turf', [0, 0, 720, 1280], () => {
      a.rect(0, 0, 720, 1280, '#34d399');
      for (let gx = 0; gx < 9; gx++) {
        for (let gy = 1; gy < 16; gy++) {
          if ((gx + gy) % 2 === 0) a.rect(gx * 80, gy * 80, 80, 80, '#10b981');
        }
      }
      for (let i = 0; i < 24; i++) {
        const tx = 48 + ((i * 179) % 624), ty = 156 + ((i * 131) % 1010);
        a.line([[tx - 5, ty], [tx - 8, ty - 9]], '#059669', 3);
        a.line([[tx + 2, ty], [tx + 6, ty - 10]], '#059669', 3);
        if (i % 3 === 0) a.ellipse(tx, ty + 3, 4.5, 4.5, '#fef08a');
      }
      c.strokeStyle = '#065f46'; c.lineWidth = 10;
      c.strokeRect(8, 102, 704, 1170);
    });

    a.rect(128, 96, 464, 26, '#0b132b', 13);
    a.rect(132, 100, Math.max(18, 456 * (s.xp / Math.max(1, s.xpNeeded))), 18, '#fde047', 9);
    a.label(`Lv.${s.level} · 격파 ${s.kills}`, 360, 109, 14, '#ffffff', '#0b132b');

    for (const gm of g.gems) {
      if (gm.kind === 'magnet') {
        a.ellipse(gm.x, gm.y, 15, 15, '#fde047', '#0b132b', 3);
        a.label('자석', gm.x, gm.y, 11, '#ffffff', '#0b132b');
      } else if (gm.kind === 'heal') {
        a.star(gm.x, gm.y, 13, '#ff4d8d', '#0b132b', 2.5);
      } else {
        a.poly([[gm.x, gm.y - 11], [gm.x + 9, gm.y], [gm.x, gm.y + 11], [gm.x - 9, gm.y]], '#38bdf8', '#0b132b', 2.8);
      }
    }

    // Pure 2D Cel-Shaded Monsters (Flat Fill + Bold Ink Outline, zero blurry sphere gradients!)
    for (const m of g.mobs) {
      const flash = m.hitMs > 0;
      const bounce = Math.sin(this.time / 130 + (m.id ?? m.x * 0.05)) * 2.5;
      a.ellipse(m.x, m.y + m.r * 0.75, m.r * 0.78, m.r * 0.25, '#065f4655');
      if (m.elite) {
        a.poly([[m.x - m.r * 0.6, m.y - m.r * 0.6], [m.x - m.r * 0.95, m.y - m.r * 1.22], [m.x - m.r * 0.2, m.y - m.r * 0.85]], '#fde047', '#0b132b', 3.5);
        a.poly([[m.x + m.r * 0.6, m.y - m.r * 0.6], [m.x + m.r * 0.95, m.y - m.r * 1.22], [m.x + m.r * 0.2, m.y - m.r * 0.85]], '#fde047', '#0b132b', 3.5);
        a.rect(m.x - m.r, m.y - m.r * 0.82 + bounce, m.r * 2, m.r * 1.64, flash ? '#fef08a' : '#fb923c', 16, '#0b132b', 4);
        a.rect(m.x - m.r * 0.65, m.y - 8 + bounce, m.r * 1.3, 14, '#0b132b', 6);
        a.ellipse(m.x - 10, m.y - 1 + bounce, 5, 4, '#fde047');
        a.ellipse(m.x + 10, m.y - 1 + bounce, 5, 4, '#fde047');
        a.rect(m.x - 30, m.y - m.r - 20, 60, 10, '#0b132b', 5);
        a.rect(m.x - 28, m.y - m.r - 18, 56 * Math.max(0, m.hp / m.maxHp), 6, '#fde047', 3);
      } else if (m.speeder) {
        a.poly([[m.x - m.r, m.y], [m.x - m.r * 1.65, m.y - 11 + bounce], [m.x - m.r * 1.25, m.y + 9]], '#334155', '#0b132b', 2.8);
        a.poly([[m.x + m.r, m.y], [m.x + m.r * 1.65, m.y - 11 + bounce], [m.x + m.r * 1.25, m.y + 9]], '#334155', '#0b132b', 2.8);
        a.ellipse(m.x, m.y + bounce, m.r, m.r, flash ? '#ffffff' : '#ff4d8d', '#0b132b', 3.5);
        a.ellipse(m.x, m.y - 1 + bounce, m.r * 0.55, m.r * 0.32, '#0b132b');
        a.ellipse(m.x, m.y - 1 + bounce, m.r * 0.28, m.r * 0.16, '#fde047');
      } else {
        a.poly([[m.x - m.r * 0.55, m.y - m.r * 0.52 + bounce], [m.x - m.r * 0.85, m.y - m.r * 1.12 + bounce], [m.x - m.r * 0.2, m.y - m.r * 0.72 + bounce]], '#fde047', '#0b132b', 2.8);
        a.poly([[m.x + m.r * 0.55, m.y - m.r * 0.52 + bounce], [m.x + m.r * 0.85, m.y - m.r * 1.12 + bounce], [m.x + m.r * 0.2, m.y - m.r * 0.72 + bounce]], '#fde047', '#0b132b', 2.8);
        a.ellipse(m.x, m.y + bounce, m.r, m.r * 0.9, flash ? '#ffffff' : '#a855f7', '#0b132b', 3.5);
        a.ellipse(m.x - m.r * 0.32, m.y - m.r * 0.36 + bounce, m.r * 0.24, m.r * 0.12, '#f3e8ff');
        for (const side of [-1, 1]) {
          a.ellipse(m.x + side * m.r * 0.32, m.y - 1 + bounce, m.r * 0.2, m.r * 0.22, '#ffffff', '#0b132b', 2);
          a.ellipse(m.x + side * m.r * 0.3, m.y + bounce, m.r * 0.1, m.r * 0.12, '#0b132b');
        }
        a.line([[m.x - m.r * 0.44, m.y - m.r * 0.24 + bounce], [m.x - m.r * 0.14, m.y - m.r * 0.12 + bounce]], '#0b132b', 2.8);
        a.line([[m.x + m.r * 0.44, m.y - m.r * 0.24 + bounce], [m.x + m.r * 0.14, m.y - m.r * 0.12 + bounce]], '#0b132b', 2.8);
      }
    }

    for (const b of g.bolts) {
      const mx = (b.x1 + b.x2) * 0.5 + Math.sin(this.time) * 18;
      const my = (b.y1 + b.y2) * 0.5 - 16;
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#0b132b', 11);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#2dd4bf', 6);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#ffffff', 2.5);
    }

    for (const sh of g.shots) {
      a.star(sh.x, sh.y, 9.5, '#fde047', '#0b132b', 2.5);
    }

    const bladeCount = Math.min(5, 2 + Math.floor(s.level / 2));
    const bladeRadius = 98 + (s.level >= 5 ? 18 : 0);
    c.save(); c.strokeStyle = '#ffffff88'; c.lineWidth = 3;
    c.beginPath(); c.arc(s.x, s.y - 20, bladeRadius, 0, Math.PI * 2); c.stroke(); c.restore();
    for (let b = 0; b < bladeCount; b++) {
      const ang = s.bladeAngle + (b * Math.PI * 2) / bladeCount;
      const bx = s.x + Math.cos(ang) * bladeRadius, by = s.y - 20 + Math.sin(ang) * bladeRadius;
      c.save(); c.translate(bx, by); c.rotate(this.time / 42);
      for (let tooth = 0; tooth < 6; tooth++) {
        const ta = (tooth * Math.PI) / 3;
        a.poly([
          [Math.cos(ta) * 11, Math.sin(ta) * 11],
          [Math.cos(ta + 0.35) * 23, Math.sin(ta + 0.35) * 23],
          [Math.cos(ta + 0.7) * 11, Math.sin(ta + 0.7) * 11]
        ], b % 2 ? '#2dd4bf' : '#fde047', '#0b132b', 2.5);
      }
      a.ellipse(0, 0, 12, 12, '#ffffff', '#0b132b', 3);
      a.ellipse(0, 0, 5, 5, '#ff4d8d');
      c.restore();
    }

    const moving = Math.hypot(s.vx, s.vz) > 0.05;
    a.toy(s.x, s.y + 16, 0.68, {
      time: this.time, run: moving, hurt: s.invulnMs > 600,
      gold: s.level >= 5, palette: this.profile.palette,
    });
    a.rect(s.x - 34, s.y + 26, 68, 11, '#0b132b', 5.5);
    a.rect(s.x - 31, s.y + 28.5, 62 * Math.max(0, s.hp / s.maxHp), 6, '#fde047', 3);

    const joy = this.joystick;
    const jx = joy ? joy.x : 360, jy = joy ? joy.y : 1138;
    a.ellipse(jx, jy, 42, 42, '#0b132b44');
    a.ellipse(joy ? joy.knobX : jx, joy ? joy.knobY : jy, 19, 19, '#fde047', '#0b132b', 3);
    a.rect(136, 1204, 448, 42, '#0f172a', 21, '#0b132b', 3);
    a.label('드래그하여 360° 이동 · 무기 자동 진화!', 360, 1225, 16, '#ffffff', '#0b132b');

    this.hudBar('⚡ 스타 서바이벌', `Lv.${s.level}`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('포위망 돌파 종료! 다시 도전!', s.score, s.best);
  }
}
