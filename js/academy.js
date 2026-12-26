import { CONFIG, AGE_BANDS, AGE_PRESETS } from './config.js';
import { PARTS, BASE_AVATAR } from './catalog.js';
import { Profile } from './profile.js';
import { readFunRecords, writeFunRecord } from './fun-games.js';
import { STARCODE_SAVE_KEY, MOD_TARGETS, MOD_SPECS, emptyStarCode, readStarCode, writeStarCode, getStudioSummary } from './game-mods.js';
import { PROGRESSION_SAVE_KEY, GUARDIAN_PETS, readProgression, writeProgression, getTotalMasteryStars, todayKey } from './progression.js';
import { CURRICULUM_SAVE_KEY, CURRICULUM_BANK, readCurriculum, writeCurriculum, shuffleQuestion } from './curriculum.js';

const FUN_KEY = 'uju.arcade.fun.v1';
export const ACADEMY_SAVE_KEY = 'uju-academy-v1';

export const CHILD_SLOTS = Object.freeze([
  { id: 0, name: '1호 대원', badge: '블루 스타', color: '#38bdf8' },
  { id: 1, name: '2호 대원', badge: '코랄 스타', color: '#f43f5e' },
  { id: 2, name: '3호 대원', badge: '민트 스타', color: '#10b981' },
]);

export const DAILY_LIMIT_OPTIONS = Object.freeze([0, 15, 30, 45]);

const COURSE_MODES = Object.freeze([
  { id: 'starcode', name: '우주의 코딩 공방' },
  { id: 'prism', name: '프리즘 레이저 미로' },
  { id: 'orbit', name: '중력 궤도 슬링샷' },
  { id: 'starrun', name: '우주의 별빛 런' },
  { id: 'merge', name: '행성 팡팡 머지' },
  { id: 'stairs', name: '블록 계단 점프' },
  { id: 'shooter', name: '은하 제트 슈팅' },
  { id: 'runner', name: '슈퍼 블록 런' },
  { id: 'breaker', name: '멀티볼 벽돌깨기' },
  { id: 'plaza', name: '우주 광장 도킹' },
  { id: 'survivor', name: '스타 서바이벌' },
  { id: 'battle', name: '다리 배틀 런' },
]);

// 6-Question Multi-Band Adaptive Placement Diagnostic (2 Easy + 2 Medium + 2 Advanced across 3 subjects)
const PLACEMENT_IDS = Object.freeze([
  'ko_78_01',
  'ma_78_07',
  'sc_910_01',
  'ko_910_14',
  'ma_11_13',
  'sc_11_01',
]);

const ALL_CURRICULUM_FLAT = Object.freeze([
  ...CURRICULUM_BANK['7-8'],
  ...CURRICULUM_BANK['9-10'],
  ...CURRICULUM_BANK['11'],
]);
const FLAT_INDEX_BY_ID = new Map(ALL_CURRICULUM_FLAT.map((q, idx) => [q.id, idx]));

const memAcademy = new WeakMap();
const unsavedPlayMap = new WeakMap();

function emptySlotMeta(dateStr = todayKey()) {
  return {
    placementDone: false,
    placementScore: 0,
    placementBand: '9-10',
    todayDate: dateStr,
    todayPlayMs: 0,
    course: {
      date: dateStr,
      step1Warmup: 0,
      step2Played: false,
      step3Wrap: 0,
      completed: false,
      claimed: false,
    },
    stampDates: [],
    snapshot: null,
  };
}

function emptyAcademy(dateStr = todayKey()) {
  return {
    activeSlot: 0,
    dailyLimitMin: 0,
    extraDate: dateStr,
    extraTodayMin: 0,
    slots: {
      0: emptySlotMeta(dateStr),
      1: emptySlotMeta(dateStr),
      2: emptySlotMeta(dateStr),
    },
  };
}

