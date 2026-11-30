'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { randomBytes, createHash } = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { withIsolatedDatabase, assertTestDatabaseName, ownedDatabases } = require('./helpers/auth-test-database.cjs');
const { securityConfig, securityEnvironment, finishMfa } = require('./helpers/auth-security-fixtures.cjs');
const { createAccountRecovery } = require('../src/modules/account-recovery');

const origin = 'http://localhost:8081';
const password = 'App-test-password-814!';
const forbiddenDatabase = process.env.DB_NAME || 'ankelba_dev';

async function fixture(db) {
  await db('roles').insert([{ id: 1, name: 'admin' }, { id: 2, name: 'caregiver' }, { id: 3, name: 'parent' }]).onConflict('id').ignore();
  const suffix = randomBytes(4).toString('hex');
  const [daycare] = await db('daycares').insert({
    name: 'Full application fixture', slug: `app-${suffix}`, login_code: `app-${suffix}`,
    contact_email: `contact-${suffix}@example.invalid`, status: 'active',
  }).returning('*');
  const passwordHash = await bcrypt.hash(password, 4);
  const [admin, parent] = await db('users').insert([
    { name: 'App admin', email: `admin-${suffix}@example.invalid`, role_id: 1 },
    { name: 'App parent', email: `parent-${suffix}@example.invalid`, role_id: 3 },
  ].map(user => ({ ...user, password_hash: passwordHash, status: 'active', daycare_id: daycare.id }))).returning('*');
  return { daycare, admin, parent };
}

function bounded(promise, milliseconds, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds); }),
  ]).finally(() => clearTimeout(timer));
}

async function withAppWorker(name, enabled, work) {
  assertTestDatabaseName(name);
  const child = fork(path.resolve(__dirname, './helpers/auth-app-worker.cjs'), [], {
    cwd: path.resolve(__dirname, '..'),
    env: {
      ...process.env,
      ...securityEnvironment,
      DB_NAME: name,
      DB_HOST: process.env.DB_HOST || 'localhost',
      // Migration-017 wiring fixtures intentionally use their generated DB's
      // owner. Restricted current-schema wiring is covered by essential-security.
      APP_DB_USER: process.env.DB_USER || 'postgres',
      APP_DB_PASSWORD: process.env.DB_PASSWORD,
      CONTROL_DB_USER: process.env.DB_USER || 'postgres',
      CONTROL_DB_PASSWORD: process.env.DB_PASSWORD,
      AUTH_TEST_FORBIDDEN_DB: forbiddenDatabase,
      NODE_ENV: 'test',
      DAYCARE_AUTH_ENABLED: String(enabled),
      DAYCARE_AUTH_ALLOWED_ORIGINS: origin,
      JWT_SECRET: 'synthetic-app-wiring-secret-only',
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  // This closure owns only this fork. Never discover or kill unrelated PIDs.
  const exited = once(child, 'exit');
  let exitedAlready = false;
  child.once('exit', () => { exitedAlready = true; });
  try {
    const ready = await bounded(new Promise((resolve, reject) => {
      child.on('message', message => {
        if (message?.type === 'ready') resolve(message);
        if (message?.type === 'startup-error') reject(new Error('Isolated app worker failed during startup'));
      });
      child.once('error', reject);
      child.once('exit', () => reject(new Error('Isolated app worker exited before readiness')));
    }), 20000, 'Isolated app worker startup timed out');
    assert.equal(ready.database, name);
    assert.ok(Number.isInteger(ready.port) && ready.port > 0 && ready.port <= 65535);
    const request = async (method, route, body, headers = {}) => {
      const response = await fetch(`http://127.0.0.1:${ready.port}${route}`, {
        method,
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(10000), redirect: 'manual',
      });
      const text = await response.text();
      let json;
      try { json = JSON.parse(text); } catch { json = null; }
      return { status: response.status, body: json, text, headers: response.headers, cookie: response.headers.get('set-cookie')?.split(';')[0] };
    };
    await work(request);
  } finally {
    assertTestDatabaseName(name);
    if (child.connected) child.send({ type: 'shutdown' });
    if (!exitedAlready) {
      try { await bounded(exited, 7000, 'Isolated app worker did not shut down'); }
      catch {
        if (!exitedAlready) child.kill('SIGTERM');
        try { await bounded(exited, 3000, 'Isolated app worker did not terminate'); }
        catch {
          if (!exitedAlready) child.kill('SIGKILL');
          await bounded(exited, 5000, 'Unable to close the owned isolated app worker');
        }
      }
    }
    // withIsolatedDatabase cannot DROP until this child has exited and released
    // its application pool, and the parent's pool/Knex are also closed.
    assert.ok(exitedAlready, 'The owned application worker must exit before cleanup');
  }
}

test('application wiring enforces single unified authentication and ignores retired preview toggle', { timeout: 120000 }, async t => {
  await withIsolatedDatabase(async ({ db, name }) => {
    const f = await fixture(db);
    await withAppWorker(name, true, async request => {
      await t.test('retired preview endpoints and alternate auth switching remain disabled in app.js', async () => {
        const invalid = await request('POST', '/api/auth/login', { email: 'invalid-email', password });
        assert.equal(invalid.status, 422);
        const platformRoute = await request('POST', '/api/platform/auth/login', { email: f.admin.email, password });
        assert.equal(platformRoute.status, 404);
      });

      await t.test('unversioned JWTs are rejected and unified JWT login preserves role restrictions', async () => {
        const unversioned = jwt.sign({ userId: f.admin.id, role: 'admin', daycareId: f.daycare.id }, 'synthetic-app-wiring-secret-only');
        for (const route of ['/api/auth/me', '/api/users', '/api/portal/workspace']) {
          assert.equal((await request('GET', route, undefined, { Authorization: `Bearer ${unversioned}` })).status, 401);
        }
        const adminLogin = await request('POST', '/api/auth/login', { email: f.admin.email, password });
        assert.equal(adminLogin.status, 200, adminLogin.text);
        const listed = await request('GET', '/api/users', undefined, { Authorization: `Bearer ${adminLogin.body.token}` });
        assert.equal(listed.status, 200, listed.text);
        assert.equal(listed.body.total, 2);
        const parentLogin = await request('POST', '/api/auth/login', { email: f.parent.email, password });
        assert.equal(parentLogin.status, 200, parentLogin.text);
        assert.equal((await request('GET', '/api/users', undefined, { Authorization: `Bearer ${parentLogin.body.token}` })).status, 403);
      });
    });

    await t.test('preview disabled retains unified validation and rejects unversioned JWTs', async () => {
      await withAppWorker(name, false, async request => {
        const invalid = await request('POST', '/api/auth/login', { email: 'invalid-email', password });
        assert.equal(invalid.status, 422);
        const token = jwt.sign({ userId: f.admin.id, role: 'admin', daycareId: f.daycare.id }, 'synthetic-app-wiring-secret-only');
        const profile = await request('GET', '/api/auth/me', undefined, { Authorization: `Bearer ${token}` });
        assert.equal(profile.status, 401, profile.text);
      });
    });
  });
  assert.equal(ownedDatabases.size, 0);
});
