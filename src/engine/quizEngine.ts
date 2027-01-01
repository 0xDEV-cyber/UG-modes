import type {
  AnswerRecord,
  BadgeDefinition,
  Channel,
  LeaderboardRow,
  LeaderboardScope,
  LevelDefinition,
  LevelProgress,
  PublicProfile,
  Question,
  QuizAttempt,
  QuizDifficultyFilter,
  QuizSession,
} from './types';

export const POINTS_PER_CORRECT = 10;
export const XP_PER_CORRECT = 20;
export const XP_PER_QUIZ_COMPLETE = 15;
export const XP_STREAK_BONUS = 5;

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{2,32}$/;

export function getWeekKey(date: Date = new Date()): string {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getMonthKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function sanitizeSlug(raw: string, fallback = 'item'): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function isValidEntityId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_PATTERN.test(id);
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (!USERNAME_PATTERN.test(trimmed)) {
    return 'Username must be 2–32 characters using only letters, numbers, underscores, or hyphens.';
  }
  return null;
}

export function validateQuestionInput(input: {
  text: string;
  options: string[];
  correctIndex: number;
  categoryId: string;
  difficulty: string;
  explanation: string;
}): string | null {
  if (!isValidEntityId(input.categoryId)) return 'Select a valid category.';
  const text = input.text.trim();
  if (text.length < 8 || text.length > 400) return 'Question text must be between 8 and 400 characters.';
  if (!Array.isArray(input.options) || input.options.length !== 4) return 'Provide exactly four answer options (A–D).';
  for (let i = 0; i < 4; i++) {
    const opt = (input.options[i] ?? '').trim();
    if (opt.length < 1 || opt.length > 160) return `Option ${String.fromCharCode(65 + i)} must be 1–160 characters.`;
  }
  if (!Number.isInteger(input.correctIndex) || input.correctIndex < 0 || input.correctIndex > 3) {
    return 'Correct answer must be A, B, C, or D.';
  }
  if (!['easy', 'medium', 'hard'].includes(input.difficulty)) return 'Choose a valid difficulty level.';
  const exp = input.explanation.trim();
  if (exp.length < 5 || exp.length > 500) return 'Explanation must be between 5 and 500 characters.';
  return null;
}

export function validateCategoryInput(input: {
  name: string;
  shortName: string;
  description: string;
}): string | null {
  const name = input.name.trim();
  const shortName = input.shortName.trim();
  const desc = input.description.trim();
  if (name.length < 2 || name.length > 80) return 'Category name must be 2–80 characters.';
  if (shortName.length < 2 || shortName.length > 32) return 'Short label must be 2–32 characters.';
  if (desc.length < 4 || desc.length > 260) return 'Description must be 4–260 characters.';
  return null;
}

export function shuffleItems<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeQuestionText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Merges a primary authoritative question list (e.g. Firestore admin records)
 * with built-in bank additions. Deduplicates by both question ID and normalized
 * question text so admin edits and deactivations always take precedence.
 */
export function mergeQuestionBanks(primary: Question[], additions: Question[]): Question[] {
  const result: Question[] = [];
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();

  for (const q of primary) {
    if (seenIds.has(q.id)) continue;
    seenIds.add(q.id);
    seenTexts.add(normalizeQuestionText(q.text));
    result.push(q);
  }

  for (const q of additions) {
    const norm = normalizeQuestionText(q.text);
    if (seenIds.has(q.id) || seenTexts.has(norm)) continue;
    seenIds.add(q.id);
    seenTexts.add(norm);
    result.push(q);
  }

  return result;
}

/**
 * Returns questions from `bank` that do not yet exist in `existing`
 * (checked by both ID and normalized question text).
 */
