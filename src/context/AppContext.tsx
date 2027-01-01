import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signOut, type ConfirmationResult, type User } from 'firebase/auth';
import {
  canResendOtp,
  mapFirebasePhoneAuthError,
  MAX_OTP_RESENDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  validateOtpCode,
} from '../engine/phoneAuth';
import { validateUsername } from '../engine/quizEngine';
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
import {
  auth,
  clearRecaptchaVerifier,
  getOrCreateRecaptchaVerifier,
  sendPhoneOtp,
  verifyPhoneOtp,
} from '../services/firebase';
import {
  adminDeleteCategory,
  adminDeleteQuestion,
  adminFetchAllAttempts,
  adminSaveCategory,
  adminSaveQuestion,
  adminSeedCatalogToFirestore,
  adminToggleQuestionActive,
  checkIsAdmin,
  ensurePhonePlayerAccount,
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

interface PendingRegistration {
  mode: 'login' | 'register';
  phoneE164: string;
  username?: string;
  displayName?: string;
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
  authBusy: boolean;
  authError: string | null;
  authNotice: string | null;
  clearAuthError: () => void;

  // Phone OTP verification flow state
  otpStepActive: boolean;
  pendingPhoneE164: string | null;
  pendingMode: 'login' | 'register';
  otpResendCount: number;
  otpLastSentAtMs: number;
  otpCooldownSeconds: number;
  otpMaxResends: number;
  sendOtp: (input: {
    mode: 'login' | 'register';
    phoneE164: string;
    username?: string;
    displayName?: string;
    recaptchaContainerId: string;
  }) => Promise<boolean>;
  resendOtp: (recaptchaContainerId: string) => Promise<boolean>;
  verifyOtpAndComplete: (code: string) => Promise<{
    ok: boolean;
    existingAccountPreserved?: boolean;
  }>;
  resetOtpFlow: () => void;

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
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // OTP state
  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const pendingRegRef = useRef<PendingRegistration | null>(null);
  const [otpStepActive, setOtpStepActive] = useState(false);
  const [pendingPhoneE164, setPendingPhoneE164] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<'login' | 'register'>('login');
  const [otpResendCount, setOtpResendCount] = useState(0);
  const [otpLastSentAtMs, setOtpLastSentAtMs] = useState(0);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [questions, setQuestions] = useState<Question[]>(SEED_QUESTIONS);
  const [levels, setLevels] = useState<LevelDefinition[]>(SEED_LEVELS);
  const [badges, setBadges] = useState<BadgeDefinition[]>(SEED_BADGES);
  const [leaderboardProfiles, setLeaderboardProfiles] = useState<PublicProfile[]>([]);
  const [userAttempts, setUserAttempts] = useState<QuizAttempt[]>([]);
  const [allAttempts, setAllAttempts] = useState<QuizAttempt[]>([]);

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
      if (qs.length > 0) setQuestions(qs);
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

  // Load public catalog and leaderboard on startup
  useEffect(() => {
    void refreshCatalog(false);
    void refreshLeaderboard();
  }, [refreshCatalog, refreshLeaderboard]);

  // Listen to Firebase Auth state (restores verified phone sessions on reload)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setPrivateUser(null);
        setProfile(null);
        setIsAdmin(false);
        setUserAttempts([]);
        setAllAttempts([]);
        setAuthReady(true);
        return;
      }

      try {
        const phone = user.phoneNumber ?? '';
        const adminFlag = await checkIsAdmin(user.uid);
        setIsAdmin(adminFlag);

        // Wait if OTP registration form is mid-commit so we don't race username creation
        if (!pendingRegRef.current) {
          const account = await ensurePhonePlayerAccount({
            uid: user.uid,
            phoneNumber: phone,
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
        console.error('Failed loading verified player account:', err);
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

  const resetOtpFlow = useCallback(() => {
    confirmationRef.current = null;
    pendingRegRef.current = null;
    setOtpStepActive(false);
    setPendingPhoneE164(null);
    setOtpResendCount(0);
    setOtpLastSentAtMs(0);
    setAuthError(null);
    setAuthNotice(null);
    clearRecaptchaVerifier();
  }, []);

  const sendOtp = useCallback(
    async (input: {
      mode: 'login' | 'register';
      phoneE164: string;
      username?: string;
      displayName?: string;
      recaptchaContainerId: string;
    }): Promise<boolean> => {
      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);

      try {
        if (input.mode === 'register') {
          const trimmedUsername = (input.username ?? '').trim();
          const usernameError = validateUsername(trimmedUsername);
          if (usernameError) {
            setAuthError(usernameError);
            return false;
          }
          // Pre-check username availability before consuming an SMS OTP
          const available = await isUsernameAvailable(trimmedUsername);
          if (!available) {
            setAuthError('That username is already taken. Choose a different username.');
            return false;
          }
        }

        const verifier = getOrCreateRecaptchaVerifier(
          input.recaptchaContainerId,
          'normal',
          () => {
            setAuthError('reCAPTCHA expired. Please tick the verification box again.');
          }
        );

        const confirmation = await sendPhoneOtp(input.phoneE164, verifier);
        confirmationRef.current = confirmation;
        pendingRegRef.current = {
          mode: input.mode,
          phoneE164: input.phoneE164,
          username: input.username?.trim(),
          displayName: input.displayName?.trim(),
        };
        setPendingMode(input.mode);
        setPendingPhoneE164(input.phoneE164);
        setOtpStepActive(true);
        setOtpResendCount(0);
        setOtpLastSentAtMs(Date.now());
        setAuthNotice('A 6-digit SMS verification code has been sent to your phone.');
        return true;
      } catch (err) {
        clearRecaptchaVerifier();
        setAuthError(mapFirebasePhoneAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const resendOtp = useCallback(
    async (recaptchaContainerId: string): Promise<boolean> => {
      const pending = pendingRegRef.current;
      if (!pending) {
        setAuthError('Enter your phone number again to request a new code.');
        return false;
      }

      const check = canResendOtp(
        { resendCount: otpResendCount, lastSentAtMs: otpLastSentAtMs },
        Date.now(),
        MAX_OTP_RESENDS,
        OTP_RESEND_COOLDOWN_SECONDS
      );
      if (!check.allowed) {
        setAuthError(check.reason);
        return false;
      }

      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);
      try {
        // Recreate verifier cleanly for Firebase resend
        clearRecaptchaVerifier();
        const verifier = getOrCreateRecaptchaVerifier(
          recaptchaContainerId,
          'normal',
          () => {
            setAuthError('reCAPTCHA expired. Please verify again before resending.');
          }
        );
        const confirmation = await sendPhoneOtp(pending.phoneE164, verifier);
        confirmationRef.current = confirmation;
        setOtpResendCount((prev) => prev + 1);
        setOtpLastSentAtMs(Date.now());
        setAuthNotice('A new 6-digit verification code has been sent via SMS.');
        return true;
      } catch (err) {
        clearRecaptchaVerifier();
        setAuthError(mapFirebasePhoneAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [otpLastSentAtMs, otpResendCount]
  );

  const verifyOtpAndComplete = useCallback(
    async (code: string): Promise<{ ok: boolean; existingAccountPreserved?: boolean }> => {
      const otpCheck = validateOtpCode(code);
      if (!otpCheck.valid) {
        setAuthError(otpCheck.error);
        return { ok: false };
      }
      const confirmation = confirmationRef.current;
      const pending = pendingRegRef.current;
      if (!confirmation || !pending) {
        setAuthError('Your verification session expired. Request a new SMS code.');
        return { ok: false };
      }

      setAuthBusy(true);
      setAuthError(null);
      setAuthNotice(null);

      try {
        const credential = await verifyPhoneOtp(confirmation, otpCheck.cleaned);
        const verifiedUser = credential.user;
        const verifiedPhone = verifiedUser.phoneNumber || pending.phoneE164;
        const adminFlag = await checkIsAdmin(verifiedUser.uid);

        const account = await ensurePhonePlayerAccount({
          uid: verifiedUser.uid,
          phoneNumber: verifiedPhone,
          username: pending.mode === 'register' ? pending.username : undefined,
          displayName: pending.mode === 'register' ? pending.displayName : undefined,
          isAdmin: adminFlag,
        });

        setIsAdmin(adminFlag);
        setFirebaseUser(verifiedUser);
        setPrivateUser(account.privateUser);
        setProfile(account.profile);

        const attempts = await fetchUserAttempts(verifiedUser.uid);
        setUserAttempts(attempts);
        void refreshLeaderboard();
        if (adminFlag) {
          void refreshCatalog(true);
        }

        // Clear OTP state
        confirmationRef.current = null;
        pendingRegRef.current = null;
        setOtpStepActive(false);
        setPendingPhoneE164(null);
        setOtpResendCount(0);
        setOtpLastSentAtMs(0);
        clearRecaptchaVerifier();

        return {
          ok: true,
          existingAccountPreserved: pending.mode === 'register' && !account.isNewAccount,
        };
      } catch (err) {
        setAuthError(mapFirebasePhoneAuthError(err));
        return { ok: false };
      } finally {
        setAuthBusy(false);
      }
    },
    [refreshCatalog, refreshLeaderboard]
  );

  const signOutUser = useCallback(async () => {
    resetOtpFlow();
    await signOut(auth);
    setFirebaseUser(null);
    setPrivateUser(null);
    setProfile(null);
    setIsAdmin(false);
    setUserAttempts([]);
    setAllAttempts([]);
    navigate('home');
  }, [navigate, resetOtpFlow]);

  const saveProfileMeta = useCallback(
    async (input: { username: string; displayName: string; favoriteClub: string; bio: string }) => {
      if (!firebaseUser || !profile) {
        throw new Error('Sign in with your phone number to update your profile.');
      }
      await updatePlayerProfileMeta({
        uid: firebaseUser.uid,
        currentUsername: profile.username,
        username: input.username,
        displayName: input.displayName,
        favoriteClub: input.favoriteClub,
        bio: input.bio,
      });
      const updated: PublicProfile = {
        ...profile,
        username: input.username.trim(),
        displayName: input.displayName.trim(),
        favoriteClub: input.favoriteClub.trim(),
        bio: input.bio.trim(),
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
        void refreshLeaderboard();
      }
      return {
        savedToCloud: !result.alreadySubmitted,
        newlyUnlockedBadgeIds: result.newlyUnlockedBadgeIds,
        updatedProfile: result.updatedProfile,
      };
    },
    [badges, firebaseUser, levels, profile, refreshLeaderboard]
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
      setQuestions((prev) =>
        prev.map((item) => (item.id === questionId ? { ...item, isActive } : item))
      );
    },
    []
  );

  const deleteQuestion = useCallback(async (questionId: string) => {
    await adminDeleteQuestion(questionId);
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
        authBusy,
        authError,
        authNotice,
        clearAuthError,
        otpStepActive,
        pendingPhoneE164,
        pendingMode,
        otpResendCount,
        otpLastSentAtMs,
        otpCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        otpMaxResends: MAX_OTP_RESENDS,
        sendOtp,
        resendOtp,
        verifyOtpAndComplete,
        resetOtpFlow,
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
