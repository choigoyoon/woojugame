import { Art, accessibleBadgeFill } from './art.js';
import { CONFIG, ageRules } from './config.js';
import { readFunRecords, writeFunRecord } from './fun-games.js';
import { drawFocusRing, gameOverRemixSpec } from './fun-renderer.js';
import { getActiveMod } from './game-mods.js';
import { getActivePet } from './progression.js';
import { drawSpriteFit, drawBg, ensureSprites } from './sprites.js';
import { SECTOR_STORY } from './story.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const GROUND_Y = 886;
export const PLAYER_X = 176;

export const STAGES = Object.freeze([
  {
    id: 0,
    name: '별사탕 구름 궤도',
    skyTint: '#0c123055',
    horizonCols: ['#1e1b4b00', '#38bdf826'],
    railTop: '#bae6fd',
    railFront: '#0ea5e9',
    railBase: '#1e1b4b',
    railJoint: '#fde047',
    platTop: '#fef9c3',
    platFront: '#f59e0b',
    spireCol: '#312e8188',
  },
  {
    id: 1,
    name: '에메랄드 오로라 성운',
    skyTint: '#042f2e58',
    horizonCols: ['#064e3b00', '#2dd4bf36'],
    railTop: '#a7f3d0',
    railFront: '#10b981',
    railBase: '#064e3b',
    railJoint: '#7effe8',
    platTop: '#ccfbf1',
    platFront: '#14b8a6',
    spireCol: '#065f4688',
  },
  {
    id: 2,
    name: '홍염 루비 태양풍',
    skyTint: '#4c051955',
    horizonCols: ['#4c051900', '#fb718538'],
    railTop: '#fecdd3',
    railFront: '#f43f5e',
    railBase: '#4c0519',
    railJoint: '#fde047',
    platTop: '#ffedd5',
    platFront: '#f97316',
    spireCol: '#88133788',
  },
  {
    id: 3,
    name: '황금 왕관 은하궁',
    skyTint: '#2e106558',
    horizonCols: ['#3b076400', '#fde04736'],
    railTop: '#fef08a',
    railFront: '#eab308',
    railBase: '#2e1065',
    railJoint: '#f472b6',
    platTop: '#fae8ff',
    platFront: '#c084fc',
    spireCol: '#581c8788',
  },
]);

export const SHARD_COLORS = Object.freeze(['#fb7185', '#fbbf24', '#34d399', '#38bdf8', '#c084fc']);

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

const CHUNK_IDS = Object.freeze([
  'low_arc',
  'slide_gate',
  'double_low',
  'tall_spire',
  'two_tier_bridge',
  'jump_to_slide',
  'long_tunnel',
  'spring_chasm',
  'slide_to_double',
  'three_tier_stairs',
  'moving_drone',
  'twin_gap_islands',
  'upper_slide_deck',
  'bear_parade',
  'zigzag_slalom',
  'constellation_shrine',
]);

export class StarRun {
  constructor(profile, random = Math.random) {
    this.profile = profile;
    this.random = random;
    this.events = [];
    this.jellies = [];
    this.obstacles = [];
    this.platforms = [];
    this.springs = [];
    this.gaps = [];
    this.sparks = [];
    this.popups = [];
    this.chunkBag = [];
    const rec = readFunRecords(profile).starrun ?? { best: 0, maxConstellations: 0 };
    this.best = rec.best ?? 0;
    this.maxConstellations = rec.maxConstellations ?? 0;
    this.reset();
  }

  bandTuning() {
    const id = ageRules(this.profile).id;
    if (id === '7-8') {
      return { baseSpeed: 404, maxSpeed: 540, maxEnergy: 142, drainPerSec: 1.8, hitCost: 12, potionHeal: 34 };
    }
    if (id === '11') {
      return { baseSpeed: 482, maxSpeed: 650, maxEnergy: 122, drainPerSec: 2.5, hitCost: 16, potionHeal: 26 };
    }
    return { baseSpeed: 444, maxSpeed: 598, maxEnergy: 130, drainPerSec: 2.15, hitCost: 14, potionHeal: 30 };
  }

  reset() {
    this.events.length = 0;
    this.jellies.length = 0;
    this.obstacles.length = 0;
    this.platforms.length = 0;
    this.springs.length = 0;
    this.gaps.length = 0;
    this.sparks.length = 0;
    this.popups.length = 0;
    this.chunkBag.length = 0;
    const tune = this.bandTuning();
    const pet = getActivePet(this.profile);
    this.petMagnetScale = pet === 'coco' ? 1.45 : 1;
    this.state = {
      paused: true,
      over: false,
      overMs: 0,
      stage: 0,
      y: 0,
      vy: 0,
      onGround: true,
      floorY: 0,
      jumps: 0,
      coyoteMs: 120,
      jumpBufferMs: 0,
      spinMs: 0,
      squashMs: 0,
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
      partyMs: 0,
      petCooldownMs: 7500,
      petDashMs: 0,
      petDashX: 0,
      petDashY: 0,
      invulnMs: 0,
      hurtMs: 0,
      bannerText: '★ STAGE 1 · 별사탕 구름 궤도 출격!',
      bannerMs: 2200,
      score: 0,
      best: this.best,
      distance: 0,
      jellies: 0,
      bearCount: 0,
      jellyBank: 0,
      earnedCoins: 0,
      combo: 0,
      speed: tune.baseSpeed,
      substepMs: 0,
      elapsedMs: 0,
    };
    this.spawnCursorX = 520;
    this.chunksSpawned = 0;
    this.nextShardIn = 1;
    this.nextPowerIn = 2;
    this.seedOpeningTrack();
  }

  setPaused(p) { this.state.paused = Boolean(p); }
  restart() { this.reset(); this.state.paused = false; return true; }
  takeEvents() { return this.events.splice(0); }
  emit(e) { if (this.events.length < 64) this.events.push(e); }

  addPopup(x, y, text, color = '#fde047') {
    if (this.popups.length < 20) {
      this.popups.push({ x, y, text, color, life: 740, maxLife: 740 });
    }
  }

