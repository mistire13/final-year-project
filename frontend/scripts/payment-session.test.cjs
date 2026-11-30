const test = require('node:test');
const assert = require('node:assert/strict');
const { canCancelPaymentSession } = require('../src/landing/paymentSession.ts');
test('only unpaid pending sessions offer visitor cancellation', () => {
  assert.equal(canCancelPaymentSession(null), false);
  assert.equal(canCancelPaymentSession({ status: 'pending' }), true);
  assert.equal(canCancelPaymentSession({ status: 'pending', payment_reference: 'submitted-receipt' }), false);
  for (const status of ['verification_pending', 'verified', 'consumed', 'rejected', 'resolved', 'cancelled']) {
    assert.equal(canCancelPaymentSession({ status }), false, status);
  }
});
