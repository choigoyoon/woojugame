import { Art } from './art.js';
import { PLAY_MODES } from './arcade.js';
import { readFunRecords, markGuideSeen } from './fun-games.js';

export const GUIDE_SPECS = Object.freeze({
  starcode: { y: 1223, h: 52, compact: true, kind: 'split-tap', badge: '코딩 공방', hint: '그림 블록으로 퍼즐을 풀고 · 5종 게임을 직접 재설계해 출동!' },
  prism: { y: 1142, kind: 'split-tap', badge: '2층 신작 · 광학 미로', hint: '빈 칸 탭 = 거울·분광기 배치 · 한 번 더 탭 = 45° 각도 회전!' },
  orbit: { y: 1134, kind: 'drag-2d', badge: '2층 신작 · 중력 슬링샷', hint: '우주 공간 드래그로 발사 각도·추력 조준 · [▶ 발사!]로 스윙바이!' },
  starrun: { y: 882, kind: 'cookie-run', badge: '스페셜 · 쿠키런 조작', hint: '왼쪽 [슬라이드]로 숙이기 · 오른쪽 [2단 점프]로 별조각 수집!' },
  merge: { y: 520, kind: 'aim-drop', badge: '1구역 · 조준 드롭', hint: '좌우로 드래그해 조준 · 손을 떼면 행성 드롭!' },
  breaker: { y: 926, kind: 'drag-x', badge: '2구역 · 반사 패들', hint: '좌우로 드래그해 패들로 스타볼 튕기기!' },
  shooter: { y: 786, kind: 'drag-2d', badge: '3구역 · 자유 비행', hint: '전투기를 드래그해 탄막 회피 · 신호 링 돌파!' },
  survivor: { y: 944, kind: 'orbit', badge: '4구역 · 360° 기동', hint: '360° 드래그 이동 · 직전 문양 카드로 슈퍼 진화!' },
  battle: { y: 636, kind: 'drag-x', badge: '5구역 · 선로 지휘', hint: '좌우 드래그로 유리한 게이트 통과 · 공격 회피!' },
  stairs: { y: 872, kind: 'split-tap', badge: '6구역 · 무한 계단 질주', hint: '꺾이면 [방향전환 오르기] · 직진은 [그대로 오르기]! 멈추면 붕괴!' },
  runner: { y: 924, kind: 'drag-x', badge: '7구역 · 3선로 레일 체인지', hint: '[◀ 좌선로 · 우선로 ▶]로 게이트 통과 · [점프]로 메카 격파!' },
  plaza: { y: 958, kind: 'drag-2d', badge: '8구역 · 부품 탐색', hint: '드래그로 다가가 부품 확인 · 모두 모아 도크로!' },
});

export class TouchGuide {
  constructor(ctx, profile) {
    this.art = new Art(ctx);
    this.profile = profile;
    this.seen = new Set();
    this.active = null;
    this.pendingPlaza = false;
    this.pendingBattle = false;
    this.reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
  }

  hasSeen(mode) {
    return this.seen.has(mode) || Boolean(readFunRecords(this.profile).guides?.[mode]);
  }

  retire(mode) {
    markGuideSeen(this.profile, mode);
    this.seen.add(mode);
    if (this.active?.mode === mode) this.active = null;
  }

  isSolved(arcade = null) {
    const m = arcade?.mode;
    if (m === 'prism') return Boolean(arcade.studios?.prismMaze?.wonLatch);
    if (m === 'orbit') return Boolean(arcade.studios?.orbitSling?.wonLatch);
    if (m === 'starcode') {
      const sc = arcade.studios?.starCode;
      return Boolean(sc && sc.tab === 'puzzle' && sc.world?.status === 'won');
    }
    return false;
  }

  isStudioAuthoring(arcade = null) {
    const m = arcade?.mode;
    if (m === 'prism') return Boolean(arcade.studios?.prismMaze?.labMode && arcade.studios?.prismMaze?.labEditing);
    if (m === 'orbit') return Boolean(arcade.studios?.orbitSling?.labMode && arcade.studios?.orbitSling?.labEditing);
    if (m === 'starcode') {
      const sc = arcade.studios?.starCode;
      return Boolean(sc && sc.tab === 'puzzle' && sc.customMode && sc.authorEditing);
    }
    return false;
  }

  isOverlayActive(arcade = null) {
    return (
      this.isStudioAuthoring(arcade) ||
      (arcade?.mode === 'stairs' && arcade.stairs.state.mode === 'puzzle') ||
      (arcade?.mode === 'battle' && arcade.battle.state.phase !== 'combat') ||
      (arcade?.mode === 'plaza' && arcade.plaza.state.phase !== 'active') ||
      (arcade?.mode === 'survivor' && Boolean(arcade.survivor.state.choices)) ||
      (['starrun', 'merge', 'breaker', 'shooter', 'survivor'].includes(arcade?.mode) && Boolean(arcade[arcade.mode]?.state?.over))
    );
  }

