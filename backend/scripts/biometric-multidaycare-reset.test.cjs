'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const { withCurrentDatabase, assertTestDatabaseName } = require('./helpers/auth-test-database.cjs');

function setupContext(pool) {
  const sourceRoot = path.resolve(__dirname, '../src') + path.sep;
  for (const file of Object.keys(require.cache)) {
    if (file.startsWith(sourceRoot)) delete require.cache[file];
  }
  const dbFile = require.resolve('../src/config/db');
  require.cache[dbFile] = { id: dbFile, filename: dbFile, loaded: true, exports: pool };
  process.env.JWT_SECRET = 'test-secret';

  return {
    biometricService: require('../src/modules/biometric/biometric.service'),
    portalService: require('../src/modules/portal/portal.service'),
  };
}

test('Multi-daycare shared sensor slot linking and guardian biometric revocation', async () => {
  await withCurrentDatabase(async ({ db, pool, name }) => {
    assertTestDatabaseName(name);
    const { biometricService } = setupContext(pool);

    await db('roles').insert([
      { id: 0, name: 'super_admin' },
      { id: 1, name: 'admin' },
      { id: 2, name: 'caregiver' },
      { id: 3, name: 'parent' },
    ]).onConflict('id').ignore();

    const [daycareA] = await db('daycares').insert({
      name: 'Alpha Daycare',
      slug: 'alpha-daycare',
      contact_email: 'alpha@test.com',
      status: 'active',
      subscription_plan: 'premium',
      subscription_status: 'active',
    }).returning('*');

    const [daycareB] = await db('daycares').insert({
      name: 'Beta Daycare',
      slug: 'beta-daycare',
      contact_email: 'beta@test.com',
      status: 'active',
      subscription_plan: 'premium',
      subscription_status: 'active',
    }).returning('*');

    const hashA = await bcrypt.hash('AdminPassA!', 4);
    const hashB = await bcrypt.hash('AdminPassB!', 4);

    const [adminARow] = await db('users').insert({
      daycare_id: daycareA.id,
      email: 'admin.a@test.com',
      password_hash: hashA,
      name: 'Admin Alpha',
      role_id: 1,
      status: 'active',
    }).returning('*');
    const adminA = { ...adminARow, role: 'admin' };

    const [adminBRow] = await db('users').insert({
      daycare_id: daycareB.id,
      email: 'admin.b@test.com',
      password_hash: hashB,
      name: 'Admin Beta',
      role_id: 1,
      status: 'active',
    }).returning('*');
    const adminB = { ...adminBRow, role: 'admin' };

    const [parentARow] = await db('users').insert({
      daycare_id: daycareA.id,
      email: 'guardian.a@test.com',
      password_hash: 'hashed',
      name: 'Guardian Alpha',
      role_id: 3,
      status: 'active',
    }).returning('*');

    const [parentBRow] = await db('users').insert({
      daycare_id: daycareB.id,
      email: 'guardian.b@test.com',
      password_hash: 'hashed',
      name: 'Guardian Beta',
      role_id: 3,
      status: 'active',
    }).returning('*');

    const [childA] = await db('children').insert({
      daycare_id: daycareA.id,
      full_name: 'Child Alpha',
      dob: '2023-01-01',
      gender: 'male',
      enrollment_status: 'active',
    }).returning('*');

    const [childB] = await db('children').insert({
      daycare_id: daycareB.id,
      full_name: 'Child Beta',
      dob: '2023-02-01',
      gender: 'female',
      enrollment_status: 'active',
    }).returning('*');

    const [linkA] = await db('guardian_links').insert({
      daycare_id: daycareA.id,
      child_id: childA.id,
      user_id: parentARow.id,
      relationship: 'Father',
      pickup_authorized: true,
      created_by: adminA.id,
    }).returning('*');

    const [linkB] = await db('guardian_links').insert({
      daycare_id: daycareB.id,
      child_id: childB.id,
      user_id: parentBRow.id,
      relationship: 'Mother',
      pickup_authorized: true,
      created_by: adminB.id,
    }).returning('*');

    // 1. Daycare A enrolls Guardian Alpha in Slot #1
    await biometricService.enroll({ guardian_link_id: linkA.id, slot_id: 1, device_id: 'R307S' }, adminA);

    // 2. Daycare B shares the same physical test finger in Slot #1 via recover_existing
    await biometricService.enroll({
      guardian_link_id: linkB.id,
      slot_id: 1,
      device_id: 'R307S',
      recover_existing: true,
      identity_confirmed: true,
    }, adminB);

    // Both daycares resolve Slot #1 independently to their own guardian
    const foundA = await biometricService.identifyGuardianBySlot(childA.id, 1, adminA);
    assert.equal(foundA.candidate.id, parentARow.id);
    const foundB = await biometricService.identifyGuardianBySlot(childB.id, 1, adminB);
    assert.equal(foundB.candidate.id, parentBRow.id);

    // 3. Re-enroll / revocation requires admin password and refuses cross-tenant or wrong passwords
    await assert.rejects(biometricService.revokeGuardianBiometric(linkA.id, adminA, {}), { statusCode: 422 });
    await assert.rejects(
      biometricService.revokeGuardianBiometric(linkA.id, adminA, { admin_password: 'WrongPassword!' }),
      { statusCode: 403 }
    );
    await assert.rejects(
      biometricService.revokeGuardianBiometric(linkA.id, adminB, { admin_password: 'AdminPassB!' }),
      { statusCode: 404 }
    );

    // 4. Correct admin password revokes Guardian Alpha's old link so they can re-enroll a new slot
    const revoked = await biometricService.revokeGuardianBiometric(linkA.id, adminA, { admin_password: 'AdminPassA!' });
    assert.equal(revoked.revoked, true);
    assert.equal(revoked.slot_id, 1);

    // Daycare B's Slot #1 remains completely intact
    const foundBAfter = await biometricService.identifyGuardianBySlot(childB.id, 1, adminB);
    assert.equal(foundBAfter.candidate.id, parentBRow.id);

    // Guardian Alpha is now unlinked and can re-enroll into Slot #2 cleanly
    const slotsA = await biometricService.getAvailableSlots(adminA, linkA.id);
    assert.equal(slotsA.guardian_enrolled, false);
    assert.deepEqual(slotsA.occupied_slots, []);

    const reEnrolled = await biometricService.enroll({ guardian_link_id: linkA.id, slot_id: 2, device_id: 'R307S' }, adminA);
    assert.ok(reEnrolled.id);

    const revokedAudit = await db('audit_logs').where({ daycare_id: daycareA.id, action: 'BIOMETRIC_REVOKED' }).first();
    assert.ok(revokedAudit);
  });
});
