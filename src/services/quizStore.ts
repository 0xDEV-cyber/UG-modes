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
} from 'firebase/firestore';
import {
  DEMO_LEADERBOARD_PROFILES,
  SEED_BADGES,
  SEED_CATEGORIES,
  SEED_LEVELS,
  SEED_QUESTIONS,
} from '../engine/seedData';
import type {
  BadgeDefinition,
  Category,
  LevelDefinition,
  PrivateUser,
  PublicProfile,
  Question,
  QuizAttempt,
} from '../engine/types';
import { sanitizeSlug } from '../engine/quizEngine';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function checkIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (emailVerified && email === BOOTSTRAP_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchCategories(includeInactive: boolean): Promise<Category[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'categories'), limit(50))
      : query(collection(db, 'categories'), where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return [...SEED_CATEGORIES];
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        shortName: String(data.shortName ?? ''),
        description: String(data.description ?? ''),
        isActive: Boolean(data.isActive),
        sortOrder: Number(data.sortOrder ?? 0),
      };
    });
    return items.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    console.warn('Using bundled categories catalog:', error);
    return [...SEED_CATEGORIES];
  }
}

export async function fetchQuestions(includeInactive: boolean): Promise<Question[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'questions'), limit(300))
      : query(collection(db, 'questions'), where('isActive', '==', true), limit(300));
    const snap = await getDocs(q);
    if (snap.empty) return [...SEED_QUESTIONS];
    return snap.docs.map((d) => {
      const data = d.data();
      const opts = Array.isArray(data.options) ? data.options.map(String) : ['', '', '', ''];
      return {
        id: String(data.id ?? d.id),
        categoryId: String(data.categoryId ?? 'fifa-world-cup'),
        text: String(data.text ?? ''),
        options: [opts[0] ?? '', opts[1] ?? '', opts[2] ?? '', opts[3] ?? ''] as [string, string, string, string],
        correctIndex: (Number(data.correctIndex ?? 0) as 0 | 1 | 2 | 3),
        difficulty: (data.difficulty === 'easy' || data.difficulty === 'medium' || data.difficulty === 'hard'
          ? data.difficulty
          : 'medium'),
        explanation: String(data.explanation ?? ''),
        isActive: Boolean(data.isActive),
      };
    });
  } catch (error) {
    console.warn('Using bundled verified questions catalog:', error);
    return [...SEED_QUESTIONS];
  }
}

export async function fetchLevels(): Promise<LevelDefinition[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'levels'), where('level', '>=', 1), orderBy('level', 'asc'), limit(30))
    );
    if (snap.empty) return [...SEED_LEVELS];
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          level: Number(data.level ?? 1),
          title: String(data.title ?? 'Player'),
          minXp: Number(data.minXp ?? 0),
        };
      })
      .sort((a, b) => a.level - b.level);
  } catch {
    return [...SEED_LEVELS];
  }
}

export async function fetchBadges(): Promise<BadgeDefinition[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'badges'), where('name', '!=', ''), limit(30))
    );
    if (snap.empty) return [...SEED_BADGES];
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        description: String(data.description ?? ''),
        criteria: String(data.criteria ?? ''),
      };
    });
  } catch {
    return [...SEED_BADGES];
  }
}

export async function fetchPublicProfiles(): Promise<PublicProfile[]> {
  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('totalPoints', '>=', 0),
      orderBy('totalPoints', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    const liveProfiles = snap.docs.map((d) => mapPublicProfile(d.id, d.data()));
    if (liveProfiles.length === 0) {
      return DEMO_LEADERBOARD_PROFILES.map((p) => ({
        ...p,
        createdAtIso: '2027-01-01T00:00:00.000Z',
        updatedAtIso: '2027-01-01T00:00:00.000Z',
      }));
    }
    return liveProfiles;
  } catch (error) {
    console.warn('Could not fetch live leaderboard profiles:', error);
    return DEMO_LEADERBOARD_PROFILES.map((p) => ({
      ...p,
      createdAtIso: '2027-01-01T00:00:00.000Z',
      updatedAtIso: '2027-01-01T00:00:00.000Z',
    }));
  }
}