  isBlocking(arcade = null) {
    const act = this.active;
    if (!act || (arcade && act.mode !== arcade.mode)) return false;
    if (this.isSolved(arcade)) {
      this.retire(act.mode);
      return false;
    }
    return !this.isOverlayActive(arcade);
  }

  start(mode) {
    if (!GUIDE_SPECS[mode]) return false;
    this.active = { mode, remainMs: 3000, durationMs: 3000, elapsedMs: 0, actions: 0, closing: false };
    return true;
  }

  onEnter(mode, arcade = null) {
    this.active = null;
    this.pendingPlaza = false;
    this.pendingBattle = false;
    if (!PLAY_MODES.includes(mode) || this.hasSeen(mode)) return false;
    if (this.isSolved(arcade)) {
      this.retire(mode);
      return false;
    }
    if (mode === 'plaza' && arcade?.plaza?.state?.phase !== 'active') {
      this.pendingPlaza = true;
      return false;
    }
    if (mode === 'battle' && arcade?.battle?.state && arcade.battle.state.phase !== 'combat') {
      this.pendingBattle = true;
      return false;
    }
    return this.start(mode);
  }

  onAction(mode, arcade = null) {
    const act = this.active;
    if (!act || act.mode !== mode) return;
    if (this.isSolved(arcade)) {
      this.retire(mode);
      return;
    }
    if (this.isOverlayActive(arcade)) return;
    act.actions += 1;
    if (!act.closing && ((act.elapsedMs >= 600 && act.actions >= 2) || act.actions >= 3)) {
      act.closing = true;
      act.remainMs = Math.min(act.remainMs, 260);
      markGuideSeen(this.profile, mode);
      this.seen.add(mode);
    }
  }

  update(ms, arcade = null) {
    if (this.pendingPlaza && arcade?.mode === 'plaza' && arcade.plaza.state.phase === 'active') {
      this.pendingPlaza = false;
      if (!this.hasSeen('plaza')) this.start('plaza');
    }
    if (this.pendingBattle && arcade?.mode === 'battle' && arcade.battle.state.phase === 'combat') {
      this.pendingBattle = false;
      if (!this.hasSeen('battle')) this.start('battle');
    }
    const act = this.active;
    if (!act || !Number.isFinite(ms) || ms <= 0 || arcade?.paused) return;
    if (arcade && act.mode !== arcade.mode) {
      this.active = null;
      return;
    }
    if (this.isSolved(arcade)) {
      this.retire(act.mode);
      return;
    }
    if (this.isOverlayActive(arcade)) return;
    act.elapsedMs += ms;
    act.remainMs -= ms;
    if (act.remainMs <= 0) {
      this.retire(act.mode);
    }
  }

  drawGesture(kind, cx, cy, t) {
    const a = this.art;
    const phase = this.reduced ? 0 : t / 240;
    a.rect(cx - 46, cy - 38, 92, 76, '#1e293b', 18, '#38bdf8', 2.4);
    if (kind === 'drag-x' || kind === 'aim-drop') {
      const dx = Math.sin(phase) * 22;
      a.line([[cx - 28, cy - (kind === 'aim-drop' ? 8 : 0)], [cx + 28, cy - (kind === 'aim-drop' ? 8 : 0)]], '#7dd3fc', 3.5);
      a.poly([[cx - 35, cy - (kind === 'aim-drop' ? 8 : 0)], [cx - 25, cy - 6 - (kind === 'aim-drop' ? 8 : 0)], [cx - 25, cy + 6 - (kind === 'aim-drop' ? 8 : 0)]], '#7dd3fc');
      a.poly([[cx + 35, cy - (kind === 'aim-drop' ? 8 : 0)], [cx + 25, cy - 6 - (kind === 'aim-drop' ? 8 : 0)], [cx + 25, cy + 6 - (kind === 'aim-drop' ? 8 : 0)]], '#7dd3fc');
      a.ellipse(cx + dx, cy - (kind === 'aim-drop' ? 8 : 0), 12, 12, '#fde047', '#141026', 2.8);
      if (kind === 'aim-drop') {
        a.poly([[cx, cy + 28], [cx - 8, cy + 15], [cx + 8, cy + 15]], '#2dd4bf');
      }
    } else if (kind === 'orbit' || kind === 'drag-2d') {
      a.ellipse(cx, cy, 24, 24, '#0f172a', '#7dd3fc', 2.2);
      const ox = Math.cos(phase) * 15;
      const oy = Math.sin(phase * (kind === 'drag-2d' ? 2 : 1)) * 15;
      a.ellipse(cx + ox, cy + oy, 10, 10, '#fde047', '#141026', 2.6);
    } else if (kind === 'split-tap') {
      const rightTurn = Math.sin(phase) >= 0;
      a.rect(cx - 36, cy - 16, 32, 32, rightTurn ? '#334155' : '#a855f7', 9, '#141026', 2.2);
      a.rect(cx + 4, cy - 16, 32, 32, rightTurn ? '#fb923c' : '#334155', 9, '#141026', 2.2);
      a.poly([[cx - 26, cy], [cx - 16, cy - 6], [cx - 16, cy + 6]], '#ffffff');
      a.poly([[cx + 20, cy - 8], [cx + 13, cy + 5], [cx + 27, cy + 5]], '#ffffff');
    } else if (kind === 'hold-jump') {
      const lift = (Math.sin(phase) + 1) * 0.5;
      a.rect(cx - 24, cy + 14, 48, 10, '#fb923c', 5, '#141026', 2);
      a.ellipse(cx, cy + 4 - lift * 22, 11, 11, '#fde047', '#141026', 2.6);
      a.poly([[cx, cy - 28], [cx - 7, cy - 17], [cx + 7, cy - 17]], '#2dd4bf');
    } else if (kind === 'cookie-run') {
      const jumpTurn = Math.sin(phase) >= 0;
      a.rect(cx - 36, cy - 16, 32, 32, jumpTurn ? '#334155' : '#8b5cf6', 9, '#141026', 2.2);
      a.rect(cx + 4, cy - 16, 32, 32, jumpTurn ? '#f59e0b' : '#334155', 9, '#141026', 2.2);
      a.poly([[cx - 20, cy + 8], [cx - 27, cy - 5], [cx - 13, cy - 5]], '#fde047');
      a.poly([[cx + 20, cy - 8], [cx + 13, cy + 5], [cx + 27, cy + 5]], '#ffffff');
    }
  }

