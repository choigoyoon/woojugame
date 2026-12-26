import { CONFIG, ageRules } from './config.js';
import { getActiveMod } from './game-mods.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const FUN_SAVE_KEY = 'uju.arcade.fun.v1';
const GUIDE_MODES = Object.freeze(['starcode', 'prism', 'orbit', 'starrun', 'merge', 'breaker', 'shooter', 'survivor', 'battle', 'stairs', 'runner', 'plaza']);

export function readFunRecords(profile) {
  const emptyGuides = Object.fromEntries(GUIDE_MODES.map(m => [m, false]));
  const empty = {
    starcode: { bestStars: 0, clearedStages: 0, modsCreated: 0 },
    prism: { bestStars: 0, clearedStages: 0, customVerified: 0 },
    orbit: { bestStars: 0, clearedStages: 0, customVerified: 0 },
    starrun: { best: 0, maxConstellations: 0 },
    merge: { best: 0, maxMerges: 0, maxTier: 0 },
    breaker: { best: 0, maxWave: 1 },
    shooter: { best: 0, maxWave: 1 },
    survivor: { best: 0, maxLevel: 1, eliteKills: 0 },
    stairs: { bestStep: 0 },
    cog: { inhibitWins: 0, inhibitTotal: 0, patternWins: 0, patternTotal: 0, memoryWins: 0, memoryTotal: 0, planWins: 0, planTotal: 0 },
    literacy: { wins: 0, total: 0 },
    guides: emptyGuides,
  };
  if (!profile?.storage || profile.writeProtected) return empty;
  try {
    const raw = profile.storage.getItem(FUN_SAVE_KEY) ?? profile.storage.getItem(FUN_SAVE_KEY + '.backup');
    if (!raw || raw.length > 4096) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const safe = (v, fb = 0) => (Number.isSafeInteger(v) && v >= 0 && v <= 1e9 ? v : fb);
    const cog = {
      inhibitWins: safe(parsed.cog?.inhibitWins),
      inhibitTotal: safe(parsed.cog?.inhibitTotal),
      patternWins: safe(parsed.cog?.patternWins),
      patternTotal: safe(parsed.cog?.patternTotal),
      memoryWins: safe(parsed.cog?.memoryWins),
      memoryTotal: safe(parsed.cog?.memoryTotal),
      planWins: safe(parsed.cog?.planWins),
      planTotal: safe(parsed.cog?.planTotal),
    };
    cog.inhibitWins = Math.min(cog.inhibitWins, cog.inhibitTotal);
    cog.patternWins = Math.min(cog.patternWins, cog.patternTotal);
    cog.memoryWins = Math.min(cog.memoryWins, cog.memoryTotal);
    cog.planWins = Math.min(cog.planWins, cog.planTotal);
    const literacy = {
      wins: safe(parsed.literacy?.wins),
      total: safe(parsed.literacy?.total),
    };
    literacy.wins = Math.min(literacy.wins, literacy.total);
    const guides = Object.fromEntries(GUIDE_MODES.map(m => [m, parsed.guides?.[m] === true]));
    return {
      starcode: { bestStars: safe(parsed.starcode?.bestStars), clearedStages: safe(parsed.starcode?.clearedStages), modsCreated: safe(parsed.starcode?.modsCreated) },
      prism: { bestStars: safe(parsed.prism?.bestStars), clearedStages: safe(parsed.prism?.clearedStages), customVerified: safe(parsed.prism?.customVerified) },
      orbit: { bestStars: safe(parsed.orbit?.bestStars), clearedStages: safe(parsed.orbit?.clearedStages), customVerified: safe(parsed.orbit?.customVerified) },
      starrun: { best: safe(parsed.starrun?.best), maxConstellations: safe(parsed.starrun?.maxConstellations) },
      merge: { best: safe(parsed.merge?.best), maxMerges: safe(parsed.merge?.maxMerges), maxTier: safe(parsed.merge?.maxTier) },
      breaker: { best: safe(parsed.breaker?.best), maxWave: Math.max(1, safe(parsed.breaker?.maxWave, 1)) },
      shooter: { best: safe(parsed.shooter?.best), maxWave: Math.max(1, safe(parsed.shooter?.maxWave, 1)) },
      survivor: { best: safe(parsed.survivor?.best), maxLevel: Math.max(1, safe(parsed.survivor?.maxLevel, 1)), eliteKills: safe(parsed.survivor?.eliteKills) },
      stairs: { bestStep: safe(parsed.stairs?.bestStep) },
      cog,
      literacy,
      guides,
    };
  } catch {
    return empty;
  }
}

