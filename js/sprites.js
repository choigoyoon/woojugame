// Auto-generated 2D Illustrated Sprite Atlas & Painted Background Loader
export const SPRITE_RECTS = Object.freeze({"hero":{"x":8,"y":8,"w":156,"h":236},"pilot_run":{"x":172,"y":8,"w":166,"h":236},"pilot_jump":{"x":346,"y":8,"w":155,"h":240},"pilot_gold":{"x":509,"y":8,"w":193,"h":248},"pilot_armor":{"x":710,"y":8,"w":138,"h":236},"pilot_back":{"x":856,"y":8,"w":157,"h":228},"pilot_mint":{"x":1021,"y":8,"w":154,"h":236},"pilot_hurt":{"x":8,"y":264,"w":155,"h":236},"jet":{"x":171,"y":264,"w":168,"h":240},"buddy_pico":{"x":347,"y":264,"w":160,"h":144},"buddy_coco":{"x":515,"y":264,"w":159,"h":160},"item_bag":{"x":682,"y":264,"w":150,"h":135},"ufo_boss":{"x":840,"y":264,"w":268,"h":245},"kraken":{"x":8,"y":517,"w":201,"h":268},"train":{"x":217,"y":517,"w":252,"h":177},"claw":{"x":477,"y":517,"w":167,"h":210},"planet_0":{"x":652,"y":517,"w":134,"h":136},"planet_1":{"x":794,"y":517,"w":155,"h":156},"planet_2":{"x":957,"y":517,"w":174,"h":176},"planet_3":{"x":8,"y":793,"w":196,"h":189},"planet_4":{"x":212,"y":793,"w":232,"h":168},"planet_5":{"x":452,"y":793,"w":242,"h":187},"planet_6":{"x":702,"y":793,"w":248,"h":252},"planet_7":{"x":958,"y":793,"w":220,"h":255},"slime":{"x":8,"y":1056,"w":156,"h":146},"bat":{"x":172,"y":1056,"w":166,"h":124},"golem":{"x":346,"y":1056,"w":214,"h":207},"sawblade":{"x":568,"y":1056,"w":154,"h":154},"bomb_brick":{"x":730,"y":1056,"w":119,"h":150},"star_coin":{"x":857,"y":1056,"w":132,"h":132},"xp_gem":{"x":997,"y":1056,"w":126,"h":113},"viper":{"x":8,"y":1271,"w":166,"h":166},"meteor":{"x":182,"y":1271,"w":174,"h":169},"pilot_idle":{"x":8,"y":8,"w":156,"h":236}});

const state = {
  atlas: null,
  bgLobby: null,
  bgSpace: null,
  bgMeadow: null,
  storyPrologue: null,
  storyEpilogue: null,
  storyEp12: null,
  storyEp34: null,
  storyEp56: null,
  storyEp78: null,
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
  load('storyPrologue', './assets/story-prologue.webp');
  load('storyEpilogue', './assets/story-epilogue.webp');
  load('storyEp12', './assets/story-ep-12.webp');
  load('storyEp34', './assets/story-ep-34.webp');
  load('storyEp56', './assets/story-ep-56.webp');
  load('storyEp78', './assets/story-ep-78.webp');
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

export function drawSpriteFit(ctx, name, cx, cy, maxDim, angle = 0, flipX = false) {
  const rect = SPRITE_RECTS[name];
  if (!rect) return false;
  const scale = maxDim / Math.max(rect.w, rect.h);
  return drawSprite(ctx, name, cx, cy, rect.w * scale, rect.h * scale, angle, flipX);
}

export function drawBg(ctx, key, x = 0, y = 0, w = 720, h = 1280) {
  const s = ensureSprites();
  const img = s[key];
  if (!img) return false;
  ctx.drawImage(img, x, y, w, h);
  return true;
}

export function drawStoryPanel(ctx, sheetKey, panelIdx, x, y, w, h) {
  const s = ensureSprites();
  const img = s[sheetKey];
  if (!img) return false;
  const col = panelIdx % 2, row = Math.floor(panelIdx / 2);
  const hw = img.width * 0.5, hh = img.height * 0.5;
  // Trim 1% margin so zero WebP seam bleeds across 512px quadrant boundary
  const insetX = hw * 0.01, insetY = hh * 0.01;
  ctx.drawImage(
    img,
    col * hw + insetX,
    row * hh + insetY,
    hw - insetX * 2,
    hh - insetY * 2,
    x, y, w, h
  );
  return true;
}

export function spritesReady() {
  const s = ensureSprites();
  return Boolean(s.atlas && s.bgLobby && s.bgSpace && s.bgMeadow && s.fontLoaded);
}

export function storySheetsReady() {
  const s = ensureSprites();
  return Boolean(s.storyPrologue && s.storyEpilogue && s.storyEp12 && s.storyEp34 && s.storyEp56 && s.storyEp78);
}
