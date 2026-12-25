export const STARCODE_SAVE_KEY = 'uju-starcode-v1';

export const MOD_TARGETS = Object.freeze(['starrun', 'breaker', 'shooter', 'survivor', 'merge']);

export const MOD_SPECS = Object.freeze({
  starrun: {
    id: 'starrun',
    name: '별빛 런',
    fullName: '우주의 별빛 런',
    color: '#f59e0b',
    cols: 10,
    rows: 1,
    gridTitle: '달리기 트랙 10칸 코스 설계 (터치해서 배치)',
    brushes: [
      { id: 1, name: '슬라임', color: '#a855f7', icon: 'slime' },
      { id: 2, name: '상단관문', color: '#f43f5e', icon: 'gate' },
      { id: 3, name: '스프링', color: '#2dd4bf', icon: 'spring' },
      { id: 4, name: '2층구름', color: '#fbbf24', icon: 'plat' },
      { id: 5, name: '왕곰·별', color: '#ec4899', icon: 'star' },
      { id: 0, name: '지우개', color: '#475569', icon: 'erase' },
    ],
    presetAName: '★ 리듬 점프맵',
    presetA: [1, 5, 2, 4, 5, 3, 1, 2, 5, 4],
    presetBName: '♥ 스프링 천국',
    presetB: [3, 5, 4, 5, 3, 5, 4, 2, 5, 5],
    rules: [
      {
        when: '점프할 때',
        color: '#0284c7',
        options: [
          { label: '기본 2단 도약', desc: '표준 2단 공중제비 점프' },
          { label: '★ 3단 슈퍼 점프!', desc: '공중에서 3번까지 도약 가능' },
          { label: '★ 전방 왕곰젤리 생성!', desc: '점프마다 앞에 왕곰젤리 소환' },
        ],
      },
      {
        when: '장애물 충돌 시',
        color: '#e11d48',
        options: [
          { label: '기본 충격', desc: '표준 에너지 감소' },
          { label: '★ 스프링 반동 도약!', desc: '피해 절반 + 위로 통통 튕김' },
          { label: '★ 자석 보호파 발동!', desc: '충돌 시 3초간 스타 자석 가동' },
        ],
      },
      {
        when: '우주 물리 엔진',
        color: '#7c3aed',
        options: [
          { label: '표준 은하 중력', desc: '균형 잡힌 쿠키런 속도' },
          { label: '★ 달나라 둥실 중력!', desc: '체공 시간이 길어지는 저중력' },
          { label: '★ 초고속 터보 (1.4배점)', desc: '빠른 질주 + 젤리 점수 1.4배' },
        ],
      },
    ],
  },
  breaker: {
    id: 'breaker',
    name: '벽돌깨기',
    fullName: '멀티볼 벽돌깨기',
    color: '#3b82f6',
    cols: 7,
    rows: 5,
    gridTitle: '7×5 나만의 벽돌 스테이지 도트 설계',
    brushes: [
      { id: 1, name: '무지개벽', color: '#38bdf8', icon: 'brick' },
      { id: 2, name: '강철벽', color: '#6366f1', icon: 'armor' },
      { id: 3, name: '연쇄결정', color: '#f43f5e', icon: 'spark' },
      { id: 4, name: '황금코어', color: '#fbbf24', icon: 'star' },
      { id: 0, name: '지우개', color: '#475569', icon: 'erase' },
    ],
    presetAName: '♥ 하트 요새',
    presetA: [
      0, 1, 1, 0, 1, 1, 0,
      1, 3, 4, 1, 4, 3, 1,
      1, 1, 2, 4, 2, 1, 1,
      0, 1, 1, 3, 1, 1, 0,
      0, 0, 1, 1, 1, 0, 0,
    ],
    presetBName: '★ 왕관 성벽',
    presetB: [
      4, 0, 4, 0, 4, 0, 4,
      2, 1, 2, 3, 2, 1, 2,
      1, 3, 1, 4, 1, 3, 1,
      2, 2, 2, 2, 2, 2, 2,
      0, 1, 0, 1, 0, 1, 0,
    ],
    rules: [
      {
        when: '출발할 때',
        color: '#0284c7',
        options: [
          { label: '스타볼 1개 표준', desc: '기본 스타볼 1개로 출발' },
          { label: '★ ×3 멀티볼 출발!', desc: '시작부터 스타볼 3개 동시 발사' },
          { label: '★ 대왕 와이드 패들!', desc: '시작부터 넓어진 반사 패들 장착' },
        ],
      },
      {
        when: '벽돌 파쇄 시',
        color: '#e11d48',
        options: [
          { label: '기본 반사', desc: '표준 벽돌 튕기기' },
          { label: '★ 관통 파이어볼 충전!', desc: '3콤보마다 관통 불꽃볼 변신' },
          { label: '★ 아이템 캡슐 2.5배!', desc: '파워업 캡슐이 쏟아져 내림' },
        ],
      },
      {
        when: '스타볼 속도',
        color: '#7c3aed',
        options: [
          { label: '표준 핀볼 탄성', desc: '기본 반사 속도' },
          { label: '★ 슬로우 정밀 조준', desc: '받기 편한 부드러운 속도' },
          { label: '★ 초고속 핀볼 피버!', desc: '짜릿한 고속 반사 액션' },
        ],
      },
    ],
  },
  shooter: {
    id: 'shooter',
    name: '제트 슈팅',
    fullName: '은하 제트 슈팅',
    color: '#8b5cf6',
    cols: 6,
    rows: 3,
    gridTitle: '6×3 적 편대 & 보스 출현 배치도',
    brushes: [
      { id: 1, name: '바이퍼기', color: '#38bdf8', icon: 'jet' },
      { id: 2, name: '운석군', color: '#f97316', icon: 'meteor' },
      { id: 3, name: '중순양함', color: '#a855f7', icon: 'armor' },
      { id: 4, name: 'UFO보스', color: '#ef4444', icon: 'boss' },
      { id: 0, name: '지우개', color: '#475569', icon: 'erase' },
    ],
    presetAName: '★ 에이스 편대',
    presetA: [
      0, 3, 0, 0, 3, 0,
      1, 2, 1, 1, 2, 1,
      0, 1, 0, 0, 1, 0,
    ],
    presetBName: '★ 보스 결전!',
    presetB: [
      2, 0, 4, 0, 0, 2,
      1, 3, 0, 0, 3, 1,
      0, 1, 1, 1, 1, 0,
    ],
    rules: [
      {
        when: '레이저 발사 시',
        color: '#0284c7',
        options: [
          { label: '기본 트윈 레이저', desc: '1단계 기본 레이저부터 성장' },
          { label: '★ 5방향 풀파워 시작!', desc: '출격 즉시 최고 단계 5갈래 화력' },
          { label: '★ 자동 유도 미사일!', desc: '사격마다 추적 유도탄 자동 발사' },
        ],
      },
      {
        when: '적기 격파 시',
        color: '#e11d48',
        options: [
          { label: '기본 격파', desc: '표준 점수 및 보급품' },
          { label: '★ 5기마다 실드 충전!', desc: '연속 격파로 보호막 자동 회복' },
          { label: '★ 격파 연쇄 유도탄!', desc: '적 격파 위치에서 유도탄 반격' },
        ],
      },
      {
        when: '제트기 장갑',
        color: '#7c3aed',
        options: [
          { label: '표준 기체', desc: '기본 방어 상태' },
          { label: '★ 보호막 3칸 풀장착!', desc: '든든한 3중 에너지 실드로 시작' },
          { label: '★ 초고속 연사 부스트!', desc: '레이저 연사 속도 35% 가속' },
        ],
      },
    ],
  },
  survivor: {
    id: 'survivor',
    name: '서바이벌',
    fullName: '스타 서바이벌',
    color: '#10b981',
    cols: 6,
    rows: 3,
    gridTitle: '6×3 별꽃 초원 몬스터 & 보물 배치',
    brushes: [
      { id: 1, name: '슬라임', color: '#a855f7', icon: 'slime' },
      { id: 2, name: '박쥐떼', color: '#ec4899', icon: 'bat' },
      { id: 3, name: '수호골렘', color: '#f59e0b', icon: 'boss' },
      { id: 4, name: '자석·보물', color: '#2dd4bf', icon: 'star' },
      { id: 0, name: '지우개', color: '#475569', icon: 'erase' },
    ],
    presetAName: '★ 보물 정원',
    presetA: [
      1, 4, 2, 2, 4, 1,
      2, 0, 0, 0, 0, 2,
      1, 4, 1, 1, 4, 1,
    ],
    presetBName: '★ 골렘 대결!',
    presetB: [
      3, 1, 4, 4, 1, 3,
      2, 0, 0, 0, 0, 2,
      1, 2, 4, 4, 2, 1,
    ],
    rules: [
      {
        when: '출동 기본 무기',
        color: '#0284c7',
        options: [
          { label: '기본 차크람 2개', desc: '표준 회전 차크람으로 시작' },
          { label: '★ 회전 차크람 +3 강화!', desc: '시작부터 5개의 황금 차크람 회전' },
          { label: '★ 연쇄 번개 낙뢰 장착!', desc: '시작부터 하늘에서 자동 번개 공격' },
        ],
      },
      {
        when: '보석 주울 때',
        color: '#e11d48',
        options: [
          { label: '기본 경험치', desc: '표준 성장 속도' },
          { label: '★ 2배 초고속 레벨업!', desc: '보석 경험치 2배로 빠른 스킬 진화' },
          { label: '★ 5개마다 태양 충격파!', desc: '보석 수집 시 주변 정화 파동 발사' },
        ],
      },
      {
        when: '체력 & 자석',
        color: '#7c3aed',
        options: [
          { label: '표준 체력 5칸', desc: '기본 초원 탐험 밸런스' },
          { label: '★ 하트 체력 8칸 든든!', desc: '최대 체력 8칸으로 안전하게 탐험' },
          { label: '★ 초원 슈퍼 자석 2.5배!', desc: '멀리 있는 보석도 쏙쏙 흡입' },
        ],
      },
    ],
  },
  merge: {
    id: 'merge',
    name: '행성 머지',
    fullName: '행성 팡팡 머지',
    color: '#ec4899',
    cols: 5,
    rows: 3,
    gridTitle: '5×3 중력로 시작 씨앗 행성 배치',
    brushes: [
      { id: 1, name: '별사탕', color: '#ff70a6', icon: 'p0' },
      { id: 2, name: '초승달', color: '#ffd166', icon: 'p1' },
      { id: 3, name: '붉은화성', color: '#ff595e', icon: 'p2' },
      { id: 4, name: '푸른지구', color: '#00bbf9', icon: 'p3' },
      { id: 0, name: '지우개', color: '#475569', icon: 'erase' },
    ],
    presetAName: '★ 연쇄 계단',
    presetA: [
      0, 0, 0, 0, 0,
      1, 2, 0, 2, 1,
      3, 2, 4, 2, 3,
    ],
    presetBName: '♥ 쌍둥이 타워',
    presetB: [
      1, 0, 0, 0, 1,
      2, 0, 3, 0, 2,
      4, 3, 4, 3, 4,
    ],
    rules: [
      {
        when: '다음 행성 등장',
        color: '#0284c7',
        options: [
          { label: '기본 랜덤 행성', desc: '작은 별사탕~푸른지구 골고루 등장' },
          { label: '★ 큼직한 화성·지구 위주!', desc: '빠르게 고리토성·태양 합체 가능' },
          { label: '★ 쌍둥이 연속 등장!', desc: '같은 등급 행성이 2번씩 짝지어 등장' },
        ],
      },
      {
        when: '행성 합체 시',
        color: '#e11d48',
        options: [
          { label: '기본 중력 합체', desc: '표준 팡팡 합체 반동' },
          { label: '★ 통통 팝콘 연쇄 점프!', desc: '합체 파동이 주변 행성을 크게 튕김' },
          { label: '★ 작은 잔해 자동 정화!', desc: '3회 합체마다 별사탕 잔해 1개 소멸' },
        ],
      },
      {
        when: '중력로 물리',
        color: '#7c3aed',
        options: [
          { label: '표준 인공중력', desc: '안정적인 표준 낙하' },
          { label: '★ 무중력 탱탱볼 모드!', desc: '둥실둥실 통통 튀는 우주 저중력' },
          { label: '★ 초중력 묵직 낙하!', desc: '빠르고 묵직하게 꽂히는 중력장' },
        ],
      },
    ],
  },
});

