import { CONFIG, ageRules } from './config.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const FUN_SAVE_KEY = 'uju.arcade.fun.v1';

export function readFunRecords(profile) {
  const empty = { merge: { best: 0, maxMerges: 0, maxTier: 0 }, breaker: { best: 0, maxWave: 1 }, shooter: { best: 0, maxWave: 1 }, survivor: { best: 0, maxLevel: 1, eliteKills: 0 }, stairs: { bestStep: 0 } };
  if (!profile?.storage || profile.writeProtected) return empty;
  try {
    const raw = profile.storage.getItem(FUN_SAVE_KEY) ?? profile.storage.getItem(FUN_SAVE_KEY + '.backup');
    if (!raw || raw.length > 4096) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const safe = (v, fb = 0) => (Number.isSafeInteger(v) && v >= 0 && v <= 1e9 ? v : fb);
    return {
      merge: { best: safe(parsed.merge?.best), maxMerges: safe(parsed.merge?.maxMerges), maxTier: safe(parsed.merge?.maxTier) },
      breaker: { best: safe(parsed.breaker?.best), maxWave: Math.max(1, safe(parsed.breaker?.maxWave, 1)) },
      shooter: { best: safe(parsed.shooter?.best), maxWave: Math.max(1, safe(parsed.shooter?.maxWave, 1)) },
      survivor: { best: safe(parsed.survivor?.best), maxLevel: Math.max(1, safe(parsed.survivor?.maxLevel, 1)), eliteKills: safe(parsed.survivor?.eliteKills) },
      stairs: { bestStep: safe(parsed.stairs?.bestStep) },
    };
  } catch {
    return empty;
  }
}

