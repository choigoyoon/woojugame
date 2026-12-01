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
    // Clean Tactile Pure-White Top Score Banner + Gold Coin Pill
    a.rect(128, 25, 384, 64, '#0b132b', 32);
    a.rect(131, 26, 378, 58, a.gradient(131, 26, 131, 84, ['#ffffff', '#f0f9ff']), 29, '#0b132b');
    a.text(title, 320, 44, 19, '#0b132b', 'center', 900);
    a.text(`${subtitle} · 점수 ${score}`, 320, 68, 15, '#0284c7', 'center', 850);

    a.rect(530, 26, 166, 60, '#0b132b', 30);
    a.rect(533, 28, 160, 54, '#1e293b', 27, accent);
    a.coin(565, 55, 0.58);
    a.counter(this.profile.coins, 634, 56, 92, 26, '#fde047');
  }

  gameOverOverlay(title, score, best) {
    const a = this.art;
    a.rect(0, 0, 720, 1280, '#09152bcc');
    a.rect(72, 386, 576, 438, '#0b132b', 40);
    a.rect(76, 388, 568, 426, '#fffdf7', 36, '#0b132b');
    a.rect(92, 404, 536, 96, '#fde047', 26, '#0b132b');
    a.label(title, 360, 452, 36, '#ffffff', '#0b132b');
    a.text(`이번 점수  ${score}`, 360, 554, 36, '#0f172a', 'center', 900);
    a.text(`최고 기록  ${best}`, 360, 612, 24, '#0284c7', 'center', 850);
    a.rect(132, 668, 456, 108, '#b45309', 32, '#0b132b');
    a.rect(132, 660, 456, 104, '#ff9f1c', 32, '#0b132b');
    a.label('⚡ 터치하여 다시 한 판!', 360, 712, 32, '#ffffff', '#0b132b');
  }

  // ==========================================================================
  // 8 Bespoke Illustrated Kawaii Planets (별사탕 → 초승달 → 화성 → 지구 → 토성 → 천왕성 → 태양 → 초신성)
  // ==========================================================================
  drawPlanetOrb(x, y, tier, angle = 0, scale = 1) {
    const a = this.art, c = a.c, info = PLANET_TIERS[tier] ?? PLANET_TIERS[0];
    const r = info.r * scale;
    c.save();
    c.translate(x, y);
    c.rotate(angle);

    // Tier 0: Konpeito Spiky Star-Candy bumps around perimeter!
    if (tier === 0) {
      for (let i = 0; i < 8; i++) {
        const ba = (i * Math.PI) / 4;
        a.ellipse(Math.cos(ba) * r * 0.9, Math.sin(ba) * r * 0.9, r * 0.28 + 3, r * 0.28 + 3, '#0b132b');
      }
      for (let i = 0; i < 8; i++) {
        const ba = (i * Math.PI) / 4;
        a.ellipse(Math.cos(ba) * r * 0.9, Math.sin(ba) * r * 0.9, r * 0.28, r * 0.28, '#ff70a6');
      }
    }

    // Tier 4 (Saturn) & Tier 5 (Uranus): Back Half of Planetary Ring!
    if (tier === 4 || tier === 5) {
      const tilt = tier === 4 ? -0.24 : 0.34;
      const ringCol = tier === 4 ? '#fde047' : '#bae6fd';
      c.save(); c.rotate(tilt);
      c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(5, r * 0.2);
      c.beginPath(); c.ellipse(0, 0, r * 1.42, r * 0.36, 0, Math.PI, Math.PI * 2); c.stroke();
      c.strokeStyle = ringCol; c.lineWidth = Math.max(3, r * 0.12);
      c.beginPath(); c.ellipse(0, 0, r * 1.42, r * 0.36, 0, Math.PI, Math.PI * 2); c.stroke();
      c.restore();
    }

    // Tier 6 (Sun) & Tier 7 (Supernova): Scalloped Flame / Galaxy Corona!
    if (tier >= 6) {
      const petals = 12;
      for (let i = 0; i < petals; i++) {
        const sa = (i * Math.PI * 2) / petals + (this.reduced ? 0 : this.time / 600);
        const px = Math.cos(sa) * r * 0.96, py = Math.sin(sa) * r * 0.96;
        a.ellipse(px, py, r * 0.24 + 3, r * 0.24 + 3, '#0b132b');
      }
      for (let i = 0; i < petals; i++) {
        const sa = (i * Math.PI * 2) / petals + (this.reduced ? 0 : this.time / 600);
        const px = Math.cos(sa) * r * 0.96, py = Math.sin(sa) * r * 0.96;
        a.ellipse(px, py, r * 0.23, r * 0.23, tier === 7 ? (i % 2 ? '#00f5d4' : '#f472b6') : (i % 2 ? '#ff595e' : '#ff9f1c'));
      }
    }

    // Core Cel-Shaded Planet Sphere + Clipped Surface Details!
    a.ellipse(0, 0, r + 4.5, r + 4.5, '#0b132b');
    a.ellipse(0, 0, r, r, info.color);

    c.save();
    c.beginPath(); c.arc(0, 0, r - 1, 0, Math.PI * 2); c.clip();
    if (tier === 1) {
      // Honey Moon Craters
      a.ellipse(-r * 0.42, -r * 0.22, r * 0.2, r * 0.16, '#f59e0b88');
      a.ellipse(r * 0.45, r * 0.24, r * 0.22, r * 0.18, '#f59e0b88');
      a.ellipse(r * 0.22, -r * 0.48, r * 0.13, r * 0.11, '#f59e0b88');
    } else if (tier === 2) {
      // Red Mars Polar Ice Cap & Rust Canyon Bands
      a.ellipse(0, -r * 0.86, r * 0.65, r * 0.34, '#fff1f2');
      a.rect(-r, r * 0.22, r * 2, r * 0.18, '#e11d4866');
    } else if (tier === 3) {
      // Lush Green Continents & Fluffy White Clouds on Blue Earth
      a.ellipse(-r * 0.38, -r * 0.18, r * 0.42, r * 0.3, '#10b981');
      a.ellipse(r * 0.38, r * 0.26, r * 0.44, r * 0.32, '#10b981');
      a.ellipse(0, -r * 0.84, r * 0.62, r * 0.24, '#ffffffcc');
      a.ellipse(r * 0.28, -r * 0.32, r * 0.34, r * 0.12, '#ffffffbb');
    } else if (tier === 4) {
      // Striped Gas Giant Bands
      a.rect(-r, -r * 0.45, r * 2, r * 0.2, '#fed7aa88');
      a.rect(-r, r * 0.18, r * 2, r * 0.22, '#c2410c66');
    } else if (tier === 5) {
      // Icy Cyan Uranus Storm Bands & Sparkles
      a.rect(-r, -r * 0.42, r * 2, r * 0.22, '#ffffff66');
      a.rect(-r, r * 0.22, r * 2, r * 0.2, '#0284c755');
    } else if (tier === 7) {
      // Swirling Supernova Nebula Bands
      a.ellipse(0, 0, r * 0.72, r * 0.36, '#f472b666');
    }
    // Glossy Top-Left Specular Crescent
    a.ellipse(-r * 0.28, -r * 0.32, r * 0.38, r * 0.22, '#ffffff88');
    c.restore();

    // Expressive Kawaii Planet Face (Varied by Tier!)
    const eyeOff = Math.max(7, r * 0.28), eyeR = Math.max(3.6, r * 0.13);
    a.ellipse(-eyeOff * 1.42, r * 0.1, eyeR * 0.95, eyeR * 0.55, '#fb7185aa');
    a.ellipse(eyeOff * 1.42, r * 0.1, eyeR * 0.95, eyeR * 0.55, '#fb7185aa');
    for (const side of [-1, 1]) {
      if (tier === 1 && side === 1) {
        // Cute wink on Moon!
        a.line([[side * eyeOff - eyeR * 0.8, -r * 0.04], [side * eyeOff, -r * 0.12], [side * eyeOff + eyeR * 0.8, -r * 0.04]], '#0b132b', Math.max(2.5, r * 0.08));
      } else {
        a.ellipse(side * eyeOff, -r * 0.04, eyeR, eyeR * 1.15, '#0b132b');
        if (tier >= 6) a.star(side * eyeOff, -r * 0.04, eyeR * 0.72, '#fde047');
        else a.ellipse(side * eyeOff - eyeR * 0.28, -r * 0.09, eyeR * 0.38, eyeR * 0.42, '#ffffff');
      }
    }
    if (tier === 3 || tier >= 5) {
      // Happy open `:D` mouth!
      c.fillStyle = '#e11d48'; c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(2, r * 0.06);
      c.beginPath(); c.arc(0, r * 0.08, eyeR * 0.95, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
    } else {
      a.line([[-eyeR * 0.7, r * 0.12], [0, r * 0.21], [eyeR * 0.7, r * 0.12]], '#0b132b', Math.max(2.4, r * 0.07));
    }

    // Tier 4 & Tier 5: FRONT Half of Planetary Ring arcing cleanly across the front!
    if (tier === 4 || tier === 5) {
      const tilt = tier === 4 ? -0.24 : 0.34;
      const ringCol = tier === 4 ? '#fde047' : '#bae6fd';
      c.save(); c.rotate(tilt);
      c.strokeStyle = '#0b132b'; c.lineWidth = Math.max(5, r * 0.2);
      c.beginPath(); c.ellipse(0, 0, r * 1.42, r * 0.36, 0, 0.08, Math.PI - 0.08); c.stroke();
      c.strokeStyle = ringCol; c.lineWidth = Math.max(3, r * 0.12);
      c.beginPath(); c.ellipse(0, 0, r * 1.42, r * 0.36, 0, 0.08, Math.PI - 0.08); c.stroke();
      c.restore();
    }
    if (tier === 7) {
      a.poly([[-16, -r - 2], [-20, -r - 22], [-6, -r - 12], [0, -r - 26], [6, -r - 12], [20, -r - 22], [16, -r - 2]], '#fde047', '#0b132b', 3);
    }
    c.restore();
  }

  // ==========================================================================
  // 1. 행성 팡팡 머지 — Cozy Pastel-Sunset Cosmic Observatory + UFO Claw Crane!
  // ==========================================================================
  renderMerge(canHome) {
    const a = this.art, c = a.c, g = this.arcade.merge, s = g.state;
    // Warm, cheerful twilight-to-peach-gold cosmic sky (NO gloomy dark gray!)
    c.fillStyle = a.gradient(0, 0, 0, 1280, ['#312e81', '#6d28d9', '#db2777', '#fbcfe8']);
    c.fillRect(0, 0, 720, 1280);
    for (let i = 0; i < 18; i++) {
      a.star((i * 167 + 29) % 720, 104 + ((i * 61) % 360), 3 + (i % 3), '#fef08a88');
    }
    // Soft Pastel Clouds behind Jar
    a.ellipse(110, 420, 88, 28, '#ffffff2e');
    a.ellipse(620, 520, 96, 30, '#ffffff2e');

    // Overhead UFO Crane Rail + Next Planet Preview Bubble
    a.rect(44, 152, 632, 12, '#cbd5e1', 6, '#0b132b');
    a.rect(34, 108, 154, 62, a.gradient(34, 108, 34, 170, ['#ffffff', '#fff7ed']), 22, '#0b132b');
    a.text('다음', 76, 139, 17, '#0f172a', 'center', 900);
    this.drawPlanetOrb(142, 139, s.nextTier, 0, 0.55);

    // Solid 3D Golden-Wood Arcade Pedestal Base supporting the Crystal Jar
    a.rect(36, 1094, 648, 30, '#b45309', 14, '#0b132b');
    a.rect(40, 1090, 640, 22, '#fbbf24', 11, '#0b132b');

    // Luminous Translucent Crystal Jar (lets warm pastel cosmos glow softly through!)
    a.rect(48, 260, 624, 844, '#0b132b', 30);
    a.rect(54, 264, 612, 834, a.gradient(54, 264, 54, 1098, ['#ffffffd8', '#fff1f2dd', '#fef3c7e6']), 25, '#38bdf8');
    // Glossy Crystal Jar Reflection Streaks & Rim Lip
    a.rect(68, 286, 14, 780, '#ffffffb8', 7);
    a.rect(638, 286, 10, 780, '#bae6fd99', 5);
    a.rect(44, 254, 632, 18, '#bae6fd', 9, '#0b132b');

    // Danger Dashed Line at y = 286
    const dangerPulse = s.dangerMs > 0 ? 0.75 + Math.sin(this.time / 80) * 0.25 : 0.45;
    c.save(); c.globalAlpha = dangerPulse;
    for (let lx = 76; lx < 640; lx += 34) {
      a.line([[lx, 288], [lx + 18, 288]], '#ef4444', 4);
    }
    c.restore();

    // Cute UFO Claw Crane + Aim Guide!
    if (!s.over) {
      c.save(); c.globalAlpha = 0.55;
      for (let ly = 248; ly < 1082; ly += 26) {
        a.line([[s.aimX, ly], [s.aimX, ly + 12]], '#0284c7', 4);
      }
      c.restore();
      const open = s.cooldownMs > 120 ? 16 : 0;
      const cx = s.aimX;
      // Mechanical Crane Claws
      a.line([[cx - 18, 186], [cx - 34 - open, 218], [cx - 20 - open, 244]], '#0b132b', 9);
      a.line([[cx - 18, 186], [cx - 34 - open, 218], [cx - 20 - open, 244]], '#cbd5e1', 4.5);
      a.line([[cx + 18, 186], [cx + 34 + open, 218], [cx + 20 + open, 244]], '#0b132b', 9);
      a.line([[cx + 18, 186], [cx + 34 + open, 218], [cx + 20 + open, 244]], '#cbd5e1', 4.5);
      // UFO Crane Pod + Mini Astro-bot Pilot on Top
      a.toy(cx, 166, 0.36, { time: this.time, run: false, palette: this.profile.palette });
      a.ellipse(cx, 178, 44, 16, '#0b132b');
      a.ellipse(cx, 178, 40, 12, '#fde047');
      for (const lx of [-22, 0, 22]) a.ellipse(cx + lx, 178, 4.5, 4.5, '#00f5d4');
      if (s.cooldownMs <= 120) {
        this.drawPlanetOrb(cx, 232, s.currentTier, 0, 1);
      }
    }

    // Active Physics Planet Orbs
    for (const o of g.orbs) {
      this.drawPlanetOrb(o.x, o.y, o.tier, o.angle, 1);
    }

    // Merge Pop Shockwaves & Floating Combo Scores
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

    // Bottom Tactile Evolution Guide Card (y: 1134..1250)
    a.rect(42, 1134, 636, 114, '#0b132b', 28);
    a.rect(45, 1136, 630, 108, a.gradient(45, 1136, 45, 1244, ['#ffffff', '#fff7ed']), 25, '#0b132b');
    a.text('행성 진화 순서 · 같은 행성끼리 닿으면 합체 폭발!', 360, 1158, 15, '#db2777', 'center', 900);
    PLANET_TIERS.forEach((t, idx) => {
      const px = 94 + idx * 76, py = 1204;
      const sc = Math.min(0.72, 18 / t.r);
      this.drawPlanetOrb(px, py, idx, 0, sc);
      if (idx < PLANET_TIERS.length - 1) {
        a.poly([[px + 28, py - 5], [px + 38, py], [px + 28, py + 5]], '#94a3b8');
      }
    });

    this.hudBar('🪐 행성 팡팡 머지', `최고 ${s.best}`, s.score, canHome, '#f472b6');
    if (s.over) this.gameOverOverlay('유리병이 가득 찼어요!', s.score, s.best);
  }

  // ==========================================================================
  // 2. 멀티볼 벽돌깨기 — Bright Toy-Block Pinball Carnival!
  // ==========================================================================
  renderBreaker(canHome) {
    const a = this.art, c = a.c, g = this.arcade.breaker, s = g.state;
    // Bright Royal-Sky Pinball Table Backdrop!
    c.fillStyle = a.gradient(0, 0, 0, 1280, ['#1e3a8a', '#0284c7', '#0ea5e9']);
    c.fillRect(0, 0, 720, 1280);

    // Playfield Floor Star Medallion & Pinball Chevron Lanes (fills center with real pinball table charm!)
    a.ellipse(360, 690, 136, 136, '#ffffff14');
    a.ellipse(360, 690, 96, 96, '#ffffff18');
    a.star(360, 690, 56, '#fde04728');
    for (let i = 0; i < 3; i++) {
      const cy = 890 - i * 44;
      a.line([[318, cy + 16], [360, cy], [402, cy + 16]], '#bae6fd38', 6);
    }

    // Chunky 3D Gold & Coral Pinball Side Bumpers!
    a.rect(16, 114, 24, 1024, '#0b132b', 12);
    a.rect(19, 117, 18, 1018, '#fbbf24', 9);
    a.rect(680, 114, 24, 1024, '#0b132b', 12);
    a.rect(683, 117, 18, 1018, '#fbbf24', 9);
    for (const by of [280, 560, 840]) {
      a.ellipse(28, by, 14, 26, '#0b132b'); a.ellipse(28, by, 10, 22, '#ff2a6d');
      a.ellipse(692, by, 14, 26, '#0b132b'); a.ellipse(692, by, 10, 22, '#ff2a6d');
    }

    // Lives & Active Power-up Status Banner
    a.rect(54, 124, 136, 40, '#0b132b88', 20);
    for (let i = 0; i < 3; i++) {
      a.star(84 + i * 38, 144, 14, '#0b132b');
      a.star(84 + i * 38, 144, 10.5, i < s.lives ? '#ff2a6d' : '#475569');
    }
    a.rect(424, 124, 240, 40, '#0b132b88', 20);
    if (s.fireMs > 0) a.label('★ 관통 파이어볼!', 544, 144, 16, '#fde047', '#0b132b');
    else if (s.wideMs > 0) a.label('↔ 와이드 패들 가동!', 544, 144, 16, '#00f5d4', '#0b132b');
    else a.label(`활성 볼 ${g.balls.length}개 · 드래그`, 544, 144, 15.5, '#ffffff', '#0b132b');

    // Tactile 3D Lego Bricks, Sparking Bomb Blocks & Golden Star-Core Vaults!
    for (const b of g.bricks) {
      if (b.hp <= 0) continue;
      const pop = b.hitMs > 0 ? 3 : 0;
      const bx = b.x - b.w * 0.5 - pop, by = b.y - b.h * 0.5 - pop, bw = b.w + pop * 2, bh = b.h + pop * 2;
      if (b.kind === 'bomb') {
        a.rect(bx, by, bw, bh, '#0b132b', 11);
        a.rect(bx + 3, by + 3, bw - 6, bh - 6, b.hitMs > 0 ? '#ffffff' : '#ef4444', 8);
        a.ellipse(b.x, b.y + 2, 13, 13, '#0b132b');
        a.line([[b.x + 6, b.y - 8], [b.x + 14, b.y - 15]], '#fde047', 3);
        a.star(b.x + 15, b.y - 16, 6, '#fff3b0');
      } else if (b.kind === 'core') {
        a.rect(bx, by, bw, bh, '#0b132b', 12);
        a.rect(bx + 3, by + 3, bw - 6, bh - 6, b.hitMs > 0 ? '#ffffff' : '#fbbf24', 9);
        a.star(b.x - 16, b.y, 10, '#0b132b');
        a.star(b.x - 16, b.y, 7.5, '#00f5d4');
        a.label(b.hp, b.x + 12, b.y + 1, 16, '#ffffff', '#0b132b');
      } else {
        // 3D Toy Lego Brick with Studs!
        a.stud(b.x - 18, by + 2, 8, 3, 4, b.color, '#ffffffaa');
        a.stud(b.x + 18, by + 2, 8, 3, 4, b.color, '#ffffffaa');
        a.rect(bx, by, bw, bh + 3, '#0b132b', 10);
        a.rect(bx + 3, by + 3, bw - 6, bh - 6, b.hitMs > 0 ? '#ffffff' : b.color, 7);
        a.rect(bx + 8, by + 5, bw - 16, 6, '#ffffff66', 3);
        if (b.hp > 1) a.label(b.hp, b.x, b.y + 1, 15, '#ffffff', '#0b132b');
      }
    }

    // Falling Glossy Toy Capsules
    for (const d of g.drops) {
      const col = d.kind === 'multiball' ? '#fbbf24' : d.kind === 'wide' ? '#00f5d4' : '#ff2a6d';
      const txt = d.kind === 'multiball' ? '×3 멀티볼' : d.kind === 'wide' ? '↔ 와이드' : '★ 관통볼';
      a.rect(d.x - 50, d.y - 19, 100, 38, '#0b132b', 19);
      a.rect(d.x - 46, d.y - 16, 92, 32, col, 16, '#ffffff');
      a.label(txt, d.x, d.y, 14, '#ffffff', '#0b132b');
    }

    // Mecha-Bumper Hovercraft Paddle + Astro-bot Pilot!
    const pw = g.paddleWidth, px = s.paddleX;
    for (const side of [-1, 1]) {
      a.poly([[px + side * (pw * 0.34 - 8), 1104], [px + side * (pw * 0.34 + 8), 1104], [px + side * pw * 0.34, 1126 + Math.sin(this.time / 45) * 5]], '#ff9f1c', '#0b132b', 2.5);
    }
    a.rect(px - pw * 0.5 - 4, 1072, pw + 8, 34, '#0b132b', 17);
    a.rect(px - pw * 0.5, 1075, pw, 28, '#fffdf7', 14, '#0b132b');
    a.rect(px - pw * 0.5 + 16, 1079, pw - 32, 18, s.fireMs > 0 ? '#ff595e' : '#00f5d4', 9);
    a.ellipse(px - pw * 0.5 + 8, 1089, 13, 13, '#0b132b');
    a.ellipse(px - pw * 0.5 + 8, 1089, 9.5, 9.5, '#ff2a6d');
    a.ellipse(px + pw * 0.5 - 8, 1089, 13, 13, '#0b132b');
    a.ellipse(px + pw * 0.5 - 8, 1089, 9.5, 9.5, '#ff2a6d');
    a.toy(px, 1222, 0.62, { time: this.time, run: false, palette: this.profile.palette });

    // Blazing Comet Balls
    for (const ball of g.balls) {
      const col = s.fireMs > 0 ? '#ff595e' : '#fde047';
      const trailCol = s.fireMs > 0 ? '#ff9f1c88' : '#00f5d488';
      for (let t = 3; t >= 1; t--) {
        a.ellipse(ball.x - ball.vx * 0.008 * t, ball.y - ball.vy * 0.008 * t, ball.r * (1 - t * 0.2), ball.r * (1 - t * 0.2), trailCol);
      }
      a.ellipse(ball.x, ball.y, ball.r + 3.5, ball.r + 3.5, '#0b132b');
      a.ellipse(ball.x, ball.y, ball.r, ball.r, col);
      a.ellipse(ball.x - 3, ball.y - 3, 4.5, 4.5, '#ffffff');
    }

    this.hudBar('🧱 멀티볼 벽돌깨기', `${s.wave}단계`, s.score, canHome, '#38bdf8');
    if (s.over) this.gameOverOverlay('아깝다! 다시 부숴볼까?', s.score, s.best);
  }

  // ==========================================================================
  // 3. 은하 제트 슈팅 — Fantasy Nebula + Chibi Cockpit Starfighter + Dreadnought UFO!
  // ==========================================================================
  renderShooter(canHome) {
    const a = this.art, c = a.c, g = this.arcade.shooter, s = g.state;
    // Rich Space-Opera Berry-Violet-Magenta Nebula Backdrop!
    c.fillStyle = a.gradient(0, 0, 0, 1280, ['#1e1b4b', '#4c1d95', '#831843', '#311068']);
    c.fillRect(0, 0, 720, 1280);

    // Parallax Nebula Clouds & Scenic Ringed Planet
    const py = 220 + ((this.time * 0.03) % 900);
    a.ellipse(140, 380, 180, 90, '#f472b61c');
    a.ellipse(580, 720, 210, 110, '#38bdf81c');
    c.save(); c.translate(586, py); c.rotate(-0.25);
    a.ellipse(0, 0, 68, 16, '#fde04755');
    a.ellipse(0, 0, 42, 42, '#fb718588');
    c.restore();

    // Multi-Speed Star Streaks
    for (let i = 0; i < 32; i++) {
      const sx = (i * 193 + 41) % 720;
      const sy = ((i * 137 + this.time * (0.2 + (i % 3) * 0.15)) % 1280);
      a.rect(sx, sy, 3.5, 12 + (i % 3) * 7, i % 3 === 0 ? '#00f5d4aa' : '#ffffff88', 2);
    }

    // Player Twin/Fan Plasma Lasers & Homing Star-Missiles
    for (const b of g.bullets) {
      if (b.homing) {
        a.ellipse(b.x, b.y + 12, 6, 12, '#ff9f1c88');
        a.star(b.x, b.y, 14, '#0b132b');
        a.star(b.x, b.y, 10, '#fde047');
      } else {
        a.rect(b.x - 6, b.y - 18, 12, 36, '#0b132b', 6);
        a.rect(b.x - 3.5, b.y - 15, 7, 30, s.power >= 3 ? '#00f5d4' : '#fde047', 3.5);
        a.rect(b.x - 1.5, b.y - 12, 3, 20, '#ffffff', 1.5);
      }
    }

    // Glossy Winged Power-up Badges
    for (const it of g.items) {
      const col = it.kind === 'power' ? '#fbbf24' : it.kind === 'shield' ? '#00f5d4' : '#ff2a6d';
      const label = it.kind === 'power' ? '★ 진화' : it.kind === 'shield' ? '★ 실드' : '★ 폭탄';
      a.ellipse(it.x, it.y, 32, 32, '#0b132b');
      a.ellipse(it.x, it.y, 27, 27, col);
      a.ellipse(it.x - 7, it.y - 8, 9, 6, '#ffffff88');
      a.label(label, it.x, it.y + 1, 14, '#ffffff', '#0b132b');
    }

    // Detailed Alien Enemies & Giant Dreadnought UFO Mothership!
    for (const e of g.enemies) {
      const flash = e.hitMs > 0;
      if (e.kind === 'boss') {
        // Tractor-Beam Core Glow
        a.poly([[e.x - 42, e.y + 28], [e.x + 42, e.y + 28], [e.x + 76, e.y + 92], [e.x - 76, e.y + 92]], '#00f5d428');
        // Glass Commander Dome + Crowned Alien Boss Inside!
        a.ellipse(e.x, e.y - 24, 66, 46, '#0b132b');
        a.ellipse(e.x, e.y - 24, 60, 40, flash ? '#ffffff' : '#bae6fd');
        // Alien King inside dome
        a.ellipse(e.x, e.y - 18, 28, 24, '#0b132b');
        a.ellipse(e.x, e.y - 18, 24, 20, '#10b981');
        a.poly([[e.x - 14, e.y - 36], [e.x - 18, e.y - 50], [e.x, e.y - 40], [e.x + 18, e.y - 50], [e.x + 14, e.y - 36]], '#fde047', '#0b132b', 2.5);
        a.ellipse(e.x - 9, e.y - 18, 5, 6, '#0b132b');
        a.ellipse(e.x + 9, e.y - 18, 5, 6, '#0b132b');
        // Armored Dreadnought Saucer Hull
        a.ellipse(e.x, e.y + 10, 124, 42, '#0b132b');
        a.ellipse(e.x, e.y + 10, 116, 35, flash ? '#fde047' : '#e11d48');
        a.ellipse(e.x, e.y + 4, 96, 18, '#fb7185');
        for (const lx of [-78, -39, 0, 39, 78]) {
          a.ellipse(e.x + lx, e.y + 12, 11, 11, '#0b132b');
          a.ellipse(e.x + lx, e.y + 12, 7.5, 7.5, '#fde047');
        }
        // 3 Under-Slung Laser Turrets jutting out beneath the saucer!
        for (const tx of [-64, 0, 64]) {
          a.rect(e.x + tx - 10, e.y + 38, 20, 20, '#475569', 6, '#0b132b');
          a.ellipse(e.x + tx, e.y + 56, 6.5, 6.5, '#00f5d4');
        }
        // Boss HP Bar
        a.rect(e.x - 92, e.y - 92, 184, 18, '#0b132b', 9);
        a.rect(e.x - 88, e.y - 88, 176 * Math.max(0, e.hp / e.maxHp), 10, '#00f5d4', 5);
      } else if (e.kind === 'meteor') {
        a.poly([
          [e.x - 6, e.y - 38], [e.x + 32, e.y - 20], [e.x + 38, e.y + 14],
          [e.x + 14, e.y + 36], [e.x - 26, e.y + 30], [e.x - 38, e.y - 8]
        ], flash ? '#ffffff' : '#78716c', '#0b132b', 4.5);
        a.ellipse(e.x - 10, e.y - 8, 10, 8, '#57534e');
        a.ellipse(e.x + 12, e.y + 10, 7, 6, '#57534e');
        a.line([[e.x - 4, e.y + 4], [e.x + 8, e.y + 16]], '#fb923c', 3);
      } else if (e.kind === 'cruiser') {
        // Heavy Twin-Hull Purple Battlecruiser
        a.poly([[e.x - 48, e.y - 28], [e.x + 48, e.y - 28], [e.x + 56, e.y + 12], [e.x + 24, e.y + 34], [e.x, e.y + 16], [e.x - 24, e.y + 34], [e.x - 56, e.y + 12]], flash ? '#ffffff' : '#9333ea', '#0b132b', 4.5);
        a.ellipse(e.x, e.y - 2, 16, 18, '#0b132b');
        a.ellipse(e.x, e.y - 2, 12, 14, '#fde047');
      } else {
        // Cute Horned Crimson Alien Viper!
        a.poly([[e.x, e.y + 34], [e.x - 38, e.y - 18], [e.x - 14, e.y - 28], [e.x, e.y - 12], [e.x + 14, e.y - 28], [e.x + 38, e.y - 18]], flash ? '#ffffff' : '#f43f5e', '#0b132b', 4.5);
        a.ellipse(e.x - 9, e.y + 2, 5, 4, '#fde047');
        a.ellipse(e.x + 9, e.y + 2, 5, 4, '#fde047');
      }
    }

    // Glowing Enemy Plasma Orbs
    for (const b of g.enemyBullets) {
      a.ellipse(b.x, b.y, 12, 12, '#0b132b');
      a.ellipse(b.x, b.y, 8.5, 8.5, '#ff2a6d');
      a.ellipse(b.x, b.y, 4, 4, '#fff3b0');
    }

    // Star Uju's Sleek White & Cobalt Chibi Starfighter + Wingman Bit-Drones!
    if (!s.over) {
      c.save();
      c.translate(s.x, s.y);
      if (s.invulnMs > 0 && Math.floor(this.time / 70) % 2 === 0) c.globalAlpha = 0.5;

      // Wingman Bit-Drones when Power >= 2
      if (s.power >= 2) {
        const bob = Math.sin(this.time / 140) * 5;
        picoToy(a, -74, 8 + bob, 0.34, this.time);
        picoToy(a, 74, 8 - bob, 0.34, this.time);
      }

      // Twin Layered Afterburner Plumes
      const flame = 26 + Math.sin(this.time / 38) * 9;
      for (const sx of [-17, 17]) {
        a.poly([[sx - 8, 28], [sx + 8, 28], [sx, 28 + flame]], '#ff9f1c', '#0b132b', 3.5);
        a.poly([[sx - 4, 28], [sx + 4, 28], [sx, 28 + flame * 0.6]], '#fff3b0');
      }
      // Wingtip Laser Pods
      a.rect(-54, -8, 10, 28, '#00f5d4', 4, '#0b132b');
      a.rect(44, -8, 10, 28, '#00f5d4', 4, '#0b132b');
      // Main White-and-Blue Hero Starfighter Hull & Racing Stripes
      a.poly([[0, -58], [58, 22], [24, 32], [0, 20], [-24, 32], [-58, 22]], '#fffdf7', '#0b132b', 5);
      a.poly([[-52, 20], [-22, -6], [22, -6], [52, 20], [26, 26], [-26, 26]], '#2563eb', '#0b132b', 3);
      a.poly([[0, -54], [12, -26], [-12, -26]], '#ff2a6d', '#0b132b', 2.5);
      // Bubble Canopy with Astro-bot's Cute Star-Eyes Inside!
      a.ellipse(0, -4, 22, 25, '#0b132b');
      a.ellipse(0, -4, 18, 21, '#38bdf8');
      a.ellipse(0, -2, 14, 12, '#0b132b');
      a.star(-5, -2, 4.5, '#fde047');
      a.star(5, -2, 4.5, '#fde047');
      a.ellipse(-6, -13, 6, 4, '#ffffffaa');

      if (s.shield > 0) {
        c.strokeStyle = '#00f5d4cc'; c.lineWidth = 5;
        c.beginPath(); c.arc(0, 0, 66, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }

    // Tactile Bottom Status Pill
    a.rect(28, 1198, 664, 54, '#0b132bcc', 27, '#38bdf8');
    for (let i = 0; i < s.maxHp; i++) {
      a.rect(52 + i * 40, 1215, 32, 20, i < s.hp ? '#00f5d4' : '#334155', 8, '#0b132b');
    }
    a.label(`무기 ${s.power}단 · 실드 ${s.shield} · 드래그 조종`, 478, 1225, 16, '#fde047', '#0b132b');

    this.hudBar('🚀 은하 제트 슈팅', `${s.wave}웨이브`, s.score, canHome, '#f472b6');
    if (s.over) this.gameOverOverlay('전투기 귀환! 다시 출격할까?', s.score, s.best);
  }

  // ==========================================================================
  // 4. 스타 서바이벌 — Sunlit Alien Emerald-Mint Arena (탕탕특공대 × Brawl Stars!)
  // ==========================================================================
  renderSurvivor(canHome) {
    const a = this.art, c = a.c, g = this.arcade.survivor, s = g.state;
    // Bright, Joyful Emerald-Mint Alien Park Turf (ZERO gloomy dark-gray Excel grid!)
    a.cached('survivor-meadow-v2', [0, 0, 720, 1280], () => {
      const c = a.c;
      c.fillStyle = '#10b981';
      c.fillRect(0, 0, 720, 1280);
      for (let gx = 0; gx < 9; gx++) {
        for (let gy = 1; gy < 16; gy++) {
          if ((gx + gy) % 2 === 0) a.rect(gx * 80, gy * 80, 80, 80, '#05966955');
        }
      }
      // Cute Grass Blades & Starflowers on Turf
      for (let i = 0; i < 26; i++) {
        const tx = 48 + ((i * 179) % 624), ty = 156 + ((i * 131) % 1010);
        a.line([[tx - 5, ty], [tx - 8, ty - 9]], '#047857', 3);
        a.line([[tx + 2, ty], [tx + 6, ty - 10]], '#047857', 3);
        if (i % 3 === 0) a.ellipse(tx, ty + 3, 4.5, 4.5, '#fef08a');
      }
      // Arena Stone Border Frame
      c.strokeStyle = '#065f46'; c.lineWidth = 12;
      c.strokeRect(10, 104, 700, 1166);
    });

    // Crisp XP Level Progress Bar below Top HUD
    a.rect(128, 96, 464, 26, '#0b132b', 13);
    a.rect(132, 100, Math.max(18, 456 * (s.xp / Math.max(1, s.xpNeeded))), 18, '#fde047', 9);
    a.label(`Lv.${s.level} · 격파 ${s.kills}`, 360, 109, 14, '#ffffff', '#0b132b');

    // Sparkling XP Gems & Pickups on Bright Turf
    for (const gm of g.gems) {
      if (gm.kind === 'magnet') {
        a.ellipse(gm.x, gm.y, 18, 18, '#0b132b');
        a.ellipse(gm.x, gm.y, 14, 14, '#fde047');
        a.label('자석', gm.x, gm.y, 11, '#ffffff', '#0b132b');
      } else if (gm.kind === 'heal') {
        a.star(gm.x, gm.y, 16, '#0b132b');
        a.star(gm.x, gm.y, 12, '#ff2a6d');
      } else {
        a.poly([[gm.x, gm.y - 12], [gm.x + 10, gm.y], [gm.x, gm.y + 12], [gm.x - 10, gm.y]], '#38bdf8', '#0b132b', 3);
        a.poly([[gm.x, gm.y - 7], [gm.x + 5, gm.y], [gm.x, gm.y + 7], [gm.x - 5, gm.y]], '#e0f2fe');
      }
    }

    // Real Characterful Monsters: Horned Space-Slimes, Winged Bat-Bots & Armored Golem Elites!
    for (const m of g.mobs) {
      const flash = m.hitMs > 0;
      const bounce = Math.sin(this.time / 130 + (m.id ?? m.x * 0.05)) * 2.5;
      a.ellipse(m.x, m.y + m.r * 0.72, m.r * 0.85, m.r * 0.3, '#064e3b66');
      if (m.elite) {
        // Armored Golden-Orange Crusher Golem!
        a.poly([[m.x - m.r * 0.6, m.y - m.r * 0.6], [m.x - m.r * 0.95, m.y - m.r * 1.25], [m.x - m.r * 0.2, m.y - m.r * 0.85]], '#fde047', '#0b132b', 3.5);
        a.poly([[m.x + m.r * 0.6, m.y - m.r * 0.6], [m.x + m.r * 0.95, m.y - m.r * 1.25], [m.x + m.r * 0.2, m.y - m.r * 0.85]], '#fde047', '#0b132b', 3.5);
        a.rect(m.x - m.r - 4, m.y - m.r * 0.85 + bounce, m.r * 2 + 8, m.r * 1.7, '#0b132b', 18);
        a.rect(m.x - m.r, m.y - m.r * 0.85 + 3 + bounce, m.r * 2, m.r * 1.7 - 6, flash ? '#ffffff' : '#ea580c', 15);
        a.rect(m.x - m.r * 0.65, m.y - 8 + bounce, m.r * 1.3, 14, '#0b132b', 6);
        a.ellipse(m.x - 10, m.y - 1 + bounce, 5, 4, '#fde047');
        a.ellipse(m.x + 10, m.y - 1 + bounce, 5, 4, '#fde047');
        a.rect(m.x - 30, m.y - m.r - 22, 60, 10, '#0b132b', 5);
        a.rect(m.x - 28, m.y - m.r - 20, 56 * Math.max(0, m.hp / m.maxHp), 6, '#fde047', 3);
      } else if (m.speeder) {
        // Winged Crimson Bat-Bot!
        a.poly([[m.x - m.r, m.y], [m.x - m.r * 1.7, m.y - 12 + bounce], [m.x - m.r * 1.3, m.y + 10]], '#0b132b', '#0b132b', 2);
        a.poly([[m.x + m.r, m.y], [m.x + m.r * 1.7, m.y - 12 + bounce], [m.x + m.r * 1.3, m.y + 10]], '#0b132b', '#0b132b', 2);
        a.ellipse(m.x, m.y + bounce, m.r + 3.5, m.r + 3.5, '#0b132b');
        a.ellipse(m.x, m.y + bounce, m.r, m.r, flash ? '#ffffff' : '#f43f5e');
        a.ellipse(m.x, m.y - 1 + bounce, m.r * 0.55, m.r * 0.32, '#0b132b');
        a.ellipse(m.x, m.y - 1 + bounce, m.r * 0.3, m.r * 0.18, '#fde047');
      } else {
        // Bouncy Horned Purple Space-Slime with Angry Brows & Fang!
        a.poly([[m.x - m.r * 0.55, m.y - m.r * 0.55 + bounce], [m.x - m.r * 0.85, m.y - m.r * 1.15 + bounce], [m.x - m.r * 0.2, m.y - m.r * 0.75 + bounce]], '#fde047', '#0b132b', 2.8);
        a.poly([[m.x + m.r * 0.55, m.y - m.r * 0.55 + bounce], [m.x + m.r * 0.85, m.y - m.r * 1.15 + bounce], [m.x + m.r * 0.2, m.y - m.r * 0.75 + bounce]], '#fde047', '#0b132b', 2.8);
        a.ellipse(m.x, m.y + bounce, m.r + 3.5, m.r * 0.9 + 3.5, '#0b132b');
        a.ellipse(m.x, m.y + bounce, m.r, m.r * 0.9, flash ? '#ffffff' : '#9333ea');
        a.ellipse(m.x - m.r * 0.3, m.y - m.r * 0.35 + bounce, m.r * 0.3, m.r * 0.16, '#d8b4fe');
        for (const side of [-1, 1]) {
          a.ellipse(m.x + side * m.r * 0.32, m.y - 1 + bounce, m.r * 0.2, m.r * 0.22, '#ffffff');
          a.ellipse(m.x + side * m.r * 0.3, m.y + bounce, m.r * 0.11, m.r * 0.13, '#0b132b');
        }
        a.line([[m.x - m.r * 0.45, m.y - m.r * 0.24 + bounce], [m.x - m.r * 0.14, m.y - m.r * 0.12 + bounce]], '#0b132b', 2.8);
        a.line([[m.x + m.r * 0.45, m.y - m.r * 0.24 + bounce], [m.x + m.r * 0.14, m.y - m.r * 0.12 + bounce]], '#0b132b', 2.8);
      }
    }

    // Chain Lightning Arcs
    for (const b of g.bolts) {
      const mx = (b.x1 + b.x2) * 0.5 + Math.sin(this.time) * 18;
      const my = (b.y1 + b.y2) * 0.5 - 16;
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#0b132b', 11);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#00f5d4', 6);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#ffffff', 2.5);
    }

    // Auto-Blaster Star Projectiles
    for (const sh of g.shots) {
      a.star(sh.x, sh.y, 12, '#0b132b');
      a.star(sh.x, sh.y, 8.5, '#fde047');
    }

    // Spinning Toothed Mecha Guardian Chakram Sawblades!
    const bladeCount = Math.min(5, 2 + Math.floor(s.level / 2));
    const bladeRadius = 98 + (s.level >= 5 ? 18 : 0);
    c.save(); c.strokeStyle = '#ffffff66'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(s.x, s.y - 20, bladeRadius, 0, Math.PI * 2); c.stroke(); c.restore();
    for (let b = 0; b < bladeCount; b++) {
      const ang = s.bladeAngle + (b * Math.PI * 2) / bladeCount;
      const bx = s.x + Math.cos(ang) * bladeRadius, by = s.y - 20 + Math.sin(ang) * bladeRadius;
      c.save(); c.translate(bx, by); c.rotate(this.time / 42);
      for (let tooth = 0; tooth < 6; tooth++) {
        const ta = (tooth * Math.PI) / 3;
        a.poly([
          [Math.cos(ta) * 12, Math.sin(ta) * 12],
          [Math.cos(ta + 0.35) * 24, Math.sin(ta + 0.35) * 24],
          [Math.cos(ta + 0.7) * 12, Math.sin(ta + 0.7) * 12]
        ], b % 2 ? '#00f5d4' : '#fde047', '#0b132b', 2.5);
      }
      a.ellipse(0, 0, 15, 15, '#0b132b');
      a.ellipse(0, 0, 11, 11, '#fffdf7');
      a.ellipse(0, 0, 5, 5, '#ff2a6d');
      c.restore();
    }

    const moving = Math.hypot(s.vx, s.vz) > 0.05;
    a.toy(s.x, s.y + 16, 0.68, {
      time: this.time, run: moving, hurt: s.invulnMs > 600,
      gold: s.level >= 5, palette: this.profile.palette,
    });
    // Hero HP Bar right below feet
    a.rect(s.x - 34, s.y + 26, 68, 11, '#0b132b', 5.5);
    a.rect(s.x - 31, s.y + 28.5, 62 * Math.max(0, s.hp / s.maxHp), 6, '#fde047', 3);

    // Tactile Virtual Joystick & Bottom Guide Pill
    const joy = this.joystick;
    const jx = joy ? joy.x : 360, jy = joy ? joy.y : 1138;
    a.ellipse(jx, jy, 44, 44, '#0b132b66');
    a.ellipse(joy ? joy.knobX : jx, joy ? joy.knobY : jy, 22, 22, '#0b132b');
    a.ellipse(joy ? joy.knobX : jx, joy ? joy.knobY : jy, 17, 17, '#fde047');
    a.rect(136, 1204, 448, 42, '#0b132bb8', 21);
    a.label('드래그하여 360° 이동 · 무기 자동 진화!', 360, 1225, 16, '#ffffff', '#0b132b');

    this.hudBar('⚡ 스타 서바이벌', `Lv.${s.level}`, s.score, canHome, '#fde047');
    if (s.over) this.gameOverOverlay('포위망 돌파 종료! 다시 도전!', s.score, s.best);
  }
}
