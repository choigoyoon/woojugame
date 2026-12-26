import { Art, accessibleBadgeFill } from './art.js';
import { CONFIG } from './config.js';
import { appUpdater } from './pwa.js';
import { trainParts } from './harbor-art.js';
import { CHILD_SLOTS, getAcademyStatus, getFamilySummary } from './academy.js';
import { getCurriculumSummary } from './curriculum.js';
import { getActiveMod, countActiveMods, readStarCode, getPassStatus } from './game-mods.js';
import { getTotalMasteryStars, getDailyStatus, getActivePet, getPetSpec, drawCompanionPet, DAILY_CHEST_COINS } from './progression.js';
import { drawSprite, drawBg, ensureSprites, SPRITE_RECTS } from './sprites.js';
import { restorationStatus, SECTOR_STORY } from './story.js';

export const APK_DOWNLOAD_URL = 'https://github.com/choigoyoon/woojugame/releases/latest/download/uju-star-arcade.apk';

const APK_QR_ROWS = Object.freeze([
  '1111111011011101111110110010101111111',
  '1000001011011000100011110110101000001',
  '1011101000100101100000010111001011101',
  '1011101010101110110000111110001011101',
  '1011101001001111011100101011101011101',
  '1000001001000111010110001010101000001',
  '1111111010101010101010101010101111111',
  '0000000010110101011100101001100000000',
  '1011011100010000111011100011101001011',
  '1010110100101101001110010100110101010',
  '1010001000101000111000011100000111000',
  '0000110000111101101100001110011101100',
  '0101011000101110010000101111011010111',
  '0011110110110101110101001111011111011',
  '1111111011111100100110001010110010110',
  '0011010101100110000111101000001110011',
  '1000011010100100001111101100000001100',
  '0101110100110111000011011001001000111',
  '1100011011000101010010100011100000111',
  '1100100111111110011000101001100101010',
  '1111111011011000011001010001110110001',
  '1000100001100000101111010100110001000',
  '1011011100110110111001011000100100000',
  '1000010001100111000010011100010011100',
  '1011111001001000110000111111011010110',
  '0000110010110011110111100111001111011',
  '0101001011000000000101000010110011110',
  '1011010101010111000101100011101110001',
  '0001001111011010001001110100111111100',
  '0000000010111101100010111001100010101',
  '1111111011000001100011101110101010111',
  '1000001011110000111100010001100010000',
  '1011101001110010110011010010111111010',
  '1011101010111110111110010001011011011',
  '1011101010101100011001111110111011100',
  '1000001001001011001100100111000110100',
  '1111111010010000010000001110010011111',
]);

export const CARTRIDGES = Object.freeze([
  // Floor 1 (deck: 0) — Top Special Flagship Row: Cookie Run Adventure + codeSpark Game Redesign Studio!
  { id:'starrun', deck:0, special:true, title:'우주의 별빛 런', sub:'슬라이드·2단점프 별자리 쿠키런!', tag:'★ 스페셜 · 쿠키런', x:34, y:230, w:312, h:164, stripe:'#f59e0b', subCol:'#92400e', badge:'★ 쿠키런', badgeCol:'#be185d' },
  { id:'starcode', deck:0, special:true, title:'우주의 코딩 공방', sub:'코드스파크 퍼즐 & 내 게임 재설계!', tag:'★ 스페셜 · 코드스파크', x:374, y:230, w:312, h:164, stripe:'#10b981', subCol:'#047857', badge:'★ 게임설계', badgeCol:'#0369a1' },
  // Floor 1 Rows 1–2: Galaxy Restoration Squad — Sectors 1–4
  { id:'merge', deck:0, title:'행성 팡팡 머지', sub:'아기 태양 ‘솔라’ 온기 합체!', tag:'★ 1화 · 솔라', x:34, y:404, w:312, h:168, stripe:'#ec4899', subCol:'#be185d', badge:'★ 인기', badgeCol:'#be123c' },
  { id:'breaker', deck:0, title:'멀티볼 벽돌깨기', sub:'수정 요정 ‘프리즘’ 구출 파쇄!', tag:'★ 2화 · 프리즘', x:374, y:404, w:312, h:168, stripe:'#3b82f6', subCol:'#0369a1', badge:'★ 추천', badgeCol:'#b45309' },
  { id:'shooter', deck:0, title:'은하 제트 슈팅', sub:'조난된 ‘제논 함장’ UFO 진압!', tag:'★ 3화 · 제논', x:34, y:584, w:312, h:168, stripe:'#8b5cf6', subCol:'#6d28d9', badge:'★ 보스전', badgeCol:'#b91c1c' },
  { id:'survivor', deck:0, title:'스타 서바이벌', sub:'꽃밭 수호골렘 ‘모스’ 정화!', tag:'★ 4화 · 모스', x:374, y:584, w:312, h:168, stripe:'#10b981', subCol:'#047857', badge:'★ 꿀잼', badgeCol:'#047857' },
  // Floor 1 Rows 3–4: Galaxy Restoration Squad — Sectors 5–8 (Sky Harbor & Starlight Express)
  { id:'battle', deck:0, title:'다리 배틀 런', sub:'겁쟁이 ‘크라켄’과 기관차 구출', tag:'★ 5화 · 크라켄', x:34, y:764, w:312, h:168, stripe:'#f97316', subCol:'#9a3412' },
  { id:'stairs', deck:0, title:'블록 계단 점프', sub:'방향전환 즉시 상승 · 구름탑 질주!', tag:'★ 6화 · 루나', x:374, y:764, w:312, h:168, stripe:'#0ea5e9', subCol:'#0369a1' },
  { id:'runner', deck:0, title:'슈퍼 블록 런', sub:'3선로 철교 스위치 · 객차 ‘블루’ 도킹!', tag:'★ 7화 · 블루', x:34, y:944, w:312, h:168, stripe:'#22c55e', subCol:'#166534' },
  { id:'plaza', deck:0, title:'우주 광장 도킹', sub:'태엽 요정 ‘기어’와 심장 코어!', tag:'★ 8화 · 기어', x:374, y:944, w:312, h:168, stripe:'#a855f7', subCol:'#7e22ce' },
  // Floor 2 (deck: 1) — New Brain & Physics Expansion Floor!
  { id:'prism', deck:1, special:true, title:'프리즘 레이저 미로', sub:'거울 반사·분광·포털 광학 추론!', tag:'★ 2층 신작 · 광학퍼즐', x:34, y:230, w:312, h:168, stripe:'#06b6d4', subCol:'#0369a1', badge:'★ 사고력NEW', badgeCol:'#6d28d9' },
  { id:'orbit', deck:1, special:true, title:'중력 궤도 슬링샷', sub:'행성 인력·반중력 스윙바이 항법!', tag:'★ 2층 신작 · 천체물리', x:34+340, y:230, w:312, h:168, stripe:'#f59e0b', subCol:'#92400e', badge:'★ 물리NEW', badgeCol:'#be123c' },
]);

export const FLOOR2_DOCKS = Object.freeze([
  { id:'lab-code', x:34, y:414, w:312, h:164, tag:'★ 코딩 출제실', title:'내 코딩 퍼즐 출제실', sub:'8칸 지형·보석을 설계하고 해법 인증!', col:'#10b981', subCol:'#6ee7b7' },
  { id:'lab-prism', x:374, y:414, w:312, h:164, tag:'★ 광학 실험실', title:'내 레이저 미로 실험실', sub:'암석·관문·발사기를 놓아 광학 출제!', col:'#06b6d4', subCol:'#67e8f9' },
  { id:'lab-orbit', x:34, y:596, w:312, h:164, tag:'★ 중력 우주실', title:'내 중력 궤도 우주실', sub:'행성 인력·반중력을 배치해 항로 설계!', col:'#f59e0b', subCol:'#fde047' },
  { id:'lab-challenge', x:374, y:596, w:312, h:164, tag:'★ 가족 대결 코드', title:'자작 문제 코드 대결', sub:'UJP1 코드 발급·입력으로 온 가족 승부!', col:'#a855f7', subCol:'#e9d5ff' },
]);

export function hasImportedLabChallenge(profile, dockId) {
  const sc = readStarCode(profile);
  const item = dockId === 'lab-code' ? sc.customPuzzle : dockId === 'lab-prism' ? sc.customPrism : dockId === 'lab-orbit' ? sc.customOrbit : null;
  return Boolean(item?.verified && item?.imported);
}

