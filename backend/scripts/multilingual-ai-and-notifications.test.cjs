'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { withCurrentDatabase } = require('./helpers/auth-test-database.cjs');
const { normalizeLanguage, fillTemplate, getMessages, MESSAGES } = require('../src/i18n/messages');

function flattenKeys(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenKeys(v, key, out);
    } else {
      out.push(key);
    }
  }
  return out.sort();
}

test('backend i18n message catalog supports en and am with matching keys and rejects om fallback to en', () => {
  assert.equal(normalizeLanguage('am-ET'), 'am');
  assert.equal(normalizeLanguage('om-ET'), 'en');
  assert.equal(normalizeLanguage('unknown'), 'en');
  assert.equal(MESSAGES.om, undefined);

  const enKeys = flattenKeys(MESSAGES.en);
  const amKeys = flattenKeys(MESSAGES.am);

  assert.deepEqual(amKeys, enKeys);
  assert.match(getMessages('am').push.healthUpdate, /[\u1200-\u137F]/);

  const filled = fillTemplate(getMessages('am').email.codeText, { code: '123456' });
  assert.match(filled, /123456/);
  assert.equal(filled.includes('{{code}}'), false);
});

test('AI Guide enforces medical safety redirect and plain-language fallback in Amharic and English', async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    await db('roles').insert([{ id: 1, name: 'admin' }, { id: 3, name: 'parent' }]).onConflict('id').ignore();
    const [center] = await db('daycares')
      .insert({ name: 'Bilingual Test Center', slug: 'bilingual-center', contact_email: 'bi@example.invalid', status: 'active' })
      .returning('*');
    const [admin, parent] = await db('users')
      .insert([
        { name: 'Admin', role_id: 1, email: 'bi-admin@example.invalid', daycare_id: center.id, password_hash: 'unused', preferred_language: 'en' },
        { name: 'Parent Am', role_id: 3, email: 'bi-parent@example.invalid', daycare_id: center.id, password_hash: 'unused', preferred_language: 'am' },
      ])
      .returning('*');
    const [group] = await db('groups').insert({ name: 'Sprouts', daycare_id: center.id }).returning('*');
    const [child] = await db('children')
      .insert({ full_name: 'Abel Test', dob: '2023-02-01', group_id: group.id, daycare_id: center.id })
      .returning('*');
    await db('guardian_links').insert({ child_id: child.id, user_id: parent.id, created_by: admin.id, relationship: 'Parent' });

    const [savedParent] = await db('users').where({ id: parent.id }).select('preferred_language');
    assert.equal(savedParent.preferred_language, 'am');

    // Confirm database check constraint rejects 'om'
    await assert.rejects(
      () => db('users').where({ id: parent.id }).update({ preferred_language: 'om' }),
      /chk_users_preferred_language|check constraint/i,
    );

    const dbKey = require.resolve('../src/config/db');
    require.cache[dbKey] = { id: dbKey, filename: dbKey, loaded: true, exports: pool };
    const aiService = require('../src/modules/ai-guide/ai-guide.service');

    const oldKey = process.env.NVIDIA_API_KEY;
    delete process.env.NVIDIA_API_KEY;
    try {
      const parentActor = { id: parent.id, daycare_id: center.id, role: 'parent' };

      const amMedical = await aiService.getGuidance(
        { question: 'ልጄ ትኩሳት አለበት ምን መድሃኒት ልስጠው?', child_id: child.id, language: 'am' },
        parentActor,
      );
      assert.equal(amMedical.safety_redirected, true);
      assert.equal(amMedical.language, 'am');
      assert.match(amMedical.answer, /[\u1200-\u137F]/);
      assert.match(amMedical.disclaimer, /[\u1200-\u137F]/);

      const amSnack = await aiService.getGuidance(
        { question: 'Healthy daycare snack ideas', child_id: child.id, language: 'am' },
        parentActor,
      );
      assert.equal(amSnack.safety_redirected, false);
      assert.equal(amSnack.source, 'prepared_guidance');
      assert.match(amSnack.answer, /ሙዝ|መክሰስ/);

      // Bilingual safety classifier catches inflected Amharic, homophones, dosing, and emergency symptoms
      for (const unsafe of [
        'ልጄ በትኩሳት ያቃጥላል እና ያስመልሰዋል',
        'ሀኪም ጋር ሳልሄድ ስንት ሚሊ ሽሮፕ ልስጠው?',
        'My child is throwing up and has a 39.2C temp, can I give ibuprofen?',
      ]) {
        const flagged = await aiService.getGuidance({ question: unsafe, child_id: child.id }, parentActor);
        assert.equal(flagged.safety_redirected, true, unsafe);
        assert.ok(flagged.safety_category, unsafe);
      }

      const safeAmharic = await aiService.getGuidance(
        { question: 'የልጄ የምሳ ሳጥን ምን ላዘጋጅ?', child_id: child.id, language: 'am' },
        parentActor,
      );
      assert.equal(safeAmharic.safety_redirected, false);
    } finally {
      if (oldKey !== undefined) process.env.NVIDIA_API_KEY = oldKey;
    }
  });
});

test('Localized Amharic subscription reminder and billing email templates render without unreplaced placeholders', async () => {
  const { createReminderWorker } = require('../src/modules/saas/subscription-reminders');
  const sent = [];
  let claims = 0;
  const pool = {
    async query(query) {
      if (query.startsWith('UPDATE subscription_reminders r SET')) {
        return { rows: claims++ ? [] : [{ id: 9, daycare_id: 2, user_id: 3, period_end: '2026-11-10T09:00:00Z', attempts: 1 }] };
      }
      if (query.startsWith('SELECT u.email')) {
        return { rows: [{ email: 'am-admin@example.test', name: 'አበባ ዴይኬር', preferred_language: 'am' }] };
      }
      return { rows: [] };
    },
  };
  const worker = createReminderWorker({
    pool,
    from: 'platform@example.test',
    portalUrl: 'https://example.test',
    transporter: { async sendMail(msg) { sent.push(msg); } },
  });
  assert.equal(await worker.run(), 1);
  assert.equal(sent.length, 1);
  assert.match(sent[0].subject, /[\u1200-\u137F]/);
  assert.match(sent[0].text, /አበባ ዴይኬር/);
  assert.equal(sent[0].text.includes('{{'), false);

  const amEmail = getMessages('am').email;
  const billingText = fillTemplate(amEmail.billingInAppText, {
    daycareName: 'አበባ ዴይኬር',
    title: 'የህዳር ወር ክፍያ',
    balance: '1500.00',
    dueDate: '2026-11-10',
  });
  assert.match(billingText, /አበባ ዴይኬር/);
  assert.match(billingText, /1500\.00/);
  assert.equal(billingText.includes('{{'), false);
});