function mapPublicProfile(docId: string, data: Record<string, unknown>): PublicProfile {
  return {
    uid: String(data.uid ?? docId),
    username: String(data.username ?? 'player'),
    displayName: String(data.displayName ?? 'Player'),
    favoriteClub: typeof data.favoriteClub === 'string' ? data.favoriteClub : '',
    bio: typeof data.bio === 'string' ? data.bio : '',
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

export async function loadPlayerAccount(uid: string): Promise<{
  privateUser: PrivateUser | null;
  profile: PublicProfile | null;
}> {
  try {
    const [uSnap, pSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'publicProfiles', uid)),
    ]);

    const privateUser: PrivateUser | null = uSnap.exists()
      ? {
          uid: String(uSnap.data().uid ?? uid),
          email: String(uSnap.data().email ?? ''),
          displayName: String(uSnap.data().displayName ?? ''),
          username: String(uSnap.data().username ?? ''),
          role: uSnap.data().role === 'admin' ? 'admin' : 'player',
          createdAtIso: tsToIso(uSnap.data().createdAt),
        }
      : null;

    const profile: PublicProfile | null = pSnap.exists()
      ? mapPublicProfile(pSnap.id, pSnap.data())
      : null;

    return { privateUser, profile };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function ensurePlayerAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  username?: string;
  isBootstrapAdmin: boolean;
}): Promise<{ privateUser: PrivateUser; profile: PublicProfile }> {
  const existing = await loadPlayerAccount(params.uid);
  if (existing.privateUser && existing.profile) {
    return { privateUser: existing.privateUser, profile: existing.profile };
  }

  const baseHandle = sanitizeSlug(
    params.username ?? params.displayName.split(' ')[0] ?? params.email.split('@')[0],
    `player_${params.uid.slice(0, 6)}`
  ).slice(0, 26);
  const safeUsername =
    params.username && params.username.length >= 2
      ? params.username
      : `${baseHandle}_${params.uid.slice(0, 4)}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);

  const safeDisplayName = params.displayName.trim().slice(0, 80) || 'Football Fan';
  const role: 'player' | 'admin' = params.isBootstrapAdmin ? 'admin' : 'player';

  const batch = writeBatch(db);
  if (!existing.privateUser) {
    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      email: params.email,
      displayName: safeDisplayName,
      username: safeUsername,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  if (!existing.profile) {
    batch.set(doc(db, 'publicProfiles', params.uid), {
      uid: params.uid,
      username: safeUsername,
      displayName: safeDisplayName,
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
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }

  const refreshed = await loadPlayerAccount(params.uid);
  return {
    privateUser: refreshed.privateUser!,
    profile: refreshed.profile!,
  };
}

export async function updatePlayerProfileMeta(params: {
  uid: string;
  username: string;
  displayName: string;
  favoriteClub: string;
  bio: string;
}): Promise<void> {
  const cleanName = params.displayName.trim().slice(0, 80);
  const cleanUser = params.username.trim().slice(0, 32);
  const cleanClub = params.favoriteClub.trim().slice(0, 60);
  const cleanBio = params.bio.trim().slice(0, 240);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.uid), {
      displayName: cleanName,
      username: cleanUser,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', params.uid), {
      displayName: cleanName,
      username: cleanUser,
      favoriteClub: cleanClub,
      bio: cleanBio,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${params.uid}`);
  }
}

export async function fetchUserAttempts(uid: string): Promise<QuizAttempt[]> {
  try {
    const q = query(
      collection(db, 'quizAttempts'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        uid: String(data.uid ?? uid),
        categoryId: String(data.categoryId ?? 'all'),
        difficulty: (data.difficulty as QuizAttempt['difficulty']) ?? 'all',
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
    });
  } catch (error) {
    console.warn('Could not load quiz history:', error);
    return [];
  }
}

