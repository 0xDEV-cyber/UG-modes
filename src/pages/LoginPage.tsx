import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useApp } from '../context/AppContext';
import {
  maskEmail,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '../engine/emailAuth';
import { validateUsername } from '../engine/quizEngine';

type AuthMode = 'login' | 'register' | 'reset';

export function LoginPage() {
  const {
    isSignedIn,
    privateUser,
    profile,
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
    checkUsernameAvailability,
    signOutUser,
    navigate,
  } = useApp();

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [usernameHint, setUsernameHint] = useState<string | null>(null);

  // Live debounced username availability check on Register
  useEffect(() => {
    if (mode !== 'register') {
      setUsernameStatus('idle');
      setUsernameHint(null);
      return;
    }
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus('idle');
      setUsernameHint(null);
      return;
    }
    const err = validateUsername(trimmed);
    if (err) {
      setUsernameStatus('invalid');
      setUsernameHint(err);
      return;
    }
    let cancelled = false;
    setUsernameStatus('checking');
    setUsernameHint('Checking availability...');
    const timer = window.setTimeout(() => {
      void checkUsernameAvailability(trimmed)
        .then((available) => {
          if (cancelled) return;
          if (available) {
            setUsernameStatus('available');
            setUsernameHint(`@${trimmed} is available and will be visible on leaderboards.`);
          } else {
            setUsernameStatus('taken');
            setUsernameHint(`@${trimmed} is already taken. Try another username.`);
          }
        })
        .catch(() => {
          if (cancelled) return;
          setUsernameStatus('idle');
          setUsernameHint(null);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [checkUsernameAvailability, mode, username]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setLocalError(emailCheck.error);
      return;
    }

    if (mode === 'reset') {
      await requestPasswordReset(emailCheck.normalized);
      return;
    }

    if (mode === 'login') {
      if (!password) {
        setLocalError('Enter your password.');
        return;
      }
      const ok = await signInWithEmailPassword({
        email: emailCheck.normalized,
        password,
      });
      if (ok) {
        navigate('dashboard');
      }
      return;
    }

    // Register mode
    const userErr = validateUsername(username);
    if (userErr) {
      setLocalError(userErr);
      return;
    }
    const pwdErr = validatePassword(password);
    if (pwdErr) {
      setLocalError(pwdErr);
      return;
    }
    const confirmErr = validatePasswordConfirmation(password, confirmPassword);
    if (confirmErr) {
      setLocalError(confirmErr);
      return;
    }

    const ok = await registerWithEmailPassword({
      email: emailCheck.normalized,
      password,
      confirmPassword,
      username: username.trim(),
      displayName: displayName.trim() || username.trim(),
    });
    if (ok) {
      navigate('dashboard');
    }
  };

  if (isSignedIn) {
    const shownEmail = privateUser?.email ? maskEmail(privateUser.email) : '';
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-14">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-6 h-6 text-[#22C55E]" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-bold text-[#F1F5F2] mb-2">
            Signed In
          </h1>
          <p className="text-sm text-[#9BA8A0] mb-1">
            {profile?.displayName ?? privateUser?.displayName ?? 'Player'}
            {profile?.username ? ` (@${profile.username})` : ''}
          </p>
          {shownEmail && (
            <p className="text-xs font-mono text-[#6E7B73] mb-4">
              {shownEmail} &middot; {emailVerified ? 'Verified' : 'Unverified'}
            </p>
          )}

          {!emailVerified && (
            <div className="rounded-lg bg-[#141C18] border border-white/[0.1] p-4 mb-5 text-left space-y-2.5">
              <p className="text-xs text-[#C4CFC8] leading-relaxed">
                Verify your email address to protect your account and enable administrator access if assigned.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void resendEmailVerification()}
                  className="px-3 py-1.5 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/30 text-xs font-semibold text-[#22C55E] hover:bg-[#22C55E]/25 disabled:opacity-50"
                >
                  Send Verification Email
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void refreshVerificationStatus()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-white/[0.05] border border-white/[0.1] text-xs font-medium text-[#F1F5F2] hover:bg-white/[0.1] disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Refresh Status
                </button>
              </div>
            </div>
          )}

          {authNotice && (
            <p role="status" className="text-xs text-[#86EFAC] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3.5 py-2.5 mb-4 text-left">
              {authNotice}
            </p>
          )}
          {authError && (
            <p role="alert" className="text-xs text-[#FCA5A5] bg-red-500/10 border border-red-500/25 rounded-lg px-3.5 py-2.5 mb-4 text-left">
              {authError}
            </p>
          )}

          <div className="space-y-3 mt-5">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="w-full py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors"
            >
              Open Player Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('play')}
              className="w-full py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-[#F1F5F2] font-semibold text-sm transition-colors"
            >
              Play Quiz
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="w-full py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-[#22C55E]/30 text-[#22C55E] font-semibold text-sm transition-colors"
              >
                Open Admin Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full py-2.5 text-sm text-[#9BA8A0] hover:text-[#F1F5F2] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const shownError = localError ?? authError;

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark className="w-10 h-10" />
          <div>
            <p className="font-display text-2xl font-bold text-[#F1F5F2] leading-none">
              UG MODS
            </p>
            <p className="text-xs text-[#9BA8A0] mt-0.5">Email &amp; Password Sign-In</p>
          </div>
        </div>

        {/* Mode toggle */}
        {mode !== 'reset' && (
          <div
            role="tablist"
            aria-label="Account access mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#141C18] border border-white/[0.08] mb-6"
          >
            <button
              role="tab"
              type="button"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-[#22C55E] text-[#051109]'
                  : 'text-[#9BA8A0] hover:text-[#F1F5F2]'
              }`}
            >
              Sign In
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-[#22C55E] text-[#051109]'
                  : 'text-[#9BA8A0] hover:text-[#F1F5F2]'
              }`}
            >
              Register
            </button>
          </div>
        )}

        <h1 className="font-display text-3xl font-bold text-[#F1F5F2] mb-2">
          {mode === 'login'
            ? 'Welcome Back'
            : mode === 'register'
              ? 'Create Player Account'
              : 'Reset Password'}
        </h1>
        <p className="text-sm text-[#9BA8A0] leading-relaxed mb-6">
          {mode === 'login'
            ? 'Sign in with your email and password to access your saved points, level, and achievement badges.'
            : mode === 'register'
              ? 'Create a free player account to save your scores and compete on Global, Weekly, Monthly, and Category leaderboards.'
              : 'Enter the email address linked to your account and we will send a password reset link.'}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="player@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  maxLength={32}
                  autoComplete="username"
                  placeholder="cranes_striker"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
                />
                {usernameStatus === 'idle' ? (
                  <p className="text-[11px] text-[#9BA8A0] mt-1">
                    Visible on public leaderboards. You can hide it later in Profile.
                  </p>
                ) : (
                  <p
                    role="status"
                    className={`mt-1.5 flex items-start gap-1.5 text-xs leading-snug ${
                      usernameStatus === 'available'
                        ? 'text-[#22C55E]'
                        : usernameStatus === 'checking'
                          ? 'text-[#9BA8A0]'
                          : 'text-[#FCA5A5]'
                    }`}
                  >
                    {usernameStatus === 'checking' && (
                      <Loader2 className="w-3.5 h-3.5 mt-0.5 animate-spin shrink-0" aria-hidden="true" />
                    )}
                    {usernameStatus === 'available' && (
                      <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                      <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{usernameHint}</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="auth-display" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
                  Display Name <span className="text-[#6E7B73] font-normal">(optional)</span>
                </label>
                <input
                  id="auth-display"
                  type="text"
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Kato Denis"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
                />
              </div>
            </>
          )}

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#F1F5F2]">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs text-[#22C55E] hover:text-[#4ADE80] font-medium"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-11 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#9BA8A0] hover:text-[#F1F5F2]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
                Confirm Password
              </label>
              <input
                id="auth-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
              />
            </div>
          )}

          {authNotice && !shownError && (
            <p role="status" className="text-sm text-[#86EFAC] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3.5 py-2.5">
              {authNotice}
            </p>
          )}

          {shownError && (
            <p role="alert" className="text-sm text-[#FCA5A5] bg-red-500/10 border border-red-500/25 rounded-lg px-3.5 py-2.5">
              {shownError}
            </p>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors disabled:opacity-60"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            {authBusy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs text-[#9BA8A0] hover:text-[#F1F5F2]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Sign In
            </button>
          )}
        </form>

        <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-4">
          <div className="flex items-start gap-2.5 text-xs text-[#9BA8A0] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your email address stays strictly private and is never shown on public profiles or leaderboards.
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('play')}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.1] text-xs font-medium text-[#C4CFC8] transition-colors"
          >
            Continue Playing as Guest
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
