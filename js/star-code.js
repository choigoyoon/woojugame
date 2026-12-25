import { Art } from './art.js';
import { writeFunRecord } from './fun-games.js';
import { MOD_TARGETS, MOD_SPECS, readStarCode, writeStarCode, countActiveMods, getPuzzleStarsTotal } from './game-mods.js';
import { getActivePet, drawCompanionPet } from './progression.js';
import { drawSpriteFit, drawBg, ensureSprites } from './sprites.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const CODE_CHAPTERS = Object.freeze([
  { id: 0, short: '1장 순차', title: '차근차근 순서 블록', color: '#0284c7' },
  { id: 1, short: '2장 ↻반복', title: '묶어서 반복 마법', color: '#10b981' },
  { id: 2, short: '3장 기믹', title: '스위치와 워프 포털', color: '#8b5cf6' },
  { id: 3, short: '4장 ?조건', title: '스마트 센서 자동화', color: '#f59e0b' },
]);

export const COMMAND_PALETTE = Object.freeze([
  { id: 'walk', label: '전진', badge: '→', color: '#0ea5e9' },
  { id: 'jump', label: '점프', badge: '⤴', color: '#f59e0b' },
  { id: 'blast', label: '레이저', badge: '★', color: '#ec4899' },
  { id: 'turn', label: '뒤돌기', badge: '↶', color: '#8b5cf6' },
  { id: 'loop', label: '반복루프', badge: '↻', color: '#10b981' },
  { id: 'sense_jump', label: '위험점프', badge: '?⤴', color: '#eab308' },
]);

export const PUZZLE_STAGES = Object.freeze([
  // Chapter 1: Sequencing
  {
    id: 0, chapter: 0, code: '1-1', title: '첫 별사탕 발걸음', par: 3,
    tip: '[→ 전진] 블록 3개를 차례로 넣고 [▶ 출발!]을 눌러 별까지 걸어가요!',
    start: [1, 0], goal: 4, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    gems: [2, 3],
  },
  {
    id: 1, chapter: 0, code: '1-2', title: '슬라임 폴짝 도약', par: 3,
    tip: '앞에 슬라임이 있을 때 [⤴ 점프]를 넣으면 두 칸을 훌쩍 뛰어넘어요!',
    start: [1, 0], goal: 5, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    slimes: [3], gems: [2, 4],
  },
  {
    id: 2, chapter: 0, code: '1-3', title: '수정 상자 파쇄!', par: 4,
    tip: '보랏빛 수정 상자 앞에서 [★ 레이저]로 길을 연 뒤 걸어가 보세요!',
    start: [1, 0], goal: 4, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    crates: [3], gems: [2],
  },
  {
    id: 3, chapter: 0, code: '1-4', title: '구름 언덕과 상자', par: 5,
    tip: '높은 2층 구름 언덕도 [⤴ 점프]로 올라가고, 상자는 [★ 레이저]로 부숴요!',
    start: [1, 0], goal: 5, heights: [0, 0, 0, 1, 1, 1, 0, 0],
    crates: [4], gems: [3],
  },
  // Chapter 2: Loops
  {
    id: 4, chapter: 1, code: '2-1', title: '은하 철길 4연속 루프', par: 2,
    tip: '[↻ 반복루프]를 먼저 넣고(한 번 더 누르면 ×4!) 그 안에 [→ 전진]을 넣어 보세요!',
    start: [1, 0], goal: 5, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    gems: [2, 3, 4],
  },
  {
    id: 5, chapter: 1, code: '2-2', title: '징검다리 3연속 도약', par: 2,
    tip: '[↻ ×3 반복] 블록 안에 [⤴ 점프] 하나만 넣으면 세 번 연속 폴짝!',
    start: [0, 0], goal: 6, heights: [0, -1, 0, -1, 0, -1, 0, 0],
    gems: [2, 4],
  },
  {
    id: 6, chapter: 1, code: '2-3', title: '레이저 개척 2단 루프', par: 3,
    tip: '[↻ ×3 반복] 하나 안에 [★ 레이저]와 [→ 전진] 2개를 함께 묶을 수 있어요!',
    start: [1, 0], goal: 4, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    crates: [2, 3, 4],
  },
  {
    id: 7, chapter: 1, code: '2-4', title: '황금 계단 탑 등반', par: 3,
    tip: '[↻ ×3 반복: (⤴ 점프)]로 꼭대기에 오른 뒤 [→ 전진]으로 별을 잡아요!',
    start: [1, 0], goal: 5, heights: [0, 0, 1, 2, 3, 3, 0, 0],
    gems: [2, 3, 4],
  },
  // Chapter 3: Switches & Warp Portals
  {
    id: 8, chapter: 2, code: '3-1', title: '무지개 다리 스위치', par: 3,
    tip: '상자를 부수고 파란 스위치를 밟으면 끊어진 별빛 다리가 나타나요!',
    start: [1, 0], goal: 5, heights: [0, 0, 0, 0, -1, 0, 0, 0],
    crates: [2], switchCol: 3, bridgeCols: [4], bridgeElev: 0,
  },
  {
    id: 9, chapter: 2, code: '3-2', title: '은하 워프 포털', par: 4,
    tip: '슬라임을 뛰어넘어 보라색 포털에 들어가면 높은 하늘섬으로 순간이동해요!',
    start: [1, 0], goal: 7, heights: [0, 0, 0, 0, -1, 2, 2, 2],
    slimes: [2], portalA: 3, portalB: 5, crates: [6],
  },
  {
    id: 10, chapter: 2, code: '3-3', title: '되돌아오는 스위치 작전', par: 5,
    tip: '[↶ 뒤돌기]로 왼쪽 스위치를 먼저 밟고, 다시 뒤돌아 다리를 건너요!',
    start: [2, 0], goal: 5, heights: [0, 0, 0, 0, -1, 0, 0, 0],
    switchCol: 1, bridgeCols: [4], bridgeElev: 0,
  },
  {
    id: 11, chapter: 2, code: '3-4', title: '포털과 구름 다리', par: 4,
    tip: '레이저로 입구를 열고 포털로 워프한 뒤 스위치를 밟아 끝까지 전진해요!',
    start: [1, 0], goal: 7, heights: [0, 0, 0, 0, 1, 1, -1, 1],
    crates: [2], portalA: 3, portalB: 4, switchCol: 5, bridgeCols: [6], bridgeElev: 1,
  },
  // Chapter 4: Smart Conditionals
  {
    id: 12, chapter: 3, code: '4-1', title: '슬라임 자동 감지 센서', par: 2,
    tip: '[?⤴ 위험점프]는 앞에 슬라임·언덕이 있을 때만 점프하고 평소엔 걸어가요!',
    start: [0, 0], goal: 6, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    slimes: [1, 4], gems: [2, 3, 5],
  },
  {
    id: 13, chapter: 3, code: '4-2', title: '수정벽 자동 레이저 센서', par: 2,
    tip: '배치된 [?⤴] 블록을 한 번 더 탭하면 [?★ 상자레이저] 센서로 바뀌어요!',
    start: [1, 0], goal: 5, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    crates: [2, 4], gems: [3],
  },
  {
    id: 14, chapter: 3, code: '4-3', title: '복합 지형 스마트 파일럿', par: 4,
    tip: '[?★ 상자레이저]와 [↻ ×3: (?⤴ 위험점프)]를 조합해 언덕과 슬라임을 돌파!',
    start: [0, 0], goal: 6, heights: [0, 0, 1, 1, 1, 1, 1, 0],
    crates: [1], slimes: [4], gems: [3, 5],
  },
  {
    id: 15, chapter: 3, code: '4-4', title: '은하 코딩 마스터 졸업장', par: 4,
    tip: '두 개의 스마트 루프([↻×2: ?★] + [↻×4: ?⤴])로 모든 장치를 통과해 보세요!',
    start: [0, 0], goal: 7, heights: [0, 0, 0, -1, 1, 1, 1, 1],
    crates: [1], switchCol: 2, bridgeCols: [3], bridgeElev: 0, slimes: [5], gems: [4, 6],
  },
]);

