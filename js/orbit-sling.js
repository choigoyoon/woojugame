import { Art } from './art.js';
import { getAcademyStatus } from './academy.js';
import { writeFunRecord, recordCogStat } from './fun-games.js';
import { emptyCustomOrbit, readStarCode, writeStarCode, getOrbitStarsTotal, getPassStatus, canAccessStudioContent } from './game-mods.js';
import { getActivePet, drawCompanionPet, recordDailyEvent } from './progression.js';
import { drawSpriteFit, drawBg, ensureSprites } from './sprites.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const ORBIT_CHAPTERS = Object.freeze([
  { id: 0, short: '1장 스윙바이', color: '#0369a1' },
  { id: 1, short: '2장 이중중력', color: '#6d28d9' },
  { id: 2, short: '★ 내우주실', color: '#be185d' },
]);

export const ORBIT_LAB_TOOLS = Object.freeze([
  { id: 0, name: '주행성1(인력·척력)' },
  { id: 1, name: '보조천체2(쌍성·제거)' },
  { id: 2, name: '궤도관문' },
  { id: 3, name: '목표별정거장' },
]);

export const ORBIT_STAGES = Object.freeze([
  // Chapter 1: Planetary Gravity Wells & Centripetal Swing-By
  {
    id: 0, chapter: 0, code: '1-1', title: '푸른 행성 중력 커브', par: 2,
    defaultAngle: 55, defaultPower: 60,
    launch: { x: 108, y: 786 },
    goal: { x: 592, y: 400, r: 34 },
    planets: [{ x: 355, y: 595, r: 44, gm: 22000000, repulsive: false, sprite: 'planet_2' }],
    beacons: [{ x: 250, y: 450, r: 32 }],
    asteroids: [],
    tip: '행성 쪽으로 곧장 쏘면 충돌해요! 위쪽 관문 링 방향으로 비스듬히 쏘아 행성 인력이 궤도를 휘게 만들어 보세요.',
    clue: '궤도 단서: 행성의 둥근 중력장 바깥쪽 위를 스치듯 지나가야 오른쪽 아래로 부드럽게 휘어지며 별 정거장에 닿아요!',
  },
  {
    id: 1, chapter: 0, code: '1-2', title: '목성 U턴 스윙바이', par: 2,
    defaultAngle: 15, defaultPower: 55,
    launch: { x: 124, y: 416 },
    goal: { x: 150, y: 794, r: 36 },
    planets: [{ x: 400, y: 605, r: 48, gm: 46000000, repulsive: false, sprite: 'planet_4' }],
    beacons: [{ x: 545, y: 605, r: 34 }],
    asteroids: [{ x: 146, y: 605, r: 38 }, { x: 236, y: 605, r: 34 }],
    tip: '아래쪽 운석 벽이 직선 길을 막고 있어요! 거대 목성의 오른쪽 바깥을 크게 돌아 180도 유턴 스윙바이에 도전하세요.',
    clue: '궤도 단서: 목성보다 살짝 위쪽 오른쪽으로 적당한 추력으로 쏘면, 강한 인력이 탐사선을 둥글게 감아 아래쪽 별로 되돌려 보내요!',
  },
  {
    id: 2, chapter: 0, code: '1-3', title: '가벼운 달과 무거운 토성', par: 2,
    defaultAngle: 45, defaultPower: 55,
    launch: { x: 360, y: 826 },
    goal: { x: 360, y: 352, r: 36 },
    planets: [
      { x: 210, y: 590, r: 28, gm: 4500000, repulsive: false, sprite: 'planet_1' },
      { x: 465, y: 590, r: 46, gm: 28000000, repulsive: false, sprite: 'planet_4' },
    ],
    beacons: [{ x: 585, y: 590, r: 36 }],
    asteroids: [{ x: 360, y: 590, r: 38 }],
    tip: '왼쪽 달은 중력장이 작고 오른쪽 토성은 중력장이 훨씬 커요! 어느 쪽 바깥을 돌아야 위쪽 중앙 별로 꺾일까요?',
    clue: '궤도 단서: 오른쪽 무거운 토성의 오른쪽 아래 바깥으로 완만하게 쏘면, 토성 인력이 탐사선을 감아 오른쪽 관문을 지나 위쪽 별로 올려 줘요!',
  },
  {
    id: 3, chapter: 0, code: '1-4', title: '태양 반원 궤도 유영', par: 2,
    defaultAngle: 60, defaultPower: 65,
    launch: { x: 130, y: 616 },
    goal: { x: 590, y: 616, r: 36 },
    planets: [{ x: 360, y: 616, r: 52, gm: 42000000, repulsive: false, sprite: 'planet_3' }],
    beacons: [{ x: 240, y: 428, r: 34 }, { x: 480, y: 428, r: 34 }],
    asteroids: [],
    tip: '너무 느리면 태양에 추락하고, 너무 빠르면 우주 밖으로 날아가요! 위쪽 두 관문 링을 모두 지나는 궤도 속도를 찾으세요.',
    clue: '궤도 단서: 거의 위쪽 방향으로 가파르게 쏘아 올리되, 태양 중력과 원심력이 균형을 이루도록 추력을 중상 정도로 맞춰 보세요!',
  },
  // Chapter 2: Binary S-Curves & Repulsive Anti-Gravity Pulsars
  {
    id: 4, chapter: 1, code: '2-1', title: '쌍둥이 행성 S자 교차', par: 2,
    defaultAngle: 35, defaultPower: 75,
    launch: { x: 108, y: 786 },
    goal: { x: 600, y: 382, r: 34 },
    planets: [
      { x: 256, y: 620, r: 38, gm: 20000000, repulsive: false, sprite: 'planet_2' },
      { x: 468, y: 512, r: 38, gm: 20000000, repulsive: false, sprite: 'planet_3' },
    ],
    beacons: [{ x: 362, y: 566, r: 32 }],
    asteroids: [],
    tip: '두 행성 한가운데에서는 양쪽 인력이 맞서요! 첫 행성 아래쪽을 스쳐 중앙 관문을 뚫고 두 번째 행성 쪽으로 S자 비행하세요.',
    clue: '궤도 단서: 첫 번째 행성의 아래쪽을 빠르게 스치도록 낮은 각도와 강한 추력으로 쏘면 중앙 관문을 지나 위쪽 별로 휘어 올라가요!',
  },
  {
    id: 5, chapter: 1, code: '2-2', title: '반중력 펄서의 밀어내기', par: 2,
    defaultAngle: 25, defaultPower: 70,
    launch: { x: 112, y: 740 },
    goal: { x: 600, y: 740, r: 38 },
    planets: [{ x: 356, y: 380, r: 38, gm: -26000000, repulsive: true, sprite: 'planet_1' }],
    beacons: [{ x: 356, y: 545, r: 36 }],
    asteroids: [{ x: 356, y: 760, r: 42 }, { x: 356, y: 680, r: 34 }],
    tip: '붉은 파동 링이 퍼지는 펄서는 탐사선을 바깥으로 밀어내요(척력)! 위쪽 펄서를 향해 쏘아 아래쪽으로 튕겨 내려가 보세요.',
    clue: '궤도 단서: 관문 링보다 조금 더 위쪽인 펄서 방향을 겨냥해 강한 추력으로 쏘면, 밀어내는 힘이 무지개 아치처럼 탐사선을 오른쪽 아래 별로 꺾어 줘요!',
  },
  {
    id: 6, chapter: 1, code: '2-3', title: '인력과 척력의 이중 렌즈', par: 2,
    defaultAngle: 25, defaultPower: 75,
    launch: { x: 108, y: 670 },
    goal: { x: 604, y: 670, r: 38 },
    planets: [
      { x: 250, y: 500, r: 38, gm: 15000000, repulsive: false, sprite: 'planet_2' },
      { x: 465, y: 400, r: 36, gm: -20000000, repulsive: true, sprite: 'planet_1' },
    ],
    beacons: [{ x: 360, y: 560, r: 38 }],
    asteroids: [{ x: 355, y: 690, r: 34 }],
    tip: '첫 행성은 탐사선을 위로 끌어당기고, 두 번째 펄서는 아래로 밀어내요! 두 힘의 방향 차이를 연속으로 연결해 보세요.',
    clue: '궤도 단서: 아래 운석과 첫 행성 사이로 낮고 빠르게 쏘면, 첫 행성이 위로 들어 올린 탐사선을 오른쪽 펄서가 다시 아래쪽 별로 눌러 줘요!',
  },
  {
    id: 7, chapter: 1, code: '2-4', title: '은하 항법사 그랜드 투어', par: 2,
    defaultAngle: 35, defaultPower: 75,
    launch: { x: 106, y: 780 },
    goal: { x: 604, y: 400, r: 38 },
    planets: [
      { x: 256, y: 620, r: 38, gm: 18000000, repulsive: false, sprite: 'planet_2' },
      { x: 365, y: 355, r: 34, gm: -14000000, repulsive: true, sprite: 'planet_1' },
      { x: 495, y: 555, r: 40, gm: 20000000, repulsive: false, sprite: 'planet_4' },
    ],
    beacons: [{ x: 365, y: 550, r: 38 }],
    asteroids: [],
    tip: '인력 행성 → 반중력 펄서 → 거대 토성까지 세 천체의 중력장을 가르는 최종 항법 시험이에요! 직전 궤적을 보고 조정하세요.',
    clue: '궤도 단서: 첫 행성 아래쪽을 강하게 통과해 중앙 관문으로 솟구치면, 위쪽 펄서와 오른쪽 토성 사이 통로를 따라 별 정거장으로 빨려 들어가요!',
  },
]);

