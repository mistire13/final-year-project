'use strict';
/**
 * src/modules/biometric/biometric.service.js
 * Business logic for Biometric Enrollment & Guardian Verification.
 * SRS Refs: FR-BIO-01–10, FR-AUD-03
 */
const bcrypt = require('bcryptjs');
const db = require('../../config/db');
const { auditedWrite } = require('../../utils/auditedWrite');

// Existing installations may contain either a JSON number or an object.
// Parse them consistently across slot allocation, enrollment, and lookup.
const storedSlot = value => {
  try {
    const parsed = JSON.parse(value);
    const slot = typeof parsed === 'number' ? parsed : parsed?.slot_id;
    return Number.isInteger(slot) && slot >= 1 && slot <= 300 ? slot : null;
  } catch { return null; }
};

/**
 * Enroll biometric reference for an authorized adult guardian link (Admin only).
 */
const enroll = async (body, user) => {
  const linkId = parseInt(body.guardian_link_id, 10);
  const daycareId = user?.daycare_id || null;
  if (!daycareId || user?.role !== 'admin') {
    throw Object.assign(new Error('Daycare administrator required'), { statusCode: 403 });
  }
  if (!Number.isSafeInteger(body.guardian_link_id) || body.guardian_link_id < 1 ||
      !Number.isInteger(body.slot_id) || body.slot_id < 1 || body.slot_id > 300 ||
      Object.hasOwn(body, 'reference_data') ||
      (body.device_id != null && (typeof body.device_id !== 'string' || !body.device_id.trim() || body.device_id.trim().length > 64))) {
    throw Object.assign(new Error('A valid guardian and sensor slot are required; biometric templates cannot be submitted.'), {statusCode:422});
  }

  const refData = JSON.stringify({
    device_type: 'R307S',
    device_id: body.device_id?.trim() || 'R307S',
    slot_id: body.slot_id,
    enrolled_at: new Date().toISOString()
  });

  if (body.recover_existing && body.identity_confirmed !== true) {
    throw Object.assign(new Error('Confirm the guardian identity before linking an existing fingerprint.'), {statusCode:422});
  }
  return auditedWrite(user, body.recover_existing ? 'BIOMETRIC_LINK_RECOVERED' : 'BIOMETRIC_ENROLLED', 'biometric_references', async client => {
    const {rows:[actor]} = await client.query(`SELECT u.daycare_id, u.status, r.name AS role
      FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 FOR SHARE OF u`, [user.id]);
    if (!actor || actor.status !== 'active' || actor.role !== 'admin' || actor.daycare_id !== daycareId) {
      throw Object.assign(new Error('An active daycare administrator is required'), {statusCode:403});
    }
    // 1. Verify guardian link exists with child tenant and guardian user status
    const { rows: linkRows } = await client.query(
      `SELECT gl.id, gl.user_id, gl.child_id, gl.pickup_authorized, c.daycare_id, u.status AS user_status
       FROM guardian_links gl
       JOIN children c ON c.id = gl.child_id
       JOIN users u ON u.id = gl.user_id
       WHERE gl.id = $1 FOR SHARE OF gl,u`,
      [linkId]
    );

    if (linkRows.length === 0) {
      const err = new Error('Guardian link not found');
      err.statusCode = 404;
      throw err;
    }

    const link = linkRows[0];

    if (link.daycare_id !== daycareId) {
      const err = new Error('Guardian link not found');
      err.statusCode = 404;
      throw err;
    }

    if (!link.pickup_authorized) {
      const err = new Error('Guardian is not authorized for child pickup');
      err.statusCode = 400;
      throw err;
    }

    if (link.user_status !== 'active') {
      const err = new Error('Guardian user account is not active');
      err.statusCode = 400;
      throw err;
    }

    // Checkout takes guardian locks before this same daycare lock. Keep that
    // order and serialize decisions about slot ownership across administrators.
    await client.query('SELECT pg_advisory_xact_lock($1, $2)', [daycareId, 17123]);
    const { rows: existing } = await client.query(
      'SELECT * FROM biometric_references WHERE daycare_id=$1 AND active=TRUE',
      [daycareId]
    );
    if (existing.some(ref => ref.user_id !== link.user_id && storedSlot(ref.reference_data) === body.slot_id)) {
      throw Object.assign(new Error('This fingerprint slot is already assigned to another guardian.'), {statusCode:409});
    }
    const guardianRefs = existing.filter(ref => ref.user_id === link.user_id);
    const current = guardianRefs.find(ref => ref.guardian_link_id === linkId);
    if (current && storedSlot(current.reference_data) === body.slot_id) return current;
    if (current || (guardianRefs.length && !guardianRefs.some(ref => storedSlot(ref.reference_data) === body.slot_id))) {
      throw Object.assign(new Error('This guardian already has an active fingerprint. Review that enrollment before using a different slot.'), {statusCode:409});
    }

    // 2. Upsert biometric reference
    const { rows } = await client.query(
      `INSERT INTO biometric_references (guardian_link_id, user_id, reference_data, enrolled_by, active)
       VALUES ($1, $2, $3, $4, TRUE)
       ON CONFLICT (guardian_link_id)
       DO UPDATE SET reference_data = EXCLUDED.reference_data, enrolled_by = EXCLUDED.enrolled_by, active = TRUE, enrolled_at = NOW()
       RETURNING *`,
      [linkId, link.user_id, refData, user.id]
    );

    return rows[0];
  }, { guardian_link_id: linkId, ...(body.recover_existing ? {slot_id: body.slot_id, identity_confirmed: true, evidence_source: 'browser_reported_scanner'} : {}) }, daycareId);
};

