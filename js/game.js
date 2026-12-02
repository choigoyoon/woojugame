import { ACTION, CONFIG, MODE, ageRules } from './config.js';
import { SCENARIOS } from './scenarios.js';
import { InputBuffer } from './engine.js';
import { readFunRecords, writeFunRecord, recordCogStat } from './fun-games.js';

/** Stair rules and rewards, independent of Canvas/DOM. */
export class Game {
  constructor(random = Math.random, { wallet = null, events = true } = {}) {
    this.random = random; this.wallet = wallet; this.eventsEnabled = events;
    this.events = [];this.buffer=new InputBuffer();
    const initialBest = readFunRecords(wallet).stairs.bestStep;
    this.runPuzzleOffset = wallet?.data?.progress?.stairs?.cleared ?? 0;
    this.state = {
      mode: MODE.PLAYING, paused: false, step: 0, best: initialBest, coins: 0, combo: 0,
      facing: CONFIG.stairs.initialFacing, elapsedMs: 0, stumbleRemainingMs: 0,
      lastActionAt: null, lastClimbAt: null, rhythm: 0,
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
    s.mode = MODE.PUZZLE; s.pendingPuzzle = false;
    s.puzzle = { id: scenario.id, choices, solved: false, celebrationMs: 0, wrongMs: 0, wrongIndex: -1 };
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
    p.solved = true; p.celebrationMs = CONFIG.puzzle.celebrationMs; p.wrongMs = 0;
    if (this.wallet?.data?.progress?.stairs) {
      this.wallet.data.progress.stairs.cleared = Math.min(100000, (this.wallet.data.progress.stairs.cleared || 0) + 1);
    }
    this.reward(CONFIG.puzzle.chestCoins);
    return { type: 'puzzle-win', coins: CONFIG.puzzle.chestCoins };
  }
  advance(deltaMs) {
    const s = this.state;
    if (s.paused || !Number.isFinite(deltaMs) || deltaMs <= 0) return;
    s.elapsedMs += deltaMs;
    let left = deltaMs;
    // Consume transitions at exact boundaries, including the five automatic hops.
    while (left > 0) {
      if (s.mode === MODE.STUMBLE) {
        const used = Math.min(left, s.stumbleRemainingMs); left -= used; s.stumbleRemainingMs -= used;if(s.stumbleRemainingMs<1e-7)s.stumbleRemainingMs=0;
        if (!s.stumbleRemainingMs) s.mode = MODE.PLAYING; else break;
      } else if ([MODE.BRAKE_WARNING, MODE.BRAKE_HOLD, MODE.AUTO_CLIMB].includes(s.mode)) {
        const used = Math.min(left, s.brakeRemainingMs); left -= used; s.brakeRemainingMs -= used;if(s.brakeRemainingMs<1e-7)s.brakeRemainingMs=0;
        if (s.brakeRemainingMs > 0) break;
        if (s.mode === MODE.BRAKE_WARNING) {
          s.mode = MODE.BRAKE_HOLD; s.brakeRemainingMs = this.age.brakeHoldMs;
          this.events.push({ type: 'brake-hold' });
        } else if (s.mode === MODE.BRAKE_HOLD) {
          this.wallet?.addStats({brakes:1,brakeWins:1},false);this.reward(CONFIG.brake.coins); s.mode = MODE.AUTO_CLIMB;
          s.autoRemaining = CONFIG.brake.autoSteps; s.brakeRemainingMs = CONFIG.brake.autoStepMs;
          this.events.push({ type: 'brake-win', coins: CONFIG.brake.coins });
        } else if (s.autoRemaining > 0) {
          s.facing = this.nextDirection;
          this.events.push(this.move(true)); s.autoRemaining -= 1;
          s.brakeRemainingMs = CONFIG.brake.autoStepMs;
          if (s.step >= s.nextPuzzle) s.pendingPuzzle = true;
        } else {
          if (s.pendingPuzzle) this.openPuzzle();
          else { s.mode = MODE.PLAYING; this.scheduleBrake(); }
        }
      } else if (s.mode === MODE.PUZZLE) {
        const p = s.puzzle;
        p.wrongMs = Math.max(0, p.wrongMs - left);
        if (p.solved) {
          p.celebrationMs = Math.max(0, p.celebrationMs - left);
          if (!p.celebrationMs) {
            s.nextPuzzle += CONFIG.puzzle.everySteps; s.puzzle = null; s.mode = MODE.PLAYING;
            this.scheduleBrake(); this.events.push({ type: 'puzzle-exit' });
          }
        }
        break;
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
    s.mode = MODE.STUMBLE; s.stumbleRemainingMs = CONFIG.rules.stumbleMs;
    s.combo = 0; s.rhythm = 0; s.lastClimbAt = null;
    if(brakeFailure)this.wallet?.addStats({brakes:1});
    if (brake) this.scheduleBrake();
    return { type: 'stumble', x: this.current.x, y: this.current.y };
  }
  move(auto = false) {
    const s = this.state; const from = { x: this.current.x, y: this.current.y };
    s.step += 1;
    if (s.step > s.best) {
      s.best = s.step;
      if (s.step === 25 || s.step % 10 === 0) writeFunRecord(this.wallet, 'stairs', { bestStep: s.best });
    }
    let bonus = 0; let intervalMs = null;
    if (!auto) {
      const chainWindow = CONFIG.rhythm.chainWindowMs * (this.age.id === '7-8' ? 1.25 : 1);
      s.combo += 1; intervalMs = s.lastClimbAt === null ? null : s.elapsedMs - s.lastClimbAt;
      s.rhythm = intervalMs !== null && intervalMs <= chainWindow ? Math.min(s.rhythm + 1, CONFIG.rhythm.maxNote + 1) : 1;
      s.lastClimbAt = s.elapsedMs;
      bonus = s.combo % CONFIG.rules.comboEvery === 0 ? CONFIG.rules.comboCoins : 0;
      this.reward(CONFIG.rules.stepCoins + bonus);
    }
    const event = { type: 'jump', from, x: this.current.x, y: this.current.y, bonus, auto,
      step: s.step, combo: s.combo, direction: s.facing, noteIndex: auto ? 5 : s.rhythm - 1, intervalMs };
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
    if (action === ACTION.TURN) { s.facing *= -1; return { type: 'turn' }; }
    if (s.facing !== this.nextDirection) return this.stumble(s.mode === MODE.BRAKE_WARNING);
    const event = this.move();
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
    this.state.mode = MODE.PLAYING;
    this.state.puzzle = null;
    this.state.pendingPuzzle = false;
    this.state.brakeRemainingMs = 0;
    this.state.stumbleRemainingMs = 0;
    this.runPuzzleOffset = Math.max(0, (this.wallet?.data?.progress?.stairs?.cleared ?? 0) - Math.floor(cp.count / CONFIG.puzzle.everySteps));
    this.state.nextPuzzle = Number.isSafeInteger(cp.nextPuzzle) && cp.nextPuzzle > cp.count ? cp.nextPuzzle : (Math.floor(cp.count / CONFIG.puzzle.everySteps) + 1) * CONFIG.puzzle.everySteps;
    this.state.nextBrake = Number.isSafeInteger(cp.nextBrake) && cp.nextBrake > cp.count ? cp.nextBrake : null;
    if (this.state.nextBrake === null) this.scheduleBrake();
    while (this.steps.at(-1).id < this.state.step + CONFIG.stairs.ahead) this.appendStep();
    return true;
  }
  snapshot() {
    return { ...this.state, puzzle: this.state.puzzle ? { ...this.state.puzzle, choices: [...this.state.puzzle.choices] } : null,
      expression: this.expression, future: { ...this.state.future }, nextDirection: this.nextDirection,
      current: { ...this.current }, next: { ...this.next }, stepObjects: this.steps.length, metrics: { ...this.metrics } };
  }
}
