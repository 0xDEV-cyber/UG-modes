import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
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

  // Honor ?autostart=1 for automated testing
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

    // Prevent duplicate completion writes for the same session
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

  // Keyboard shortcuts during active gameplay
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <p className="text-xs font-semibold text-[#22C55E] tracking-wider uppercase mb-2">
          Play Quiz
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight mb-3">
          Configure Your Match
        </h1>
        <p className="text-sm sm:text-base text-[#9BA8A0] mb-8">
          Each correct answer awards <span className="text-[#F1F5F2] font-semibold">10 points</span> and XP toward your career level. Incorrect answers award 0 points with an instant factual explanation.
        </p>

        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 sm:p-8 space-y-6">
          <div>
            <label htmlFor="quiz-category" className="block text-sm font-medium text-[#F1F5F2] mb-2">
              Category
            </label>
            <select
              id="quiz-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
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
            <span className="block text-sm font-medium text-[#F1F5F2] mb-2">Difficulty</span>
            <div className="grid grid-cols-4 gap-2 p-1 rounded-lg bg-[#141C18] border border-white/[0.08]">
              {(['all', 'easy', 'medium', 'hard'] as const).map((diff) => {
                const active = selectedDifficulty === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setSelectedDifficulty(diff)}
                    className={`py-2 px-3 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#22C55E] text-[#051109]'
                        : 'text-[#9BA8A0] hover:text-[#F1F5F2]'
                    }`}
                  >
                    {diff === 'all' ? 'All Levels' : diff}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#F1F5F2] mb-2">Questions</span>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[#141C18] border border-white/[0.08]">
              {[5, 10, 15].map((cnt) => {
                const active = selectedCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setSelectedCount(cnt)}
                    className={`py-2 px-3 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#22C55E] text-[#051109]'
                        : 'text-[#9BA8A0] hover:text-[#F1F5F2]'
                    }`}
                  >
                    {cnt} Questions
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2.5">
              <p className="text-xs text-[#9BA8A0] tabular-nums">
                <span className="text-[#F1F5F2] font-medium">{availableMatchingCount}</span> active questions &middot;{' '}
                <span className={poolStats.freshCount > 0 ? 'text-[#22C55E] font-medium' : 'text-[#EAB308] font-medium'}>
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
                  className="text-xs text-[#9BA8A0] hover:text-[#F1F5F2] underline underline-offset-2 self-start sm:self-auto whitespace-nowrap"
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
                    className="text-xs font-semibold text-[#22C55E] hover:text-[#4ADE80] whitespace-nowrap"
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetConfirmOpen(false)}
                    className="text-xs text-[#9BA8A0] hover:text-[#F1F5F2] whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {historyNotice && (
              <p role="status" className="text-xs text-[#86EFAC] mt-2">
                {historyNotice}
              </p>
            )}
          </div>

          {setupError && (
            <p role="alert" className="text-sm text-[#FCA5A5] bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2.5">
              {setupError}
            </p>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/[0.06]">
            <p className="text-xs text-[#6E7B73]">
              Recreational scores only &middot; No monetary prizes
            </p>
            <button
              type="button"
              onClick={startQuiz}
              disabled={availableMatchingCount === 0}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Start Quiz
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'playing' && session && currentQuestion) {
    const total = session.questionIds.length;
    const progressPct = Math.round(((session.currentIndex + (lastRecord ? 1 : 0)) / total) * 100);
    const isLast = session.currentIndex + 1 >= total;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        {/* Session top bar */}
        <div className="flex items-center justify-between gap-4 mb-3 text-sm">
          <span className="font-mono tabular-nums text-[#C4CFC8]">
            Question {session.currentIndex + 1} / {total}
          </span>
          <div className="flex items-center gap-5 font-mono tabular-nums">
            <span className="text-[#9BA8A0]">
              Streak <strong className="text-[#F1F5F2]">{session.currentStreak}</strong>
            </span>
            <span className="text-[#22C55E] font-semibold">
              {session.score} pts
            </span>
          </div>
        </div>

        {/* Progress track */}
        <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden mb-4">
          <div
            className="h-full bg-[#22C55E] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {recycledInSession > 0 && (
          <p className="text-xs text-[#9BA8A0] mb-5">
            All fresh questions in this filter have been played — {recycledInSession} earlier{' '}
            {recycledInSession === 1 ? 'question is' : 'questions are'} mixed into this round.
          </p>
        )}
        {recycledInSession === 0 && <div className="mb-4" />}

        {/* Question surface */}
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 sm:p-8">
          <p className="text-xs text-[#9BA8A0] mb-3 capitalize">
            {categoryNameFor(currentQuestion.categoryId)} &middot; {currentQuestion.difficulty}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F5F2] leading-tight mb-7">
            {currentQuestion.text}
          </h1>

          <div className="grid grid-cols-1 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const optionIdx = idx as 0 | 1 | 2 | 3;
              const isSelected = lastRecord?.selectedIndex === optionIdx;
              const isCorrect = currentQuestion.correctIndex === optionIdx;

              let btnStyle =
                'bg-[#141C18] hover:bg-[#1B2520] border-white/[0.1] text-[#F1F5F2]';
              if (lastRecord) {
                if (isCorrect) {
                  btnStyle = 'bg-[#22C55E]/15 border-[#22C55E] text-[#F1F5F2]';
                } else if (isSelected && !isCorrect) {
                  btnStyle = 'bg-red-500/15 border-red-400/70 text-[#F1F5F2]';
                } else {
                  btnStyle = 'bg-[#141C18]/60 border-white/[0.06] text-[#9BA8A0]';
                }
              }

              return (
                <button
                  key={optionIdx}
                  type="button"
                  disabled={Boolean(lastRecord)}
                  onClick={() => handleSelectOption(optionIdx)}
                  className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors flex items-center justify-between gap-4 disabled:cursor-default ${btnStyle}`}
                >
                  <span className="flex items-center gap-3.5 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-black/30 border border-white/[0.1] flex items-center justify-center font-mono text-xs font-semibold shrink-0">
                      {LETTERS[optionIdx]}
                    </span>
                    <span className="text-sm sm:text-base font-medium leading-snug">{opt}</span>
                  </span>
                  {lastRecord && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0" aria-label="Correct answer" />
                  )}
                  {lastRecord && isSelected && !isCorrect && (
                    <XCircle className="w-5 h-5 text-red-400 shrink-0" aria-label="Incorrect answer" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback & Explanation */}
          {lastRecord && (
            <div className="mt-6 pt-6 border-t border-white/[0.08]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div>
                  <p
                    className={`text-sm font-semibold ${
                      lastRecord.isCorrect ? 'text-[#22C55E]' : 'text-red-400'
                    }`}
                  >
                    {lastRecord.isCorrect
                      ? `Correct — +${POINTS_PER_CORRECT} points`
                      : `Incorrect — 0 points (Answer: ${LETTERS[lastRecord.correctIndex]})`}
                  </p>
                  <p className="text-sm text-[#C4CFC8] mt-1.5 leading-relaxed">
                    {lastRecord.explanation}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleAdvance()}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  {isLast ? 'View Results' : 'Next Question'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-xs text-[#6E7B73] text-center mt-4">
          Tip: Press A, B, C, or D to answer, and Enter for the next question.
        </p>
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 sm:p-10">
          <p className="text-xs font-semibold text-[#22C55E] tracking-wider uppercase mb-2">
            Full Time
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight mb-2">
            Quiz Complete
          </h1>
          <p className="text-sm text-[#9BA8A0] mb-8">
            {categoryNameFor(session.categoryId)} &middot; {total} questions
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-y border-white/[0.08] mb-8">
            <div>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#22C55E]">
                {session.score}
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Points earned</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
                {correctCount}/{total}
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Correct answers</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
                {accuracy}%
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">Accuracy</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
                +{summaryXp}
              </p>
              <p className="text-xs text-[#9BA8A0] mt-1">XP gained</p>
            </div>
          </div>

          {/* Level progress */}
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-[#F1F5F2]">
                Level {lvlInfo.level} &middot; {lvlInfo.title}
              </span>
              <span className="font-mono tabular-nums text-[#9BA8A0]">
                {lvlInfo.nextMinXp ? `${lvlInfo.currentXp} / ${lvlInfo.nextMinXp} XP` : `${lvlInfo.currentXp} XP (Max)`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-[#22C55E] transition-all duration-300"
                style={{ width: `${lvlInfo.progressPct}%` }}
              />
            </div>
          </div>

          {/* Newly unlocked badges */}
          {unlockedBadges.length > 0 && (
            <div className="mb-8 p-4 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30">
              <p className="text-xs font-semibold text-[#22C55E] mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4" aria-hidden="true" />
                Achievement Badges Unlocked
              </p>
              <ul className="space-y-1 text-sm text-[#F1F5F2]">
                {unlockedBadges.map((id) => {
                  const badge = badges.find((b) => b.id === id);
                  return (
                    <li key={id}>
                      <strong>{badge?.name ?? id}</strong> —{' '}
                      <span className="text-[#C4CFC8]">{badge?.description}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Save status message */}
          <p className="text-sm text-[#9BA8A0] mb-8">
            {saving ? 'Saving your result to the leaderboard...' : saveNote}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Play Again
            </button>
            <button
              type="button"
              onClick={() => navigate('leaderboard')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-[#F1F5F2] font-semibold text-sm transition-colors"
            >
              <Trophy className="w-4 h-4 text-[#EAB308]" aria-hidden="true" />
              Leaderboard
            </button>
            {!isSignedIn && (
              <button
                type="button"
                onClick={() => navigate('login')}
                className="text-sm font-semibold text-[#22C55E] hover:text-[#4ADE80] px-2 py-2"
              >
                Sign in to save scores &rarr;
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
