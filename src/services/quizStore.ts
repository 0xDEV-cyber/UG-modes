import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import {
  ALL_SEED_QUESTIONS,
  DEMO_LEADERBOARD_PROFILES,
  SEED_BADGES,
  SEED_CATEGORIES,
  SEED_LEVELS,
} from '../engine/seedData';
import {
  applyAttemptToProfile,
  sanitizeSlug,
} from '../engine/quizEngine';
import type {
  BadgeDefinition,
  Category,
  LevelDefinition,
  PrivateUser,
  PublicProfile,
  Question,
  QuizAttempt,
} from '../engine/types';
import { db, handleFirestoreError, OperationType } from './firebase';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

function mapCategory(data: DocumentData): Category {
  return {
    id: String(data.id),
    name: String(data.name),
    shortName: String(data.shortName),
    description: String(data.description),
    isActive: Boolean(data.isActive),
    sortOrder: Number(data.sortOrder ?? 0),
  };
}

function mapQuestion(data: DocumentData): Question {
  const opts = Array.isArray(data.options) ? data.options : ['', '', '', ''];
  return {
    id: String(data.id),
    categoryId: String(data.categoryId),
    text: String(data.text),
    options: [
      String(opts[0] ?? ''),
      String(opts[1] ?? ''),
      String(opts[2] ?? ''),
      String(opts[3] ?? ''),
    ],
    correctIndex: Number(data.correctIndex ?? 0) as 0 | 1 | 2 | 3,
    difficulty: (data.difficulty === 'easy' || data.difficulty === 'hard'
      ? data.difficulty
      : 'medium'),
    explanation: String(data.explanation),
    isActive: Boolean(data.isActive),
  };
}

function mapPublicProfile(data: DocumentData): PublicProfile {
  return {
    uid: String(data.uid),
    username: String(data.username),
    displayName: String(data.displayName),
    favoriteClub: typeof data.favoriteClub === 'string' ? data.favoriteClub : '',
    bio: typeof data.bio === 'string' ? data.bio : '',
    showUsernamePublicly: data.showUsernamePublicly !== false,
    totalPoints: Number(data.totalPoints ?? 0),
    weeklyPoints: Number(data.weeklyPoints ?? 0),
    monthlyPoints: Number(data.monthlyPoints ?? 0),
    xp: Number(data.xp ?? 0),
    level: Number(data.level ?? 1),
    quizzesCompleted: Number(data.quizzesCompleted ?? 0),
    correctAnswers: Number(data.correctAnswers ?? 0),
    totalAnswered: Number(data.totalAnswered ?? 0),
    bestStreak: Number(data.bestStreak ?? 0),
    categoryPoints:
      data.categoryPoints && typeof data.categoryPoints === 'object'
        ? (data.categoryPoints as Record<string, number>)
        : {},
    unlockedBadgeIds: Array.isArray(data.unlockedBadgeIds)
      ? data.unlockedBadgeIds.map(String)
      : [],
    createdAtIso: tsToIso(data.createdAt),
    updatedAtIso: tsToIso(data.updatedAt),
  };
}

function mapAttempt(data: DocumentData): QuizAttempt {
  return {
    id: String(data.id),
    uid: String(data.uid),
    categoryId: String(data.categoryId),
    difficulty: data.difficulty ?? 'all',
    questionIds: Array.isArray(data.questionIds) ? data.questionIds.map(String) : [],
    correctCount: Number(data.correctCount ?? 0),
    totalQuestions: Number(data.totalQuestions ?? 0),
    score: Number(data.score ?? 0),
    xpEarned: Number(data.xpEarned ?? 0),
    bestStreak: Number(data.bestStreak ?? 0),
    channel: data.channel === 'whatsapp' ? 'whatsapp' : 'web',
    status: 'completed',
    weekKey: String(data.weekKey ?? ''),
    monthKey: String(data.monthKey ?? ''),
    createdAtIso: tsToIso(data.createdAt),
  };
}

function mapPrivateUser(data: DocumentData, fallbackEmail = ''): PrivateUser {
  return {
    uid: String(data.uid),
    email: typeof data.email === 'string' ? data.email : fallbackEmail,
    phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : undefined,
    displayName: String(data.displayName),
    username: String(data.username),
    role: data.role === 'admin' ? 'admin' : 'player',
    createdAtIso: tsToIso(data.createdAt),
  };
}

const BOOTSTRAP_ADMIN_EMAIL = 'arigyewisdom7@gmail.com';

