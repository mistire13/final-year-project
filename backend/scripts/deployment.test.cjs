'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const { databaseConnection } = require('../src/config/database-connection');
const { frontendRouter } = require('../src/middleware/frontend');

test('addon URL credentials are never used for tenant/control runtime pools', () => {
  const env = { DATABASE_URL: 'postgres://owner:p%40ss@database:5433/ankelba?sslmode=require',
    APP_DB_PASSWORD: 'tenant-test', CONTROL_DB_PASSWORD: 'control-test' };
  assert.equal(databaseConnection('migration', env).password, 'p@ss');
  const tenant = databaseConnection('tenant', env);
  assert.equal(tenant.user, 'ankelba_tenant_app');
  assert.equal(tenant.password, 'tenant-test');
  assert.equal(tenant.host, 'database');
  assert.equal(tenant.port, 5433);
  assert.deepEqual(tenant.ssl, { rejectUnauthorized: true });
  assert.equal(databaseConnection('control', env).password, 'control-test');
  assert.equal(databaseConnection('tenant', { DATABASE_URL: env.DATABASE_URL }).password, undefined);
  assert.equal(databaseConnection('migration', { ...env, DB_SSL: 'false' }).ssl, false);
  assert.throws(() => databaseConnection('migration', { DATABASE_URL: 'invalid' }), /PostgreSQL/);
});

test('split local database settings remain supported', () => {
  const config = databaseConnection('migration', { DB_HOST: '127.0.0.1', DB_NAME: 'local_test', DB_USER: 'owner', DB_PASSWORD: 'test' });
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.database, 'local_test');
  assert.equal(config.user, 'owner');
});

test('website deep links work while missing API/assets stay 404', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ankelba-web-'));
  fs.writeFileSync(path.join(directory, 'index.html'), '<html>website fixture</html>');
  fs.mkdirSync(path.join(directory, 'api'));
  fs.writeFileSync(path.join(directory, 'api', 'private.txt'), 'must never be served');
  const app = express();
  app.use(frontendRouter(directory));
  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); fs.rmSync(directory, { recursive: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const route of ['/', '/portal/daycare', '/login']) {
    const res = await fetch(base + route, { headers: { Accept: 'text/html' } });
    assert.equal(res.status, 200);
    assert.match(await res.text(), /website fixture/);
    assert.equal(res.headers.get('cache-control'), 'no-cache');
  }
  for (const route of ['/api', '/api/missing', '/api/private.txt', '/missing.js']) {
    assert.equal((await fetch(base + route, { headers: { Accept: 'text/html' } })).status, 404);
  }
  assert.equal((await fetch(base + '/login', { method: 'POST' })).status, 404);
});

test('package start script uses production bootstrap when NODE_ENV=production', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  assert.equal(pkg.scripts.start, 'node scripts/start.cjs');
  const entry = fs.readFileSync(path.join(__dirname, './start.cjs'), 'utf8');
  assert.match(entry, /NODE_ENV === 'production'/);
  assert.match(entry, /start-production\.cjs/);
});