export function countProgramBlocks(program) {
  let total = 0;
  for (const slot of program) {
    if (slot.kind === 'loop') total += 1 + (slot.body?.length ?? 0);
    else total += 1;
  }
  return total;
}

export class StarCodeDirector {
  constructor(ctx, profile, audio = null, arcade = null) {
    this.art = new Art(ctx);
    this.profile = profile;
    this.audio = audio;
    this.arcade = arcade;
    this.time = 0;
    this.tab = 'studio';
    this.targetGame = 'starrun';
    this.brush = 1;
    this.studioNotice = '';
    this.studioNoticeMs = 0;

    this.stageIdx = 0;
    this.program = [];
    this.openLoopIdx = -1;
    this.sim = null;
    ensureSprites();
    this.resetStageState();
  }

  open(preferredTab = null) {
    if (preferredTab === 'puzzle' || preferredTab === 'studio') {
      this.tab = preferredTab;
    }
    const spec = MOD_SPECS[this.targetGame];
    if (!spec.brushes.some(b => b.id === this.brush)) {
      this.brush = spec.brushes[0].id;
    }
    this.studioNotice = '';
    this.studioNoticeMs = 0;
    this.resetStageState(false);
  }

  get stage() {
    return PUZZLE_STAGES[this.stageIdx] ?? PUZZLE_STAGES[0];
  }

  selectStage(idx) {
    this.stageIdx = clamp(idx, 0, PUZZLE_STAGES.length - 1);
    this.program = [];
    this.openLoopIdx = -1;
    this.resetStageState(false);
  }

  resetStageState(keepProgram = true) {
    if (!keepProgram) {
      this.program = [];
      this.openLoopIdx = -1;
    }
    const st = this.stage;
    this.world = {
      x: st.start[0],
      y: st.start[1],
      fromX: st.start[0],
      fromY: st.start[1],
      hopArc: 0,
      dir: 1,
      heights: [...st.heights],
      crates: new Set(st.crates ?? []),
      slimes: new Set(st.slimes ?? []),
      gems: new Set(st.gems ?? []),
      bridgeLit: false,
      laserMs: 0,
      laserFromX: 0,
      laserToX: 0,
      laserY: 0,
      warpMs: 0,
      dizzyMs: 0,
      status: 'idle', // 'idle' | 'running' | 'won' | 'stuck'
      earnedStars: 0,
      earnedCoins: 0,
      activeSlot: -1,
      activeSub: -1,
      activeIter: 0,
      activeMaxIter: 0,
    };
    this.sim = null;
  }

  // Flatten program into executable step descriptors with live slot pointer metadata!
  compileProgram() {
    const steps = [];
    this.program.forEach((slot, sIdx) => {
      if (slot.kind === 'loop') {
        const body = slot.body?.length ? slot.body : [];
        for (let iter = 1; iter <= slot.times; iter++) {
          body.forEach((cmd, bIdx) => {
            steps.push({ cmd, slotIdx: sIdx, subIdx: bIdx, iter, maxIter: slot.times });
          });
        }
      } else {
        steps.push({ cmd: slot.kind, slotIdx: sIdx, subIdx: -1, iter: 1, maxIter: 1 });
      }
    });
    return steps;
  }

  startRun() {
    this.openLoopIdx = -1;
    this.resetStageState(true);
    const steps = this.compileProgram();
    if (steps.length === 0) {
      this.world.status = 'stuck';
      this.world.dizzyMs = 900;
      return { type: 'locked' };
    }
    this.world.status = 'running';
    this.sim = {
      steps,
      cursor: 0,
      stepMs: 0,
      stepDuration: 360,
    };
    this.executeNextStep();
    return { type: 'select' };
  }

  applyArrivalTriggers() {
    const st = this.stage;
    const w = this.world;
    if (w.gems.has(w.x)) {
      w.gems.delete(w.x);
      this.audio?.play({ type: 'pickup' });
    }
    if (st.switchCol === w.x && !w.bridgeLit) {
      w.bridgeLit = true;
      for (const bc of (st.bridgeCols ?? [])) {
        w.heights[bc] = st.bridgeElev ?? 0;
      }
      this.audio?.play({ type: 'power-up' });
    }
    if (st.portalA === w.x && Number.isInteger(st.portalB)) {
      w.x = st.portalB;
      w.y = w.heights[st.portalB];
      w.fromX = w.x;
      w.fromY = w.y;
      w.warpMs = 340;
      this.audio?.play({ type: 'power-up' });
    }
  }

