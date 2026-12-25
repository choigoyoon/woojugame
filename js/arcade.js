import { CONFIG, ageRules } from './config.js';
import { Game } from './game.js';
import { CampaignBattle } from './campaign.js';
import { Runner } from './runner.js';
import { Plaza } from './plaza.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor, writeFunRecord } from './fun-games.js';
import { StarRun } from './star-run.js';

export const PLAY_MODES = Object.freeze(['starcode','starrun','stairs','battle','runner','plaza','merge','breaker','shooter','survivor']);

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
    this.stairs.setPaused(true); this.battle.setPaused(true);
  }
  interact() { this.lastInputAt = this.clock; }
  canHome(held = false) {
    if (held) return false;
    if (this.mode === 'starcode') return true;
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
    if (!PLAY_MODES.includes(m) || m === 'starcode') return null;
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
    if (this.mode === 'stairs' && this.stairs.state.best > 0) writeFunRecord(this.profile, 'stairs', { bestStep: this.stairs.state.best });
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
    if(this.mode==='stairs'||this.mode==='runner'||this.mode==='battle'&&this.battle.state.phase==='combat'||this.mode==='plaza'&&this.plaza.state.phase==='active'||funActive){this.playFraction+=ms;const whole=Math.floor(this.playFraction);this.playFraction-=whole;this.profile.addStats({playMs:whole},false);this.saveClock+=ms;if(this.saveClock>=1000){this.flushActiveRun(false);this.profile.save();this.saveClock=0;}}
  }
}
