import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  SEED_BADGES,
  SEED_CATEGORIES,
  SEED_LEVELS,
  SEED_QUESTIONS,
} from '../engine/seedData';
import type {
  AppRoute,
  BadgeDefinition,
  Category,
  LevelDefinition,
  PrivateUser,
  PublicProfile,
  Question,
  QuizAttempt,
  QuizDifficultyFilter,
} from '../engine/types';
import { applyAttemptToProfile } from '../engine/quizEngine';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from '../services/firebase';
import {
  adminDeleteCategory,
  adminDeleteQuestion,
  adminFetchAllAttempts,
  adminSaveCategory,
  adminSaveQuestion,
  adminSeedCatalogToFirestore,
  adminToggleQuestionActive,
  checkIsAdmin,
  ensurePlayerAccount,
  fetchBadges,
  fetchCategories,
  fetchLevels,
  fetchPublicProfiles,
  fetchQuestions,
  fetchUserAttempts,
  persistCompletedAttempt,
  updatePlayerProfileMeta,
} from '../services/quizStore';

interface QuizLaunchPreset {
  categoryId: string;
  difficulty: QuizDifficultyFilter;
  count: number;
}

interface AppContextValue {
  route: AppRoute;
  navigate: (route: AppRoute, preset?: QuizLaunchPreset) => void;
  quizPreset: QuizLaunchPreset;
  setQuizPreset: (preset: QuizLaunchPreset) => void;

  authReady: boolean;
  firebaseUser: User | null;
  privateUser: PrivateUser | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;

  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveProfileMeta: (input: {
    username: string;
    displayName: string;
    favoriteClub: string;
    bio: string;
  }) => Promise<void>;

  catalogLoading: boolean;
  categories: Category[];
  questions: Question[];
  levels: LevelDefinition[];
  badges: BadgeDefinition[];
  leaderboardProfiles: PublicProfile[];
  userAttempts: QuizAttempt[];
  allAttempts: QuizAttempt[];
  refreshCatalog: () => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
  recordQuizCompletion: (
    attempt: QuizAttempt,
    categoryPoints: Record<string, number>
  ) => Promise<{ savedToCloud: boolean; newlyUnlockedBadgeIds: string[]; updatedProfile: PublicProfile | null }>;

  // Admin actions
  saveQuestion: (q: Question, isNew: boolean) => Promise<void>;
  toggleQuestionActive: (id: string, isActive: boolean) => Promise<void>;
  deleteQuestion: (id: string) => Promise<void>;
  saveCategory: (cat: Category, isNew: boolean) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  syncSeedCatalog: () => Promise<void>;
  loadAdminData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_PRESET: QuizLaunchPreset = {
  categoryId: 'all',
  difficulty: 'all',
  count: 10,
};

function parseInitialRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const allowed: AppRoute[] = [
    'home',
    'login',
    'dashboard',
    'play',
    'categories',
    'leaderboard',
    'profile',
    'about',
    'admin',
  ];
  if (allowed.includes(hash as AppRoute)) return hash as AppRoute;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'play';
  return 'home';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(parseInitialRoute);
  const [quizPreset, setQuizPreset] = useState<QuizLaunchPreset>(DEFAULT_PRESET);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [privateUser, setPrivateUser] = useState<PrivateUser | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [questions, setQuestions] = useState<Question[]>(SEED_QUESTIONS);
  const [levels, setLevels] = useState<LevelDefinition[]>(SEED_LEVELS);
  const [badges, setBadges] = useState<BadgeDefinition[]>(SEED_BADGES);
  const [leaderboardProfiles, setLeaderboardProfiles] = useState<PublicProfile[]>([]);
  const [userAttempts, setUserAttempts] = useState<QuizAttempt[]>([]);
  const [allAttempts, setAllAttempts] = useState<QuizAttempt[]>([]);