  burstSparks(x, y, color = '#fde047', count = 8) {
    for (let i = 0; i < count && this.sparks.length < 84; i++) {
      const ang = (Math.PI * 2 * i) / count + this.random() * 0.4;
      const spd = 115 + this.random() * 185;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 42,
        r: 4 + this.random() * 4.5,
        color,
        life: 360 + this.random() * 180,
      });
    }
  }

  pushJelly(x, y, kind = 'jelly') {
    const finalKind = (kind === 'jelly' && this.state.partyMs > 0) ? 'bear' : kind;
    this.jellies.push({ x, y, baseY: y, kind: finalKind });
  }

  pushRunwayJellies(startX, endX, elev = 0) {
    for (let jx = startX; jx <= endX - 28; jx += 44) {
      this.pushJelly(jx, elev + 36, 'jelly');
    }
  }

  seedOpeningTrack() {
    // Musical Cookie Run opening ribbon with Bear Jellies + 1st Constellation Star Shard!
    for (let i = 0; i < 9; i++) {
      const kind = i === 6 ? 'shard' : (i === 3 || i === 7 ? 'gold_bear' : 'jelly');
      this.pushJelly(284 + i * 42, 38 + Math.sin(i * 0.5) * 26, kind);
    }
    this.spawnCursorX = 690;
    while (this.spawnCursorX < 2100) this.spawnNextChunk();
  }

  executeFirstJump() {
    const s = this.state;
    s.sliding = false;
    s.onGround = false;
    s.jumps = 1;
    s.coyoteMs = 0;
    s.jumpBufferMs = 0;
    s.vy = 838;
    s.y = Math.max(s.y, s.floorY + 2);
    this.burstSparks(PLAYER_X, GROUND_Y - s.floorY - 6, '#7dd3fc', 6);
    this.emit({ type: 'jump', noteIndex: s.combo % 8, x: PLAYER_X, y: GROUND_Y - s.y });
  }

  jump() {
    const s = this.state;
    if (s.paused || s.over) return false;
    s.jumpHeld = true;
    if (s.bonusMs > 0) {
      s.vy = 350;
      this.emit({ type: 'jump', noteIndex: 4, x: PLAYER_X, y: GROUND_Y - s.y });
      return true;
    }
    const mod = getActiveMod(this.profile, 'starrun');
    const maxJumps = mod?.rules?.[0] === 1 ? 3 : 2;
    const spawnBearOnJump = mod?.rules?.[0] === 2;
    const canFirstJump = s.jumps === 0 && (s.onGround || s.coyoteMs > 0);
    if (canFirstJump) {
      this.executeFirstJump();
      if (spawnBearOnJump) this.pushJelly(PLAYER_X + 156, s.y + 88, 'bear');
      return true;
    }
    if (s.jumps < maxJumps) {
      s.sliding = false;
      s.onGround = false;
      s.jumps += 1;
      s.jumpBufferMs = 0;
      s.vy = s.jumps >= 3 ? 820 : 795;
      s.spinMs = 430;
      this.burstSparks(PLAYER_X, GROUND_Y - s.y - 44, '#fde047', 10);
      this.addPopup(PLAYER_X + 18, GROUND_Y - s.y - 96, s.jumps >= 3 ? '★ 3단 슈퍼점프!' : '2단 점프!', '#7effe8');
      if (spawnBearOnJump) this.pushJelly(PLAYER_X + 156, s.y + 102, 'wing_bear');
      this.emit({ type: 'jump', noteIndex: 6, bonus: true, x: PLAYER_X, y: GROUND_Y - s.y });
      return true;
    }
    // Pre-landing Jump Input Buffer: pressing jump right before touchdown queues an instant frame-perfect jump!
    s.jumpBufferMs = 135;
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
      if (!s.onGround && s.vy > -680) {
        // Crisp Cookie Run Air-to-Slide Fast-Fall Cancel!
        s.vy = -720;
        s.spinMs = 0;
      }
      s.sliding = s.onGround && s.giantMs <= 0;
      if (!prev && s.sliding) {
        this.burstSparks(PLAYER_X - 24, GROUND_Y - s.y - 8, '#c084fc', 6);
        this.emit({ type: 'turn', x: PLAYER_X, y: GROUND_Y - s.y - 22 });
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

  activateBearJellyParty(px, py) {
    const s = this.state;
    s.partyMs = Math.max(s.partyMs, 5500);
    let morphed = 0;
    for (const j of this.jellies) {
      if (j.kind === 'jelly' && j.x > PLAYER_X - 40) {
        j.kind = morphed % 2 === 0 ? 'bear' : 'gold_bear';
        morphed += 1;
      }
    }
    this.burstSparks(px, py, '#f472b6', 14);
    this.addPopup(px, py - 26, '★ 별곰젤리 파티!', '#f9a8d4');
    this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 왕곰 별젤리 파티 발동!', '#f9a8d4'] });
  }

  triggerPetActiveSkill() {
    const s = this.state;
    if (s.bonusMs > 0 || s.over) return false;
    const pet = getActivePet(this.profile);
    s.petDashMs = 1150;
    s.petDashX = PLAYER_X + 180;
    s.petDashY = s.y + 84;

    if (pet === 'coco') {
      // Coco zaps the nearest upcoming obstacle into 3 Golden Star Coins!
      const target = this.obstacles.find(o => !o.smashed && o.x > PLAYER_X + 40 && o.x < 690);
      if (target) {
        target.smashed = true;
        target.vx = 620;
        target.vy = 340;
        target.yOffset = 0;
        const cy = target.kind === 'high' ? target.clearance + 24 : 44;
        for (let k = -1; k <= 1; k++) {
          this.pushJelly(target.x + k * 28, cy + Math.abs(k) * 14, 'coin');
        }
        s.petDashX = target.x;
        s.petDashY = cy;
        this.burstSparks(target.x, GROUND_Y - cy, '#38bdf8', 12);
        this.addPopup(target.x, GROUND_Y - cy - 36, '코코 코인 변환!', '#7dd3fc');
        this.emit({ type: 'shield-block', x: target.x, y: GROUND_Y - cy });
        s.petCooldownMs = 9500;
        return true;
      }
    }

    if (pet === 'goldbot') {
      // Golden Starbot drops a Mini Life Potion + 3 Star Coins right ahead!
      const dropX = PLAYER_X + 210;
      const dropY = Math.max(40, s.y + 42);
      this.pushJelly(dropX, dropY, 'mini_potion');
      this.pushJelly(dropX + 38, dropY + 18, 'coin');
      this.pushJelly(dropX + 74, dropY, 'coin');
      this.burstSparks(dropX, GROUND_Y - dropY, '#fde047', 12);
      this.addPopup(dropX, GROUND_Y - dropY - 30, '스타봇 생명·코인 보급!', '#fde047');
      this.emit({ type: 'power-up', x: dropX, y: GROUND_Y - dropY });
      s.petCooldownMs = 9200;
      return true;
    }

    // Pico (or Star-Drone default assist): transforms upcoming ordinary jellies into Golden Bear Jellies!
    let count = 0;
    for (const j of this.jellies) {
      if (j.kind === 'jelly' && j.x > PLAYER_X + 30 && j.x < 680 && count < (pet === 'pico' ? 9 : 5)) {
        j.kind = count % 3 === 0 ? 'wing_bear' : 'gold_bear';
        count += 1;
      }
    }
    if (count > 0) {
      const label = pet === 'pico' ? '피코 별곰젤리 마법!' : '스타비 별젤리 반짝!';
      this.burstSparks(PLAYER_X + 160, GROUND_Y - s.y - 70, '#2dd4bf', 10);
      this.addPopup(PLAYER_X + 160, GROUND_Y - s.y - 102, label, '#7effe8');
      s.petCooldownMs = pet === 'pico' ? 8400 : 11000;
      return true;
    }
    s.petCooldownMs = 3500;
    return false;
  }

  collectShard(px, py) {
    const s = this.state;
    if (s.bonusMs > 0) {
      s.score += 70;
      this.creditCoins(2);
      return;
    }
    const shardColor = SHARD_COLORS[s.shards % SHARD_COLORS.length];
    s.shards = Math.min(5, s.shards + 1);
    s.score += 85;
    this.burstSparks(px, py, shardColor, 14);
    if (s.shards >= 5) {
      this.triggerBonusTime();
    } else {
      const cname = CONSTELLATIONS[s.constellationIdx % CONSTELLATIONS.length].name;
      this.addPopup(px, py - 24, `★ 별조각 ${s.shards}/5!`, '#fde047');
      this.emit({ type: 'word', x: px, y: py, callout: [`★ ${cname} 별조각 ${s.shards}/5`, '#fde047'] });
    }
  }

  spawnBonusSkyFormations(curConst) {
    let cursor = PLAYER_X + 220;
    // Formation 1: Giant Constellation-Shaped Winged Bear Jelly Diagram in the Sky!
    for (const [nx, ny] of curConst.stars) {
      const sx = cursor + nx * 420;
      const sy = 190 + (1 - ny) * 290;
      this.pushJelly(sx, sy, 'wing_bear');
      this.pushJelly(sx + 22, sy, 'gold_bear');
    }
    cursor += 500;

    // Formation 2: Double-Helix Rainbow Star-Bear & Coin Ribbon!
    for (let i = 0; i < 18; i++) {
      const rx = cursor + i * 58;
      const w1 = 325 + Math.sin(i * 0.52) * 135;
      const w2 = 325 - Math.sin(i * 0.52) * 135;
      this.pushJelly(rx, w1, i % 3 === 0 ? 'bear' : 'gold_bear');
      this.pushJelly(rx, w2, i % 4 === 0 ? 'coin' : 'jelly');
    }
    cursor += 18 * 58 + 110;

    // Formation 3: Heart / Crown Finale Cluster + Bonus Mini Potion!
    const crownOffsets = [
      [0, 260], [42, 340], [84, 290], [126, 380], [168, 290], [210, 340], [252, 260],
      [42, 240], [126, 240], [210, 240],
    ];
    for (const [ox, oy] of crownOffsets) {
      this.pushJelly(cursor + ox, oy, oy >= 340 ? 'wing_bear' : 'bear');
    }
    this.pushJelly(cursor + 310, 310, 'mini_potion');
    this.spawnCursorX = cursor + 520;
  }

  triggerBonusTime() {
    const s = this.state;
    const curConst = CONSTELLATIONS[s.constellationIdx % CONSTELLATIONS.length];
    s.shards = 0;
    s.constellations += 1;
    s.bonusMs = 7000;
    s.invulnMs = Math.max(s.invulnMs, 7600);
    s.sliding = false;
    s.onGround = false;
    s.jumps = 0;
    s.vy = 230;
    s.y = Math.max(s.y, 265);
    s.energy = Math.min(s.maxEnergy, s.energy + 26);
    s.score += 350;
    const petBonus = getActivePet(this.profile) === 'goldbot' ? 5 : 0;
    const coins = 15 + petBonus;
    this.creditCoins(coins);

    s.bannerText = `★ ${curConst.name} (${curConst.title}) 완성! 별바다 보너스 타임!`;
    s.bannerMs = 3400;

    this.obstacles.length = 0;
    this.gaps.length = 0;
    this.springs.length = 0;
    this.jellies = this.jellies.filter(j => j.x < PLAYER_X);
    this.spawnBonusSkyFormations(curConst);

    this.best = s.best = Math.max(this.best, s.score);
    this.maxConstellations = Math.max(this.maxConstellations, s.constellations);
    writeFunRecord(this.profile, 'starrun', { best: this.best, maxConstellations: this.maxConstellations });

    this.burstSparks(PLAYER_X + 40, GROUND_Y - 265, curConst.color, 20);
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
      const pool = ['jelly_party', 'blast', 'giant', 'magnet', 'mini_potion'];
      return pool[Math.floor(this.random() * pool.length) % pool.length];
    }
    return 'wing_bear';
  }

  nextChunkId() {
    this.chunksSpawned += 1;
    // Guarantee clean tutorial cadence on first 3 chunks (Single Jump -> Plasma Slide -> 2-Floor Bridge)
    if (this.chunksSpawned === 1) return 'low_arc';
    if (this.chunksSpawned === 2) return 'slide_gate';
    if (this.chunksSpawned === 3) return 'two_tier_bridge';

    if (this.chunkBag.length === 0) {
      const pool = [...CHUNK_IDS];
      for (let i = pool.length - 1; i > 0; i--) {
        const k = Math.floor(this.random() * (i + 1)) % (i + 1);
        const tmp = pool[i];
        pool[i] = pool[k];
        pool[k] = tmp;
      }
      this.chunkBag.push(...pool);
    }
    return this.chunkBag.pop();
  }

  spawnCustomModChunk(mod) {
    let x = Math.max(this.spawnCursorX, 740);
    this.pushRunwayJellies(x, x + 72, 0);
    x += 72;
    for (let i = 0; i < mod.grid.length; i++) {
      const tile = mod.grid[i];
      const tx = x + i * 112;
      if (tile === 1) {
        this.obstacles.push({ x: tx, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
        this.pushJelly(tx - 32, 92, 'jelly');
        this.pushJelly(tx, 134, 'gold_bear');
        this.pushJelly(tx + 32, 92, 'jelly');
      } else if (tile === 2) {
        this.obstacles.push({ x: tx, w: 102, h: 215, clearance: 80, kind: 'high', variant: 'plasma', smashed: false, vx: 0, vy: 0, rot: 0 });
        this.pushJelly(tx - 24, 34, 'bear');
        this.pushJelly(tx + 24, 34, 'bear');
      } else if (tile === 3) {
        this.springs.push({ x: tx - 24, elev: 0, bounceMs: 0 });
        this.pushJelly(tx + 24, 185, 'wing_bear');
        this.pushJelly(tx + 62, 235, 'wing_bear');
      } else if (tile === 4) {
        this.platforms.push({ x: tx - 46, w: 104, elev: 126 });
        this.pushJelly(tx - 18, 164, 'gold_bear');
        this.pushJelly(tx + 20, 164, 'bear');
      } else if (tile === 5) {
        this.pushJelly(tx, 76, i % 3 === 0 ? this.pickSpecialItem() : 'wing_bear');
        this.pushJelly(tx + 34, 42, 'bear');
      } else {
        this.pushJelly(tx, 36, 'jelly');
      }
    }
    this.spawnCursorX = x + mod.grid.length * 112 + 80;
  }

  spawnNextChunk() {
    const mod = getActiveMod(this.profile, 'starrun');
    if (mod && this.chunksSpawned % 2 === 0 && mod.grid.some(v => v > 0)) {
      this.chunksSpawned += 1;
      this.spawnCustomModChunk(mod);
      return;
    }
    let x = Math.max(this.spawnCursorX, 740);
    const id = this.nextChunkId();

    // Seamless ground jelly lead-in so there is NEVER dead empty floor!
    this.pushRunwayJellies(x, x + 96, 0);
    x += 96;

    if (id === 'low_arc') {
      const obsX = x + 132;
      this.obstacles.push({ x: obsX, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -3; i <= 3; i++) {
        const jy = 38 + Math.cos((i / 3) * (Math.PI * 0.5)) * 114;
        this.pushJelly(obsX + i * 36, jy, i === 0 ? this.pickSpecialItem() : 'jelly');
      }
      x = obsX + 160;
    } else if (id === 'double_low') {
      for (let hIdx = 0; hIdx < 2; hIdx++) {
        const obsX = x + 118 + hIdx * 244;
        this.obstacles.push({ x: obsX, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
        for (let i = -2; i <= 2; i++) {
          const jy = 38 + Math.cos((i / 2) * (Math.PI * 0.5)) * 108;
          const kind = (hIdx === 1 && i === 0) ? this.pickSpecialItem() : (i === 0 ? 'gold_bear' : 'jelly');
          this.pushJelly(obsX + i * 36, jy, kind);
        }
      }
      x += 500;
    } else if (id === 'slide_gate') {
      const gateX = x + 150;
      this.obstacles.push({ x: gateX, w: 152, h: 220, clearance: 80, kind: 'high', variant: 'plasma', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -3; i <= 3; i++) {
        this.pushJelly(gateX + i * 36, 34, i === 1 ? this.pickSpecialItem() : (Math.abs(i) === 2 ? 'gold_bear' : 'jelly'));
      }
      x = gateX + 170;
    } else if (id === 'long_tunnel') {
      const gateX = x + 210;
      this.obstacles.push({ x: gateX, w: 268, h: 225, clearance: 80, kind: 'high', variant: 'crystal', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -4; i <= 4; i++) {
        const kind = i === 0 ? this.pickSpecialItem() : (i % 2 === 0 ? 'bear' : 'gold_bear');
        this.pushJelly(gateX + i * 34, 34, kind);
      }
      x = gateX + 225;
    } else if (id === 'tall_spire') {
      const obsX = x + 168;
      this.obstacles.push({ x: obsX, w: 64, h: 126, kind: 'tall', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -4; i <= 4; i++) {
        const jy = 42 + Math.cos((i / 4) * (Math.PI * 0.5)) * 204;
        const kind = i === 0 ? this.pickSpecialItem() : (Math.abs(i) <= 1 ? 'wing_bear' : 'jelly');
        this.pushJelly(obsX + i * 36, jy, kind);
      }
      x = obsX + 200;
    } else if (id === 'jump_to_slide') {
      const firstX = x + 122;
      this.obstacles.push({ x: firstX, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -2; i <= 2; i++) {
        this.pushJelly(firstX + i * 35, 38 + Math.cos((i / 2) * (Math.PI * 0.5)) * 108, i === 0 ? 'gold_bear' : 'jelly');
      }
      const secondX = firstX + 272;
      this.obstacles.push({ x: secondX, w: 148, h: 215, clearance: 80, kind: 'high', variant: 'plasma', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -2; i <= 2; i++) {
        this.pushJelly(secondX + i * 36, 34, i === 1 ? this.pickSpecialItem() : 'bear');
      }
      x = secondX + 168;
    } else if (id === 'slide_to_double') {
      const gateX = x + 136;
      this.obstacles.push({ x: gateX, w: 138, h: 215, clearance: 80, kind: 'high', variant: 'crystal', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -2; i <= 2; i++) this.pushJelly(gateX + i * 34, 34, 'jelly');
      const tallX = gateX + 286;
      this.obstacles.push({ x: tallX, w: 64, h: 126, kind: 'tall', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -3; i <= 3; i++) {
        const jy = 42 + Math.cos((i / 3) * (Math.PI * 0.5)) * 198;
        this.pushJelly(tallX + i * 38, jy, i === 0 ? this.pickSpecialItem() : 'wing_bear');
      }
      x = tallX + 190;
    } else if (id === 'two_tier_bridge') {
      const platX = x + 80, platW = 310, elev = 132;
      this.platforms.push({ x: platX, w: platW, elev });
      // Guiding jump-up jellies
      this.pushJelly(platX - 36, 78, 'jelly');
      this.pushJelly(platX - 6, 126, 'gold_bear');
      for (let i = 0; i < 7; i++) {
        const kind = i === 5 ? this.pickSpecialItem() : (i % 2 === 0 ? 'bear' : 'gold_bear');
        this.pushJelly(platX + 26 + i * 43, elev + 38, kind);
      }
      // Lower route has jellies + 1 hurdle
      this.obstacles.push({ x: platX + 155, w: 54, h: 66, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      this.pushJelly(platX + 60, 36, 'jelly');
      this.pushJelly(platX + 250, 36, 'jelly');
      x = platX + platW + 110;
    } else if (id === 'three_tier_stairs') {
      // Iconic Cookie Run 3-Floor Sky Staircase!
      const tiers = [
        { dx: 60, w: 170, elev: 112 },
        { dx: 250, w: 170, elev: 214 },
        { dx: 440, w: 210, elev: 312 },
      ];
      for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
        const t = tiers[tIdx];
        const px = x + t.dx;
        this.platforms.push({ x: px, w: t.w, elev: t.elev });
        for (let k = 0; k < 4; k++) {
          const isPrize = tIdx === 2 && k === 2;
          const kind = isPrize ? this.pickSpecialItem() : (tIdx === 2 ? 'wing_bear' : 'gold_bear');
          this.pushJelly(px + 24 + k * 42, t.elev + 38, kind);
        }
      }
      this.pushRunwayJellies(x + 60, x + 620, 0);
      x += 710;
    } else if (id === 'spring_chasm') {
      // Star Spring Trampoline launching Uju across a huge Nebula Chasm!
      const springX = x + 84;
      const gapStart = springX + 42, gapW = 286;
      this.springs.push({ x: springX, elev: 0, bounceMs: 0 });
      this.gaps.push({ x: gapStart, w: gapW });
      const mid = gapStart + gapW * 0.5;
      for (let i = -4; i <= 4; i++) {
        const jy = 58 + Math.cos((i / 4) * (Math.PI * 0.5)) * 250;
        const kind = i === 0 ? this.pickSpecialItem() : (Math.abs(i) <= 2 ? 'wing_bear' : 'bear');
        this.pushJelly(mid + i * 38, jy, kind);
      }
      x = gapStart + gapW + 130;
    } else if (id === 'twin_gap_islands') {
      const g1 = x + 90;
      this.gaps.push({ x: g1, w: 146 });
      for (let i = -2; i <= 2; i++) {
        this.pushJelly(g1 + 73 + i * 34, 44 + Math.cos((i / 2) * (Math.PI * 0.5)) * 138, 'gold_bear');
      }
      // Elevated stepping-stone island between gaps!
      const islandX = g1 + 146;
      this.platforms.push({ x: islandX + 12, w: 136, elev: 108 });
      this.pushJelly(islandX + 46, 148, 'bear');
      this.pushJelly(islandX + 98, 148, this.pickSpecialItem());
      const g2 = islandX + 160;
      this.gaps.push({ x: g2, w: 146 });
      for (let i = -2; i <= 2; i++) {
        this.pushJelly(g2 + 73 + i * 34, 44 + Math.cos((i / 2) * (Math.PI * 0.5)) * 148, 'wing_bear');
      }
      x = g2 + 146 + 115;
    } else if (id === 'moving_drone') {
      // Hovering UFO Patrol Drone at mid-air: duck underneath OR double-jump high over it!
      const droneX = x + 170;
      this.obstacles.push({
        x: droneX,
        w: 92,
        h: 72,
        clearance: 84,
        baseClearance: 84,
        phase: this.random() * Math.PI * 2,
        kind: 'drone',
        smashed: false,
        vx: 0,
        vy: 0,
        rot: 0,
      });
      // Lower slide jelly line + Upper double-jump bear arc!
      for (let i = -2; i <= 2; i++) {
        this.pushJelly(droneX + i * 36, 34, 'jelly');
        this.pushJelly(droneX + i * 38, 188 + Math.cos((i / 2) * (Math.PI * 0.5)) * 68, i === 0 ? this.pickSpecialItem() : 'wing_bear');
      }
      x = droneX + 190;
    } else if (id === 'upper_slide_deck') {
      // 2nd-floor platform WITH an overhead laser gate on the 2nd floor (Jump up -> Slide on 2nd floor!)
      const platX = x + 80, platW = 340, elev = 124;
      this.platforms.push({ x: platX, w: platW, elev });
      this.obstacles.push({ x: platX + 205, w: 132, h: 165, clearance: elev + 78, kind: 'high', variant: 'plasma', smashed: false, vx: 0, vy: 0, rot: 0 });
      this.pushJelly(platX - 30, 82, 'jelly');
      for (let i = 0; i < 7; i++) {
        this.pushJelly(platX + 26 + i * 46, elev + 34, i === 4 ? this.pickSpecialItem() : 'bear');
      }
      this.pushRunwayJellies(platX + 20, platX + platW - 20, 0);
      x = platX + platW + 110;
    } else if (id === 'bear_parade') {
      // Pure Cookie Run Dopamine S-Wave Bear Jelly Fiesta!
      for (let i = 0; i < 11; i++) {
        const jx = x + 36 + i * 42;
        const jy = 92 + Math.sin(i * 0.65) * 56;
        const kind = i === 5 ? this.pickSpecialItem() : (i % 3 === 0 ? 'wing_bear' : (i % 2 === 0 ? 'bear' : 'gold_bear'));
        this.pushJelly(jx, jy, kind);
      }
      x += 510;
    } else if (id === 'zigzag_slalom') {
      const g1 = x + 120;
      this.obstacles.push({ x: g1, w: 118, h: 210, clearance: 80, kind: 'high', variant: 'plasma', smashed: false, vx: 0, vy: 0, rot: 0 });
      this.pushJelly(g1 - 32, 34, 'gold_bear');
      this.pushJelly(g1 + 12, 34, 'gold_bear');
      const midLow = g1 + 235;
      this.obstacles.push({ x: midLow, w: 52, h: 64, kind: 'low', smashed: false, vx: 0, vy: 0, rot: 0 });
      for (let i = -2; i <= 2; i++) {
        this.pushJelly(midLow + i * 34, 38 + Math.cos((i / 2) * (Math.PI * 0.5)) * 106, i === 0 ? this.pickSpecialItem() : 'jelly');
      }
      x = midLow + 170;
    } else {
      // constellation_shrine: Reward Shrine Arch with Star Shard + Bear Jellies!
      const platX = x + 90, platW = 240, elev = 122;
      this.platforms.push({ x: platX, w: platW, elev });
      this.springs.push({ x: x + 42, elev: 0, bounceMs: 0 });
      for (let i = 0; i < 5; i++) {
        this.pushJelly(platX + 28 + i * 46, elev + 44, i === 2 ? 'shard' : 'wing_bear');
      }
      this.pushJelly(platX + 120, 38, 'mini_potion');
      x = platX + platW + 120;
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
      s.invulnMs = 1300;
      this.burstSparks(PLAYER_X, GROUND_Y - s.y - 54, '#38bdf8', 14);
      this.addPopup(PLAYER_X, GROUND_Y - s.y - 95, '코코 실드 방어!', '#7effe8');
      this.emit({ type: 'shield-block', x: PLAYER_X, y: GROUND_Y - s.y - 45 });
      return;
    }
    const mod = getActiveMod(this.profile, 'starrun');
    const hitRule = mod?.rules?.[1] ?? 0;
    const actualCost = hitRule === 1 ? Math.max(4, Math.ceil(cost * 0.5)) : cost;
    s.invulnMs = 1200;
    s.hurtMs = 420;
    s.combo = 0;
    s.energy = Math.max(0, s.energy - actualCost);
    if (hitRule === 1 && s.energy > 0) {
      s.vy = 720;
      s.y = Math.max(s.y, 12);
      s.onGround = false;
      this.addPopup(PLAYER_X, GROUND_Y - s.y - 116, '★ 반동 도약!', '#7effe8');
    } else if (hitRule === 2 && s.energy > 0) {
      s.magnetMs = Math.max(s.magnetMs, 3200);
      this.addPopup(PLAYER_X, GROUND_Y - s.y - 116, '★ 자석 보호파!', '#e9d5ff');
    }
    this.addPopup(PLAYER_X, GROUND_Y - s.y - 90, `-${actualCost}`, '#fb7185');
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

    s.invulnMs = Math.max(0, s.invulnMs - ms);
    s.hurtMs = Math.max(0, s.hurtMs - ms);
    s.spinMs = Math.max(0, s.spinMs - ms);
    s.squashMs = Math.max(0, s.squashMs - ms);
    s.coyoteMs = Math.max(0, s.coyoteMs - ms);
    s.jumpBufferMs = Math.max(0, s.jumpBufferMs - ms);
    s.bannerMs = Math.max(0, s.bannerMs - ms);
    s.blastMs = Math.max(0, s.blastMs - ms);
    s.giantMs = Math.max(0, s.giantMs - ms);
    s.magnetMs = Math.max(0, s.magnetMs - ms);
    s.partyMs = Math.max(0, s.partyMs - ms);
    s.petDashMs = Math.max(0, s.petDashMs - ms);

    // Active Cookie Run Companion Pet Skill Loop!
    if (s.bonusMs <= 0) {
      s.petCooldownMs -= ms;
      if (s.petCooldownMs <= 0) {
        this.triggerPetActiveSkill();
      }
    }

    const wasBonus = s.bonusMs > 0;
    s.bonusMs = Math.max(0, s.bonusMs - ms);
    if (wasBonus && s.bonusMs <= 0) {
      // Advance Constellation AND transition into the next Cosmic Biome Stage!
      s.constellationIdx = (s.constellationIdx + 1) % CONSTELLATIONS.length;
      s.stage = (s.stage + 1) % STAGES.length;
      const nextStage = STAGES[s.stage];
      const nextConst = CONSTELLATIONS[s.constellationIdx];
      s.invulnMs = Math.max(s.invulnMs, 1600);
      s.vy = 0;
      s.bannerText = `★ STAGE ${s.stage + 1} · ${nextStage.name} (목표: ${nextConst.name})`;
      s.bannerMs = 2800;
    }

    const mod = getActiveMod(this.profile, 'starrun');
    const physRule = mod?.rules?.[2] ?? 0;
    const stageBonus = s.stage * 14;
    const speedMult = (s.bonusMs > 0 ? 1.56 : s.blastMs > 0 ? 1.74 : 1) * (physRule === 2 ? 1.18 : 1);
    const ramp = Math.min(tune.maxSpeed - tune.baseSpeed, s.distance * 0.012 + stageBonus);
    s.speed = (tune.baseSpeed + ramp) * speedMult;
    const dx = s.speed * dt;
    s.distance += dx * 0.06;

    // Gentle Cookie Run Energy drain (paused during Star-Sea Bonus Time)
    if (s.bonusMs <= 0) {
      s.energy = Math.max(0, s.energy - tune.drainPerSec * dt);
      if (s.energy <= 0) {
        this.finishRun();
        return;
      }
    }

    // Vertical physics: Sky flight vs Multi-Tier Platform + Spring + Buffered Jump + Air-to-Slide!
    const prevY = s.y;
    if (s.bonusMs > 0) {
      const flyDir = s.jumpHeld ? 1.05 : s.slideHeld ? -1.15 : -0.3;
      s.vy = clamp(s.vy + flyDir * 1480 * dt, -370, 390);
      s.y = clamp(s.y + s.vy * dt, 155, 520);
      s.onGround = false;
      s.sliding = false;
    } else {
      const overGap = this.gaps.some(g => PLAYER_X > g.x + 18 && PLAYER_X < g.x + g.w - 18);
      let floorY = overGap ? -170 : 0;

      for (const p of this.platforms) {
        if (PLAYER_X >= p.x - 16 && PLAYER_X <= p.x + p.w + 16 && prevY >= p.elev - 16 && s.vy <= 0) {
          floorY = Math.max(floorY, p.elev);
        }
      }
      s.floorY = Math.max(0, floorY);

      if (s.y > floorY || s.vy > 0) {
        s.onGround = false;
        const grav = physRule === 1 ? 1580 : 2340;
        s.vy -= grav * dt;
        s.y += s.vy * dt;
      }

      if (s.y <= floorY) {
        if (floorY >= 0) {
          const landedFromAir = prevY > floorY + 12;
          s.y = floorY;
          s.vy = 0;
          s.onGround = true;
          s.jumps = 0;
          s.coyoteMs = 120;
          if (landedFromAir) {
            s.squashMs = 150;
            this.emit({ type: 'land', x: PLAYER_X, y: GROUND_Y - s.y });
          }
          // Execute pre-buffered jump immediately on touchdown!
          if (s.jumpBufferMs > 0) {
            this.executeFirstJump();
          } else {
            s.sliding = s.slideHeld && s.giantMs <= 0;
          }
        } else if (s.y <= -95) {
          // Friendly Winged Rescue Bounce out of Nebula Chasm!
          s.y = 20;
          s.vy = 845;
          s.onGround = false;
          s.jumps = 1;
          s.sliding = false;
          this.addPopup(PLAYER_X, GROUND_Y - 120, '날개 구조 점프!', '#38bdf8');
          this.damagePlayer(Math.max(9, tune.hitCost - 4));
          if (s.over) return;
        }
      } else {
        if (prevY <= s.floorY + 2 && s.jumps === 0) {
          s.coyoteMs = 120;
        }
        s.onGround = false;
        s.sliding = false;
      }

      // Check Star Spring Trampoline Pads!
      for (const sp of this.springs) {
        sp.bounceMs = Math.max(0, (sp.bounceMs ?? 0) - ms);
        sp.x -= dx;
        if (Math.abs(PLAYER_X - sp.x) <= 34 && Math.abs(s.y - sp.elev) <= 28 && s.vy <= 120) {
          s.vy = 1100;
          s.y = sp.elev + 8;
          s.onGround = false;
          s.jumps = 1;
          s.sliding = false;
          s.spinMs = 460;
          sp.bounceMs = 340;
          this.burstSparks(sp.x, GROUND_Y - sp.elev - 12, '#2dd4bf', 12);
          this.addPopup(sp.x, GROUND_Y - sp.elev - 56, '★ 스프링 슈퍼점프!', '#7effe8');
          this.emit({ type: 'jump', noteIndex: 7, bonus: true, x: sp.x, y: GROUND_Y - sp.elev });
        }
      }
      for (let i = this.springs.length - 1; i >= 0; i--) {
        if (this.springs[i].x < -90) this.springs.splice(i, 1);
      }
    }

    // Scroll track & spawn chunks ahead
    this.spawnCursorX -= dx;
    while (this.spawnCursorX < 2050) this.spawnNextChunk();

    for (let i = this.platforms.length - 1; i >= 0; i--) {
      this.platforms[i].x -= dx;
      if (this.platforms[i].x + this.platforms[i].w < -120) this.platforms.splice(i, 1);
    }
    for (let i = this.gaps.length - 1; i >= 0; i--) {
      this.gaps[i].x -= dx;
      if (this.gaps[i].x + this.gaps[i].w < -120) this.gaps.splice(i, 1);
    }

    const invincibleSmash = s.blastMs > 0 || s.giantMs > 0;
    const playerH = s.giantMs > 0 ? 196 : s.sliding ? 52 : 112;
    const playerHalfW = s.giantMs > 0 ? 44 : 25;
    const pBottom = Math.max(0, s.y);
    const pTop = pBottom + playerH;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.smashed) {
        o.x += o.vx * dt;
        o.yOffset = (o.yOffset ?? 0) + o.vy * dt;
        o.vy -= 920 * dt;
        o.rot += 7.8 * dt;
        if (o.x > 880 || o.x < -160) this.obstacles.splice(i, 1);
        continue;
      }
      o.x -= dx;
      if (o.kind === 'drone') {
        o.phase = (o.phase ?? 0) + dt * 3.2;
        o.clearance = (o.baseClearance ?? 84) + Math.sin(o.phase) * 10;
      }
      if (o.x + o.w < -140) {
        this.obstacles.splice(i, 1);
        continue;
      }

      const oLeft = o.x - o.w * 0.5 + 10;
      const oRight = o.x + o.w * 0.5 - 10;
      if (PLAYER_X + playerHalfW < oLeft || PLAYER_X - playerHalfW > oRight) continue;

      const oBottom = (o.kind === 'high' || o.kind === 'drone') ? o.clearance : 0;
      const oTop = (o.kind === 'high' || o.kind === 'drone') ? o.clearance + o.h : o.h;
      if (pTop > oBottom + 9 && pBottom < oTop - 9) {
        if (invincibleSmash) {
          o.smashed = true;
          o.vx = 700 + this.random() * 220;
          o.vy = 340 + this.random() * 200;
          o.yOffset = 0;
          s.score += 40;
          this.burstSparks(o.x, GROUND_Y - (oBottom + 40), '#fde047', 12);
          this.addPopup(o.x, GROUND_Y - (oBottom + 76), '★ 격파 +40!', '#fde047');
          this.emit({ type: 'smash', stomp: true, x: o.x, y: GROUND_Y - (oBottom + 40) });
        } else {
          this.damagePlayer(tune.hitCost);
          if (s.over) return;
        }
      }
    }

    // Update & collect Jellies, Bear Jellies, Shards & Power-Ups!
    const playerCenterY = s.y + playerH * 0.52;
    const baseRadius = (s.giantMs > 0 ? 88 : 58) * this.petMagnetScale;
    const magnetRadius = (s.magnetMs > 0 || s.blastMs > 0 || s.bonusMs > 0) ? 470 : baseRadius;

    for (let i = this.jellies.length - 1; i >= 0; i--) {
      const j = this.jellies[i];
      j.x -= dx;
      if (j.x < -90) {
        this.jellies.splice(i, 1);
        continue;
      }

      // Winged Rainbow Bear Jellies gently flutter & curve toward Uju!
      if (j.kind === 'wing_bear' && Math.abs(j.x - PLAYER_X) < 190) {
        j.y += clamp(playerCenterY - j.y, -90, 90) * 2.2 * dt;
      }

      const dist = Math.hypot(PLAYER_X - j.x, playerCenterY - j.y);
      if (dist < magnetRadius && dist > 36) {
        const pull = (s.magnetMs > 0 || s.blastMs > 0 || s.bonusMs > 0) ? 990 : 560;
        j.x += ((PLAYER_X - j.x) / dist) * pull * dt;
        j.y += ((playerCenterY - j.y) / dist) * pull * dt;
      }
      if (Math.hypot(PLAYER_X - j.x, playerCenterY - j.y) <= (s.giantMs > 0 ? 76 : 50)) {
        const px = j.x, py = GROUND_Y - j.y;
        this.jellies.splice(i, 1);
        s.combo += 1;

        if (j.kind === 'shard') {
          this.collectShard(px, py);
        } else if (j.kind === 'jelly_party') {
          s.score += 70;
          this.activateBearJellyParty(px, py);
        } else if (j.kind === 'potion' || j.kind === 'mini_potion') {
          const heal = j.kind === 'potion' ? tune.potionHeal : Math.round(tune.potionHeal * 0.45);
          s.energy = Math.min(s.maxEnergy, s.energy + heal);
          s.score += j.kind === 'potion' ? 55 : 30;
          this.burstSparks(px, py, '#34d399', j.kind === 'potion' ? 11 : 7);
          this.addPopup(px, py - 24, `생명 +${heal}!`, '#7effe8');
          this.emit({ type: 'power-up', x: px, y: py, callout: j.kind === 'potion' ? ['★ 대왕 생명 물약 충전!', '#7effe8'] : false });
        } else if (j.kind === 'blast') {
          s.blastMs = Math.max(s.blastMs, 3900);
          s.score += 70;
          this.burstSparks(px, py, '#38bdf8', 12);
          this.addPopup(px, py - 24, '★ 광속 질주!', '#7dd3fc');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 광속 질주 발동!', '#7dd3fc'] });
        } else if (j.kind === 'giant') {
          s.giantMs = Math.max(s.giantMs, 4800);
          s.sliding = false;
          s.score += 70;
          this.burstSparks(px, py, '#f97316', 12);
          this.addPopup(px, py - 24, '★ 거대 우주 변신!', '#fdba74');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 거대화 파워 발동!', '#fde047'] });
        } else if (j.kind === 'magnet') {
          s.magnetMs = Math.max(s.magnetMs, 5200);
          s.score += 55;
          this.burstSparks(px, py, '#c084fc', 10);
          this.addPopup(px, py - 24, '★ 스타 자석!', '#e9d5ff');
          this.emit({ type: 'power-up', x: px, y: py, callout: ['★ 스타 자석 발동!', '#e9d5ff'] });
        } else if (j.kind === 'coin') {
          s.score += 35;
          this.creditCoins(1);
          this.emit({ type: 'pickup', x: px, y: py, callout: false });
        } else {
          const isBear = j.kind === 'bear' || j.kind === 'gold_bear' || j.kind === 'wing_bear';
          const basePts = j.kind === 'wing_bear' ? 72 : j.kind === 'bear' ? 42 : j.kind === 'gold_bear' ? 28 : 14;
          const pts = physRule === 2 ? Math.round(basePts * 1.4) : basePts;
          s.score += pts + (s.bonusMs > 0 ? 8 : 0);
          s.jellies += 1;
          if (isBear) s.bearCount += 1;
          s.jellyBank += j.kind === 'wing_bear' ? 3 : isBear ? 2 : 1;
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
      p.y -= 44 * dt;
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
    const curStage = STAGES[this.state.stage % STAGES.length];
    return {
      ...this.state,
      stageName: curStage.name,
      constellationName: curConst.name,
      obstacleCount: this.obstacles.length,
      jellyCount: this.jellies.length,
      obstacles: this.obstacles.filter(o => !o.smashed).slice(0, 5).map(o => ({ x: Math.round(o.x), w: o.w, h: o.h, kind: o.kind, clearance: Math.round(o.clearance ?? 0) })),
      gaps: this.gaps.slice(0, 3).map(g => ({ x: Math.round(g.x), w: g.w })),
      springs: this.springs.slice(0, 3).map(sp => ({ x: Math.round(sp.x), elev: sp.elev })),
      specials: this.jellies.filter(j => !['jelly', 'bear', 'gold_bear'].includes(j.kind)).slice(0, 6).map(j => ({ x: Math.round(j.x), y: Math.round(j.y), kind: j.kind })),
    };
  }

  exportCheckpoint() {
    const s = this.state;
    return {
      score: s.score,
      stage: s.stage,
      energy: Math.round(s.energy),
      maxEnergy: s.maxEnergy,
      shards: s.shards,
      constellationIdx: s.constellationIdx,
      constellations: s.constellations,
      distance: Math.round(s.distance),
      jellies: s.jellies,
      bearCount: s.bearCount,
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
    s.stage = Number.isSafeInteger(cp.stage) && cp.stage >= 0 ? cp.stage % STAGES.length : 0;
    s.maxEnergy = Number.isSafeInteger(cp.maxEnergy) && cp.maxEnergy >= 80 && cp.maxEnergy <= 200 ? cp.maxEnergy : s.maxEnergy;
    s.energy = clamp(cp.energy, 20, s.maxEnergy);
    s.shards = Number.isSafeInteger(cp.shards) ? clamp(cp.shards, 0, 4) : 0;
    s.constellationIdx = Number.isSafeInteger(cp.constellationIdx) && cp.constellationIdx >= 0 ? cp.constellationIdx % CONSTELLATIONS.length : 0;
    s.constellations = Number.isSafeInteger(cp.constellations) && cp.constellations >= 0 ? cp.constellations : 0;
    s.distance = Number.isFinite(cp.distance) && cp.distance >= 0 ? cp.distance : 0;
    s.jellies = Number.isSafeInteger(cp.jellies) && cp.jellies >= 0 ? cp.jellies : 0;
    s.bearCount = Number.isSafeInteger(cp.bearCount) && cp.bearCount >= 0 ? cp.bearCount : 0;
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
    this.overFocus = 0;
    this.overCursorActive = false;
    ensureSprites();
  }

  update(ms) { this.time += ms; }

  drawConstellationSky(constellation, litCount, isBonus) {
    const a = this.art, c = a.c;
    const boxX = isBonus ? 140 : 422;
    const boxY = isBonus ? 284 : 244;
    const boxW = isBonus ? 440 : 250;
    const boxH = isBonus ? 210 : 124;

    c.save();
    c.globalAlpha = isBonus ? 0.94 : 0.64;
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

  drawParallaxBackdrop(s, stageSpec, isBonus) {
    const a = this.art, c = a.c;
    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#1e1b4b');
    }
    if (isBonus) {
      c.fillStyle = a.gradient(0, 0, 0, 1020, ['#4c1d95cc', '#be185daa', '#f59e0b88']);
      c.fillRect(0, 0, 720, 1020);
    } else {
      a.rect(0, 0, 720, 1020, stageSpec.skyTint);
      c.fillStyle = a.gradient(0, 520, 0, GROUND_Y, stageSpec.horizonCols);
      c.fillRect(0, 520, 720, GROUND_Y - 520);
    }

    // Distant Parallax Planet & Crystal Silhouette Spires!
    const planetX = ((620 - Math.floor(s.distance * 0.9)) % 920 + 920) % 920 - 100;
    drawSpriteFit(c, `planet_${(s.stage * 2 + 4) % 8}`, planetX, 340, 126);

    const spireScroll = Math.floor(s.distance * 3.8);
    for (let k = -1; k < 6; k++) {
      const bx = k * 168 - (spireScroll % 168);
      const h = 92 + ((k + s.stage) & 1) * 48;
      a.poly([[bx, GROUND_Y], [bx + 54, GROUND_Y - h], [bx + 114, GROUND_Y]], stageSpec.spireCol);
    }
  }

  drawTiledTrack(g, s, stageSpec, isBonus) {
    const a = this.art;
    const scrollX = Math.floor(s.distance * 16);
    a.rect(0, GROUND_Y, 720, 132, stageSpec.railBase);

    const sortedGaps = [...g.gaps].sort((p, q) => p.x - q.x);
    const inAnyGap = x => sortedGaps.some(gp => x + 28 > gp.x && x < gp.x + gp.w - 8);

    // Multi-layered Cookie Run Candy/Crystal Beveled Tiles along the track!
    let segStart = -20;
    for (const gap of sortedGaps) {
      if (gap.x > segStart) {
        this.drawRailSegment(segStart, gap.x - segStart, stageSpec, isBonus);
      }
      a.rect(gap.x, GROUND_Y, gap.w, 130, '#070918');
      a.ellipse(gap.x + gap.w * 0.5, GROUND_Y + 52, gap.w * 0.44, 18, '#c084fc33');
      segStart = gap.x + gap.w;
    }
    if (segStart < 740) {
      this.drawRailSegment(segStart, 740 - segStart, stageSpec, isBonus);
    }

    // Tile seams, glowing star rivets, and under-rail cosmic trusses!
    for (let tx = -(scrollX % 68); tx < 748; tx += 68) {
      if (inAnyGap(tx)) continue;
      a.line([[tx, GROUND_Y + 4], [tx, GROUND_Y + 34]], '#14102688', 2.4);
      a.rect(tx + 8, GROUND_Y + 44, 52, 26, '#ffffff14', 8, '#14102688', 2);
      a.star(tx + 34, GROUND_Y + 57, 7, stageSpec.railJoint);
    }

    // Multi-tier Elevated Platforms with Beveled Caps & Support Gems
    for (const p of g.platforms) {
      const py = GROUND_Y - p.elev;
      a.rect(p.x + 2, py + 5, p.w, 26, '#14102666', 13);
      a.rect(p.x, py, p.w, 26, stageSpec.platFront, 13, '#141026', 3.2);
      a.rect(p.x + 10, py + 4, Math.max(8, p.w - 20), 7, stageSpec.platTop, 3.5);
      for (let rx = p.x + 32; rx < p.x + p.w - 24; rx += 56) {
        a.ellipse(rx, py + 16, 4, 4, '#ffffffaa');
      }
    }

    // Star Spring Trampoline Pads!
    for (const sp of g.springs) {
      const py = GROUND_Y - sp.elev;
      const lift = (sp.bounceMs ?? 0) > 0 ? 10 : 0;
      a.rect(sp.x - 24, py - 8, 48, 10, '#334155', 5, '#141026', 2.6);
      a.line([[sp.x - 12, py - 8], [sp.x + 12, py - 15 - lift], [sp.x - 12, py - 22 - lift]], '#7dd3fc', 3.2);
      a.ellipse(sp.x, py - 24 - lift, 26, 9, '#2dd4bf', '#141026', 3);
      a.star(sp.x, py - 24 - lift, 7, '#fde047');
    }
  }

  drawRailSegment(x, w, stageSpec, isBonus) {
    const a = this.art;
    const front = isBonus ? '#f59e0b' : stageSpec.railFront;
    const top = isBonus ? '#fef08a' : stageSpec.railTop;
    a.rect(x, GROUND_Y, w, 38, front, 8, '#141026', 3.5);
    a.rect(x + 4, GROUND_Y + 4, Math.max(4, w - 8), 10, top, 4);
  }

  drawBearJelly(x, y, pulse, bodyCol, earCol, winged = false) {
    const a = this.art;
    if (winged) {
      const flap = Math.sin(this.time / 85 + x * 0.03) * 5;
      a.poly([[x - 12, y - 2], [x - 28, y - 13 + flap], [x - 22, y + 5]], '#ffffff', '#141026', 2.2);
      a.poly([[x + 12, y - 2], [x + 28, y - 13 + flap], [x + 22, y + 5]], '#ffffff', '#141026', 2.2);
    }
    a.ellipse(x - 10.5, y - 10.5, 6.8 * pulse, 6.8 * pulse, earCol, '#141026', 2.4);
    a.ellipse(x + 10.5, y - 10.5, 6.8 * pulse, 6.8 * pulse, earCol, '#141026', 2.4);
    a.ellipse(x, y, 15 * pulse, 13.5 * pulse, bodyCol, '#141026', 2.8);
    a.ellipse(x - 4.5, y - 4, 3.5, 2.2, '#ffffff99');
    a.star(x, y + 1.5, 6.8, '#fef08a');
  }

  drawJellyItem(j, shardIndex = 0) {
    const a = this.art, c = a.c;
    const x = j.x, y = GROUND_Y - j.y;
    const pulse = 1 + Math.sin(this.time / 155 + x * 0.02) * 0.08;

    if (j.kind === 'shard') {
      const col = SHARD_COLORS[shardIndex % SHARD_COLORS.length];
      a.ellipse(x, y, 31 * pulse, 31 * pulse, col + '44');
      a.star(x, y, 23 * pulse, '#fde047', '#141026', 3.4);
      a.star(x, y, 13 * pulse, col);
      a.star(x, y, 6 * pulse, '#ffffff');
      return;
    }
    if (j.kind === 'jelly_party') {
      a.ellipse(x, y, 29 * pulse, 29 * pulse, '#f472b655');
      this.drawBearJelly(x, y, pulse * 1.15, '#ec4899', '#fde047', true);
      a.label('파티!', x, y + 25, 12.5, '#fbcfe8', '#141026');
      return;
    }
    if (j.kind === 'potion' || j.kind === 'mini_potion') {
      const sc = j.kind === 'potion' ? 1.08 : 0.8;
      a.ellipse(x, y, 27 * sc * pulse, 27 * sc * pulse, '#fb718544');
      a.rect(x - 16 * sc, y - 12 * sc, 32 * sc, 28 * sc, '#fb7185', 14 * sc, '#141026', 3);
      a.rect(x - 7 * sc, y - 22 * sc, 14 * sc, 10 * sc, '#fef08a', 4 * sc, '#141026', 2.4);
      a.text('♥', x, y + 2 * sc, 18 * sc, '#ffffff', 'center', 900);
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
    if (j.kind === 'wing_bear') {
      this.drawBearJelly(x, y, pulse, '#f472b6', '#fde047', true);
      return;
    }
    if (j.kind === 'bear') {
      this.drawBearJelly(x, y, pulse, '#fb7185', '#f472b6', false);
      return;
    }
    if (j.kind === 'gold_bear') {
      this.drawBearJelly(x, y, pulse, '#fbbf24', '#f59e0b', false);
      return;
    }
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
      // Expressive Ceiling-Mounted Twin-Pillar Plasma Emitter / Hanging Crystal Stalactite Arch!
      const bottomY = GROUND_Y - o.clearance + yShift;
      const topY = 228;
      const spanH = Math.max(90, bottomY - topY);
      c.translate(o.x, topY + spanH * 0.5);
      if (o.smashed) c.rotate(o.rot);
      const hw = o.w * 0.5, hh = spanH * 0.5;

      if (o.variant === 'crystal') {
        // Hanging Cosmic Crystal Stalactite Archway!
        a.rect(-hw, -hh, o.w, 28, '#312e81', 10, '#141026', 3);
        const spikes = Math.max(3, Math.floor(o.w / 46));
        const sw = o.w / spikes;
        for (let k = 0; k < spikes; k++) {
          const sx = -hw + k * sw;
          const col = k % 2 === 0 ? '#a855f7' : '#ec4899';
          a.poly([[sx + 2, -hh + 22], [sx + sw - 2, -hh + 22], [sx + sw * 0.5, hh]], col, '#141026', 3.2);
          a.poly([[sx + sw * 0.28, -hh + 26], [sx + sw * 0.52, -hh + 26], [sx + sw * 0.44, hh - 22]], '#ffffff66');
        }
        drawSpriteFit(c, 'sawblade', 0, hh - 28, 52, this.time / 120);
      } else {
        // Twin-Pillar Plasma Laser Emitter Gate!
        const beamGlow = 0.72 + Math.sin(this.time / 95) * 0.22;
        for (const side of [-1, 1]) {
          const px = side * (hw - 16);
          a.rect(px - 12, -hh, 24, spanH - 18, '#334155', 8, '#141026', 3);
          a.rect(px - 5, -hh + 8, 10, spanH - 34, '#38bdf866', 4);
        }
        // Horizontal Laser Crossbar Emitter at Bottom!
        a.rect(-hw, hh - 38, o.w, 32, '#1e1b4b', 14, '#f43f5e', 3.5);
        c.save();
        c.globalAlpha = beamGlow;
        a.rect(-hw + 14, -hh + 18, o.w - 28, spanH - 60, '#f43f5e33', 10);
        for (let ly = -hh + 36; ly < hh - 46; ly += 32) {
          a.line([[-hw + 18, ly], [hw - 18, ly]], '#fda4af', 3.5);
        }
        c.restore();
        drawSpriteFit(c, 'sawblade', -hw + 22, hh - 22, 42, this.time / 100);
        drawSpriteFit(c, 'sawblade', hw - 22, hh - 22, 42, -this.time / 100);
        a.label('▼ 슬라이드', 0, hh - 22, 12.5, '#fde047', '#141026');
      }
    } else if (o.kind === 'drone') {
      const cy = GROUND_Y - (o.clearance + o.h * 0.5) + yShift;
      c.translate(o.x, cy);
      if (o.smashed) c.rotate(o.rot);
      a.ellipse(0, 6, 44, 16, '#f43f5e33');
      if (!drawSpriteFit(c, 'ufo_boss', 0, 0, 96)) {
        a.ellipse(0, 0, 42, 22, '#8b5cf6', '#141026', 3.2);
      }
    } else {
      const cy = GROUND_Y - o.h * 0.5 + yShift;
      c.translate(o.x, cy);
      if (o.smashed) c.rotate(o.rot);
      if (o.kind === 'tall') {
        a.poly([[-o.w * 0.48, o.h * 0.5], [-o.w * 0.16, -o.h * 0.46], [o.w * 0.22, o.h * 0.5]], '#7c3aed', '#141026', 3.5);
        a.poly([[-o.w * 0.12, o.h * 0.5], [o.w * 0.2, -o.h * 0.38], [o.w * 0.5, o.h * 0.5]], '#ec4899', '#141026', 3.5);
        if (!drawSpriteFit(c, 'golem', 0, 12, 92)) {
          drawSpriteFit(c, 'meteor', 0, -o.h * 0.24, 58);
        }
      } else {
        if (!drawSpriteFit(c, 'slime', 0, 4, 72)) {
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

    // Rainbow Comet Speed Lines & Aura during Blast, Jelly Party, or Star-Sea Bonus Time!
    if (s.blastMs > 0 || s.bonusMs > 0 || s.partyMs > 0) {
      for (let k = 3; k >= 1; k--) {
        const cols = ['#38bdf866', '#f472b666', '#fde04777'];
        a.ellipse(PLAYER_X - k * 34, footY - (s.sliding ? 28 : 58) * scale, (58 - k * 8) * scale, (34 - k * 4) * scale, cols[k - 1]);
      }
    }
    if (s.shield > 0) {
      a.ellipse(PLAYER_X, footY - (s.sliding ? 34 : 64) * scale, 62 * scale, (s.sliding ? 42 : 68) * scale, '#38bdf822', '#38bdf8cc', 3);
    }

    if (s.sliding && s.bonusMs <= 0) {
      // Authentic Forward-Leaning Aerodynamic Star-Hoverboard Slide Dash!
      a.ellipse(PLAYER_X + 4, footY + 3, 54 * scale, 9 * scale, '#06112466');

      // Rear Jet Thruster Flame & Star Sparks!
      const flame = 26 + Math.sin(this.time / 35) * 9;
      a.poly([[PLAYER_X - 42 * scale, footY - 14 * scale], [PLAYER_X - (44 + flame) * scale, footY - 21 * scale], [PLAYER_X - 42 * scale, footY - 28 * scale]], '#f97316', '#141026', 2.4);
      a.poly([[PLAYER_X - 42 * scale, footY - 17 * scale], [PLAYER_X - (36 + flame * 0.6) * scale, footY - 21 * scale], [PLAYER_X - 42 * scale, footY - 25 * scale]], '#fef08a');
      for (let sp = 0; sp < 3; sp++) {
        const sx = PLAYER_X - 54 - ((this.time * 0.42 + sp * 22) % 44);
        a.star(sx, footY - 10 - sp * 7, 5.2, '#fde047');
      }

      // Sleek Starlight Hover-Board underneath Uju!
      a.rect(PLAYER_X - 48 * scale, footY - 15 * scale, 102 * scale, 14 * scale, golden ? '#fde047' : '#38bdf8', 7 * scale, '#141026', 3.2);
      a.rect(PLAYER_X - 36 * scale, footY - 12 * scale, 78 * scale, 5 * scale, '#ffffffaa', 2.5 * scale);

      // Uju crouched low & leaning FORWARD (+0.34 rad) with squat compression so head stays strictly < 52px!
      c.save();
      c.translate(PLAYER_X + 8 * scale, footY - 10 * scale);
      c.rotate(0.34);
      c.scale(1.06, 0.56);
      const spName = golden ? 'pilot_gold' : 'pilot_run';
      if (!drawSpriteFit(c, spName, 0, -44 * scale, 134 * scale)) {
        a.rect(-36 * scale, -56 * scale, 72 * scale, 48 * scale, '#fb7185', 22 * scale, '#141026', 3.5);
      }
      c.restore();

      // Forward Aerodynamic Wind-Cutter Arc!
      c.strokeStyle = '#7effe8cc';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(PLAYER_X + 34 * scale, footY - 26 * scale, 26 * scale, -0.75, 0.55);
      c.stroke();
    } else if (s.spinMs > 0 && s.bonusMs <= 0) {
      // 2nd Jump / Spring 360-degree Star Somersault Spin!
      const prog = 1 - s.spinMs / 440;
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
        // Golden Star-Sea Flight Comet Board & Wings!
        const flap = Math.sin(this.time / 85) * 14;
        a.poly([[PLAYER_X - 12, footY - 72], [PLAYER_X - 92, footY - 114 + flap], [PLAYER_X - 66, footY - 52]], '#fde047', '#141026', 3);
        a.rect(PLAYER_X - 44, footY - 8, 88, 12, '#fbbf24', 6, '#141026', 2.8);
      }
      a.toy(PLAYER_X, footY, scale, {
        time: this.time,
        run: s.onGround && s.bonusMs <= 0,
        gold: golden,
        glow: golden || s.giantMs > 0 ? 1 : 0.35,
        jump: Math.min(1, Math.max(0, s.y - s.floorY) / 140),
        squash: s.squashMs > 0 ? (s.squashMs / 150) * 0.65 : 0,
        pitch: s.bonusMs > 0 ? 0.18 : 0.06,
        hurt: s.hurtMs > 0,
        palette: this.profile.palette,
      });
    }

    // Active Pet Skill Forward Dash Effect!
    if (s.petDashMs > 0) {
      const k = Math.sin((1 - s.petDashMs / 1150) * Math.PI);
      const px = PLAYER_X + k * Math.max(90, s.petDashX - PLAYER_X);
      const py = GROUND_Y - (s.y + 60 + k * (s.petDashY - s.y - 60));
      a.ellipse(px, py, 30, 30, '#fde04744');
      a.star(px, py, 16, '#7effe8', '#141026', 2.4);
    }
    c.restore();
  }

  renderControlDeck(s) {
    const a = this.art;
    const isBonus = s.bonusMs > 0;

    a.rect(0, 1016, 720, 264, '#0b1026f2');
    a.rect(0, 1016, 720, 5, '#fbbf24');

    // Left Thumb Button: #star-slide (x=24, y=1034, w=324, h=208)
    const slidePressed = s.slideHeld;
    const sy = 1034 + (slidePressed ? 4 : 0);
    if (!slidePressed) a.rect(27, 1041, 324, 208, '#141026aa', 32);
    a.rect(24, sy, 324, 208, slidePressed ? '#5b21b6' : '#6d28d9', 32, slidePressed ? '#fde047' : '#141026', 4);
    a.rect(42, sy + 12, 120, 9, '#ffffff55', 4.5);
    a.poly([[186, sy + 76], [158, sy + 48], [214, sy + 48]], '#fde047', '#141026', 3);
    a.label(isBonus ? '아래로 활공' : '슬라이드', 186, sy + 124, 34, '#ffffff', '#141026');
    a.counter(isBonus ? '꾹 눌러 낮은 별젤리 수거' : '꾹 눌러 숙이기 · 공중 급강하!', 186, sy + 168, 286, 15, '#f3e8ff');

    // Right Thumb Button: #star-jump (x=372, y=1034, w=324, h=208)
    const jumpPressed = s.jumpHeld;
    const jy = 1034 + (jumpPressed ? 4 : 0);
    if (!jumpPressed) a.rect(375, 1041, 324, 208, '#141026aa', 32);
    a.rect(372, jy, 324, 208, jumpPressed ? '#f59e0b' : '#fbbf24', 32, jumpPressed ? '#fef08a' : '#141026', 4);
    a.rect(390, jy + 12, 120, 9, '#ffffff66', 4.5);
    a.poly([[534, jy + 42], [506, jy + 72], [562, jy + 72]], '#141026', '#fde047', 3);
    a.counter(isBonus ? '위로 비행!' : '점프 · 2단 점프', 534, jy + 124, 286, 32, '#141026');
    a.counter(isBonus ? '별바다 하늘 높이 상승!' : '한 번 더 탭해 2단 공중제비!', 534, jy + 168, 286, 15, '#78350f');
  }

  render(canHome = true, includeOverlay = true) {
    const a = this.art, c = a.c;
    const g = this.arcade.starrun, s = g.state;
    const curConst = CONSTELLATIONS[s.constellationIdx % CONSTELLATIONS.length];
    const stageSpec = STAGES[s.stage % STAGES.length];
    const isBonus = s.bonusMs > 0;

    // 1. Multi-Biome Parallax Galaxy Backdrop + Twinkling Constellation Sky
    this.drawParallaxBackdrop(s, stageSpec, isBonus);
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 173 - Math.floor(s.distance * (1.8 + (i % 3)))) % 760 + 760) % 760 - 20;
      const sy = 235 + (i * 47) % 430;
      a.star(sx, sy, isBonus ? 5.5 : 3.5, i % 2 === 0 ? '#fde047aa' : '#7dd3fcaa');
    }
    this.drawConstellationSky(curConst, s.shards, isBonus);

    // 2. Multi-Layered Tiled Track, Elevated Stair Platforms & Star Springs
    this.drawTiledTrack(g, s, stageSpec, isBonus);

    // 3. Jellies, Obstacles, Uju Runner, Sparks & Popups
    for (const j of g.jellies) {
      if (j.x > -50 && j.x < 770) this.drawJellyItem(j, s.shards);
    }
    for (const o of g.obstacles) {
      if (o.x > -140 && o.x < 860) this.drawObstacle(o);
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

    // 4. Top Arcade Header + Cookie Run Energy Gauge & 5-Gem Constellation Tracker
    a.home(canHome);
    a.rect(134, 29, 378, 58, '#14102644', 29);
    a.rect(131, 26, 378, 58, '#fffdf9', 29, '#f59e0b', 3.5);
    a.counter(`STAGE ${s.stage + 1} · ${stageSpec.name} (★${s.constellations})`, 320, 44, 344, 18, '#141026');
    a.counter(`점수 ${s.score} · 별곰 ${s.bearCount} · 최고 ${Math.max(s.best, s.score)}점`, 320, 68, 344, 13.5, '#b45309');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, '#fde047');

    // Cookie Run Energy Bar (y=158..194)
    const ratio = clamp(s.energy / Math.max(1, s.maxEnergy), 0, 1);
    const barCol = ratio > 0.5 ? '#10b981' : ratio > 0.25 ? '#f59e0b' : '#f43f5e';
    a.rect(32, 160, 408, 34, '#0f172ae6', 17, '#141026', 3.2);
    if (ratio > 0) {
      a.rect(37, 165, Math.max(22, 398 * ratio), 24, barCol, 12);
      a.rect(44, 168, Math.max(12, 384 * ratio), 6, '#ffffff55', 3);
    }
    a.ellipse(42, 177, 19, 19, '#be123c', '#141026', 3);
    a.text('♥', 42, 178, 18, '#ffffff', 'center', 900);
    a.label(`생명 ${Math.ceil(s.energy)} / ${s.maxEnergy}`, 238, 177, 14.5, '#ffffff', '#141026');

    // 5-Color Constellation Star-Shard Slot Bar (B-O-N-U-S style!)
    a.rect(452, 156, 240, 42, isBonus ? '#78350f' : '#1e1b4bea', 21, isBonus ? '#fde047' : curConst.color, 3);
    if (isBonus) {
      a.label(`★ 보너스 ${(s.bonusMs / 1000).toFixed(1)}초!`, 572, 177, 15.5, '#fde047', '#141026');
    } else {
      a.counter(curConst.name, 502, 177, 82, 13, '#fef08a');
      for (let idx = 0; idx < 5; idx++) {
        const lit = idx < s.shards;
        a.star(558 + idx * 24.5, 177, lit ? 10 : 7, lit ? SHARD_COLORS[idx] : '#475569', '#141026', 1.6);
      }
    }

    // Active Power-Up & Companion Pet Skill Cooldown Chips
    const buffs = [];
    const activeMod = getActiveMod(this.profile, 'starrun');
    if (activeMod) buffs.push([activeMod.imported ? '★ 친구 리믹스 도전' : '★ 우주 재설계 ON', activeMod.imported ? '#0284c7' : '#059669']);
    if (s.partyMs > 0) buffs.push([`곰젤리파티 ${(s.partyMs / 1000).toFixed(1)}초`, '#db2777']);
    if (s.blastMs > 0) buffs.push([`광속 ${(s.blastMs / 1000).toFixed(1)}초`, '#0284c7']);
    if (s.giantMs > 0) buffs.push([`거대화 ${(s.giantMs / 1000).toFixed(1)}초`, '#ea580c']);
    if (s.magnetMs > 0) buffs.push([`자석 ${(s.magnetMs / 1000).toFixed(1)}초`, '#7e22ce']);
    if (s.shield > 0) buffs.push(['코코 실드 ON', '#0d9488']);
    if (buffs.length < 4 && !isBonus) {
      const pet = getActivePet(this.profile);
      const petLabel = pet === 'coco' ? '코코 스킬' : pet === 'goldbot' ? '스타봇 보급' : pet === 'pico' ? '피코 마법' : '스타비 마법';
      buffs.push([s.petDashMs > 0 ? `★ ${petLabel} 발동!` : `${petLabel} ${Math.ceil(s.petCooldownMs / 1000)}초`, '#1e3a8a']);
    }
    buffs.slice(0, 4).forEach(([txt, col], idx) => {
      const bx = 34 + idx * 164;
      a.rect(bx, 202, 156, 24, accessibleBadgeFill(col), 12, '#141026', 2);
      a.counter(txt, bx + 78, 214, 140, 12, '#ffffff');
    });

    if (s.bannerMs > 0 && s.bannerText) {
      a.rect(86, 232, 548, 44, '#141026e6', 22, '#fde047', 3);
      a.counter(s.bannerText, 360, 254, 516, 18, '#fde047');
    }

    // 5. Dual-Thumb Cookie Run Control Deck
    this.renderControlDeck(s);

    // 6. Game Over Summary Card
    if (!s.over && this.overCursorActive) {
      this.overFocus = 0;
      this.overCursorActive = false;
    }
    if (includeOverlay) this.renderGameOver();
  }

  renderGameOver() {
    const a = this.art, s = this.arcade.starrun.state;
    if (!s.over) return;
    const info = SECTOR_STORY.starrun;
    const activeMod = getActiveMod(this.profile, 'starrun');
    a.rect(0, 0, 720, 1280, '#141026cc');
    a.home(true);
    if (activeMod) {
      const pillTxt = activeMod.imported
        ? '★ 친구 UJP1 리믹스 도전 기록 · [코딩 공방]에서 복수전 개조!'
        : '★ 우주 커스텀 재설계 트랙 완주 · [코딩 공방] UJP1 코드 공유 가능!';
      a.rect(108, 298, 504, 36, activeMod.imported ? '#0369a1' : '#047857', 18, '#fde047', 2.8);
      a.counter(pillTxt, 360, 316, 476, 13.5, '#ffffff');
    }
    a.rect(72, 344, 576, 570, '#fffdf9', 34, '#141026', 4);
    a.rect(92, 362, 536, 86, s.constellations > 0 ? '#047857' : '#fbbf24', 24, '#141026', 3.5);
    a.counter(s.constellations > 0 ? `★ 별자리 ${s.constellations}개 · STAGE ${s.stage + 1} 완주!` : '우주의 별빛 런 완주!', 360, 405, 496, 28, s.constellations > 0 ? '#ffffff' : '#141026');
    a.text(`이번 점수  ${s.score}점`, 360, 492, 36, '#141026', 'center', 900);
    a.text(`최고 기록  ${Math.max(s.best, s.score)}점`, 360, 540, 22, '#0369a1', 'center', 850);
    a.counter(`별젤리 ${s.jellies}개 (왕곰 ${s.bearCount}) · 별자리 ${s.constellations}개 · 코인 +${s.earnedCoins}`, 360, 582, 516, 15.5, '#047857');
    a.counter(s.constellations > 0 ? (info?.clearText ?? '★ 밤하늘 별자리가 환하게 빛나요!') : '별조각 5개를 모으면 별바다 보너스 타임이 열려요!', 360, 616, 512, 15, '#b45309');
    a.rect(132, 642, 456, 88, '#c2410c', 28, '#141026', 4);
    a.label('★ 터치하여 다시 달리기!', 360, 686, 29, '#ffffff', '#141026');
    a.rect(132, 742, 456, 66, '#0369a1', 22, '#141026', 3.5);
    a.label('◀ 오락실 목록으로 돌아가기', 360, 775, 22, '#ffffff', '#141026');
    const rSpec = gameOverRemixSpec(this.profile, 'starrun');
    a.rect(132, 822, 456, 64, rSpec.bg, 22, '#141026', 3.5);
    a.label(rSpec.label, 360, 854, 20.5, '#ffffff', '#141026');
    if (this.overCursorActive) {
      if (this.overFocus === 2) drawFocusRing(a.c, 127, 817, 466, 74, 26);
      else if (this.overFocus === 1) drawFocusRing(a.c, 127, 737, 466, 76, 26);
      else drawFocusRing(a.c, 127, 637, 466, 98, 32);
    }
  }
}
