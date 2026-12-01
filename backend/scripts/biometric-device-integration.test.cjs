'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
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

test('Biometric device management: slots, R307S enrollment, and pickup identification', async () => {
  await withCurrentDatabase(async ({ db, pool, name }) => {
    assertTestDatabaseName(name);
    const { biometricService, portalService } = setupContext(pool);

    await db('roles').insert([
      { id: 0, name: 'super_admin' },
      { id: 1, name: 'admin' },
      { id: 2, name: 'caregiver' },
      { id: 3, name: 'parent' },
    ]).onConflict('id').ignore();

    // 1. Seed minimal daycare, child, admin, and parent
    const [daycare] = await db('daycares').insert({
      name: 'Biometric Test Daycare',
      slug: 'biometric-test-daycare',
      contact_email: 'center@biometric.test',
      status: 'active',
      subscription_plan: 'standard',
      subscription_status: 'active',
    }).returning('*');

    const [adminRow] = await db('users').insert({
      daycare_id: daycare.id,
      email: 'bio.admin@test.com',
      password_hash: 'hashed',
      name: 'Bio Admin',
      role_id: 1,
      status: 'active',
    }).returning('*');
    const admin = { ...adminRow, role: 'admin' };

    const [parentARow] = await db('users').insert({
      daycare_id: daycare.id,
      email: 'parent.a@test.com',
      password_hash: 'hashed',
      name: 'Abebe Parent',
      role_id: 3,
      status: 'active',
    }).returning('*');
    const parentA = { ...parentARow, role: 'parent' };

    const [parentBRow] = await db('users').insert({
      daycare_id: daycare.id,
      email: 'parent.b@test.com',
      password_hash: 'hashed',
      name: 'Kebede Other',
      role_id: 3,
      status: 'active',
    }).returning('*');
    const parentB = { ...parentBRow, role: 'parent' };

    const [childA] = await db('children').insert({
      daycare_id: daycare.id,
      full_name: 'Daniel Abebe',
      dob: '2023-01-01',
      gender: 'male',
      enrollment_status: 'active',
    }).returning('*');

    const [childB] = await db('children').insert({
      daycare_id: daycare.id,
      full_name: 'Sara Kebede',
      dob: '2023-02-01',
      gender: 'female',
      enrollment_status: 'active',
    }).returning('*');

    // Link Parent A to Child A (authorized)
    const [linkA] = await db('guardian_links').insert({
      daycare_id: daycare.id,
      child_id: childA.id,
      user_id: parentA.id,
      relationship: 'Father',
      pickup_authorized: true,
      created_by: admin.id,
    }).returning('*');

    // Link Parent B to Child B (authorized)
    const [linkB] = await db('guardian_links').insert({
      daycare_id: daycare.id,
      child_id: childB.id,
      user_id: parentB.id,
      relationship: 'Father',
      pickup_authorized: true,
      created_by: admin.id,
    }).returning('*');

    // 2. Check available slots initially
    const slotsInit = await biometricService.getAvailableSlots(admin);
    assert.equal(slotsInit.occupied_slots.length, 0);
    assert.equal(slotsInit.next_slot, 1);
    assert.equal(slotsInit.capacity, 300);

    // 3. Enroll Parent A into slot 5
    const enrolledA = await biometricService.enroll({
      guardian_link_id: linkA.id,
      slot_id: 5,
      device_id: 'R307S',
    }, admin);
    assert.ok(enrolledA.id);

    // Check available slots after enrollment
    const slotsAfter = await biometricService.getAvailableSlots(admin);
    assert.deepEqual(slotsAfter.occupied_slots, [5]);
    assert.equal(slotsAfter.next_slot, 1); // 1 is still free
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:5,device_id:'R307S'},admin), {statusCode:409});
    // Legacy numeric records reserve the same slot as modern JSON records.
    await db('biometric_references').where({id:enrolledA.id}).update({reference_data:'5'});
    assert.deepEqual((await biometricService.getAvailableSlots(admin)).occupied_slots,[5]);
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:5},admin), {statusCode:409});
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:7,reference_data:'{"slot_id":5}'},admin), {statusCode:422});
    await db('users').where({id:admin.id}).update({status:'suspended'});
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:7},admin), {statusCode:403});
    await db('users').where({id:admin.id}).update({status:'active'});

    // A browser-supplied slot can suggest a guardian, never prove a scan.
    for (const plan of ['standard','premium']) {
      await db('daycares').where({id:daycare.id}).update({subscription_plan:plan});
      const found = await biometricService.identifyGuardianBySlot(childA.id,5,admin);
      assert.equal(found.candidate.id,parentA.id);
      assert.equal(found.requires_manual_verification,true);
      assert.equal(found.authorized,undefined);
    }
    assert.equal((await biometricService.identifyGuardianBySlot(childB.id,5,admin)).candidate,null);
    assert.equal((await biometricService.identifyGuardianBySlot(childA.id,99,admin)).candidate,null);
    const [ambiguous] = await db('biometric_references').insert({guardian_link_id:linkB.id,user_id:parentB.id,reference_data:JSON.stringify({slot_id:5}),enrolled_by:admin.id,active:true}).returning('*');
    assert.equal((await biometricService.identifyGuardianBySlot(childA.id,5,admin)).candidate,null);
    await db('users').where({id:parentB.id}).update({status:'suspended'});
    assert.equal((await biometricService.identifyGuardianBySlot(childA.id,5,admin)).candidate,null, 'inactive users still reserve their physical slots');
    await db('users').where({id:parentB.id}).update({status:'active'});
    await db('biometric_references').where({id:ambiguous.id}).delete();
    await db('guardian_links').where({id:linkA.id}).update({pickup_authorized:false});
    assert.equal((await biometricService.identifyGuardianBySlot(childA.id,5,admin)).candidate,null);
    await db('guardian_links').where({id:linkA.id}).update({pickup_authorized:true});
    await assert.rejects(biometricService.verify({guardian_link_id:linkA.id,match_score:1},admin), {statusCode:503});

    // 5. Check in Child A first so checkout is allowed
    await db('attendance').insert({
      child_id: childA.id,
      recorded_by: admin.id,
      event_type: 'checkin',
      daycare_id: daycare.id,
    });

    const body = {child_id:childA.id,method:'biometric',guardian_user_id:parentA.id,slot_id:5,identity_confirmed:true,photo_confirmed:true};
    await assert.rejects(portalService.checkout(body,admin),{statusCode:422},'Photo is required');
    const photo='data:image/png;base64,c3ludGhldGlj';
    await db('users').where({id:parentA.id}).update({photo_url:photo});
    const lookup=await biometricService.identifyGuardianBySlot(childA.id,5,admin);
    assert.equal(lookup.candidate.photo_url,photo);
    assert.equal(lookup.child.id,childA.id);
    assert.equal(lookup.requires_manual_verification,false);
    body.photo_revision=lookup.candidate.photo_revision;
    await assert.rejects(portalService.checkout({...body,photo_confirmed:false},admin),{statusCode:422});
    await assert.rejects(portalService.checkout({...body,identity_confirmed:false},admin),{statusCode:422});
    await assert.rejects(portalService.checkout({...body,photo_revision:'old'},admin),{statusCode:409});
    await assert.rejects(portalService.checkout({...body,slot_id:99},admin),{statusCode:403});
    await db('guardian_links').where({id:linkA.id}).update({pickup_authorized:false});
    await assert.rejects(portalService.checkout(body,admin),{statusCode:403});
    await db('guardian_links').where({id:linkA.id}).update({pickup_authorized:true});
    assert.equal(await db('attendance').where({child_id:childA.id,event_type:'checkout'}).first(),undefined);
    const races=await Promise.allSettled([portalService.checkout(body,admin),portalService.checkout(body,admin)]);
    assert.equal(races.filter(r=>r.status==='fulfilled').length,1);
    assert.equal(races.filter(r=>r.status==='rejected' && r.reason.statusCode===409).length,1);
    const verification=await db('guardian_verification_events').where({child_id:childA.id}).first();
    assert.equal(verification.method,'biometric');
    const event=await db('audit_logs').where({action:'PICKUP_COMPLETED',target_id:verification.attendance_id}).first();
    assert.equal(event.metadata.identity_check,'staff_photo_confirmation');
    // A fresh synthetic check-in exercises the independent manual path, without any portrait.
    await db('attendance').insert({child_id:childA.id,recorded_by:admin.id,event_type:'checkin',daycare_id:daycare.id});
    await db('users').where({id:parentA.id}).update({photo_url:null});
    const manual={child_id:childA.id,method:'manual',guardian_user_id:parentA.id,identity_confirmed:true,id_confirmed:true,reason:'Government photo ID checked against approved record'};
    await assert.rejects(portalService.checkout({...manual,id_confirmed:false},admin),{statusCode:422});
    await assert.rejects(portalService.checkout({...manual,reason:'short'},admin),{statusCode:422});
    const checkoutResult=await portalService.checkout(manual,admin);
    assert.equal(checkoutResult.verification.result,'manual_fallback');

    // Verify audit log
    const auditLogs = await db('audit_logs')
      .where({ daycare_id: daycare.id, action: 'PICKUP_COMPLETED' });
    assert.ok(auditLogs.length >= 1);
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:7,recover_existing:true},admin), {statusCode:422});
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:5,recover_existing:true,identity_confirmed:true},admin), {statusCode:409});
    const restored = await biometricService.enroll({guardian_link_id:linkB.id,slot_id:7,recover_existing:true,identity_confirmed:true},admin);
    assert.equal(restored.user_id,parentB.id);
    await assert.rejects(biometricService.enroll({guardian_link_id:linkB.id,slot_id:8,recover_existing:true,identity_confirmed:true},admin), {statusCode:409});
    const recoveredAudit = await db('audit_logs').where({daycare_id:daycare.id,action:'BIOMETRIC_LINK_RECOVERED'}).first();
    assert.ok(recoveredAudit);
    // Test contention on a free slot, not the separate prohibition on replacing
    // an existing active enrollment (already asserted above).
    await db('biometric_references').whereIn('guardian_link_id',[linkA.id,linkB.id]).update({active:false});
    const concurrent = await Promise.allSettled([linkA, linkB].map(link => biometricService.enroll({guardian_link_id:link.id,slot_id:6,device_id:'R307S'},admin)));
    assert.equal(concurrent.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(concurrent.filter(result => result.status === 'rejected' && result.reason.statusCode === 409).length, 1);
  });
});