export function simulateOrbitTrajectory(stage, angleDeg, powerPct, maxSteps = 1200) {
  const dt = 0.005;
  const rad = (angleDeg * Math.PI) / 180;
  const speed = 180 + (clamp(powerPct, 20, 100) / 100) * 360;
  let x = stage.launch.x;
  let y = stage.launch.y;
  let vx = Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;

  const points = [{ x, y, vx, vy }];
  const hitBeacons = new Set();
  const beacons = stage.beacons ?? [];
  const planets = stage.planets ?? [];
  const asteroids = stage.asteroids ?? [];
  const goal = stage.goal;

  for (let step = 1; step <= maxSteps; step++) {
    let ax = 0, ay = 0;
    let crashed = false;
    for (const pl of planets) {
      const dx = pl.x - x;
      const dy = pl.y - y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);
      if (dist <= pl.r + 8) {
        crashed = true;
        break;
      }
      const safeSq = Math.max(distSq, (pl.r + 9) * (pl.r + 9));
      const acc = pl.gm / safeSq;
      ax += (dx / dist) * acc;
      ay += (dy / dist) * acc;
    }
    if (crashed) {
      points.push({ x, y, vx, vy });
      return { status: 'crashed', points, hitBeacons, steps: step };
    }

    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;

    if (step % 3 === 0) points.push({ x, y, vx, vy });

    if (x < 24 || x > 696 || y < 276 || y > 916) {
      points.push({ x, y, vx, vy });
      return { status: 'lost', points, hitBeacons, steps: step };
    }

    for (const ast of asteroids) {
      if (Math.hypot(x - ast.x, y - ast.y) <= ast.r + 8) {
        points.push({ x, y, vx, vy });
        return { status: 'crashed', points, hitBeacons, steps: step };
      }
    }

    for (let bIdx = 0; bIdx < beacons.length; bIdx++) {
      const b = beacons[bIdx];
      if (Math.hypot(x - b.x, y - b.y) <= (b.r ?? 28) + 9) {
        hitBeacons.add(bIdx);
      }
    }

    if (Math.hypot(x - goal.x, y - goal.y) <= (goal.r ?? 32) + 9) {
      if (hitBeacons.size === beacons.length) {
        points.push({ x, y, vx, vy });
        return { status: 'won', points, hitBeacons, steps: step };
      }
    }
  }
  return { status: 'lost', points, hitBeacons, steps: maxSteps };
}

export class OrbitSlingDirector {
  constructor(ctx, profile, audio = null) {
    this.art = new Art(ctx);
    this.profile = profile;
    this.audio = audio;
    this.time = 0;
    this.stageIdx = 0;
    this.labMode = false;
    this.labEditing = false;
    this.labTool = 0;
    this.angleDeg = 32;
    this.powerPct = 65;
    this.shots = 0;
    this.ghostTrail = [];
    this.ghostLabel = '';
    this.flight = null; // { sim, cursorMs }
    this.wonLatch = false;
    this.earnedStars = 0;
    this.earnedCoins = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.passNoticeMs = 0;
    this.hintPulseMs = 0;
    this.labCursorActive = false;
    this.uiCursorActive = false;
    this.focusZone = 'arena';
    this.zoneCol = 0;
    this._lastSlot = getAcademyStatus(profile).activeSlot;
    ensureSprites();
    this.resetStage();
  }

  open() {
    const curSlot = getAcademyStatus(this.profile).activeSlot;
    if (curSlot !== this._lastSlot) {
      this._lastSlot = curSlot;
      this.stageIdx = 0;
      this.labMode = false;
      this.labEditing = false;
    }
    if (getPassStatus(this.profile).restricted) {
      this.labMode = false;
      this.labEditing = false;
      this.stageIdx = clamp(this.stageIdx, 0, 3);
    }
    this.uiCursorActive = false;
    this.focusZone = 'arena';
    this.zoneCol = 0;
    this.resetStage();
  }

  zoneActions() {
    if (this.focusZone === 'chapters') return ['orbit-ch-0', 'orbit-ch-1', 'orbit-ch-2'];
    if (this.focusZone === 'stages') return ['orbit-st-0', 'orbit-st-1', 'orbit-st-2', 'orbit-st-3'];
    if (this.focusZone === 'deck') return ['orbit-ang-up', 'orbit-ang-dn', 'orbit-pow-dn', 'orbit-pow-up', 'orbit-reset', 'orbit-fire'];
    if (this.focusZone === 'hint') return ['orbit-hint'];
    return [];
  }

  zoneFocusRect() {
    if (!this.uiCursorActive || this.focusZone === 'arena') return null;
    const list = this.zoneActions();
    const act = list[clamp(this.zoneCol, 0, Math.max(0, list.length - 1))];
    if (act?.startsWith('orbit-ch-')) return [34 + Number(act.slice(9)) * 222, 104, 208, 48, 15];
    if (act?.startsWith('orbit-st-')) return [34 + Number(act.slice(9)) * 166, 162, 154, 48, 15];
    if (act === 'orbit-ang-up') return [34, 916, 86, 44, 14];
    if (act === 'orbit-ang-dn') return [34, 968, 86, 44, 14];
    if (act === 'orbit-pow-dn') return [130, 916, 86, 96, 18];
    if (act === 'orbit-pow-up') return [224, 916, 86, 96, 18];
    if (act === 'orbit-reset') return [320, 916, 108, 96, 20];
    if (act === 'orbit-fire') return [438, 916, 248, 96, 22];
    if (act === 'orbit-hint') return [544, 1044, 132, 64, 16];
    return null;
  }