export async function checkIsAdmin(
  uid: string,
  email?: string | null,
  emailVerified = false
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    return true;
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = includeInactive
      ? query(collection(db, path), orderBy('sortOrder', 'asc'), limit(50))
      : query(collection(db, path), where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCategory(d.data()))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return [];
  }
}

export async function fetchQuestions(includeInactive = false): Promise<Question[]> {
  const path = 'questions';
  try {
    const q = includeInactive
      ? query(collection(db, path), limit(500))
      : query(collection(db, path), where('isActive', '==', true), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapQuestion(d.data()));
  } catch {
    return [];
  }
}

export async function fetchLevels(): Promise<LevelDefinition[]> {
  const path = 'levels';
  try {
    const q = query(collection(db, path), where('level', '>=', 1), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id),
          level: Number(data.level),
          title: String(data.title),
          minXp: Number(data.minXp),
        };
      })
      .sort((a, b) => a.level - b.level);
  } catch {
    return [];
  }
}

export async function fetchBadges(): Promise<BadgeDefinition[]> {
  const path = 'badges';
  try {
    const q = query(collection(db, path), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        name: String(data.name),
        description: String(data.description),
        criteria: String(data.criteria),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchPublicProfiles(): Promise<PublicProfile[]> {
  const path = 'publicProfiles';
  try {
    // Explicit >= 0 predicate satisfies hardened list rule
    const q = query(
      collection(db, path),
      where('totalPoints', '>=', 0),
      orderBy('totalPoints', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPublicProfile(d.data()));
  } catch (error) {
    console.warn('Could not fetch public leaderboard profiles:', error);
    return [];
  }
}

export async function isUsernameAvailable(username: string, currentUid?: string): Promise<boolean> {
  const key = username.trim().toLowerCase();
  if (!key) return false;
  const path = `usernames/${key}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', key));
    if (!snap.exists()) return true;
    const data = snap.data();
    return Boolean(currentUid && data.uid === currentUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadPlayerAccount(
  uid: string,
  emailFallback = ''
): Promise<{ privateUser: PrivateUser | null; profile: PublicProfile | null }> {
  try {
    const [uSnap, pSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'publicProfiles', uid)),
    ]);
    return {
      privateUser: uSnap.exists() ? mapPrivateUser(uSnap.data(), emailFallback) : null,
      profile: pSnap.exists() ? mapPublicProfile(pSnap.data()) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function ensureEmailPlayerAccount(params: {
  uid: string;
  email: string;
  username?: string;
  displayName?: string;
  isAdmin: boolean;
}): Promise<{
  privateUser: PrivateUser;
  profile: PublicProfile;
  isNewAccount: boolean;
}> {
  const { uid, email, isAdmin } = params;
  const existing = await loadPlayerAccount(uid, email);

  // Returning player: preserve all existing scores, levels, badges, and progress!
  if (existing.privateUser && existing.profile) {
    return {
      privateUser: {
        ...existing.privateUser,
        email: existing.privateUser.email || email,
        role: isAdmin ? 'admin' : existing.privateUser.role,
      },
      profile: existing.profile,
      isNewAccount: false,
    };
  }

  // Partial legacy account: preserve existing public profile and create missing private user doc
  if (!existing.privateUser && existing.profile) {
    const safeUsername = existing.profile.username;
    const safeDisplay = existing.profile.displayName;
    try {
      await setDoc(doc(db, 'users', uid), {
        uid,
        email,
        displayName: safeDisplay,
        username: safeUsername,
        role: 'player',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
    return {
      privateUser: {
        uid,
        email,
        displayName: safeDisplay,
        username: safeUsername,
        role: isAdmin ? 'admin' : 'player',
        createdAtIso: new Date().toISOString(),
      },
      profile: existing.profile,
      isNewAccount: false,
    };
  }

  // New player account: enforce unique username reservation before writing docs
  const requestedUsername = (params.username ?? '').trim();
  const emailPrefix = email.split('@')[0] ?? 'player';
  const baseSlug = sanitizeSlug(requestedUsername || emailPrefix, 'player').slice(0, 24);
  let chosenUsername = baseSlug.length >= 2 ? baseSlug : `player_${uid.slice(0, 4)}`;

  if (requestedUsername) {
    const available = await isUsernameAvailable(chosenUsername, uid);
    if (!available) {
      throw new Error('That username is already taken. Choose a different username.');
    }
  } else {
    let available = await isUsernameAvailable(chosenUsername, uid);
    let suffix = 1;
    while (!available && suffix <= 20) {
      const candidate = `${baseSlug.slice(0, 18)}_${Math.floor(100 + Math.random() * 899)}`;
      available = await isUsernameAvailable(candidate, uid);
      if (available) chosenUsername = candidate;
      suffix += 1;
    }
  }

  const displayName = (params.displayName?.trim() || chosenUsername).slice(0, 80);
  const usernameLower = chosenUsername.toLowerCase();

  try {
    const batch = writeBatch(db);
    // 1. Atomic username claim (non-PII)
    batch.set(doc(db, 'usernames', usernameLower), {
      uid,
      username: chosenUsername,
      createdAt: serverTimestamp(),
    });
    // 2. Private user record (email strictly isolated here)
    batch.set(doc(db, 'users', uid), {
      uid,
      email,
      displayName,
      username: chosenUsername,
      role: 'player',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // 3. Public non-PII profile for leaderboards
    batch.set(doc(db, 'publicProfiles', uid), {
      uid,
      username: chosenUsername,
      displayName,
      favoriteClub: '',
      bio: '',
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  const nowIso = new Date().toISOString();
  return {
    privateUser: {
      uid,
      email,
      displayName,
      username: chosenUsername,
      role: isAdmin ? 'admin' : 'player',
      createdAtIso: nowIso,
    },
    profile: {
      uid,
      username: chosenUsername,
      displayName,
      favoriteClub: '',
      bio: '',
      showUsernamePublicly: true,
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
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    },
    isNewAccount: true,
  };
}

export async function updatePlayerProfileMeta(params: {
  uid: string;
  currentUsername: string;
  username: string;
  displayName: string;
  favoriteClub: string;
  bio: string;
  showUsernamePublicly: boolean;
}): Promise<void> {
  const { uid, currentUsername } = params;
  const nextUsername = params.username.trim();
  const nextDisplayName = params.displayName.trim().slice(0, 80);
  const nextClub = params.favoriteClub.trim().slice(0, 60);
  const nextBio = params.bio.trim().slice(0, 240);
  const nextVisible = Boolean(params.showUsernamePublicly);
  const changingUsername = nextUsername.toLowerCase() !== currentUsername.toLowerCase();

  if (changingUsername) {
    const available = await isUsernameAvailable(nextUsername, uid);
    if (!available) {
      throw new Error('That username is already taken by another player.');
    }
  }

  const path = `publicProfiles/${uid}`;
  try {
    const batch = writeBatch(db);
    if (changingUsername) {
      batch.set(doc(db, 'usernames', nextUsername.toLowerCase()), {
        uid,
        username: nextUsername,
        createdAt: serverTimestamp(),
      });
      if (currentUsername) {
        batch.delete(doc(db, 'usernames', currentUsername.toLowerCase()));
      }
    }
    batch.update(doc(db, 'users', uid), {
      username: nextUsername,
      displayName: nextDisplayName,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', uid), {
      username: nextUsername,
      displayName: nextDisplayName,
      favoriteClub: nextClub,
      bio: nextBio,
      showUsernamePublicly: nextVisible,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserAttempts(uid: string): Promise<QuizAttempt[]> {
  const path = 'quizAttempts';
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAttempt(d.data()));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(collection(db, path), where('uid', '==', uid), limit(50));
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d) => mapAttempt(d.data()))
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      } catch (e2) {
        handleFirestoreError(e2, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function persistCompletedAttempt(params: {
  uid: string;
  attempt: QuizAttempt;
  currentProfile: PublicProfile;
  categoryScoreBreakdown: Record<string, number>;
  levels: LevelDefinition[];
  badges: BadgeDefinition[];
}): Promise<{
  alreadySubmitted: boolean;
  updatedProfile: PublicProfile;
  newlyUnlockedBadgeIds: string[];
}> {
  const { uid, attempt, currentProfile, categoryScoreBreakdown, levels, badges } = params;
  const attemptRef = doc(db, 'quizAttempts', attempt.id);
  const existing = await getDoc(attemptRef);

  if (existing.exists()) {
    return {
      alreadySubmitted: true,
      updatedProfile: currentProfile,
      newlyUnlockedBadgeIds: [],
    };
  }

  const { updatedProfile, newlyUnlockedBadgeIds } = applyAttemptToProfile(
    currentProfile,
    attempt,
    levels,
    badges,
    categoryScoreBreakdown
  );

  try {
    const batch = writeBatch(db);
    batch.set(attemptRef, {
      id: attempt.id,
      uid,
      categoryId: attempt.categoryId,
      difficulty: attempt.difficulty,
      questionIds: attempt.questionIds,
      correctCount: attempt.correctCount,
      totalQuestions: attempt.totalQuestions,
      score: attempt.score,
      xpEarned: attempt.xpEarned,
      bestStreak: attempt.bestStreak,
      channel: attempt.channel,
      status: 'completed',
      weekKey: attempt.weekKey,
      monthKey: attempt.monthKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'publicProfiles', uid), {
      totalPoints: updatedProfile.totalPoints,
      weeklyPoints: updatedProfile.weeklyPoints,
      monthlyPoints: updatedProfile.monthlyPoints,
      xp: updatedProfile.xp,
      level: updatedProfile.level,
      quizzesCompleted: updatedProfile.quizzesCompleted,
      correctAnswers: updatedProfile.correctAnswers,
      totalAnswered: updatedProfile.totalAnswered,
      bestStreak: updatedProfile.bestStreak,
      categoryPoints: updatedProfile.categoryPoints,
      unlockedBadgeIds: updatedProfile.unlockedBadgeIds,
      updatedAt: serverTimestamp(),
    });

    for (const badgeId of newlyUnlockedBadgeIds) {
      batch.set(doc(db, 'playerAchievements', `${uid}_${badgeId}`), {
        uid,
        badgeId,
        unlockedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quizAttempts/${attempt.id}`);
  }

  return {
    alreadySubmitted: false,
    updatedProfile,
    newlyUnlockedBadgeIds,
  };
}

// ---- Admin Operations ----

export async function adminFetchAllAttempts(): Promise<QuizAttempt[]> {
  const path = 'quizAttempts';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAttempt(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSaveCategory(category: Category, isNew: boolean): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    const ref = doc(db, 'categories', category.id);
    if (isNew) {
      await setDoc(ref, {
        id: category.id,
        name: category.name.trim(),
        shortName: category.shortName.trim(),
        description: category.description.trim(),
        isActive: category.isActive,
        sortOrder: category.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: category.name.trim(),
        shortName: category.shortName.trim(),
        description: category.description.trim(),
        isActive: category.isActive,
        sortOrder: category.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveQuestion(question: Question, isNew: boolean): Promise<void> {
  const path = `questions/${question.id}`;
  try {
    const ref = doc(db, 'questions', question.id);
    if (isNew) {
      await setDoc(ref, {
        id: question.id,
        categoryId: question.categoryId,
        text: question.text.trim(),
        options: question.options.map((o) => o.trim()),
        correctIndex: question.correctIndex,
        difficulty: question.difficulty,
        explanation: question.explanation.trim(),
        isActive: question.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        categoryId: question.categoryId,
        text: question.text.trim(),
        options: question.options.map((o) => o.trim()),
        correctIndex: question.correctIndex,
        difficulty: question.difficulty,
        explanation: question.explanation.trim(),
        isActive: question.isActive,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminToggleQuestionActive(
  questionId: string,
  isActive: boolean
): Promise<void> {
  const path = `questions/${questionId}`;
  try {
    await updateDoc(doc(db, 'questions', questionId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteQuestion(questionId: string): Promise<void> {
  const path = `questions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'questions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const QUESTION_BATCH_SIZE = 100;

export async function adminAutoAddQuestions(missingQuestions: Question[]): Promise<number> {
  if (missingQuestions.length === 0) return 0;
  try {
    let added = 0;
    for (let i = 0; i < missingQuestions.length; i += QUESTION_BATCH_SIZE) {
      const chunk = missingQuestions.slice(i, i + QUESTION_BATCH_SIZE);
      const batch = writeBatch(db);
      for (const q of chunk) {
        batch.set(doc(db, 'questions', q.id), {
          id: q.id,
          categoryId: q.categoryId,
          text: q.text.trim(),
          options: q.options.map((o) => o.trim()),
          correctIndex: q.correctIndex,
          difficulty: q.difficulty,
          explanation: q.explanation.trim(),
          isActive: q.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      added += chunk.length;
    }
    return added;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'questions/autoAdd');
  }
}

export async function adminSeedCatalogToFirestore(): Promise<void> {
  try {
    const batch1 = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const lvl of SEED_LEVELS) {
      batch1.set(doc(db, 'levels', lvl.id), lvl);
    }
    for (const bdg of SEED_BADGES) {
      batch1.set(doc(db, 'badges', bdg.id), bdg);
    }
    for (const demo of DEMO_LEADERBOARD_PROFILES) {
      batch1.set(doc(db, 'publicProfiles', demo.uid), {
        ...demo,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    await adminAutoAddQuestions(ALL_SEED_QUESTIONS);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedCatalog');
  }
}
