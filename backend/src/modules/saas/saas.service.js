'use strict';
/**
 * src/modules/saas/saas.service.js
 * SaaS multi-tenant governance, public daycare onboarding, and Super Admin business logic.
 *
 * SRS Refs: FR-UAM-09, FR-UAM-10, FR-UAM-11, FR-DB-09
 */

const bcrypt = require('bcryptjs');
const configuredDb = require('../../config/db');
const db = configuredDb.control || configuredDb;
const childCountsSource = configuredDb.control ? 'platform_child_census()'
  : "(SELECT daycare_id,count(*) AS child_count,count(*) FILTER(WHERE enrollment_status='active') AS active_child_count FROM children GROUP BY daycare_id)";
const logger = require('../../config/logger');
const { addBillingPeriod } = require('./subscriptions.service');
const Joi = require('joi');


let globalBroadcast = {
  message: '',
  level: 'info',
  active: false,
  updated_at: null,
};

/**
 * Generate a clean URL-friendly slug from a daycare name.
 */
function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Public self-registration for prospective daycare centers.
 * Staged into daycare_applications table with status 'pending'.
 * Does NOT pollute primary 'daycares' or 'users' tables until Super Admin approves.
 */
const registerDaycare = async (data) => {
  const schema = Joi.object({
    daycareName: Joi.string().trim().min(2).max(200).optional(),
    daycare_name: Joi.string().trim().min(2).max(200).optional(),
    businessName: Joi.string().trim().min(2).max(200).allow('', null).optional(),
    business_name: Joi.string().trim().min(2).max(200).allow('', null).optional(),
    tinNumber: Joi.string().trim().max(40).allow('', null).optional(),
    tin_number: Joi.string().trim().max(40).allow('', null).optional(),
    contactEmail: Joi.string().trim().email({ tlds: { allow: false } }).max(255).optional(),
    contact_email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).optional(),
    contactPhone: Joi.string().trim().max(50).allow('').optional(),
    contact_phone: Joi.string().trim().max(50).allow('').optional(),
    address: Joi.string().trim().max(500).allow('').optional(),
    citySubcity: Joi.string().trim().max(500).allow('').optional(),
    city_subcity: Joi.string().trim().max(500).allow('').optional(),
    licenseNumber: Joi.string().trim().max(100).allow('').optional(),
    license_number: Joi.string().trim().max(100).allow('').optional(),
    licenseDocumentUrl: Joi.string().max(3200000).allow(null, '').optional(),
    license_document_url: Joi.string().max(3200000).allow(null, '').optional(),
    plannedCapacity: Joi.number().integer().min(1).max(2000).allow(null).optional(),
    planned_capacity: Joi.number().integer().min(1).max(2000).allow(null).optional(),
    operatingHours: Joi.string().trim().max(120).allow(null, '').optional(),
    operating_hours: Joi.string().trim().max(120).allow(null, '').optional(),
    centerDescription: Joi.string().trim().max(1500).allow(null, '').optional(),
    center_description: Joi.string().trim().max(1500).allow(null, '').optional(),
    adminName: Joi.string().trim().min(2).max(200).optional(),
    admin_name: Joi.string().trim().min(2).max(200).optional(),
    adminEmail: Joi.string().trim().email({ tlds: { allow: false } }).max(255).optional(),
    admin_email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).optional(),
    adminPhone: Joi.string().trim().max(50).allow('').optional(),
    admin_phone: Joi.string().trim().max(50).allow('').optional(),
    adminPassword: require('../../config/password-policy').passwordSchema.optional(),
    admin_password: require('../../config/password-policy').passwordSchema.optional(),
    requestedPlan: Joi.string().valid('standard', 'premium').optional(),
    requested_plan: Joi.string().valid('standard', 'premium').optional(),
    billingCycle: Joi.string().valid('monthly', 'six_month', 'annual').optional(),
    billing_cycle: Joi.string().valid('monthly', 'six_month', 'annual').optional(),
    termsVersion: Joi.number().integer().min(1).optional(),
    payment_intent_id: Joi.string().guid().required(),
    payment_token: Joi.string().min(20).max(256).required(),
  });

  const checked = schema.validate(data, { allowUnknown: true });
  if (checked.error) throw Object.assign(new Error(checked.error.details[0].message), { statusCode: 422 });

  const daycareName = checked.value.daycareName || checked.value.daycare_name;
  const businessName = (checked.value.businessName || checked.value.business_name || '').trim() || (daycareName ? daycareName.trim() : null);
  const contactEmail = checked.value.contactEmail || checked.value.contact_email;
  const contactPhone = checked.value.contactPhone || checked.value.contact_phone || 'N/A';
  const address = checked.value.address || checked.value.citySubcity || checked.value.city_subcity || 'Addis Ababa';
  const rawTin = (checked.value.tinNumber || checked.value.tin_number || '').trim();
  const rawLicense = (checked.value.licenseNumber || checked.value.license_number || rawTin || '').trim();
  const tinNumber = rawTin || rawLicense;
  const licenseNumber = rawLicense;
  const licenseDocumentUrl = (checked.value.licenseDocumentUrl ?? checked.value.license_document_url ?? null) || null;
  if (licenseDocumentUrl) {
    if (!/^data:(?:image\/(?:png|jpeg|jpg|webp)|application\/pdf);base64,[A-Za-z0-9+/=\s]+$/i.test(licenseDocumentUrl)) {
      throw Object.assign(new Error('Business license document must be a valid PDF or PNG/JPEG/WebP image.'), { statusCode: 422, status: 422 });
    }
    const approxBytes = Math.ceil((licenseDocumentUrl.split(',')[1] || '').replace(/\s+/g, '').length * 0.75);
    if (approxBytes > 2 * 1024 * 1024) {
      throw Object.assign(new Error('Business license document must be 2 MB or smaller.'), { statusCode: 422, status: 422 });
    }
  }
  const rawCapacity = checked.value.plannedCapacity ?? checked.value.planned_capacity ?? null;
  const plannedCapacity = rawCapacity !== null && rawCapacity !== undefined ? Number(rawCapacity) : null;
  const operatingHours = (checked.value.operatingHours ?? checked.value.operating_hours ?? '').trim() || null;
  const centerDescription = (checked.value.centerDescription ?? checked.value.center_description ?? '').trim() || null;
  const adminName = checked.value.adminName || checked.value.admin_name;
  const adminEmail = checked.value.adminEmail || checked.value.admin_email;
  const adminPhone = checked.value.adminPhone || checked.value.admin_phone || contactPhone || 'N/A';
  const adminPassword = checked.value.adminPassword || checked.value.admin_password;

  if (!daycareName || !daycareName.trim()) {
    throw Object.assign(new Error('Daycare name is required.'), { statusCode: 422, status: 422 });
  }
  if (!contactEmail || !contactEmail.trim()) {
    throw Object.assign(new Error('Contact email is required.'), { statusCode: 422, status: 422 });
  }
  if (!licenseNumber || licenseNumber.length < 2 || /^(n\/a|na|none|-+)$/i.test(licenseNumber)) {
    throw Object.assign(new Error('A valid TIN or business registration number is required.'), { statusCode: 422, status: 422 });
  }
  if (rawTin && !/^[A-Za-z0-9-]{5,30}$/.test(rawTin)) {
    throw Object.assign(new Error('Please enter a valid TIN number (5 to 30 digits or characters).'), { statusCode: 422, status: 422 });
  }
  if (!adminName || !adminName.trim()) {
    throw Object.assign(new Error('Administrator name is required.'), { statusCode: 422, status: 422 });
  }
  if (!adminEmail || !adminEmail.trim()) {
    throw Object.assign(new Error('Administrator email is required.'), { statusCode: 422, status: 422 });
  }
  if (!adminPassword || adminPassword.length < 8) {
    throw Object.assign(new Error('Administrator password must be at least 8 characters.'), { statusCode: 422, status: 422 });
  }
  if (Buffer.byteLength(adminPassword, 'utf8') > 72) {
    throw Object.assign(new Error('Password must be at most 72 UTF-8 bytes.'), { statusCode: 422, status: 422 });
  }

  const normalizedAdminEmail = adminEmail.toLowerCase().trim();
  const normalizedContactEmail = contactEmail.toLowerCase().trim();

  // Check if admin email already exists in users
  const existingUser = await db.query('SELECT id FROM users WHERE LOWER(email) = $1', [normalizedAdminEmail]);
  if (existingUser.rows.length > 0) {
    throw Object.assign(new Error('An account with this administrator email is already registered.'), { statusCode: 409, status: 409 });
  }

  // Check if admin email already has an active or pending application
  const existingApp = await db.query('SELECT id FROM daycare_applications WHERE LOWER(admin_email) = $1 AND status = \'pending\'', [normalizedAdminEmail]);
  if (existingApp.rows.length > 0) {
    throw Object.assign(new Error('An application with this administrator email is already pending review.'), { statusCode: 409, status: 409 });
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const client = await db.connect();
  let app;
  let autoApproved = null;
  try {
    await client.query('BEGIN');
    const intent = (await client.query('SELECT * FROM subscription_payment_intents WHERE id=$1 FOR UPDATE', [checked.value.payment_intent_id])).rows[0];
    const { verifySecret } = require('./subscription-payments.service');
    if (!intent || !verifySecret(checked.value.payment_token, intent.secret_hash)) {
      throw Object.assign(new Error('Payment session could not be verified.'), { statusCode: 403 });
    }
    if (intent.email.toLowerCase() !== normalizedAdminEmail) {
      throw Object.assign(new Error('Administrator email must match the payment session email.'), { statusCode: 422 });
    }
    const failedAttempts = Number((await client.query(
      "SELECT COUNT(*)::int AS n FROM subscription_payment_attempts WHERE intent_id=$1 AND outcome='needs_review'",
      [intent.id]
    )).rows[0]?.n || 0);
    if (plannedCapacity !== null && intent.terms?.max_children && plannedCapacity > Number(intent.terms.max_children)) {
      throw Object.assign(new Error(`Planned capacity (${plannedCapacity}) exceeds the selected package limit of ${intent.terms.max_children} children.`), { statusCode: 422 });
    }
    const isPlanAVerified = intent.status === 'verified';
    const isPlanBFallback = intent.status === 'verification_pending' && Boolean(intent.payment_reference) && failedAttempts >= 3;
    if (intent.status === 'verification_pending' && Boolean(intent.payment_reference) && failedAttempts < 3 && !intent.application_id && !intent.daycare_id) {
      throw Object.assign(
        new Error(`Automatic payment verification allows ${3 - failedAttempts} more attempt(s) before switching to manual Super Admin review.`),
        { statusCode: 409, code: 'VERIFICATION_RETRY_AVAILABLE', failed_attempts: failedAttempts, max_auto_attempts: 3 }
      );
    }
    if ((!isPlanAVerified && !isPlanBFallback) || intent.application_id || intent.daycare_id) {
      throw Object.assign(new Error('Submit payment proof first. Verified payments activate automatically; after 3 failed verification attempts, your application is routed for manual review.'), { statusCode: 409 });
    }
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`application-email:${normalizedAdminEmail}`]);
    const duplicate = await client.query(`SELECT 1 FROM users WHERE lower(email)=$1 UNION ALL
      SELECT 1 FROM daycare_applications WHERE lower(admin_email)=$1 AND status='pending' LIMIT 1`, [normalizedAdminEmail]);
    if (duplicate.rows.length) throw Object.assign(new Error('An account or pending application already uses this email.'), { statusCode: 409 });
    const requestedPlan = intent.terms.code;
    const insertRes = await client.query(
      `INSERT INTO daycare_applications (
      daycare_name, business_name, tin_number, city_subcity, address, contact_email, contact_phone, license_number,
      license_document_url, planned_capacity, operating_hours, center_description,
      admin_name, admin_email, admin_phone, password_hash, requested_plan, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'pending')
    RETURNING *`,
      [
        daycareName.trim(),
        businessName,
        tinNumber,
        address.trim().slice(0, 200),
        address.trim(),
        normalizedContactEmail,
        contactPhone.trim(),
        licenseNumber,
        licenseDocumentUrl,
        plannedCapacity,
        operatingHours,
        centerDescription,
        adminName.trim(),
        normalizedAdminEmail,
        adminPhone.trim(),
        passwordHash,
        requestedPlan,
      ]
    );
    app = insertRes.rows[0];
    await client.query(
      'UPDATE subscription_payment_intents SET application_id=$2, updated_at=NOW(), version=version+1 WHERE id=$1',
      [intent.id, app.id]
    );

    if (isPlanAVerified) {
      autoApproved = await provisionDaycareFromApplicationLocked(client, {
        app,
        payment: { ...intent, application_id: app.id },
        actorId: null,
        reason: 'Paid daycare application auto-approved upon verified payment',
      });
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }

  if (autoApproved) {
    logger.info(`New daycare auto-approved upon verified payment: "${app.daycare_name}" (Daycare ID: ${autoApproved.daycare.id}, Application ID: ${app.id})`);
    return {
      message: 'Payment verified and daycare workspace activated! You can sign in immediately.',
      auto_approved: true,
      application: autoApproved.application,
      daycare: autoApproved.daycare,
      admin: autoApproved.admin,
    };
  }

  logger.info(`New daycare application staged for manual payment review: "${app.daycare_name}" (Application ID: ${app.id})`);

  return {
    message: 'Registration submitted for Super Admin review because automatic payment verification did not complete.',
    auto_approved: false,
    application: {
      id: app.id,
      daycare_name: app.daycare_name,
      admin_name: app.admin_name,
      admin_email: app.admin_email,
      status: app.status,
      created_at: app.created_at,
    },
    daycare: {
      id: app.id,
      name: app.daycare_name,
      slug: slugify(app.daycare_name),
      status: app.status,
    },
  };
};

