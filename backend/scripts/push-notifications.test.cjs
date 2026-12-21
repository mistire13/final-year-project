'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {withCurrentDatabase}=require('./helpers/auth-test-database.cjs');

test('push events are transactionally queued for intended guardians and never cross daycares',async()=>{
  await withCurrentDatabase(async({db,pool})=>{
    await db('roles').insert([{id:1,name:'admin'},{id:2,name:'caregiver'},{id:3,name:'parent'}]).onConflict('id').ignore();
    const [a,b]=await db('daycares').insert([{name:'Push A',slug:'push-a',contact_email:'a@example.invalid',status:'active'},
      {name:'Push B',slug:'push-b',contact_email:'b@example.invalid',status:'active'}]).returning('*');
    const [admin,caregiver,parent,other]=await db('users').insert([
      {name:'Admin',email:'admin@example.invalid',role_id:1,daycare_id:a.id,password_hash:'synthetic',status:'active'},
      {name:'Caregiver',email:'care@example.invalid',role_id:2,daycare_id:a.id,password_hash:'synthetic',status:'active'},
      {name:'Parent',email:'parent@example.invalid',role_id:3,daycare_id:a.id,password_hash:'synthetic',status:'active'},
      {name:'Other',email:'other@example.invalid',role_id:3,daycare_id:b.id,password_hash:'synthetic',status:'active'},
    ]).returning('*');
    const [child]=await db('children').insert({full_name:'Child',dob:'2022-01-01',gender:'female',caregiver_id:caregiver.id,enrollment_status:'active',daycare_id:a.id}).returning('*');
    await db('guardian_links').insert({child_id:child.id,user_id:parent.id,relationship:'Mother',created_by:admin.id});
    await db('push_devices').insert([{daycare_id:a.id,user_id:parent.id,token:'ExpoPushToken[parenttoken123]'},
      {daycare_id:b.id,user_id:other.id,token:'ExpoPushToken[othertoken123]'}]);
    process.env.JWT_SECRET='synthetic-push-test-secret';
    const security=require('../src/modules/auth/legacy-security');
    const account=await security.findAccount(pool,{id:parent.id});
    await db('push_devices').where({user_id:parent.id}).update({session_kind:'legacy',session_state:security.authState(account),session_expires_at:new Date(Date.now()+3600000)});
    const runtime=await pool.connect();const controlRuntime=await pool.connect();
    await runtime.query('SET ROLE ankelba_tenant');await controlRuntime.query('SET ROLE ankelba_control');
    await runtime.query("SELECT set_config('app.daycare_id',$1,false),set_config('app.current_daycare_id',$1,false)",[String(a.id)]);
    const activity=[];
    await runtime.query('LISTEN ankelba_realtime');
    runtime.on('notification', msg=>activity.push(JSON.parse(msg.payload)));
    await runtime.query("INSERT INTO daily_reports(child_id,caregiver_id,report_date,daycare_id) VALUES($1,$2,'2026-11-14',$3)",[child.id,caregiver.id,a.id]);
    await runtime.query("INSERT INTO attendance(child_id,recorded_by,event_type,daycare_id) VALUES($1,$2,'checkin',$3),($1,$2,'checkout',$3)",[child.id,caregiver.id,a.id]);
    await runtime.query("INSERT INTO announcements(author_id,title,body,audience,daycare_id) VALUES($1,'Test','Test','parents',$2),($1,'Staff','Test','caregivers',$2)",[admin.id,a.id]);
    await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Hello',$3)",[caregiver.id,parent.id,a.id]);
    await runtime.query('UNLISTEN ankelba_realtime');
    assert.deepEqual(activity.map(n=>n.event.kind),['report','checkin','pickup','announcement']);
    assert.ok(activity.every(n=>n.daycareId===a.id && n.userIds.length===1 && n.userIds[0]===parent.id));
    const events=await db('push_activity_deliveries').select('event_type','user_id','daycare_id').orderBy('id');
    assert.deepEqual(events.map(e=>e.event_type),['report','checkin','pickup','announcement']);
    assert.ok(events.every(e=>e.user_id===parent.id && e.daycare_id===a.id));
    assert.equal((await db('push_message_deliveries')).length,1);
    await assert.rejects(db.transaction(async tx=>{await tx('attendance').insert({child_id:child.id,recorded_by:caregiver.id,event_type:'checkin',daycare_id:a.id});throw new Error('rollback');}),/rollback/);
    assert.equal((await db('push_activity_deliveries')).length,4);
    const delivered=[];
    try {
      const errors=[];
      const wrapped={control:controlRuntime,query:async(...args)=>{try{return await runtime.query(...args);}catch(error){errors.push(error.message);throw error;}}};
      const worker=require('../src/modules/notifications/push-worker').createPushWorker({pool:wrapped,logger:{error:()=>{}},
        fetchImpl:async(_url,options)=>{delivered.push(JSON.parse(options.body));return {ok:true,json:async()=>({data:{status:'ok',id:'ticket'}})};}});
      await worker.run();
      assert.deepEqual(errors,[]);
      assert.equal(delivered.length,5);
      assert.deepEqual(delivered.map(d=>d.data.type).sort(),['announcement','checkin','message','pickup','report']);
      assert.ok(delivered.every(d=>!d.body.includes('Child')&&!d.body.includes('Hello')));
      // Removing a guardian link before delivery cancels queued child events.
      await runtime.query("INSERT INTO attendance(child_id,recorded_by,event_type,daycare_id) VALUES($1,$2,'checkin',$3)",[child.id,caregiver.id,a.id]);
      await db('guardian_links').where({child_id:child.id,user_id:parent.id}).del();
      await worker.deliver(a.id); assert.equal(delivered.length,5);
      await db('guardian_links').insert({child_id:child.id,user_id:parent.id,relationship:'Mother',created_by:admin.id});
      const [changed]=await db('announcements').insert({author_id:admin.id,title:'Changed',body:'Test',audience:'parents',daycare_id:a.id}).returning('*');
      await db('announcements').where({id:changed.id}).update({audience:'staff'});
      await worker.deliver(a.id);assert.equal(delivered.length,5);
      await db('users').where({id:parent.id}).update({ui_preferences:JSON.stringify({notifications:{activity:false,announcements:false,messages:false}})});
      await runtime.query("INSERT INTO attendance(child_id,recorded_by,event_type,daycare_id) VALUES($1,$2,'checkin',$3)",[child.id,caregiver.id,a.id]);
      await runtime.query("INSERT INTO announcements(author_id,title,body,audience,daycare_id) VALUES($1,'Opt out','Test','parents',$2)",[admin.id,a.id]);
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Opt out',$3)",[caregiver.id,parent.id,a.id]);
      await worker.deliver(a.id);assert.equal(delivered.length,5,'preferences prevent message and activity push');
      await db('users').where({id:parent.id}).update({ui_preferences:JSON.stringify({notifications:{activity:true,messages:false}})});
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id,push_event_type) VALUES($1,$2,'Health',$3,'health')",[caregiver.id,parent.id,a.id]);
      await worker.deliver(a.id);assert.equal(delivered.length,6,'health notifications use the activity preference');
      assert.equal(delivered[5].body,'Your daycare shared a health update.');
      assert.equal(delivered[5].channelId,'activity');
      await db('users').where({id:parent.id}).update({ui_preferences:'{}'});
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Expired',$3)",[caregiver.id,parent.id,a.id]);
      await db('push_devices').where({user_id:parent.id}).update({session_expires_at:new Date(Date.now()-1000)});
      await worker.deliver(a.id);assert.equal(delivered.length,6);
      await db('push_devices').where({user_id:parent.id}).update({session_expires_at:new Date(Date.now()+3600000)});
      // A revoked legacy login is rejected even when the device remains active.
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Revoked',$3)",[caregiver.id,parent.id,a.id]);
      await db('users').where({id:parent.id}).update({security_revision:db.raw('gen_random_uuid()')});
      await worker.deliver(a.id);assert.equal(delivered.length,6);
      // Modern sessions are checked through the restricted control role too.
      const [session]=await db('auth_sessions').insert({daycare_id:a.id,user_id:parent.id,token_hash:'a'.repeat(64),expires_at:new Date(Date.now()+3600000)}).returning('*');
      await db('push_devices').where({user_id:parent.id}).update({session_kind:'modern',session_state:session.id,session_expires_at:session.expires_at});
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Modern',$3)",[caregiver.id,parent.id,a.id]);
      await worker.deliver(a.id);assert.equal(delivered.length,7);
      const notices=[];
      await runtime.query('LISTEN ankelba_realtime');
      runtime.on('notification', item=>notices.push(JSON.parse(item.payload)));
      const order=(await runtime.query('INSERT INTO orders(daycare_id,parent_id,total) VALUES($1,$2,20) RETURNING id',[a.id,parent.id])).rows[0];
      await runtime.query("UPDATE orders SET payment_status='paid',order_status='confirmed' WHERE id=$1",[order.id]);
      await runtime.query("UPDATE orders SET order_status='ready_for_pickup' WHERE id=$1",[order.id]);
      await runtime.query("INSERT INTO pickup_guardians(daycare_id,child_id,requested_by,name,relationship,phone,request_key,request_hash) VALUES($1,$2,$3,'Contact','Aunt','0900000000','test-request','test')",[a.id,child.id,admin.id]);
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Admin message',$3)",[admin.id,parent.id,a.id]);
      await worker.deliver(a.id);
      assert.deepEqual(notices.map(n=>n.event.kind),['order','order','order','pickup_request']);
      assert.ok(notices.every(n=>n.daycareId===a.id && n.userIds.length===1 && n.userIds[0]===parent.id));
      assert.deepEqual(delivered.slice(7).map(d=>d.data.type),['message','order','order','order','pickup_request']);
      assert.match(delivered[9].body,/Payment successful/);
      assert.match(delivered[10].body,/ready for pickup/);
      assert.match(delivered[11].body,/approval/);
      await runtime.query('UNLISTEN ankelba_realtime');
      await runtime.query("INSERT INTO messages(sender_id,recipient_id,body,daycare_id) VALUES($1,$2,'Revoked modern',$3)",[caregiver.id,parent.id,a.id]);
      await db('auth_sessions').where({id:session.id}).update({revoked_at:new Date()});
      await worker.deliver(a.id);assert.equal(delivered.length,12);
      const [adminSession]=await db('auth_sessions').insert({daycare_id:a.id,user_id:admin.id,token_hash:'b'.repeat(64),expires_at:new Date(Date.now()+3600000)}).returning('*');
      await db('push_devices').insert({daycare_id:a.id,user_id:admin.id,token:'ExpoPushToken[admintoken123]',session_kind:'modern',session_state:adminSession.id,session_expires_at:adminSession.expires_at});
      await runtime.query("INSERT INTO announcements(author_id,title,body,audience,daycare_id) VALUES($1,'Admin','Test','staff',$2)",[caregiver.id,a.id]);
      await worker.deliver(a.id);assert.equal(delivered.length,12,'admin session without MFA must not receive pushes');
      assert.deepEqual(errors,[]);
    } finally {await runtime.query('RESET ROLE');runtime.release();await controlRuntime.query('RESET ROLE');controlRuntime.release();}
    // Exercise the tenant runtime role and token reassignment, not only owner bypass.
    const client=await pool.connect();
    try {
      await client.query('BEGIN'); await client.query('SET LOCAL ROLE ankelba_tenant');
      await client.query("SELECT set_config('app.daycare_id',$1,true),set_config('app.current_daycare_id',$1,true)",[String(a.id)]);
      await client.query('SELECT public.register_push_token($1,$2,$3,$4,$5)',['ExpoPushToken[othertoken123]',parent.id,'legacy',security.authState(account),new Date(Date.now()+3600000)]);
      await client.query('COMMIT');
    } finally { client.release(); }
    const owners=await db('push_devices').where({token:'ExpoPushToken[othertoken123]',active:true});
    assert.equal(owners.length,1);assert.equal(owners[0].user_id,parent.id);
  });
});

