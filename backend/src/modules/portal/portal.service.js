'use strict';
const db = require('../../config/db');
const { getDaycareFeatures } = require('../saas/package-features');
const { failure, shiftError, transitionError } = require('./policy');
const zoneDay = "(event_time AT TIME ZONE 'Africa/Addis_Ababa')::date";
const queryRows = async (client, sql, values = []) => (await client.query(sql, values)).rows;
async function transaction(work) {
  const client = await db.connect();
  try { await client.query('BEGIN'); const result = await work(client); await client.query('COMMIT'); return result; }
  catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
async function audit(client, actor, action, table, id, metadata = {}, explicitDaycareId = null) {
  const actorId = typeof actor === 'object' && actor !== null ? actor.id : actor;
  const dcId = explicitDaycareId !== null ? explicitDaycareId : (typeof actor === 'object' && actor !== null ? (actor.daycare_id || null) : null);
  await client.query('INSERT INTO audit_logs(actor_id,action,target_table,target_id,metadata,daycare_id) VALUES($1,$2,$3,$4,$5,$6)', [actorId, action, table, id, JSON.stringify(metadata), dcId]);
}
async function activeActor(client, user, adminOnly = false) {
  const [actor] = await queryRows(client, 'SELECT u.id,u.status,u.daycare_id,r.name AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 FOR SHARE OF u', [user.id]);
  if (actor?.role === 'super_admin' || user.role === 'super_admin' || user.is_impersonating) throw failure('Platform operators cannot access private daycare workspaces.', 403);
  if (!actor || actor.status !== 'active') throw failure('Your account is inactive.', 403);
  if (!actor.daycare_id) throw failure('No daycare assigned to your account.', 403);

  if (adminOnly ? actor.role !== 'admin' : !['admin', 'caregiver'].includes(actor.role)) throw failure('Staff access required.', 403);
  return actor;
}
async function assertScope(client, user, child, action, regular = false) {
  const actor = await activeActor(client, user);
  if (child.daycare_id !== actor.daycare_id) {
    throw failure('Child does not belong to your daycare center.', 403);
  }
  if (actor.role === 'admin') return actor;
  if (action === 'attendance' && child.caregiver_id === actor.id) return actor;
  const rows = await queryRows(client, `SELECT id FROM front_desk_assignments WHERE staff_id=$1 AND daycare_id=$3 AND status='active' AND starts_at<=clock_timestamp() AND ends_at>clock_timestamp() AND (group_id IS NULL OR group_id=$2) AND ${action === 'pickup' ? 'can_pickup' : 'can_attendance'}=TRUE FOR SHARE`, [actor.id, child.group_id, actor.daycare_id]);
  if (!rows.length) throw failure('No active front-desk assignment for this child and action.', 403);
  return actor;
}
// Identification reads must honor the same live shift and tenant boundaries as release.
async function pickupChild(childId, user) {
  return transaction(async client => {
    const [child] = await queryRows(client, 'SELECT * FROM children WHERE id=$1 FOR SHARE', [childId]);
    if (!child) throw failure('Child not found.', 404);
    await assertScope(client, user, child, 'pickup');
    if (child.enrollment_status !== 'active') throw failure('Active child not found.', 404);
    delete child.registration_details;
    return child;
  });
}
async function saveDuty(body, user) {
  if (!body.can_attendance && !body.can_pickup) throw failure('Choose at least one responsibility.');
  const problem = shiftError(body.starts_at, body.ends_at); if (problem) throw failure(problem);
  return transaction(async client => {
    const actor = await activeActor(client, user, true);
    const [staff] = await queryRows(client, "SELECT u.id,u.status,u.daycare_id,r.name AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 FOR UPDATE OF u", [body.staff_id]);
    if (!staff || staff.status !== 'active' || staff.role !== 'caregiver') throw failure('Choose an active caregiver.');
    if (staff.daycare_id !== actor.daycare_id) throw failure('Caregiver must belong to your daycare center.', 403);
    if (body.group_id) {
      const [grp] = await queryRows(client, "SELECT id,daycare_id FROM groups WHERE id=$1", [body.group_id]);
      if (!grp || grp.daycare_id !== actor.daycare_id) throw failure('Group must belong to your daycare center.', 403);
    }
    const overlap = await queryRows(client, "SELECT id FROM front_desk_assignments WHERE staff_id=$1 AND status='active' AND starts_at<$3 AND ends_at>$2", [body.staff_id, body.starts_at, body.ends_at]);
    if (overlap.length) throw failure('This staff member already has an overlapping shift.', 409);
    // Share the caregiver lock with scheduling/leave approval so this legacy
    // assignment path cannot grant care permissions during approved leave.
    const leave = await queryRows(client, "SELECT id FROM staff_leave_requests WHERE daycare_id=$1 AND staff_id=$2 AND status='approved' AND starts_at<$4 AND ends_at>$3", [actor.daycare_id, body.staff_id, body.starts_at, body.ends_at]);
    if (leave.length) throw failure('This staff member has approved leave during this shift.', 409);
    const dutyDaycareId = actor.daycare_id;
    const [duty] = await queryRows(client, 'INSERT INTO front_desk_assignments(staff_id,group_id,starts_at,ends_at,can_attendance,can_pickup,assigned_by,daycare_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *', [body.staff_id, body.group_id || null, body.starts_at, body.ends_at, body.can_attendance, body.can_pickup, user.id, dutyDaycareId]);
    await audit(client, actor, 'FRONT_DESK_ASSIGNED', 'front_desk_assignments', duty.id, { staff_id: body.staff_id }, dutyDaycareId); return duty;
  });
}
async function revokeDuty(id, user) {
  return transaction(async client => {
    const actor = await activeActor(client, user, true);
    const [dutyCheck] = await queryRows(client, "SELECT id,daycare_id FROM front_desk_assignments WHERE id=$1", [id]);
    if (!dutyCheck) throw failure('Assignment is missing or already revoked.', 409);
    if (dutyCheck.daycare_id !== actor.daycare_id) throw failure('Forbidden.', 403);
    const [row] = await queryRows(client, "UPDATE front_desk_assignments SET status='revoked',revoked_at=NOW() WHERE id=$1 AND status='active' RETURNING *", [id]);
    if (!row) throw failure('Assignment is missing or already revoked.', 409);
    await audit(client, actor, 'FRONT_DESK_REVOKED', 'front_desk_assignments', row.id, {}, dutyCheck.daycare_id); return row;
  });
}
async function recordAttendance(body, user, regular = false) {
  return transaction(async client => {
    const [child] = await queryRows(client, 'SELECT * FROM children WHERE id=$1 FOR UPDATE', [body.child_id]);
    if (!child || child.enrollment_status !== 'active') throw failure('Active child not found.', 404);
    const actor = await assertScope(client, user, child, 'attendance', regular);
    if (body.event_type === 'checkout') throw failure('Use the verified front-desk pickup flow to check out a child.', 409);
    const [previous] = await queryRows(client, `SELECT event_type FROM attendance WHERE child_id=$1 AND ${zoneDay}=(clock_timestamp() AT TIME ZONE 'Africa/Addis_Ababa')::date ORDER BY event_time DESC,id DESC LIMIT 1`, [child.id]);
    const error = transitionError(previous?.event_type, body.event_type); if (error) throw failure(error, 409);
    const [record] = await queryRows(client, 'INSERT INTO attendance(child_id,recorded_by,event_type,notes,daycare_id) VALUES($1,$2,$3,$4,$5) RETURNING *', [child.id, user.id, body.event_type, body.notes || null, child.daycare_id]);
    await audit(client, actor, 'ATTENDANCE_RECORDED', 'attendance', record.id, { child_id: child.id, event_type: record.event_type }, child.daycare_id); return record;
  });
}
async function checkout(body, user) {
  // Scanner lookup must be accompanied by staff confirmation against the registered photo.
  const outcome = await transaction(async client => {
    const [child] = await queryRows(client, 'SELECT * FROM children WHERE id=$1 FOR UPDATE', [body.child_id]);
    if (!child || child.enrollment_status !== 'active') throw failure('Active child not found.', 404);
    const actor = await assertScope(client, user, child, 'pickup');
    const [guardian] = body.pickup_guardian_id
      ? await queryRows(client, "SELECT id,daycare_id,name,NULL::int AS user_id,NULL::int AS link_id FROM pickup_guardians WHERE child_id=$1 AND id=$2 AND daycare_id=$3 AND status='approved' FOR SHARE", [child.id, body.pickup_guardian_id, child.daycare_id])
      : await queryRows(client, "SELECT gl.id AS link_id,gl.user_id,u.daycare_id,u.name,to_jsonb(u)->>'photo_url' AS photo_url FROM guardian_links gl JOIN users u ON u.id=gl.user_id WHERE gl.child_id=$1 AND gl.user_id=$2 AND gl.pickup_authorized=TRUE AND u.status='active' FOR SHARE OF gl,u", [child.id, body.guardian_user_id]);
    if (!guardian) throw failure('This adult is not currently authorized for pickup.', 403);
    if (guardian.daycare_id !== child.daycare_id) throw failure('Guardian does not belong to child daycare.', 403);
    const [previous] = await queryRows(client, `SELECT event_type FROM attendance WHERE child_id=$1 AND ${zoneDay}=(clock_timestamp() AT TIME ZONE 'Africa/Addis_Ababa')::date ORDER BY event_time DESC,id DESC LIMIT 1`, [child.id]);
    const error = transitionError(previous?.event_type, 'checkout'); if (error) throw failure(error, 409);

    let attendance;
    let verification;
    if (body.method === 'biometric') {
      if (body.identity_confirmed !== true || body.photo_confirmed !== true) throw failure('Confirm that the collecting adult matches the registered guardian photo.');
      if (!guardian.user_id || !guardian.photo_url) throw failure('A registered guardian photo is required. Use the manual ID check.');
      if (body.photo_revision !== require('./pickup-photo').photoRevision(guardian.photo_url)) throw failure('The guardian photo changed. Scan again and review the current photo.', 409);
      if (!Number.isInteger(body.slot_id) || body.slot_id < 1 || body.slot_id > 300) throw failure('A valid scanner slot is required.');
      await client.query('SELECT pg_advisory_xact_lock($1,$2)', [child.daycare_id, 17123]);
      const references = await queryRows(client, 'SELECT br.user_id,br.reference_data FROM biometric_references br JOIN users u ON u.id=br.user_id WHERE u.daycare_id=$1 AND br.active=TRUE FOR SHARE OF br', [child.daycare_id]);
      const owners = new Set(references.filter(ref => require('../biometric/biometric.service').storedSlot(ref.reference_data) === body.slot_id).map(ref => ref.user_id));
      if (owners.size !== 1 || !owners.has(guardian.user_id)) throw failure('The scanner slot is not uniquely linked to this authorized guardian.', 403);
      const note = 'Scanner lookup followed by staff confirmation against the registered guardian photo.';
      [attendance] = await queryRows(client, "INSERT INTO attendance(child_id,recorded_by,event_type,daycare_id) VALUES($1,$2,'checkout',$3) RETURNING *", [child.id, user.id, child.daycare_id]);
      [verification] = await queryRows(client, "INSERT INTO guardian_verification_events(child_id,guardian_user_id,verified_by,result,method,attendance_id,manual_reason,daycare_id) VALUES($1,$2,$3,'success','biometric',$4,$5,$6) RETURNING id,verified_at,result,method", [child.id, guardian.user_id, user.id, attendance.id, note, child.daycare_id]);
      await audit(client, actor, 'PICKUP_COMPLETED', 'attendance', attendance.id, { child_id: child.id, guardian_user_id: guardian.user_id, guardian_name: guardian.name, verification_id: verification.id, method: 'biometric', identity_check: 'staff_photo_confirmation', photo_revision: body.photo_revision, slot_id: body.slot_id, evidence_source: 'browser_reported_scanner' }, child.daycare_id);
    } else if (body.method === 'manual') {
      if (body.identity_confirmed !== true || body.id_confirmed !== true || typeof body.reason !== 'string' || body.reason.trim().length < 12) throw failure('Check the adult ID, confirm identity and record a verification note.');
      // Verify and release within one locked transaction; no reusable client-supplied success token.
      [attendance] = await queryRows(client, "INSERT INTO attendance(child_id,recorded_by,event_type,daycare_id) VALUES($1,$2,'checkout',$3) RETURNING *", [child.id, user.id, child.daycare_id]);
      [verification] = await queryRows(client, "INSERT INTO guardian_verification_events(child_id,guardian_user_id,pickup_guardian_id,verified_by,result,method,attendance_id,manual_reason,daycare_id) VALUES($1,$2,$3,$4,'manual_fallback','manual',$5,$6,$7) RETURNING id,verified_at,result,method", [child.id, body.guardian_user_id || null, body.pickup_guardian_id || null, user.id, attendance.id, body.reason.trim(), child.daycare_id]);
      await audit(client, actor, 'PICKUP_COMPLETED', 'attendance', attendance.id, { child_id: child.id, guardian_user_id: body.guardian_user_id || null, pickup_guardian_id: body.pickup_guardian_id || null, guardian_name: guardian.name, verification_id: verification.id, method: 'manual', identity_check: 'staff_id_check', id_confirmed: true }, child.daycare_id);
    } else {
      throw failure('Invalid pickup verification method specified.', 400);
    }
    const parents = await queryRows(
      client,
      `SELECT DISTINCT gl.user_id
   FROM guardian_links gl
   JOIN users u ON u.id = gl.user_id AND u.daycare_id = gl.daycare_id
   JOIN roles r ON r.id = u.role_id
   WHERE gl.child_id = $1 AND gl.daycare_id = $2 AND r.name = 'parent' AND u.status = 'active'`,
      [child.id, child.daycare_id],
    );
    return { attendance, verification, daycareId: child.daycare_id, childId: child.id, parentIds: parents.map(p => Number(p.user_id)) };
  });
  if (outcome.parentIds.length) {
    require('../realtime/hub').publishPickup(outcome.daycareId, outcome.parentIds, {
      type: 'pickup.recorded',
      eventId: Number(outcome.attendance.id),
      childId: Number(outcome.childId),
    });
  }
  return { attendance: outcome.attendance, verification: outcome.verification };
}
async function snapshot(date, days, user, staffOnly = false) {
  return transaction(async client => {
    const actor = await activeActor(client, user, !staffOnly);
    const daycareId = actor.daycare_id;
    if (staffOnly) { date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); days = 1; }
    const isAdmin = actor.role === 'admin';
    const duties = await queryRows(client, `SELECT * FROM front_desk_assignments WHERE ($1::integer IS NULL OR staff_id=$1) AND ($2::integer IS NULL OR daycare_id=$2) ORDER BY starts_at DESC`, [(staffOnly && !isAdmin) ? actor.id : null, daycareId]);
    const children = await queryRows(client, (staffOnly && !isAdmin) ? `SELECT c.* FROM children c WHERE c.enrollment_status='active' AND ($2::integer IS NULL OR c.daycare_id=$2) AND (c.caregiver_id=$1 OR EXISTS (SELECT 1 FROM front_desk_assignments d WHERE d.staff_id=$1 AND d.daycare_id=c.daycare_id AND d.status='active' AND d.starts_at<=clock_timestamp() AND d.ends_at>clock_timestamp() AND (d.can_attendance OR d.can_pickup) AND (d.group_id IS NULL OR d.group_id=c.group_id))) ORDER BY c.full_name` : `SELECT * FROM children WHERE ($1::integer IS NULL OR daycare_id=$1) ORDER BY full_name`, (staffOnly && !isAdmin) ? [actor.id, daycareId] : [daycareId]);
    if (!isAdmin) children.forEach(child => { delete child.registration_details; });
    const ids = children.map(c => c.id);
    const userCols = await queryRows(client, "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'users' AND column_name IN ('phone', 'title', 'qualifications', 'emergency_contact', 'shift')");
    const hasExtraCols = userCols.length > 0;
    const extraColsSql = (hasExtraCols ? ', u.phone, u.title, u.qualifications, u.emergency_contact, u.shift' : '') + ", to_jsonb(u)->>'photo_url' AS photo_url";
    const parentPhoneSql = userCols.some(c => c.column_name === 'phone') ? ', u.phone AS parent_phone' : '';
    if (ids.length > 0) {
      const contacts = await queryRows(client, 'SELECT * FROM emergency_contacts WHERE child_id=ANY($1::int[]) ORDER BY id', [ids]);
      const instructions = await queryRows(client, 'SELECT * FROM care_instructions WHERE child_id=ANY($1::int[]) ORDER BY id', [ids]);
      const links = await queryRows(client, `SELECT gl.child_id, gl.relationship, gl.pickup_authorized, u.id AS parent_id, u.name AS parent_name, u.email AS parent_email${parentPhoneSql} FROM guardian_links gl JOIN users u ON u.id=gl.user_id WHERE gl.child_id=ANY($1::int[]) ORDER BY gl.pickup_authorized DESC,gl.id`, [ids]);
      children.forEach(child => {
        child.emergency_contacts = contacts.filter(r => r.child_id === child.id);
        child.care_instructions = instructions.filter(r => r.child_id === child.id);
        child.guardians = links.filter(r => r.child_id === child.id);
        const primary = child.guardians[0];
        child.parent_name = primary?.parent_name || null;
        child.parent_email = primary?.parent_email || null;
        child.parent_relationship = primary?.relationship || null;
        child.parent_phone = primary?.parent_phone || null;
      });
    }
    const base = { children, duties, groups: await queryRows(client, 'SELECT g.*, u.name AS lead_caregiver_name FROM groups g LEFT JOIN users u ON u.id = g.lead_caregiver_id WHERE ($1::integer IS NULL OR g.daycare_id=$1) ORDER BY g.name', [daycareId]) };
    const attendance = await queryRows(client, `SELECT * FROM attendance WHERE child_id=ANY($1::int[]) AND ${zoneDay} BETWEEN $2::date-($3::int-1) AND $2::date ORDER BY event_time DESC`, [ids, date, days]);
    const guardians = await queryRows(client, 'SELECT gl.*,EXISTS(SELECT 1 FROM biometric_references br WHERE br.daycare_id=gl.daycare_id AND br.user_id=gl.user_id AND br.active) AS enrolled FROM guardian_links gl WHERE child_id=ANY($1::int[])', [ids]);
    const users = await queryRows(client, (staffOnly && !isAdmin) ? `SELECT u.id,u.name,u.email,u.status,r.name AS role${extraColsSql} FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 OR u.id=ANY($2::int[])` : `SELECT u.id,u.name,u.email,u.status,r.name AS role,u.created_at${extraColsSql} FROM users u JOIN roles r ON r.id=u.role_id WHERE ($1::integer IS NULL OR u.daycare_id=$1) ORDER BY u.name`, (staffOnly && !isAdmin) ? [actor.id, guardians.map(g => g.user_id)] : [daycareId]);
    const guardianRequests = await queryRows(client, "SELECT id,child_id,daycare_id,requested_by,name,relationship,phone,email,status,reviewed_by,reviewed_at,review_note,created_at,version FROM pickup_guardians WHERE child_id=ANY($1::int[]) ORDER BY created_at DESC", [ids]);
    const verifications = await queryRows(client, "SELECT v.id,v.child_id,v.guardian_user_id,v.pickup_guardian_id,COALESCE(p.name,u.name) AS guardian_name,v.verified_by,v.result,v.method,v.verified_at,v.attendance_id FROM guardian_verification_events v LEFT JOIN pickup_guardians p ON p.id=v.pickup_guardian_id LEFT JOIN users u ON u.id=v.guardian_user_id WHERE v.child_id=ANY($1::int[]) AND (v.verified_at AT TIME ZONE 'Africa/Addis_Ababa')::date BETWEEN $2::date-($3::int-1) AND $2::date", [ids, date, days]);
    const [daycare] = daycareId ? await queryRows(client, "SELECT id, name, to_jsonb(daycares)->>'business_name' AS business_name, to_jsonb(daycares)->>'tin_number' AS tin_number, (to_jsonb(daycares)->>'planned_capacity')::int AS planned_capacity, to_jsonb(daycares)->>'operating_hours' AS operating_hours, slug, contact_email, contact_phone, address, license_number, to_jsonb(daycares)->>'logo_url' AS logo_url, status, subscription_plan, subscription_status, subscription_started_at, subscription_ends_at, trial_ends_at, max_children, version, created_at FROM daycares WHERE id=$1", [daycareId]) : [null];
    const featureAccess = await getDaycareFeatures(client, daycareId);
    if (daycare) { daycare.features = featureAccess.features; daycare.package_code = featureAccess.package_code; daycare.package_name = featureAccess.package_name; daycare.subscription_active = featureAccess.active; }
    if (daycare && isAdmin) {
      const [history] = await queryRows(client, 'SELECT EXISTS(SELECT 1 FROM orders WHERE daycare_id=$1) AS has_shop_orders', [daycareId]);
      daycare.has_shop_orders = history.has_shop_orders;
    }
    async function attachReportDetails(rList) {
      if (!rList || !rList.length) return rList;
      const rIds = rList.map(r => r.id);
      const mRows = await queryRows(client, 'SELECT * FROM report_meals WHERE report_id = ANY($1::int[]) ORDER BY id', [rIds]);
      const aRows = await queryRows(client, 'SELECT * FROM report_activities WHERE report_id = ANY($1::int[]) ORDER BY id', [rIds]);
      rList.forEach(r => {
        r.meals = mRows.filter(m => m.report_id === r.id);
        r.activities = aRows.filter(a => a.report_id === r.id);
      });
      return rList;
    }
    const [unreadRow] = await queryRows(
      client,
      'SELECT COUNT(*)::int AS count FROM messages WHERE ($1::integer IS NULL OR daycare_id=$1) AND recipient_id=$2 AND read_at IS NULL',
      [daycareId, actor.id]
    );
    const unread_messages_count = Number(unreadRow?.count || 0);
    if (staffOnly && !isAdmin) {
      const assigned = children.filter(c => c.caregiver_id === actor.id).map(c => c.id);
      return {
        ...base, daycare, attendance, guardians, guardianRequests: guardianRequests.filter(g => g.status === 'approved'), users, verifications,
        reports: await attachReportDetails(await queryRows(client, 'SELECT * FROM daily_reports WHERE child_id=ANY($1::int[]) ORDER BY report_date DESC LIMIT 100', [assigned])),
        health: await queryRows(client, 'SELECT * FROM health_records WHERE child_id=ANY($1::int[]) ORDER BY recorded_at DESC LIMIT 100', [assigned]),
        events: await queryRows(client, 'SELECT * FROM events WHERE daycare_id=$1 AND NOT cancelled AND event_date>=CURRENT_DATE ORDER BY event_date', [daycareId]),
        announcements: [], products: [], orders: [], audit: [],
        unread_messages_count,
        shop_attention_count: 0,
        bank_receipts_review_count: 0,
        messages: await queryRows(client, 'SELECT * FROM messages WHERE daycare_id=$1 AND (sender_id=$2 OR recipient_id=$2) ORDER BY (recipient_id=$2 AND read_at IS NULL) DESC, created_at DESC LIMIT 100', [daycareId, actor.id])
      };
    }
    const [shopAttentionRow] = await queryRows(
      client,
      `SELECT COUNT(*)::int AS count FROM orders
       WHERE daycare_id=$1
         AND order_status IN ('placed','confirmed','ready_for_pickup')
         AND ($2::boolean = TRUE OR payment_status = 'paid')`,
      [daycareId, Boolean(featureAccess.features.shop)]
    );
    const hasReceiptRequests = Boolean(
      (await queryRows(client, "SELECT to_regclass('public.daycare_payment_requests') IS NOT NULL AS exists"))[0]?.exists,
    );
    const [receiptReviewRow] = hasReceiptRequests
      ? await queryRows(
          client,
          "SELECT COUNT(*)::int AS count FROM daycare_payment_requests WHERE daycare_id=$1 AND status IN ('review_pending','verified_unapplied')",
          [daycareId]
        )
      : [{ count: 0 }];
    const orderReceiptColumn = hasReceiptRequests
      ? "(SELECT r.status FROM daycare_payment_requests r WHERE r.order_id=o.id AND r.daycare_id=o.daycare_id ORDER BY r.created_at DESC, r.id DESC LIMIT 1) AS receipt_request_status,"
      : "NULL::text AS receipt_request_status,";
    const hasChildPayments = Boolean((await queryRows(client, "SELECT to_regclass('public.child_payments') IS NOT NULL AS exists"))[0]?.exists);
    const hasChildInvoices = Boolean((await queryRows(client, "SELECT to_regclass('public.child_invoices') IS NOT NULL AS exists"))[0]?.exists);
    const hasShopRefunds = Boolean((await queryRows(client, "SELECT to_regclass('public.shop_order_refunds') IS NOT NULL AS exists"))[0]?.exists);

    let care_collected_etb = 0;
    let care_month_etb = 0;
    let care_outstanding_etb = 0;
    if (hasChildPayments && daycareId) {
      const [cpRow] = await queryRows(
        client,
        `SELECT COALESCE(SUM(amount_paid), 0)::float8 AS total,
                COALESCE(SUM(amount_paid) FILTER (WHERE date_trunc('month', verified_at AT TIME ZONE 'Africa/Addis_Ababa') = date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Addis_Ababa')), 0)::float8 AS month_total
         FROM child_payments WHERE daycare_id=$1`,
        [daycareId]
      );
      care_collected_etb = Number(cpRow?.total || 0);
      care_month_etb = Number(cpRow?.month_total || 0);
    }
    if (hasChildInvoices && daycareId) {
      const [invRow] = await queryRows(
        client,
        `SELECT COALESCE(SUM(GREATEST(amount - amount_paid, 0)), 0)::float8 AS outstanding
         FROM child_invoices WHERE daycare_id=$1 AND status <> 'cancelled'`,
        [daycareId]
      );
      care_outstanding_etb = Number(invRow?.outstanding || 0);
    }
    let shop_collected_etb = 0;
    let shop_month_etb = 0;
    if (daycareId) {
      const [shopRow] = await queryRows(
        client,
        `SELECT COALESCE(SUM(o.total) FILTER (WHERE o.payment_status='paid' AND o.order_status <> 'cancelled' AND COALESCE(p.method, '') <> 'demo'), 0)::float8 AS total,
                COALESCE(SUM(o.total) FILTER (WHERE o.payment_status='paid' AND o.order_status <> 'cancelled' AND COALESCE(p.method, '') <> 'demo' AND date_trunc('month', o.created_at AT TIME ZONE 'Africa/Addis_Ababa') = date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Addis_Ababa')), 0)::float8 AS month_total
         FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.daycare_id=$1`,
        [daycareId]
      );
      let refundTotal = 0;
      let refundMonth = 0;
      if (hasShopRefunds) {
        const [refRow] = await queryRows(
          client,
          `SELECT COALESCE(SUM(amount), 0)::float8 AS total,
                  COALESCE(SUM(amount) FILTER (WHERE date_trunc('month', refunded_at AT TIME ZONE 'Africa/Addis_Ababa') = date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Addis_Ababa')), 0)::float8 AS month_total
           FROM shop_order_refunds WHERE daycare_id=$1`,
          [daycareId]
        );
        refundTotal = Number(refRow?.total || 0);
        refundMonth = Number(refRow?.month_total || 0);
      }
      shop_collected_etb = Math.max(0, Number(shopRow?.total || 0) - refundTotal);
      shop_month_etb = Math.max(0, Number(shopRow?.month_total || 0) - refundMonth);
    }
    const revenue_summary = {
      care_collected_etb,
      care_month_etb,
      care_outstanding_etb,
      shop_collected_etb,
      shop_month_etb,
      total_collected_etb: care_collected_etb + shop_collected_etb,
      this_month_etb: care_month_etb + shop_month_etb,
    };

    return {
      ...base, daycare, attendance, guardians, guardianRequests, users, verifications,
      reports: await attachReportDetails(await queryRows(client, 'SELECT * FROM daily_reports WHERE ($3::integer IS NULL OR daycare_id=$3) AND report_date BETWEEN $1::date-($2::int-1) AND $1::date', [date, days, daycareId])),
      health: await queryRows(client, "SELECT * FROM health_records WHERE ($3::integer IS NULL OR daycare_id=$3) AND (recorded_at AT TIME ZONE 'Africa/Addis_Ababa')::date BETWEEN $1::date-($2::int-1) AND $1::date", [date, days, daycareId]),
      events: await queryRows(client, 'SELECT * FROM events WHERE ($2::integer IS NULL OR daycare_id=$2) AND event_date >= $1::date-30 ORDER BY event_date', [date, daycareId]),
      announcements: await queryRows(client, 'SELECT * FROM announcements WHERE ($1::integer IS NULL OR daycare_id=$1) ORDER BY created_at DESC LIMIT 100', [daycareId]),
      products: featureAccess.features.shop ? await queryRows(client, 'SELECT * FROM products WHERE ($1::integer IS NULL OR daycare_id=$1) ORDER BY name', [daycareId]) : [],
      orders: await queryRows(client, `SELECT o.*,p.method AS payment_method,p.gateway_ref AS payment_reference,p.verification_source,p.daycare_payment_request_id,${orderReceiptColumn}COALESCE((SELECT json_agg(json_build_object('id',oi.id,'product_id',oi.product_id,'product_name',pr.name,'product_image_url',pr.image_url,'quantity',oi.quantity,'unit_price',oi.unit_price) ORDER BY oi.id) FROM order_items oi JOIN products pr ON pr.id=oi.product_id WHERE oi.order_id=o.id),'[]'::json) AS items,(SELECT json_build_object('id',r.id,'amount',r.amount,'refund_reference',r.refund_reference,'original_payment_reference',r.original_payment_reference,'refunded_at',r.refunded_at,'stock_disposition',r.stock_disposition,'reason',r.reason) FROM shop_order_refunds r WHERE r.order_id=o.id AND r.daycare_id=o.daycare_id) AS refund FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.daycare_id=$3 AND ((o.created_at AT TIME ZONE 'Africa/Addis_Ababa')::date BETWEEN $1::date-($2::int-1) AND $1::date OR ($4::boolean = TRUE AND o.order_status IN ('placed','confirmed','ready_for_pickup'))) ORDER BY (o.order_status IN ('confirmed','ready_for_pickup','placed')) DESC, o.created_at DESC`, [date, days, daycareId, Boolean(featureAccess.features.shop)]),
      audit: await queryRows(client, 'SELECT a.*,u.name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE a.daycare_id=$1 ORDER BY a.created_at DESC LIMIT 200', [daycareId]),
      unread_messages_count,
      shop_attention_count: Number(shopAttentionRow?.count || 0),
      bank_receipts_review_count: Number(receiptReviewRow?.count || 0),
      revenue_summary,
      messages: await queryRows(client, 'SELECT m.id,m.subject,m.body,m.sender_id,m.recipient_id,m.read_at,m.created_at FROM messages m WHERE ($2::integer IS NULL OR m.daycare_id=$2) AND (sender_id=$1 OR recipient_id=$1) ORDER BY (recipient_id=$1 AND read_at IS NULL) DESC, created_at DESC LIMIT 100', [actor.id, daycareId])
    };
  }).then(async data => staffOnly ? { ...data, announcements: (await require('../communication/communication.service').listAnnouncements({}, user)).data } : data);
}

