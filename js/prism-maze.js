import { Art } from './art.js';
import { getAcademyStatus } from './academy.js';
import { writeFunRecord, recordCogStat } from './fun-games.js';
import { emptyCustomPrism, readStarCode, writeStarCode, getPrismStarsTotal, getPassStatus, canAccessStudioContent } from './game-mods.js';
import { getActivePet, drawCompanionPet, recordDailyEvent } from './progression.js';
import { drawSpriteFit, drawBg, ensureSprites } from './sprites.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const DR = [0, 1, 0, -1];
const DC = [1, 0, -1, 0];

const BEAM_COLORS = Object.freeze({
  gold: { core: '#fef08a', glow: '#f59e0b', label: '황금' },
  cyan: { core: '#e0f2fe', glow: '#06b6d4', label: '민트' },
  pink: { core: '#fce7f3', glow: '#ec4899', label: '핑크' },
});

export const PRISM_CHAPTERS = Object.freeze([
  { id: 0, short: '1장 반사각', color: '#0369a1' },
  { id: 1, short: '2장 분광색', color: '#047857' },
  { id: 2, short: '3장 포털광', color: '#6d28d9' },
  { id: 3, short: '★ 내실험실', color: '#be185d' },
]);

export const LAB_TOOLS = Object.freeze([
  { id: 0, name: '암석벽' },
  { id: 1, name: '관문링' },
  { id: 2, name: '목표별' },
  { id: 3, name: '발사위치' },
]);