function normalizeSlotMeta(raw, dateStr) {
  const safeInt = (v, fb = 0) => (Number.isSafeInteger(v) && v >= 0 && v <= 1e9 ? v : fb);
  const base = emptySlotMeta(dateStr);
  if (!raw || typeof raw !== 'object') return base;
  base.placementDone = Boolean(raw.placementDone);
  base.placementScore = Math.min(6, safeInt(raw.placementScore));
  base.placementBand = AGE_BANDS.includes(raw.placementBand) ? raw.placementBand : '9-10';
  if (raw.todayDate === dateStr) {
    base.todayPlayMs = Math.min(86400000, safeInt(raw.todayPlayMs));
  }
  if (raw.course && raw.course.date === dateStr) {
    base.course = {
      date: dateStr,
      step1Warmup: Math.min(3, safeInt(raw.course.step1Warmup)),
      step2Played: Boolean(raw.course.step2Played),
      step3Wrap: Math.min(2, safeInt(raw.course.step3Wrap)),
      completed: Boolean(raw.course.completed),
      claimed: Boolean(raw.course.claimed),
    };
  }
  if (Array.isArray(raw.stampDates)) {
    const valid = [...new Set(raw.stampDates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
    base.stampDates = valid.slice(-21);
  }
  if (raw.snapshot && typeof raw.snapshot === 'object') {
    base.snapshot = {
      profile: typeof raw.snapshot.profile === 'string' ? raw.snapshot.profile : null,
      fun: typeof raw.snapshot.fun === 'string' ? raw.snapshot.fun : null,
      prog: typeof raw.snapshot.prog === 'string' ? raw.snapshot.prog : null,
      cur: typeof raw.snapshot.cur === 'string' ? raw.snapshot.cur : null,
      starcode: typeof raw.snapshot.starcode === 'string' ? raw.snapshot.starcode : null,
    };
  }
  return base;
}

function normalizeAcademy(parsed, dateStr = todayKey()) {
  const base = emptyAcademy(dateStr);
  if (!parsed || typeof parsed !== 'object') return base;
  if ([0, 1, 2].includes(parsed.activeSlot)) base.activeSlot = parsed.activeSlot;
  if (DAILY_LIMIT_OPTIONS.includes(parsed.dailyLimitMin)) base.dailyLimitMin = parsed.dailyLimitMin;
  if (parsed.extraDate === dateStr && Number.isSafeInteger(parsed.extraTodayMin) && parsed.extraTodayMin >= 0) {
    base.extraTodayMin = Math.min(240, parsed.extraTodayMin);
  }
  for (const id of [0, 1, 2]) {
    base.slots[id] = normalizeSlotMeta(parsed.slots?.[id], dateStr);
  }
  return base;
}

export function readAcademy(profile, dateStr = todayKey()) {
  if (!profile) return emptyAcademy(dateStr);
  try {
    if (profile.storage && typeof profile.storage.getItem === 'function') {
      const raw = profile.storage.getItem(ACADEMY_SAVE_KEY) || profile.storage.getItem(ACADEMY_SAVE_KEY + '.backup');
      if (raw && raw.length <= 131072) {
        const cached = memAcademy.get(profile);
        if (cached && cached.raw === raw && cached.dateStr === dateStr) return cached.data;
        const parsed = normalizeAcademy(JSON.parse(raw), dateStr);
        memAcademy.set(profile, { raw, dateStr, data: parsed });
        return parsed;
      }
    }
    const cached = memAcademy.get(profile);
    if (cached && cached.data) return cached.dateStr === dateStr ? cached.data : normalizeAcademy(cached.data, dateStr);
  } catch {
    // Clean fallback
  }
  return emptyAcademy(dateStr);
}

export function writeAcademy(profile, data, dateStr = todayKey()) {
  if (!profile || profile.writeProtected) return false;
  const clean = normalizeAcademy(data, dateStr);
  if (!profile.storage || typeof profile.storage.setItem !== 'function') {
    memAcademy.set(profile, { raw: null, dateStr, data: clean });
    return true;
  }
  try {
    const raw = JSON.stringify(clean);
    profile.storage.setItem(ACADEMY_SAVE_KEY, raw);
    try { profile.storage.setItem(ACADEMY_SAVE_KEY + '.backup', raw); } catch {}
    memAcademy.set(profile, { raw, dateStr, data: clean });
    return true;
  } catch {
    memAcademy.set(profile, { raw: null, dateStr, data: clean });
    return false;
  }
}

export function isPlayTimeExhausted(profile, dateStr = todayKey()) {
  const ac = readAcademy(profile, dateStr);
  if (ac.dailyLimitMin <= 0) return false;
  const effectiveLimitMin = ac.dailyLimitMin + ac.extraTodayMin;
  const totalTodayMs = ac.slots[ac.activeSlot].todayPlayMs + (unsavedPlayMap.get(profile) ?? 0);
  return totalTodayMs >= effectiveLimitMin * 60000;
}

export function getAcademyQuickKey(profile, dateStr = todayKey()) {
  const ac = readAcademy(profile, dateStr);
  const c = ac.slots[ac.activeSlot].course;
  return `${ac.activeSlot}:${ac.dailyLimitMin}:${c.step1Warmup}:${c.step2Played ? 1 : 0}:${c.step3Wrap}:${c.claimed ? 1 : 0}`;
}

export function recommendedCourseMode(dateStr = todayKey()) {
  let h = 0;
  for (let i = 0; i < dateStr.length; i++) h = (h * 31 + dateStr.charCodeAt(i)) >>> 0;
  return COURSE_MODES[h % COURSE_MODES.length];
}

export function getAcademyStatus(profile, dateStr = todayKey()) {
  const ac = readAcademy(profile, dateStr);
  const slotId = ac.activeSlot;
  const meta = ac.slots[slotId];
  const recMode = recommendedCourseMode(dateStr);
  const c = meta.course;
  const isDone = c.step1Warmup >= 3 && c.step2Played && c.step3Wrap >= 2;

  // Compute 7-day calendar row ending on dateStr
  const baseDate = new Date(dateStr + 'T12:00:00');
  const weekDays = ['일', '월', '화', '수', '목', '금', '토'];
  const stampSet = new Set(meta.stampDates);
  if (isDone) stampSet.add(dateStr);
  const weekStamps = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(baseDate.getTime() - offset * 86400000);
    const key = todayKey(d);
    weekStamps.push({
      date: key,
      dayLabel: weekDays[d.getDay()],
      stamped: stampSet.has(key),
      isToday: offset === 0,
    });
  }

  let streak = 0;
  for (let offset = 0; offset < 21; offset++) {
    const d = new Date(baseDate.getTime() - offset * 86400000);
    if (stampSet.has(todayKey(d))) streak += 1;
    else if (offset > 0) break;
  }

  const effectiveLimitMin = ac.dailyLimitMin > 0 ? ac.dailyLimitMin + ac.extraTodayMin : 0;
  const totalTodayMs = meta.todayPlayMs + (unsavedPlayMap.get(profile) ?? 0);
  const remainingMin = effectiveLimitMin > 0 ? Math.max(0, Math.ceil((effectiveLimitMin * 60000 - totalTodayMs) / 60000)) : null;
  const timeLimitReached = effectiveLimitMin > 0 && totalTodayMs >= effectiveLimitMin * 60000;

  return {
    activeSlot: slotId,
    slotInfo: CHILD_SLOTS[slotId],
    placementDone: meta.placementDone,
    placementScore: meta.placementScore,
    placementBand: meta.placementBand,
    dailyLimitMin: ac.dailyLimitMin,
    extraTodayMin: ac.extraTodayMin,
    effectiveLimitMin,
    todayPlayMin: Math.floor(totalTodayMs / 60000),
    remainingMin,
    timeLimitReached,
    course: {
      ...c,
      completed: isDone,
      claimable: isDone && !c.claimed,
      recommendedMode: recMode,
      nextPhase: !c.step1Warmup || c.step1Warmup < 3 ? 'warmup' : !c.step2Played ? 'play' : c.step3Wrap < 2 ? 'wrap' : !c.claimed ? 'claim' : 'done',
    },
    weekStamps,
    streak,
  };
}

// ============================================================================
// 1. 3-Child Multi-Profile Slot Switcher
// ============================================================================
export function switchChildSlot(profile, arcade, nextSlot, dateStr = todayKey()) {
  if (!profile || ![0, 1, 2].includes(nextSlot)) return false;
  const ac = readAcademy(profile, dateStr);
  if (ac.activeSlot === nextSlot) return true;

  // Flush any buffered play time onto current slot before switching
  const bufferedMs = unsavedPlayMap.get(profile) ?? 0;
  if (bufferedMs > 0) {
    ac.slots[ac.activeSlot].todayPlayMs = Math.min(86400000, ac.slots[ac.activeSlot].todayPlayMs + Math.round(bufferedMs));
    unsavedPlayMap.set(profile, 0);
  }

  const st = profile.storage;
  const parentAuth = { ...profile.data.parent };
  const settingsKeep = { bgm: profile.data.settings.bgm, sfx: profile.data.settings.sfx, sound: profile.data.settings.sound, haptics: profile.data.settings.haptics };
  const prevSc = readStarCode(profile);
  const mergeFamilyStarCode = (baseSc) => {
    const merged = { ...emptyStarCode(), ...(baseSc || {}) };
    const prevPass = prevSc.pass || {};
    const curPass = merged.pass || {};
    merged.pass = {
      trialMode: Boolean(prevPass.trialMode || curPass.trialMode),
      unlocked: Boolean(prevPass.unlocked || curPass.unlocked),
      source: prevPass.unlocked ? (prevPass.source || 'play_billing') : (curPass.source || prevPass.source || 'included'),
    };
    for (const labKey of ['customPuzzle', 'customPrism', 'customOrbit']) {
      if (!merged[labKey]?.verified && prevSc[labKey]?.verified) {
        merged[labKey] = { ...JSON.parse(JSON.stringify(prevSc[labKey])), imported: true };
      }
    }
    return merged;
  };

  // Save current slot's storage documents into vault
  profile.save();
  ac.slots[ac.activeSlot].snapshot = {
    profile: st?.getItem?.(CONFIG.arcade.storageKey) ?? JSON.stringify(profile.data),
    fun: st?.getItem?.(FUN_KEY) ?? JSON.stringify(readFunRecords(profile)),
    prog: st?.getItem?.(PROGRESSION_SAVE_KEY) ?? JSON.stringify(readProgression(profile, dateStr)),
    cur: st?.getItem?.(CURRICULUM_SAVE_KEY) ?? JSON.stringify(readCurriculum(profile)),
    starcode: st?.getItem?.(STARCODE_SAVE_KEY) ?? JSON.stringify(prevSc),
  };

  ac.activeSlot = nextSlot;
  const targetSnap = ac.slots[nextSlot].snapshot;

  if (targetSnap && targetSnap.profile) {
    if (st?.setItem) {
      st.setItem(CONFIG.arcade.storageKey, targetSnap.profile);
      try { st.setItem(CONFIG.arcade.storageKey + '.backup', targetSnap.profile); } catch {}
      if (targetSnap.fun) { st.setItem(FUN_KEY, targetSnap.fun); try { st.setItem(FUN_KEY + '.backup', targetSnap.fun); } catch {} }
    }
    profile.read(targetSnap.profile);
    profile.data.parent = parentAuth;
    profile.save();
    if (targetSnap.prog) { try { writeProgression(profile, JSON.parse(targetSnap.prog), dateStr); } catch {} }
    if (targetSnap.cur) { try { writeCurriculum(profile, JSON.parse(targetSnap.cur)); } catch {} }
    if (targetSnap.starcode) {
      try { writeStarCode(profile, mergeFamilyStarCode(JSON.parse(targetSnap.starcode))); }
      catch { writeStarCode(profile, mergeFamilyStarCode(emptyStarCode())); }
    } else {
      writeStarCode(profile, mergeFamilyStarCode(emptyStarCode()));
    }
    if (!st?.setItem && targetSnap.fun) {
      try {
        const parsedFun = JSON.parse(targetSnap.fun);
        for (const [k, v] of Object.entries(parsedFun)) {
          if (v && typeof v === 'object') writeFunRecord(profile, k, v);
        }
      } catch {}
    }
  } else {
    // Brand-new child slot: clean slate while inheriting family PIN, Family Pass, verified family challenges & sound preferences
    const freshProfile = {
      version: CONFIG.arcade.storageVersion,
      coins: 0,
      equipped: { ...BASE_AVATAR },
      owned: Object.values(BASE_AVATAR),
      progress: {},
      activeRun: null,
      stats: { playMs: 0, brakes: 0, brakeWins: 0, gates: 0, gateWins: 0, sentences: 0, missions: 0, missionWins: 0 },
      settings: { ...settingsKeep, ageBand: '9-10' },
      parent: parentAuth,
    };
    const serialized = JSON.stringify(freshProfile);
    if (st?.setItem) {
      st.setItem(CONFIG.arcade.storageKey, serialized);
      try { st.setItem(CONFIG.arcade.storageKey + '.backup', serialized); } catch {}
      const emptyF = JSON.stringify({ merge: { best: 0, maxMerges: 0, maxTier: 0 }, breaker: { best: 0, maxWave: 1 }, shooter: { best: 0, maxWave: 1 }, survivor: { best: 0, maxLevel: 1, eliteKills: 0 }, stairs: { bestStep: 0 }, cog: {}, literacy: { wins: 0, total: 0 }, guides: {} });
      st.setItem(FUN_KEY, emptyF);
      try { st.setItem(FUN_KEY + '.backup', emptyF); } catch {}
    }
    profile.read(serialized);
    profile.save();
    writeProgression(profile, { ownedPets: ['none', 'pico'], activePet: 'none', daily: { date: dateStr } }, dateStr);
    writeCurriculum(profile, { mastered: [], wrongQueue: [], subjectFilter: 'all', stats: {} });
    writeStarCode(profile, mergeFamilyStarCode(emptyStarCode()));
  }

  writeAcademy(profile, ac, dateStr);

  if (arcade) {
    arcade.syncFromProfile?.();
    arcade.applyAgeBand?.();
  }
  return true;
}

// ============================================================================
// 2. 6-Question Placement Test (초기 레벨 진단 평가)
// ============================================================================
export function buildPlacementQuestions(random = Math.random) {
  return PLACEMENT_IDS.map(id => {
    const raw = ALL_CURRICULUM_FLAT.find(q => q.id === id) ?? ALL_CURRICULUM_FLAT[0];
    return shuffleQuestion(raw, random, { isReview: false });
  });
}

export function completePlacementTest(profile, arcade, correctCount, dateStr = todayKey()) {
  if (!profile) return null;
  const ac = readAcademy(profile, dateStr);
  const meta = ac.slots[ac.activeSlot];
  const firstTime = !meta.placementDone;
  const band = correctCount >= 5 ? '11' : correctCount >= 3 ? '9-10' : '7-8';

  meta.placementDone = true;
  meta.placementScore = Math.max(0, Math.min(6, correctCount));
  meta.placementBand = band;
  writeAcademy(profile, ac, dateStr);

  profile.setAgeBand(band);
  arcade?.applyAgeBand?.();
  const rewardCoins = firstTime ? 100 : 20;
  profile.credit(rewardCoins);

  return {
    band,
    preset: AGE_PRESETS[band],
    score: meta.placementScore,
    rewardCoins,
    firstTime,
  };
}

// ============================================================================
// 3. Daily 3-Step Guided Course & Weekly Stamp Board
// ============================================================================
export function recordCourseStep(profile, kind, mode = '', dateStr = todayKey()) {
  if (!profile || profile.writeProtected) return false;
  const ac = readAcademy(profile, dateStr);
  const meta = ac.slots[ac.activeSlot];
  const c = meta.course;
  const rec = recommendedCourseMode(dateStr);

  if (kind === 'warmup') {
    c.step1Warmup = Math.min(3, c.step1Warmup + 1);
  } else if (kind === 'play') {
    if (!mode || mode === rec.id) c.step2Played = true;
  } else if (kind === 'wrap') {
    c.step3Wrap = Math.min(2, c.step3Wrap + 1);
  } else {
    return false;
  }

  if (c.step1Warmup >= 3 && c.step2Played && c.step3Wrap >= 2) {
    c.completed = true;
    if (!meta.stampDates.includes(dateStr)) meta.stampDates.push(dateStr);
  }
  return writeAcademy(profile, ac, dateStr);
}

export function claimDailyCourseReward(profile, dateStr = todayKey()) {
  if (!profile || profile.writeProtected) return 0;
  const ac = readAcademy(profile, dateStr);
  const meta = ac.slots[ac.activeSlot];
  const c = meta.course;
  if (!(c.step1Warmup >= 3 && c.step2Played && c.step3Wrap >= 2) || c.claimed) return 0;
  c.completed = true;
  c.claimed = true;
  if (!meta.stampDates.includes(dateStr)) meta.stampDates.push(dateStr);
  writeAcademy(profile, ac, dateStr);
  return profile.credit(120);
}

// ============================================================================
// 4. Daily Play-Time Guard & Parent Extension
// ============================================================================
export function cycleDailyLimit(profile, dateStr = todayKey()) {
  if (!profile) return 0;
  const ac = readAcademy(profile, dateStr);
  const idx = DAILY_LIMIT_OPTIONS.indexOf(ac.dailyLimitMin);
  ac.dailyLimitMin = DAILY_LIMIT_OPTIONS[(idx + 1) % DAILY_LIMIT_OPTIONS.length];
  writeAcademy(profile, ac, dateStr);
  return ac.dailyLimitMin;
}

export function grantExtraPlayTime(profile, minutes = 15, dateStr = todayKey()) {
  if (!profile || !Number.isSafeInteger(minutes) || minutes <= 0) return 0;
  const ac = readAcademy(profile, dateStr);
  ac.extraDate = dateStr;
  ac.extraTodayMin = Math.min(240, ac.extraTodayMin + minutes);
  writeAcademy(profile, ac, dateStr);
  return ac.extraTodayMin;
}

export function addDailyPlayTime(profile, ms, forceFlush = false, dateStr = todayKey()) {
  if (!profile || profile.writeProtected || !Number.isFinite(ms) || ms < 0) return false;
  const pending = (unsavedPlayMap.get(profile) ?? 0) + ms;
  unsavedPlayMap.set(profile, pending);
  if (pending <= 0 || (!forceFlush && pending < 5000)) return false;
  const ac = readAcademy(profile, dateStr);
  const meta = ac.slots[ac.activeSlot];
  meta.todayDate = dateStr;
  meta.todayPlayMs = Math.min(86400000, meta.todayPlayMs + Math.round(pending));
  unsavedPlayMap.set(profile, 0);
  return writeAcademy(profile, ac, dateStr);
}

// ============================================================================
// 5. Device-Transfer Backup Code (CRC-32 + Compact 270-Bit Curriculum Bitmask)
// ============================================================================
function crc32Hex(str) {
  let crc = 0xffffffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) & 0xff;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const bin = atob(pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(pad, 'base64'));
}

