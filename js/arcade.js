import { CONFIG } from './config.js';
import { Game } from './game.js';
import { CampaignBattle } from './campaign.js';
import { Runner } from './runner.js';
import { Plaza } from './plaza.js';
import { PlanetMerge, NeonBreaker, GalaxyShooter, StarSurvivor, writeFunRecord } from './fun-games.js';

export const PLAY_MODES = Object.freeze(['stairs','battle','runner','plaza','merge','breaker','shooter','survivor']);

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
    this.playFraction=0;this.saveClock=0;
    this.stairs.setPaused(true); this.battle.setPaused(true);
  }
  interact() { this.lastInputAt = this.clock; }
  canHome(held = false) {
    if (held) return false;
    if (['merge','breaker','shooter','survivor'].includes(this.mode) && this[this.mode].state.over) return true;
    return this.clock - this.lastInputAt >= CONFIG.arcade.homeIdleMs;
  }
  enter(mode) {
    if (this.mode !== 'lobby' || ![...PLAY_MODES,'profile','parents','story'].includes(mode)) return false;
    this.mode = mode; this.interact();
    this.syncPaused(); return true;
  }
  home(held = false) {
    if (this.mode === 'lobby' || (!['profile','parents','story'].includes(this.mode) && !this.canHome(held))) return false;
    if (this.mode === 'stairs' && this.stairs.state.best > 0) writeFunRecord(this.profile, 'stairs', { bestStep: this.stairs.state.best });
    this.mode = 'lobby'; this.syncPaused(); this.profile.save(); return true;
  }
  setPaused(paused) { this.paused = Boolean(paused); this.syncPaused(); }
  syncPaused() {
    this.stairs.setPaused(this.paused || this.mode !== 'stairs');
    this.battle.setPaused(this.paused || this.mode !== 'battle');
    this.runner.setPaused(this.paused||this.mode!=='runner');this.plaza.setPaused(this.paused||this.mode!=='plaza');
    this.merge.setPaused(this.paused||this.mode!=='merge');this.breaker.setPaused(this.paused||this.mode!=='breaker');
    this.shooter.setPaused(this.paused||this.mode!=='shooter');this.survivor.setPaused(this.paused||this.mode!=='survivor');
  }
  advance(ms) {
    if (this.paused || !Number.isFinite(ms) || ms < 0) return;
    this.clock += ms;
    const funActive = ['merge','breaker','shooter','survivor'].includes(this.mode) && !this[this.mode].state.over;
    if(this.mode==='stairs'||this.mode==='runner'||this.mode==='battle'&&this.battle.state.phase==='combat'||this.mode==='plaza'&&this.plaza.state.phase==='active'||funActive){this.playFraction+=ms;const whole=Math.floor(this.playFraction);this.playFraction-=whole;this.profile.addStats({playMs:whole},false);this.saveClock+=ms;if(this.saveClock>=1000){this.profile.save();this.saveClock=0;}}
    if (this.mode === 'stairs') this.stairs.advance(ms);
    if (this.mode === 'battle') this.battle.advance(ms);
    if(this.mode==='runner')this.runner.advance(ms);if(this.mode==='plaza')this.plaza.advance(ms);
    if(this.mode==='merge')this.merge.advance(ms);if(this.mode==='breaker')this.breaker.advance(ms);
    if(this.mode==='shooter')this.shooter.advance(ms);if(this.mode==='survivor')this.survivor.advance(ms);
  }
}
