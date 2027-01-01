import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAttemptToProfile,
  advanceSession,
  calculateLevel,
  computeCategoryPointsFromSession,
  createQuizSession,
  finalizeSession,
  rankLeaderboard,
  submitAnswer,
  validateQuestionInput,
  validateUsername,
} from './quizEngine';
import { SEED_BADGES, SEED_LEVELS, SEED_QUESTIONS } from './seedData';
import type { PublicProfile } from './types';

function makeBaseProfile(): PublicProfile {
  return {
    uid: 'user-1',
    username: 'test_striker',
    displayName: 'Test Striker',
    totalPoints: 0,
    weeklyPoints: 0,
    monthlyPoints: 0,
    xp: 0,
    level: 1,
    quizzesCompleted: 0,
    correctAnswers: 0,
    totalAnswered: 0,
    bestStreak: 0,
    categoryPoints: {},
    unlockedBadgeIds: [],
    createdAtIso: '2027-01-01T00:00:00.000Z',
    updatedAtIso: '2027-01-01T00:00:00.000Z',
  };
}

test('awards 10 points for correct answer and 0 for incorrect', () => {
  const session = createQuizSession({
    sessionId: 'sess-1',
    categoryId: 'ugandan-football',
    difficulty: 'all',
    count: 2,
    questions: SEED_QUESTIONS,
    rng: () => 0.1,
  });

  const q1 = SEED_QUESTIONS.find((q) => q.id === session.questionIds[0])!;
  const q2 = SEED_QUESTIONS.find((q) => q.id === session.questionIds[1])!;

  const r1 = submitAnswer(session, q1, q1.correctIndex);
  assert.equal(r1.duplicate, false);
  assert.equal(r1.record.pointsAwarded, 10);
  assert.equal(r1.session.score, 10);

  const wrongIdx = ((q2.correctIndex + 1) % 4) as 0 | 1 | 2 | 3;
  const r2 = submitAnswer(r1.session, q2, wrongIdx);
  assert.equal(r2.duplicate, false);
  assert.equal(r2.record.pointsAwarded, 0);
  assert.equal(r2.session.score, 10);
});

test('prevents duplicate scoring from repeated submissions', () => {
  const session = createQuizSession({
    sessionId: 'sess-dup',
    categoryId: 'fifa-world-cup',
    difficulty: 'all',
    count: 3,
    questions: SEED_QUESTIONS,
    rng: () => 0.25,
  });
  const q1 = SEED_QUESTIONS.find((q) => q.id === session.questionIds[0])!;

  const first = submitAnswer(session, q1, q1.correctIndex);
  const second = submitAnswer(first.session, q1, q1.correctIndex);

  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.equal(second.session.score, 10);
  assert.equal(Object.keys(second.session.answers).length, 1);
});

test('computes level progression and unlocks achievement badges', () => {
  let session = createQuizSession({
    sessionId: 'sess-clean',
    categoryId: 'ugandan-football',
    difficulty: 'all',
    count: 5,
    questions: SEED_QUESTIONS,
    rng: () => 0.4,
  });

  const qById = Object.fromEntries(SEED_QUESTIONS.map((q) => [q.id, q]));
  for (const qId of session.questionIds) {
    const q = qById[qId];
    const res = submitAnswer(session, q, q.correctIndex);
    session = advanceSession(res.session);
  }

  assert.equal(session.completed, true);
  assert.equal(session.score, 50);

  const attempt = finalizeSession(session, 'user-1');
  const catPoints = computeCategoryPointsFromSession(session, qById);
  const { updatedProfile, newlyUnlockedBadgeIds } = applyAttemptToProfile(
    makeBaseProfile(),
    attempt,
    SEED_LEVELS,
    SEED_BADGES,
    catPoints
  );

  assert.equal(updatedProfile.totalPoints, 50);
  assert.equal(updatedProfile.level, 2);
  assert.ok(newlyUnlockedBadgeIds.includes('first-kick'));
  assert.ok(newlyUnlockedBadgeIds.includes('hat-trick'));
  assert.ok(newlyUnlockedBadgeIds.includes('clean-sheet'));
  assert.ok(newlyUnlockedBadgeIds.includes('cranes-supporter'));

  const lvlInfo = calculateLevel(120, SEED_LEVELS);
  assert.equal(lvlInfo.level, 2);
  assert.equal(lvlInfo.title, 'Grassroots Regular');
});

test('ranks leaderboards accurately by scope and category', () => {
  const p1: PublicProfile = {
    ...makeBaseProfile(),
    uid: 'p1',
    username: 'alpha',
    totalPoints: 100,
    weeklyPoints: 20,
    monthlyPoints: 50,
    categoryPoints: { afcon: 80 },
  };
  const p2: PublicProfile = {
    ...makeBaseProfile(),
    uid: 'p2',
    username: 'beta',
    totalPoints: 70,
    weeklyPoints: 60,
    monthlyPoints: 70,
    categoryPoints: { afcon: 30 },
  };

  assert.equal(rankLeaderboard([p1, p2], 'global')[0].uid, 'p1');
  assert.equal(rankLeaderboard([p1, p2], 'weekly')[0].uid, 'p2');
  assert.equal(rankLeaderboard([p1, p2], 'monthly')[0].uid, 'p2');
  assert.equal(rankLeaderboard([p1, p2], 'category', 'afcon')[0].uid, 'p1');
});

test('validates usernames and question creation inputs', () => {
  assert.equal(validateUsername('ug_striker'), null);
  assert.ok(validateUsername('bad name!') !== null);
  assert.ok(
    validateQuestionInput({
      text: 'Short?',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      categoryId: 'afcon',
      difficulty: 'easy',
      explanation: 'Valid explanation text.',
    }) !== null
  );
  assert.equal(
    validateQuestionInput({
      text: 'Which team won the 2023 AFCON final in Abidjan?',
      options: ['Nigeria', 'Ivory Coast', 'Senegal', 'Morocco'],
      correctIndex: 1,
      categoryId: 'afcon',
      difficulty: 'easy',
      explanation: 'Host nation Ivory Coast defeated Nigeria 2-1 in the final.',
    }),
    null
  );
});
