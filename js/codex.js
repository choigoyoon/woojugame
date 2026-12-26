import { Art, accessibleBadgeFill } from './art.js';
import { AGE_PRESETS, ageRules } from './config.js';
import { CHILD_SLOTS, getAcademyStatus, getFamilySummary, switchChildSlot, buildPlacementQuestions, completePlacementTest, recordCourseStep, claimDailyCourseReward } from './academy.js';
import { CURRICULUM_BANK, SUBJECT_META, getCurriculumSummary, selectAdaptiveQuestion, shuffleQuestion, recordCurriculumResult } from './curriculum.js';
import { recordDailyEvent } from './progression.js';
import { getPassStatus } from './game-mods.js';
import { drawBg, drawSpriteFit, ensureSprites } from './sprites.js';

const PAGE_SIZE = 4;

function wrapLines(text, maxChars = 26) {
  const safe = text.replace(/\[\s*\?\s*\]/g, '[\u00A0?\u00A0]');
  const words = safe.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= 3) return lines;
  return [lines[0], lines[1], lines.slice(2).join(' ')];
}

export class CodexDirector {
  constructor(ctx, profile, audio = null, random = Math.random, arcade = null) {
    this.art = new Art(ctx);
    this.profile = profile;
    this.audio = audio;
    this.random = random;
    this.arcade = arcade;
    this.tab = 'academy'; // 'academy' | 'review' | 'korean' | 'math' | 'science'
    this.page = 0;
    this.quiz = null;
    this.placement = null;
    this.deckState = { key: '', queue: [] };
    this.cursorActive = false;
    this.focusRow = 3;
    this.focusCol = 0;
    this.notice = '';
    this.noticeMs = 0;
    this.passUpsellSlot = null;
    this.passUpsellMs = 0;
    this.time = 0;
    ensureSprites();
  }

  isPassUpsellActive() {
    return getPassStatus(this.profile).restricted && this.tab === 'academy' && this.passUpsellMs > 0 && (this.passUpsellSlot === 1 || this.passUpsellSlot === 2);
  }

  primaryCtaSpec(ac = getAcademyStatus(this.profile), summary = getCurriculumSummary(this.profile)) {
    if (this.tab === 'academy') {
      if (this.isPassUpsellActive()) {
        const sName = CHILD_SLOTS[this.passUpsellSlot]?.name ?? '동생 대원';
        return { label: `🔒 패스 해금 · ${sName} 프로필 즉시 개방!`, bg: '#047857', fg: '#ffffff', rim: '#fde047', kind: 'open-parents' };
      }
      const c = ac.course;
      if (c.nextPhase === 'warmup') {
        return { label: `★ 1단계 개념 워밍업 시작 (${c.step1Warmup}/3 완료)`, bg: '#0369a1', fg: '#ffffff', rim: '#fde047', kind: 'course' };
      }
      if (c.nextPhase === 'play') {
        return { label: `★ 2단계 추천 구역 [${c.recommendedMode.name}] 출동!`, bg: '#6d28d9', fg: '#ffffff', rim: '#fde047', kind: 'course' };
      }
      if (c.nextPhase === 'wrap') {
        return { label: `★ 3단계 마무리 점검 시작 (${c.step3Wrap}/2 완료)`, bg: '#047857', fg: '#ffffff', rim: '#fde047', kind: 'course' };
      }
      if (c.nextPhase === 'claim') {
        return { label: '★ 정규 코스 완주 보상! +120 코인 & 도장 받기', bg: '#fbbf24', fg: '#141026', rim: '#141026', kind: 'course' };
      }
      return { label: '✓ 오늘 코스 완주! 보너스 개념 퀴즈 (+10 코인)', bg: '#0369a1', fg: '#ffffff', rim: '#fde047', kind: 'course' };
    }
    const hasWrong = summary.wrongCount > 0;
    return hasWrong
      ? { label: `★ 오답 복습 퀴즈 풀기! (남은 ${summary.wrongCount}개 · +15 코인)`, bg: '#fbbf24', fg: '#141026', rim: '#141026', kind: 'practice' }
      : { label: '★ 새로운 3과목 개념 퀴즈 도전! (+10 코인)', bg: '#0369a1', fg: '#ffffff', rim: '#fde047', kind: 'practice' };
  }

  get isQuizOpen() {
    return Boolean(this.quiz);
  }

  rowsForCurrentTab() {
    const tabRow = ['codex-tab-academy', 'codex-tab-review', 'codex-tab-korean', 'codex-tab-math', 'codex-tab-science'];
    if (this.tab === 'academy') {
      return [tabRow, ['slot-0', 'slot-1', 'slot-2'], ['academy-placement'], ['codex-practice']];
    }
    const list = this.currentList();
    const totalPages = this.pageCount(list);
    const pg = Math.min(this.page, Math.max(0, totalPages - 1));
    const sliceCount = Math.min(PAGE_SIZE, Math.max(0, list.length - pg * PAGE_SIZE));
    const cardRows = Array.from({ length: sliceCount }, (_, i) => [`codex-card-${i}`]);
    return [tabRow, ...cardRows, ['codex-prev', 'codex-next'], ['codex-practice']];
  }

  focusedControlAction() {
    const rows = this.rowsForCurrentTab();
    const rIdx = Math.max(0, Math.min(rows.length - 1, this.focusRow));
    if (rIdx === 0) return `codex-tab-${this.tab}`;
    const row = rows[rIdx];
    return row[Math.max(0, Math.min(row.length - 1, this.focusCol))] ?? row[0];
  }

  focusRect(act) {
    const tabIds = ['academy', 'review', 'korean', 'math', 'science'];
    if (act?.startsWith('codex-tab-')) {
      const idx = Math.max(0, tabIds.indexOf(act.slice(10)));
      return [30 + idx * 134, 234, 126, 56, 16];
    }
    if (act?.startsWith('slot-')) {
      const idx = Math.max(0, Math.min(2, Number(act.slice(5))));
      return [52 + idx * 212, 348, 192, 82, 18];
    }
    if (act === 'academy-placement') return [424, 486, 240, 96, 20];
    if (act?.startsWith('codex-card-')) {
      const idx = Math.max(0, Math.min(3, Number(act.slice(11))));
      return [36, 310 + idx * 180, 648, 166, 22];
    }
    if (act === 'codex-prev') return [48, 1040, 164, 62, 18];
    if (act === 'codex-next') return [508, 1040, 164, 62, 18];
    if (act === 'codex-practice') return [76, 1122, 568, 92, 26];
    return null;
  }