const CONFIRMED_PAYMENT_SQL = `
  i.status IN ('verified', 'consumed')
  AND NOT EXISTS (
    SELECT 1 FROM daycare_applications a
    WHERE a.id = i.application_id AND a.status = 'rejected'
  )
  AND NOT EXISTS (
    SELECT 1 FROM subscription_payment_resolutions r
    WHERE r.intent_id = i.id AND r.outcome = 'refund_recorded'
  )
`;

const DAYCARE_PRICE_SQL = `
  CASE
    WHEN (d.subscription_terms->>'price') ~ '^[0-9]+(\\.[0-9]+)?$'
      THEN (d.subscription_terms->>'price')::numeric
    ELSE 0
  END
`;

const DAYCARE_MRR_SQL = `
  CASE
    WHEN d.billing_cycle = 'annual' THEN (${DAYCARE_PRICE_SQL}) / 12.0
    WHEN d.billing_cycle = 'six_month' THEN (${DAYCARE_PRICE_SQL}) / 6.0
    ELSE (${DAYCARE_PRICE_SQL})
  END
`;

/**
 * Super Admin: Platform-wide summary KPIs.
 */
const getPlatformStats = async () => {
  const [
    daycaresCount,
    pendingCount,
    activeCount,
    suspendedCount,
    childrenCount,
    usersCount,
    trialCount,
    standardCount,
    premiumCount,
    activeSubscriptionsCount,
    overdueSubscriptionsCount,
    expiringSoonCount,
    pendingReviewPayments,
    pendingRenewalPayments,
    revenueSummary,
    mrrSummary,
    openSupportMessagesRes,
  ] = await Promise.all([
    db.query("SELECT COUNT(*)::int AS count FROM daycares d WHERE to_jsonb(d)->>'deleted_at' IS NULL"),
    db.query("SELECT (SELECT COUNT(*)::int FROM daycares WHERE status = 'pending') + (SELECT COUNT(*)::int FROM daycare_applications WHERE status = 'pending') AS count"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares WHERE status = 'active'"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares d WHERE status = 'suspended' AND to_jsonb(d)->>'deleted_at' IS NULL"),
    db.query(`SELECT COALESCE(SUM(child_count),0)::int AS count FROM ${childCountsSource} counts`),
    db.query('SELECT COUNT(*)::int AS count FROM users'),
    db.query("SELECT COUNT(*)::int AS count FROM daycares WHERE subscription_status = 'trialing' AND status = 'active' AND trial_ends_at > NOW()"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares WHERE subscription_plan = 'standard' AND status = 'active'"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares WHERE subscription_plan = 'premium' AND status = 'active'"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares WHERE status = 'active' AND subscription_status = 'active' AND (subscription_ends_at IS NULL OR subscription_ends_at > NOW())"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares WHERE status = 'active' AND subscription_status = 'active' AND subscription_ends_at IS NOT NULL AND subscription_ends_at <= NOW()"),
    db.query("SELECT COUNT(*)::int AS count FROM daycares d WHERE to_jsonb(d)->>'deleted_at' IS NULL AND d.status = 'active' AND d.subscription_status = 'active' AND d.subscription_ends_at IS NOT NULL AND d.subscription_ends_at > NOW() AND d.subscription_ends_at <= NOW() + INTERVAL '5 days'"),
    db.query("SELECT COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::float8 AS total_etb FROM subscription_payment_intents WHERE status = 'verification_pending'"),
    db.query("SELECT COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::float8 AS total_etb FROM subscription_payment_intents WHERE status = 'verification_pending' AND daycare_id IS NOT NULL"),
    db.query(`
      SELECT
        COALESCE(SUM(i.amount), 0)::float8 AS total_confirmed_etb,
        COALESCE(SUM(i.amount) FILTER (
          WHERE DATE_TRUNC('month', COALESCE(i.updated_at, i.created_at) AT TIME ZONE 'Africa/Addis_Ababa')
              = DATE_TRUNC('month', NOW() AT TIME ZONE 'Africa/Addis_Ababa')
        ), 0)::float8 AS this_month_etb
      FROM subscription_payment_intents i
      WHERE ${CONFIRMED_PAYMENT_SQL}
    `),
    db.query(`
      SELECT COALESCE(ROUND(SUM(${DAYCARE_MRR_SQL})::numeric, 2), 0)::float8 AS active_mrr_etb
      FROM daycares d
      WHERE to_jsonb(d)->>'deleted_at' IS NULL
        AND d.status = 'active'
        AND d.subscription_status = 'active'
        AND (d.subscription_ends_at IS NULL OR d.subscription_ends_at > NOW())
    `),
    db.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'open')::int AS open_count,
        COUNT(*) FILTER (WHERE status IN ('open', 'in_progress'))::int AS unresolved_count
      FROM platform_support_messages
    `).catch(() => ({ rows: [{ open_count: 0, unresolved_count: 0 }] })),
  ]);

  return {
    total_daycares: daycaresCount.rows[0].count,
    pending_approvals: pendingCount.rows[0].count,
    active_daycares: activeCount.rows[0].count,
    suspended_daycares: suspendedCount.rows[0].count,
    total_children: childrenCount.rows[0].count,
    total_users: usersCount.rows[0].count,
    active_trials: trialCount.rows[0].count,
    active_subscriptions: activeSubscriptionsCount.rows[0].count,
    overdue_subscriptions: overdueSubscriptionsCount.rows[0].count,
    expiring_soon_subscriptions: expiringSoonCount.rows[0].count,
    pending_payment_reviews: pendingReviewPayments.rows[0].count,
    pending_payment_amount_etb: pendingReviewPayments.rows[0].total_etb,
    pending_renewal_payment_reviews: pendingRenewalPayments.rows[0].count,
    pending_renewal_payment_amount_etb: pendingRenewalPayments.rows[0].total_etb,
    confirmed_revenue_etb: revenueSummary.rows[0].total_confirmed_etb,
    this_month_revenue_etb: revenueSummary.rows[0].this_month_etb,
    active_mrr_etb: mrrSummary.rows[0].active_mrr_etb,
    open_support_messages: openSupportMessagesRes.rows[0]?.unresolved_count ?? 0,
    unassigned_support_messages: openSupportMessagesRes.rows[0]?.open_count ?? 0,
    plans: {
      trial: trialCount.rows[0].count,
      standard: standardCount.rows[0].count,
      premium: premiumCount.rows[0].count,
    },
  };
};

/**
 * Super Admin: Platform SaaS subscription revenue analytics, trends, and ledger.
 * Strictly isolated to platform subscriptions (FR-SUB-07).
 */
const getPlatformRevenue = async ({ limit = 50, offset = 0 } = {}) => {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  const [
    summaryRes,
    pendingRes,
    refundedRes,
    mrrRes,
    byPackageRes,
    byCycleRes,
    byProviderRes,
    trendRes,
    growthRes,
    txCountRes,
    txRes,
    atRiskRes,
  ] = await Promise.all([
    db.query(`
      SELECT
        COUNT(*)::int AS confirmed_count,
        COALESCE(SUM(i.amount), 0)::float8 AS total_confirmed_etb,
        COUNT(*) FILTER (
          WHERE DATE_TRUNC('month', COALESCE(i.updated_at, i.created_at) AT TIME ZONE 'Africa/Addis_Ababa')
              = DATE_TRUNC('month', NOW() AT TIME ZONE 'Africa/Addis_Ababa')
        )::int AS this_month_count,
        COALESCE(SUM(i.amount) FILTER (
          WHERE DATE_TRUNC('month', COALESCE(i.updated_at, i.created_at) AT TIME ZONE 'Africa/Addis_Ababa')
              = DATE_TRUNC('month', NOW() AT TIME ZONE 'Africa/Addis_Ababa')
        ), 0)::float8 AS this_month_etb,
        COALESCE(SUM(i.amount) FILTER (
          WHERE DATE_TRUNC('month', COALESCE(i.updated_at, i.created_at) AT TIME ZONE 'Africa/Addis_Ababa')
              = DATE_TRUNC('month', (NOW() AT TIME ZONE 'Africa/Addis_Ababa') - INTERVAL '1 month')
        ), 0)::float8 AS last_month_etb
      FROM subscription_payment_intents i
      WHERE ${CONFIRMED_PAYMENT_SQL}
    `),
    db.query(`
      SELECT COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::float8 AS total_etb
      FROM subscription_payment_intents
      WHERE status = 'verification_pending'
    `),
    db.query(`
      SELECT COUNT(*)::int AS count, COALESCE(SUM(i.amount), 0)::float8 AS total_etb
      FROM subscription_payment_intents i
      JOIN subscription_payment_resolutions r ON r.intent_id = i.id
      WHERE r.outcome = 'refund_recorded'
    `),
    db.query(`
      SELECT
        COUNT(*)::int AS active_paying_centers,
        COALESCE(ROUND(SUM(${DAYCARE_MRR_SQL})::numeric, 2), 0)::float8 AS active_mrr_etb
      FROM daycares d
      WHERE to_jsonb(d)->>'deleted_at' IS NULL
        AND d.status = 'active'
        AND d.subscription_status = 'active'
        AND (d.subscription_ends_at IS NULL OR d.subscription_ends_at > NOW())
    `),
    db.query(`
      WITH paid AS (
        SELECT
          COALESCE(NULLIF(i.terms->>'code', ''), 'standard') AS code,
          i.amount
        FROM subscription_payment_intents i
        WHERE ${CONFIRMED_PAYMENT_SQL}
      ),
      active_mrr AS (
        SELECT
          COALESCE(NULLIF(d.subscription_plan, ''), 'standard') AS code,
          COUNT(*)::int AS active_centers,
          COALESCE(ROUND(SUM(${DAYCARE_MRR_SQL})::numeric, 2), 0)::float8 AS mrr_etb
        FROM daycares d
        WHERE to_jsonb(d)->>'deleted_at' IS NULL
          AND d.status = 'active'
          AND d.subscription_status = 'active'
          AND (d.subscription_ends_at IS NULL OR d.subscription_ends_at > NOW())
        GROUP BY 1
      )
      SELECT
        pkg.code,
        COALESCE(COUNT(p.amount), 0)::int AS payments_count,
        COALESCE(SUM(p.amount), 0)::float8 AS total_etb,
        COALESCE(m.active_centers, 0)::int AS active_centers,
        COALESCE(m.mrr_etb, 0)::float8 AS mrr_etb
      FROM (VALUES ('standard'), ('premium')) AS pkg(code)
      LEFT JOIN paid p ON p.code = pkg.code
      LEFT JOIN active_mrr m ON m.code = pkg.code
      GROUP BY pkg.code, m.active_centers, m.mrr_etb
      ORDER BY pkg.code ASC
    `),
    db.query(`
      SELECT
        COALESCE(NULLIF(i.terms->>'billing_cycle', ''), 'monthly') AS billing_cycle,
        COUNT(*)::int AS payments_count,
        COALESCE(SUM(i.amount), 0)::float8 AS total_etb
      FROM subscription_payment_intents i
      WHERE ${CONFIRMED_PAYMENT_SQL}
      GROUP BY 1
      ORDER BY total_etb DESC
    `),
    db.query(`
      SELECT
        COALESCE(NULLIF(i.provider, ''), 'manual') AS provider,
        COUNT(*)::int AS payments_count,
        COALESCE(SUM(i.amount), 0)::float8 AS total_etb
      FROM subscription_payment_intents i
      WHERE ${CONFIRMED_PAYMENT_SQL}
      GROUP BY 1
      ORDER BY total_etb DESC
    `),
    db.query(`
      WITH months AS (
        SELECT GENERATE_SERIES(
          DATE_TRUNC('month', (NOW() AT TIME ZONE 'Africa/Addis_Ababa')) - INTERVAL '5 months',
          DATE_TRUNC('month', (NOW() AT TIME ZONE 'Africa/Addis_Ababa')),
          INTERVAL '1 month'
        ) AS month_start
      ),
      confirmed AS (
        SELECT
          DATE_TRUNC('month', COALESCE(i.updated_at, i.created_at) AT TIME ZONE 'Africa/Addis_Ababa') AS month_start,
          i.amount
        FROM subscription_payment_intents i
        WHERE ${CONFIRMED_PAYMENT_SQL}
      )
      SELECT
        TO_CHAR(m.month_start, 'YYYY-MM') AS month,
        TO_CHAR(m.month_start, 'Mon YYYY') AS label,
        COUNT(c.amount)::int AS payments_count,
        COALESCE(SUM(c.amount), 0)::float8 AS total_etb
      FROM months m
      LEFT JOIN confirmed c ON c.month_start = m.month_start
      GROUP BY m.month_start
      ORDER BY m.month_start ASC
    `),
    db.query(`
      WITH months AS (
        SELECT GENERATE_SERIES(
          DATE_TRUNC('month', (NOW() AT TIME ZONE 'Africa/Addis_Ababa')) - INTERVAL '5 months',
          DATE_TRUNC('month', (NOW() AT TIME ZONE 'Africa/Addis_Ababa')),
          INTERVAL '1 month'
        ) AS month_start
      )
      SELECT
        TO_CHAR(m.month_start, 'YYYY-MM') AS month,
        TO_CHAR(m.month_start, 'Mon YYYY') AS label,
        (SELECT COUNT(*)::int FROM users u WHERE (u.created_at AT TIME ZONE 'Africa/Addis_Ababa') < m.month_start + INTERVAL '1 month') AS cumulative_users,
        (SELECT COUNT(*)::int FROM users u WHERE DATE_TRUNC('month', u.created_at AT TIME ZONE 'Africa/Addis_Ababa') = m.month_start) AS new_users,
        (SELECT COUNT(*)::int FROM daycares d WHERE to_jsonb(d)->>'deleted_at' IS NULL AND (d.created_at AT TIME ZONE 'Africa/Addis_Ababa') < m.month_start + INTERVAL '1 month') AS cumulative_daycares
      FROM months m
      ORDER BY m.month_start ASC
    `),
    db.query(`SELECT COUNT(*)::int AS total FROM subscription_payment_intents i WHERE ${CONFIRMED_PAYMENT_SQL}`),
    db.query(`
      SELECT
        i.id,
        i.email,
        i.daycare_id,
        COALESCE(d.name, app.daycare_name, i.email) AS daycare_name,
        COALESCE(NULLIF(i.terms->>'code', ''), d.subscription_plan, 'standard') AS package_code,
        COALESCE(NULLIF(i.terms->>'name', ''), CASE WHEN i.terms->>'code' = 'premium' THEN 'Plus' ELSE 'Standard' END) AS package_name,
        COALESCE(NULLIF(i.terms->>'billing_cycle', ''), 'monthly') AS billing_cycle,
        COALESCE(NULLIF(i.provider, ''), 'manual') AS provider,
        i.payment_reference,
        i.amount::float8 AS amount,
        i.currency,
        i.status,
        CASE WHEN i.application_id IS NOT NULL AND i.daycare_id IS NULL THEN 'onboarding_pending_approval'
             WHEN i.application_id IS NOT NULL THEN 'onboarding'
             WHEN i.subscription_change_id IS NOT NULL THEN 'plan_change'
             ELSE 'renewal' END AS payment_kind,
        COALESCE(i.updated_at, i.created_at) AS confirmed_at,
        i.created_at
      FROM subscription_payment_intents i
      LEFT JOIN daycares d ON d.id = i.daycare_id
      LEFT JOIN daycare_applications app ON app.id = i.application_id
      WHERE ${CONFIRMED_PAYMENT_SQL}
      ORDER BY COALESCE(i.updated_at, i.created_at) DESC, i.id DESC
      LIMIT $1 OFFSET $2
    `, [safeLimit, safeOffset]),
    db.query(`
      SELECT
        d.id,
        d.name,
        d.contact_email,
        d.subscription_plan,
        d.billing_cycle,
        d.subscription_status,
        d.subscription_ends_at,
        (${DAYCARE_PRICE_SQL})::float8 AS renewal_price_etb,
        ROUND((${DAYCARE_MRR_SQL})::numeric, 2)::float8 AS mrr_etb,
        CASE
          WHEN d.subscription_ends_at <= NOW() THEN 'overdue'
          ELSE 'expiring_soon'
        END AS risk_status,
        CEIL(EXTRACT(EPOCH FROM (d.subscription_ends_at - NOW())) / 86400.0)::int AS days_remaining
      FROM daycares d
      WHERE to_jsonb(d)->>'deleted_at' IS NULL
        AND d.status = 'active'
        AND d.subscription_status IN ('active', 'expired')
        AND d.subscription_ends_at IS NOT NULL
        AND d.subscription_ends_at <= NOW() + INTERVAL '5 days'
      ORDER BY d.subscription_ends_at ASC
    `),
  ]);

  const summaryRow = summaryRes.rows[0];
  const mrrRow = mrrRes.rows[0];
  const pendingRow = pendingRes.rows[0];
  const refundedRow = refundedRes.rows[0];
  const atRiskRows = atRiskRes.rows;

  const overdueRows = atRiskRows.filter((r) => r.risk_status === 'overdue');
  const expiringRows = atRiskRows.filter((r) => r.risk_status === 'expiring_soon');

  return {
    currency: 'ETB',
    summary: {
      total_confirmed_etb: summaryRow.total_confirmed_etb,
      confirmed_count: summaryRow.confirmed_count,
      this_month_etb: summaryRow.this_month_etb,
      this_month_count: summaryRow.this_month_count,
      last_month_etb: summaryRow.last_month_etb,
      pending_verification_etb: pendingRow.total_etb,
      pending_verification_count: pendingRow.count,
      refunded_etb: refundedRow.total_etb,
      refunded_count: refundedRow.count,
      active_mrr_etb: mrrRow.active_mrr_etb,
      active_arr_etb: Number((mrrRow.active_mrr_etb * 12).toFixed(2)),
      active_paying_centers: mrrRow.active_paying_centers,
      overdue_count: overdueRows.length,
      overdue_renewal_etb: Number(overdueRows.reduce((s, r) => s + (r.renewal_price_etb || 0), 0).toFixed(2)),
      expiring_soon_count: expiringRows.length,
      expiring_soon_renewal_etb: Number(expiringRows.reduce((s, r) => s + (r.renewal_price_etb || 0), 0).toFixed(2)),
    },
    by_package: byPackageRes.rows,
    by_cycle: byCycleRes.rows,
    by_provider: byProviderRes.rows,
    monthly_trend: trendRes.rows,
    user_monthly_trend: growthRes.rows,
    transactions: txRes.rows,
    transactions_total: txCountRes.rows[0].total,
    at_risk_daycares: atRiskRows,
  };
};

/**
 * Super Admin: List all daycares with child & staff counts and owner info.
 */
const listDaycares = async ({ status, search } = {}) => {
  let sql = `
    SELECT 
      d.id,
      d.name,
      d.business_name,
      d.tin_number,
      d.slug,
      d.logo_url,
      d.contact_email,
      d.contact_phone,
      d.address,
      d.license_number,
      d.license_document_url,
      d.planned_capacity,
      d.operating_hours,
      d.center_description,
      d.status,
      d.subscription_plan,
      d.requested_plan,
      d.trial_ends_at,
      d.billing_cycle,
      d.subscription_status,
      d.subscription_terms,
      d.subscription_started_at,
      d.subscription_ends_at,
      d.max_children,
      d.created_at,
      d.updated_at,
      d.version,
      false AS is_application,
      (SELECT a.id FROM daycare_applications a WHERE a.created_daycare_id = d.id ORDER BY a.id DESC LIMIT 1) AS application_id,
      (SELECT name FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_name,
      (SELECT email FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_email,
      (SELECT phone FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_phone,
      (SELECT status FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_status,
      (SELECT i.id FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_intent_id,
      (SELECT i.payment_reference FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_reference,
      (SELECT i.status FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_status,
      (SELECT i.provider FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_provider,
      (SELECT i.verification FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_verification,
      (SELECT i.amount::float8 FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_amount,
      (SELECT i.currency FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_currency,
      (SELECT i.recipient FROM subscription_payment_intents i WHERE i.daycare_id = d.id ORDER BY i.created_at DESC LIMIT 1) AS payment_recipient,
      (SELECT COUNT(*)::int FROM subscription_payment_attempts a JOIN subscription_payment_intents i ON i.id = a.intent_id WHERE i.daycare_id = d.id AND a.outcome = 'needs_review') AS failed_payment_attempts,
      COALESCE(MAX(c.child_count),0)::int AS children_count,
      COALESCE(MAX(c.active_child_count),0)::int AS active_children_count,
      COUNT(DISTINCT u.id)::int AS staff_count
    FROM daycares d
    LEFT JOIN ${childCountsSource} c ON c.daycare_id = d.id
    LEFT JOIN users u ON u.daycare_id = d.id AND u.role_id IN (1, 2)
  `;

  const params = [];
  const whereClauses = ["to_jsonb(d)->>'deleted_at' IS NULL"];

  if (status && status !== 'all') {
    params.push(status);
    whereClauses.push(`d.status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    whereClauses.push(`(LOWER(d.name) LIKE $${params.length} OR LOWER(d.contact_email) LIKE $${params.length} OR LOWER(COALESCE(d.license_number, '')) LIKE $${params.length})`);
  }

  if (whereClauses.length > 0) {
    sql += ` WHERE ${whereClauses.join(' AND ')}`;
  }

  sql += `
    GROUP BY d.id
    ORDER BY 
      CASE WHEN d.status = 'pending' THEN 0 ELSE 1 END,
      d.created_at DESC
  `;

  const { rows } = await db.query(sql, params);

  // If requesting pending daycares or all, also include pending staged applications
  if (!status || status === 'pending' || status === 'all') {
    const appParams = [];
    let appSql = `
      SELECT 
        id,
        daycare_name AS name,
        business_name,
        tin_number,
        LOWER(REGEXP_REPLACE(daycare_name, '[^a-zA-Z0-9]+', '-', 'g')) AS slug,
        NULL::text AS logo_url,
        contact_email,
        contact_phone,
        COALESCE(address, city_subcity) AS address,
        city_subcity,
        license_number,
        license_document_url,
        planned_capacity,
        operating_hours,
        center_description,
        status,
        requested_plan AS subscription_plan,
        requested_plan,
        NULL::timestamp with time zone AS trial_ends_at,
        COALESCE((SELECT i.terms->>'billing_cycle' FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id), 'monthly') AS billing_cycle,
        'pending' AS subscription_status,
        (SELECT i.terms FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS subscription_terms,
        NULL::timestamp with time zone AS subscription_started_at,
        NULL::timestamp with time zone AS subscription_ends_at,
        COALESCE((SELECT (i.terms->>'max_children')::int FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id), CASE WHEN requested_plan='premium' THEN 150 ELSE 50 END) AS max_children,
        created_at,
        updated_at,
        1 AS version,
        admin_name,
        admin_email,
        admin_phone,
        'pending' AS admin_status,
        0 AS children_count,
        0 AS active_children_count,
        0 AS staff_count,
        true AS is_application,
        id AS application_id,
        (SELECT i.id FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_intent_id,
        (SELECT i.payment_reference FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_reference,
        (SELECT i.status FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_status,
        (SELECT i.provider FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_provider,
        (SELECT i.verification FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_verification,
        (SELECT i.amount::float8 FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_amount,
        (SELECT i.currency FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_currency,
        (SELECT i.recipient FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_recipient,
        (SELECT COUNT(*)::int FROM subscription_payment_attempts a JOIN subscription_payment_intents i ON i.id=a.intent_id WHERE i.application_id=daycare_applications.id AND a.outcome='needs_review') AS failed_payment_attempts
      FROM daycare_applications
      WHERE status = 'pending'
    `;
    if (search && search.trim()) {
      appParams.push(`%${search.trim().toLowerCase()}%`);
      appSql += ` AND (LOWER(daycare_name) LIKE $${appParams.length} OR LOWER(contact_email) LIKE $${appParams.length} OR LOWER(admin_email) LIKE $${appParams.length})`;
    }
    appSql += ` ORDER BY created_at DESC`;
    const appRes = await db.query(appSql, appParams);
    if (status === 'pending') {
      return [...appRes.rows, ...rows];
    }
    rows.unshift(...appRes.rows);
  }

  return rows;
};

/**
 * Super Admin: List daycare applications from staging table.
 */
const listApplications = async ({ status = 'all', search } = {}) => {
  let sql = `
    SELECT id, daycare_name, business_name, tin_number, COALESCE(address, city_subcity) AS city_subcity, contact_email, contact_phone,
           license_number, license_document_url, planned_capacity, operating_hours, center_description,
           admin_name, admin_email, admin_phone,
           requested_plan, status, rejection_reason, created_daycare_id,
           reviewed_by, reviewed_at, created_at, updated_at,
           (SELECT COUNT(*)::int FROM subscription_payment_attempts a JOIN subscription_payment_intents i ON i.id=a.intent_id WHERE i.application_id=daycare_applications.id AND a.outcome='needs_review') AS failed_payment_attempts,
           (SELECT i.id FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_intent_id,
           (SELECT i.terms FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS subscription_terms,
           (SELECT i.payment_reference FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_reference,
           (SELECT i.status FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_status,
           (SELECT i.provider FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_provider,
           (SELECT i.verification FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_verification,
           (SELECT i.amount::float8 FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_amount,
           (SELECT i.currency FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_currency,
           (SELECT i.recipient FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_recipient
    FROM daycare_applications
  `;
  const params = [];
  const whereClauses = [];

  if (status && status !== 'all') {
    params.push(status);
    whereClauses.push(`status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    whereClauses.push(`(LOWER(daycare_name) LIKE $${params.length} OR LOWER(admin_email) LIKE $${params.length} OR LOWER(contact_email) LIKE $${params.length})`);
  }

  if (whereClauses.length > 0) {
    sql += ` WHERE ${whereClauses.join(' AND ')}`;
  }

  sql += ` ORDER BY CASE WHEN status = 'pending' THEN 0 WHEN status = 'approved' THEN 1 ELSE 2 END, created_at DESC`;

  const { rows } = await db.query(sql, params);
  return rows;
};

/**
 * Super Admin: Get single daycare application details.
 */
const getApplicationById = async (id) => {
  const { rows } = await db.query(
    `SELECT id, daycare_name, business_name, tin_number, COALESCE(address, city_subcity) AS city_subcity, contact_email, contact_phone,
            license_number, license_document_url, planned_capacity, operating_hours, center_description,
            admin_name, admin_email, admin_phone,
            requested_plan, status, rejection_reason, created_daycare_id,
            reviewed_by, reviewed_at, created_at, updated_at,
            (SELECT COUNT(*)::int FROM subscription_payment_attempts a JOIN subscription_payment_intents i ON i.id=a.intent_id WHERE i.application_id=daycare_applications.id AND a.outcome='needs_review') AS failed_payment_attempts,
            (SELECT i.id FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_intent_id,
            (SELECT i.terms FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS subscription_terms,
            (SELECT i.payment_reference FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_reference,
            (SELECT i.status FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_status,
            (SELECT i.provider FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_provider,
            (SELECT i.verification FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_verification,
            (SELECT i.amount::float8 FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_amount,
            (SELECT i.currency FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_currency,
            (SELECT i.recipient FROM subscription_payment_intents i WHERE i.application_id=daycare_applications.id) AS payment_recipient
     FROM daycare_applications WHERE id = $1`,
    [id]
  );
  if (!rows[0]) {
    throw Object.assign(new Error('Daycare application not found.'), { statusCode: 404, status: 404 });
  }
  return rows[0];
};

/**
 * Super Admin: Approve staged application atomically.
 * Creates records in 'daycares' and 'users' only upon approval!
 */
async function provisionDaycareFromApplicationLocked(client, { app, payment, actorId, reason }) {
  const terms = { ...(payment.terms || {}) };
  const { catalogFeatures, FEATURE_POLICY_VERSION } = require('./package-features');
  if (
    !['standard', 'premium'].includes(terms.code) ||
    !Number.isInteger(terms.max_children) ||
    terms.max_children < 1 ||
    !['monthly', 'six_month', 'annual'].includes(terms.billing_cycle) ||
    !(Number(terms.price) > 0)
  ) {
    throw Object.assign(new Error('Confirmed payment terms are incomplete or invalid for activation.'), { statusCode: 409 });
  }
  if (!terms.features) {
    terms.features = catalogFeatures(terms.code);
    terms.feature_policy_version = FEATURE_POLICY_VERSION;
  }
  const started = new Date();
  const ends = addBillingPeriod(started, terms.billing_cycle);

  const existingUser = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [app.admin_email.toLowerCase()]);
  if (existingUser.rows.length > 0) {
    throw Object.assign(new Error('An account with this administrator email is already registered.'), { statusCode: 409, status: 409 });
  }

  const baseSlug = slugify(app.daycare_name) || 'daycare';
  let slug = baseSlug;
  const existingSlug = await client.query('SELECT id FROM daycares WHERE slug = $1', [slug]);
  if (existingSlug.rows.length > 0) {
    slug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  const daycareRes = await client.query(
    `INSERT INTO daycares (
      name, business_name, tin_number, slug, contact_email, contact_phone, address, license_number,
      license_document_url, planned_capacity, operating_hours, center_description,
      status, subscription_plan, requested_plan, subscription_status, trial_ends_at, billing_cycle,
      subscription_terms, max_children, subscription_ends_at, subscription_started_at, version
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'active', $13, $13, 'active', NULL, $14, $15, $16, $17, $18, 1)
    RETURNING *`,
    [
      app.daycare_name,
      app.business_name || app.daycare_name,
      app.tin_number || app.license_number,
      slug,
      app.contact_email,
      app.contact_phone,
      app.address || app.city_subcity,
      app.license_number,
      app.license_document_url || null,
      app.planned_capacity || null,
      app.operating_hours || null,
      app.center_description || null,
      terms.code,
      terms.billing_cycle,
      JSON.stringify(terms),
      terms.max_children,
      ends,
      started,
    ]
  );
  const newDaycare = daycareRes.rows[0];
  await client.query(
    "UPDATE subscription_payment_intents SET daycare_id=$2, status='consumed', updated_at=NOW(), version=version+1 WHERE id=$1",
    [payment.id, newDaycare.id]
  );

  const userRes = await client.query(
    `INSERT INTO users (
      name, email, password_hash, phone, role_id, status, daycare_id, profile_complete
    ) VALUES ($1, $2, $3, $4, 1, 'active', $5, true)
    RETURNING id, name, email, role_id, status, daycare_id`,
    [
      app.admin_name,
      app.admin_email.toLowerCase(),
      app.password_hash,
      app.admin_phone,
      newDaycare.id,
    ]
  );
  const newAdmin = userRes.rows[0];

  const updatedAppRes = await client.query(
    `UPDATE daycare_applications
     SET status = 'approved',
         created_daycare_id = $1,
         reviewed_by = $2,
         reviewed_at = NOW(),
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [newDaycare.id, actorId || null, app.id]
  );

  const auditActor = actorId || newAdmin.id;
  await client.query(
    `INSERT INTO subscription_events (daycare_id, actor_id, action, reason, details, request_key)
     VALUES ($1, $2, 'subscription_started', $3, $4, $5)`,
    [newDaycare.id, auditActor, reason, JSON.stringify({
      terms, payment_intent_id: payment.id,
      payment_reference: payment.payment_reference, provider: payment.provider, amount: payment.amount,
      currency: payment.currency, started_at: started, ends_at: ends, auto_approved: !actorId,
    }), `app-approval-${app.id}`]
  );

  await client.query(
    `INSERT INTO audit_logs (actor_id, action, target_table, target_id, daycare_id, metadata)
     VALUES ($1, 'DAYCARE_APPLICATION_APPROVED', 'daycares', $2, $2, $3)`,
    [auditActor, newDaycare.id, JSON.stringify({ application_id: app.id, auto_approved: !actorId })]
  );

  return {
    daycare: newDaycare,
    admin: newAdmin,
    application: updatedAppRes.rows[0],
  };
}

/**
 * Super Admin: Approve staged application atomically (used for Plan B fallback review).
 * Creates records in 'daycares' and 'users' upon payment confirmation & approval.
 */
const approveApplication = async (id, options = {}, actorId) => {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const appRes = await client.query('SELECT * FROM daycare_applications WHERE id = $1 FOR UPDATE', [id]);
    const app = appRes.rows[0];
    if (!app) {
      throw Object.assign(new Error('Daycare application not found.'), { statusCode: 404, status: 404 });
    }
    if (app.status === 'approved' && app.created_daycare_id) {
      const daycare = (await client.query('SELECT * FROM daycares WHERE id=$1', [app.created_daycare_id])).rows[0];
      await client.query('COMMIT');
      return { message: 'Application already approved.', daycare, application: app, replayed: true };
    }
    if (app.status !== 'pending') {
      throw Object.assign(new Error(`Application is no longer pending (current status: ${app.status}).`), { statusCode: 409, status: 409 });
    }

    const payment = (await client.query(`SELECT * FROM subscription_payment_intents
      WHERE application_id=$1 FOR UPDATE`, [id])).rows[0];
    if (!payment || !payment.terms || !payment.payment_reference || payment.daycare_id) {
      throw Object.assign(new Error('A confirmed or pending-verification payment linked to this application is required before approval.'), { statusCode: 409 });
    }

    if (payment.status === 'verification_pending') {
      const checked = Joi.object({
        reason: Joi.string().trim().min(12).max(1000).required(),
        verified_reference: Joi.string().trim().min(4).max(2048).required(),
        evidence_reference: Joi.string().trim().min(4).max(200).required(),
        amount_and_receiver_confirmed: Joi.boolean().valid(true).required(),
      }).validate(options || {}, { allowUnknown: true, stripUnknown: false });
      if (checked.error) {
        throw Object.assign(new Error(checked.error.details[0].message), { statusCode: 422, status: 422 });
      }
      const { claimReferences } = require('./subscription-payments.service');
      await claimReferences(client, payment, [payment.payment_reference, checked.value.verified_reference], 'manual_review');
      await client.query(
        'UPDATE subscription_payment_intents SET review_reason=$2, reviewed_by=$3, updated_at=NOW() WHERE id=$1',
        [payment.id, checked.value.reason, actorId || null]
      );
      await client.query(
        `INSERT INTO audit_logs(actor_id, action, target_table, metadata)
         VALUES($1, 'SUBSCRIPTION_PAYMENT_REVIEWED', 'subscription_payment_intents', $2)`,
        [actorId, JSON.stringify({
          intent_id: payment.id,
          decision: 'approve',
          reason: checked.value.reason,
          provider: payment.provider,
          payment_reference: payment.payment_reference,
          verified_reference: checked.value.verified_reference,
          evidence_reference: checked.value.evidence_reference,
          amount_and_receiver_confirmed: checked.value.amount_and_receiver_confirmed,
          via_application_id: id,
        })]
      );
    } else if (!['verified', 'consumed'].includes(payment.status)) {
      throw Object.assign(new Error('A confirmed payment linked to this application is required before approval.'), { statusCode: 409 });
    }

    const provisioned = await provisionDaycareFromApplicationLocked(client, {
      app,
      payment,
      actorId,
      reason: 'Paid daycare application approved',
    });

    await client.query('COMMIT');
    logger.info(`Daycare application ${id} approved by ${actorId}. Created daycare ${provisioned.daycare.id} and admin ${provisioned.admin.id}`);

    return {
      message: 'Daycare application approved and activated successfully.',
      daycare: provisioned.daycare,
      admin: provisioned.admin,
      application: provisioned.application,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Super Admin: Reject staged application.
 */
const rejectApplication = async (id, reason, actorId) => {
  const note = typeof reason === 'string' ? reason.trim() : '';
  if (note.length < 5 || note.length > 2000) {
    throw Object.assign(new Error('Provide a review reason of at least 5 characters.'), { statusCode: 422, status: 422 });
  }

  const client = await db.connect();
  let rejectedApp;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE daycare_applications
       SET status = 'rejected',
           rejection_reason = $1,
           reviewed_by = $2,
           reviewed_at = NOW(),
           updated_at = NOW()
       WHERE id = $3 AND status = 'pending'
       RETURNING *`,
      [note, actorId || null, id]
    );

    if (!rows[0]) {
      throw Object.assign(new Error('This application is no longer pending review.'), { statusCode: 409, status: 409 });
    }
    rejectedApp = rows[0];

    await client.query(
      `UPDATE subscription_payment_intents
       SET status = 'rejected',
           review_reason = $2,
           reviewed_by = $3,
           version = version + 1,
           updated_at = NOW()
       WHERE application_id = $1 AND status = 'verification_pending'`,
      [id, note, actorId || null]
    );

    if (actorId) {
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, target_table, target_id, metadata)
         VALUES ($1, 'DAYCARE_APPLICATION_REJECTED', 'daycares', $2, $3)`,
        [actorId, id, JSON.stringify({ reason: note })]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  logger.info(`Daycare application ${id} rejected by ${actorId}`);
  return rejectedApp;
};

/**
 * Super Admin: Purge rejected application to prevent database bloat.
 */
const purgeApplication = async (id, actorId) => {
  const evidence = await db.query('SELECT 1 FROM subscription_payment_intents WHERE application_id=$1', [id]);
  if (evidence.rows.length) throw Object.assign(new Error('Paid applications must be retained for payment reconciliation.'), { statusCode: 409 });
  const { rows } = await db.query(
    `DELETE FROM daycare_applications WHERE id = $1 AND status = 'rejected' RETURNING id, daycare_name`,
    [id]
  );
  if (!rows[0]) {
    throw Object.assign(new Error('Only rejected applications can be purged, or application was not found.'), { statusCode: 400, status: 400 });
  }

  if (actorId) {
    await db.query(
      `INSERT INTO audit_logs (actor_id, action, target_table, target_id, metadata)
       VALUES ($1, 'DAYCARE_APPLICATION_PURGED', 'daycares', $2, $3)`,
      [actorId, id, JSON.stringify({ daycare_name: rows[0].daycare_name })]
    );
  }

  return { message: 'Rejected application purged successfully.', purged_id: id };
};

/**
 * Super Admin: Get single daycare detailed breakdown.
 */
const getDaycareById = async (id) => {
  const { rows } = await db.query(
    `SELECT d.*,
            (SELECT name FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_name,
            (SELECT email FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_email,
            (SELECT phone FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_phone,
            (SELECT status FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_status,
            (SELECT created_at FROM users WHERE daycare_id = d.id AND role_id = 1 ORDER BY id ASC LIMIT 1) AS admin_created_at,
            COALESCE(MAX(c.child_count),0)::int AS children_count,
            COALESCE(MAX(c.active_child_count),0)::int AS active_children_count,
            COUNT(DISTINCT u.id)::int AS staff_count,
            COUNT(DISTINCT u.id) FILTER (WHERE u.role_id = 2)::int AS caregiver_count,
            (SELECT COUNT(*)::int FROM users pu WHERE pu.daycare_id = d.id AND pu.role_id = 3) AS parent_count
     FROM daycares d
     LEFT JOIN ${childCountsSource} c ON c.daycare_id = d.id
     LEFT JOIN users u ON u.daycare_id = d.id AND u.role_id IN (1, 2)
     WHERE d.id = $1
     GROUP BY d.id`,
    [id]
  );

  if (!rows[0]) {
    const err = new Error('Daycare center not found.');
    err.status = 404;
    throw err;
  }

  const daycare = rows[0];
  const [appRes, paymentsRes, eventsRes, supportRes] = await Promise.all([
    db.query(
      `SELECT id, daycare_name, business_name, tin_number, city_subcity, address, contact_email, contact_phone,
              license_number, planned_capacity, operating_hours, center_description, admin_name, admin_email,
              admin_phone, requested_plan, status, reviewed_by, reviewed_at, created_at
       FROM daycare_applications
       WHERE created_daycare_id = $1
       ORDER BY id DESC
       LIMIT 1`,
      [id]
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT i.id, i.email, i.terms, i.status, i.amount::float8 AS amount, i.currency, i.recipient,
              i.provider, i.payment_reference, i.verification, i.review_reason, i.created_at, i.updated_at,
              i.expires_at, i.application_id, i.daycare_id,
              (SELECT COUNT(*)::int FROM subscription_payment_attempts a WHERE a.intent_id = i.id AND a.outcome = 'needs_review') AS failed_attempts
       FROM subscription_payment_intents i
       WHERE i.daycare_id = $1
       ORDER BY i.created_at DESC
       LIMIT 10`,
      [id]
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT e.id, e.action, e.reason, e.details, e.created_at,
              COALESCE(u.name, 'System') AS actor_name
       FROM subscription_events e
       LEFT JOIN users u ON u.id = e.actor_id
       WHERE e.daycare_id = $1
       ORDER BY e.id DESC
       LIMIT 15`,
      [id]
    ).catch(() => ({ rows: [] })),
    db.query(
      `SELECT COUNT(*) FILTER (WHERE status IN ('open', 'in_progress'))::int AS open_count,
              COUNT(*)::int AS total_count
       FROM platform_support_messages
       WHERE daycare_id = $1`,
      [id]
    ).catch(() => ({ rows: [{ open_count: 0, total_count: 0 }] })),
  ]);

  const latestPayment = paymentsRes.rows[0] || null;
  const application = appRes.rows[0] || null;

  return {
    ...daycare,
    application_id: application?.id || null,
    application,
    payment_intent_id: latestPayment?.id || null,
    payment_status: latestPayment?.status || null,
    payment_provider: latestPayment?.provider || null,
    payment_reference: latestPayment?.payment_reference || null,
    payment_amount: latestPayment?.amount ?? null,
    payment_currency: latestPayment?.currency || null,
    payment_recipient: latestPayment?.recipient || null,
    payment_verification: latestPayment?.verification || null,
    failed_payment_attempts: latestPayment?.failed_attempts ?? 0,
    payment_intents: paymentsRes.rows,
    subscription_events: eventsRes.rows,
    open_support_messages_count: supportRes.rows[0]?.open_count || 0,
    total_support_messages_count: supportRes.rows[0]?.total_count || 0,
  };
};

/**
 * Super Admin: Approve pending daycare and activate 30-day trial countdown.
 * Automatically delegates to staged applications if id matches an application.
 */
const approveDaycare = async (id, body = {}, actorId) => {
  // 1. Check if id is an application in daycare_applications
  const appCheck = await db.query('SELECT id, status FROM daycare_applications WHERE id = $1', [id]);
  if (appCheck.rows.length > 0 && appCheck.rows[0].status === 'pending') {
    const result = await approveApplication(id, body, actorId);
    return result.daycare;
  }

  // A legacy pending daycare has no application-linked payment evidence and
  // cannot bypass the paid onboarding path.
  throw Object.assign(new Error('Legacy applications require a new paid application before approval.'), { statusCode: 409 });

};

/**
 * Super Admin: Reject a submitted daycare application.
 */
const rejectDaycare = async (id, reason, actorId) => {
  // Check if id is an application in daycare_applications
  const appCheck = await db.query('SELECT id, status FROM daycare_applications WHERE id = $1', [id]);
  if (appCheck.rows.length > 0 && appCheck.rows[0].status === 'pending') {
    return await rejectApplication(id, reason, actorId);
  }

  const note = typeof reason === 'string' ? reason.trim() : '';
  if (note.length < 12 || note.length > 2000) throw Object.assign(new Error('Provide a review reason between 12 and 2000 characters.'), { statusCode: 422 });
  return changeDaycareStatus(id, 'pending', 'rejected', 'DAYCARE_REJECTED', actorId, { reason: note }, true);
};

// A lifecycle transition, account restriction and its evidence must commit together.
async function changeDaycareStatus(id, expected, status, action, actorId, metadata = {}, deactivateAdmin = false) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      "UPDATE daycares SET status=$2,updated_at=NOW() WHERE id=$1 AND status=$3 AND to_jsonb(daycares)->>'deleted_at' IS NULL RETURNING *", [id, status, expected]
    );
    if (!rows[0]) throw Object.assign(new Error(`Daycare is no longer ${expected}. Refresh before trying again.`), { statusCode: 409 });
    if (deactivateAdmin) await client.query("UPDATE users SET status='inactive' WHERE daycare_id=$1 AND role_id=1", [id]);
    await client.query(
      "INSERT INTO audit_logs(actor_id,action,target_table,target_id,daycare_id,metadata) VALUES($1,$2,'daycares',$3,$3,$4)",
      [actorId, action, id, JSON.stringify(metadata)]
    );
    await client.query('COMMIT');
    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

/**
 * Super Admin: Suspend an active daycare center.
 */
const suspendDaycare = async (id, actorId) => {
  return changeDaycareStatus(id, 'active', 'suspended', 'DAYCARE_SUSPENDED', actorId);
};

/**
 * Super Admin: Reactivate a suspended daycare center.
 */
const activateDaycare = async (id, actorId) => {
  return changeDaycareStatus(id, 'suspended', 'active', 'DAYCARE_REACTIVATED', actorId);
};

const deleteDaycare = async (id, body, actorId) => {
  const { value, error } = Joi.object({
    version: Joi.number().integer().min(1).required(),
    confirmation: Joi.string().required(),
    reason: Joi.string().trim().min(12).max(2000).required(),
  }).required().validate(body);
  if (error) throw Object.assign(new Error(error.details[0].message), { statusCode: 422 });
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const center = (await client.query('SELECT * FROM daycares WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (!center) throw Object.assign(new Error('Daycare not found.'), { statusCode: 404 });
    if (value.confirmation !== center.name) throw Object.assign(new Error('Enter the exact daycare name to confirm deletion.'), { statusCode: 422 });
    if (center.deleted_at) { await client.query('COMMIT'); return { message: 'Daycare already deleted.', id: center.id }; }
    if (center.version !== value.version) throw Object.assign(new Error('Daycare changed. Refresh before deleting.'), { statusCode: 409 });
    await client.query("UPDATE daycares SET status='suspended',deleted_at=NOW(),deletion_reason=$2,updated_at=NOW() WHERE id=$1", [id, value.reason]);
    await client.query(`INSERT INTO audit_logs(actor_id,action,target_table,target_id,daycare_id,metadata)
      VALUES($1,'DAYCARE_DELETED','daycares',$2,$2,$3)`,
      [actorId, id, JSON.stringify({ name: center.name, reason: value.reason, previous_status: center.status, history_retained: true })]);
    await client.query('COMMIT');
    return { message: 'Daycare deleted. Account access is blocked; historical records are retained.', id: center.id };
  } catch (err) { await client.query('ROLLBACK'); throw err; }
  finally { client.release(); }
};

/**
 * Global Platform Broadcast Banner management.
 */
const getBroadcast = () => globalBroadcast;

const setBroadcast = ({ message, level = 'info', active = true }, actorId) => {
  globalBroadcast = {
    message: message ? message.trim() : '',
    level: ['info', 'warning', 'alert'].includes(level) ? level : 'info',
    active: Boolean(active && message && message.trim()),
    updated_at: new Date().toISOString(),
  };
  logger.info(`Platform broadcast updated by user ${actorId}: "${globalBroadcast.message}" [${globalBroadcast.active ? 'ACTIVE' : 'INACTIVE'}]`);
  return globalBroadcast;
};

/**
 * Super Admin: List accounts across all daycares (read-only directory).
 * Privacy Rule: Shows only administrative accounts (Daycare Admin & Super Admin) with assigned daycares.
 * Individual parent and caregiver records are strictly tenant-isolated and omitted.
 */
const listUsers = async ({ search, role, daycareId, limit = 50, offset = 0 } = {}) => {
  let sql = `
    SELECT 
      u.id,
      u.name,
      u.email,
      u.status,
      u.created_at,
      r.name AS role,
      d.id AS daycare_id,
      d.name AS daycare_name
    FROM users u
    LEFT JOIN roles r ON r.id = u.role_id
    LEFT JOIN daycares d ON d.id = u.daycare_id
  `;
  const params = [];
  const whereClauses = [];

  // Strictly enforce administrator scope for platform governance
  whereClauses.push("r.name IN ('admin', 'super_admin')");

  if (role && role !== 'all' && ['admin', 'super_admin'].includes(role)) {
    params.push(role);
    whereClauses.push(`r.name = $${params.length}`);
  }

  if (daycareId) {
    params.push(daycareId);
    whereClauses.push(`u.daycare_id = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    whereClauses.push(`(LOWER(u.name) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length} OR LOWER(COALESCE(d.name, '')) LIKE $${params.length})`);
  }

  if (whereClauses.length > 0) {
    sql += ` WHERE ${whereClauses.join(' AND ')}`;
  }

  const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const pageOffset = Math.max(0, parseInt(offset, 10) || 0);
  const { rows: [count] } = await db.query(`SELECT COUNT(*)::int AS total FROM (${sql}) directory`, params);
  sql += ` ORDER BY u.created_at DESC, u.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(pageSize, pageOffset);

  const { rows } = await db.query(sql, params);
  return { data: rows, total: count.total, limit: pageSize, offset: pageOffset };
};

/**
 * Super Admin: List platform-wide audit logs.
 * Privacy Rule: Filters exclusively for platform & daycare governance events (daycare registration,
 * status changes, subscription payments, renewals, cancellations, offboarding).
 * Classroom-level events, child observations, and parent communications are omitted.
 */
const listAuditLogs = async ({ limit = 50, offset = 0 } = {}) => {
  const sql = `
    SELECT 
      a.id,
      a.actor_id,
      a.action,
      a.target_table,
      a.target_id,
      a.metadata,
      a.created_at,
      a.daycare_id,
      u.name AS actor_name,
      u.email AS actor_email,
      d.name AS daycare_name
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.actor_id
    LEFT JOIN daycares d ON d.id = a.daycare_id
    WHERE (
      a.target_table IN ('daycares', 'subscriptions', 'subscription_payments', 'subscription_payment_intents', 'subscription_package_changes', 'daycare_applications', 'platform_support_messages')
      OR a.action ILIKE '%daycare%'
      OR a.action ILIKE '%subscription%'
      OR a.action ILIKE '%payment%'
      OR a.action ILIKE '%package%'
      OR a.action ILIKE '%support%'
      OR a.action ILIKE '%offboard%'
      OR a.action ILIKE '%export%'
    )
    AND a.target_table NOT IN ('attendance', 'reports', 'daily_reports', 'messages', 'diaper_logs', 'meal_logs', 'nap_logs', 'children')
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT $1 OFFSET $2
  `;
  const { rows } = await db.query(sql, [Number(limit) || 50, Number(offset) || 0]);
  return rows;
};

/**
 * Super Admin: System health diagnostics.
 */
const getSystemHealth = async () => {
  const start = Date.now();
  await db.query('SELECT 1');
  const dbLatencyMs = Date.now() - start;

  const uptimeSeconds = Math.floor(process.uptime());

  const [dbSizeRes, tableCountsRes] = await Promise.all([
    db.query(`SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size`),
    db.query(`
      SELECT 
        (SELECT COUNT(*) FROM daycares) AS daycares_count,
        (SELECT COUNT(*) FROM users) AS users_count,
        (SELECT COALESCE(SUM(child_count),0) FROM ${childCountsSource} counts) AS children_count,
        (SELECT COUNT(*) FROM audit_logs) AS audit_count
    `),
  ]);

  return {
    status: 'healthy',
    db_connected: true,
    db_latency_ms: dbLatencyMs,
    db_size: dbSizeRes.rows[0]?.db_size || 'N/A',
    uptime_seconds: uptimeSeconds,
    node_version: process.version,
    environment: process.env.NODE_ENV || 'development',
    table_counts: tableCountsRes.rows[0],
    security_isolation: {
      tenant_isolation: 'Tenant policies configured; this endpoint does not run isolation acceptance tests',
      rbac_enforced: true,
      jwt_state_revocation: true,
      pickup_biometrics: 'Device integration unavailable; approved manual verification only',
    },
  };
};

/**
 * Export complete daycare archive (GDPR / Data Portability / Offboarding).
 * Daycare admins can download their full dataset (daycare profile, staff, children, guardians, invoices, payments).
 */
const exportDaycareData = async (daycareId) => {
  const runScoped = async () => {
    const tenantDb = configuredDb;
    const [daycareRes, staffRes, childrenRes, guardiansRes, invoicesRes, paymentsRes] = await Promise.all([
      db.query(
        `SELECT id, name, slug, address, contact_phone, contact_phone AS phone, contact_email, license_number, subscription_plan, subscription_status, subscription_ends_at, created_at
         FROM daycares WHERE id = $1`,
        [daycareId]
      ),
      tenantDb.query(
        `SELECT u.id, u.name, u.email, u.phone, r.name AS role, u.status, u.created_at
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.daycare_id = $1 AND r.name IN ('admin', 'caregiver')
         ORDER BY r.name, u.name`,
        [daycareId]
      ),
      tenantDb.query(
        `SELECT c.id, c.full_name, c.dob, c.dob AS date_of_birth, c.gender, c.enrollment_status, c.created_at
         FROM children c
         WHERE c.daycare_id = $1
         ORDER BY c.enrollment_status, c.full_name`,
        [daycareId]
      ),
      tenantDb.query(
        `SELECT DISTINCT u.id, u.name, u.email, u.phone, gl.relationship, gl.pickup_authorized, c.full_name AS child_name, c.id AS child_id
         FROM guardian_links gl
         JOIN users u ON u.id = gl.user_id
         JOIN children c ON c.id = gl.child_id
         WHERE c.daycare_id = $1
         ORDER BY u.name`,
        [daycareId]
      ),
      tenantDb.query(
        `SELECT ci.id, ci.child_id, c.full_name AS child_name, ci.title, ci.invoice_type, ci.billing_period, ci.amount, ci.amount_paid, ci.status, ci.due_date, ci.created_at
         FROM child_invoices ci
         LEFT JOIN children c ON c.id = ci.child_id
         WHERE ci.daycare_id = $1
         ORDER BY ci.created_at DESC`,
        [daycareId]
      ).catch(() => ({ rows: [] })),
      tenantDb.query(
        `SELECT cp.id, cp.invoice_id, ci.child_id, c.full_name AS child_name, cp.amount_paid AS amount, cp.payment_method, cp.reference_code, cp.receipt_number, cp.verified_at, cp.created_at
         FROM child_payments cp
         LEFT JOIN child_invoices ci ON ci.id = cp.invoice_id
         LEFT JOIN children c ON c.id = ci.child_id
         WHERE cp.daycare_id = $1
         ORDER BY cp.created_at DESC`,
        [daycareId]
      ).catch(() => ({ rows: [] }))
    ]);

    const daycare = daycareRes.rows[0];
    if (!daycare) {
      const err = new Error('Daycare not found');
      err.statusCode = 404;
      throw err;
    }

    const childIds = childrenRes.rows.map(c => c.id);
    let contactsByChild = new Map();
    let careByChild = new Map();
    if (childIds.length > 0) {
      const [ecRes, ciRes] = await Promise.all([
        tenantDb.query(`SELECT child_id, name, relationship, phone FROM emergency_contacts WHERE child_id = ANY($1::int[]) ORDER BY id`, [childIds]).catch(() => ({ rows: [] })),
        tenantDb.query(`SELECT child_id, category, instruction_text FROM care_instructions WHERE child_id = ANY($1::int[]) ORDER BY id`, [childIds]).catch(() => ({ rows: [] })),
      ]);
      for (const row of ecRes.rows) {
        if (!contactsByChild.has(row.child_id)) contactsByChild.set(row.child_id, []);
        contactsByChild.get(row.child_id).push(row);
      }
      for (const row of ciRes.rows) {
        if (!careByChild.has(row.child_id)) careByChild.set(row.child_id, []);
        careByChild.get(row.child_id).push(row);
      }
    }

    const enrichedChildren = childrenRes.rows.map(c => {
      const contacts = contactsByChild.get(c.id) || [];
      const care = careByChild.get(c.id) || [];
      const allergies = care.filter(x => x.category === 'allergy').map(x => x.instruction_text).join('; ');
      const medicalNotes = care.filter(x => x.category !== 'allergy').map(x => x.instruction_text).join('; ');
      const primaryContact = contacts[0] || null;
      return {
        ...c,
        emergency_contacts: contacts,
        care_instructions: care,
        emergency_contact_name: primaryContact?.name || null,
        emergency_contact_phone: primaryContact?.phone || null,
        allergies: allergies || null,
        medical_conditions: medicalNotes || null,
      };
    });

    return {
      exported_at: new Date().toISOString(),
      daycare,
      staff: staffRes.rows,
      children: enrichedChildren,
      guardians: guardiansRes.rows,
      financials: {
        invoices: invoicesRes.rows,
        payments: paymentsRes.rows,
        total_invoiced: invoicesRes.rows.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0),
        total_received: paymentsRes.rows.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0),
      }
    };
  };

  return typeof configuredDb.withTenant === 'function'
    ? configuredDb.withTenant(daycareId, runScoped)
    : runScoped();
};

/**
 * Cancel daycare subscription with strict pre-check & offboarding audit event.
 */
const cancelDaycareSubscription = async (daycareId, actorId, reason = '', options = {}) => {
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length < 12) {
    throw Object.assign(new Error('Please enter a reason of at least 12 characters.'), { statusCode: 422 });
  }
  const client = await db.connect();
  let updated;
  try {
    await client.query('BEGIN');
    const row = (await client.query('SELECT * FROM daycares WHERE id = $1 FOR UPDATE', [daycareId])).rows[0];
    if (!row || row.deleted_at) {
      throw Object.assign(new Error('Daycare not found'), { statusCode: 404 });
    }
    if (options.version !== undefined && options.version !== null && row.version !== Number(options.version)) {
      throw Object.assign(new Error('Subscription changed in another view. Refresh before saving.'), { statusCode: 409 });
    }
    if (row.subscription_status === 'cancelled') {
      throw Object.assign(new Error('Subscription is already cancelled'), { statusCode: 409 });
    }
    const openChange = (await client.query(
      "SELECT 1 FROM subscription_package_changes WHERE daycare_id=$1 AND status IN ('awaiting_payment','paid','blocked') LIMIT 1 FOR SHARE",
      [daycareId]
    )).rows[0];
    if (openChange) {
      throw Object.assign(new Error('Resolve or cancel your scheduled package change before cancelling renewal.'), { statusCode: 409 });
    }
    const conflictingPayment = (await client.query(
      "SELECT 1 FROM subscription_payment_intents WHERE daycare_id=$1 AND status IN ('pending','verification_pending') LIMIT 1",
      [daycareId]
    )).rows[0];
    if (conflictingPayment) {
      throw Object.assign(new Error('Complete, cancel, or resolve your active renewal payment session before cancelling.'), { statusCode: 409 });
    }

    updated = (await client.query(
      `UPDATE daycares SET subscription_status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [daycareId]
    )).rows[0];

    const requestKey = (typeof options.request_key === 'string' && options.request_key.trim())
      ? options.request_key.trim().slice(0, 100)
      : `cancel_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    await client.query(
      `INSERT INTO subscription_events (daycare_id, actor_id, action, reason, details, request_key)
       VALUES ($1, $2, 'cancel', $3, $4, $5)`,
      [
        daycareId,
        actorId,
        cleanReason,
        JSON.stringify({
          cancelled_by: 'daycare_admin',
          at: new Date(),
          before: { plan: row.subscription_plan, status: row.subscription_status, subscription_ends_at: row.subscription_ends_at },
          after: { plan: updated.subscription_plan, status: updated.subscription_status, subscription_ends_at: updated.subscription_ends_at },
        }),
        requestKey,
      ]
    );
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, target_table, target_id, daycare_id, metadata)
       VALUES ($1, 'SUBSCRIPTION_CANCEL', 'daycares', $2, $2, $3)`,
      [actorId, daycareId, JSON.stringify({ reason: cleanReason, cancelled_at: new Date() })]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return {
    success: true,
    daycare: updated,
    message: 'Subscription successfully cancelled. Your access remains active until the end of your current paid period.',
  };
};

/**
 * Resume a cancelled daycare subscription while still within its active paid period.
 */
const resumeDaycareSubscription = async (daycareId, actorId, reason = '', options = {}) => {
  const cleanReason = typeof reason === 'string' && reason.trim().length >= 12
    ? reason.trim()
    : 'Resumed auto-renewal by daycare administrator';
  const client = await db.connect();
  let updated;
  try {
    await client.query('BEGIN');
    const row = (await client.query('SELECT * FROM daycares WHERE id = $1 FOR UPDATE', [daycareId])).rows[0];
    if (!row || row.deleted_at) {
      throw Object.assign(new Error('Daycare not found'), { statusCode: 404 });
    }
    if (options.version !== undefined && options.version !== null && row.version !== Number(options.version)) {
      throw Object.assign(new Error('Subscription changed in another view. Refresh before saving.'), { statusCode: 409 });
    }
    if (row.subscription_status !== 'cancelled') {
      throw Object.assign(new Error('Only a cancelled subscription can be resumed.'), { statusCode: 409 });
    }
    if (!row.subscription_ends_at || Date.parse(row.subscription_ends_at) <= Date.now()) {
      throw Object.assign(new Error('Cannot resume an expired subscription. Renew to restore access.'), { statusCode: 409 });
    }

    updated = (await client.query(
      `UPDATE daycares SET subscription_status = 'active', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [daycareId]
    )).rows[0];

    const requestKey = (typeof options.request_key === 'string' && options.request_key.trim())
      ? options.request_key.trim().slice(0, 100)
      : `resume_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    await client.query(
      `INSERT INTO subscription_events (daycare_id, actor_id, action, reason, details, request_key)
       VALUES ($1, $2, 'resume', $3, $4, $5)`,
      [
        daycareId,
        actorId,
        cleanReason,
        JSON.stringify({
          resumed_by: 'daycare_admin',
          at: new Date(),
          before: { plan: row.subscription_plan, status: row.subscription_status, subscription_ends_at: row.subscription_ends_at },
          after: { plan: updated.subscription_plan, status: updated.subscription_status, subscription_ends_at: updated.subscription_ends_at },
        }),
        requestKey,
      ]
    );
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, target_table, target_id, daycare_id, metadata)
       VALUES ($1, 'SUBSCRIPTION_RESUME', 'daycares', $2, $2, $3)`,
      [actorId, daycareId, JSON.stringify({ reason: cleanReason, resumed_at: new Date() })]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return {
    success: true,
    daycare: updated,
    message: 'Subscription resumed. Renewal and package changes are unlocked again.',
  };
};

const SUPPORT_CATEGORIES = [
  'failed_payment',
  'manual_verification',
  'refund_request',
  'registration_help',
  'subscription_billing',
  'general',
];

const SUPPORT_STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

/**
 * Public or authenticated user: Submit a contact/support inquiry to the Platform Super Admin.
 * Covers failed transactions, manual verification escalations, refunds, registration help, and billing.
 */
const submitSupportMessage = async (data, actor = null) => {
  const schema = Joi.object({
    category: Joi.string().valid(...SUPPORT_CATEGORIES).default('general'),
    senderName: Joi.string().trim().min(2).max(200).optional(),
    sender_name: Joi.string().trim().min(2).max(200).optional(),
    senderEmail: Joi.string().trim().email({ tlds: { allow: false } }).max(255).optional(),
    sender_email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).optional(),
    senderPhone: Joi.string().trim().max(50).allow('', null).optional(),
    sender_phone: Joi.string().trim().max(50).allow('', null).optional(),
    daycareName: Joi.string().trim().max(200).allow('', null).optional(),
    daycare_name: Joi.string().trim().max(200).allow('', null).optional(),
    daycareId: Joi.number().integer().positive().allow(null).optional(),
    daycare_id: Joi.number().integer().positive().allow(null).optional(),
    applicationId: Joi.number().integer().positive().allow(null).optional(),
    application_id: Joi.number().integer().positive().allow(null).optional(),
    paymentIntentId: Joi.string().guid().allow('', null).optional(),
    payment_intent_id: Joi.string().guid().allow('', null).optional(),
    paymentReference: Joi.string().trim().max(255).allow('', null).optional(),
    payment_reference: Joi.string().trim().max(255).allow('', null).optional(),
    subject: Joi.string().trim().min(3).max(250).required(),
    message: Joi.string().trim().min(10).max(4000).required(),
    sourcePage: Joi.string().trim().max(120).allow('', null).optional(),
    source_page: Joi.string().trim().max(120).allow('', null).optional(),
    metadata: Joi.object().max(25).optional(),
  });

  const checked = schema.validate(data || {}, { allowUnknown: false, stripUnknown: true });
  if (checked.error) {
    throw Object.assign(new Error(checked.error.details[0].message), { statusCode: 422, status: 422 });
  }
  const v = checked.value;
  const senderName = (v.senderName || v.sender_name || actor?.name || '').trim();
  const senderEmail = (v.senderEmail || v.sender_email || actor?.email || '').trim().toLowerCase();
  const senderPhone = (v.senderPhone || v.sender_phone || actor?.phone || '').trim() || null;
  let daycareName = (v.daycareName || v.daycare_name || '').trim() || null;
  const rawDaycareId = actor?.daycare_id || v.daycareId || v.daycare_id || null;
  const rawAppId = v.applicationId || v.application_id || null;
  const rawIntentId = (v.paymentIntentId || v.payment_intent_id || '').trim() || null;
  const paymentReference = (v.paymentReference || v.payment_reference || '').trim() || null;
  const sourcePage = (v.sourcePage || v.source_page || '').trim() || null;

  if (senderName.length < 2) {
    throw Object.assign(new Error('Your name is required (at least 2 characters).'), { statusCode: 422, status: 422 });
  }
  if (!senderEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
    throw Object.assign(new Error('A valid contact email address is required.'), { statusCode: 422, status: 422 });
  }

  let verifiedDaycareId = null;
  if (rawDaycareId) {
    const dcRes = await db.query('SELECT id, name FROM daycares WHERE id = $1', [rawDaycareId]);
    if (dcRes.rows[0]) {
      verifiedDaycareId = dcRes.rows[0].id;
      if (!daycareName) daycareName = dcRes.rows[0].name;
    }
  }

  let verifiedAppId = null;
  if (rawAppId) {
    const appRes = await db.query('SELECT id, daycare_name FROM daycare_applications WHERE id = $1', [rawAppId]);
    if (appRes.rows[0]) {
      verifiedAppId = appRes.rows[0].id;
      if (!daycareName) daycareName = appRes.rows[0].daycare_name;
    }
  }

  let verifiedIntentId = null;
  if (rawIntentId) {
    const intentRes = await db.query(
      'SELECT id, daycare_id, application_id, payment_reference FROM subscription_payment_intents WHERE id = $1',
      [rawIntentId]
    );
    if (intentRes.rows[0]) {
      verifiedIntentId = intentRes.rows[0].id;
      if (!verifiedDaycareId && intentRes.rows[0].daycare_id) {
        verifiedDaycareId = intentRes.rows[0].daycare_id;
      }
      if (!verifiedAppId && intentRes.rows[0].application_id) {
        verifiedAppId = intentRes.rows[0].application_id;
      }
    }
  }

  const safeMeta = {
    ...(v.metadata || {}),
    submitted_by_role: actor?.role || 'public',
    submitted_by_user_id: actor?.id || null,
  };

  const { rows } = await db.query(
    `INSERT INTO platform_support_messages (
      category, status, sender_name, sender_email, sender_phone,
      daycare_name, daycare_id, application_id, payment_intent_id, payment_reference,
      subject, message, source_page, metadata
    ) VALUES ($1, 'open', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    RETURNING id, category, status, sender_name, sender_email, sender_phone, daycare_name,
              daycare_id, application_id, payment_intent_id, payment_reference, subject, source_page, created_at`,
    [
      v.category,
      senderName,
      senderEmail,
      senderPhone,
      daycareName,
      verifiedDaycareId,
      verifiedAppId,
      verifiedIntentId,
      paymentReference,
      v.subject.trim(),
      v.message.trim(),
      sourcePage,
      JSON.stringify(safeMeta),
    ]
  );

  const created = rows[0];
  logger.info(`Platform support inquiry #${created.id} received [${created.category}] from ${created.sender_email}`);
  return {
    ...created,
    reference_code: `SUP-${created.id}`,
    confirmation: 'Your message has been sent to the Ankelba Platform Administrator.',
  };
};

/**
 * Super Admin: List support/contact messages across the platform.
 */
const listSupportMessages = async ({ status = 'all', category = 'all', search = '', daycareId, limit = 50, offset = 0 } = {}) => {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  const params = [];
  const whereClauses = [];

  if (status && status !== 'all' && SUPPORT_STATUSES.includes(status)) {
    params.push(status);
    whereClauses.push(`m.status = $${params.length}`);
  }
  if (category && category !== 'all' && SUPPORT_CATEGORIES.includes(category)) {
    params.push(category);
    whereClauses.push(`m.category = $${params.length}`);
  }
  if (daycareId) {
    params.push(Number(daycareId));
    whereClauses.push(`m.daycare_id = $${params.length}`);
  }
  if (search && String(search).trim()) {
    const cleanSearch = String(search).trim().toLowerCase().replace(/[\\%_]/g, '\\$&');
    params.push(`%${cleanSearch}%`);
    whereClauses.push(`(
      LOWER(m.sender_name) LIKE $${params.length} ESCAPE '\\'
      OR LOWER(m.sender_email) LIKE $${params.length} ESCAPE '\\'
      OR LOWER(COALESCE(m.daycare_name, '')) LIKE $${params.length} ESCAPE '\\'
      OR LOWER(COALESCE(m.payment_reference, '')) LIKE $${params.length} ESCAPE '\\'
      OR LOWER(m.subject) LIKE $${params.length} ESCAPE '\\'
      OR LOWER(m.message) LIKE $${params.length} ESCAPE '\\'
      OR m.id::text LIKE $${params.length} ESCAPE '\\'
    )`);
  }

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const countParams = [...params];
  params.push(safeLimit, safeOffset);

  const [listRes, totalRes, countsRes] = await Promise.all([
    db.query(
      `SELECT m.*,
              d.name AS linked_daycare_name,
              d.slug AS linked_daycare_slug,
              d.status AS linked_daycare_status,
              a.daycare_name AS linked_application_name,
              a.status AS linked_application_status,
              i.status AS payment_intent_status,
              i.provider AS payment_intent_provider,
              i.amount::float8 AS payment_intent_amount,
              i.currency AS payment_intent_currency,
              u.name AS reviewed_by_name
       FROM platform_support_messages m
       LEFT JOIN daycares d ON d.id = m.daycare_id
       LEFT JOIN daycare_applications a ON a.id = m.application_id
       LEFT JOIN subscription_payment_intents i ON i.id = m.payment_intent_id
       LEFT JOIN users u ON u.id = m.reviewed_by
       ${whereSql}
       ORDER BY
         CASE m.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'resolved' THEN 2 ELSE 3 END,
         m.created_at DESC,
         m.id DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    ),
    db.query(`SELECT COUNT(*)::int AS total FROM platform_support_messages m ${whereSql}`, countParams),
    db.query(`
      SELECT
        COUNT(*)::int AS all_count,
        COUNT(*) FILTER (WHERE status = 'open')::int AS open_count,
        COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_count,
        COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_count,
        COUNT(*) FILTER (WHERE status = 'closed')::int AS closed_count
      FROM platform_support_messages
    `),
  ]);

  const counts = countsRes.rows[0] || { all_count: 0, open_count: 0, in_progress_count: 0, resolved_count: 0, closed_count: 0 };
  return {
    items: listRes.rows,
    total: totalRes.rows[0]?.total || 0,
    limit: safeLimit,
    offset: safeOffset,
    counts: {
      all: counts.all_count,
      open: counts.open_count,
      in_progress: counts.in_progress_count,
      resolved: counts.resolved_count,
      closed: counts.closed_count,
    },
  };
};

/**
 * Super Admin: Update support message status and internal resolution notes.
 */
const updateSupportMessage = async (id, body, actorId) => {
  const schema = Joi.object({
    status: Joi.string().valid(...SUPPORT_STATUSES).required(),
    admin_notes: Joi.string().trim().max(2000).allow('', null).optional(),
    version: Joi.number().integer().min(1).optional(),
  });
  const checked = schema.validate(body || {}, { allowUnknown: false, stripUnknown: true });
  if (checked.error) {
    throw Object.assign(new Error(checked.error.details[0].message), { statusCode: 422, status: 422 });
  }
  const v = checked.value;
  const cleanNotes = typeof v.admin_notes === 'string' ? v.admin_notes.trim() || null : undefined;

  const client = await db.connect();
  let updated;
  try {
    await client.query('BEGIN');
    const existing = (await client.query('SELECT * FROM platform_support_messages WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!existing) {
      throw Object.assign(new Error('Support message not found.'), { statusCode: 404, status: 404 });
    }
    if (v.version !== undefined && existing.version !== v.version) {
      throw Object.assign(new Error('This inquiry changed in another view. Refresh and try again.'), { statusCode: 409, status: 409 });
    }

    const nextNotes = cleanNotes !== undefined ? cleanNotes : existing.admin_notes;
    const isFinished = v.status === 'resolved' || v.status === 'closed';
    const res = await client.query(
      `UPDATE platform_support_messages
       SET status = $2,
           admin_notes = $3,
           reviewed_by = $4,
           reviewed_at = COALESCE(reviewed_at, NOW()),
           resolved_at = CASE WHEN $5::boolean THEN COALESCE(resolved_at, NOW()) ELSE NULL END,
           version = version + 1,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, v.status, nextNotes, actorId || null, isFinished]
    );
    updated = res.rows[0];

    const numericId = Number(updated.id);
    const safeTargetId = Number.isSafeInteger(numericId) && numericId <= 2147483647 ? numericId : null;
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, target_table, target_id, daycare_id, metadata)
       VALUES ($1, 'SUPPORT_MESSAGE_UPDATED', 'platform_support_messages', $2, NULL, $3)`,
      [
        actorId,
        safeTargetId,
        JSON.stringify({
          support_message_id: String(updated.id),
          category: updated.category,
          previous_status: existing.status,
          status: updated.status,
          sender_email: updated.sender_email,
          payment_reference: updated.payment_reference || null,
        }),
      ]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return updated;
};

module.exports = {
  registerDaycare,
  getPlatformStats,
  getPlatformRevenue,
  listDaycares,
  getDaycareById,
  approveDaycare,
  rejectDaycare,
  suspendDaycare,
  activateDaycare,
  deleteDaycare,

  listApplications,
  getApplicationById,
  approveApplication,
  rejectApplication,
  purgeApplication,

  getBroadcast,
  setBroadcast,
  listUsers,
  listAuditLogs,
  getSystemHealth,
  exportDaycareData,
  cancelDaycareSubscription,
  resumeDaycareSubscription,

  submitSupportMessage,
  listSupportMessages,
  updateSupportMessage,
};
