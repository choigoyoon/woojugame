import { Art } from './art.js';
import { getAcademyStatus } from './academy.js';
import { writeFunRecord, recordCogStat } from './fun-games.js';
import { MOD_TARGETS, MOD_SPECS, emptyCustomPuzzle, readStarCode, writeStarCode, countActiveMods, hasShareableChallenge, getPuzzleStarsTotal, getPassStatus, canAccessStudioContent } from './game-mods.js';
import { getActivePet, drawCompanionPet, recordDailyEvent } from './progression.js';
import { drawSpriteFit, drawBg, ensureSprites } from './sprites.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const AUTHOR_BRUSHES = Object.freeze([
  { id: 0, name: '지형높이' },
  { id: 1, name: '슬라임' },
  { id: 2, name: '수정상자' },
  { id: 3, name: '황금열쇠' },
  { id: 4, name: '천장아치' },
  { id: 5, name: '출발·별' },
]);

export const CODE_CHAPTERS = Object.freeze([
  { id: 0, short: '1장 역발상', title: '열쇠 봉인과 사거리 추론', color: '#0369a1' },
  { id: 1, short: '2장 ↻압축', title: '슬롯 제한과 패턴 압축', color: '#047857' },
  { id: 2, short: '3장 ƒ함수', title: '마법함수·스위치·포털', color: '#6d28d9' },
  { id: 3, short: '4장 ?센서', title: '조건 분기 알고리즘', color: '#b45309' },
  { id: 4, short: '★ 내문제', title: '나만의 코딩 문제 출제·검증', color: '#be185d' },
]);

export const COMMAND_PALETTE = Object.freeze([
  { id: 'walk', label: '전진', badge: '→', color: '#0ea5e9', minChapter: 0 },
  { id: 'jump', label: '점프', badge: '⤴', color: '#f59e0b', minChapter: 0 },
  { id: 'blast', label: '레이저', badge: '★', color: '#ec4899', minChapter: 0 },
  { id: 'turn', label: '뒤돌기', badge: '↶', color: '#8b5cf6', minChapter: 0 },
  { id: 'loop', label: '반복루프', badge: '↻', color: '#10b981', minChapter: 1 },
  { id: 'sense_jump', label: '조건센서', badge: '?⤴', color: '#eab308', minChapter: 3 },
  { id: 'call_fn', label: '마법함수', badge: 'ƒ', color: '#f97316', minChapter: 2 },
]);

export const PUZZLE_STAGES = Object.freeze([
  // Chapter 1: Spatial Deduction, Backtracking & Line-of-Sight
  {
    id: 0, chapter: 0, code: '1-1', title: '봉인된 별과 뒷길 열쇠', maxSlots: 4, par: 4,
    tip: '보호막에 싸인 별은 황금 열쇠를 먼저 주워야 열려요! 어느 쪽으로 먼저 가야 할까요?',
    clue: '오른쪽 슬라임을 먼저 뛰어넘어 열쇠를 챙긴 뒤, 방향을 돌려 돌아오는 동선을 그려 보세요.',
    start: [2, 0], goal: 1, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    slimes: [3], keys: [4], gems: [2],
  },
  {
    id: 1, chapter: 0, code: '1-2', title: '고지대 수평 레이저', maxSlots: 4, par: 4,
    tip: '레이저는 우주와 같은 높이의 상자만 부술 수 있어요. 발사 위치를 잘 골라 보세요!',
    clue: '바닥에서 쏘면 언덕 벽에 막혀요! 먼저 2층 언덕으로 올라간 뒤 상자를 노려 보세요.',
    start: [1, 0], goal: 5, heights: [0, 0, 1, 1, -1, 1, 0, 0],
    crates: [3], keys: [3], gems: [2],
  },
  {
    id: 2, chapter: 0, code: '1-3', title: '사거리 2칸 저격 작전', maxSlots: 4, par: 4,
    tip: '레이저는 앞쪽 2칸까지 날아가요! 착지할 칸에 상자가 있으면 먼저 비워야 해요.',
    clue: '첫 상자를 열고 열쇠 칸으로 한 걸음 다가가야 슬라임 너머 두 번째 상자가 사거리에 들어와요!',
    start: [1, 0], goal: 4, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    crates: [2, 4], keys: [2], slimes: [3],
  },
  {
    id: 3, chapter: 0, code: '1-4', title: '두 얼굴의 도약 블록', maxSlots: 4, par: 4,
    tip: '점프 블록은 위험물 앞에선 2칸을 훌쩍 넘고, 높은 절벽 앞에선 1칸 위로 올라가요!',
    clue: '오른쪽 열쇠를 챙겨 돌아온 뒤, 왼쪽 3층 성탑에 오를 때도 어떤 블록이 필요한지 떠올려 보세요.',
    start: [1, 1], goal: 0, heights: [2, 1, 1, 1, -1, 0, 0, 0],
    slimes: [2], keys: [3],
  },
  // Chapter 2: Pattern Compression under Strict Slot Budgets
  {
    id: 4, chapter: 1, code: '2-1', title: '단 1칸 슬롯의 비밀', maxSlots: 1, par: 3,
    tip: '메인 슬롯이 딱 1칸뿐이에요! 슬라임 너머 상자를 부수고 넘는 2박자 규칙을 찾아보세요.',
    clue: '뛰기 전에 착지 지점의 상자부터 레이저로 비워야 해요. 어떤 두 동작이 세 번 되풀이될까요?',
    start: [1, 0], goal: 7, heights: [0, 0, 0, 0, 0, 0, 0, 0],
    slimes: [2, 4, 6], crates: [3, 5, 7], keys: [5],
  },
  {
    id: 5, chapter: 1, code: '2-2', title: '첨탑 열쇠와 낮은 천장', maxSlots: 3, par: 5,
    tip: '붉은 천장 아치가 있는 칸으로 점프하면 머리가 부딪혀요! 올라갈 때와 내려올 때를 비교해 보세요.',
    clue: '꼭대기 열쇠까지는 3번 오르고, 돌아올 때는 출발 칸을 지나 맨 왼쪽 끝까지 몇 걸음인지 세어 보세요.',
    start: [1, 0], goal: 0, heights: [0, 0, 1, 2, 3, -1, 0, 0],
    keys: [4], ceilings: [0], gems: [2, 3],
  },
  {
    id: 6, chapter: 1, code: '2-3', title: '두 구간 공정 분리', maxSlots: 2, par: 5,
    tip: '슬롯이 2칸뿐이에요! 전반부 수정 터널과 후반부 하늘 징검다리를 각각 한 묶음으로 압축해 보세요.',
    clue: '첫 번째 루프는 상자 3개를 열며 전진하고, 두 번째 루프는 끊어진 하늘섬을 연속 도약하면 돼요!',
    start: [0, 0], goal: 7, heights: [0, 0, 0, 0, -1, 1, -1, 2],
    crates: [1, 2, 3], keys: [2], gems: [5],
  },
  {
    id: 7, chapter: 1, code: '2-4', title: '징검다리와 성탑의 통합', maxSlots: 3, par: 5,
    tip: '오른쪽 끝 열쇠를 주워 왼쪽 꼭대기 별까지 가야 해요. 슬롯 3칸 안에 돌아오는 길을 한 번에 묶을 수 있을까요?',
    clue: '왼쪽으로 돌아올 때 구덩이 건너기·슬라임 넘기·계단 오르기가 모두 같은 동작 하나로 이어진답니다!',
    start: [2, 0], goal: 0, heights: [2, 1, 0, 0, 0, -1, 0, 0],
    slimes: [3], keys: [6], gems: [4],
  },
  // Chapter 3: Subroutine Abstraction (ƒ), Toggle Switches & Bidirectional Portals
  {
    id: 8, chapter: 2, code: '3-1', title: '3박자 계단과 ƒ 마법함수', maxSlots: 1, par: 5,
    tip: '루프 한 칸엔 블록이 2개만 들어가요! 3동작 패턴은 오른쪽 [ƒ 마법함수]에 조립해 불러 보세요.',
    clue: '층마다 (상자 부수기 → 앞으로 걷기 → 윗층 오르기) 3동작을 ƒ 함수에 담고 루프로 3번 실행해 보세요!',
    start: [0, 0], goal: 6, heights: [0, 0, 1, 1, 2, 2, 3, 0],
    crates: [1, 3, 5], keys: [3],
  },
  {
    id: 9, chapter: 2, code: '3-2', title: '사라지는 호박 다리의 함정', maxSlots: 4, par: 6,
    tip: '발밑의 스위치를 다시 밟으면 민트 다리가 켜지는 대신 왼쪽 호박 다리가 사라져요! 순서를 잘 짜 보세요.',
    clue: '호박 다리가 살아 있을 때 왼쪽 3층 열쇠부터 먼저 챙기고, 내려오면서 스위치를 밟아 오른쪽 다리를 여세요!',
    start: [2, 0], goal: 4, heights: [2, 1, 0, -1, 0, 0, 0, 0],
    lockCols: [1], lockElev: 1, switchCol: 2, bridgeCols: [3], bridgeElev: 0, keys: [0], ceilings: [4],
  },
  {
    id: 10, chapter: 2, code: '3-3', title: '양방향 포털과 함수 재활용', maxSlots: 3, par: 8,
    tip: '보라·황금 포털은 양방향으로 왕복할 수 있어요! 아랫섬과 하늘섬의 공통 3동작을 ƒ 함수로 묶어 보세요.',
    clue: '두 섬 모두 (상자 파쇄 → 두 걸음 전진) 구조가 똑같아요! 열쇠를 주운 뒤 뒤돌아 포털로 걸어 돌아오세요.',
    start: [1, 0], goal: 1, heights: [0, 0, 0, 0, -1, 2, 2, 2],
    crates: [2, 6], portalA: 3, portalB: 5, keys: [7], ceilings: [1],
  },
  {
    id: 11, chapter: 2, code: '3-4', title: '시공 순환 브리지', maxSlots: 3, par: 7,
    tip: '첫 구간 끝에 스위치가, 둘째 구간 끝에 귀환 포털이 있어요! 똑같은 3박자 함수로 한 바퀴 순환할 수 있을까요?',
    clue: 'ƒ 함수가 첫 실행 끝에 스위치를 밟아 다리를 켜 주면, 두 번째 실행에서 그 다리 위 상자와 열쇠를 돌파해 워프해요!',
    start: [1, 0], goal: 0, heights: [1, 0, 0, 0, 0, -1, 0, 0],
    crates: [2, 5], slimes: [3, 6], switchCol: 4, bridgeCols: [5], bridgeElev: 0, keys: [5], portalA: 7, portalB: 1,
  },
  // Chapter 4: Smart Conditional Branching + Functions + State Logic
  {
    id: 12, chapter: 3, code: '4-1', title: '천장 아치와 조건 센서', maxSlots: 3, par: 5,
    tip: '[?⤴ 조건센서]는 위험물·절벽 앞에선 점프하고, 평지와 낮은 천장 아래에선 안전하게 걸어가요!',
    clue: '센서 루프(×3)로 열쇠와 포털까지 전진해 출발점으로 귀환한 뒤, 뒤돌아 센서 루프(×2)로 별에 닿아 보세요.',
    start: [3, 0], goal: 0, heights: [0, 0, 0, 0, 0, 1, 1, 2],
    slimes: [2, 4], ceilings: [0, 6], keys: [7], portalA: 7, portalB: 3,
  },
  {
    id: 13, chapter: 3, code: '4-2', title: '6중 복합 지형 듀얼 센서', maxSlots: 1, par: 3,
    tip: '배치된 [?⤴] 블록을 한 번 더 탭하면 상자만 골라 부수며 걷는 [?★ 상자센서]로 변신해요! 슬롯은 단 1칸!',
    clue: '홀수 걸음마다 상자 유무가 다르고, 짝수 걸음마다 천장·언덕·슬라임이 달라져요. 두 센서를 한 루프에 짝지어 보세요!',
    start: [0, 0], goal: 7, heights: [0, 0, 0, 0, 1, 1, 1, 2],
    crates: [1, 5], slimes: [6], ceilings: [2], keys: [4],
  },
  {
    id: 14, chapter: 3, code: '4-3', title: '토글 다리와 스마트 3단 함수', maxSlots: 3, par: 8,
    tip: '스위치로 슬라임 너머 착지 다리를 켜고 끝방 열쇠를 회수해 돌아와야 해요. ƒ 함수 안에 센서들을 조합해 보세요!',
    clue: 'ƒ 함수를 [상자센서 → 조건센서 → 상자센서] 3단으로 짜서 두 번 실행하면 스위치 작동과 열쇠 회수가 한 번에 끝나요!',
    start: [0, 0], goal: 3, heights: [0, 0, 1, 1, 1, 1, -1, 1],
    crates: [1, 3, 7], slimes: [5], ceilings: [3], switchCol: 4, bridgeCols: [6], bridgeElev: 1, keys: [7],
  },
  {
    id: 15, chapter: 3, code: '4-4', title: '은하 알고리즘 마스터 졸업장', maxSlots: 3, par: 7,
    tip: '스위치·천장 아치·수정벽·하늘섬 워프 포털이 모두 결합된 최종 시험이에요! 나만의 스마트 함수를 설계해 보세요.',
    clue: 'ƒ 함수 3칸에 [상자센서 1개 + 조건센서 2개]를 담아 2회 반복하면 열쇠 획득 후 출발점 포털로 귀환해요!',
    start: [1, 0], goal: 0, heights: [0, 0, 0, 1, -1, 1, 1, 2],
    crates: [2, 5], ceilings: [0, 4, 6], switchCol: 2, bridgeCols: [4], bridgeElev: 1, keys: [7], portalA: 7, portalB: 1,
  },
]);

