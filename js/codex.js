import { Art } from './art.js';
import { ageRules } from './config.js';
import { CURRICULUM_BANK, SUBJECT_META, getCurriculumSummary, selectAdaptiveQuestion, shuffleQuestion, recordCurriculumResult } from './curriculum.js';
import { recordDailyEvent } from './progression.js';
import { drawBg, drawSpriteFit, ensureSprites } from './sprites.js';

const PAGE_SIZE = 4;

function wrapTwo(text, maxChars = 25) {
  const safe = text.replace(/\[\s*\?\s*\]/g, '[\u00A0?\u00A0]');
  if (safe.length <= maxChars) return [safe, ''];
  const mid = Math.min(safe.length - 1, maxChars);
  let split = safe.lastIndexOf(' ', mid);
  if (split < 8) {
    const br = safe.indexOf('[\u00A0?\u00A0]');
    split = br >= 8 && br <= mid ? br : mid;
  }
  return [safe.slice(0, split).trim(), safe.slice(split).trim()];
}

export class CodexDirector {
  constructor(ctx, profile, audio = null, random = Math.random) {
    this.art = new Art(ctx);
    this.profile = profile;
    this.audio = audio;
    this.random = random;
    this.tab = 'review'; // 'review' | 'korean' | 'math' | 'science'
    this.page = 0;
    this.quiz = null;
    this.deckState = { key: '', queue: [] };
    this.time = 0;
    ensureSprites();
  }

  get isQuizOpen() {
    return Boolean(this.quiz);
  }

  open() {
    this.quiz = null;
    const summary = getCurriculumSummary(this.profile);
    this.tab = summary.wrongCount > 0 ? 'review' : 'korean';
    this.page = 0;
  }