  executeNextStep() {
    const sim = this.sim;
    const w = this.world;
    const st = this.stage;
    if (!sim || w.status !== 'running') return;

    if (w.x === st.goal) {
      this.completePuzzle();
      return;
    }
    if (sim.cursor >= sim.steps.length) {
      w.status = 'stuck';
      w.dizzyMs = 1100;
      this.sim = null;
      this.audio?.play({ type: 'bump' });
      return;
    }

    const step = sim.steps[sim.cursor++];
    sim.stepMs = 0;
    w.activeSlot = step.slotIdx;
    w.activeSub = step.subIdx;
    w.activeIter = step.iter;
    w.activeMaxIter = step.maxIter;
    w.fromX = w.x;
    w.fromY = w.y;
    w.hopArc = 0;

    let cmd = step.cmd;
    const nx = w.x + w.dir;

    // Resolve Smart Conditional Sensors!
    if (cmd === 'sense_jump') {
      const hazardAhead = nx >= 0 && nx <= 7 && (w.heights[nx] === -1 || w.slimes.has(nx) || w.heights[nx] === w.y + 1);
      cmd = hazardAhead ? 'jump' : 'walk';
    } else if (cmd === 'sense_blast') {
      if (nx >= 0 && nx <= 7 && w.crates.has(nx)) {
        w.crates.delete(nx);
        w.laserMs = 280;
        w.laserFromX = w.x;
        w.laserToX = nx;
        w.laserY = w.y;
        this.audio?.play({ type: 'armor-break' });
        cmd = 'walk';
      } else {
        cmd = 'walk';
      }
    }

    if (cmd === 'turn') {
      w.dir = -w.dir;
      this.audio?.play({ type: 'turn' });
      return;
    }

    if (cmd === 'blast') {
      let hitX = clamp(w.x + w.dir * 2, 0, 7);
      for (const d of [1, 2]) {
        const tx = w.x + w.dir * d;
        if (tx >= 0 && tx <= 7 && w.crates.has(tx)) {
          w.crates.delete(tx);
          hitX = tx;
          this.audio?.play({ type: 'armor-break' });
          break;
        }
      }
      w.laserMs = 300;
      w.laserFromX = w.x;
      w.laserToX = hitX;
      w.laserY = w.y;
      this.audio?.play({ type: 'shot', powered: true });
      return;
    }

    if (cmd === 'walk') {
      if (nx < 0 || nx > 7 || w.crates.has(nx) || w.heights[nx] > w.y) {
        w.status = 'stuck';
        w.dizzyMs = 1200;
        this.sim = null;
        this.audio?.play({ type: 'bump' });
        return;
      }
      if (w.heights[nx] === -1 || w.slimes.has(nx)) {
        w.x = nx;
        w.status = 'stuck';
        w.dizzyMs = 1200;
        this.sim = null;
        this.audio?.play({ type: 'stumble' });
        return;
      }
      w.x = nx;
      w.y = w.heights[nx];
      this.audio?.play({ type: 'land' });
      this.applyArrivalTriggers();
      if (w.x === st.goal) this.completePuzzle();
      return;
    }

    if (cmd === 'jump') {
      if (nx < 0 || nx > 7) {
        w.status = 'stuck';
        w.dizzyMs = 1200;
        this.sim = null;
        this.audio?.play({ type: 'bump' });
        return;
      }
      // Case 1: Climb +1 elevated ledge directly at nx
      if (!w.crates.has(nx) && !w.slimes.has(nx) && w.heights[nx] === w.y + 1) {
        w.x = nx;
        w.y = w.heights[nx];
        w.hopArc = 58;
        this.audio?.play({ type: 'jump', noteIndex: 4 });
        this.applyArrivalTriggers();
        if (w.x === st.goal) this.completePuzzle();
        return;
      }
      // Case 2: Leap across a pit or slime at nx onto nx2 = x + dir * 2
      if ((w.heights[nx] === -1 || w.slimes.has(nx)) && !w.crates.has(nx)) {
        const nx2 = w.x + w.dir * 2;
        if (nx2 >= 0 && nx2 <= 7 && !w.crates.has(nx2) && !w.slimes.has(nx2) && w.heights[nx2] >= 0 && w.heights[nx2] <= w.y + 1) {
          w.x = nx2;
          w.y = w.heights[nx2];
          w.hopArc = 76;
          this.audio?.play({ type: 'jump', noteIndex: 6, bonus: true });
          this.applyArrivalTriggers();
          if (w.x === st.goal) this.completePuzzle();
          return;
        }
        w.status = 'stuck';
        w.dizzyMs = 1200;
        this.sim = null;
        this.audio?.play({ type: 'stumble' });
        return;
      }
      // Case 3: Normal 1-tile hop on flat/lower ground
      if (!w.crates.has(nx) && !w.slimes.has(nx) && w.heights[nx] >= 0 && w.heights[nx] <= w.y) {
        w.x = nx;
        w.y = w.heights[nx];
        w.hopArc = 52;
        this.audio?.play({ type: 'jump', noteIndex: 3 });
        this.applyArrivalTriggers();
        if (w.x === st.goal) this.completePuzzle();
        return;
      }
      w.status = 'stuck';
      w.dizzyMs = 1200;
      this.sim = null;
      this.audio?.play({ type: 'bump' });
    }
  }

  completePuzzle() {
    const st = this.stage;
    const w = this.world;
    const used = countProgramBlocks(this.program);
    const stars = used <= st.par ? 3 : used <= st.par + 2 ? 2 : 1;
    w.status = 'won';
    w.earnedStars = stars;
    this.sim = null;

    const sc = readStarCode(this.profile);
    const prevStars = sc.puzzles[st.id] ?? 0;
    sc.puzzles[st.id] = Math.max(prevStars, stars);
    sc.unlockedStage = Math.max(sc.unlockedStage, Math.min(PUZZLE_STAGES.length - 1, st.id + 1));
    writeStarCode(this.profile, sc);

    const totalInfo = getPuzzleStarsTotal(this.profile);
    writeFunRecord(this.profile, 'starcode', {
      bestStars: totalInfo.stars,
      clearedStages: totalInfo.cleared,
      modsCreated: countActiveMods(this.profile),
    });

    const deltaStars = Math.max(0, stars - prevStars);
    const coins = deltaStars > 0 ? (stars === 3 ? 12 : stars === 2 ? 8 : 5) : 2;
    w.earnedCoins = coins;
    this.profile?.credit(coins);
    this.audio?.play({ type: 'mission-win' });
  }

  addCommand(cmdId) {
    if (this.world.status === 'running') return { type: 'locked' };
    if (this.world.status !== 'idle') this.resetStageState(true);

    if (cmdId === 'loop') {
      if (this.openLoopIdx >= 0 && this.program[this.openLoopIdx]?.kind === 'loop') {
        this.openLoopIdx = -1;
        return { type: 'select' };
      }
      if (this.program.length >= 6) return { type: 'locked' };
      this.program.push({ kind: 'loop', times: 3, body: [] });
      this.openLoopIdx = this.program.length - 1;
      return { type: 'select' };
    }

    if (this.openLoopIdx >= 0 && this.program[this.openLoopIdx]?.kind === 'loop') {
      const lp = this.program[this.openLoopIdx];
      if (lp.body.length < 2) {
        lp.body.push(cmdId);
        if (lp.body.length >= 2) this.openLoopIdx = -1;
        return { type: 'pickup' };
      }
      this.openLoopIdx = -1;
    }

    if (this.program.length >= 6) return { type: 'locked' };
    this.program.push({ kind: cmdId });
    return { type: 'pickup' };
  }

  tapSlot(idx) {
    if (this.world.status === 'running') return null;
    if (this.world.status !== 'idle') this.resetStageState(true);
    const slot = this.program[idx];
    if (!slot) return null;

    if (slot.kind === 'loop') {
      // Cycle repeat count ×2 -> ×3 -> ×4 and select this loop for adding child blocks if body < 2!
      slot.times = slot.times === 2 ? 3 : slot.times === 3 ? 4 : 2;
      if (slot.body.length < 2) this.openLoopIdx = idx;
      return { type: 'select' };
    }
    if (slot.kind === 'sense_jump') {
      slot.kind = 'sense_blast';
      return { type: 'select' };
    }
    if (slot.kind === 'sense_blast') {
      slot.kind = 'sense_jump';
      return { type: 'select' };
    }
    this.program.splice(idx, 1);
    this.openLoopIdx = -1;
    return { type: 'turn' };
  }

  paintStudioCell(point, isDrag = false) {
    if (!point || this.tab !== 'studio') return false;
    const spec = MOD_SPECS[this.targetGame];
    const gx = 46, gy = 284, gw = 628, gh = 248;
    if (point.x < gx || point.x >= gx + gw || point.y < gy || point.y >= gy + gh) return false;
    const col = clamp(Math.floor(((point.x - gx) / gw) * spec.cols), 0, spec.cols - 1);
    const row = clamp(Math.floor(((point.y - gy) / gh) * spec.rows), 0, spec.rows - 1);
    const idx = row * spec.cols + col;

    const sc = readStarCode(this.profile);
    const mod = sc.mods[this.targetGame];
    const nextVal = (!isDrag && mod.grid[idx] === this.brush && this.brush !== 0) ? 0 : this.brush;
    if (mod.grid[idx] === nextVal) return false;
    mod.grid[idx] = nextVal;
    writeStarCode(this.profile, sc);
    return true;
  }