export function findMissingBankQuestions(existing: Question[], bank: Question[]): Question[] {
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();

  for (const q of existing) {
    seenIds.add(q.id);
    seenTexts.add(normalizeQuestionText(q.text));
  }

  return bank.filter((q) => {
    const norm = normalizeQuestionText(q.text);
    if (seenIds.has(q.id) || seenTexts.has(norm)) return false;
    seenIds.add(q.id);
    seenTexts.add(norm);
    return true;
  });
}

export function countFreshQuestions(
  questions: Question[],
  categoryId: string,
  difficulty: QuizDifficultyFilter,
  seenIds: Iterable<string>
): { totalActive: number; freshCount: number; seenCount: number } {
  const seenSet = seenIds instanceof Set ? seenIds : new Set(seenIds);
  let totalActive = 0;
  let freshCount = 0;

  for (const q of questions) {
    if (!q.isActive) continue;
    if (categoryId !== 'all' && q.categoryId !== categoryId) continue;
    if (difficulty !== 'all' && q.difficulty !== difficulty) continue;
    totalActive += 1;
    if (!seenSet.has(q.id)) freshCount += 1;
  }

  return {
    totalActive,
    freshCount,
    seenCount: totalActive - freshCount,
  };
}

export function createQuizSession(params: {
  sessionId: string;
  categoryId: string;
  difficulty: QuizDifficultyFilter;
  count: number;
  questions: Question[];
  excludeQuestionIds?: Iterable<string>;
  channel?: Channel;
  rng?: () => number;
  now?: Date;
}): QuizSession {
  const {
    sessionId,
    categoryId,
    difficulty,
    count,
    questions,
    excludeQuestionIds,
    channel = 'web',
    rng = Math.random,
    now = new Date(),
  } = params;

  const uniqueEligible: Question[] = [];
  const seenIdsInPool = new Set<string>();

  for (const q of questions) {
    if (!q.isActive) continue;
    if (categoryId !== 'all' && q.categoryId !== categoryId) continue;
    if (difficulty !== 'all' && q.difficulty !== difficulty) continue;
    if (seenIdsInPool.has(q.id)) continue;
    seenIdsInPool.add(q.id);
    uniqueEligible.push(q);
  }

  const excludedSet = excludeQuestionIds
    ? excludeQuestionIds instanceof Set
      ? excludeQuestionIds
      : new Set(excludeQuestionIds)
    : new Set<string>();

  const unseen = uniqueEligible.filter((q) => !excludedSet.has(q.id));
  const previouslySeen = uniqueEligible.filter((q) => excludedSet.has(q.id));

  // Prioritize unseen questions first; recycle older questions only when unseen pool is exhausted
  const prioritized = [...shuffleItems(unseen, rng), ...shuffleItems(previouslySeen, rng)];
  const clampedCount = Math.max(1, Math.min(20, count, prioritized.length));
  const selected = prioritized.slice(0, clampedCount);

  return {
    sessionId,
    categoryId,
    difficulty,
    channel,
    questionIds: selected.map((q) => q.id),
    answers: {},
    currentIndex: 0,
    currentStreak: 0,
    bestStreak: 0,
    score: 0,
    startedAtIso: now.toISOString(),
    completed: false,
  };
}

/**
 * Evaluates a single multiple-choice answer.
 * Strictly prevents duplicate scoring: if question.id was already answered
 * inside this session, the session is returned unchanged.
 */
export function submitAnswer(
  session: QuizSession,
  question: Question,
  selectedIndex: 0 | 1 | 2 | 3
): { session: QuizSession; record: AnswerRecord; duplicate: boolean } {
  if (session.completed || !session.questionIds.includes(question.id)) {
    const existing = session.answers[question.id];
    if (existing) {
      return { session, record: existing, duplicate: true };
    }
    throw new Error('Question is not part of this active quiz session.');
  }

  // Prevent duplicate scoring from repeated submissions
  if (session.answers[question.id]) {
    return { session, record: session.answers[question.id], duplicate: true };
  }

  const isCorrect = selectedIndex === question.correctIndex;
  const pointsAwarded: 0 | 10 = isCorrect ? POINTS_PER_CORRECT : 0;
  const record: AnswerRecord = {
    questionId: question.id,
    selectedIndex,
    isCorrect,
    pointsAwarded,
    correctIndex: question.correctIndex,
    explanation: question.explanation,
  };

  const nextStreak = isCorrect ? session.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(session.bestStreak, nextStreak);
  const nextAnswers = { ...session.answers, [question.id]: record };

  return {
    duplicate: false,
    record,
    session: {
      ...session,
      answers: nextAnswers,
      currentStreak: nextStreak,
      bestStreak: nextBestStreak,
      score: session.score + pointsAwarded,
    },
  };
}