export async function persistCompletedAttempt(params: {
  attempt: QuizAttempt;
  updatedProfile: PublicProfile;
  newlyUnlockedBadgeIds: string[];
}): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== params.attempt.uid) return false;

  const attemptRef = doc(db, 'quizAttempts', params.attempt.id);
  try {
    // Prevent duplicate scoring by checking attempt ID before committing
    const existing = await getDoc(attemptRef);
    if (existing.exists()) {
      return false;
    }

    const batch = writeBatch(db);
    batch.set(attemptRef, {
      id: params.attempt.id,
      uid: params.attempt.uid,
      categoryId: params.attempt.categoryId,
      difficulty: params.attempt.difficulty,
      questionIds: params.attempt.questionIds,
      correctCount: params.attempt.correctCount,
      totalQuestions: params.attempt.totalQuestions,
      score: params.attempt.score,
      xpEarned: params.attempt.xpEarned,
      bestStreak: params.attempt.bestStreak,
      channel: params.attempt.channel,
      status: 'completed',
      weekKey: params.attempt.weekKey,
      monthKey: params.attempt.monthKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'publicProfiles', uid), {
      totalPoints: params.updatedProfile.totalPoints,
      weeklyPoints: params.updatedProfile.weeklyPoints,
      monthlyPoints: params.updatedProfile.monthlyPoints,
      xp: params.updatedProfile.xp,
      level: params.updatedProfile.level,
      quizzesCompleted: params.updatedProfile.quizzesCompleted,
      correctAnswers: params.updatedProfile.correctAnswers,
      totalAnswered: params.updatedProfile.totalAnswered,
      bestStreak: params.updatedProfile.bestStreak,
      categoryPoints: params.updatedProfile.categoryPoints,
      unlockedBadgeIds: params.updatedProfile.unlockedBadgeIds,
      updatedAt: serverTimestamp(),
    });

    for (const badgeId of params.newlyUnlockedBadgeIds) {
      const achId = `${uid}_${badgeId}`.slice(0, 128);
      batch.set(doc(db, 'playerAchievements', achId), {
        uid,
        badgeId,
        unlockedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quizAttempts/${params.attempt.id}`);
  }
}

// ---- Admin Operations ----

export async function adminSaveQuestion(question: Question, isNew: boolean): Promise<void> {
  const ref = doc(db, 'questions', question.id);
  try {
    if (isNew) {
      await setDoc(ref, {
        ...question,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        categoryId: question.categoryId,
        text: question.text,
        options: question.options,
        correctIndex: question.correctIndex,
        difficulty: question.difficulty,
        explanation: question.explanation,
        isActive: question.isActive,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `questions/${question.id}`);
  }
}

export async function adminToggleQuestionActive(id: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'questions', id), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `questions/${id}`);
  }
}

export async function adminDeleteQuestion(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'questions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `questions/${id}`);
  }
}

export async function adminSaveCategory(category: Category, isNew: boolean): Promise<void> {
  const ref = doc(db, 'categories', category.id);
  try {
    if (isNew) {
      await setDoc(ref, {
        ...category,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: category.name,
        shortName: category.shortName,
        description: category.description,
        isActive: category.isActive,
        sortOrder: category.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `categories/${category.id}`);
  }
}

export async function adminDeleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

export async function adminSeedCatalogToFirestore(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const lvl of SEED_LEVELS) {
      batch.set(doc(db, 'levels', lvl.id), lvl);
    }
    for (const badge of SEED_BADGES) {
      batch.set(doc(db, 'badges', badge.id), badge);
    }
    await batch.commit();

    // Commit questions in one small batch (48 docs)
    const qBatch = writeBatch(db);
    for (const q of SEED_QUESTIONS) {
      qBatch.set(doc(db, 'questions', q.id), {
        ...q,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await qBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'catalog/seed');
  }
}

export async function adminFetchAllAttempts(): Promise<QuizAttempt[]> {
  try {
    const q = query(collection(db, 'quizAttempts'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        uid: String(data.uid ?? ''),
        categoryId: String(data.categoryId ?? 'all'),
        difficulty: (data.difficulty as QuizAttempt['difficulty']) ?? 'all',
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
    });
  } catch (error) {
    console.warn('Could not load all attempts:', error);
    return [];
  }
}
