'use strict';
const { orderNotice } = require('./order-notice');
const { withTenant } = require('../../db/tenant-pool');
const { getMessages } = require('../../i18n/messages');
const SEND_URL = 'https://exp.host/--/api/v2/push/send';
const RECEIPT_URL = 'https://exp.host/--/api/v2/push/getReceipts';

async function request(url, body, fetchImpl = fetch) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  }
  const response = await fetchImpl(url, {
    method: 'POST', headers,
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = new Error(`Push provider HTTP ${response.status}`);
    error.retryable = response.status === 429 || response.status >= 500;
    error.providerStatus = response.status;
    throw error;
  }
  return response.json();
}

function createPushWorker({ pool, logger = console, fetchImpl = fetch }) {
  let busy = false;
  const provider = (url, body) => request(url, body, fetchImpl);
  async function validSession(device, daycareId) {
    if (!device.session_expires_at || new Date(device.session_expires_at).getTime()<=Date.now()) return false;
    const control=pool.control||pool;
    if(device.session_kind==='legacy') {
      const security=require('../auth/legacy-security');
      const account=await security.findAccount(control,{id:device.user_id});
      return security.activeAccount(account) && account.daycare_id===daycareId && security.matchesState(device.session_state,account);
    }
    if(device.session_kind==='modern') {
      const {rows}=await control.query(`SELECT 1 FROM auth_sessions s JOIN users u ON u.id=s.user_id AND u.daycare_id=s.daycare_id
        JOIN daycares d ON d.id=s.daycare_id LEFT JOIN mfa_factors f ON f.id=s.mfa_factor_id AND f.daycare_id=s.daycare_id
        AND f.user_id=s.user_id AND f.platform_account_id IS NULL
        WHERE s.id=$1 AND s.daycare_id=$2 AND s.user_id=$3 AND s.platform_account_id IS NULL
        AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp() AND u.status='active' AND d.status='active' AND u.role_id IN (1,2,3)
        AND (u.role_id<>1 OR (s.mfa_verified_at IS NOT NULL AND s.mfa_verified_at<=clock_timestamp()
          AND f.confirmed_at IS NOT NULL AND f.revoked_at IS NULL))`,[device.session_state,daycareId,device.user_id]);
      return rows.length>0;
    }
    return false;
  }
  async function retry(job, checking, error, table = 'push_message_deliveries') {
    const retryable = error?.retryable !== false && job.attempts < 5;
    const detail = error?.providerCode ? `: ${String(error.providerCode).slice(0, 80)}` : '';
    await pool.query(`UPDATE ${table} SET status=$2,lease_until=NULL,
      next_attempt_at=NOW()+INTERVAL '2 minutes',last_error=$3 WHERE id=$1 AND status=$4`,
    [job.id, retryable ? (checking ? 'receipt' : 'pending') : 'failed',
      retryable ? `Provider temporarily unavailable${detail}` : `Provider rejected delivery${detail}`, checking ? 'checking' : 'sending']);
  }
  async function deliver(daycareId) {
    await pool.query(`UPDATE push_message_deliveries SET status='failed',lease_until=NULL,last_error='Push receipt expired'
      WHERE daycare_id=$1 AND status IN ('receipt','checking') AND created_at<NOW()-INTERVAL '24 hours'`,[daycareId]);
    await pool.query(`UPDATE push_message_deliveries SET status='failed',lease_until=NULL,last_error='Retry limit reached'
      WHERE daycare_id=$1 AND status='sending' AND lease_until<NOW() AND attempts>=5`, [daycareId]);
    for (let count=0; count<25; count++) {
      const job=(await pool.query(`UPDATE push_message_deliveries SET status='sending',attempts=attempts+1,
        lease_until=NOW()+INTERVAL '2 minutes' WHERE id=(SELECT id FROM push_message_deliveries
          WHERE daycare_id=$1 AND attempts<5 AND ((status='pending' AND next_attempt_at<=NOW())
            OR (status='sending' AND lease_until<NOW())) ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING *`, [daycareId])).rows[0];
      if (!job) break;
      try {
        const row=(await pool.query(`SELECT p.token,p.user_id,p.session_kind,p.session_state,p.session_expires_at,m.push_event_type,
            COALESCE(NULLIF(TRIM(d.name),''),'Ankelba') AS daycare_name,
            COALESCE(to_jsonb(u)->>'preferred_language','en') AS preferred_language FROM push_devices p
          JOIN users u ON u.id=p.user_id AND u.daycare_id=p.daycare_id
          JOIN daycares d ON d.id=p.daycare_id
          JOIN messages m ON m.id=$3 AND m.daycare_id=p.daycare_id AND m.recipient_id=p.user_id
          WHERE p.id=$1 AND p.daycare_id=$2 AND p.active AND u.status='active' AND d.status='active'
            AND d.deleted_at IS NULL AND m.read_at IS NULL
            AND CASE
              WHEN m.push_event_type='health' THEN COALESCE((u.ui_preferences->'notifications'->>'activity')::boolean,true)
              WHEN m.push_event_type='billing' THEN COALESCE((u.ui_preferences->'notifications'->>'billing')::boolean,(u.ui_preferences->'notifications'->>'messages')::boolean,true)
              ELSE COALESCE((u.ui_preferences->'notifications'->>'messages')::boolean,true)
            END`,
        [job.device_id,daycareId,job.message_id])).rows[0];
        if (!row || !await validSession(row,daycareId)) {
          await pool.query("UPDATE push_message_deliveries SET status='cancelled',lease_until=NULL WHERE id=$1 AND status='sending'", [job.id]);
          continue;
        }
        const pushMsg = getMessages(row.preferred_language).push;
        const isHealth = row.push_event_type === 'health';
        const isBilling = row.push_event_type === 'billing';
        const channelId = isHealth ? 'activity' : isBilling ? 'billing' : 'messages';
        const body = isHealth ? pushMsg.healthUpdate : isBilling ? (pushMsg.billing || pushMsg.newMessage) : pushMsg.newMessage;
        const type = isHealth ? 'health' : isBilling ? 'billing' : 'message';
        const result=await provider(SEND_URL, { to:row.token, title:row.daycare_name||'Ankelba', body,
          sound:'default', channelId, data:{type,messageId:job.message_id} });
        const ticket=result?.data;
        if (ticket?.status !== 'ok' || !ticket.id) {
          if (ticket?.details?.error === 'DeviceNotRegistered') {
            await pool.query('UPDATE push_devices SET active=false WHERE id=$1 AND daycare_id=$2', [job.device_id,daycareId]);
          }
          const error=new Error(ticket?.message || 'Push provider rejected delivery');
          error.providerCode = ticket?.details?.error || null;
          error.retryable = ['MessageRateExceeded','InternalServerError'].includes(ticket?.details?.error);
          throw error;
        }
        await pool.query(`UPDATE push_message_deliveries SET status='receipt',ticket_id=$2,lease_until=NULL,
          next_attempt_at=NOW()+INTERVAL '1 minute',last_error=NULL WHERE id=$1 AND status='sending'`, [job.id,ticket.id]);
      } catch (error) { await retry(job,false,error); logger.error('Push send failed', { delivery_id:job.id, daycare_id:daycareId, provider_code:error?.providerCode, message:error?.message }); }
    }
    for (let count=0; count<25; count++) {
      const job=(await pool.query(`UPDATE push_message_deliveries SET status='checking',lease_until=NOW()+INTERVAL '2 minutes'
        WHERE id=(SELECT id FROM push_message_deliveries WHERE daycare_id=$1 AND
          ((status='receipt' AND next_attempt_at<=NOW()) OR (status='checking' AND lease_until<NOW()))
          ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`, [daycareId])).rows[0];
      if (!job) break;
      try {
        const response=await provider(RECEIPT_URL,{ids:[job.ticket_id]});
        const receipt=response?.data?.[job.ticket_id];
        if (!receipt) {
          await pool.query("UPDATE push_message_deliveries SET status='receipt',lease_until=NULL,next_attempt_at=NOW()+INTERVAL '5 minutes' WHERE id=$1 AND status='checking'",[job.id]);
        } else if (receipt.status==='ok') {
          await pool.query("UPDATE push_message_deliveries SET status='sent',lease_until=NULL,last_error=NULL WHERE id=$1 AND status='checking'",[job.id]);
        } else {
          if (receipt.details?.error==='DeviceNotRegistered') await pool.query('UPDATE push_devices SET active=false WHERE id=$1 AND daycare_id=$2',[job.device_id,daycareId]);
          const reason = receipt.details?.error ? `Provider could not deliver notification: ${String(receipt.details.error).slice(0, 80)}` : 'Provider could not deliver notification';
          logger.error('Push receipt rejected', { delivery_id: job.id, daycare_id: daycareId, provider_code: receipt.details?.error, message: receipt.message });
          await pool.query("UPDATE push_message_deliveries SET status='failed',lease_until=NULL,last_error=$2 WHERE id=$1 AND status='checking'",[job.id, reason]);
        }
      } catch (error) { await retry(job,true,error); logger.error('Push receipt check failed', { delivery_id:job.id, daycare_id:daycareId, message:error?.message }); }
    }
    await deliverActivities(daycareId);
  }
  async function deliverActivities(daycareId) {
    const table='push_activity_deliveries';
    await pool.query(`UPDATE ${table} SET status='failed',lease_until=NULL,last_error='Push receipt expired'
      WHERE daycare_id=$1 AND status IN ('receipt','checking') AND created_at<NOW()-INTERVAL '24 hours'`,[daycareId]);
    await pool.query(`UPDATE ${table} SET status='failed',lease_until=NULL,last_error='Retry limit reached'
      WHERE daycare_id=$1 AND status='sending' AND lease_until<NOW() AND attempts>=5`,[daycareId]);
    for (let count=0;count<25;count++) {
      const job=(await pool.query(`UPDATE ${table} SET status='sending',attempts=attempts+1,lease_until=NOW()+INTERVAL '2 minutes'
        WHERE id=(SELECT id FROM ${table} WHERE daycare_id=$1 AND attempts<5 AND
        ((status='pending' AND next_attempt_at<=NOW()) OR (status='sending' AND lease_until<NOW()))
        ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,[daycareId])).rows[0];
      if (!job) break;
      try {
        // Recheck access and preferences at send time; a guardian may have been
        // unlinked, an announcement may have expired or a token reassigned.
        const {rows:[row]}=await pool.query(`SELECT p.token,p.user_id,p.session_kind,p.session_state,p.session_expires_at,
            COALESCE(NULLIF(TRIM(d.name),''),'Ankelba') AS daycare_name,
            COALESCE(to_jsonb(u)->>'preferred_language','en') AS preferred_language FROM push_devices p
          JOIN users u ON u.id=p.user_id AND u.daycare_id=p.daycare_id
          JOIN roles r ON r.id=u.role_id JOIN daycares d ON d.id=p.daycare_id
          WHERE p.id=$1 AND p.daycare_id=$2 AND p.user_id=$3 AND p.active AND u.status='active'
          AND d.status='active' AND d.deleted_at IS NULL
          AND CASE
            WHEN $4 IN ('announcement','alert','event') THEN COALESCE((u.ui_preferences->'notifications'->>'announcements')::boolean,true)
            WHEN $4 IN ('invoice','payment_due','care_receipt','order') THEN COALESCE((u.ui_preferences->'notifications'->>'billing')::boolean,(u.ui_preferences->'notifications'->>'messages')::boolean,true)
            ELSE COALESCE((u.ui_preferences->'notifications'->>'activity')::boolean,true)
          END
          AND (($4 IN ('report','checkin','pickup','absent','health_record') AND r.name='parent' AND EXISTS
              (SELECT 1 FROM guardian_links gl WHERE gl.daycare_id=p.daycare_id AND gl.user_id=u.id AND gl.child_id=$6)
              AND (($4='report' AND EXISTS(SELECT 1 FROM daily_reports dr WHERE dr.id=$5 AND dr.daycare_id=p.daycare_id AND dr.child_id=$6))
                OR ($4 IN ('checkin','pickup','absent') AND EXISTS(SELECT 1 FROM attendance a WHERE a.id=$5 AND a.daycare_id=p.daycare_id AND a.child_id=$6))
                OR ($4='health_record' AND EXISTS(SELECT 1 FROM health_records hr WHERE hr.id=$5 AND hr.daycare_id=p.daycare_id AND hr.child_id=$6))))
            OR ($4 IN ('invoice','payment_due') AND r.name='parent' AND EXISTS
              (SELECT 1 FROM child_invoices ci WHERE ci.id=$5 AND ci.daycare_id=p.daycare_id AND ci.child_id=$6 AND ci.status<>'cancelled' AND ci.amount>ci.amount_paid
                AND (ci.parent_id=u.id OR EXISTS(SELECT 1 FROM guardian_links gl WHERE gl.daycare_id=p.daycare_id AND gl.child_id=$6 AND gl.user_id=u.id))))
            OR ($4='care_receipt' AND r.name='parent' AND EXISTS
              (SELECT 1 FROM child_payments cp JOIN child_invoices ci ON ci.id=cp.invoice_id AND ci.daycare_id=cp.daycare_id
               WHERE cp.id=$5 AND cp.daycare_id=p.daycare_id AND ci.child_id=$6
                 AND (ci.parent_id=u.id OR EXISTS(SELECT 1 FROM guardian_links gl WHERE gl.daycare_id=p.daycare_id AND gl.child_id=$6 AND gl.user_id=u.id))))
            OR ($4='pickup_request' AND r.name='parent' AND EXISTS
              (SELECT FROM pickup_guardians pg JOIN guardian_links gl ON gl.child_id=pg.child_id AND gl.daycare_id=pg.daycare_id
               WHERE pg.daycare_id=p.daycare_id AND pg.id=$5 AND pg.child_id=$6 AND pg.status='pending'
                 AND gl.can_review_pickups AND gl.user_id=u.id))
            OR ($4='order' AND r.name='parent' AND EXISTS
              (SELECT 1 FROM orders o WHERE o.id=$5 AND o.daycare_id=p.daycare_id AND o.parent_id=u.id))
            OR ($4='alert' AND r.name IN ('admin','caregiver','parent') AND EXISTS
              (SELECT 1 FROM alerts al WHERE al.id=$5 AND al.daycare_id=p.daycare_id AND al.author_id<>u.id))
            OR ($4='event' AND r.name IN ('admin','caregiver','parent') AND EXISTS
              (SELECT 1 FROM events ev WHERE ev.id=$5 AND ev.daycare_id=p.daycare_id AND NOT COALESCE(ev.cancelled,false)))
            OR ($4='announcement' AND EXISTS(SELECT 1 FROM announcements a WHERE a.id=$5 AND a.daycare_id=p.daycare_id
              AND (a.expires_at IS NULL OR a.expires_at>NOW()) AND (r.name='admin'
                OR (r.name='parent' AND a.audience IN ('all','parents','group') AND (a.target_group_id IS NULL OR EXISTS
                  (SELECT 1 FROM guardian_links gl JOIN children c ON c.id=gl.child_id AND c.daycare_id=gl.daycare_id
                   WHERE gl.user_id=u.id AND gl.daycare_id=p.daycare_id AND c.group_id=a.target_group_id)))
                OR (r.name='caregiver' AND a.audience IN ('all','caregivers','staff','group') AND (a.target_group_id IS NULL
                  OR EXISTS(SELECT 1 FROM children c WHERE c.daycare_id=p.daycare_id AND c.caregiver_id=u.id AND c.group_id=a.target_group_id)
                  OR EXISTS(SELECT 1 FROM groups g WHERE g.id=a.target_group_id AND g.daycare_id=p.daycare_id AND g.lead_caregiver_id=u.id)
                  OR EXISTS(SELECT 1 FROM front_desk_assignments f WHERE f.daycare_id=p.daycare_id AND f.staff_id=u.id AND f.status='active' AND (f.group_id IS NULL OR f.group_id=a.target_group_id))))))))`,
        [job.device_id,daycareId,job.user_id,job.event_type,job.event_id,job.child_id]);
        if(!row || !await validSession(row,daycareId)){await pool.query(`UPDATE ${table} SET status='cancelled',lease_until=NULL WHERE id=$1 AND status='sending'`,[job.id]);continue;}
        const pushActMsg = getMessages(row.preferred_language).push;
        // Use the queued transition, not the order's possibly newer state.
        const [, , orderState, payment] = (job.dedupe_key || '').split(':');
        const bodies={
          announcement:pushActMsg.announcement,
          report:pushActMsg.report,
          checkin:pushActMsg.checkin,
          pickup:pushActMsg.pickup,
          absent:pushActMsg.absent || pushActMsg.checkin,
          health_record:pushActMsg.health_record || pushActMsg.healthUpdate,
          alert:pushActMsg.alert || pushActMsg.announcement,
          event:pushActMsg.event || pushActMsg.announcement,
          order:orderNotice(orderState, payment, row.preferred_language === 'am'),
          pickup_request:row.preferred_language === 'am' ? 'ልጅዎን ለመውሰድ የቀረበ ጥያቄ ፈቃድዎን ይጠብቃል።' : 'A new pickup contact needs your approval. Review the request in Ankelba.',
          care_receipt:pushActMsg.care_receipt || pushActMsg.billing,
          invoice:pushActMsg.invoice,
          payment_due:pushActMsg.payment_due,
        };
        const actChannel = ['invoice','payment_due','care_receipt','order'].includes(job.event_type)
          ? 'billing'
          : job.event_type === 'event'
          ? 'reminders'
          : 'activity';
        const result=await provider(SEND_URL,{to:row.token,title:row.daycare_name||'Ankelba',body:bodies[job.event_type]||pushActMsg.announcement,sound:'default',channelId:actChannel,
          data:{type:job.event_type,eventId:job.event_id,childId:job.child_id}});
        const ticket=result?.data;
        if(ticket?.status!=='ok'||!ticket.id){
          if(ticket?.details?.error==='DeviceNotRegistered')await pool.query('UPDATE push_devices SET active=false WHERE id=$1 AND daycare_id=$2',[job.device_id,daycareId]);
          const error=new Error(ticket?.message || 'Push provider rejected delivery');
          error.providerCode=ticket?.details?.error || null;
          error.retryable=['MessageRateExceeded','InternalServerError'].includes(ticket?.details?.error);throw error;
        }
        await pool.query(`UPDATE ${table} SET status='receipt',ticket_id=$2,lease_until=NULL,next_attempt_at=NOW()+INTERVAL '1 minute',last_error=NULL WHERE id=$1 AND status='sending'`,[job.id,ticket.id]);
      } catch(error){await retry(job,false,error,table);logger.error('Activity push send failed',{delivery_id:job.id,daycare_id:daycareId,provider_code:error?.providerCode,message:error?.message});}
    }
    for(let count=0;count<25;count++) {
      const job=(await pool.query(`UPDATE ${table} SET status='checking',lease_until=NOW()+INTERVAL '2 minutes'
        WHERE id=(SELECT id FROM ${table} WHERE daycare_id=$1 AND ((status='receipt' AND next_attempt_at<=NOW()) OR
        (status='checking' AND lease_until<NOW())) ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,[daycareId])).rows[0];
      if(!job)break;
      try {
        const response=await provider(RECEIPT_URL,{ids:[job.ticket_id]});const receipt=response?.data?.[job.ticket_id];
        if(!receipt)await pool.query(`UPDATE ${table} SET status='receipt',lease_until=NULL,next_attempt_at=NOW()+INTERVAL '5 minutes' WHERE id=$1 AND status='checking'`,[job.id]);
        else if(receipt.status==='ok')await pool.query(`UPDATE ${table} SET status='sent',lease_until=NULL,last_error=NULL WHERE id=$1 AND status='checking'`,[job.id]);
        else {if(receipt.details?.error==='DeviceNotRegistered')await pool.query('UPDATE push_devices SET active=false WHERE id=$1 AND daycare_id=$2',[job.device_id,daycareId]);
          const reason=receipt.details?.error?`Provider could not deliver notification: ${String(receipt.details.error).slice(0,80)}`:'Provider could not deliver notification';
          logger.error('Activity push receipt rejected',{delivery_id:job.id,daycare_id:daycareId,provider_code:receipt.details?.error,message:receipt.message});
          await pool.query(`UPDATE ${table} SET status='failed',lease_until=NULL,last_error=$2 WHERE id=$1 AND status='checking'`,[job.id,reason]);}
      } catch(error){await retry(job,true,error,table);logger.error('Activity push receipt check failed',{delivery_id:job.id,daycare_id:daycareId,message:error?.message});}
    }
  }
  async function run() {
    if (busy) return;
    busy=true;
    try {
      const {rows}=await (pool.control||pool).query('SELECT daycare_id FROM public.push_pending_tenants()');
      for (const row of rows) {
        try { await withTenant(Number(row.daycare_id),()=>deliver(Number(row.daycare_id))); }
        catch { logger.error('Push worker failed', { daycare_id:row.daycare_id }); }
      }
    } finally { busy=false; }
  }
  return {run,deliver};
}
module.exports={createPushWorker,request};