export function advanceSession(session: QuizSession): QuizSession {
  const nextIndex = session.currentIndex + 1;
  const isComplete = nextIndex >= session.questionIds.length;
  return {
    ...session,
    currentIndex: isComplete ? session.questionIds.length - 1 : nextIndex,
    completed: isComplete,
  };
}

export function finalizeSession(
  session: QuizSession,
  uid: string,
  now: Date = new Date()
): QuizAttempt {
  const records = Object.values(session.answers);
  const correctCount = records.filter((r) => r.isCorrect).length;
  const totalQuestions = session.questionIds.length;
  const score = correctCount * POINTS_PER_CORRECT;
  const streakBonus = session.bestStreak >= 3 ? session.bestStreak * XP_STREAK_BONUS : 0;
  const xpEarned = correctCount * XP_PER_CORRECT + XP_PER_QUIZ_COMPLETE + streakBonus;

  return {
    id: `${uid}_${session.sessionId}`.slice(0, 128),
    uid,
    categoryId: session.categoryId,
    difficulty: session.difficulty,
    questionIds: session.questionIds,
    correctCount,
    totalQuestions,
    score,
    xpEarned,
    bestStreak: session.bestStreak,
    channel: session.channel,
    status: 'completed',
    weekKey: getWeekKey(now),
    monthKey: getMonthKey(now),
    createdAtIso: now.toISOString(),
  };
}