function createMemoryStorage(seed = {}) {
  const map = new Map();
  for (const [k, v] of Object.entries(seed)) {
    if (typeof v === 'string') map.set(k, v);
  }
  return {
    getItem: k => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
  };
}

function packSlotPayload(slotProfile, meta, dateStr) {
  const fun = readFunRecords(slotProfile);
  const prog = readProgression(slotProfile, dateStr);
  const cur = readCurriculum(slotProfile);

  let ownedMask = 0;
  PARTS.forEach((p, idx) => {
    if (slotProfile.data.owned.includes(p.id)) ownedMask |= 1 << idx;
  });
  const eqIdx = ['head', 'body', 'back'].map(slot => Math.max(0, PARTS.findIndex(p => p.id === slotProfile.data.equipped[slot])));

  let petMask = 0;
  GUARDIAN_PETS.forEach((p, idx) => {
    if (prog.ownedPets.includes(p.id)) petMask |= 1 << idx;
  });
  const activePetIdx = Math.max(0, GUARDIAN_PETS.findIndex(p => p.id === prog.activePet));

  const bitBytes = new Uint8Array(34);
  for (const id of cur.mastered) {
    const idx = FLAT_INDEX_BY_ID.get(id);
    if (idx !== undefined) bitBytes[idx >> 3] |= 1 << (idx & 7);
  }

  const wrongCompact = cur.wrongQueue.slice(0, 16).map(w => [FLAT_INDEX_BY_ID.get(w.id) ?? -1, w.misses]).filter(x => x[0] >= 0);
  const pr = slotProfile.data.progress ?? {};
  const st0 = slotProfile.data.stats ?? {};

  return {
    c: slotProfile.coins,
    b: slotProfile.ageBand,
    o: ownedMask,
    e: eqIdx,
    p: [petMask, activePetIdx],
    m: toBase64Url(bitBytes),
    w: wrongCompact,
    rc: cur.stats.reviewClears,
    f: [
      fun.merge.best, fun.merge.maxTier,
      fun.breaker.best, fun.breaker.maxWave,
      fun.shooter.best, fun.shooter.maxWave,
      fun.survivor.best, fun.survivor.maxLevel,
      fun.stairs.bestStep,
      pr.battle?.cleared ?? 0,
      pr.runner?.cleared ?? 0,
      pr.plaza?.cleared ?? 0,
      fun.starrun?.best ?? 0,
      fun.starrun?.maxConstellations ?? 0,
      fun.starcode?.bestStars ?? 0,
      fun.starcode?.clearedStages ?? 0,
      fun.starcode?.modsCreated ?? 0,
      fun.prism?.bestStars ?? 0,
      fun.prism?.clearedStages ?? 0,
      fun.prism?.customVerified ?? 0,
      fun.orbit?.bestStars ?? 0,
      fun.orbit?.clearedStages ?? 0,
      fun.orbit?.customVerified ?? 0,
    ],
    hr: [
      pr.battle?.harbor?.rescued ?? 0,
      pr.stairs?.cleared ?? 0,
      pr.battle?.harbor?.route ?? 0,
      fun.merge?.maxMerges ?? 0,
      fun.survivor?.eliteKills ?? 0,
    ],
    cg: [
      fun.cog?.inhibitWins ?? 0, fun.cog?.inhibitTotal ?? 0,
      fun.cog?.patternWins ?? 0, fun.cog?.patternTotal ?? 0,
      fun.cog?.memoryWins ?? 0, fun.cog?.memoryTotal ?? 0,
      fun.cog?.planWins ?? 0, fun.cog?.planTotal ?? 0,
      fun.literacy?.wins ?? 0, fun.literacy?.total ?? 0,
    ],
    ps: [
      st0.playMs ?? 0, st0.brakes ?? 0, st0.brakeWins ?? 0,
      st0.gates ?? 0, st0.gateWins ?? 0, st0.sentences ?? 0,
      st0.missions ?? 0, st0.missionWins ?? 0,
    ],
    sc: readStarCode(slotProfile),
    st: (meta.stampDates ?? []).slice(-7),
    pl: meta.placementDone ? [meta.placementScore, meta.placementBand] : null,
    cs: [meta.course.date, meta.course.step1Warmup, meta.course.step2Played ? 1 : 0, meta.course.step3Wrap, meta.course.claimed ? 1 : 0],
  };
}

