import { ACTION, CONFIG, MODE, ageRules } from './config.js';
import { SCENARIOS } from './scenarios.js';
import { InputBuffer } from './engine.js';
import { readFunRecords, writeFunRecord, recordCogStat } from './fun-games.js';

export const PLAYTEST_LOG_KEY = 'uju.arcade.playlogs.v1';
const VALID_REACTIONS = new Set(['fun_again', 'too_fast_hard', 'boring_quit']);
const VALID_END_REASONS = new Set(['collapse', 'home_exit', 'reset']);
const VALID_CHEST_TIERS = new Set(['rare', 'epic', 'mythic', 'legendary']);

export const CHEST_TIERS = Object.freeze([
  { tier: 0, id: 'rare', label: '★ 레어 상자', color: '#38bdf8', dark: '#0369a1', coins: 15 },
  { tier: 1, id: 'epic', label: '★★ 에픽 상자', color: '#c084fc', dark: '#7e22ce', coins: 35 },
  { tier: 2, id: 'mythic', label: '★★★ 미스틱 상자', color: '#fb7185', dark: '#be123c', coins: 70 },
  { tier: 3, id: 'legendary', label: '★★★★ 전설 잭팟!!', color: '#fde047', dark: '#b45309', coins: 150 },
]);

export function isJackpotStep(stepId) {
  return Number.isSafeInteger(stepId) && stepId >= 7 && stepId % 7 === 0 && stepId % CONFIG.puzzle.everySteps !== 0;
}

export function feverStageFor(combo = 0, mode = MODE.PLAYING) {
  if (mode === MODE.AUTO_CLIMB || combo >= 20) return 3;
  if (combo >= 12) return 2;
  if (combo >= 5) return 1;
  return 0;
}

export function sanitizePlaytestEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const roundId = typeof raw.roundId === 'string' && /^[\w.-]{1,64}$/.test(raw.roundId) ? raw.roundId : '';
  const who = typeof raw.who === 'string' ? raw.who.trim().slice(0, 32) : '';
  const startedAt = typeof raw.startedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(raw.startedAt) ? raw.startedAt.slice(0, 40) : '';
  const endedAt = typeof raw.endedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(raw.endedAt) ? raw.endedAt.slice(0, 40) : '';
  if (!roundId || !who || !startedAt || !endedAt) return null;
  const safeInt = (v, min = 0, max = 100000000) => (Number.isSafeInteger(v) && v >= min && v <= max ? v : null);
  const peakStep = safeInt(raw.peakStep, 1, 100000);
  if (peakStep === null) return null;
  const firstStumbleStep = raw.firstStumbleStep === null || raw.firstStumbleStep === undefined
    ? null
    : safeInt(raw.firstStumbleStep, 1, 100000);
  return {
    roundId,
    who,
    startedAt,
    endedAt,
    gameId: 'stairs',
    gameTitle: typeof raw.gameTitle === 'string' && raw.gameTitle.trim() ? raw.gameTitle.trim().slice(0, 32) : '블록 계단 점프',
    endReason: VALID_END_REASONS.has(raw.endReason) ? raw.endReason : 'collapse',
    peakStep,
    firstStumbleStep,
    stumbles: safeInt(raw.stumbles, 0, 10000) ?? 0,
    taps: safeInt(raw.taps, 1, 100000) ?? peakStep,
    avgTapMs: safeInt(raw.avgTapMs, 0, 60000) ?? 0,
    maxCombo: safeInt(raw.maxCombo, 0, 100000) ?? 0,
    jackpots: safeInt(raw.jackpots, 0, 10000) ?? 0,
    quizAsked: safeInt(raw.quizAsked, 0, 10000) ?? 0,
    quizSolved: safeInt(raw.quizSolved, 0, 10000) ?? 0,
    bridgeSolved: safeInt(raw.bridgeSolved, 0, 10000) ?? 0,
    chestTier: typeof raw.chestTier === 'string' && VALID_CHEST_TIERS.has(raw.chestTier) ? raw.chestTier : null,
    chestCoins: safeInt(raw.chestCoins, 0, 100000) ?? 0,
    durationMs: safeInt(raw.durationMs, 1, 86400000) ?? 1,
    reaction: VALID_REACTIONS.has(raw.reaction) ? raw.reaction : null,
    retried: Boolean(raw.retried),
  };
}

export function readPlaytestLogs(wallet) {
  if (!wallet?.storage || wallet.writeProtected) return [];
  try {
    const raw = wallet.storage.getItem(PLAYTEST_LOG_KEY);
    if (!raw || raw.length > 16384) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizePlaytestEntry).filter(Boolean).slice(-20);
  } catch {
    return [];
  }
}