/**
 * Get available slots on the R307S optical sensor for this daycare.
 */
const getAvailableSlots = async (user, guardianLinkId) => {
  const daycareId = user?.daycare_id || null;
  if (!daycareId || user.role !== 'admin') {
    throw Object.assign(new Error('Daycare administrator required'), { statusCode: 403 });
  }

  let guardian;
  if (guardianLinkId !== undefined) {
    if (!['number', 'string'].includes(typeof guardianLinkId) ||
        !/^[1-9]\d*$/.test(String(guardianLinkId)) || Number(guardianLinkId) > 2147483647) {
      throw Object.assign(new Error('A valid guardian link is required.'), {statusCode:422});
    }
    const {rows} = await db.query(
      `SELECT gl.user_id, gl.pickup_authorized, u.status
       FROM guardian_links gl JOIN users u ON u.id=gl.user_id AND u.daycare_id=gl.daycare_id
       WHERE gl.id=$1 AND gl.daycare_id=$2`, [Number(guardianLinkId), daycareId]
    );
    [guardian] = rows;
    if (!guardian) throw Object.assign(new Error('Guardian link not found.'), {statusCode:404});
    if (!guardian.pickup_authorized || guardian.status !== 'active') {
      throw Object.assign(new Error('An active guardian approved for pickup is required.'), {statusCode:400});
    }
  }

  const { rows } = await db.query(
    `SELECT br.guardian_link_id, br.user_id, br.reference_data, br.enrolled_at,
            u.name AS guardian_name, gl.child_id, c.full_name AS child_name
     FROM biometric_references br
     JOIN users u ON u.id = br.user_id
     LEFT JOIN guardian_links gl ON gl.id = br.guardian_link_id
     LEFT JOIN children c ON c.id = gl.child_id
     WHERE u.daycare_id = $1 AND br.active = TRUE`,
    [daycareId]
  );

  const occupied = new Set();
  const enrollments = [];
  for (const row of rows) {
    if (!row.reference_data) continue;
    const slot = storedSlot(row.reference_data);
    if (slot !== null) {
      occupied.add(slot);
      enrollments.push({
        guardian_link_id: row.guardian_link_id,
        user_id: row.user_id,
        guardian_name: row.guardian_name || 'Guardian',
        child_id: row.child_id ?? null,
        child_name: row.child_name || null,
        slot_id: slot,
        enrolled_at: row.enrolled_at || null,
      });
    }
  }
  enrollments.sort((a, b) => a.slot_id - b.slot_id);

  const occupied_slots = Array.from(occupied).sort((a, b) => a - b);
  let next_slot = 1;
  while (occupied.has(next_slot) && next_slot <= 300) {
    next_slot++;
  }

  const guardianSlots = new Set(guardian ? rows.filter(ref => ref.user_id === guardian.user_id).map(ref => storedSlot(ref.reference_data)) : []);
  return {
    occupied_slots,
    enrollments,
    next_slot: next_slot <= 300 ? next_slot : null,
    capacity: 300,
    ...(guardian ? {guardian_enrolled: guardianSlots.size > 0, linked_slot: guardianSlots.size === 1 ? [...guardianSlots][0] : null} : {}),
  };
};

