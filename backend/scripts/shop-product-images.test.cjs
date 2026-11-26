'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createProductSchema, updateProductSchema } = require('../src/modules/store/store.validator');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const product = { name: 'Picture test product', price: 120, stock_qty: 5, image_url: png };

test('create/update accept uploaded pictures, old web pictures and removal', () => {
  for (const image_url of [png, 'data:image/jpeg;base64,/9j/AA==', 'data:image/webp;base64,UklGRg==', 'https://example.com/item.png', '', null]) {
    assert.ifError(createProductSchema.validate({...product, image_url}).error);
    assert.ifError(updateProductSchema.validate({version: 1, image_url}).error);
  }
  assert.ifError(updateProductSchema.validate({version: 1, name: 'Unchanged picture'}).error);
});
test('create/update reject unsafe, malformed and excessive image values', () => {
  for (const image_url of ['javascript:alert(1)', 'file:///picture.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:application/pdf;base64,AAAA', 'data:image/png;base64,???', 'A'.repeat(2 * 1024 * 1024 + 1)]) {
    assert.ok(createProductSchema.validate({...product, image_url}).error);
    assert.ok(updateProductSchema.validate({version: 1, image_url}).error);
  }
});

test('product image persists through create, catalog reload, replacement and removal', async () => {
  const { withCurrentDatabase } = require('./helpers/auth-test-database.cjs');
  await withCurrentDatabase(async ({db, pool}) => {
    const dbFile = require.resolve('../src/config/db');
    require.cache[dbFile] = {id:dbFile, filename:dbFile, loaded:true, exports:pool};
    const service = require('../src/modules/store/store.service');
    await db('roles').insert({id:1, name:'admin'}).onConflict('id').ignore();
    const center = async slug => (await db('daycares').insert({name:slug, slug, contact_email:slug+'@example.invalid', status:'active', subscription_plan:'premium', subscription_status:'active', subscription_ends_at:new Date(Date.now()+86400000)}).returning('*'))[0];
    const a = await center('picture-center-a'), b = await center('picture-center-b');
    const [user] = await db('users').insert({name:'Picture admin',email:'picture-admin@example.invalid',role_id:1,daycare_id:a.id,status:'active',password_hash:'synthetic'}).returning('*');
    const actor = {...user,role:'admin'};
    let saved = await service.createProduct(createProductSchema.validate(product).value, actor);
    const reload = async () => (await service.listProducts({}, actor)).data.find(row => row.id === saved.id);
    assert.equal((await reload()).image_url, png);
    const foreign = {...actor,daycare_id:b.id};
    assert.equal((await service.listProducts({}, foreign)).data.length, 0);
    await assert.rejects(service.updateProduct(saved.id,{version:saved.version,image_url:null},foreign), {statusCode:404});
    const oldVersion = saved.version;
    const replacement = 'data:image/webp;base64,UklGRg==';
    saved = await service.updateProduct(saved.id,updateProductSchema.validate({version:saved.version,image_url:replacement}).value,actor);
    assert.equal((await reload()).image_url, replacement);
    await assert.rejects(service.updateProduct(saved.id,{version:oldVersion,image_url:null},actor),{statusCode:409});
    saved = await service.updateProduct(saved.id,{version:saved.version,name:'Renamed product'},actor);
    assert.equal((await reload()).image_url, replacement);
    saved = await service.updateProduct(saved.id,{version:saved.version,image_url:null},actor);
    assert.equal((await reload()).image_url, null);
  });
});