export function buildControlAriaMap(profile, lobbyDeck = 0) {
  const ac = getAcademyStatus(profile);
  const fam = getFamilySummary(profile);
  const sc = readStarCode(profile);
  const passRestricted = getPassStatus(profile).restricted;
  const isAuthored = item => Boolean(item?.verified && !item?.imported);
  const verifiedCount = (isAuthored(sc.customPuzzle) ? 1 : 0) + (isAuthored(sc.customPrism) ? 1 : 0) + (isAuthored(sc.customOrbit) ? 1 : 0) + countActiveMods(profile);
  const out = {
    'lobby-deck': {
      pressed: String(lobbyDeck === 1),
      label: lobbyDeck === 1
        ? '1층 메인 오락실 10종으로 이동 (현재 2층 신작·출제관)'
        : '2층 신작 및 창작 출제·코드 대결관으로 이동 (현재 1층 메인관)',
    },
  };
  for (const slot of CHILD_SLOTS) {
    const isAct = ac.activeSlot === slot.id;
    const slotLocked = passRestricted && slot.id > 0 && !isAct;
    const sInfo = fam.slots[slot.id] ?? { masteryStars: 0, mastered: 0, coins: 0 };
    const hasProgress = sInfo.masteryStars > 0 || sInfo.mastered > 0 || sInfo.coins > 0;
    const label = isAct
      ? `${slot.name} · 현재 접속 중 (별 ${sInfo.masteryStars}개, 도감 ${sInfo.mastered}문항)`
      : slotLocked
        ? `🔒 ${slot.name} · 올인원 스타 패스 전용`
        : hasProgress
          ? `${slot.name} 전환 · 별 ${sInfo.masteryStars}개, 도감 ${sInfo.mastered}문항`
          : `${slot.name} ${slot.badge} 프로필 전환`;
    out[`slot-${slot.id}`] = { pressed: String(isAct), label };
  }
  for (const dock of FLOOR2_DOCKS) {
    if (dock.id === 'lab-challenge') {
      out[dock.id] = {
        disabled: 'false',
        label: `${dock.title} · ${verifiedCount > 0 ? `출제 인증 ${verifiedCount}종 발급 및 받은 UJP1 코드 입력` : '가족·친구 UJP1 코드 입력 도전'}`,
      };
    } else {
      const item = dock.id === 'lab-code' ? sc.customPuzzle : dock.id === 'lab-prism' ? sc.customPrism : sc.customOrbit;
      const isVer = isAuthored(item);
      const isImp = hasImportedLabChallenge(profile, dock.id);
      out[dock.id] = {
        disabled: String(Boolean(passRestricted && !isImp)),
        label: `${dock.title} · ${isVer ? '출제 인증 완료' : isImp ? '가족·친구 도전장 도착' : passRestricted ? '올인원 패스 해금 필요' : '직접 출제 가능'}`,
      };
    }
  }
  return out;
}