/**
 * Identify an adult guardian by their R307S sensor slot ID and check authorization for a specific child.
 * SRS Refs: FR-BIO-03, FR-BIO-05, FR-BIO-07
 */
const identifyGuardianBySlot = async (childIdParam, slotIdParam, user) => {
  const daycareId = user?.daycare_id || null;
  if (!daycareId) {
    throw Object.assign(new Error('Authenticated daycare user required'), { statusCode: 403 });
  }
  const childId = parseInt(childIdParam, 10);
  const slotId = parseInt(slotIdParam, 10);
  if (!childId || isNaN(slotId)) {
    throw Object.assign(new Error('child_id and slot_id are required'), { statusCode: 400 });
  }

  // Check the current account, daycare and pickup shift before reading guardian data.
  const child = await require('../portal/portal.service').pickupChild(childId, user);
  if (child.daycare_id !== daycareId) {
    throw Object.assign(new Error('Child not found in this daycare'), { statusCode: 403 });
  }

  // A serial slot supplied by the browser is only a lookup hint. It is not a
  // verified scan and must never authorize pickup on its own.
  const { rows } = await db.query(`SELECT br.user_id, br.reference_data
    FROM biometric_references br JOIN users u ON u.id=br.user_id
    WHERE u.daycare_id=$1 AND br.active=TRUE`, [daycareId]);
  const users = new Set();
  for (const row of rows) {
    if (storedSlot(row.reference_data) === slotId) users.add(row.user_id);
  }
  if (users.size === 0) return { candidate: null, reason_code: 'unlinked_slot', slot_id: slotId, reason: `No active guardian record in this daycare is linked to scanner slot #${slotId}.` };
  if (users.size > 1) return { candidate: null, reason_code: 'ambiguous_slot', slot_id: slotId, reason: `Scanner slot #${slotId} is linked to more than one guardian in this daycare. Ask an administrator to review the records.` };
  const [userId] = users;
  const { rows: matches } = await db.query(`SELECT u.id, u.name, gl.relationship, to_jsonb(u)->>'photo_url' AS photo_url
    FROM guardian_links gl JOIN users u ON u.id=gl.user_id
    WHERE gl.child_id=$1 AND gl.user_id=$2 AND gl.pickup_authorized=TRUE AND u.status='active' AND u.daycare_id=$3`,
    [childId, userId, daycareId]);
  if (matches.length !== 1) return { candidate: null, reason_code: 'guardian_not_authorized', slot_id: slotId, reason: 'This slot does not identify an approved adult for this child. Verify the adult manually.' };
  return { candidate: { ...matches[0], photo_revision: require('../portal/pickup-photo').photoRevision(matches[0].photo_url) },
    child: { id: child.id, full_name: child.full_name, photo_url: child.photo_url },
    requires_staff_confirmation: true, requires_manual_verification: !matches[0].photo_url };
};

/**
 * Verify guardian identity during child pickup (Admin / Caregiver).
 * Records verification event in audit log (FR-AUD-03).
 */
const verify = async (body, user) => {
  throw Object.assign(new Error('Fingerprint verification is unavailable until a trusted scanner provider is configured. Use the approved manual identity check.'), { statusCode: 503 });
};

/**
 * Get active biometric reference for a guardian link.
 */