  act(action, point = null) {
    if (action === 'code-tab-puzzle') {
      this.tab = 'puzzle';
      return { type: 'select' };
    }
    if (action === 'code-tab-studio') {
      this.tab = 'studio';
      this.sim = null;
      return { type: 'select' };
    }

    if (this.tab === 'studio') {
      if (action?.startsWith('mod-game-')) {
        const idx = Number(action.slice(9));
        const nextId = MOD_TARGETS[idx];
        if (nextId) {
          this.targetGame = nextId;
          this.brush = MOD_SPECS[nextId].brushes[0].id;
          this.studioNotice = '';
          return { type: 'select' };
        }
      }
      if (action?.startsWith('mod-brush-')) {
        const idx = Number(action.slice(10));
        const b = MOD_SPECS[this.targetGame].brushes[idx];
        if (b) {
          this.brush = b.id;
          return { type: 'select' };
        }
      }
      if (action === 'mod-canvas') {
        if (this.paintStudioCell(point, false)) return { type: 'pickup' };
        return null;
      }
      if (action === 'mod-preset-a' || action === 'mod-preset-b' || action === 'mod-clear-grid') {
        const spec = MOD_SPECS[this.targetGame];
        const sc = readStarCode(this.profile);
        sc.mods[this.targetGame].grid =
          action === 'mod-preset-a' ? [...spec.presetA] :
          action === 'mod-preset-b' ? [...spec.presetB] :
          new Array(spec.cols * spec.rows).fill(0);
        writeStarCode(this.profile, sc);
        this.studioNotice = action === 'mod-clear-grid' ? '맵을 깨끗이 비웠어요! 원하는 타일을 찍어 보세요!' : '프리셋 맵을 불러왔어요! 내 취향대로 수정해 보세요!';
        this.studioNoticeMs = 2400;
        return { type: 'select' };
      }
      if (action?.startsWith('mod-rule-')) {
        const rIdx = Number(action.slice(9));
        if (rIdx >= 0 && rIdx <= 2) {
          const sc = readStarCode(this.profile);
          const cur = sc.mods[this.targetGame].rules[rIdx] ?? 0;
          sc.mods[this.targetGame].rules[rIdx] = (cur + 1) % 3;
          writeStarCode(this.profile, sc);
          return { type: 'power-up' };
        }
      }
      if (action === 'mod-reset') {
        const spec = MOD_SPECS[this.targetGame];
        const sc = readStarCode(this.profile);
        sc.mods[this.targetGame] = {
          enabled: false,
          grid: [...spec.presetA],
          rules: [0, 0, 0],
        };
        writeStarCode(this.profile, sc);
        this.studioNotice = `✓ [${spec.fullName}] 원래 공식 규칙으로 복원되었어요!`;
        this.studioNoticeMs = 2600;
        return { type: 'turn' };
      }
      if (action === 'mod-play') {
        const sc = readStarCode(this.profile);
        sc.mods[this.targetGame].enabled = true;
        writeStarCode(this.profile, sc);
        const totalInfo = getPuzzleStarsTotal(this.profile);
        writeFunRecord(this.profile, 'starcode', {
          bestStars: totalInfo.stars,
          clearedStages: totalInfo.cleared,
          modsCreated: countActiveMods(this.profile),
        });
        return { type: 'launch-mod-game', mode: this.targetGame };
      }
      return null;
    }

    // Puzzle Tab Actions
    if (action?.startsWith('puz-ch-')) {
      const ch = Number(action.slice(7));
      if (ch >= 0 && ch <= 3) {
        this.selectStage(ch * 4);
        return { type: 'select' };
      }
    }
    if (action?.startsWith('puz-st-')) {
      const offset = Number(action.slice(7));
      const ch = this.stage.chapter;
      if (offset >= 0 && offset <= 3) {
        this.selectStage(ch * 4 + offset);
        return { type: 'select' };
      }
    }
    if (action?.startsWith('puz-cmd-')) {
      const idx = Number(action.slice(8));
      const item = COMMAND_PALETTE[idx];
      if (item) return this.addCommand(item.id);
    }
    if (action?.startsWith('puz-slot-')) {
      const idx = Number(action.slice(9));
      return this.tapSlot(idx);
    }
    if (action === 'puz-undo') {
      if (this.world.status === 'running') return null;
      if (this.world.status !== 'idle') this.resetStageState(true);
      if (this.openLoopIdx >= 0 && this.program[this.openLoopIdx]?.body?.length > 0) {
        this.program[this.openLoopIdx].body.pop();
        return { type: 'turn' };
      }
      this.program.pop();
      this.openLoopIdx = -1;
      return { type: 'turn' };
    }
    if (action === 'puz-clear') {
      this.program = [];
      this.openLoopIdx = -1;
      this.resetStageState(false);
      return { type: 'turn' };
    }
    if (action === 'puz-run') {
      if (this.world.status === 'running') {
        this.resetStageState(true);
        return { type: 'turn' };
      }
      if (this.world.status === 'won') {
        this.selectStage((this.stageIdx + 1) % PUZZLE_STAGES.length);
        return { type: 'select' };
      }
      return this.startRun();
    }
    return null;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.time += ms;
    this.studioNoticeMs = Math.max(0, this.studioNoticeMs - ms);

    const w = this.world;
    w.laserMs = Math.max(0, w.laserMs - ms);
    w.warpMs = Math.max(0, w.warpMs - ms);
    w.dizzyMs = Math.max(0, w.dizzyMs - ms);

    if (this.sim && w.status === 'running') {
      this.sim.stepMs += ms;
      if (this.sim.stepMs >= this.sim.stepDuration) {
        this.executeNextStep();
      }
    }
  }

  drawCmdIcon(cmdId, cx, cy, size = 1) {
    const a = this.art;
    if (cmdId === 'walk') {
      a.rect(cx - 18 * size, cy - 6 * size, 22 * size, 12 * size, '#ffffff', 4 * size, '#141026', 2.2);
      a.poly([[cx + 20 * size, cy], [cx + 2 * size, cy - 16 * size], [cx + 2 * size, cy + 16 * size]], '#fde047', '#141026', 2.4);
    } else if (cmdId === 'jump') {
      a.line([[cx - 18 * size, cy + 12 * size], [cx - 2 * size, cy - 14 * size], [cx + 15 * size, cy + 4 * size]], '#ffffff', 4 * size);
      a.poly([[cx + 20 * size, cy + 10 * size], [cx + 8 * size, cy + 10 * size], [cx + 18 * size, cy - 4 * size]], '#fde047', '#141026', 2);
    } else if (cmdId === 'blast') {
      a.star(cx, cy, 17 * size, '#fde047', '#141026', 2.4);
      a.star(cx, cy, 8 * size, '#ffffff');
    } else if (cmdId === 'turn') {
      a.label('↶', cx, cy, 28 * size, '#ffffff', '#141026');
    } else if (cmdId === 'loop') {
      a.label('↻', cx, cy, 29 * size, '#fef08a', '#141026');
    } else if (cmdId === 'sense_jump') {
      a.label('?⤴', cx, cy, 21 * size, '#ffffff', '#141026');
    } else if (cmdId === 'sense_blast') {
      a.label('?★', cx, cy, 21 * size, '#fde047', '#141026');
    }
  }