  open(preferredTab = null) {
    this.quiz = null;
    this.placement = null;
    this.cursorActive = false;
    this.passUpsellSlot = null;
    this.passUpsellMs = 0;
    const summary = getCurriculumSummary(this.profile);
    if (preferredTab && ['academy', 'review', 'korean', 'math', 'science'].includes(preferredTab)) {
      this.tab = preferredTab;
    } else {
      this.tab = summary.wrongCount > 0 ? 'review' : 'academy';
    }
    this.page = 0;
    this.focusRow = this.rowsForCurrentTab().length - 1;
    this.focusCol = 0;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.time += ms;
    if (this.noticeMs > 0) this.noticeMs = Math.max(0, this.noticeMs - ms);
    if (this.passUpsellMs > 0) this.passUpsellMs = Math.max(0, this.passUpsellMs - ms);
    if (this.quiz) {
      if (this.quiz.phase === 'win') {
        this.quiz.winMs -= ms;
        if (this.quiz.winMs <= 0) {
          const prevKind = this.quiz.courseKind;
          const keepKey = Boolean(this.quiz.cursorActive);
          this.quiz = null;
          if (prevKind === 'warmup' && getAcademyStatus(this.profile).course.step1Warmup < 3) {
            this.startPractice('warmup', keepKey);
          } else if (prevKind === 'wrap' && getAcademyStatus(this.profile).course.step3Wrap < 2) {
            this.startPractice('wrap', keepKey);
          }
        }
      } else {
        this.quiz.openMs = (this.quiz.openMs ?? 0) + ms;
      }
    }
  }

  currentList(summary = getCurriculumSummary(this.profile)) {
    if (this.tab === 'review') return summary.wrongItems;
    const band = ageRules(this.profile).id;
    const pool = CURRICULUM_BANK[band] ?? CURRICULUM_BANK['9-10'];
    return pool.filter(q => q.subject === this.tab);
  }

  pageCount(list) {
    return Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  }

  validQuizChoices() {
    const c = this.quiz;
    if (!c) return ['burst-0'];
    const valid = [0, 1, 2].filter(i => !(c.triedWrong ?? []).includes(i) && i !== c.wrongIndex);
    return (valid.length > 0 ? valid : [c.correctIndex ?? 0]).map(i => `burst-${i}`);
  }

  quizFocusOrder() {
    return [...this.validQuizChoices(), 'codex-quiz-close', 'burst-tts'];
  }

  syncQuizFocus(fromWrongIdx = -1) {
    const c = this.quiz;
    if (!c) return 'burst-0';
    const choices = this.validQuizChoices();
    const all = [...choices, 'codex-quiz-close', 'burst-tts'];
    if (fromWrongIdx >= 0) {
      for (let step = 1; step <= 3; step++) {
        const cand = `burst-${(fromWrongIdx + step) % 3}`;
        if (choices.includes(cand)) {
          c.focusTarget = cand;
          return c.focusTarget;
        }
      }
    }
    if (!all.includes(c.focusTarget)) {
      c.focusTarget = choices[0] ?? 'burst-0';
    }
    return c.focusTarget;
  }

  quizFocusRect(target) {
    if (target === 'burst-tts') return [582, 278, 56, 52, 16];
    if (target === 'codex-quiz-close') return [220, 908, 280, 48, 16];
    if (/^burst-[0-2]$/.test(target ?? '')) {
      const i = Number(target.slice(6));
      return [76, 532 + i * 102, 568, 88, 22];
    }
    return null;
  }

  startPlacement(byKey = false) {
    const items = buildPlacementQuestions(this.random);
    this.placement = { items, index: 0, correct: 0 };
    const first = items[0];
    this.quiz = {
      ...first,
      mode: 'placement',
      stepIndex: 0,
      stepTotal: items.length,
      prevNote: '',
      phase: 'ask',
      wrongIndex: -1,
      triedWrong: [],
      openMs: 0,
      cursorActive: Boolean(byKey || this.cursorActive),
      focusTarget: 'burst-0',
      cursorMoved: false,
      winMs: 0,
    };
    this.audio?.speak(first.q.replace(/\[\s*\?\s*\]/g, '빈칸'), 'friend');
    return { type: 'select' };
  }

  startPractice(courseKind = null, byKey = false) {
    const summary = getCurriculumSummary(this.profile);
    let q;
    if (!courseKind && summary.wrongItems.length > 0) {
      const target = summary.wrongItems[0];
      q = shuffleQuestion(target, this.random, { isReview: true, misses: target.misses });
    } else if (courseKind && summary.wrongItems.length > 0) {
      const target = summary.wrongItems[0];
      q = shuffleQuestion(target, this.random, { isReview: true, misses: target.misses });
    } else {
      q = selectAdaptiveQuestion(this.profile, this.deckState, this.random);
    }
    this.quiz = {
      ...q,
      mode: 'practice',
      courseKind,
      phase: 'ask',
      wrongIndex: -1,
      triedWrong: [],
      openMs: 0,
      cursorActive: Boolean(byKey || this.cursorActive),
      focusTarget: 'burst-0',
      cursorMoved: false,
      winMs: 0,
    };
    this.audio?.speak(q.q.replace(/\[\s*\?\s*\]/g, '빈칸'), 'friend');
    return { type: 'select' };
  }

  speakQuiz() {
    if (!this.quiz) return false;
    const qTxt = this.quiz.q.replace(/\[\s*\?\s*\]/g, '빈칸');
    const text = this.quiz.phase === 'hint' && this.quiz.tip ? `${qTxt}. 생각 단서. ${this.quiz.tip}` : qTxt;
    return Boolean(this.audio?.speak(text, 'friend'));
  }

  speakFocusedQuizTarget() {
    const c = this.quiz;
    if (!c) return false;
    if (c.focusTarget === 'burst-tts') return this.speakQuiz();
    if (c.focusTarget === 'codex-quiz-close') {
      return Boolean(this.audio?.speak(c.mode === 'placement' ? '진단 중단하고 돌아가기' : '도감 목록으로 돌아가기', 'friend'));
    }
    if (/^burst-[0-2]$/.test(c.focusTarget ?? '')) {
      const idx = Number(c.focusTarget.slice(6));
      const opt = c.options?.[idx];
      if (opt) return Boolean(this.audio?.speak(`${idx + 1}번, ${opt}`, 'friend'));
    }
    return false;
  }