  buildLabStage() {
    const co = readStarCode(this.profile).customOrbit;
    return {
      id: 'lab',
      chapter: 2,
      code: '실험',
      title: co.imported ? '가족·친구 중력 도전장 ★' : co.verified ? '우주 중력 실험실 (인증 ✓)' : '우주의 새 궤도 문제 (미인증)',
      par: 2,
      defaultAngle: 42,
      defaultPower: 68,
      launch: { x: 108, y: 786 },
      goal: { x: co.goalX, y: co.goalY, r: 34 },
      planets: co.planets.map(p => ({ ...p })),
      beacons: co.beacons.map(b => ({ ...b })),
      asteroids: [],
      tip: this.labEditing
        ? '우주 공간을 터치해 주행성·쌍성펄서·관문·목표별을 배치한 뒤 [▶ 탐사선 발사!]로 실제 궤도 해법을 증명해 보세요!'
        : co.imported
          ? '★ 가족·친구가 보낸 UJP1 궤도 도전장이에요! 각도와 추력을 조절해 목표 별에 도킹해 보세요!'
          : co.verified
            ? '★ 우주 궤도 출제 인증 완료! [↺ 재정비]를 눌러 가족에게 내 중력 슬링샷 문제를 내 보세요!'
            : '각도와 추력을 조절해 [▶ 탐사선 발사!]로 내가 만든 천체 배치를 통과할 수 있는지 출제 인증을 완료하세요!',
      clue: '궤도 단서: 직전 발사의 점선 궤적이 행성에 너무 끌렸다면 추력을 높이거나 바깥쪽 각도로 넓혀 쏘아 보세요!',
    };
  }

  get stage() {
    return this.labMode ? this.buildLabStage() : (ORBIT_STAGES[this.stageIdx] ?? ORBIT_STAGES[0]);
  }

  selectStage(idx) {
    this.labMode = false;
    this.labEditing = false;
    this.stageIdx = clamp(idx, 0, ORBIT_STAGES.length - 1);
    this.resetStage();
  }

  openLab() {
    this.labMode = true;
    const co = readStarCode(this.profile).customOrbit;
    this.labEditing = !co.verified;
    this.resetStage();
  }

  openChallengePlay() {
    const co = readStarCode(this.profile).customOrbit;
    if (!co?.verified) return false;
    this.labMode = true;
    this.labEditing = false;
    this.resetStage();
    return true;
  }

  resetStage() {
    const st = this.stage;
    this.angleDeg = st.defaultAngle ?? 35;
    this.powerPct = st.defaultPower ?? 68;
    this.shots = 0;
    this.ghostTrail = [];
    this.ghostLabel = '';
    this.flight = null;
    this.wonLatch = false;
    this.earnedStars = 0;
    this.earnedCoins = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.passNoticeMs = 0;
    this.hintPulseMs = 0;
  }

  isPassUpsellActive() {
    return getPassStatus(this.profile).restricted && (this.passNoticeMs > 0 || (this.wonLatch && (this.labMode || this.stageIdx >= 3)));
  }

  buildSolvedReflection() {
    const sign = this.angleDeg >= 0 ? '+' : '';
    return `★ 스윙바이 도킹 성공! 발사각 ${sign}${this.angleDeg}°·추력 ${this.powerPct}%로 행성 중력을 타고 안착했어요!`;
  }

  grantUltimateHint() {
    this.hintPulseMs = 3600;
  }

  speakGuidance() {
    const st = this.stage;
    const text = this.clueOpen ? `생각 단서. ${st.clue ?? st.tip}` : this.wonLatch ? this.buildSolvedReflection() : `미션 목표. ${st.tip}`;
    return Boolean(this.audio?.speak(text, 'friend'));
  }

  setAim(angleDeg, powerPct) {
    if (this.flight || this.wonLatch) return false;
    this.angleDeg = clamp(Math.round(angleDeg), -85, 135);
    this.powerPct = clamp(Math.round(powerPct), 20, 100);
    return true;
  }

  aimFromPoint(point) {
    if (!point || this.flight || this.wonLatch) return false;
    if (point.x < 40 || point.x > 680 || point.y < 292 || point.y > 900) return false;
    if (this.labMode && this.labEditing) return false;

    const lx = this.stage.launch.x, ly = this.stage.launch.y;
    let dx = point.x - lx;
    let dy = ly - point.y; // +up
    const dist = Math.hypot(dx, dy);
    if (dist < 14) return false;

    // Support pull-back slingshot when dragging behind launch pad within 140px
    if (dx < -16 && dist <= 145) {
      dx = -dx;
      dy = -dy;
    }
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const pow = clamp(Math.round(22 + (Math.min(dist, 320) / 320) * 78), 20, 100);
    return this.setAim(ang, pow);
  }