export function calculateLevel(xp: number, levels: LevelDefinition[]): LevelProgress {
  const sorted = [...levels].sort((a, b) => a.minXp - b.minXp);
  const safeXp = Math.max(0, xp);
  let current = sorted[0] ?? { id: 'lvl-1', level: 1, title: 'Academy Prospect', minXp: 0 };
  let next: LevelDefinition | null = null;

  for (let i = 0; i < sorted.length; i++) {
    if (safeXp >= sorted[i].minXp) {
      current = sorted[i];
      next = sorted[i + 1] ?? null;
    } else {
      break;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      currentXp: safeXp,
      currentMinXp: current.minXp,
      nextMinXp: null,
      progressPct: 100,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = Math.min(100, Math.max(0, Math.round(((safeXp - current.minXp) / span) * 100)));

  return {
    level: current.level,
    title: current.title,
    currentXp: safeXp,
    currentMinXp: current.minXp,
    nextMinXp: next.minXp,
    progressPct,
  };
}

export function evaluateNewBadges(
  profile: PublicProfile,
  attempt: QuizAttempt,
  badges: BadgeDefinition[]
): string[] {
  const unlocked = new Set(profile.unlockedBadgeIds);
  const newlyUnlocked: string[] = [];

  for (const badge of badges) {
    if (unlocked.has(badge.id)) continue;
    let earned = false;
    switch (badge.id) {
      case 'first-kick':
        earned = profile.quizzesCompleted >= 1;
        break;
      case 'hat-trick':
        earned = profile.bestStreak >= 3 || attempt.bestStreak >= 3;
        break;
      case 'clean-sheet':
        earned = attempt.totalQuestions >= 5 && attempt.correctCount === attempt.totalQuestions;
        break;
      case 'cranes-supporter':
        earned = (profile.categoryPoints['ugandan-football'] ?? 0) >= 40;
        break;
      case 'afcon-scholar':
        earned = (profile.categoryPoints['afcon'] ?? 0) >= 40;
        break;
      case 'ucl-nights':
        earned = (profile.categoryPoints['champions-league'] ?? 0) >= 40;
        break;
      case 'century-club':
        earned = profile.totalPoints >= 100;
        break;
      case 'quiz-veteran':
        earned = profile.quizzesCompleted >= 5;
        break;
      default:
        break;
    }
    if (earned) newlyUnlocked.push(badge.id);
  }

  return newlyUnlocked;
}

export function applyAttemptToProfile(
  profile: PublicProfile,
  attempt: QuizAttempt,
  levels: LevelDefinition[],
  badges: BadgeDefinition[],
  categoryBreakdown: Record<string, number>
): { updatedProfile: PublicProfile; newlyUnlockedBadgeIds: string[] } {
  const mergedCategoryPoints: Record<string, number> = { ...profile.categoryPoints };
  for (const [catId, pts] of Object.entries(categoryBreakdown)) {
    mergedCategoryPoints[catId] = (mergedCategoryPoints[catId] ?? 0) + pts;
  }

  const nextXp = profile.xp + attempt.xpEarned;
  const levelInfo = calculateLevel(nextXp, levels);

  const tentative: PublicProfile = {
    ...profile,
    totalPoints: profile.totalPoints + attempt.score,
    weeklyPoints: profile.weeklyPoints + attempt.score,
    monthlyPoints: profile.monthlyPoints + attempt.score,
    xp: nextXp,
    level: levelInfo.level,
    quizzesCompleted: profile.quizzesCompleted + 1,
    correctAnswers: profile.correctAnswers + attempt.correctCount,
    totalAnswered: profile.totalAnswered + attempt.totalQuestions,
    bestStreak: Math.max(profile.bestStreak, attempt.bestStreak),
    categoryPoints: mergedCategoryPoints,
    updatedAtIso: attempt.createdAtIso,
  };

  const newlyUnlockedBadgeIds = evaluateNewBadges(tentative, attempt, badges);
  return {
    newlyUnlockedBadgeIds,
    updatedProfile: {
      ...tentative,
      unlockedBadgeIds: [...tentative.unlockedBadgeIds, ...newlyUnlockedBadgeIds],
    },
  };
}

export function computeCategoryPointsFromSession(
  session: QuizSession,
  questionsById: Record<string, Question>
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const record of Object.values(session.answers)) {
    if (!record.isCorrect) continue;
    const q = questionsById[record.questionId];
    if (!q) continue;
    map[q.categoryId] = (map[q.categoryId] ?? 0) + record.pointsAwarded;
  }
  return map;
}

export function rankLeaderboard(
  profiles: PublicProfile[],
  scope: LeaderboardScope,
  categoryId?: string
): LeaderboardRow[] {
  const mapped = profiles.map((p) => {
    let points = p.totalPoints;
    if (scope === 'weekly') points = p.weeklyPoints;
    else if (scope === 'monthly') points = p.monthlyPoints;
    else if (scope === 'category' && categoryId) points = p.categoryPoints[categoryId] ?? 0;

    const accuracy = p.totalAnswered > 0 ? Math.round((p.correctAnswers / p.totalAnswered) * 100) : 0;
    const isHidden = p.showUsernamePublicly === false;

    return {
      uid: p.uid,
      username: isHidden ? 'hidden' : p.username,
      displayName: isHidden ? `Player #${p.uid.slice(0, 4).toUpperCase()}` : p.displayName,
      points,
      level: p.level,
      quizzesCompleted: p.quizzesCompleted,
      accuracy,
      usernameHidden: isHidden,
    };
  });

  mapped.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.level !== a.level) return b.level - a.level;
    return b.accuracy - a.accuracy;
  });

  return mapped.map((row, idx) => ({ rank: idx + 1, ...row }));
}