export function recordLiteracyStat(profile, won) {
  if (!profile?.storage || profile.writeProtected) return false;
  try {
    const cur = readFunRecords(profile);
    cur.literacy.total = Math.min(1e9, (cur.literacy.total ?? 0) + 1);
    if (won) cur.literacy.wins = Math.min(cur.literacy.total, (cur.literacy.wins ?? 0) + 1);
    const raw = JSON.stringify(cur);
    profile.storage.setItem(FUN_SAVE_KEY, raw);
    try { profile.storage.setItem(FUN_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
  }
}

export function markGuideSeen(profile, mode) {
  if (!profile?.storage || profile.writeProtected || !GUIDE_MODES.includes(mode)) return false;
  try {
    const cur = readFunRecords(profile);
    if (cur.guides[mode]) return true;
    cur.guides[mode] = true;
    const raw = JSON.stringify(cur);
    profile.storage.setItem(FUN_SAVE_KEY, raw);
    try { profile.storage.setItem(FUN_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
  }
}

export function recordCogStat(profile, domain, won) {
  if (!profile?.storage || profile.writeProtected) return false;
  const valid = ['inhibit', 'pattern', 'memory', 'plan'];
  if (!valid.includes(domain)) return false;
  try {
    const cur = readFunRecords(profile);
    cur.cog[domain + 'Total'] = Math.min(1e9, (cur.cog[domain + 'Total'] ?? 0) + 1);
    if (won) cur.cog[domain + 'Wins'] = Math.min(cur.cog[domain + 'Total'], (cur.cog[domain + 'Wins'] ?? 0) + 1);
    const raw = JSON.stringify(cur);
    profile.storage.setItem(FUN_SAVE_KEY, raw);
    try { profile.storage.setItem(FUN_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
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
    this.sparks = [];
    const rec = readFunRecords(profile).merge;
    this.best = rec.best;
    this.maxMerges = rec.maxMerges;
    this.maxTier = rec.maxTier;
    this.reset();
  }
  reset() {
    this.orbs.length = 0;
    this.pops.length = 0;
    this.sparks.length = 0;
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
      targetTier: 2,
      resonances: 0,
      substepMs: 0,
      elapsedMs: 0,
    };
    this.nextId = 1;
    const mod = getActiveMod(this.profile, 'merge');
    if (mod) {
      if (mod.rules[0] === 1) {
        this.state.currentTier = 2;
        this.state.nextTier = 3;
      } else if (mod.rules[0] === 2) {
        this.state.nextTier = this.state.currentTier;
      }
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const val = mod.grid[r * 5 + c] ?? 0;
          if (val > 0) {
            const tier = clamp(val - 1, 0, 3);
            const info = PLANET_TIERS[tier];
            this.orbs.push({
              id: this.nextId++,
              tier,
              x: 138 + c * 110,
              y: 800 + r * 98,
              vx: 0,
              vy: 0,
              r: info.r,
              ageMs: 500,
              angle: 0,
              squash: 0,
              squashVel: 0,
              merged: false,
            });
          }
        }
      }
    }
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
      squash: -0.18,
      squashVel: 0,
      merged: false,
    });
    const mergeMod = getActiveMod(this.profile, 'merge');
    this.state.currentTier = this.state.nextTier;
    if (mergeMod?.rules?.[0] === 1) {
      this.state.nextTier = 1 + Math.floor(this.random() * 3);
    } else if (mergeMod?.rules?.[0] === 2 && (this.nextId % 2 === 0)) {
      this.state.nextTier = tier;
    } else {
      this.state.nextTier = Math.floor(this.random() * 4);
    }
    this.state.cooldownMs = 195;
    this.emit({ type: 'jump', noteIndex: tier, x: this.state.aimX, y: 248, callout: false });
    return true;
  }
  stepPhysics(dt) {
    const s = this.state;
    const mergeMod = getActiveMod(this.profile, 'merge');
    const physRule = mergeMod?.rules?.[2] ?? 0;
    const left = 64, right = 656, bottom = 1096;
    const gravity = physRule === 1 ? 920 : physRule === 2 ? 2360 : 1680;
    const bounceK = physRule === 1 ? 0.56 : 0.24;
    for (const o of this.orbs) {
      o.ageMs += dt * 1000;
      o.vy += gravity * dt;
      o.vx *= 0.995;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.angle += (o.vx / Math.max(24, o.r)) * dt;
      o.squash = o.squash ?? 0;
      o.squashVel = ((o.squashVel ?? 0) - o.squash * 220 * dt) * Math.exp(-12 * dt);
      o.squash = clamp(o.squash + o.squashVel * dt, -0.28, 0.34);
      if (o.x - o.r < left) { o.x = left + o.r; if (o.vx < -90) o.squash = -0.14; o.vx = Math.abs(o.vx) * 0.35; }
      if (o.x + o.r > right) { o.x = right - o.r; if (o.vx > 90) o.squash = -0.14; o.vx = -Math.abs(o.vx) * 0.35; }
      if (o.y + o.r > bottom) {
        o.y = bottom - o.r;
        if (o.vy > 140) o.squash = Math.min(0.26, o.vy / 2600);
        if (o.vy > 0) o.vy = -o.vy * bounceK;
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
          squash: 0.32,
          squashVel: -1.4,
        });
      }
      for (let k = 0; k < 12 && this.sparks.length < 72; k++) {
        const ang = (Math.PI * 2 * k) / 12 + (this.random() - 0.5) * 0.3;
        const spd = 160 + this.random() * 220;
        this.sparks.push({ x: mx, y: my, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 60, r: 5 + (k % 3) * 3, color: k % 2 ? '#fde047' : info.rim, life: 440 });
      }
      // Gentle radial pop impulse to nudge nearby orbs into chain reactions!
      const popScale = mergeMod?.rules?.[1] === 1 ? 2.15 : 1;
      for (const other of this.orbs) {
        const dx = other.x - mx, dy = other.y - my, d = Math.hypot(dx, dy) || 1;
        if (d < info.r * 2.6 && d > 1) {
          const push = (1 - d / (info.r * 2.6)) * 165 * popScale;
          other.vx += (dx / d) * push;
          other.vy += (dy / d) * push - 35 * popScale;
        }
      }
      if (mergeMod?.rules?.[1] === 2 && (s.merges + 1) % 3 === 0) {
        const clIdx = this.orbs.findIndex(o => o.tier <= 1 && o.ageMs > 180);
        if (clIdx >= 0) this.orbs.splice(clIdx, 1);
      }
      s.combo = s.comboMs > 0 ? s.combo + 1 : 1;
      s.comboMs = 1900;
      s.merges += 1;
      this.maxMerges = Math.max(this.maxMerges, s.merges);
      s.maxTier = Math.max(s.maxTier, nextTier);
      this.maxTier = Math.max(this.maxTier, s.maxTier);
      const hitTarget = !supernova && nextTier === s.targetTier;
      if (hitTarget) {
        s.resonances = (s.resonances ?? 0) + 1;
        recordCogStat(this.profile, 'plan', true);
        // Vaporize one small clutter orb (tier <= 1) as tactical planning reward!
        const clutterIdx = this.orbs.findIndex(o => o.tier <= 1 && o.ageMs > 200);
        if (clutterIdx >= 0) {
          const cl = this.orbs[clutterIdx];
          this.orbs.splice(clutterIdx, 1);
          for (let k = 0; k < 6 && this.sparks.length < 72; k++) {
            const ang = (Math.PI * 2 * k) / 6;
            this.sparks.push({ x: cl.x, y: cl.y, vx: Math.cos(ang) * 180, vy: Math.sin(ang) * 180, r: 6, color: '#2dd4bf', life: 360 });
          }
        }
        const cap = Math.min(5, Math.max(3, s.maxTier + 1));
        s.targetTier = 2 + ((s.targetTier - 1) % (cap - 1));
      }
      const pts = (supernova ? 1500 : info.score) * s.combo + (hitTarget ? 120 : 0);
      const coins = (supernova ? 50 : info.coins) + (s.combo >= 3 ? 2 : 0) + (hitTarget ? 4 : 0);
      s.score += pts;
      this.best = s.best = Math.max(this.best, s.score);
      writeFunRecord(this.profile, 'merge', { best: this.best, maxMerges: this.maxMerges, maxTier: this.maxTier });
      this.profile?.credit(coins);
      if (this.pops.length < 16) this.pops.push({ x: mx, y: my, r: info.r, color: hitTarget ? '#2dd4bf' : info.color, text: hitTarget ? `★ 공명! +${pts}` : s.combo > 1 ? `연쇄 ×${s.combo}! +${pts}` : `+${pts}`, life: 520 });
      if (supernova) {
        this.emit({ type: 'wave-clear', final: true, coins, x: mx, y: my, combo: s.combo, mergeChain: true, callout: ['★ 초신성 대폭발! ★', '#fde047'] });
      } else if (hitTarget) {
        this.emit({ type: 'power-up', tier: nextTier, boss: false, coins, x: mx, y: my, combo: s.combo, callout: ['★ 공명 타깃 달성! 잔해 정화!', '#2dd4bf'] });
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
      targetTier: s.targetTier,
      resonances: s.resonances,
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
    this.state.targetTier = Number.isSafeInteger(cp.targetTier) && cp.targetTier >= 2 && cp.targetTier <= 6 ? cp.targetTier : 2;
    this.state.resonances = Number.isSafeInteger(cp.resonances) && cp.resonances >= 0 ? cp.resonances : 0;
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
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= clamped;
      sp.x += sp.vx * (clamped / 1000);
      sp.y += sp.vy * (clamped / 1000);
      sp.vy += 420 * (clamped / 1000);
      if (sp.life <= 0) this.sparks.splice(i, 1);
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
export const COG_RUNES = Object.freeze([
  { id: 'star', label: '별', sprite: 'star_coin' },
  { id: 'gem', label: '수정', sprite: 'xp_gem' },
  { id: 'orb', label: '태양', sprite: 'planet_6' },
]);
const BRICK_COLORS = ['#ff2a6d', '#ff9f1c', '#ffbe0b', '#06d6a0', '#00bbf9', '#9b5de5'];

export class NeonBreaker {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.balls = [];
    this.bricks = [];
    this.drops = [];
    this.shards = [];
    const rec = readFunRecords(profile).breaker;
    this.best = rec.best;
    this.maxWave = rec.maxWave;
    this.reset();
  }
  reset() {
    this.balls.length = 0;
    this.bricks.length = 0;
    this.drops.length = 0;
    this.shards.length = 0;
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
      paddleBounceMs: 0,
      combo: 0,
      patternSeq: ['star', 'gem', 'star'],
      patternAnswer: 'gem',
      patternState: 'ready',
      substepMs: 0,
      elapsedMs: 0,
    };
    this.buildWave(1);
    this.spawnBall(360, 1045, 245, -660);
    const brkMod = getActiveMod(this.profile, 'breaker');
    if (brkMod?.rules?.[0] === 1) {
      this.spawnBall(360, 1045, -260, -640);
      this.spawnBall(360, 1045, 0, -680);
    } else if (brkMod?.rules?.[0] === 2) {
      this.state.wideMs = 60000;
    }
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
  buildWave(wave = this.state.wave) {
    this.bricks.length = 0;
    const ids = COG_RUNES.map(r => r.id);
    const shift = (wave - 1) % 3;
    const r0 = ids[shift], r1 = ids[(shift + 1) % 3], r2 = ids[(shift + 2) % 3];
    const ruleKind = (wave - 1) % 3;
    if (ruleKind === 0) {
      this.state.patternSeq = [r0, r1, r0];
      this.state.patternAnswer = r1;
    } else if (ruleKind === 1) {
      this.state.patternSeq = [r0, r1, r2];
      this.state.patternAnswer = r0;
    } else {
      this.state.patternSeq = [r0, r0, r1];
      this.state.patternAnswer = r1;
    }
    this.state.patternState = 'ready';
    const brkMod = getActiveMod(this.profile, 'breaker');
    if (brkMod && brkMod.grid.some(v => v > 0)) {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 7; c++) {
          const val = brkMod.grid[r * 7 + c] ?? 0;
          if (val <= 0) continue;
          const x = 52 + c * 89 + 42, y = 212 + r * 52;
          const kind = val === 4 ? 'core' : val === 3 ? 'bomb' : 'normal';
          const hp = val === 4 ? 3 + wave : val === 2 ? 3 : 1;
          const color = val === 4 ? '#ffbe0b' : val === 3 ? '#ff2a6d' : val === 2 ? '#6366f1' : BRICK_COLORS[(r + c + wave) % BRICK_COLORS.length];
          this.bricks.push({ x, y, w: 82, h: 44, hp, maxHp: hp, vx: 0, kind, rune: null, color, hitMs: 0 });
        }
      }
      if (this.bricks.length > 0) return;
    }
    const archetype = (wave - 1) % 4;
    const rows = Math.min(7, 5 + Math.floor((wave - 1) / 2)), cols = 7;
    const runeRow = Math.max(3, rows - 2);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (archetype === 1 && ((r === 0 && (c === 0 || c === 6)) || (r === 3 && c === 3))) continue;
        if (archetype === 2 && r === rows - 1 && (c === 0 || c === 6)) continue;
        const x = 52 + c * 89 + 42, y = 212 + r * 52;
        const bomb =
          archetype === 2 ? ((r === 1 && (c === 1 || c === 5)) || (r === 2 && c === 3)) :
          ((r === 2 && (c === 1 || c === 5)) || (wave > 1 && r === 4 && c === 3));
        const bossCore = (r === 0 && c === 3) || (archetype === 3 && r === 1 && (c === 2 || c === 4));
        const patrol = (archetype === 1 && r === rows - 1) || (archetype === 3 && r === rows - 1 && c % 2 === 1);
        const runeSlot = !bomb && !bossCore && r === runeRow && (c === 1 || c === 3 || c === 5) ? (c === 1 ? 0 : c === 3 ? 1 : 2) : -1;
        const rune = runeSlot >= 0 ? ids[(runeSlot + wave) % 3] : null;
        const hp = bossCore ? 3 + wave : bomb ? 1 : rune ? 1 : patrol ? 2 + Math.floor(wave / 2) : r < 2 ? 2 : 1;
        this.bricks.push({
          x, y, w: 82, h: 44, hp, maxHp: hp,
          vx: patrol ? (r % 2 === 0 ? 136 : -136) : 0,
          kind: bossCore ? 'core' : bomb ? 'bomb' : rune ? 'rune' : 'normal',
          rune,
          color: bossCore ? '#ffbe0b' : bomb ? '#ff2a6d' : rune ? '#6366f1' : patrol ? '#38bdf8' : BRICK_COLORS[(r + c * (archetype === 3 ? 1 : 0) + wave) % BRICK_COLORS.length],
          hitMs: 0,
        });
      }
    }
  }
  spawnBall(x, y, vx, vy) {
    if (this.balls.length >= 18) return;
    const brkMod = getActiveMod(this.profile, 'breaker');
    const spdRule = brkMod?.rules?.[2] ?? 0;
    const scale = ageRules(this.profile).speedScale * (spdRule === 1 ? 0.82 : spdRule === 2 ? 1.24 : 1);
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
    for (let k = 0; k < 6 && this.shards.length < 64; k++) {
      const ang = (Math.PI * 2 * k) / 6 + (this.random() - 0.5) * 0.4;
      const spd = 130 + this.random() * 190;
      this.shards.push({ x: brick.x, y: brick.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 90, size: 9 + (k % 3) * 4, angle: ang, spin: (k % 2 ? 1 : -1) * 9, color: brick.color, life: 480 });
    }
    let patternBonus = false;
    if (brick.rune && s.patternState === 'ready') {
      const matched = brick.rune === s.patternAnswer;
      recordCogStat(this.profile, 'pattern', matched);
      if (matched) {
        s.patternState = 'solved';
        patternBonus = true;
        s.fireMs = Math.max(s.fireMs, 4500);
        this.spawnBall(brick.x, brick.y + 12, -260, 560);
        this.spawnBall(brick.x, brick.y + 12, 260, 560);
      } else {
        s.patternState = 'missed';
      }
    }
    const pts = (brick.kind === 'core' ? 120 : brick.kind === 'bomb' ? 50 : patternBonus ? 180 : 20) + Math.min(50, s.combo * 5);
    const coins = brick.kind === 'core' ? 8 : brick.kind === 'bomb' ? 3 : patternBonus ? 5 : 1;
    s.score += pts;
    this.best = s.best = Math.max(this.best, s.score);
    writeFunRecord(this.profile, 'breaker', { best: this.best, maxWave: this.maxWave });
    this.profile?.credit(coins);
    const callout = patternBonus ? ['★ 패턴 공명! 프리즘 멀티볼!', '#2dd4bf'] : brick.kind === 'core' ? ['★ 수정 코어 파쇄! ★', '#fde047'] : false;
    this.emit({ type: patternBonus ? 'power-up' : brick.kind === 'normal' || brick.kind === 'rune' ? 'brick-break' : 'explode', boss: brick.kind === 'core', combo: s.combo, coins, x: brick.x, y: brick.y, callout });
    const brkMod = getActiveMod(this.profile, 'breaker');
    if (brkMod?.rules?.[1] === 1 && s.combo % 3 === 0) {
      s.fireMs = Math.max(s.fireMs, 3200);
    }
    const dropChance = brkMod?.rules?.[1] === 2 ? 0.65 : 0.26;
    // Drop power-up capsule (~26% chance or guaranteed from core)
    if (this.drops.length < 6 && (brick.kind === 'core' || this.random() < dropChance)) {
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
    s.paddleBounceMs = Math.max(0, (s.paddleBounceMs ?? 0) - dt * 1000);
    if (s.axis) s.targetX = clamp(s.targetX + s.axis * 840 * dt, 42 + hw, 678 - hw);
    s.paddleX += (s.targetX - s.paddleX) * Math.min(1, dt * 36);
    s.paddleX = clamp(s.paddleX, 42 + hw, 678 - hw);
    for (const b of this.bricks) {
      if (b.hitMs > 0) b.hitMs = Math.max(0, b.hitMs - dt * 1000);
      if (b.hp > 0 && b.vx) {
        b.x += b.vx * dt;
        if (b.x - b.w * 0.5 < 46) { b.x = 46 + b.w * 0.5; b.vx = Math.abs(b.vx); }
        if (b.x + b.w * 0.5 > 674) { b.x = 674 - b.w * 0.5; b.vx = -Math.abs(b.vx); }
      }
    }
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life -= dt * 1000;
      sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.vy += 520 * dt; sh.angle += sh.spin * dt;
      if (sh.life <= 0) this.shards.splice(i, 1);
    }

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
        const speed = Math.min(920, Math.hypot(ball.vx, ball.vy) * 1.028);
        const minAng = 0.26;
        let angle = hitOffset * 1.08;
        if (Math.abs(angle) < minAng) angle = (Math.abs(hitOffset) > 0.03 ? Math.sign(hitOffset) : (ball.vx >= 0 ? 1 : -1)) * minAng;
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = 1076 - ball.r;
        s.paddleBounceMs = 180;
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
      this.spawnBall(s.paddleX, 1045, 260, -690);
      this.emit({ type: 'wave-clear', final: true, coins: 20, x: 360, y: 520, callout: ['★ 운석 방벽 돌파! ★', '#fde047'] });
      return;
    }

    if (this.balls.length === 0) {
      s.lives -= 1;
      if (s.lives <= 0) {
        s.over = true;
        this.emit({ type: 'stumble', x: s.paddleX, y: 1090 });
      } else {
        this.spawnBall(s.paddleX, 1045, 245 * (this.random() < 0.5 ? 1 : -1), -660);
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
    return { wave: s.wave, lives: s.lives, score: s.score, paddleX: Math.round(s.paddleX), patternState: s.patternState, bricksHp: this.bricks.map(b => b.hp) };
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
    if (['ready', 'solved', 'missed'].includes(cp.patternState)) {
      this.state.patternState = cp.patternState;
    } else if (this.bricks.some(b => b.kind === 'rune' && b.rune === this.state.patternAnswer && b.hp === 0)) {
      this.state.patternState = 'solved';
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
    this.gates = [];
    this.explosions = [];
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
    this.gates.length = 0;
    this.explosions.length = 0;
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
      muzzleMs: 0,
      shotMs: 0,
      spawnMs: 280,
      gateMs: 4200,
      gateSerial: 0,
      bossTimerMs: 9600,
      wave: 1,
      score: 0,
      best: this.best,
      substepMs: 0,
      elapsedMs: 0,
    };
    const shMod = getActiveMod(this.profile, 'shooter');
    if (shMod) {
      if (shMod.rules[0] === 1) this.state.power = 3;
      if (shMod.rules[2] === 1) this.state.shield = 3;
      this.spawnCustomFormation(shMod);
    }
  }
  spawnCustomFormation(shMod) {
    if (!shMod || !shMod.grid.some(v => v > 0)) return;
    const spdScale = ageRules(this.profile).speedScale;
    let spawnedBoss = false;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        const val = shMod.grid[r * 6 + c] ?? 0;
        if (val <= 0) continue;
        const ex = 92 + c * 106, ey = -40 - r * 78;
        if (val === 4 && !spawnedBoss) {
          spawnedBoss = true;
          this.spawnBoss();
        } else if (val === 3) {
          this.enemies.push({ kind: 'cruiser', x: ex, y: ey, vx: 110 * (c % 2 ? 1 : -1), vy: 155 * spdScale, hp: 90, maxHp: 90, r: 48, shootMs: 760, hitMs: 0, phase: 0 });
        } else if (val === 2) {
          this.enemies.push({ kind: 'meteor', x: ex, y: ey, vx: 0, vy: 265 * spdScale, hp: 40, maxHp: 40, r: 38, shootMs: 99999, hitMs: 0, phase: 0 });
        } else if (val === 1) {
          this.enemies.push({ kind: 'fighter', x: ex, y: ey, vx: 0, vy: 240 * spdScale, hp: 24, maxHp: 24, r: 32, shootMs: 920, hitMs: 0, phase: c });
        }
      }
    }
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
        vx: Math.sin(ang) * 1080,
        vy: -Math.cos(ang) * 1080,
        dmg: p >= 3 ? 14 : 11,
        homing: false,
      });
    }
    const shMod = getActiveMod(this.profile, 'shooter');
    if ((p >= 3 || shMod?.rules?.[0] === 2) && this.bullets.length < 88) {
      for (const side of [-1, 1]) {
        this.bullets.push({ x: s.x + side * 34, y: s.y - 18, vx: side * 260, vy: -720, dmg: 18, homing: true });
      }
    }
    this.state.muzzleMs = 70;
    this.emit({ type: 'shot', powered: p >= 3, x: s.x, y: s.y - 40 });
  }
  addExplosion(x, y, boss = false, pts = 0) {
    if (this.explosions.length >= 24) this.explosions.shift();
    this.explosions.push({ x, y, boss, pts, life: boss ? 620 : 380, maxLife: boss ? 620 : 380 });
  }
  spawnWarpGate() {
    if (this.gates.length >= 2) return;
    const s = this.state, age = ageRules(this.profile);
    const i0 = Math.floor(this.random() * 3);
    const i1 = (i0 + 1 + Math.floor(this.random() * 2)) % 3;
    const leftRune = COG_RUNES[i0].id, rightRune = COG_RUNES[i1].id;
    const correctSide = this.random() < 0.5 ? 0 : 1;
    const nogo = age.id !== '7-8' && s.gateSerial % 2 === 1;
    const targetRune = correctSide === 0 ? leftRune : rightRune;
    const decoyRune = correctSide === 0 ? rightRune : leftRune;
    const cueRune = nogo ? decoyRune : targetRune;
    const cueLabel = COG_RUNES.find(r => r.id === cueRune)?.label ?? '별';
    s.gateSerial = (s.gateSerial ?? 0) + 1;
    this.gates.push({
      y: -56,
      vy: 235 * age.speedScale,
      leftRune,
      rightRune,
      correctSide,
      nogo,
      cueRune,
      prompt: nogo ? `! [${cueLabel}] 함정 피해 반대 링 돌파!` : `★ [${cueLabel}] 신호 링 돌파!`,
      resolved: false,
    });
  }
  spawnSquadron() {
    const s = this.state, roll = this.random(), spdScale = ageRules(this.profile).speedScale;
    if (roll < 0.45) {
      const baseX = 140 + this.random() * 440;
      for (let i = -1; i <= 1; i++) {
        this.enemies.push({
          kind: 'fighter', x: clamp(baseX + i * 95, 75, 645), y: -40 - Math.abs(i) * 45,
          vx: 0, vy: (255 + s.wave * 18) * spdScale, hp: 22 + s.wave * 6, maxHp: 22 + s.wave * 6,
          r: 32, shootMs: 820 + Math.abs(i) * 240, hitMs: 0, phase: this.random() * 6.28,
        });
      }
    } else if (roll < 0.78) {
      for (let i = 0; i < 2; i++) {
        this.enemies.push({
          kind: 'meteor', x: 120 + this.random() * 480, y: -50 - i * 70,
          vx: (this.random() - 0.5) * 115, vy: (295 + s.wave * 16) * spdScale, hp: 36 + s.wave * 8, maxHp: 36 + s.wave * 8,
          r: 38, shootMs: 99999, hitMs: 0, phase: this.random() * 6.28,
        });
      }
    } else {
      this.enemies.push({
        kind: 'cruiser', x: 140 + this.random() * 440, y: -60,
        vx: 125 * (this.random() < 0.5 ? 1 : -1), vy: 165 * spdScale, hp: 85 + s.wave * 18, maxHp: 85 + s.wave * 18,
        r: 48, shootMs: 680, hitMs: 0, phase: 0,
      });
    }
  }
  spawnBoss() {
    const age = ageRules(this.profile);
    const hp = Math.round((480 + this.state.wave * 160) * age.bossScale);
    this.enemies.push({
      kind: 'boss', x: 360, y: -90, vx: 115 * age.speedScale, vy: 90, hp, maxHp: hp,
      r: 96, shootMs: 850, hitMs: 0, phase: 0, cycle: 0, laserWarnMs: 0, laserFireMs: 0,
    });
    this.emit({ type: 'boss', x: 360, y: 220 });
  }
  tick(dt) {
    const s = this.state, ms = dt * 1000;
    s.muzzleMs = Math.max(0, (s.muzzleMs ?? 0) - ms);
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= ms;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    if (s.axisX || s.axisY) {
      s.targetX = clamp(s.targetX + s.axisX * 740 * dt, 64, 656);
      s.targetY = clamp(s.targetY + s.axisY * 740 * dt, 220, 1140);
    }
    s.x += (s.targetX - s.x) * Math.min(1, dt * 32);
    s.y += (s.targetY - s.y) * Math.min(1, dt * 32);
    s.invulnMs = Math.max(0, s.invulnMs - ms);
    s.shotMs -= ms;
    if (s.shotMs <= 0) {
      this.fire();
      const fastRate = getActiveMod(this.profile, 'shooter')?.rules?.[2] === 2 ? 0.72 : 1;
      s.shotMs = Math.round((s.power >= 3 ? 106 : 126) * fastRate);
    }

    const hasBoss = this.enemies.some(e => e.kind === 'boss');
    const bossFiringLaser = this.enemies.some(e => e.kind === 'boss' && ((e.laserWarnMs ?? 0) > 0 || (e.laserFireMs ?? 0) > 0));
    if (!bossFiringLaser) {
      s.gateMs = (s.gateMs ?? 4200) - ms;
      if (s.gateMs <= 0) {
        this.spawnWarpGate();
        s.gateMs = 5600;
      }
    }
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const gt = this.gates[i];
      gt.y += gt.vy * dt;
      if (!gt.resolved && Math.abs(gt.y - s.y) < 38) {
        const hitLeft = Math.abs(s.x - 195) < 92;
        const hitRight = Math.abs(s.x - 525) < 92;
        if (hitLeft || hitRight) {
          gt.resolved = true;
          const chosenSide = hitLeft ? 0 : 1;
          const won = chosenSide === gt.correctSide;
          recordCogStat(this.profile, 'inhibit', won);
          if (won) {
            s.power = Math.min(3, s.power + 1);
            s.score += 160;
            this.best = s.best = Math.max(this.best, s.score);
            writeFunRecord(this.profile, 'shooter', { best: this.best, maxWave: this.maxWave });
            this.profile?.credit(4);
            for (const side of [-1, 1]) {
              if (this.bullets.length < 88) this.bullets.push({ x: s.x + side * 36, y: s.y - 24, vx: side * 280, vy: -760, dmg: 22, homing: true });
            }
            this.emit({ type: 'power-up', coins: 4, x: s.x, y: s.y, callout: ['★ 순발 돌파! 유도탄 발사!', '#2dd4bf'] });
          } else {
            s.shotMs = Math.max(s.shotMs, 260);
            this.emit({ type: 'hit', x: s.x, y: s.y, callout: ['! 교란 링! 신호 확인!', '#fda4af'] });
          }
        }
      }
      if (gt.y > 1340) this.gates.splice(i, 1);
    }
    if (!hasBoss) {
      s.bossTimerMs -= ms;
      s.spawnMs -= ms;
      if (s.bossTimerMs <= 0) {
        this.spawnBoss();
      } else if (s.spawnMs <= 0 && this.enemies.length < 15) {
        this.spawnSquadron();
        s.spawnMs = Math.max(660, 1180 - s.wave * 80);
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
              s.kills = (s.kills ?? 0) + 1;
              const shKillRule = getActiveMod(this.profile, 'shooter')?.rules?.[1] ?? 0;
              if (shKillRule === 1 && s.kills % 5 === 0) {
                s.shield = Math.min(3, s.shield + 1);
              } else if (shKillRule === 2 && this.bullets.length < 86) {
                this.bullets.push({ x: e.x, y: e.y - 12, vx: 0, vy: -820, dmg: 24, homing: true });
              }
              const boss = e.kind === 'boss';
              const coins = boss ? 35 : e.kind === 'cruiser' ? 5 : 2;
              const pts = boss ? 1000 : e.kind === 'cruiser' ? 150 : 40;
              this.addExplosion(e.x, e.y, boss, pts);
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
        if ((e.laserWarnMs ?? 0) > 0) {
          e.laserWarnMs = Math.max(0, e.laserWarnMs - ms);
          if (e.laserWarnMs === 0) {
            e.laserFireMs = 680;
            this.emit({ type: 'boss-slam', x: e.x, y: 640, callout: false });
          }
        } else if ((e.laserFireMs ?? 0) > 0) {
          e.laserFireMs = Math.max(0, e.laserFireMs - ms);
          if (Math.abs(s.x - e.x) < 42 && s.y > e.y + 40) this.hurtPlayer();
        } else {
          e.x += e.vx * dt;
          if (e.x < 150 || e.x > 570) e.vx = -e.vx;
        }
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
          e.cycle = (e.cycle ?? 0) + 1;
          if (s.wave >= 2 && e.cycle % 3 === 0) {
            e.laserWarnMs = Math.round(950 * ageRules(this.profile).bossWarningScale);
            e.shootMs = 2100;
            this.emit({ type: 'boss-warning', x: e.x, y: e.y + 80, callout: false });
          } else {
            const count = e.cycle % 2 === 0 ? 9 : 7;
            for (let k = 0; k < count; k++) {
              const ang = Math.PI * 0.18 + (k / (count - 1)) * Math.PI * 0.64 + Math.sin(e.phase) * 0.14;
              const bSpd = 280 * ageRules(this.profile).speedScale;
              this.enemyBullets.push({ x: e.x, y: e.y + 52, vx: Math.cos(ang) * bSpd, vy: Math.sin(ang) * bSpd });
            }
            e.shootMs = 1350;
          }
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
          this.emit({ type: bossKilled ? 'wave-clear' : 'explode', final: bossKilled, boss: true, coins: 8 + killCoins, x: 360, y: 540, callout: [bossKilled ? '★ 제논 구출 성공! ★' : '★ 노바 파동! ★', '#fde047'] });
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
// 4. 스타 서바이벌 (StarSurvivor — 360° Vampire-Survivors Action Swarm + Roguelite Skill Evolution!)
// ============================================================================
export const SURVIVOR_PERKS = Object.freeze([
  { id: 'chakram', name: '회전 차크람 증설', desc: '주변 회전 톱날 +1개 · 회전 반경 확대', color: '#fbbf24', sprite: 'sawblade' },
  { id: 'blaster', name: '스타 연사포 진화', desc: '유도 광탄 발사 수 +1 · 연사 속도 상승', color: '#38bdf8', sprite: 'star_coin' },
  { id: 'thunder', name: '번개 사슬 증폭', desc: '자동 낙뢰 표적 +1 · 번개 위력 대폭 증가', color: '#2dd4bf', sprite: 'xp_gem' },
  { id: 'nova', name: '태양광 충격파', desc: '주기적 원형 파동으로 주변 몬스터 밀침·타격', color: '#f97316', sprite: 'planet_6' },
  { id: 'haste', name: '제트 부츠 & 자석', desc: '이동 속도 +18% · 보석 흡수 반경 확대', color: '#a855f7', sprite: 'jet' },
  { id: 'vital', name: '성운 아머 & 회복', desc: '최대 체력 +1 · 즉시 체력 2칸 회복', color: '#10b981', sprite: 'buddy_pico' },
]);

export class StarSurvivor {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.mobs = [];
    this.shots = [];
    this.gems = [];
    this.bolts = [];
    this.novas = [];
    this.dmgNums = [];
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
    this.novas.length = 0;
    this.dmgNums.length = 0;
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
      lightningMs: 1450,
      novaMs: 1850,
      spawnMs: 160,
      magnetMs: 0,
      choices: null,
      choiceCrests: null,
      choiceCrestsOwner: null,
      activeCrest: 'star',
      prevCrest: 'gem',
      pendingChoices: 0,
      choiceMs: 0,
      perks: { chakram: 0, blaster: 0, thunder: 0, nova: 0, haste: 0, vital: 0 },
      substepMs: 0,
      elapsedMs: 0,
    };
    const svMod = getActiveMod(this.profile, 'survivor');
    if (svMod) {
      if (svMod.rules[0] === 1) this.state.perks.chakram = 3;
      else if (svMod.rules[0] === 2) this.state.perks.thunder = 2;
      if (svMod.rules[2] === 1) {
        this.state.maxHp = 8;
        this.state.hp = 8;
      }
      const age = ageRules(this.profile);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const val = svMod.grid[r * 6 + c] ?? 0;
          if (val <= 0) continue;
          let mx = 84 + c * 110, my = 240 + r * 380;
          if (Math.hypot(mx - 360, my - 660) < 150) my = r === 1 ? 260 : my;
          if (val === 4) {
            this.gems.push({ x: mx, y: my, value: 3, kind: (r + c) % 2 === 0 ? 'magnet' : 'heal' });
          } else {
            const elite = val === 3;
            const speeder = val === 2;
            const hp = elite ? Math.round(115 * age.bossScale) : speeder ? 18 : 26;
            this.mobs.push({
              x: mx, y: my, hp, maxHp: hp,
              r: elite ? 42 : speeder ? 22 : 27,
              speed: (elite ? 114 : speeder ? 204 : 148) * age.speedScale,
              elite, speeder, hitMs: 0, knockX: 0, knockY: 0,
            });
          }
        }
      }
    }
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
      speed: (elite ? 114 : speeder ? 206 : 148 + Math.min(72, s.level * 6)) * age.speedScale,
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
  rollChoices() {
    const pool = SURVIVOR_PERKS.map(p => p.id);
    const picked = [];
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(this.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }
  rollCrests() {
    const pool = COG_RUNES.map(r => r.id);
    const out = [];
    while (pool.length > 0) {
      const idx = Math.floor(this.random() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }
  choosePerk(index) {
    const s = this.state;
    if (!Array.isArray(s.choices) || index < 0 || index >= s.choices.length) return false;
    const id = s.choices[index];
    const info = SURVIVOR_PERKS.find(p => p.id === id);
    if (!info) return false;
    const validCrests = s.choiceCrestsOwner === s.choices && Array.isArray(s.choiceCrests);
    const matchedMemory = validCrests && s.choiceCrests[index] === s.prevCrest;
    if (validCrests) recordCogStat(this.profile, 'memory', matchedMemory);
    const rankGain = matchedMemory ? 2 : 1;
    s.perks[id] = (s.perks[id] ?? 0) + rankGain;
    if (id === 'vital') {
      s.maxHp = Math.min(10, s.maxHp + rankGain);
      s.hp = Math.min(s.maxHp, s.hp + 2 + (matchedMemory ? 1 : 0));
    } else if (id === 'haste') {
      s.magnetMs = Math.max(s.magnetMs, matchedMemory ? 4500 : 2500);
    } else if (id === 'nova') {
      s.novaMs = 120;
    }
    if (matchedMemory) {
      s.score += 150;
      this.best = s.best = Math.max(this.best, s.score);
      this.profile?.credit(4);
      this.novas.push({ x: s.x, y: s.y - 16, r: 195, life: 360, maxLife: 360 });
    }
    s.invulnMs = Math.max(s.invulnMs, 800);
    s.choiceMs = 0;
    if (s.pendingChoices > 0) {
      s.pendingChoices -= 1;
      s.choices = this.rollChoices();
      s.choiceCrests = this.rollCrests();
      s.choiceCrestsOwner = s.choices;
    } else {
      s.activeCrest = COG_RUNES[(COG_RUNES.findIndex(r => r.id === s.prevCrest) + 1 + Math.floor(this.random() * 2)) % 3].id;
      s.choices = null;
      s.choiceCrests = null;
      s.choiceCrestsOwner = null;
    }
    this.emit({ type: 'power-up', coins: matchedMemory ? 4 : 0, x: s.x, y: s.y - 46, callout: [matchedMemory ? `★ 기억 공명! ${info.name} +2단!` : `★ ${info.name}!`, matchedMemory ? '#fde047' : info.color] });
    return true;
  }
  pushDamage(x, y, dmg, crit = false) {
    if (this.dmgNums.length >= 28) this.dmgNums.shift();
    this.dmgNums.push({ x: x + (this.random() - 0.5) * 20, y: y - 18, val: Math.round(dmg), crit, life: 420 });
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
      if (!s.choices) {
        s.prevCrest = s.activeCrest ?? 'star';
        s.choices = this.rollChoices();
        s.choiceCrests = this.rollCrests();
        s.choiceCrestsOwner = s.choices;
        s.choiceMs = 0;
        this.release();
      } else {
        s.pendingChoices = Math.min(5, (s.pendingChoices ?? 0) + 1);
      }
      this.emit({ type: 'power-up', coins: 5, x: s.x, y: s.y - 50, callout: [`★ Lv.${s.level} 스킬 선택!`, '#fde047'] });
    }
  }
  tick(dt) {
    const s = this.state, ms = dt * 1000, perks = s.perks ?? {};
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= ms;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.novas.length - 1; i >= 0; i--) {
      this.novas[i].life -= ms;
      if (this.novas[i].life <= 0) this.novas.splice(i, 1);
    }
    for (let i = this.dmgNums.length - 1; i >= 0; i--) {
      this.dmgNums[i].life -= ms;
      this.dmgNums[i].y -= 38 * dt;
      if (this.dmgNums[i].life <= 0) this.dmgNums.splice(i, 1);
    }
    s.bladeAngle += dt * (4.6 + Math.min(3.8, s.level * 0.36 + (perks.chakram ?? 0) * 0.5));
    if (s.choices) {
      s.choiceMs = (s.choiceMs ?? 0) + ms;
      if (s.choiceMs >= 10000) this.choosePerk(0);
      return;
    }
    const moveSpd = 355 * ageRules(this.profile).speedScale * (1 + Math.min(0.54, (perks.haste ?? 0) * 0.18));
    s.x = clamp(s.x + s.vx * moveSpd * dt, 58, 662);
    s.y = clamp(s.y + s.vz * moveSpd * dt, 168, 1175);
    s.invulnMs = Math.max(0, s.invulnMs - ms);
    s.magnetMs = Math.max(0, s.magnetMs - ms);

    // Spawn swarm
    s.spawnMs -= ms;
    if (s.spawnMs <= 0) {
      const batch = s.level >= 3 ? 3 : 2;
      for (let i = 0; i < batch; i++) this.spawnMob();
      s.spawnMs = Math.max(310, 700 - s.level * 50);
    }

    // Periodic Solar Nova Shockwave Ring (unlocked via 'nova' perk or Lv.6+)
    const novaRank = (perks.nova ?? 0) + (s.level >= 6 ? 1 : 0);
    if (novaRank > 0) {
      s.novaMs = (s.novaMs ?? 2000) - ms;
      if (s.novaMs <= 0 && this.mobs.length > 0) {
        s.novaMs = Math.max(1250, 2300 - novaRank * 220);
        const radius = 155 + novaRank * 26;
        this.novas.push({ x: s.x, y: s.y - 16, r: radius, life: 360, maxLife: 360 });
        for (let j = this.mobs.length - 1; j >= 0; j--) {
          const m = this.mobs[j];
          const dx = m.x - s.x, dy = m.y - (s.y - 16), d = Math.hypot(dx, dy) || 1;
          if (d <= radius + m.r) {
            const dmg = 24 + novaRank * 10 + s.level * 3;
            m.hp -= dmg;
            m.hitMs = 140;
            m.knockX = (dx / d) * 260;
            m.knockY = (dy / d) * 260;
            this.pushDamage(m.x, m.y, dmg, true);
            if (m.hp <= 0) this.killMob(j);
          }
        }
      }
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
      const count = Math.min(6, (s.level >= 5 ? 3 : s.level >= 2 ? 2 : 1) + (perks.blaster ?? 0));
      for (let k = 0; k < count; k++) {
        const ang = baseAng + (k - (count - 1) * 0.5) * 0.19;
        if (this.shots.length < 64) {
          this.shots.push({ x: s.x, y: s.y - 24, vx: Math.cos(ang) * 880, vy: Math.sin(ang) * 880, dmg: 16 + s.level * 4 + (perks.blaster ?? 0) * 5, life: 950 });
        }
      }
      if (s.level >= 4) {
        for (let r = 0; r < 6; r++) {
          const ang = s.bladeAngle + (r * Math.PI) / 3;
          if (this.shots.length < 64) {
            this.shots.push({ x: s.x, y: s.y - 24, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620, dmg: 14 + s.level * 3, life: 520 });
          }
        }
      }
      s.shotMs = Math.max(150, 325 - s.level * 20 - (perks.blaster ?? 0) * 30);
      this.emit({ type: 'shot', powered: s.level >= 3 || (perks.blaster ?? 0) > 0, x: s.x, y: s.y });
    }

    // Chain Lightning Strike (unlocked at Lv.3+ or immediately with 'thunder' perk!)
    const thunderRank = (perks.thunder ?? 0) + (s.level >= 3 ? 1 : 0);
    if (thunderRank > 0) {
      s.lightningMs -= ms;
      if (s.lightningMs <= 0 && this.mobs.length > 0) {
        s.lightningMs = Math.max(950, 1550 - thunderRank * 140);
        const targets = this.mobs.slice(0, Math.min(2 + thunderRank, this.mobs.length));
        for (const t of targets) {
          this.bolts.push({ x1: s.x, y1: s.y - 30, x2: t.x, y2: t.y, life: 220 });
          const dmg = 30 + s.level * 6 + thunderRank * 12;
          t.hp -= dmg;
          t.hitMs = 120;
          this.pushDamage(t.x, t.y, dmg, true);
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
            this.pushDamage(m.x, m.y, sh.dmg, false);
            if (m.hp <= 0) this.killMob(j);
            break;
          }
        }
      }
      if (hit) this.shots.splice(i, 1);
    }

    // Orbiting Star Sawblades collision!
    const bladeCount = Math.min(7, 2 + Math.floor(s.level / 2) + (perks.chakram ?? 0));
    const bladeRadius = 96 + (s.level >= 5 ? 18 : 0) + (perks.chakram ?? 0) * 10;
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
            const dmg = 18 + s.level * 4 + (perks.chakram ?? 0) * 6;
            m.hp -= dmg;
            m.hitMs = 160;
            m.knockX = -(dx / dist) * 210;
            m.knockY = -(dy / dist) * 210;
            this.pushDamage(m.x, m.y, dmg, false);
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
    const svMod = getActiveMod(this.profile, 'survivor');
    const magBoost = svMod?.rules?.[2] === 2 ? 2.45 : 1;
    const magRange = (145 + (perks.haste ?? 0) * 48) * (this.petMagnetScale ?? 1) * magBoost;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = s.x - g.x, dy = (s.y - 20) - g.y, dist = Math.hypot(dx, dy) || 1;
      if (s.magnetMs > 0 || dist < magRange) {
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
          const xpMult = svMod?.rules?.[1] === 1 ? 2 : 1;
          this.gainXp(g.value * xpMult);
          s.gemsPicked = (s.gemsPicked ?? 0) + 1;
          if (svMod?.rules?.[1] === 2 && s.gemsPicked % 5 === 0) {
            this.novas.push({ x: s.x, y: s.y - 16, r: 175, life: 360, maxLife: 360 });
            for (let j = this.mobs.length - 1; j >= 0; j--) {
              const m = this.mobs[j];
              if (Math.hypot(m.x - s.x, m.y - s.y) <= 175 + m.r) {
                m.hp -= 32;
                if (m.hp <= 0) this.killMob(j);
              }
            }
          }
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
    return { level: s.level, xp: s.xp, xpNeeded: s.xpNeeded, hp: s.hp, maxHp: s.maxHp, kills: s.kills, eliteKills: s.eliteKills, score: s.score, x: Math.round(s.x), y: Math.round(s.y), activeCrest: s.activeCrest, perks: { ...s.perks } };
  }
  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.level) || cp.level < 1 || cp.level > 999 || !Number.isSafeInteger(cp.hp) || cp.hp < 1 || cp.hp > 10 || !Number.isSafeInteger(cp.score) || cp.score < 0) return false;
    this.reset();
    this.state.level = cp.level;
    this.state.xp = Number.isSafeInteger(cp.xp) && cp.xp >= 0 ? cp.xp : 0;
    this.state.xpNeeded = Number.isSafeInteger(cp.xpNeeded) && cp.xpNeeded >= 4 ? cp.xpNeeded : Math.min(28, 6 + cp.level * 3);
    this.state.maxHp = Number.isSafeInteger(cp.maxHp) && cp.maxHp >= 5 && cp.maxHp <= 10 ? cp.maxHp : 5;
    this.state.hp = Math.min(this.state.maxHp, cp.hp);
    this.state.kills = Number.isSafeInteger(cp.kills) && cp.kills >= 0 ? cp.kills : 0;
    this.state.eliteKills = Number.isSafeInteger(cp.eliteKills) && cp.eliteKills >= 0 ? cp.eliteKills : 0;
    if (COG_RUNES.some(r => r.id === cp.activeCrest)) this.state.activeCrest = cp.activeCrest;
    if (cp.perks && typeof cp.perks === 'object') {
      for (const p of SURVIVOR_PERKS) {
        if (Number.isSafeInteger(cp.perks[p.id]) && cp.perks[p.id] >= 0 && cp.perks[p.id] <= 99) this.state.perks[p.id] = cp.perks[p.id];
      }
    }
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