  const navigate = useCallback((nextRoute: AppRoute, preset?: QuizLaunchPreset) => {
    if (preset) setQuizPreset(preset);
    setRoute(nextRoute);
    window.location.hash = nextRoute === 'home' ? '' : `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseInitialRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    const profiles = await fetchPublicProfiles();
    setLeaderboardProfiles(profiles);
  }, []);

  const refreshCatalog = useCallback(async (adminFlag = false) => {
    setCatalogLoading(true);
    try {
      const [cats, qs, lvls, bgs, lb] = await Promise.all([
        fetchCategories(adminFlag),
        fetchQuestions(adminFlag),
        fetchLevels(),
        fetchBadges(),
        fetchPublicProfiles(),
      ]);
      setCategories(cats);
      setQuestions(qs);
      setLevels(lvls);
      setBadges(bgs);
      setLeaderboardProfiles(lb);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const adminStatus = await checkIsAdmin(user.uid, user.email, user.emailVerified);
        setIsAdmin(adminStatus);
        try {
          const account = await ensurePlayerAccount({
            uid: user.uid,
            email: user.email ?? '',
            displayName: user.displayName ?? 'Football Fan',
            isBootstrapAdmin: user.emailVerified && user.email === BOOTSTRAP_ADMIN_EMAIL,
          });
          setPrivateUser(account.privateUser);
          setProfile(account.profile);
          const attempts = await fetchUserAttempts(user.uid);
          setUserAttempts(attempts);
        } catch (err) {
          console.error('Failed to sync player profile:', err);
          setAuthError('Signed in, but could not load your saved player profile.');
        }
        await refreshCatalog(adminStatus);
      } else {
        setPrivateUser(null);
        setProfile(null);
        setIsAdmin(false);
        setUserAttempts([]);
        setAllAttempts([]);
        await refreshCatalog(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [refreshCatalog]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in was cancelled before completion.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Browser blocked the sign-in popup. Please allow popups and try again.');
      } else {
        setAuthError('Sign-in failed. Please try again.');
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    navigate('home');
  }, [navigate]);

  const saveProfileMeta = useCallback(
    async (input: { username: string; displayName: string; favoriteClub: string; bio: string }) => {
      if (!firebaseUser || !profile) throw new Error('You must be signed in to update your profile.');
      await updatePlayerProfileMeta({
        uid: firebaseUser.uid,
        username: input.username,
        displayName: input.displayName,
        favoriteClub: input.favoriteClub,
        bio: input.bio,
      });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              username: input.username.trim(),
              displayName: input.displayName.trim(),
              favoriteClub: input.favoriteClub.trim(),
              bio: input.bio.trim(),
            }
          : prev
      );
      setPrivateUser((prev) =>
        prev
          ? {
              ...prev,
              username: input.username.trim(),
              displayName: input.displayName.trim(),
            }
          : prev
      );
      await refreshLeaderboard();
    },
    [firebaseUser, profile, refreshLeaderboard]
  );

  const recordQuizCompletion = useCallback(
    async (attempt: QuizAttempt, categoryPoints: Record<string, number>) => {
      if (!firebaseUser || !profile) {
        return { savedToCloud: false, newlyUnlockedBadgeIds: [], updatedProfile: null };
      }

      const { updatedProfile, newlyUnlockedBadgeIds } = applyAttemptToProfile(
        profile,
        attempt,
        levels,
        badges,
        categoryPoints
      );

      const saved = await persistCompletedAttempt({
        attempt,
        updatedProfile,
        newlyUnlockedBadgeIds,
      });

      if (saved) {
        setProfile(updatedProfile);
        setUserAttempts((prev) => [attempt, ...prev]);
        await refreshLeaderboard();
      }
      return { savedToCloud: saved, newlyUnlockedBadgeIds, updatedProfile };
    },
    [firebaseUser, profile, levels, badges, refreshLeaderboard]
  );

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    const [qs, cats, lb, attempts] = await Promise.all([
      fetchQuestions(true),
      fetchCategories(true),
      fetchPublicProfiles(),
      adminFetchAllAttempts(),
    ]);
    setQuestions(qs);
    setCategories(cats);
    setLeaderboardProfiles(lb);
    setAllAttempts(attempts);
  }, [isAdmin]);

  const saveQuestion = useCallback(
    async (q: Question, isNew: boolean) => {
      await adminSaveQuestion(q, isNew);
      setQuestions((prev) => (isNew ? [q, ...prev] : prev.map((item) => (item.id === q.id ? q : item))));
    },
    []
  );

  const toggleQuestionActive = useCallback(async (id: string, isActive: boolean) => {
    await adminToggleQuestionActive(id, isActive);
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, isActive } : q)));
  }, []);

  const deleteQuestion = useCallback(async (id: string) => {
    await adminDeleteQuestion(id);
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  }, []);

  const saveCategory = useCallback(async (cat: Category, isNew: boolean) => {
    await adminSaveCategory(cat, isNew);
    setCategories((prev) =>
      isNew
        ? [...prev, cat].sort((a, b) => a.sortOrder - b.sortOrder)
        : prev.map((item) => (item.id === cat.id ? cat : item)).sort((a, b) => a.sortOrder - b.sortOrder)
    );
  }, []);

  const deleteCategory = useCallback(async (id: string) => {
    await adminDeleteCategory(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const syncSeedCatalog = useCallback(async () => {
    await adminSeedCatalogToFirestore();
    await refreshCatalog(true);
  }, [refreshCatalog]);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        quizPreset,
        setQuizPreset,
        authReady,
        firebaseUser,
        privateUser,
        profile,
        isAdmin,
        authBusy,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signOutUser,
        saveProfileMeta,
        catalogLoading,
        categories,
        questions,
        levels,
        badges,
        leaderboardProfiles,
        userAttempts,
        allAttempts,
        refreshCatalog: () => refreshCatalog(isAdmin),
        refreshLeaderboard,
        recordQuizCompletion,
        saveQuestion,
        toggleQuestionActive,
        deleteQuestion,
        saveCategory,
        deleteCategory,
        syncSeedCatalog,
        loadAdminData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