export function writeFunRecord(profile, mode, patch) {
  if (!profile?.storage || profile.writeProtected) return false;
  try {
    const cur = readFunRecords(profile);
    if (!cur[mode]) return false;
    for (const [k, v] of Object.entries(patch)) {
      if (Number.isSafeInteger(v) && v >= 0) cur[mode][k] = Math.max(cur[mode][k] ?? 0, Math.min(1e9, v));
    }
    const raw = JSON.stringify(cur);
    profile.storage.setItem(FUN_SAVE_KEY, raw);
    try { profile.storage.setItem(FUN_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// 1. 행성 팡팡 머지 (Planet Merge — Suika-style 2D Physics Drop & Chain Merge!)
// ============================================================================
export const PLANET_TIERS = Object.freeze([
  { id: 0, name: '별사탕', r: 24, color: '#ff70a6', rim: '#ffbed8', score: 10, coins: 1 },
  { id: 1, name: '초승달', r: 34, color: '#ffd166', rim: '#fff3b0', score: 25, coins: 2 },
  { id: 2, name: '붉은화성', r: 46, color: '#ff595e', rim: '#ff9ebb', score: 50, coins: 3 },
  { id: 3, name: '푸른지구', r: 60, color: '#00bbf9', rim: '#90dbf4', score: 90, coins: 5 },
  { id: 4, name: '고리토성', r: 76, color: '#f77f00', rim: '#fcbf49', score: 150, coins: 8 },
  { id: 5, name: '네온천왕성', r: 93, color: '#00f5d4', rim: '#b8fff3', score: 240, coins: 12 },
  { id: 6, name: '황금태양', r: 112, color: '#ffbe0b', rim: '#fff8d6', score: 400, coins: 20 },
  { id: 7, name: '초신성스타', r: 132, color: '#9b5de5', rim: '#f15bb5', score: 750, coins: 40 },
]);

export class PlanetMerge {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.orbs = [];
    this.pops = [];
    const rec = readFunRecords(profile).merge;
    this.best = rec.best;
    this.maxMerges = rec.maxMerges;
    this.maxTier = rec.maxTier;
    this.reset();
  }
  reset() {
    this.orbs.length = 0;
    this.pops.length = 0;
    this.events.length = 0;
    this.state = {
      paused: true,
      over: false,
      overMs: 0,
      aimX: 360,
      currentTier: 0,
      nextTier: 1,
      cooldownMs: 0,
      dangerMs: 0,
      score: 0,
      best: this.best,
      combo: 0,
      comboMs: 0,
      merges: 0,
      maxTier: 0,
      substepMs: 0,
      elapsedMs: 0,
    };
    this.nextId = 1;
  }
  setPaused(p) { this.state.paused = Boolean(p); }
  restart() { this.reset(); this.state.paused = false; return true; }
  takeEvents() { return this.events.splice(0); }
  emit(e) { if (this.events.length < 64) this.events.push(e); }
  aim(x) {
    if (this.state.paused || this.state.over || !Number.isFinite(x)) return;
    const r = PLANET_TIERS[this.state.currentTier].r;
    this.state.aimX = clamp(x, 66 + r, 654 - r);
  }
  drop(x = this.state.aimX) {
    if (this.state.paused || this.state.over) return false;
    this.aim(x);
    if (this.state.cooldownMs > 0 || this.orbs.length >= 72) return false;
    const tier = this.state.currentTier;
    const info = PLANET_TIERS[tier];
    this.orbs.push({
      id: this.nextId++,
      tier,
      x: this.state.aimX + (this.random() - 0.5) * 2.5,
      y: 248,
      vx: 0,
      vy: 60,
      r: info.r,
      ageMs: 0,
      angle: 0,
      merged: false,
    });
    this.state.currentTier = this.state.nextTier;
    this.state.nextTier = Math.floor(this.random() * 4);
    this.state.cooldownMs = 360;
    this.emit({ type: 'jump', noteIndex: tier, x: this.state.aimX, y: 248, callout: false });
    return true;
  }
  stepPhysics(dt) {
    const s = this.state;
    const left = 64, right = 656, bottom = 1096, gravity = 1380;
    for (const o of this.orbs) {
      o.ageMs += dt * 1000;
      o.vy += gravity * dt;
      o.vx *= 0.995;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.angle += (o.vx / Math.max(24, o.r)) * dt;
      if (o.x - o.r < left) { o.x = left + o.r; o.vx = Math.abs(o.vx) * 0.35; }
      if (o.x + o.r > right) { o.x = right - o.r; o.vx = -Math.abs(o.vx) * 0.35; }
      if (o.y + o.r > bottom) {
        o.y = bottom - o.r;
        if (o.vy > 0) o.vy = -o.vy * 0.24;
        o.vx *= 0.94;
      }
    }
    // 3 solver iterations for crisp stacking + instant matching-tier merge!
    let mergedPair = null;
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < this.orbs.length; i++) {
        const a = this.orbs[i];
        for (let j = i + 1; j < this.orbs.length; j++) {
          const b = this.orbs[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const minDist = a.r + b.r;
          if (!mergedPair && a.tier === b.tier && dist <= minDist + 1.5) {
            mergedPair = [i, j];
          }
          if (dist < minDist) {
            const nx = dx / dist, ny = dy / dist;
            const overlap = minDist - dist;
            const totalMass = a.r * a.r + b.r * b.r;
            const wa = (b.r * b.r) / totalMass, wb = (a.r * a.r) / totalMass;
            a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
            b.x += nx * overlap * wb; b.y += ny * overlap * wb;
            a.x = clamp(a.x, left + a.r, right - a.r);
            b.x = clamp(b.x, left + b.r, right - b.r);
            a.y = Math.min(bottom - a.r, a.y);
            b.y = Math.min(bottom - b.r, b.y);
            if (iter === 0) {
              const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
              const vn = rvx * nx + rvy * ny;
              if (vn < 0) {
                const imp = -(1 + 0.24) * vn;
                a.vx -= imp * nx * wa; a.vy -= imp * ny * wa;
                b.vx += imp * nx * wb; b.vy += imp * ny * wb;
              }
            }
          }
        }
      }
    }
    if (mergedPair) {
      const [i, j] = mergedPair;
      const a = this.orbs[i], b = this.orbs[j];
      const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
      const supernova = a.tier === PLANET_TIERS.length - 1;
      const nextTier = Math.min(PLANET_TIERS.length - 1, a.tier + 1);
      const info = PLANET_TIERS[nextTier];
      this.orbs.splice(j, 1);
      this.orbs.splice(i, 1);
      if (!supernova) {
        this.orbs.push({
          id: this.nextId++,
          tier: nextTier,
          x: clamp(mx, left + info.r, right - info.r),
          y: Math.min(bottom - info.r, my),
          vx: (a.vx + b.vx) * 0.35,
          vy: -150,
          r: info.r,
          ageMs: 400,
          angle: 0,
        });
      }
      // Gentle radial pop impulse to nudge nearby orbs into chain reactions!
      for (const other of this.orbs) {
        const dx = other.x - mx, dy = other.y - my, d = Math.hypot(dx, dy) || 1;
        if (d < info.r * 2.4 && d > 1) {
          const push = (1 - d / (info.r * 2.4)) * 165;
          other.vx += (dx / d) * push;
          other.vy += (dy / d) * push - 35;
        }
      }
      s.combo = s.comboMs > 0 ? s.combo + 1 : 1;
      s.comboMs = 1900;
      s.merges += 1;
      this.maxMerges = Math.max(this.maxMerges, s.merges);
      s.maxTier = Math.max(s.maxTier, nextTier);
      this.maxTier = Math.max(this.maxTier, s.maxTier);
      const pts = (supernova ? 1500 : info.score) * s.combo;
      const coins = (supernova ? 50 : info.coins) + (s.combo >= 3 ? 2 : 0);
      s.score += pts;
      this.best = s.best = Math.max(this.best, s.score);
      writeFunRecord(this.profile, 'merge', { best: this.best, maxMerges: this.maxMerges, maxTier: this.maxTier });
      this.profile?.credit(coins);
      if (this.pops.length < 16) this.pops.push({ x: mx, y: my, r: info.r, color: info.color, text: s.combo > 1 ? `연쇄 ×${s.combo}! +${pts}` : `+${pts}`, life: 520 });
      if (supernova) {
        this.emit({ type: 'wave-clear', final: true, coins, x: mx, y: my, combo: s.combo, mergeChain: true, callout: ['★ 초신성 대폭발! ★', '#fde047'] });
      } else {
        this.emit({ type: nextTier >= 5 || s.combo >= 3 ? 'explode' : 'merge-pop', tier: nextTier, boss: nextTier >= 6, coins, x: mx, y: my, combo: s.combo, callout: nextTier >= 4 ? [`★ ${info.name} 탄생!`, '#fde047'] : false });
      }
    }
    // Danger line check at y = 294 (only for settled orbs older than 950ms)
    const dangerLimit = ageRules(this.profile).id === '9-10' ? 1600 : ageRules(this.profile).dangerLimitMs;
    const overflowing = this.orbs.some(o => o.ageMs > 950 && o.y - o.r < 294 && Math.abs(o.vy) < 180);
    if (overflowing) {
      s.dangerMs += dt * 1000;
      if (s.dangerMs >= dangerLimit) {
        s.over = true;
        this.emit({ type: 'stumble', x: 360, y: 320 });
      }
    } else {
      s.dangerMs = Math.max(0, s.dangerMs - dt * 2000);
    }
  }
  exportCheckpoint() {
    const s = this.state;
    return {
      score: s.score,
      merges: s.merges,
      maxTier: s.maxTier,
      currentTier: s.currentTier,
      nextTier: s.nextTier,
      aimX: Math.round(s.aimX),
      orbs: this.orbs.slice(0, 48).map(o => ({
        tier: o.tier,
        x: Math.round(o.x * 10) / 10,
        y: Math.round(o.y * 10) / 10,
        vx: Math.round(o.vx * 10) / 10,
        vy: Math.round(o.vy * 10) / 10,
      })),
    };
  }
  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.score) || cp.score < 0 || !Array.isArray(cp.orbs) || cp.orbs.length > 72) return false;
    this.reset();
    this.state.score = cp.score;
    this.state.best = Math.max(this.best, cp.score);
    this.state.merges = Number.isSafeInteger(cp.merges) && cp.merges >= 0 ? cp.merges : 0;
    this.state.maxTier = Number.isSafeInteger(cp.maxTier) && cp.maxTier >= 0 && cp.maxTier <= 7 ? cp.maxTier : 0;
    this.state.currentTier = Number.isSafeInteger(cp.currentTier) && cp.currentTier >= 0 && cp.currentTier <= 4 ? cp.currentTier : 0;
    this.state.nextTier = Number.isSafeInteger(cp.nextTier) && cp.nextTier >= 0 && cp.nextTier <= 4 ? cp.nextTier : 1;
    if (Number.isFinite(cp.aimX)) this.aim(cp.aimX);
    for (const o of cp.orbs) {
      if (!o || !Number.isSafeInteger(o.tier) || o.tier < 0 || o.tier >= PLANET_TIERS.length || !Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      const info = PLANET_TIERS[o.tier];
      this.orbs.push({ id: this.nextId++, tier: o.tier, x: clamp(o.x, 66 + info.r, 654 - info.r), y: clamp(o.y, 240, 1140), vx: clamp(o.vx || 0, -600, 600), vy: clamp(o.vy || 0, -600, 600), r: info.r, ageMs: 1000, angle: 0, merged: false });
    }
    return true;
  }
  advance(ms) {
    const s = this.state;
    if (s.paused || !Number.isFinite(ms) || ms <= 0) return;
    const clamped = Math.min(ms, 50);
    if (s.over) { s.overMs = Math.min(5000, (s.overMs ?? 0) + clamped); return; }
    s.elapsedMs += clamped;
    s.cooldownMs = Math.max(0, s.cooldownMs - clamped);
    s.comboMs = Math.max(0, s.comboMs - clamped);
    if (s.comboMs === 0) s.combo = 0;
    for (let i = this.pops.length - 1; i >= 0; i--) {
      this.pops[i].life -= clamped;
      if (this.pops[i].life <= 0) this.pops.splice(i, 1);
    }
    s.substepMs += clamped;
    while (s.substepMs + 1e-8 >= CONFIG.engine.stepMs) {
      s.substepMs = Math.max(0, s.substepMs - CONFIG.engine.stepMs);
      this.stepPhysics(CONFIG.engine.stepMs / 1000);
      if (s.over) break;
    }
  }
  snapshot() { return { ...this.state, orbCount: this.orbs.length }; }
}

