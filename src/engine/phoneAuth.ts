/**
 * Pure phone number normalization, OTP validation, resend rate-limiting,
 * phone masking, and Firebase Phone Auth error-mapping helpers.
 * Defaults to Ugandan numbers (+256) while supporting international E.164 numbers.
 */

export const DEFAULT_COUNTRY_CODE = '+256';
export const OTP_LENGTH = 6;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const MAX_OTP_RESENDS = 3;

export const COMMON_COUNTRY_CODES: { code: string; label: string; short: string; placeholder: string }[] = [
  { code: '+256', label: 'Uganda (+256)', short: 'UG', placeholder: '772 123 456' },
  { code: '+254', label: 'Kenya (+254)', short: 'KE', placeholder: '712 345 678' },
  { code: '+255', label: 'Tanzania (+255)', short: 'TZ', placeholder: '712 345 678' },
  { code: '+250', label: 'Rwanda (+250)', short: 'RW', placeholder: '788 123 456' },
  { code: '+234', label: 'Nigeria (+234)', short: 'NG', placeholder: '802 123 4567' },
  { code: '+233', label: 'Ghana (+233)', short: 'GH', placeholder: '24 123 4567' },
  { code: '+27', label: 'South Africa (+27)', short: 'ZA', placeholder: '82 123 4567' },
  { code: '+44', label: 'United Kingdom (+44)', short: 'GB', placeholder: '7700 900077' },
  { code: '+1', label: 'United States / Canada (+1)', short: 'US', placeholder: '415 555 0199' },
  { code: 'other', label: 'Other country code', short: 'INTL', placeholder: '+49 151 23456789' },
];

export const E164_REGEX = /^\+[1-9]\d{7,14}$/;
const OTP_REGEX = /^\d{6}$/;

/**
 * Normalizes a local or international phone number into E.164 format.
 * Uses `defaultCountryCode` (default "+256" Uganda) when no leading "+" or "00" is provided.
 */
export function normalizePhoneNumber(
  raw: string,
  defaultCountryCode: string = DEFAULT_COUNTRY_CODE
): string {
  const cleaned = raw.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) return '';

  // Reject non-numeric content (except leading '+')
  if (!/^\+?\d+$/.test(cleaned)) {
    return cleaned;
  }

  // Already has explicit international '+'
  if (cleaned.startsWith('+')) {
    return cleaned;
  }

  // International 00 prefix -> +
  if (cleaned.startsWith('00')) {
    return `+${cleaned.slice(2)}`;
  }

  const normalizedCode = defaultCountryCode === 'other'
    ? ''
    : defaultCountryCode.replace(/[^\d+]/g, '');
  const codeWithPlus = normalizedCode
    ? (normalizedCode.startsWith('+') ? normalizedCode : `+${normalizedCode}`)
    : '';
  const codeDigits = codeWithPlus.replace('+', '');

  // If user pasted full number including selected country code digits (e.g. 256772123456)
  if (codeDigits && cleaned.startsWith(codeDigits) && cleaned.length >= codeDigits.length + 7) {
    return `+${cleaned}`;
  }

  // Handle Ugandan local format even if another default wasn't passed
  if (codeDigits === '256' || !codeDigits) {
    if (/^0[37]\d{8}$/.test(cleaned)) {
      return `+256${cleaned.slice(1)}`;
    }
    if (/^[37]\d{8}$/.test(cleaned)) {
      return `+256${cleaned}`;
    }
  }

  // For selected country code, strip single leading trunk '0' (common in UG, KE, TZ, UK, NG, GH, ZA)
  if (codeWithPlus) {
    const national = cleaned.startsWith('0') ? cleaned.slice(1) : cleaned;
    return `${codeWithPlus}${national}`;
  }

  return `+${cleaned}`;
}

export function validatePhoneNumber(
  raw: string,
  defaultCountryCode: string = DEFAULT_COUNTRY_CODE
): { valid: boolean; normalized: string; error: string | null } {
  const normalized = normalizePhoneNumber(raw, defaultCountryCode);
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Enter your mobile phone number.' };
  }
  if (!/^\+\d+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Phone number can only contain digits, spaces, dashes, and an optional leading +.',
    };
  }
  // Extra strict length check for Ugandan +256 numbers (must be +256 followed by 9 digits)
  if (normalized.startsWith('+256') && !/^\+256[2347]\d{8}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid Ugandan number (e.g. 772 123 456 or +256 772 123 456).',
    };
  }
  if (!E164_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid phone number with country code (e.g. +256772123456).',
    };
  }
  return { valid: true, normalized, error: null };
}