  render(arcade) {
    const act = this.active;
    if (!act || (arcade && act.mode !== arcade.mode)) return;
    if (this.isSolved(arcade)) {
      this.retire(act.mode);
      return;
    }
    const spec = GUIDE_SPECS[act.mode];
    if (!spec) return;
    if (this.isOverlayActive(arcade)) return;

    const a = this.art, c = a.c;
    const enter = Math.min(1, act.elapsedMs / 180);
    const exit = Math.min(1, act.remainMs / 260);
    const k = Math.max(0, Math.min(enter, exit));
    if (spec.compact) {
      const x = 34, y = spec.y + (1 - k) * 2, w = 652, h = spec.h ?? 52;
      c.save();
      c.globalAlpha = k * 0.96;
      a.rect(x, y, w, h, '#0f172af0', 18, '#fde047', 2.8);
      a.rect(x + 12, y + 9, 134, 24, '#0369a1', 12, '#141026', 2);
      a.label(`★ ${spec.badge}`, x + 79, y + 21, 12, '#ffffff', '#141026');
      const secLeft = Math.max(0.1, act.remainMs / 1000).toFixed(1);
      a.counter(spec.hint, x + 158, y + 21, w - 236, 13.5, '#ffffff', 'left');
      a.text(`${secLeft}초`, x + w - 16, y + 21, 12.5, '#fde047', 'right', 850);
      const ratio = Math.max(0, Math.min(1, act.remainMs / act.durationMs));
      a.rect(x + 16, y + h - 10, w - 32, 5, '#1e293b', 3);
      a.rect(x + 16, y + h - 10, Math.max(8, (w - 32) * ratio), 5, '#2dd4bf', 3);
      c.restore();
      return;
    }
    const x = 84, y = spec.y + (1 - k) * 14, w = 552, h = 112;

    c.save();
    c.globalAlpha = k * 0.95;
    a.rect(x + 4, y + 6, w, h, '#14102677', 26);
    a.rect(x, y, w, h, '#0f172aee', 26, '#fde047', 3.4);

    this.drawGesture(spec.kind, x + 64, y + 54, act.elapsedMs);

    a.rect(x + 124, y + 16, 174, 26, '#0369a1', 13, '#141026', 2.2);
    a.label(`★ ${spec.badge}`, x + 211, y + 29, 13, '#ffffff', '#141026');
    const secLeft = Math.max(0.1, act.remainMs / 1000).toFixed(1);
    a.text(`3초 가이드 · ${secLeft}초`, x + w - 24, y + 29, 13, '#fde047', 'right', 850);

    a.counter(spec.hint, x + 126, y + 66, w - 148, 17.5, '#ffffff', 'left');

    // Shrinking 3.0s non-blocking timer bar along bottom of card
    const ratio = Math.max(0, Math.min(1, act.remainMs / act.durationMs));
    a.rect(x + 124, y + 90, w - 148, 8, '#1e293b', 4);
    a.rect(x + 124, y + 90, Math.max(8, (w - 148) * ratio), 8, '#2dd4bf', 4);
    c.restore();
  }

  snapshot() {
    if (!this.active) return null;
    return { mode: this.active.mode, remainMs: Math.round(this.active.remainMs), actions: this.active.actions };
  }
}
