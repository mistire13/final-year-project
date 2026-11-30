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

test('production CORS allows same-origin web assets/API and rejects foreign API origins with 403', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ankelba-cors-web-'));
  fs.writeFileSync(path.join(directory, 'index.html'), '<html>cors fixture</html>');
  fs.mkdirSync(path.join(directory, 'assets'));
  fs.writeFileSync(path.join(directory, 'assets', 'font.ttf'), 'font-bytes');

  const prev = {
    NODE_ENV: process.env.NODE_ENV,
    FRONTEND_DIST: process.env.FRONTEND_DIST,
    FRONTEND_URL: process.env.FRONTEND_URL,
    JWT_SECRET: process.env.JWT_SECRET,
    DAYCARE_AUTH_ENABLED: process.env.DAYCARE_AUTH_ENABLED,
  };
  process.env.NODE_ENV = 'production';
  process.env.FRONTEND_DIST = directory;
  process.env.FRONTEND_URL = 'https://configured-elsewhere.example.com/';
  process.env.JWT_SECRET = 'cors-test-secret-at-least-32-characters-long';
  process.env.DAYCARE_AUTH_ENABLED = 'false';

  delete require.cache[require.resolve('../src/app')];
  const app = require('../src/app');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    delete require.cache[require.resolve('../src/app')];
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(directory, { recursive: true });
  });

  const { port } = server.address();
  const http = require('node:http');
  const send = (route, headers) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: route, method: 'GET', headers }, res => {
      res.resume();
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers }));
    });
    req.on('error', reject);
    req.end();
  });
  const publicHost = 'ankelba.ethiodeploy.app';
  assert.equal((await send('/readyz', {})).status, 503);
  const standby = await send('/api/auth/me', {});
  assert.equal(standby.status, 503);
  assert.equal(standby.headers['retry-after'], '2');
  assert.equal((await send('/healthz', {})).status, 200);
  // The server sets this only after obtaining its database lease.
  app.locals.instanceReady = true;
  assert.equal((await send('/readyz', {})).status, 200);


  const sameOriginFont = await send('/assets/font.ttf', { Host: publicHost, Origin: `https://${publicHost}` });
  assert.equal(sameOriginFont.status, 200);
  assert.equal(sameOriginFont.headers['access-control-allow-origin'], `https://${publicHost}`);

  const sameOriginApi = await send('/api/auth/me', { Host: publicHost, Origin: `https://${publicHost}` });
  assert.equal(sameOriginApi.status, 401);
  assert.equal(sameOriginApi.headers['access-control-allow-origin'], `https://${publicHost}`);

  const foreignFont = await send('/assets/font.ttf', { Host: publicHost, Origin: 'https://evil.example.com' });
  assert.equal(foreignFont.status, 200);
  assert.equal(foreignFont.headers['access-control-allow-origin'], undefined);

  const foreignApi = await send('/api/auth/me', { Host: publicHost, Origin: 'https://evil.example.com' });
  assert.equal(foreignApi.status, 403);
});

test('Android APK download streams with attachment, no-transform, and Range support', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ankelba-apk-'));
  fs.writeFileSync(path.join(directory, 'index.html'), '<html>apk fixture</html>');
  fs.writeFileSync(path.join(directory, 'Ankelba-Parent-v1.0.0.apk'), 'PK0304SYNTHETIC_APK_BYTES');
  const prevUrl = process.env.ANDROID_APK_URL;
  delete process.env.ANDROID_APK_URL;

  const app = express();
  app.use(frontendRouter(directory));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    if (prevUrl === undefined) delete process.env.ANDROID_APK_URL;
    else process.env.ANDROID_APK_URL = prevUrl;
    fs.rmSync(directory, { recursive: true });
  });

  const base = `http://127.0.0.1:${server.address().port}`;
  const infoRes = await fetch(`${base}/app-release.json`);
  assert.equal(infoRes.status, 200);
  const info = await infoRes.json();
  assert.equal(info.available, true);
  assert.equal(info.sizeBytes, 25);

  const apkRes = await fetch(`${base}/Ankelba-Parent-v1.0.0.apk`);
  assert.equal(apkRes.status, 200);
  assert.equal(apkRes.headers.get('content-type'), 'application/vnd.android.package-archive');
  assert.equal(apkRes.headers.get('content-disposition'), 'attachment; filename="Ankelba-Parent-v1.0.0.apk"');
  assert.match(apkRes.headers.get('cache-control') || '', /no-transform/);
  assert.equal(apkRes.headers.get('accept-ranges'), 'bytes');
  assert.equal(await apkRes.text(), 'PK0304SYNTHETIC_APK_BYTES');

  const rangeRes = await fetch(`${base}/download/apk`, { headers: { Range: 'bytes=0-5' } });
  assert.equal(rangeRes.status, 206);
  assert.equal(rangeRes.headers.get('content-range'), 'bytes 0-5/25');
  assert.equal(await rangeRes.text(), 'PK0304');

  process.env.ANDROID_APK_URL = 'https://cdn.example.com/Ankelba-Parent-v1.0.0.apk';
  const redirectRes = await fetch(`${base}/Ankelba-Parent-v1.0.0.apk`, { redirect: 'manual' });
  assert.equal(redirectRes.status, 302);
  assert.equal(redirectRes.headers.get('location'), 'https://cdn.example.com/Ankelba-Parent-v1.0.0.apk');
});
