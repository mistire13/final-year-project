const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');

const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/portal/fingerprintPresentation.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const context = { exports: {} };
vm.runInNewContext(source, context);
const { fingerprintFailureMessage, pickupRequestError, unresolvedPickupSlot } = context.exports;

test('scanner communication failures are distinguished from fingerprint quality', () => {
  for (const raw of ['Scanner error: CAPTURE 1', 'Scanner error: IMAGE 254', 'Scanner error: SEARCH 255']) {
    assert.match(fingerprintFailureMessage(raw), /communication error/);
    assert.doesNotMatch(fingerprintFailureMessage(raw), /could not read the fingerprint clearly/);
  }
  for (const raw of ['Scanner error: IMAGE 6', 'Scanner error: IMAGE 7', 'Scanner error: CAPTURE 3']) {
    assert.match(fingerprintFailureMessage(raw), /could not read the fingerprint clearly/);
  }
  assert.match(fingerprintFailureMessage('Scanner error: SEARCH 12'), /SEARCH 12/);
});

test('unauthorized pickup requests identify the session rather than the scanner', () => {
  const expired = pickupRequestError({response: {status: 401}}, 'Invalid session token');
  assert.equal(expired.sessionError, true);
  assert.match(expired.message, /Sign in again/);
  const forbidden = pickupRequestError({response: {status: 403}}, 'Pickup not authorized');
  assert.equal(forbidden.sessionError, false);
  assert.equal(forbidden.message, 'Pickup not authorized');
});

test('pickup offers existing-fingerprint recovery only for an unlinked slot', () => {
  const missing = unresolvedPickupSlot(10, {reason_code: 'unlinked_slot'});
  assert.equal(missing.state, 'needs-review');
  assert.match(missing.message, /slot #10\b/);
  assert.match(missing.message, /Scan existing fingerprint/);

  const conflict = unresolvedPickupSlot(7, {reason_code: 'ambiguous_slot'});
  assert.equal(conflict.state, 'needs-review');
  assert.match(conflict.message, /slot #7.*more than one guardian/);
  assert.doesNotMatch(conflict.message, /Scan existing fingerprint/);

  const denied = unresolvedPickupSlot(3, {reason_code: 'guardian_not_authorized'});
  assert.equal(denied.state, 'denied');
  assert.doesNotMatch(denied.message, /Scan existing fingerprint/);

  const olderServer = unresolvedPickupSlot(9, {reason: 'Verify the adult manually.'});
  assert.equal(olderServer.state, 'needs-review');
  assert.match(olderServer.message, /slot #9.*Verify the adult manually/);
});