export function countProgramBlocks(program, fnBody = []) {
  let total = 0;
  let usesFn = false;
  for (const slot of program) {
    if (slot.kind === 'loop') {
      const body = slot.body ?? [];
      total += 1 + body.length;
      if (body.includes('call_fn')) usesFn = true;
    } else {
      total += 1;
      if (slot.kind === 'call_fn') usesFn = true;
    }
  }
  if (usesFn) total += fnBody.length;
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
    this.studioPassUpsellMs = 0;
    this.pendingLockedRemix = null;

    this.stageIdx = 0;
    this.customMode = false;
    this.authorEditing = false;
    this.authorBrush = 0;
    this.authorCol = 2;
    this.authorCursorActive = false;
    this.studioCursorRow = 0;
    this.studioCursorCol = 0;
    this.studioCursorActive = false;
    this.studioZone = 'grid';
    this.studioZoneCol = 0;
    this.studioRuleIdx = 0;
    this.puzCursorActive = false;
    this.puzFocusRow = 3;
    this.puzFocusCol = 0;
    this.placeStartNext = false;
    this.program = [];
    this.fnBody = [];
    this.editingFn = false;
    this.openLoopIdx = -1;
    this.attempts = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.passNoticeMs = 0;
    this.sim = null;
    this._lastSlot = getAcademyStatus(profile).activeSlot;
    ensureSprites();
    this.resetStageState(false);
  }

  open(preferredTab = null) {
    const curSlot = getAcademyStatus(this.profile).activeSlot;
    if (curSlot !== this._lastSlot) {
      this._lastSlot = curSlot;
      this.stageIdx = 0;
      this.customMode = false;
      this.authorEditing = false;
      this.targetGame = 'starrun';
      this.program = [];
      this.fnBody = [];
    }
    if (getPassStatus(this.profile).restricted) {
      this.customMode = false;
      this.authorEditing = false;
      this.stageIdx = clamp(this.stageIdx, 0, 3);
      if (!this.isTrialReadOnlyRemix(this.targetGame)) this.targetGame = 'starrun';
    }
    if (preferredTab === 'puzzle' || preferredTab === 'studio') {
      this.tab = preferredTab;
    }
    const spec = MOD_SPECS[this.targetGame];
    if (!spec.brushes.some(b => b.id === this.brush)) {
      this.brush = spec.brushes[0].id;
    }
    this.studioNotice = '';
    this.studioNoticeMs = 0;
    this.studioPassUpsellMs = 0;
    this.pendingLockedRemix = null;
    this.passNoticeMs = 0;
    this.puzCursorActive = false;
    this.puzFocusRow = 3;
    this.puzFocusCol = 0;
    this.studioCursorActive = false;
    this.studioCursorRow = 0;
    this.studioCursorCol = 0;
    this.studioZone = 'grid';
    this.studioZoneCol = 0;
    this.studioRuleIdx = 0;
    this.resetStageState(false);
  }

  isPassUpsellActive() {
    return this.tab === 'puzzle' && getPassStatus(this.profile).restricted && (this.passNoticeMs > 0 || (this.world?.status === 'won' && (this.customMode || this.stageIdx >= 3)));
  }

  isStudioPassUpsellActive() {
    return this.tab === 'studio' && getPassStatus(this.profile).restricted && this.studioPassUpsellMs > 0;
  }

  isTrialReadOnlyRemix(gameId = this.targetGame) {
    const idx = MOD_TARGETS.indexOf(gameId);
    if (idx <= 0 || canAccessStudioContent(this.profile, 'remix-game', idx)) return false;
    const mod = readStarCode(this.profile).mods?.[gameId];
    return Boolean(mod?.enabled && mod?.imported);
  }

  triggerTrialRemixUpsell(gameId = this.targetGame) {
    const lockedId = MOD_SPECS[gameId] ? gameId : 'breaker';
    this.pendingLockedRemix = lockedId;
    this.studioPassUpsellMs = 4500;
    this.studioNotice = `★ [${MOD_SPECS[lockedId]?.name ?? '심화'}] 재설계는 아래 [🔒 패스 해금]에서 보호자 확인 후 열려요!`;
    this.studioNoticeMs = 4500;
    return { type: 'locked' };
  }

  selectRemixGame(gameId) {
    if (!MOD_SPECS[gameId]) return false;
    const idx = MOD_TARGETS.indexOf(gameId);
    if (idx < 0 || !canAccessStudioContent(this.profile, 'remix-game', idx)) return false;
    this.tab = 'studio';
    this.targetGame = gameId;
    const nextSpec = MOD_SPECS[gameId];
    this.brush = nextSpec.brushes[0].id;
    this.studioCursorRow = clamp(this.studioCursorRow, 0, nextSpec.rows - 1);
    this.studioCursorCol = clamp(this.studioCursorCol, 0, nextSpec.cols - 1);
    this.studioNotice = `★ [${nextSpec.fullName}] 재설계 스튜디오 개방 완료! 맵과 코딩 블록을 조립해 보세요!`;
    this.studioNoticeMs = 3600;
    this.studioPassUpsellMs = 0;
    this.pendingLockedRemix = null;
    return true;
  }

  buildSolvedReflection() {
    const used = Math.max(1, countProgramBlocks(this.program, this.fnBody));
    return `★ 알고리즘 완주! 명령 블록 ${used}칸(목표 ${this.stage.par}칸) 절차로 별 보석을 모두 모았어요!`;
  }

  formatGuidanceSpeech(raw = '') {
    return String(raw)
      .replace(/\[\?⤴\s*조건센서\]/g, '조건센서')
      .replace(/\[\?★\s*상자센서\]/g, '상자센서')
      .replace(/\?⤴/g, '조건센서')
      .replace(/\?★/g, '상자센서')
      .replace(/ƒ\s*마법함수/g, '마법함수')
      .replace(/ƒ\s*함수/g, '마법함수')
      .replace(/ƒ/g, '마법함수')
      .replace(/×(\d+)/g, '$1회')
      .replace(/[★▶↺]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  speakGuidance() {
    if (this.tab === 'studio') {
      const spec = MOD_SPECS[this.targetGame];
      return Boolean(this.audio?.speak(`${spec.fullName} 재설계 스튜디오. 타일을 배치하고 아래 이벤트 코딩 블록으로 나만의 게임 규칙을 조립해 보세요!`, 'friend'));
    }
    const st = this.stage;
    const text = this.clueOpen ? `생각 단서. ${st.clue ?? st.tip}` : this.world?.status === 'won' ? this.buildSolvedReflection() : `미션 목표. ${st.tip}`;
    return Boolean(this.audio?.speak(this.formatGuidanceSpeech(text), 'friend'));
  }

  puzRows() {
    const slotCols = Array.from({ length: this.maxMainSlots }, (_, i) => `puz-slot-${i}`);
    const fnCols = this.isCmdUnlocked('call_fn') ? ['puz-fn-toggle', 'puz-fn-0', 'puz-fn-1', 'puz-fn-2'] : ['puz-fn-toggle'];
    return [
      ['code-tab-puzzle', 'code-tab-studio'],
      ['puz-ch-0', 'puz-ch-1', 'puz-ch-2', 'puz-ch-3', 'puz-ch-4'],
      ['puz-st-0', 'puz-st-1', 'puz-st-2', 'puz-st-3'],
      ['puz-cmd-0', 'puz-cmd-1', 'puz-cmd-2', 'puz-cmd-3', 'puz-cmd-4', 'puz-cmd-5', 'puz-cmd-6'],
      [...slotCols, ...fnCols],
      ['puz-undo', 'puz-clear', 'puz-run'],
      ['puz-hint'],
    ];
  }

  focusedPuzzleAction() {
    const rows = this.puzRows();
    const r = clamp(this.puzFocusRow, 0, rows.length - 1);
    const row = rows[r];
    return row[clamp(this.puzFocusCol, 0, row.length - 1)] ?? row[0];
  }

  puzFocusRect(act) {
    if (act === 'code-tab-puzzle') return [34, 98, 318, 52, 18];
    if (act === 'code-tab-studio') return [368, 98, 318, 52, 18];
    if (act?.startsWith('puz-ch-')) return [30 + Number(act.slice(7)) * 134, 162, 126, 46, 15];
    if (act?.startsWith('puz-st-')) return [34 + Number(act.slice(7)) * 166, 216, 154, 48, 15];
    if (act?.startsWith('puz-cmd-')) return [28 + Number(act.slice(8)) * 96, 678, 88, 98, 18];
    if (act?.startsWith('puz-slot-')) return [40 + Number(act.slice(9)) * 106, 836, 96, 164, 18];
    if (act === 'puz-fn-toggle') return [480, 790, 212, 44, 14];
    if (act?.startsWith('puz-fn-')) return [490 + Number(act.slice(7)) * 66, 842, 60, 156, 15];
    if (act === 'puz-undo') return [34, 1030, 146, 92, 22];
    if (act === 'puz-clear') return [192, 1030, 146, 92, 22];
    if (act === 'puz-run') return [350, 1030, 336, 92, 24];
    if (act === 'puz-hint') return [544, 1147, 132, 62, 16];
    return null;
  }

  studioZoneActions() {
    const spec = MOD_SPECS[this.targetGame];
    if (this.studioZone === 'tabs') return ['code-tab-puzzle', 'code-tab-studio'];
    if (this.studioZone === 'games') return ['mod-game-0', 'mod-game-1', 'mod-game-2', 'mod-game-3', 'mod-game-4'];
    if (this.studioZone === 'presets') return ['mod-preset-a', 'mod-preset-b', 'mod-clear-grid'];
    if (this.studioZone === 'brushes') return spec.brushes.map((_, i) => `mod-brush-${i}`);
    if (this.studioZone === 'rules') return [`mod-rule-${clamp(this.studioRuleIdx, 0, 2)}`];
    if (this.studioZone === 'launch') return ['mod-reset', 'mod-play', 'mod-share'];
    return [];
  }

  studioFocusRect() {
    if (!this.studioCursorActive || this.studioZone === 'grid') return null;
    const list = this.studioZoneActions();
    const act = list[clamp(this.studioZoneCol, 0, Math.max(0, list.length - 1))];
    if (act === 'code-tab-puzzle') return [34, 98, 318, 52, 18];
    if (act === 'code-tab-studio') return [368, 98, 318, 52, 18];
    if (act?.startsWith('mod-game-')) return [30 + Number(act.slice(9)) * 134, 162, 126, 56, 16];
    if (act === 'mod-preset-a') return [362, 240, 106, 34, 12];
    if (act === 'mod-preset-b') return [474, 240, 106, 34, 12];
    if (act === 'mod-clear-grid') return [586, 240, 90, 34, 12];
    if (act?.startsWith('mod-brush-')) return [44 + Number(act.slice(10)) * 106, 544, 98, 72, 16];
    if (act?.startsWith('mod-rule-')) return [44, 686 + Number(act.slice(9)) * 112, 632, 98, 20];
    if (act === 'mod-reset') return [34, 1110, 196, 110, 26];
    if (act === 'mod-play') return [246, 1110, 440, 110, 28];
    if (act === 'mod-share') return [538, 1052, 142, 40, 14];
    return null;
  }

  buildCustomStage() {
    const cp = readStarCode(this.profile).customPuzzle;
    const sH = Math.max(0, cp.heights[cp.startCol] ?? 0);
    return {
      id: 'custom',
      chapter: 3, // Unlocks all 7 blocks for authoring & clear-check!
      code: '출제',
      title: cp.imported ? '가족·친구 코딩 도전장 ★' : cp.verified ? '우주 출제 인증 퍼즐 ✓' : '우주의 새 문제 (미인증)',
      maxSlots: cp.maxSlots,
      par: cp.verified ? cp.verifiedPar : 8,
      tip: this.authorEditing
        ? '위 맵의 칸을 터치해 지형·상자·열쇠·천장을 배치한 뒤 [▶ 출제 인증 도전!]으로 풀 수 있는지 증명해 보세요!'
        : cp.imported
          ? `★ 가족·친구가 보낸 UJP1 코딩 도전장이에요! (목표 ${cp.verifiedPar}블록) 명령 블록을 조립해 풀어 보세요!`
          : cp.verified
            ? `★ 우주 출제 인증 완료! (최단 ${cp.verifiedPar}블록) · [↺ 비우기]를 눌러 가족에게 문제를 내 보세요!`
            : '내가 만든 문제를 실제로 풀 수 있는지 블록을 조립해 [▶ 출발!]로 출제 인증(Clear Check)을 통과하세요!',
      clue: '내가 배치한 열쇠 위치와 슬롯 제한 칸수 안에 풀리도록 맵이나 블록을 자유롭게 다듬어 보세요!',
      start: [cp.startCol, sH],
      goal: cp.goalCol,
      heights: [...cp.heights],
      crates: [...cp.crates],
      slimes: [...cp.slimes],
      keys: [...cp.keys],
      ceilings: [...cp.ceilings],
    };
  }

  get stage() {
    if (this.customMode) return this.buildCustomStage();
    return PUZZLE_STAGES[this.stageIdx] ?? PUZZLE_STAGES[0];
  }

  get maxMainSlots() {
    return clamp(this.stage.maxSlots ?? 4, 1, 4);
  }

  isCmdUnlocked(cmdId) {
    const item = COMMAND_PALETTE.find(c => c.id === cmdId);
    if (!item) return cmdId === 'sense_blast' ? this.stage.chapter >= 3 : false;
    return this.stage.chapter >= (item.minChapter ?? 0);
  }

  isGoalReached() {
    return this.world.x === this.stage.goal && this.world.keys.size === 0;
  }

  selectStage(idx) {
    this.customMode = false;
    this.authorEditing = false;
    this.stageIdx = clamp(idx, 0, PUZZLE_STAGES.length - 1);
    this.program = [];
    this.fnBody = [];
    this.editingFn = false;
    this.openLoopIdx = -1;
    this.attempts = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.passNoticeMs = 0;
    this.resetStageState(false);
  }

  openCustomMode(startEditing = null) {
    this.customMode = true;
    const cp = readStarCode(this.profile).customPuzzle;
    this.authorEditing = startEditing !== null ? startEditing : !cp.verified;
    this.program = [];
    this.fnBody = [];
    this.editingFn = false;
    this.openLoopIdx = -1;
    this.attempts = 0;
    this.clueOpen = false;
    this.clueLockedMs = 0;
    this.passNoticeMs = 0;
    this.resetStageState(false);
  }

  openChallengePlay() {
    const cp = readStarCode(this.profile).customPuzzle;
    if (!cp?.verified) return false;
    this.tab = 'puzzle';
    this.openCustomMode(false);
    return true;
  }

  editCustomStageAt(col) {
    if (!this.customMode || !this.authorEditing || col < 0 || col > 7) return false;
    this.authorCol = col;
    const sc = readStarCode(this.profile);
    const cp = sc.customPuzzle;
    const b = this.authorBrush;
    const toggleIn = (arr, c) => {
      const i = arr.indexOf(c);
      if (i >= 0) arr.splice(i, 1);
      else arr.push(c);
    };

    if (b === 0) {
      const cur = cp.heights[col] ?? 0;
      let next = cur === 0 ? 1 : cur === 1 ? 2 : cur === 2 ? 3 : cur === 3 ? -1 : 0;
      if (next === -1 && (col === cp.startCol || col === cp.goalCol)) next = 0;
      cp.heights[col] = next;
      if (next === -1) {
        cp.slimes = cp.slimes.filter(c => c !== col);
        cp.crates = cp.crates.filter(c => c !== col);
      }
    } else if (b === 1) {
      if (col === cp.startCol || col === cp.goalCol || cp.heights[col] < 0) return false;
      cp.crates = cp.crates.filter(c => c !== col);
      toggleIn(cp.slimes, col);
    } else if (b === 2) {
      if (col === cp.startCol || cp.heights[col] < 0) return false;
      cp.slimes = cp.slimes.filter(c => c !== col);
      toggleIn(cp.crates, col);
    } else if (b === 3) {
      if (col === cp.startCol || cp.heights[col] < 0) return false;
      toggleIn(cp.keys, col);
    } else if (b === 4) {
      if (cp.heights[col] < 0) return false;
      toggleIn(cp.ceilings, col);
    } else if (b === 5) {
      if (cp.heights[col] < 0) cp.heights[col] = 0;
      if (this.placeStartNext && col !== cp.goalCol) {
        cp.startCol = col;
        cp.slimes = cp.slimes.filter(c => c !== col);
        cp.crates = cp.crates.filter(c => c !== col);
        cp.keys = cp.keys.filter(c => c !== col);
      } else if (!this.placeStartNext && col !== cp.startCol) {
        cp.goalCol = col;
        cp.slimes = cp.slimes.filter(c => c !== col);
      }
      this.placeStartNext = !this.placeStartNext;
    }

    // Clear-Check Rule: any edit invalidates proof of solvability until beaten again!
    cp.verified = false;
    cp.imported = false;
    writeStarCode(this.profile, sc);
    this.resetStageState(true);
    return true;
  }

  paintCustomStageCol(point) {
    if (!this.customMode || !this.authorEditing || !point) return false;
    if (point.x < 40 || point.x > 680 || point.y < 328 || point.y > 652) return false;
    const col = clamp(Math.floor((point.x - 56) / 76), 0, 7);
    return this.editCustomStageAt(col);
  }

  resetStageState(keepProgram = true) {
    if (!keepProgram) {
      this.program = [];
      this.fnBody = [];
      this.editingFn = false;
      this.openLoopIdx = -1;
    }
    const st = this.stage;
    const heights = [...st.heights];
    for (const lc of (st.lockCols ?? [])) heights[lc] = st.lockElev ?? 0;
    for (const bc of (st.bridgeCols ?? [])) heights[bc] = -1;
    this.world = {
      x: st.start[0],
      y: st.start[1],
      fromX: st.start[0],
      fromY: st.start[1],
      hopArc: 0,
      dir: 1,
      heights,
      crates: new Set(st.crates ?? []),
      slimes: new Set(st.slimes ?? []),
      gems: new Set(st.gems ?? []),
      keys: new Set(st.keys ?? []),
      bridgeLit: false,
      laserMs: 0,
      laserFromX: 0,
      laserToX: 0,
      laserY: 0,
      warpMs: 0,
      dizzyMs: 0,
      dizzyReason: '',
      status: 'idle', // 'idle' | 'running' | 'won' | 'stuck'
      earnedStars: 0,
      earnedCoins: 0,
      activeSlot: -1,
      activeSub: -1,
      activeFnIdx: -1,
      activeIter: 0,
      activeMaxIter: 0,
    };
    this.sim = null;
  }

  // Flatten program + ƒ subroutine calls into executable step descriptors with live debugger pointers!
  compileProgram() {
    const steps = [];
    const pushCmd = (cmd, sIdx, bIdx, iter, maxIter) => {
      if (cmd === 'call_fn') {
        this.fnBody.forEach((fCmd, fIdx) => {
          steps.push({ cmd: fCmd, slotIdx: sIdx, subIdx: bIdx, fnIdx: fIdx, iter, maxIter });
        });
      } else {
        steps.push({ cmd, slotIdx: sIdx, subIdx: bIdx, fnIdx: -1, iter, maxIter });
      }
    };
    this.program.slice(0, this.maxMainSlots).forEach((slot, sIdx) => {
      if (slot.kind === 'loop') {
        const body = slot.body?.length ? slot.body : [];
        for (let iter = 1; iter <= slot.times; iter++) {
          body.forEach((cmd, bIdx) => pushCmd(cmd, sIdx, bIdx, iter, slot.times));
        }
      } else {
        pushCmd(slot.kind, sIdx, -1, 1, 1);
      }
    });
    return steps;
  }

  failRun(reason, sound = 'bump', countAttempt = true) {
    const w = this.world;
    w.status = 'stuck';
    w.dizzyMs = 1500;
    w.dizzyReason = reason;
    this.sim = null;
    if (countAttempt) {
      this.attempts += 1;
      if (this.attempts >= 2) this.clueOpen = true;
      recordCogStat(this.profile, 'plan', false);
    }
    this.audio?.play({ type: sound });
  }

  startRun() {
    this.authorEditing = false;
    this.openLoopIdx = -1;
    this.editingFn = false;
    this.resetStageState(true);
    const steps = this.compileProgram();
    if (steps.length === 0) {
      this.failRun('블록이나 ƒ 함수 안을 먼저 채워 볼까요?', 'bump', false);
      return { type: 'locked' };
    }
    recordDailyEvent(this.profile, 'actions', 1);
    this.world.status = 'running';
    this.sim = {
      steps,
      cursor: 0,
      stepMs: 0,
      stepDuration: 340,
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
    if (w.keys.has(w.x)) {
      w.keys.delete(w.x);
      this.audio?.play({ type: 'power-up' });
    }
    if (st.switchCol === w.x) {
      w.bridgeLit = !w.bridgeLit;
      for (const bc of (st.bridgeCols ?? [])) {
        w.heights[bc] = w.bridgeLit ? (st.bridgeElev ?? 0) : -1;
      }
      for (const lc of (st.lockCols ?? [])) {
        w.heights[lc] = w.bridgeLit ? -1 : (st.lockElev ?? 0);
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
    } else if (st.portalB === w.x && Number.isInteger(st.portalA)) {
      w.x = st.portalA;
      w.y = w.heights[st.portalA];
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

    if (this.isGoalReached()) {
      this.completePuzzle();
      return;
    }
    if (sim.cursor >= sim.steps.length) {
      const msg = w.x === st.goal && w.keys.size > 0
        ? '별이 봉인돼 있어요! 황금 열쇠를 먼저 챙겨야 열려요!'
        : '아직 목표에 닿지 못했어요! 블록 동선을 다시 살펴볼까요?';
      this.failRun(msg, 'bump');
      return;
    }

    const step = sim.steps[sim.cursor++];
    sim.stepMs = 0;
    w.activeSlot = step.slotIdx;
    w.activeSub = step.subIdx;
    w.activeFnIdx = step.fnIdx;
    w.activeIter = step.iter;
    w.activeMaxIter = step.maxIter;
    w.fromX = w.x;
    w.fromY = w.y;
    w.hopArc = 0;

    let cmd = step.cmd;
    const nx = w.x + w.dir;
    const ceilings = st.ceilings ?? [];

    // Resolve Smart Conditional Sensors!
    if (cmd === 'sense_jump') {
      const hazardAhead = nx >= 0 && nx <= 7 && (w.heights[nx] === -1 || w.slimes.has(nx) || w.heights[nx] === w.y + 1);
      cmd = hazardAhead ? 'jump' : 'walk';
    } else if (cmd === 'sense_blast') {
      if (nx >= 0 && nx <= 7 && w.crates.has(nx) && w.heights[nx] === w.y) {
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
        if (tx < 0 || tx > 7) break;
        if (w.heights[tx] > w.y) {
          hitX = tx; // Beam blocked by higher cliff wall!
          break;
        }
        if (w.crates.has(tx) && w.heights[tx] === w.y) {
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
        this.failRun(w.crates.has(nx) ? '상자에 막혔어요! 레이저로 먼저 길을 열어 볼까요?' : '높은 절벽에 막혔어요! 점프로 올라가 볼까요?', 'bump');
        return;
      }
      if (w.heights[nx] === -1 || w.slimes.has(nx)) {
        w.x = nx;
        this.failRun(w.slimes.has(nx) ? '슬라임에 부딪혔어요! 점프로 뛰어넘어 볼까요?' : '다리가 꺼져 있어요! 스위치나 점프를 확인해 보세요!', 'stumble');
        return;
      }
      w.x = nx;
      w.y = w.heights[nx];
      this.audio?.play({ type: 'land' });
      this.applyArrivalTriggers();
      if (this.isGoalReached()) this.completePuzzle();
      return;
    }

    if (cmd === 'jump') {
      if (nx < 0 || nx > 7) {
        this.failRun('맵 바깥으로는 뛸 수 없어요! 방향을 확인해 볼까요?', 'bump');
        return;
      }
      // Case 1: Climb +1 elevated ledge directly at nx
      if (!w.crates.has(nx) && !w.slimes.has(nx) && w.heights[nx] === w.y + 1) {
        if (ceilings.includes(nx)) {
          w.x = nx;
          w.hopArc = 36;
          this.failRun('천장 아치에 머리가 쿵! 아치 아래로는 걸어서 들어가야 해요!', 'bump');
          return;
        }
        w.x = nx;
        w.y = w.heights[nx];
        w.hopArc = 58;
        this.audio?.play({ type: 'jump', noteIndex: 4 });
        this.applyArrivalTriggers();
        if (this.isGoalReached()) this.completePuzzle();
        return;
      }
      // Case 2: Leap across a pit or slime at nx onto nx2 = x + dir * 2
      if ((w.heights[nx] === -1 || w.slimes.has(nx)) && !w.crates.has(nx)) {
        const nx2 = w.x + w.dir * 2;
        if (nx2 >= 0 && nx2 <= 7 && !w.crates.has(nx2) && !w.slimes.has(nx2) && w.heights[nx2] >= 0 && w.heights[nx2] <= w.y + 1) {
          if (ceilings.includes(nx2)) {
            w.x = nx2;
            w.hopArc = 42;
            this.failRun('착지 지점 천장 아치에 쿵! 걸어서 지나갈 방법을 찾아보세요!', 'bump');
            return;
          }
          w.x = nx2;
          w.y = w.heights[nx2];
          w.hopArc = 76;
          this.audio?.play({ type: 'jump', noteIndex: 6, bonus: true });
          this.applyArrivalTriggers();
          if (this.isGoalReached()) this.completePuzzle();
          return;
        }
        this.failRun(nx2 >= 0 && nx2 <= 7 && w.crates.has(nx2) ? '착지할 칸에 상자가 있어요! 뛰기 전에 먼저 부숴 볼까요?' : '건너편 발판이 없어요! 다리 스위치나 거리를 확인해 보세요!', 'stumble');
        return;
      }
      // Case 3: Normal 1-tile hop on flat/lower ground
      if (!w.crates.has(nx) && !w.slimes.has(nx) && w.heights[nx] >= 0 && w.heights[nx] <= w.y) {
        if (ceilings.includes(nx)) {
          w.x = nx;
          w.hopArc = 38;
          this.failRun('낮은 천장 아치에 쿵! 평지 아치에서는 점프 대신 걸어가야 해요!', 'bump');
          return;
        }
        w.x = nx;
        w.y = w.heights[nx];
        w.hopArc = 52;
        this.audio?.play({ type: 'jump', noteIndex: 3 });
        this.applyArrivalTriggers();
        if (this.isGoalReached()) this.completePuzzle();
        return;
      }
      this.failRun('앞이 막혀 뛰지 못했어요! 상자나 절벽 높이를 살펴보세요!', 'bump');
    }
  }

  completePuzzle() {
    const st = this.stage;
    const w = this.world;
    const used = countProgramBlocks(this.program, this.fnBody);
    const sc = readStarCode(this.profile);

    if (this.customMode) {
      const firstVerify = !sc.customPuzzle.verified;
      const bestPar = firstVerify ? used : Math.min(sc.customPuzzle.verifiedPar, used);
      sc.customPuzzle.verified = true;
      sc.customPuzzle.verifiedPar = clamp(bestPar, 1, 15);
      writeStarCode(this.profile, sc);

      const stars = used <= sc.customPuzzle.verifiedPar ? 3 : used <= sc.customPuzzle.verifiedPar + 2 ? 2 : 1;
      w.status = 'won';
      w.earnedStars = stars;
      this.clueOpen = false;
      this.sim = null;

      const totalInfo = getPuzzleStarsTotal(this.profile);
      writeFunRecord(this.profile, 'starcode', {
        bestStars: totalInfo.stars,
        clearedStages: totalInfo.cleared,
        modsCreated: countActiveMods(this.profile) + (sc.customPuzzle.imported ? 0 : 1),
      });
      recordCogStat(this.profile, 'plan', true);
      recordDailyEvent(this.profile, 'clears', 1);

      const petBonus = getActivePet(this.profile) === 'goldbot' ? 5 : 0;
      const coins = (firstVerify ? 15 : 3) + petBonus;
      w.earnedCoins = coins;
      this.profile?.credit(coins);
      this.audio?.play({ type: 'mission-win' });
      return;
    }

    const stars = used <= st.par ? 3 : used <= st.par + 2 ? 2 : 1;
    w.status = 'won';
    w.earnedStars = stars;
    this.clueOpen = false;
    this.sim = null;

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
    recordCogStat(this.profile, 'plan', true);
    recordDailyEvent(this.profile, 'clears', 1);

    const petBonus = getActivePet(this.profile) === 'goldbot' ? 5 : 0;
    const deltaStars = Math.max(0, stars - prevStars);
    const coins = (deltaStars > 0 ? (stars === 3 ? 12 : stars === 2 ? 8 : 5) : 2) + petBonus;
    w.earnedCoins = coins;
    this.profile?.credit(coins);
    this.audio?.play({ type: 'mission-win' });
  }

  addCommand(cmdId) {
    if (this.world.status === 'running') return { type: 'locked' };
    if (!this.isCmdUnlocked(cmdId)) {
      const item = COMMAND_PALETTE.find(c => c.id === cmdId);
      const reqCh = (item?.minChapter ?? 0) + 1;
      this.world.dizzyMs = 1300;
      this.world.dizzyReason = `[${item?.label ?? '고급'}] 블록은 ${reqCh}장부터 해금돼요! 지금 가진 블록으로 풀어 보세요!`;
      return { type: 'locked' };
    }
    if (this.world.status !== 'idle') this.resetStageState(true);

    // When editing ƒ subroutine, append primitive/sensor commands directly into fnBody (up to 3)!
    if (this.editingFn && cmdId !== 'loop' && cmdId !== 'call_fn') {
      if (this.fnBody.length >= 3) {
        this.editingFn = false;
      } else {
        this.fnBody.push(cmdId);
        if (this.fnBody.length >= 3) this.editingFn = false;
        return { type: 'pickup' };
      }
    }

    if (cmdId === 'loop') {
      this.editingFn = false;
      if (this.openLoopIdx >= 0 && this.program[this.openLoopIdx]?.kind === 'loop') {
        this.openLoopIdx = -1;
        return { type: 'select' };
      }
      if (this.program.length >= this.maxMainSlots) return { type: 'locked' };
      this.program.push({ kind: 'loop', times: 3, body: [] });
      this.openLoopIdx = this.program.length - 1;
      return { type: 'select' };
    }

    this.editingFn = false;
    if (this.openLoopIdx >= 0 && this.program[this.openLoopIdx]?.kind === 'loop') {
      const lp = this.program[this.openLoopIdx];
      if (lp.body.length < 2) {
        lp.body.push(cmdId);
        if (lp.body.length >= 2) this.openLoopIdx = -1;
        if (cmdId === 'call_fn' && this.fnBody.length === 0) {
          this.openLoopIdx = -1;
          this.editingFn = true;
        }
        return { type: 'pickup' };
      }
      this.openLoopIdx = -1;
    }

    if (this.program.length >= this.maxMainSlots) return { type: 'locked' };
    this.program.push({ kind: cmdId });
    if (cmdId === 'call_fn' && this.fnBody.length === 0) {
      this.editingFn = true;
    }
    return { type: 'pickup' };
  }

  tapFnSlot(idx) {
    if (this.world.status === 'running') return null;
    if (this.world.status !== 'idle') this.resetStageState(true);
    const cmd = this.fnBody[idx];
    if (!cmd) {
      this.editingFn = true;
      this.openLoopIdx = -1;
      return { type: 'select' };
    }
    if (cmd === 'sense_jump') {
      this.fnBody[idx] = 'sense_blast';
      return { type: 'select' };
    }
    if (cmd === 'sense_blast') {
      this.fnBody[idx] = 'sense_jump';
      return { type: 'select' };
    }
    this.fnBody.splice(idx, 1);
    this.editingFn = true;
    return { type: 'turn' };
  }

  tapSlot(idx, point = null) {
    if (this.world.status === 'running') return null;
    if (this.world.status !== 'idle') this.resetStageState(true);
    if (idx >= this.maxMainSlots) return { type: 'locked' };
    this.editingFn = false;
    const slot = this.program[idx];
    if (!slot) {
      this.openLoopIdx = -1;
      return { type: 'select' };
    }

    if (slot.kind === 'loop') {
      if (point && point.y >= 886) {
        const subIdx = point.y >= 939 ? 1 : 0;
        const child = slot.body[subIdx];
        if (!child) {
          this.openLoopIdx = idx;
          return { type: 'select' };
        }
        if (child === 'sense_jump') {
          slot.body[subIdx] = 'sense_blast';
          return { type: 'select' };
        }
        if (child === 'sense_blast') {
          slot.body[subIdx] = 'sense_jump';
          return { type: 'select' };
        }
        slot.body.splice(subIdx, 1);
        this.openLoopIdx = idx;
        return { type: 'turn' };
      }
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

  paintStudioAt(row, col, isDrag = false, forceBrush = null) {
    if (this.tab !== 'studio') return false;
    const spec = MOD_SPECS[this.targetGame];
    if (this.isTrialReadOnlyRemix()) return false;
    if (row < 0 || row >= spec.rows || col < 0 || col >= spec.cols) return false;
    this.studioCursorRow = row;
    this.studioCursorCol = col;
    const idx = row * spec.cols + col;
    const useBrush = forceBrush !== null ? forceBrush : this.brush;

    const sc = readStarCode(this.profile);
    const mod = sc.mods[this.targetGame];
    const nextVal = (!isDrag && mod.grid[idx] === useBrush && useBrush !== 0) ? 0 : useBrush;
    if (mod.grid[idx] === nextVal) return false;
    mod.grid[idx] = nextVal;
    mod.imported = false;
    writeStarCode(this.profile, sc);
    return true;
  }

  paintStudioCell(point, isDrag = false) {
    if (!point || this.tab !== 'studio') return false;
    const spec = MOD_SPECS[this.targetGame];
    const gx = 46, gy = 284, gw = 628, gh = 248;
    if (point.x < gx || point.x >= gx + gw || point.y < gy || point.y >= gy + gh) return false;
    const col = clamp(Math.floor(((point.x - gx) / gw) * spec.cols), 0, spec.cols - 1);
    const row = clamp(Math.floor(((point.y - gy) / gh) * spec.rows), 0, spec.rows - 1);
    return this.paintStudioAt(row, col, isDrag);
  }

  act(rawAction, point = null, inputId = '') {
    let action = rawAction;
    const isKey = typeof inputId === 'string' && inputId.startsWith('key:');
    if (action === 'digit-0') {
      this.speakGuidance();
      return { type: 'select' };
    }
    if (this.tab === 'puzzle') {
      if (this.customMode && this.authorEditing) {
        if (action === 'left') {
          this.authorCursorActive = true;
          this.authorCol = clamp(this.authorCol - 1, 0, 7);
          return { type: 'select' };
        }
        if (action === 'right') {
          this.authorCursorActive = true;
          this.authorCol = clamp(this.authorCol + 1, 0, 7);
          return { type: 'select' };
        }
        if (action === 'down') {
          this.authorCursorActive = true;
          this.authorBrush = (this.authorBrush + 1) % AUTHOR_BRUSHES.length;
          return { type: 'select' };
        }
        if (action === 'up') {
          this.authorCursorActive = true;
          if (inputId === 'key:Space' || inputId === 'key:Enter') {
            return this.editCustomStageAt(this.authorCol) ? { type: 'pickup' } : { type: 'locked' };
          }
          this.authorBrush = (this.authorBrush - 1 + AUTHOR_BRUSHES.length) % AUTHOR_BRUSHES.length;
          return { type: 'select' };
        }
        if (action === 'turn') action = 'puz-st-0';
      } else {
        if (action === 'up' && (inputId === 'key:Space' || inputId === 'key:Enter')) {
          if (this.world.status === 'won' || this.world.status === 'running' || !this.puzCursorActive) {
            action = 'puz-run';
          } else {
            action = this.focusedPuzzleAction();
          }
        } else if (action === 'erase') action = 'puz-undo';
        else if (action === 'turn') action = 'puz-clear';
        else if (/^digit-[1-7]$/.test(action ?? '')) action = `puz-cmd-${Number(action.slice(6)) - 1}`;
        else if (isKey && ['left', 'right', 'up', 'down'].includes(action ?? '')) {
          this.puzCursorActive = true;
          const rows = this.puzRows();
          if (action === 'up' || action === 'down') {
            this.puzFocusRow = action === 'up' ? (this.puzFocusRow + rows.length - 1) % rows.length : (this.puzFocusRow + 1) % rows.length;
            if (this.puzFocusRow === 0) this.puzFocusCol = 0;
            else if (this.puzFocusRow === 1) this.puzFocusCol = this.customMode ? 4 : this.stage.chapter;
            else if (this.puzFocusRow === 2) this.puzFocusCol = this.customMode ? 0 : (this.stageIdx % 4);
            else if (this.puzFocusRow === 5) this.puzFocusCol = 2;
            else this.puzFocusCol = clamp(this.puzFocusCol, 0, rows[this.puzFocusRow].length - 1);
            return { type: 'select' };
          }
          const row = rows[this.puzFocusRow];
          this.puzFocusCol = action === 'right' ? (this.puzFocusCol + 1) % row.length : (this.puzFocusCol + row.length - 1) % row.length;
          if (this.puzFocusRow === 0 && row[this.puzFocusCol] === 'code-tab-studio') {
            this.tab = 'studio';
            this.sim = null;
            this.studioCursorActive = true;
            this.studioZone = 'tabs';
            this.studioZoneCol = 1;
          }
          return { type: 'select' };
        }
      }
    } else if (this.tab === 'studio') {
      const spec = MOD_SPECS[this.targetGame];
      const isActKey = inputId === 'key:Space' || inputId === 'key:Enter';
      if (isKey && ['left', 'right', 'up', 'down'].includes(action ?? '') && !isActKey) {
        this.studioCursorActive = true;
        if (this.studioZone === 'grid') {
          if (action === 'left') { this.studioCursorCol = clamp(this.studioCursorCol - 1, 0, spec.cols - 1); return { type: 'select' }; }
          if (action === 'right') { this.studioCursorCol = clamp(this.studioCursorCol + 1, 0, spec.cols - 1); return { type: 'select' }; }
          if (action === 'down') {
            if (this.studioCursorRow < spec.rows - 1) this.studioCursorRow += 1;
            else { this.studioZone = 'brushes'; this.studioZoneCol = Math.max(0, spec.brushes.findIndex(b => b.id === this.brush)); }
            return { type: 'select' };
          }
          if (action === 'up') {
            if (this.studioCursorRow > 0) this.studioCursorRow -= 1;
            else { this.studioZone = 'presets'; this.studioZoneCol = 0; }
            return { type: 'select' };
          }
        } else if (action === 'left' || action === 'right') {
          const list = this.studioZoneActions();
          if (list.length > 1) {
            this.studioZoneCol = action === 'right' ? (this.studioZoneCol + 1) % list.length : (this.studioZoneCol + list.length - 1) % list.length;
            if (this.studioZone === 'tabs' && list[this.studioZoneCol] === 'code-tab-puzzle') {
              this.tab = 'puzzle';
              this.puzCursorActive = true;
              this.puzFocusRow = 0;
              this.puzFocusCol = 0;
            }
          }
          return { type: 'select' };
        } else if (action === 'down') {
          if (this.studioZone === 'tabs') { this.studioZone = 'games'; this.studioZoneCol = Math.max(0, MOD_TARGETS.indexOf(this.targetGame)); }
          else if (this.studioZone === 'games') { this.studioZone = 'presets'; this.studioZoneCol = 0; }
          else if (this.studioZone === 'presets') { this.studioZone = 'grid'; this.studioCursorRow = 0; }
          else if (this.studioZone === 'brushes') { this.studioZone = 'rules'; this.studioRuleIdx = 0; this.studioZoneCol = 0; }
          else if (this.studioZone === 'rules') {
            if (this.studioRuleIdx < 2) this.studioRuleIdx += 1;
            else { this.studioZone = 'launch'; this.studioZoneCol = 1; }
          } else if (this.studioZone === 'launch') { this.studioZone = 'tabs'; this.studioZoneCol = 1; }
          return { type: 'select' };
        } else if (action === 'up') {
          if (this.studioZone === 'launch') { this.studioZone = 'rules'; this.studioRuleIdx = 2; this.studioZoneCol = 0; }
          else if (this.studioZone === 'rules') {
            if (this.studioRuleIdx > 0) this.studioRuleIdx -= 1;
            else { this.studioZone = 'brushes'; this.studioZoneCol = Math.max(0, spec.brushes.findIndex(b => b.id === this.brush)); }
          } else if (this.studioZone === 'brushes') { this.studioZone = 'grid'; this.studioCursorRow = spec.rows - 1; }
          else if (this.studioZone === 'presets') { this.studioZone = 'games'; this.studioZoneCol = Math.max(0, MOD_TARGETS.indexOf(this.targetGame)); }
          else if (this.studioZone === 'games') { this.studioZone = 'tabs'; this.studioZoneCol = 1; }
          else if (this.studioZone === 'tabs') { this.studioZone = 'launch'; this.studioZoneCol = 1; }
          return { type: 'select' };
        }
      }
      if (action === 'up' && isActKey) {
        if (!this.studioCursorActive) {
          action = 'mod-play';
        } else if (this.studioZone === 'grid') {
          if (this.isTrialReadOnlyRemix()) return this.triggerTrialRemixUpsell();
          return this.paintStudioAt(this.studioCursorRow, this.studioCursorCol, false) ? { type: 'pickup' } : { type: 'select' };
        } else {
          const list = this.studioZoneActions();
          action = list[clamp(this.studioZoneCol, 0, Math.max(0, list.length - 1))] ?? 'mod-play';
        }
      } else if (action === 'turn') {
        action = 'mod-play';
      } else if (action === 'erase') {
        if (this.isTrialReadOnlyRemix()) return this.triggerTrialRemixUpsell();
        this.studioCursorActive = true;
        this.studioZone = 'grid';
        return this.paintStudioAt(this.studioCursorRow, this.studioCursorCol, false, 0) ? { type: 'turn' } : { type: 'select' };
      } else if (/^digit-[1-6]$/.test(action ?? '')) {
        action = `mod-brush-${Number(action.slice(6)) - 1}`;
      }
    }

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
        const readOnlyImp = Boolean(nextId && this.isTrialReadOnlyRemix(nextId));
        if (!canAccessStudioContent(this.profile, 'remix-game', idx) && !readOnlyImp) {
          return this.triggerTrialRemixUpsell(nextId ?? 'breaker');
        }
        if (nextId) {
          this.targetGame = nextId;
          const nextSpec = MOD_SPECS[nextId];
          this.brush = nextSpec.brushes[0].id;
          this.studioCursorRow = clamp(this.studioCursorRow, 0, nextSpec.rows - 1);
          this.studioCursorCol = clamp(this.studioCursorCol, 0, nextSpec.cols - 1);
          this.studioPassUpsellMs = 0;
          this.pendingLockedRemix = null;
          this.studioNotice = readOnlyImp
            ? `★ 친구 UJP1 [${nextSpec.name}] 도전 중! [↺ 원래대로]를 누르면 공식 규칙으로 돌아가요!`
            : '';
          this.studioNoticeMs = readOnlyImp ? 3600 : 0;
          return { type: 'select' };
        }
      }
      if (action?.startsWith('mod-brush-')) {
        if (this.isTrialReadOnlyRemix()) return this.triggerTrialRemixUpsell();
        const idx = Number(action.slice(10));
        const b = MOD_SPECS[this.targetGame].brushes[idx];
        if (b) {
          this.brush = b.id;
          return { type: 'select' };
        }
      }
      if (action === 'mod-canvas') {
        if (this.isTrialReadOnlyRemix()) return this.triggerTrialRemixUpsell();
        if (this.paintStudioCell(point, false)) return { type: 'pickup' };
        return null;
      }
      if (action === 'mod-preset-a' || action === 'mod-preset-b' || action === 'mod-clear-grid') {
        if (this.isTrialReadOnlyRemix()) return this.triggerTrialRemixUpsell();
        const spec = MOD_SPECS[this.targetGame];
        const sc = readStarCode(this.profile);
        sc.mods[this.targetGame].grid =
          action === 'mod-preset-a' ? [...spec.presetA] :
          action === 'mod-preset-b' ? [...spec.presetB] :
          new Array(spec.cols * spec.rows).fill(0);
        sc.mods[this.targetGame].imported = false;
        writeStarCode(this.profile, sc);
        this.studioNotice = action === 'mod-clear-grid' ? '맵을 깨끗이 비웠어요! 원하는 타일을 찍어 보세요!' : '프리셋 맵을 불러왔어요! 내 취향대로 수정해 보세요!';
        this.studioNoticeMs = 2400;
        return { type: 'select' };
      }
      if (action?.startsWith('mod-rule-')) {
        if (this.isTrialReadOnlyRemix()) return this.triggerTrialRemixUpsell();
        const rIdx = Number(action.slice(9));
        if (rIdx >= 0 && rIdx <= 2) {
          const sc = readStarCode(this.profile);
          const cur = sc.mods[this.targetGame].rules[rIdx] ?? 0;
          sc.mods[this.targetGame].rules[rIdx] = (cur + 1) % 3;
          sc.mods[this.targetGame].imported = false;
          writeStarCode(this.profile, sc);
          return { type: 'power-up' };
        }
      }
      if (action === 'mod-reset') {
        if (this.isStudioPassUpsellActive()) {
          return { type: 'open-parents', remixGame: this.pendingLockedRemix ?? 'breaker' };
        }
        const resetId = this.targetGame;
        const spec = MOD_SPECS[resetId];
        const sc = readStarCode(this.profile);
        sc.mods[resetId] = {
          enabled: false,
          imported: false,
          grid: [...spec.presetA],
          rules: [0, 0, 0],
        };
        writeStarCode(this.profile, sc);
        const rIdx = MOD_TARGETS.indexOf(resetId);
        if (!canAccessStudioContent(this.profile, 'remix-game', rIdx)) {
          this.targetGame = 'starrun';
          this.brush = MOD_SPECS.starrun.brushes[0].id;
        }
        this.studioNotice = `✓ [${spec.fullName}] 원래 공식 규칙으로 복원되었어요!`;
        this.studioNoticeMs = 2800;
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
      if (action === 'mod-share') {
        return { type: 'select', challengeModal: hasShareableChallenge(this.profile) ? 'challenge' : 'challenge-import' };
      }
      return null;
    }

    // Puzzle Tab Actions
    if (action?.startsWith('puz-ch-')) {
      const ch = Number(action.slice(7));
      if (!canAccessStudioContent(this.profile, 'coding-chapter', ch)) {
        this.passNoticeMs = 4200;
        return { type: 'locked' };
      }
      if (ch === 4) {
        this.openCustomMode();
        return { type: 'select' };
      }
      if (ch >= 0 && ch <= 3) {
        this.selectStage(ch * 4);
        return { type: 'select' };
      }
    }
    if (action?.startsWith('puz-st-')) {
      const offset = Number(action.slice(7));
      if (this.customMode) {
        if (offset >= 0 && offset < 3 && getPassStatus(this.profile).restricted) {
          this.passNoticeMs = 4200;
          return { type: 'locked' };
        }
        if (offset === 0) {
          this.authorEditing = !this.authorEditing;
          this.resetStageState(true);
          return { type: 'select' };
        }
        if (offset === 1) {
          this.authorEditing = true;
          this.authorBrush = (this.authorBrush + 1) % AUTHOR_BRUSHES.length;
          return { type: 'select' };
        }
        if (offset === 2) {
          const sc = readStarCode(this.profile);
          sc.customPuzzle.maxSlots = (sc.customPuzzle.maxSlots % 4) + 1;
          sc.customPuzzle.verified = false;
          sc.customPuzzle.imported = false;
          writeStarCode(this.profile, sc);
          this.program = this.program.slice(0, sc.customPuzzle.maxSlots);
          this.resetStageState(true);
          return { type: 'select' };
        }
        if (offset === 3) {
          if (getPassStatus(this.profile).restricted) return { type: 'select', challengeModal: 'challenge-import' };
          const sc = readStarCode(this.profile);
          if (sc.customPuzzle.verified && !sc.customPuzzle.imported) return { type: 'select', challengeModal: 'challenge' };
          if (!this.authorEditing) return { type: 'select', challengeModal: 'challenge-import' };
          sc.customPuzzle = emptyCustomPuzzle();
          writeStarCode(this.profile, sc);
          this.authorEditing = true;
          this.resetStageState(false);
          return { type: 'turn' };
        }
        return null;
      }
      const ch = this.stage.chapter;
      if (offset >= 0 && offset <= 3) {
        this.selectStage(ch * 4 + offset);
        return { type: 'select' };
      }
    }
    if (action === 'puz-world') {
      if (this.paintCustomStageCol(point)) return { type: 'pickup' };
      return null;
    }
    if (action?.startsWith('puz-cmd-')) {
      const idx = Number(action.slice(8));
      const item = COMMAND_PALETTE[idx];
      if (item) return this.addCommand(item.id);
    }
    if (action?.startsWith('puz-slot-')) {
      const idx = Number(action.slice(9));
      return this.tapSlot(idx, point);
    }
    if (action === 'puz-fn-toggle') {
      if (this.world.status === 'running') return null;
      if (!this.isCmdUnlocked('call_fn')) {
        this.world.dizzyMs = 1300;
        this.world.dizzyReason = '[ƒ 마법함수] 조립칸은 3장부터 열려요!';
        return { type: 'locked' };
      }
      this.editingFn = !this.editingFn;
      if (this.editingFn) this.openLoopIdx = -1;
      return { type: 'select' };
    }
    if (action?.startsWith('puz-fn-')) {
      if (!this.isCmdUnlocked('call_fn')) {
        this.world.dizzyMs = 1300;
        this.world.dizzyReason = '[ƒ 마법함수] 조립칸은 3장부터 열려요!';
        return { type: 'locked' };
      }
      const idx = Number(action.slice(7));
      return this.tapFnSlot(idx);
    }
    if (action === 'puz-hint') {
      if (this.isPassUpsellActive()) return { type: 'open-parents' };
      const reqTries = getActivePet(this.profile) === 'coco' ? 1 : 2;
      if (this.world.status !== 'won' && !this.customMode && !this.clueOpen && this.attempts < reqTries) {
        this.clueLockedMs = 2400;
        this.audio?.speak(`직접 ${Math.max(1, reqTries - this.attempts)}번 더 실행하며 먼저 실험해 보면 생각 단서가 열려요!`, 'friend');
        return { type: 'locked' };
      }
      this.clueOpen = !this.clueOpen;
      this.speakGuidance();
      return { type: 'select' };
    }
    if (action === 'puz-undo') {
      if (this.world.status === 'running') return null;
      if (this.world.status !== 'idle') this.resetStageState(true);
      if (this.editingFn && this.fnBody.length > 0) {
        this.fnBody.pop();
        return { type: 'turn' };
      }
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
      this.fnBody = [];
      this.editingFn = false;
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
        if (this.customMode) {
          const isImp = Boolean(readStarCode(this.profile).customPuzzle?.imported);
          const trialRestricted = getPassStatus(this.profile).restricted || isImp;
          this.program = [];
          this.fnBody = [];
          this.editingFn = false;
          this.openLoopIdx = -1;
          this.authorEditing = false;
          this.resetStageState(false);
          return { type: 'select', challengeModal: trialRestricted ? 'challenge-import' : true };
        }
        const cap = getPassStatus(this.profile).restricted ? 4 : PUZZLE_STAGES.length;
        this.selectStage((this.stageIdx + 1) % cap);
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
    this.studioPassUpsellMs = Math.max(0, this.studioPassUpsellMs - ms);
    this.clueLockedMs = Math.max(0, this.clueLockedMs - ms);
    this.passNoticeMs = Math.max(0, this.passNoticeMs - ms);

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
    } else if (cmdId === 'call_fn') {
      a.label('ƒ', cx, cy, 28 * size, '#fef08a', '#141026');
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
    a.counter(`퍼즐 ★ ${puz.stars}/${puz.maxStars} · 내 게임 재설계 ${activeCount}종 가동`, 317, 68, 356, 13.5, '#047857');

    a.rect(533, 28, 160, 54, '#141026e6', 27, '#fbbf24', 3.2);
    a.coin(566, 55, 0.78);
    a.counter(this.profile.coins, 635, 56, 90, 26, '#fde047');

    // Top Twin Mode Switcher Tabs (#code-tab-puzzle, #code-tab-studio)
    const isPuz = this.tab === 'puzzle';
    a.rect(34, 98, 318, 52, isPuz ? '#0369a1' : '#1e293b', 18, isPuz ? '#fde047' : '#475569', isPuz ? 3.5 : 2.4);
    a.label(`★ 코딩 퍼즐 월드 (${puz.cleared}/16)`, 193, 124, 16.5, '#ffffff', '#141026');

    a.rect(368, 98, 318, 52, !isPuz ? '#be185d' : '#1e293b', 18, !isPuz ? '#fde047' : '#475569', !isPuz ? 3.5 : 2.4);
    a.label(`★ 내 게임 재설계 (5종 리믹스)`, 527, 124, 16.5, '#ffffff', '#141026');
  }

  renderStudio() {
    const a = this.art, c = a.c;
    const sc = readStarCode(this.profile);
    const spec = MOD_SPECS[this.targetGame];
    const mod = sc.mods[this.targetGame];
    const roTrial = this.isTrialReadOnlyRemix();

    // 1. 5 Target Game Tabs (#mod-game-0..4 at y=162, h=56)
    MOD_TARGETS.forEach((gid, i) => {
      const gSpec = MOD_SPECS[gid];
      const active = gid === this.targetGame;
      const enabled = sc.mods[gid]?.enabled;
      const isImp = Boolean(enabled && sc.mods[gid]?.imported);
      const locked = !canAccessStudioContent(this.profile, 'remix-game', i);
      const tx = 30 + i * 134, ty = 162, tw = 126, th = 56;
      a.rect(tx, ty, tw, th, active ? gSpec.color : locked ? '#0f172a' : '#1e293b', 16, active ? '#fde047' : enabled ? '#10b981' : '#334155', active ? 3.4 : 2.4);
      const tabTitle = locked ? `🔒 ${gSpec.name}` : enabled ? `★ ${gSpec.name}` : gSpec.name;
      a.label(tabTitle, tx + tw * 0.5, ty + 19, 14.5, active ? '#ffffff' : locked ? (isImp ? '#e2e8f0' : '#cbd5e1') : '#ffffff', '#141026');
      a.rect(tx + 11, ty + 33, tw - 22, 17, '#141026', 8.5);
      const subLabel = locked ? (isImp ? '★ 도전ON' : '패스 전용') : isImp ? '친구 설계' : enabled ? '설계 ON' : '공식 규칙';
      const subColor = isImp ? '#7dd3fc' : locked ? '#fde047' : enabled ? '#fef08a' : '#cbd5e1';
      a.text(subLabel, tx + tw * 0.5, ty + 42, 10.5, subColor, 'center', 850);
    });

    // 2. Interactive Stage Blueprint Canvas Card (x=30, y=230, w=660, h=398)
    a.rect(34, 235, 660, 398, '#14102666', 26);
    a.rect(30, 230, 660, 398, '#fffdf9', 26, spec.color, 3.8);
    a.counter(roTrial ? `🔒 읽기 전용 · ${spec.gridTitle}` : spec.gridTitle, 46, 257, 308, 15.5, '#0f172a', 'left');

    // Preset & Clear Pills (#mod-preset-a, #mod-preset-b, #mod-clear-grid)
    const cleanPresetA = spec.presetAName.replace(/^[★♥]\s*/, '');
    const cleanPresetB = spec.presetBName.replace(/^[★♥]\s*/, '');
    a.rect(362, 240, 106, 34, roTrial ? '#e2e8f0' : '#0284c7', 12, roTrial ? '#94a3b8' : '#141026', 2.2);
    a.counter(roTrial ? `🔒 ${cleanPresetA}` : spec.presetAName, 415, 257, 94, 12.5, roTrial ? '#334155' : '#ffffff');
    a.rect(474, 240, 106, 34, roTrial ? '#e2e8f0' : '#ec4899', 12, roTrial ? '#94a3b8' : '#141026', 2.2);
    a.counter(roTrial ? `🔒 ${cleanPresetB}` : spec.presetBName, 527, 257, 94, 12.5, roTrial ? '#334155' : '#ffffff');
    a.rect(586, 240, 90, 34, roTrial ? '#e2e8f0' : '#475569', 12, roTrial ? '#94a3b8' : '#141026', 2.2);
    a.counter(roTrial ? '🔒 비우기' : '비우기', 631, 257, 80, 12.5, roTrial ? '#334155' : '#ffffff');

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
    if (this.studioCursorActive && this.studioZone === 'grid') {
      const fx = gx + clamp(this.studioCursorCol, 0, spec.cols - 1) * cellW;
      const fy = gy + clamp(this.studioCursorRow, 0, spec.rows - 1) * cellH;
      a.rect(fx + 2, fy + 2, cellW - 4, cellH - 4, '#fde0471c', 11, '#fde047', 3.8);
      a.rect(fx + 6, fy + 6, cellW - 12, cellH - 12, '#00000000', 8, '#38bdf8', 2);
    }
    c.restore();
    a.rect(gx, gy, gw, gh, '#00000000', 18, '#141026', 3);

    // Brush Palette Row (#mod-brush-0..5 at y=544, h=72)
    spec.brushes.forEach((b, idx) => {
      const bx = 44 + idx * 106, by = 544, bw = 98, bh = 72;
      const sel = !roTrial && this.brush === b.id;
      a.rect(bx, by, bw, bh, roTrial ? '#e2e8f0' : sel ? '#fef9c3' : '#f1f5f9', 16, roTrial ? '#94a3b8' : sel ? '#f59e0b' : '#141026', sel ? 3.8 : 2.4);
      if (roTrial) {
        c.save();
        c.globalAlpha = 0.62;
        this.drawBrushGlyph(b.icon, bx + bw * 0.5, by + 26, 0.82, b.color);
        c.restore();
      } else {
        this.drawBrushGlyph(b.icon, bx + bw * 0.5, by + 26, 0.82, b.color);
      }
      a.counter(roTrial ? `🔒 ${b.name}` : b.name, bx + bw * 0.5, by + 56, bw - 10, 12.5, roTrial ? '#334155' : sel ? '#b45309' : '#1e293b');
    });

    // 3. codeSpark Event Rule Blocks Card (WHEN -> DO at x=30, y=640, w=660, h=394)
    a.rect(34, 645, 660, 394, '#14102666', 26);
    a.rect(30, 640, 660, 394, '#1e1b4b', 26, '#38bdf8', 3.4);
    a.label(
      roTrial
        ? '🔒 친구가 조립한 이벤트 코딩 법칙 (읽기 전용 · 개조는 패스 해금)'
        : '★ 이벤트 코딩 블록 (블록을 탭해 게임 법칙을 조립하세요!)',
      360, 664, 15.5, '#fde047', '#141026'
    );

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

      a.rect(rx + rw - 86, ry + 26, 70, 46, roTrial ? '#334155' : customized ? '#f59e0b' : '#334155', 14, roTrial ? '#64748b' : '#141026', 2.4);
      a.label(roTrial ? `🔒 ${optIdx + 1}/3` : `${optIdx + 1}/3 ▶`, rx + rw - 51, ry + 49, roTrial ? 13.5 : 14.5, roTrial ? '#e2e8f0' : '#ffffff', '#141026');
    });

    // 4. Bottom Status + In-Studio UJP1 Share/Import Pill (#mod-share) & Launch Deck (y=1048..1234)
    const canShare = hasShareableChallenge(this.profile);
    const statusTxt = this.studioNoticeMs > 0 && this.studioNotice
      ? this.studioNotice
      : mod.enabled && mod.imported
        ? roTrial
          ? `★ 친구 UJP1 [${spec.name}] 도전 중! [↺ 원래대로]는 공식 복원 · 개조는 패스 해금!`
          : `★ 친구가 보낸 UJP1 [${spec.name}] 리믹스 도전 중! 블록을 바꾸면 내 버전이 돼요!`
        : mod.enabled
          ? `★ [${spec.fullName}] 내 설계 가동 중! 오른쪽 [★ 코드 공유]로 대결!`
          : `[▶ 내 설계 출동!]으로 가동하면 내 리믹스 UJP1 코드를 공유할 수 있어요!`;
    a.rect(34, 1048, 652, 48, mod.enabled ? '#064e3b' : '#0f172ae6', 16, mod.enabled ? '#34d399' : '#38bdf888', 2.4);
    a.counter(statusTxt, 48, 1072, 478, 13.5, mod.enabled ? '#a7f3d0' : '#bae6fd', 'left');
    a.rect(538, 1052, 142, 40, canShare ? '#6d28d9' : '#0369a1', 14, '#fde047', 2.4);
    a.label(canShare ? '★ 코드 공유' : '★ 코드 입력', 609, 1072, 14, '#ffffff', '#141026');

    // #mod-reset (x=34, y=1110, w=196, h=110)
    const remixUpsell = this.isStudioPassUpsellActive();
    a.rect(34, 1110, 196, 110, remixUpsell ? '#047857' : '#334155', 26, remixUpsell ? '#fde047' : '#141026', 3.5);
    a.label(remixUpsell ? '🔒 패스 해금' : '↺ 원래대로', 132, 1152, 22, '#ffffff', '#141026');
    a.text(remixUpsell ? '보호자 센터 열기' : '공식 규칙 복원', 132, 1188, 13, remixUpsell ? '#fef08a' : '#cbd5e1', 'center', 850);

    // #mod-play (x=246, y=1110, w=440, h=110)
    a.rect(249, 1116, 440, 110, '#14102688', 28);
    a.rect(246, 1110, 440, 110, roTrial ? '#0369a1' : '#fbbf24', 28, '#141026', 4);
    if (roTrial) a.label(`▶ 친구 설계 [${spec.name}] 도전!`, 466, 1150, 27, '#ffffff', '#141026');
    else a.counter(`▶ 내 설계 [${spec.name}] 출동!`, 466, 1150, 396, 26, '#141026');
    a.counter(roTrial ? '친구가 보낸 UJP1 리믹스 플레이 · 왼쪽 [↺ 원래대로]는 공식 복원!' : '우주가 조립한 맵과 코딩 법칙으로 바로 플레이!', 466, 1188, 396, 14, roTrial ? '#e0f2fe' : '#78350f');
    const sRect = this.studioFocusRect();
    if (sRect) {
      const [rx, ry, rw, rh, rr] = sRect;
      c.strokeStyle = '#fde047';
      a.rect(rx - 5, ry - 5, rw + 10, rh + 10, 'transparent', rr + 5, '#fde047', 4.5);
      c.strokeStyle = '#38bdf8';
      a.rect(rx - 9, ry - 9, rw + 18, rh + 18, 'transparent', rr + 8, '#38bdf8', 2.2);
    }
  }

  chapterTabLabels() {
    return CODE_CHAPTERS.map((ch, idx) =>
      !canAccessStudioContent(this.profile, 'coding-chapter', idx) ? `🔒 ${ch.short}` : ch.short
    );
  }

  customPillSpecs(sc = readStarCode(this.profile)) {
    const cp = sc.customPuzzle;
    const trialLocked = getPassStatus(this.profile).restricted;
    const brushName = AUTHOR_BRUSHES[this.authorBrush]?.name ?? '지형높이';
    return [
      trialLocked
        ? { txt: '🔒 내 문제 출제', bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: this.authorEditing ? '★ 맵편집 ON' : cp.verified ? '★ 문제 도전 중' : '▶ 출제검증 중', bg: this.authorEditing ? '#be185d' : cp.verified ? '#047857' : '#0369a1', rim: '#fde047', col: '#ffffff' },
      trialLocked
        ? { txt: `🔒 도구: ${brushName}`, bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: `도구: ${brushName}`, bg: '#1e1b4b', rim: '#38bdf8', col: '#ffffff' },
      trialLocked
        ? { txt: `🔒 슬롯: ${cp.maxSlots}칸`, bg: '#0f172a', rim: '#475569', col: '#94a3b8' }
        : { txt: `슬롯제한: ${cp.maxSlots}칸`, bg: '#0f172a', rim: '#f59e0b', col: '#ffffff' },
      trialLocked
        ? { txt: '★ 새 코드입력', bg: '#0369a1', rim: '#fde047', col: '#ffffff' }
        : { txt: cp.verified && !cp.imported ? '★ 출제·코드' : (!this.authorEditing ? '★ 새 코드입력' : '↺ 초안리셋'), bg: cp.verified && !cp.imported ? '#065f46' : (!this.authorEditing ? '#0369a1' : '#334155'), rim: cp.verified && !cp.imported ? '#10b981' : (!this.authorEditing ? '#fde047' : '#64748b'), col: '#ffffff' },
    ];
  }

  stagePillLabels(sc = readStarCode(this.profile)) {
    if (this.customMode) return this.customPillSpecs(sc).map(p => p.txt);
    const ch = this.stage.chapter;
    return [0, 1, 2, 3].map((i) => {
      const sId = ch * 4 + i;
      const sInfo = PUZZLE_STAGES[sId];
      const stars = sc.puzzles[sId] ?? 0;
      return `${sInfo.code} ${sInfo.title} (★ ${stars}/3)`;
    });
  }

  primaryRunLabel(sc = readStarCode(this.profile)) {
    const w = this.world;
    if (w.status === 'running') return '■ 멈추고 고치기';
    if (w.status === 'won') {
      return this.customMode
        ? (getPassStatus(this.profile).restricted || sc.customPuzzle.imported ? '★ 다른 코드 도전하기 ▶' : '★ 가족에게 출제하기 ▶')
        : '★ 다음 퍼즐 ▶';
    }
    return this.customMode && !sc.customPuzzle.verified ? '▶ 출제 인증 도전!' : '▶ 출발! (코드 실행)';
  }

  cmdDisplayName(kind) {
    if (kind === 'sense_blast') return '상자센서';
    if (kind === 'sense_jump') return '조건센서';
    return COMMAND_PALETTE.find(p => p.id === kind)?.label ?? String(kind ?? '');
  }

  puzzleControlSpecs() {
    const cmds = COMMAND_PALETTE.map((cmd) => {
      const unlocked = this.isCmdUnlocked(cmd.id);
      const loopPicking = unlocked && cmd.id === 'loop' && this.openLoopIdx >= 0;
      const fnPicking = unlocked && cmd.id === 'call_fn' && this.editingFn;
      const label = !unlocked
        ? `${cmd.label} (${cmd.minChapter + 1}장부터 해금)`
        : loopPicking
          ? `루프닫기 · ${cmd.label} 블록`
          : fnPicking
            ? `함수조립 · ${cmd.label} 블록`
            : `${cmd.label} 명령 블록`;
      const spec = { label, disabled: String(!unlocked) };
      if (cmd.id === 'loop' || cmd.id === 'call_fn') spec.pressed = String(Boolean(loopPicking || fnPicking));
      return spec;
    });
    const slots = [0, 1, 2, 3].map((i) => {
      const locked = i >= this.maxMainSlots;
      const slot = this.program[i];
      const label = locked
        ? `메인 슬롯 ${i + 1} (${this.maxMainSlots}칸 슬롯제한)`
        : !slot
          ? `메인 슬롯 ${i + 1} (비어 있음)`
          : slot.kind === 'loop'
            ? `메인 슬롯 ${i + 1}: 반복루프 ×${slot.times} (${slot.body.length}/2칸)`
            : `메인 슬롯 ${i + 1}: ${this.cmdDisplayName(slot.kind)}`;
      return { label, disabled: String(locked) };
    });
    const fnUnlocked = this.isCmdUnlocked('call_fn');
    const fnToggle = {
      label: !fnUnlocked
        ? 'ƒ 마법함수 (3장부터 해금)'
        : this.editingFn
          ? '★ ƒ 마법함수 조립 중'
          : 'ƒ 마법함수 조립 전환',
      disabled: String(!fnUnlocked),
      pressed: String(Boolean(fnUnlocked && this.editingFn)),
    };
    const fnSlots = [0, 1, 2].map((k) => {
      const fCmd = this.fnBody[k];
      const label = !fnUnlocked
        ? `마법함수 슬롯 ${k + 1} (3장부터 해금)`
        : fCmd
          ? `마법함수 슬롯 ${k + 1}: ${this.cmdDisplayName(fCmd)}`
          : `마법함수 슬롯 ${k + 1} (비어 있음)`;
      return { label, disabled: String(!fnUnlocked) };
    });
    return { cmds, slots, fnToggle, fnSlots };
  }

  renderPuzzle() {
    const a = this.art, c = a.c;
    const sc = readStarCode(this.profile);
    const st = this.stage;
    const w = this.world;

    // 1. 5 Chapter Tabs (#puz-ch-0..4 at x=30+idx*134, y=162, w=126, h=46) + 4 Stage/Authoring Pills (#puz-st-0..3 at y=216, h=48)
    const chLabels = this.chapterTabLabels();
    CODE_CHAPTERS.forEach((ch, idx) => {
      const active = this.customMode ? idx === 4 : st.chapter === idx;
      const locked = !canAccessStudioContent(this.profile, 'coding-chapter', idx);
      const tx = 30 + idx * 134, ty = 162, tw = 126, th = 46;
      a.rect(tx, ty, tw, th, active ? ch.color : locked ? '#0f172a' : '#1e293b', 14, active ? '#fde047' : '#334155', active ? 3.2 : 2.2);
      a.label(chLabels[idx], tx + tw * 0.5, ty + 23, 13, active ? '#ffffff' : locked ? '#cbd5e1' : '#ffffff', '#141026');
    });

    if (this.customMode) {
      this.customPillSpecs(sc).forEach((pl, i) => {
        const tx = 34 + i * 166, ty = 216, tw = 154, th = 48;
        a.rect(tx, ty, tw, th, pl.bg, 15, pl.rim, 2.8);
        a.counter(pl.txt, tx + tw * 0.5, ty + 24, tw - 14, 13.5, pl.col);
      });
    } else {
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

    // Stage Title, Slot Limit & 3-Star Par Ribbon
    const usedBlocks = countProgramBlocks(this.program, this.fnBody);
    a.rect(vx + 16, vy + 12, vw - 32, 40, '#0f172ad8', 20, '#fbbf24', 2.4);
    a.counter(`★ ${st.code} ${st.title}`, vx + 34, vy + 32, 266, 15.5, '#fde047', 'left');
    a.counter(`슬롯 ${this.maxMainSlots}칸 · ★★★ ${st.par}블록 (현재 ${usedBlocks})`, vx + vw - 32, vy + 32, 314, 13.5, usedBlocks <= st.par ? '#7effe8' : '#fda4af', 'right');

    // 8-Column Side-View Platform World!
    const colW = 76, originX = vx + 26, baseFloorY = vy + 306, elevStep = 48;
    const ceilings = st.ceilings ?? [];
    for (let col = 0; col < 8; col++) {
      const cx = originX + col * colW;
      const h = w.heights[col];
      const isBridge = (st.bridgeCols ?? []).includes(col);
      const isLockBridge = (st.lockCols ?? []).includes(col);

      if (h >= 0) {
        const topY = baseFloorY - h * elevStep;
        if (isBridge && w.bridgeLit) {
          a.rect(cx + 2, topY, colW - 4, 20, '#2dd4bf', 8, '#141026', 2.8);
          a.rect(cx + 8, topY + 4, colW - 16, 5, '#ffffffaa', 2.5);
        } else if (isLockBridge && !w.bridgeLit) {
          a.rect(cx + 2, topY, colW - 4, 20, '#f59e0b', 8, '#141026', 2.8);
          a.rect(cx + 8, topY + 4, colW - 16, 5, '#fef08a', 2.5);
        } else {
          a.rect(cx + 2, topY, colW - 4, vy + vh - topY, '#1e293b', 8, '#141026', 2.8);
          a.rect(cx + 2, topY, colW - 4, 24, '#38bdf8', 8, '#141026', 2.8);
          a.rect(cx + 8, topY + 4, colW - 16, 6, '#bae6fd', 3);
        }

        const objCenterX = cx + colW * 0.5;
        // Overhead Low-Ceiling Laser Arch (must walk under, cannot jump onto!)
        if (ceilings.includes(col)) {
          a.rect(cx + 5, topY - 78, 8, 78, '#334155', 3, '#141026', 1.8);
          a.rect(cx + colW - 13, topY - 78, 8, 78, '#334155', 3, '#141026', 1.8);
          a.rect(cx + 3, topY - 84, colW - 6, 16, '#e11d48', 7, '#141026', 2.4);
          a.line([[cx + 10, topY - 76], [cx + colW - 10, topY - 76]], '#fef08a', 3);
        }
        // Switch Plate
        if (st.switchCol === col) {
          a.rect(objCenterX - 20, topY - 9, 40, 10, w.bridgeLit ? '#10b981' : '#f59e0b', 5, '#141026', 2.2);
        }
        // Bidirectional Warp Portals A & B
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
        // Golden Star Key (unseals Goal Star!)
        if (w.keys.has(col)) {
          const bob = Math.sin(this.time / 170 + col) * 5;
          const ky = w.crates.has(col) ? topY - 68 + bob : topY - 34 + bob;
          a.ellipse(objCenterX - 8, ky, 11, 11, '#fbbf24', '#141026', 2.6);
          a.ellipse(objCenterX - 8, ky, 4, 4, '#1e1b4b');
          a.rect(objCenterX + 1, ky - 4, 18, 8, '#fde047', 3, '#141026', 2.2);
          a.rect(objCenterX + 11, ky + 3, 6, 7, '#fbbf24', 2, '#141026', 1.8);
        }
        // Bonus Gem
        if (w.gems.has(col)) {
          const bob = Math.sin(this.time / 200 + col) * 4;
          if (!drawSpriteFit(c, 'xp_gem', objCenterX, topY - 26 + bob, 30)) {
            a.star(objCenterX, topY - 26 + bob, 11, '#7dd3fc', '#141026', 2);
          }
        }
        // Giant Goal Constellation Star (with hexagonal seal dome while keys remain!)
        if (st.goal === col) {
          const bob = Math.sin(this.time / 180) * 5;
          const gy = topY - 38 + bob;
          const sealed = w.keys.size > 0;
          a.ellipse(objCenterX, gy, 30, 30, sealed ? '#38bdf833' : '#fde04744');
          a.star(objCenterX, gy, 24, sealed ? '#94a3b8' : '#fde047', '#141026', 3.2);
          a.star(objCenterX, gy, 10, '#ffffff');
          if (sealed) {
            a.ellipse(objCenterX, gy, 29, 29, '#0ea5e938', '#38bdf8', 3);
            a.label('봉인', objCenterX, gy + 2, 11.5, '#fef08a', '#141026');
          }
        }
      } else if ((isBridge && !w.bridgeLit) || (isLockBridge && w.bridgeLit)) {
        const ghostElev = isBridge ? (st.bridgeElev ?? 0) : (st.lockElev ?? 0);
        const ghostCol = isBridge ? '#2dd4bf88' : '#f59e0b88';
        for (let dx = 8; dx < colW - 10; dx += 18) {
          a.line([[cx + dx, baseFloorY - ghostElev * elevStep + 8], [cx + dx + 10, baseFloorY - ghostElev * elevStep + 8]], ghostCol, 3);
        }
      }
    }
    if (this.customMode && this.authorEditing && this.authorCursorActive) {
      const fx = originX + clamp(this.authorCol, 0, 7) * colW;
      a.rect(fx + 2, vy + 62, colW - 4, vh - 72, '#fde04716', 12, '#fde047', 3.8);
      a.rect(fx + 6, vy + 66, colW - 12, vh - 80, '#00000000', 9, '#38bdf8', 2);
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
      const bubbleTxt = w.dizzyReason || '갸우뚱? 동선을 다시 추론해 볼까!';
      a.rect(vx + 44, vy + 64, vw - 88, 42, '#1e1b4bf0', 16, '#fbbf24', 2.4);
      a.counter(bubbleTxt, 360, vy + 85, vw - 116, 14.5, '#fef08a');
    }

    // Victory Ribbon inside Viewport!
    if (w.status === 'won') {
      const trialWon = this.customMode && getPassStatus(this.profile).restricted;
      a.rect(vx + 64, vy + 70, vw - 128, trialWon ? 104 : 92, '#065f46f2', 24, '#fde047', 3.8);
      for (let k = 0; k < 3; k++) {
        a.star(316 + k * 44, vy + 98, 15, k < w.earnedStars ? '#fde047' : '#475569', '#141026', 2.2);
      }
      a.label(`★ ${st.code} 클리어! +${w.earnedCoins} 코인!`, 360, vy + 136, 19.5, '#ffffff', '#141026');
      if (trialWon) a.counter('복수전 문제 출제는 [보호자 센터] 올인원 패스에서 열려요!', 360, vy + 160, vw - 156, 12.5, '#fef08a');
    }

    c.restore();
    a.rect(vx, vy, vw, vh, '#00000000', 24, '#141026', 3.6);

    // 3. Visual Icon Command Palette (#puz-cmd-0..6 with Fading Scaffolding chapter locks!)
    COMMAND_PALETTE.forEach((cmd, idx) => {
      const bx = 28 + idx * 96, by = 678, bw = 88, bh = 98;
      const unlocked = this.isCmdUnlocked(cmd.id);
      const loopPicking = unlocked && cmd.id === 'loop' && this.openLoopIdx >= 0;
      const fnPicking = unlocked && cmd.id === 'call_fn' && this.editingFn;
      a.rect(bx + 2, by + 4, bw, bh, '#14102666', 18);
      a.rect(bx, by, bw, bh, unlocked ? cmd.color : '#0f172a', 18, loopPicking || fnPicking ? '#fef08a' : unlocked ? '#141026' : '#475569', loopPicking || fnPicking ? 4.2 : 3);
      if (unlocked) {
        this.drawCmdIcon(cmd.id, bx + bw * 0.5, by + 33, 0.9);
        a.rect(bx + 7, by + 63, bw - 14, 24, '#141026', 10);
        a.counter(loopPicking ? '루프닫기' : cmd.label, bx + bw * 0.5, by + 75, bw - 20, 12.5, loopPicking ? '#fef08a' : '#ffffff');
      } else {
        a.label(`${cmd.minChapter + 1}장`, bx + bw * 0.5, by + 34, 16, '#fde047', '#141026');
        a.rect(bx + 7, by + 63, bw - 14, 24, '#141026', 10);
        a.counter(cmd.label, bx + bw * 0.5, by + 75, bw - 20, 12, '#cbd5e1');
      }
    });

    // 4A. Main Program Sequence Tray (x=28, y=790, w=440, h=226; #puz-slot-0..3 at x=40+i*106, y=836, w=96, h=164)
    a.rect(28, 790, 440, 226, '#0f172ae8', 22, !this.editingFn ? '#38bdf8' : '#334155', !this.editingFn ? 3.2 : 2.2);
    const trayHint = this.openLoopIdx >= 0
      ? '★ 루프 안에 넣을 블록 선택 (탭=횟수 변경)'
      : `★ 메인 슬롯 (${this.maxMainSlots}칸 사용 가능 · 탭=삭제/전환)`;
    a.counter(trayHint, 248, 813, 412, 13, this.openLoopIdx >= 0 ? '#7effe8' : '#bae6fd');

    for (let i = 0; i < 4; i++) {
      const sx = 40 + i * 106, sy = 836, sw = 96, sh = 164;
      const locked = i >= this.maxMainSlots;
      const slot = this.program[i];
      const runningHere = w.status === 'running' && w.activeSlot === i;
      const isOpenLoop = this.openLoopIdx === i;

      if (locked) {
        a.rect(sx, sy, sw, sh, '#0f172a', 18, '#334155', 2);
        a.label('×', sx + sw * 0.5, sy + 66, 24, '#cbd5e1', '#141026');
        a.text('슬롯제한', sx + sw * 0.5, sy + 106, 11.5, '#cbd5e1', 'center', 900);
        continue;
      }

      if (!slot) {
        a.rect(sx, sy, sw, sh, '#1e293b88', 18, '#475569', 2.2);
        a.text(String(i + 1), sx + sw * 0.5, sy + sh * 0.5, 22, '#94a3b8', 'center', 900);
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
          const cy = sy + 52 + bIdx * 53;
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
        const cInfo = COMMAND_PALETTE.find(p => p.id === slot.kind) ?? { label: '상자센서', color: '#f97316' };
        a.rect(sx, sy + 18, sw, sh - 36, cInfo.color, 18, runningHere ? '#fde047' : '#141026', runningHere ? 4.4 : 3);
        this.drawCmdIcon(slot.kind, sx + sw * 0.5, sy + 60, 1.02);
        const lbl = this.cmdDisplayName(slot.kind);
        a.rect(sx + 9, sy + 101, sw - 18, 25, '#141026', 10);
        a.counter(lbl, sx + sw * 0.5, sy + 113.5, sw - 24, 12.5, '#ffffff');
      }
    }

    // 4B. ƒ Subroutine Definition Deck (x=480, y=790, w=212, h=226; unlocked from Chapter 3!)
    const fnUnlocked = this.isCmdUnlocked('call_fn');
    a.rect(480, 790, 212, 226, fnUnlocked ? '#1e1b4be8' : '#0f172acc', 22, this.editingFn ? '#fde047' : fnUnlocked ? '#f97316' : '#334155', this.editingFn ? 4 : 3);
    a.rect(488, 798, 196, 32, !fnUnlocked ? '#1e293b' : this.editingFn ? '#f97316' : '#312e81', 12, '#141026', 2);
    a.counter(!fnUnlocked ? 'ƒ 마법함수 (3장부터 해금)' : this.editingFn ? '★ ƒ 조립 중 (위에서 선택)' : 'ƒ 마법함수 (탭하여 조립)', 586, 814, 184, 12, fnUnlocked ? '#ffffff' : '#cbd5e1');

    for (let k = 0; k < 3; k++) {
      const fx = 490 + k * 66, fy = 842, fw = 60, fh = 156;
      if (!fnUnlocked) {
        a.rect(fx, fy + 14, fw, fh - 28, '#0f172a', 14, '#334155', 1.8);
        a.text('3장', fx + fw * 0.5, fy + fh * 0.5, 13, '#cbd5e1', 'center', 900);
        continue;
      }
      const fCmd = this.fnBody[k];
      const fnRunning = w.status === 'running' && w.activeFnIdx === k;
      if (fCmd) {
        const fInfo = COMMAND_PALETTE.find(p => p.id === fCmd) ?? { label: '상자', color: '#ea580c' };
        a.rect(fx, fy + 10, fw, fh - 20, fInfo.color, 15, fnRunning ? '#fde047' : '#141026', fnRunning ? 4 : 2.6);
        this.drawCmdIcon(fCmd, fx + fw * 0.5, fy + 58, 0.82);
        const fLbl = fCmd === 'sense_blast' ? '?★' : fCmd === 'sense_jump' ? '?⤴' : fInfo.label;
        a.rect(fx + 5, fy + 101, fw - 10, 22, '#141026', 8);
        a.counter(fLbl, fx + fw * 0.5, fy + 112, fw - 14, 11, '#ffffff');
      } else {
        a.rect(fx, fy + 14, fw, fh - 28, '#0f172a88', 14, this.editingFn ? '#fde047aa' : '#6366f188', 2);
        a.text('+', fx + fw * 0.5, fy + fh * 0.5, 22, this.editingFn ? '#fde047' : '#818cf8', 'center', 900);
      }
    }

    // 5. Execution Buttons (#puz-undo, #puz-clear, #puz-run at y=1030, h=92) + Non-Spoiler Mission & Clue Banner
    a.rect(34, 1030, 146, 92, '#334155', 22, '#141026', 3.2);
    a.label('⌫ 한칸삭제', 107, 1076, 18.5, '#ffffff', '#141026');

    a.rect(192, 1030, 146, 92, '#475569', 22, '#141026', 3.2);
    a.label('↺ 비우기', 265, 1076, 19, '#ffffff', '#141026');

    const isGoldRun = w.status !== 'running' && w.status !== 'won';
    const runCol = w.status === 'running' ? '#be123c' : w.status === 'won' ? '#047857' : '#fbbf24';
    const runTxt = this.primaryRunLabel(sc);
    a.rect(353, 1035, 336, 92, '#14102688', 24);
    a.rect(350, 1030, 336, 92, runCol, 24, '#141026', 3.8);
    if (isGoldRun) a.counter(runTxt, 518, 1076, 304, 23.5, '#141026');
    else a.label(runTxt, 518, 1076, 23.5, '#ffffff', '#141026');

    // Non-Spoiler Observation Banner + Progressive Thinking Clue Button (#puz-hint at x=544, y=1147, w=132, h=62)
    const activePet = getActivePet(this.profile);
    const reqTries = activePet === 'coco' ? 1 : 2;
    const showClue = this.clueOpen;
    const won = w.status === 'won';
    const upsell = this.isPassUpsellActive();
    a.rect(34, 1138, 652, 80, this.passNoticeMs > 0 || showClue ? '#fef3c7' : won ? '#ecfdf5' : '#fffdf9', 20, upsell || won ? '#10b981' : showClue ? '#d97706' : '#f59e0b', 3);
    if (activePet && activePet !== 'none') drawCompanionPet(c, activePet, 72, 1178, this.time, 0.7);
    else drawSpriteFit(c, 'buddy_pico', 72, 1178, 50);
    const bannerTxt = this.passNoticeMs > 0
      ? '★ 심화 챕터와 출제 연구소는 오른쪽 [🔒 패스 해금]에서 보호자 확인 후 열려요!'
      : this.clueLockedMs > 0
        ? `직접 ${Math.max(1, reqTries - this.attempts)}번 더 실행하며 실험해 보면 생각 단서가 열려요! (${this.attempts}/${reqTries})`
        : showClue
          ? `★ 실마리: ${st.clue}`
          : won
            ? this.buildSolvedReflection()
            : st.tip;
    a.counter(bannerTxt, 108, 1178, 424, 14, showClue ? '#92400e' : won && this.passNoticeMs <= 0 ? '#065f46' : '#0f172a', 'left');

    const canClue = upsell || won || this.customMode || showClue || this.attempts >= reqTries;
    const hBg = upsell ? '#047857' : won ? (showClue ? '#0369a1' : '#047857') : canClue ? (showClue ? '#0369a1' : '#b45309') : '#475569';
    const hLbl = upsell
      ? '🔒 패스 해금'
      : won
        ? (showClue ? '회고 보기' : '★ 원리 보기')
        : canClue ? (showClue ? '미션 보기' : '? 생각단서') : `단서 ${this.attempts}/${reqTries}`;
    a.rect(544, 1147, 132, 62, hBg, 16, '#141026', 2.6);
    a.label(hLbl, 610, 1178, 15.5, '#ffffff', '#141026');
    if (this.puzCursorActive && !(this.customMode && this.authorEditing)) {
      const pRect = this.puzFocusRect(this.focusedPuzzleAction());
      if (pRect) {
        const [rx, ry, rw, rh, rr] = pRect;
        c.strokeStyle = '#fde047';
        a.rect(rx - 5, ry - 5, rw + 10, rh + 10, 'transparent', rr + 5, '#fde047', 4.5);
        c.strokeStyle = '#38bdf8';
        a.rect(rx - 9, ry - 9, rw + 18, rh + 18, 'transparent', rr + 8, '#38bdf8', 2.2);
      }
    }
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
      customMode: this.customMode,
      authorEditing: this.authorEditing,
      customVerified: sc.customPuzzle.verified,
      customVerifiedPar: sc.customPuzzle.verifiedPar,
      maxSlots: this.maxMainSlots,
      programLength: this.program.length,
      fnLength: this.fnBody.length,
      editingFn: this.editingFn,
      attempts: this.attempts,
      clueOpen: this.clueOpen,
      keysRemaining: this.world.keys.size,
      blockCount: countProgramBlocks(this.program, this.fnBody),
      puzzleStatus: this.world.status,
      earnedStars: this.world.earnedStars,
      totalPuzzleStars: puz.stars,
      clearedStages: puz.cleared,
    };
  }
}
