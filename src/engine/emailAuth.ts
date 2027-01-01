/**
 * Pure email/password normalization, validation, masking,
 * and Firebase Email/Password Auth error-mapping helpers.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 128;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(raw: string): { valid: boolean; normalized: string; error: string | null } {
  const normalized = normalizeEmail(raw);
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Enter your email address.' };
  }
  if (normalized.length > 200) {
    return { valid: false, normalized, error: 'Email address is too long (maximum 200 characters).' };
  }
  if (!EMAIL_REGEX.test(normalized)) {
    return { valid: false, normalized, error: 'Enter a valid email address (e.g. player@example.com).' };
  }
  return { valid: true, normalized, error: null };
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Enter your password.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validatePasswordConfirmation(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) {
    return 'Confirm your password.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

export function maskEmail(raw: string): string {
  const normalized = normalizeEmail(raw);
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0) return normalized;
  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex);
  if (local.length <= 2) {
    return `${local[0]}•${domain}`;
  }
  return `${local.slice(0, 2)}${'•'.repeat(Math.min(local.length - 2, 5))}${domain}`;
}

export function mapFirebaseEmailAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'That email address format is invalid.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact an administrator for help.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In to access it.';
    case 'auth/weak-password':
      return `Choose a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`;
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console yet.';
    case 'auth/missing-email':
      return 'Enter your email address first.';
    default:
      return message || 'Authentication failed. Please try again.';
  }
}
