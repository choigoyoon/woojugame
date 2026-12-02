import { ageRules } from './config.js';
import { recordLiteracyStat } from './fun-games.js';
import { CURRICULUM_BANK, SUBJECT_IDS, SUBJECT_META } from './curriculum-bank.js';

export { CURRICULUM_BANK, SUBJECT_IDS, SUBJECT_META };

export const CURRICULUM_SAVE_KEY = 'uju-curriculum-v1';

const BY_ID = new Map();
for (const band of Object.keys(CURRICULUM_BANK)) {
  for (const item of CURRICULUM_BANK[band]) BY_ID.set(item.id, item);
}

export const CURRICULUM_RANKS = Object.freeze([
  { min: 0, level: 1, title: '별빛 수습 대원' },
  { min: 10, level: 2, title: '초승달 탐사원' },
  { min: 25, level: 3, title: '성운 항해사' },
  { min: 45, level: 4, title: '혜성 분석관' },
  { min: 70, level: 5, title: '행성 개척자' },
  { min: 100, level: 6, title: '태양계 연구원' },
  { min: 135, level: 7, title: '은하계 설계사' },
  { min: 175, level: 8, title: '초신성 지휘관' },
  { min: 220, level: 9, title: '우주 대현자' },
  { min: 260, level: 10, title: '별빛 대박사' },
]);

const memCurriculum = new WeakMap();

function emptyCurriculum() {
  return {
    mastered: [],
    wrongQueue: [],
    subjectFilter: 'all',
    stats: {
      korean: { wins: 0, total: 0 },
      math: { wins: 0, total: 0 },
      science: { wins: 0, total: 0 },
      reviewClears: 0,
    },
  };
}

function normalizeCurriculum(parsed) {
  const safeInt = (v, fb = 0) => (Number.isSafeInteger(v) && v >= 0 && v <= 1e8 ? v : fb);
  const base = emptyCurriculum();
  if (!parsed || typeof parsed !== 'object') return base;

  const masteredSet = new Set();
  if (Array.isArray(parsed.mastered)) {
    for (const id of parsed.mastered) if (typeof id === 'string' && BY_ID.has(id)) masteredSet.add(id);
  }
  base.mastered = [...masteredSet];

  const seenWrong = new Set();
  if (Array.isArray(parsed.wrongQueue)) {
    for (const entry of parsed.wrongQueue) {
      if (!entry || typeof entry.id !== 'string' || !BY_ID.has(entry.id) || seenWrong.has(entry.id)) continue;
      seenWrong.add(entry.id);
      base.wrongQueue.push({
        id: entry.id,
        due: Math.min(10, safeInt(entry.due, 1)),
        misses: Math.max(1, Math.min(99, safeInt(entry.misses, 1))),
      });
      if (base.wrongQueue.length >= 48) break;
    }
  }

  if (['all', ...SUBJECT_IDS].includes(parsed.subjectFilter)) {
    base.subjectFilter = parsed.subjectFilter;
  }

  for (const subj of SUBJECT_IDS) {
    const t = safeInt(parsed.stats?.[subj]?.total);
    const w = Math.min(t, safeInt(parsed.stats?.[subj]?.wins));
    base.stats[subj] = { wins: w, total: t };
  }
  base.stats.reviewClears = safeInt(parsed.stats?.reviewClears);
  return base;
}

export function readCurriculum(profile) {
  if (!profile) return emptyCurriculum();
  try {
    if (profile.storage && typeof profile.storage.getItem === 'function') {
      const raw = profile.storage.getItem(CURRICULUM_SAVE_KEY) || profile.storage.getItem(CURRICULUM_SAVE_KEY + '.backup');
      if (raw && raw.length <= 16384) return normalizeCurriculum(JSON.parse(raw));
    }
    if (memCurriculum.has(profile)) return normalizeCurriculum(memCurriculum.get(profile));
  } catch {
    // Clean fallback on corrupt storage
  }
  return emptyCurriculum();
}