test('059 adds health classification when 058 was already installed and is safe to reapply',async()=>{
  await withCurrentDatabase(async({db})=>{
    // This is a generated throwaway database. Recreate the earlier installed
    // 058 schema and apply the forward migration twice.
    await db.raw('ALTER TABLE messages DROP COLUMN push_event_type');
    const migration=require('../src/db/migrations/059_health_push_classification');
    await migration.up(db);await migration.up(db);
    const {rows}=await db.raw("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='messages' AND column_name='push_event_type'");
    assert.equal(rows.length,1);
    await assert.rejects(migration.down(),/cannot be rolled back/);
  });
});

test('in-app pickup notifications appear for linked parents and clear on read_pickup_id', async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    await db('roles').insert([{ id: 1, name: 'admin' }, { id: 2, name: 'caregiver' }, { id: 3, name: 'parent' }]).onConflict('id').ignore();
    const [daycare] = await db('daycares').insert({ name: 'Pickup Notif Daycare', slug: 'pickup-notif', contact_email: 'p@example.invalid', status: 'active' }).returning('*');
    const [admin, parent, otherParent] = await db('users').insert([
      { name: 'Admin', email: 'admin-p@example.invalid', role_id: 1, daycare_id: daycare.id, password_hash: 'synthetic', status: 'active' },
      { name: 'Parent One', email: 'parent-p@example.invalid', role_id: 3, daycare_id: daycare.id, password_hash: 'synthetic', status: 'active' },
      { name: 'Other Parent', email: 'other-p@example.invalid', role_id: 3, daycare_id: daycare.id, password_hash: 'synthetic', status: 'active' },
    ]).returning('*');
    const [child] = await db('children').insert({ full_name: 'Hanna Tesfaye', dob: '2022-04-10', gender: 'female', enrollment_status: 'active', daycare_id: daycare.id }).returning('*');
    await db('guardian_links').insert({ child_id: child.id, user_id: parent.id, relationship: 'Mother', pickup_authorized: true, created_by: admin.id });
    const [checkoutEvent] = await db('attendance').insert({ child_id: child.id, recorded_by: admin.id, event_type: 'checkout', daycare_id: daycare.id }).returning('*');
    await db('guardian_verification_events').insert({ child_id: child.id, guardian_user_id: parent.id, verified_by: admin.id, result: 'manual_fallback', method: 'manual', attendance_id: checkoutEvent.id, manual_reason: 'Verified guardian ID card at gate.', daycare_id: daycare.id });

    const dbKey = require.resolve('../src/config/db');
    const prevDb = require.cache[dbKey];
    const modKeys = [
      '../src/modules/notifications/notifications.service',
      '../src/modules/notifications/preferences',
      '../src/modules/communication/communication.service',
    ].map(p => require.resolve(p));
    for (const k of modKeys) delete require.cache[k];
    require.cache[dbKey] = { id: dbKey, filename: dbKey, loaded: true, exports: pool };
    try {
      const { getNotifications } = require('../src/modules/notifications/notifications.service');
      const prefs = require('../src/modules/notifications/preferences');
      const inbox = await getNotifications({ id: parent.id, role: 'parent', daycare_id: daycare.id });
      assert.equal(inbox.pickups.count, 1);
      assert.equal(inbox.pickups.recent[0].id, checkoutEvent.id);
      assert.equal(inbox.pickups.recent[0].child_name, 'Hanna Tesfaye');
      assert.equal(inbox.pickups.recent[0].picked_up_by_name, 'Parent One');

      const otherInbox = await getNotifications({ id: otherParent.id, role: 'parent', daycare_id: daycare.id });
      assert.equal(otherInbox.pickups.count, 0);
      await assert.rejects(prefs.save({ id: otherParent.id, daycare_id: daycare.id }, { read_pickup_id: checkoutEvent.id }), e => e.statusCode === 404);

      await prefs.save({ id: parent.id, daycare_id: daycare.id }, { read_pickup_id: checkoutEvent.id });
      const afterRead = await getNotifications({ id: parent.id, role: 'parent', daycare_id: daycare.id });
      assert.equal(afterRead.pickups.count, 0);

      // Standard & Plus invoices trigger invoice push + due worker enqueues payment_due + billing messages use billing channel.
      const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const security = require('../src/modules/auth/legacy-security');
      const parentAccount = await security.findAccount(pool, { id: parent.id });
      await db('push_devices').insert({ daycare_id: daycare.id, user_id: parent.id, token: 'ExpoPushToken[billparent123]', active: true, session_kind: 'legacy', session_state: security.authState(parentAccount), session_expires_at: new Date(Date.now() + 3600000) });
      const [inv] = await db('child_invoices').insert({
        daycare_id: daycare.id, child_id: child.id, parent_id: parent.id, invoice_type: 'care_fee',
        billing_period: todayIso.slice(0, 7), title: 'Monthly Fee Due Check', amount: '2500.00', amount_paid: '0.00',
        due_date: todayIso, status: 'pending',
      }).returning('*');
      const queuedInvoice = await db('push_activity_deliveries').where({ daycare_id: daycare.id, event_type: 'invoice', event_id: inv.id });
      assert.equal(queuedInvoice.length, 1);

      const dueWorker = require('../src/modules/finances/due-worker').createDueBillingWorker({ pool, logger: { error: () => {} } });
      const dueRes = await dueWorker.run();
      assert.ok(dueRes.enqueued >= 1);
      const queuedDue = await db('push_activity_deliveries').where({ daycare_id: daycare.id, event_type: 'payment_due', event_id: inv.id });
      assert.equal(queuedDue.length, 1);

      const billInbox = await getNotifications({ id: parent.id, role: 'parent', daycare_id: daycare.id });
      assert.equal(billInbox.billing.count, 1);
      assert.equal(billInbox.billing.due_count, 1);

      const billingDelivered = [];
      const pushWorker = require('../src/modules/notifications/push-worker').createPushWorker({
        pool,
        logger: { error: () => {} },
        fetchImpl: async (_url, options) => { billingDelivered.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ data: { status: 'ok', id: 'bill-ticket' } }) }; },
      });
      await pushWorker.run();
      assert.equal(billingDelivered.length, 2);
      assert.deepEqual(billingDelivered.map(d => d.data.type).sort(), ['invoice', 'payment_due']);
      assert.ok(billingDelivered.every(d => d.channelId === 'billing' && !d.body.includes('Hanna')));
    } finally {
      for (const k of modKeys) delete require.cache[k];
      if (prevDb) require.cache[dbKey] = prevDb;
      else delete require.cache[dbKey];
    }
  });
});