export const PRISM_STAGES = Object.freeze([
  // Chapter 1: 90-Degree Optical Reflection & Double-Sided Mirrors
  {
    id: 0, chapter: 0, code: '1-1', title: '직각 굴절의 첫걸음', par: 2,
    inventory: { mirror: 2, split: 0 },
    tip: '빈 칸을 탭해 거울을 놓고, 한 번 더 탭하면 각도(/ · \\)가 돌아가요! 관문 링을 거쳐 별을 비추세요.',
    clue: '역추적 단서: 오른쪽 위 별에 빛이 가로로 들어오려면, 관문 링 바로 위 칸에서 빛이 오른쪽으로 꺾여야 해요!',
    emitter: { r: 2, c: 0, dir: 0, color: 'gold' },
    walls: [[2, 4]], gates: [[1, 3]],
    targets: [{ r: 0, c: 5, color: 'gold' }],
  },
  {
    id: 1, chapter: 0, code: '1-2', title: '암석 우회 페리스코프', par: 3,
    inventory: { mirror: 3, split: 0 },
    tip: '아래쪽 암석이 직진을 막고 있어요! 오른쪽 두 개의 관문 링을 모두 통과해 아래쪽 별을 비춰 보세요.',
    clue: '역추적 단서: 맨 아래 별을 켜려면 암석 아래쪽 줄에서 왼쪽으로 빛을 보내야 해요. 두 관문 링을 계단처럼 거쳐 내려가 보세요!',
    emitter: { r: 0, c: 1, dir: 1, color: 'gold' },
    walls: [[3, 1]], gates: [[2, 3], [4, 4]],
    targets: [{ r: 5, c: 1, color: 'gold' }],
  },
  {
    id: 2, chapter: 0, code: '1-3', title: '고정 거울과의 협동', par: 2,
    inventory: { mirror: 2, split: 0 },
    tip: '나사 박힌 보라색 고정 거울은 움직이지 않아요! 고정 거울 두 개에 빛이 튕기도록 입사각을 설계하세요.',
    clue: '역추적 단서: 마지막 별 오른쪽의 관문 링을 통과하려면, 오른쪽 고정 거울에서 내려온 빛을 맨 아랫줄에서 왼쪽으로 꺾어 주어야 해요!',
    emitter: { r: 4, c: 0, dir: 0, color: 'gold' },
    fixed: [{ r: 1, c: 2, kind: 'slash' }, { r: 1, c: 4, kind: 'back' }],
    walls: [[4, 3]], gates: [[3, 4], [5, 3]],
    targets: [{ r: 5, c: 1, color: 'gold' }],
  },
  {
    id: 3, chapter: 0, code: '1-4', title: '거울 한 장의 앞면과 뒷면', par: 2,
    inventory: { mirror: 2, split: 0 },
    tip: '네 번 꺾어야 하는데 거울이 2개뿐이에요! 거울 한 장의 앞면과 뒷면에 빛을 두 번 반사시킬 수 있을까요?',
    clue: '역추적 단서: 위쪽 고정 거울 두 개를 돈 빛이 아래로 내려온 뒤 다시 처음 거울의 [뒷면]을 치고 내려가도록 같은 열에 거울 두 개를 배치해 보세요!',
    emitter: { r: 2, c: 0, dir: 0, color: 'gold' },
    fixed: [{ r: 0, c: 2, kind: 'slash' }, { r: 0, c: 4, kind: 'back' }],
    walls: [[3, 0], [3, 4]], gates: [[0, 3], [4, 2]],
    targets: [{ r: 5, c: 2, color: 'gold' }],
  },
  // Chapter 2: Beam Splitting & Chromatic Filters
  {
    id: 4, chapter: 1, code: '2-1', title: '쌍둥이 별과 분광 프리즘', par: 3,
    inventory: { mirror: 2, split: 1 },
    tip: '별 수신기는 빛을 흡수해요! 아래 도구함에서 [+ 분광기]를 선택해 빛을 위아래 두 갈래로 나누어 보세요.',
    clue: '역추적 단서: 맨 윗줄과 맨 아랫줄 관문 링에 동시에 빛이 가야 해요. 발사선 중간에서 분광기로 위·아래를 나눈 뒤 같은 열의 위·아래 끝에서 오른쪽으로 꺾어 보세요!',
    emitter: { r: 2, c: 0, dir: 0, color: 'gold' },
    gates: [[0, 4], [5, 4]],
    targets: [{ r: 0, c: 5, color: 'gold' }, { r: 5, c: 5, color: 'gold' }],
  },
  {
    id: 5, chapter: 1, code: '2-2', title: '민트와 핑크 빛의 분기', par: 3,
    inventory: { mirror: 2, split: 1 },
    tip: '색깔 별은 같은 색 필터를 통과한 빛으로만 켜져요! 위쪽 민트 별과 왼쪽 아래 핑크 별의 방향을 비교하세요.',
    clue: '역추적 단서: 민트 필터와 핑크 필터가 같은 세로줄에 위·아래로 놓여 있어요! 두 필터 한가운데에 분광기를 놓으면 한 번에 두 색깔 빛을 만들 수 있어요.',
    emitter: { r: 2, c: 0, dir: 0, color: 'gold' },
    fixed: [{ r: 1, c: 2, kind: 'filter_cyan' }, { r: 4, c: 2, kind: 'filter_pink' }],
    targets: [{ r: 0, c: 4, color: 'cyan' }, { r: 5, c: 0, color: 'pink' }],
  },
  {
    id: 6, chapter: 1, code: '2-3', title: '3색 성단 연쇄 분광', par: 3,
    inventory: { mirror: 1, split: 2 },
    tip: '황금·민트·핑크 세 개의 별을 동시에 켜야 해요! 분광기를 두 번 연속 거쳐 색이 바뀌는 순서를 추적해 보세요.',
    clue: '역추적 단서: 첫 분광기에서 왼쪽 황금 별과 오른쪽 민트 필터로 나누고, 민트 필터를 지난 빛을 두 번째 분광기로 다시 위쪽 민트 별과 아래쪽 핑크 필터로 나누어 보세요!',
    emitter: { r: 0, c: 2, dir: 1, color: 'gold' },
    fixed: [{ r: 2, c: 3, kind: 'filter_cyan' }, { r: 4, c: 4, kind: 'filter_pink' }],
    targets: [{ r: 2, c: 0, color: 'gold' }, { r: 0, c: 4, color: 'cyan' }, { r: 5, c: 1, color: 'pink' }],
  },
  {
    id: 7, chapter: 1, code: '2-4', title: '십자 교차 광선 관문', par: 4,
    inventory: { mirror: 3, split: 1 },
    tip: '민트 광선과 황금 광선이 빈 공간과 관문 링에서는 서로 방해하지 않고 가로·세로로 교차해 지나갈 수 있어요!',
    clue: '역추적 단서: 아래쪽 민트 별은 위에서 내려오는 민트 빛으로 켜고, 오른쪽 위 황금 별은 아래 고정 거울과 관문 링을 지난 빛을 오른쪽에서 위로 올려 켜 보세요!',
    emitter: { r: 3, c: 0, dir: 0, color: 'gold' },
    fixed: [{ r: 1, c: 1, kind: 'filter_cyan' }, { r: 4, c: 1, kind: 'back' }],
    gates: [[4, 3]],
    targets: [{ r: 5, c: 3, color: 'cyan' }, { r: 1, c: 5, color: 'gold' }],
  },
  // Chapter 3: Directional Warp Portals & Master Optics
  {
    id: 8, chapter: 2, code: '3-1', title: '밀실의 방향 보존 포털', par: 2,
    inventory: { mirror: 2, split: 0 },
    tip: '포털에 들어간 빛은 반대편 포털에서 [들어갈 때와 똑같은 방향]으로 튀어나와요! 어느 방향에서 넣어야 할까요?',
    clue: '역추적 단서: 밀실 속 별은 오른쪽 포털의 바로 왼쪽에 있어요! 따라서 아래쪽 포털에도 빛이 [오른쪽에서 왼쪽]으로 들어가도록 관문 링 아래에서 꺾어 보세요.',
    emitter: { r: 0, c: 0, dir: 0, color: 'gold' },
    walls: [[0, 4], [1, 3], [2, 4]], gates: [[2, 2]],
    portalA: [4, 1], portalB: [1, 5],
    targets: [{ r: 1, c: 4, color: 'gold' }],
  },
  {
    id: 9, chapter: 2, code: '3-2', title: '차원 도약 분광 작전', par: 3,
    inventory: { mirror: 2, split: 1 },
    tip: '한 갈래는 왼쪽 관문을 돌아 황금 별로, 다른 갈래는 포털을 건너 민트 필터를 통과해 오른쪽 별로 보내 보세요!',
    clue: '역추적 단서: 포털 출구가 맨 윗줄 민트 필터 왼쪽에 있어요! 발사 빛을 포털과 같은 가로줄에서 분광해 오른쪽 포털로 집어넣으면 필터를 곧장 통과해요.',
    emitter: { r: 5, c: 1, dir: 3, color: 'gold' },
    fixed: [{ r: 0, c: 3, kind: 'filter_cyan' }],
    walls: [[1, 1]], gates: [[1, 0]],
    portalA: [3, 4], portalB: [0, 1],
    targets: [{ r: 0, c: 0, color: 'gold' }, { r: 2, c: 5, color: 'cyan' }],
  },
  {
    id: 10, chapter: 2, code: '3-3', title: '포털 순환 양면 반사', par: 2,
    inventory: { mirror: 2, split: 0 },
    tip: '위쪽 포털로 올려보낸 빛이 아래 포털로 나와 다시 아까 그 거울의 뒷면을 치도록 순환 고리를 설계해 보세요!',
    clue: '역추적 단서: 아래 포털에서 위로 나온 빛이 고정 거울에 맞고 왼쪽으로 가요! 처음 위쪽 포털로 빛을 올려보냈던 거울의 뒷면에 다시 부딪혀 핑크 필터로 내려가게 해 보세요.',
    emitter: { r: 3, c: 0, dir: 0, color: 'gold' },
    fixed: [{ r: 3, c: 4, kind: 'back' }, { r: 4, c: 2, kind: 'filter_pink' }],
    portalA: [0, 2], portalB: [5, 4],
    targets: [{ r: 5, c: 0, color: 'pink' }],
  },
  {
    id: 11, chapter: 2, code: '3-4', title: '은하 프리즘 마스터 졸업장', par: 4,
    inventory: { mirror: 3, split: 1 },
    tip: '분광·색채 변환·방향 보존 포털·관문 링을 모두 결합해 민트 별과 핑크 별을 동시에 점등하는 최종 시험이에요!',
    clue: '역추적 단서: 핑크 필터 바로 위 줄에서 분광해 아래는 핑크 필터로, 위는 민트 필터를 거쳐 포털로 보내세요! 포털에서 나온 민트 빛을 관문 링 위에서 아래로 꺾으면 완성돼요.',
    emitter: { r: 2, c: 0, dir: 0, color: 'gold' },
    fixed: [{ r: 0, c: 2, kind: 'filter_cyan' }, { r: 4, c: 1, kind: 'filter_pink' }],
    gates: [[4, 4]],
    portalA: [0, 4], portalB: [3, 2],
    targets: [{ r: 5, c: 4, color: 'cyan' }, { r: 5, c: 3, color: 'pink' }],
  },
]);

export class PrismMazeDirector {
  constructor(ctx, profile, audio = null) {
    this.art = new Art(ctx);
    this.profile = profile;
    this.audio = audio;
    this.time = 0;
    this.stageIdx = 0;
    this.labMode = false;
    this.labEditing = false;
    this.labTool = 0;
    this.selectedTool = 'mirror'; // 'mirror' | 'split'
    this.placed = new Map(); // 'r,c' -> 'slash' | 'back' | 'split'
    this.trace = { segments: [], litTargets: new Set(), litGates: new Set(), won: false };
    this.wonLatch = false;
    this.earnedStars = 0;
    this.earnedCoins = 0;
    this.moves = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.hintPulseCell = null;
    this.hintPulseMs = 0;
    this.passNoticeMs = 0;
    this.cursorRow = 2;
    this.cursorCol = 1;
    this.cursorActive = false;
    this.focusZone = 'grid';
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
    this.cursorActive = false;
    this.focusZone = 'grid';
    this.zoneCol = 0;
    this.resetStage();
  }

  zoneActions() {
    if (this.focusZone === 'chapters') return ['prism-ch-0', 'prism-ch-1', 'prism-ch-2', 'prism-ch-3'];
    if (this.focusZone === 'stages') return ['prism-st-0', 'prism-st-1', 'prism-st-2', 'prism-st-3'];
    if (this.focusZone === 'tools') return ['prism-tool-mirror', 'prism-tool-split', 'prism-clear', 'prism-next'];
    if (this.focusZone === 'hint') return ['prism-hint'];
    return [];
  }

