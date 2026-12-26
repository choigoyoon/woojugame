import { Art } from './art.js';
import { readFunRecords } from './fun-games.js';
import { readStarCode, countActiveMods, getPuzzleStarsTotal, getPrismStarsTotal, getOrbitStarsTotal } from './game-mods.js';
import { drawSpriteFit, ensureSprites } from './sprites.js';

export const PROGRESSION_SAVE_KEY = 'uju-progression-v1';

export const GUARDIAN_PETS = Object.freeze([
  {
    id: 'none',
    slot: 'pet',
    name: '단독 비행',
    price: 0,
    color: '#94a3b8',
    badge: '기본 기동',
    perk: '★ 가벼운 단독 비행 · 기본 밸런스',
  },
  {
    id: 'pico',
    slot: 'pet',
    name: '요정 피코',
    price: 0,
    color: '#2dd4bf',
    badge: '낱말 도우미',
    perk: '★ 찬스 시간 +3초 · 정답 +4코인',
  },
  {
    id: 'coco',
    slot: 'pet',
    name: '작전관 코코',
    price: 180,
    color: '#38bdf8',
    badge: '방어·작전단서',
    perk: '★ 실드+1 · 자석+35% · 퍼즐 단서 1회 단축',
  },
  {
    id: 'goldbot',
    slot: 'pet',
    name: '황금 스타봇',
    price: 360,
    color: '#fbbf24',
    badge: '코인 증폭',
    perk: '★ 12구역 클리어·웨이브·찬스마다 +5코인',
  },
]);

export const DAILY_CHEST_COINS = 150;

const MISSION_TEMPLATES = Object.freeze([
  // Pool A: Exploration
  [
    { id: 'play_2_modes', kind: 'modes', target: 2, coins: 60, title: '서로 다른 구역 2곳 출동하기', sub: '여러 구역의 이웃을 골고루 도와줘요' },
    { id: 'play_3_runs', kind: 'runs', target: 3, coins: 60, title: '아케이드 작전 3회 출격하기', sub: '원하는 구역 어디든 신나게 출동해요' },
    { id: 'play_3_modes', kind: 'modes', target: 3, coins: 70, title: '서로 다른 구역 3곳 순찰하기', sub: '은하계 곳곳의 신호를 확인해요' },
  ],
  // Pool B: WordBurst & Smart Play
  [
    { id: 'burst_1', kind: 'burst', target: 1, coins: 60, title: '필살기 낱말 찬스 1회 발동하기', sub: '작전 중 등장하는 찬스 카드를 해결해요' },
    { id: 'burst_2', kind: 'burst', target: 2, coins: 75, title: '필살기 낱말 찬스 2회 발동하기', sub: '정답으로 멋진 전용 필살기를 터뜨려요' },
    { id: 'burst_3', kind: 'burst', target: 3, coins: 90, title: '필살기 낱말 찬스 3회 발동하기', sub: '보스와 위기 순간을 찬스로 돌파해요' },
  ],
  // Pool C: Core Arcade Action
  [
    { id: 'action_20', kind: 'actions', target: 20, coins: 70, title: '합체·점프·격파 액션 20회 달성', sub: '행성 합체, 계단 등반, 적 격파 모두 포함!' },
    { id: 'action_30', kind: 'actions', target: 30, coins: 80, title: '합체·점프·격파 액션 30회 달성', sub: '신나는 연속 플레이로 게이지를 채워요' },
    { id: 'clear_1', kind: 'clears', target: 1, coins: 80, title: '웨이브 돌파·도킹·배달 1회 성공', sub: '어느 구역이든 목표 단계 1회를 완수해요' },
  ],
]);

const memStore = new WeakMap();

