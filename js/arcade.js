import { CONFIG, ageRules } from './config.js';
import { Game } from './game.js';
import { CampaignBattle, normalizeProgress } from './campaign.js';
import { Runner } from './runner.js';
import { Plaza } from './plaza.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor, readFunRecords, writeFunRecord } from './fun-games.js';
import { StarRun } from './star-run.js';

export const PLAY_MODES = Object.freeze(['starcode','prism','orbit','starrun','stairs','battle','runner','plaza','merge','breaker','shooter','survivor']);

// An input callback can precede a RAF callback with an older frame timestamp.
// Never move this cursor backwards or the same interval would be simulated twice.
export class FrameClock {
  constructor(now = 0) { this.last = now; }
  reset(now) { this.last = now; }
  tick(now) {
    if (!Number.isFinite(now)) return 0;
    const current = Math.max(this.last, now);
    const delta = Math.min(CONFIG.arcade.maxFrameMs, current - this.last);
    this.last = current;
    return delta;
  }
}

export class Arcade {
  constructor(profile, random = Math.random) {
    this.profile = profile; this.mode = 'lobby'; this.clock = 0; this.lastInputAt = -Infinity; this.paused = false;
    this.stairs = new Game(random, { wallet: profile }); this.battle = new CampaignBattle(random, profile);
    this.runner=new Runner(profile);this.plaza=new Plaza(profile);
    this.merge=new PlanetMerge(profile,random);this.breaker=new NeonBreaker(profile,random);
    this.shooter=new GalaxyShooter(profile,random);this.survivor=new StarSurvivor(profile,random);
    this.starrun=new StarRun(profile,random);
    this.playFraction=0;this.saveClock=0;
    this.studios=null;this.pendingStudioResume=null;
    this.stairs.setPaused(true); this.battle.setPaused(true);
  }
  attachStudios(studios = null) { this.studios = studios; return this; }
  syncFromProfile() {
    const p = this.profile;
    const rec = readFunRecords(p);
    const norm = normalizeProgress(p?.data?.progress);
    this.stairs.reset();
    this.battle.progress = norm.battle;
    this.battle.pendingCoins = 0;
    this.battle.pendingStats = {};
    this.battle.dirty = false;
    this.battle.resetRound();
    if (this.battle.progress.cleared === 3) {
      this.battle.progress.round = 2;
      this.battle.resetRound();
      this.battle.state.phase = 'complete';
      this.battle.state.resultMs = CONFIG.campaign.resultGuardMs;
    }
    this.runner.progress = { ...norm.runner, checkpoint: null };
    this.runner.pendingCoins = 0;
    this.runner.pendingStats = {};
    this.runner.state.round = norm.runner.cleared;
    this.runner.state.completed = 0;
    this.runner.state.slot = 0;
    this.runner.state.goldMs = 0;
    this.plaza.progress = { ...norm.plaza, checkpoint: null };
    this.plaza.pendingCoins = 0;
    this.plaza.pendingStats = {};
    this.plaza.state.round = norm.plaza.cleared;
    this.plaza.state.phase = 'briefing';
    this.plaza.state.elapsedMs = 0;
    this.plaza.populate();
    this.merge.best = rec.merge.best;
    this.merge.maxMerges = rec.merge.maxMerges;
    this.merge.maxTier = rec.merge.maxTier;
    this.merge.reset();
    this.breaker.best = rec.breaker.best;
    this.breaker.maxWave = rec.breaker.maxWave;
    this.breaker.reset();
    this.shooter.best = rec.shooter.best;
    this.shooter.maxWave = rec.shooter.maxWave;
    this.shooter.reset();
    this.survivor.best = rec.survivor.best;
    this.survivor.maxLevel = rec.survivor.maxLevel;
    this.survivor.eliteKills = rec.survivor.eliteKills;
    this.survivor.reset();
    this.starrun.best = rec.starrun?.best ?? 0;
    this.starrun.maxConstellations = rec.starrun?.maxConstellations ?? 0;
    this.starrun.reset();
    this.pendingStudioResume = null;
    this.syncPaused();
    return this;
  }
  interact() { this.lastInputAt = this.clock; }
  canHome(held = false) {
    if (held) return false;
    if (this.mode === 'starcode' || this.mode === 'prism' || this.mode === 'orbit') return true;
    if (['starrun','merge','breaker','shooter','survivor'].includes(this.mode) && this[this.mode].state.over) return true;
    return this.clock - this.lastInputAt >= CONFIG.arcade.homeIdleMs;
  }
  enter(mode) {
    if (this.mode !== 'lobby' || ![...PLAY_MODES,'profile','parents','story','codex'].includes(mode)) return false;
    this.mode = mode; this.interact();
    if (mode === 'runner' && !this.runner.state.goldMs) {
      this.runner.briefMs = ageRules(this.profile).id === '7-8' ? 3600 : 2400;
    }
    this.syncPaused(); return true;
  }
  buildActiveRun(now = Date.now()) {
    const m = this.mode;
    if (!PLAY_MODES.includes(m)) return null;
    if (m === 'starcode') {
      const sc = this.studios?.starCode;
      if (!sc || sc.tab !== 'puzzle' || sc.customMode) return null;
      if (sc.world?.status === 'won') return 'finished';
      return (sc.program.length > 0 || sc.attempts > 0 || sc.stageIdx > 0)
        ? { mode: 'starcode', updatedAt: now, state: { stageIdx: sc.stageIdx, stageCode: sc.stage?.code ?? '1-1', program: sc.program, fnBody: sc.fnBody, attempts: sc.attempts } }
        : null;
    }
    if (m === 'prism') {
      const pr = this.studios?.prismMaze;
      if (!pr || pr.labMode) return null;
      if (pr.wonLatch) return 'finished';
      return (pr.placed.size > 0 || pr.moves > 0 || pr.stageIdx > 0)
        ? { mode: 'prism', updatedAt: now, state: { stageIdx: pr.stageIdx, stageCode: pr.stage?.code ?? '1-1', placed: [...pr.placed.entries()], moves: pr.moves } }
        : null;
    }
    if (m === 'orbit') {
      const ob = this.studios?.orbitSling;
      if (!ob || ob.labMode) return null;
      if (ob.wonLatch) return 'finished';
      return (ob.shots > 0 || ob.stageIdx > 0)
        ? { mode: 'orbit', updatedAt: now, state: { stageIdx: ob.stageIdx, stageCode: ob.stage?.code ?? '1-1', angleDeg: ob.angleDeg, powerPct: ob.powerPct, shots: ob.shots } }
        : null;
    }
    if (m === 'stairs') {
      return this.stairs.state.step >= 1 ? { mode: 'stairs', updatedAt: now, state: this.stairs.exportCheckpoint() } : null;
    }
    if (m === 'battle') {
      if (this.battle.state.phase !== 'combat') return 'finished';
      return (this.battle.state.waveMs >= 500 || this.battle.state.round > 0)
        ? { mode: 'battle', updatedAt: now, state: { roundIndex: this.battle.state.round, squadSize: this.battle.state.squad, weaponType: this.battle.state.weapon, starsEarned: this.battle.state.roundCoins } }
        : null;
    }
    if (m === 'runner') {
      return (this.runner.state.elapsedMs >= 500 || this.runner.state.slot > 0 || this.runner.state.coins > 0)
        ? { mode: 'runner', updatedAt: now, state: { distanceLeft: Math.max(10, (3 - this.runner.state.slot) * 40), slot: this.runner.state.slot, score: Math.round(this.runner.state.distance), coins: this.runner.state.coins, boostCharge: this.runner.state.goldMs > 0 ? 100 : Math.round((this.runner.state.slot / 3) * 100) } }
        : null;
    }
    if (m === 'plaza') {
      if (this.plaza.state.phase === 'success') return 'finished';
      return this.plaza.state.phase === 'active'
        ? { mode: 'plaza', updatedAt: now, state: { round: this.plaza.state.round, collectedA: this.plaza.state.collectedA, collectedB: this.plaza.state.collectedB, totalA: this.plaza.mission[0].count, totalB: this.plaza.mission[1].count } }
        : null;
    }
    const g = this[m];
    if (g.state.over) return 'finished';
    const hasProgress = m === 'merge' ? (g.orbs.length > 0 || g.state.score > 0) : (g.state.score > 0 || g.state.elapsedMs >= 500);
    return hasProgress ? { mode: m, updatedAt: now, state: g.exportCheckpoint() } : null;
  }
  flushActiveRun(save = true) {
    if (!this.profile || this.profile.writeProtected) return;
    const snap = this.buildActiveRun();
    if (snap === 'finished') {
      if (this.profile.data.activeRun?.mode === this.mode) this.profile.clearActiveRun(save);
    } else if (snap) {
      this.profile.setActiveRun(snap, save);
    }
  }
  restoreStudioCheckpoint(mode, state) {
    const s = state ?? {};
    if (mode === 'starcode' && this.studios?.starCode) {
      const sc = this.studios.starCode;
      sc.tab = 'puzzle';
      sc.selectStage(Number.isInteger(s.stageIdx) ? s.stageIdx : 0);
      if (Array.isArray(s.program)) sc.program = JSON.parse(JSON.stringify(s.program)).slice(0, sc.maxMainSlots);
      if (Array.isArray(s.fnBody)) sc.fnBody = s.fnBody.filter(x => typeof x === 'string').slice(0, 3);
      if (Number.isInteger(s.attempts) && s.attempts >= 0) sc.attempts = Math.min(99, s.attempts);
    } else if (mode === 'prism' && this.studios?.prismMaze) {
      const pr = this.studios.prismMaze;
      pr.selectStage(Number.isInteger(s.stageIdx) ? s.stageIdx : 0);
      if (Array.isArray(s.placed)) {
        for (const pair of s.placed) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && ['slash', 'back', 'split'].includes(pair[1])) {
            const [r, c] = pair[0].split(',').map(Number);
            if (Number.isInteger(r) && r >= 0 && r <= 5 && Number.isInteger(c) && c >= 0 && c <= 5 && !pr.isCellOccupiedFixed(r, c)) {
              pr.placed.set(`${r},${c}`, pair[1]);
            }
          }
        }
      }
      if (Number.isInteger(s.moves) && s.moves >= 0) pr.moves = Math.min(99, s.moves);
      pr.recomputeTrace(false);
    } else if (mode === 'orbit' && this.studios?.orbitSling) {
      const ob = this.studios.orbitSling;
      ob.selectStage(Number.isInteger(s.stageIdx) ? s.stageIdx : 0);
      if (Number.isFinite(s.angleDeg) && Number.isFinite(s.powerPct)) ob.setAim(s.angleDeg, s.powerPct);
      if (Number.isInteger(s.shots) && s.shots >= 0) ob.shots = Math.min(99, s.shots);
    }
  }
  applyPendingStudioResume() {
    if (!this.pendingStudioResume) return false;
    const { mode, state } = this.pendingStudioResume;
    this.pendingStudioResume = null;
    if (this.mode !== mode) return false;
    this.restoreStudioCheckpoint(mode, state);
    return true;
  }
  resumeRun() {
    const run = this.profile?.data?.activeRun;
    if (!run || this.mode !== 'lobby' || !PLAY_MODES.includes(run.mode)) return false;
    const { mode, state } = run;
    if (mode === 'stairs' && this.stairs.state.step === 0) {
      this.stairs.restoreCheckpoint(state);
    } else if (['starrun', 'merge', 'breaker', 'shooter', 'survivor'].includes(mode)) {
      const g = this[mode];
      const untouched = mode === 'merge' ? (g.orbs.length === 0 && g.state.score === 0) : g.state.elapsedMs === 0;
      if (untouched || g.state.over) g.restoreCheckpoint(state);
    }
    if (!this.enter(mode)) return false;
    if (['starcode', 'prism', 'orbit'].includes(mode)) {
      this.restoreStudioCheckpoint(mode, state);
      this.pendingStudioResume = { mode, state };
    }
    if (mode === 'plaza' && this.plaza.state.phase === 'briefing') this.plaza.start();
    return true;
  }
  dismissActiveRun() {
    this.profile?.clearActiveRun(true);
    return true;
  }
  applyAgeBand() {
    this.battle.syncAgeRules?.();
    if (this.battle.state.phase === 'combat' && this.battle.state.elapsedMs === 0) {
      this.battle.resetRound();
      this.battle.saveRun();
    }
    if (this.plaza.state.phase === 'briefing' && this.plaza.state.elapsedMs === 0) {
      this.plaza.populate();
      this.plaza.save();
    }
    if (this.breaker.state.elapsedMs === 0 && !this.breaker.state.over) {
      this.breaker.reset();
    }
    if (this.starrun.state.elapsedMs === 0 && !this.starrun.state.over) {
      this.starrun.reset();
    }
  }
  home(held = false) {
    if (this.mode === 'lobby' || (!['profile','parents','story','codex'].includes(this.mode) && !this.canHome(held))) return false;
    if (this.mode === 'stairs') {
      if (this.stairs.state.best > 0) writeFunRecord(this.profile, 'stairs', { bestStep: this.stairs.state.best });
      if (this.stairs.roundStats?.active) this.stairs.snapshotRoundProgress('home_exit');
    }
    this.flushActiveRun(false);
    this.mode = 'lobby'; this.syncPaused(); this.profile.save(); return true;
  }
  setPaused(paused) {
    const next = Boolean(paused);
    if (next && !this.paused) this.flushActiveRun(true);
    this.paused = next; this.syncPaused();
  }
  syncPaused() {
    this.stairs.setPaused(this.paused || this.mode !== 'stairs');
    this.battle.setPaused(this.paused || this.mode !== 'battle');
    this.runner.setPaused(this.paused||this.mode!=='runner');this.plaza.setPaused(this.paused||this.mode!=='plaza');
    this.merge.setPaused(this.paused||this.mode!=='merge');this.breaker.setPaused(this.paused||this.mode!=='breaker');
    this.shooter.setPaused(this.paused||this.mode!=='shooter');this.survivor.setPaused(this.paused||this.mode!=='survivor');
    this.starrun.setPaused(this.paused||this.mode!=='starrun');
  }
  advance(ms) {
    if (this.paused || !Number.isFinite(ms) || ms < 0) return;
    this.clock += ms;
    const funActive = ['starrun','merge','breaker','shooter','survivor'].includes(this.mode) && !this[this.mode].state.over;
    if (this.mode === 'starrun') this.starrun.advance(ms);
    if (this.mode === 'stairs') this.stairs.advance(ms);
    if (this.mode === 'battle') this.battle.advance(ms);
    if(this.mode==='runner')this.runner.advance(ms);if(this.mode==='plaza')this.plaza.advance(ms);
    if(this.mode==='merge')this.merge.advance(ms);if(this.mode==='breaker')this.breaker.advance(ms);
    if(this.mode==='shooter')this.shooter.advance(ms);if(this.mode==='survivor')this.survivor.advance(ms);
    if (this.profile?.data?.activeRun?.mode === this.mode && this.buildActiveRun() === 'finished') {
      this.profile.clearActiveRun(true);
    }
    if(this.mode==='starcode'||this.mode==='prism'||this.mode==='orbit'||this.mode==='stairs'||this.mode==='runner'||this.mode==='battle'&&this.battle.state.phase==='combat'||this.mode==='plaza'&&this.plaza.state.phase==='active'||funActive){this.playFraction+=ms;const whole=Math.floor(this.playFraction);this.playFraction-=whole;this.profile.addStats({playMs:whole},false);this.saveClock+=ms;if(this.saveClock>=1000){this.flushActiveRun(false);this.profile.save();this.saveClock=0;}}
  }
}