const memMods = new WeakMap();

function emptyModEntry(id) {
  const spec = MOD_SPECS[id];
  return {
    enabled: false,
    grid: [...spec.presetA],
    rules: [0, 0, 0],
  };
}

export function emptyStarCode() {
  const mods = {};
  for (const id of MOD_TARGETS) mods[id] = emptyModEntry(id);
  return {
    puzzles: {},
    unlockedStage: 0,
    mods,
  };
}

function normalizeStarCode(parsed) {
  const base = emptyStarCode();
  if (!parsed || typeof parsed !== 'object') return base;

  if (parsed.puzzles && typeof parsed.puzzles === 'object') {
    for (const [k, v] of Object.entries(parsed.puzzles)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && idx < 24 && Number.isInteger(v) && v >= 1 && v <= 3) {
        base.puzzles[idx] = v;
      }
    }
  }
  if (Number.isInteger(parsed.unlockedStage) && parsed.unlockedStage >= 0 && parsed.unlockedStage < 24) {
    base.unlockedStage = parsed.unlockedStage;
  }

  for (const id of MOD_TARGETS) {
    const spec = MOD_SPECS[id];
    const len = spec.cols * spec.rows;
    const maxBrush = Math.max(...spec.brushes.map(b => b.id));
    const rawMod = parsed.mods?.[id];
    if (rawMod && typeof rawMod === 'object') {
      base.mods[id].enabled = Boolean(rawMod.enabled);
      if (Array.isArray(rawMod.grid) && rawMod.grid.length === len) {
        base.mods[id].grid = rawMod.grid.map(v => (Number.isInteger(v) && v >= 0 && v <= maxBrush ? v : 0));
      }
      if (Array.isArray(rawMod.rules) && rawMod.rules.length === 3) {
        base.mods[id].rules = rawMod.rules.map(v => (Number.isInteger(v) && v >= 0 && v <= 2 ? v : 0));
      }
    }
  }
  return base;
}