export function todayKey(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayHash(dateStr) {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildDailySpec(dateStr = todayKey()) {
  const h = dayHash(dateStr);
  return MISSION_TEMPLATES.map((group, idx) => group[(h + idx * 7) % group.length]);
}

function emptyDaily(dateStr) {
  return {
    date: dateStr,
    modes: [],
    runs: 0,
    burst: 0,
    actions: 0,
    clears: 0,
    claimed: [false, false, false],
    chestClaimed: false,
  };
}

function normalizeProgression(parsed, dateStr) {
  const safeInt = v => (Number.isSafeInteger(v) && v >= 0 && v <= 1e6 ? v : 0);
  const validIds = GUARDIAN_PETS.map(p => p.id);
  const ownedSet = new Set(['none', 'pico']);
  if (Array.isArray(parsed?.ownedPets)) {
    for (const id of parsed.ownedPets) if (validIds.includes(id)) ownedSet.add(id);
  }
  const activePet = validIds.includes(parsed?.activePet) && ownedSet.has(parsed.activePet) ? parsed.activePet : 'none';

  let daily = emptyDaily(dateStr);
  if (parsed?.daily && parsed.daily.date === dateStr) {
    const raw = parsed.daily;
    const validModes = ['prism', 'orbit', 'starcode', 'starrun', 'merge', 'breaker', 'shooter', 'survivor', 'battle', 'stairs', 'runner', 'plaza'];
    daily = {
      date: dateStr,
      modes: Array.isArray(raw.modes) ? [...new Set(raw.modes.filter(m => validModes.includes(m)))] : [],
      runs: safeInt(raw.runs),
      burst: safeInt(raw.burst),
      actions: safeInt(raw.actions),
      clears: safeInt(raw.clears),
      claimed: [0, 1, 2].map(i => Boolean(raw.claimed?.[i])),
      chestClaimed: Boolean(raw.chestClaimed),
    };
  }

  return {
    ownedPets: [...ownedSet],
    activePet,
    daily,
  };
}

export function readProgression(profile, dateStr = todayKey()) {
  if (!profile) return normalizeProgression(null, dateStr);
  try {
    if (profile.storage && typeof profile.storage.getItem === 'function') {
      const raw = profile.storage.getItem(PROGRESSION_SAVE_KEY) || profile.storage.getItem(PROGRESSION_SAVE_KEY + '.backup');
      if (raw) return normalizeProgression(JSON.parse(raw), dateStr);
    }
    if (memStore.has(profile)) return normalizeProgression(memStore.get(profile), dateStr);
  } catch {
    // Fallback cleanly on corrupted JSON or blocked storage
  }
  return normalizeProgression(null, dateStr);
}

export function writeProgression(profile, data, dateStr = todayKey()) {
  if (!profile || profile.writeProtected) return false;
  const clean = normalizeProgression(data, dateStr);
  memStore.set(profile, clean);
  if (!profile.storage || typeof profile.storage.setItem !== 'function') return true;
  try {
    const raw = JSON.stringify(clean);
    profile.storage.setItem(PROGRESSION_SAVE_KEY, raw);
    try { profile.storage.setItem(PROGRESSION_SAVE_KEY + '.backup', raw); } catch {}
    return true;
  } catch {
    return false;
  }
}

export function getActivePet(profile) {
  return readProgression(profile).activePet;
}

export function getPetSpec(petId) {
  return GUARDIAN_PETS.find(p => p.id === petId) ?? GUARDIAN_PETS[0];
}

export function buyOrEquipPet(profile, petId) {
  const pet = GUARDIAN_PETS.find(p => p.id === petId);
  if (!pet || !profile) return 'invalid';
  const cur = readProgression(profile);
  if (cur.ownedPets.includes(petId)) {
    cur.activePet = petId;
    writeProgression(profile, cur);
    return 'equipped';
  }
  if (profile.coins < pet.price) return 'coins';
  profile.data.coins -= pet.price;
  profile.save();
  cur.ownedPets.push(petId);
  cur.activePet = petId;
  writeProgression(profile, cur);
  return 'bought';
}

export function recordDailyEvent(profile, kind, value = 1, dateStr = todayKey()) {
  if (!profile || profile.writeProtected) return false;
  const cur = readProgression(profile, dateStr);
  const d = cur.daily;
  if (kind === 'enter_mode' && typeof value === 'string') {
    if (d.runs >= 20 && d.modes.includes(value)) return true;
    d.runs = Math.min(1e6, d.runs + 1);
    if (!d.modes.includes(value)) d.modes.push(value);
  } else if (kind === 'burst' && Number.isSafeInteger(value) && value > 0) {
    if (d.burst >= 20) return true;
    d.burst = Math.min(1e6, d.burst + value);
  } else if (kind === 'actions' && Number.isSafeInteger(value) && value > 0) {
    if (d.actions >= 40) return true;
    d.actions = Math.min(1e6, d.actions + value);
  } else if (kind === 'clears' && Number.isSafeInteger(value) && value > 0) {
    if (d.clears >= 20) return true;
    d.clears = Math.min(1e6, d.clears + value);
  } else {
    return false;
  }
  return writeProgression(profile, cur, dateStr);
}

export function getDailyStatus(profile, dateStr = todayKey()) {
  const cur = readProgression(profile, dateStr);
  const d = cur.daily;
  const specs = buildDailySpec(dateStr);
  const missions = specs.map((m, idx) => {
    const rawVal = m.kind === 'modes' ? d.modes.length : (d[m.kind] ?? 0);
    const progress = Math.min(m.target, rawVal);
    const done = progress >= m.target;
    const claimed = Boolean(d.claimed[idx]);
    return {
      ...m,
      index: idx,
      progress,
      done,
      claimed,
      claimable: done && !claimed,
    };
  });
  const doneCount = missions.filter(m => m.done).length;
  const allDone = doneCount === 3;
  const chestClaimable = allDone && !d.chestClaimed;
  const claimableCount = missions.filter(m => m.claimable).length + (chestClaimable ? 1 : 0);
  return {
    date: dateStr,
    missions,
    doneCount,
    allDone,
    chestClaimed: d.chestClaimed,
    chestClaimable,
    claimableCount,
  };
}

export function claimDailyMission(profile, index, dateStr = todayKey()) {
  if (!profile || profile.writeProtected || ![0, 1, 2].includes(index)) return 0;
  const cur = readProgression(profile, dateStr);
  const status = getDailyStatus(profile, dateStr);
  const m = status.missions[index];
  if (!m || !m.claimable) return 0;
  cur.daily.claimed[index] = true;
  writeProgression(profile, cur, dateStr);
  return profile.credit(m.coins);
}

export function claimDailyChest(profile, dateStr = todayKey()) {
  if (!profile || profile.writeProtected) return 0;
  const cur = readProgression(profile, dateStr);
  const status = getDailyStatus(profile, dateStr);
  if (!status.chestClaimable) return 0;
  cur.daily.chestClaimed = true;
  writeProgression(profile, cur, dateStr);
  return profile.credit(DAILY_CHEST_COINS);
}

export function getModeMastery(profile, arcade, mode) {
  const rec = readFunRecords(profile);
  const prog = profile?.data?.progress ?? {};
  if (mode === 'starcode') {
    const sc = readStarCode(profile);
    const pStars = Math.max(rec.starcode?.bestStars ?? 0, getPuzzleStarsTotal(profile).stars);
    const mods = Math.max(rec.starcode?.modsCreated ?? 0, countActiveMods(profile));
    const ver = sc.customPuzzle?.verified && !sc.customPuzzle?.imported ? 1 : 0;
    const stars = (pStars >= 18 || (pStars >= 9 && (mods + ver >= 2))) ? 3 : (pStars >= 9 || mods >= 1 || ver >= 1) ? 2 : pStars >= 3 ? 1 : 0;
    return { stars, summary: (pStars > 0 || mods > 0 || ver > 0) ? `퍼즐★${pStars} · 설계${mods}${ver ? '·인증✓' : ''}` : '목표 코딩·재설계' };
  }
  if (mode === 'prism') {
    const sc = readStarCode(profile);
    const pStars = Math.max(rec.prism?.bestStars ?? 0, getPrismStarsTotal(profile).stars);
    const ver = Math.max(rec.prism?.customVerified ?? 0, sc.customPrism?.verified && !sc.customPrism?.imported ? 1 : 0);
    const stars = (pStars >= 18 || (pStars >= 9 && ver >= 1)) ? 3 : (pStars >= 9 || ver >= 1) ? 2 : pStars >= 3 ? 1 : 0;
    return { stars, summary: (pStars > 0 || ver > 0) ? `광학★${pStars}${ver ? ' · 인증✓' : ''}` : '목표 광학 ★3개' };
  }
  if (mode === 'orbit') {
    const sc = readStarCode(profile);
    const oStars = Math.max(rec.orbit?.bestStars ?? 0, getOrbitStarsTotal(profile).stars);
    const ver = Math.max(rec.orbit?.customVerified ?? 0, sc.customOrbit?.verified && !sc.customOrbit?.imported ? 1 : 0);
    const stars = (oStars >= 15 || (oStars >= 9 && ver >= 1)) ? 3 : (oStars >= 6 || ver >= 1) ? 2 : oStars >= 3 ? 1 : 0;
    return { stars, summary: (oStars > 0 || ver > 0) ? `궤도★${oStars}${ver ? ' · 인증✓' : ''}` : '목표 궤도 ★3개' };
  }
  if (mode === 'starrun') {
    const best = Math.max(rec.starrun?.best ?? 0, arcade?.starrun?.best ?? 0);
    const cons = Math.max(rec.starrun?.maxConstellations ?? 0, arcade?.starrun?.maxConstellations ?? 0);
    const stars = (cons >= 3 || best >= 2000) ? 3 : (cons >= 2 || best >= 1000) ? 2 : (cons >= 1 || best >= 350) ? 1 : 0;
    return { stars, summary: best > 0 ? `별자리 ${cons} · ${best}점` : '목표 별자리 1개' };
  }
  if (mode === 'merge') {
    const best = Math.max(rec.merge.best, arcade?.merge?.best ?? 0);
    const tier = Math.max(rec.merge.maxTier, arcade?.merge?.maxTier ?? 0);
    const stars = (best >= 1800 || tier >= 7) ? 3 : (best >= 900 || tier >= 6) ? 2 : (best >= 350 || tier >= 4) ? 1 : 0;
    return { stars, summary: best > 0 ? `최고 ${best}점` : '목표 350점' };
  }
  if (mode === 'breaker') {
    const best = Math.max(rec.breaker.best, arcade?.breaker?.best ?? 0);
    const wave = Math.max(rec.breaker.maxWave, arcade?.breaker?.maxWave ?? 1);
    const stars = (wave >= 5 || best >= 1800) ? 3 : (wave >= 3 || best >= 900) ? 2 : (wave >= 2 || best >= 350) ? 1 : 0;
    return { stars, summary: best > 0 ? `W${wave} · ${best}점` : '목표 W2 돌파' };
  }
  if (mode === 'shooter') {
    const best = Math.max(rec.shooter.best, arcade?.shooter?.best ?? 0);
    const wave = Math.max(rec.shooter.maxWave, arcade?.shooter?.maxWave ?? 1);
    const stars = (wave >= 5 || best >= 2200) ? 3 : (wave >= 3 || best >= 1100) ? 2 : (wave >= 2 || best >= 450) ? 1 : 0;
    return { stars, summary: best > 0 ? `W${wave} · ${best}점` : '목표 보스 격파' };
  }
  if (mode === 'survivor') {
    const best = Math.max(rec.survivor.best, arcade?.survivor?.best ?? 0);
    const lv = Math.max(rec.survivor.maxLevel, arcade?.survivor?.maxLevel ?? 1);
    const stars = (lv >= 8 || best >= 1800) ? 3 : (lv >= 5 || best >= 950) ? 2 : (lv >= 3 || best >= 400) ? 1 : 0;
    return { stars, summary: best > 0 ? `Lv.${lv} · ${best}점` : '목표 Lv.3' };
  }
  if (mode === 'battle') {
    const cleared = Math.max(prog.battle?.cleared ?? 0, arcade?.battle?.progress?.cleared ?? 0);
    const stars = cleared >= 3 ? 3 : cleared >= 2 ? 2 : cleared >= 1 ? 1 : 0;
    return { stars, summary: cleared > 0 ? `클리어 ${cleared}/3` : '목표 1라운드' };
  }
  if (mode === 'stairs') {
    const bestStep = Math.max(rec.stairs.bestStep, arcade?.stairs?.state?.best ?? 0, (prog.stairs?.cleared ?? 0) * 50);
    const stars = bestStep >= 100 ? 3 : bestStep >= 50 ? 2 : bestStep >= 25 ? 1 : 0;
    return { stars, summary: bestStep > 0 ? `최고 ${bestStep}층` : '목표 25층' };
  }
  if (mode === 'runner') {
    const cleared = Math.max(prog.runner?.cleared ?? 0, arcade?.runner?.progress?.cleared ?? 0);
    const stars = cleared >= 6 ? 3 : cleared >= 3 ? 2 : cleared >= 1 ? 1 : 0;
    return { stars, summary: cleared > 0 ? `합체 ${cleared}회` : '목표 합체 1회' };
  }
  if (mode === 'plaza') {
    const cleared = Math.max(prog.plaza?.cleared ?? 0, arcade?.plaza?.progress?.cleared ?? 0);
    const stars = cleared >= 6 ? 3 : cleared >= 3 ? 2 : cleared >= 1 ? 1 : 0;
    return { stars, summary: cleared > 0 ? `배달 ${cleared}회` : '목표 배달 1회' };
  }
  return { stars: 0, summary: '' };
}

export function getTotalMasteryStars(profile, arcade = null) {
  const modes = ['starcode', 'prism', 'orbit', 'starrun', 'merge', 'breaker', 'shooter', 'survivor', 'battle', 'stairs', 'runner', 'plaza'];
  let total = 0;
  const byMode = {};
  for (const m of modes) {
    byMode[m] = getModeMastery(profile, arcade, m);
    total += byMode[m].stars;
  }
  return { total, max: modes.length * 3, byMode };
}

export function drawCompanionPet(ctx, petId, cx, cy, timeMs = 0, scale = 1) {
  if (!ctx || !petId || petId === 'none') return false;
  ensureSprites();
  const a = new Art(ctx);
  const bob = Math.sin(timeMs / 230) * 5 * scale;
  const x = cx, y = cy + bob;
  ctx.save();
  if (petId === 'pico') {
    a.ellipse(x, y + 22 * scale, 18 * scale, 6 * scale, '#2dd4bf55');
    const orbit = timeMs / 320;
    a.star(x + Math.cos(orbit) * 28 * scale, y + Math.sin(orbit) * 14 * scale, 6 * scale, '#fde047');
    if (!drawSpriteFit(ctx, 'buddy_pico', x, y, 54 * scale)) {
      a.ellipse(x, y, 20 * scale, 18 * scale, '#2dd4bf', '#141026', 3 * scale);
    }
  } else if (petId === 'coco') {
    a.ellipse(x, y, 28 * scale, 28 * scale, '#38bdf822', '#38bdf8aa', 2 * scale);
    if (!drawSpriteFit(ctx, 'buddy_coco', x, y, 54 * scale)) {
      a.ellipse(x, y, 20 * scale, 20 * scale, '#38bdf8', '#141026', 3 * scale);
    }
  } else if (petId === 'goldbot') {
    // Illustrated Golden Star-Bot with winged halo & visor!
    const wing = Math.sin(timeMs / 120) * 4 * scale;
    a.ellipse(x, y, 31 * scale, 31 * scale, '#fde04728', '#fbbf24bb', 2.2 * scale);
    a.poly([[x - 28 * scale, y - 4 * scale + wing], [x - 14 * scale, y - 12 * scale], [x - 14 * scale, y + 8 * scale]], '#fef08a', '#141026', 2.5 * scale);
    a.poly([[x + 28 * scale, y - 4 * scale + wing], [x + 14 * scale, y - 12 * scale], [x + 14 * scale, y + 8 * scale]], '#fef08a', '#141026', 2.5 * scale);
    if (!drawSpriteFit(ctx, 'star_coin', x, y, 46 * scale)) {
      a.ellipse(x, y, 20 * scale, 20 * scale, '#fbbf24', '#141026', 3 * scale);
    }
    a.rect(x - 12 * scale, y - 5 * scale, 24 * scale, 10 * scale, '#0f172a', 5 * scale, '#fde047', 1.8 * scale);
    a.ellipse(x - 5 * scale, y, 2.6 * scale, 2.6 * scale, '#38bdf8');
    a.ellipse(x + 5 * scale, y, 2.6 * scale, 2.6 * scale, '#38bdf8');
    a.star(x, y - 22 * scale, 7 * scale, '#fde047', '#141026', 1.8 * scale);
  }
  ctx.restore();
  return true;
}

export function drawModeCompanion(ctx, mode, arcade, views, petId, timeMs = 0) {
  if (!ctx || !petId || petId === 'none' || !arcade) return false;
  if (mode === 'starcode' || mode === 'prism' || mode === 'orbit') return false;
  if (mode === 'starrun') {
    const s = arcade.starrun?.state;
    if (!s || s.over) return false;
    const scale = s.giantMs > 0 ? 1.56 : 0.94;
    if (s.petDashMs > 0) {
      const k = Math.sin((1 - s.petDashMs / 1150) * Math.PI);
      const px = 98 + k * Math.max(120, s.petDashX - 98);
      const py = 886 - (s.y + 72 + k * (s.petDashY - s.y - 72));
      return drawCompanionPet(ctx, petId, px, py, timeMs, 1.04);
    }
    return drawCompanionPet(ctx, petId, 98, 886 - s.y - (s.sliding ? 48 : 104) * scale, timeMs, 0.9);
  }
  if (mode === 'merge') {
    if (arcade.merge.state.over) return false;
    const x = Math.min(646, arcade.merge.state.aimX + 58);
    return drawCompanionPet(ctx, petId, x, 170, timeMs, 0.88);
  }
  if (mode === 'breaker') {
    if (arcade.breaker.state.over) return false;
    const x = Math.min(666, arcade.breaker.state.paddleX + 92);
    return drawCompanionPet(ctx, petId, x, 1016, timeMs, 0.86);
  }
  if (mode === 'shooter') {
    const s = arcade.shooter.state;
    if (s.over) return false;
    const x = s.x > 580 ? s.x - 58 : s.x + 58;
    return drawCompanionPet(ctx, petId, x, s.y + 8, timeMs, 0.88);
  }
  if (mode === 'survivor') {
    const s = arcade.survivor.state;
    if (s.over || s.choices) return false;
    const ang = timeMs / 680;
    return drawCompanionPet(ctx, petId, s.x + Math.cos(ang) * 52, s.y - 26 + Math.sin(ang) * 32, timeMs, 0.86);
  }
  if (mode === 'battle') {
    if (arcade.battle.state.phase !== 'combat' || !views?.battleView) return false;
    const bp = views.battleView.project(arcade.battle.state.x, 2.2);
    return drawCompanionPet(ctx, petId, Math.min(666, bp.x + 58), bp.y - 66, timeMs, 0.88);
  }
  if (mode === 'stairs') {
    if (arcade.stairs.state.mode === 'puzzle' || !views?.renderer) return false;
    const r = views.renderer;
    const x = Math.max(58, Math.min(662, r.pose.x - arcade.stairs.state.facing * 102));
    const y = r.screenY(r.pose.y) - r.pose.lift - 132;
    return drawCompanionPet(ctx, petId, x, y, timeMs, 1.04);
  }
  if (mode === 'runner') {
    const rp = views?.adventureView?.railPoint?.(arcade.runner.state.lanePos ?? 0, 180, arcade.runner.state.y);
    const px = rp ? Math.max(58, Math.min(662, rp.x - 76)) : 118;
    const py = rp ? rp.y - 86 : 782 - arcade.runner.state.y;
    return drawCompanionPet(ctx, petId, px, py, timeMs, 0.88);
  }
  if (mode === 'plaza') {
    if (arcade.plaza.state.phase !== 'active' || !views?.adventureView) return false;
    const ip = views.adventureView.iso(arcade.plaza.state.x, arcade.plaza.state.z);
    return drawCompanionPet(ctx, petId, ip.x + 48, ip.y - 58, timeMs, 0.88);
  }
  return false;
}
