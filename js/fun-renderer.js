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

  hudBar(title, subtitle, score, canHome) {
    const a = this.art;
    a.home(canHome);
    // Top-Center Floating Score / Wave Pill
    a.rect(132, 24, 376, 62, '#0b132b', 31);
    a.rect(135, 27, 370, 56, '#1e293b', 28, '#00f5d4');
    a.label(title, 320, 44, 19, '#00f5d4', '#0b132b');
    a.label(`${subtitle} · 점수 ${score}`, 320, 68, 16, '#ffffff', '#0b132b');
    // Top-Right Coin Pill
    a.rect(532, 26, 164, 58, '#0b132b', 29);
    a.rect(535, 29, 158, 52, '#1e293b', 26, '#ffbe0b');
    a.coin(566, 55, 0.58);
    a.counter(this.profile.coins, 634, 56, 92, 26, '#ffbe0b');
  }

  gameOverOverlay(title, score, best) {
    const a = this.art;
    a.rect(0, 0, 720, 1280, '#070f24cc');
    a.rect(74, 390, 572, 430, '#0b132b', 38);
    a.rect(78, 394, 564, 422, '#1e3a8a', 34, '#ffbe0b');
    a.label(title, 360, 468, 42, '#ffbe0b', '#0b132b');
    a.label(`이번 점수  ${score}`, 360, 552, 34, '#ffffff', '#0b132b');
    a.label(`최고 기록  ${best}`, 360, 608, 24, '#00f5d4', '#0b132b');
    a.rect(136, 672, 448, 104, '#0b132b', 32);
    a.rect(140, 666, 440, 100, '#ff9f1c', 30, '#0b132b');
    a.label('⚡ 터치하여 다시 한 판!', 360, 716, 32, '#ffffff', '#0b132b');
  }

  drawPlanetOrb(x, y, tier, angle = 0, scale = 1) {
    const a = this.art, c = a.c, info = PLANET_TIERS[tier] ?? PLANET_TIERS[0];
    const r = info.r * scale;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    // Saturn ring back half for tier 4
    if (tier === 4) {
      c.save(); c.rotate(-0.28);
      a.ellipse(0, 0, r * 1.42, r * 0.38, '#0b132b');
      a.ellipse(0, 0, r * 1.34, r * 0.3, '#ffbe0b');
      c.restore();
    }
    // Solar / Supernova outer corona spikes for tiers 6 & 7
    if (tier >= 6) {
      for (let i = 0; i < 8; i++) {
        const sa = (i * Math.PI) / 4 + this.time / 450;
        a.star(Math.cos(sa) * (r * 0.96), Math.sin(sa) * (r * 0.96), r * 0.22, tier === 7 ? '#00f5d4' : '#ff9f1c');
      }
    }
    // Bold Cel-Shaded Planet Sphere
    a.ellipse(0, 0, r + 4.5, r + 4.5, '#0b132b');
    a.ellipse(0, 0, r, r, info.color);
    a.ellipse(-r * 0.24, -r * 0.28, r * 0.45, r * 0.26, info.rim);
    if (tier === 3) {
      // Continents on Blue Earth
      a.ellipse(r * 0.25, r * 0.12, r * 0.34, r * 0.24, '#06d6a0');
      a.ellipse(-r * 0.3, r * 0.22, r * 0.24, r * 0.18, '#06d6a0');
    }
    // Cute Expressive Chibi Planet Face!
    const eyeOff = Math.max(7, r * 0.28), eyeR = Math.max(3.5, r * 0.14);
    a.ellipse(-eyeOff * 1.35, r * 0.12, eyeR * 0.95, eyeR * 0.55, '#ff4d8d88');
    a.ellipse(eyeOff * 1.35, r * 0.12, eyeR * 0.95, eyeR * 0.55, '#ff4d8d88');
    for (const side of [-1, 1]) {
      a.ellipse(side * eyeOff, -r * 0.04, eyeR, eyeR * 1.18, '#0b132b');
      a.ellipse(side * eyeOff - eyeR * 0.28, -r * 0.09, eyeR * 0.38, eyeR * 0.42, '#ffffff');
    }
    a.line([[-eyeR * 0.7, r * 0.14], [0, r * 0.23], [eyeR * 0.7, r * 0.14]], '#0b132b', Math.max(2.2, r * 0.07));
    if (tier === 7) {
      a.star(0, -r * 0.68, r * 0.26, '#ffbe0b');
    }
    c.restore();
  }

  // ==========================================================================
  // 1. 행성 팡팡 머지 (Planet Merge)
  // ==========================================================================
  renderMerge(canHome) {
    const a = this.art, c = a.c, g = this.arcade.merge, s = g.state;
    c.fillStyle = a.gradient(0, 0, 720, 1280, ['#0f172a', '#1e1b4b', '#311068']);
    c.fillRect(0, 0, 720, 1280);
    for (let i = 0; i < 24; i++) {
      a.star((i * 167 + 29) % 720, 110 + ((i * 89) % 1080), 2.5 + (i % 3), '#c4b5fd44');
    }

    // Next Orb Preview Badge (Top-Left below Home)
    a.rect(38, 114, 152, 64, '#0b132b', 22, '#38bdf8');
    a.label('다음', 80, 146, 17, '#bae6fd', '#0b132b');
    this.drawPlanetOrb(146, 146, s.nextTier, 0, 0.58);

    // Glass Gravity Tank (x: 56..664, y: 268..1104)
    a.rect(52, 264, 616, 848, '#0b132b88', 28);
    a.rect(58, 268, 604, 836, '#1e293b88', 24, '#38bdf8');
    // Danger Dashed Line at y = 278
    const dangerPulse = s.dangerMs > 0 ? 0.55 + Math.sin(this.time / 80) * 0.4 : 0.35;
    c.save(); c.globalAlpha = dangerPulse;
    for (let lx = 74; lx < 640; lx += 34) {
      a.line([[lx, 282], [lx + 18, 282]], s.dangerMs > 0 ? '#ff2a6d' : '#ffbe0b', 4);
    }
    c.restore();

    // Aim Laser Guide & Hero Dropper at Top
    if (!s.over) {
      c.save(); c.globalAlpha = 0.42;
      a.line([[s.aimX, 238], [s.aimX, 1090]], '#00f5d4', 3.5);
      c.restore();
      a.toy(s.aimX, 198, 0.52, { time: this.time, run: false, palette: this.profile.palette });
      if (s.cooldownMs <= 120) {
        this.drawPlanetOrb(s.aimX, 232, s.currentTier, 0, 1);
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
      c.lineWidth = 5 * (1 - prog) + 1;
      c.beginPath(); c.arc(p.x, p.y, p.r * (0.7 + prog * 0.9), 0, Math.PI * 2); c.stroke();
      a.label(p.text, p.x, p.y - 24 - prog * 36, 26, '#ffbe0b', '#0b132b');
      c.restore();
    }

    // Bottom Planet Evolution Guide Bar (y: 1126..1244)
    a.rect(48, 1128, 624, 112, '#0b132be6', 28, '#ffbe0b');
    a.label('행성 진화 순서 · 같은 행성끼리 부딪히면 합체 폭발!', 360, 1152, 15, '#ffe89c', '#0b132b');
    PLANET_TIERS.forEach((t, idx) => {
      const px = 94 + idx * 76, py = 1198;
      const sc = Math.min(0.72, 18 / t.r);
      this.drawPlanetOrb(px, py, idx, 0, sc);
      if (idx < PLANET_TIERS.length - 1) {
        a.line([[px + 25, py], [px + 47, py]], '#64748b', 3);
      }
    });

    this.hudBar('🪐 행성 팡팡 머지', `최고 ${s.best}`, s.score, canHome);
    if (s.over) this.gameOverOverlay('탱크가 가득 찼어요!', s.score, s.best);
  }

  // ==========================================================================
  // 2. 멀티볼 벽돌깨기 (Neon Breaker)
  // ==========================================================================
  renderBreaker(canHome) {
    const a = this.art, c = a.c, g = this.arcade.breaker, s = g.state;
    c.fillStyle = a.gradient(0, 0, 720, 1280, ['#09152b', '#172554', '#0f172a']);
    c.fillRect(0, 0, 720, 1280);
    // Arena Border
    a.rect(28, 118, 664, 1020, '#0b132b88', 24, '#38bdf8');

    // Lives & Active Power-up Status Pills
    for (let i = 0; i < 3; i++) {
      a.star(66 + i * 34, 148, 13, '#0b132b');
      a.star(66 + i * 34, 148, 10, i < s.lives ? '#ff2a6d' : '#334155');
    }
    if (s.fireMs > 0) a.label('🔥 관통 파이어볼 가동!', 540, 148, 17, '#ff9f1c', '#0b132b');
    else if (s.wideMs > 0) a.label('↔ 와이드 패들 가동!', 540, 148, 17, '#00f5d4', '#0b132b');
    else a.label(`공 ${g.balls.length}개 · 좌우 드래그`, 540, 148, 16, '#94a3b8', '#0b132b');

    // Cel-Shaded Crystal / Bomb / Core Bricks
    for (const b of g.bricks) {
      if (b.hp <= 0) continue;
      const pop = b.hitMs > 0 ? 3 : 0;
      a.rect(b.x - b.w * 0.5 - pop, b.y - b.h * 0.5 - pop, b.w + pop * 2, b.h + pop * 2, '#0b132b', 11);
      a.rect(b.x - b.w * 0.5 + 3 - pop, b.y - b.h * 0.5 + 3 - pop, b.w - 6 + pop * 2, b.h - 6 + pop * 2, b.hitMs > 0 ? '#ffffff' : b.color, 8);
      a.rect(b.x - b.w * 0.5 + 8, b.y - b.h * 0.5 + 6, b.w - 16, 8, '#ffffff55', 4);
      if (b.kind === 'bomb') a.label('폭탄', b.x, b.y + 2, 14, '#ffffff', '#0b132b');
      else if (b.kind === 'core') a.label(`★ ${b.hp}`, b.x, b.y + 2, 16, '#ffffff', '#0b132b');
      else if (b.hp > 1) a.label(b.hp, b.x, b.y + 2, 15, '#ffffff', '#0b132b');
    }

    // Falling Power-Up Capsules
    for (const d of g.drops) {
      const col = d.kind === 'multiball' ? '#ffbe0b' : d.kind === 'wide' ? '#00f5d4' : '#ff2a6d';
      const txt = d.kind === 'multiball' ? '×3 멀티볼' : d.kind === 'wide' ? '와이드' : '🔥 관통';
      a.rect(d.x - 46, d.y - 18, 92, 36, '#0b132b', 18);
      a.rect(d.x - 42, d.y - 14, 84, 28, col, 14, '#ffffff');
      a.label(txt, d.x, d.y, 14, '#ffffff', '#0b132b');
    }

    // Hover Paddle + Star Uju Pilot below
    const pw = g.paddleWidth;
    a.rect(s.paddleX - pw * 0.5 - 4, 1074, pw + 8, 32, '#0b132b', 16);
    a.rect(s.paddleX - pw * 0.5, 1078, pw, 24, s.fireMs > 0 ? '#ff9f1c' : '#00f5d4', 12, '#ffffff');
    a.toy(s.paddleX, 1218, 0.62, { time: this.time, run: false, palette: this.profile.palette });

    // Bouncing Plasma / Fire Balls
    for (const ball of g.balls) {
      const col = s.fireMs > 0 ? '#ff595e' : '#fff3b0';
      a.ellipse(ball.x - ball.vx * 0.015, ball.y - ball.vy * 0.015, ball.r * 0.85, ball.r * 0.85, s.fireMs > 0 ? '#ff9f1c88' : '#00f5d488');
      a.ellipse(ball.x, ball.y, ball.r + 3.5, ball.r + 3.5, '#0b132b');
      a.ellipse(ball.x, ball.y, ball.r, ball.r, col);
      a.ellipse(ball.x - 3, ball.y - 3, 4, 4, '#ffffff');
    }

    this.hudBar('🧱 멀티볼 벽돌깨기', `${s.wave}단계`, s.score, canHome);
    if (s.over) this.gameOverOverlay('아깝다! 다시 부숴볼까?', s.score, s.best);
  }

  // ==========================================================================
  // 3. 은하 제트 슈팅 (Galaxy Shooter)
  // ==========================================================================
  renderShooter(canHome) {
    const a = this.art, c = a.c, g = this.arcade.shooter, s = g.state;
    c.fillStyle = a.gradient(0, 0, 720, 1280, ['#050816', '#131c46', '#1e1b4b']);
    c.fillRect(0, 0, 720, 1280);
    // Scrolling Starfield
    for (let i = 0; i < 34; i++) {
      const sx = (i * 193 + 41) % 720;
      const sy = ((i * 137 + this.time * (0.18 + (i % 3) * 0.14)) % 1280);
      a.rect(sx, sy, 3, 10 + (i % 3) * 6, i % 4 === 0 ? '#00f5d488' : '#ffffff66', 1.5);
    }

    // Player Lasers & Homing Missiles
    for (const b of g.bullets) {
      if (b.homing) {
        a.star(b.x, b.y, 12, '#0b132b');
        a.star(b.x, b.y, 9, '#ffbe0b');
      } else {
        a.rect(b.x - 5, b.y - 16, 10, 32, '#0b132b', 5);
        a.rect(b.x - 3, b.y - 13, 6, 26, s.power >= 3 ? '#00f5d4' : '#ffbe0b', 3);
      }
    }

    // Power-up Drops
    for (const it of g.items) {
      const col = it.kind === 'power' ? '#ffbe0b' : it.kind === 'shield' ? '#00f5d4' : '#ff2a6d';
      const label = it.kind === 'power' ? 'P 진화' : it.kind === 'shield' ? '실드' : '폭탄';
      a.ellipse(it.x, it.y, 28, 28, '#0b132b');
      a.ellipse(it.x, it.y, 23, 23, col);
      a.label(label, it.x, it.y, 14, '#ffffff', '#0b132b');
    }

    // Enemies & Giant Alien UFO Mothership Boss
    for (const e of g.enemies) {
      const flash = e.hitMs > 0;
      if (e.kind === 'boss') {
        a.ellipse(e.x, e.y - 26, 62, 42, '#0b132b');
        a.ellipse(e.x, e.y - 26, 55, 35, flash ? '#ffffff' : '#38bdf8');
        a.ellipse(e.x, e.y + 6, 112, 42, '#0b132b');
        a.ellipse(e.x, e.y + 6, 104, 34, flash ? '#fff3b0' : '#e11d48');
        for (const lx of [-68, -34, 0, 34, 68]) a.ellipse(e.x + lx, e.y + 8, 9, 9, '#ffbe0b');
        // Boss HP Bar
        a.rect(e.x - 76, e.y - 82, 152, 14, '#0b132b', 7);
        a.rect(e.x - 72, e.y - 79, 144 * Math.max(0, e.hp / e.maxHp), 8, '#00f5d4', 4);
      } else if (e.kind === 'meteor') {
        a.poly([
          [e.x, e.y - 36], [e.x + 34, e.y - 14], [e.x + 28, e.y + 28],
          [e.x - 18, e.y + 34], [e.x - 36, e.y - 6]
        ], flash ? '#ffffff' : '#64748b', '#0b132b', 4.5);
        a.ellipse(e.x - 8, e.y - 6, 8, 7, '#475569');
      } else {
        const wing = e.kind === 'cruiser' ? 52 : 34;
        const col = flash ? '#ffffff' : e.kind === 'cruiser' ? '#9b5de5' : '#ff2a6d';
        a.poly([[e.x, e.y + 32], [e.x - wing, e.y - 22], [e.x, e.y - 10], [e.x + wing, e.y - 22]], col, '#0b132b', 4.5);
        a.ellipse(e.x, e.y - 2, 12, 15, '#ffbe0b');
      }
    }

    // Enemy Bullets
    for (const b of g.enemyBullets) {
      a.ellipse(b.x, b.y, 11, 11, '#0b132b');
      a.ellipse(b.x, b.y, 7.5, 7.5, '#ff2a6d');
      a.ellipse(b.x, b.y, 3.5, 3.5, '#fff3b0');
    }

    // Star Uju's Starfighter Jet
    if (!s.over) {
      c.save();
      c.translate(s.x, s.y);
      if (s.invulnMs > 0 && Math.floor(this.time / 70) % 2 === 0) c.globalAlpha = 0.5;
      // Afterburner Flames
      const flame = 22 + Math.sin(this.time / 40) * 8;
      a.poly([[-18, 28], [-8, 28], [-13, 28 + flame]], '#00f5d4', '#0b132b', 3);
      a.poly([[8, 28], [18, 28], [13, 28 + flame]], '#00f5d4', '#0b132b', 3);
      // Swept Starfighter Wings & Fuselage
      a.poly([[0, -54], [58, 24], [22, 30], [0, 18], [-22, 30], [-58, 24]], '#2563eb', '#0b132b', 5);
      a.poly([[0, -44], [38, 18], [0, 8], [-38, 18]], '#60a5fa');
      a.ellipse(0, -4, 18, 22, '#0b132b');
      a.ellipse(0, -4, 14, 18, '#00f5d4');
      a.star(0, -4, 9, '#ffbe0b');
      if (s.shield > 0) {
        c.strokeStyle = '#00f5d4aa'; c.lineWidth = 4;
        c.beginPath(); c.arc(0, 0, 62, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }

    // Bottom HP & Weapon Tier Bar
    for (let i = 0; i < s.maxHp; i++) {
      a.rect(42 + i * 38, 1218, 30, 18, i < s.hp ? '#00f5d4' : '#1e293b', 8, '#0b132b');
    }
    a.label(`무기 ${s.power}단 · 실드 ${s.shield} · 드래그 조종`, 510, 1227, 16, '#ffe89c', '#0b132b');

    this.hudBar('🚀 은하 제트 슈팅', `${s.wave}웨이브`, s.score, canHome);
    if (s.over) this.gameOverOverlay('전투기 귀환! 다시 출격할까?', s.score, s.best);
  }

  // ==========================================================================
  // 4. 스타 서바이벌 (Star Survivor — 360° Bullet-Heaven Swarm!)
  // ==========================================================================
  renderSurvivor(canHome) {
    const a = this.art, c = a.c, g = this.arcade.survivor, s = g.state;
    c.fillStyle = a.gradient(0, 0, 720, 1280, ['#0f172a', '#1e293b', '#09152b']);
    c.fillRect(0, 0, 720, 1280);
    // Cyber Arena Grid
    c.save(); c.strokeStyle = '#38bdf81c'; c.lineWidth = 2;
    for (let gx = 40; gx < 720; gx += 80) { c.beginPath(); c.moveTo(gx, 110); c.lineTo(gx, 1250); c.stroke(); }
    for (let gy = 140; gy < 1260; gy += 80) { c.beginPath(); c.moveTo(0, gy); c.lineTo(720, gy); c.stroke(); }
    c.restore();

    // XP Level Progress Bar below Top HUD
    a.rect(134, 98, 452, 22, '#0b132b', 11);
    a.rect(138, 102, Math.max(14, 444 * (s.xp / Math.max(1, s.xpNeeded))), 14, '#00f5d4', 7);
    a.label(`Lv.${s.level} · 격파 ${s.kills}`, 360, 109, 13.5, '#ffffff', '#0b132b');

    // XP Gems & Pickups on Floor
    for (const gm of g.gems) {
      if (gm.kind === 'magnet') {
        a.ellipse(gm.x, gm.y, 16, 16, '#0b132b');
        a.ellipse(gm.x, gm.y, 12, 12, '#ffbe0b');
        a.label('자석', gm.x, gm.y, 11, '#0b132b');
      } else if (gm.kind === 'heal') {
        a.star(gm.x, gm.y, 15, '#0b132b');
        a.star(gm.x, gm.y, 11, '#06d6a0');
      } else {
        a.poly([[gm.x, gm.y - 10], [gm.x + 8, gm.y], [gm.x, gm.y + 10], [gm.x - 8, gm.y]], '#38bdf8', '#0b132b', 2.5);
      }
    }

    // Swarming Cute Alien Slimes & Elite Mechs
    for (const m of g.mobs) {
      const col = m.hitMs > 0 ? '#ffffff' : m.elite ? '#ff9f1c' : m.speeder ? '#ff2a6d' : '#a855f7';
      a.ellipse(m.x, m.y + m.r * 0.65, m.r * 0.85, m.r * 0.3, '#050b1866');
      a.ellipse(m.x, m.y, m.r + 3.5, m.r * 0.92 + 3.5, '#0b132b');
      a.ellipse(m.x, m.y, m.r, m.r * 0.92, col);
      for (const side of [-1, 1]) {
        a.ellipse(m.x + side * m.r * 0.32, m.y - 2, m.r * 0.18, m.r * 0.22, '#0b132b');
        a.ellipse(m.x + side * m.r * 0.32 - 2, m.y - 5, m.r * 0.08, m.r * 0.08, '#ffffff');
      }
      if (m.elite) {
        a.rect(m.x - 28, m.y - m.r - 16, 56, 9, '#0b132b', 4);
        a.rect(m.x - 26, m.y - m.r - 14, 52 * Math.max(0, m.hp / m.maxHp), 5, '#ffbe0b', 2.5);
      }
    }

    // Chain Lightning Arcs
    for (const b of g.bolts) {
      const mx = (b.x1 + b.x2) * 0.5 + (Math.sin(this.time) * 18);
      const my = (b.y1 + b.y2) * 0.5 - 16;
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#00f5d4', 7);
      a.line([[b.x1, b.y1], [mx, my], [b.x2, b.y2]], '#ffffff', 3);
    }

    // Auto-Blaster Projectiles
    for (const sh of g.shots) {
      a.star(sh.x, sh.y, 11, '#0b132b');
      a.star(sh.x, sh.y, 8, '#ffbe0b');
    }

    // Hero Star Uju + Orbiting Star Sawblades!
    const bladeCount = Math.min(5, 2 + Math.floor(s.level / 2));
    const bladeRadius = 96 + (s.level >= 5 ? 18 : 0);
    c.save(); c.strokeStyle = '#00f5d433'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(s.x, s.y - 20, bladeRadius, 0, Math.PI * 2); c.stroke(); c.restore();
    for (let b = 0; b < bladeCount; b++) {
      const ang = s.bladeAngle + (b * Math.PI * 2) / bladeCount;
      const bx = s.x + Math.cos(ang) * bladeRadius, by = s.y - 20 + Math.sin(ang) * bladeRadius;
      a.star(bx, by, 20, '#0b132b');
      a.star(bx, by, 15, b % 2 ? '#00f5d4' : '#ffbe0b');
      a.ellipse(bx, by, 5, 5, '#ffffff');
    }

    const moving = Math.hypot(s.vx, s.vz) > 0.05;
    a.toy(s.x, s.y + 16, 0.68, {
      time: this.time, run: moving, hurt: s.invulnMs > 600,
      gold: s.level >= 5, palette: this.profile.palette,
    });
    // Hero HP Bar right below feet
    a.rect(s.x - 32, s.y + 26, 64, 10, '#0b132b', 5);
    a.rect(s.x - 30, s.y + 28, 60 * Math.max(0, s.hp / s.maxHp), 6, '#06d6a0', 3);

    // Virtual Joystick feedback at bottom
    const joy = this.joystick;
    const jx = joy ? joy.x : 360, jy = joy ? joy.y : 1148;
    a.ellipse(jx, jy, 44, 44, '#0b132b66');
    a.ellipse(joy ? joy.knobX : jx, joy ? joy.knobY : jy, 20, 20, '#00f5d4bb');
    a.label('드래그하여 360° 이동 · 무기 자동 진화!', 360, 1226, 16, '#bae6fd', '#0b132b');

    this.hudBar('⚡ 스타 서바이벌', `Lv.${s.level}`, s.score, canHome);
    if (s.over) this.gameOverOverlay('포위망 돌파 종료! 다시 도전!', s.score, s.best);
  }
}
