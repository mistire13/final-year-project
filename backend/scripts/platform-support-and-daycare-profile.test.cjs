'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { withCurrentDatabase } = require('./helpers/auth-test-database.cjs');
const { createPaymentService } = require('../src/modules/saas/subscription-payments.service');

test('daycare full profile details and platform support messages enforce runtime isolation and end-to-end inbox updates', async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    await db('roles').insert([
      { id: 0, name: 'super_admin' },
      { id: 1, name: 'admin' },
      { id: 2, name: 'caregiver' },
      { id: 3, name: 'parent' },
    ]).onConflict('id').ignore();

    const [owner] = await db('users').insert({
      name: 'Platform Owner',
      email: 'support-owner@example.invalid',
      role_id: 0,
      status: 'active',
      password_hash: 'synthetic',
    }).returning('*');

    await db('subscription_packages').where({ code: 'premium' }).update({
      monthly_price: '2500.00',
      six_month_price: '12500.00',
      annual_price: '22000.00',
    });

    // Ensure runtime role isolation on platform_support_messages
    const tenant = await pool.connect();
    try {
      await tenant.query('BEGIN');
      await tenant.query('SET LOCAL ROLE ankelba_tenant');
      await assert.rejects(
        tenant.query('SELECT * FROM platform_support_messages'),
        (err) => err.code === '42501'
      );
      await tenant.query('ROLLBACK');
    } finally {
      tenant.release();
    }

    const dbPath = require.resolve('../src/config/db');
    const saasPath = require.resolve('../src/modules/saas/saas.service');
    const oldDb = require.cache[dbPath];
    const oldSaas = require.cache[saasPath];
    require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: pool };
    delete require.cache[saasPath];
    const saas = require(saasPath);

    try {
      const payments = createPaymentService(pool, {
        apiKey: 'synthetic-key',
        accounts: {
          cbe: { enabled: true, account_holder: 'Ankelba Platform', account_number: '1000123456789' },
        },
        fetch: async () => ({
          ok: true,
          json: async () => ({
            success: true,
            data: {
              status: 'success',
              reference: 'https://mbreciept.cbe.com.et/SUP-FULL-01',
              amount: '2500.00',
              currency: 'ETB',
              receiverName: 'Ankelba Platform',
              receiverAccount: '1000123456789',
              transactionDate: new Date().toISOString(),
            },
          }),
        }),
      });

      // 1. Auto-approved paid daycare registration stores full registration details
      const email = 'full-profile-director@example.invalid';
      const intent = await payments.create({
        provider: 'cbe',
        package_code: 'premium',
        billing_cycle: 'monthly',
        email,
      });
      const verified = await payments.verify(intent.id, {
        token: intent.token,
        provider: 'cbe',
        reference: 'https://mbreciept.cbe.com.et/SUP-FULL-01',
      });
      assert.equal(verified.status, 'verified');

      const reg = await saas.registerDaycare({
        daycareName: 'Selam Sprouts Center',
        businessName: 'Selam Early Learning PLC',
        tinNumber: '0044556677',
        citySubcity: 'Bole Subcity, Woreda 03, Addis Ababa',
        contactEmail: 'office@selamsprouts.example.invalid',
        contactPhone: '+251911223344',
        plannedCapacity: 60,
        operatingHours: '07:30 AM - 05:30 PM',
        centerDescription: 'Bilingual Montessori and Amharic play-based daycare.',
        adminName: 'Hanna Bekele',
        adminEmail: email,
        adminPhone: '+251922334455',
        adminPassword: 'StrongPassword123!',
        payment_intent_id: intent.id,
        payment_token: intent.token,
      });
      assert.equal(reg.auto_approved, true);

      // Verify listDaycares & getDaycareById surface full details
      const listed = await saas.listDaycares();
      const listedMatch = listed.find((d) => d.id === reg.daycare.id);
      assert.ok(listedMatch);
      assert.equal(listedMatch.business_name, 'Selam Early Learning PLC');
      assert.equal(listedMatch.tin_number, '0044556677');
      assert.equal(listedMatch.admin_phone, '+251922334455');
      assert.equal(listedMatch.planned_capacity, 60);
      assert.equal(listedMatch.operating_hours, '07:30 AM - 05:30 PM');

      const profile = await saas.getDaycareById(reg.daycare.id);
      assert.equal(profile.admin_name, 'Hanna Bekele');
      assert.equal(profile.admin_email, email);
      assert.equal(profile.admin_phone, '+251922334455');
      assert.equal(profile.contact_phone, '+251911223344');
      assert.equal(profile.business_name, 'Selam Early Learning PLC');
      assert.equal(profile.tin_number, '0044556677');
      assert.equal(profile.center_description, 'Bilingual Montessori and Amharic play-based daycare.');
      assert.ok(profile.application);
      assert.ok(Array.isArray(profile.payment_intents) && profile.payment_intents.length === 1);
      assert.ok(Array.isArray(profile.subscription_events) && profile.subscription_events.length >= 1);

      // 2. Public failed-transaction & manual-verification contact inquiries
      await assert.rejects(
        saas.submitSupportMessage({
          category: 'failed_payment',
          senderName: 'Visitor',
          senderEmail: 'bad-email',
          subject: 'Failed',
          message: 'Too short',
        }),
        (err) => err.statusCode === 422
      );

      const publicMsg = await saas.submitSupportMessage({
        category: 'failed_payment',
        senderName: 'Dawit Tesfaye',
        senderEmail: 'dawit@example.invalid',
        senderPhone: '+251933445566',
        daycareName: 'Tesfa Kids',
        paymentIntentId: intent.id,
        paymentReference: 'FT99887766',
        subject: 'CBE verification failed 3 times',
        message: 'I transferred the subscription amount via CBE mobile app and got sent to manual review.',
        sourcePage: '/pricing/payment-verification',
      });
      assert.equal(publicMsg.status, 'open');
      assert.equal(publicMsg.reference_code, `SUP-${publicMsg.id}`);
      assert.equal(publicMsg.daycare_id, reg.daycare.id);

      // 3. Authenticated daycare admin refund inquiry
      const adminMsg = await saas.submitSupportMessage(
        {
          category: 'refund_request',
          senderName: 'Hanna Bekele',
          senderEmail: email,
          subject: 'Duplicate renewal transfer refund',
          message: 'We accidentally submitted two transfers while renewing our Plus subscription.',
          sourcePage: '/admin/subscription',
        },
        { id: reg.admin.id, role: 'admin', daycare_id: reg.daycare.id, name: 'Hanna Bekele', email }
      );
      assert.equal(adminMsg.daycare_id, reg.daycare.id);

      // 4. Stats and inbox listing
      const statsBefore = await saas.getPlatformStats();
      assert.equal(statsBefore.open_support_messages, 2);

      const filteredRefunds = await saas.listSupportMessages({ category: 'refund_request', search: 'duplicate' });
      assert.equal(filteredRefunds.total, 1);
      assert.equal(filteredRefunds.counts.open, 2);

      // 5. Super Admin updates inquiry + optimistic version check + audit trail
      const updated = await saas.updateSupportMessage(
        publicMsg.id,
        {
          status: 'resolved',
          admin_notes: 'Confirmed bank transfer in ledger and activated application.',
          version: 1,
        },
        owner.id
      );
      assert.equal(updated.status, 'resolved');
      assert.equal(updated.version, 2);
      assert.ok(updated.resolved_at);

      await assert.rejects(
        saas.updateSupportMessage(publicMsg.id, { status: 'closed', version: 1 }, owner.id),
        (err) => err.statusCode === 409
      );

      const auditRows = await db('audit_logs')
        .where({ action: 'SUPPORT_MESSAGE_UPDATED', target_table: 'platform_support_messages' })
        .select('*');
      assert.equal(auditRows.length, 1);

      const statsAfter = await saas.getPlatformStats();
      assert.equal(statsAfter.open_support_messages, 1);

      // 6. Verify subscriptionAlertOf thresholds (4d -> null, 2d -> expiring_3_days, -1d -> overdue)
      const { subscriptionAlertOf } = require('../src/modules/saas/package-features');
      const now = Date.parse('2026-12-11T10:00:00Z');
      assert.equal(subscriptionAlertOf({ status: 'active', subscription_status: 'active', subscription_ends_at: '2026-12-15T10:00:00Z' }, now), null);
      const warnAlert = subscriptionAlertOf({ status: 'active', subscription_status: 'active', subscription_ends_at: '2026-12-13T10:00:00Z', subscription_plan: 'premium' }, now);
      assert.equal(warnAlert?.state, 'expiring_3_days');
      assert.equal(warnAlert?.days_remaining, 2);
      const dueAlert = subscriptionAlertOf({ status: 'active', subscription_status: 'active', subscription_ends_at: '2026-12-10T10:00:00Z', subscription_plan: 'standard' }, now);
      assert.equal(dueAlert?.state, 'overdue');
      assert.equal(dueAlert?.days_overdue, 1);

      // 7. Verify Payment History list filtering & summary counts
      const historyAll = await payments.list({ status: 'all', provider: 'cbe' });
      assert.ok(historyAll.total >= 1);
      assert.ok(historyAll.counts.confirmed >= 1);
      assert.equal(historyAll.items[0].daycare_name, 'Selam Sprouts Center');
    } finally {
      if (oldDb) require.cache[dbPath] = oldDb;
      else delete require.cache[dbPath];
      if (oldSaas) require.cache[saasPath] = oldSaas;
      else delete require.cache[saasPath];
    }
  });
});