test('075 delivers pushes across health, attendance absent, alerts, events, care receipts, orders, multi-day due reminders, and respects billing preferences and tenant RLS', async () => {
  await withCurrentDatabase(async ({ db, pool }) => {
    await db('roles').insert([{ id: 1, name: 'admin' }, { id: 2, name: 'caregiver' }, { id: 3, name: 'parent' }]).onConflict('id').ignore();
    const [daycareA, daycareB] = await db('daycares').insert([
      { name: 'Sunrise Kids Academy', slug: 'sunrise-kids', contact_email: 'a@example.invalid', status: 'active' },
      { name: 'Other Daycare', slug: 'other-kids', contact_email: 'b@example.invalid', status: 'active' },
    ]).returning('*');
    const [adminA, caregiverA, parentA, otherParentA, parentB] = await db('users').insert([
      { name: 'Admin A', email: 'admin-a@example.invalid', role_id: 1, daycare_id: daycareA.id, password_hash: 'synthetic', status: 'active' },
      { name: 'Caregiver A', email: 'care-a@example.invalid', role_id: 2, daycare_id: daycareA.id, password_hash: 'synthetic', status: 'active' },
      { name: 'Parent A', email: 'parent-a@example.invalid', role_id: 3, daycare_id: daycareA.id, password_hash: 'synthetic', status: 'active' },
      { name: 'Other Parent A', email: 'other-a@example.invalid', role_id: 3, daycare_id: daycareA.id, password_hash: 'synthetic', status: 'active' },
      { name: 'Parent B', email: 'parent-b@example.invalid', role_id: 3, daycare_id: daycareB.id, password_hash: 'synthetic', status: 'active' },
    ]).returning('*');
    const [childA] = await db('children').insert({
      full_name: 'Dawit Bekele', dob: '2022-02-01', gender: 'male', enrollment_status: 'active', daycare_id: daycareA.id,
    }).returning('*');
    await db('guardian_links').insert({
      child_id: childA.id, user_id: parentA.id, relationship: 'Father', pickup_authorized: true, created_by: adminA.id, daycare_id: daycareA.id,
    });

    const security = require('../src/modules/auth/legacy-security');
    for (const u of [caregiverA, parentA, otherParentA, parentB]) {
      const acct = await security.findAccount(pool, { id: u.id });
      await db('push_devices').insert({
        daycare_id: u.daycare_id,
        user_id: u.id,
        token: `ExpoPushToken[user${u.id}]`,
        active: true,
        session_kind: 'legacy',
        session_state: security.authState(acct),
        session_expires_at: new Date(Date.now() + 3600000),
      });
    }

    // Run domain inserts as ankelba_tenant under RLS to ensure 075 triggers work cleanly under tenant role.
    const client = await pool.connect();
    let invA;
    let ordA;
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE ankelba_tenant');
      await client.query("SELECT set_config('app.daycare_id', $1, true), set_config('app.current_daycare_id', $1, true), set_config('app.current_role', 'admin', true)", [String(daycareA.id)]);
      await client.query(
        `INSERT INTO health_records (child_id, recorded_by, record_type, description, severity, daycare_id) VALUES ($1, $2, 'health', 'Mild fever checked', 'low', $3)`,
        [childA.id, caregiverA.id, daycareA.id],
      );
      await client.query(
        `INSERT INTO attendance (child_id, recorded_by, event_type, daycare_id) VALUES ($1, $2, 'absent', $3)`,
        [childA.id, caregiverA.id, daycareA.id],
      );
      await client.query(
        `INSERT INTO alerts (author_id, title, urgency, recipient_scope, daycare_id) VALUES ($1, 'Water maintenance', 'high', 'all', $2)`,
        [adminA.id, daycareA.id],
      );
      await client.query(
        `INSERT INTO events (created_by, title, event_date, event_type, cancelled, daycare_id) VALUES ($1, 'Art Showcase', CURRENT_DATE + 3, 'activity_day', false, $2)`,
        [adminA.id, daycareA.id],
      );
      invA = (await client.query(
        `INSERT INTO child_invoices (daycare_id, child_id, parent_id, invoice_type, billing_period, title, amount, amount_paid, due_date, status)
         VALUES ($1, $2, $3, 'care_fee', '2026-12', 'December Tuition', 3000.00, 0.00, DATE '2026-12-03', 'pending') RETURNING *`,
        [daycareA.id, childA.id, parentA.id],
      )).rows[0];
      await client.query(
        `INSERT INTO child_payments (daycare_id, invoice_id, amount_paid, payment_method, reference_code, receipt_number, recorded_by)
         VALUES ($1, $2, 3000.00, 'telebirr_transfer', 'REF-CARE-01', 'REC-202612-0001', $3)`,
        [daycareA.id, invA.id, adminA.id],
      );
      ordA = (await client.query(
        `INSERT INTO orders (parent_id, total, order_status, payment_status, daycare_id)
         VALUES ($1, 450.00, 'placed', 'pending', $2) RETURNING *`,
        [parentA.id, daycareA.id],
      )).rows[0];
      await client.query(
        `UPDATE orders SET order_status = 'ready_for_pickup', payment_status = 'paid' WHERE id = $1 AND daycare_id = $2`,
        [ordA.id, daycareA.id],
      );
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    // Cross-daycare parent must never receive deliveries queued for daycareA.
    const leakedB = await pool.query(
      `SELECT 1 FROM push_activity_deliveries WHERE user_id = $1`,
      [parentB.id],
    );
    assert.equal(leakedB.rows.length, 0);

    // Due worker emits recurring daily reminders when calendar date advances in Africa/Addis_Ababa, without duplicating same day.
    const day1 = new Date('2026-12-03T10:00:00+03:00');
    const day2 = new Date('2026-12-04T10:00:00+03:00');
    const dueWorkerDay1 = require('../src/modules/finances/due-worker').createDueBillingWorker({ pool, logger: { error: () => {} }, now: () => day1 });
    await dueWorkerDay1.run();
    await dueWorkerDay1.run(); // idempotent on same calendar day
    const dueWorkerDay2 = require('../src/modules/finances/due-worker').createDueBillingWorker({ pool, logger: { error: () => {} }, now: () => day2 });
    await dueWorkerDay2.run();

    const dueRows = await pool.query(
      `SELECT dedupe_key FROM push_activity_deliveries WHERE event_type = 'payment_due' AND event_id = $1 AND user_id = $2 ORDER BY dedupe_key`,
      [invA.id, parentA.id],
    );
    assert.deepEqual(dueRows.rows.map(r => r.dedupe_key), [
      `payment_due:${invA.id}:2026-12-03`,
      `payment_due:${invA.id}:2026-12-04`,
    ]);

    // Deliver all queued pushes with EXPO_ACCESS_TOKEN set and inspect payloads & daycare branding title.
    const prevExpoToken = process.env.EXPO_ACCESS_TOKEN;
    process.env.EXPO_ACCESS_TOKEN = 'test-expo-token';
    const sentPayloads = [];
    const sentAuthHeaders = [];
    try {
      const pushWorker = require('../src/modules/notifications/push-worker').createPushWorker({
        pool,
        logger: { error: () => {} },
        fetchImpl: async (_url, options) => {
          sentAuthHeaders.push(options.headers.Authorization || null);
          sentPayloads.push(JSON.parse(options.body));
          return { ok: true, json: async () => ({ data: { status: 'ok', id: 'ticket-ok' } }) };
        },
      });
      await pushWorker.run();
    } finally {
      if (prevExpoToken === undefined) delete process.env.EXPO_ACCESS_TOKEN;
      else process.env.EXPO_ACCESS_TOKEN = prevExpoToken;
    }

    assert.ok(sentAuthHeaders.every(h => h === 'Bearer test-expo-token'));
    const parentAPayloads = sentPayloads.filter(p => p.to === `ExpoPushToken[user${parentA.id}]`);
    const parentATypes = parentAPayloads.map(p => p.data.type);
    for (const expectedType of ['health_record', 'absent', 'alert', 'event', 'invoice', 'care_receipt', 'order', 'payment_due']) {
      assert.ok(parentATypes.includes(expectedType), `Expected parentA push for type ${expectedType}, got ${parentATypes.join(',')}`);
    }
    assert.equal(parentAPayloads.filter(p => p.data.type === 'order').length, 2);
    assert.ok(parentAPayloads.every(p => p.title === 'Sunrise Kids Academy'));
    assert.ok(parentAPayloads.every(p => !p.body.includes('Dawit') && !p.body.includes('fever')));

    // Caregiver and unlinked parent received alert + event, NOT parent-private child/billing notifications.
    const otherParentTypes = sentPayloads.filter(p => p.to === `ExpoPushToken[user${otherParentA.id}]`).map(p => p.data.type).sort();
    assert.deepEqual(otherParentTypes, ['alert', 'event']);
    const caregiverTypes = sentPayloads.filter(p => p.to === `ExpoPushToken[user${caregiverA.id}]`).map(p => p.data.type).sort();
    assert.deepEqual(caregiverTypes, ['alert', 'event']);

    // Billing opt-out mutes billing pushes while leaving activity pushes enabled, and provider errors persist last_error.
    await pool.query(
      `UPDATE users SET ui_preferences = '{"notifications":{"activity":true,"billing":false}}'::jsonb WHERE id = $1`,
      [parentA.id],
    );
    const [invMuted] = await db('child_invoices').insert({
      daycare_id: daycareA.id, child_id: childA.id, parent_id: parentA.id, invoice_type: 'care_fee',
      billing_period: '2027-01', title: 'January Tuition', amount: 3000.00, amount_paid: 0.00,
      due_date: '2027-01-05', status: 'pending',
    }).returning('*');
    const [reportA] = await db('daily_reports').insert({
      child_id: childA.id, caregiver_id: caregiverA.id, report_date: '2026-12-03', daycare_id: daycareA.id,
    }).returning('*');

    const mutedRunPayloads = [];
    const failingWorker = require('../src/modules/notifications/push-worker').createPushWorker({
      pool,
      logger: { error: () => {} },
      fetchImpl: async (_url, options) => {
        mutedRunPayloads.push(JSON.parse(options.body));
        return {
          ok: true,
          json: async () => ({ data: { status: 'error', message: 'Invalid credentials', details: { error: 'InvalidCredentials' } } }),
        };
      },
    });
    await failingWorker.run();

    assert.equal(mutedRunPayloads.length, 1);
    assert.equal(mutedRunPayloads[0].data.type, 'report');
    const mutedInvDelivery = await db('push_activity_deliveries').where({ event_type: 'invoice', event_id: invMuted.id }).first();
    assert.equal(mutedInvDelivery.status, 'cancelled');
    const erroredReportDelivery = await db('push_activity_deliveries').where({ event_type: 'report', event_id: reportA.id }).first();
    assert.equal(erroredReportDelivery.status, 'failed');
    assert.ok(String(erroredReportDelivery.last_error).includes('InvalidCredentials'));
  });
});
