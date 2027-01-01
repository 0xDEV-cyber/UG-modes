import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  mapFirebaseEmailAuthError,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '../engine/emailAuth';
import {
  findMissingBankQuestions,
  mergeQuestionBanks,
  validateUsername,
} from '../engine/quizEngine';
import {
  ALL_SEED_QUESTIONS,
  SEED_BADGES,
  SEED_CATEGORIES,
  SEED_LEVELS,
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
import {
  auth,
  registerWithEmail,
  sendResetPasswordEmail,
  sendVerificationEmail,
  signInWithEmail,
} from '../services/firebase';
import {
  adminAutoAddQuestions,
  adminDeleteCategory,
  adminDeleteQuestion,
  adminFetchAllAttempts,
  adminSaveCategory,
  adminSaveQuestion,
  adminSeedCatalogToFirestore,
  adminToggleQuestionActive,
  checkIsAdmin,
  ensureEmailPlayerAccount,
  fetchBadges,
  fetchCategories,
  fetchLevels,
  fetchPublicProfiles,
  fetchQuestions,
  fetchUserAttempts,
  isUsernameAvailable,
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
  isSignedIn: boolean;
  isAdmin: boolean;
  emailVerified: boolean;
  authBusy: boolean;
  authError: string | null;
  authNotice: string | null;
  clearAuthError: () => void;

  registerWithEmailPassword: (input: {
    email: string;
    password: string;
    confirmPassword: string;
    username: string;
    displayName: string;
  }) => Promise<boolean>;
  signInWithEmailPassword: (input: {
    email: string;
    password: string;
  }) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  resendEmailVerification: () => Promise<boolean>;
  refreshVerificationStatus: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  checkUsernameAvailability: (username: string) => Promise<boolean>;
  saveProfileMeta: (input: {
    username: string;
    displayName: string;
    favoriteClub: string;
    bio: string;
    showUsernamePublicly: boolean;
  }) => Promise<void>;

  catalogLoading: boolean;
  categories: Category[];
  questions: Question[];
  levels: LevelDefinition[];
  badges: BadgeDefinition[];
  leaderboardProfiles: PublicProfile[];
  userAttempts: QuizAttempt[];
  allAttempts: QuizAttempt[];
  seenQuestionIds: string[];
  markQuestionsSeen: (ids: string[]) => void;
  resetSeenQuestions: () => void;
  missingBankQuestionsCount: number;
  autoAddMissingQuestions: () => Promise<number>;
  refreshCatalog: () => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
  loadAdminData: () => Promise<void>;

  recordQuizCompletion: (
    attempt: QuizAttempt,
    categoryScoreBreakdown: Record<string, number>
  ) => Promise<{
    savedToCloud: boolean;
    newlyUnlockedBadgeIds: string[];
    updatedProfile: PublicProfile | null;
  }>;

  saveQuestion: (q: Question, isNew: boolean) => Promise<void>;
  toggleQuestionActive: (questionId: string, isActive: boolean) => Promise<void>;
  deleteQuestion: (questionId: string) => Promise<void>;
  saveCategory: (c: Category, isNew: boolean) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  syncSeedCatalog: () => Promise<void>;
}

const VALID_ROUTES: AppRoute[] = [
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

function readRouteFromHash(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  return VALID_ROUTES.includes(raw as AppRoute) ? (raw as AppRoute) : 'home';
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromHash());
  const [quizPreset, setQuizPreset] = useState<QuizLaunchPreset>({
    categoryId: 'all',
    difficulty: 'all',
    count: 5,
  });

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [privateUser, setPrivateUser] = useState<PrivateUser | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const registeringRef = useRef(false);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [firestoreQuestions, setFirestoreQuestions] = useState<Question[]>([]);
  const [questions, setQuestions] = useState<Question[]>(ALL_SEED_QUESTIONS);
  const [levels, setLevels] = useState<LevelDefinition[]>(SEED_LEVELS);
  const [badges, setBadges] = useState<BadgeDefinition[]>(SEED_BADGES);
  const [leaderboardProfiles, setLeaderboardProfiles] = useState<PublicProfile[]>([]);
  const [userAttempts, setUserAttempts] = useState<QuizAttempt[]>([]);
  const [allAttempts, setAllAttempts] = useState<QuizAttempt[]>([]);

  const seenStorageKey = `ugmods_seen_questions_${firebaseUser?.uid ?? 'guest'}`;
  const seenResetKey = `ugmods_seen_reset_${firebaseUser?.uid ?? 'guest'}`;
  const [localSeenIds, setLocalSeenIds] = useState<string[]>([]);
  const [historyResetAtIso, setHistoryResetAtIso] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(seenStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setLocalSeenIds(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
      const rawReset = window.localStorage.getItem(seenResetKey);
      setHistoryResetAtIso(rawReset || null);
    } catch {
      setLocalSeenIds([]);
      setHistoryResetAtIso(null);
    }
  }, [seenResetKey, seenStorageKey]);

  const seenQuestionIds = useMemo(() => {
    const merged = new Set<string>(localSeenIds);
    for (const attempt of userAttempts) {
      if (historyResetAtIso && attempt.createdAtIso <= historyResetAtIso) continue;
      for (const qId of attempt.questionIds) {
        merged.add(qId);
      }
    }
    return Array.from(merged);
  }, [historyResetAtIso, localSeenIds, userAttempts]);

  const markQuestionsSeen = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setLocalSeenIds((prev) => {
        const nextSet = new Set(prev);
        let changed = false;
        for (const id of ids) {
          if (!nextSet.has(id)) {
            nextSet.add(id);
            changed = true;
          }
        }
        if (!changed) return prev;
        const nextArr = Array.from(nextSet);
        try {
          window.localStorage.setItem(seenStorageKey, JSON.stringify(nextArr));
        } catch {
          // Ignore storage quota issues gracefully
        }
        return nextArr;
      });
    },
    [seenStorageKey]
  );

  const resetSeenQuestions = useCallback(() => {
    const nowIso = new Date().toISOString();
    setLocalSeenIds([]);
    setHistoryResetAtIso(nowIso);
    try {
      window.localStorage.removeItem(seenStorageKey);
      window.localStorage.setItem(seenResetKey, nowIso);
    } catch {
      // Ignore storage errors
    }
  }, [seenResetKey, seenStorageKey]);

  const missingBankQuestionsCount = useMemo(
    () => findMissingBankQuestions(firestoreQuestions, ALL_SEED_QUESTIONS).length,
    [firestoreQuestions]
  );

  const navigate = useCallback((nextRoute: AppRoute, preset?: QuizLaunchPreset) => {
    if (preset) {
      setQuizPreset(preset);
    }
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      const nextHash = nextRoute === 'home' ? '#/' : `#/${nextRoute}`;
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refreshCatalog = useCallback(async (adminView = false) => {
    setCatalogLoading(true);
    try {
      const [cats, qs, lvls, bdgs] = await Promise.all([
        fetchCategories(adminView),
        fetchQuestions(adminView),
        fetchLevels(),
        fetchBadges(),
      ]);
      if (cats.length > 0) setCategories(cats);
      setFirestoreQuestions(qs);
      // Merge authoritative Firestore records with built-in bank so all 160+ questions stay playable
      setQuestions(mergeQuestionBanks(qs, ALL_SEED_QUESTIONS));
      if (lvls.length > 0) setLevels(lvls);
      if (bdgs.length > 0) setBadges(bdgs);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    const profiles = await fetchPublicProfiles();
    setLeaderboardProfiles(profiles);
  }, []);

  useEffect(() => {
    void refreshCatalog(false);
    void refreshLeaderboard();
  }, [refreshCatalog, refreshLeaderboard]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setPrivateUser(null);
        setProfile(null);
        setIsAdmin(false);
        setEmailVerified(false);
        setUserAttempts([]);
        setAllAttempts([]);
        setAuthReady(true);
        return;
      }

      setEmailVerified(user.emailVerified);
      try {
        const email = user.email ?? '';
        const adminFlag = await checkIsAdmin(user.uid, email, user.emailVerified);
        setIsAdmin(adminFlag);

        // Skip auto-provisioning while explicit registration form is writing custom username
        if (!registeringRef.current) {
          const account = await ensureEmailPlayerAccount({
            uid: user.uid,
            email,
            isAdmin: adminFlag,
          });
          setPrivateUser(account.privateUser);
          setProfile(account.profile);
          const attempts = await fetchUserAttempts(user.uid);
          setUserAttempts(attempts);
        }

        if (adminFlag) {
          void refreshCatalog(true);
        }
      } catch (err) {
        console.error('Failed loading player account:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [refreshCatalog]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const registerWithEmailPassword = useCallback(
    async (input: {
      email: string;
      password: string;
      confirmPassword: string;
      username: string;
      displayName: string;
    }): Promise<boolean> => {
      setAuthError(null);
      setAuthNotice(null);

      const emailCheck = validateEmail(input.email);
      if (!emailCheck.valid) {
        setAuthError(emailCheck.error);
        return false;
      }
      const userErr = validateUsername(input.username);
      if (userErr) {
        setAuthError(userErr);
        return false;
      }
      const pwdErr = validatePassword(input.password);
      if (pwdErr) {
        setAuthError(pwdErr);
        return false;
      }
      const confirmErr = validatePasswordConfirmation(input.password, input.confirmPassword);
      if (confirmErr) {
        setAuthError(confirmErr);
        return false;
      }

      setAuthBusy(true);
      registeringRef.current = true;
      try {
        const trimmedUsername = input.username.trim();
        const available = await isUsernameAvailable(trimmedUsername);
        if (!available) {
          setAuthError('That username is already taken. Choose a different username.');
          return false;
        }

        const user = await registerWithEmail(emailCheck.normalized, input.password);
        const adminFlag = await checkIsAdmin(user.uid, user.email, user.emailVerified);
        const account = await ensureEmailPlayerAccount({
          uid: user.uid,
          email: user.email || emailCheck.normalized,
          username: trimmedUsername,
          displayName: input.displayName.trim() || trimmedUsername,
          isAdmin: adminFlag,
        });

        // Fire verification email cleanly without blocking registration
        try {
          await sendVerificationEmail(user);
          setAuthNotice('Account created! We sent a verification link to your email.');
        } catch {
          setAuthNotice('Account created! You can start playing and saving scores immediately.');
        }

        setFirebaseUser(user);
        setEmailVerified(user.emailVerified);
        setIsAdmin(adminFlag);
        setPrivateUser(account.privateUser);
        setProfile(account.profile);
        setUserAttempts([]);
        void refreshLeaderboard();
        return true;
      } catch (err) {
        setAuthError(mapFirebaseEmailAuthError(err));
        return false;
      } finally {
        registeringRef.current = false;
        setAuthBusy(false);
      }
    },
    [refreshLeaderboard]
  );

  const signInWithEmailPassword = useCallback(
    async (input: { email: string; password: string }): Promise<boolean> => {
      setAuthError(null);
      setAuthNotice(null);

      const emailCheck = validateEmail(input.email);
      if (!emailCheck.valid) {
        setAuthError(emailCheck.error);
        return false;
      }
      if (!input.password) {
        setAuthError('Enter your password.');
        return false;
      }

      setAuthBusy(true);
      try {
        const user = await signInWithEmail(emailCheck.normalized, input.password);
        const adminFlag = await checkIsAdmin(user.uid, user.email, user.emailVerified);
        const account = await ensureEmailPlayerAccount({
          uid: user.uid,
          email: user.email || emailCheck.normalized,
          isAdmin: adminFlag,
        });

        setFirebaseUser(user);
        setEmailVerified(user.emailVerified);
        setIsAdmin(adminFlag);
        setPrivateUser(account.privateUser);
        setProfile(account.profile);
        const attempts = await fetchUserAttempts(user.uid);
        setUserAttempts(attempts);
        void refreshLeaderboard();
        if (adminFlag) {
          void refreshCatalog(true);
        }
        return true;
      } catch (err) {
        setAuthError(mapFirebaseEmailAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [refreshCatalog, refreshLeaderboard]
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    setAuthNotice(null);
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setAuthError(emailCheck.error);
      return false;
    }
    setAuthBusy(true);
    try {
      await sendResetPasswordEmail(emailCheck.normalized);
      setAuthNotice('Password reset link sent. Check your email inbox (and spam folder).');
      return true;
    } catch (err) {
      setAuthError(mapFirebaseEmailAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const resendEmailVerification = useCallback(async (): Promise<boolean> => {
    if (!firebaseUser) return false;
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      await sendVerificationEmail(firebaseUser);
      setAuthNotice('Verification email sent. Check your inbox and click the link.');
      return true;
    } catch (err) {
      setAuthError(mapFirebaseEmailAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [firebaseUser]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!firebaseUser) return false;
    setAuthBusy(true);
    try {
      await firebaseUser.reload();
      await firebaseUser.getIdToken(true);
      const verified = firebaseUser.emailVerified;
      setEmailVerified(verified);
      const adminFlag = await checkIsAdmin(firebaseUser.uid, firebaseUser.email, verified);
      setIsAdmin(adminFlag);
      if (adminFlag) {
        void refreshCatalog(true);
      }
      return verified;
    } catch (err) {
      setAuthError(mapFirebaseEmailAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [firebaseUser, refreshCatalog]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setPrivateUser(null);
    setProfile(null);
    setIsAdmin(false);
    setEmailVerified(false);
    setUserAttempts([]);
    setAllAttempts([]);
    setAuthError(null);
    setAuthNotice(null);
    navigate('home');
  }, [navigate]);

  const checkUsernameAvailability = useCallback(
    async (username: string): Promise<boolean> => {
      return isUsernameAvailable(username, firebaseUser?.uid);
    },
    [firebaseUser?.uid]
  );

  const saveProfileMeta = useCallback(
    async (input: {
      username: string;
      displayName: string;
      favoriteClub: string;
      bio: string;
      showUsernamePublicly: boolean;
    }) => {
      if (!firebaseUser || !profile) {
        throw new Error('Sign in with your email and password to update your profile.');
      }
      await updatePlayerProfileMeta({
        uid: firebaseUser.uid,
        currentUsername: profile.username,
        username: input.username,
        displayName: input.displayName,
        favoriteClub: input.favoriteClub,
        bio: input.bio,
        showUsernamePublicly: input.showUsernamePublicly,
      });
      const updated: PublicProfile = {
        ...profile,
        username: input.username.trim(),
        displayName: input.displayName.trim(),
        favoriteClub: input.favoriteClub.trim(),
        bio: input.bio.trim(),
        showUsernamePublicly: input.showUsernamePublicly,
        updatedAtIso: new Date().toISOString(),
      };
      setProfile(updated);
      setPrivateUser((prev) =>
        prev
          ? {
              ...prev,
              username: input.username.trim(),
              displayName: input.displayName.trim(),
            }
          : prev
      );
      void refreshLeaderboard();
    },
    [firebaseUser, profile, refreshLeaderboard]
  );

  const recordQuizCompletion = useCallback(
    async (attempt: QuizAttempt, categoryScoreBreakdown: Record<string, number>) => {
      if (!firebaseUser || !profile) {
        return {
          savedToCloud: false,
          newlyUnlockedBadgeIds: [],
          updatedProfile: null,
        };
      }
      const result = await persistCompletedAttempt({
        uid: firebaseUser.uid,
        attempt,
        currentProfile: profile,
        categoryScoreBreakdown,
        levels,
        badges,
      });
      if (!result.alreadySubmitted) {
        setProfile(result.updatedProfile);
        setUserAttempts((prev) => [attempt, ...prev]);
        markQuestionsSeen(attempt.questionIds);
        void refreshLeaderboard();
      }
      return {
        savedToCloud: !result.alreadySubmitted,
        newlyUnlockedBadgeIds: result.newlyUnlockedBadgeIds,
        updatedProfile: result.updatedProfile,
      };
    },
    [badges, firebaseUser, levels, markQuestionsSeen, profile, refreshLeaderboard]
  );

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    await Promise.all([refreshCatalog(true), refreshLeaderboard()]);
    const attempts = await adminFetchAllAttempts();
    setAllAttempts(attempts);
  }, [isAdmin, refreshCatalog, refreshLeaderboard]);

  const saveQuestion = useCallback(
    async (q: Question, isNew: boolean) => {
      await adminSaveQuestion(q, isNew);
      await refreshCatalog(true);
    },
    [refreshCatalog]
  );

  const toggleQuestionActive = useCallback(
    async (questionId: string, isActive: boolean) => {
      await adminToggleQuestionActive(questionId, isActive);
      setFirestoreQuestions((prev) =>
        prev.map((item) => (item.id === questionId ? { ...item, isActive } : item))
      );
      setQuestions((prev) =>
        prev.map((item) => (item.id === questionId ? { ...item, isActive } : item))
      );
    },
    []
  );

  const deleteQuestion = useCallback(async (questionId: string) => {
    await adminDeleteQuestion(questionId);
    setFirestoreQuestions((prev) => prev.filter((item) => item.id !== questionId));
    setQuestions((prev) => prev.filter((item) => item.id !== questionId));
  }, []);

  const saveCategory = useCallback(
    async (c: Category, isNew: boolean) => {
      await adminSaveCategory(c, isNew);
      await refreshCatalog(true);
    },
    [refreshCatalog]
  );

  const deleteCategory = useCallback(async (categoryId: string) => {
    await adminDeleteCategory(categoryId);
    setCategories((prev) => prev.filter((item) => item.id !== categoryId));
  }, []);

  const autoAddMissingQuestions = useCallback(async (): Promise<number> => {
    const missing = findMissingBankQuestions(firestoreQuestions, ALL_SEED_QUESTIONS);
    if (missing.length === 0) return 0;
    const added = await adminAutoAddQuestions(missing);
    await refreshCatalog(true);
    return added;
  }, [firestoreQuestions, refreshCatalog]);

  const syncSeedCatalog = useCallback(async () => {
    await adminSeedCatalogToFirestore();
    await Promise.all([refreshCatalog(true), refreshLeaderboard()]);
  }, [refreshCatalog, refreshLeaderboard]);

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
        isSignedIn: Boolean(firebaseUser),
        isAdmin,
        emailVerified,
        authBusy,
        authError,
        authNotice,
        clearAuthError,
        registerWithEmailPassword,
        signInWithEmailPassword,
        requestPasswordReset,
        resendEmailVerification,
        refreshVerificationStatus,
        signOutUser,
        checkUsernameAvailability,
        saveProfileMeta,
        catalogLoading,
        categories,
        questions,
        levels,
        badges,
        leaderboardProfiles,
        userAttempts,
        allAttempts,
        seenQuestionIds,
        markQuestionsSeen,
        resetSeenQuestions,
        missingBankQuestionsCount,
        autoAddMissingQuestions,
        refreshCatalog: () => refreshCatalog(isAdmin),
        refreshLeaderboard,
        loadAdminData,
        recordQuizCompletion,
        saveQuestion,
        toggleQuestionActive,
        deleteQuestion,
        saveCategory,
        deleteCategory,
        syncSeedCatalog,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