export function readStarCode(profile) {
  if (!profile || profile.writeProtected) return emptyStarCode();
  try {
    if (profile.storage && typeof profile.storage.getItem === 'function') {
      const raw = profile.storage.getItem(STARCODE_SAVE_KEY) || profile.storage.getItem(STARCODE_SAVE_KEY + '.backup');
      if (raw && raw.length <= 65536) {
        const cached = memMods.get(profile);
        if (cached && cached.raw === raw) return cached.data;
        const clean = normalizeStarCode(JSON.parse(raw));
        memMods.set(profile, { raw, data: clean });
        return clean;
      }
    }
    const cached = memMods.get(profile);
    if (cached) return cached.data;
  } catch {
    // Fallback cleanly on corrupted storage
  }
  return emptyStarCode();
}

export function writeStarCode(profile, data) {
  if (!profile || profile.writeProtected) return false;
  const clean = normalizeStarCode(data);
  const raw = JSON.stringify(clean);
  memMods.set(profile, { raw, data: clean });
  if (!profile.storage || typeof profile.storage.setItem !== 'function') return true;
  try {
    profile.storage.setItem(STARCODE_SAVE_KEY, raw);
    try { profile.storage.setItem(STARCODE_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
  }
}

export function getActiveMod(profile, mode) {
  if (!profile || !MOD_SPECS[mode]) return null;
  const sc = readStarCode(profile);
  const mod = sc.mods[mode];
  return mod && mod.enabled ? mod : null;
}

export function countActiveMods(profile) {
  const sc = readStarCode(profile);
  let n = 0;
  for (const id of MOD_TARGETS) if (sc.mods[id]?.enabled) n += 1;
  return n;
}

export function getPuzzleStarsTotal(profile) {
  const sc = readStarCode(profile);
  let stars = 0, cleared = 0;
  for (const v of Object.values(sc.puzzles)) {
    if (v > 0) {
      stars += v;
      cleared += 1;
    }
  }
  return { stars, maxStars: 48, cleared, totalStages: 16 };
}
