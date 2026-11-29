'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { withCurrentDatabase } = require('./helpers/auth-test-database.cjs');

test('fresh production migrations create required roles without a default admin password', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    await withCurrentDatabase(async ({ db }) => {
      assert.deepEqual((await db('roles').orderBy('id')).map(row => row.name), ['super_admin', 'admin', 'caregiver', 'parent']);
      assert.equal((await db('users').where({ email: 'superadmin@ankelba.com' })).length, 0);
      assert.ok((await db('knex_migrations').where({ name: '068_production_reference_roles.js' })).length);
    });
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('provisionSuperAdmin inserts an initial active super_admin once and skips duplicates', async () => {
  const { provisionSuperAdmin } = require('./provision-super-admin.cjs');
  await withCurrentDatabase(async ({ db, pool }) => {
    await db('roles').insert([
      { id: 0, name: 'super_admin' },
      { id: 1, name: 'admin' },
    ]).onConflict('id').ignore();
    await db('users').where({ role_id: 0 }).del();
    const client = await pool.connect();
    try {
      const first = await provisionSuperAdmin(client, {
        email: 'owner@example.invalid',
        password: 'Strong-owner-password-123!',
      });
      assert.equal(first.created, true);
      assert.equal(first.user.email, 'owner@example.invalid');
      const second = await provisionSuperAdmin(client, {
        email: 'other-owner@example.invalid',
        password: 'Another-strong-password-123!',
      });
      assert.equal(second.created, false);
      assert.equal((await db('users').where({ role_id: 0 })).length, 1);
    } finally {
      client.release();
    }
  });
});
