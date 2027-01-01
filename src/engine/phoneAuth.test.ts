import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canResendOtp,
  getResendCooldownRemaining,
  mapFirebasePhoneAuthError,
  maskPhoneNumber,
  MAX_OTP_RESENDS,
  normalizePhoneNumber,
  OTP_RESEND_COOLDOWN_SECONDS,
  validateOtpCode,
  validatePhoneNumber,
} from './phoneAuth';

test('normalizes Ugandan local and international phone numbers to E.164', () => {
  assert.equal(normalizePhoneNumber('0772 123 456'), '+256772123456');
  assert.equal(normalizePhoneNumber('772123456'), '+256772123456');
  assert.equal(normalizePhoneNumber('256701987654'), '+256701987654');
  assert.equal(normalizePhoneNumber('+256 782-555-111'), '+256782555111');
  assert.equal(normalizePhoneNumber('0712 345 678', '+254'), '+254712345678');
  assert.equal(normalizePhoneNumber('00447700900077', 'other'), '+447700900077');
  assert.equal(normalizePhoneNumber('+1 415 555 0199', '+256'), '+14155550199');
});

test('validates phone numbers and rejects malformed inputs', () => {
  assert.equal(validatePhoneNumber('+256772123456').valid, true);
  assert.equal(validatePhoneNumber('0755123456').valid, true);
  assert.equal(validatePhoneNumber('782111222').valid, true);
  assert.equal(validatePhoneNumber('+447700900077', 'other').valid, true);
  assert.equal(validatePhoneNumber('077212').valid, false);
  assert.equal(validatePhoneNumber('+256123').valid, false);
  assert.equal(validatePhoneNumber('').valid, false);
  assert.equal(validatePhoneNumber('abc-def-ghij').valid, false);
});

test('validates exact 6-digit OTP verification codes', () => {
  assert.deepEqual(validateOtpCode('123456'), { valid: true, cleaned: '123456', error: null });
  assert.deepEqual(validateOtpCode('123 456'), { valid: true, cleaned: '123456', error: null });
  assert.equal(validateOtpCode('12345').valid, false);
  assert.equal(validateOtpCode('1234567').valid, false);
  assert.equal(validateOtpCode('12ab56').valid, false);
  assert.equal(validateOtpCode('').valid, false);
});

test('masks phone numbers safely without revealing middle digits', () => {
  assert.equal(maskPhoneNumber('+256772123456'), '+256 ••••••456');
  assert.equal(maskPhoneNumber('+14155550199'), '+1 ••••••199');
  assert.equal(maskPhoneNumber('+447700900077'), '+447 ••••••077');
});

test('enforces OTP resend cooldown timer and maximum resend cap', () => {
  const start = 1_000_000;
  const fresh = { resendCount: 0, lastSentAtMs: start };
  assert.equal(getResendCooldownRemaining(fresh, start + 15_000), OTP_RESEND_COOLDOWN_SECONDS - 15);
  assert.equal(canResendOtp(fresh, start + 15_000).allowed, false);
  assert.equal(canResendOtp(fresh, start + OTP_RESEND_COOLDOWN_SECONDS * 1000).allowed, true);

  const maxed = { resendCount: MAX_OTP_RESENDS, lastSentAtMs: start };
  const maxedResult = canResendOtp(maxed, start + 999_000);
  assert.equal(maxedResult.allowed, false);
  assert.match(maxedResult.reason ?? '', /Maximum resend limit/);
});

test('maps Firebase Phone Auth error codes to clear messages', () => {
  assert.match(
    mapFirebasePhoneAuthError({ code: 'auth/invalid-verification-code' }),
    /Incorrect 6-digit/
  );
  assert.match(
    mapFirebasePhoneAuthError({ code: 'auth/operation-not-allowed' }),
    /not enabled yet in Firebase Console/
  );
  assert.match(
    mapFirebasePhoneAuthError({ code: 'auth/too-many-requests' }),
    /Too many verification attempts/
  );
});