export class Lobby {
  constructor(ctx,profile,arcade=null) {
    this.art=new Art(ctx);this.profile=profile;this.arcade=arcade;this.time=0;this.deck=0;this.pressed='';this.pressMs=0;
    this.cursorIdx=0;this.cursorActive=false;this.cursorZone='cards';this.topIdx=1;this.bottomIdx=0;
    this.dailyOpen=false;this.dailyNotice='';this.dailyNoticeMs=0;this.timeGuardOpen=false;this.qrOpen=false;this.qrNotice='';this.qrNoticeMs=0;
    this.modalIdx=0;this.modalCursorActive=false;this._lastModalKind=null;
    this.motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
    ensureSprites();
  }
  isNativeApkView() {
    return globalThis.location?.hostname === 'appassets.androidplatform.net' || Boolean(globalThis.location?.search?.includes?.('playstore=1'));
  }
  deckCards() { return CARTRIDGES.filter(card => (card.deck ?? 0) === this.deck); }
  floorSlots() { return this.deck === 1 ? [...this.deckCards(), ...FLOOR2_DOCKS] : this.deckCards(); }
  topItems() {
    const base = this.isNativeApkView() ? ['story', 'codex', 'profile'] : ['story', 'codex', 'profile', 'apk-qr-open'];
    return (this.profile?.data?.progress?.battle?.harbor?.rescued & 1) ? [...base, 'train'] : base;
  }
  bottomItems() {
    return this.profile?.data?.activeRun
      ? ['resume-run', 'parents', 'resume-dismiss', 'daily-open', 'lobby-deck', 'quick-bgm', 'quick-sfx']
      : ['daily-open', 'parents', 'lobby-deck', 'quick-bgm', 'quick-sfx'];
  }
  activeModalKind() {
    return this.timeGuardOpen ? 'guard' : this.qrOpen ? 'qr' : this.dailyOpen ? 'daily' : null;
  }
  modalItems(kind = this.activeModalKind()) {
    if (kind === 'guard') return ['guard-codex', 'guard-parents', 'guard-close'];
    if (kind === 'qr') return ['qr-download', 'qr-close', 'qr-update-check'];
    if (kind === 'daily') return ['daily-claim-0', 'daily-claim-1', 'daily-claim-2', 'daily-chest', 'daily-close'];
    return [];
  }
  syncModalState() {
    const kind = this.activeModalKind();
    if (this._lastModalKind !== kind) {
      this._lastModalKind = kind;
      this.modalCursorActive = false;
      if (kind === 'daily') {
        const daily = getDailyStatus(this.profile);
        const claimIdx = daily.missions.findIndex(m => m.claimable);
        this.modalIdx = claimIdx >= 0 ? claimIdx : daily.chestClaimable ? 3 : 0;
      } else {
        this.modalIdx = 0;
      }
    }
    return kind;
  }
  focusedModalAction() {
    const kind = this.syncModalState();
    if (!kind) return null;
    const items = this.modalItems(kind);
    return items[Math.max(0, Math.min(items.length - 1, this.modalIdx))] ?? items[0];
  }
  modalRect(act) {
    if (act === 'guard-codex') return [104, 714, 512, 82, 22];
    if (act === 'guard-parents') return [104, 812, 512, 82, 22];
    if (act === 'guard-close') return [200, 912, 320, 68, 20];
    if (act === 'qr-download') return [88, 872, 544, 80, 22];
    if (act === 'qr-close') return [190, 968, 340, 68, 20];
    if (act === 'qr-update-check') return [140, 1046, 440, 56, 18];
    if (act === 'daily-claim-0') return [446, 346, 188, 88, 18];
    if (act === 'daily-claim-1') return [446, 496, 188, 88, 18];
    if (act === 'daily-claim-2') return [446, 646, 188, 88, 18];
    if (act === 'daily-chest') return [432, 826, 202, 92, 20];
    if (act === 'daily-close') return [160, 992, 400, 68, 22];
    return null;
  }
  modalKeyAction(rawAction, inputId = '') {
    const kind = this.syncModalState();
    if (!kind) return null;
    const items = this.modalItems(kind);
    if (!items.length) return null;
    if (rawAction === 'up' && (inputId === 'key:Space' || inputId === 'key:Enter')) {
      return { type: 'activate', action: this.focusedModalAction() };
    }
    if (/^digit-[1-5]$/.test(rawAction ?? '')) {
      const idx = Number(rawAction.slice(6)) - 1;
      if (idx < items.length) {
        this.modalIdx = idx;
        return { type: 'activate', action: items[idx] };
      }
    }
    if (rawAction === 'erase') {
      return { type: 'activate', action: kind === 'qr' ? 'qr-close' : items[items.length - 1] };
    }
    if (rawAction === 'down' || rawAction === 'right') {
      this.modalCursorActive = true;
      this.modalIdx = (this.modalIdx + 1) % items.length;
      return { type: 'cursor', action: items[this.modalIdx] };
    }
    if (rawAction === 'up' || rawAction === 'left') {
      this.modalCursorActive = true;
      this.modalIdx = (this.modalIdx - 1 + items.length) % items.length;
      return { type: 'cursor', action: items[this.modalIdx] };
    }
    return null;
  }
  focusedCard() {
    const list = this.floorSlots();
    return list[Math.max(0, Math.min(list.length - 1, this.cursorIdx))] ?? list[0];
  }
  focusedAction() {
    if (this.cursorZone === 'top') {
      const items = this.topItems();
      return items[Math.max(0, Math.min(items.length - 1, this.topIdx))] ?? items[0];
    }
    if (this.cursorZone === 'bottom') {
      const items = this.bottomItems();
      return items[Math.max(0, Math.min(items.length - 1, this.bottomIdx))] ?? items[0];
    }
    return this.focusedCard()?.id ?? 'starrun';
  }
  syncFocusToMode(mode) {
    const card = CARTRIDGES.find(c => c.id === mode);
    if (!card) return;
    this.cursorZone = 'cards';
    this.deck = card.deck ?? 0;
    const idx = this.deckCards().findIndex(c => c.id === mode);
    if (idx >= 0) this.cursorIdx = idx;
  }
  syncFocusToDock(dockId) {
    const idx = FLOOR2_DOCKS.findIndex(d => d.id === dockId);
    if (idx < 0) return;
    this.cursorZone = 'cards';
    this.deck = 1;
    this.cursorIdx = this.deckCards().length + idx;
  }
  keyAction(rawAction, inputId = '') {
    if (rawAction === 'up' && (inputId === 'key:Space' || inputId === 'key:Enter')) {
      this.cursorActive = true;
      return { type: 'activate', action: this.focusedAction() };
    }
    if (rawAction === 'turn') {
      this.cursorActive = true;
      const col = this.cursorZone === 'cards' ? this.cursorIdx % 2 : (this.cursorZone === 'top' && this.topIdx >= 2 ? 1 : 0);
      this.cursorZone = 'cards';
      this.deck = this.deck === 0 ? 1 : 0;
      this.cursorIdx = Math.min(col, this.floorSlots().length - 1);
      return { type: 'cursor' };
    }
    if (this.cursorZone === 'top') {
      const items = this.topItems();
      if (rawAction === 'left') {
        this.cursorActive = true;
        this.topIdx = Math.max(0, this.topIdx - 1);
        return { type: 'cursor' };
      }
      if (rawAction === 'right') {
        this.cursorActive = true;
        this.topIdx = Math.min(items.length - 1, this.topIdx + 1);
        return { type: 'cursor' };
      }
      if (rawAction === 'up') {
        this.cursorActive = true;
        if (this.topIdx > 0) this.topIdx = 0;
        return { type: 'cursor' };
      }
      if (rawAction === 'down') {
        this.cursorActive = true;
        if (this.topIdx === 0) {
          this.topIdx = 1;
        } else {
          const col = this.topIdx >= 2 ? 1 : 0;
          this.cursorZone = 'cards';
          this.cursorIdx = Math.min(col, this.floorSlots().length - 1);
        }
        return { type: 'cursor' };
      }
      return null;
    }
    if (this.cursorZone === 'bottom') {
      const items = this.bottomItems();
      this.bottomIdx = Math.min(this.bottomIdx, items.length - 1);
      if (rawAction === 'left') {
        this.cursorActive = true;
        this.bottomIdx = Math.max(0, this.bottomIdx - 1);
        return { type: 'cursor' };
      }
      if (rawAction === 'right') {
        this.cursorActive = true;
        this.bottomIdx = Math.min(items.length - 1, this.bottomIdx + 1);
        return { type: 'cursor' };
      }
      if (rawAction === 'up') {
        this.cursorActive = true;
        const list = this.floorSlots();
        const col = this.bottomIdx === 0 ? 0 : 1;
        this.cursorZone = 'cards';
        this.cursorIdx = Math.min(list.length - 1, Math.max(0, list.length - 2 + col));
        return { type: 'cursor' };
      }
      if (rawAction === 'down') {
        this.cursorActive = true;
        return { type: 'cursor' };
      }
      return null;
    }
    if (rawAction === 'left') {
      this.cursorActive = true;
      const list = this.floorSlots();
      this.cursorIdx = Math.min(this.cursorIdx, list.length - 1);
      if (this.cursorIdx % 2 === 1) this.cursorIdx -= 1;
      return { type: 'cursor' };
    }
    if (rawAction === 'right') {
      this.cursorActive = true;
      const list = this.floorSlots();
      this.cursorIdx = Math.min(this.cursorIdx, list.length - 1);
      if (this.cursorIdx % 2 === 0 && this.cursorIdx + 1 < list.length) this.cursorIdx += 1;
      return { type: 'cursor' };
    }
    if (rawAction === 'down') {
      this.cursorActive = true;
      const list = this.floorSlots();
      this.cursorIdx = Math.min(this.cursorIdx, list.length - 1);
      if (this.cursorIdx + 2 < list.length) {
        this.cursorIdx += 2;
      } else if (this.deck === 0) {
        const col = this.cursorIdx % 2;
        this.deck = 1;
        this.cursorIdx = Math.min(col, this.floorSlots().length - 1);
      } else {
        this.cursorZone = 'bottom';
        this.bottomIdx = this.cursorIdx % 2 === 0 ? 0 : 1;
      }
      return { type: 'cursor' };
    }
    if (rawAction === 'up') {
      this.cursorActive = true;
      const list = this.floorSlots();
      this.cursorIdx = Math.min(this.cursorIdx, list.length - 1);
      if (this.cursorIdx - 2 >= 0) {
        this.cursorIdx -= 2;
      } else if (this.deck === 1) {
        const col = this.cursorIdx % 2;
        this.deck = 0;
        const f1 = this.floorSlots();
        this.cursorIdx = Math.max(0, f1.length - 2 + col);
      } else {
        this.cursorZone = 'top';
        this.topIdx = this.cursorIdx % 2 === 0 ? 1 : 2;
      }
      return { type: 'cursor' };
    }
    return null;
  }
  drawFocusRing(x, y, w, h, r = 20) {
    const a = this.art;
    a.c.strokeStyle = '#fde047';
    a.rect(x - 4, y - 4, w + 8, h + 8, '#fde04718', r + 3, '#fde047', 4.6);
    a.c.strokeStyle = '#38bdf8';
    a.rect(x + 2, y + 2, w - 4, h - 4, '#00000000', Math.max(8, r - 2), '#38bdf8', 2.2);
  }
  update(ms) { this.time+=ms;this.pressMs=Math.max(0,this.pressMs-ms);this.dailyNoticeMs=Math.max(0,this.dailyNoticeMs-ms);this.qrNoticeMs=Math.max(0,this.qrNoticeMs-ms); }
  tap(id) { this.pressed=id;this.pressMs=450; }