const getGuardianBiometric = async (guardianLinkIdParam, user = null) => {
  const linkId = parseInt(guardianLinkIdParam, 10);
  const daycareId = user?.daycare_id || null;
  if (!daycareId || user?.role !== 'admin') {
    throw Object.assign(new Error('Daycare administrator required'), { statusCode: 403 });
  }

  const { rows } = await db.query(
    `SELECT br.id, gl.id AS guardian_link_id, br.user_id, br.enrolled_at, br.active,
            u.name AS guardian_name, gl.daycare_id
     FROM guardian_links gl
     JOIN users u ON u.id = gl.user_id AND u.daycare_id = gl.daycare_id
     JOIN biometric_references br ON br.daycare_id = gl.daycare_id AND br.user_id = gl.user_id AND br.active = TRUE
     WHERE gl.id = $1 AND gl.daycare_id = $2
     ORDER BY (br.guardian_link_id = gl.id) DESC, br.enrolled_at DESC
     LIMIT 1`,
    [linkId, daycareId]
  );

  if (rows.length === 0) {
    const err = new Error('No active biometric reference enrolled for this guardian link');
    err.statusCode = 404;
    throw err;
  }

  const bio = rows[0];
  if (bio.daycare_id !== daycareId) {
    const err = new Error('No active biometric reference enrolled for this guardian link');
    err.statusCode = 404;
    throw err;
  }

  return bio;
};

/**
 * Revoke (deactivate) an active biometric enrollment for a guardian so they can re-enroll cleanly.
 * Requires administrator password verification, scoped to the admin's daycare, and audited (FR-BIO-02, FR-AUD-03).
 */
const revokeGuardianBiometric = async (guardianLinkIdParam, user, body = {}) => {
  const linkId = parseInt(guardianLinkIdParam, 10);
  const daycareId = user?.daycare_id || null;
  if (!daycareId || user?.role !== 'admin') {
    throw Object.assign(new Error('Daycare administrator required'), { statusCode: 403 });
  }
  if (!Number.isSafeInteger(linkId) || linkId < 1) {
    throw Object.assign(new Error('A valid guardian link is required.'), { statusCode: 422 });
  }
  const password = typeof body?.admin_password === 'string'
    ? body.admin_password
    : (typeof body?.password === 'string' ? body.password : '');
  if (!password) {
    throw Object.assign(new Error('Administrator password is required to remove or re-enroll an existing fingerprint.'), { statusCode: 422 });
  }

  return auditedWrite(user, 'BIOMETRIC_REVOKED', 'biometric_references', async client => {
    const { rows: [actor] } = await client.query(
      `SELECT u.daycare_id, u.status, u.password_hash, r.name AS role
       FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1 FOR SHARE OF u`,
      [user.id]
    );
    if (!actor || actor.status !== 'active' || actor.role !== 'admin' || actor.daycare_id !== daycareId) {
      throw Object.assign(new Error('An active daycare administrator is required'), { statusCode: 403 });
    }
    const passwordValid = actor.password_hash ? await bcrypt.compare(password, actor.password_hash) : false;
    if (!passwordValid) {
      throw Object.assign(new Error('Incorrect administrator password. The existing fingerprint was not deleted.'), { statusCode: 403 });
    }

    const { rows: linkRows } = await client.query(
      `SELECT gl.id, gl.user_id, c.daycare_id
       FROM guardian_links gl
       JOIN children c ON c.id = gl.child_id
       WHERE gl.id = $1 FOR SHARE OF gl`,
      [linkId]
    );
    if (!linkRows.length || linkRows[0].daycare_id !== daycareId) {
      throw Object.assign(new Error('Guardian link not found'), { statusCode: 404 });
    }

    await client.query('SELECT pg_advisory_xact_lock($1, $2)', [daycareId, 17123]);
    const { rows: revokedRows } = await client.query(
      `UPDATE biometric_references
       SET active = FALSE
       WHERE user_id = $1 AND daycare_id = $2 AND active = TRUE
       RETURNING id, guardian_link_id, reference_data`,
      [linkRows[0].user_id, daycareId]
    );

    const freedSlots = Array.from(new Set(revokedRows.map(r => storedSlot(r.reference_data)).filter(s => s !== null)));
    return {
      revoked: revokedRows.length > 0,
      guardian_link_id: linkId,
      slot_id: freedSlots.length === 1 ? freedSlots[0] : (freedSlots[0] ?? null),
      freed_slots: freedSlots,
    };
  }, { guardian_link_id: linkId }, daycareId);
};

module.exports = {
  storedSlot,
  enroll,
  getAvailableSlots,
  identifyGuardianBySlot,
  verify,
  getGuardianBiometric,
  revokeGuardianBiometric,
};