  chooseQuiz(index) {
    const c = this.quiz;
    if (!c || c.phase === 'win' || ![0, 1, 2].includes(index)) return null;

    // 6-Question Multi-Band Diagnostic Flow
    if (c.mode === 'placement' && this.placement) {
      const isRight = index === c.correctIndex;
      if (isRight) {
        this.placement.correct += 1;
        recordCurriculumResult(this.profile, c.id, true);
        recordDailyEvent(this.profile, 'burst', 1);
      } else {
        recordCurriculumResult(this.profile, c.id, false);
      }
      if (this.placement.index + 1 < this.placement.items.length) {
        this.placement.index += 1;
        const nextQ = this.placement.items[this.placement.index];
        this.quiz = {
          ...nextQ,
          mode: 'placement',
          stepIndex: this.placement.index,
          stepTotal: this.placement.items.length,
          prevNote: isRight ? '✓ 직전 문항 정답! 다음 단계 문항이에요!' : '직전 문항은 오답 노트에 담았어요! 다음 문항 도전!',
          phase: 'ask',
          wrongIndex: -1,
          triedWrong: [],
          openMs: 0,
          cursorActive: Boolean(c.cursorActive),
          focusTarget: 'burst-0',
          cursorMoved: false,
          winMs: 0,
        };
        this.audio?.speak(nextQ.q.replace(/\[\s*\?\s*\]/g, '빈칸'), 'friend');
        return { type: isRight ? 'power-up' : 'select', x: 360, y: 540 };
      }
      const res = completePlacementTest(this.profile, this.arcade, this.placement.correct);
      this.placement = null;
      this.quiz = null;
      this.deckState = { key: '', queue: [] };
      if (res) {
        this.notice = `★ 진단 완료! [${res.preset.label} · ${res.preset.badge}] 맞춤 배정 (+${res.rewardCoins} 코인)`;
        this.noticeMs = 4500;
        return {
          type: 'mission-win',
          coins: res.rewardCoins,
          ageChanged: true,
          callout: [`★ ${res.preset.badge} 배정! +${res.rewardCoins}코인`, '#fde047'],
          x: 360,
          y: 520,
        };
      }
      return { type: 'select' };
    }

    // Standard / Guided Course Quiz Flow
    if (index === c.correctIndex) {
      const firstTry = c.phase === 'ask';
      const outcome = recordCurriculumResult(this.profile, c.id, firstTry);
      recordDailyEvent(this.profile, 'burst', 1);
      if (c.courseKind === 'warmup') recordCourseStep(this.profile, 'warmup');
      if (c.courseKind === 'wrap') recordCourseStep(this.profile, 'wrap');
      c.phase = 'win';
      c.winMs = 560;
      const coins = firstTry ? (c.isReview || outcome.overcameReview ? 15 : 10) : 4;
      this.profile?.credit(coins);
      const acAfter = c.courseKind ? getAcademyStatus(this.profile).course : null;
      if (c.courseKind === 'warmup' && acAfter?.step1Warmup >= 3) {
        this.notice = `✓ 1단계 워밍업 완료! 이제 [${acAfter.recommendedMode.name}] 출동 차례예요!`;
        this.noticeMs = 3600;
      } else if (c.courseKind === 'wrap' && acAfter?.step3Wrap >= 2) {
        this.notice = '★ 3단계 마무리 점검 완료! 하단 버튼으로 +120 코인과 출석 도장을 받으세요!';
        this.noticeMs = 4200;
      }
      const msg = c.isReview && firstTry ? `★ 약점 완벽 극복! +${coins} 코인!` : `★ 도감 마스터! +${coins} 코인!`;
      return { type: 'power-up', coins, callout: [msg, '#fde047'], x: 360, y: 540 };
    }
    if (!Array.isArray(c.triedWrong)) c.triedWrong = [];
    if (!c.triedWrong.includes(index)) c.triedWrong.push(index);
    if (c.phase === 'ask') {
      recordCurriculumResult(this.profile, c.id, false);
      c.phase = 'hint';
      c.wrongIndex = index;
      this.syncQuizFocus(index);
      this.audio?.speak(c.tip, 'friend');
      return { type: 'puzzle-miss' };
    }
    c.wrongIndex = index;
    this.syncQuizFocus(index);
    return { type: 'puzzle-miss' };
  }

  handleAcademyPrimary(byKey = false) {
    const ac = getAcademyStatus(this.profile);
    const phase = ac.course.nextPhase;
    if (phase === 'warmup') return this.startPractice('warmup', byKey);
    if (phase === 'play') return { type: 'launch-mode', mode: ac.course.recommendedMode.id };
    if (phase === 'wrap') return this.startPractice('wrap', byKey);
    if (phase === 'claim') {
      const won = claimDailyCourseReward(this.profile);
      if (won > 0) {
        this.notice = `★ 오늘의 정규 코스 완주 도장 쾅! +${won} 코인 획득!`;
        this.noticeMs = 4200;
        return { type: 'mission-win', coins: won, callout: [`★ 정규 코스 완주! +${won} 코인`, '#fde047'], x: 360, y: 1000 };
      }
      return { type: 'locked' };
    }
    return this.startPractice(null, byKey);
  }