async function updateSettings(body, user) {
  const portraitSchema = require('../users/portrait.schema');
  return transaction(async client => {
    const actor = await activeActor(client, user, true);
    const dcId = actor.daycare_id;
    if (!dcId) throw failure('No daycare associated with your account.', 400);

    if (!Number.isSafeInteger(body.version) || body.version < 1) throw failure("Reload center settings before saving.", 422);
    const { name, contact_email, contact_phone, address, license_number, logo_url } = body;
    let nextLogo;
    const hasLogoUpdate = Object.prototype.hasOwnProperty.call(body, 'logo_url');
    if (hasLogoUpdate) {
      const checked = portraitSchema.validate(logo_url);
      if (checked.error) throw failure('Center logo must be a valid JPEG, PNG, or WebP image (max 2 MB) or URL.', 422);
      nextLogo = checked.value ? checked.value.trim() : null;
    }
    const [updated] = await queryRows(
      client,
      `UPDATE daycares
       SET name = COALESCE($1, name),
           contact_email = COALESCE($2, contact_email),
           contact_phone = COALESCE($3, contact_phone),
           address = COALESCE($4, address),
           license_number = COALESCE($5, license_number),
           logo_url = CASE WHEN $8::boolean THEN $9 ELSE logo_url END,
           updated_at = NOW()
       WHERE id = $6 AND version = $7
       RETURNING *`,
      [name ?? null, contact_email ?? null, contact_phone ?? null, address ?? null, license_number ?? null, dcId, body.version, hasLogoUpdate, nextLogo ?? null]
    );

    if (!updated) throw failure('Center settings changed. Reload before saving.', 409);
    const auditMeta = { ...body };
    if (hasLogoUpdate) auditMeta.logo_url = nextLogo ? '[updated]' : null;
    await audit(client, actor, 'DAYCARE_SETTINGS_UPDATED', 'daycares', dcId, auditMeta, dcId);
    return updated;
  });
}

async function renewPlan(body, user) {
  throw failure('Subscription changes require platform approval. Contact platform support.', 403);
}

module.exports = { saveDuty, revokeDuty, recordAttendance, checkout, snapshot, updateSettings, renewPlan, pickupChild };
