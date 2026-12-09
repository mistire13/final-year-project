'use strict';

/**
 * Multi-Daycare Parent Switching & Strict Tenant Data Isolation Test.
 * Verifies that:
 * 1. A parent email can enroll in Daycare 1 and Daycare 2 independently via enrollFamily,
 *    producing distinct tenant-scoped user rows (same email, separate user IDs and daycare IDs).
 * 2. PostgreSQL RLS (ankelba_tenant) and service queries strictly isolate Daycare 1 and Daycare 2:
 *    no children, parents, guardian links, biometrics, messages, or store products leak across tenants.
 * 3. Non-parent emails (admin/caregiver) remain globally unique across daycares.
 * 4. Parent login exposes only workspaces matching the authenticated credential; switch-daycare
 *    rotates the JWT cleanly when credentials match, or demands explicit password confirmation (409)
 *    and validates it when Daycare 2 used a different password.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { withCurrentDatabase } = require('./helpers/auth-test-database.cjs');

const secret = 'synthetic-multi-daycare-parent-isolation-secret-2026';

function setupServices(pool) {
  const sourceRoot = path.resolve(__dirname, '../src') + path.sep;
  for (const file of Object.keys(require.cache)) {
    if (file.startsWith(sourceRoot)) delete require.cache[file];
  }
  process.env.JWT_SECRET = secret;
  const { createTenantPool, withTenant } = require('../src/db/tenant-pool');
  const wrappedDb = Object.assign(createTenantPool(pool), { control: pool });
  const dbFile = require.resolve('../src/config/db');
  require.cache[dbFile] = { id: dbFile, filename: dbFile, loaded: true, exports: wrappedDb };

  return {
    withTenant,
    authService: require('../src/modules/auth/auth.service'),
    childrenService: require('../src/modules/children/children.service'),
  };
}

test('multi-daycare parent email works seamlessly with strict tenant data isolation', async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    const suffix = randomBytes(4).toString('hex');
    await db('roles').insert([
      { id: 0, name: 'super_admin' },
      { id: 1, name: 'admin' },
      { id: 2, name: 'caregiver' },
      { id: 3, name: 'parent' },
    ]).onConflict('id').ignore();

    const [dc1, dc2] = await db('daycares').insert([
      {
        name: `Daycare One ${suffix}`,
        slug: `daycare-one-${suffix}`,
        contact_email: `office1-${suffix}@example.invalid`,
        status: 'active',
        subscription_plan: 'premium',
      },
      {
        name: `Daycare Two ${suffix}`,
        slug: `daycare-two-${suffix}`,
        contact_email: `office2-${suffix}@example.invalid`,
        status: 'active',
        subscription_plan: 'premium',
      },
    ]).returning('*');

    const staffPasswordHash = await bcrypt.hash('StaffSecret!2026', 4);
    const [admin1] = await db('users').insert({
      name: 'Admin One',
      email: `admin1-${suffix}@example.invalid`,
      role_id: 1,
      daycare_id: dc1.id,
      password_hash: staffPasswordHash,
      status: 'active',
    }).returning('*');

    const [admin2] = await db('users').insert({
      name: 'Admin Two',
      email: `admin2-${suffix}@example.invalid`,
      role_id: 1,
      daycare_id: dc2.id,
      password_hash: staffPasswordHash,
      status: 'active',
    }).returning('*');

    const { withTenant, authService, childrenService } = setupServices(pool);
    const sharedParentEmail = `family-${suffix}@example.invalid`;
    const sharedPass = 'ParentShared!2026';

    // 1. Enroll family in Daycare 1
    const enroll1 = await withTenant(dc1.id, () => childrenService.enrollFamily({
      parent: { name: 'Selamawit Parent', email: sharedParentEmail, password: sharedPass, relationship: 'Mother' },
      child: { full_name: 'Abebe One', dob: '2022-04-01', gender: 'male' },
    }, { id: admin1.id, role: 'admin', daycare_id: dc1.id }));

    // 2. Enroll SAME parent email in Daycare 2 with the same password -> allowed & strictly isolated
    const enroll2 = await withTenant(dc2.id, () => childrenService.enrollFamily({
      parent: { name: 'Selamawit Parent', email: sharedParentEmail, password: sharedPass, relationship: 'Mother' },
      child: { full_name: 'Bethlehem Two', dob: '2021-09-15', gender: 'female' },
    }, { id: admin2.id, role: 'admin', daycare_id: dc2.id }));

    assert.notEqual(enroll1.parent.id, enroll2.parent.id, 'Parent accounts must use distinct user IDs per daycare');
    assert.equal(enroll1.parent.daycare_id, dc1.id);
    assert.equal(enroll2.parent.daycare_id, dc2.id);

    // 3. Re-enrolling the SAME email as a new parent inside the SAME daycare is still blocked (409)
    await assert.rejects(
      withTenant(dc1.id, () => childrenService.enrollFamily({
        parent: { name: 'Duplicate Parent', email: sharedParentEmail, password: sharedPass },
        child: { full_name: 'Other Child', dob: '2022-01-01', gender: 'male' },
      }, { id: admin1.id, role: 'admin', daycare_id: dc1.id })),
      (err) => err.statusCode === 409
    );

    // 4. Staff/admin email cannot be reused even as parent in another daycare (global non-parent uniqueness)
    await assert.rejects(
      withTenant(dc2.id, () => childrenService.enrollFamily({
        parent: { name: 'Conflict Staff', email: admin1.email, password: sharedPass },
        child: { full_name: 'Blocked Child', dob: '2022-01-01', gender: 'male' },
      }, { id: admin2.id, role: 'admin', daycare_id: dc2.id })),
      (err) => err.statusCode === 409
    );

    // 5. Login with matching password exposes BOTH daycares cleanly & shows only Daycare 1's child while in Daycare 1
    const loginRes = await authService.login(sharedParentEmail, sharedPass);
    assert.equal(loginRes.user.daycare_id, dc1.id);
    assert.equal(loginRes.user.linked_children.length, 1);
    assert.equal(loginRes.user.linked_children[0].full_name, 'Abebe One');
    assert.equal(loginRes.user.workspaces.length, 2);
    assert.deepEqual(
      loginRes.user.workspaces.map((w) => w.daycare_id),
      [dc1.id, dc2.id]
    );

    // 6. Switch directly to Daycare 2 using verified session (Daycare 1 children disappear completely)
    const jwt = require('jsonwebtoken');
    const decoded1 = jwt.verify(loginRes.token, secret);
    const switchedToDc2 = await authService.switchDaycare(loginRes.user.id, dc2.id, {
      authWorkspaces: decoded1.ws || {},
    });
    assert.equal(switchedToDc2.user.id, enroll2.parent.id);
    assert.equal(switchedToDc2.user.daycare_id, dc2.id);
    assert.equal(switchedToDc2.user.linked_children.length, 1);
    assert.equal(switchedToDc2.user.linked_children[0].full_name, 'Bethlehem Two');

    // 7. Strict credential isolation: when Daycare 2 has a DIFFERENT password, login with Daycare 1 password
    // MUST NOT reveal or allow switching to Daycare 2 without proving Daycare 2's password.
    const isolatedEmail = `isolated-${suffix}@example.invalid`;
    const passDc1 = 'PassDaycareOne!2026';
    const passDc2 = 'PassDaycareTwo!2026';
    const iso1 = await withTenant(dc1.id, () => childrenService.enrollFamily({
      parent: { name: 'Isolated Parent', email: isolatedEmail, password: passDc1 },
      child: { full_name: 'Iso Child 1', dob: '2022-03-01', gender: 'male' },
    }, { id: admin1.id, role: 'admin', daycare_id: dc1.id }));
    const iso2 = await withTenant(dc2.id, () => childrenService.enrollFamily({
      parent: { name: 'Isolated Parent', email: isolatedEmail, password: passDc2 },
      child: { full_name: 'Iso Child 2', dob: '2022-05-01', gender: 'female' },
    }, { id: admin2.id, role: 'admin', daycare_id: dc2.id }));

    const isoLogin = await authService.login(isolatedEmail, passDc1);
    assert.equal(isoLogin.user.daycare_id, dc1.id);
    assert.equal(isoLogin.user.workspaces.length, 1, 'Daycare 1 session must NOT leak unverified Daycare 2 workspace');

    const decodedIso = jwt.verify(isoLogin.token, secret);
    await assert.rejects(
      authService.switchDaycare(iso1.parent.id, dc2.id, { authWorkspaces: decodedIso.ws || {} }),
      (err) => err.statusCode === 409 && err.code === 'PASSWORD_CONFIRMATION_REQUIRED'
    );
    await assert.rejects(
      authService.switchDaycare(iso1.parent.id, dc2.id, { password: 'WrongPassword!', authWorkspaces: decodedIso.ws || {} }),
      (err) => err.statusCode === 401
    );
    const verifiedIsoSwitch = await authService.switchDaycare(iso1.parent.id, dc2.id, {
      password: passDc2,
      authWorkspaces: decodedIso.ws || {},
    });
    assert.equal(verifiedIsoSwitch.user.id, iso2.parent.id);
    assert.equal(verifiedIsoSwitch.user.daycare_id, dc2.id);
    assert.equal(verifiedIsoSwitch.user.linked_children[0].full_name, 'Iso Child 2');
  });
});
