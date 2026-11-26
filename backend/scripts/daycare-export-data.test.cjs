'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { withCurrentDatabase, assertTestDatabaseName } = require('./helpers/auth-test-database.cjs');

test('Daycare exportData returns full archive with valid schema columns', async () => {
  await withCurrentDatabase(async ({ db, pool, name }) => {
    assertTestDatabaseName(name);
    const sourceRoot = path.resolve(__dirname, '../src') + path.sep;
    for (const file of Object.keys(require.cache)) {
      if (file.startsWith(sourceRoot)) delete require.cache[file];
    }
    const dbFile = require.resolve('../src/config/db');
    require.cache[dbFile] = { id: dbFile, filename: dbFile, loaded: true, exports: pool };
    const saasService = require('../src/modules/saas/saas.service');

    await db('roles').insert([
      { id: 0, name: 'super_admin' },
      { id: 1, name: 'admin' },
      { id: 2, name: 'caregiver' },
      { id: 3, name: 'parent' },
    ]).onConflict('id').ignore();

    const [daycare] = await db('daycares').insert({
      name: 'Export Test Daycare',
      slug: 'export-test-daycare',
      contact_email: 'export@test.com',
      contact_phone: '+251911223344',
      address: 'Bole, Addis Ababa',
      license_number: 'LIC-001',
      status: 'active',
      subscription_plan: 'premium',
      subscription_status: 'active',
    }).returning('*');

    const [admin] = await db('users').insert({
      daycare_id: daycare.id,
      email: 'admin@export.test',
      password_hash: 'hashed',
      name: 'Admin Exporter',
      phone: '+251911000001',
      role_id: 1,
      status: 'active',
    }).returning('*');

    const [parent] = await db('users').insert({
      daycare_id: daycare.id,
      email: 'parent@export.test',
      password_hash: 'hashed',
      name: 'Parent One',
      phone: '+251911000002',
      role_id: 3,
      status: 'active',
    }).returning('*');

    const [child] = await db('children').insert({
      daycare_id: daycare.id,
      full_name: 'Hanna Tesfaye',
      dob: '2022-05-10',
      gender: 'female',
      enrollment_status: 'active',
    }).returning('*');

    await db('emergency_contacts').insert({
      child_id: child.id,
      name: 'Tesfaye Uncle',
      relationship: 'Uncle',
      phone: '+251911000099',
    });

    await db('care_instructions').insert([
      { child_id: child.id, category: 'allergy', instruction_text: 'No peanuts' },
      { child_id: child.id, category: 'medical_note', instruction_text: 'Mild asthma inhaler' },
    ]);

    await db('guardian_links').insert({
      daycare_id: daycare.id,
      child_id: child.id,
      user_id: parent.id,
      relationship: 'Mother',
      pickup_authorized: true,
      created_by: admin.id,
    });

    const [inv] = await db('child_invoices').insert({
      daycare_id: daycare.id,
      child_id: child.id,
      parent_id: parent.id,
      invoice_type: 'care_fee',
      billing_period: '2026-11',
      title: 'November Care Fee',
      amount: 3500.00,
      amount_paid: 3500.00,
      due_date: '2026-11-30',
      status: 'paid',
    }).returning('*');

    await db('child_payments').insert({
      daycare_id: daycare.id,
      invoice_id: inv.id,
      amount_paid: 3500.00,
      payment_method: 'cbe_transfer',
      reference_code: 'FT2611ABC',
      receipt_number: 'REC-202611-0001',
      recorded_by: admin.id,
    });

    const archive = await saasService.exportDaycareData(daycare.id);
    assert.equal(archive.daycare.name, 'Export Test Daycare');
    assert.equal(archive.daycare.contact_phone, '+251911223344');
    assert.equal(archive.staff.length, 1);
    assert.equal(archive.children.length, 1);
    assert.equal(archive.children[0].full_name, 'Hanna Tesfaye');
    assert.equal(archive.children[0].allergies, 'No peanuts');
    assert.equal(archive.children[0].medical_conditions, 'Mild asthma inhaler');
    assert.equal(archive.children[0].emergency_contact_name, 'Tesfaye Uncle');
    assert.equal(archive.guardians.length, 1);
    assert.equal(archive.financials.invoices.length, 1);
    assert.equal(archive.financials.payments.length, 1);
    assert.equal(archive.financials.total_invoiced, 3500);
    assert.equal(archive.financials.total_received, 3500);
  });
});

