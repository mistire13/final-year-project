'use strict';
/**
 * src/modules/reports/reports.service.js
 * Business logic for Daily Activity Reporting & Completion Monitoring.
 * SRS Refs: FR-DAR-01–08, FR-RPT-01–06, UC-06
 * Architecture Plan: §6.2 Query 3 & 6
 */
const db = require('../../config/db');
const { writeAudit } = require('../../utils/auditedWrite');
const { isParentLinked } = require('../children/children.service');

/**
 * Submit daily activity report in a database transaction.
 */
const createReport = async (body, user) => {
  const childId = parseInt(body.child_id, 10);
  const reportDate = body.report_date || new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  // 1. Verify child exists & belongs to daycare & check caregiver assignment
  const { rows: childRows } = await db.query(
    `SELECT id, caregiver_id, daycare_id FROM children WHERE id = $1`,
    [childId]
  );
  if (childRows.length === 0) {
    const err = new Error('Child profile not found');
    err.statusCode = 404;
    throw err;
  }

  const child = childRows[0];
  if ((!user?.daycare_id || child.daycare_id !== user.daycare_id)) {
    const err = new Error('Child profile not found');
    err.statusCode = 404;
    throw err;
  }

  if (user.role === 'caregiver' && child.caregiver_id !== user.id) {
    const err = new Error('Access denied: You are not assigned to this child');
    err.statusCode = 403;
    throw err;
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // 2. Insert daily report header stamped with child's daycare_id
    const reportCaregiverId = user.role === 'caregiver'
      ? user.id
      : (body.caregiver_id || child.caregiver_id || user.id);

    const insertHeaderSql = `
      INSERT INTO daily_reports
        (child_id, caregiver_id, report_date, session, photo_url, sleep_duration_min, sleep_notes, sleep_photo_url, mood, behavior_notes, general_observations, daycare_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;
    const headerVals = [
      childId,
      reportCaregiverId,
      reportDate,
      body.session || 'end_of_day',
      body.photo_url || null,
      body.sleep_duration_min ?? null,
      body.sleep_notes || null,
      body.sleep_photo_url || null,
      body.mood || null,
      body.behavior_notes || null,
      body.general_observations || null,
      child.daycare_id,
    ];

    await client.query('SAVEPOINT insert_report');
    let reportHeader;
    try {
      const headerRes = await client.query(insertHeaderSql, headerVals);
      reportHeader = headerRes.rows[0];
      await client.query('RELEASE SAVEPOINT insert_report');
    } catch (dbErr) {
      if (dbErr.code === '42703') {
        if (body.photo_url || body.sleep_photo_url || body.session === 'midday') {
          throw Object.assign(new Error('Daily report photos and midday reports require the latest database migration.'), { statusCode: 503 });
        }
        // Fallback for legacy DB schema lacking session / photo columns
        await client.query('ROLLBACK TO SAVEPOINT insert_report');
        const fallbackSql = `
          INSERT INTO daily_reports
            (child_id, caregiver_id, report_date, sleep_duration_min, sleep_notes, mood, behavior_notes, general_observations, daycare_id)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING *
        `;
        const fallbackVals = [
          childId,
          reportCaregiverId,
          reportDate,
          body.sleep_duration_min ?? null,
          body.sleep_notes || null,
          body.mood || null,
          body.behavior_notes || null,
          body.general_observations || null,
          child.daycare_id,
        ];
        const fbRes = await client.query(fallbackSql, fallbackVals);
        reportHeader = {
          ...fbRes.rows[0],
          session: body.session || 'end_of_day',
          photo_url: body.photo_url || null,
          sleep_photo_url: body.sleep_photo_url || null,
        };
      } else if (dbErr.code === '23505') {
        const sessionLabel = body.session === 'midday' ? 'midday check-in' : 'end-of-day summary';
        const dupErr = new Error(`A ${sessionLabel} for this child on ${reportDate} already exists`);
        dupErr.statusCode = 409;
        throw dupErr;
      } else {
        throw dbErr;
      }
    }

    // 3. Insert report meals
    const meals = [];
    if (Array.isArray(body.meals) && body.meals.length > 0) {
      for (const m of body.meals) {
        await client.query('SAVEPOINT insert_meal');
        try {
          const mealRes = await client.query(
            `INSERT INTO report_meals (report_id, meal_type, description, portion, photo_url)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, meal_type, description, portion, photo_url`,
            [reportHeader.id, m.meal_type, m.description || '', m.portion || null, m.photo_url || null]
          );
          meals.push(mealRes.rows[0]);
          await client.query('RELEASE SAVEPOINT insert_meal');
        } catch (mealErr) {
          if (mealErr.code === '42703') {
            if (m.photo_url) {
              throw Object.assign(new Error('Meal photos require the latest database migration.'), { statusCode: 503 });
            }
            await client.query('ROLLBACK TO SAVEPOINT insert_meal');
            const fbMeal = await client.query(
              `INSERT INTO report_meals (report_id, meal_type, description, portion)
               VALUES ($1, $2, $3, $4)
               RETURNING id, meal_type, description, portion`,
              [reportHeader.id, m.meal_type, m.description || '', m.portion || null]
            );
            meals.push({ ...fbMeal.rows[0], photo_url: null });
          } else {
            throw mealErr;
          }
        }
      }
    }

    // 4. Insert report activities
    const activities = [];
    if (Array.isArray(body.activities) && body.activities.length > 0) {
      for (const a of body.activities) {
        await client.query('SAVEPOINT insert_activity');
        try {
          const actRes = await client.query(
            `INSERT INTO report_activities (report_id, activity_type, description, location, photo_url)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, activity_type, description, location, photo_url`,
            [reportHeader.id, a.activity_type, a.description || '', a.location || null, a.photo_url || null]
          );
          activities.push(actRes.rows[0]);
          await client.query('RELEASE SAVEPOINT insert_activity');
        } catch (actErr) {
          if (actErr.code === '42703') {
            if (a.photo_url) {
              throw Object.assign(new Error('Activity photos require the latest database migration.'), { statusCode: 503 });
            }
            await client.query('ROLLBACK TO SAVEPOINT insert_activity');
            const fbAct = await client.query(
              `INSERT INTO report_activities (report_id, activity_type, description, location)
               VALUES ($1, $2, $3, $4)
               RETURNING id, activity_type, description, location`,
              [reportHeader.id, a.activity_type, a.description || '', a.location || null]
            );
            activities.push({ ...fbAct.rows[0], photo_url: null });
          } else {
            throw actErr;
          }
        }
      }
    }

    await writeAudit(client,user,'DAILY_REPORT_CREATED','daily_reports',reportHeader.id,{child_id:childId,report_date:reportDate});
    await client.query('COMMIT');
    try { require('../realtime/hub').publishResource(child.daycare_id, 'reports'); } catch {}

    return {
      ...reportHeader,
      meals,
      activities,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Fetch detailed daily report using 3-query pattern.
 */
const getReport = async (reportIdParam, user) => {
  const reportId = parseInt(reportIdParam, 10);

  // Query 1: Header + caregiver & child names
  const { rows: headerRows } = await db.query(
    `SELECT dr.*,
            CASE
              WHEN ur.name = 'caregiver' THEN u.name
              WHEN cg.name IS NOT NULL THEN cg.name
              ELSE u.name
            END AS caregiver_name,
            CASE WHEN ur.name = 'caregiver' THEN to_jsonb(u)->>'photo_url' WHEN cg.name IS NOT NULL THEN to_jsonb(cg)->>'photo_url' ELSE to_jsonb(u)->>'photo_url' END AS caregiver_photo_url,
            c.full_name AS child_name, c.daycare_id AS child_daycare_id, c.caregiver_id AS child_caregiver_id
     FROM daily_reports dr
     JOIN users u ON u.id = dr.caregiver_id
     JOIN roles ur ON ur.id = u.role_id
     JOIN children c ON c.id = dr.child_id
     LEFT JOIN users cg ON cg.id = c.caregiver_id
     WHERE dr.id = $1`,
    [reportId]
  );

  if (headerRows.length === 0) {
    const err = new Error('Daily report not found');
    err.statusCode = 404;
    throw err;
  }

  const report = headerRows[0];
  const reportDaycareId = report.daycare_id || report.child_daycare_id;
  if ((!user?.daycare_id || reportDaycareId !== user.daycare_id)) {
    const err = new Error('Daily report not found');
    err.statusCode = 404;
    throw err;
  }

  // RBAC checks
  if (user.role === 'parent') {
    const linked = await isParentLinked(user.id, report.child_id);
    if (!linked) {
      const err = new Error('Access denied: You are not linked to this child record');
      err.statusCode = 403;
      throw err;
    }
  } else if (user.role === 'caregiver' && report.child_caregiver_id !== user.id) {
    const err = new Error('Access denied: You are not assigned to this child');
    err.statusCode = 403;
    throw err;
  }

  // Query 2: Meals
  let meals;
  try {
    meals = (await db.query(
      `SELECT id, meal_type, description, portion, photo_url FROM report_meals WHERE report_id = $1 ORDER BY id ASC`,
      [reportId]
    )).rows;
  } catch (mealErr) {
    if (mealErr.code === '42703') {
      meals = (await db.query(
        `SELECT id, meal_type, description, portion FROM report_meals WHERE report_id = $1 ORDER BY id ASC`,
        [reportId]
      )).rows.map((m) => ({ ...m, photo_url: null }));
    } else {
      throw mealErr;
    }
  }

  // Query 3: Activities
  let activities;
  try {
    activities = (await db.query(
      `SELECT id, activity_type, description, location, photo_url FROM report_activities WHERE report_id = $1 ORDER BY id ASC`,
      [reportId]
    )).rows;
  } catch (actErr) {
    if (actErr.code === '42703') {
      activities = (await db.query(
        `SELECT id, activity_type, description, location FROM report_activities WHERE report_id = $1 ORDER BY id ASC`,
        [reportId]
      )).rows.map((a) => ({ ...a, photo_url: null }));
    } else {
      throw actErr;
    }
  }

  return {
    ...report,
    meals,
    activities,
  };
};

/**
 * List daily reports history for a child.
 */
const getChildReports = async (childIdParam, query = {}, user) => {
  const childId = parseInt(childIdParam, 10);

  const { rows: childRows } = await db.query(
    `SELECT id, caregiver_id, daycare_id FROM children WHERE id = $1`,
    [childId]
  );
  if (childRows.length === 0) {
    const err = new Error('Child profile not found');
    err.statusCode = 404;
    throw err;
  }

  const child = childRows[0];
  if ((!user?.daycare_id || child.daycare_id !== user.daycare_id)) {
    const err = new Error('Child profile not found');
    err.statusCode = 404;
    throw err;
  }

  if (user.role === 'parent') {
    const linked = await isParentLinked(user.id, childId);
    if (!linked) {
      const err = new Error('Access denied: You are not linked to this child record');
      err.statusCode = 403;
      throw err;
    }
  } else if (user.role === 'caregiver' && child.caregiver_id !== user.id) {
    const err = new Error('Access denied: You are not assigned to this child');
    err.statusCode = 403;
    throw err;
  }

  const startDate = query.startDate || null;
  const endDate = query.endDate || null;

  let rows;
  try {
    const res = await db.query(
      `SELECT dr.id, dr.child_id, dr.report_date, dr.session, dr.photo_url, dr.sleep_photo_url,
              (
                COALESCE(dr.photo_url, '') <> ''
                OR COALESCE(dr.sleep_photo_url, '') <> ''
                OR EXISTS (SELECT 1 FROM report_meals rm WHERE rm.report_id = dr.id AND COALESCE(rm.photo_url, '') <> '')
                OR EXISTS (SELECT 1 FROM report_activities ra WHERE ra.report_id = dr.id AND COALESCE(ra.photo_url, '') <> '')
              ) AS has_photos,
              dr.mood, dr.sleep_duration_min, dr.submitted_at, dr.daycare_id,
              CASE
                WHEN ur.name = 'caregiver' THEN u.name
                WHEN cg.name IS NOT NULL THEN cg.name
                ELSE u.name
              END AS caregiver_name
       FROM daily_reports dr
       JOIN users u ON u.id = dr.caregiver_id
       JOIN roles ur ON ur.id = u.role_id
       JOIN children c ON c.id = dr.child_id
       LEFT JOIN users cg ON cg.id = c.caregiver_id
       WHERE dr.child_id = $1
         AND ($2::date IS NULL OR dr.report_date >= $2::date)
         AND ($3::date IS NULL OR dr.report_date <= $3::date)
       ORDER BY dr.report_date DESC`,
      [childId, startDate, endDate]
    );
    rows = res.rows;
  } catch (err) {
    if (err.code === '42703') {
      const res = await db.query(
        `SELECT dr.id, dr.child_id, dr.report_date, dr.mood, dr.sleep_duration_min, dr.submitted_at, dr.daycare_id,
                CASE
                  WHEN ur.name = 'caregiver' THEN u.name
                  WHEN cg.name IS NOT NULL THEN cg.name
                  ELSE u.name
                END AS caregiver_name
         FROM daily_reports dr
         JOIN users u ON u.id = dr.caregiver_id
         JOIN roles ur ON ur.id = u.role_id
         JOIN children c ON c.id = dr.child_id
         LEFT JOIN users cg ON cg.id = c.caregiver_id
         WHERE dr.child_id = $1
           AND ($2::date IS NULL OR dr.report_date >= $2::date)
           AND ($3::date IS NULL OR dr.report_date <= $3::date)
         ORDER BY dr.report_date DESC`,
        [childId, startDate, endDate]
      );
      rows = res.rows.map(r => ({ ...r, session: 'end_of_day', photo_url: null, sleep_photo_url: null, has_photos: false }));
    } else {
      throw err;
    }
  }

  return { data: rows };
};

/**
 * Admin Caregiver Completion Monitor (Architecture Plan §6.2 Query 6).
 */
const listReports = async (query = {}, user) => {
  const targetDate = query.date || new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const isSuper = user && user.role === 'super_admin';
  const daycareId = user?.daycare_id || null;

  const { rows: monitor } = await db.query(
    `SELECT u.id AS caregiver_id, u.name AS caregiver_name,
            COUNT(DISTINCT c.id)::integer AS assigned_children,
            COUNT(DISTINCT dr.child_id)::integer AS reports_submitted,
            (COUNT(DISTINCT c.id) - COUNT(DISTINCT dr.child_id))::integer AS reports_missing
     FROM users u
     LEFT JOIN children c ON c.caregiver_id = u.id AND c.enrollment_status = 'active'
     LEFT JOIN daily_reports dr ON dr.child_id = c.id AND dr.report_date = $1::date
     WHERE u.role_id = (SELECT id FROM roles WHERE name = 'caregiver')
       AND u.status = 'active'
       AND ($2::boolean = TRUE OR u.daycare_id = $3)
     GROUP BY u.id, u.name
     ORDER BY reports_missing DESC, u.name ASC`,
    [targetDate, isSuper, daycareId]
  );

  return {
    date: targetDate,
    monitor,
    caregivers: monitor,
  };
};

module.exports = {
  createReport,
  getReport,
  getChildReports,
  listReports,
};
