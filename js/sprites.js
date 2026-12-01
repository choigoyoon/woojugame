// Auto-generated 2D Illustrated Sprite Atlas & Painted Background Loader
export const SPRITE_RECTS = Object.freeze({"hero":{"x":8,"y":8,"w":183,"h":240},"jet":{"x":199,"y":8,"w":195,"h":240},"ufo_boss":{"x":402,"y":8,"w":280,"h":256},"kraken":{"x":690,"y":8,"w":210,"h":280},"train":{"x":8,"y":296,"w":260,"h":183},"claw":{"x":276,"y":296,"w":175,"h":220},"planet_0":{"x":459,"y":296,"w":138,"h":140},"planet_1":{"x":605,"y":296,"w":159,"h":160},"planet_2":{"x":772,"y":296,"w":178,"h":180},"planet_3":{"x":8,"y":524,"w":200,"h":193},"planet_4":{"x":216,"y":524,"w":240,"h":174},"planet_5":{"x":464,"y":524,"w":250,"h":193},"planet_6":{"x":722,"y":524,"w":256,"h":260},"planet_7":{"x":8,"y":792,"w":220,"h":255},"slime":{"x":236,"y":792,"w":160,"h":150},"bat":{"x":404,"y":792,"w":170,"h":127},"golem":{"x":582,"y":792,"w":220,"h":212},"sawblade":{"x":810,"y":792,"w":160,"h":160},"bomb_brick":{"x":8,"y":1055,"w":127,"h":160},"star_coin":{"x":143,"y":1055,"w":140,"h":140},"xp_gem":{"x":291,"y":1055,"w":130,"h":116},"viper":{"x":429,"y":1055,"w":170,"h":170},"meteor":{"x":607,"y":1055,"w":180,"h":175}});

const state = {
  atlas: null,
  bgLobby: null,
  bgSpace: null,
  bgMeadow: null,
  fontLoaded: false,
  started: false,
};

export function ensureSprites() {
  if (state.started || typeof Image !== 'function') return state;
  state.started = true;
  const load = (key, src) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { state[key] = img; };
    img.src = src;
  };
  load('atlas', './assets/sprites.webp');
  load('bgLobby', './assets/bg-lobby.webp');
  load('bgSpace', './assets/bg-space.webp');
  load('bgMeadow', './assets/bg-meadow.webp');
  if (typeof FontFace === 'function' && typeof document !== 'undefined' && document.fonts) {
    const ff = new FontFace('Jua', 'url(./assets/jua-game.ttf)');
    ff.load().then(loaded => { document.fonts.add(loaded); state.fontLoaded = true; }).catch(() => {});
  }
  return state;
}

export function drawSprite(ctx, name, cx, cy, targetW, targetH, angle = 0, flipX = false) {
  const s = ensureSprites();
  const rect = SPRITE_RECTS[name];
  if (!s.atlas || !rect) return false;
  const w = targetW ?? rect.w;
  const h = targetH ?? (w * (rect.h / rect.w));
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(s.atlas, rect.x, rect.y, rect.w, rect.h, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
  return true;
}

export function drawBg(ctx, key, x = 0, y = 0, w = 720, h = 1280) {
  const s = ensureSprites();
  const img = s[key];
  if (!img) return false;
  ctx.drawImage(img, x, y, w, h);
  return true;
}

export function spritesReady() {
  const s = ensureSprites();
  return Boolean(s.atlas && s.bgLobby && s.bgSpace && s.bgMeadow && s.fontLoaded);
}