  update(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    this.time += ms;
    if (this.quiz && this.quiz.phase === 'win') {
      this.quiz.winMs -= ms;
      if (this.quiz.winMs <= 0) this.quiz = null;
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

  startPractice() {
    const summary = getCurriculumSummary(this.profile);
    let q;
    if (summary.wrongItems.length > 0) {
      const target = summary.wrongItems[0];
      q = shuffleQuestion(target, this.random, { isReview: true, misses: target.misses });
    } else {
      q = selectAdaptiveQuestion(this.profile, this.deckState, this.random);
    }
    this.quiz = {
      ...q,
      phase: 'ask', // 'ask' | 'hint' | 'win'
      wrongIndex: -1,
      winMs: 0,
    };
    this.audio?.speak(q.q.replace('[ ? ]', '빈칸'), 'friend');
    return { type: 'select' };
  }

  speakQuiz() {
    if (!this.quiz) return false;
    return Boolean(this.audio?.speak(this.quiz.q.replace('[ ? ]', '빈칸'), 'friend'));
  }

  chooseQuiz(index) {
    const c = this.quiz;
    if (!c || c.phase === 'win' || ![0, 1, 2].includes(index)) return null;
    if (index === c.correctIndex) {
      const firstTry = c.phase === 'ask';
      const outcome = recordCurriculumResult(this.profile, c.id, firstTry);
      recordDailyEvent(this.profile, 'burst', 1);
      c.phase = 'win';
      c.winMs = 560;
      const coins = firstTry ? (c.isReview || outcome.overcameReview ? 15 : 10) : 4;
      this.profile?.credit(coins);
      const msg = c.isReview && firstTry ? `★ 약점 완벽 극복! +${coins} 코인!` : `★ 도감 마스터! +${coins} 코인!`;
      return { type: 'power-up', coins, callout: [msg, '#fde047'], x: 360, y: 540 };
    }
    if (c.phase === 'ask') {
      recordCurriculumResult(this.profile, c.id, false);
      c.phase = 'hint';
      c.wrongIndex = index;
      this.audio?.speak(c.tip, 'friend');
      return { type: 'puzzle-miss' };
    }
    return { type: 'select' };
  }

  act(action) {
    if (this.quiz) {
      if (action === 'burst-tts') {
        this.speakQuiz();
        return null;
      }
      if (action === 'codex-quiz-close') {
        this.quiz = null;
        return { type: 'select' };
      }
      if (action?.startsWith('burst-')) {
        return this.chooseQuiz(Number(action.slice(6)));
      }
      return null;
    }

    if (action?.startsWith('codex-tab-')) {
      const nextTab = action.slice(10);
      if (['review', 'korean', 'math', 'science'].includes(nextTab)) {
        this.tab = nextTab;
        this.page = 0;
        return { type: 'select' };
      }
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
      return this.startPractice();
    }
    if (action?.startsWith('codex-card-')) {
      const idx = this.page * PAGE_SIZE + Number(action.slice(11));
      const item = list[idx];
      if (!item) return null;
      const summary = getCurriculumSummary(this.profile);
      if (this.tab === 'review' || summary.masteredSet.has(item.id)) {
        this.audio?.speak(`${item.q.replace('[ ? ]', '빈칸')} 정답은 ${item.choices[0]}. ${item.tip}`, 'friend');
        return { type: 'select' };
      }
      return { type: 'locked' };
    }
    return null;
  }

  snapshot() {
    const s = getCurriculumSummary(this.profile);
    return {
      tab: this.tab,
      page: this.page,
      totalMastered: s.totalMastered,
      wrongCount: s.wrongCount,
      rankLevel: s.rank.level,
      rankTitle: s.rank.title,
      quiz: this.quiz ? { id: this.quiz.id, subject: this.quiz.subject, isReview: this.quiz.isReview, phase: this.quiz.phase, correctIndex: this.quiz.correctIndex, options: [...this.quiz.options] } : null,
    };
  }

  render() {
    const a = this.art, ctx = a.c;
    const summary = getCurriculumSummary(this.profile);
    const list = this.currentList(summary);
    const totalPages = this.pageCount(list);
    if (this.page >= totalPages) this.page = Math.max(0, totalPages - 1);

    if (!drawBg(ctx, 'bgSpace', 0, 0, 720, 1280)) {
      a.rect(0, 0, 720, 1280, '#0f172a');
    } else {
      a.rect(0, 0, 720, 1280, '#091126b8');
    }

    // 1. Top Bar
    a.home(true);
    a.label('별빛 지식 도감 & 오답 노트', 312, 60, 27, '#fde047', '#141026');
    a.rect(520, 28, 172, 54, '#141026e6', 27, '#fbbf24', 3);
    a.coin(554, 55, 0.78);
    a.counter(this.profile.coins, 588, 56, 92, 24, '#fde047', 'left');

    // 2. Scholar Rank & 270-Concept Mastery Progress Card (x=36, y=104, w=648, h=118)
    a.rect(36, 104, 648, 118, '#fffdf9', 26, '#fbbf24', 3.5);
    if (!drawSpriteFit(ctx, 'buddy_pico', 88, 163, 76)) a.star(88, 163, 24, '#2dd4bf');
    const bandTxt = summary.band === '11' ? '11세+' : `${summary.band}세`;
    a.rect(140, 118, 198, 28, '#1e1b4b', 14, '#fbbf24', 2);
    a.text(`★ Lv.${summary.rank.level} ${summary.rank.title}`, 239, 132, 13, '#fde047', 'center', 900);
    a.counter(`${bandTxt} 정규 Stage ${summary.currentStage}/5 · 약점 극복 ${summary.reviewClears}회`, 350, 132, 316, 14, '#0284c7', 'left');

    const ratio = Math.min(1, summary.totalMastered / summary.totalCount);
    a.rect(140, 158, 520, 28, '#e2e8f0', 14, '#94a3b8', 2);
    if (ratio > 0) a.rect(142, 160, Math.max(26, 516 * ratio), 24, '#10b981', 12);
    a.text(`전체 도감 ${summary.totalMastered} / ${summary.totalCount} 마스터 (현재 연령 ${summary.bandMastered}/${summary.bandTotal})`, 400, 172, 13, '#0f172a', 'center', 900);

    a.counter(
      `국어 ${summary.bySubject.korean.masteredBand}/30 · 수리 ${summary.bySubject.math.masteredBand}/30 · 과학 ${summary.bySubject.science.masteredBand}/30`,
      400, 203, 516, 13, '#475569'
    );

    // 3. 4 Subject / Review Tabs (x=36 + i*166, y=236, w=150, h=58)
    const tabs = [
      ['review', `★ 오답 (${summary.wrongCount})`, summary.wrongCount > 0 ? '#f59e0b' : '#64748b'],
      ['korean', `국어 (${summary.bySubject.korean.masteredBand}/30)`, '#f43f5e'],
      ['math', `수리 (${summary.bySubject.math.masteredBand}/30)`, '#8b5cf6'],
      ['science', `과학 (${summary.bySubject.science.masteredBand}/30)`, '#10b981'],
    ];
    tabs.forEach(([id, label, accent], i) => {
      const tx = 36 + i * 166, active = this.tab === id;
      a.rect(tx, 236, 150, 58, active ? '#fbbf24' : '#1e293b', 18, active ? '#141026' : accent, active ? 3.5 : 2.5);
      a.text(label, tx + 75, 265, 16, active ? '#141026' : '#f8fafc', 'center', 900);
    });

    // 4. 4 Cards per Page (y = 310 + i * 180, h = 166)
    if (this.tab === 'review' && list.length === 0) {
      a.rect(48, 340, 624, 520, '#fffdf9', 32, '#10b981', 4);
      if (!drawSpriteFit(ctx, 'buddy_coco', 360, 480, 138)) a.star(360, 480, 42, '#fde047');
      a.label('✓ 밀린 오답 노트가 하나도 없어요!', 360, 608, 28, '#059669', '#fffdf9');
      a.counter('아케이드 찬스 카드에서 헷갈린 문제가 생기면 이곳에 자동 기록돼요!', 360, 662, 540, 17, '#334155');
      a.counter('아래 버튼을 눌러 새로운 국어·수리·과학 개념을 먼저 수집해 보세요!', 360, 704, 540, 16, '#0284c7');
    } else {
      const start = this.page * PAGE_SIZE;
      const slice = list.slice(start, start + PAGE_SIZE);
      slice.forEach((item, i) => {
        const y = 310 + i * 180;
        const unlocked = this.tab === 'review' || summary.masteredSet.has(item.id);
        const sMeta = SUBJECT_META[item.subject] ?? SUBJECT_META.korean;

        if (unlocked) {
          a.rect(36, y, 648, 166, '#fffdf9', 22, this.tab === 'review' ? '#f59e0b' : sMeta.color, 3.2);
          a.rect(54, y + 14, 86, 24, sMeta.color, 12, '#141026', 1.8);
          a.text(sMeta.name, 97, y + 26, 12, '#ffffff', 'center', 900);

          a.rect(148, y + 14, 126, 24, '#e2e8f0', 12);
          a.text(`S${item.stage} · ${item.cat}`, 211, y + 26, 12, '#0f172a', 'center', 800);

          const statusBadge = this.tab === 'review' ? `오답 ${item.misses}회 · 복습 대상` : '✓ 도감 마스터 완료';
          const statusCol = this.tab === 'review' ? '#d97706' : '#059669';
          a.text(statusBadge, 290, y + 26, 12.5, statusCol, 'left', 900);

          a.rect(616, y + 12, 48, 34, '#0284c7', 12, '#141026', 2);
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

    // 5. Pagination Row (y = 1040, h = 62)
    a.rect(48, 1040, 164, 62, '#1e293b', 18, '#38bdf8', 2.6);
    a.label('◀ 이전 페이지', 130, 1071, 16.5, '#ffffff', '#141026');
    a.label(`페이지 ${this.page + 1} / ${totalPages}`, 360, 1071, 19, '#fde047', '#141026');
    a.rect(508, 1040, 164, 62, '#1e293b', 18, '#38bdf8', 2.6);
    a.label('다음 페이지 ▶', 590, 1071, 16.5, '#ffffff', '#141026');

    // 6. Direct Practice CTA (#codex-practice at x=76, y=1122, w=568, h=92)
    const hasWrong = summary.wrongCount > 0;
    a.rect(76, 1122, 568, 92, hasWrong ? '#f59e0b' : '#0284c7', 26, '#fde047', 4);
    a.label(
      hasWrong ? `★ 오답 복습 퀴즈 풀기! (남은 ${summary.wrongCount}개 · +15 코인)` : '★ 새로운 3과목 개념 퀴즈 도전! (+10 코인)',
      360, 1168, 21.5, '#ffffff', '#141026'
    );

    if (this.quiz) this.renderQuizModal();
  }

  renderQuizModal() {
    const cCard = this.quiz;
    if (!cCard) return;
    const a = this.art, ctx = a.c;
    const sMeta = SUBJECT_META[cCard.subject] ?? SUBJECT_META.korean;

    ctx.save();
    a.rect(0, 0, 720, 1280, '#091126df');
    a.rect(52, 256, 624, 724, '#14102699', 34);
    a.rect(48, 248, 624, 724, '#fffdf9', 34, cCard.phase === 'win' ? '#10b981' : '#fbbf24', 4.5);

    const hdrCol = cCard.phase === 'win' ? '#059669' : cCard.phase === 'hint' ? '#0284c7' : '#1e1b4b';
    a.rect(68, 268, 584, 92, hdrCol, 24, '#141026', 3.2);
    drawSpriteFit(ctx, 'buddy_pico', 112, 314, 62);

    a.rect(152, 280, 112, 28, sMeta.color, 14, '#141026', 2);
    a.label(`★ ${sMeta.name}`, 208, 294, 13, '#ffffff', '#141026');
    a.rect(272, 280, 146, 28, cCard.isReview ? '#f59e0b' : '#334155', 14, '#141026', 2);
    a.text(cCard.isReview ? '★ 오답 복습 찬스' : `Stage ${cCard.stage} · ${cCard.cat}`, 345, 294, 12, '#ffffff', 'center', 900);

    a.rect(582, 278, 56, 52, '#0284c7', 16, '#fde047', 2.4);
    a.label('♪', 610, 304, 24, '#ffffff', '#141026');

    const titleLine =
      cCard.phase === 'win' ? '✓ 정답! 도감 마스터에 기록되었어요!'
      : cCard.phase === 'hint' ? '핵심 풀이를 읽고 반짝이는 정답을 눌러 보세요!'
      : cCard.isReview ? '아까 헷갈렸던 개념이에요! 맞히면 약점 극복 +15 코인!' : '첫 시도에 맞히면 도감 등록 + 10 코인!';
    a.counter(titleLine, 154, 334, 416, 15.5, '#fde047', 'left');

    a.rect(68, 376, 584, 136, '#eff6ff', 24, '#0284c7', 3);
    const [l1, l2] = wrapTwo(cCard.q, 23);
    if (l2) {
      a.counter(l1, 360, 424, 544, 23.5, '#0f172a');
      a.counter(l2, 360, 468, 544, 23.5, '#0f172a');
    } else {
      a.counter(l1, 360, 444, 544, 25, '#0f172a');
    }

    for (let i = 0; i < 3; i++) {
      const bx = 76, by = 532 + i * 102, bw = 568, bh = 88;
      const isCorrect = i === cCard.correctIndex;
      const isWrong = i === cCard.wrongIndex;
      let fill = '#ffffff', border = '#1e293b', textCol = '#0f172a', numFill = sMeta.color;
      if (cCard.phase === 'win' && isCorrect) {
        fill = '#dcfce7'; border = '#059669'; numFill = '#10b981';
      } else if (cCard.phase === 'hint') {
        if (isCorrect) { fill = '#dcfce7'; border = '#10b981'; numFill = '#059669'; }
        else if (isWrong) { fill = '#f1f5f9'; border = '#94a3b8'; textCol = '#94a3b8'; numFill = '#94a3b8'; }
      }
      a.rect(bx, by, bw, bh, fill, 22, border, (cCard.phase !== 'ask' && isCorrect) ? 4.5 : 3.2);
      a.ellipse(bx + 46, by + 44, 24, 24, numFill, '#141026', 2.6);
      a.label(cCard.phase !== 'ask' && isCorrect ? '✓' : String(i + 1), bx + 46, by + 44, 21, '#ffffff', '#141026');
      a.counter(cCard.options[i], bx + 92, by + 44, 420, 24.5, textCol, 'left');
      if (cCard.phase === 'hint' && isCorrect) {
        a.rect(bx + bw - 112, by + 26, 92, 36, '#10b981', 18, '#141026', 2.2);
        a.label('★ 정답!', bx + bw - 66, by + 44, 15, '#ffffff', '#141026');
      }
    }

    a.rect(68, 842, 584, 56, cCard.phase === 'hint' ? '#fef3c7' : '#0f172a', 18, cCard.phase === 'hint' ? '#f59e0b' : '#38bdf8', 2.2);
    a.counter(
      cCard.phase === 'hint' ? `★ 풀이: ${cCard.tip}` : `★ ${sMeta.name} Stage ${cCard.stage} · ${cCard.cat}`,
      360, 870, 548, 15.5, cCard.phase === 'hint' ? '#92400e' : '#7dd3fc'
    );

    // Close Quiz Button (#codex-quiz-close at x=220, y=908, w=280, h=48)
    a.rect(220, 908, 280, 48, '#334155', 16, '#94a3b8', 2);
    a.label('도감 목록으로 돌아가기', 360, 932, 16, '#ffffff', '#141026');
    ctx.restore();
  }
}