// ============================================================================
// 2. 멀티볼 벽돌깨기 (NeonBreaker — Arkanoid × Pinball Multi-Ball Mayhem!)
// ============================================================================
const BRICK_COLORS = ['#ff2a6d', '#ff9f1c', '#ffbe0b', '#06d6a0', '#00bbf9', '#9b5de5'];

export class NeonBreaker {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.balls = [];
    this.bricks = [];
    this.drops = [];
    const rec = readFunRecords(profile).breaker;
    this.best = rec.best;
    this.maxWave = rec.maxWave;
    this.reset();
  }
  reset() {
    this.balls.length = 0;
    this.bricks.length = 0;
    this.drops.length = 0;
    this.events.length = 0;
    this.state = {
      paused: true,
      over: false,
      overMs: 0,
      wave: 1,
      lives: 3,
      score: 0,
      best: this.best,
      paddleX: 360,
      targetX: 360,
      axis: 0,
      wideMs: 0,
      fireMs: 0,
      combo: 0,
      substepMs: 0,
      elapsedMs: 0,
    };
    this.buildWave(1);
    this.spawnBall(360, 1045, 200, -560);
  }
  setPaused(p) { this.state.paused = Boolean(p); if (p) this.state.axis = 0; }
  restart() { this.reset(); this.state.paused = false; return true; }
  setAxis(a) { this.state.axis = Number.isFinite(a) ? clamp(a, -1, 1) : 0; }
  takeEvents() { return this.events.splice(0); }
  emit(e) { if (this.events.length < 64) this.events.push(e); }
  get paddleWidth() { return Math.round((this.state.wideMs > 0 ? 252 : 178) * ageRules(this.profile).paddleScale); }
  steer(x) {
    if (this.state.paused || this.state.over) return;
    if (Number.isFinite(x)) {
      const hw = this.paddleWidth * 0.5;
      this.state.targetX = clamp(x, 42 + hw, 678 - hw);
    }
  }
  buildWave(wave) {
    this.bricks.length = 0;
    const rows = Math.min(7, 5 + Math.floor((wave - 1) / 2)), cols = 7;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 52 + c * 89 + 42, y = 212 + r * 52;
        const bomb = (r === 2 && (c === 1 || c === 5)) || (wave > 1 && r === 4 && c === 3);
        const bossCore = r === 0 && c === 3;
        const hp = bossCore ? 3 + wave : bomb ? 1 : r < 2 ? 2 : 1;
        this.bricks.push({
          x, y, w: 82, h: 44, hp, maxHp: hp,
          kind: bossCore ? 'core' : bomb ? 'bomb' : 'normal',
          color: bossCore ? '#ffbe0b' : bomb ? '#ff2a6d' : BRICK_COLORS[(r + wave) % BRICK_COLORS.length],
          hitMs: 0,
        });
      }
    }
  }
  spawnBall(x, y, vx, vy) {
    if (this.balls.length >= 18) return;
    const scale = ageRules(this.profile).speedScale;
    this.balls.push({ x, y, vx: vx * scale, vy: vy * scale, r: 12 });
  }
  damageBrick(brick, bx, by) {
    if (brick.hp <= 0) return;
    brick.hp -= this.state.fireMs > 0 ? 2 : 1;
    brick.hitMs = 120;
    if (brick.hp > 0) {
      this.emit({ type: 'hit', x: brick.x, y: brick.y });
      return;
    }
    const s = this.state;
    s.combo += 1;
    const pts = (brick.kind === 'core' ? 120 : brick.kind === 'bomb' ? 50 : 20) + Math.min(50, s.combo * 5);
    const coins = brick.kind === 'core' ? 8 : brick.kind === 'bomb' ? 3 : 1;
    s.score += pts;
    this.best = s.best = Math.max(this.best, s.score);
    writeFunRecord(this.profile, 'breaker', { best: this.best, maxWave: this.maxWave });
    this.profile?.credit(coins);
    this.emit({ type: brick.kind === 'normal' ? 'brick-break' : 'explode', boss: brick.kind === 'core', combo: s.combo, coins, x: brick.x, y: brick.y, callout: brick.kind === 'core' ? ['★ 수정 코어 파쇄! ★', '#fde047'] : false });
    // Drop power-up capsule (~26% chance or guaranteed from core)
    if (this.drops.length < 6 && (brick.kind === 'core' || this.random() < 0.26)) {
      const kinds = ['multiball', 'multiball', 'wide', 'fire'];
      const kind = kinds[Math.floor(this.random() * kinds.length)];
      this.drops.push({ x: brick.x, y: brick.y, vy: 250, kind });
    }
    // Bomb brick triggers 3x3 chain explosion!
    if (brick.kind === 'bomb') {
      for (const other of this.bricks) {
        if (other.hp > 0 && Math.abs(other.x - brick.x) <= 115 && Math.abs(other.y - brick.y) <= 75) {
          this.damageBrick(other, brick.x, brick.y);
        }
      }
    }
  }
  tick(dt) {
    const s = this.state, hw = this.paddleWidth * 0.5;
    if (s.axis) s.targetX = clamp(s.targetX + s.axis * 680 * dt, 42 + hw, 678 - hw);
    s.paddleX += (s.targetX - s.paddleX) * Math.min(1, dt * 26);
    s.paddleX = clamp(s.paddleX, 42 + hw, 678 - hw);
    for (const b of this.bricks) if (b.hitMs > 0) b.hitMs = Math.max(0, b.hitMs - dt * 1000);

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += d.vy * dt;
      if (Math.abs(d.y - 1092) < 34 && Math.abs(d.x - s.paddleX) < hw + 26) {
        this.drops.splice(i, 1);
        if (d.kind === 'multiball') {
          const snapshot = [...this.balls];
          if (snapshot.length === 0) {
            this.spawnBall(s.paddleX, 1045, -240, -560);
            this.spawnBall(s.paddleX, 1045, 240, -560);
          } else {
            for (const ball of snapshot) {
              this.spawnBall(ball.x, ball.y, -290, -Math.max(480, Math.abs(ball.vy)));
              this.spawnBall(ball.x, ball.y, 290, -Math.max(480, Math.abs(ball.vy)));
            }
          }
        } else if (d.kind === 'wide') {
          s.wideMs = 9000;
        } else {
          s.fireMs = 7000;
        }
        this.profile?.credit(2);
        const capLabel = d.kind === 'multiball' ? '×3 멀티볼 발동!' : d.kind === 'wide' ? '↔ 와이드 패들!' : '★ 관통 파이어볼!';
        this.emit({ type: 'power-up', coins: 2, x: d.x, y: 1080, callout: [capLabel, '#7effe8'] });
      } else if (d.y > 1260) {
        this.drops.splice(i, 1);
      }
    }

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.x - ball.r < 36) { ball.x = 36 + ball.r; ball.vx = Math.abs(ball.vx); if (Math.abs(ball.vy) < 180) ball.vy = (ball.vy >= 0 ? 1 : -1) * 200; }
      if (ball.x + ball.r > 684) { ball.x = 684 - ball.r; ball.vx = -Math.abs(ball.vx); if (Math.abs(ball.vy) < 180) ball.vy = (ball.vy >= 0 ? 1 : -1) * 200; }
      if (ball.y - ball.r < 126) {
        ball.y = 126 + ball.r;
        ball.vy = Math.abs(ball.vy);
        if (Math.abs(ball.vx) < 115) ball.vx = (ball.vx >= 0 ? 1 : -1) * 135;
      }
      // Paddle bounce (preserve minimum horizontal angle so center catches never loop vertically!)
      if (ball.vy > 0 && ball.y + ball.r >= 1076 && ball.y - ball.r <= 1108 && Math.abs(ball.x - s.paddleX) <= hw + ball.r) {
        const hitOffset = clamp((ball.x - s.paddleX) / hw, -0.92, 0.92);
        const speed = Math.min(790, Math.hypot(ball.vx, ball.vy) * 1.012);
        const minAng = 0.26;
        let angle = hitOffset * 1.08;
        if (Math.abs(angle) < minAng) angle = (Math.abs(hitOffset) > 0.03 ? Math.sign(hitOffset) : (ball.vx >= 0 ? 1 : -1)) * minAng;
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = 1076 - ball.r;
        s.combo = 0;
        this.emit({ type: 'jump', noteIndex: 3, x: ball.x, y: 1076 });
      }
      // Brick collision
      for (const brick of this.bricks) {
        if (brick.hp <= 0) continue;
        const dx = ball.x - brick.x, dy = ball.y - brick.y;
        const ox = brick.w * 0.5 + ball.r - Math.abs(dx);
        const oy = brick.h * 0.5 + ball.r - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (s.fireMs <= 0) {
            if (ox < oy) ball.vx = dx > 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
            else ball.vy = dy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
          }
          this.damageBrick(brick, ball.x, ball.y);
          break;
        }
      }
      if (ball.y > 1240) this.balls.splice(i, 1);
    }

    if (this.bricks.every(b => b.hp <= 0)) {
      s.wave += 1;
      this.maxWave = Math.max(this.maxWave, s.wave);
      s.score += 250;
      this.best = s.best = Math.max(this.best, s.score);
      writeFunRecord(this.profile, 'breaker', { best: this.best, maxWave: this.maxWave });
      this.profile?.credit(20);
      this.buildWave(s.wave);
      this.balls.length = 0;
      this.spawnBall(s.paddleX, 1045, 220, -590);
      this.emit({ type: 'wave-clear', final: true, coins: 20, x: 360, y: 520, callout: ['★ 운석 방벽 돌파! ★', '#fde047'] });
      return;
    }

    if (this.balls.length === 0) {
      s.lives -= 1;
      if (s.lives <= 0) {
        s.over = true;
        this.emit({ type: 'stumble', x: s.paddleX, y: 1090 });
      } else {
        this.spawnBall(s.paddleX, 1045, 205 * (this.random() < 0.5 ? 1 : -1), -560);
        this.emit({ type: 'bump', x: s.paddleX, y: 1090 });
      }
    }
  }
  advance(ms) {
    const s = this.state;
    if (s.paused || !Number.isFinite(ms) || ms <= 0) return;
    const clamped = Math.min(ms, 50);
    if (s.over) { s.overMs = Math.min(5000, (s.overMs ?? 0) + clamped); return; }
    s.elapsedMs += clamped;
    s.wideMs = Math.max(0, s.wideMs - clamped);
    s.fireMs = Math.max(0, s.fireMs - clamped);
    s.substepMs += clamped;
    while (s.substepMs + 1e-8 >= CONFIG.engine.stepMs) {
      s.substepMs = Math.max(0, s.substepMs - CONFIG.engine.stepMs);
      this.tick(CONFIG.engine.stepMs / 1000);
      if (s.over) break;
    }
  }
  snapshot() { return { ...this.state, balls: this.balls.length, leadBallX: this.balls[0]?.x ?? null, bricksLeft: this.bricks.filter(b => b.hp > 0).length }; }
  exportCheckpoint() {
    const s = this.state;
    return { wave: s.wave, lives: s.lives, score: s.score, paddleX: Math.round(s.paddleX), bricksHp: this.bricks.map(b => b.hp) };
  }
  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.wave) || cp.wave < 1 || cp.wave > 999 || !Number.isSafeInteger(cp.lives) || cp.lives < 1 || cp.lives > 5 || !Number.isSafeInteger(cp.score) || cp.score < 0) return false;
    this.reset();
    this.state.wave = cp.wave;
    this.state.lives = cp.lives;
    this.state.score = cp.score;
    this.state.best = Math.max(this.best, cp.score);
    this.state.elapsedMs = 600;
    this.buildWave(cp.wave);
    if (Array.isArray(cp.bricksHp) && cp.bricksHp.length === this.bricks.length && cp.bricksHp.some(hp => hp > 0)) {
      cp.bricksHp.forEach((hp, idx) => { if (Number.isSafeInteger(hp) && hp >= 0 && hp <= 50) this.bricks[idx].hp = hp; });
    }
    if (Number.isFinite(cp.paddleX)) {
      const hw = this.paddleWidth * 0.5;
      this.state.paddleX = this.state.targetX = clamp(cp.paddleX, 42 + hw, 678 - hw);
    }
    this.balls.length = 0;
    this.spawnBall(this.state.paddleX, 1045, 200, -560);
    return true;
  }
}

