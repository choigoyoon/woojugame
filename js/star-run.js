import { Art } from './art.js';
import { CONFIG, ageRules } from './config.js';
import { readFunRecords, writeFunRecord } from './fun-games.js';
import { getActivePet } from './progression.js';
import { drawSprite, drawSpriteFit, drawBg, ensureSprites } from './sprites.js';
import { SECTOR_STORY } from './story.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const GROUND_Y = 886;
export const PLAYER_X = 176;

export const CONSTELLATIONS = Object.freeze([
  {
    id: 'dipper',
    name: '북두칠성',
    title: '길잡이 국자별',
    color: '#38bdf8',
    stars: [[0.14, 0.42], [0.27, 0.36], [0.39, 0.43], [0.51, 0.48], [0.55, 0.68], [0.74, 0.70], [0.79, 0.47]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  {
    id: 'orion',
    name: '오리온자리',
    title: '용기의 사냥꾼별',
    color: '#fbbf24',
    stars: [[0.26, 0.22], [0.72, 0.25], [0.43, 0.48], [0.50, 0.50], [0.57, 0.52], [0.28, 0.80], [0.70, 0.78]],
    edges: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [0, 1], [5, 6]],
  },
  {
    id: 'cassiopeia',
    name: '카시오페이아',
    title: '황금 왕관의자별',
    color: '#f472b6',
    stars: [[0.15, 0.34], [0.33, 0.68], [0.50, 0.44], [0.68, 0.70], [0.85, 0.30]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    id: 'cygnus',
    name: '백조자리',
    title: '은하수 날개별',
    color: '#2dd4bf',
    stars: [[0.50, 0.18], [0.50, 0.46], [0.50, 0.80], [0.18, 0.52], [0.82, 0.52]],
    edges: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
  {
    id: 'pegasus',
    name: '페가수스자리',
    title: '천마의 유성별',
    color: '#c084fc',
    stars: [[0.28, 0.30], [0.64, 0.28], [0.66, 0.66], [0.30, 0.68], [0.85, 0.16], [0.14, 0.82]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [3, 5]],
  },
  {
    id: 'corona',
    name: '왕관자리',
    title: '우주 대장 왕관별',
    color: '#fde047',
    stars: [[0.16, 0.36], [0.28, 0.60], [0.43, 0.72], [0.57, 0.72], [0.72, 0.60], [0.84, 0.36]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
  },
]);

export class StarRun {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.jellies = [];
    this.obstacles = [];
    this.platforms = [];
    this.gaps = [];
    this.sparks = [];
    this.popups = [];
    const rec = readFunRecords(profile).starrun ?? { best: 0, maxConstellations: 0 };
    this.best = rec.best ?? 0;
    this.maxConstellations = rec.maxConstellations ?? 0;
    this.reset();
  }

  bandTuning() {
    const id = ageRules(this.profile).id;
    if (id === '7-8') {
      return { baseSpeed: 400, maxSpeed: 530, maxEnergy: 140, drainPerSec: 1.85, hitCost: 12, potionHeal: 34 };
    }
    if (id === '11') {
      return { baseSpeed: 475, maxSpeed: 640, maxEnergy: 120, drainPerSec: 2.55, hitCost: 16, potionHeal: 26 };
    }
    return { baseSpeed: 438, maxSpeed: 590, maxEnergy: 128, drainPerSec: 2.2, hitCost: 14, potionHeal: 30 };
  }

  reset() {
    this.events.length = 0;
    this.jellies.length = 0;
    this.obstacles.length = 0;
    this.platforms.length = 0;
    this.gaps.length = 0;
    this.sparks.length = 0;
    this.popups.length = 0;
    const tune = this.bandTuning();
    const pet = getActivePet(this.profile);
    this.petMagnetScale = pet === 'coco' ? 1.45 : 1;
    this.state = {
      paused: true,
      over: false,
      overMs: 0,
      y: 0,
      vy: 0,
      jumps: 0,
      coyoteMs: 0,
      spinMs: 0,
      slideHeld: false,
      jumpHeld: false,
      sliding: false,
      energy: tune.maxEnergy,
      maxEnergy: tune.maxEnergy,
      shield: pet === 'coco' ? 1 : 0,
      shards: 0,
      constellationIdx: 0,
      constellations: 0,
      bonusMs: 0,
      blastMs: 0,
      giantMs: 0,
      magnetMs: 0,
      invulnMs: 0,
      hurtMs: 0,
      bannerText: '',
      bannerMs: 0,
      score: 0,
      best: this.best,
      distance: 0,
      jellies: 0,
      jellyBank: 0,
      earnedCoins: 0,
      combo: 0,
      speed: tune.baseSpeed,
      substepMs: 0,
      elapsedMs: 0,
    };
    this.spawnCursorX = 520;
    this.patternStep = 0;
    this.nextShardIn = 1;
    this.nextPowerIn = 2;
    this.seedOpeningTrack();
  }

  setPaused(p) { this.state.paused = Boolean(p); }
  restart() { this.reset(); this.state.paused = false; return true; }
  takeEvents() { return this.events.splice(0); }
  emit(e) { if (this.events.length < 64) this.events.push(e); }

  addPopup(x, y, text, color = '#fde047') {
    if (this.popups.length < 18) {
      this.popups.push({ x, y, text, color, life: 720, maxLife: 720 });
    }
  }

  burstSparks(x, y, color = '#fde047', count = 8) {
    for (let i = 0; i < count && this.sparks.length < 72; i++) {
      const ang = (Math.PI * 2 * i) / count + this.random() * 0.4;
      const spd = 110 + this.random() * 180;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 4 + this.random() * 4.5,
        color,
        life: 360 + this.random() * 180,
      });
    }
  }

  seedOpeningTrack() {
    // Welcoming runway of star jellies + first Star Shard right ahead!
    for (let i = 0; i < 7; i++) {
      this.jellies.push({ x: 300 + i * 44, y: 38 + Math.sin(i * 0.55) * 26, kind: i === 5 ? 'shard' : 'jelly' });
    }
    this.spawnCursorX = 660;
    while (this.spawnCursorX < 1900) this.spawnNextChunk();
  }

  jump() {
    const s = this.state;
    if (s.paused || s.over) return false;
    s.jumpHeld = true;
    if (s.bonusMs > 0) {
      s.vy = 340;
      this.emit({ type: 'jump', noteIndex: 4, x: PLAYER_X, y: GROUND_Y - s.y });
      return true;
    }
    const canFirstJump = s.jumps === 0 && (s.y <= 4 || s.coyoteMs > 0);
    if (canFirstJump) {
      s.sliding = false;
      s.jumps = 1;
      s.coyoteMs = 0;
      s.vy = 835;
      s.y = Math.max(s.y, 2);
      this.burstSparks(PLAYER_X, GROUND_Y - 8, '#7dd3fc', 6);
      this.emit({ type: 'jump', noteIndex: s.combo % 8, x: PLAYER_X, y: GROUND_Y - s.y });
      return true;
    }
    if (s.jumps < 2) {
      s.sliding = false;
      s.jumps = 2;
      s.vy = 790;
      s.spinMs = 430;
      this.burstSparks(PLAYER_X, GROUND_Y - s.y - 44, '#fde047', 10);
      this.addPopup(PLAYER_X + 18, GROUND_Y - s.y - 96, '2단 점프!', '#7effe8');
      this.emit({ type: 'jump', noteIndex: 6, bonus: true, x: PLAYER_X, y: GROUND_Y - s.y });
      return true;
    }
    return false;
  }

  releaseJump() {
    this.state.jumpHeld = false;
  }

  setSlide(active) {
    const s = this.state;
    if (s.paused || s.over) {
      s.slideHeld = false;
      s.sliding = false;
      return false;
    }
    const prev = s.slideHeld;
    s.slideHeld = Boolean(active);
    if (s.bonusMs > 0) return true;
    if (s.slideHeld) {
      if (s.y > 10 && s.vy > -320) {
        // Fast-fall dive into slide just like Cookie Run crisp air-to-slide!
        s.vy = Math.min(s.vy, -540);
      }
      s.sliding = s.y <= 18;
      if (!prev && s.sliding) {
        this.burstSparks(PLAYER_X - 22, GROUND_Y - 10, '#c084fc', 5);
        this.emit({ type: 'turn', x: PLAYER_X, y: GROUND_Y - 24 });
      }
    } else {
      s.sliding = false;
    }
    return true;
  }

  creditCoins(amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return 0;
    this.state.earnedCoins += amount;
    return this.profile?.credit(amount) ?? amount;
  }

  collectShard(px, py) {
    const s = this.state;
    if (s.bonusMs > 0) {
      s.score += 60;
      this.creditCoins(2);
      return;
    }
    s.shards = Math.min(5, s.shards + 1);
    s.score += 75;
    this.burstSparks(px, py, '#fde047', 12);
    if (s.shards >= 5) {
      this.triggerBonusTime();
    } else {
      const cname = CONSTELLATIONS[s.constellationIdx % CONSTELLATIONS.length].name;
      this.addPopup(px, py - 24, `★ 별조각 ${s.shards}/5!`, '#fde047');
      this.emit({ type: 'word', x: px, y: py, callout: [`★ ${cname} 별조각 ${s.shards}/5`, '#fde047'] });
    }
  }

  triggerBonusTime() {
    const s = this.state;
    const curConst = CONSTELLATIONS[s.constellationIdx % CONSTELLATIONS.length];
    s.shards = 0;
    s.constellations += 1;
    s.bonusMs = 7000;
    s.invulnMs = Math.max(s.invulnMs, 7600);
    s.sliding = false;
    s.jumps = 0;
    s.vy = 220;
    s.y = Math.max(s.y, 260);
    s.energy = Math.min(s.maxEnergy, s.energy + 26);
    s.score += 320;
    const petBonus = getActivePet(this.profile) === 'goldbot' ? 5 : 0;
    const coins = 15 + petBonus;
    this.creditCoins(coins);

    s.bannerText = `★ ${curConst.name} (${curConst.title}) 완성! 별바다 보너스 타임!`;
    s.bannerMs = 3400;

    // Clear upcoming hazards and populate dense sky ribbons of rainbow star jellies!
    this.obstacles.length = 0;
    this.gaps.length = 0;
    this.jellies = this.jellies.filter(j => j.x < PLAYER_X);
    for (let i = 0; i < 40; i++) {
      const rx = PLAYER_X + 220 + i * 74;
      const waveY = 330 + Math.sin(i * 0.48) * 145;
      this.jellies.push({ x: rx, y: waveY, kind: i % 5 === 4 ? 'bear' : 'jelly' });
      this.jellies.push({ x: rx, y: waveY + 58, kind: i % 9 === 8 ? 'coin' : 'jelly' });
    }
    this.spawnCursorX = PLAYER_X + 220 + 40 * 74 + 260;

    this.best = s.best = Math.max(this.best, s.score);
    this.maxConstellations = Math.max(this.maxConstellations, s.constellations);
    writeFunRecord(this.profile, 'starrun', { best: this.best, maxConstellations: this.maxConstellations });

    this.burstSparks(PLAYER_X + 40, GROUND_Y - 260, curConst.color, 18);
    this.emit({
      type: 'mission-win',
      coins,
      x: 360,
      y: 380,
      callout: [`★ ${curConst.name} 완성! +${coins}코인`, '#fde047'],
    });
  }

  pickSpecialItem() {
    this.nextShardIn -= 1;
    if (this.state.bonusMs <= 0 && this.nextShardIn <= 0) {
      this.nextShardIn = 2;
      return 'shard';
    }
    this.nextPowerIn -= 1;
    if (this.nextPowerIn <= 0) {
      this.nextPowerIn = 3;
      if (this.state.energy < this.state.maxEnergy * 0.62) return 'potion';
      const pool = ['blast', 'giant', 'magnet', 'potion'];
      return pool[Math.floor(this.random() * pool.length) % pool.length];
    }
    return 'bear';
  }

  spawnNextChunk() {
    let x = Math.max(this.spawnCursorX, 760);
    const pat = this.patternStep % 6;
    this.patternStep += 1;

    if (pat === 0) {
      // Pattern 0: Single Jump Arc over Low Crystal Spike
      const obsX = x + 150;
      this.obstacles.push({ x: obsX, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -3; i <= 3; i++) {
        const jx = obsX + i * 38;
        const jy = 38 + Math.cos((i / 3) * (Math.PI * 0.5)) * 114;
        const kind = i === 0 ? this.pickSpecialItem() : 'jelly';
        this.jellies.push({ x: jx, y: jy, kind });
      }
      x = obsX + 250;
    } else if (pat === 1) {
      // Pattern 1: Cookie Run Overhead Slide Laser Gate + Low Tunnel Jellies!
      const gateX = x + 180;
      this.obstacles.push({ x: gateX, w: 152, h: 210, clearance: 80, kind: 'high', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = 0; i < 6; i++) {
        const jx = gateX - 90 + i * 38;
        const kind = i === 3 ? this.pickSpecialItem() : 'jelly';
        this.jellies.push({ x: jx, y: 34, kind });
      }
      x = gateX + 260;
    } else if (pat === 2) {
      // Pattern 2: High Double-Jump Rainbow Arc over Tall Twin Crystal Pillar
      const obsX = x + 190;
      this.obstacles.push({ x: obsX, w: 64, h: 126, kind: 'tall', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -4; i <= 4; i++) {
        const jx = obsX + i * 38;
        const jy = 42 + Math.cos((i / 4) * (Math.PI * 0.5)) * 204;
        const kind = i === 0 ? this.pickSpecialItem() : (Math.abs(i) === 2 ? 'bear' : 'jelly');
        this.jellies.push({ x: jx, y: jy, kind });
      }
      x = obsX + 280;
    } else if (pat === 3) {
      // Pattern 3: Elevated Star Platform + Ground Choice Jellies
      const platX = x + 110, platW = 270, elev = 134;
      this.platforms.push({ x: platX, w: platW, elev });
      for (let i = 0; i < 6; i++) {
        const jx = platX + 28 + i * 44;
        const kind = i === 4 ? this.pickSpecialItem() : (i % 2 === 1 ? 'bear' : 'jelly');
        this.jellies.push({ x: jx, y: elev + 38, kind });
      }
      this.obstacles.push({ x: platX + 135, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      x = platX + platW + 190;
    } else if (pat === 4) {
      // Pattern 4: Classic Cookie Run Rhythm — Jump Low Hurdle -> Immediately Slide High Gate!
      const firstX = x + 140;
      this.obstacles.push({ x: firstX, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -2; i <= 2; i++) {
        this.jellies.push({ x: firstX + i * 36, y: 38 + Math.cos((i / 2) * (Math.PI * 0.5)) * 108, kind: 'jelly' });
      }
      const secondX = firstX + 285;
      this.obstacles.push({ x: secondX, w: 140, h: 205, clearance: 80, kind: 'high', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = 0; i < 5; i++) {
        this.jellies.push({
          x: secondX - 72 + i * 36,
          y: 34,
          kind: i === 2 ? this.pickSpecialItem() : 'jelly',
        });
      }
      x = secondX + 245;
    } else {
      // Pattern 5: Starry Nebula Gap bridged by a guiding Double-Jump Jelly Rainbow!
      const gapStart = x + 140, gapW = 156;
      this.gaps.push({ x: gapStart, w: gapW });
      const mid = gapStart + gapW * 0.5;
      for (let i = -3; i <= 3; i++) {
        this.jellies.push({
          x: mid + i * 38,
          y: 44 + Math.cos((i / 3) * (Math.PI * 0.5)) * 165,
          kind: i === 0 ? this.pickSpecialItem() : 'bear',
        });
      }
      x = gapStart + gapW + 210;
    }

    this.spawnCursorX = x;
  }

  finishRun() {
    const s = this.state;
    if (s.over) return;
    s.energy = 0;
    s.over = true;
    s.overMs = 0;
    s.slideHeld = false;
    s.jumpHeld = false;
    s.sliding = false;
    this.best = s.best = Math.max(this.best, s.score);
    this.maxConstellations = Math.max(this.maxConstellations, s.constellations);
    writeFunRecord(this.profile, 'starrun', { best: this.best, maxConstellations: this.maxConstellations });
    this.emit({ type: 'stumble', x: PLAYER_X, y: GROUND_Y - Math.max(0, s.y) });
  }

  damagePlayer(cost) {
    const s = this.state;
    if (s.invulnMs > 0 || s.bonusMs > 0 || s.blastMs > 0 || s.giantMs > 0) return;
    if (s.shield > 0) {
      s.shield -= 1;
      s.invulnMs = 1200;
      this.burstSparks(PLAYER_X, GROUND_Y - s.y - 54, '#38bdf8', 12);
      this.addPopup(PLAYER_X, GROUND_Y - s.y - 95, '코코 실드 방어!', '#7effe8');
      this.emit({ type: 'shield-block', x: PLAYER_X, y: GROUND_Y - s.y - 45 });
      return;
    }
    s.invulnMs = 1150;
    s.hurtMs = 420;
    s.combo = 0;
    s.energy = Math.max(0, s.energy - cost);
    this.addPopup(PLAYER_X, GROUND_Y - s.y - 90, `-${cost}`, '#fb7185');
    if (s.energy <= 0) {
      this.finishRun();
    } else {
      this.emit({ type: 'bump', x: PLAYER_X, y: GROUND_Y - s.y - 40 });
    }
  }

  tick(dt) {
    const s = this.state;
    const ms = dt * 1000;
    const tune = this.bandTuning();

    // Update timers
    s.invulnMs = Math.max(0, s.invulnMs - ms);
    s.hurtMs = Math.max(0, s.hurtMs - ms);
    s.spinMs = Math.max(0, s.spinMs - ms);
    s.coyoteMs = Math.max(0, s.coyoteMs - ms);
    s.bannerMs = Math.max(0, s.bannerMs - ms);
    s.blastMs = Math.max(0, s.blastMs - ms);
    s.giantMs = Math.max(0, s.giantMs - ms);
    s.magnetMs = Math.max(0, s.magnetMs - ms);

    const wasBonus = s.bonusMs > 0;
    s.bonusMs = Math.max(0, s.bonusMs - ms);
    if (wasBonus && s.bonusMs <= 0) {
      // Advance to the next Constellation after landing from Star-Sea Bonus Time!
      s.constellationIdx = (s.constellationIdx + 1) % CONSTELLATIONS.length;
      const nextConst = CONSTELLATIONS[s.constellationIdx];
      s.invulnMs = Math.max(s.invulnMs, 1500);
      s.vy = 0;
      s.bannerText = `다음 별자리 목표 · ${nextConst.name}!`;
      s.bannerMs = 2200;
    }

    const speedMult = s.bonusMs > 0 ? 1.55 : s.blastMs > 0 ? 1.72 : 1;
    const ramp = Math.min(tune.maxSpeed - tune.baseSpeed, s.distance * 0.012);
    s.speed = (tune.baseSpeed + ramp) * speedMult;
    const dx = s.speed * dt;
    s.distance += dx * 0.06;

    // Gentle Cookie Run Energy drain (paused during Star-Sea Bonus Time!)
    if (s.bonusMs <= 0) {
      s.energy = Math.max(0, s.energy - tune.drainPerSec * dt);
      if (s.energy <= 0) {
        this.finishRun();
        return;
      }
    }

    // Vertical movement: Sky flight in Bonus Time vs Crisp Double-Jump Gravity on Track
    const prevY = s.y;
    if (s.bonusMs > 0) {
      const flyDir = s.jumpHeld ? 1 : s.slideHeld ? -1.15 : -0.32;
      s.vy = clamp(s.vy + flyDir * 1450 * dt, -360, 380);
      s.y = clamp(s.y + s.vy * dt, 150, 520);
      s.sliding = false;
    } else {
      const overGap = this.gaps.some(g => PLAYER_X > g.x + 18 && PLAYER_X < g.x + g.w - 18);
      let floorY = overGap ? -160 : 0;

      // Check landing on elevated star platforms while descending
      for (const p of this.platforms) {
        if (PLAYER_X >= p.x - 16 && PLAYER_X <= p.x + p.w + 16 && prevY >= p.elev - 14 && s.vy <= 0) {
          floorY = Math.max(floorY, p.elev);
        }
      }

      if (s.y > floorY || s.vy > 0) {
        s.vy -= 2350 * dt;
        s.y += s.vy * dt;
      }

      if (s.y <= floorY) {
        if (floorY >= 0) {
          const landedFromAir = prevY > floorY + 12;
          s.y = floorY;
          s.vy = 0;
          s.jumps = 0;
          s.coyoteMs = 115;
          s.sliding = s.slideHeld;
          if (landedFromAir) {
            this.emit({ type: 'land', x: PLAYER_X, y: GROUND_Y - s.y });
          }
        } else if (s.y <= -95) {
          // Friendly Guardian Pet Rescue Bounce out of nebula gap!
          s.y = 18;
          s.vy = 820;
          s.jumps = 1;
          s.sliding = false;
          this.addPopup(PLAYER_X, GROUND_Y - 120, '날개 구조 점프!', '#38bdf8');
          this.damagePlayer(Math.max(10, tune.hitCost - 4));
          if (s.over) return;
        }
      } else {
        if (prevY <= 2 && floorY < 0 && s.jumps === 0) {
          s.coyoteMs = 115;
        }
        s.sliding = false;
      }
    }

    // Scroll platforms, gaps, obstacles, jellies
    this.spawnCursorX -= dx;
    while (this.spawnCursorX < 1850) this.spawnNextChunk();

    for (let i = this.platforms.length - 1; i >= 0; i--) {
      this.platforms[i].x -= dx;
      if (this.platforms[i].x + this.platforms[i].w < -120) this.platforms.splice(i, 1);
    }
    for (let i = this.gaps.length - 1; i >= 0; i--) {
      this.gaps[i].x -= dx;
      if (this.gaps[i].x + this.gaps[i].w < -120) this.gaps.splice(i, 1);
    }

    const invincibleSmash = s.blastMs > 0 || s.giantMs > 0;
    const playerH = s.giantMs > 0 ? 196 : s.sliding ? 54 : 114;
    const playerHalfW = s.giantMs > 0 ? 44 : 26;
    const pBottom = Math.max(0, s.y);
    const pTop = pBottom + playerH;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.smashed) {
        o.x += o.vx * dt;
        o.yOffset = (o.yOffset ?? 0) + o.vy * dt;
        o.vy -= 900 * dt;
        o.rot += 7.5 * dt;
        if (o.x > 860 || o.x < -160) this.obstacles.splice(i, 1);
        continue;
      }
      o.x -= dx;
      if (o.x + o.w < -120) {
        this.obstacles.splice(i, 1);
        continue;
      }

      const oLeft = o.x - o.w * 0.5 + 10;
      const oRight = o.x + o.w * 0.5 - 10;
      if (PLAYER_X + playerHalfW < oLeft || PLAYER_X - playerHalfW > oRight) continue;

      const oBottom = o.kind === 'high' ? o.clearance : 0;
      const oTop = o.kind === 'high' ? o.clearance + o.h : o.h;
      if (pTop > oBottom + 9 && pBottom < oTop - 9) {
        if (invincibleSmash) {
          o.smashed = true;
          o.vx = 680 + this.random() * 220;
          o.vy = 320 + this.random() * 200;
          o.yOffset = 0;
          s.score += 35;
          this.burstSparks(o.x, GROUND_Y - (oBottom + 40), '#fde047', 10);
          this.addPopup(o.x, GROUND_Y - (oBottom + 76), '★ 격파 +35!', '#fde047');
          this.emit({ type: 'smash', stomp: true, x: o.x, y: GROUND_Y - (oBottom + 40) });
        } else {
          this.damagePlayer(tune.hitCost);
          if (s.over) return;
        }
      }
    }

    // Collect Star Jellies, Constellation Shards & Power-Ups!
    const playerCenterY = s.y + playerH * 0.52;
    const baseRadius = (s.giantMs > 0 ? 86 : 56) * this.petMagnetScale;
    const magnetRadius = (s.magnetMs > 0 || s.blastMs > 0 || s.bonusMs > 0) ? 460 : baseRadius;

    for (let i = this.jellies.length - 1; i >= 0; i--) {
      const j = this.jellies[i];
      j.x -= dx;
      if (j.x < -90) {
        this.jellies.splice(i, 1);
        continue;
      }
      const dist = Math.hypot(PLAYER_X - j.x, playerCenterY - j.y);
      if (dist < magnetRadius && dist > 36) {
        const pull = (s.magnetMs > 0 || s.blastMs > 0 || s.bonusMs > 0) ? 980 : 540;
        j.x += ((PLAYER_X - j.x) / dist) * pull * dt;
        j.y += ((playerCenterY - j.y) / dist) * pull * dt;
      }
      if (Math.hypot(PLAYER_X - j.x, playerCenterY - j.y) <= (s.giantMs > 0 ? 74 : 48)) {
        const px = j.x, py = GROUND_Y - j.y;
        this.jellies.splice(i, 1);
        s.combo += 1;

        if (j.kind === 'shard') {
          this.collectShard(px, py);
        } else if (j.kind === 'potion') {
          s.energy = Math.min(s.maxEnergy, s.energy + tune.potionHeal);
          s.score += 50;
          this.burstSparks(px, py, '#34d399', 10);
          this.addPopup(px, py - 24, `생명 +${tune.potionHeal}!`, '#7effe8');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 생명 물약 충전!', '#7effe8'] });
        } else if (j.kind === 'blast') {
          s.blastMs = Math.max(s.blastMs, 3800);
          s.score += 65;
          this.burstSparks(px, py, '#38bdf8', 12);
          this.addPopup(px, py - 24, '★ 광속 질주!', '#7dd3fc');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 광속 질주 발동!', '#7dd3fc'] });
        } else if (j.kind === 'giant') {
          s.giantMs = Math.max(s.giantMs, 4800);
          s.sliding = false;
          s.score += 65;
          this.burstSparks(px, py, '#f97316', 12);
          this.addPopup(px, py - 24, '★ 거대 우주 변신!', '#fdba74');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 거대화 파워 발동!', '#fde047'] });
        } else if (j.kind === 'magnet') {
          s.magnetMs = Math.max(s.magnetMs, 5200);
          s.score += 50;
          this.burstSparks(px, py, '#c084fc', 10);
          this.addPopup(px, py - 24, '★ 스타 자석!', '#e9d5ff');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 스타 자석 발동!', '#e9d5ff'] });
        } else if (j.kind === 'coin') {
          s.score += 30;
          this.creditCoins(1);
          this.emit({ type: 'pickup', x: px, y: py, callout: false });
        } else {
          const pts = j.kind === 'bear' ? 28 : 12;
          s.score += pts + (s.bonusMs > 0 ? 6 : 0);
          s.jellies += 1;
          s.jellyBank += j.kind === 'bear' ? 2 : 1;
          if (s.jellyBank >= 12) {
            s.jellyBank -= 12;
            this.creditCoins(1);
          }
          if (s.jellies % 3 === 1) {
            this.emit({ type: 'pickup', x: px, y: py, callout: false });
          }
        }

        if (s.score > this.best) {
          this.best = s.best = s.score;
        }
      }
    }

    // Update particles & popups
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= ms;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= ms;
      p.y -= 42 * dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
  }

  advance(ms) {
    const s = this.state;
    if (s.paused || !Number.isFinite(ms) || ms <= 0) return;
    const clamped = Math.min(ms, 50);
    if (s.over) {
      s.overMs = Math.min(5000, (s.overMs ?? 0) + clamped);
      return;
    }
    s.elapsedMs += clamped;
    s.substepMs += clamped;
    while (s.substepMs + 1e-8 >= CONFIG.engine.stepMs) {
      s.substepMs = Math.max(0, s.substepMs - CONFIG.engine.stepMs);
      this.tick(CONFIG.engine.stepMs / 1000);
      if (s.over) break;
    }
  }

  snapshot() {
    const curConst = CONSTELLATIONS[this.state.constellationIdx % CONSTELLATIONS.length];
    return {
      ...this.state,
      constellationName: curConst.name,
      obstacleCount: this.obstacles.length,
      jellyCount: this.jellies.length,
      obstacles: this.obstacles.filter(o => !o.smashed).slice(0, 5).map(o => ({ x: Math.round(o.x), w: o.w, h: o.h, kind: o.kind, clearance: o.clearance ?? 0 })),
      gaps: this.gaps.slice(0, 3).map(g => ({ x: Math.round(g.x), w: g.w })),
      specials: this.jellies.filter(j => j.kind !== 'jelly' && j.kind !== 'bear').slice(0, 6).map(j => ({ x: Math.round(j.x), y: Math.round(j.y), kind: j.kind })),
    };
  }

  exportCheckpoint() {
    const s = this.state;
    return {
      score: s.score,
      energy: Math.round(s.energy),
      maxEnergy: s.maxEnergy,
      shards: s.shards,
      constellationIdx: s.constellationIdx,
      constellations: s.constellations,
      distance: Math.round(s.distance),
      jellies: s.jellies,
      earnedCoins: s.earnedCoins,
    };
  }

  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.score) || cp.score < 0 || !Number.isSafeInteger(cp.energy) || cp.energy <= 0) {
      return false;
    }
    this.reset();
    const s = this.state;
    s.score = cp.score;
    s.best = Math.max(this.best, cp.score);
    s.maxEnergy = Number.isSafeInteger(cp.maxEnergy) && cp.maxEnergy >= 80 && cp.maxEnergy <= 200 ? cp.maxEnergy : s.maxEnergy;
    s.energy = clamp(cp.energy, 20, s.maxEnergy);
    s.shards = Number.isSafeInteger(cp.shards) ? clamp(cp.shards, 0, 4) : 0;
    s.constellationIdx = Number.isSafeInteger(cp.constellationIdx) && cp.constellationIdx >= 0 ? cp.constellationIdx % CONSTELLATIONS.length : 0;
    s.constellations = Number.isSafeInteger(cp.constellations) && cp.constellations >= 0 ? cp.constellations : 0;
    s.distance = Number.isFinite(cp.distance) && cp.distance >= 0 ? cp.distance : 0;
    s.jellies = Number.isSafeInteger(cp.jellies) && cp.jellies >= 0 ? cp.jellies : 0;
    s.earnedCoins = Number.isSafeInteger(cp.earnedCoins) && cp.earnedCoins >= 0 ? cp.earnedCoins : 0;
    s.elapsedMs = 600;
    return true;
  }
}

export class StarRunRenderer {
  constructor(ctx, arcade, profile) {
    this.art = new Art(ctx);
    this.arcade = arcade;
    this.profile = profile;
    this.time = 0;
    ensureSprites();
  }

  update(ms) { this.time += ms; }

  drawConstellationSky(constellation, litCount, isBonus) {
    const a = this.art, c = a.c;
    const boxX = isBonus ? 140 : 418;
    const boxY = isBonus ? 284 : 244;
    const boxW = isBonus ? 440 : 254;
    const boxH = isBonus ? 210 : 126;

    c.save();
    c.globalAlpha = isBonus ? 0.94 : 0.62;
    const pts = constellation.stars.map(([nx, ny]) => [boxX + nx * boxW, boxY + ny * boxH]);
    const activeRatio = isBonus ? 1 : litCount / 5;
    const litStars = Math.max(1, Math.round(pts.length * activeRatio));

    for (const [i1, i2] of constellation.edges) {
      const litEdge = isBonus || (i1 < litStars && i2 < litStars && litCount > 0);
      a.line([pts[i1], pts[i2]], litEdge ? constellation.color : '#64748b66', litEdge ? (isBonus ? 4 : 2.6) : 1.5);
    }
    pts.forEach(([sx, sy], idx) => {
      const lit = isBonus || (idx < litStars && litCount > 0);
      if (lit) a.ellipse(sx, sy, isBonus ? 14 : 9, isBonus ? 14 : 9, constellation.color + '44');
      a.star(sx, sy, lit ? (isBonus ? 11 : 7.5) : 4.5, lit ? '#fde047' : '#94a3b888', '#141026', 1.5);
    });
    if (isBonus && this.arcade.starrun.state.bannerMs <= 0) {
      a.label(`★ ${constellation.name} (${constellation.title}) ★`, 360, 254, 21, '#fde047', '#141026');
    }
    c.restore();
  }

  drawJellyItem(j) {
    const a = this.art, c = a.c;
    const x = j.x, y = GROUND_Y - j.y;
    const pulse = 1 + Math.sin(this.time / 160 + x * 0.02) * 0.08;
    if (j.kind === 'shard') {
      a.ellipse(x, y, 28 * pulse, 28 * pulse, '#fde04744');
      a.star(x, y, 22 * pulse, '#fde047', '#141026', 3.2);
      a.star(x, y, 11 * pulse, '#ffffff');
      return;
    }
    if (j.kind === 'potion') {
      a.ellipse(x, y, 26 * pulse, 26 * pulse, '#fb718544');
      a.rect(x - 16, y - 12, 32, 28, '#fb7185', 14, '#141026', 3);
      a.rect(x - 7, y - 22, 14, 10, '#fef08a', 4, '#141026', 2.4);
      a.text('♥', x, y + 2, 18, '#ffffff', 'center', 900);
      return;
    }
    if (j.kind === 'blast') {
      a.ellipse(x, y, 27 * pulse, 27 * pulse, '#38bdf844');
      a.ellipse(x, y, 20, 20, '#0ea5e9', '#141026', 3);
      a.star(x, y, 13, '#fde047', '#141026', 2);
      a.label('광속', x, y + 26, 12.5, '#7dd3fc', '#141026');
      return;
    }
    if (j.kind === 'giant') {
      a.ellipse(x, y, 27 * pulse, 27 * pulse, '#f9731644');
      a.ellipse(x, y, 20, 20, '#f97316', '#141026', 3);
      a.label('거대', x, y + 1, 13, '#ffffff', '#141026');
      return;
    }
    if (j.kind === 'magnet') {
      a.ellipse(x, y, 26 * pulse, 26 * pulse, '#c084fc44');
      a.ellipse(x, y, 19, 19, '#9333ea', '#141026', 3);
      a.label('U', x, y + 1, 17, '#fde047', '#141026');
      return;
    }
    if (j.kind === 'coin') {
      a.coin(x, y, 0.72);
      return;
    }
    if (j.kind === 'bear') {
      // Iconic Cookie Run Pink/Gold Star-Bear Jelly!
      a.ellipse(x - 10, y - 10, 6.5, 6.5, '#f472b6', '#141026', 2.2);
      a.ellipse(x + 10, y - 10, 6.5, 6.5, '#f472b6', '#141026', 2.2);
      a.ellipse(x, y, 14 * pulse, 13 * pulse, '#fb7185', '#141026', 2.6);
      a.star(x, y + 1, 6.5, '#fef08a');
      return;
    }
    // Crisp Star-Candy Jelly
    const hueCol = Math.floor(x / 60) % 3 === 0 ? '#7dd3fc' : Math.floor(x / 60) % 3 === 1 ? '#fde047' : '#f9a8d4';
    if (!drawSpriteFit(c, 'xp_gem', x, y, 28 * pulse)) {
      a.star(x, y, 12 * pulse, hueCol, '#141026', 2.2);
    }
  }

  drawObstacle(o) {
    const a = this.art, c = a.c;
    const yShift = o.smashed ? -(o.yOffset ?? 0) : 0;
    c.save();
    if (o.kind === 'high') {
      // Overhead Floating Star-Laser Gate (Slide Underneath!)
      const bottomY = GROUND_Y - o.clearance + yShift;
      const topY = Math.max(230, bottomY - o.h);
      c.translate(o.x, (topY + bottomY) * 0.5);
      if (o.smashed) c.rotate(o.rot);
      const hw = o.w * 0.5, hh = (bottomY - topY) * 0.5;
      a.rect(-hw, -hh, o.w, bottomY - topY, '#1e1b4bea', 18, '#f43f5e', 3.5);
      a.rect(-hw + 10, hh - 28, o.w - 20, 20, '#fb7185', 10, '#141026', 2.6);
      for (let sx = -hw + 22; sx <= hw - 22; sx += 32) {
        a.poly([[sx - 10, hh], [sx + 10, hh], [sx, hh + 12]], '#fde047', '#141026', 2.2);
      }
      a.label('▼ 슬라이드!', 0, hh - 42, 14, '#fef08a', '#141026');
    } else {
      const cy = GROUND_Y - o.h * 0.5 + yShift;
      c.translate(o.x, cy);
      if (o.smashed) c.rotate(o.rot);
      if (o.kind === 'tall') {
        a.poly([[-o.w * 0.48, o.h * 0.5], [-o.w * 0.16, -o.h * 0.5], [o.w * 0.22, o.h * 0.5]], '#a855f7', '#141026', 3.5);
        a.poly([[-o.w * 0.12, o.h * 0.5], [o.w * 0.2, -o.h * 0.42], [o.w * 0.5, o.h * 0.5]], '#ec4899', '#141026', 3.5);
        drawSpriteFit(c, 'meteor', 0, -o.h * 0.24, 56);
      } else {
        if (!drawSpriteFit(c, 'slime', 0, 4, 74)) {
          a.poly([[-o.w * 0.5, o.h * 0.5], [0, -o.h * 0.5], [o.w * 0.5, o.h * 0.5]], '#f43f5e', '#141026', 3.5);
        }
      }
    }
    c.restore();
  }

  drawUjuRunner(s) {
    const a = this.art, c = a.c;
    const scale = s.giantMs > 0 ? 1.56 : 0.94;
    const footY = GROUND_Y - s.y;
    const golden = s.bonusMs > 0 || s.blastMs > 0;
    const blink = s.invulnMs > 0 && s.bonusMs <= 0 && s.blastMs <= 0 && Math.floor(this.time / 70) % 2 === 0;

    c.save();
    if (blink) c.globalAlpha = 0.6;

    // Rainbow Comet Aura during Light-Speed Blast or Star-Sea Bonus Time!
    if (s.blastMs > 0 || s.bonusMs > 0) {
      for (let k = 3; k >= 1; k--) {
        const cols = ['#38bdf866', '#f472b666', '#fde04777'];
        a.ellipse(PLAYER_X - k * 32, footY - 58 * scale, (58 - k * 8) * scale, (36 - k * 4) * scale, cols[k - 1]);
      }
    }
    if (s.shield > 0) {
      a.ellipse(PLAYER_X, footY - 64 * scale, 62 * scale, 68 * scale, '#38bdf822', '#38bdf8cc', 3);
    }

    if (s.sliding && s.bonusMs <= 0) {
      // Expressive Cookie Run Low Rocket-Slide Pose!
      a.ellipse(PLAYER_X, GROUND_Y + 2, 48 * scale, 10 * scale, '#06112455');
      for (let sp = 0; sp < 3; sp++) {
        const sx = PLAYER_X - 48 - ((this.time * 0.35 + sp * 24) % 42);
        a.star(sx, GROUND_Y - 10 - sp * 7, 5.5, '#fde047');
      }
      c.save();
      c.translate(PLAYER_X + 8, footY - 30 * scale);
      c.rotate(-Math.PI * 0.43);
      const spName = golden ? 'pilot_gold' : 'pilot_jump';
      if (!drawSpriteFit(c, spName, 0, 0, 146 * scale)) {
        a.rect(-46 * scale, -22 * scale, 92 * scale, 44 * scale, '#fb7185', 22 * scale, '#141026', 3.5);
      }
      c.restore();
    } else if (s.spinMs > 0 && s.bonusMs <= 0) {
      // 2nd Jump 360-degree Star Somersault Spin!
      const prog = 1 - s.spinMs / 430;
      c.save();
      c.translate(PLAYER_X, footY - 68 * scale);
      c.rotate(prog * Math.PI * 2);
      const spName = golden ? 'pilot_gold' : 'pilot_jump';
      if (!drawSpriteFit(c, spName, 0, 0, 156 * scale)) {
        a.star(0, 0, 44 * scale, '#fde047', '#141026', 3.5);
      }
      c.restore();
    } else {
      if (s.bonusMs > 0) {
        // Golden Star-Sea Flight Wings!
        const flap = Math.sin(this.time / 85) * 14;
        a.poly([[PLAYER_X - 12, footY - 72], [PLAYER_X - 88, footY - 112 + flap], [PLAYER_X - 66, footY - 52]], '#fde047', '#141026', 3);
      }
      a.toy(PLAYER_X, footY, scale, {
        time: this.time,
        run: s.y <= 4 && s.bonusMs <= 0,
        gold: golden,
        glow: golden || s.giantMs > 0 ? 1 : 0.35,
        jump: Math.min(1, s.y / 140),
        pitch: s.bonusMs > 0 ? 0.18 : 0.06,
        hurt: s.hurtMs > 0,
        palette: this.profile.palette,
      });
    }
    c.restore();
  }

  renderControlDeck(s) {
    const a = this.art;
    const isBonus = s.bonusMs > 0;

    // Deck Backdrop Panel
    a.rect(0, 1016, 720, 264, '#0b1026f2');
    a.rect(0, 1016, 720, 5, '#fbbf24');

    // Left Thumb Button: #star-slide (x=24, y=1034, w=324, h=208)
    const slidePressed = s.slideHeld;
    const sy = 1034 + (slidePressed ? 4 : 0);
    if (!slidePressed) a.rect(27, 1041, 324, 208, '#141026aa', 32);
    a.rect(24, sy, 324, 208, slidePressed ? '#7c3aed' : '#8b5cf6', 32, slidePressed ? '#fde047' : '#141026', 4);
    a.rect(42, sy + 12, 120, 9, '#ffffff55', 4.5);
    a.poly([[186, sy + 76], [158, sy + 48], [214, sy + 48]], '#fde047', '#141026', 3);
    a.label(isBonus ? '아래로 활공' : '슬라이드', 186, sy + 124, 34, '#ffffff', '#141026');
    a.counter(isBonus ? '꾹 눌러 낮은 별젤리 수거' : '꾹 누르면 납작 숙이기!', 186, sy + 168, 280, 15.5, '#e9d5ff');

    // Right Thumb Button: #star-jump (x=372, y=1034, w=324, h=208)
    const jumpPressed = s.jumpHeld;
    const jy = 1034 + (jumpPressed ? 4 : 0);
    if (!jumpPressed) a.rect(375, 1041, 324, 208, '#141026aa', 32);
    a.rect(372, jy, 324, 208, jumpPressed ? '#d97706' : '#f59e0b', 32, jumpPressed ? '#fef08a' : '#141026', 4);
    a.rect(390, jy + 12, 120, 9, '#ffffff66', 4.5);
    a.poly([[534, jy + 42], [506, jy + 72], [562, jy + 72]], '#ffffff', '#141026', 3);
    a.label(isBonus ? '위로 비행!' : '점프 · 2단 점프', 534, jy + 124, 32, '#ffffff', '#141026');
    a.counter(isBonus ? '별바다 하늘 높이 상승!' : '공중에서 한 번 더 탭!', 534, jy + 168, 280, 15.5, '#fef9c3');
  }

  render(canHome = true) {
    const a = this.art, c = a.c;
    const g = this.arcade.starrun, s = g.state;
    const curConst = CONSTELLATIONS[s.constellationIdx % CONSTELLATIONS.length];
    const isBonus = s.bonusMs > 0;

    // 1. Starlight Galaxy / Golden Star-Sea Backdrop
    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#1e1b4b');
    }
    if (isBonus) {
      c.fillStyle = a.gradient(0, 0, 0, 1020, ['#4c1d95cc', '#be185daa', '#f59e0b88']);
      c.fillRect(0, 0, 720, 1020);
    } else {
      a.rect(0, 0, 720, 1020, '#090d2444');
    }

    // Parallax twinkling stars & constellation diagram in the sky
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 173 - Math.floor(s.distance * (1.8 + (i % 3)))) % 760 + 760) % 760 - 20;
      const sy = 235 + (i * 47) % 430;
      a.star(sx, sy, isBonus ? 5.5 : 3.5, i % 2 === 0 ? '#fde047aa' : '#7dd3fcaa');
    }
    this.drawConstellationSky(curConst, s.shards, isBonus);

    // 2. Galaxy Candy-Rail Ground & Elevated Platforms (hidden only in sky-high Bonus Time? Keep visible below for depth!)
    const scrollX = Math.floor(s.distance * 16);
    // Draw ground segments around Nebula Gaps
    a.rect(0, GROUND_Y, 720, 132, '#1e1b4b');
    let segStart = -20;
    const sortedGaps = [...g.gaps].sort((p, q) => p.x - q.x);
    for (const gap of sortedGaps) {
      if (gap.x > segStart) {
        const w = gap.x - segStart;
        a.rect(segStart, GROUND_Y, w, 34, '#38bdf8', 8, '#141026', 3.5);
        a.rect(segStart + 4, GROUND_Y + 5, Math.max(4, w - 8), 9, '#bae6fd', 4);
      }
      // Glowing nebula pit aura
      a.rect(gap.x, GROUND_Y, gap.w, 126, '#090b1a');
      a.ellipse(gap.x + gap.w * 0.5, GROUND_Y + 46, gap.w * 0.42, 16, '#c084fc33');
      segStart = gap.x + gap.w;
    }
    if (segStart < 740) {
      const w = 740 - segStart;
      a.rect(segStart, GROUND_Y, w, 34, isBonus ? '#fbbf24' : '#38bdf8', 8, '#141026', 3.5);
      a.rect(segStart + 4, GROUND_Y + 5, Math.max(4, w - 8), 9, isBonus ? '#fef08a' : '#bae6fd', 4);
    }
    for (let tx = -(scrollX % 64); tx < 740; tx += 64) {
      const inGap = sortedGaps.some(gp => tx + 20 > gp.x && tx < gp.x + gp.w);
      if (!inGap) a.star(tx + 22, GROUND_Y + 56, 7.5, '#fde04788');
    }

    // Elevated Star Platforms
    for (const p of g.platforms) {
      const py = GROUND_Y - p.elev;
      a.rect(p.x, py, p.w, 24, '#fbbf24', 12, '#141026', 3.2);
      a.rect(p.x + 10, py + 4, Math.max(8, p.w - 20), 6, '#fef9c3', 3);
    }

    // 3. Jellies, Obstacles, Uju Runner, Sparks & Score Popups
    for (const j of g.jellies) {
      if (j.x > -50 && j.x < 770) this.drawJellyItem(j);
    }
    for (const o of g.obstacles) {
      if (o.x > -120 && o.x < 840) this.drawObstacle(o);
    }
    this.drawUjuRunner(s);

    for (const sp of g.sparks) {
      c.save();
      c.globalAlpha = Math.min(1, sp.life / 180);
      a.star(sp.x, sp.y, sp.r, sp.color, '#141026', 1.6);
      c.restore();
    }
    for (const pop of g.popups) {
      c.save();
      c.globalAlpha = Math.min(1, pop.life / 220);
      a.label(pop.text, pop.x, pop.y, 19, pop.color, '#141026');
      c.restore();
    }

    // 4. Top Arcade Header + Cookie Run Energy Gauge & 5-Shard Constellation Bar
    a.home(canHome);
    a.rect(134, 29, 378, 58, '#14102644', 29);
    a.rect(131, 26, 378, 58, '#fffdf9', 29, '#f59e0b', 3.5);
    a.counter(`우주의 별빛 런 · ★ 별자리 ${s.constellations}개`, 320, 44, 344, 19, '#141026');
    a.counter(`점수 ${s.score} · 최고 ${Math.max(s.best, s.score)}점`, 320, 68, 344, 14, '#d97706');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, '#fde047');

    // Cookie Run Energy Bar + 5-Shard Tracker (placed at y=158..224 below Speech Bubble band y=92..152!)
    const ratio = clamp(s.energy / Math.max(1, s.maxEnergy), 0, 1);
    const barCol = ratio > 0.5 ? '#10b981' : ratio > 0.25 ? '#f59e0b' : '#f43f5e';
    a.rect(32, 160, 412, 34, '#0f172ae6', 17, '#141026', 3.2);
    if (ratio > 0) {
      a.rect(37, 165, Math.max(22, 402 * ratio), 24, barCol, 12);
      a.rect(44, 168, Math.max(12, 388 * ratio), 6, '#ffffff55', 3);
    }
    a.ellipse(42, 177, 19, 19, '#fb7185', '#141026', 3);
    a.text('♥', 42, 178, 18, '#ffffff', 'center', 900);
    a.label(`생명 ${Math.ceil(s.energy)}`, 238, 177, 14.5, '#ffffff', '#141026');

    // 5-Shard Constellation Pill (x=456, y=156, w=236, h=42)
    a.rect(456, 156, 236, 42, isBonus ? '#78350f' : '#1e1b4bea', 21, isBonus ? '#fde047' : curConst.color, 3);
    if (isBonus) {
      a.label(`★ 보너스 ${(s.bonusMs / 1000).toFixed(1)}초!`, 574, 177, 15.5, '#fde047', '#141026');
    } else {
      a.counter(curConst.name, 506, 177, 82, 13, '#fef08a');
      for (let idx = 0; idx < 5; idx++) {
        const lit = idx < s.shards;
        a.star(562 + idx * 24, 177, lit ? 9.5 : 7, lit ? '#fde047' : '#475569', '#141026', 1.5);
      }
    }

    // Active Power-Up Chips
    const buffs = [];
    if (s.blastMs > 0) buffs.push([`광속 ${(s.blastMs / 1000).toFixed(1)}초`, '#0284c7']);
    if (s.giantMs > 0) buffs.push([`거대화 ${(s.giantMs / 1000).toFixed(1)}초`, '#ea580c']);
    if (s.magnetMs > 0) buffs.push([`자석 ${(s.magnetMs / 1000).toFixed(1)}초`, '#7e22ce']);
    if (s.shield > 0) buffs.push(['코코 실드 ON', '#0d9488']);
    buffs.forEach(([txt, col], idx) => {
      const bx = 34 + idx * 136;
      a.rect(bx, 202, 128, 24, col, 12, '#141026', 2);
      a.text(txt, bx + 64, 214, 12, '#ffffff', 'center', 900);
    });

    if (s.bannerMs > 0 && s.bannerText) {
      a.rect(104, 232, 512, 44, '#141026e6', 22, '#fde047', 3);
      a.label(s.bannerText, 360, 254, 18.5, '#fde047', '#141026');
    }

    // 5. Dual-Thumb Cookie Run Control Deck
    this.renderControlDeck(s);

    // 6. Game Over Summary Card
    if (s.over) {
      const info = SECTOR_STORY.starrun;
      a.rect(0, 0, 720, 1280, '#141026cc');
      a.home(true);
      a.rect(72, 344, 576, 496, '#fffdf9', 34, '#141026', 4);
      a.rect(92, 362, 536, 86, s.constellations > 0 ? '#10b981' : '#f59e0b', 24, '#141026', 3.5);
      a.counter(s.constellations > 0 ? `★ 별자리 ${s.constellations}개 점등 완주!` : '우주의 별빛 런 완주!', 360, 405, 496, 29, '#ffffff');
      a.text(`이번 점수  ${s.score}점`, 360, 492, 36, '#141026', 'center', 900);
      a.text(`최고 기록  ${Math.max(s.best, s.score)}점`, 360, 540, 22, '#0284c7', 'center', 850);
      a.counter(`별젤리 ${s.jellies}개 · 완성 별자리 ${s.constellations}개 · 획득 코인 +${s.earnedCoins}`, 360, 582, 512, 16, '#059669');
      a.counter(s.constellations > 0 ? (info?.clearText ?? '★ 밤하늘 별자리가 환하게 빛나요!') : '별조각 5개를 모으면 별바다 보너스 타임이 열려요!', 360, 616, 512, 15, '#d97706');
      a.rect(132, 642, 456, 88, '#f97316', 28, '#141026', 4);
      a.label('★ 터치하여 다시 달리기!', 360, 686, 29, '#ffffff', '#141026');
      a.rect(132, 742, 456, 66, '#0284c7', 22, '#141026', 3.5);
      a.label('◀ 오락실 목록으로 돌아가기', 360, 775, 22, '#ffffff', '#141026');
    }
  }
}