function applySlotPayload(targetProfile, decoded, meta, dateStr) {
  targetProfile.data.coins = Math.min(CONFIG.arcade.maxCoins, decoded.c);
  if (AGE_BANDS.includes(decoded.b)) targetProfile.data.settings.ageBand = decoded.b;
  const restoredOwned = new Set(Object.values(BASE_AVATAR));
  PARTS.forEach((p, idx) => {
    if (decoded.o & (1 << idx)) restoredOwned.add(p.id);
  });
  targetProfile.data.owned = [...restoredOwned];
  ['head', 'body', 'back'].forEach((slot, sIdx) => {
    const candidate = PARTS[decoded.e?.[sIdx]];
    if (candidate && candidate.slot === slot && restoredOwned.has(candidate.id)) {
      targetProfile.data.equipped[slot] = candidate.id;
    } else {
      targetProfile.data.equipped[slot] = BASE_AVATAR[slot];
    }
  });
  targetProfile._palette = null;

  if (Array.isArray(decoded.f) && decoded.f.length >= 12) {
    const f = decoded.f.map(n => (Number.isSafeInteger(n) && n >= 0 ? n : 0));
    targetProfile.data.progress.battle.cleared = Math.min(3, f[9]);
    targetProfile.data.progress.runner.cleared = f[10];
    targetProfile.data.progress.plaza.cleared = f[11];
    writeFunRecord(targetProfile, 'merge', { best: f[0], maxTier: f[1] });
    writeFunRecord(targetProfile, 'breaker', { best: f[2], maxWave: Math.max(1, f[3]) });
    writeFunRecord(targetProfile, 'shooter', { best: f[4], maxWave: Math.max(1, f[5]) });
    writeFunRecord(targetProfile, 'survivor', { best: f[6], maxLevel: Math.max(1, f[7]) });
    writeFunRecord(targetProfile, 'stairs', { best: f[8], bestStep: f[8] });
    if (f.length >= 14) writeFunRecord(targetProfile, 'starrun', { best: f[12], maxConstellations: f[13] });
    if (f.length >= 23) {
      writeFunRecord(targetProfile, 'starcode', { bestStars: f[14], clearedStages: f[15], modsCreated: f[16] });
      writeFunRecord(targetProfile, 'prism', { bestStars: f[17], clearedStages: f[18], customVerified: f[19] });
      writeFunRecord(targetProfile, 'orbit', { bestStars: f[20], clearedStages: f[21], customVerified: f[22] });
    }
  }
  if (Array.isArray(decoded.hr)) {
    const hr = decoded.hr.map(n => (Number.isSafeInteger(n) && n >= 0 ? n : 0));
    targetProfile.data.progress.battle.harbor = {
      ...(targetProfile.data.progress.battle.harbor ?? {}),
      rescued: hr[0] & 7,
      route: hr[2] === 1 ? 1 : 0,
    };
    targetProfile.data.progress.stairs.cleared = hr[1];
    if (hr[3] > 0) writeFunRecord(targetProfile, 'merge', { maxMerges: hr[3] });
    if (hr[4] > 0) writeFunRecord(targetProfile, 'survivor', { eliteKills: hr[4] });
  }
  if (Array.isArray(decoded.cg) && decoded.cg.length >= 8) {
    const cg = decoded.cg.map(n => (Number.isSafeInteger(n) && n >= 0 ? n : 0));
    writeFunRecord(targetProfile, 'cog', {
      inhibitTotal: cg[1], inhibitWins: Math.min(cg[0], cg[1]),
      patternTotal: cg[3], patternWins: Math.min(cg[2], cg[3]),
      memoryTotal: cg[5], memoryWins: Math.min(cg[4], cg[5]),
      planTotal: cg[7], planWins: Math.min(cg[6], cg[7]),
    });
    if (cg.length >= 10) {
      writeFunRecord(targetProfile, 'literacy', { total: cg[9], wins: Math.min(cg[8], cg[9]) });
    }
  }
  if (Array.isArray(decoded.ps) && decoded.ps.length >= 8) {
    const ps = decoded.ps.map(n => (Number.isSafeInteger(n) && n >= 0 ? n : 0));
    ['playMs', 'brakes', 'brakeWins', 'gates', 'gateWins', 'sentences', 'missions', 'missionWins'].forEach((k, idx) => {
      targetProfile.data.stats[k] = ps[idx];
    });
  }
  if (decoded.sc && typeof decoded.sc === 'object') {
    writeStarCode(targetProfile, decoded.sc);
    const cleanSc = readStarCode(targetProfile);
    const sumFn = obj => Object.values(obj ?? {}).reduce((a, v) => a + (v > 0 ? v : 0), 0);
    const cntFn = obj => Object.values(obj ?? {}).filter(v => v > 0).length;
    writeFunRecord(targetProfile, 'starcode', {
      bestStars: sumFn(cleanSc.puzzles),
      clearedStages: cntFn(cleanSc.puzzles),
      modsCreated: Object.values(cleanSc.mods).filter(m => m?.enabled && !m?.imported).length,
    });
    writeFunRecord(targetProfile, 'prism', {
      bestStars: sumFn(cleanSc.prismPuzzles),
      clearedStages: cntFn(cleanSc.prismPuzzles),
      customVerified: cleanSc.customPrism?.verified && !cleanSc.customPrism?.imported ? 1 : 0,
    });
    writeFunRecord(targetProfile, 'orbit', {
      bestStars: sumFn(cleanSc.orbitPuzzles),
      clearedStages: cntFn(cleanSc.orbitPuzzles),
      customVerified: cleanSc.customOrbit?.verified && !cleanSc.customOrbit?.imported ? 1 : 0,
    });
  }
  targetProfile.save();

  const curProg = readProgression(targetProfile, dateStr);
  const petOwned = new Set(['none', 'pico']);
  GUARDIAN_PETS.forEach((p, idx) => {
    if ((decoded.p?.[0] ?? 0) & (1 << idx)) petOwned.add(p.id);
  });
  curProg.ownedPets = [...petOwned];
  const petCand = GUARDIAN_PETS[decoded.p?.[1] ?? 0];
  curProg.activePet = petCand && petOwned.has(petCand.id) ? petCand.id : 'none';
  writeProgression(targetProfile, curProg, dateStr);

  const curData = readCurriculum(targetProfile);
  const bitBytes = fromBase64Url(decoded.m ?? '');
  const masteredIds = [];
  for (let idx = 0; idx < ALL_CURRICULUM_FLAT.length; idx++) {
    if ((bitBytes[idx >> 3] ?? 0) & (1 << (idx & 7))) {
      masteredIds.push(ALL_CURRICULUM_FLAT[idx].id);
    }
  }
  curData.mastered = masteredIds;
  if (Array.isArray(decoded.w)) {
    curData.wrongQueue = decoded.w
      .filter(pair => Array.isArray(pair) && ALL_CURRICULUM_FLAT[pair[0]])
      .map(([qIdx, misses]) => ({ id: ALL_CURRICULUM_FLAT[qIdx].id, due: 1, misses: Math.max(1, misses | 0) }));
  }
  if (Number.isSafeInteger(decoded.rc) && decoded.rc >= 0) curData.stats.reviewClears = decoded.rc;
  writeCurriculum(targetProfile, curData);

  if (Array.isArray(decoded.st)) {
    meta.stampDates = [...new Set(decoded.st.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(-21);
  }
  if (Array.isArray(decoded.cs) && decoded.cs[0] === dateStr) {
    meta.course.date = dateStr;
    meta.course.step1Warmup = Math.min(3, Math.max(0, decoded.cs[1] | 0));
    meta.course.step2Played = Boolean(decoded.cs[2]);
    meta.course.step3Wrap = Math.min(2, Math.max(0, decoded.cs[3] | 0));
    meta.course.claimed = Boolean(decoded.cs[4]);
    meta.course.completed = meta.course.step1Warmup >= 3 && meta.course.step2Played && meta.course.step3Wrap >= 2;
    if (meta.course.completed && !meta.stampDates.includes(dateStr)) meta.stampDates.push(dateStr);
  }
  if (Array.isArray(decoded.pl)) {
    meta.placementDone = true;
    meta.placementScore = Math.min(6, Math.max(0, decoded.pl[0] | 0));
    if (AGE_BANDS.includes(decoded.pl[1])) meta.placementBand = decoded.pl[1];
  }
  return masteredIds.length;
}

const sibSummaryCache = new Map();

export function getFamilySummary(profile, dateStr = todayKey()) {
  const ac = readAcademy(profile, dateStr);
  const summarize = (slotProfile, sid, active) => {
    const cur = readCurriculum(slotProfile);
    const st = getStudioSummary(slotProfile);
    const masteryStars = getTotalMasteryStars(slotProfile).total;
    const playMin = Math.floor((slotProfile?.data?.stats?.playMs ?? 0) / 60000);
    return {
      id: sid,
      name: CHILD_SLOTS[sid].name,
      active,
      playMin,
      mastered: Array.isArray(cur?.mastered) ? cur.mastered.length : 0,
      stars: st.totalStars,
      masteryStars,
      coins: slotProfile?.coins ?? 0,
    };
  };
  const slots = [0, 1, 2].map(sid => {
    if (sid === ac.activeSlot && profile) return summarize(profile, sid, true);
    const snap = ac.slots[sid]?.snapshot;
    if (snap?.profile) {
      const cacheKey = `${sid}|${snap.profile.length}|${snap.fun ?? ''}|${snap.cur ?? ''}|${snap.starcode ?? ''}`;
      const hit = sibSummaryCache.get(cacheKey);
      if (hit) return hit;
      try {
        const sibProfile = new Profile(createMemoryStorage({
          [CONFIG.arcade.storageKey]: snap.profile,
          [FUN_KEY]: snap.fun,
          [PROGRESSION_SAVE_KEY]: snap.prog,
          [CURRICULUM_SAVE_KEY]: snap.cur,
          [STARCODE_SAVE_KEY]: snap.starcode,
        }));
        const res = summarize(sibProfile, sid, false);
        if (sibSummaryCache.size > 24) sibSummaryCache.clear();
        sibSummaryCache.set(cacheKey, res);
        return res;
      } catch {
        // Fallback safely if inactive snapshot is malformed
      }
    }
    return { id: sid, name: CHILD_SLOTS[sid].name, active: false, playMin: 0, mastered: 0, stars: 0, masteryStars: 0, coins: 0 };
  });
  const totalStars = slots.reduce((sum, s) => sum + s.stars, 0);
  const totalMasteryStars = slots.reduce((sum, s) => sum + s.masteryStars, 0);
  const totalMastered = slots.reduce((sum, s) => sum + s.mastered, 0);
  const totalPlayMin = slots.reduce((sum, s) => sum + s.playMin, 0);
  const activeChildren = Math.max(1, slots.filter(s => s.active || s.masteryStars > 0 || s.stars > 0 || s.mastered > 0 || s.playMin > 0).length);
  return { slots, totalStars, totalMasteryStars, totalMastered, totalPlayMin, activeChildren };
}

export function exportBackupCode(profile, dateStr = todayKey()) {
  if (!profile) return '';
  const ac = readAcademy(profile, dateStr);
  const activeMeta = ac.slots[ac.activeSlot];
  const payloadObj = {
    v: 1,
    ...packSlotPayload(profile, activeMeta, dateStr),
    as: ac.activeSlot,
    dl: ac.dailyLimitMin,
  };

  const sib = {};
  for (const sid of [0, 1, 2]) {
    if (sid === ac.activeSlot) continue;
    const sMeta = ac.slots[sid];
    if (!sMeta?.snapshot?.profile) continue;
    try {
      const mem = createMemoryStorage({
        [CONFIG.arcade.storageKey]: sMeta.snapshot.profile,
        [FUN_KEY]: sMeta.snapshot.fun,
        [PROGRESSION_SAVE_KEY]: sMeta.snapshot.prog,
        [CURRICULUM_SAVE_KEY]: sMeta.snapshot.cur,
        [STARCODE_SAVE_KEY]: sMeta.snapshot.starcode,
      });
      const sibProfile = new Profile(mem);
      sib[sid] = packSlotPayload(sibProfile, sMeta, dateStr);
    } catch {
      // Skip corrupted sibling vault entry safely without blocking active backup
    }
  }
  if (Object.keys(sib).length > 0) payloadObj.sib = sib;

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const body = toBase64Url(jsonBytes);
  const sum = crc32Hex(body);
  return `UJU1.${body}.${sum}`;
}

export function importBackupCode(profile, arcade, rawCode, dateStr = todayKey()) {
  if (!profile || profile.writeProtected || typeof rawCode !== 'string') {
    return { ok: false, message: '백업 코드를 입력해 주세요' };
  }
  const trimmed = rawCode.trim();
  if (trimmed.length > 32768) {
    return { ok: false, message: '허용 크기를 초과한 백업 코드예요' };
  }
  if (trimmed.startsWith('UJP1.')) {
    return importChallengeCode(profile, trimmed);
  }
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== 'UJU1') {
    return { ok: false, message: 'UJU1(세이브) 또는 UJP1(자작 문제) 올바른 코드가 아니에요' };
  }
  const [, body, sum] = parts;
  if (!body || crc32Hex(body) !== sum.toUpperCase()) {
    return { ok: false, message: '코드 일부가 누락되었거나 오타가 있어요' };
  }

  try {
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    if (!decoded || decoded.v !== 1 || !Number.isSafeInteger(decoded.c) || decoded.c < 0) {
      return { ok: false, message: '지원하지 않는 백업 형식이에요' };
    }

    const parentAuth = { ...profile.data.parent };
    const settingsKeep = {
      bgm: profile.data.settings.bgm,
      sfx: profile.data.settings.sfx,
      sound: profile.data.settings.sound,
      haptics: profile.data.settings.haptics,
    };

    const ac = readAcademy(profile, dateStr);
    if ([0, 1, 2].includes(decoded.as)) ac.activeSlot = decoded.as;
    if (DAILY_LIMIT_OPTIONS.includes(decoded.dl)) ac.dailyLimitMin = decoded.dl;

    const activeMeta = emptySlotMeta(dateStr);
    const masteredCount = applySlotPayload(profile, decoded, activeMeta, dateStr);
    profile.data.parent = parentAuth;
    profile.save();
    ac.slots[ac.activeSlot] = activeMeta;

    if (decoded.sib && typeof decoded.sib === 'object') {
      for (const sid of [0, 1, 2]) {
        if (sid === ac.activeSlot) continue;
        const sibRaw = decoded.sib[sid] ?? decoded.sib[String(sid)];
        const sibMeta = emptySlotMeta(dateStr);
        if (sibRaw && typeof sibRaw === 'object' && Number.isSafeInteger(sibRaw.c) && sibRaw.c >= 0) {
          const sibMem = createMemoryStorage();
          const sibProfile = new Profile(sibMem);
          sibProfile.data.settings = { ...sibProfile.data.settings, ...settingsKeep };
          sibProfile.data.parent = parentAuth;
          applySlotPayload(sibProfile, sibRaw, sibMeta, dateStr);
          sibProfile.data.parent = parentAuth;
          sibProfile.save();
          sibMeta.snapshot = {
            profile: sibMem.getItem(CONFIG.arcade.storageKey),
            fun: sibMem.getItem(FUN_KEY),
            prog: sibMem.getItem(PROGRESSION_SAVE_KEY),
            cur: sibMem.getItem(CURRICULUM_SAVE_KEY),
            starcode: sibMem.getItem(STARCODE_SAVE_KEY),
          };
        }
        ac.slots[sid] = sibMeta;
      }
    }
    writeAcademy(profile, ac, dateStr);

    arcade?.syncFromProfile?.();
    arcade?.applyAgeBand?.();
    const sibCount = decoded.sib && typeof decoded.sib === 'object' ? Object.keys(decoded.sib).length : 0;
    const famNote = sibCount > 0 ? ` (가족 대원 ${sibCount + 1}명 전체 복구)` : '';
    return { ok: true, message: `복원 완료! 코인 ${profile.coins} · 도감 ${masteredCount}/270 복구됨${famNote}` };
  } catch {
    return { ok: false, message: '백업 코드를 해석할 수 없어요' };
  }
}

// ============================================================================
// 6. COPPA-Safe Deterministic Custom Puzzle Challenge Code (UJP1.<base64url>.<crc32>)
// ============================================================================
export function exportChallengeCode(profile) {
  if (!profile) {
    return { ok: false, code: '', count: 0, kinds: [], message: '프로필을 찾을 수 없어요' };
  }
  const sc = readStarCode(profile);
  const payload = { v: 1 };
  const kinds = [];
  if (sc.customPuzzle?.verified && !sc.customPuzzle?.imported) { payload.c = sc.customPuzzle; kinds.push('코딩'); }
  if (sc.customPrism?.verified && !sc.customPrism?.imported) { payload.p = sc.customPrism; kinds.push('광학'); }
  if (sc.customOrbit?.verified && !sc.customOrbit?.imported) { payload.o = sc.customOrbit; kinds.push('궤도'); }
  const remixes = {};
  for (const id of MOD_TARGETS) {
    const mod = sc.mods?.[id];
    if (mod?.enabled && !mod?.imported) {
      remixes[id] = { g: mod.grid, r: mod.rules };
      kinds.push(MOD_SPECS[id].name);
    }
  }
  if (Object.keys(remixes).length > 0) payload.m = remixes;
  if (kinds.length === 0) {
    return { ok: false, code: '', count: 0, kinds: [], message: '먼저 코딩·광학·궤도 연구소 출제 인증 또는 5종 게임 재설계를 가동해 주세요' };
  }
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const body = toBase64Url(jsonBytes);
  const sum = crc32Hex(body);
  return {
    ok: true,
    code: `UJP1.${body}.${sum}`,
    count: kinds.length,
    kinds,
    message: `내가 만든 챌린지 ${kinds.length}종(${kinds.join('·')}) 코드가 준비되었어요!`,
  };
}

export function importChallengeCode(profile, rawCode) {
  if (!profile || profile.writeProtected || typeof rawCode !== 'string') {
    return { ok: false, message: '자작 문제 코드를 입력해 주세요' };
  }
  const trimmed = rawCode.trim();
  if (trimmed.length > 4096) {
    return { ok: false, message: '허용 크기를 초과한 코드예요' };
  }
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== 'UJP1') {
    return { ok: false, message: 'UJP1로 시작하는 올바른 자작 문제 코드가 아니에요' };
  }
  const [, body, sum] = parts;
  if (!body || crc32Hex(body) !== sum.toUpperCase()) {
    return { ok: false, message: '코드 일부가 누락되었거나 오타가 있어요' };
  }
  try {
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    if (!decoded || decoded.v !== 1 || typeof decoded !== 'object') {
      return { ok: false, message: '지원하지 않는 자작 문제 형식이에요' };
    }
    const nextSc = readStarCode(profile);
    const loaded = [];
    const modes = [];
    if (decoded.c && typeof decoded.c === 'object' && decoded.c.verified === true) {
      nextSc.customPuzzle = { ...decoded.c, verified: true, imported: true };
      loaded.push('코딩 내문제');
      modes.push('starcode');
    }
    if (decoded.p && typeof decoded.p === 'object' && decoded.p.verified === true) {
      nextSc.customPrism = { ...decoded.p, verified: true, imported: true };
      loaded.push('프리즘 내실험실');
      modes.push('prism');
    }
    if (decoded.o && typeof decoded.o === 'object' && decoded.o.verified === true) {
      nextSc.customOrbit = { ...decoded.o, verified: true, imported: true };
      loaded.push('궤도 내우주실');
      modes.push('orbit');
    }
    if (decoded.m && typeof decoded.m === 'object' && !Array.isArray(decoded.m)) {
      for (const id of MOD_TARGETS) {
        if (!Object.prototype.hasOwnProperty.call(decoded.m, id)) continue;
        const rm = decoded.m[id];
        const spec = MOD_SPECS[id];
        if (!rm || typeof rm !== 'object') continue;
        const grid = Array.isArray(rm.g) ? rm.g : rm.grid;
        const rules = Array.isArray(rm.r) ? rm.r : rm.rules;
        if (!Array.isArray(grid) || grid.length !== spec.cols * spec.rows || !Array.isArray(rules) || rules.length !== 3) continue;
        const maxB = Math.max(...spec.brushes.map(b => b.id));
        if (!grid.every(v => Number.isInteger(v) && v >= 0 && v <= maxB) || !rules.every(v => Number.isInteger(v) && v >= 0 && v <= 2)) continue;
        nextSc.mods[id] = { enabled: true, imported: true, grid: [...grid], rules: [...rules] };
        loaded.push(`${spec.name} 리믹스`);
        modes.push(id);
      }
    }
    if (loaded.length === 0) {
      return { ok: false, message: '출제 인증된 문제나 유효한 리믹스 설계가 없어요' };
    }
    writeStarCode(profile, nextSc);
    return {
      ok: true,
      count: loaded.length,
      modes,
      primaryMode: modes[0],
      message: `★ 챌린지 도착! [${loaded.join(' · ')}]에서 바로 도전해 보세요!`,
    };
  } catch {
    return { ok: false, message: '자작 문제 코드를 해석할 수 없어요' };
  }
}