  zoneFocusRect() {
    if (!this.cursorActive || this.focusZone === 'grid') return null;
    const list = this.zoneActions();
    const act = list[clamp(this.zoneCol, 0, Math.max(0, list.length - 1))];
    if (act?.startsWith('prism-ch-')) return [34 + Number(act.slice(9)) * 166, 104, 154, 48, 15];
    if (act?.startsWith('prism-st-')) return [34 + Number(act.slice(9)) * 166, 162, 154, 48, 15];
    if (act === 'prism-tool-mirror') return [34, 924, 198, 96, 22];
    if (act === 'prism-tool-split') return [244, 924, 198, 96, 22];
    if (act === 'prism-clear') return [454, 924, 108, 96, 22];
    if (act === 'prism-next') return [572, 924, 114, 96, 22];
    if (act === 'prism-hint') return [544, 1054, 132, 62, 16];
    return null;
  }

  buildLabStage() {
    const cp = readStarCode(this.profile).customPrism;
    return {
      id: 'lab',
      chapter: 3,
      code: '실험',
      title: cp.imported ? '가족·친구 광학 도전장 ★' : cp.verified ? '우주 광학 실험실 (인증 ✓)' : '우주의 새 레이저 문제 (미인증)',
      par: cp.mirrors + cp.splits,
      inventory: { mirror: cp.mirrors, split: cp.splits },
      tip: this.labEditing
        ? '격자를 터치해 암석벽·관문링·목표별·발사기를 배치한 뒤 [↺ 도전모드]를 눌러 해법을 증명해 보세요!'
        : cp.imported
          ? '★ 가족·친구가 보낸 UJP1 레이저 미로예요! 거울과 분광기를 배치해 목표 별을 밝혀 보세요!'
          : cp.verified
            ? '★ 우주 광학 출제 인증 완료! [↺ 초기화]를 눌러 가족에게 내 레이저 미로를 출제해 보세요!'
            : '거울과 분광기를 배치해 내가 만든 레이저 미로가 실제로 풀리는지 출제 인증을 완료하세요!',
      clue: '역추적 단서: 내가 놓은 목표 별에서 출발 발사기 쪽으로 빛의 각도를 거꾸로 되짚으며 암석 위치나 거울 개수를 조절해 보세요!',
      emitter: { r: cp.emitterRow, c: 0, dir: 0, color: 'gold' },
      walls: cp.walls.map(w => [...w]),
      gates: cp.gates.map(g => [...g]),
      targets: [{ r: cp.targetRow, c: cp.targetCol, color: 'gold' }],
    };
  }

  get stage() {
    return this.labMode ? this.buildLabStage() : (PRISM_STAGES[this.stageIdx] ?? PRISM_STAGES[0]);
  }

  selectStage(idx) {
    this.labMode = false;
    this.labEditing = false;
    this.stageIdx = clamp(idx, 0, PRISM_STAGES.length - 1);
    this.resetStage();
  }

  openLab() {
    this.labMode = true;
    const cp = readStarCode(this.profile).customPrism;
    this.labEditing = !cp.verified;
    this.resetStage();
  }

  openChallengePlay() {
    const cp = readStarCode(this.profile).customPrism;
    if (!cp?.verified) return false;
    this.labMode = true;
    this.labEditing = false;
    this.resetStage();
    return true;
  }

  resetStage() {
    this.placed.clear();
    const st = this.stage;
    const inv = st.inventory;
    this.selectedTool = inv.mirror > 0 ? 'mirror' : 'split';
    this.cursorRow = clamp(st.emitter.r + DR[st.emitter.dir], 0, 5);
    this.cursorCol = clamp(st.emitter.c + DC[st.emitter.dir], 0, 5);
    this.wonLatch = false;
    this.earnedStars = 0;
    this.earnedCoins = 0;
    this.moves = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.passNoticeMs = 0;
    this.recomputeTrace(false);
  }

  isPassUpsellActive() {
    return getPassStatus(this.profile).restricted && (this.passNoticeMs > 0 || (this.wonLatch && (this.labMode || this.stageIdx >= 3)));
  }

  buildSolvedReflection() {
    const used = this.usedCounts();
    if (used.split > 0) return '★ 분광 회로 성공! 빛을 두 갈래로 나누고 입사각=반사각 경로를 맞춰 과녁 별을 밝혔어요!';
    return `★ 광학 반사 성공! 입사각=반사각 원리로 거울 ${Math.max(1, used.mirror)}개를 맞춰 과녁 별을 밝혔어요!`;
  }

  usedCounts() {
    let mirror = 0, split = 0;
    for (const v of this.placed.values()) {
      if (v === 'split') split += 1;
      else mirror += 1;
    }
    return { mirror, split, total: mirror + split };
  }

  isCellOccupiedFixed(r, c) {
    const st = this.stage;
    if (st.emitter.r === r && st.emitter.c === c) return true;
    if ((st.walls ?? []).some(w => w[0] === r && w[1] === c)) return true;
    if ((st.gates ?? []).some(g => g[0] === r && g[1] === c)) return true;
    if ((st.fixed ?? []).some(f => f.r === r && f.c === c)) return true;
    if ((st.targets ?? []).some(t => t.r === r && t.c === c)) return true;
    if (st.portalA && st.portalA[0] === r && st.portalA[1] === c) return true;
    if (st.portalB && st.portalB[0] === r && st.portalB[1] === c) return true;
    return false;
  }