// ============================================================================
// 3. 은하 제트 슈팅 (GalaxyShooter — 1945 / Galaga Vertical Bullet-Heaven Dogfight!)
// ============================================================================
export class GalaxyShooter {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.enemies = [];
    this.items = [];
    const rec = readFunRecords(profile).shooter;
    this.best = rec.best;
    this.maxWave = rec.maxWave;
    this.reset();
  }
  reset() {
    this.bullets.length = 0;
    this.enemyBullets.length = 0;
    this.enemies.length = 0;
    this.items.length = 0;
    this.events.length = 0;
    this.state = {
      paused: true,
      over: false,
      overMs: 0,
      x: 360,
      y: 1020,
      targetX: 360,
      targetY: 1020,
      axisX: 0,
      axisY: 0,
      hp: 4,
      maxHp: 4,
      shield: 1,
      power: 1,
      invulnMs: 0,
      shotMs: 0,
      spawnMs: 500,
      bossTimerMs: 12000,
      wave: 1,
      score: 0,
      best: this.best,
      substepMs: 0,
      elapsedMs: 0,
    };
  }
  setPaused(p) { this.state.paused = Boolean(p); if (p) { this.state.axisX = 0; this.state.axisY = 0; } }
  restart() { this.reset(); this.state.paused = false; return true; }
  setAxes(ax, ay) { this.state.axisX = clamp(ax || 0, -1, 1); this.state.axisY = clamp(ay || 0, -1, 1); }
  takeEvents() { return this.events.splice(0); }
  emit(e) { if (this.events.length < 64) this.events.push(e); }
  moveTo(x, y) {
    if (this.state.paused || this.state.over) return;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      this.state.targetX = clamp(x, 64, 656);
      this.state.targetY = clamp(y - 55, 220, 1140);
    }
  }
  fire() {
    const s = this.state;
    const p = s.power;
    const angles = p === 1 ? [-0.04, 0.04] : p === 2 ? [-0.16, 0, 0.16] : [-0.28, -0.14, 0, 0.14, 0.28];
    for (const ang of angles) {
      if (this.bullets.length >= 90) break;
      this.bullets.push({
        x: s.x + Math.sin(ang) * 40,
        y: s.y - 42,
        vx: Math.sin(ang) * 920,
        vy: -Math.cos(ang) * 920,
        dmg: p >= 3 ? 14 : 11,
        homing: false,
      });
    }
    if (p >= 3 && this.bullets.length < 88) {
      for (const side of [-1, 1]) {
        this.bullets.push({ x: s.x + side * 34, y: s.y - 18, vx: side * 260, vy: -720, dmg: 18, homing: true });
      }
    }
    this.emit({ type: 'shot', powered: p >= 3, x: s.x, y: s.y - 40 });
  }
  spawnSquadron() {
    const s = this.state, roll = this.random(), spdScale = ageRules(this.profile).speedScale;
    if (roll < 0.45) {
      const baseX = 140 + this.random() * 440;
      for (let i = -1; i <= 1; i++) {
        this.enemies.push({
          kind: 'fighter', x: clamp(baseX + i * 95, 75, 645), y: -40 - Math.abs(i) * 45,
          vx: 0, vy: (195 + s.wave * 15) * spdScale, hp: 22 + s.wave * 6, maxHp: 22 + s.wave * 6,
          r: 32, shootMs: 900 + Math.abs(i) * 280, hitMs: 0, phase: this.random() * 6.28,
        });
      }
    } else if (roll < 0.78) {
      for (let i = 0; i < 2; i++) {
        this.enemies.push({
          kind: 'meteor', x: 120 + this.random() * 480, y: -50 - i * 70,
          vx: (this.random() - 0.5) * 90, vy: (230 + s.wave * 14) * spdScale, hp: 36 + s.wave * 8, maxHp: 36 + s.wave * 8,
          r: 38, shootMs: 99999, hitMs: 0, phase: this.random() * 6.28,
        });
      }
    } else {
      this.enemies.push({
        kind: 'cruiser', x: 140 + this.random() * 440, y: -60,
        vx: 95 * (this.random() < 0.5 ? 1 : -1), vy: 125 * spdScale, hp: 85 + s.wave * 18, maxHp: 85 + s.wave * 18,
        r: 48, shootMs: 750, hitMs: 0, phase: 0,
      });
    }
  }
  spawnBoss() {
    const age = ageRules(this.profile);
    const hp = Math.round((480 + this.state.wave * 160) * age.bossScale);
    this.enemies.push({
      kind: 'boss', x: 360, y: -90, vx: 115 * age.speedScale, vy: 90, hp, maxHp: hp,
      r: 96, shootMs: 850, hitMs: 0, phase: 0,
    });
    this.emit({ type: 'boss', x: 360, y: 220 });
  }
  tick(dt) {
    const s = this.state, ms = dt * 1000;
    if (s.axisX || s.axisY) {
      s.targetX = clamp(s.targetX + s.axisX * 560 * dt, 64, 656);
      s.targetY = clamp(s.targetY + s.axisY * 560 * dt, 220, 1140);
    }
    s.x += (s.targetX - s.x) * Math.min(1, dt * 22);
    s.y += (s.targetY - s.y) * Math.min(1, dt * 22);
    s.invulnMs = Math.max(0, s.invulnMs - ms);
    s.shotMs -= ms;
    if (s.shotMs <= 0) {
      this.fire();
      s.shotMs = s.power >= 3 ? 135 : 155;
    }

    const hasBoss = this.enemies.some(e => e.kind === 'boss');
    if (!hasBoss) {
      s.bossTimerMs -= ms;
      s.spawnMs -= ms;
      if (s.bossTimerMs <= 0) {
        this.spawnBoss();
      } else if (s.spawnMs <= 0 && this.enemies.length < 14) {
        this.spawnSquadron();
        s.spawnMs = Math.max(850, 1550 - s.wave * 80);
      }
    }

    // Player bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.homing && this.enemies.length > 0) {
        let target = null, bestDist = Infinity;
        for (const cand of this.enemies) {
          if (cand.y > -20 && cand.y < b.y + 140) {
            const d = Math.hypot(cand.x - b.x, cand.y - b.y);
            if (d < bestDist) { bestDist = d; target = cand; }
          }
        }
        if (target) {
          const ang = Math.atan2(target.y - b.y, target.x - b.x);
          b.vx += Math.cos(ang) * 1800 * dt;
          b.vy += Math.sin(ang) * 1800 * dt;
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 940) { b.vx = (b.vx / spd) * 940; b.vy = (b.vy / spd) * 940; }
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      let spent = b.y < -40 || b.x < -40 || b.x > 760 || b.y > 1320;
      if (!spent) {
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(b.x - e.x, b.y - e.y) <= e.r + 14) {
            spent = true;
            e.hp -= b.dmg;
            e.hitMs = 90;
            if (e.hp > 0) {
              this.emit({ type: 'hit', x: b.x, y: b.y, callout: false });
            } else {
              this.enemies.splice(j, 1);
              const boss = e.kind === 'boss';
              const coins = boss ? 35 : e.kind === 'cruiser' ? 5 : 2;
              const pts = boss ? 1000 : e.kind === 'cruiser' ? 150 : 40;
              s.score += pts;
              this.best = s.best = Math.max(this.best, s.score);
              this.profile?.credit(coins);
              this.emit({ type: boss ? 'wave-clear' : 'explode', final: boss, boss, coins, x: e.x, y: e.y, callout: boss ? ['★ 제논 구출 성공! ★', '#fde047'] : false });
              if (boss) {
                s.wave += 1;
                this.maxWave = Math.max(this.maxWave, s.wave);
                s.bossTimerMs = 20000;
                this.enemyBullets.length = 0;
              }
              writeFunRecord(this.profile, 'shooter', { best: this.best, maxWave: this.maxWave });
              if (this.items.length < 5 && (boss || e.kind === 'cruiser' || this.random() < 0.22)) {
                const kinds = ['power', 'power', 'shield', 'bomb'];
                this.items.push({ x: e.x, y: e.y, vy: 175, kind: kinds[Math.floor(this.random() * kinds.length)] });
              }
            }
            break;
          }
        }
      }
      if (spent) this.bullets.splice(i, 1);
    }

    // Enemies & Enemy Bullets
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitMs = Math.max(0, e.hitMs - ms);
      e.phase += dt * 3;
      if (e.kind === 'boss') {
        if (e.y < 282) e.y += e.vy * dt;
        e.x += e.vx * dt;
        if (e.x < 150 || e.x > 570) e.vx = -e.vx;
      } else if (e.kind === 'fighter') {
        e.y += e.vy * dt;
        e.x += Math.sin(e.phase) * 90 * dt;
      } else {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < 65 || e.x > 655) e.vx = -e.vx;
      }
      e.shootMs -= ms;
      if (e.shootMs <= 0 && e.y > 60 && e.y < 820 && this.enemyBullets.length < 48) {
        if (e.kind === 'boss') {
          for (let k = 0; k < 7; k++) {
            const ang = Math.PI * 0.2 + (k / 6) * Math.PI * 0.6 + Math.sin(e.phase) * 0.15;
            this.enemyBullets.push({ x: e.x, y: e.y + 52, vx: Math.cos(ang) * 280, vy: Math.sin(ang) * 280 });
          }
          e.shootMs = 1350;
        } else {
          const ang = Math.atan2(s.y - e.y, s.x - e.x);
          this.enemyBullets.push({ x: e.x, y: e.y + 24, vx: Math.cos(ang) * 310, vy: Math.sin(ang) * 310 });
          e.shootMs = 1550;
        }
      }
      if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + 22) {
        this.hurtPlayer();
        if (e.kind !== 'boss') this.enemies.splice(i, 1);
        continue;
      }
      if (e.y > 1340) this.enemies.splice(i, 1);
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (Math.hypot(b.x - s.x, b.y - s.y) < 24) {
        this.enemyBullets.splice(i, 1);
        this.hurtPlayer();
      } else if (b.y > 1320 || b.y < -40 || b.x < -40 || b.x > 760) {
        this.enemyBullets.splice(i, 1);
      }
    }

    // Power-up items
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.y += it.vy * dt;
      if (Math.hypot(it.x - s.x, it.y - s.y) < 52) {
        this.items.splice(i, 1);
        if (it.kind === 'power') {
          s.power = Math.min(3, s.power + 1);
          this.profile?.credit(3);
          this.emit({ type: 'power-up', coins: 3, x: s.x, y: s.y, callout: ['★ 무기 진화!', '#fde047'] });
        } else if (it.kind === 'shield') {
          s.shield = Math.min(3, s.shield + 1);
          s.hp = Math.min(s.maxHp, s.hp + 1);
          this.profile?.credit(3);
          this.emit({ type: 'shield-block', coins: 3, x: s.x, y: s.y, callout: ['★ 실드 충전!', '#7effe8'] });
        } else {
          // Nova Bomb wipes all enemy bullets & damages all enemies on screen!
          this.enemyBullets.length = 0;
          let bossKilled = false, killCoins = 0;
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            e.hp -= 180;
            if (e.hp <= 0) {
              const boss = e.kind === 'boss';
              this.enemies.splice(j, 1);
              s.score += boss ? 1000 : 80;
              const c = boss ? 35 : 3;
              killCoins += c;
              this.profile?.credit(c);
              if (boss) {
                bossKilled = true;
                s.wave += 1;
                this.maxWave = Math.max(this.maxWave, s.wave);
                s.bossTimerMs = 20000;
                this.enemyBullets.length = 0;
              }
            }
          }
          this.best = s.best = Math.max(this.best, s.score);
          writeFunRecord(this.profile, 'shooter', { best: this.best, maxWave: this.maxWave });
          this.profile?.credit(8);
          this.emit({ type: bossKilled ? 'wave-clear' : 'explode', final: bossKilled, boss: true, coins: 8 + killCoins, x: 360, y: 540, callout: [bossKilled ? '★ 제논 구출 성공! ★' : '★ 노바 폭탄! ★', '#fde047'] });
        }
      } else if (it.y > 1300) {
        this.items.splice(i, 1);
      }
    }
  }
  hurtPlayer() {
    const s = this.state;
    if (s.invulnMs > 0 || s.over) return;
    s.invulnMs = 1200;
    if (s.shield > 0) {
      s.shield -= 1;
      this.emit({ type: 'shield-block', x: s.x, y: s.y });
      return;
    }
    s.hp -= 1;
    if (s.hp <= 0) {
      s.over = true;
      this.emit({ type: 'stumble', x: s.x, y: s.y });
    } else {
      this.emit({ type: 'bump', x: s.x, y: s.y });
    }
  }
  advance(ms) {
    const s = this.state;
    if (s.paused || !Number.isFinite(ms) || ms <= 0) return;
    const clamped = Math.min(ms, 50);
    if (s.over) { s.overMs = Math.min(5000, (s.overMs ?? 0) + clamped); return; }
    s.elapsedMs += clamped;
    s.substepMs += clamped;
    while (s.substepMs + 1e-8 >= CONFIG.engine.stepMs) {
      s.substepMs = Math.max(0, s.substepMs - CONFIG.engine.stepMs);
      this.tick(CONFIG.engine.stepMs / 1000);
      if (s.over) break;
    }
  }
  snapshot() { return { ...this.state, enemies: this.enemies.length, bullets: this.bullets.length }; }
  exportCheckpoint() {
    const s = this.state;
    return { wave: s.wave, hp: s.hp, shield: s.shield, power: s.power, score: s.score, x: Math.round(s.x), y: Math.round(s.y) };
  }
  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.wave) || cp.wave < 1 || cp.wave > 999 || !Number.isSafeInteger(cp.hp) || cp.hp < 1 || cp.hp > 5 || !Number.isSafeInteger(cp.score) || cp.score < 0) return false;
    this.reset();
    this.state.wave = cp.wave;
    this.state.hp = cp.hp;
    this.state.shield = Number.isSafeInteger(cp.shield) && cp.shield >= 0 && cp.shield <= 3 ? cp.shield : 0;
    this.state.power = Number.isSafeInteger(cp.power) && cp.power >= 1 && cp.power <= 3 ? cp.power : 1;
    this.state.score = cp.score;
    this.state.best = Math.max(this.best, cp.score);
    this.state.elapsedMs = 600;
    if (Number.isFinite(cp.x) && Number.isFinite(cp.y)) {
      this.state.x = this.state.targetX = clamp(cp.x, 64, 656);
      this.state.y = this.state.targetY = clamp(cp.y, 220, 1140);
    }
    return true;
  }
}