  drawBrushGlyph(icon, cx, cy, size = 1, col = '#38bdf8') {
    const a = this.art, c = a.c;
    if (icon === 'slime') {
      if (!drawSpriteFit(c, 'slime', cx, cy + 2, 38 * size)) a.ellipse(cx, cy, 15 * size, 13 * size, col, '#141026', 2.4);
    } else if (icon === 'bat') {
      if (!drawSpriteFit(c, 'bat', cx, cy, 40 * size)) a.ellipse(cx, cy, 15 * size, 11 * size, col, '#141026', 2.4);
    } else if (icon === 'gate') {
      a.rect(cx - 16 * size, cy - 16 * size, 32 * size, 24 * size, '#1e1b4b', 6 * size, '#f43f5e', 2.5);
      a.poly([[cx - 8 * size, cy + 8 * size], [cx + 8 * size, cy + 8 * size], [cx, cy + 16 * size]], '#fde047');
    } else if (icon === 'spring') {
      a.rect(cx - 14 * size, cy + 6 * size, 28 * size, 6 * size, '#334155', 3);
      a.ellipse(cx, cy - 4 * size, 16 * size, 6 * size, '#2dd4bf', '#141026', 2.2);
    } else if (icon === 'plat') {
      a.rect(cx - 18 * size, cy - 6 * size, 36 * size, 13 * size, '#fbbf24', 6 * size, '#141026', 2.4);
    } else if (icon === 'star') {
      a.star(cx, cy, 16 * size, '#fde047', '#141026', 2.4);
    } else if (icon === 'brick') {
      a.rect(cx - 18 * size, cy - 10 * size, 36 * size, 20 * size, '#38bdf8', 6 * size, '#141026', 2.4);
    } else if (icon === 'armor') {
      a.rect(cx - 18 * size, cy - 11 * size, 36 * size, 22 * size, '#6366f1', 6 * size, '#fde047', 2.4);
    } else if (icon === 'spark') {
      if (!drawSpriteFit(c, 'bomb_brick', cx, cy, 36 * size)) a.star(cx, cy, 15 * size, '#f43f5e', '#141026', 2.2);
    } else if (icon === 'jet') {
      if (!drawSpriteFit(c, 'viper', cx, cy, 38 * size)) a.poly([[cx, cy + 14 * size], [cx - 14 * size, cy - 12 * size], [cx + 14 * size, cy - 12 * size]], '#38bdf8', '#141026', 2.2);
    } else if (icon === 'meteor') {
      if (!drawSpriteFit(c, 'meteor', cx, cy, 38 * size)) a.ellipse(cx, cy, 15 * size, 14 * size, '#f97316', '#141026', 2.4);
    } else if (icon === 'boss') {
      const sp = this.targetGame === 'survivor' ? 'golem' : 'ufo_boss';
      if (!drawSpriteFit(c, sp, cx, cy, 42 * size)) a.star(cx, cy, 17 * size, '#ef4444', '#141026', 2.4);
    } else if (icon.startsWith('p')) {
      const tier = Number(icon.slice(1));
      if (!drawSpriteFit(c, `planet_${tier}`, cx, cy, 38 * size)) a.ellipse(cx, cy, 15 * size, 15 * size, col, '#141026', 2.4);
    } else {
      a.label('×', cx, cy, 24 * size, '#cbd5e1', '#141026');
    }
  }

  renderHeader() {
    const a = this.art;
    const puz = getPuzzleStarsTotal(this.profile);
    const activeCount = countActiveMods(this.profile);

    a.home(true);
    a.rect(124, 29, 392, 58, '#14102655', 29);
    a.rect(121, 26, 392, 58, '#fffdf9', 29, '#10b981', 3.5);
    a.counter('우주의 코딩 공방 · 코드스파크', 317, 44, 356, 19, '#141026');
    a.counter(`퍼즐 ★ ${puz.stars}/${puz.maxStars} · 내 게임 재설계 ${activeCount}종 가동`, 317, 68, 356, 13.5, '#059669');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, '#fde047');

    // Top Twin Mode Switcher Tabs (#code-tab-puzzle, #code-tab-studio)
    const isPuz = this.tab === 'puzzle';
    a.rect(34, 98, 318, 52, isPuz ? '#0284c7' : '#1e293b', 18, isPuz ? '#fde047' : '#475569', isPuz ? 3.5 : 2.4);
    a.label(`★ 코딩 퍼즐 월드 (${puz.cleared}/16)`, 193, 124, 16.5, '#ffffff', '#141026');