  recomputeTrace(allowWinTrigger = true) {
    const st = this.stage;
    const segments = [];
    const litTargets = new Set();
    const litGates = new Set();
    const visited = new Set();
    const queue = [{ r: st.emitter.r, c: st.emitter.c, dir: st.emitter.dir, color: st.emitter.color ?? 'gold' }];

    while (queue.length > 0 && segments.length < 160) {
      const ray = queue.shift();
      const nr = ray.r + DR[ray.dir];
      const nc = ray.c + DC[ray.dir];
      if (nr < 0 || nr > 5 || nc < 0 || nc > 5) {
        segments.push({ r1: ray.r, c1: ray.c, r2: ray.r + DR[ray.dir] * 0.55, c2: ray.c + DC[ray.dir] * 0.55, color: ray.color });
        continue;
      }
      segments.push({ r1: ray.r, c1: ray.c, r2: nr, c2: nc, color: ray.color });

      const visitKey = `${nr},${nc},${ray.dir},${ray.color}`;
      if (visited.has(visitKey)) continue;
      visited.add(visitKey);

      if (st.emitter.r === nr && st.emitter.c === nc) continue;
      if ((st.walls ?? []).some(w => w[0] === nr && w[1] === nc)) continue;

      const tIdx = (st.targets ?? []).findIndex(t => t.r === nr && t.c === nc);
      if (tIdx >= 0) {
        if (st.targets[tIdx].color === ray.color) litTargets.add(tIdx);
        continue; // Target absorbs the beam!
      }

      const gIdx = (st.gates ?? []).findIndex(g => g[0] === nr && g[1] === nc);
      if (gIdx >= 0) {
        litGates.add(gIdx);
        queue.push({ r: nr, c: nc, dir: ray.dir, color: ray.color });
        continue;
      }

      if (st.portalA && st.portalA[0] === nr && st.portalA[1] === nc && st.portalB) {
        queue.push({ r: st.portalB[0], c: st.portalB[1], dir: ray.dir, color: ray.color });
        continue;
      }
      if (st.portalB && st.portalB[0] === nr && st.portalB[1] === nc && st.portalA) {
        queue.push({ r: st.portalA[0], c: st.portalA[1], dir: ray.dir, color: ray.color });
        continue;
      }

      const fixedPiece = (st.fixed ?? []).find(f => f.r === nr && f.c === nc)?.kind;
      const piece = fixedPiece ?? this.placed.get(`${nr},${nc}`);

      if (!piece) {
        queue.push({ r: nr, c: nc, dir: ray.dir, color: ray.color });
      } else if (piece === 'slash') {
        queue.push({ r: nr, c: nc, dir: ray.dir ^ 3, color: ray.color });
      } else if (piece === 'back') {
        queue.push({ r: nr, c: nc, dir: ray.dir ^ 1, color: ray.color });
      } else if (piece === 'split') {
        queue.push({ r: nr, c: nc, dir: (ray.dir + 1) % 4, color: ray.color });
        queue.push({ r: nr, c: nc, dir: (ray.dir + 3) % 4, color: ray.color });
      } else if (piece === 'filter_cyan') {
        queue.push({ r: nr, c: nc, dir: ray.dir, color: 'cyan' });
      } else if (piece === 'filter_pink') {
        queue.push({ r: nr, c: nc, dir: ray.dir, color: 'pink' });
      }
    }

    const allTargets = (st.targets?.length ?? 0) > 0 && litTargets.size === st.targets.length;
    const allGates = litGates.size === (st.gates?.length ?? 0);
    const won = !this.labEditing && allTargets && allGates;
    this.trace = { segments, litTargets, litGates, won };

    if (won && allowWinTrigger && !this.wonLatch) {
      this.onStageSolved();
    }
  }

  onStageSolved() {
    this.wonLatch = true;
    this.clueOpen = false;
    const st = this.stage;
    const used = this.usedCounts().total;
    const stars = used <= st.par ? 3 : used <= st.par + 1 ? 2 : 1;
    this.earnedStars = stars;

    const petBonus = getActivePet(this.profile) === 'goldbot' ? 5 : 0;
    const sc = readStarCode(this.profile);
    if (this.labMode) {
      const first = !sc.customPrism.verified;
      sc.customPrism.verified = true;
      writeStarCode(this.profile, sc);
      this.earnedCoins = (first ? 15 : 3) + petBonus;
    } else {
      const prev = sc.prismPuzzles[st.id] ?? 0;
      sc.prismPuzzles[st.id] = Math.max(prev, stars);
      writeStarCode(this.profile, sc);
      const delta = Math.max(0, stars - prev);
      this.earnedCoins = (delta > 0 ? (stars === 3 ? 12 : 8) : 2) + petBonus;
    }

    const tot = getPrismStarsTotal(this.profile);
    writeFunRecord(this.profile, 'prism', {
      bestStars: tot.stars,
      clearedStages: tot.cleared,
      customVerified: sc.customPrism.verified && !sc.customPrism.imported ? 1 : 0,
    });
    recordCogStat(this.profile, 'pattern', true);
    recordDailyEvent(this.profile, 'clears', 1);
    this.profile?.credit(this.earnedCoins);
    this.audio?.play({ type: 'mission-win' });
  }

  grantUltimateHint() {
    // WordBurst Ultimate Reward: grants +1 extra reserve mirror or highlights emitter ray!
    this.hintPulseCell = [this.stage.emitter.r, this.stage.emitter.c];
    this.hintPulseMs = 3600;
  }

  speakGuidance() {
    const st = this.stage;
    const text = this.clueOpen ? `생각 단서. ${st.clue ?? st.tip}` : this.wonLatch ? this.buildSolvedReflection() : `미션 목표. ${st.tip}`;
    return Boolean(this.audio?.speak(text, 'friend'));
  }

  editLabCell(r, c) {
    const sc = readStarCode(this.profile);
    const cp = sc.customPrism;
    const clearAt = (rr, cc) => {
      cp.walls = cp.walls.filter(w => !(w[0] === rr && w[1] === cc));
      cp.gates = cp.gates.filter(g => !(g[0] === rr && g[1] === cc));
    };
    if (this.labTool === 3) {
      if (c === 0 && !(cp.targetRow === r && cp.targetCol === 0)) {
        cp.emitterRow = r;
        clearAt(r, 0);
      } else {
        cp.emitterRow = r;
        clearAt(r, 0);
      }
    } else if (c === 0 && r === cp.emitterRow) {
      return false;
    } else if (this.labTool === 2) {
      if (c >= 1) {
        clearAt(r, c);
        cp.targetRow = r;
        cp.targetCol = c;
      }
    } else if (r === cp.targetRow && c === cp.targetCol) {
      return false;
    } else if (this.labTool === 0) {
      const has = cp.walls.some(w => w[0] === r && w[1] === c);
      clearAt(r, c);
      if (!has && cp.walls.length < 12) cp.walls.push([r, c]);
    } else if (this.labTool === 1) {
      const has = cp.gates.some(g => g[0] === r && g[1] === c);
      clearAt(r, c);
      if (!has && cp.gates.length < 4) cp.gates.push([r, c]);
    }
    cp.verified = false;
    cp.imported = false;
    writeStarCode(this.profile, sc);
    this.placed.clear();
    this.wonLatch = false;
    this.recomputeTrace(false);
    return true;
  }

  tapCell(r, c) {
    if (r < 0 || r > 5 || c < 0 || c > 5) return null;
    this.cursorRow = r;
    this.cursorCol = c;

    if (this.labMode && this.labEditing) {
      return this.editLabCell(r, c) ? { type: 'pickup' } : null;
    }
    if (this.wonLatch) return null;
    if (this.isCellOccupiedFixed(r, c)) return { type: 'locked' };

    const key = `${r},${c}`;
    const cur = this.placed.get(key);
    const inv = this.stage.inventory;
    const used = this.usedCounts();
    recordDailyEvent(this.profile, 'actions', 1);

    if (!cur) {
      if (this.selectedTool === 'split') {
        if (used.split < inv.split) {
          this.placed.set(key, 'split');
        } else if (used.mirror < inv.mirror) {
          this.placed.set(key, 'slash');
        } else {
          return { type: 'locked' };
        }
      } else {
        if (used.mirror < inv.mirror) {
          this.placed.set(key, 'slash');
        } else if (used.split < inv.split) {
          this.placed.set(key, 'split');
        } else {
          return { type: 'locked' };
        }
      }
      this.moves += 1;
      this.recomputeTrace(true);
      return this.wonLatch ? { type: 'mission-win' } : { type: 'pickup' };
    }

    // Cycle placed piece: slash -> back -> remove (or split -> remove)
    this.moves += 1;
    if (cur === 'slash') {
      this.placed.set(key, 'back');
      this.recomputeTrace(true);
      return this.wonLatch ? { type: 'mission-win' } : { type: 'turn' };
    }
    this.placed.delete(key);
    this.recomputeTrace(true);
    return { type: 'select' };
  }