  act(rawAction, inputId = '') {
    let action = rawAction;
    const byKey = typeof inputId === 'string' && inputId.startsWith('key:');
    if (this.quiz) {
      const c = this.quiz;
      if (!byKey) {
        if (action === 'burst-tts') {
          this.speakQuiz();
          return null;
        }
        if (action === 'codex-quiz-close') {
          this.quiz = null;
          this.placement = null;
          return { type: 'select' };
        }
        if (/^digit-[1-3]$/.test(action ?? '')) return this.chooseQuiz(Number(action.slice(6)) - 1);
        if (action?.startsWith('burst-')) return this.chooseQuiz(Number(action.slice(6)));
        return null;
      }
      if (c.phase === 'win') return null;
      this.syncQuizFocus();
      const isActKey = inputId === 'key:Space' || inputId === 'key:Enter';
      if (/^digit-[1-3]$/.test(action ?? '')) {
        const idx = Number(action.slice(6)) - 1;
        c.cursorActive = true;
        const cand = `burst-${idx}`;
        if (this.validQuizChoices().includes(cand)) c.focusTarget = cand;
        return this.chooseQuiz(idx);
      }
      if (action === 'burst-tts' || action === 'digit-0' || action === 'turn') {
        c.cursorActive = true;
        this.speakQuiz();
        return { type: 'select' };
      }
      if (action === 'codex-quiz-close') {
        this.quiz = null;
        this.placement = null;
        return { type: 'select' };
      }
      if (isActKey) {
        c.cursorActive = true;
        if (!c.cursorMoved && (c.openMs ?? 0) < 220) return { type: 'select' };
        if (c.focusTarget === 'burst-tts') {
          this.speakQuiz();
          return { type: 'select' };
        }
        if (c.focusTarget === 'codex-quiz-close') {
          this.quiz = null;
          this.placement = null;
          return { type: 'select' };
        }
        if (/^burst-[0-2]$/.test(c.focusTarget)) {
          return this.chooseQuiz(Number(c.focusTarget.slice(6)));
        }
        return null;
      }
      if (['up', 'down', 'left', 'right'].includes(action ?? '')) {
        c.cursorActive = true;
        c.cursorMoved = true;
        if (action === 'left' || action === 'right') {
          const choices = this.validQuizChoices();
          const cur = Math.max(0, choices.indexOf(c.focusTarget));
          const next = action === 'right' ? (cur + 1) % choices.length : (cur + choices.length - 1) % choices.length;
          c.focusTarget = choices[next];
        } else {
          const all = this.quizFocusOrder();
          const cur = Math.max(0, all.indexOf(c.focusTarget));
          const next = action === 'down' ? (cur + 1) % all.length : (cur + all.length - 1) % all.length;
          c.focusTarget = all[next];
        }
        this.speakFocusedQuizTarget();
        return { type: 'select' };
      }
      if (action?.startsWith('burst-')) {
        return this.chooseQuiz(Number(action.slice(6)));
      }
      return null;
    }

    const tabIds = ['academy', 'review', 'korean', 'math', 'science'];
    if (/^digit-[1-5]$/.test(action ?? '')) {
      action = `codex-tab-${tabIds[Number(action.slice(6)) - 1]}`;
    } else if (action === 'up' && (inputId === 'key:Space' || inputId === 'key:Enter')) {
      action = this.cursorActive ? this.focusedControlAction() : 'codex-practice';
    } else if (['left', 'right', 'up', 'down'].includes(action ?? '')) {
      this.cursorActive = true;
      const rows = this.rowsForCurrentTab();
      this.focusRow = Math.max(0, Math.min(rows.length - 1, this.focusRow));
      if (action === 'up') {
        const prev = this.focusRow;
        this.focusRow = Math.max(0, this.focusRow - 1);
        if (this.tab === 'academy' && this.focusRow === 1 && prev !== 1) {
          this.focusCol = getAcademyStatus(this.profile).activeSlot;
        } else {
          this.focusCol = Math.min(this.focusCol, rows[this.focusRow].length - 1);
        }
        return { type: 'select' };
      }
      if (action === 'down') {
        const prev = this.focusRow;
        this.focusRow = Math.min(rows.length - 1, this.focusRow + 1);
        if (this.tab === 'academy' && this.focusRow === 1 && prev !== 1) {
          this.focusCol = getAcademyStatus(this.profile).activeSlot;
        } else {
          this.focusCol = Math.min(this.focusCol, rows[this.focusRow].length - 1);
        }
        return { type: 'select' };
      }
      if (this.focusRow === 0) {
        const curIdx = Math.max(0, tabIds.indexOf(this.tab));
        const nextIdx = action === 'left' ? (curIdx + tabIds.length - 1) % tabIds.length : (curIdx + 1) % tabIds.length;
        this.tab = tabIds[nextIdx];
        this.page = 0;
        this.focusRow = 0;
        return { type: 'select' };
      }
      if (this.tab === 'academy' && this.focusRow === 1) {
        this.focusCol = action === 'left' ? Math.max(0, this.focusCol - 1) : Math.min(2, this.focusCol + 1);
        return { type: 'select' };
      }
      if (rows[this.focusRow]?.includes('codex-next')) {
        this.focusCol = action === 'left' ? 0 : 1;
        return { type: 'select' };
      }
      if (this.tab !== 'academy') {
        action = action === 'left' ? 'codex-prev' : 'codex-next';
      } else {
        return { type: 'select' };
      }
    }

    if (action?.startsWith('codex-tab-')) {
      const nextTab = action.slice(10);
      if (tabIds.includes(nextTab)) {
        const keepHeaderFocus = this.cursorActive && this.focusRow === 0;
        this.tab = nextTab;
        this.page = 0;
        this.focusRow = keepHeaderFocus ? 0 : this.rowsForCurrentTab().length - 1;
        this.focusCol = 0;
        return { type: 'select' };
      }
    }

    if (this.tab === 'academy') {
      if (action?.startsWith('slot-')) {
        const slotId = Number(action.slice(5));
        if (slotId > 0 && getPassStatus(this.profile).restricted) {
          const sName = CHILD_SLOTS[slotId]?.name ?? '2·3호 형제';
          this.passUpsellSlot = slotId;
          this.passUpsellMs = 4500;
          this.notice = `★ ${sName} 프로필은 아래 [🔒 패스 해금 · 보호자 센터] 올인원 스타 패스에서 즉시 열려요!`;
          this.noticeMs = 4500;
          return { type: 'locked' };
        }
        if (switchChildSlot(this.profile, this.arcade, slotId)) {
          this.deckState = { key: '', queue: [] };
          const info = CHILD_SLOTS[slotId] ?? CHILD_SLOTS[0];
          this.notice = `★ ${info.name} (${info.badge}) 프로필로 전환되었어요!`;
          this.noticeMs = 2800;
          return { type: 'select', slotSwitched: true, ageChanged: true };
        }
        return null;
      }
      if (action === 'academy-placement') {
        return this.startPlacement(byKey);
      }
      if (action === 'codex-practice') {
        if (this.isPassUpsellActive()) {
          const childSlot = this.passUpsellSlot;
          this.passUpsellMs = 0;
          return { type: 'open-parents', childSlot };
        }
        return this.handleAcademyPrimary(byKey);
      }
      return null;
    }

    const list = this.currentList();
    const totalPages = this.pageCount(list);
    if (action === 'codex-prev') {
      this.page = (this.page - 1 + totalPages) % totalPages;
      return { type: 'select' };
    }
    if (action === 'codex-next') {
      this.page = (this.page + 1) % totalPages;
      return { type: 'select' };
    }
    if (action === 'codex-practice') {
      return this.startPractice(null, byKey);
    }
    if (action?.startsWith('codex-card-')) {
      const idx = this.page * PAGE_SIZE + Number(action.slice(11));
      const item = list[idx];
      if (!item) return null;
      const summary = getCurriculumSummary(this.profile);
      if (this.tab === 'review' || summary.masteredSet.has(item.id)) {
        this.audio?.speak(`${item.q.replace(/\[\s*\?\s*\]/g, '빈칸')} 정답은 ${item.choices[0]}. ${item.tip}`, 'friend');
        return { type: 'select' };
      }
      return { type: 'locked' };
    }
    return null;
  }