  background() {
    const a=this.art,c=a.c;
    if (!drawBg(c, 'bgLobby', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#38bdf8');
    } else {
      a.rect(0, 0, 720, 1132, '#0f172a1c');
    }
    a.rect(0, 1132, 720, 148, '#141026ee');
    a.rect(0, 1132, 720, 6, '#fbbf24');
    a.line([[0, 1132], [720, 1132]], '#141026', 3.5);
  }

  drawSpriteFit(name, cx, cy, maxDim, angle = 0, flipX = false) {
    const rect = SPRITE_RECTS[name];
    if (!rect) return false;
    const scale = maxDim / Math.max(rect.w, rect.h);
    return drawSprite(this.art.c, name, cx, cy, rect.w * scale, rect.h * scale, angle, flipX);
  }

  cabinet(card,dy=0) {
    const a=this.art,c=a.c,{x,y,w,h,stripe,special}=card;
    const cy=y+dy;
    const winH=special?98:104;
    if(!dy) a.rect(x+3,y+6,w,h,'#14102655',22);
    const rimCol=card.id==='starrun'||card.id==='orbit'?'#f59e0b':card.id==='starcode'?'#10b981':card.id==='prism'?'#06b6d4':'#141026';
    a.rect(x,cy,w,h,special?'#fffbeb':'#fffdf9',22,rimCol,special?3.8:3.5);

    // Hand-Painted Scene Window
    c.save();
    c.beginPath();
    c.roundRect(x+6,cy+6,w-12,winH,[17,17,10,10]);
    c.clip();
    const bgKey =
      card.id==='prism' || card.id==='orbit' || card.id==='starrun' || card.id==='starcode' || card.id==='merge' || card.id==='breaker' || card.id==='shooter' ? 'bgSpace' :
      card.id==='survivor' || card.id==='plaza' ? 'bgMeadow' : 'bgLobby';
    const srcY = card.id==='orbit' ? -210 : card.id==='prism' ? -320 : card.id==='starrun' ? -260 : card.id==='starcode' ? -180 : card.id==='merge' ? -220 : card.id==='breaker' ? -480 : card.id==='battle' ? -360 : -120;
    if (!drawBg(c, bgKey, x - 40, cy + srcY, 420, 740)) {
      a.rect(x+6,cy+6,w-12,winH,'#1e293b');
    }
    if (special) {
      const gradCols = card.id==='orbit' ? ['#1e1b4b88', '#0284c744', '#f59e0b44'] : card.id==='prism' ? ['#08334477', '#6d28d955', '#fde04733'] : card.id==='starcode' ? ['#064e3b66', '#0284c744', '#fde04733'] : ['#312e8166', '#be185d44', '#f59e0b44'];
      c.fillStyle = a.gradient(x, cy + 6, x + w, cy + 6 + winH, gradCols);
      c.fillRect(x + 6, cy + 6, w - 12, winH);
    }
    c.save();
    c.translate(x + w/2, cy + 6 + winH * 0.55);
    c.scale(0.84, 0.84);
    this.mini(card.id, 0, 0);
    c.restore();
    c.restore();

    a.rect(x+6,cy+6,w-12,winH,'#00000000',14,'#141026',3);
    a.rect(x+18,cy+winH+10,special?68:52,4.5,stripe,2.25);
  }

  mini(mode,x,y) {
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const bob = Math.sin(t / 320) * 3;
    c.save();c.translate(x,y);
    if(mode==='starrun'){
      a.rect(-154,32,308,18,'#38bdf8',6,'#141026',2.8);
      for(let i=-2;i<=2;i++){
        const jx=-10+i*28,jy=14-Math.cos((i/2)*(Math.PI*0.5))*44;
        if(i===0)a.star(jx,jy,14,'#fde047','#141026',2.4);
        else this.drawSpriteFit('xp_gem',jx,jy,20);
      }
      this.drawSpriteFit('slime',-10,22,44);
      a.rect(72,-34,68,42,'#1e1b4bee',10,'#f43f5e',2.6);
      a.label('▼슬라이드',106,-13,10,'#fef08a','#141026');
      this.drawSpriteFit('pilot_gold',-88,-6+bob*0.8,74);
    }else if(mode==='starcode'){
      // codeSpark Visual Block Chain + Uju Redesigning Game Tiles!
      const blocks=[['#0ea5e9','→',-106],['#10b981','↻3',-48],['#f59e0b','⤴',10]];
      for(const [col,lbl,bx] of blocks){
        a.rect(bx,-16,50,46,col,12,'#141026',2.8);
        a.label(lbl,bx+25,7,18,'#ffffff','#141026');
      }
      this.drawSpriteFit('buddy_pico',76,-12-bob*0.6,50);
      this.drawSpriteFit('hero',118,8+bob*0.5,66);
      a.star(52,24,13,'#fde047','#141026',2.2);
    }else if(mode==='prism'){
      a.rect(-142,-44,284,92,'#0b132be6',16,'#38bdf8',2.8);
      a.rect(-122,-18,34,34,'#b45309',10,'#fde047',2.5);
      a.line([[-88,-1],[-24,-1]],'#f59e0b',7);
      a.line([[-88,-1],[-24,-1]],'#fef08a',3);
      a.line([[-24,-1],[54,-24]],'#06b6d4',7);
      a.line([[-24,-1],[54,-24]],'#e0f2fe',3);
      a.line([[-24,-1],[62,22]],'#ec4899',7);
      a.line([[-24,-1],[62,22]],'#fce7f3',3);
      a.rect(-42,-19,36,36,'#065f46',10,'#fde047',2.6);
      a.line([[-34,-1],[-14,-1]],'#7effe8',4);
      a.line([[-24,-11],[-24,9]],'#7effe8',4);
      a.star(62,-24+bob*0.4,15,'#67e8f9','#141026',2.4);
      a.star(70,22-bob*0.4,15,'#f472b6','#141026',2.4);
      this.drawSpriteFit('hero',114,4+bob*0.5,62);
    }else if(mode==='orbit'){
      a.rect(-142,-44,284,92,'#070d24e6',16,'#f59e0b',2.8);
      a.ellipse(0,8,54,54,'#38bdf814','#38bdf855',1.8);
      a.ellipse(0,8,36,36,'#38bdf81c','#38bdf877',1.8);
      this.drawSpriteFit('planet_4',0,10,56);
      for(let i=0;i<=8;i++){
        const u=i/8;
        const px=-112*(1-u)*(1-u)+2*(-10)*(1-u)*u+102*u*u;
        const py=24*(1-u)*(1-u)+2*(-56)*(1-u)*u+(-12)*u*u;
        a.ellipse(px,py,3.2,3.2,'#fde047');
      }
      this.drawSpriteFit('jet',-34,-20+bob*0.4,44,1.15);
      a.star(106,-10-bob*0.4,17,'#fde047','#141026',2.4);
    }else if(mode==='merge'){
      a.rect(-108,-42,216,102,'#0f172acc',18,'#38bdf8',3);
      this.drawSpriteFit('planet_3', -48, 18, 56);
      this.drawSpriteFit('planet_4', 30, 16, 78);
      this.drawSpriteFit('planet_1', -8, -16 + bob * 0.6, 42);
      this.drawSpriteFit('planet_0', -80, 24, 38);
      this.drawSpriteFit('star_coin', 78, -22, 32);
    }else if(mode==='breaker'){
      a.rect(-140,-64,280,128,'#0f172a55',12);
      const cols=['#fb7185','#fbbf24','#34d399','#38bdf8'];
      for(let r=0;r<2;r++)for(let col=-2;col<=1;col++){
        const bx=col*54+27,by=-38+r*22;
        if (r===1 && (col===-1 || col===1)) {
          this.drawSpriteFit('bomb_brick', bx, by, 30);
        } else {
          a.rect(bx-22,by-8,44,16,cols[(r*2+col+4)%4],6,'#141026',2.5);
          a.rect(bx-15,by-5,18,3.5,'#ffffffaa',2);
        }
      }
      a.rect(-46,34,92,15,'#fffdf9',7.5,'#141026',3);
      a.rect(-32,37,64,9,'#2dd4bf',4.5);
      this.drawSpriteFit('star_coin', -28, 8, 22);
      this.drawSpriteFit('star_coin', 14, -6, 22);
      this.drawSpriteFit('xp_gem', 48, 12, 22);
    }else if(mode==='shooter'){
      this.drawSpriteFit('ufo_boss', 52, -20 + bob * 0.5, 96);
      this.drawSpriteFit('viper', -88, -18, 48);
      for(const [lx,ly]of[[-52,-12],[-38,-22],[-24,-12]]){
        a.rect(lx-3.5,ly-10,7,20,'#2dd4bf',3.5,'#141026',2);
      }
      this.drawSpriteFit('jet', -38, 24, 76);
      this.drawSpriteFit('star_coin', 12, 18, 26);
    }else if(mode==='survivor'){
      c.strokeStyle='#ffffffaa';c.lineWidth=3;c.beginPath();c.arc(0,4,44,0,Math.PI*2);c.stroke();
      for(let i=0;i<3;i++){
        const ang=t/240+i*2.09;
        this.drawSpriteFit('sawblade', Math.cos(ang)*44, 4+Math.sin(ang)*44, 30, t/90);
      }
      this.drawSpriteFit('slime', -88, -14, 42);
      this.drawSpriteFit('bat', 90, -14, 46);
      this.drawSpriteFit('golem', 84, 24, 54);
      this.drawSpriteFit('xp_gem', -82, 26, 28);
      this.drawSpriteFit('pilot_run', 0, 6 + bob * 0.5, 74);
    }else if(mode==='battle'){
      a.rect(-140,24,280,34,'#cbd5e1dd',0,'#141026',2.5);
      this.drawSpriteFit('kraken', 0, -14 + bob * 0.5, 92);
      this.drawSpriteFit('pilot_back', -54, 26, 58);
      this.drawSpriteFit('pilot_back', 54, 26, 58);
      this.drawSpriteFit('star_coin', -98, -18, 28);
    }else if(mode==='stairs'){
      for(let i=0;i<3;i++){
        const sx=-56+i*56,sy=32-i*22;
        a.rect(sx-25,sy-8,50,16,i===0?'#fbbf24':'#fffdf9',8,'#141026',3);
      }
      this.drawSpriteFit('star_coin', 56, -34 + bob * 0.6, 30);
      this.drawSpriteFit('pilot_jump', -46, -4 + bob * 0.6, 74);
    }else if(mode==='runner'){
      a.rect(-140,30,280,14,'#2dd4bf',6,'#141026',3);
      this.drawSpriteFit('train', 52, 6, 86);
      this.drawSpriteFit('pilot_gold', -58, 2 + bob * 0.8, 74);
      this.drawSpriteFit('star_coin', -4, -18, 26);
    }else{
      a.ellipse(0,28,76,18,'#bae6fddd','#141026',3);
      this.drawSpriteFit('hero', -22, 2 + bob * 0.5, 72);
      this.drawSpriteFit('buddy_pico', 52, -10 - bob * 0.5, 56);
      this.drawSpriteFit('xp_gem', 38, 26, 28);
    }
    c.restore();
  }

  render(profileView=false) {
    if(profileView){this.profileView();return;}
    this.background();
    const a=this.art,c=a.c,t=this.motion?.matches?0:this.time;
    const parts=trainParts(this.profile.data);
    const storyStatus=restorationStatus(this.arcade??{},this.profile);
    const curSummary=getCurriculumSummary(this.profile);
    const ac=getAcademyStatus(this.profile);

    // 1. Expressive Game Logo, Story Theater + Academy/Codex Pills & Coin Pill
    a.label('우주 스타',34,42,36,'#ffffff','#141026','left');
    a.label('특급 오락실',34,82,40,'#fde047','#141026','left');
    const pulse=Math.sin(t/260)*1.2;
    a.rect(246,18-pulse*0.4,198,36,'#be123c',18,'#fde047',2.8);
    a.label(storyStatus.complete?'★ 엔딩 극장':'★ 스토리 극장',345,36-pulse*0.4,15,'#ffffff','#141026');

    const hasReview=curSummary.wrongCount>0;
    const needCourse=!ac.course.claimed;
    const codexBg=hasReview?'#b45309':needCourse?'#0369a1':'#047857';
    const codexRim=hasReview?'#fef08a':needCourse?'#7dd3fc':'#a7f3d0';
    const codexLabel=hasReview?`★ 오답·코스 (${curSummary.wrongCount})`:needCourse?'★ 오늘 코스·진단':`★ 도감 ${curSummary.totalMastered}/270`;
    a.rect(246,60,198,38,codexBg,19,codexRim,2.8);
    a.label(codexLabel,345,79,14.5,'#ffffff','#141026');

    const isNativeApk=typeof location!=='undefined'&&(location.hostname==='appassets.androidplatform.net'||location.search.includes('playstore=1'));
    if(isNativeApk){
      a.rect(459,30,224,58,'#141026e6',29,'#fbbf24',3.2);
      a.coin(496,59,.85);
      a.counter(this.profile.coins,534,60,130,28,'#fde047','left');
    }else{
      a.rect(459,18,224,38,'#141026e6',19,'#fbbf24',2.8);
      a.coin(492,37,.72);
      a.counter(this.profile.coins,526,38,140,23,'#fde047','left');

      const upReady=Boolean(appUpdater.ready);
      a.rect(459,60,224,38,upReady?'#fbbf24':'#0f766e',19,upReady?'#141026':'#5eead4',2.8);
      if(upReady)a.counter('★ 새 업데이트 도착!',571,79,198,14.5,'#141026');
      else a.label('★ 앱 설치 · 업데이트',571,79,14.5,'#ffffff','#141026');
    }

    // 2. Hero & Galaxy Restoration Squad Showcase Card
    const mastery=getTotalMasteryStars(this.profile,this.arcade);
    const activePet=getActivePet(this.profile);
    const petSpec=getPetSpec(activePet);
    const daily=getDailyStatus(this.profile);
    a.rect(40,118,646,111,'#14102644',26);
    a.rect(37,113,646,111,'#fffdf9',26,'#141026',3.5);
    a.toy(86,213,.54,{time:t,palette:this.profile.palette});
    if(activePet!=='none')drawCompanionPet(c,activePet,136,154,t,.72);
    a.counter(activePet!=='none'?`[${ac.slotInfo.name}] 우주 · ★ ${petSpec.name}`:`[${ac.slotInfo.name}] 은하 수호대 · 우주`,170,141,210,17.5,'#141026','left');
    a.counter(`★ 별 ${mastery.total}/${mastery.max} · 도감 ${curSummary.totalMastered}/270 · ${ac.placementDone?(ac.placementBand==='11'?'11세+':ac.placementBand+'세'):'진단전'}`,170,168,210,13,'#0369a1','left');
    parts.ops.forEach((op,i)=>{
      const ox=188+i*44;
      const sectorLit=storyStatus.done[op.id];
      const fullGold=op.done&&(op.id!=='battle'||parts.battleCleared>=3);
      const chipFill=fullGold?'#fde047':sectorLit?'#a7f3d0':'#f1f5f9';
      a.rect(ox-18,187,36,24,chipFill,8,'#141026',2.5);
      a.text(op.short,ox,199,11.5,'#141026','center',900);
    });
    // Illustrated Train Dock Bay
    a.rect(388,124,148,90,'#0284c7',16,'#141026',3);
    c.save();c.beginPath();c.roundRect(390,126,144,86,14);c.clip();
    drawBg(c, 'bgSpace', 360, 0, 220, 360);
    a.rect(390,192,144,20,'#2dd4bf',0,'#141026',2.5);
    this.drawSpriteFit('train', 462, 166, 112);
    c.restore();
    // Golden Customize Button
    a.rect(548,124,120,90,'#fbbf24',18,'#141026',3.5);
    a.rect(558,130,44,6,'#ffffffbb',3);
    a.bag(608,154,.72);
    a.counter('꾸미기·펫',608,193,102,17.5,'#141026');

    // 3. Multi-Floor Game Cards (Floor 1: 10 Flagship Modes / Floor 2: New Brain & Physics Modes)!
    const totalMods = countActiveMods(this.profile);
    const deckCards = CARTRIDGES.filter(card => (card.deck ?? 0) === this.deck);
    for(const card of deckCards){
      const {x,y,w,special}=card;
      const winH=special?98:104;
      const pressed=this.pressed===card.id&&this.pressMs>0;
      const dy=pressed?3:0;
      const mInfo=mastery.byMode[card.id]??{stars:0,summary:''};
      this.cabinet(card,dy);

      const epTag = SECTOR_STORY[card.id]?.epLabel ?? card.tag;
      const tagW = special ? 136 : 124;
      a.rect(x+12,y+10+dy,tagW,24,'#141026ee',12,'#fde047',2.2);
      a.counter(epTag,x+12+tagW/2,y+22+dy,tagW-14,11.5,'#fde047');

      const sectorRestored=storyStatus.done[card.id];
      const isResumable=this.profile.data.activeRun?.mode===card.id;
      const isCourseTarget=ac.course.nextPhase==='play'&&ac.course.recommendedMode.id===card.id;
      const activeMod=card.id==='starcode'?null:getActiveMod(this.profile,card.id);
      const isModded=card.id==='starcode'?totalMods>0:Boolean(activeMod);
      const badgeTxt=isResumable?'★ 진행 중':activeMod?.imported?'★ 친구 설계':isModded?(card.id==='starcode'?`★ 설계 ${totalMods}종`:'★ 우주 설계'):isCourseTarget?'★ 오늘 코스':mInfo.stars>=3?'★ 3성 마스터':sectorRestored?'★ 복구됨':card.badge;
      const badgeCol=badgeTxt?accessibleBadgeFill(isResumable?'#0369a1':activeMod?.imported?'#0369a1':isModded?'#be185d':isCourseTarget?'#6d28d9':mInfo.stars>=3?'#b45309':sectorRestored?'#047857':card.badgeCol):'';
      if(badgeTxt){
        const bw=88;
        a.rect(x+w-bw-12,y+10+dy,bw,24,badgeCol,12,'#141026',2.4);
        a.counter(badgeTxt,x+w-12-bw/2,y+22+dy,bw-10,11.5,'#ffffff');
      }

      const mw=196;
      a.rect(x+12,y+winH-21+dy,mw,24,'#0f172ae6',12,mInfo.stars>=3?'#fde047':'#38bdf899',1.8);
      for(let sIdx=0;sIdx<3;sIdx++){
        const lit=sIdx<mInfo.stars;
        a.star(x+27+sIdx*17,y+winH-9+dy,6.8,lit?'#fde047':'#475569','#141026',1.3);
      }
      a.counter(mInfo.summary,x+76,y+winH-9+dy,mw-84,11,mInfo.stars>0?'#fef08a':'#cbd5e1','left');

      a.text(card.title,x+18,y+winH+27+dy,19.5,'#141026','left',900);
      a.counter(card.sub,x+18,y+winH+48+dy,214,12.5,card.subCol,'left');

      a.ellipse(x+w-37,y+winH+35+dy,21,21,'#fbbf24','#141026',3);
      a.poly([[x+w-42,y+winH+26+dy],[x+w-28,y+winH+35+dy],[x+w-42,y+winH+44+dy]],'#141026');
      if(!this.activeModalKind()&&this.cursorActive&&this.cursorZone==='cards'&&this.focusedCard()?.id===card.id){
        this.drawFocusRing(x,y+dy,w,card.h??168,22);
      }
    }

    if(this.deck===1){
      const sc=readStarCode(this.profile);
      const passRestricted=getPassStatus(this.profile).restricted;
      const isAuth=it=>Boolean(it?.verified&&!it?.imported);
      const verifiedCount=(isAuth(sc.customPuzzle)?1:0)+(isAuth(sc.customPrism)?1:0)+(isAuth(sc.customOrbit)?1:0)+totalMods;
      for(const sl of FLOOR2_DOCKS){
        const pressed=this.pressed===sl.id&&this.pressMs>0;
        const dy=pressed?3:0,cy=sl.y+dy;
        if(!dy)a.rect(sl.x+3,sl.y+6,sl.w,sl.h,'#14102666',22);
        a.rect(sl.x,cy,sl.w,sl.h,'#0f172aee',22,sl.col,3.4);
        a.rect(sl.x+8,cy+8,sl.w-16,42,'#1e293bcc',15);
        a.rect(sl.x+14,cy+14,138,26,'#0f172a',13,sl.col,2.2);
        a.counter(sl.tag,sl.x+83,cy+27,122,11.5,'#fde047');

        const item=sl.id==='lab-code'?sc.customPuzzle:sl.id==='lab-prism'?sc.customPrism:sl.id==='lab-orbit'?sc.customOrbit:null;
        const isVerified=sl.id==='lab-challenge'?verifiedCount>0:isAuth(item);
        const isImported=hasImportedLabChallenge(this.profile,sl.id);
        const badgeTxt=sl.id==='lab-challenge'?(verifiedCount>0?`★ ${verifiedCount}종 발급`:'★ 코드 입력'):isVerified?'✓ 출제 인증':isImported?'★ 도전 도착':passRestricted?'🔒 패스 해금':'★ 직접 출제';
        const badgeBg=sl.id==='lab-challenge'?(verifiedCount>0?'#6d28d9':'#0369a1'):isVerified?'#047857':isImported?'#0369a1':passRestricted?'#334155':'#0f766e';
        a.rect(sl.x+194,cy+14,104,26,badgeBg,13,isVerified||isImported?'#fde047':sl.col,2.2);
        a.counter(badgeTxt,sl.x+246,cy+27,92,11,'#ffffff');

        if(sl.id==='lab-code')this.drawSpriteFit('buddy_pico',sl.x+274,cy+78,40);
        else if(sl.id==='lab-prism')a.star(sl.x+274,cy+78,15,'#67e8f9','#fde047',2.4);
        else if(sl.id==='lab-orbit')this.drawSpriteFit('planet_3',sl.x+274,cy+78,38);
        else this.drawSpriteFit('xp_gem',sl.x+274,cy+78,34);

        a.counter(sl.title,sl.x+18,cy+76,222,19.5,'#ffffff','left');
        a.counter(sl.sub,sl.x+18,cy+108,226,12.5,sl.subCol,'left');
        const ctaTxt=sl.id==='lab-challenge'?(verifiedCount>0?'내 문제 복사 · 받은 코드 도전!':'가족·친구 UJP1 코드 즉시 도전!'):isVerified?'인증 완료 · 탭해서 수정·재도전!':isImported?'받은 UJP1 도전장 · 지금 풀어 보기!':passRestricted?'올인원 패스로 내 문제 출제 해금!':'원탭 출제실 직행 · 해법 증명!';
        a.counter(ctaTxt,sl.x+18,cy+136,224,11.5,'#fde047','left');

        a.ellipse(sl.x+sl.w-37,cy+128,20,20,'#fbbf24','#141026',3);
        a.poly([[sl.x+sl.w-42,cy+119],[sl.x+sl.w-28,cy+128],[sl.x+sl.w-42,cy+137]],'#141026');
        if(!this.activeModalKind()&&this.cursorActive&&this.cursorZone==='cards'&&this.focusedCard()?.id===sl.id){
          this.drawFocusRing(sl.x,cy,sl.w,sl.h,22);
        }
      }
      a.rect(34,778,652,124,'#fffdf9f2',22,'#141026',3.2);
      this.drawSpriteFit('buddy_pico',84,840,68);
      a.counter('★ 2층 신작 2종 & [코딩·광학·중력 3대 창작 출제실 + UJP1 가족 대결] 가동!',132,820,534,15.5,'#0f172a','left');
      a.counter('내가 출제 인증한 문제를 UJP1 코드로 가족·친구에게 보내고 원탭 도전해 보세요!',132,858,534,14,'#0369a1','left');
    }

    // 4. Footer (Active Run Resume Banner OR Live Daily Missions & Bonus Chest Banner!)
    const activeRun=this.profile.data.activeRun;
    if(activeRun){
      a.rect(34,1146,430,60,'#fde047',18,'#141026',3.5);
      a.text('★ 중단한 작전 이어하기',52,1164,12.5,'#78350f','left',900);
      a.counter(this.describeActiveRun(activeRun),52,1188,364,16,'#141026','left');
      a.ellipse(436,1176,16,16,'#141026');
      a.poly([[432,1169],[443,1176],[432,1183]],'#fde047');
      a.rect(472,1146,52,60,'#334155',16,'#141026',3.2);
      a.label('×',498,1176,26,'#ffffff','#141026');
    }else{
      const hasClaim=daily.claimableCount>0;
      const nextM=daily.missions.find(m=>!m.done)??daily.missions[0];
      const remSuffix=ac.remainingMin!==null?` · 남은 ${ac.remainingMin}분`:'';
      a.rect(34,1146,490,60,hasClaim?'#065f46':'#1e1b4b',18,hasClaim?'#fde047':'#38bdf8',hasClaim?3.5:2.8);
      if(!this.drawSpriteFit('item_bag',66,1176,42))a.coin(66,1176,.7);
      const topLine=hasClaim?`★ 미션 보상 도착! (${daily.claimableCount}개 수령 가능)${remSuffix}`:daily.allDone&&daily.chestClaimed?`✓ 오늘의 탐험 미션 3/3 올클리어 완료!${remSuffix}`:`★ 오늘의 탐험 미션 (${daily.doneCount}/3 · 상자 +${DAILY_CHEST_COINS}코인)${remSuffix}`;
      const botLine=hasClaim?'여기를 탭해서 코인 보물상자를 열어 보세요!':daily.allDone&&daily.chestClaimed?'모은 코인으로 [꾸미기·펫]에서 새 동료를 만나 보세요!':`${nextM.title} (${nextM.progress}/${nextM.target})`;
      a.counter(topLine,96,1164,412,13,hasClaim?'#fde047':'#7dd3fc','left');
      a.counter(botLine,96,1188,412,15,'#ffffff','left');
    }
    a.rect(538,1146,146,60,'#0369a1',18,'#141026',3.5);
    a.label('보호자',611,1176,21,'#ffffff','#141026');

    // Quick 1-Tap BGM / SFX Audio Pills + Daily Quest Pill + Multi-Floor Deck Switcher on Lobby Footer
    const bgmOn=this.profile.data.settings.bgm!==false&&this.profile.data.settings.sound!==false;
    const sfxOn=this.profile.data.settings.sfx!==false&&this.profile.data.settings.sound!==false;
    a.rect(34,1216,148,44,bgmOn?'#1e3a8a':'#334155',22,bgmOn?'#38bdf8':'#64748b',2.6);
    a.counter(bgmOn?'♪ 배경음 켜짐':'♪ 배경음 꺼짐',108,1238,128,14,bgmOn?'#fde047':'#cbd5e1');
    a.rect(190,1216,148,44,sfxOn?'#065f46':'#334155',22,sfxOn?'#2dd4bf':'#64748b',2.6);
    a.counter(sfxOn?'★ 효과음 켜짐':'★ 효과음 꺼짐',264,1238,128,14,sfxOn?'#7effe8':'#cbd5e1');

    const claimGlow=daily.claimableCount>0;
    a.rect(346,1216,162,44,claimGlow?'#b45309':'#312e81',22,claimGlow?'#fef08a':'#fbbf24',claimGlow?3.2:2.5);
    a.counter(claimGlow?`★ 보상 상자(${daily.claimableCount})`:`★ 미션 ${daily.doneCount}/3`,427,1238,142,14,'#ffffff');

    const isFloor2=this.deck===1;
    const recCard=ac.course.nextPhase==='play'?CARTRIDGES.find(cd=>cd.id===ac.course.recommendedMode.id):null;
    const courseOtherFloor=Boolean(recCard&&(recCard.deck??0)!==this.deck);
    const deckBg=courseOtherFloor?'#6d28d9':isFloor2?'#0369a1':'#be185d';
    const deckTxt=courseOtherFloor?(isFloor2?'◀ 1층 오늘코스':'★ 2층 오늘코스 ▶'):(isFloor2?'◀ 1층 메인(10)':'★ 2층 신작·출제 ▶');
    a.rect(516,1216,170,44,deckBg,22,'#fde047',courseOtherFloor?3.6:3.2);
    a.counter(deckTxt,601,1238,152,14.5,'#ffffff');

    const modalKind=this.syncModalState();
    if(!modalKind&&this.cursorActive&&this.cursorZone==='top'){
      const fAct=this.focusedAction();
      if(fAct==='story')this.drawFocusRing(246,18-pulse*0.4,198,36,18);
      else if(fAct==='codex')this.drawFocusRing(246,60,198,38,19);
      else if(fAct==='profile')this.drawFocusRing(548,124,120,90,18);
      else if(fAct==='apk-qr-open')this.drawFocusRing(459,60,224,38,19);
      else if(fAct==='train')this.drawFocusRing(388,124,148,90,16);
    }else if(!modalKind&&this.cursorActive&&this.cursorZone==='bottom'){
      const fAct=this.focusedAction();
      if(fAct==='resume-run')this.drawFocusRing(34,1146,430,60,18);
      else if(fAct==='resume-dismiss')this.drawFocusRing(472,1146,52,60,16);
      else if(fAct==='daily-open')this.drawFocusRing(activeRun?346:34,activeRun?1216:1146,activeRun?162:490,activeRun?44:60,activeRun?22:18);
      else if(fAct==='parents')this.drawFocusRing(538,1146,146,60,18);
      else if(fAct==='lobby-deck')this.drawFocusRing(516,1216,170,44,22);
      else if(fAct==='quick-bgm')this.drawFocusRing(34,1216,148,44,22);
      else if(fAct==='quick-sfx')this.drawFocusRing(190,1216,148,44,22);
    }

    if(this.timeGuardOpen)this.renderTimeGuardModal(ac);
    else if(this.qrOpen)this.renderQrModal();
    else if(this.dailyOpen)this.renderDailyModal(daily);
  }

  renderQrModal(){
    const a=this.art,c=a.c;
    const upStatus=appUpdater.currentStatus();
    c.save();
    a.rect(0,0,720,1280,'#091126e6');
    a.rect(52,188,624,936,'#14102699',34);
    a.rect(48,180,624,936,'#fffdf9',34,'#fbbf24',4.5);

    a.rect(68,204,584,96,'#1e1b4b',24,'#141026',3.2);
    if(!this.drawSpriteFit('buddy_pico',112,252,60))a.star(112,252,22,'#2dd4bf');
    a.label('★ 앱(APK) 설치 · 최신 업데이트 허브',154,236,21,'#fde047','#141026','left');
    const hdrSub=appUpdater.fromApkBuild>0
      ? upStatus.message
      : `현재 v${CONFIG.release.version} (빌드 #${CONFIG.release.build}) · 덮어쓰기 업데이트 시 기록 100% 유지!`;
    a.counter(hdrSub,154,272,418,13.8,upStatus.status==='apk-update-available'||appUpdater.ready?'#fef08a':'#bae6fd','left');
    a.rect(584,228,52,52,'#334155',16,'#fde047',2.4);
    a.label('×',610,254,28,'#ffffff','#141026');

    // High-Contrast ISO QR Frame + Quiet Zone (434x434 white box at x=143, y=322)
    a.rect(133,312,454,454,'#0ea5e9',30,'#141026',3);
    a.rect(143,322,434,434,'#ffffff',22,'#141026',3);
    const cell=10,ox=175,oy=354;
    c.fillStyle='#0f172a';
    for(let r=0;r<APK_QR_ROWS.length;r++){
      const row=APK_QR_ROWS[r];
      for(let col=0;col<row.length;col++){
        if(row.charCodeAt(col)===49){
          c.fillRect(ox+col*cell,oy+r*cell,cell,cell);
        }
      }
    }

    a.counter('카메라로 비추면 인터넷 없이 작동하는 전용 앱(7.9MB) 설치!',360,796,556,16.5,'#0f172a');
    a.counter('최초 설치 시 [출처를 알 수 없는 앱 허용 / 무시하고 설치]를 선택해 주세요',360,828,556,13.5,'#047857');

    if(this.qrNoticeMs>0&&this.qrNotice){
      a.label(this.qrNotice,360,855,15.5,'#0369a1','#fffdf9');
    }

    // #qr-download (x=88, y=872, w=544, h=80)
    a.rect(88,872,544,80,'#fbbf24',22,'#141026',3.5);
    a.counter('★ 이 기기에서 APK 바로 받기 · 링크 복사',360,912,504,20,'#141026');

    // #qr-close (x=190, y=968, w=340, h=68)
    a.rect(190,968,340,68,'#334155',20,'#94a3b8',2.6);
    a.label('오락실 로비로 돌아가기',360,1002,19,'#ffffff','#141026');

    // #qr-update-check (x=140, y=1046, w=440, h=56)
    a.rect(140,1046,440,56,appUpdater.ready?'#065f46':'#0369a1',18,'#141026',2.8);
    a.label(appUpdater.ready?'★ 새 웹 버전 저장 후 즉시 적용!':'★ 웹·PWA 최신 업데이트 확인',360,1074,17.5,'#ffffff','#141026');
    if(this.modalCursorActive){const r=this.modalRect(this.focusedModalAction());if(r)this.drawFocusRing(...r);}
    c.restore();
  }

  renderTimeGuardModal(ac){
    const a=this.art,c=a.c;
    c.save();
    a.rect(0,0,720,1280,'#091126e6');
    a.rect(56,244,616,784,'#14102699',34);
    a.rect(52,236,616,784,'#fffdf9',34,'#38bdf8',4.5);

    a.rect(72,258,576,94,'#1e1b4b',24,'#fbbf24',3.2);
    if(!this.drawSpriteFit('buddy_pico',118,305,64))a.star(118,305,24,'#2dd4bf');
    a.label('★ 별빛 눈 휴식 약속 시간!',166,292,23,'#fde047','#141026','left');
    a.counter('오늘 약속한 아케이드 출동 시간이 모두 지났어요',166,326,456,15,'#bae6fd','left');

    for(let k=0;k<8;k++){
      const ang=this.time/500+k*Math.PI/4;
      a.star(360+Math.cos(ang)*112,464+Math.sin(ang)*66,8,'#fde047');
    }
    if(!this.drawSpriteFit('buddy_coco',360,464,136))a.star(360,464,44,'#fbbf24');

    a.label(`오늘 약속한 ${ac.effectiveLimitMin}분 탐험 완료!`,360,574,27,'#0369a1','#fffdf9');
    a.counter('먼 곳을 바라보며 눈을 깜빡여 주면 내일 더 신나게 모험할 수 있어요!',360,624,536,16.5,'#334155');
    a.counter('휴식 중에도 [지식 도감]과 [스토리 극장]은 언제든 열어볼 수 있어요!',360,664,536,15.5,'#047857');

    // #guard-codex (x=104, y=714, w=512, h=82)
    a.rect(104,714,512,82,'#0369a1',22,'#141026',3.4);
    a.label('★ 별빛 아카데미 · 지식 도감 보기',360,755,20.5,'#ffffff','#141026');

    // #guard-parents (x=104, y=812, w=512, h=82)
    a.rect(104,812,512,82,'#fbbf24',22,'#141026',3.4);
    a.counter('보호자 센터 (+15분 시간 연장)',360,853,476,20.5,'#141026');

    // #guard-close (x=200, y=912, w=320, h=68)
    a.rect(200,912,320,68,'#334155',20,'#94a3b8',2.6);
    a.label('오락실 로비로 돌아가기',360,946,18.5,'#ffffff','#141026');
    if(this.modalCursorActive){const r=this.modalRect(this.focusedModalAction());if(r)this.drawFocusRing(...r);}
    c.restore();
  }

  renderDailyModal(daily){
    const a=this.art,c=a.c;
    c.save();
    a.rect(0,0,720,1280,'#091126dc');
    a.rect(48,204,632,888,'#14102688',34);
    a.rect(44,196,632,888,'#fffdf9',34,'#fbbf24',4.5);

    a.rect(64,216,592,88,'#1e1b4b',24,'#141026',3.2);
    if(!this.drawSpriteFit('item_bag',108,260,58))a.coin(108,260,.9);
    a.label('★ 오늘의 탐험 미션 & 보물상자',150,248,23,'#fde047','#141026','left');
    a.counter('미션 3종을 달성하면 황금 보물상자가 열려요!',150,280,424,15,'#bae6fd','left');
    a.rect(590,232,52,52,'#334155',16,'#fde047',2.4);
    a.label('×',616,258,28,'#ffffff','#141026');

    daily.missions.forEach((m,i)=>{
      const y=322+i*150;
      const cardBg=m.claimed?'#ecfdf5':m.claimable?'#fef9c3':'#f8fafc';
      const cardRim=m.claimed?'#10b981':m.claimable?'#f59e0b':'#cbd5e1';
      a.rect(68,y,584,136,cardBg,22,cardRim,3);
      a.rect(86,y+16,78,24,m.done?'#047857':'#0369a1',12,'#141026',2);
      a.text(`미션 ${i+1}`,125,y+28,12.5,'#ffffff','center',900);
      a.counter(m.title,174,y+28,262,17.5,'#0f172a','left');
      a.counter(m.sub,88,y+60,348,13.5,'#475569','left');

      const ratio=Math.min(1,m.progress/Math.max(1,m.target));
      a.rect(88,y+88,336,26,'#e2e8f0',13,'#94a3b8',1.8);
      if(ratio>0)a.rect(90,y+90,Math.max(24,332*ratio),22,m.done?'#10b981':'#38bdf8',11);
      a.text(`${m.progress} / ${m.target}`,256,y+101,13,'#0f172a','center',900);

      const btnCol=m.claimed?'#047857':m.claimable?'#fbbf24':'#e2e8f0';
      a.rect(446,y+24,188,88,btnCol,18,'#141026',m.claimable?3.5:2.4);
      if(m.claimed){
        a.label('✓ 수령 완료',540,y+68,18,'#ffffff','#141026');
      }else if(m.claimable){
        a.counter(`★ +${m.coins} 코인`,540,y+55,168,19,'#141026');
        a.text('탭하여 받기!',540,y+84,14,'#78350f','center',900);
      }else{
        a.text(`보상 +${m.coins} 코인`,540,y+56,15.5,'#334155','center',900);
        a.text('진행 중',540,y+82,13.5,'#475569','center',800);
      }
    });

    const chestCol=daily.chestClaimed?'#064e3b':daily.chestClaimable?'#78350f':'#1e293b';
    a.rect(68,780,584,182,chestCol,26,'#fbbf24',3.8);
    if(daily.chestClaimable){
      for(let k=0;k<6;k++){const ang=this.time/420+k*Math.PI/3;a.star(126+Math.cos(ang)*50,870+Math.sin(ang)*40,7.5,'#fde047');}
    }
    if(!this.drawSpriteFit('item_bag',126,872,92))a.coin(126,872,1.4);
    a.label('★ 3종 올클리어 보물상자',188,828,19,'#fde047','#141026','left');
    a.counter(`오늘의 미션 3개를 모두 달성하면 보너스 +${DAILY_CHEST_COINS} 코인!`,188,866,230,13.5,'#e2e8f0','left');
    a.text(`달성 현황: ${daily.doneCount} / 3 완료`,188,912,15,'#7dd3fc','left',900);

    const chBtnCol=daily.chestClaimed?'#047857':daily.chestClaimable?'#fbbf24':'#334155';
    a.rect(432,826,202,92,chBtnCol,20,'#141026',3.2);
    if(daily.chestClaimed){
      a.label('✓ 상자 열기 완료',533,872,17.5,'#ffffff','#141026');
    }else if(daily.chestClaimable){
      a.counter(`★ +${DAILY_CHEST_COINS} 코인!`,533,858,180,20,'#141026');
      a.text('보물상자 열기!',533,888,14.5,'#78350f','center',900);
    }else{
      a.text(`+${DAILY_CHEST_COINS} 코인 상자`,533,858,15.5,'#cbd5e1','center',900);
      a.text(`${3-daily.doneCount}개 더 달성 시 개방`,533,886,13,'#cbd5e1','center',800);
    }

    if(this.dailyNoticeMs>0&&this.dailyNotice){
      a.label(this.dailyNotice,360,972,18,'#047857','#fffdf9');
    }
    a.rect(160,992,400,68,'#0369a1',22,'#141026',3.4);
    a.label('오락실로 돌아가기',360,1026,21,'#ffffff','#141026');
    if(this.modalCursorActive){const r=this.modalRect(this.focusedModalAction());if(r)this.drawFocusRing(...r);}
    c.restore();
  }

  describeActiveRun(run){
    const s=run?.state??{};
    if(run.mode==='starcode')return `우주의 코딩 공방 · 퍼즐 ${s.stageCode??'1-1'} 설계 중`;
    if(run.mode==='prism')return `프리즘 레이저 미로 · ${s.stageCode??'1-1'} (거울 ${Array.isArray(s.placed)?s.placed.length:0}개 배치 중)`;
    if(run.mode==='orbit')return `중력 궤도 슬링샷 · ${s.stageCode??'1-1'} (${s.shots??0}회 발사 실험 중)`;
    if(run.mode==='starrun')return `우주의 별빛 런 · 별자리 ${s.constellations??0}개 · ${s.score??0}점`;
    if(run.mode==='stairs')return `블록 계단 점프 · ${s.count??1}층 등반 중`;
    if(run.mode==='battle')return `다리 배틀 런 · ${(s.roundIndex??0)+1}라운드 (분대 ${s.squadSize??5}명)`;
    if(run.mode==='runner')return `슈퍼 블록 런 · 부스터 ${s.slot??0}/3단 추격 중`;
    if(run.mode==='plaza')return `우주 광장 도킹 · 부품 ${(s.collectedA??0)+(s.collectedB??0)}/${(s.totalA??2)+(s.totalB??1)}개 수거`;
    if(run.mode==='merge')return `행성 팡팡 머지 · ${s.score??0}점 진행 중`;
    if(run.mode==='breaker')return `멀티볼 벽돌깨기 · W${s.wave??1} · ${s.score??0}점`;
    if(run.mode==='shooter')return `은하 제트 슈팅 · W${s.wave??1} · ${s.score??0}점`;
    if(run.mode==='survivor')return `스타 서바이벌 · Lv.${s.level??1} · ${s.score??0}점`;
    return '이어하기';
  }

  profileView(){
    this.background();const a=this.art;
    a.home(true);a.label('내 캐릭터',360,66,34,'#ffffff','#141026');
    if (!this.drawSpriteFit('hero', 360, 390, 260)) {
      a.toy(350,530,2,{time:this.time,palette:this.profile.palette});
    }
    a.rect(70,637,580,102,'#fffdf9',26,'#141026',3.5);a.coin(120,687,1.2);a.text(this.profile.coins,365,689,49,'#141026');
  }
}