  tapGrid(point) {
    if (!point) return null;
    const gx = 60, gy = 300, gw = 600, gh = 600;
    if (point.x < gx || point.x >= gx + gw || point.y < gy || point.y >= gy + gh) return null;
    const c = clamp(Math.floor(((point.x - gx) / gw) * 6), 0, 5);
    const r = clamp(Math.floor(((point.y - gy) / gh) * 6), 0, 5);
    return this.tapCell(r, c);
  }

  act(rawAction, point = null, inputId = '') {
    let action = rawAction;
    const isKey = typeof inputId === 'string' && inputId.startsWith('key:');
    const isActKey = inputId === 'key:Space' || inputId === 'key:Enter';
    if (action === 'digit-0') {
      this.speakGuidance();
      return { type: 'select' };
    }
    if (isKey && ['left', 'right', 'up', 'down'].includes(action ?? '') && !isActKey) {
      this.cursorActive = true;
      if (this.focusZone === 'grid') {
        if (action === 'left') { this.cursorCol = clamp(this.cursorCol - 1, 0, 5); return { type: 'select' }; }
        if (action === 'right') { this.cursorCol = clamp(this.cursorCol + 1, 0, 5); return { type: 'select' }; }
        if (action === 'up') {
          if (this.cursorRow > 0) this.cursorRow -= 1;
          else { this.focusZone = 'stages'; this.zoneCol = this.labMode ? 0 : (this.stageIdx % 4); }
          return { type: 'select' };
        }
        if (action === 'down') {
          if (this.cursorRow < 5) this.cursorRow += 1;
          else { this.focusZone = 'tools'; this.zoneCol = this.selectedTool === 'split' ? 1 : 0; }
          return { type: 'select' };
        }
      } else if (action === 'left' || action === 'right') {
        const list = this.zoneActions();
        if (list.length > 1) {
          this.zoneCol = action === 'right' ? (this.zoneCol + 1) % list.length : (this.zoneCol + list.length - 1) % list.length;
        }
        return { type: 'select' };
      } else if (action === 'up') {
        if (this.focusZone === 'hint') { this.focusZone = 'tools'; this.zoneCol = 3; }
        else if (this.focusZone === 'tools') { this.focusZone = 'grid'; this.cursorRow = 5; }
        else if (this.focusZone === 'stages') { this.focusZone = 'chapters'; this.zoneCol = this.labMode ? 3 : this.stage.chapter; }
        else if (this.focusZone === 'chapters') { this.focusZone = 'hint'; this.zoneCol = 0; }
        return { type: 'select' };
      } else if (action === 'down') {
        if (this.focusZone === 'chapters') { this.focusZone = 'stages'; this.zoneCol = this.labMode ? 0 : (this.stageIdx % 4); }
        else if (this.focusZone === 'stages') { this.focusZone = 'grid'; this.cursorRow = 0; }
        else if (this.focusZone === 'tools') { this.focusZone = 'hint'; this.zoneCol = 0; }
        else if (this.focusZone === 'hint') { this.focusZone = 'chapters'; this.zoneCol = this.labMode ? 3 : this.stage.chapter; }
        return { type: 'select' };
      }
    }
    if (action === 'up' && isActKey) {
      this.cursorActive = true;
      if (this.focusZone === 'grid') {
        if (this.wonLatch) action = 'prism-next';
        else return this.tapCell(this.cursorRow, this.cursorCol);
      } else {
        const list = this.zoneActions();
        action = list[clamp(this.zoneCol, 0, Math.max(0, list.length - 1))] ?? 'prism-next';
      }
    }
    if (action === 'erase') action = 'prism-clear';
    else if (action === 'turn') action = this.selectedTool === 'mirror' ? 'prism-tool-split' : 'prism-tool-mirror';
    else if (action === 'digit-1') action = 'prism-tool-mirror';
    else if (action === 'digit-2') action = 'prism-tool-split';
    else if (action === 'digit-3') action = 'prism-hint';

    if (action?.startsWith('prism-ch-')) {
      const ch = Number(action.slice(9));
      if (!canAccessStudioContent(this.profile, 'prism-chapter', ch)) {
        this.passNoticeMs = 4200;
        return { type: 'locked' };
      }
      if (ch === 3) {
        this.openLab();
        return { type: 'select' };
      }
      if (ch >= 0 && ch <= 2) {
        this.selectStage(ch * 4);
        return { type: 'select' };
      }
    }
    if (action?.startsWith('prism-st-')) {
      const idx = Number(action.slice(9));
      if (this.labMode) {
        if (idx >= 0 && idx < 3 && getPassStatus(this.profile).restricted) {
          this.passNoticeMs = 4200;
          return { type: 'locked' };
        }
        const sc = readStarCode(this.profile);
        if (idx === 0) {
          this.labEditing = !this.labEditing;
          this.wonLatch = false;
          this.recomputeTrace(false);
          return { type: 'select' };
        }
        if (idx === 1) {
          this.labEditing = true;
          this.labTool = (this.labTool + 1) % LAB_TOOLS.length;
          return { type: 'select' };
        }
        if (idx === 2) {
          sc.customPrism.mirrors = (sc.customPrism.mirrors % 4) + 1;
          sc.customPrism.splits = (sc.customPrism.splits + 1) % 2;
          sc.customPrism.verified = false;
          sc.customPrism.imported = false;
          writeStarCode(this.profile, sc);
          this.resetStage();
          return { type: 'select' };
        }
        if (idx === 3) {
          if (getPassStatus(this.profile).restricted) return { type: 'select', challengeModal: 'challenge-import' };
          if (sc.customPrism.verified && !sc.customPrism.imported) return { type: 'select', challengeModal: 'challenge' };
          if (!this.labEditing) return { type: 'select', challengeModal: 'challenge-import' };
          sc.customPrism = emptyCustomPrism();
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
    if (action === 'prism-grid') return this.tapGrid(point);
    if (action === 'prism-tool-mirror') {
      this.selectedTool = 'mirror';
      return { type: 'select' };
    }
    if (action === 'prism-tool-split') {
      if (!this.hasSplitterInventory()) return { type: 'locked' };
      this.selectedTool = 'split';
      return { type: 'select' };
    }
    if (action === 'prism-clear') {
      this.resetStage();
      return { type: 'turn' };
    }
    if (action === 'prism-hint') {
      if (this.isPassUpsellActive()) return { type: 'open-parents' };
      const reqMoves = getActivePet(this.profile) === 'coco' ? 2 : 3;
      if (!this.wonLatch && !this.labMode && !this.clueOpen && this.moves < reqMoves) {
        this.clueLockedMs = 2200;
        this.audio?.speak(`먼저 거울을 ${reqMoves}번 이상 직접 놓아 실험해 본 뒤 역추적 단서를 열 수 있어요!`, 'friend');
        return { type: 'locked' };
      }
      this.clueOpen = !this.clueOpen;
      this.speakGuidance();
      return { type: 'select' };
    }
    if (action === 'prism-next') {
      const spec = this.nextActionSpec();
      if (spec.kind === 'to-solve') {
        this.labEditing = false;
        this.resetStage();
        return { type: 'select' };
      }
      if (spec.kind === 'to-edit') {
        this.labEditing = true;
        this.resetStage();
        return { type: 'select' };
      }
      if (spec.kind === 'modal') {
        this.labEditing = false;
        if (this.wonLatch) this.resetStage();
        return { type: 'select', challengeModal: spec.modal };
      }
      const cap = getPassStatus(this.profile).restricted ? 4 : PRISM_STAGES.length;
      this.selectStage((this.stageIdx + 1) % cap);
      return { type: 'select' };
    }
    return null;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.time += ms;
    this.hintPulseMs = Math.max(0, this.hintPulseMs - ms);
    this.clueLockedMs = Math.max(0, this.clueLockedMs - ms);
    this.passNoticeMs = Math.max(0, this.passNoticeMs - ms);
  }

  drawMirrorGlyph(cx, cy, kind, locked = false) {
    const a = this.art;
    const rim = locked ? '#c084fc' : '#fde047';
    if (kind === 'split') {
      a.rect(cx - 26, cy - 26, 52, 52, '#065f46cc', 14, rim, 3);
      a.line([[cx - 18, cy], [cx + 18, cy]], '#7effe8', 5);
      a.line([[cx, cy - 18], [cx, cy + 18]], '#7effe8', 5);
      a.ellipse(cx, cy, 8, 8, '#ffffff', '#141026', 2);
      return;
    }
    a.rect(cx - 26, cy - 26, 52, 52, locked ? '#312e81cc' : '#1e293bcc', 14, rim, 2.8);
    const p1 = kind === 'slash' ? [cx - 18, cy + 18] : [cx - 18, cy - 18];
    const p2 = kind === 'slash' ? [cx + 18, cy - 18] : [cx + 18, cy + 18];
    a.line([p1, p2], '#141026', 11);
    a.line([p1, p2], '#7dd3fc', 6);
    a.line([p1, p2], '#ffffff', 2.4);
  }

  chapterTabLabels() {
    return PRISM_CHAPTERS.map((ch, idx) =>
      !canAccessStudioContent(this.profile, 'prism-chapter', idx) ? `🔒 ${ch.short}` : ch.short
    );
  }

  labPillSpecs(sc = readStarCode(this.profile)) {
    const cp = sc.customPrism;
    const trialLocked = getPassStatus(this.profile).restricted;
    return [
      trialLocked
        ? { txt: '🔒 내 문제 출제', bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: this.labEditing ? '★ 맵편집 ON' : cp.verified ? '★ 문제 도전 중' : '▶ 출제검증 중', bg: this.labEditing ? '#be185d' : cp.verified ? '#047857' : '#0369a1', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: `🔒 배치: ${LAB_TOOLS[this.labTool].name}`, bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: `배치: ${LAB_TOOLS[this.labTool].name}`, bg: '#1e1b4b', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: `🔒 거울${cp.mirrors}·분광${cp.splits}`, bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: `거울${cp.mirrors}·분광${cp.splits}`, bg: '#0f172a', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: '★ 새 코드입력', bg: '#0369a1', rim: '#fde047', col: '#ffffff' }
        : { txt: cp.verified && !cp.imported ? '★ 출제·코드' : (!this.labEditing ? '★ 새 코드입력' : '↺ 초안리셋'), bg: cp.verified && !cp.imported ? '#065f46' : (!this.labEditing ? '#0369a1' : '#334155'), rim: '#fde047', col: '#ffffff' },
    ];
  }

  stagePillLabels(sc = readStarCode(this.profile)) {
    if (this.labMode) return this.labPillSpecs(sc).map(p => p.txt);
    const ch = this.stage.chapter;
    return [0, 1, 2, 3].map((i) => {
      const sId = ch * 4 + i;
      const sInfo = PRISM_STAGES[sId];
      const stars = sc.prismPuzzles[sId] ?? 0;
      return `${sInfo.code} ${sInfo.title} (★ ${stars}/3)`;
    });
  }

  nextActionSpec(sc = readStarCode(this.profile)) {
    if (!this.labMode) {
      return this.wonLatch
        ? { label: '다음 ▶', bg: '#047857', fg: '#ffffff', kind: 'next-stage' }
        : { label: '다음문제', bg: '#fbbf24', fg: '#141026', kind: 'next-stage' };
    }
    const cp = sc.customPrism;
    const trialRestricted = getPassStatus(this.profile).restricted || Boolean(cp?.imported);
    if (this.wonLatch) {
      return trialRestricted
        ? { label: '★ 새코드', bg: '#047857', fg: '#ffffff', kind: 'modal', modal: 'challenge-import' }
        : { label: '★ 출제코드', bg: '#047857', fg: '#ffffff', kind: 'modal', modal: true };
    }
    if (this.labEditing) {
      return { label: '↺ 도전모드', bg: '#fbbf24', fg: '#141026', kind: 'to-solve' };
    }
    if (trialRestricted) {
      return { label: '★ 새코드', bg: '#0369a1', fg: '#ffffff', kind: 'modal', modal: 'challenge-import' };
    }
    if (cp?.verified) {
      return { label: '★ 출제코드', bg: '#6d28d9', fg: '#ffffff', kind: 'modal', modal: true };
    }
    return { label: '✎ 맵편집', bg: '#be185d', fg: '#ffffff', kind: 'to-edit' };
  }

  nextActionLabel(sc = readStarCode(this.profile)) {
    return this.nextActionSpec(sc).label;
  }

  hasSplitterInventory() {
    return (this.stage.inventory?.split ?? 0) > 0;
  }

  toolAriaLabels() {
    const inv = this.stage.inventory;
    const used = this.usedCounts();
    const remMirror = Math.max(0, inv.mirror - used.mirror);
    const remSplit = Math.max(0, inv.split - used.split);
    return {
      mirror: `반사거울 ×${remMirror} 도구 선택`,
      split: this.hasSplitterInventory() ? `분광기 ×${remSplit} 도구 선택` : '분광기 ×0 (이 퍼즐에서는 사용하지 않음)',
    };
  }

  render() {
    const a = this.art, c = a.c;
    const st = this.stage;
    const sc = readStarCode(this.profile);
    const tot = getPrismStarsTotal(this.profile);

    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#090d24');
    } else {
      a.rect(0, 0, 720, 1280, '#070b1fcc');
    }

    // 1. Header
    a.home(true);
    a.rect(121, 26, 392, 58, '#fffdf9', 29, '#38bdf8', 3.5);
    a.counter('프리즘 레이저 미로 · 광학 추론', 317, 44, 356, 19, '#141026');
    a.counter(`광학 ★ ${tot.stars}/${tot.maxStars} · 클리어 ${tot.cleared}/12`, 317, 68, 356, 13.5, '#0369a1');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, '#fde047');

    // 2. Chapter Tabs (#prism-ch-0..3 at y=104, h=48) & Stage/Lab Pills (#prism-st-0..3 at y=162, h=48)
    const chLabels = this.chapterTabLabels();
    PRISM_CHAPTERS.forEach((ch, idx) => {
      const active = this.labMode ? idx === 3 : st.chapter === idx;
      const locked = !canAccessStudioContent(this.profile, 'prism-chapter', idx);
      const tx = 34 + idx * 166, ty = 104, tw = 154, th = 48;
      a.rect(tx, ty, tw, th, active ? ch.color : locked ? '#0f172a' : '#1e293b', 15, active ? '#fde047' : '#334155', active ? 3.4 : 2.2);
      a.label(chLabels[idx], tx + tw * 0.5, ty + 24, 14.5, active ? '#ffffff' : locked ? '#cbd5e1' : '#ffffff', '#141026');
    });

    if (this.labMode) {
      this.labPillSpecs(sc).forEach((pl, i) => {
        const tx = 34 + i * 166, ty = 162, tw = 154, th = 48;
        a.rect(tx, ty, tw, th, pl.bg, 15, pl.rim, 2.6);
        a.counter(pl.txt, tx + tw * 0.5, ty + 24, tw - 14, 13.5, pl.col);
      });
    } else {
      for (let i = 0; 4 > i; i++) {
        const sId = st.chapter * 4 + i;
        const sInfo = PRISM_STAGES[sId];
        const active = this.stageIdx === sId;
        const stars = sc.prismPuzzles[sId] ?? 0;
        const tx = 34 + i * 166, ty = 162, tw = 154, th = 48;
        a.rect(tx, ty, tw, th, active ? '#fef9c3' : stars > 0 ? '#064e3b' : '#0f172a', 15, active ? '#f59e0b' : stars > 0 ? '#10b981' : '#475569', active ? 3.4 : 2.2);
        a.text(sInfo.code, tx + 42, ty + 24, 16, active ? '#141026' : '#ffffff', 'center', 900);
        for (let k = 0; k < 3; k++) {
          a.star(tx + 86 + k * 21, ty + 24, 7.5, k < stars ? '#fbbf24' : '#475569', '#141026', 1.3);
        }
      }
    }

    // 3. Stage Info OR Non-Occluding Pólya Look-Back Victory Ribbon (y=222..284 — keeps 100% of 6x6 circuit unobstructed!)
    const used = this.usedCounts();
    if (this.wonLatch) {
      a.rect(34, 222, 652, 62, '#065f46', 22, '#fde047', 3.8);
      for (let k = 0; k < 3; k++) {
        a.star(68 + k * 28, 253, 10.5, k < this.earnedStars ? '#fde047' : '#475569', '#141026', 1.8);
      }
      const winTxt = this.labMode && getPassStatus(this.profile).restricted
        ? `★ 친구 광학 문제 격파! +${this.earnedCoins}코인 · 나만의 복수전 출제는 [보호자 센터] 올인원 패스!`
        : `★ ${st.code} 광학 회로 완성! +${this.earnedCoins}코인 · 완성된 빛의 경로를 확인해 보세요!`;
      a.counter(winTxt, 152, 253, 514, 15.5, '#fef08a', 'left');
    } else {
      a.rect(40, 226, 640, 56, '#0f172ae8', 20, '#38bdf8', 2.8);
      a.counter(`★ ${st.code} ${st.title}`, 64, 254, 310, 17, '#fde047', 'left');
      a.counter(`★★★ 목표: ${st.par}개 이하 (현재 ${used.total}개 배치)`, 656, 254, 274, 14, used.total <= st.par ? '#7effe8' : '#fda4af', 'right');
    }

    // 4. 6×6 Optical Raytracing Board (#prism-grid: x=60, y=300, w=600, h=600)
    const gx = 60, gy = 300, cell = 100;
    a.rect(52, 292, 616, 616, '#0b132bf2', 26, this.wonLatch ? '#fde047' : '#38bdf8', this.wonLatch ? 4.4 : 3.6);
    for (let r = 0; r < 6; r++) {
      for (let col = 0; col < 6; col++) {
        const x = gx + col * cell, y = gy + r * cell;
        a.rect(x + 4, y + 4, cell - 8, cell - 8, '#16213e', 14, '#334155', 1.8);
      }
    }

    // Draw Live Laser Ray Segments!
    for (const seg of this.trace.segments) {
      const x1 = gx + seg.c1 * cell + 50, y1 = gy + seg.r1 * cell + 50;
      const x2 = gx + seg.c2 * cell + 50, y2 = gy + seg.r2 * cell + 50;
      const colInfo = BEAM_COLORS[seg.color] ?? BEAM_COLORS.gold;
      a.line([[x1, y1], [x2, y2]], colInfo.glow + '88', 14);
      a.line([[x1, y1], [x2, y2]], colInfo.glow, 7);
      a.line([[x1, y1], [x2, y2]], colInfo.core, 3);
    }

    // Draw Board Objects
    const centerOf = (r, col) => [gx + col * cell + 50, gy + r * cell + 50];

    // Walls
    for (const [r, col] of (st.walls ?? [])) {
      const [cx, cy] = centerOf(r, col);
      if (!drawSpriteFit(c, 'meteor', cx, cy, 74)) {
        a.rect(cx - 34, cy - 34, 68, 68, '#475569', 16, '#141026', 3);
      }
    }
    // Pass-Through Gates
    (st.gates ?? []).forEach(([r, col], gIdx) => {
      const [cx, cy] = centerOf(r, col);
      const lit = this.trace.litGates.has(gIdx);
      a.ellipse(cx, cy, 28, 28, lit ? '#10b98144' : '#0f172a88', lit ? '#34d399' : '#64748b', 4);
      a.star(cx, cy, 10, lit ? '#fde047' : '#475569');
    });
    // Portals
    for (const [pt, pCol] of [[st.portalA, '#a855f7'], [st.portalB, '#f59e0b']]) {
      if (!pt) continue;
      const [cx, cy] = centerOf(pt[0], pt[1]);
      a.ellipse(cx, cy, 32, 32, pCol + '44', pCol, 4.2);
      a.ellipse(cx, cy, 15, 15, '#ffffffaa');
    }
    // Fixed Filters & Mirrors
    for (const f of (st.fixed ?? [])) {
      const [cx, cy] = centerOf(f.r, f.c);
      if (f.kind === 'filter_cyan' || f.kind === 'filter_pink') {
        const fc = f.kind === 'filter_cyan' ? '#06b6d4' : '#ec4899';
        a.poly([[cx, cy - 30], [cx + 30, cy], [cx, cy + 30], [cx - 30, cy]], fc + 'aa', '#ffffff', 3);
      } else {
        this.drawMirrorGlyph(cx, cy, f.kind, true);
      }
    }
    // Placed Player Mirrors & Splitters
    for (const [k, kind] of this.placed.entries()) {
      const [r, col] = k.split(',').map(Number);
      const [cx, cy] = centerOf(r, col);
      this.drawMirrorGlyph(cx, cy, kind, false);
    }
    // Emitter Cannon
    {
      const [cx, cy] = centerOf(st.emitter.r, st.emitter.c);
      a.rect(cx - 32, cy - 32, 64, 64, '#b45309', 18, '#fde047', 3.5);
      const dx = DC[st.emitter.dir] * 24, dy = DR[st.emitter.dir] * 24;
      a.line([[cx, cy], [cx + dx, cy + dy]], '#fde047', 10);
      a.star(cx, cy, 14, '#ffffff', '#141026', 2);
    }
    // Star Targets
    (st.targets ?? []).forEach((t, tIdx) => {
      const [cx, cy] = centerOf(t.r, t.c);
      const lit = this.trace.litTargets.has(tIdx);
      const colInfo = BEAM_COLORS[t.color] ?? BEAM_COLORS.gold;
      const pulse = lit ? Math.sin(this.time / 140) * 4 : 0;
      a.ellipse(cx, cy, 34 + pulse, 34 + pulse, lit ? colInfo.glow + '66' : '#1e293b', colInfo.glow, 3.4);
      a.star(cx, cy, 22 + pulse * 0.4, lit ? colInfo.core : colInfo.glow + '88', '#141026', 2.8);
      if (!lit) a.text(colInfo.label, cx, cy + 34, 10.5, colInfo.core, 'center', 900);
    });

    // WCAG 2.4.7 / 2.4.11 High-Contrast Keyboard Focus Ring (>12:1 contrast against #16213e)
    if (this.cursorActive && this.focusZone === 'grid' && !this.wonLatch) {
      const fx = gx + this.cursorCol * cell;
      const fy = gy + this.cursorRow * cell;
      a.rect(fx + 3, fy + 3, cell - 6, cell - 6, '#fde04718', 16, '#fde047', 4.4);
      a.rect(fx + 8, fy + 8, cell - 16, cell - 16, '#00000000', 12, '#38bdf8', 2.2);
    }

    // 5. Inventory Tool Tray & Action Controls (y=924..1026)
    const inv = st.inventory;
    const remMirror = Math.max(0, inv.mirror - used.mirror);
    const remSplit = Math.max(0, inv.split - used.split);

    a.rect(34, 924, 198, 96, this.selectedTool === 'mirror' ? '#0369a1' : '#1e293b', 22, this.selectedTool === 'mirror' ? '#fde047' : '#475569', this.selectedTool === 'mirror' ? 3.8 : 2.4);
    this.drawMirrorGlyph(76, 972, 'slash', false);
    a.label(`반사거울 ×${remMirror}`, 158, 958, 16, '#ffffff', '#141026');
    a.text('탭=배치 · 재탭=회전', 158, 988, 11.5, '#bae6fd', 'center', 850);

    const hasSplit = this.hasSplitterInventory();
    const splitSel = hasSplit && this.selectedTool === 'split';
    a.rect(244, 924, 198, 96, splitSel ? '#047857' : hasSplit ? '#1e293b' : '#0f172a', 22, splitSel ? '#fde047' : '#475569', splitSel ? 3.8 : 2.4);
    if (!hasSplit) { c.save(); c.globalAlpha = 0.48; }
    this.drawMirrorGlyph(286, 972, 'split', false);
    if (!hasSplit) c.restore();
    a.label(`분광기 ×${remSplit}`, 368, 958, 16, hasSplit ? '#ffffff' : '#cbd5e1', '#141026');
    a.text(hasSplit ? '빛을 2갈래 분기' : '분광 문제 전용', 368, 988, 11.5, hasSplit ? '#a7f3d0' : '#94a3b8', 'center', 850);

    a.rect(454, 924, 108, 96, '#334155', 22, '#141026', 3);
    a.label('↺ 초기화', 508, 972, 16.5, '#ffffff', '#141026');

    const nextSpec = this.nextActionSpec(sc);
    a.rect(572, 924, 114, 96, nextSpec.bg, 22, '#141026', 3.4);
    if (nextSpec.fg === '#141026') a.counter(nextSpec.label, 629, 972, 96, this.labMode ? 16 : 17, '#141026');
    else a.label(nextSpec.label, 629, 972, this.labMode ? 16 : 17.5, '#ffffff', '#141026');

    // 6. Companion Tip & Pólya Working-Backward Clue Card (y=1040..1130)
    const upsell = this.isPassUpsellActive();
    const tipRim = upsell || this.wonLatch ? '#10b981' : this.clueOpen ? '#f59e0b' : '#38bdf8';
    const tipBg = this.passNoticeMs > 0 || this.clueOpen ? '#fffbeb' : this.wonLatch ? '#ecfdf5' : '#fffdf9';
    a.rect(34, 1040, 652, 90, tipBg, 22, tipRim, 3.2);
    const pet = getActivePet(this.profile);
    if (pet && pet !== 'none') drawCompanionPet(c, pet, 74, 1085, this.time, 0.72);
    else drawSpriteFit(c, 'buddy_pico', 74, 1085, 54);
    const reqMoves = pet === 'coco' ? 2 : 3;
    const msg = this.passNoticeMs > 0
      ? '★ 심화 챕터와 출제 연구소는 오른쪽 [🔒 패스 해금]에서 보호자 확인 후 열려요!'
      : this.clueLockedMs > 0
        ? `먼저 거울을 ${reqMoves}번 이상 직접 놓아 실험해 본 뒤 역추적 단서를 열 수 있어요! (${this.moves}/${reqMoves})`
        : this.clueOpen
          ? (st.clue ?? st.tip)
          : this.wonLatch
            ? this.buildSolvedReflection()
            : st.tip;
    a.counter(msg, 114, 1085, 418, 14, this.clueOpen ? '#b45309' : this.wonLatch && this.passNoticeMs <= 0 ? '#065f46' : '#0f172a', 'left');

    const canClue = upsell || this.wonLatch || this.labMode || this.moves >= reqMoves;
    const hBg = upsell ? '#047857' : this.wonLatch ? (this.clueOpen ? '#0369a1' : '#047857') : this.clueOpen ? '#b45309' : canClue ? '#0369a1' : '#334155';
    const hLbl = upsell
      ? '🔒 패스 해금'
      : this.wonLatch
        ? (this.clueOpen ? '회고 보기' : '★ 원리 보기')
        : this.clueOpen ? '단서 닫기' : canClue ? '★ 역추적단서' : `단서 ${this.moves}/${reqMoves}`;
    a.rect(544, 1054, 132, 62, hBg, 16, canClue ? '#fde047' : '#64748b', 2.8);
    a.counter(hLbl, 610, 1085, 116, 14.5, '#ffffff');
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
    const tot = getPrismStarsTotal(this.profile);
    const sc = readStarCode(this.profile);
    return {
      stageIdx: this.stageIdx,
      stageCode: this.stage.code,
      labMode: this.labMode,
      labEditing: this.labEditing,
      labVerified: sc.customPrism.verified,
      placedCount: this.placed.size,
      moves: this.moves,
      clueOpen: this.clueOpen,
      litTargets: this.trace.litTargets.size,
      won: this.wonLatch,
      earnedStars: this.earnedStars,
      totalStars: tot.stars,
      clearedStages: tot.cleared,
    };
  }
}
