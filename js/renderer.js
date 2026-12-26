import { ACTION, CONFIG, MODE } from './config.js';
import { Art } from './art.js';
import { AVATAR_PALETTE } from './profile.js';
import { drawBg, ensureSprites, spritesReady } from './sprites.js';
import { CHEST_TIERS, isJackpotStep } from './game.js';

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const TAU = Math.PI * 2;
const spring = () => ({ value: 0, velocity: 0 });

// Exact damped-spring integration: identical response at 30, 60 and 120 Hz.
export function advanceSpring(body, target, ms, frequency, damping) {
  const t = Math.max(0, ms) / 1000;
  const offset = body.value - target;
  const decay = Math.exp(-damping * frequency * t);
  const w = frequency * Math.sqrt(1 - damping * damping);
  const cos = Math.cos(w * t); const sin = Math.sin(w * t);
  const velocity = body.velocity;
  body.value = target + decay * (offset * cos + (velocity + damping * frequency * offset) / w * sin);
  body.velocity = decay * (velocity * cos - (damping * frequency * velocity + frequency * frequency * offset) / w * sin);
}

export function stairsControlSpec(mode, action) {
  const isTurn = action === ACTION.TURN;
  if (mode === MODE.BRAKE_HOLD) {
    return {
      blocked: true,
      faceKey: 'hold',
      baseShadow: '#0f172a',
      worstBg: '#1e293b',
      topColor: '#1e293b',
      botColor: '#0f172a',
      rimColor: '#ff657d',
      fg: '#fde047',
      label: '! 멈춰! 충전중',
      ariaLabel: '! 멈춰! 부스터 충전 중 (탭하지 않고 기다리기)',
    };
  }
  if (![MODE.PLAYING, MODE.BRAKE_WARNING].includes(mode)) {
    const auto = mode === MODE.AUTO_CLIMB;
    return {
      blocked: true,
      faceKey: auto ? 'auto' : 'wait',
      baseShadow: '#1e293b',
      worstBg: '#334155',
      topColor: '#334155',
      botColor: '#1e293b',
      rimColor: '#0b132b',
      fg: '#f8fafc',
      label: auto ? '★ 부스터 상승' : '잠시 대기',
      ariaLabel: auto ? '스타 부스터 자동 상승 중' : '자세 회복 대기 중',
    };
  }
  if (isTurn) {
    return {
      blocked: false,
      faceKey: 'play',
      baseShadow: '#3b0764',
      worstBg: '#6d28d9',
      topColor: '#6d28d9',
      botColor: '#4c1d95',
      rimColor: '#0b132b',
      fg: '#ffffff',
      label: '방향전환 오르기',
      ariaLabel: '방향 바꾸며 한 계단 오르기',
    };
  }
  return {
    blocked: false,
    faceKey: 'play',
    baseShadow: '#b45309',
    worstBg: '#f59e0b',
    topColor: '#fbbf24',
    botColor: '#f59e0b',
    rimColor: '#0b132b',
    fg: '#0b132b',
    label: '그대로 오르기',
    ariaLabel: '바라보는 방향으로 한 계단 오르기',
  };
}