  pushOutsideCircle(x, y, cx, cy, minDist) {
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= minDist) return [x, y];
    const ux = d > 0.5 ? dx / d : (cx > 360 ? -1 : 1);
    const uy = d > 0.5 ? dy / d : 0;
    return [
      clamp(Math.round(cx + ux * minDist), 150, 630),
      clamp(Math.round(cy + uy * minDist), 350, 840),
    ];
  }

  editLabAt(point) {
    if (!point || point.x < 40 || point.x > 680 || point.y < 292 || point.y > 900) return false;
    let x = clamp(Math.round(point.x), 150, 630);
    let y = clamp(Math.round(point.y), 350, 840);
    const sc = readStarCode(this.profile);
    const co = sc.customOrbit;
    const baseAbs = Math.abs(co.planets[0]?.gm || 22000000);
    if (this.labTool === 0) {
      const p0 = co.planets[0];
      if (p0 && Math.hypot(p0.x - x, p0.y - y) <= 52) {
        const nextRep = !p0.repulsive;
        co.planets[0] = { x: p0.x, y: p0.y, r: nextRep ? 38 : 44, gm: (nextRep ? -1 : 1) * baseAbs, repulsive: nextRep, sprite: nextRep ? 'planet_1' : 'planet_3' };
      } else {
        [x, y] = this.pushOutsideCircle(x, y, 108, 786, 94);
        [x, y] = this.pushOutsideCircle(x, y, co.goalX, co.goalY, 96);
        if (co.planets[1]) [x, y] = this.pushOutsideCircle(x, y, co.planets[1].x, co.planets[1].y, 44 + co.planets[1].r + 30);
        co.planets[0] = { x, y, r: 44, gm: baseAbs, repulsive: false, sprite: 'planet_3' };
      }
    } else if (this.labTool === 1) {
      const p1 = co.planets[1];
      if (p1 && Math.hypot(p1.x - x, p1.y - y) <= 56) {
        if (!p1.repulsive) {
          co.planets[1] = { x: p1.x, y: p1.y, r: 34, gm: -Math.round(baseAbs * 0.85), repulsive: true, sprite: 'planet_1' };
        } else {
          co.planets.splice(1, 1);
        }
      } else {
        [x, y] = this.pushOutsideCircle(x, y, 108, 786, 88);
        [x, y] = this.pushOutsideCircle(x, y, co.goalX, co.goalY, 90);
        if (co.planets[0]) [x, y] = this.pushOutsideCircle(x, y, co.planets[0].x, co.planets[0].y, co.planets[0].r + 36 + 30);
        co.planets[1] = { x, y, r: 36, gm: Math.round(baseAbs * 0.85), repulsive: false, sprite: 'planet_2' };
      }
    } else if (this.labTool === 2) {
      for (const pl of co.planets) [x, y] = this.pushOutsideCircle(x, y, pl.x, pl.y, pl.r + 36);
      co.beacons = [{ x, y, r: 32 }];
    } else if (this.labTool === 3) {
      x = clamp(x, 260, 630);
      y = clamp(y, 340, 840);
      for (const pl of co.planets) [x, y] = this.pushOutsideCircle(x, y, pl.x, pl.y, pl.r + 48);
      co.goalX = clamp(x, 260, 630);
      co.goalY = clamp(y, 340, 840);
    }
    co.verified = false;
    co.imported = false;
    writeStarCode(this.profile, sc);
    this.ghostTrail = [];
    this.flight = null;
    this.wonLatch = false;
    return true;
  }

  launchProbe(instant = false) {
    if (this.flight || this.wonLatch) return null;
    if (this.labMode && this.labEditing) this.labEditing = false;
    this.shots += 1;
    recordDailyEvent(this.profile, 'actions', 1);
    const sim = simulateOrbitTrajectory(this.stage, this.angleDeg, this.powerPct);
    this.flight = {
      sim,
      idx: instant ? sim.points.length - 1 : 0,
      accumMs: 0,
      angleDeg: this.angleDeg,
      powerPct: this.powerPct,
    };
    if (instant) {
      this.finishFlight();
    }
    return { type: 'jump' };
  }

  finishFlight() {
    if (!this.flight) return;
    const { sim, angleDeg, powerPct } = this.flight;
    this.ghostTrail = sim.points;
    this.ghostLabel = `직전 발사: 각도 ${angleDeg >= 0 ? '+' : ''}${angleDeg}° · 추력 ${powerPct}%`;
    this.flight = null;

    if (sim.status === 'won') {
      this.onStageSolved();
    } else {
      recordCogStat(this.profile, 'plan', false);
      this.audio?.play({ type: 'puzzle-miss' });
    }
  }

  onStageSolved() {
    this.wonLatch = true;
    this.clueOpen = false;
    const st = this.stage;
    const stars = this.shots <= st.par ? 3 : this.shots <= st.par + 1 ? 2 : 1;
    this.earnedStars = stars;

    const petBonus = getActivePet(this.profile) === 'goldbot' ? 5 : 0;
    const sc = readStarCode(this.profile);
    if (this.labMode) {
      const first = !sc.customOrbit.verified;
      sc.customOrbit.verified = true;
      writeStarCode(this.profile, sc);
      this.earnedCoins = (first ? 15 : 3) + petBonus;
    } else {
      const prev = sc.orbitPuzzles[st.id] ?? 0;
      sc.orbitPuzzles[st.id] = Math.max(prev, stars);
      writeStarCode(this.profile, sc);
      const delta = Math.max(0, stars - prev);
      this.earnedCoins = (delta > 0 ? (stars === 3 ? 14 : 9) : 3) + petBonus;
    }

    const tot = getOrbitStarsTotal(this.profile);
    writeFunRecord(this.profile, 'orbit', {
      bestStars: tot.stars,
      clearedStages: tot.cleared,
      customVerified: sc.customOrbit.verified && !sc.customOrbit.imported ? 1 : 0,
    });
    recordCogStat(this.profile, 'plan', true);
    recordDailyEvent(this.profile, 'clears', 1);
    this.profile?.credit(this.earnedCoins);
    this.audio?.play({ type: 'mission-win' });
  }

  nudgeLabObject(dx, dy, togglePolarity = false) {
    if (!this.labMode || !this.labEditing) return false;
    const sc = readStarCode(this.profile);
    const co = sc.customOrbit;
    const baseAbs = Math.abs(co.planets[0]?.gm || 22000000);
    if (togglePolarity) {
      if (this.labTool === 0) {
        const p0 = co.planets[0] ?? { x: 360, y: 580, r: 44, gm: baseAbs, repulsive: false, sprite: 'planet_3' };
        return this.editLabAt({ x: p0.x, y: p0.y });
      }
      if (this.labTool === 1) {
        const p1 = co.planets[1];
        return this.editLabAt(p1 ? { x: p1.x, y: p1.y } : { x: 470, y: 490 });
      }
      this.labTool = (this.labTool + 1) % ORBIT_LAB_TOOLS.length;
      return true;
    }

    if (this.labTool === 0) {
      const p0 = co.planets[0] ?? { x: 360, y: 580, r: 44, gm: baseAbs, repulsive: false, sprite: 'planet_3' };
      let x = clamp(Math.round(p0.x + dx), 150, 630);
      let y = clamp(Math.round(p0.y + dy), 350, 840);
      [x, y] = this.pushOutsideCircle(x, y, 108, 786, 94);
      [x, y] = this.pushOutsideCircle(x, y, co.goalX, co.goalY, 96);
      if (co.planets[1]) [x, y] = this.pushOutsideCircle(x, y, co.planets[1].x, co.planets[1].y, p0.r + co.planets[1].r + 30);
      co.planets[0] = { ...p0, x, y };
    } else if (this.labTool === 1) {
      const p1 = co.planets[1] ?? { x: 470, y: 490, r: 36, gm: Math.round(baseAbs * 0.85), repulsive: false, sprite: 'planet_2' };
      let x = clamp(Math.round(p1.x + dx), 150, 630);
      let y = clamp(Math.round(p1.y + dy), 350, 840);
      [x, y] = this.pushOutsideCircle(x, y, 108, 786, 88);
      [x, y] = this.pushOutsideCircle(x, y, co.goalX, co.goalY, 90);
      if (co.planets[0]) [x, y] = this.pushOutsideCircle(x, y, co.planets[0].x, co.planets[0].y, co.planets[0].r + p1.r + 30);
      co.planets[1] = { ...p1, x, y };
    } else if (this.labTool === 2) {
      const b0 = co.beacons[0] ?? { x: 260, y: 480, r: 32 };
      return this.editLabAt({ x: clamp(b0.x + dx, 150, 630), y: clamp(b0.y + dy, 350, 840) });
    } else if (this.labTool === 3) {
      return this.editLabAt({ x: clamp(co.goalX + dx, 260, 630), y: clamp(co.goalY + dy, 340, 840) });
    }
    co.verified = false;
    co.imported = false;
    writeStarCode(this.profile, sc);
    this.ghostTrail = [];
    this.flight = null;
    this.wonLatch = false;
    return true;
  }

  act(rawAction, point = null, inputId = '') {
    let action = rawAction;
    const isKey = typeof inputId === 'string' && inputId.startsWith('key:');
    const isActKey = inputId === 'key:Space' || inputId === 'key:Enter';
    if (action === 'digit-0') {
      this.speakGuidance();
      return { type: 'select' };
    }
    if (action === 'digit-6') {
      this.uiCursorActive = true;
      if (this.focusZone === 'arena') {
        this.focusZone = 'chapters';
        this.zoneCol = this.labMode ? 2 : this.stage.chapter;
      } else {
        this.focusZone = 'arena';
      }
      return { type: 'select' };
    }
    if (/^digit-[7-9]$/.test(action ?? '')) {
      action = `orbit-ch-${Number(action.slice(6)) - 7}`;
    } else if (action === 'digit-5') {
      action = 'orbit-hint';
    }
    if (isKey && this.focusZone !== 'arena') {
      this.uiCursorActive = true;
      if (isActKey) {
        const list = this.zoneActions();
        action = list[clamp(this.zoneCol, 0, Math.max(0, list.length - 1))] ?? 'orbit-fire';
      } else if (action === 'left' || action === 'right') {
        const list = this.zoneActions();
        if (list.length > 1) {
          this.zoneCol = action === 'right' ? (this.zoneCol + 1) % list.length : (this.zoneCol + list.length - 1) % list.length;
        }
        return { type: 'select' };
      } else if (action === 'up') {
        if (this.focusZone === 'hint') { this.focusZone = 'deck'; this.zoneCol = 5; }
        else if (this.focusZone === 'deck') { this.focusZone = 'arena'; }
        else if (this.focusZone === 'stages') { this.focusZone = 'chapters'; this.zoneCol = this.labMode ? 2 : this.stage.chapter; }
        else if (this.focusZone === 'chapters') { this.focusZone = 'hint'; this.zoneCol = 0; }
        return { type: 'select' };
      } else if (action === 'down') {
        if (this.focusZone === 'chapters') { this.focusZone = 'stages'; this.zoneCol = this.labMode ? 0 : (this.stageIdx % 4); }
        else if (this.focusZone === 'stages') { this.focusZone = 'arena'; }
        else if (this.focusZone === 'deck') { this.focusZone = 'hint'; this.zoneCol = 0; }
        else if (this.focusZone === 'hint') { this.focusZone = 'chapters'; this.zoneCol = this.labMode ? 2 : this.stage.chapter; }
        return { type: 'select' };
      }
    } else if (isKey && !isActKey && !this.flight && (this.wonLatch || (!this.labEditing && ((action === 'up' && this.angleDeg >= 135) || (action === 'down' && this.angleDeg <= -85))))) {
      if (action === 'up') {
        this.uiCursorActive = true;
        this.focusZone = 'stages';
        this.zoneCol = this.labMode ? 0 : (this.stageIdx % 4);
        return { type: 'select' };
      }
      if (action === 'down') {
        this.uiCursorActive = true;
        this.focusZone = 'deck';
        this.zoneCol = 5;
        return { type: 'select' };
      }
    }
    if (this.focusZone === 'arena' && this.labMode && this.labEditing) {
      if (action === 'left') { this.labCursorActive = true; return this.nudgeLabObject(-24, 0) ? { type: 'select' } : null; }
      if (action === 'right') { this.labCursorActive = true; return this.nudgeLabObject(24, 0) ? { type: 'select' } : null; }
      if (action === 'down') { this.labCursorActive = true; return this.nudgeLabObject(0, 24) ? { type: 'select' } : null; }
      if (action === 'up') {
        this.labCursorActive = true;
        if (isActKey) {
          return this.nudgeLabObject(0, 0, true) ? { type: 'pickup' } : { type: 'select' };
        }
        return this.nudgeLabObject(0, -24) ? { type: 'select' } : null;
      }
    }
    if (this.focusZone === 'arena') {
      if (action === 'up') action = isActKey ? 'orbit-fire' : 'orbit-ang-up';
      else if (action === 'down') action = 'orbit-ang-dn';
      else if (action === 'left') action = 'orbit-pow-dn';
      else if (action === 'right') action = 'orbit-pow-up';
      else if (action === 'erase' || action === 'turn') action = 'orbit-reset';
      else if (/^digit-[1-4]$/.test(action ?? '')) action = `orbit-st-${Number(action.slice(6)) - 1}`;
    } else if (action === 'erase' || action === 'turn') {
      action = 'orbit-reset';
    } else if (/^digit-[1-4]$/.test(action ?? '')) {
      action = `orbit-st-${Number(action.slice(6)) - 1}`;
    }

    if (action?.startsWith('orbit-ch-')) {
      const ch = Number(action.slice(9));
      if (!canAccessStudioContent(this.profile, 'orbit-chapter', ch)) {
        this.passNoticeMs = 4200;
        return { type: 'locked' };
      }
      if (ch === 2) {
        this.openLab();
        return { type: 'select' };
      }
      if (ch === 0 || ch === 1) {
        this.selectStage(ch * 4);
        return { type: 'select' };
      }
    }
    if (action?.startsWith('orbit-st-')) {
      const idx = Number(action.slice(9));
      if (this.labMode) {
        if (idx >= 0 && idx < 3 && getPassStatus(this.profile).restricted) {
          this.passNoticeMs = 4200;
          return { type: 'locked' };
        }
        const sc = readStarCode(this.profile);
        if (idx === 0) {
          this.labEditing = !this.labEditing;
          this.flight = null;
          this.wonLatch = false;
          return { type: 'select' };
        }
        if (idx === 1) {
          this.labEditing = true;
          this.labTool = (this.labTool + 1) % ORBIT_LAB_TOOLS.length;
          return { type: 'select' };
        }
        if (idx === 2) {
          const curAbs = Math.abs(sc.customOrbit.planets[0]?.gm || 22000000);
          const nextAbs = curAbs < 18000000 ? 22000000 : curAbs < 28000000 ? 34000000 : 14000000;
          sc.customOrbit.planets = sc.customOrbit.planets.map((pl, pIdx) => ({
            ...pl,
            gm: (pl.repulsive ? -1 : 1) * Math.round(nextAbs * (pIdx === 0 ? 1 : 0.85)),
          }));
          sc.customOrbit.verified = false;
          sc.customOrbit.imported = false;
          writeStarCode(this.profile, sc);
          this.resetStage();
          return { type: 'select' };
        }
        if (idx === 3) {
          if (getPassStatus(this.profile).restricted) return { type: 'select', challengeModal: 'challenge-import' };
          if (sc.customOrbit.verified && !sc.customOrbit.imported) return { type: 'select', challengeModal: 'challenge' };
          if (!this.labEditing) return { type: 'select', challengeModal: 'challenge-import' };
          sc.customOrbit = emptyCustomOrbit();
          writeStarCode(this.profile, sc);
          this.labEditing = true;
          this.resetStage();
          return { type: 'turn' };
        }
        return null;
      }
      if (idx >= 0 && idx <= 3) {
        this.selectStage(this.stage.chapter * 4 + idx);
        return { type: 'select' };
      }
    }
    if (action === 'orbit-arena') {
      if (this.labMode && this.labEditing) {
        return this.editLabAt(point) ? { type: 'pickup' } : null;
      }
      return this.aimFromPoint(point) ? { type: 'select' } : null;
    }
    if (action === 'orbit-ang-up') return this.setAim(this.angleDeg + 3, this.powerPct) ? { type: 'select' } : null;
    if (action === 'orbit-ang-dn') return this.setAim(this.angleDeg - 3, this.powerPct) ? { type: 'select' } : null;
    if (action === 'orbit-pow-up') return this.setAim(this.angleDeg, this.powerPct + 5) ? { type: 'select' } : null;
    if (action === 'orbit-pow-dn') return this.setAim(this.angleDeg, this.powerPct - 5) ? { type: 'select' } : null;
    if (action === 'orbit-reset') {
      this.resetStage();
      return { type: 'turn' };
    }
    if (action === 'orbit-fire') {
      if (this.wonLatch) {
        if (this.labMode) {
          const isImp = Boolean(readStarCode(this.profile).customOrbit?.imported);
          const trialRestricted = getPassStatus(this.profile).restricted || isImp;
          this.labEditing = false;
          this.resetStage();
          return { type: 'select', challengeModal: trialRestricted ? 'challenge-import' : true };
        }
        const cap = getPassStatus(this.profile).restricted ? 4 : ORBIT_STAGES.length;
        this.selectStage((this.stageIdx + 1) % cap);
        return { type: 'select' };
      }
      return this.launchProbe(false);
    }
    if (action === 'orbit-hint') {
      if (this.isPassUpsellActive()) return { type: 'open-parents' };
      const reqShots = getActivePet(this.profile) === 'coco' ? 1 : 2;
      if (!this.wonLatch && !this.labMode && !this.clueOpen && this.shots < reqShots) {
        this.clueLockedMs = 2200;
        this.audio?.speak(`먼저 탐사선을 ${reqShots}번 이상 발사해 점선 궤적을 관찰한 뒤 궤도 단서를 열 수 있어요!`, 'friend');
        return { type: 'locked' };
      }
      this.clueOpen = !this.clueOpen;
      this.speakGuidance();
      return { type: 'select' };
    }
    return null;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.time += ms;
    this.clueLockedMs = Math.max(0, this.clueLockedMs - ms);
    this.passNoticeMs = Math.max(0, this.passNoticeMs - ms);
    this.hintPulseMs = Math.max(0, this.hintPulseMs - ms);
    if (this.flight) {
      // Each point in sim.points is 3 * 5ms = 15ms of orbital physics; play at 1.5x brisk visual speed (10ms per sample)
      this.flight.accumMs += ms;
      const advancePts = Math.floor(this.flight.accumMs / 9.5);
      if (advancePts > 0) {
        this.flight.accumMs -= advancePts * 9.5;
        this.flight.idx = Math.min(this.flight.sim.points.length - 1, this.flight.idx + advancePts);
        if (this.flight.idx >= this.flight.sim.points.length - 1) {
          this.finishFlight();
        }
      }
    }
  }

  chapterTabLabels() {
    return ORBIT_CHAPTERS.map((ch, idx) =>
      !canAccessStudioContent(this.profile, 'orbit-chapter', idx) ? `🔒 ${ch.short}` : ch.short
    );
  }

  labPillSpecs(sc = readStarCode(this.profile)) {
    const co = sc.customOrbit;
    const trialLocked = getPassStatus(this.profile).restricted;
    const gmAbs = Math.abs(co.planets[0]?.gm || 22000000);
    const gmTxt = gmAbs < 18000000 ? '약함' : gmAbs < 28000000 ? '보통' : '강함';
    return [
      trialLocked
        ? { txt: '🔒 내 문제 출제', bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: this.labEditing ? '★ 우주편집 ON' : co.verified ? '★ 문제 도전 중' : '▶ 출제검증 중', bg: this.labEditing ? '#be185d' : co.verified ? '#047857' : '#0369a1', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: `🔒 배치: ${ORBIT_LAB_TOOLS[this.labTool].name}`, bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: `배치: ${ORBIT_LAB_TOOLS[this.labTool].name}`, bg: '#1e1b4b', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: `🔒 중력세기: ${gmTxt}`, bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: `중력세기: ${gmTxt}`, bg: '#0f172a', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: '★ 새 코드입력', bg: '#0369a1', rim: '#fde047', col: '#ffffff' }
        : { txt: co.verified && !co.imported ? '★ 출제·코드' : (!this.labEditing ? '★ 새 코드입력' : '↺ 초안리셋'), bg: co.verified && !co.imported ? '#065f46' : (!this.labEditing ? '#0369a1' : '#334155'), rim: '#fde047', col: '#ffffff' },
    ];
  }

  stagePillLabels(sc = readStarCode(this.profile)) {
    if (this.labMode) return this.labPillSpecs(sc).map(p => p.txt);
    const ch = this.stage.chapter;
    return [0, 1, 2, 3].map((i) => {
      const sId = ch * 4 + i;
      const sInfo = ORBIT_STAGES[sId];
      const stars = sc.orbitPuzzles[sId] ?? 0;
      return `${sInfo.code} ${sInfo.title} (★ ${stars}/3)`;
    });
  }

  primaryFireLabel(sc = readStarCode(this.profile)) {
    if (this.wonLatch) {
      return this.labMode
        ? (getPassStatus(this.profile).restricted || sc.customOrbit.imported ? '★ 다른 코드 도전하기 ▶' : '★ 가족에게 출제하기 ▶')
        : '★ 다음 궤도 ▶';
    }
    return this.flight ? '궤도 비행 중...' : '▶ 탐사선 발사!';
  }

  render() {
    const a = this.art, c = a.c;
    const st = this.stage;
    const sc = readStarCode(this.profile);
    const tot = getOrbitStarsTotal(this.profile);

    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#070b1f');
    } else {
      a.rect(0, 0, 720, 1280, '#060a1cd6');
    }

    // 1. Header
    a.home(true);
    a.rect(121, 26, 392, 58, '#fffdf9', 29, '#f59e0b', 3.5);
    a.counter('중력 궤도 슬링샷 · 천체 물리', 317, 44, 356, 19, '#141026');
    a.counter(`궤도 ★ ${tot.stars}/${tot.maxStars} · 클리어 ${tot.cleared}/8`, 317, 68, 356, 13.5, '#0369a1');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, '#fde047');

    // 2. Chapter Tabs (#orbit-ch-0..2 at y=104, h=48) & Stage/Lab Pills (#orbit-st-0..3 at y=162, h=48)
    const chLabels = this.chapterTabLabels();
    ORBIT_CHAPTERS.forEach((ch, idx) => {
      const active = this.labMode ? idx === 2 : st.chapter === idx;
      const locked = !canAccessStudioContent(this.profile, 'orbit-chapter', idx);
      const tx = 34 + idx * 222, ty = 104, tw = 208, th = 48;
      a.rect(tx, ty, tw, th, active ? ch.color : locked ? '#0f172a' : '#1e293b', 15, active ? '#fde047' : '#334155', active ? 3.4 : 2.2);
      a.label(chLabels[idx], tx + tw * 0.5, ty + 24, 15, active ? '#ffffff' : locked ? '#cbd5e1' : '#ffffff', '#141026');
    });

    if (this.labMode) {
      this.labPillSpecs(sc).forEach((pl, i) => {
        const tx = 34 + i * 166, ty = 162, tw = 154, th = 48;
        a.rect(tx, ty, tw, th, pl.bg, 15, pl.rim, 2.6);
        a.counter(pl.txt, tx + tw * 0.5, ty + 24, tw - 14, 13.5, pl.col);
      });
    } else {
      for (let i = 0; i < 4; i++) {
        const sId = st.chapter * 4 + i;
        const sInfo = ORBIT_STAGES[sId];
        const active = this.stageIdx === sId;
        const stars = sc.orbitPuzzles[sId] ?? 0;
        const tx = 34 + i * 166, ty = 162, tw = 154, th = 48;
        a.rect(tx, ty, tw, th, active ? '#fef9c3' : stars > 0 ? '#064e3b' : '#0f172a', 15, active ? '#f59e0b' : stars > 0 ? '#10b981' : '#475569', active ? 3.4 : 2.2);
        a.text(sInfo.code, tx + 42, ty + 24, 16, active ? '#141026' : '#ffffff', 'center', 900);
        for (let k = 0; k < 3; k++) {
          a.star(tx + 86 + k * 21, ty + 24, 7.5, k < stars ? '#fbbf24' : '#475569', '#141026', 1.3);
        }
      }
    }

    // 3. Non-Occluding Telemetry OR Pólya Look-Back Victory Ribbon (y=222..282)
    if (this.wonLatch) {
      a.rect(34, 222, 652, 60, '#065f46', 22, '#fde047', 3.8);
      for (let k = 0; k < 3; k++) {
        a.star(68 + k * 28, 252, 10.5, k < this.earnedStars ? '#fde047' : '#475569', '#141026', 1.8);
      }
      const winTxt = this.labMode && getPassStatus(this.profile).restricted
        ? `★ 친구 궤도 문제 격파! +${this.earnedCoins}코인 · 나만의 복수전 출제는 [보호자 센터] 올인원 패스!`
        : `★ ${st.code} 스윙바이 도킹 성공! +${this.earnedCoins}코인 · 완성된 곡선 궤도를 감상하세요!`;
      a.counter(winTxt, 152, 252, 514, 15.5, '#fef08a', 'left');
    } else {
      a.rect(34, 224, 652, 56, '#0f172ae8', 20, '#f59e0b', 2.8);
      a.counter(`★ ${st.code} ${st.title}`, 58, 252, 300, 17, '#fde047', 'left');
      const sign = this.angleDeg >= 0 ? '+' : '';
      a.counter(`각도 ${sign}${this.angleDeg}° · 추력 ${this.powerPct}% · 발사 ${this.shots}/${st.par}회`, 664, 252, 300, 14, '#7effe8', 'right');
    }

    // 4. Space Orbital Arena (#orbit-arena: x=40, y=292, w=640, h=608)
    a.rect(34, 288, 652, 616, '#070d24f2', 26, this.wonLatch ? '#fde047' : '#38bdf8', this.wonLatch ? 4.4 : 3.4);
    c.save();
    c.beginPath();
    c.roundRect(40, 292, 640, 608, 22);
    c.clip();

    // Subtle polar star-grid lines
    for (let gx = 120; gx < 680; gx += 120) a.line([[gx, 292], [gx, 900]], '#1e293b88', 1.4);
    for (let gy = 392; gy < 900; gy += 120) a.line([[40, gy], [680, gy]], '#1e293b88', 1.4);

    // Gravitational Well Rings (PhET: make invisible force magnitude & direction visible!)
    for (const pl of (st.planets ?? [])) {
      const wellR = Math.min(168, pl.r + Math.sqrt(Math.abs(pl.gm)) * 0.022);
      const col = pl.repulsive ? '#f43f5e' : '#38bdf8';
      for (const frac of [1, 0.72, 0.48]) {
        const rr = pl.r + (wellR - pl.r) * frac;
        a.ellipse(pl.x, pl.y, rr, rr, pl.repulsive ? '#f43f5e0c' : '#38bdf80d', col + '44', 1.8);
      }
    }

    // Previous Shot Ghost Trajectory (Hypothesis comparison!)
    if (this.ghostTrail.length > 1) {
      for (let i = 0; i < this.ghostTrail.length; i += 2) {
        const pt = this.ghostTrail[i];
        a.ellipse(pt.x, pt.y, 3.2, 3.2, this.wonLatch ? '#fde047cc' : '#94a3b8aa');
      }
      if (this.ghostLabel) {
        a.counter(this.ghostLabel, 64, 320, 290, 12.5, '#cbd5e1', 'left');
      }
    }

    // Live Flight Trail
    if (this.flight) {
      const pts = this.flight.sim.points;
      for (let i = 0; i <= this.flight.idx; i++) {
        const pt = pts[i];
        a.ellipse(pt.x, pt.y, 4.2, 4.2, '#38bdf8');
      }
    }

    // Asteroid Obstacles
    for (const ast of (st.asteroids ?? [])) {
      if (!drawSpriteFit(c, 'meteor', ast.x, ast.y, ast.r * 2.15)) {
        a.ellipse(ast.x, ast.y, ast.r, ast.r, '#475569', '#141026', 3);
      }
    }

    // Orbital Relay Beacons
    (st.beacons ?? []).forEach((b, bIdx) => {
      let lit = this.wonLatch;
      if (this.flight) {
        const pts = this.flight.sim.points;
        for (let i = 0; i <= this.flight.idx; i++) {
          if (Math.hypot(pts[i].x - b.x, pts[i].y - b.y) <= (b.r ?? 28) + 9) {
            lit = true;
            break;
          }
        }
      }
      if (this.hintPulseMs > 0) {
        const pr = (b.r ?? 28) + 8 + Math.sin(this.time / 120) * 5;
        a.ellipse(b.x, b.y, pr, pr, '#fde04724', '#fde047', 3.4);
      }
      a.ellipse(b.x, b.y, b.r ?? 28, b.r ?? 28, lit ? '#10b98138' : '#0ea5e922', lit ? '#34d399' : '#38bdf8', 3.8);
      a.star(b.x, b.y, 10, lit ? '#fde047' : '#7dd3fc');
    });

    // Planets & Repulsive Pulsars
    for (const pl of (st.planets ?? [])) {
      if (pl.repulsive) {
        const pulse = Math.sin(this.time / 160) * 4;
        a.ellipse(pl.x, pl.y, pl.r + pulse, pl.r + pulse, '#be123c66', '#fb7185', 4);
        a.ellipse(pl.x, pl.y, pl.r * 0.65, pl.r * 0.65, '#fda4af', '#ffffff', 2.5);
        a.text('척력', pl.x, pl.y, 13, '#881337', 'center', 900);
      } else {
        a.ellipse(pl.x, pl.y, pl.r + 3, pl.r + 3, '#0ea5e933', '#7dd3fc88', 2.2);
        if (!drawSpriteFit(c, pl.sprite ?? 'planet_2', pl.x, pl.y, pl.r * 2.25)) {
          a.ellipse(pl.x, pl.y, pl.r, pl.r, '#0284c7', '#141026', 3);
        }
      }
    }

    // Goal Star Station
    {
      const g = st.goal;
      const pulse = Math.sin(this.time / 200) * 3.5;
      a.ellipse(g.x, g.y, (g.r ?? 32) + pulse, (g.r ?? 32) + pulse, '#f59e0b33', '#fde047', 3.6);
      a.star(g.x, g.y, 22 + pulse * 0.3, '#fde047', '#141026', 2.8);
    }

    // WCAG 2.4.7 / 2.5.7 Keyboard Lab Object Focus Reticle
    if (this.labMode && this.labEditing && this.labCursorActive) {
      const co = sc.customOrbit;
      const focusTarget = this.labTool === 0 ? co.planets[0]
        : this.labTool === 1 ? (co.planets[1] ?? { x: 470, y: 490, r: 36 })
        : this.labTool === 2 ? (co.beacons[0] ?? { x: 260, y: 480, r: 32 })
        : { x: co.goalX, y: co.goalY, r: 32 };
      if (focusTarget) {
        const fr = (focusTarget.r ?? 36) + 12;
        a.ellipse(focusTarget.x, focusTarget.y, fr, fr, '#fde04714', '#fde047', 3.8);
        a.ellipse(focusTarget.x, focusTarget.y, fr + 6, fr + 6, '#00000000', '#38bdf8', 2);
      }
    }

    // Launch Pad & Non-Spoiler Short Initial Velocity Vector (~88px tangent only!)
    {
      const lx = st.launch.x, ly = st.launch.y;
      a.ellipse(lx, ly, 24, 24, '#1e293b', '#38bdf8', 3.2);
      const rad = (this.angleDeg * Math.PI) / 180;
      const vecLen = 46 + (this.powerPct / 100) * 58;
      const tx = lx + Math.cos(rad) * vecLen;
      const ty = ly - Math.sin(rad) * vecLen;
      if (!this.flight && !this.wonLatch) {
        a.line([[lx, ly], [tx, ty]], '#fde047', 5.5);
        a.ellipse(tx, ty, 7, 7, '#fef08a', '#141026', 2);
      }

      // Draw Rocket Probe (at launch pad, flying along trajectory, or docked at Goal Star Station on win!)
      const dockedPt = this.wonLatch && this.ghostTrail.length > 0 ? this.ghostTrail[this.ghostTrail.length - 1] : null;
      const curPt = this.flight
        ? this.flight.sim.points[this.flight.idx]
        : dockedPt ?? { x: lx, y: ly, vx: Math.cos(rad), vy: -Math.sin(rad) };
      if (dockedPt) {
        a.ellipse(curPt.x, curPt.y, 30, 30, '#10b98133', '#34d399', 2.8);
      }
      const rot = Math.atan2(curPt.vy, curPt.vx) + Math.PI * 0.5;
      if (!drawSpriteFit(c, 'jet', curPt.x, curPt.y, 52, rot)) {
        a.star(curPt.x, curPt.y, 14, '#ffffff', '#141026', 2);
      }
    }

    c.restore();

    // 5. Precision Flight Deck Controls (y=916..1012)
    a.rect(34, 916, 86, 44, '#1e293b', 14, '#38bdf8', 2.5);
    a.counter('각도 +3°', 77, 938, 74, 13.5, '#ffffff');
    a.rect(34, 968, 86, 44, '#1e293b', 14, '#38bdf8', 2.5);
    a.counter('각도 -3°', 77, 990, 74, 13.5, '#ffffff');

    a.rect(130, 916, 86, 96, '#1e293b', 18, '#2dd4bf', 2.5);
    a.counter('추력', 173, 950, 72, 13.5, '#a7f3d0');
    a.label('-5%', 173, 980, 18, '#ffffff', '#141026');

    a.rect(224, 916, 86, 96, '#1e293b', 18, '#2dd4bf', 2.5);
    a.counter('추력', 267, 950, 72, 13.5, '#a7f3d0');
    a.label('+5%', 267, 980, 18, '#ffffff', '#141026');

    a.rect(320, 916, 108, 96, '#334155', 20, '#141026', 3);
    a.label('↺ 재정비', 374, 964, 16.5, '#ffffff', '#141026');

    const isGoldFire = !this.wonLatch && !this.flight;
    const fireCol = this.wonLatch ? '#047857' : this.flight ? '#475569' : '#fbbf24';
    a.rect(438, 916, 248, 96, fireCol, 22, '#141026', 3.5);
    const fireTxt = this.primaryFireLabel(sc);
    if (isGoldFire) a.counter(fireTxt, 562, 964, 220, 20, '#141026');
    else a.label(fireTxt, 562, 964, this.wonLatch && this.labMode ? 18.5 : 20, '#ffffff', '#141026');

    // 6. Companion Tip & 2-Shot Orbital Thinking Clue Card (y=1030..1122)
    const upsell = this.isPassUpsellActive();
    const tipRim = upsell || this.wonLatch ? '#10b981' : this.clueOpen ? '#f59e0b' : '#38bdf8';
    const tipBg = this.passNoticeMs > 0 || this.clueOpen ? '#fffbeb' : this.wonLatch ? '#ecfdf5' : '#fffdf9';
    a.rect(34, 1030, 652, 92, tipBg, 22, tipRim, 3.2);
    const pet = getActivePet(this.profile);
    if (pet && pet !== 'none') drawCompanionPet(c, pet, 74, 1076, this.time, 0.72);
    else drawSpriteFit(c, 'buddy_pico', 74, 1076, 54);
    const reqShots = pet === 'coco' ? 1 : 2;
    const msg = this.passNoticeMs > 0
      ? '★ 심화 챕터와 출제 연구소는 오른쪽 [🔒 패스 해금]에서 보호자 확인 후 열려요!'
      : this.clueLockedMs > 0
        ? `먼저 탐사선을 ${reqShots}번 이상 발사해 점선 궤적을 관찰한 뒤 궤도 단서를 열 수 있어요! (${this.shots}/${reqShots})`
        : this.clueOpen
          ? (st.clue ?? st.tip)
          : this.wonLatch
            ? this.buildSolvedReflection()
            : st.tip;
    a.counter(msg, 114, 1076, 418, 14, this.clueOpen ? '#b45309' : this.wonLatch && this.passNoticeMs <= 0 ? '#065f46' : '#0f172a', 'left');

    const canClue = upsell || this.wonLatch || this.labMode || this.shots >= reqShots;
    const hBg = upsell ? '#047857' : this.wonLatch ? (this.clueOpen ? '#0369a1' : '#047857') : this.clueOpen ? '#b45309' : canClue ? '#0369a1' : '#334155';
    const hLbl = upsell
      ? '🔒 패스 해금'
      : this.wonLatch
        ? (this.clueOpen ? '회고 보기' : '★ 원리 보기')
        : this.clueOpen ? '단서 닫기' : canClue ? '★ 궤도단서' : `단서 ${this.shots}/${reqShots}`;
    a.rect(544, 1044, 132, 64, hBg, 16, canClue ? '#fde047' : '#64748b', 2.8);
    a.counter(hLbl, 610, 1076, 116, 14.5, '#ffffff');
    const zRect = this.zoneFocusRect();
    if (zRect) {
      const [rx, ry, rw, rh, rr] = zRect;
      c.strokeStyle = '#fde047';
      a.rect(rx - 5, ry - 5, rw + 10, rh + 10, 'transparent', rr + 5, '#fde047', 4.5);
      c.strokeStyle = '#38bdf8';
      a.rect(rx - 9, ry - 9, rw + 18, rh + 18, 'transparent', rr + 8, '#38bdf8', 2.2);
    }
  }

  snapshot() {
    const tot = getOrbitStarsTotal(this.profile);
    const sc = readStarCode(this.profile);
    return {
      stageIdx: this.stageIdx,
      stageCode: this.stage.code,
      labMode: this.labMode,
      labEditing: this.labEditing,
      labVerified: sc.customOrbit.verified,
      angleDeg: this.angleDeg,
      powerPct: this.powerPct,
      shots: this.shots,
      flying: Boolean(this.flight),
      clueOpen: this.clueOpen,
      won: this.wonLatch,
      earnedStars: this.earnedStars,
      totalStars: tot.stars,
      clearedStages: tot.cleared,
    };
  }
}
