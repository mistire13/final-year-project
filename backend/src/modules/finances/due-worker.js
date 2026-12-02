'use strict';

const { withTenant } = require('../../db/tenant-pool');
const { localDay } = require('../billing-automation/service');

/**
 * Checks active daycares (Standard and Plus) for care-fee invoices that are due
 * on or before today and enqueues idempotent push_activity_deliveries notifications.
 */
function createDueBillingWorker({ pool, logger = console, now = () => new Date() }) {
  let busy = false;

  async function processDaycare(daycareId, day) {
    return withTenant(Number(daycareId), async () => {
      const inserted = (await pool.query(
        `INSERT INTO public.push_activity_deliveries(daycare_id,user_id,device_id,event_type,event_id,child_id,dedupe_key)
           SELECT i.daycare_id, u.id, d.id, 'payment_due', i.id, i.child_id,
                  'payment_due:' || i.id::text || ':' || $2::date::text
           FROM public.child_invoices i
           JOIN public.users u ON u.daycare_id=i.daycare_id AND u.status='active'
           JOIN public.roles r ON r.id=u.role_id AND r.name='parent'
           JOIN public.push_devices d ON d.daycare_id=u.daycare_id AND d.user_id=u.id AND d.active
           WHERE i.daycare_id=$1 AND i.status<>'cancelled' AND i.amount>i.amount_paid
             AND i.due_date<=$2::date
             AND (u.id=i.parent_id OR EXISTS (
               SELECT 1 FROM public.guardian_links gl
               WHERE gl.daycare_id=i.daycare_id AND gl.child_id=i.child_id AND gl.user_id=u.id
             ))
           ON CONFLICT(daycare_id,dedupe_key,device_id) DO NOTHING
           RETURNING id`,
        [daycareId, day],
      )).rows;
      if (inserted.length > 0) {
        try {
          const hub = require('../realtime/hub');
          hub.publishResource(Number(daycareId), 'billing');
          hub.publishResource(Number(daycareId), 'finances');
        } catch {
          /* Realtime hub may be uninitialized in isolated unit tests. */
        }
      }
      return inserted.length;
    });
  }

  async function run() {
    if (busy) return { busy: true };
    busy = true;
    const day = localDay(now());
    let processed = 0;
    let enqueued = 0;
    try {
      const { rows } = await (pool.control || pool).query('SELECT daycare_id FROM public.due_invoice_tenants($1::date)', [day]);
      for (const row of rows) {
        try {
          enqueued += await processDaycare(row.daycare_id, day);
          processed++;
        } catch (err) {
          logger.error('Due billing push check failed', { daycare_id: row.daycare_id, message: err.message });
        }
      }
      return { processed, enqueued };
    } finally {
      busy = false;
    }
  }

  return { run, processDaycare };
}

module.exports = { createDueBillingWorker };