// ============================================================================
// 4. 스타 서바이벌 (StarSurvivor — 360° Vampire-Survivors Action Swarm!)
// ============================================================================
export class StarSurvivor {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.mobs = [];
    this.shots = [];
    this.gems = [];
    this.bolts = [];
    const rec = readFunRecords(profile).survivor;
    this.best = rec.best;
    this.maxLevel = rec.maxLevel;
    this.eliteKills = rec.eliteKills;
    this.reset();
  }
  reset() {
    this.mobs.length = 0;
    this.shots.length = 0;
    this.gems.length = 0;
    this.bolts.length = 0;
    this.events.length = 0;
    this.nextEliteAt = 10;
    this.state = {
      paused: true,
      over: false,
      overMs: 0,
      x: 360,
      y: 660,
      vx: 0,
      vz: 0,
      hp: 5,
      maxHp: 5,
      invulnMs: 0,
      level: 1,
      xp: 0,
      xpNeeded: 6,
      kills: 0,
      eliteKills: 0,
      score: 0,
      best: this.best,
      bladeAngle: 0,
      shotMs: 0,
      lightningMs: 1800,
      spawnMs: 400,
      magnetMs: 0,
      substepMs: 0,
      elapsedMs: 0,
    };
  }
  setPaused(p) { this.state.paused = Boolean(p); if (p) { this.state.vx = 0; this.state.vz = 0; } }
  restart() { this.reset(); this.state.paused = false; return true; }
  takeEvents() { return this.events.splice(0); }
  emit(e) { if (this.events.length < 64) this.events.push(e); }
  move(vx, vy) {
    if (this.state.paused || this.state.over) return;
    const len = Math.hypot(vx, vy);
    if (len > 0.01) {
      const k = Math.min(1, len);
      this.state.vx = (vx / len) * k;
      this.state.vz = (vy / len) * k;
    } else {
      this.state.vx = 0;
      this.state.vz = 0;
    }
  }
  release() { this.state.vx = 0; this.state.vz = 0; }
  spawnMob() {
    if (this.mobs.length >= 42) return;
    const s = this.state;
    let ang = this.random() * Math.PI * 2;
    let mx = clamp(s.x + Math.cos(ang) * 430, 36, 684);
    let my = clamp(s.y + Math.sin(ang) * 520, 140, 1210);
    if (Math.hypot(mx - s.x, my - s.y) < 240) {
      ang += Math.PI;
      mx = clamp(s.x + Math.cos(ang) * 430, 36, 684);
      my = clamp(s.y + Math.sin(ang) * 520, 140, 1210);
    }
    const age = ageRules(this.profile);
    const elite = s.kills >= (this.nextEliteAt ?? 16) && !this.mobs.some(m => m.elite);
    if (elite) this.nextEliteAt = s.kills + 18;
    const speeder = !elite && this.random() < 0.28;
    const baseHp = elite ? 95 + s.level * 28 : speeder ? 14 + s.level * 4 : 22 + s.level * 6;
    const hp = elite ? Math.round(baseHp * age.bossScale) : baseHp;
    this.mobs.push({
      x: mx,
      y: my,
      hp, maxHp: hp,
      r: elite ? 42 : speeder ? 22 : 27,
      speed: (elite ? 92 : speeder ? 168 : 118 + Math.min(60, s.level * 5)) * age.speedScale,
      elite, speeder, hitMs: 0, knockX: 0, knockY: 0,
    });
  }
  killMob(idx) {
    const m = this.mobs[idx], s = this.state;
    this.mobs.splice(idx, 1);
    s.kills += 1;
    if (m.elite) {
      s.eliteKills = (s.eliteKills ?? 0) + 1;
      this.eliteKills = Math.max(this.eliteKills, s.eliteKills);
    }
    const coins = m.elite ? 10 : 1;
    const pts = m.elite ? 250 : 25;
    s.score += pts;
    this.best = s.best = Math.max(this.best, s.score);
    writeFunRecord(this.profile, 'survivor', { best: this.best, maxLevel: this.maxLevel, eliteKills: this.eliteKills });
    this.profile?.credit(coins);
    if (this.gems.length < 48) {
      const kind = m.elite ? 'magnet' : this.random() < 0.06 ? 'heal' : 'xp';
      this.gems.push({ x: m.x, y: m.y, value: m.elite ? 4 : 1, kind });
    }
    this.emit({ type: m.elite ? 'explode' : 'hit', boss: m.elite, coins, x: m.x, y: m.y, callout: m.elite ? ['★ 수호골렘 정화! ★', '#fde047'] : false });
  }
  gainXp(amount) {
    const s = this.state;
    s.xp += amount;
    while (s.xp >= s.xpNeeded) {
      s.xp -= s.xpNeeded;
      s.level += 1;
      this.maxLevel = Math.max(this.maxLevel, s.level);
      writeFunRecord(this.profile, 'survivor', { best: this.best, maxLevel: this.maxLevel, eliteKills: this.eliteKills });
      s.xpNeeded = Math.min(28, 6 + s.level * 3);
      s.hp = Math.min(s.maxHp, s.hp + 1);
      this.profile?.credit(5);
      this.emit({ type: 'power-up', coins: 5, x: s.x, y: s.y - 50, callout: [`★ Lv.${s.level} 무기 진화!`, '#fde047'] });
    }
  }
  tick(dt) {
    const s = this.state, ms = dt * 1000;
    s.x = clamp(s.x + s.vx * 305 * dt, 58, 662);
    s.y = clamp(s.y + s.vz * 305 * dt, 168, 1175);
    s.invulnMs = Math.max(0, s.invulnMs - ms);
    s.magnetMs = Math.max(0, s.magnetMs - ms);
    s.bladeAngle += dt * (3.6 + Math.min(3, s.level * 0.35));

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= ms;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    // Spawn swarm
    s.spawnMs -= ms;
    if (s.spawnMs <= 0) {
      const batch = s.level >= 4 ? 3 : 2;
      for (let i = 0; i < batch; i++) this.spawnMob();
      s.spawnMs = Math.max(380, 920 - s.level * 55);
    }

    // Auto-target Star Blaster + Nova Ring at Lv.4+
    s.shotMs -= ms;
    if (s.shotMs <= 0 && this.mobs.length > 0) {
      let nearest = this.mobs[0], bestDist = Infinity;
      for (const m of this.mobs) {
        const d = Math.hypot(m.x - s.x, m.y - s.y);
        if (d < bestDist) { bestDist = d; nearest = m; }
      }
      const baseAng = Math.atan2(nearest.y - s.y, nearest.x - s.x);
      const count = s.level >= 5 ? 3 : s.level >= 2 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const ang = baseAng + (k - (count - 1) * 0.5) * 0.2;
        if (this.shots.length < 64) {
          this.shots.push({ x: s.x, y: s.y - 24, vx: Math.cos(ang) * 740, vy: Math.sin(ang) * 740, dmg: 16 + s.level * 4, life: 950 });
        }
      }
      if (s.level >= 4) {
        for (let r = 0; r < 6; r++) {
          const ang = s.bladeAngle + (r * Math.PI) / 3;
          if (this.shots.length < 64) {
            this.shots.push({ x: s.x, y: s.y - 24, vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520, dmg: 14 + s.level * 3, life: 520 });
          }
        }
      }
      s.shotMs = Math.max(220, 420 - s.level * 24);
      this.emit({ type: 'shot', powered: s.level >= 3, x: s.x, y: s.y });
    }

    // Lv.3+ Chain Lightning Strike!
    if (s.level >= 3) {
      s.lightningMs -= ms;
      if (s.lightningMs <= 0 && this.mobs.length > 0) {
        s.lightningMs = 1550;
        const targets = this.mobs.slice(0, Math.min(3, this.mobs.length));
        for (const t of targets) {
          this.bolts.push({ x1: s.x, y1: s.y - 30, x2: t.x, y2: t.y, life: 220 });
          t.hp -= 32 + s.level * 6;
          t.hitMs = 120;
        }
        for (let j = this.mobs.length - 1; j >= 0; j--) {
          if (this.mobs[j].hp <= 0) this.killMob(j);
        }
      }
    }

    // Projectiles update
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      sh.life -= ms;
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      let hit = sh.life <= 0;
      if (!hit) {
        for (let j = this.mobs.length - 1; j >= 0; j--) {
          const m = this.mobs[j];
          if (Math.hypot(sh.x - m.x, sh.y - m.y) <= m.r + 12) {
            hit = true;
            m.hp -= sh.dmg;
            m.hitMs = 100;
            m.knockX = (sh.vx / 740) * 140;
            m.knockY = (sh.vy / 740) * 140;
            if (m.hp <= 0) this.killMob(j);
            break;
          }
        }
      }
      if (hit) this.shots.splice(i, 1);
    }

    // Orbiting Star Sawblades collision!
    const bladeCount = Math.min(5, 2 + Math.floor(s.level / 2));
    const bladeRadius = 96 + (s.level >= 5 ? 18 : 0);
    for (let j = this.mobs.length - 1; j >= 0; j--) {
      const m = this.mobs[j];
      m.hitMs = Math.max(0, m.hitMs - ms);
      const dx = s.x - m.x, dy = s.y - m.y, dist = Math.hypot(dx, dy) || 1;
      m.x = clamp(m.x + ((dx / dist) * m.speed + m.knockX) * dt, 28, 692);
      m.y = clamp(m.y + ((dy / dist) * m.speed + m.knockY) * dt, 140, 1210);
      m.knockX *= 0.85; m.knockY *= 0.85;

      // Check orbiting blades
      if (m.hitMs <= 0) {
        for (let b = 0; b < bladeCount; b++) {
          const ang = s.bladeAngle + (b * Math.PI * 2) / bladeCount;
          const bx = s.x + Math.cos(ang) * bladeRadius, by = s.y - 20 + Math.sin(ang) * bladeRadius;
          if (Math.hypot(bx - m.x, by - m.y) <= m.r + 20) {
            m.hp -= 18 + s.level * 4;
            m.hitMs = 160;
            m.knockX = -(dx / dist) * 210;
            m.knockY = -(dy / dist) * 210;
            if (m.hp <= 0) { this.killMob(j); break; }
          }
        }
      }
      if (this.mobs[j] && dist < m.r + 22 && s.invulnMs <= 0) {
        s.invulnMs = 950;
        s.hp -= 1;
        if (s.hp <= 0) {
          s.over = true;
          this.emit({ type: 'stumble', x: s.x, y: s.y });
          return;
        }
        this.emit({ type: 'bump', x: s.x, y: s.y });
      }
    }

    // Magnetic XP Gems & Pickups
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = s.x - g.x, dy = (s.y - 20) - g.y, dist = Math.hypot(dx, dy) || 1;
      if (s.magnetMs > 0 || dist < 145) {
        const pull = s.magnetMs > 0 ? 780 : 480;
        g.x += (dx / dist) * pull * dt;
        g.y += (dy / dist) * pull * dt;
      }
      if (dist < 34) {
        this.gems.splice(i, 1);
        if (g.kind === 'magnet') {
          s.magnetMs = 4500;
          this.profile?.credit(3);
          this.emit({ type: 'power-up', coins: 3, x: s.x, y: s.y, callout: ['★ 스타 자석 발동!', '#fde047'] });
        } else if (g.kind === 'heal') {
          s.hp = Math.min(s.maxHp, s.hp + 2);
          this.emit({ type: 'shield-block', x: s.x, y: s.y, callout: ['★ 체력 회복!', '#7effe8'] });
        } else {
          this.gainXp(g.value);
          this.emit({ type: 'pickup', x: s.x, y: s.y, callout: false });
        }
      }
    }
  }
  advance(ms) {
    const s = this.state;
    if (s.paused || !Number.isFinite(ms) || ms <= 0) return;
    const clamped = Math.min(ms, 50);
    if (s.over) { s.overMs = Math.min(5000, (s.overMs ?? 0) + clamped); return; }
    s.elapsedMs += clamped;
    s.substepMs += clamped;
    while (s.substepMs + 1e-8 >= CONFIG.engine.stepMs) {
      s.substepMs = Math.max(0, s.substepMs - CONFIG.engine.stepMs);
      this.tick(CONFIG.engine.stepMs / 1000);
      if (s.over) break;
    }
  }
  snapshot() { return { ...this.state, mobs: this.mobs.length, gems: this.gems.length }; }
  exportCheckpoint() {
    const s = this.state;
    return { level: s.level, xp: s.xp, xpNeeded: s.xpNeeded, hp: s.hp, kills: s.kills, eliteKills: s.eliteKills, score: s.score, x: Math.round(s.x), y: Math.round(s.y) };
  }
  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.level) || cp.level < 1 || cp.level > 999 || !Number.isSafeInteger(cp.hp) || cp.hp < 1 || cp.hp > 5 || !Number.isSafeInteger(cp.score) || cp.score < 0) return false;
    this.reset();
    this.state.level = cp.level;
    this.state.xp = Number.isSafeInteger(cp.xp) && cp.xp >= 0 ? cp.xp : 0;
    this.state.xpNeeded = Number.isSafeInteger(cp.xpNeeded) && cp.xpNeeded >= 4 ? cp.xpNeeded : Math.min(28, 6 + cp.level * 3);
    this.state.hp = cp.hp;
    this.state.kills = Number.isSafeInteger(cp.kills) && cp.kills >= 0 ? cp.kills : 0;
    this.state.eliteKills = Number.isSafeInteger(cp.eliteKills) && cp.eliteKills >= 0 ? cp.eliteKills : 0;
    this.nextEliteAt = this.state.kills + 10;
    this.state.score = cp.score;
    this.state.best = Math.max(this.best, cp.score);
    this.state.elapsedMs = 600;
    if (Number.isFinite(cp.x) && Number.isFinite(cp.y)) {
      this.state.x = clamp(cp.x, 58, 662);
      this.state.y = clamp(cp.y, 168, 1175);
    }
    return true;
  }
}
