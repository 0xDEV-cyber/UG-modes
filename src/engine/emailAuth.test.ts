import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapFirebaseEmailAuthError,
  maskEmail,
  normalizeEmail,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from './emailAuth';

test('normalizes and validates email addresses', () => {
  assert.equal(normalizeEmail('  Player@Example.COM '), 'player@example.com');
  assert.equal(validateEmail('player@example.com').valid, true);
  assert.equal(validateEmail('  KATO.DENIS@gmail.com  ').normalized, 'kato.denis@gmail.com');
  assert.equal(validateEmail('').valid, false);
  assert.equal(validateEmail('not-an-email').valid, false);
  assert.equal(validateEmail('player@domain').valid, false);
});

test('validates passwords and password confirmations', () => {
  assert.ok(validatePassword('') !== null);
  assert.ok(validatePassword('12345') !== null);
  assert.equal(validatePassword('cranes1978'), null);
  assert.ok(validatePasswordConfirmation('cranes1978', 'cranes1979') !== null);
  assert.equal(validatePasswordConfirmation('cranes1978', 'cranes1978'), null);
});

test('masks email addresses safely for private display', () => {
  assert.equal(maskEmail('arigyewisdom7@gmail.com'), 'ar•••••@gmail.com');
  assert.equal(maskEmail('ab@ugmods.org'), 'a•@ugmods.org');
});

test('maps Firebase Email/Password auth error codes clearly', () => {
  assert.match(
    mapFirebaseEmailAuthError({ code: 'auth/invalid-credential' }),
    /Incorrect email or password/
  );
  assert.match(
    mapFirebaseEmailAuthError({ code: 'auth/email-already-in-use' }),
    /already exists/
  );
  assert.match(
    mapFirebaseEmailAuthError({ code: 'auth/too-many-requests' }),
    /Too many failed attempts/
  );
});