export function mergePlaytestEntries(prev, next) {
  if (!prev) return next;
  if (!next) return prev;
  return {
    ...prev,
    ...next,
    startedAt: prev.startedAt || next.startedAt,
    endedAt: next.endedAt >= prev.endedAt ? next.endedAt : prev.endedAt,
    endReason: prev.endReason === 'collapse' ? 'collapse' : next.endReason,
    peakStep: Math.max(prev.peakStep, next.peakStep),
    firstStumbleStep: prev.firstStumbleStep ?? next.firstStumbleStep,
    stumbles: Math.max(prev.stumbles, next.stumbles),
    taps: Math.max(prev.taps, next.taps),
    avgTapMs: next.peakStep >= prev.peakStep && next.avgTapMs > 0 ? next.avgTapMs : prev.avgTapMs,
    maxCombo: Math.max(prev.maxCombo, next.maxCombo),
    jackpots: Math.max(prev.jackpots ?? 0, next.jackpots ?? 0),
    quizAsked: Math.max(prev.quizAsked ?? 0, next.quizAsked ?? 0),
    quizSolved: Math.max(prev.quizSolved ?? 0, next.quizSolved ?? 0),
    bridgeSolved: Math.max(prev.bridgeSolved, next.bridgeSolved),
    chestTier: next.chestTier ?? prev.chestTier ?? null,
    chestCoins: Math.max(prev.chestCoins ?? 0, next.chestCoins ?? 0),
    durationMs: Math.max(prev.durationMs, next.durationMs),
    reaction: next.reaction ?? prev.reaction,
    retried: Boolean(prev.retried || next.retried),
  };
}

export function appendPlaytestLog(wallet, entry) {
  const clean = sanitizePlaytestEntry(entry);
  if (!clean || !wallet?.storage || wallet.writeProtected) return clean;
  try {
    const list = readPlaytestLogs(wallet);
    const idx = list.findIndex(item => item.roundId === clean.roundId);
    const merged = idx >= 0 ? mergePlaytestEntries(list[idx], clean) : clean;
    if (idx >= 0) list[idx] = merged;
    else list.push(merged);
    wallet.storage.setItem(PLAYTEST_LOG_KEY, JSON.stringify(list.slice(-20)));
    return merged;
  } catch {}
  return clean;
}

export function updatePlaytestReaction(wallet, roundId, reaction, retried = false) {
  if (!wallet?.storage || wallet.writeProtected) return null;
  const list = readPlaytestLogs(wallet);
  const idx = list.findIndex(item => item.roundId === roundId);
  if (idx < 0) return null;
  const cur = list[idx];
  const updated = {
    ...cur,
    reaction: VALID_REACTIONS.has(reaction) ? reaction : cur.reaction,
    retried: Boolean(cur.retried || retried),
  };
  list[idx] = updated;
  try {
    wallet.storage.setItem(PLAYTEST_LOG_KEY, JSON.stringify(list.slice(-20)));
  } catch {}
  return updated;
}