  snapshot() {
    const s = getCurriculumSummary(this.profile);
    const ac = getAcademyStatus(this.profile);
    return {
      tab: this.tab,
      page: this.page,
      activeSlot: ac.activeSlot,
      placementDone: ac.placementDone,
      coursePhase: ac.course.nextPhase,
      totalMastered: s.totalMastered,
      wrongCount: s.wrongCount,
      rankLevel: s.rank.level,
      rankTitle: s.rank.title,
      quiz: this.quiz ? { id: this.quiz.id, mode: this.quiz.mode, subject: this.quiz.subject, isReview: this.quiz.isReview, phase: this.quiz.phase, correctIndex: this.quiz.correctIndex, focusTarget: this.quiz.focusTarget, cursorActive: Boolean(this.quiz.cursorActive), options: [...this.quiz.options] } : null,
    };
  }

  render() {
    const a = this.art, ctx = a.c;
    const summary = getCurriculumSummary(this.profile);
    const ac = getAcademyStatus(this.profile);

    if (!drawBg(ctx, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#0f172a');
    } else {
      a.rect(0, 0, 720, 1280, '#091126b8');
    }

    // 1. Top Bar
    a.home(true);
    a.label('별빛 아카데미 · 지식 도감', 312, 60, 26.5, '#fde047', '#141026');
    a.rect(520, 28, 172, 54, '#141026e6', 27, '#fbbf24', 3);
    a.coin(554, 55, 0.78);
    a.counter(this.profile.coins, 588, 56, 92, 24, '#fde047', 'left');

    // 2. Scholar Rank & 270-Concept Mastery Progress Card (x=36, y=104, w=648, h=118)
    a.rect(36, 104, 648, 118, '#fffdf9', 26, '#fbbf24', 3.5);
    if (!drawSpriteFit(ctx, 'buddy_pico', 88, 163, 76)) a.star(88, 163, 24, '#2dd4bf');
    const bandTxt = summary.band === '11' ? '11세+' : `${summary.band}세`;
    a.rect(140, 118, 214, 28, '#1e1b4b', 14, ac.slotInfo.color, 2.2);
    a.text(`${ac.slotInfo.name} · Lv.${summary.rank.level} ${summary.rank.title}`, 247, 132, 12.5, '#fde047', 'center', 900);
    a.counter(`${bandTxt} Stage ${summary.currentStage}/5 · 약점 극복 ${summary.reviewClears}회`, 364, 132, 304, 13.5, '#0369a1', 'left');

    const ratio = Math.min(1, summary.totalMastered / summary.totalCount);
    a.rect(140, 158, 520, 28, '#e2e8f0', 14, '#94a3b8', 2);
    if (ratio > 0) a.rect(142, 160, Math.max(26, 516 * ratio), 24, '#10b981', 12);
    a.text(`전체 도감 ${summary.totalMastered} / ${summary.totalCount} 마스터 (현재 연령 ${summary.bandMastered}/${summary.bandTotal})`, 400, 172, 13, '#0f172a', 'center', 900);

    a.counter(
      `국어 ${summary.bySubject.korean.masteredBand}/30 · 수리 ${summary.bySubject.math.masteredBand}/30 · 과학 ${summary.bySubject.science.masteredBand}/30`,
      400, 203, 516, 13, '#475569'
    );

    // 3. 5 Tabs Row (x = 30 + i * 134, y = 234, w = 126, h = 56)
    const tabs = [
      ['academy', '★ 코스·진단', '#fbbf24'],
      ['review', `오답 (${summary.wrongCount})`, summary.wrongCount > 0 ? '#f59e0b' : '#64748b'],
      ['korean', `국어 (${summary.bySubject.korean.masteredBand}/30)`, '#f43f5e'],
      ['math', `수리 (${summary.bySubject.math.masteredBand}/30)`, '#8b5cf6'],
      ['science', `과학 (${summary.bySubject.science.masteredBand}/30)`, '#10b981'],
    ];
    tabs.forEach(([id, label, accent], i) => {
      const tx = 30 + i * 134, active = this.tab === id;
      a.rect(tx, 234, 126, 56, active ? '#fbbf24' : '#1e293b', 16, active ? '#141026' : accent, active ? 3.5 : 2.4);
      a.text(label, tx + 63, 262, 14.5, active ? '#141026' : '#f8fafc', 'center', 900);
    });

    if (this.tab === 'academy') {
      this.renderAcademyTab(ac);
    } else {
      this.renderCollectionTab(summary);
    }

    if (this.cursorActive && !this.quiz) {
      const rect = this.focusRect(this.focusedControlAction());
      if (rect) {
        const [rx, ry, rw, rh, rr] = rect;
        a.rect(rx - 4, ry - 4, rw + 8, rh + 8, '#fde04718', rr + 3, '#fde047', 4.4);
        a.rect(rx + 2, ry + 2, rw - 4, rh - 4, '#00000000', Math.max(8, rr - 2), '#38bdf8', 2.2);
      }
    }

    if (this.quiz) this.renderQuizModal();
  }

  renderAcademyTab(ac) {
    const a = this.art;
    const c = ac.course;
    const passRestricted = getPassStatus(this.profile).restricted;

    // Card 1: 3-Child Multi-Profile Slot Switcher (x=36, y=304, w=648, h=142)
    const fam = getFamilySummary(this.profile);
    a.rect(36, 304, 648, 142, '#fffdf9', 24, '#38bdf8', 3.2);
    a.text('★ 다자녀 3인 대원 프로필 (형제·자매별 코인·도감·코스 독립 저장)', 56, 329, 15, '#0f172a', 'left', 900);
    CHILD_SLOTS.forEach((slot, i) => {
      const sx = 52 + i * 212, sy = 348, sw = 192, sh = 82;
      const isAct = ac.activeSlot === slot.id;
      const slotLocked = passRestricted && slot.id > 0 && !isAct;
      const sInfo = fam.slots[i];
      const hasProgress = Boolean(sInfo && (sInfo.masteryStars > 0 || sInfo.mastered > 0 || sInfo.coins > 0));
      const subLabel = isAct ? '★ 현재 접속 중' : slotLocked ? '🔒 올인원 패스' : hasProgress ? `★${sInfo.masteryStars} · 도감 ${sInfo.mastered}` : `${slot.badge} 전환`;
      const subCol = isAct ? '#b45309' : slotLocked ? '#fbbf24' : hasProgress ? '#7dd3fc' : '#94a3b8';
      a.rect(sx, sy, sw, sh, isAct ? '#fef9c3' : '#1e293b', 18, isAct ? '#f59e0b' : slot.color, isAct ? 3.8 : 2.4);
      a.ellipse(sx + 28, sy + 41, 14, 14, accessibleBadgeFill(slot.color), '#141026', 2);
      a.label(String(slot.id + 1), sx + 28, sy + 41, 14, '#ffffff', '#141026');
      a.text(slot.name, sx + 112, sy + 30, 17, isAct ? '#141026' : '#ffffff', 'center', 900);
      a.counter(subLabel, sx + 112, sy + 56, 134, 13, subCol);
    });

    // Card 2: 6-Question Adaptive Placement Diagnostic (x=36, y=458, w=648, h=152)
    a.rect(36, 458, 648, 152, '#1e1b4b', 24, ac.placementDone ? '#10b981' : '#fbbf24', 3.2);
    const pPreset = AGE_PRESETS[ac.placementBand] ?? AGE_PRESETS['9-10'];
    a.rect(56, 476, 198, 26, ac.placementDone ? '#047857' : '#b45309', 13, '#141026', 2);
    a.text(ac.placementDone ? '✓ 맞춤 레벨 진단 완료' : '★ 초기 레벨 진단 평가', 155, 489, 12.5, '#ffffff', 'center', 900);

    a.counter(
      ac.placementDone
        ? `배정 등급: ${pPreset.label} (${pPreset.badge}) · 진단 ${ac.placementScore}/6점`
        : '국어·수리·과학 6문항으로 딱 맞는 난이도를 배정해요!',
      56, 526, 352, 16.5, '#fde047', 'left'
    );
    a.counter(
      ac.placementDone
        ? '언제든 재진단하여 성장한 실력을 점검할 수 있어요 (+20 코인)'
        : '첫 진단 완료 시 환영 보너스 +100 코인 즉시 지급!',
      56, 560, 352, 13.5, '#bae6fd', 'left'
    );

    // Button #academy-placement (x=424, y=486, w=240, h=96)
    a.rect(424, 486, 240, 96, ac.placementDone ? '#0369a1' : '#fbbf24', 20, '#141026', 3.4);
    if (ac.placementDone) a.label('다시 진단하기', 544, 522, 19.5, '#ffffff', '#141026');
    else a.counter('★ 레벨 진단 시작', 544, 522, 212, 19.5, '#141026');
    a.text(ac.placementDone ? '6문항 · +20 코인' : '6문항 · +100 코인', 544, 554, 14, ac.placementDone ? '#e0f2fe' : '#78350f', 'center', 900);

    // Card 3: Daily 3-Step Guided Course & Weekly 7-Day Stamp Board (x=36, y=622, w=648, h=480)
    a.rect(36, 622, 648, 480, '#fffdf9', 26, '#fbbf24', 3.5);
    a.text('★ 오늘의 3단계 정규 코스', 56, 650, 19, '#141026', 'left', 900);
    a.rect(472, 634, 192, 30, c.claimed ? '#047857' : '#fef3c7', 15, '#f59e0b', 2);
    a.text(c.claimed ? '✓ 오늘 보상 수령 완료' : '완주 보상 +120 코인', 568, 649, 13, c.claimed ? '#ffffff' : '#b45309', 'center', 900);

    const steps = [
      {
        done: c.step1Warmup >= 3,
        active: c.nextPhase === 'warmup',
        title: '1단계 · 개념 워밍업 퀴즈 3문항',
        prog: `${c.step1Warmup} / 3`,
      },
      {
        done: c.step2Played,
        active: c.nextPhase === 'play',
        title: `2단계 · 추천 구역 [${c.recommendedMode.name}] 출동`,
        prog: c.step2Played ? '1 / 1' : '0 / 1',
      },
      {
        done: c.step3Wrap >= 2,
        active: c.nextPhase === 'wrap',
        title: '3단계 · 오늘의 마무리 점검 2문항',
        prog: `${c.step3Wrap} / 2`,
      },
    ];
    steps.forEach((st, idx) => {
      const ry = 674 + idx * 70;
      const bg = st.done ? '#ecfdf5' : st.active ? '#fef9c3' : '#f1f5f9';
      const rim = st.done ? '#10b981' : st.active ? '#f59e0b' : '#cbd5e1';
      a.rect(56, ry, 608, 58, bg, 16, rim, st.active ? 3.2 : 2.2);
      a.ellipse(88, ry + 29, 18, 18, st.done ? '#047857' : st.active ? '#b45309' : '#64748b', '#141026', 2);
      a.label(st.done ? '✓' : String(idx + 1), 88, ry + 29, 16, '#ffffff', '#141026');
      a.counter(st.title, 118, ry + 29, 390, 16.5, '#0f172a', 'left');
      a.rect(526, ry + 13, 120, 32, st.done ? '#047857' : st.active ? '#b45309' : '#e2e8f0', 14);
      a.text(st.done ? '✓ 완료' : st.prog, 586, ry + 29, 14, st.done || st.active ? '#ffffff' : '#475569', 'center', 900);
    });

    // Weekly 7-Day Stamp Board (x=56, y=892, w=608, h=192)
    a.rect(56, 892, 608, 192, '#0f172a', 20, '#38bdf8', 2.5);
    a.text('★ 주간 7일 완주 도장판', 80, 920, 16.5, '#fde047', 'left', 900);
    a.rect(468, 904, 174, 28, '#1e3a8a', 14, '#38bdf8', 1.8);
    a.text(`연속 완주 ${ac.streak}일째!`, 555, 918, 13, '#7dd3fc', 'center', 900);

    ac.weekStamps.forEach((day, idx) => {
      const cx = 104 + idx * 85, cy = 994;
      const fill = day.stamped ? '#fef08a' : day.isToday ? '#1e3a8a' : '#1e293b';
      const rim = day.stamped ? '#f59e0b' : day.isToday ? '#38bdf8' : '#475569';
      a.ellipse(cx, cy, 30, 30, fill, rim, day.stamped || day.isToday ? 3.2 : 2);
      if (day.stamped) {
        a.star(cx, cy, 15, '#f59e0b', '#141026', 2);
      } else {
        a.text(day.isToday ? '오늘' : '·', cx, cy, day.isToday ? 13 : 22, day.isToday ? '#bae6fd' : '#64748b', 'center', 900);
      }
      a.text(`${day.dayLabel}요일`, cx, cy + 48, 12.5, day.isToday ? '#fde047' : '#cbd5e1', 'center', 800);
    });

    if (this.noticeMs > 0 && this.notice) {
      a.rect(56, 1090, 608, 28, '#065f46', 14, '#fde047', 2);
      a.counter(this.notice, 360, 1104, 580, 13.5, '#fef08a');
    }

    // Bottom Primary Course CTA (#codex-practice at x=76, y=1122, w=568, h=92)
    const cta = this.primaryCtaSpec(ac);
    a.rect(76, 1122, 568, 92, cta.bg, 26, cta.rim, 4);
    if (cta.fg === '#141026') a.counter(cta.label, 360, 1168, 524, 20.5, '#141026');
    else a.label(cta.label, 360, 1168, 20.5, '#ffffff', '#141026');
  }

  renderCollectionTab(summary) {
    const a = this.art, ctx = a.c;
    const list = this.currentList(summary);
    const totalPages = this.pageCount(list);
    if (this.page >= totalPages) this.page = Math.max(0, totalPages - 1);

    if (this.tab === 'review' && list.length === 0) {
      a.rect(48, 340, 624, 520, '#fffdf9', 32, '#10b981', 4);
      if (!drawSpriteFit(ctx, 'buddy_coco', 360, 480, 138)) a.star(360, 480, 42, '#fde047');
      a.label('✓ 밀린 오답 노트가 하나도 없어요!', 360, 608, 28, '#047857', '#fffdf9');
      a.counter('아케이드 찬스 카드에서 헷갈린 문제가 생기면 이곳에 자동 기록돼요!', 360, 662, 540, 17, '#334155');
      a.counter('아래 버튼을 눌러 새로운 국어·수리·과학 개념을 먼저 수집해 보세요!', 360, 704, 540, 16, '#0369a1');
    } else {
      const start = this.page * PAGE_SIZE;
      const slice = list.slice(start, start + PAGE_SIZE);
      slice.forEach((item, i) => {
        const y = 310 + i * 180;
        const unlocked = this.tab === 'review' || summary.masteredSet.has(item.id);
        const sMeta = SUBJECT_META[item.subject] ?? SUBJECT_META.korean;

        if (unlocked) {
          a.rect(36, y, 648, 166, '#fffdf9', 22, this.tab === 'review' ? '#f59e0b' : sMeta.color, 3.2);
          a.rect(54, y + 14, 86, 24, accessibleBadgeFill(sMeta.color), 12, '#141026', 1.8);
          a.text(sMeta.name, 97, y + 26, 12, '#ffffff', 'center', 900);

          a.rect(148, y + 14, 126, 24, '#e2e8f0', 12);
          a.text(`S${item.stage} · ${item.cat}`, 211, y + 26, 12, '#0f172a', 'center', 800);

          const statusBadge = this.tab === 'review' ? `오답 ${item.misses}회 · 복습 대상` : '✓ 도감 마스터 완료';
          const statusCol = this.tab === 'review' ? '#b45309' : '#047857';
          a.text(statusBadge, 290, y + 26, 12.5, statusCol, 'left', 900);

          a.rect(616, y + 12, 48, 34, '#0369a1', 12, '#141026', 2);
          a.label('♪', 640, y + 29, 17, '#ffffff', '#141026');

          a.counter(item.q, 56, y + 64, 608, 17.5, '#0f172a', 'left');
          a.rect(52, y + 92, 616, 60, this.tab === 'review' ? '#fef9c3' : '#ecfdf5', 14, this.tab === 'review' ? '#fde047' : '#a7f3d0', 1.8);
          a.counter(`★ 정답: ${item.choices[0]}`, 68, y + 111, 584, 15, '#065f46', 'left');
          a.counter(`풀이: ${item.tip}`, 68, y + 135, 584, 13.5, '#334155', 'left');
        } else {
          a.rect(36, y, 648, 166, '#1e293be8', 22, '#475569', 2.5);
          a.rect(54, y + 16, 156, 26, '#334155', 13, sMeta.color, 1.8);
          a.text(`Stage ${item.stage} · ${item.cat}`, 132, y + 29, 12.5, '#bae6fd', 'center', 900);
          a.text('? 미발견 별빛 개념', 360, y + 84, 21, '#fde047', 'center', 900);
          a.counter('아케이드 찬스 카드 또는 하단 [개념 퀴즈 도전]에서 첫 시도에 맞히면 해금돼요!', 360, y + 124, 570, 14, '#94a3b8');
        }
      });
    }

    // Pagination Row (y = 1040, h = 62)
    a.rect(48, 1040, 164, 62, '#1e293b', 18, '#38bdf8', 2.6);
    a.label('◀ 이전 페이지', 130, 1071, 16.5, '#ffffff', '#141026');
    a.label(`페이지 ${this.page + 1} / ${totalPages}`, 360, 1071, 19, '#fde047', '#141026');
    a.rect(508, 1040, 164, 62, '#1e293b', 18, '#38bdf8', 2.6);
    a.label('다음 페이지 ▶', 590, 1071, 16.5, '#ffffff', '#141026');

    // Direct Practice CTA (#codex-practice at x=76, y=1122, w=568, h=92)
    const cta = this.primaryCtaSpec(getAcademyStatus(this.profile), summary);
    a.rect(76, 1122, 568, 92, cta.bg, 26, cta.rim, 4);
    if (cta.fg === '#141026') a.counter(cta.label, 360, 1168, 524, 21.5, '#141026');
    else a.label(cta.label, 360, 1168, 21.5, '#ffffff', '#141026');
  }

  renderQuizModal() {
    const cCard = this.quiz;
    if (!cCard) return;
    const a = this.art, ctx = a.c;
    const sMeta = SUBJECT_META[cCard.subject] ?? SUBJECT_META.korean;
    const isPlace = cCard.mode === 'placement';

    ctx.save();
    a.rect(0, 0, 720, 1280, '#091126df');
    a.rect(52, 256, 624, 724, '#14102699', 34);
    a.rect(48, 248, 624, 724, '#fffdf9', 34, cCard.phase === 'win' ? '#10b981' : '#fbbf24', 4.5);

    const hdrCol = cCard.phase === 'win' ? '#065f46' : cCard.phase === 'hint' ? '#075985' : '#1e1b4b';
    a.rect(68, 268, 584, 92, hdrCol, 24, '#141026', 3.2);
    drawSpriteFit(ctx, 'buddy_pico', 112, 314, 62);

    a.rect(152, 280, 112, 28, accessibleBadgeFill(sMeta.color), 14, '#141026', 2);
    a.label(`★ ${sMeta.name}`, 208, 294, 13, '#ffffff', '#141026');

    const badgeTxt = isPlace
      ? `레벨 진단 ${cCard.stepIndex + 1} / ${cCard.stepTotal}`
      : cCard.courseKind === 'warmup'
        ? '★ 1단계 워밍업'
        : cCard.courseKind === 'wrap'
          ? '★ 3단계 마무리 점검'
          : cCard.isReview
            ? '★ 오답 복습 찬스'
            : `Stage ${cCard.stage} · ${cCard.cat}`;
    const badgeCol = isPlace || cCard.isReview ? '#b45309' : '#334155';
    a.rect(272, 280, 168, 28, badgeCol, 14, '#141026', 2);
    a.text(badgeTxt, 356, 294, 12, '#ffffff', 'center', 900);

    a.rect(582, 278, 56, 52, '#0369a1', 16, '#fde047', 2.4);
    a.label('♪', 610, 304, 24, '#ffffff', '#141026');

    const revealAnswer = cCard.phase === 'win' || (cCard.triedWrong?.length ?? 0) >= 2;
    const titleLine = isPlace
      ? (cCard.prevNote || '현재 실력에 딱 맞는 난이도를 찾는 진단 문항이에요!')
      : cCard.phase === 'win' ? '✓ 정답! 도감 마스터에 기록되었어요!'
      : revealAnswer ? '정답이 열렸어요! 초록색 정답을 확인해 보세요!'
      : cCard.phase === 'hint' ? '아래 생각 단서를 읽고 남은 두 보기 중 추론해 보세요!'
      : cCard.isReview ? '아까 헷갈렸던 개념이에요! 맞히면 약점 극복 +15 코인!' : '첫 시도에 맞히면 도감 등록 + 10 코인!';
    a.counter(titleLine, 154, 334, 416, 15, '#fde047', 'left');

    a.rect(68, 376, 584, 136, '#eff6ff', 24, '#0284c7', 3);
    const qLines = wrapLines(cCard.q, 26);
    if (qLines.length >= 3) {
      a.counter(qLines[0], 360, 408, 548, 20, '#0f172a');
      a.counter(qLines[1], 360, 444, 548, 20, '#0f172a');
      a.counter(qLines[2], 360, 480, 548, 20, '#0f172a');
    } else if (qLines.length === 2) {
      a.counter(qLines[0], 360, 424, 548, 22.5, '#0f172a');
      a.counter(qLines[1], 360, 468, 548, 22.5, '#0f172a');
    } else {
      a.counter(qLines[0] ?? '', 360, 444, 548, 24.5, '#0f172a');
    }

    for (let i = 0; i < 3; i++) {
      const bx = 76, by = 532 + i * 102, bw = 568, bh = 88;
      const isCorrect = i === cCard.correctIndex;
      const isWrong = (cCard.triedWrong ?? []).includes(i) || i === cCard.wrongIndex;
      const showHint = revealAnswer && isCorrect;
      let fill = '#ffffff', border = '#1e293b', textCol = '#0f172a', numFill = accessibleBadgeFill(sMeta.color);
      if (showHint) {
        fill = '#dcfce7'; border = '#10b981'; numFill = '#047857';
      } else if (isWrong) {
        fill = '#f1f5f9'; border = '#94a3b8'; textCol = '#64748b'; numFill = '#475569';
      }
      a.rect(bx, by, bw, bh, fill, 22, border, showHint ? 4.5 : 3.2);
      a.ellipse(bx + 46, by + 44, 24, 24, numFill, '#141026', 2.6);
      a.label(showHint ? '✓' : isWrong ? '×' : String(i + 1), bx + 46, by + 44, 21, '#ffffff', '#141026');
      a.counter(cCard.options[i], bx + 92, by + 44, showHint ? 356 : 454, 22.5, textCol, 'left');
      if (showHint && cCard.phase === 'hint') {
        a.rect(bx + bw - 112, by + 26, 92, 36, '#047857', 18, '#141026', 2.2);
        a.label('★ 정답!', bx + bw - 66, by + 44, 15, '#ffffff', '#141026');
      }
    }

    a.rect(68, 842, 584, 56, cCard.phase === 'hint' ? '#fef3c7' : '#0f172a', 18, cCard.phase === 'hint' ? '#f59e0b' : '#38bdf8', 2.2);
    a.counter(
      cCard.phase === 'hint'
        ? `★ 생각 단서: ${cCard.tip}`
        : isPlace
          ? `★ 6문항 맞춤 레벨 진단 (${cCard.stepIndex + 1}/${cCard.stepTotal}) · 아는 만큼 편하게 골라 보세요!`
          : `★ ${sMeta.name} Stage ${cCard.stage} · ${cCard.cat}`,
      360, 870, 548, 15.5, cCard.phase === 'hint' ? '#92400e' : '#7dd3fc'
    );

    // Close Quiz Button (#codex-quiz-close at x=220, y=908, w=280, h=48)
    a.rect(220, 908, 280, 48, '#334155', 16, '#94a3b8', 2);
    a.label(isPlace ? '진단 중단하고 돌아가기' : '도감 목록으로 돌아가기', 360, 932, 16, '#ffffff', '#141026');
    if (cCard.cursorActive && cCard.phase !== 'win') {
      const rect = this.quizFocusRect(this.syncQuizFocus());
      if (rect) {
        const [rx, ry, rw, rh, rr] = rect;
        ctx.strokeStyle = '#fde047';
        a.rect(rx - 5, ry - 5, rw + 10, rh + 10, 'transparent', rr + 5, '#fde047', 4.5);
        ctx.strokeStyle = '#38bdf8';
        a.rect(rx - 9, ry - 9, rw + 18, rh + 18, 'transparent', rr + 8, '#38bdf8', 2.2);
      }
    }
    ctx.restore();
  }
}
