const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/portal/imageUpload.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function harness(options = {}) {
  const calls = [];
  const canvas = { getContext: () => options.noCanvas ? null : { drawImage: (...args) => calls.push(args) },
    toDataURL: type => options.output || `data:${type};base64,YWJj` };
  const context = { exports: {}, require: (id) => (id === '../i18n' ? { getActiveLocale: () => 'en' } : require(id)), FileReader: class {
    readAsDataURL() {
      if (options.readError) return this.onerror();
      this.result = 'data:image/png;base64,YWJj'; this.onload();
    }
  }, window: { Image: class {
    naturalWidth = options.width ?? 1600;
    naturalHeight = options.height ?? 1000;
    set src(value) { options.corrupt ? this.onerror() : this.onload(); }
  } }, document: { createElement: () => canvas } };
  vm.runInNewContext(source, context);
  return { prepare: context.exports.prepareImageUpload, canvas, calls };
}
const picture = (type = 'image/png', size = 1000) => ({ type, size });

test('local images are resized and encoded; transparency uses WebP', async () => {
  const h = harness();
  assert.match(await h.prepare(picture()), /^data:image\/webp;base64,/);
  assert.equal(h.canvas.width, 800); assert.equal(h.canvas.height, 500);
  assert.equal(h.calls.length, 1);
  assert.match(await h.prepare(picture('image/jpeg')), /^data:image\/jpeg;base64,/);
});
test('small pictures are not enlarged and narrow images retain nonzero dimensions', async () => {
  const small = harness({width: 200, height: 100}); await small.prepare(picture());
  assert.equal(small.canvas.width, 200); assert.equal(small.canvas.height, 100);
  const narrow = harness({width: 1, height: 3000}); await narrow.prepare(picture());
  assert.equal(narrow.canvas.width, 1); assert.equal(narrow.canvas.height, 800);
});
test('unsupported, empty and oversized files are rejected before decoding', async () => {
  const h = harness();
  for (const file of [picture('text/plain'), picture('image/svg+xml'), picture('application/pdf'), picture('image/png', 0), picture('image/png', 8 * 1024 * 1024 + 1)]) {
    await assert.rejects(h.prepare(file));
  }
  assert.equal(h.calls.length, 0);
});
test('read, decode, dimensions and canvas failures never return unprocessed content', async () => {
  for (const options of [{readError:true}, {corrupt:true}, {width:0}, {noCanvas:true}, {output:'data:,'}, {output:'data:image/png;base64,' + 'A'.repeat(2 * 1024 * 1024)}]) {
    await assert.rejects(harness(options).prepare(picture()));
  }
});
test('PDF acceptance remains restricted to document fields', async () => {
  await assert.rejects(harness().prepare(picture('application/pdf')));
  assert.ok(await harness().prepare(picture('application/pdf'), true));
});