export function skyForStep(step) {
  const height = Math.max(0, step);
  const { stratosphereStep, spaceStep, colors } = CONFIG.sky;
  const band = height < stratosphereStep ? 0 : 1;
  const t = smooth(clamp(band === 0 ? height / stratosphereStep : (height - stratosphereStep) / (spaceStep - stratosphereStep), 0, 1));
  return {
    night: smooth(clamp((height - stratosphereStep * 0.55) / (spaceStep - stratosphereStep * 0.55), 0, 1)),
    colors: colors[band].map((hex, index) => {
      const a = parseInt(hex.slice(1), 16); const b = parseInt(colors[band + 1][index].slice(1), 16);
      return '#' + [16, 8, 0].map((shift) => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t)).toString(16).padStart(2, '0')).join('');
    }),
  };
}

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.art = new Art(this.ctx);
    this.game = game;
    this.ratio = 1;
    this.layers = new Map();
    this.cameraY = 0;
    this.pose = { x: game.current.x, y: game.current.y, lift: 0 };
    this.jump = null;this.hop={};
    this.shake = 0;
    this.time = 0;
    this.aura = 0;
    this.blink = 0;
    this.nextBlink = CONFIG.motion.blinkMinMs;
    this.body = spring();
    this.tiles = new Map();this.tilePool=Array.from({length:CONFIG.stairs.ahead+CONFIG.stairs.behind+8},()=>({value:0,velocity:0,id:-1}));
    this.press = { turn: 0, climb: 0 };
    this.buttons = { turn: spring(), climb: spring() };
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.motionMedia = preference;
    this.reducedMotion = preference.matches;
    preference.addEventListener?.('change', (event) => { this.reducedMotion = event.matches; });
    this.particles = Array.from({ length: CONFIG.motion.particleCount }, () => ({ life: 0 }));
    this.popups = Array.from({ length: CONFIG.motion.popupCount }, () => ({ life: 0 }));
    this.ripples = Array.from({ length: CONFIG.motion.rippleCount }, () => ({ life: 0 }));
    this.bolts = Array.from({ length: 6 }, () => ({ life: 0, maxLife: 240, color: '#00f5d4', pts: [] }));
    this.shards = Array.from({ length: 28 }, () => ({ life: 0 }));
    this.waves = Array.from({ length: 8 }, () => ({ life: 0 }));
    this.particleCursor = 0; this.popupCursor = 0; this.rippleCursor = 0;
    this.boltCursor = 0; this.shardCursor = 0; this.waveCursor = 0;
    this.banner = { text: '', sub: '', color: '#fde047', life: 0, maxLife: 1050 };
    this.chestShakeMs = 0;
    this.clouds = Array.from({ length: 9 }, (_, i) => ({
      x: (i * 263 + 25) % 1040 - 160, y: (i * 197 + 240) % 1050,
      scale: 0.65 + i % 3 * 0.36, depth: 0.06 + i % 3 * 0.08, speed: 6 + i % 3 * 4,
    }));
    this.stars = Array.from({ length: CONFIG.sky.starCount }, (_, i) => ({
      x: (i * 173 + 27) % 720, y: (i * 113 + 81) % 1080, size: 1.5 + i % 4,
    }));
  }

  syncPose() {
    this.cameraY = this.game.current.y;
    this.pose = { x: this.game.current.x, y: this.game.current.y, lift: 0 };
    this.jump = null;
  }

  resize(width, height, dpr = window.devicePixelRatio || 1) {
    const pixelRatio = Math.min(dpr, CONFIG.view.maxDpr);
    const w=Math.max(1,Math.round(width*pixelRatio)),h=Math.max(1,Math.round(height*pixelRatio));
    this.ratio = w / CONFIG.view.width;
    if(this.canvas.width===w&&this.canvas.height===h)return false;
    this.canvas.width=w;this.canvas.height=h;
    return true;
  }

  handle(event, action, point) {
    if (action in this.press) {
      this.press[action] = CONFIG.motion.pressMs;
      const ripple = this.ripples[this.rippleCursor++ % this.ripples.length];
      Object.assign(ripple, {
        x: point?.x ?? (action === ACTION.TURN ? 180 : 540),
        y: point?.y ?? 1120, action, life: CONFIG.motion.rippleMs,
      });
    }
    if (!event) return;
    if (event.type === 'jump') {
      // Retarget from the visible pose, without delaying or queuing domain inputs.
      if (Math.abs(this.pose.y - event.y) > CONFIG.stairs.stepY * CONFIG.motion.maxVisualGap) {
        Object.assign(this.pose,{ x:event.from.x,y:event.from.y,lift:0 });
        this.cameraY = event.from.y;
      }
      this.jump = Object.assign(this.hop,{
        fromX: this.pose.x, fromY: this.pose.y, fromLift: Math.min(this.pose.lift, CONFIG.motion.hopHeight),
        x: event.x, y: event.y, step: event.step, direction: event.direction, elapsed: 0,
        duration: event.intervalMs > 0 ? clamp(event.intervalMs * CONFIG.motion.hopCadenceRatio, CONFIG.motion.minHopMs, CONFIG.motion.hopMs) : CONFIG.motion.hopMs,
      });
      this.body.value *= 0.3; this.body.velocity = 0;
      const fStage = event.feverStage ?? 0;
      this.burst(this.pose.x, this.pose.y, CONFIG.motion.particlesPerJump + fStage * 4, fStage >= 2);
      this.spawnWave(event.x, event.y, event.jackpot ? '#fde047' : fStage >= 2 ? '#ff2a6d' : fStage >= 1 ? '#00f5d4' : '#ffffff88', event.jackpot ? 155 : 88 + fStage * 22);
      if (fStage >= 1 || event.jackpot || (this.game.state.supernovaMs ?? 0) > 0) {
        this.spawnBolt(event.x, event.y, event.jackpot || fStage >= 3 ? '#fde047' : fStage === 2 ? '#fb7185' : '#00f5d4');
        this.spawnShards(event.x, event.y, event.jackpot ? 10 : 3 + fStage * 2, event.jackpot ? '#fde047' : '#ff2a6d', '#00f5d4');
        this.shake = Math.max(this.shake, CONFIG.motion.shakeMs * (event.jackpot ? 1.25 : 0.42 + fStage * 0.24));
      }
      if (event.jackpot) {
        this.aura = CONFIG.motion.auraMs;
        this.burst(event.x, event.y - 90, CONFIG.motion.particlesPerCombo + 10, true);
        this.flashBanner(`★×5 대박 발판 폭발!! +${CONFIG.rules.stepCoins + event.bonus}`, '#fde047', '게이지 풀충전 & 대박 보너스!', 1050);
      } else if (event.awakened === 1) {
        this.aura = CONFIG.motion.auraMs;
        this.flashBanner('★ 5콤보 썬더 각성!!', '#00f5d4', '번개 타격 발동!', 980);
      } else if (event.awakened === 2) {
        this.aura = CONFIG.motion.auraMs;
        this.burst(event.x, event.y - 110, CONFIG.motion.particlesPerCombo, true);
        this.flashBanner('★★ 12콤보 블레이즈 폭주!!', '#fb923c', '화염 날개 + 발판 파쇄!', 1100);
      } else if (event.awakened === 3) {
        this.aura = CONFIG.motion.auraMs;
        this.burst(event.x, event.y - 120, CONFIG.motion.particlesPerCombo + 12, true);
        this.flashBanner('★★★ 20콤보 초신성 메카 폭주!!', '#fde047', '매 계단 +2 추가 코인 폭발!', 1250);
      } else if (event.bonus) {
        this.aura = CONFIG.motion.auraMs;
        this.burst(this.pose.x, this.pose.y - 130, CONFIG.motion.particlesPerCombo, true);
      }
      if (!event.auto) {
        const popup = this.popups[this.popupCursor++ % this.popups.length];
        Object.assign(popup, { x: event.x, y: event.y - 240, life: CONFIG.motion.popupLifeMs, bonus: event.bonus, jackpot: Boolean(event.jackpot) });
      }
    }
    if (event.type === 'brake-win') { this.aura = CONFIG.motion.auraMs; this.burst(this.pose.x, this.pose.y - 130, CONFIG.motion.particlesPerCombo, true); }
    if (event.type === 'stumble') { this.shake = CONFIG.motion.shakeMs; this.aura = 0; }
    if (event.type === 'collapse') {
      this.shake = CONFIG.motion.shakeMs * 1.4;
      this.aura = 0;
      this.syncPose();
      this.burst(this.pose.x, this.pose.y - 40, 32, false);
    }
  }

  burst(x, y, count, gold) {
    if (this.reducedMotion) count = Math.min(count, 4);
    for (let index = 0; index < count; index += 1) {
      const particle = this.particles[this.particleCursor++ % this.particles.length];
      const angle = Math.random() * TAU;
      const speed = CONFIG.motion.particleSpeed * (gold ? 1.8 : 0.5);
      Object.assign(particle, {
        x, y, vx: Math.cos(angle) * speed, vy: -Math.random() * speed * 1.8,
        rotation: angle, spin: (Math.random() - 0.5) * 14,
        size: (gold ? 8 : 4) + Math.random() * 7, life: CONFIG.motion.particleLifeMs,
        color: gold ? ['#ffdc55', '#fff6b5', '#ff8d8c', '#78fff1', '#bb98ff'][index % 5] : ['#a9fff6', '#fff', '#bfb2ff'][index % 3],
      });
    }
  }

  update(delta, input) {
    if (this.motionMedia) this.reducedMotion = this.motionMedia.matches;
    const dt = Math.max(0, delta);
    const m = CONFIG.motion;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.aura = Math.max(0, this.aura - dt);
    this.blink = Math.max(0, this.blink - dt);
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink = m.blinkMs;
      this.nextBlink = m.blinkMinMs + Math.random() * (m.blinkMaxMs - m.blinkMinMs);
    }
    for (const action of Object.keys(this.press)) {
      this.press[action] = Math.max(0, this.press[action] - dt);
      const pressed = input?.isPressed(action) || this.press[action] > 0;
      advanceSpring(this.buttons[action], pressed ? m.buttonDepth : 0, dt, m.buttonFrequency, m.buttonDamping);
    }
    advanceSpring(this.body, 0, dt, m.landingFrequency, m.landingDamping);
    for (const [id, body] of this.tiles) {
      if (!this.game.steps.some((step) => step.id === id)) { body.id=-1;this.tiles.delete(id); continue; }
      advanceSpring(body, 0, dt, m.platformFrequency, m.platformDamping);
      if (Math.abs(body.value) + Math.abs(body.velocity) < 0.01){body.id=-1;this.tiles.delete(id);}
    }
    let landing = null;
    if (this.jump) {
      const jump = this.jump;
      jump.elapsed = Math.min(jump.duration, jump.elapsed + dt);
      const t = jump.elapsed / jump.duration;
      this.pose.x = mix(jump.fromX, jump.x, smooth(t));
      this.pose.y = mix(jump.fromY, jump.y, smooth(t));
      this.pose.lift = this.reducedMotion ? 0 : mix(jump.fromLift, 0, t) + Math.sin(t * Math.PI) * m.hopHeight;
      if (t === 1) {
        this.jump = null;
        this.body.velocity = m.landingImpulse;
        const tile=this.tiles.get(jump.step)??this.tilePool.find(tile=>tile.id===-1);
        if(tile){Object.assign(tile,{id:jump.step,value:0,velocity:m.platformImpulse});this.tiles.set(jump.step,tile);}
        this.burst(jump.x, jump.y, m.particlesPerLanding, false);
        this.shake = m.shakeMs * 0.45;
        landing = { type: 'land', step: jump.step };
      }
    }
    this.cameraY = mix(this.cameraY, this.game.current.y, 1 - Math.exp(-dt / m.cameraMs));
    for (const particle of this.particles) {
      if (particle.life <= 0) continue;
      particle.life = Math.max(0, particle.life - dt);
      particle.x += particle.vx * dt / 1000;
      particle.y += particle.vy * dt / 1000 + 0.5 * m.particleGravity * (dt / 1000) ** 2;
      particle.vy += m.particleGravity * dt / 1000;
      particle.rotation += particle.spin * dt / 1000;
    }
    for (const popup of this.popups) if (popup.life > 0) { popup.life = Math.max(0, popup.life - dt); popup.y -= dt * 0.05; }
    for (const ripple of this.ripples) ripple.life = Math.max(0, ripple.life - dt);
    for (const bolt of this.bolts) bolt.life = Math.max(0, bolt.life - dt);
    for (const wave of this.waves) wave.life = Math.max(0, wave.life - dt);
    for (const shard of this.shards) {
      if (shard.life <= 0) continue;
      shard.life = Math.max(0, shard.life - dt);
      shard.x += shard.vx * dt / 1000;
      shard.y += shard.vy * dt / 1000;
      shard.vy += 1280 * dt / 1000;
      shard.rot += shard.spin * dt / 1000;
    }
    this.banner.life = Math.max(0, this.banner.life - dt);
    this.chestShakeMs = Math.max(0, this.chestShakeMs - dt);
    return landing;
  }

  flashBanner(text, color = '#fde047', sub = '', ms = 1050) {
    this.banner = { text, sub, color, life: ms, maxLife: ms };
  }

  spawnWave(x, y, color = '#00f5d4', maxR = 110) {
    if (this.reducedMotion) return;
    const w = this.waves[this.waveCursor++ % this.waves.length];
    Object.assign(w, { x, y, color, maxR, life: 260, maxLife: 260 });
  }

  spawnBolt(x, y, color = '#00f5d4') {
    if (this.reducedMotion) return;
    const b = this.bolts[this.boltCursor++ % this.bolts.length];
    const pts = [[x + (Math.random() - 0.5) * 90, y - 420]];
    for (let i = 1; i <= 4; i += 1) {
      pts.push([x + (i === 4 ? 0 : (Math.random() - 0.5) * 68), y - 420 + i * 105]);
    }
    Object.assign(b, { color, pts, life: 210, maxLife: 210 });
  }

  spawnShards(x, y, count = 6, colA = '#ff2a6d', colB = '#fde047') {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const sh = this.shards[this.shardCursor++ % this.shards.length];
      const ang = -Math.PI * (0.12 + Math.random() * 0.76);
      const spd = 190 + Math.random() * 260;
      Object.assign(sh, {
        x: x + (Math.random() - 0.5) * 76,
        y: y + 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        w: 9 + Math.random() * 9,
        h: 6 + Math.random() * 7,
        rot: Math.random() * TAU,
        spin: (Math.random() - 0.5) * 16,
        color: i % 2 === 0 ? colA : colB,
        life: 440,
      });
    }
  }

  triggerSupernova() {
    this.aura = CONFIG.motion.auraMs * 1.6;
    this.shake = CONFIG.motion.shakeMs * 1.6;
    this.flashBanner('★★★ 15층 초신성 레이저 폭격!!', '#fde047', '정답 각성 · 15계단 초광속 무적 돌파!', 1800);
    this.burst(this.pose.x, this.pose.y - 80, 28, true);
  }

  onChestEvent(ev) {
    if (!ev) return;
    this.chestShakeMs = ev.opened ? 640 : 340;
    this.shake = Math.max(this.shake, CONFIG.motion.shakeMs * (ev.opened ? 1.5 : ev.upgraded ? 1.05 : 0.65));
    if (ev.opened || ev.upgraded) {
      this.burst(360, this.game.current.y - 520, ev.opened ? 32 : 16, true);
    }
  }

  snapshot() {
    return {
      pose: { ...this.pose }, expression: this.game.expression, blink: this.blink > 0,
      airborne: Boolean(this.jump), jumpProgress: this.jump ? this.jump.elapsed / this.jump.duration : 1,
      bodyCompression: this.body.value, platformCompression: this.tiles.get(this.game.state.step)?.value ?? 0,
      tileSprings: this.tiles.size, auraMs: this.aura, sky: skyForStep(-this.cameraY / CONFIG.stairs.stepY),
      buttons: { turn: this.buttons.turn.value, climb: this.buttons.climb.value },
      ripples: this.ripples.filter((ripple) => ripple.life > 0).map((ripple) => ({ ...ripple })),
      reducedMotion: this.motionMedia ? (this.reducedMotion = this.motionMedia.matches) : this.reducedMotion,
    };
  }

  polygon(points,fill,stroke=null,width=2){this.art.poly(points,fill,stroke,width);}
  rect(x,y,w,h,fill,r=0,stroke=null){this.art.rect(x,y,w,h,fill,r,stroke);}
  ellipse(x,y,rx,ry,fill){this.art.ellipse(x,y,rx,ry,fill);}

  text(value, x, y, size, fill = '#fff', align = 'left', weight = 800) {
    const c = this.ctx;
    c.font = weight + ' ' + size + 'px "Jua", system-ui, sans-serif';
    c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = fill;
    c.fillText(String(value), x, y);
  }

  star(x, y, radius, fill) {
    this.polygon(Array.from({ length: 10 }, (_, i) => {
      const angle = i * Math.PI / 5 - Math.PI / 2;
      const r = i % 2 ? radius * 0.45 : radius;
      return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
    }), fill);
  }

  box(x, y, w, h, d, colors) {
    this.art.block(x,y,w,h,d,...colors);
  }

  coin(x, y, scale = 1) {
    this.art.coin(x, y, scale);
  }

  arrow(x, y, direction, scale, color = '#fff') {
    const c = this.ctx;
    c.save(); c.translate(x, y); c.scale(scale * direction, scale);
    this.polygon([[-24, -7], [4, -7], [4, -23], [30, 0], [4, 23], [4, 7], [-24, 7]], color, '#0b132b', 5);
    c.restore();
  }

  screenY(y) { return CONFIG.motion.anchorY + y - this.cameraY; }

  background() {
    if(typeof OffscreenCanvas!=='function'){this.paintBackground();return;}
    // Slow parallax moves less than half a logical pixel per sample. Composite at full RAF rate.
    const ready=spritesReady();
    const changed=!this.backdrop||this.backdrop.width!==this.canvas.width||this.backdrop.height!==this.canvas.height;
    if(changed){this.backdrop=new OffscreenCanvas(this.canvas.width,this.canvas.height);this.backdropAt=-Infinity;}
    if(this.time-this.backdropAt>=1000/20||this.backdropSprites!==ready||Math.abs(this.cameraY-(this.backdropCamY??Infinity))>40){
      const previous=this.ctx,art=this.art;this.ctx=this.backdrop.getContext('2d',{alpha:false});this.art=new Art(this.ctx);
      this.ctx.setTransform(this.canvas.width/720,0,0,this.canvas.height/1280,0,0);
      try{this.paintBackground();}finally{this.ctx=previous;this.art=art;}
      this.backdropAt=this.time;this.backdropSprites=ready;this.backdropCamY=this.cameraY;
    }
    this.ctx.globalCompositeOperation='copy';this.ctx.drawImage(this.backdrop,0,0,720,1280);this.ctx.globalCompositeOperation='source-over';
  }

  paintBackground() {
    ensureSprites();
    const c = this.ctx;
    const sky = skyForStep(-this.cameraY / CONFIG.stairs.stepY);
    const gradient = c.createLinearGradient(0, 0, 0, CONFIG.view.height);
    sky.colors.forEach((color, i) => gradient.addColorStop(i / 2, color));
    c.fillStyle = gradient; c.fillRect(0, 0, 720, 1280);
    const panY = clamp(-this.cameraY * 0.02, 0, 72);
    let hasPaintedDay = false;
    if (1 - sky.night > 0.01) {
      c.save(); c.globalAlpha = (1 - sky.night) * 0.86;
      hasPaintedDay = drawBg(c, 'bgLobby', 0, panY * 0.6 - 42, 720, 1340);
      c.restore();
    }
    let hasPaintedNight = false;
    if (sky.night > 0.01) {
      c.save(); c.globalAlpha = sky.night * 0.9;
      hasPaintedNight = drawBg(c, 'bgSpace', 0, panY * 0.4 - 30, 720, 1320);
      c.restore();
    }
    if (hasPaintedDay || hasPaintedNight) {
      c.save(); c.globalAlpha = 0.24; c.fillStyle = gradient; c.fillRect(0, 0, 720, 1280); c.restore();
    }
    this.cachedLayer('glow:'+(sky.night>0.5),0,0,[0,0,720,1000],()=>{
    const c=this.ctx;const glow = c.createRadialGradient(570, 340, 0, 570, 340, 420);
    glow.addColorStop(0, sky.night > 0.5 ? '#d190ff24' : '#fffab54d'); glow.addColorStop(1, '#ffffff00');
    c.fillStyle = glow; c.fillRect(0, 0, 720, 1000);
    });
    if (!hasPaintedDay) {
      c.save(); c.globalAlpha = 1 - sky.night;
      this.ellipse(574, 320, 69, 69, '#fff4bb29'); this.ellipse(574, 320, 48, 48, '#fff8d4');
      c.restore();
    }
    if (sky.night > 0) {
      if (!hasPaintedNight) {
        c.save(); c.globalAlpha = sky.night;
        c.translate(576, 333); c.rotate(-0.35);
        c.strokeStyle = '#c8a9f659'; c.lineWidth = 13; c.beginPath(); c.ellipse(0, 0, 89, 23, 0, 0, Math.PI); c.stroke();
        const planet = c.createLinearGradient(-45, -45, 45, 45);
        planet.addColorStop(0, '#e4cbff'); planet.addColorStop(0.45, '#a699ed'); planet.addColorStop(1, '#6059a7');
        this.ellipse(0, 0, 49, 49, planet);
        c.strokeStyle = '#e6c4ff'; c.beginPath(); c.ellipse(0, 0, 89, 23, 0, Math.PI, TAU); c.stroke();
        c.restore();
      }
      for (let i = 0; i < this.stars.length; i += 1) {
        const star = this.stars[i];
        const y = (star.y - this.cameraY * 0.025) % 1120;
        c.globalAlpha = sky.night * (this.reducedMotion ? 0.65 : 0.55 + Math.sin(this.time / 900 + i) * 0.3);
        if (i % 7 === 0) this.star(star.x, y, star.size * 1.8, '#e3efff');
        else this.ellipse(star.x, y, star.size / 2, star.size / 2, '#e3efff');
      }
      c.globalAlpha = 1;
    }
    for (const cloud of this.clouds) {
      const x = ((cloud.x + (this.reducedMotion ? 0 : this.time / 1000 * cloud.speed) + 180) % 1080) - 180;
      const y = ((cloud.y - this.cameraY * cloud.depth + 150) % 1250) - 150;
      c.save(); c.translate(x, y); c.scale(cloud.scale, cloud.scale);
      c.globalAlpha = (1 - sky.night * 0.91) * (hasPaintedDay ? 0.18 : 0.25 + cloud.depth);
      this.cachedLayer('cloud',0,0,[-112,-40,224,90],()=>{
      this.rect(-99, 3, 202, 41, '#9fc4e8', 20);
      this.rect(-106, -5, 202, 36, '#f6ffff', 18);
      this.rect(-69, -33, 74, 53, '#fff', 19);
      this.rect(-8, -23, 69, 45, '#effcff', 16);
      this.rect(-53, -29, 48, 6, '#ffffffb0', 3);
      });
      c.restore();
    }
    if (hasPaintedDay) {
      // Sweeping Golden Searchlight Beam radiating from the 2D Painted Sky Harbor Lighthouse!
      if (1 - sky.night > 0.15) {
        const sweep = this.reducedMotion ? 0.08 : Math.sin(this.time / 900) * 0.22;
        const ly = 466 + panY * 0.6;
        c.save(); c.globalAlpha = (1 - sky.night) * 0.3;
        this.polygon([[204, ly], [496, ly - 76 + sweep * 80], [496, ly + 44 + sweep * 80]], '#fff6b5');
        c.restore();
      }
    } else {
      const lhY = 660 - clamp(-this.cameraY * 0.035, 0, 260);
      c.save(); c.globalAlpha = 0.78; c.translate(108, lhY);
      const sweep = this.reducedMotion ? 0.2 : Math.sin(this.time / 900) * 0.28;
      this.polygon([[0, -138], [290, -220 + sweep * 90], [290, -85 + sweep * 90]], '#fff6b546');
      this.rect(-36, -2, 72, 22, '#0b132b', 6);
      this.rect(-33, 0, 66, 18, '#475569', 4);
      this.rect(-27, -113, 54, 114, '#0b132b', 6);
      this.rect(-24, -110, 48, 110, '#ffffff', 4);
      this.rect(-24, -92, 48, 22, '#ff2a6d', 2);
      this.rect(-24, -48, 48, 22, '#ff2a6d', 2);
      this.rect(-32, -122, 64, 14, '#0b132b', 5);
      this.rect(-20, -146, 40, 26, '#ffbe0b', 6, '#0b132b');
      this.ellipse(0, -148, 13, 6, '#fff5bd');
      c.restore();
    }
  }

  platform(step) {
    const { state } = this.game;
    const x = step.x;
    const y = this.screenY(step.y) + (this.tiles.get(step.id)?.value ?? 0) * (this.reducedMotion ? 0.25 : 1);
    if (y < CONFIG.motion.clipTop - 100 || y > CONFIG.view.height) return;
    const next = step.id === state.step + 1;
    const current = step.id === state.step;
    const stepped = step.id <= state.step;
    const bridgeGate = step.id > 0 && step.id % CONFIG.puzzle.everySteps === 0;
    const milestone = step.id > 0 && step.id % 10 === 0;
    // Stepping on a block permanently transforms it from a cool cyan/indigo brick into a lit golden power block!
    const jackpotTile = isJackpotStep(step.id);
    const palette = bridgeGate ? ['#fff199', '#f2a93b', '#ad5d28']
      : jackpotTile ? ['#fef08a', '#ff2a6d', '#9f1239']
      : stepped || milestone ? ['#ffe888', '#e5aa47', '#ad7135']
      : step.id % 4 === 0 ? ['#c7bdff', '#9376dc', '#6559b0'] : ['#a9f6e6', '#4ebebc', '#318f9f'];
    if (jackpotTile && !this.reducedMotion) {
      const pulseR = 92 + Math.sin(this.time / 130 + step.id) * 10;
      this.ctx.save();
      this.ctx.globalAlpha = 0.34;
      this.ellipse(x, y + 6, pulseR, 30, '#ff2a6d');
      this.ctx.restore();
    }
    this.cachedLayer('tile:'+palette[0]+':'+next+':'+stepped,x,y,[-110,-50,220,155],()=>this.platformBody(0,0,palette,next,stepped));
    if (bridgeGate) {
      this.rect(x - 66, y - 74, 132, 30, '#133154e6', 11, '#ffe885');
      this.text('★ ' + step.id + '층 등대 다리', x, y - 59, 15, '#fff3b0', 'center');
    } else if (jackpotTile && step.id >= state.step) {
      this.rect(x - 54, y - 68, 108, 28, '#881337f5', 12, '#fde047');
      this.text('★×5 대박!', x, y - 54, 14.5, '#fde047', 'center', 900);
    } else if (milestone && step.id !== state.step) {
      this.rect(x - 36, y - 62, 72, 24, '#163458eb', 9, '#ffd87588');
      this.text(step.id + '층', x, y - 50, 14, '#ffe89c', 'center');
    } else if (step.id > state.step && step.id <= state.step + 6) {
      const bob = this.reducedMotion ? 0 : Math.sin(this.time / 330 + step.id) * 4;
      this.ellipse(x, y - 2, 16, 5, '#26325514');
      this.coin(x, y - 53 + bob, next ? 0.9 : 0.66);
    }
  }

  // Bake immutable lighting into a small atlas; keep motion, contact bounce and coins live.
  cachedLayer(key,x,y,bounds,paint) {
    const [left,top,w,h]=bounds;
    if(typeof OffscreenCanvas!=='function'){this.ctx.save();this.ctx.translate(x,y);paint();this.ctx.restore();return;}
    // Match the backing pixel density: repeated 2x downsampling was the raster bottleneck.
    const scale=this.ratio;
    if(this.layerRatio!==scale){this.layers.clear();this.layerRatio=scale;}
    let surface=this.layers.get(key);
    if(!surface){
      surface=new OffscreenCanvas(Math.ceil(w*scale),Math.ceil(h*scale));const previous=this.ctx,art=this.art;
      this.ctx=surface.getContext('2d');this.art=new Art(this.ctx);this.ctx.scale(scale,scale);this.ctx.translate(-left,-top);
      try{paint();}finally{this.ctx=previous;this.art=art;}
      this.layers.set(key,surface);
    }
    this.ctx.drawImage(surface,x+left,y+top,surface.width/scale,surface.height/scale);
  }

  platformBody(x,y,palette,next,stepped=false) {
    // Pure 2D Hand-Crafted Storybook Cloud-Stone & Starlight Step Cushion (Zero 3D cubes or LEGO studs!)
    this.ellipse(x, y + 42, 72, 13, '#07142b40');
    if (next || stepped) {
      this.ctx.save(); this.ctx.globalAlpha = stepped ? 0.38 : 0.28;
      this.ellipse(x, y + 8, 88, 28, stepped ? '#fde047' : '#2dd4bf');
      this.ctx.restore();
    }
    const topCol = stepped ? '#fef08a' : palette[0];
    const bodyCol = stepped ? '#f59e0b' : palette[2];
    const midCol = stepped ? '#fbbf24' : palette[1];
    this.art.rect(x - 76, y - 10, 152, 48, bodyCol, 22, '#141026', 3.8);
    this.art.rect(x - 76, y - 18, 152, 34, topCol, 18, '#141026', 3.5);
    this.art.rect(x - 66, y + 6, 132, 8, midCol, 4);
    this.art.rect(x - 58, y - 13, 116, 8, '#ffffffbb', 4);
    this.star(x, y - 1, stepped ? 11 : 7, stepped ? '#ffffff' : '#ffffffaa');
  }

  avatar() {
    const c = this.ctx; const { state } = this.game;
    const palette = this.game.wallet?.palette ?? AVATAR_PALETTE;
    const { x, y, lift } = this.pose;
    const tile = !this.jump ? (this.tiles.get(state.step)?.value ?? 0) * (this.reducedMotion ? 0.25 : 1) : 0;
    const sy = this.screenY(y) + tile;
    const flight = this.jump && !this.reducedMotion ? Math.sin(this.jump.elapsed / this.jump.duration * Math.PI) : 0;
    const crouch = this.reducedMotion ? 0 : clamp(this.body.value, -0.25, 1);
    const breath = this.reducedMotion || this.jump ? 0 : Math.sin(this.time / CONFIG.motion.idlePeriodMs * TAU) * CONFIG.motion.idleAmplitude;
    const shadowScale = 1 - Math.min(lift / 160, 0.45);
    this.ellipse(x + 3, sy + 6, 48 * shadowScale, 15 * shadowScale, '#0d234248');
    const eq = this.game.wallet?.equipped ?? {};
    if (eq.body === 'armor' || eq.body === 'solar') {
      c.save(); c.strokeStyle = eq.body === 'solar' ? '#ffbe0b' : '#00f5d4'; c.lineWidth = 3.5;
      c.globalAlpha = 0.78;
      c.beginPath(); c.ellipse(x, sy - lift + 2, 54 + Math.sin(this.time / 150) * 4, 18, 0, 0, TAU); c.stroke();
      c.restore();
    }
    if ((eq.head === 'cat' || eq.head === 'crown' || eq.back === 'wings') && (this.jump || this.aura > 0)) {
      const orbCol = eq.head === 'cat' ? '#ff4d8d' : eq.head === 'crown' ? '#ffbe0b' : '#00f5d4';
      for (let i = 0; i < 3; i += 1) {
        const ang = this.time / 220 + i * TAU / 3;
        this.star(x + Math.cos(ang) * 68, sy - lift - 96 + Math.sin(ang) * 26, 8, orbCol);
      }
    }
    if (this.aura > 0) {
      c.save(); const strength = Math.min(1, this.aura / 350);
      c.globalAlpha = strength;
      const aura = c.createRadialGradient(x, sy - lift - 105, 10, x, sy - lift - 105, 155);
      aura.addColorStop(0, '#7effe855'); aura.addColorStop(0.5, '#ffe37238'); aura.addColorStop(1, '#ffdd5500');
      c.fillStyle = aura; c.fillRect(x - 165, sy - lift - 270, 330, 330);
      c.strokeStyle = '#7effe8'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(x, sy - lift - 95, 88 + Math.sin(this.time / 100) * 5, 112, -0.2, 0, TAU); c.stroke();
      c.restore();
    }
    if (!this.reducedMotion && (this.game.state.mode === MODE.AUTO_CLIMB || (this.jump && this.game.state.combo >= 6))) {
      c.save(); c.globalAlpha = 0.28;
      c.translate(x - state.facing * 20, sy - lift * 0.55 + 24);
      this.art.toy(0, 0, 1.24, {
        time: this.time - 40,
        run: true,
        jump: flight,
        turn: state.facing * 0.45,
        gold: true,
        palette,
      });
      c.restore();
    }
    const fStage = this.game.feverStage ?? 0;
    if (fStage >= 1 && !this.reducedMotion) {
      c.save();
      const ringCol = fStage >= 3 ? '#fde047' : fStage === 2 ? '#ff2a6d' : '#00f5d4';
      c.strokeStyle = ringCol; c.lineWidth = 3.5 + fStage; c.globalAlpha = 0.72;
      c.beginPath(); c.ellipse(x, sy - lift - 82, 74 + Math.sin(this.time / 80) * 8, 96, 0, 0, TAU); c.stroke();
      if (fStage >= 2) {
        const wingBeat = Math.sin(this.time / 70) * 14;
        this.polygon([[x - 18, sy - lift - 96], [x - 118, sy - lift - 164 + wingBeat], [x - 84, sy - lift - 72]], '#ff2a6d', '#0b132b', 3);
        this.polygon([[x + 18, sy - lift - 96], [x + 118, sy - lift - 164 + wingBeat], [x + 84, sy - lift - 72]], '#ff2a6d', '#0b132b', 3);
        this.polygon([[x - 20, sy - lift - 96], [x - 90, sy - lift - 142 + wingBeat], [x - 64, sy - lift - 78]], '#fde047');
        this.polygon([[x + 20, sy - lift - 96], [x + 90, sy - lift - 142 + wingBeat], [x + 64, sy - lift - 78]], '#fde047');
      }
      c.restore();
    }
    c.save(); c.translate(x, sy - lift + breath);
    this.art.toy(0, 0, 1.32, {
      time: this.time,
      run: Boolean(this.jump),
      jump: flight,
      squash: crouch * 0.55,
      turn: state.facing * 0.45,
      hurt: state.mode === MODE.STUMBLE,
      gold: state.combo >= 10 || state.mode === MODE.AUTO_CLIMB,
      glow: this.aura > 0 ? 1 : 0,
      palette,
    });
    if (state.mode === MODE.STUMBLE) {
      for (let i = 0; i < 3; i += 1) {
        const angle = (this.reducedMotion ? 0 : this.time / 240) + i * TAU / 3;
        this.star(Math.cos(angle) * 56, -242 + Math.sin(angle) * 14, 11, '#fff298');
      }
    } else {
      this.arrow(state.facing * 92, -162, state.facing, 0.54, '#7effe8');
    }
    c.restore();
  }

  hud() {
    // Infinite Stairs (무한의 계단) Minimalist Open-Sky HUD + Live Depleting Time/Stamina Urgency Gauge!
    const c = this.ctx; const { state } = this.game;
    const gauge = clamp(state.gauge ?? 1, 0, 1);
    const urgent = state.step > 0 && gauge < 0.30;
    const warn = state.step > 0 && gauge < 0.56;
    if (urgent && state.mode === MODE.PLAYING) {
      const pulse = this.reducedMotion ? 0.24 : 0.16 + Math.abs(Math.sin(this.time / 140)) * 0.22;
      c.save();
      c.strokeStyle = '#ff2a6d';
      c.globalAlpha = pulse;
      c.lineWidth = 18;
      c.strokeRect(9, 9, 702, 1262);
      c.restore();
    }
    // Floating Top-Right Coin Pill
    this.rect(532, 26, 164, 58, '#0b132b', 29);
    this.rect(535, 29, 158, 52, '#1e293b', 26, '#ffbe0b');
    this.coin(566, 55, 0.58);
    const coins = this.game.wallet?.coins ?? state.coins;
    this.art.counter(coins, 634, 56, 92, 26, '#ffbe0b');
    // Giant Floating Outlined Floor Counter in Top-Center Sky
    this.art.label(state.step + '층', 360, 78, state.step > 9999 ? 46 : 60, '#ffffff', '#0b132b');

    // Live Infinite-Stairs Urgency / Stamina Bar (drains faster at higher floors, refills on every step!)
    const barCol = urgent ? '#ff2a6d' : warn ? '#fbbf24' : '#00f5d4';
    const rimCol = urgent ? '#ff2a6d' : '#ffbe0b';
    this.art.rect(170, 118, 380, 26, '#0b132b', 13, rimCol, urgent ? 3.5 : 2.6);
    const fillW = Math.max(14, Math.round(370 * gauge));
    this.art.rect(175, 123, fillW, 16, barCol, 8);
    this.art.rect(178, 125, Math.max(8, fillW - 6), 5, '#ffffff66', 2.5);

    const bridgeLeft = Math.max(0, state.nextPuzzle - state.step);
    const subTxt = urgent
      ? '! 발판 붕괴 임박! 빠르게 오르세요!'
      : state.step === 0
        ? '★ 첫 발을 디디면 시간 게이지 출발!'
        : `등대 다리까지 ${bridgeLeft}층 · 빠를수록 충전!`;
    this.art.rect(198, 150, 324, 24, urgent ? '#881337f2' : '#0b132be6', 12, urgent ? '#fda4af' : '#38bdf866', 1.8);
    this.art.counter(subTxt, 360, 162, 304, 12.5, urgent ? '#fef08a' : '#e0f2fe');

    const verdictOpen = state.mode !== MODE.PUZZLE && state.step === 0 && Boolean(this.game.lastCompletedRound && !this.game.lastCompletedRound.reaction && !this.game.lastCompletedRound.retried);
    if ((state.collapseBannerMs ?? 0) > 0 && !verdictOpen) {
      this.art.rect(144, 234, 432, 54, '#881337f5', 22, '#fde047', 3.4);
      this.art.label('! 시간 초과! 발판 무너짐 · 0층 재출발!', 360, 261, 20.5, '#ffffff', '#0b132b');
    } else if (!verdictOpen && state.mode !== MODE.AUTO_CLIMB && this.banner.life > 0) {
      const popScale = this.reducedMotion ? 1 : 1 + Math.sin(Math.min(1, (this.banner.maxLife - this.banner.life) / 180) * Math.PI) * 0.1;
      c.save(); c.translate(360, 224); c.scale(popScale, popScale);
      this.art.rect(-238, -32, 476, this.banner.sub ? 68 : 52, '#0b132bf0', 22, this.banner.color, 3.4);
      this.art.label(this.banner.text, 0, this.banner.sub ? -9 : 0, 23, this.banner.color, '#0b132b');
      if (this.banner.sub) this.art.counter(this.banner.sub, 0, 19, 436, 13.5, '#ffffff');
      c.restore();
    } else if (!verdictOpen && state.combo > 1) {
      const fStage = this.game.feverStage ?? 0;
      const tag = fStage >= 3 ? '★★★ 초신성 폭주 ×' : fStage === 2 ? '★★ 블레이즈 ×' : fStage === 1 ? '★ 썬더 ×' : '★ 콤보 ×';
      const col = fStage >= 3 ? '#fde047' : fStage === 2 ? '#fb923c' : fStage === 1 ? '#00f5d4' : '#ffbe0b';
      c.save(); c.translate(360, 198);
      const elapsed = CONFIG.motion.auraMs - this.aura;
      const pulse = !this.reducedMotion && this.aura > 0 && elapsed < 300 ? 1 + Math.sin(elapsed / 300 * Math.PI) * 0.14 : 1;
      c.scale(pulse, pulse);
      this.art.label(tag + state.combo, 0, 0, fStage >= 2 ? 29 : 26, col, '#0b132b');
      c.restore();
    }
  }

  hudBackground() {}

  controls() {
    const c = this.ctx;
    const top = CONFIG.view.height * (1 - CONFIG.view.controlFraction);
    const fade = c.createLinearGradient(0, top - 40, 0, top + 40);
    fade.addColorStop(0, '#16294d00'); fade.addColorStop(1, '#16294df5');
    c.fillStyle = fade; c.fillRect(0, top - 40, 720, 322);
    const stMode = this.game.state.mode;
    for (const [i, action] of [ACTION.TURN, ACTION.CLIMB].entries()) {
      const x = 24 + i * 360;
      const depth = clamp(this.buttons[action].value, -3, 18) * (this.reducedMotion ? 0.35 : 1);
      const y = top + 25 + depth;
      const spec = stairsControlSpec(stMode, action);
      this.cachedLayer('button-base:'+spec.baseShadow,x,top+36,[-6,0,324,222],()=>{
        this.rect(-4,2,320,218,'#0b1b35',100,'#92b5e329');
        this.rect(0,0,312,199,spec.baseShadow,96);
      });
      this.cachedLayer('button-face:'+action+':'+spec.faceKey,x,y,[-2,-2,316,194],()=>this.buttonFace(action,spec));
      c.save(); c.beginPath(); c.roundRect(x + 4, y + 4, 304, 182, 90); c.clip();
      for (const ripple of this.ripples) {
        if (ripple.action !== action || ripple.life <= 0) continue;
        const age = 1 - ripple.life / CONFIG.motion.rippleMs;
        c.globalAlpha = (1 - age) * 0.55;
        const radius = 8 + smooth(age) * 190;
        c.lineWidth = 4 - age * 2; c.strokeStyle = '#fff';
        c.beginPath(); c.arc(ripple.x, ripple.y + depth, radius, 0, TAU); c.stroke();
        this.ellipse(ripple.x, ripple.y + depth, radius, radius, '#ffffff0c');
      }
      c.restore();

    }
    this.rect(302, 1254, 116, 5, '#7593b04a', 3);
  }

  buttonFace(action, spec = stairsControlSpec(MODE.PLAYING, action)) {
    // Commercial Brawl-Arcade Bevelled Tactile Trigger Button with Blocked/Hold Safety States & WCAG AAA Contrast
    const c = this.ctx, fill = c.createLinearGradient(0, 0, 0, 190);
    fill.addColorStop(0, spec.topColor); fill.addColorStop(1, spec.botColor);
    this.rect(0, 0, 312, 188, spec.worstBg, 42, spec.rimColor);
    this.rect(0, 0, 312, 188, fill, 42, spec.rimColor);
    this.rect(8, 8, 296, 74, spec.blocked ? '#ffffff12' : '#ffffff24', 32);
    c.save(); c.translate(156, 80);
    if (spec.faceKey === 'hold') {
      this.rect(-34, -28, 22, 56, '#ff657d', 8, '#0b132b');
      this.rect(12, -28, 22, 56, '#ff657d', 8, '#0b132b');
    } else if (spec.blocked) {
      this.rect(-28, -26, 18, 52, '#94a3b8', 7, '#0b132b');
      this.rect(10, -26, 18, 52, '#94a3b8', 7, '#0b132b');
    } else if (action === ACTION.TURN) {
      // U-Turn + Upward Step Glyph (shows turning direction AND climbing 1 step immediately!)
      this.art.line([[28, 22], [-18, 22], [-18, -14]], '#0b132b', 16);
      this.art.line([[28, 22], [-18, 22], [-18, -14]], '#00f5d4', 10);
      this.polygon([[-18, -38], [-40, -10], [4, -10]], '#fde047', '#0b132b', 4);
      this.ellipse(26, 22, 7, 7, '#ffffff');
    } else {
      c.save(); c.translate(0, 4); c.rotate(-Math.PI / 2);
      this.arrow(-3, 0, 1, 1.48, '#fef08a'); this.arrow(0, 0, 1, 1.42, '#0b132b');
      c.restore();
    }
    c.restore();
    if (spec.fg === '#0b132b') this.text(spec.label, 156, 154, 24, '#0b132b', 'center', 900);
    else this.art.label(spec.label, 156, 154, 24, spec.fg, '#0b132b');
  }

  brakeOverlay() {
    const s = this.game.state, c = this.ctx, a = this.art;
    if (s.mode === MODE.AUTO_CLIMB) {
      const nova = (s.supernovaMs ?? 0) > 0;
      if (nova && !this.reducedMotion) {
        c.save();
        c.globalAlpha = 0.42;
        for (const bx of [104, 274, 446, 616]) {
          this.rect(bx - 16, 178, 32, 820, '#fde047');
          this.rect(bx - 7, 178, 14, 820, '#ffffff');
        }
        c.restore();
      }
      a.rect(112, 294, 496, 120, '#0b132bf5', 28, nova ? '#ff2a6d' : '#ffbe0b', 3.6);
      a.label(nova ? '★★★ 15층 초신성 레이저 폭격!!' : '★ 스타 부스터 점프!', 360, 336, nova ? 31 : 36, '#fde047', '#0b132b');
      a.label(nova ? '정답 각성 · 15단 초광속 돌파 +30코인!' : '5단 초고속 상승 · +' + CONFIG.brake.coins, 360, 382, 22, '#00f5d4', '#0b132b');
      return;
    }
    if (![MODE.BRAKE_WARNING, MODE.BRAKE_HOLD].includes(s.mode)) return;
    const warning = s.mode === MODE.BRAKE_WARNING, color = warning ? '#ffe583' : '#ff657d';
    const titleCol = warning ? '#ffe583' : '#fda4af';
    c.strokeStyle=color;c.lineWidth=12;c.beginPath();c.roundRect(8,8,704,1264,26);c.stroke();
    a.rect(200,286,320,184,'#172a51eb',34,color);
    a.label(warning?'★ 돌풍 예고!':'! 멈춰! 부스터 충전',360,318,25,titleCol,'#0b132b');
    a.rect(338,386,44,48,color,14);
    for(let i=0;i<4;i++) a.rect(338+i*11,364-(i===1||i===2?8:0),9,43,color,5);
    a.rect(323,398,18,29,color,8);
    c.strokeStyle=color;c.lineWidth=5;c.beginPath();c.arc(360,400,52,-Math.PI/2,-Math.PI/2+Math.PI*2*(s.brakeRemainingMs/(warning?CONFIG.brake.warningMs:CONFIG.brake.holdMs)));c.stroke();
  }

  render(canHome = false) {
    const c = this.ctx;
    c.setTransform(this.ratio, 0, 0, this.canvas.height / CONFIG.view.height, 0, 0);
    this.background();
    c.save();
    c.beginPath(); c.rect(0, CONFIG.motion.clipTop, 720, CONFIG.view.height * (1 - CONFIG.view.controlFraction) - CONFIG.motion.clipTop); c.clip();
    if (this.shake > 0 && !this.reducedMotion) {
      const amplitude = this.game.state.mode === MODE.STUMBLE ? CONFIG.motion.stumbleShakePx : CONFIG.motion.shakePx;
      c.translate(Math.sin(this.time * 0.11) * amplitude * this.shake / CONFIG.motion.shakeMs, Math.cos(this.time * 0.08) * amplitude * this.shake / CONFIG.motion.shakeMs);
    }
    for (let i = this.game.steps.length - 1; i >= 0; i -= 1) this.platform(this.game.steps[i]);
    for (const wave of this.waves) {
      if (wave.life <= 0) continue;
      const t = 1 - wave.life / wave.maxLife;
      c.save(); c.globalAlpha = (1 - t) * 0.72; c.strokeStyle = wave.color; c.lineWidth = 5 * (1 - t * 0.5);
      c.beginPath(); c.ellipse(wave.x, this.screenY(wave.y) + 4, 34 + wave.maxR * t, 12 + wave.maxR * 0.32 * t, 0, 0, TAU); c.stroke();
      c.restore();
    }
    for (const shard of this.shards) {
      if (shard.life <= 0) continue;
      c.save(); c.globalAlpha = Math.min(1, shard.life / 180);
      c.translate(shard.x, this.screenY(shard.y)); c.rotate(shard.rot);
      this.rect(-shard.w / 2, -shard.h / 2, shard.w, shard.h, shard.color, 3, '#0b132b');
      c.restore();
    }
    for (const bolt of this.bolts) {
      if (bolt.life <= 0 || bolt.pts.length < 2) continue;
      const scrPts = bolt.pts.map(([bx, by]) => [bx, this.screenY(by)]);
      c.save(); c.globalAlpha = Math.min(1, bolt.life / 140);
      this.art.line(scrPts, bolt.color, 9);
      this.art.line(scrPts, '#ffffff', 4);
      c.restore();
    }
    if (!this.reducedMotion && (this.game.state.combo >= 2 || this.game.state.mode === MODE.AUTO_CLIMB)) {
      const auto = this.game.state.mode === MODE.AUTO_CLIMB;
      const lineCount = auto ? 14 : Math.min(12, 4 + Math.floor(this.game.state.combo / 2) * 2);
      const spd = auto ? 2.6 : 1.5 + Math.min(1.1, this.game.state.combo * 0.06);
      c.save();
      c.globalAlpha = auto ? 0.58 : Math.min(0.45, 0.16 + this.game.state.combo * 0.025);
      for (let i = 0; i < lineCount; i += 1) {
        const lx = i % 2 === 0 ? 22 + ((i * 19) % 86) : 612 + ((i * 23) % 86);
        const ly = 205 + ((this.time * spd + i * 143) % 720);
        this.rect(lx, ly, auto ? 5 : 3.5, auto ? 120 : 75 + (i % 3) * 22, auto ? '#00f5d4' : i % 3 === 0 ? '#ffffff' : '#ffbe0b', 2);
      }
      c.restore();
    }
    this.avatar();
    for (const particle of this.particles) {
      if (particle.life <= 0) continue;
      c.save(); c.globalAlpha = Math.min(1, particle.life / 220);
      c.translate(particle.x, this.screenY(particle.y)); c.rotate(particle.rotation);
      this.star(0, 0, particle.size * 0.72, '#0b132b');
      this.star(0, 0, particle.size * 0.54, particle.color);
      c.restore();
    }
    // Show only the single freshest coin popup right beside the stepped tile so old +1 labels never clutter the lighthouse or coins!
    let activePopup = null;
    for (const popup of this.popups) {
      if (popup.life <= (popup.bonus ? 0 : 420)) continue;
      if (!activePopup || (popup.bonus && !activePopup.bonus) || popup.life > activePopup.life) activePopup = popup;
    }
    if (activePopup) {
      c.save(); c.globalAlpha = Math.min(1, (activePopup.life - (activePopup.bonus ? 0 : 420)) / 180);
      const x = clamp(activePopup.x + (activePopup.x >= 360 ? -68 : 68), 165, 555);
      const y = this.screenY(activePopup.y) - 44;
      const lbl = activePopup.jackpot
        ? `★×5 +${CONFIG.rules.stepCoins + activePopup.bonus}!`
        : '+' + (CONFIG.rules.stepCoins + activePopup.bonus);
      this.art.label(lbl, x, y, activePopup.jackpot ? 46 : activePopup.bonus ? 42 : 28, activePopup.jackpot ? '#fde047' : '#ffbe0b', '#0b132b');
      c.restore();
    }
    c.restore(); this.hud(); this.controls(); this.reactionCard(); this.brakeOverlay(); this.art.home(canHome);
  }

  reactionCard() {
    const rd = this.game.lastCompletedRound;
    const s = this.game.state;
    if (!rd || s.mode === MODE.PUZZLE || s.step !== 0 || rd.reaction || rd.retried) return;
    const a = this.art, c = this.ctx;
    const ch = this.game.jackpotChest;
    const spec = ch ? (CHEST_TIERS[ch.tier] ?? CHEST_TIERS[0]) : null;
    const secs = Math.max(1, Math.round((rd.durationMs ?? 1000) / 1000));
    const rim = spec ? spec.color : '#fbbf24';

    a.rect(30, 194, 660, 240, '#0b132bf5', 26, rim, 3.6);
    a.counter(`★ [${rd.who}] ${rd.peakStep}층 돌파! (${secs}초 · 최고콤보 ×${rd.maxCombo}${rd.jackpots ? ` · 대박발판 ${rd.jackpots}회` : ''})`, 360, 218, 620, 16.5, '#fde047');

    if (ch && !ch.opened) {
      const jx = !this.reducedMotion && this.chestShakeMs > 0 ? Math.sin(this.time * 0.14) * 8 : 0;
      const pulse = this.reducedMotion ? 0 : Math.sin(this.time / 150) * 2;
      a.counter(`미스터리 전리품 등급: ${spec.label} (예상 +${spec.coins} 코인)`, 360, 241, 612, 14, spec.color);
      c.save(); c.translate(jx, 0);
      a.rect(48 - pulse, 258 - pulse * 0.5, 624 + pulse * 2, 74 + pulse, spec.dark, 20, spec.color, 3.4);
      // Treasure chest emblem on left
      a.rect(68, 276, 46, 38, '#fbbf24', 9, '#0b132b', 2.6);
      a.rect(66, 272, 50, 15, spec.color, 7, '#0b132b', 2.4);
      a.rect(86, 283, 10, 14, '#ffffff', 3, '#0b132b', 1.8);
      a.label(`★ 상자 강타! 등급 UP 도전! (${ch.tapsLeft}번 탭!)`, 388, 295, 22, '#ffffff', '#0b132b');
      c.restore();
    } else if (ch && ch.opened) {
      a.counter('★ 미스터리 잭팟 상자 개방 완료! 총괄 판정을 골라 주세요!', 360, 241, 612, 13.5, '#bae6fd');
      a.rect(48, 258, 624, 74, '#fbbf24', 20, '#ffffff', 3.2);
      a.counter(`${spec.label} 대폭발!! +${ch.rewardCoins} 코인 즉시 획득!`, 360, 295, 592, 22, '#0b132b');
    } else {
      a.counter('3층 이상 돌파하면 등급 상승 미스터리 잭팟 상자가 떨어져요!', 360, 241, 612, 13.5, '#bae6fd');
      a.rect(48, 258, 624, 74, '#1e293b', 20, '#38bdf888', 2.2);
      a.counter('총괄 판정 1탭 — 이번 판 자극과 속도는 어땠나요?', 360, 295, 592, 18.5, '#fde047');
    }

    a.rect(48, 356, 202, 62, '#fbbf24', 18, '#0b132b', 2.8);
    a.counter('★ 꿀잼 · 한판더', 149, 387, 182, 18.5, '#0b132b');
    a.rect(260, 356, 200, 62, '#0369a1', 18, '#7dd3fc', 2.4);
    a.counter('⚡ 빨라 · 어려워', 360, 387, 180, 18, '#ffffff');
    a.rect(470, 356, 202, 62, '#334155', 18, '#cbd5e1', 2.4);
    a.counter('🐢 시시해 · 그만', 571, 387, 182, 18, '#ffffff');
  }
}