export function validateOtpCode(raw: string): { valid: boolean; cleaned: string; error: string | null } {
  const cleaned = raw.replace(/\s+/g, '').trim();
  if (!cleaned) {
    return { valid: false, cleaned: '', error: 'Enter the 6-digit verification code.' };
  }
  if (!OTP_REGEX.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Verification code must be exactly 6 digits.',
    };
  }
  return { valid: true, cleaned, error: null };
}

export function maskPhoneNumber(normalized: string): string {
  if (!normalized) return '';
  const digitsOnly = normalized.replace(/[^\d+]/g, '');
  if (digitsOnly.length < 7) return digitsOnly;
  const prefix = digitsOnly.startsWith('+256')
    ? '+256'
    : digitsOnly.startsWith('+1')
      ? '+1'
      : digitsOnly.slice(0, Math.min(4, digitsOnly.length - 4));
  const suffix = digitsOnly.slice(-3);
  return `${prefix} ••••••${suffix}`;
}

export interface OtpResendState {
  resendCount: number;
  lastSentAtMs: number;
}

export function getResendCooldownRemaining(
  state: OtpResendState,
  nowMs: number,
  cooldownSeconds: number = OTP_RESEND_COOLDOWN_SECONDS
): number {
  if (!state.lastSentAtMs) return 0;
  const elapsedSec = Math.floor((nowMs - state.lastSentAtMs) / 1000);
  return Math.max(0, cooldownSeconds - elapsedSec);
}

export function canResendOtp(
  state: OtpResendState,
  nowMs: number,
  maxResends: number = MAX_OTP_RESENDS,
  cooldownSeconds: number = OTP_RESEND_COOLDOWN_SECONDS
): { allowed: boolean; remainingSeconds: number; reason: string | null } {
  if (state.resendCount >= maxResends) {
    return {
      allowed: false,
      remainingSeconds: 0,
      reason: `Maximum resend limit (${maxResends}) reached. Please wait a few minutes or double-check your phone number.`,
    };
  }
  const remainingSeconds = getResendCooldownRemaining(state, nowMs, cooldownSeconds);
  if (remainingSeconds > 0) {
    return {
      allowed: false,
      remainingSeconds,
      reason: `Please wait ${remainingSeconds}s before requesting another SMS code.`,
    };
  }
  return { allowed: true, remainingSeconds: 0, reason: null };
}

export function mapFirebasePhoneAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : '';

  switch (code) {
    case 'auth/invalid-phone-number':
      return 'That phone number format is invalid. Use country code format such as +256772123456.';
    case 'auth/missing-phone-number':
      return 'Enter your phone number to receive a 6-digit SMS code.';
    case 'auth/invalid-verification-code':
      return 'Incorrect 6-digit verification code. Check the SMS and try again.';
    case 'auth/code-expired':
      return 'This verification code has expired. Request a new SMS code.';
    case 'auth/session-expired':
      return 'Your verification session expired. Please request a new SMS code.';
    case 'auth/too-many-requests':
      return 'Too many verification attempts. Please wait a few minutes before trying again.';
    case 'auth/quota-exceeded':
      return 'SMS verification quota has been temporarily reached. Please try again later.';
    case 'auth/captcha-check-failed':
      return 'reCAPTCHA verification failed. Please reload and try again.';
    case 'auth/missing-verification-code':
      return 'Enter the 6-digit code sent to your phone.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Phone Sign-In is not enabled yet in Firebase Console. Ask the site administrator to enable Authentication → Sign-in method → Phone.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Firebase Phone Sign-In yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/app-not-authorized':
      return 'This web app is not authorized to use Firebase Phone Authentication.';
    case 'auth/invalid-app-credential':
      return 'Application verification failed. Ensure reCAPTCHA completed and your domain is authorized in Firebase Console.';
    case 'auth/billing-not-enabled':
      return 'SMS delivery requires Blaze billing or configured test phone numbers in Firebase Console.';
    default:
      if (message.includes('reCAPTCHA') || message.includes('recaptcha')) {
        return 'Security verification (reCAPTCHA) did not complete. Please refresh and try again.';
      }
      return message || 'Phone verification failed. Please try again.';
  }
}