/** Stair rules and rewards, independent of Canvas/DOM. */
export class Game {
  constructor(random = Math.random, { wallet = null, events = true } = {}) {
    this.random = random; this.wallet = wallet; this.eventsEnabled = events;
    this.events = [];this.buffer=new InputBuffer();
    this.testerName = '우주 (총괄)';
    this.onRoundUpdated = null;
    this.roundSeq = 0;
    this.roundStats = this.freshRoundStats();
    this.lastCompletedRound = null;
    this.jackpotChest = null;
    const initialBest = readFunRecords(wallet).stairs.bestStep;
    this.runPuzzleOffset = wallet?.data?.progress?.stairs?.cleared ?? 0;
    this.state = {
      mode: MODE.PLAYING, paused: false, step: 0, best: initialBest, coins: 0, combo: 0,
      facing: CONFIG.stairs.initialFacing, elapsedMs: 0, stumbleRemainingMs: 0,
      lastActionAt: null, lastClimbAt: null, rhythm: 0,
      gauge: 1, collapseBannerMs: 0, supernovaMs: 0,
      brakeRemainingMs: 0, autoRemaining: 0,
      nextBrake: 0, nextPuzzle: CONFIG.puzzle.everySteps, pendingPuzzle: false, puzzle: null,
      future: { shop: null, cooldown: null },
    };
    this.metrics = { received: 0, accepted: 0, blocked: 0 };
    this.steps = [{ id: 0, column: 0, x: CONFIG.stairs.originX, y: 0 }];
    this.pathDirection = CONFIG.stairs.initialFacing;
    while (this.steps.length <= CONFIG.stairs.ahead) this.appendStep();
    this.scheduleBrake();
  }
  freshRoundStats() {
    return {
      active: false,
      roundId: '',
      startedAtMs: 0,
      startedWallIso: '',
      peakStep: 0,
      firstStumbleStep: null,
      stumbles: 0,
      taps: 0,
      tapIntervalsSum: 0,
      tapIntervalsCount: 0,
      maxCombo: 0,
      jackpots: 0,
      quizAsked: 0,
      quizSolved: 0,
      bridgeSolved: 0,
    };
  }
  get feverStage() {
    return feverStageFor(this.state.combo, this.state.mode);
  }
  recordRoundQuiz(solved = false) {
    if (!this.roundStats?.active) return;
    if (solved) this.roundStats.quizSolved += 1;
    else this.roundStats.quizAsked += 1;
  }
  buildRoundReceipt(endReason = 'collapse') {
    if (!this.roundStats?.active || this.roundStats.peakStep < 1) return null;
    const durationMs = Math.max(1, Math.round(this.state.elapsedMs - this.roundStats.startedAtMs));
    const avgTapMs = this.roundStats.tapIntervalsCount > 0
      ? Math.max(1, Math.round(this.roundStats.tapIntervalsSum / this.roundStats.tapIntervalsCount))
      : 0;
    return sanitizePlaytestEntry({
      roundId: this.roundStats.roundId,
      who: this.testerName || '우주 (총괄)',
      startedAt: this.roundStats.startedWallIso || new Date().toISOString(),
      endedAt: new Date().toISOString(),
      gameId: 'stairs',
      gameTitle: '블록 계단 점프',
      endReason,
      peakStep: this.roundStats.peakStep,
      firstStumbleStep: this.roundStats.firstStumbleStep,
      stumbles: this.roundStats.stumbles,
      taps: Math.max(1, this.roundStats.taps),
      avgTapMs,
      maxCombo: this.roundStats.maxCombo,
      jackpots: this.roundStats.jackpots,
      quizAsked: this.roundStats.quizAsked,
      quizSolved: this.roundStats.quizSolved,
      bridgeSolved: this.roundStats.bridgeSolved,
      chestTier: null,
      chestCoins: 0,
      durationMs,
      reaction: null,
      retried: false,
    });
  }
  snapshotRoundProgress(endReason = 'home_exit') {
    const entry = this.buildRoundReceipt(endReason);
    if (!entry) return null;
    const merged = appendPlaytestLog(this.wallet, entry) ?? entry;
    this.onRoundUpdated?.({ ...merged });
    return { ...merged };
  }
  finalizeRound(endReason = 'collapse') {
    const entry = this.buildRoundReceipt(endReason);
    this.roundStats = this.freshRoundStats();
    if (!entry) return null;
    const merged = appendPlaytestLog(this.wallet, entry) ?? entry;
    this.lastCompletedRound = { ...merged };
    this.onRoundUpdated?.({ ...this.lastCompletedRound });
    return { ...this.lastCompletedRound };
  }
  recordRoundReaction(reaction, retried = false) {
    if (!this.lastCompletedRound) return null;
    if (VALID_REACTIONS.has(reaction)) this.lastCompletedRound.reaction = reaction;
    if (retried) this.lastCompletedRound.retried = true;
    updatePlaytestReaction(this.wallet, this.lastCompletedRound.roundId, this.lastCompletedRound.reaction, this.lastCompletedRound.retried);
    this.onRoundUpdated?.({ ...this.lastCompletedRound });
    return { ...this.lastCompletedRound };
  }
  openJackpotChestNow(upgraded = false) {
    const ch = this.jackpotChest;
    if (!ch || ch.opened) return null;
    const spec = CHEST_TIERS[ch.tier] ?? CHEST_TIERS[0];
    ch.opened = true;
    ch.tapsLeft = 0;
    ch.upgradedLastTap = Boolean(upgraded);
    ch.tierId = spec.id;
    ch.tierLabel = spec.label;
    ch.rewardCoins = spec.coins;
    this.reward(ch.rewardCoins);
    if (this.lastCompletedRound && this.lastCompletedRound.roundId === ch.roundId) {
      this.lastCompletedRound.chestTier = ch.tierId;
      this.lastCompletedRound.chestCoins = ch.rewardCoins;
      const merged = appendPlaytestLog(this.wallet, this.lastCompletedRound) ?? this.lastCompletedRound;
      this.lastCompletedRound = { ...merged };
      this.onRoundUpdated?.({ ...this.lastCompletedRound });
    }
    return {
      type: 'chest-open',
      tier: ch.tier,
      tierId: ch.tierId,
      tierLabel: ch.tierLabel,
      tapsLeft: 0,
      upgraded: Boolean(upgraded),
      opened: true,
      rewardCoins: ch.rewardCoins,
    };
  }
  tapJackpotChest() {
    const ch = this.jackpotChest;
    if (!ch || ch.opened) return null;
    ch.tapsLeft = Math.max(0, ch.tapsLeft - 1);
    const skillBoost = ((this.lastCompletedRound?.quizSolved ?? 0) >= 1 ? 0.14 : 0) + ((this.lastCompletedRound?.maxCombo ?? 0) >= 12 ? 0.08 : 0);
    const baseOdds = ch.tier === 0 ? 0.52 : ch.tier === 1 ? 0.36 : 0.24;
    let upgraded = false;
    if (ch.tier < 3 && this.random() < Math.min(0.85, baseOdds + skillBoost)) {
      ch.tier += 1;
      upgraded = true;
    }
    const spec = CHEST_TIERS[ch.tier] ?? CHEST_TIERS[0];
    ch.tierId = spec.id;
    ch.tierLabel = spec.label;
    ch.rewardCoins = spec.coins;
    ch.upgradedLastTap = upgraded;
    if (ch.tapsLeft === 0) return this.openJackpotChestNow(upgraded);
    return {
      type: 'chest-hit',
      tier: ch.tier,
      tierId: ch.tierId,
      tierLabel: ch.tierLabel,
      tapsLeft: ch.tapsLeft,
      upgraded,
      opened: false,
      rewardCoins: ch.rewardCoins,
    };
  }
  reset() {
    this.finalizeRound('reset');
    const paused = Boolean(this.state?.paused);
    this.events.length = 0;
    this.roundStats = this.freshRoundStats();
    this.lastCompletedRound = null;
    this.jackpotChest = null;
    this.runPuzzleOffset = this.wallet?.data?.progress?.stairs?.cleared ?? 0;
    Object.assign(this.state, {
      mode: MODE.PLAYING,
      paused,
      step: 0,
      best: readFunRecords(this.wallet).stairs.bestStep,
      coins: 0,
      combo: 0,
      facing: CONFIG.stairs.initialFacing,
      elapsedMs: 0,
      stumbleRemainingMs: 0,
      lastActionAt: null,
      lastClimbAt: null,
      rhythm: 0,
      gauge: 1,
      collapseBannerMs: 0,
      supernovaMs: 0,
      brakeRemainingMs: 0,
      autoRemaining: 0,
      nextBrake: 0,
      nextPuzzle: CONFIG.puzzle.everySteps,
      pendingPuzzle: false,
      puzzle: null,
    });
    this.steps = [{ id: 0, column: 0, x: CONFIG.stairs.originX, y: 0 }];
    this.pathDirection = CONFIG.stairs.initialFacing;
    while (this.steps.length <= CONFIG.stairs.ahead) this.appendStep();
    this.scheduleBrake();
    return true;
  }
  get age() { return ageRules(this.wallet); }
  appendStep(recycled = {}) {
    const last = this.steps.at(-1); const nextId = last.id + 1;
    const { minColumn, maxColumn, turnChance, openingStraightSteps, stepX, stepY, originX } = CONFIG.stairs;
    if (nextId > openingStraightSteps && this.random() < turnChance) this.pathDirection *= -1;
    if (last.column + this.pathDirection > maxColumn) this.pathDirection = -1;
    if (last.column + this.pathDirection < minColumn) this.pathDirection = 1;
    Object.assign(recycled, { id: nextId, column: last.column + this.pathDirection, x: originX + (last.column + this.pathDirection) * stepX, y: -nextId * stepY });
    this.steps.push(recycled);
  }
  get current() { return this.steps.find((step) => step.id === this.state.step); }
  get next() { return this.steps.find((step) => step.id === this.state.step + 1); }
  get nextDirection() { return Math.sign(this.next.x - this.current.x); }
  get expression() { return this.state.mode === MODE.STUMBLE ? 'dizzy' : this.state.combo >= CONFIG.rules.comboEvery ? 'star' : 'smile'; }
  reward(coins) { this.state.coins += coins; this.wallet?.credit(coins); }
  takeEvents() { return this.events.splice(0); }
  scheduleBrake() {
    const s = this.state;
    const candidate = s.step + CONFIG.brake.minSteps + Math.floor(this.random() * (CONFIG.brake.maxSteps - CONFIG.brake.minSteps + 1));
    const edge = s.nextPuzzle - CONFIG.puzzle.brakeExclusionSteps;
    s.nextBrake = s.step >= edge || candidate >= edge && candidate <= s.nextPuzzle ? null : candidate;
  }
  openPuzzle() {
    const s = this.state;
    const scenario = SCENARIOS[((this.runPuzzleOffset ?? 0) + Math.floor(s.nextPuzzle / CONFIG.puzzle.everySteps) - 1) % SCENARIOS.length];
    const choices = [...scenario.choices];
    if (this.random() < 0.5) choices.reverse();
    s.mode = MODE.PUZZLE; s.pendingPuzzle = false; s.lastClimbAt = null;
    s.puzzle = { id: scenario.id, choices, solved: false, celebrationMs: 0, wrongMs: 0, wrongIndex: -1, openMs: 0 };
    this.events.push({ type: 'puzzle', scenario: scenario.id, speech: scenario.speech });
  }
  choose(index) {
    const s = this.state; const p = s.puzzle;
    if (s.paused || s.mode !== MODE.PUZZLE || p.solved || ![0, 1].includes(index)) return null;
    const scenario = SCENARIOS.find((item) => item.id === p.id);
    if (p.choices[index] !== scenario.answer) {
      recordCogStat(this.wallet, 'pattern', false);
      p.wrongMs = CONFIG.puzzle.wrongMs; p.wrongIndex = index;
      return { type: 'puzzle-miss' };
    }
    recordCogStat(this.wallet, 'pattern', true);
    if (this.roundStats.active) this.roundStats.bridgeSolved += 1;
    p.solved = true; p.celebrationMs = CONFIG.puzzle.celebrationMs; p.wrongMs = 0;
    s.gauge = 1;
    if (this.wallet?.data?.progress?.stairs) {
      this.wallet.data.progress.stairs.cleared = Math.min(100000, (this.wallet.data.progress.stairs.cleared || 0) + 1);
    }
    this.reward(CONFIG.puzzle.chestCoins);
    return { type: 'puzzle-win', coins: CONFIG.puzzle.chestCoins };
  }
  drainWindowMs() {
    const { gaugeBaseMs, gaugeMinMs, gaugeStepDecay } = CONFIG.stairs;
    const raw = Math.max(gaugeMinMs, gaugeBaseMs / (1 + this.state.step * gaugeStepDecay));
    return raw / (this.age.speedScale || 1);
  }
  collapse() {
    const completed = this.finalizeRound('collapse');
    if (this.eventsEnabled && completed && completed.peakStep >= 3) {
      const initTier = completed.peakStep >= 45 || completed.quizSolved >= 2 ? 2
        : completed.peakStep >= 18 || completed.quizSolved >= 1 || (completed.jackpots ?? 0) >= 2 ? 1
        : 0;
      const spec = CHEST_TIERS[initTier];
      this.jackpotChest = {
        roundId: completed.roundId,
        tier: initTier,
        tierId: spec.id,
        tierLabel: spec.label,
        tapsLeft: 3,
        opened: false,
        upgradedLastTap: false,
        rewardCoins: spec.coins,
      };
    } else {
      this.jackpotChest = null;
    }
    const s = this.state;
    this.buffer.clear();
    Object.assign(s, {
      mode: MODE.STUMBLE,
      stumbleRemainingMs: CONFIG.rules.stumbleMs,
      step: 0,
      combo: 0,
      rhythm: 0,
      lastClimbAt: null,
      facing: CONFIG.stairs.initialFacing,
      gauge: 1,
      collapseBannerMs: CONFIG.stairs.collapseMs,
      supernovaMs: 0,
      brakeRemainingMs: 0,
      autoRemaining: 0,
      nextPuzzle: CONFIG.puzzle.everySteps,
      pendingPuzzle: false,
      puzzle: null,
    });
    this.steps = [{ id: 0, column: 0, x: CONFIG.stairs.originX, y: 0 }];
    this.pathDirection = CONFIG.stairs.initialFacing;
    while (this.steps.length <= CONFIG.stairs.ahead) this.appendStep();
    this.scheduleBrake();
    const ev = { type: 'collapse', x: this.current.x, y: this.current.y };
    this.events.push(ev);
    return ev;
  }
  advance(deltaMs) {
    const s = this.state;
    if (s.paused || !Number.isFinite(deltaMs) || deltaMs <= 0) return;
    s.elapsedMs += deltaMs;
    s.collapseBannerMs = Math.max(0, (s.collapseBannerMs ?? 0) - deltaMs);
    s.supernovaMs = Math.max(0, (s.supernovaMs ?? 0) - deltaMs);
    let left = deltaMs;
    // Consume transitions at exact boundaries, including the five automatic hops and live urgency gauge drain.
    while (left > 0) {
      if (s.mode === MODE.STUMBLE) {
        const used = Math.min(left, s.stumbleRemainingMs); left -= used; s.stumbleRemainingMs -= used;if(s.stumbleRemainingMs<1e-7)s.stumbleRemainingMs=0;
        if (!s.stumbleRemainingMs) s.mode = MODE.PLAYING; else break;
      } else if ([MODE.BRAKE_WARNING, MODE.BRAKE_HOLD, MODE.AUTO_CLIMB].includes(s.mode)) {
        const used = Math.min(left, s.brakeRemainingMs); left -= used; s.brakeRemainingMs -= used;if(s.brakeRemainingMs<1e-7)s.brakeRemainingMs=0;
        if (s.mode === MODE.BRAKE_WARNING && s.step > 0) {
          s.gauge = Math.max(0.08, s.gauge - used / this.drainWindowMs());
        }
        if (s.brakeRemainingMs > 0) break;
        if (s.mode === MODE.BRAKE_WARNING) {
          s.mode = MODE.BRAKE_HOLD; s.brakeRemainingMs = this.age.brakeHoldMs; s.lastClimbAt = null;
          this.events.push({ type: 'brake-hold' });
        } else if (s.mode === MODE.BRAKE_HOLD) {
          this.wallet?.addStats({brakes:1,brakeWins:1},false);this.reward(CONFIG.brake.coins); s.mode = MODE.AUTO_CLIMB; s.lastClimbAt = null;
          s.gauge = 1;
          s.autoRemaining = CONFIG.brake.autoSteps; s.brakeRemainingMs = CONFIG.brake.autoStepMs;
          this.events.push({ type: 'brake-win', coins: CONFIG.brake.coins });
        } else if (s.autoRemaining > 0) {
          s.facing = this.nextDirection;
          this.events.push(this.move(true)); s.autoRemaining -= 1;
          s.brakeRemainingMs = (s.supernovaMs ?? 0) > 0 ? 55 : CONFIG.brake.autoStepMs;
          if (s.step >= s.nextPuzzle) s.pendingPuzzle = true;
        } else {
          if (s.pendingPuzzle) this.openPuzzle();
          else { s.mode = MODE.PLAYING; this.scheduleBrake(); }
        }
      } else if (s.mode === MODE.PUZZLE) {
        const p = s.puzzle;
        p.openMs = Math.min(10000, (p.openMs ?? 0) + left);
        p.wrongMs = Math.max(0, p.wrongMs - left);
        if (p.solved) {
          p.celebrationMs = Math.max(0, p.celebrationMs - left);
          if (!p.celebrationMs) {
            s.nextPuzzle += CONFIG.puzzle.everySteps; s.puzzle = null; s.mode = MODE.PLAYING;
            s.gauge = 1;
            this.scheduleBrake(); this.events.push({ type: 'puzzle-exit' });
          }
        }
        break;
      } else if (s.mode === MODE.PLAYING && s.step > 0) {
        const windowMs = this.drainWindowMs();
        const maxLeft = s.gauge * windowMs;
        if (left >= maxLeft) {
          left -= maxLeft;
          this.collapse();
        } else {
          s.gauge = Math.max(0, s.gauge - left / windowMs);
          break;
        }
      } else break;
    }
    this.flushBuffer();
  }
  flushBuffer(){
    if(this.state.mode!==MODE.PLAYING)return;
    let action;while((action=this.buffer.take(this.state.elapsedMs))!==null){const event=this.act(action);if(event)this.events.push(event);}
  }
  setPaused(paused) {
    const wasPaused = this.state.paused;
    this.state.paused = Boolean(paused);
    if (paused) { this.buffer.clear();this.state.lastClimbAt = null; this.state.rhythm = 0; }
    if (wasPaused && !paused && [MODE.BRAKE_HOLD, MODE.BRAKE_WARNING].includes(this.state.mode)) {
      this.state.mode = MODE.BRAKE_WARNING; this.state.brakeRemainingMs = this.age.brakeWarningMs;
      this.events.push({ type: 'brake-warning' });
    }
  }
  stumble(brake = false) {
    const s = this.state;const brakeFailure=brake&&s.mode===MODE.BRAKE_HOLD;
    if (this.roundStats.active && s.step > 0) {
      this.roundStats.taps += 1;
      this.roundStats.stumbles += 1;
      if (this.roundStats.firstStumbleStep === null) this.roundStats.firstStumbleStep = s.step;
    }
    s.mode = MODE.STUMBLE; s.stumbleRemainingMs = CONFIG.rules.stumbleMs;
    s.combo = 0; s.rhythm = 0; s.lastClimbAt = null;
    if (s.step > 0) s.gauge = Math.max(0.12, s.gauge - CONFIG.stairs.gaugeStumbleCost);
    if(brakeFailure)this.wallet?.addStats({brakes:1});
    if (brake) this.scheduleBrake();
    return { type: 'stumble', x: this.current.x, y: this.current.y };
  }
  move(auto = false, turned = false) {
    const s = this.state; const from = { x: this.current.x, y: this.current.y };
    const startingFromGround = s.step === 0;
    if (startingFromGround && this.jackpotChest && !this.jackpotChest.opened) {
      this.openJackpotChestNow(false);
    }
    if (startingFromGround) this.jackpotChest = null;
    const prevFever = feverStageFor(s.combo, s.mode);
    s.step += 1;
    if (!this.roundStats.active) {
      if (startingFromGround && this.lastCompletedRound && !this.lastCompletedRound.retried) {
        this.recordRoundReaction(this.lastCompletedRound.reaction, true);
      }
      this.roundSeq += 1;
      this.roundStats = {
        ...this.freshRoundStats(),
        active: true,
        roundId: `stairs-${Date.now().toString(36)}-${this.roundSeq}`,
        startedAtMs: s.elapsedMs,
        startedWallIso: new Date().toISOString(),
        peakStep: s.step,
      };
    }
    this.roundStats.peakStep = Math.max(this.roundStats.peakStep, s.step);
    if (s.step > s.best) {
      s.best = s.step;
      if (s.step === 25 || s.step % 10 === 0) writeFunRecord(this.wallet, 'stairs', { bestStep: s.best });
    }
    let bonus = 0; let intervalMs = null; let awakened = 0; let jackpot = false;
    if (!auto) {
      const chainWindow = CONFIG.rhythm.chainWindowMs * (this.age.id === '7-8' ? 1.25 : 1);
      s.combo += 1; intervalMs = s.lastClimbAt === null ? null : s.elapsedMs - s.lastClimbAt;
      s.rhythm = intervalMs !== null && intervalMs <= chainWindow ? Math.min(s.rhythm + 1, CONFIG.rhythm.maxNote + 1) : 1;
      s.lastClimbAt = s.elapsedMs;
      this.roundStats.taps += 1;
      this.roundStats.maxCombo = Math.max(this.roundStats.maxCombo, s.combo);
      if (intervalMs !== null && intervalMs > 0) {
        this.roundStats.tapIntervalsSum += intervalMs;
        this.roundStats.tapIntervalsCount += 1;
      }
      const nextFever = feverStageFor(s.combo, s.mode);
      if (nextFever > prevFever) awakened = nextFever;
      bonus = s.combo % CONFIG.rules.comboEvery === 0 ? CONFIG.rules.comboCoins : 0;
      if (this.eventsEnabled && nextFever >= 3) bonus += 2;
      if (this.eventsEnabled && isJackpotStep(s.step) && intervalMs !== null && intervalMs > 0 && intervalMs <= 540) {
        jackpot = true;
        this.roundStats.jackpots += 1;
        bonus += (nextFever >= 2 ? 9 : 4) * CONFIG.rules.stepCoins;
      }
      s.gauge = (bonus > 0 || jackpot) ? 1 : Math.min(1, s.gauge + CONFIG.stairs.gaugeRefill);
      this.reward(CONFIG.rules.stepCoins + bonus);
    } else {
      s.gauge = 1;
      if (this.eventsEnabled && (s.supernovaMs ?? 0) > 0) {
        bonus = 2;
        this.reward(bonus);
      }
    }
    const curFever = feverStageFor(s.combo, s.mode);
    const event = { type: 'jump', turned, from, x: this.current.x, y: this.current.y, bonus, auto,
      step: s.step, combo: s.combo, feverStage: curFever, awakened, jackpot,
      direction: s.facing, noteIndex: auto ? 5 : s.rhythm - 1, intervalMs };
    while (this.steps.at(-1).id < s.step + CONFIG.stairs.ahead) {
      this.appendStep(this.steps[0].id < s.step - CONFIG.stairs.behind ? this.steps.shift() : {});
    }
    return event;
  }
  act(action) {
    const s = this.state;
    if (![ACTION.TURN, ACTION.CLIMB].includes(action)) return null;
    this.metrics.received += 1;
    if (s.paused || ![MODE.PLAYING, MODE.BRAKE_WARNING, MODE.BRAKE_HOLD].includes(s.mode)) {
      if(!s.paused&&s.mode===MODE.STUMBLE&&s.stumbleRemainingMs<=CONFIG.engine.bufferMs)this.buffer.push(action,s.elapsedMs);
      this.metrics.blocked += 1; return null;
    }
    this.metrics.accepted += 1; s.lastActionAt = s.elapsedMs;
    if (s.mode === MODE.BRAKE_HOLD) return this.stumble(true);
    const turned = action === ACTION.TURN;
    const wantedFacing = turned ? -s.facing : s.facing;
    s.facing = wantedFacing;
    if (wantedFacing !== this.nextDirection) return this.stumble(s.mode === MODE.BRAKE_WARNING);
    const event = this.move(false, turned);
    if (this.eventsEnabled) {
      if (s.step >= s.nextPuzzle) this.openPuzzle();
      else if (s.mode === MODE.PLAYING && s.nextBrake !== null && s.step >= s.nextBrake && s.nextPuzzle - s.step > CONFIG.puzzle.brakeExclusionSteps) {
        s.mode = MODE.BRAKE_WARNING; s.brakeRemainingMs = this.age.brakeWarningMs;
        this.events.push({ type: 'brake-warning' });
      }
    }
    return event;
  }
  exportCheckpoint() {
    const s = this.state;
    return {
      count: s.step,
      score: s.coins,
      combo: s.combo,
      facing: s.facing,
      gauge: Number(s.gauge.toFixed(4)),
      pathDirection: this.pathDirection,
      nextBrake: s.nextBrake,
      nextPuzzle: s.nextPuzzle,
      steps: this.steps.map(st => ({ id: st.id, column: st.column })),
    };
  }
  restoreCheckpoint(cp) {
    if (!cp || !Number.isSafeInteger(cp.count) || cp.count < 1 || cp.count > 100000) return false;
    if (!Array.isArray(cp.steps) || cp.steps.length < 2 || cp.steps.length > 32) return false;
    const { minColumn, maxColumn, stepX, stepY, originX } = CONFIG.stairs;
    const rebuilt = [];
    for (const st of cp.steps) {
      if (!st || !Number.isSafeInteger(st.id) || st.id < 0 || !Number.isSafeInteger(st.column) || st.column < minColumn || st.column > maxColumn) return false;
      rebuilt.push({ id: st.id, column: st.column, x: originX + st.column * stepX, y: -st.id * stepY });
    }
    if (!rebuilt.some(st => st.id === cp.count) || !rebuilt.some(st => st.id === cp.count + 1)) return false;
    this.steps = rebuilt;
    this.pathDirection = cp.pathDirection === -1 ? -1 : 1;
    this.state.step = cp.count;
    this.state.best = Math.max(this.state.best, cp.count);
    this.state.coins = Number.isSafeInteger(cp.score) && cp.score >= 0 ? cp.score : 0;
    this.state.combo = Number.isSafeInteger(cp.combo) && cp.combo >= 0 ? cp.combo : 0;
    this.state.facing = cp.facing === -1 ? -1 : 1;
    this.state.gauge = Number.isFinite(cp.gauge) ? Math.max(0.35, Math.min(1, cp.gauge)) : 1;
    this.state.collapseBannerMs = 0;
    this.state.mode = MODE.PLAYING;
    this.state.puzzle = null;
    this.state.pendingPuzzle = false;
    this.state.brakeRemainingMs = 0;
    this.state.stumbleRemainingMs = 0;
    this.state.lastClimbAt = null;
    this.roundSeq += 1;
    this.roundStats = {
      ...this.freshRoundStats(),
      active: true,
      roundId: `stairs-${Date.now().toString(36)}-${this.roundSeq}`,
      startedAtMs: this.state.elapsedMs,
      startedWallIso: new Date().toISOString(),
      peakStep: cp.count,
      taps: cp.count,
      maxCombo: this.state.combo,
    };
    this.runPuzzleOffset = Math.max(0, (this.wallet?.data?.progress?.stairs?.cleared ?? 0) - Math.floor(cp.count / CONFIG.puzzle.everySteps));
    this.state.nextPuzzle = Number.isSafeInteger(cp.nextPuzzle) && cp.nextPuzzle > cp.count ? cp.nextPuzzle : (Math.floor(cp.count / CONFIG.puzzle.everySteps) + 1) * CONFIG.puzzle.everySteps;
    this.state.nextBrake = Number.isSafeInteger(cp.nextBrake) && cp.nextBrake > cp.count ? cp.nextBrake : null;
    if (this.state.nextBrake === null) this.scheduleBrake();
    while (this.steps.at(-1).id < this.state.step + CONFIG.stairs.ahead) this.appendStep();
    return true;
  }
  snapshot() {
    return { ...this.state, feverStage: this.feverStage,
      puzzle: this.state.puzzle ? { ...this.state.puzzle, choices: [...this.state.puzzle.choices] } : null,
      expression: this.expression, future: { ...this.state.future }, nextDirection: this.nextDirection,
      current: { ...this.current }, next: { ...this.next }, stepObjects: this.steps.length, metrics: { ...this.metrics },
      lastCompletedRound: this.lastCompletedRound ? { ...this.lastCompletedRound } : null,
      jackpotChest: this.jackpotChest ? { ...this.jackpotChest } : null };
  }
}
