const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');

function loadTsModule(relPath, mocks = {}) {
  const fullPath = path.join(__dirname, relPath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(raw, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const module = { exports: {} };
  const customRequire = (specifier) => {
    if (mocks[specifier]) return mocks[specifier];
    if (specifier.startsWith('.')) {
      const resolved = path.resolve(path.dirname(fullPath), specifier);
      if (fs.existsSync(resolved + '.ts')) {
        return loadTsModule(path.relative(__dirname, resolved + '.ts'), mocks);
      }
      if (fs.existsSync(path.join(resolved, 'index.ts'))) {
        return loadTsModule(path.relative(__dirname, path.join(resolved, 'index.ts')), mocks);
      }
    }
    return require(specifier);
  };

  vm.runInNewContext(transpiled, {
    exports: module.exports,
    module,
    require: customRequire,
    console,
    Intl,
    URL,
  });
  return module.exports;
}

const helpers = loadTsModule('../src/i18n/helpers.ts');
const { en } = loadTsModule('../src/i18n/dictionaries/en.ts');
const { am } = loadTsModule('../src/i18n/dictionaries/am.ts');

test('translateApiError maps 401 credential failures to invalidCredentials instead of session expired', () => {
  const err = { response: { status: 401, data: { error: 'Invalid credentials' } } };
  assert.equal(helpers.translateApiError(err, en), en.errors.invalidCredentials);
  assert.equal(helpers.translateApiError(err, am), am.errors.invalidCredentials);

  const wrongCurrent = { response: { status: 401, data: { error: 'Current password is incorrect or account is unavailable' } } };
  assert.equal(helpers.translateApiError(wrongCurrent, en), en.errors.invalidCredentials);
  assert.equal(helpers.translateApiError(wrongCurrent, am), am.errors.invalidCredentials);
});

test('translateApiError keeps session-expired 401 mapped to unauthorized', () => {
  const err = { response: { status: 401, data: { error: 'Session expired, please log in again' } } };
  assert.equal(helpers.translateApiError(err, en), en.errors.unauthorized);
  assert.equal(helpers.translateApiError(err, am), am.errors.unauthorized);
});

test('apiClient skips bearer token on login, avoids session expiry on credential 401, and caches native SecureStore reads', async () => {
  const store = new Map([['ankelba_auth_token', 'old-jwt-token']]);
  let secureStoreReads = 0;
  let reqInterceptor;
  let resRejectedInterceptor;

  const mockAxiosInstance = {
    interceptors: {
      request: { use: (fulfilled) => { reqInterceptor = fulfilled; } },
      response: { use: (_fulfilled, rejected) => { resRejectedInterceptor = rejected; } },
    },
  };

  const client = loadTsModule('../src/api/client.ts', {
    axios: { default: { create: () => mockAxiosInstance }, create: () => mockAxiosInstance },
    'expo-secure-store': {
      getItemAsync: async (key) => {
        secureStoreReads++;
        return store.get(key) ?? null;
      },
      setItemAsync: async (key, value) => { store.set(key, value); },
      deleteItemAsync: async (key) => { store.delete(key); },
    },
    'react-native': { Platform: { OS: 'android' } },
    '../utils/host': { getApiBaseUrl: () => 'https://ankelba.ethiodeploy.app/api' },
    '../i18n': { getActiveLocale: () => 'en' },
  });

  // 1. Concurrent & repeated getToken() calls hit SecureStore only once on cold start
  const [t1, t2, t3] = await Promise.all([
    client.tokenStorage.getToken(),
    client.tokenStorage.getToken(),
    client.tokenStorage.getToken(),
  ]);
  assert.equal(t1, 'old-jwt-token');
  assert.equal(t2, 'old-jwt-token');
  assert.equal(t3, 'old-jwt-token');
  assert.equal(secureStoreReads, 1);

  // 2. Public auth route /auth/login does not attach stale Bearer token
  const loginConfig = await reqInterceptor({ url: '/auth/login', headers: {} });
  assert.equal(loginConfig.headers.Authorization, undefined);

  // Protected route attaches cached token with zero additional SecureStore reads
  const meConfig = await reqInterceptor({ url: '/auth/me', headers: {} });
  assert.equal(meConfig.headers.Authorization, 'Bearer old-jwt-token');
  assert.equal(secureStoreReads, 1);

  // 3. 401 on /auth/login or /auth/change-password must NOT clear token or emit onSessionExpired
  let expiredCount = 0;
  const unsubscribe = client.onSessionExpired(() => { expiredCount++; });

  await assert.rejects(() => resRejectedInterceptor({
    config: { url: '/auth/login', headers: {} },
    response: { status: 401, data: { error: 'Invalid credentials' } },
  }));
  assert.equal(expiredCount, 0);
  assert.equal(await client.tokenStorage.getToken(), 'old-jwt-token');

  await assert.rejects(() => resRejectedInterceptor({
    config: { url: '/auth/change-password', headers: { Authorization: 'Bearer old-jwt-token' } },
    response: { status: 401, data: { error: 'Current password is incorrect or account is unavailable' } },
  }));
  assert.equal(expiredCount, 0);
  assert.equal(await client.tokenStorage.getToken(), 'old-jwt-token');

  // 4. Genuine 401 on protected endpoint clears token and fires session expiry once
  await assert.rejects(() => resRejectedInterceptor({
    config: { url: '/auth/me', headers: { Authorization: 'Bearer old-jwt-token' } },
    response: { status: 401, data: { error: 'Session expired, please log in again' } },
  }));
  assert.equal(expiredCount, 1);
  assert.equal(await client.tokenStorage.getToken(), null);

  unsubscribe();
});

const passwordUtils = loadTsModule('../src/utils/password.ts');

test('validatePasswordChange enforces current password, length, UTF-8 byte limit, difference, and match in en and am', () => {
  assert.ok(passwordUtils.validatePasswordChange('', 'NewPass12', 'NewPass12', 'en'));
  assert.ok(passwordUtils.validatePasswordChange('OldPass12', 'short', 'short', 'en'));
  assert.ok(passwordUtils.validatePasswordChange('OldPass12', 'አ'.repeat(25), 'አ'.repeat(25), 'am'));
  assert.ok(passwordUtils.validatePasswordChange('SamePass1', 'SamePass1', 'SamePass1', 'en'));
  assert.ok(passwordUtils.validatePasswordChange('OldPass12', 'NewPass12', 'Different1', 'am'));
  assert.equal(passwordUtils.validatePasswordChange('OldPass12', 'NewPass12', 'NewPass12', 'en'), null);
  assert.equal(passwordUtils.validatePasswordChange('OldPass12', 'NewPass12', 'NewPass12', 'am'), null);
});