export function writeCurriculum(profile, data) {
  if (!profile || profile.writeProtected) return false;
  const clean = normalizeCurriculum(data);
  memCurriculum.set(profile, clean);
  if (!profile.storage || typeof profile.storage.setItem !== 'function') return true;
  try {
    const raw = JSON.stringify(clean);
    profile.storage.setItem(CURRICULUM_SAVE_KEY, raw);
    try { profile.storage.setItem(CURRICULUM_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
  }
}

export function setSubjectFilter(profile, filter) {
  if (!profile || !['all', ...SUBJECT_IDS].includes(filter)) return false;
  const cur = readCurriculum(profile);
  cur.subjectFilter = filter;
  return writeCurriculum(profile, cur);
}

export function getQuestionById(id) {
  return BY_ID.get(id) ?? null;
}

export function shuffleQuestion(raw, random = Math.random, extra = {}) {
  const indexed = raw.choices.map((label, idx) => ({ label, correct: idx === 0 }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    id: raw.id,
    band: raw.band,
    subject: raw.subject,
    stage: raw.stage,
    cat: raw.cat,
    q: raw.q,
    tip: raw.tip,
    options: indexed.map(o => o.label),
    correctIndex: indexed.findIndex(o => o.correct),
    isReview: Boolean(extra.isReview),
    misses: extra.misses ?? 0,
  };
}

export function selectAdaptiveQuestion(profile, deckState = null, random = Math.random) {
  const band = ageRules(profile).id;
  const cur = readCurriculum(profile);
  const filter = cur.subjectFilter;
  const bandPool = CURRICULUM_BANK[band] ?? CURRICULUM_BANK['9-10'];
  const filteredPool = filter === 'all' ? bandPool : bandPool.filter(q => q.subject === filter);

  // 1. Check Spaced-Repetition Due Review Queue first!
  const dueIdx = cur.wrongQueue.findIndex(w => {
    const q = BY_ID.get(w.id);
    if (!q || w.due > 0) return false;
    return filter === 'all' || q.subject === filter;
  });

  let dirtyQueue = false;
  for (let i = 0; i < cur.wrongQueue.length; i++) {
    if (i !== dueIdx && cur.wrongQueue[i].due > 0) {
      cur.wrongQueue[i].due -= 1;
      dirtyQueue = true;
    }
  }

  if (dueIdx >= 0) {
    const entry = cur.wrongQueue[dueIdx];
    entry.due = 2; // Re-arm spacing in case card closes unanswered
    writeCurriculum(profile, cur);
    return shuffleQuestion(BY_ID.get(entry.id), random, { isReview: true, misses: entry.misses });
  }
  if (dirtyQueue) writeCurriculum(profile, cur);

  // 2. Progressive Stage Selection: prioritize unmastered items in the lowest unfinished stage (1 -> 5)
  const masteredSet = new Set(cur.mastered);
  const unmastered = filteredPool.filter(q => !masteredSet.has(q.id));

  let candidatePool = filteredPool;
  if (unmastered.length > 0) {
    let minStage = 5;
    for (const q of unmastered) if (q.stage < minStage) minStage = q.stage;
    // Mix across subjects within the active curriculum stage so all 3 subjects appear naturally!
    candidatePool = unmastered.filter(q => q.stage <= minStage + 1);
  }

  if (deckState) {
    const key = `${band}:${filter}:${candidatePool.length}`;
    if (deckState.key !== key || !Array.isArray(deckState.queue) || deckState.queue.length === 0) {
      const indices = Array.from({ length: candidatePool.length }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      deckState.key = key;
      deckState.queue = indices.map(i => candidatePool[i].id);
    }
    const nextId = deckState.queue.shift();
    const chosen = BY_ID.get(nextId) ?? candidatePool[0];
    return shuffleQuestion(chosen, random, { isReview: false });
  }

  const chosen = candidatePool[Math.floor(random() * candidatePool.length)];
  return shuffleQuestion(chosen, random, { isReview: false });
}

export function recordCurriculumResult(profile, qId, wonFirstTry) {
  const q = BY_ID.get(qId);
  if (!profile || !q) return { overcameReview: false, newlyMastered: false };
  const cur = readCurriculum(profile);
  const st = cur.stats[q.subject];
  st.total = Math.min(1e8, st.total + 1);
  if (wonFirstTry) st.wins = Math.min(st.total, st.wins + 1);
  recordLiteracyStat(profile, wonFirstTry);

  const wIdx = cur.wrongQueue.findIndex(w => w.id === qId);
  if (wonFirstTry) {
    const overcameReview = wIdx >= 0;
    if (overcameReview) {
      cur.wrongQueue.splice(wIdx, 1);
      cur.stats.reviewClears = Math.min(1e8, cur.stats.reviewClears + 1);
    }
    const newlyMastered = !cur.mastered.includes(qId);
    if (newlyMastered) cur.mastered.push(qId);
    writeCurriculum(profile, cur);
    return { overcameReview, newlyMastered, subject: q.subject };
  }

  if (wIdx >= 0) {
    cur.wrongQueue[wIdx].due = 2;
    cur.wrongQueue[wIdx].misses = Math.min(99, cur.wrongQueue[wIdx].misses + 1);
  } else {
    if (cur.wrongQueue.length >= 48) cur.wrongQueue.shift();
    cur.wrongQueue.push({ id: qId, due: 2, misses: 1 });
  }
  writeCurriculum(profile, cur);
  return { overcameReview: false, newlyMastered: false, queuedForReview: true, subject: q.subject };
}

export function getCurriculumSummary(profile) {
  const band = ageRules(profile).id;
  const cur = readCurriculum(profile);
  const masteredSet = new Set(cur.mastered);
  const bandPool = CURRICULUM_BANK[band] ?? CURRICULUM_BANK['9-10'];
  const bandMastered = bandPool.filter(q => masteredSet.has(q.id)).length;

  let currentStage = 5;
  for (let s = 1; s <= 5; s++) {
    const stageItems = bandPool.filter(q => q.stage === s);
    if (stageItems.some(q => !masteredSet.has(q.id))) {
      currentStage = s;
      break;
    }
  }

  let rank = CURRICULUM_RANKS[0];
  for (const r of CURRICULUM_RANKS) {
    if (cur.mastered.length >= r.min) rank = r;
  }

  const bySubject = {};
  for (const subj of SUBJECT_IDS) {
    const allSubj = Object.values(CURRICULUM_BANK).flat().filter(q => q.subject === subj);
    const bandSubj = bandPool.filter(q => q.subject === subj);
    bySubject[subj] = {
      ...SUBJECT_META[subj],
      masteredAll: allSubj.filter(q => masteredSet.has(q.id)).length,
      totalAll: allSubj.length,
      masteredBand: bandSubj.filter(q => masteredSet.has(q.id)).length,
      totalBand: bandSubj.length,
      wins: cur.stats[subj].wins,
      total: cur.stats[subj].total,
    };
  }

  const wrongItems = cur.wrongQueue
    .map(w => {
      const q = BY_ID.get(w.id);
      return q ? { ...q, due: w.due, misses: w.misses } : null;
    })
    .filter(Boolean);

  return {
    band,
    totalMastered: cur.mastered.length,
    totalCount: 270,
    bandMastered,
    bandTotal: bandPool.length,
    currentStage,
    rank,
    subjectFilter: cur.subjectFilter,
    bySubject,
    wrongItems,
    wrongCount: wrongItems.length,
    reviewClears: cur.stats.reviewClears,
    masteredSet,
  };
}
