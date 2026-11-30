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
        const subRel = path.relative(__dirname, resolved + '.ts');
        return loadTsModule(subRel, mocks);
      }
      if (fs.existsSync(path.join(resolved, 'index.ts'))) {
        const subRel = path.relative(__dirname, path.join(resolved, 'index.ts'));
        return loadTsModule(subRel, mocks);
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
  });
  return module.exports;
}

function flattenLeaves(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenLeaves(v, key, out);
    } else {
      out[key] = v;
    }
  }
  return out;
}

function extractPlaceholders(value) {
  if (typeof value !== 'string') return [];
  const matches = value.match(/\{\{[^}]+\}\}/g) || [];
  return [...matches].sort();
}

const { en } = loadTsModule('../src/i18n/dictionaries/en.ts');
const { am } = loadTsModule('../src/i18n/dictionaries/am.ts');
const { SUPPORTED_LOCALES } = loadTsModule('../src/i18n/types.ts', {
  './dictionaries/en': { en },
});

test('en and am dictionaries have identical key structure with non-empty translations', () => {
  const enFlat = flattenLeaves(en);
  const amFlat = flattenLeaves(am);

  const enKeys = Object.keys(enFlat).sort();
  const amKeys = Object.keys(amFlat).sort();

  assert.deepEqual(amKeys, enKeys, 'Amharic dictionary keys must match English keys');

  for (const key of enKeys) {
    assert.ok(String(enFlat[key]).trim().length > 0, `Empty en value at ${key}`);
    assert.ok(String(amFlat[key]).trim().length > 0, `Empty am value at ${key}`);
    assert.ok(!String(amFlat[key]).includes('\uFFFD'), `Replacement char in am.${key}`);

    if (!Array.isArray(enFlat[key])) {
      assert.deepEqual(
        extractPlaceholders(amFlat[key]),
        extractPlaceholders(enFlat[key]),
        `Placeholder mismatch in am.${key}`,
      );
    } else {
      assert.ok(Array.isArray(amFlat[key]) && amFlat[key].length === enFlat[key].length, `Array mismatch am.${key}`);
    }
  }
});

test('Amharic dictionary uses genuine Ethiopic script and system excludes Oromic', () => {
  const amJson = JSON.stringify(am);
  const ethiopicChars = (amJson.match(/[\u1200-\u137F]/g) || []).length;
  assert.ok(ethiopicChars > 1000, `Expected substantial Ethiopic script in am.ts, found ${ethiopicChars}`);

  assert.match(am.tabs.Home, /[\u1200-\u137F]/);
  assert.match(am.portal.nav.overview, /[\u1200-\u137F]/);
  assert.equal(SUPPORTED_LOCALES.map((l) => l.code).join(','), 'en,am');
  assert.equal(fs.existsSync(path.join(__dirname, '../src/i18n/dictionaries/om.ts')), false);
});

test('Menbere font TTF assets and LanguageContext storage isolation exist on disk', () => {
  const fontDir = path.join(__dirname, '../assets/fonts');
  for (const file of [
    'Menbere-Regular.ttf',
    'Menbere-Medium.ttf',
    'Menbere-SemiBold.ttf',
    'Menbere-Bold.ttf',
  ]) {
    const stat = fs.statSync(path.join(fontDir, file));
    assert.ok(stat.size > 100_000, `${file} must be a non-empty bundled font (${stat.size} bytes)`);
  }

  const ctxSource = fs.readFileSync(
    path.join(__dirname, '../src/context/LanguageContext.tsx'),
    'utf8',
  );
  assert.match(ctxSource, /ankelba_locale/);
  assert.equal(ctxSource.includes('ankelba_auth_token"'), false);
  assert.equal(ctxSource.includes('ankelba_portal_token"'), false);
  assert.equal(ctxSource.includes('ankelba_operator_token"'), false);
});

test('i18n helpers localize statuses, ETB currency, dates, and API errors for en and am', () => {
  const i18n = loadTsModule('../src/i18n/index.ts', {
    './dictionaries/en': { en },
    './dictionaries/am': { am },
  });

  assert.equal(i18n.normalizeLocale('am-ET'), 'am');
  assert.equal(i18n.normalizeLocale('om-ET'), 'en');
  assert.equal(i18n.normalizeLocale('fr'), 'en');

  assert.match(i18n.formatCurrencyETB(1500, 'am'), /ብር/);
  assert.match(i18n.formatCurrencyETB(1500, 'en'), /ETB/);
  assert.match(i18n.formatLocalizedDate('2026-11-27', 'am'), /[\u1200-\u137F]/);

  assert.equal(i18n.translateStatus('present', am), am.common.status.present);
  assert.equal(i18n.translateApiError({ response: { status: 401 } }, am), am.errors.unauthorized);
  assert.equal(i18n.translateApiError({ response: { status: 400, data: { error: 'Invalid credentials' } } }, am), am.errors.invalidCredentials);
  assert.match(i18n.formatLocalizedTime('2026-11-29T09:15:00', 'am'), /(ጠዋት|ከሰዓት)/);
  assert.match(i18n.formatLocalizedTime('2026-11-29T09:15:00', 'en'), /(AM|PM)/);
});