    a.rect(368, 98, 318, 52, !isPuz ? '#ec4899' : '#1e293b', 18, !isPuz ? '#fde047' : '#475569', !isPuz ? 3.5 : 2.4);
    a.label(`★ 내 게임 재설계 (5종 리믹스)`, 527, 124, 16.5, '#ffffff', '#141026');
  }

  renderStudio() {
    const a = this.art, c = a.c;
    const sc = readStarCode(this.profile);
    const spec = MOD_SPECS[this.targetGame];
    const mod = sc.mods[this.targetGame];

    // 1. 5 Target Game Tabs (#mod-game-0..4 at y=162, h=56)
    MOD_TARGETS.forEach((gid, i) => {
      const gSpec = MOD_SPECS[gid];
      const active = gid === this.targetGame;
      const enabled = sc.mods[gid]?.enabled;
      const tx = 30 + i * 134, ty = 162, tw = 126, th = 56;
      a.rect(tx, ty, tw, th, active ? gSpec.color : '#1e293b', 16, active ? '#fde047' : enabled ? '#10b981' : '#334155', active ? 3.4 : 2.4);
      a.label(enabled ? `★ ${gSpec.name}` : gSpec.name, tx + tw * 0.5, ty + 22, 15, '#ffffff', '#141026');
      a.text(enabled ? '설계 ON' : '공식 규칙', tx + tw * 0.5, ty + 42, 11, enabled ? '#fef08a' : '#94a3b8', 'center', 850);
    });

    // 2. Interactive Stage Blueprint Canvas Card (x=30, y=230, w=660, h=398)
    a.rect(34, 235, 660, 398, '#14102666', 26);
    a.rect(30, 230, 660, 398, '#fffdf9', 26, spec.color, 3.8);
    a.counter(spec.gridTitle, 46, 257, 308, 15.5, '#0f172a', 'left');

    // Preset & Clear Pills (#mod-preset-a, #mod-preset-b, #mod-clear-grid)
    a.rect(362, 240, 106, 34, '#0284c7', 12, '#141026', 2.2);
    a.counter(spec.presetAName, 415, 257, 94, 12.5, '#ffffff');
    a.rect(474, 240, 106, 34, '#ec4899', 12, '#141026', 2.2);
    a.counter(spec.presetBName, 527, 257, 94, 12.5, '#ffffff');
    a.rect(586, 240, 90, 34, '#475569', 12, '#141026', 2.2);
    a.text('비우기', 631, 257, 12.5, '#ffffff', 'center', 900);

    // Interactive Grid Viewport (#mod-canvas: x=46, y=284, w=628, h=248)
    const gx = 46, gy = 284, gw = 628, gh = 248;
    c.save();
    c.beginPath();
    c.roundRect(gx, gy, gw, gh, 18);
    c.clip();
    const bgKey = this.targetGame === 'survivor' ? 'bgMeadow' : 'bgSpace';
    if (!drawBg(c, bgKey, gx, gy - 120, gw, 560)) {
      a.rect(gx, gy, gw, gh, '#0f172a');
    }
    a.rect(gx, gy, gw, gh, '#090d2455');
    if (this.targetGame === 'starrun') {
      a.rect(gx, gy + gh - 34, gw, 34, '#0ea5e9', 0, '#141026', 2.5);
    }

    const cellW = gw / spec.cols, cellH = gh / spec.rows;
    for (let r = 0; r < spec.rows; r++) {
      for (let col = 0; col < spec.cols; col++) {
        const cx = gx + col * cellW, cy = gy + r * cellH;
        const val = mod.grid[r * spec.cols + col] ?? 0;
        a.rect(cx + 3, cy + 3, cellW - 6, cellH - 6, val > 0 ? '#ffffff24' : '#0f172a44', 10, val > 0 ? '#fde047aa' : '#ffffff28', 1.8);
        if (val > 0) {
          const bSpec = spec.brushes.find(b => b.id === val);
          if (bSpec) {
            const iconY = this.targetGame === 'starrun'
              ? (val === 2 ? cy + 52 : val === 4 ? cy + 104 : cy + cellH - 64)
              : cy + cellH * 0.5;
            this.drawBrushGlyph(bSpec.icon, cx + cellW * 0.5, iconY, spec.cols >= 8 ? 0.95 : 1.15, bSpec.color);
          }
        } else if (this.targetGame === 'starrun') {
          a.text(String(col + 1), cx + cellW * 0.5, cy + 22, 11.5, '#94a3b8', 'center', 800);
        }
      }
    }
    c.restore();
    a.rect(gx, gy, gw, gh, '#00000000', 18, '#141026', 3);

    // Brush Palette Row (#mod-brush-0..5 at y=544, h=72)
    spec.brushes.forEach((b, idx) => {
      const bx = 44 + idx * 106, by = 544, bw = 98, bh = 72;
      const sel = this.brush === b.id;
      a.rect(bx, by, bw, bh, sel ? '#fef9c3' : '#f1f5f9', 16, sel ? '#f59e0b' : '#141026', sel ? 3.8 : 2.4);
      this.drawBrushGlyph(b.icon, bx + bw * 0.5, by + 26, 0.82, b.color);
      a.counter(b.name, bx + bw * 0.5, by + 56, bw - 10, 12.5, sel ? '#b45309' : '#1e293b');
    });

    // 3. codeSpark Event Rule Blocks Card (WHEN -> DO at x=30, y=640, w=660, h=394)
    a.rect(34, 645, 660, 394, '#14102666', 26);
    a.rect(30, 640, 660, 394, '#1e1b4b', 26, '#38bdf8', 3.4);
    a.label('★ 이벤트 코딩 블록 (블록을 탭해 게임 법칙을 조립하세요!)', 360, 664, 16, '#fde047', '#141026');

    spec.rules.forEach((rule, rIdx) => {
      const rx = 44, ry = 686 + rIdx * 112, rw = 632, rh = 98;
      const optIdx = mod.rules[rIdx] ?? 0;
      const opt = rule.options[optIdx] ?? rule.options[0];
      const customized = optIdx > 0;

      // Left WHEN Trigger Puzzle Block
      a.rect(rx, ry, 186, rh, rule.color, [20, 0, 0, 20], '#141026', 3.2);
      a.text('언제 (WHEN)', rx + 93, ry + 30, 12, '#ffffffcc', 'center', 900);
      a.counter(rule.when, rx + 93, ry + 62, 164, 18.5, '#ffffff');

      // Right DO Action Puzzle Block
      const doFill = customized ? '#fef9c3' : '#f8fafc';
      const doRim = customized ? '#fbbf24' : '#94a3b8';
      a.rect(rx + 186, ry, rw - 186, rh, doFill, [0, 20, 20, 0], doRim, customized ? 3.8 : 2.8);
      // Puzzle Connector Tab protruding from WHEN into DO!
      a.ellipse(rx + 186, ry + rh * 0.5, 13, 16, rule.color, '#141026', 2.6);

      a.counter(opt.label, rx + 214, ry + 34, 326, 20, customized ? '#b45309' : '#0f172a', 'left');
      a.counter(opt.desc, rx + 214, ry + 68, 336, 13.5, '#475569', 'left');

      a.rect(rx + rw - 86, ry + 26, 70, 46, customized ? '#f59e0b' : '#334155', 14, '#141026', 2.4);
      a.label(`${optIdx + 1}/3 ▶`, rx + rw - 51, ry + 49, 14.5, '#ffffff', '#141026');
    });

    // 4. Bottom Status & Launch Deck (y=1048..1234)
    const statusTxt = this.studioNoticeMs > 0 && this.studioNotice
      ? this.studioNotice
      : mod.enabled
        ? `★ [${spec.fullName}]에 우주의 커스텀 맵과 코딩 블록이 적용 중이에요!`
        : `[▶ 내 설계로 플레이!]를 누르면 우주가 만든 규칙으로 실제 게임이 실행돼요!`;
    a.rect(34, 1048, 652, 48, mod.enabled ? '#064e3b' : '#0f172ae6', 16, mod.enabled ? '#34d399' : '#38bdf888', 2.4);
    a.counter(statusTxt, 360, 1072, 620, 14.5, mod.enabled ? '#a7f3d0' : '#bae6fd');

    // #mod-reset (x=34, y=1110, w=196, h=110)
    a.rect(34, 1110, 196, 110, '#334155', 26, '#141026', 3.5);
    a.label('↺ 원래대로', 132, 1152, 22, '#ffffff', '#141026');
    a.text('공식 규칙 복원', 132, 1188, 13, '#cbd5e1', 'center', 850);

    // #mod-play (x=246, y=1110, w=440, h=110)
    a.rect(249, 1116, 440, 110, '#14102688', 28);
    a.rect(246, 1110, 440, 110, '#fbbf24', 28, '#141026', 4);
    a.label(`▶ 내 설계 [${spec.name}] 출동!`, 466, 1150, 27, '#ffffff', '#141026');
    a.counter('우주가 조립한 맵과 코딩 법칙으로 바로 플레이!', 466, 1188, 396, 14, '#78350f');
  }

  renderPuzzle() {
    const a = this.art, c = a.c;
    const sc = readStarCode(this.profile);
    const st = this.stage;
    const w = this.world;

    // 1. 4 Chapter Tabs (#puz-ch-0..3 at y=162, h=46) + 4 Stage Pills (#puz-st-0..3 at y=216, h=48)
    CODE_CHAPTERS.forEach((ch, idx) => {
      const active = st.chapter === idx;
      const tx = 34 + idx * 166, ty = 162, tw = 154, th = 46;
      a.rect(tx, ty, tw, th, active ? ch.color : '#1e293b', 15, active ? '#fde047' : '#334155', active ? 3.2 : 2.2);
      a.label(ch.short, tx + tw * 0.5, ty + 23, 15.5, '#ffffff', '#141026');
    });

    for (let i = 0; i < 4; i++) {
      const sId = st.chapter * 4 + i;
      const sInfo = PUZZLE_STAGES[sId];
      const active = this.stageIdx === sId;
      const stars = sc.puzzles[sId] ?? 0;
      const tx = 34 + i * 166, ty = 216, tw = 154, th = 48;
      a.rect(tx, ty, tw, th, active ? '#fef9c3' : stars > 0 ? '#064e3b' : '#0f172a', 15, active ? '#f59e0b' : stars > 0 ? '#10b981' : '#475569', active ? 3.4 : 2.2);
      a.text(sInfo.code, tx + 42, ty + 24, 16, active ? '#141026' : '#ffffff', 'center', 900);
      for (let k = 0; k < 3; k++) {
        a.star(tx + 86 + k * 21, ty + 24, 7.5, k < stars ? '#fbbf24' : '#475569', '#141026', 1.3);
      }
    }

    // 2. Live 2D Illustrated Foos-Style Stage World (x=30, y=276, w=660, h=384)
    const vx = 30, vy = 276, vw = 660, vh = 384;
    c.save();
    c.beginPath();
    c.roundRect(vx, vy, vw, vh, 24);
    c.clip();
    if (!drawBg(c, st.chapter % 2 === 1 ? 'bgMeadow' : 'bgSpace', vx, vy - 80, vw, 520)) {
      a.rect(vx, vy, vw, vh, '#1e1b4b');
    }
    a.rect(vx, vy, vw, vh, '#090d2438');

    // Stage Title & 3-Star Par Ribbon
    const usedBlocks = countProgramBlocks(this.program);
    a.rect(vx + 16, vy + 12, vw - 32, 40, '#0f172ad8', 20, '#fbbf24', 2.4);
    a.counter(`★ ${st.code} ${st.title}`, vx + 36, vy + 32, 286, 16, '#fde047', 'left');
    a.counter(`★★★ 목표: ${st.par}블록 이하 (현재 ${usedBlocks})`, vx + vw - 34, vy + 32, 290, 14, usedBlocks <= st.par ? '#7effe8' : '#fda4af', 'right');

    // 8-Column Side-View Platform World!
    const colW = 76, originX = vx + 26, baseFloorY = vy + 306, elevStep = 48;
    for (let col = 0; col < 8; col++) {
      const cx = originX + col * colW;
      const h = w.heights[col];
      const isBridge = (st.bridgeCols ?? []).includes(col);

      if (h >= 0) {
        const topY = baseFloorY - h * elevStep;
        if (isBridge && w.bridgeLit) {
          a.rect(cx + 2, topY, colW - 4, 20, '#2dd4bf', 8, '#141026', 2.8);
          a.rect(cx + 8, topY + 4, colW - 16, 5, '#ffffffaa', 2.5);
        } else {
          a.rect(cx + 2, topY, colW - 4, vy + vh - topY, '#1e293b', 8, '#141026', 2.8);
          a.rect(cx + 2, topY, colW - 4, 24, '#38bdf8', 8, '#141026', 2.8);
          a.rect(cx + 8, topY + 4, colW - 16, 6, '#bae6fd', 3);
        }

        const objCenterX = cx + colW * 0.5;
        // Switch Plate
        if (st.switchCol === col) {
          a.rect(objCenterX - 20, topY - 9, 40, 10, w.bridgeLit ? '#10b981' : '#0ea5e9', 5, '#141026', 2.2);
        }
        // Warp Portals A & B
        if (st.portalA === col || st.portalB === col) {
          const pCol = st.portalA === col ? '#a855f7' : '#f59e0b';
          a.ellipse(objCenterX, topY - 34, 22, 30, pCol + '55', pCol, 3.5);
          a.ellipse(objCenterX, topY - 34, 11, 18, '#ffffffaa');
        }
        // Crystal Crate
        if (w.crates.has(col)) {
          a.rect(objCenterX - 24, topY - 48, 48, 48, '#7c3aed', 11, '#141026', 3.2);
          a.rect(objCenterX - 16, topY - 40, 32, 32, '#c084fc', 7);
          a.star(objCenterX, topY - 24, 10, '#fde047');
        }
        // Spiky Slime
        if (w.slimes.has(col)) {
          if (!drawSpriteFit(c, 'slime', objCenterX, topY - 22, 54)) {
            a.ellipse(objCenterX, topY - 18, 22, 18, '#ec4899', '#141026', 2.8);
          }
        }
        // Bonus Gem
        if (w.gems.has(col)) {
          const bob = Math.sin(this.time / 200 + col) * 4;
          if (!drawSpriteFit(c, 'xp_gem', objCenterX, topY - 26 + bob, 30)) {
            a.star(objCenterX, topY - 26 + bob, 11, '#7dd3fc', '#141026', 2);
          }
        }
        // Giant Goal Constellation Star!
        if (st.goal === col) {
          const bob = Math.sin(this.time / 180) * 6;
          a.ellipse(objCenterX, topY - 40 + bob, 32, 32, '#fde04744');
          a.star(objCenterX, topY - 40 + bob, 25, '#fde047', '#141026', 3.4);
          a.star(objCenterX, topY - 40 + bob, 11, '#ffffff');
        }
      } else if (isBridge && !w.bridgeLit) {
        // Dashed ghost bridge outline waiting for switch!
        for (let dx = 8; dx < colW - 10; dx += 18) {
          a.line([[cx + dx, baseFloorY - (st.bridgeElev ?? 0) * elevStep + 8], [cx + dx + 10, baseFloorY - (st.bridgeElev ?? 0) * elevStep + 8]], '#2dd4bf88', 3);
        }
      }
    }

    // Interpolate Uju's Live Animated Position!
    const prog = this.sim && w.status === 'running' ? clamp(this.sim.stepMs / this.sim.stepDuration, 0, 1) : 1;
    const drawCol = w.fromX + (w.x - w.fromX) * prog;
    const drawElev = w.fromY + (w.y - w.fromY) * prog;
    const arcLift = Math.sin(prog * Math.PI) * (w.hopArc ?? 0);
    const ux = originX + drawCol * colW + colW * 0.5;
    const uy = baseFloorY - drawElev * elevStep - arcLift;

    // Star-Laser Beam Effect!
    if (w.laserMs > 0) {
      const lx1 = originX + w.laserFromX * colW + colW * 0.5 + w.dir * 20;
      const lx2 = originX + w.laserToX * colW + colW * 0.5;
      const ly = baseFloorY - w.laserY * elevStep - 34;
      a.line([[lx1, ly], [lx2, ly]], '#ec4899', 10);
      a.line([[lx1, ly], [lx2, ly]], '#fef08a', 4);
      a.star(lx2, ly, 18, '#fde047', '#141026', 2.4);
    }

    // Render Uju & Companion Pet!
    a.toy(ux, uy, 0.56, {
      time: this.time,
      run: w.status === 'running',
      gold: w.status === 'won',
      jump: arcLift > 8 ? 0.8 : 0,
      turn: w.dir < 0 ? -1 : 0.2,
      hurt: w.dizzyMs > 0,
      palette: this.profile.palette,
    });
    const pet = getActivePet(this.profile);
    if (pet && pet !== 'none') {
      drawCompanionPet(c, pet, ux - w.dir * 42, uy - 58, this.time, 0.62);
    }

    if (w.dizzyMs > 0) {
      a.label('갸우뚱? 블록을 살짝 고쳐 볼까!', ux, Math.max(vy + 82, uy - 96), 15.5, '#fef08a', '#141026');
    }

    // Victory Ribbon inside Viewport!
    if (w.status === 'won') {
      a.rect(vx + 86, vy + 74, vw - 172, 92, '#065f46f2', 24, '#fde047', 3.8);
      for (let k = 0; k < 3; k++) {
        a.star(316 + k * 44, vy + 104, 15, k < w.earnedStars ? '#fde047' : '#475569', '#141026', 2.2);
      }
      a.label(`★ ${st.code} 클리어! +${w.earnedCoins} 코인!`, 360, vy + 144, 20, '#ffffff', '#141026');
    }

    c.restore();
    a.rect(vx, vy, vw, vh, '#00000000', 24, '#141026', 3.6);

    // 3. Visual Icon Command Palette (#puz-cmd-0..5 at y=680, h=98)
    COMMAND_PALETTE.forEach((cmd, idx) => {
      const bx = 30 + idx * 112, by = 680, bw = 102, bh = 98;
      const loopPicking = cmd.id === 'loop' && this.openLoopIdx >= 0;
      a.rect(bx + 2, by + 4, bw, bh, '#14102666', 20);
      a.rect(bx, by, bw, bh, cmd.color, 20, loopPicking ? '#fef08a' : '#141026', loopPicking ? 4.2 : 3);
      this.drawCmdIcon(cmd.id, bx + bw * 0.5, by + 38, 1);
      a.label(loopPicking ? '루프닫기' : cmd.label, bx + bw * 0.5, by + 77, 14.5, '#ffffff', '#141026');
    });

    // 4. Program Sequence Tray (x=30, y=794, w=660, h=222; #puz-slot-0..5 at x=44+i*106, y=840, w=98, h=160)
    a.rect(30, 794, 660, 222, '#0f172ae8', 24, '#38bdf8', 3);
    const trayHint = this.openLoopIdx >= 0
      ? '★ 초록 루프 안에 넣을 동작 블록을 위에서 골라 주세요! (루프 탭 시 ×2·×3·×4 변경)'
      : '★ 아래 코딩 슬롯 (블록을 탭하면 삭제 · 루프는 횟수 변경 · ?센서는 모드 전환)';
    a.counter(trayHint, 360, 818, 624, 13.5, this.openLoopIdx >= 0 ? '#7effe8' : '#bae6fd');

    for (let i = 0; i < 6; i++) {
      const sx = 44 + i * 106, sy = 840, sw = 98, sh = 160;
      const slot = this.program[i];
      const runningHere = w.status === 'running' && w.activeSlot === i;
      const isOpenLoop = this.openLoopIdx === i;

      if (!slot) {
        a.rect(sx, sy, sw, sh, '#1e293b88', 18, '#475569', 2.2);
        a.text(String(i + 1), sx + sw * 0.5, sy + sh * 0.5, 22, '#475569', 'center', 900);
        continue;
      }

      if (slot.kind === 'loop') {
        a.rect(sx, sy, sw, sh, '#065f46', 18, runningHere || isOpenLoop ? '#fde047' : '#10b981', runningHere || isOpenLoop ? 4.2 : 3);
        a.label(`↻ ×${slot.times}`, sx + sw * 0.5, sy + 22, 17, '#fef08a', '#141026');
        if (runningHere) {
          a.text(`${w.activeIter}/${w.activeMaxIter}`, sx + sw * 0.5, sy + 42, 11.5, '#7effe8', 'center', 900);
        }
        for (let bIdx = 0; bIdx < 2; bIdx++) {
          const childCmd = slot.body[bIdx];
          const cy = sy + 50 + bIdx * 52;
          if (childCmd) {
            const cInfo = COMMAND_PALETTE.find(p => p.id === childCmd) ?? { color: '#eab308' };
            const subActive = runningHere && w.activeSub === bIdx;
            a.rect(sx + 8, cy, sw - 16, 46, cInfo.color, 12, subActive ? '#ffffff' : '#141026', subActive ? 3.4 : 2.2);
            this.drawCmdIcon(childCmd, sx + sw * 0.5, cy + 23, 0.72);
          } else {
            a.rect(sx + 10, cy + 2, sw - 20, 42, '#022c2288', 10, '#34d39966', 1.6);
            a.text('+', sx + sw * 0.5, cy + 23, 18, '#34d399aa', 'center', 900);
          }
        }
      } else {
        const cInfo = COMMAND_PALETTE.find(p => p.id === slot.kind) ?? { label: '상자레이저', color: '#f97316' };
        a.rect(sx, sy + 18, sw, sh - 36, cInfo.color, 18, runningHere ? '#fde047' : '#141026', runningHere ? 4.4 : 3);
        this.drawCmdIcon(slot.kind, sx + sw * 0.5, sy + 64, 1.08);
        const lbl = slot.kind === 'sense_blast' ? '상자레이저' : cInfo.label;
        a.label(lbl, sx + sw * 0.5, sy + 114, 13.5, '#ffffff', '#141026');
      }
    }

    // 5. Execution Buttons (#puz-undo, #puz-clear, #puz-run at y=1032, h=92) + Friendly Tip Banner
    a.rect(34, 1032, 146, 92, '#334155', 22, '#141026', 3.2);
    a.label('⌫ 한칸삭제', 107, 1078, 18.5, '#ffffff', '#141026');

    a.rect(192, 1032, 146, 92, '#475569', 22, '#141026', 3.2);
    a.label('↺ 비우기', 265, 1078, 19, '#ffffff', '#141026');

    const runCol = w.status === 'running' ? '#ef4444' : w.status === 'won' ? '#10b981' : '#fbbf24';
    const runTxt = w.status === 'running' ? '■ 멈추고 고치기' : w.status === 'won' ? '★ 다음 퍼즐 ▶' : '▶ 출발! (코드 실행)';
    a.rect(353, 1037, 336, 92, '#14102688', 24);
    a.rect(350, 1032, 336, 92, runCol, 24, '#141026', 3.8);
    a.label(runTxt, 518, 1078, 24, '#ffffff', '#141026');

    // Friendly Tip Pill (y=1140..1220)
    a.rect(34, 1140, 652, 78, '#fffdf9', 20, '#f59e0b', 3);
    drawSpriteFit(c, 'buddy_pico', 74, 1179, 52);
    a.counter(st.tip, 112, 1179, 554, 15, '#0f172a', 'left');
  }

  render() {
    const a = this.art, c = a.c;
    if (!drawBg(c, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#0f172a');
    } else {
      a.rect(0, 0, 720, 1280, '#090d24aa');
    }
    this.renderHeader();
    if (this.tab === 'studio') this.renderStudio();
    else this.renderPuzzle();
  }

  snapshot() {
    const sc = readStarCode(this.profile);
    const puz = getPuzzleStarsTotal(this.profile);
    return {
      tab: this.tab,
      targetGame: this.targetGame,
      brush: this.brush,
      activeMods: countActiveMods(this.profile),
      currentMod: sc.mods[this.targetGame],
      stageIdx: this.stageIdx,
      stageCode: this.stage.code,
      programLength: this.program.length,
      blockCount: countProgramBlocks(this.program),
      puzzleStatus: this.world.status,
       earnedStars: this.world.earnedStars,
      totalPuzzleStars: puz.stars,
      clearedStages: puz.cleared,
    };
  }
}
