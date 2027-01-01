import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, Flame, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryTheme } from '../engine/categoryThemes';
import {
  advanceSession,
  calculateLevel,
  computeCategoryPointsFromSession,
  countFreshQuestions,
  createQuizSession,
  finalizeSession,
  POINTS_PER_CORRECT,
  submitAnswer,
} from '../engine/quizEngine';
import type { AnswerRecord, QuizDifficultyFilter, QuizSession } from '../engine/types';

type Phase = 'setup' | 'playing' | 'summary';

const LETTERS = ['A', 'B', 'C', 'D'] as const;
const BURST_PARTICLES = [
  { tx: '-64px', ty: '-48px', color: '#22C55E' },
  { tx: '-34px', ty: '-72px', color: '#38BDF8' },
  { tx: '0px', ty: '-82px', color: '#FACC15' },
  { tx: '38px', ty: '-68px', color: '#22C55E' },
  { tx: '66px', ty: '-44px', color: '#38BDF8' },
  { tx: '54px', ty: '12px', color: '#FACC15' },
  { tx: '-56px', ty: '16px', color: '#A78BFA' },
];

export function PlayQuizPage() {
  const {
    categories,
    questions,
    levels,
    badges,
    quizPreset,
    isSignedIn,
    privateUser,
    profile,
    navigate,
    recordQuizCompletion,
    seenQuestionIds,
    markQuestionsSeen,
    resetSeenQuestions,
  } = useApp();

  const [phase, setPhase] = useState<Phase>('setup');
  const [selectedCategory, setSelectedCategory] = useState<string>(quizPreset.categoryId);
  const [selectedDifficulty, setSelectedDifficulty] = useState<QuizDifficultyFilter>(quizPreset.difficulty);
  const [selectedCount, setSelectedCount] = useState<number>(quizPreset.count);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [session, setSession] = useState<QuizSession | null>(null);
  const [lastRecord, setLastRecord] = useState<AnswerRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);
  const [summaryXp, setSummaryXp] = useState(0);
  const [summaryLevelXp, setSummaryLevelXp] = useState(0);
  const [recycledInSession, setRecycledInSession] = useState(0);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const [popKey, setPopKey] = useState(0);
  const submittedSessionIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    setSelectedCategory(quizPreset.categoryId);
    setSelectedDifficulty(quizPreset.difficulty);
    setSelectedCount(quizPreset.count);
  }, [quizPreset]);

  const activeCategories = useMemo(() => categories.filter((c) => c.isActive), [categories]);
  const questionsById = useMemo(
    () => Object.fromEntries(questions.map((q) => [q.id, q])),
    [questions]
  );

  const poolStats = useMemo(
    () => countFreshQuestions(questions, selectedCategory, selectedDifficulty, seenQuestionIds),
    [questions, seenQuestionIds, selectedCategory, selectedDifficulty]
  );
  const availableMatchingCount = poolStats.totalActive;
  const setupTheme = getCategoryTheme(selectedCategory);

  const startQuiz = useCallback(() => {
    setSetupError(null);
    setHistoryNotice(null);
    setResetConfirmOpen(false);
    if (availableMatchingCount === 0) {
      setSetupError('No active questions match this category and difficulty filter.');
      return;
    }
    const targetCount = Math.min(selectedCount, availableMatchingCount);
    const newSession = createQuizSession({
      sessionId: `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      categoryId: selectedCategory,
      difficulty: selectedDifficulty,
      count: targetCount,
      questions,
      excludeQuestionIds: seenQuestionIds,
      channel: 'web',
    });
    const recycled = Math.max(0, newSession.questionIds.length - poolStats.freshCount);
    setRecycledInSession(recycled);
    setSession(newSession);
    setLastRecord(null);
    setSaveNote(null);
    setUnlockedBadges([]);
    setPhase('playing');
  }, [availableMatchingCount, poolStats.freshCount, questions, seenQuestionIds, selectedCategory, selectedCount, selectedDifficulty]);

  const autoStartedRef = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !autoStartedRef.current && phase === 'setup' && availableMatchingCount > 0) {
      autoStartedRef.current = true;
      startQuiz();
    }
  }, [availableMatchingCount, phase, startQuiz]);

  const currentQuestion = useMemo(() => {
    if (!session) return null;
    const qId = session.questionIds[session.currentIndex];
    return qId ? questionsById[qId] ?? null : null;
  }, [questionsById, session]);

  const handleSelectOption = useCallback(
    (optionIdx: 0 | 1 | 2 | 3) => {
      if (!session || !currentQuestion || lastRecord) return;
      const result = submitAnswer(session, currentQuestion, optionIdx);
      if (result.duplicate) return;
      markQuestionsSeen([currentQuestion.id]);
      setSession(result.session);
      setLastRecord(result.record);
      if (result.record.isCorrect) {
        setPopKey((k) => k + 1);
      }
    },
    [currentQuestion, lastRecord, markQuestionsSeen, session]
  );

  const handleAdvance = useCallback(async () => {
    if (!session || !lastRecord) return;
    const advanced = advanceSession(session);
    setLastRecord(null);

    if (!advanced.completed) {
      setSession(advanced);
      return;
    }

    setSession(advanced);
    setPhase('summary');

    if (submittedSessionIds.current.has(advanced.sessionId)) {
      return;
    }
    submittedSessionIds.current.add(advanced.sessionId);

    const uid = privateUser?.uid ?? 'guest';
    const attempt = finalizeSession(advanced, uid);
    setSummaryXp(attempt.xpEarned);

    if (isSignedIn && profile) {
      setSaving(true);
      try {
        const catBreakdown = computeCategoryPointsFromSession(advanced, questionsById);
        const res = await recordQuizCompletion(attempt, catBreakdown);
        setUnlockedBadges(res.newlyUnlockedBadgeIds);
        setSummaryLevelXp(res.updatedProfile?.xp ?? profile.xp);
        setSaveNote(
          res.savedToCloud
            ? 'Score, XP, and progress saved to your account.'
            : 'This quiz attempt was already recorded.'
        );
      } catch {
        setSaveNote('Could not save your score right now. Please try again later.');
      } finally {
        setSaving(false);
      }
    } else {
      setSummaryLevelXp(attempt.xpEarned);
      setSaveNote('Playing as guest — sign in with your email and password to persist your score and appear on leaderboards.');
    }
  }, [isSignedIn, lastRecord, privateUser, profile, questionsById, recordQuizCompletion, session]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toUpperCase();
      if (!lastRecord) {
        if (k === 'A' || k === '1') handleSelectOption(0);
        else if (k === 'B' || k === '2') handleSelectOption(1);
        else if (k === 'C' || k === '3') handleSelectOption(2);
        else if (k === 'D' || k === '4') handleSelectOption(3);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        void handleAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAdvance, handleSelectOption, lastRecord, phase]);

  const categoryNameFor = (id: string) => {
    if (id === 'all') return 'Mixed Categories';
    return categories.find((c) => c.id === id)?.name ?? id;
  };

  if (phase === 'setup') {
    return (
      <div className="pitch-grid-bg min-h-[calc(100vh-4rem)]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 anim-enter">
          <p className="font-accent text-xs font-bold text-[#38BDF8] tracking-[0.18em] uppercase mb-2">
            Play Quiz
          </p>
          <h1 className="font-viga text-4xl sm:text-5xl text-[#F1F5F9] tracking-tight mb-3">
            Configure Your Match
          </h1>
          <p className="text-sm sm:text-base text-[#9FB0C4] mb-8">
            Each correct answer awards{' '}
            <span className="font-orbitron font-bold text-[#34D399]">+10 pts</span> and XP toward your career level. Incorrect answers award 0 points with an instant factual explanation.
          </p>

          <div
            className="rounded-xl bg-[#0B111A] border border-[#E2F0FF]/[0.1] p-6 sm:p-8 space-y-6 transition-colors"
            style={{ boxShadow: `0 0 0 1px ${setupTheme.glowStyle}` }}
          >
            <div>
              <label htmlFor="quiz-category" className="font-accent block text-xs font-bold tracking-wider uppercase text-[#CBD5E1] mb-2">
                Category
              </label>
              <select
                id="quiz-category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#111A26] border border-[#E2F0FF]/[0.14] text-sm text-[#F1F5F9]"
              >
                <option value="all">All Categories (Mixed)</option>
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="font-accent block text-xs font-bold tracking-wider uppercase text-[#CBD5E1] mb-2">Difficulty</span>
              <div className="grid grid-cols-4 gap-2 p-1 rounded-lg bg-[#111A26] border border-[#E2F0FF]/[0.09]">
                {(['all', 'easy', 'medium', 'hard'] as const).map((diff) => {
                  const active = selectedDifficulty === diff;
                  const activeBg =
                    diff === 'easy'
                      ? 'bg-[#22C55E] text-[#04120C]'
                      : diff === 'medium'
                        ? 'bg-[#38BDF8] text-[#03131E]'
                        : diff === 'hard'
                          ? 'bg-[#FB7185] text-[#190409]'
                          : 'bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#04120C]';
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setSelectedDifficulty(diff)}
                      className={`font-accent py-2 px-2 rounded-md text-xs font-bold capitalize transition-all whitespace-nowrap ${
                        active ? activeBg : 'text-[#9FB0C4] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {diff === 'all' ? 'All' : diff}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="font-accent block text-xs font-bold tracking-wider uppercase text-[#CBD5E1] mb-2">Questions</span>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[#111A26] border border-[#E2F0FF]/[0.09]">
                {[5, 10, 15].map((cnt) => {
                  const active = selectedCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setSelectedCount(cnt)}
                      className={`font-orbitron py-2 px-3 rounded-md text-xs font-bold tabular-nums transition-all ${
                        active
                          ? 'bg-gradient-to-r from-[#10B981] to-[#06B6D4] text-[#04120C]'
                          : 'text-[#9FB0C4] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {cnt} Qs
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-3">
                <p className="text-xs text-[#9FB0C4] tabular-nums">
                  <span className="font-orbitron text-[#F1F5F9] font-semibold">{availableMatchingCount}</span> active questions &middot;{' '}
                  <span className={poolStats.freshCount > 0 ? 'font-orbitron font-semibold text-[#34D399]' : 'font-orbitron font-semibold text-[#FACC15]'}>
                    {poolStats.freshCount} fresh for you
                  </span>
                  {selectedCount > availableMatchingCount && availableMatchingCount > 0
                    ? ` (round will include all ${availableMatchingCount})`
                    : poolStats.freshCount === 0 && availableMatchingCount > 0
                      ? ' (older questions will shuffle in)'
                      : ''}
                </p>

                {poolStats.seenCount > 0 && !resetConfirmOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryNotice(null);
                      setResetConfirmOpen(true);
                    }}
                    className="font-accent text-xs text-[#9FB0C4] hover:text-[#38BDF8] underline underline-offset-2 self-start sm:self-auto whitespace-nowrap"
                  >
                    Reset question history
                  </button>
                )}

                {resetConfirmOpen && (
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        resetSeenQuestions();
                        setResetConfirmOpen(false);
                        setHistoryNotice(`History cleared — all ${availableMatchingCount} matching questions are fresh again.`);
                      }}
                      className="font-accent text-xs font-bold text-[#34D399] hover:text-[#6EE7B7] whitespace-nowrap"
                    >
                      Confirm reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetConfirmOpen(false)}
                      className="font-accent text-xs text-[#9FB0C4] hover:text-[#F1F5F9] whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              {historyNotice && (
                <p role="status" className="text-xs text-[#6EE7B7] mt-2">
                  {historyNotice}
                </p>
              )}
            </div>

            {setupError && (
              <p role="alert" className="text-sm text-[#FDA4AF] bg-rose-500/10 border border-rose-500/25 rounded-lg px-4 py-2.5">
                {setupError}
              </p>
            )}

            <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E2F0FF]/[0.08]">
              <p className="text-xs text-[#6C7F95]">
                Recreational scores only &middot; No monetary prizes
              </p>
              <button
                type="button"
                onClick={startQuiz}
                disabled={availableMatchingCount === 0}
                className="font-accent inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-[#04120C] font-bold text-sm tracking-wide transition-all transform hover:-translate-y-0.5 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Start Quiz
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'playing' && session && currentQuestion) {
    const total = session.questionIds.length;
    const progressPct = Math.round(((session.currentIndex + (lastRecord ? 1 : 0)) / total) * 100);
    const isLast = session.currentIndex + 1 >= total;
    const qTheme = getCategoryTheme(currentQuestion.categoryId);

    return (
      <div className="pitch-grid-bg min-h-[calc(100vh-4rem)]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 relative">
          {/* Session top HUD bar with Orbitron counters */}
          <div className="flex items-center justify-between gap-4 mb-3 text-sm">
            <span className="font-orbitron tabular-nums text-xs sm:text-sm font-semibold text-[#CBD5E1]">
              Q {session.currentIndex + 1} / {total}
            </span>
            <div className="flex items-center gap-5 font-orbitron tabular-nums text-xs sm:text-sm relative">
              <span className={`inline-flex items-center gap-1 ${session.currentStreak >= 3 ? 'text-[#FACC15]' : 'text-[#9FB0C4]'}`}>
                {session.currentStreak >= 3 && <Flame className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />}
                Streak <strong className="text-[#F1F5F9]">{session.currentStreak}</strong>
              </span>
              <span className="text-[#34D399] font-bold relative">
                {session.score} pts
                {lastRecord?.isCorrect && (
                  <span
                    key={popKey}
                    aria-hidden="true"
                    className="anim-score-pop pointer-events-none absolute -top-2 right-0 font-orbitron text-xs font-extrabold text-[#FACC15] whitespace-nowrap"
                  >
                    +10
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Animated gradient progress track */}
          <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden mb-4">
            <div
              className="h-full bg-gradient-to-r from-[#22C55E] via-[#38BDF8] to-[#FACC15] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {recycledInSession > 0 && (
            <p className="text-xs text-[#9FB0C4] mb-5">
              All fresh questions in this filter have been played — {recycledInSession} earlier{' '}
              {recycledInSession === 1 ? 'question is' : 'questions are'} mixed into this round.
            </p>
          )}
          {recycledInSession === 0 && <div className="mb-4" />}

          {/* Question Card */}
          <div
            key={currentQuestion.id}
            className={`relative rounded-xl bg-[#0B111A] border border-[#E2F0FF]/[0.1] p-6 sm:p-8 anim-enter ${
              lastRecord && !lastRecord.isCorrect ? 'anim-shake' : ''
            }`}
          >
            {/* Subtle streak burst particles on 3+ correct streak */}
            {lastRecord?.isCorrect && session.currentStreak >= 2 && (
              <div
                key={`burst-${popKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute top-10 right-10 w-2 h-2"
              >
                {BURST_PARTICLES.map((p, idx) => (
                  <span
                    key={idx}
                    className="absolute w-2 h-2 rounded-full"
                    style={
                      {
                        backgroundColor: p.color,
                        '--tx': p.tx,
                        '--ty': p.ty,
                        animation: 'ugBurstParticle 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <p className={`font-accent text-xs font-semibold mb-3 ${qTheme.accentTextClass}`}>
              {categoryNameFor(currentQuestion.categoryId)} &middot;{' '}
              <span className="capitalize">{currentQuestion.difficulty}</span>
            </p>
            <h1 className="font-viga text-2xl sm:text-4xl text-[#F1F5F9] leading-tight mb-7">
              {currentQuestion.text}
            </h1>

            <div className="grid grid-cols-1 gap-3">
              {currentQuestion.options.map((opt, idx) => {
                const optionIdx = idx as 0 | 1 | 2 | 3;
                const isSelected = lastRecord?.selectedIndex === optionIdx;
                const isCorrect = currentQuestion.correctIndex === optionIdx;

                let btnStyle =
                  'bg-[#111A26] hover:bg-[#172333] border-[#E2F0FF]/[0.1] hover:border-[#38BDF8]/45 text-[#F1F5F9]';
                if (lastRecord) {
                  if (isCorrect) {
                    btnStyle = 'bg-[#10B981]/20 border-[#22C55E] text-[#F1F5F9]';
                  } else if (isSelected && !isCorrect) {
                    btnStyle = 'bg-rose-500/20 border-[#FB7185] text-[#F1F5F9]';
                  } else {
                    btnStyle = 'bg-[#111A26]/55 border-[#E2F0FF]/[0.05] text-[#6C7F95]';
                  }
                }

                return (
                  <button
                    key={optionIdx}
                    type="button"
                    disabled={Boolean(lastRecord)}
                    onClick={() => handleSelectOption(optionIdx)}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border transition-all duration-150 flex items-center justify-between gap-4 disabled:cursor-default ${btnStyle}`}
                  >
                    <span className="flex items-center gap-3.5 min-w-0">
                      <span className="font-orbitron w-7 h-7 rounded-md bg-black/35 border border-[#E2F0FF]/[0.14] flex items-center justify-center text-xs font-bold shrink-0">
                        {LETTERS[optionIdx]}
                      </span>
                      <span className="font-play text-sm sm:text-base font-bold leading-snug">{opt}</span>
                    </span>
                    {lastRecord && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" aria-label="Correct answer" />
                    )}
                    {lastRecord && isSelected && !isCorrect && (
                      <XCircle className="w-5 h-5 text-[#FB7185] shrink-0" aria-label="Incorrect answer" />
                    )}
                  </button>
                );
              })}
            </div>

            {lastRecord && (
              <div className="mt-6 pt-6 border-t border-[#E2F0FF]/[0.09] anim-enter">
                <div className="mb-4">
                  <p
                    className={`font-accent text-sm font-bold ${
                      lastRecord.isCorrect ? 'text-[#34D399]' : 'text-[#FB7185]'
                    }`}
                  >
                    {lastRecord.isCorrect
                      ? `Correct — +${POINTS_PER_CORRECT} points`
                      : `Incorrect — 0 points (Answer: ${LETTERS[lastRecord.correctIndex]})`}
                  </p>
                  <p className="text-sm text-[#CBD5E1] mt-1.5 leading-relaxed">
                    {lastRecord.explanation}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleAdvance()}
                    className="font-accent inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-[#04120C] font-bold text-sm transition-all whitespace-nowrap"
                  >
                    {isLast ? 'View Results' : 'Next Question'}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <p className="font-accent text-xs text-[#6C7F95] text-center mt-4">
            Tip: Press A, B, C, or D to answer, and Enter for the next question.
          </p>
        </div>
      </div>
    );
  }

  // Results summary
  if (phase === 'summary' && session) {
    const records = Object.values(session.answers);
    const correctCount = records.filter((r) => r.isCorrect).length;
    const total = session.questionIds.length;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const lvlInfo = calculateLevel(summaryLevelXp, levels);

    return (
      <div className="pitch-grid-bg min-h-[calc(100vh-4rem)]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 anim-enter">
          <div className="rounded-xl bg-[#0B111A] border border-[#38BDF8]/25 p-6 sm:p-10">
            <p className="font-accent text-xs font-bold text-[#FACC15] tracking-[0.18em] uppercase mb-2">
              Full Time
            </p>
            <h1 className="font-viga text-4xl sm:text-5xl text-[#F1F5F9] tracking-tight mb-2">
              Quiz Complete
            </h1>
            <p className="text-sm text-[#9FB0C4] mb-8">
              {categoryNameFor(session.categoryId)} &middot; {total} questions
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-y border-[#E2F0FF]/[0.09] mb-8">
              <div>
                <p className="font-orbitron tabular-nums text-3xl font-bold text-[#34D399]">
                  {session.score}
                </p>
                <p className="text-xs text-[#9FB0C4] mt-1">Points earned</p>
              </div>
              <div>
                <p className="font-orbitron tabular-nums text-3xl font-bold text-[#F1F5F9]">
                  {correctCount}/{total}
                </p>
                <p className="text-xs text-[#9FB0C4] mt-1">Correct answers</p>
              </div>
              <div>
                <p className="font-orbitron tabular-nums text-3xl font-bold text-[#38BDF8]">
                  {accuracy}%
                </p>
                <p className="text-xs text-[#9FB0C4] mt-1">Accuracy</p>
              </div>
              <div>
                <p className="font-orbitron tabular-nums text-3xl font-bold text-[#FACC15]">
                  +{summaryXp}
                </p>
                <p className="text-xs text-[#9FB0C4] mt-1">XP gained</p>
              </div>
            </div>

            <div className="mb-8">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-accent font-bold text-[#F1F5F9]">
                  Level {lvlInfo.level} &middot; {lvlInfo.title}
                </span>
                <span className="font-orbitron tabular-nums text-[#9FB0C4]">
                  {lvlInfo.nextMinXp ? `${lvlInfo.currentXp} / ${lvlInfo.nextMinXp} XP` : `${lvlInfo.currentXp} XP (Max)`}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#22C55E] via-[#38BDF8] to-[#FACC15] transition-all duration-500"
                  style={{ width: `${lvlInfo.progressPct}%` }}
                />
              </div>
            </div>

            {unlockedBadges.length > 0 && (
              <div className="mb-8 p-4 rounded-lg bg-[#FACC15]/10 border border-[#FACC15]/30">
                <p className="font-accent text-xs font-bold text-[#FACC15] mb-2 flex items-center gap-1.5">
                  <Award className="w-4 h-4" aria-hidden="true" />
                  Achievement Badges Unlocked
                </p>
                <ul className="space-y-1 text-sm text-[#F1F5F9]">
                  {unlockedBadges.map((id) => {
                    const badge = badges.find((b) => b.id === id);
                    return (
                      <li key={id}>
                        <strong>{badge?.name ?? id}</strong> —{' '}
                        <span className="text-[#CBD5E1]">{badge?.description}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <p className="text-sm text-[#9FB0C4] mb-8">
              {saving ? 'Saving your result to the leaderboard...' : saveNote}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="font-accent inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-[#10B981] to-[#06B6D4] hover:from-[#22C55E] hover:to-[#22D3EE] text-[#04120C] font-bold text-sm transition-all"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Play Again
              </button>
              <button
                type="button"
                onClick={() => navigate('leaderboard')}
                className="font-accent inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#111A26] hover:bg-[#172333] border border-[#E2F0FF]/[0.14] text-[#F1F5F9] font-semibold text-sm transition-colors"
              >
                <Trophy className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                Leaderboard
              </button>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="font-accent text-sm font-semibold text-[#38BDF8] hover:text-[#7DD3FC] px-2 py-2"
                >
                  Sign in to save scores &rarr;
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
