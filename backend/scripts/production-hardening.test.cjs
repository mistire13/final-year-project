'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { withCurrentDatabase } = require('./helpers/auth-test-database.cjs');
const { createPaymentService } = require('../src/modules/saas/subscription-payments.service');
const { acquireInstance } = require('../src/config/single-instance');
const { passwordSchema } = require('../src/config/password-policy');

test('new passwords require eight characters without bcrypt UTF-8 truncation', () => {
  assert.ok(passwordSchema.validate('short7!').error);
  assert.equal(passwordSchema.validate('Pass1234').error, undefined);
  assert.equal(passwordSchema.validate('Long-password-123').error, undefined);
  assert.ok(passwordSchema.validate('ሀ'.repeat(25)).error);
  assert.equal(passwordSchema.validate('ሀ'.repeat(24)).error, undefined);
});

test('cancellation authenticates the owner and cannot erase submitted money', async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    const service = createPaymentService(pool, { accounts: { cbe: { enabled: true, account_holder: 'Test receiver', account_number: '1000000901' } } });
    const make = async () => {
      await db('subscription_packages').where({ code: 'standard' }).update({ monthly_price: 100 });
      return service.create({ email: `${crypto.randomUUID()}@example.invalid`, package_code: 'standard', billing_cycle: 'monthly', provider: 'cbe' });
    };
    const item = await make();
    await assert.rejects(service.cancel(item.id, { token: crypto.randomBytes(32).toString('base64url'), acknowledge_unpaid: true }), e => e.statusCode === 404);
    await assert.rejects(service.cancel(item.id, { token: item.token }), e => e.statusCode === 422);
    const body = { token: item.token, acknowledge_unpaid: true };
    const results = await Promise.all([service.cancel(item.id, body), service.cancel(item.id, body)]);
    assert.ok(results.every(r => r.status === 'cancelled'));
    assert.equal((await service.status(item.id, { token: item.token })).status, 'cancelled');
    await assert.rejects(service.verify(item.id, { token: item.token, provider: 'cbe', reference: 'https://mbreciept.cbe.com.et/SYNTHETIC-CANCELLED-1' }), e => e.statusCode === 409);
    for (const status of ['verification_pending', 'verified', 'consumed', 'resolved']) {
      const locked = await make();
      await db('subscription_payment_intents').where({ id: locked.id }).update({ status, payment_reference: `fixture-${locked.id}` });
      await assert.rejects(service.cancel(locked.id, { token: locked.token, acknowledge_unpaid: true }), e => e.statusCode === 409);
      assert.equal((await db('subscription_payment_intents').where({ id: locked.id }).first()).status, status);
    }
  });
});

test('only one instance can hold the database lease; release allows takeover', async () => {
  await withCurrentDatabase(async ({ name, pool }) => {
    const connection = { host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5432), database: name, user: process.env.DB_USER || 'postgres', password: process.env.DB_PASSWORD };
    const options = { connection, onLost: () => {}, timeoutMs: 0, retryMs: 10 };
    const first = await acquireInstance(options);
    try { await assert.rejects(acquireInstance(options), /Another Ankelba instance/); }
    finally { await first.close(); }
    const replacement = await acquireInstance(options);
    await replacement.close();
    let resolveLost;
    const loss = new Promise(resolve => { resolveLost = resolve; });
    const guarded = await acquireInstance({ ...options, connection: { ...connection, application_name: 'single-instance-loss-test' }, onLost: resolveLost });
    try {
      await pool.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=current_database() AND application_name='single-instance-loss-test'");
      let timer;
      try { await Promise.race([loss, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Lease loss was not reported')), 3000); })]); }
      finally { clearTimeout(timer); }
    } finally { await guarded.close(); }
  });
});
