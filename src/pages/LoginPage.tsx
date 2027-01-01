import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, LogOut, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useApp } from '../context/AppContext';
import {
  COMMON_COUNTRY_CODES,
  DEFAULT_COUNTRY_CODE,
  getResendCooldownRemaining,
  maskPhoneNumber,
  validateOtpCode,
  validatePhoneNumber,
} from '../engine/phoneAuth';
import { validateUsername } from '../engine/quizEngine';

const RECAPTCHA_CONTAINER_ID = 'recaptcha-container';

export function LoginPage() {
  const {
    isSignedIn,
    privateUser,
    profile,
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
    otpCooldownSeconds,
    otpMaxResends,
    sendOtp,
    resendOtp,
    verifyOtpAndComplete,
    resetOtpFlow,
    signOutUser,
    navigate,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [countryCode, setCountryCode] = useState<string>(DEFAULT_COUNTRY_CODE);
  const [phoneInput, setPhoneInput] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [preservedNotice, setPreservedNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick countdown timer every second while waiting for SMS OTP resend cooldown
  useEffect(() => {
    if (!otpStepActive || !otpLastSentAtMs) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [otpStepActive, otpLastSentAtMs]);

  // Cleanup reCAPTCHA cleanly if user leaves LoginPage before completing verification
  useEffect(() => {
    return () => {
      if (!otpStepActive) return;
      // Leave verifier only if still in flow? No, DOM container unmounts on route change.
      resetOtpFlow();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCountry = useMemo(
    () => COMMON_COUNTRY_CODES.find((c) => c.code === countryCode) ?? COMMON_COUNTRY_CODES[0],
    [countryCode]
  );

  const cooldownRemaining = otpStepActive
    ? getResendCooldownRemaining(
        { resendCount: otpResendCount, lastSentAtMs: otpLastSentAtMs },
        nowMs,
        otpCooldownSeconds
      )
    : 0;
  const resendsRemaining = Math.max(0, otpMaxResends - otpResendCount);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLocalError(null);
    setPreservedNotice(null);
    clearAuthError();
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setPreservedNotice(null);
    clearAuthError();

    const phoneCheck = validatePhoneNumber(phoneInput, countryCode);
    if (!phoneCheck.valid) {
      setLocalError(phoneCheck.error);
      return;
    }

    if (mode === 'register') {
      const userErr = validateUsername(username);
      if (userErr) {
        setLocalError(userErr);
        return;
      }
    }

    const ok = await sendOtp({
      mode,
      phoneE164: phoneCheck.normalized,
      username: mode === 'register' ? username.trim() : undefined,
      displayName: mode === 'register' ? displayName.trim() || username.trim() : undefined,
      recaptchaContainerId: RECAPTCHA_CONTAINER_ID,
    });
    if (ok) {
      setOtpCode('');
      setNowMs(Date.now());
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setPreservedNotice(null);
    clearAuthError();

    const otpCheck = validateOtpCode(otpCode);
    if (!otpCheck.valid) {
      setLocalError(otpCheck.error);
      return;
    }

    const res = await verifyOtpAndComplete(otpCheck.cleaned);
    if (res.ok) {
      if (res.existingAccountPreserved) {
        setPreservedNotice('This phone number already had an account — your existing scores, level, and badges were preserved.');
      } else {
        navigate('dashboard');
      }
    }
  };

  const handleResend = async () => {
    setLocalError(null);
    clearAuthError();
    const ok = await resendOtp(RECAPTCHA_CONTAINER_ID);
    if (ok) {
      setOtpCode('');
      setNowMs(Date.now());
    }
  };

  const handleChangeNumber = () => {
    setOtpCode('');
    setLocalError(null);
    setPreservedNotice(null);
    resetOtpFlow();
  };

  if (isSignedIn) {
    const maskedPhone = privateUser?.phoneNumber
      ? maskPhoneNumber(privateUser.phoneNumber)
      : '';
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
          {maskedPhone && (
            <p className="text-xs font-mono text-[#6E7B73] mb-4">
              {maskedPhone} &middot; Private
            </p>
          )}
          {preservedNotice && (
            <p role="status" className="text-xs text-[#86EFAC] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3.5 py-2.5 mb-5 text-left">
              {preservedNotice}
            </p>
          )}

          <div className="space-y-3 mt-6">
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
  const activeMode = otpStepActive ? pendingMode : mode;

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark className="w-10 h-10" />
          <div>
            <p className="font-display text-2xl font-bold text-[#F1F5F2] leading-none">
              UG MODS
            </p>
            <p className="text-xs text-[#9BA8A0] mt-0.5">Phone Verification Sign-In</p>
          </div>
        </div>

        {/* Mode toggle (only shown before OTP step) */}
        {!otpStepActive && (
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
          {otpStepActive
            ? 'Verify SMS Code'
            : activeMode === 'login'
              ? 'Sign In with Phone'
              : 'Create Player Account'}
        </h1>
        <p className="text-sm text-[#9BA8A0] leading-relaxed mb-6">
          {otpStepActive ? (
            <>
              Enter the 6-digit verification code sent via SMS to{' '}
              <span className="font-mono text-[#F1F5F2]">
                {pendingPhoneE164 ? maskPhoneNumber(pendingPhoneE164) : 'your phone'}
              </span>
              .
            </>
          ) : activeMode === 'login' ? (
            'Verify your phone number with a 6-digit SMS code to restore your scores, level, and badges.'
          ) : (
            'Register with your phone number and chosen username. Ugandan (+256) and international numbers are supported.'
          )}
        </p>

        {/* Step 1: Phone number (+ username on Register) */}
        {!otpStepActive ? (
          <form onSubmit={(e) => void handleSendOtp(e)} noValidate className="space-y-4">
            <div>
              <label htmlFor="auth-country" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
                Country Code
              </label>
              <select
                id="auth-country"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
              >
                {COMMON_COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="auth-phone" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
                Phone Number
              </label>
              <div className="flex items-stretch">
                {countryCode !== 'other' && (
                  <span className="inline-flex items-center px-3 rounded-l-lg bg-[#1B2520] border border-r-0 border-white/[0.12] font-mono text-sm text-[#22C55E] shrink-0">
                    {countryCode}
                  </span>
                )}
                <input
                  id="auth-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  placeholder={selectedCountry.placeholder}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className={`w-full px-3.5 py-2.5 bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] font-mono placeholder:text-[#6E7B73] ${
                    countryCode !== 'other' ? 'rounded-r-lg' : 'rounded-lg'
                  }`}
                />
              </div>
              <p className="text-[11px] text-[#6E7B73] mt-1.5">
                {countryCode === '+256'
                  ? 'Enter 772 123 456 or 0772 123 456. Include +country code for other countries.'
                  : 'Enter your mobile number with digits only, or full international format starting with +.'}
              </p>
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
                    required
                    minLength={2}
                    maxLength={32}
                    autoComplete="username"
                    placeholder="cranes_striker"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2] placeholder:text-[#6E7B73]"
                  />
                  <p className="text-[11px] text-[#6E7B73] mt-1">
                    Shown on leaderboards. Letters, numbers, underscores, and hyphens only.
                  </p>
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

            {/* Firebase reCAPTCHA widget mount point */}
            <div className="overflow-x-auto empty:hidden">
              <div id={RECAPTCHA_CONTAINER_ID} className="empty:hidden" />
            </div>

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
              <Smartphone className="w-4 h-4" aria-hidden="true" />
              {authBusy ? 'Sending SMS code...' : 'Send 6-Digit SMS Code'}
            </button>
          </form>
        ) : (
          /* Step 2: 6-digit SMS OTP verification */
          <form onSubmit={(e) => void handleVerifyOtp(e)} noValidate className="space-y-4">
            <div>
              <label htmlFor="auth-otp" className="block text-xs font-medium text-[#F1F5F2] mb-1.5">
                6-Digit Verification Code
              </label>
              <input
                id="auth-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-4 py-3 rounded-lg bg-[#141C18] border border-white/[0.12] text-center text-2xl tracking-[0.45em] font-mono text-[#F1F5F2] placeholder:text-[#6E7B73]/50"
              />
            </div>

            {/* Keep reCAPTCHA container mounted for resends */}
            <div className="overflow-x-auto">
              <div id={RECAPTCHA_CONTAINER_ID} />
            </div>

            {authNotice && !shownError && (
              <p role="status" className="text-xs text-[#86EFAC] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-3.5 py-2.5">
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
              disabled={authBusy || otpCode.length !== 6}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {authBusy ? 'Verifying code...' : 'Verify Code & Continue'}
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 text-xs">
              <button
                type="button"
                onClick={handleChangeNumber}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 text-[#9BA8A0] hover:text-[#F1F5F2] disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Change phone number
              </button>

              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={authBusy || cooldownRemaining > 0 || resendsRemaining <= 0}
                className="inline-flex items-center gap-1.5 font-medium text-[#22C55E] hover:text-[#4ADE80] disabled:text-[#6E7B73] disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                {resendsRemaining <= 0
                  ? 'Resend limit reached'
                  : cooldownRemaining > 0
                    ? `Resend in ${cooldownRemaining}s`
                    : `Resend code (${resendsRemaining} left)`}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-4">
          <div className="flex items-start gap-2.5 text-xs text-[#9BA8A0] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              One verified phone number maps to one player account. Your number stays strictly private and is never shown on public profiles or leaderboards.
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
