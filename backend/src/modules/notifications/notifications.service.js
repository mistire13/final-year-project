'use strict';
/**
 * src/modules/notifications/notifications.service.js
 * Aggregated Notifications Inbox Service — §8.7, §8.10, §8.6
 * Computes badge counts and aggregates recent items for navigation headers.
 */
const db = require('../../config/db');
const { listAlerts, listAnnouncements } = require('../communication/communication.service');
const { subscriptionAlertOf } = require('../saas/package-features');

const getNotifications = async (user) => {
  if (!user?.daycare_id || !['admin', 'caregiver', 'parent'].includes(user.role)) {
    throw Object.assign(new Error('Daycare account required'), { statusCode: 403 });
  }
  const userId = user.id;
  const userRole = user.role;

  // 1. Unread direct messages
  const { rows: unreadMsgRows } = await db.query(
    `SELECT COUNT(*)::int AS count
     FROM messages
     WHERE recipient_id = $1 AND daycare_id = $2 AND read_at IS NULL`,
    [userId, user.daycare_id]
  );
  const unreadMessagesCount = unreadMsgRows[0]?.count || 0;

  // Recent unread messages (up to 5)
  const { rows: recentMessages } = await db.query(
    `SELECT m.id, m.sender_id, m.push_event_type, u.name AS sender_name, m.subject, m.body, m.created_at
     FROM messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.recipient_id = $1 AND m.daycare_id = $2 AND m.read_at IS NULL
     ORDER BY m.created_at DESC
     LIMIT 5`,
    [userId, user.daycare_id]
  );

  // Use the same tenant and audience policy as the alerts endpoint.
  const { data: alerts } = await listAlerts(user);
  const {rows:[settings]}=await db.query("SELECT COALESCE(to_jsonb(u)->'ui_preferences'->'read_alert_ids','[]'::jsonb) AS read_alert_ids, COALESCE(to_jsonb(u)->'ui_preferences'->'read_announcement_ids','[]'::jsonb) AS read_announcement_ids, COALESCE(to_jsonb(u)->'ui_preferences'->'read_pickup_ids','[]'::jsonb) AS read_pickup_ids FROM users u WHERE id=$1 AND daycare_id=$2",[user.id,user.daycare_id]);
  const unreadAlerts=alerts.filter(item=>!(settings?.read_alert_ids||[]).includes(item.id));
  const activeAlertsCount = unreadAlerts.length;
  const recentAlerts = unreadAlerts.slice(0, 20);

  // 2b. Center Announcements (FR-COM-02, FR-COM-04)
  const { data: announcements } = await listAnnouncements({}, user);
  const readAnnIds = settings?.read_announcement_ids || [];
  const unreadAnnouncements = announcements.filter(item => !readAnnIds.includes(item.id));
  const unreadAnnouncementsCount = unreadAnnouncements.length;
  const recentAnnouncements = unreadAnnouncements.slice(0, 10);

  let unnotifiedHealthCount = 0;
  let unpaidOrdersCount = 0;
  let unreadPickups = [];
  let pickupRequests = [];
  let billingNotices = [];
  let subscriptionAlert = null;

  // 3. Role-specific items
  if (userRole === 'admin' || userRole === 'caregiver') {
    // Unnotified health/incident records (FR-HIR-04)
    const { rows: healthRows } = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM health_records h
       JOIN children c ON c.id = h.child_id AND c.daycare_id = h.daycare_id
       WHERE h.parent_notified = FALSE AND h.daycare_id = $1
         AND ($2::text = 'admin' OR c.caregiver_id = $3)`,
      [user.daycare_id, userRole, userId]
    );
    unnotifiedHealthCount = healthRows[0]?.count || 0;
  }

  if (userRole === 'admin') {
    const controlPool = db.control || db;
    const { rows: daycareRows } = await controlPool.query(
      `SELECT id, status, subscription_plan, subscription_status, subscription_ends_at, to_jsonb(d)->>'deleted_at' AS deleted_at
       FROM daycares d
       WHERE id = $1`,
      [user.daycare_id]
    );
    subscriptionAlert = subscriptionAlertOf(daycareRows[0]);
  }

  if (userRole === 'parent') {
    // Unpaid orders for this parent
    const { rows: orderRows } = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM orders
       WHERE parent_id = $1 AND daycare_id = $2 AND payment_status = 'unpaid' AND order_status != 'cancelled'`,
      [userId, user.daycare_id]
    );
    unpaidOrdersCount = orderRows[0]?.count || 0;

    ({ rows: pickupRequests } = await db.query(
      `SELECT pg.id, pg.child_id, pg.name, c.full_name AS child_name, pg.status
       FROM pickup_guardians pg JOIN children c ON c.id=pg.child_id AND c.daycare_id=pg.daycare_id
       JOIN guardian_links gl ON gl.child_id=c.id AND gl.daycare_id=c.daycare_id
       WHERE gl.user_id=$1 AND gl.can_review_pickups AND pg.daycare_id=$2 AND (pg.status='pending' OR
         (pg.status='revoked' AND pg.reviewed_at > NOW() - INTERVAL '7 days'))
       ORDER BY pg.created_at DESC`, [userId, user.daycare_id]));
    // Recent child pickup notifications (last 7 days) so parents see pickups even without FCM
    const readPickupIds = settings?.read_pickup_ids || [];
    const { rows: pickupRows } = await db.query(
      `SELECT a.id, a.child_id, c.full_name AS child_name, a.event_time,
              COALESCE(gu.name, pg.name) AS picked_up_by_name,
              COALESCE(gl_g.relationship, pg.relationship, 'Authorized Guardian') AS pickup_relationship,
              gve.method AS checkout_method
       FROM attendance a
       JOIN children c ON c.id = a.child_id AND c.daycare_id = a.daycare_id
       JOIN guardian_links gl ON gl.child_id = a.child_id AND gl.daycare_id = a.daycare_id AND gl.user_id = $1
       LEFT JOIN guardian_verification_events gve ON gve.attendance_id = a.id AND gve.daycare_id = a.daycare_id
       LEFT JOIN users gu ON gu.id = gve.guardian_user_id AND gu.daycare_id = a.daycare_id
       LEFT JOIN pickup_guardians pg ON pg.id = gve.pickup_guardian_id AND pg.daycare_id = a.daycare_id
       LEFT JOIN guardian_links gl_g ON gl_g.child_id = a.child_id AND gl_g.user_id = gve.guardian_user_id AND gl_g.daycare_id = a.daycare_id
       WHERE a.daycare_id = $2
         AND a.event_type = 'checkout'
         AND a.event_time >= NOW() - INTERVAL '7 days'
       ORDER BY a.event_time DESC, a.id DESC
       LIMIT 20`,
      [userId, user.daycare_id]
    );
    unreadPickups = pickupRows.filter(item => !readPickupIds.includes(item.id));

    const { rows: billRows } = await db.query(
      `SELECT ci.id, ci.child_id, c.full_name AS child_name, ci.title,
              ci.amount, ci.amount_paid, (ci.amount - ci.amount_paid)::numeric(10,2) AS balance_remaining,
              ci.due_date::text AS due_date, ci.created_at,
              (ci.due_date = (CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Addis_Ababa')::date) AS is_due_today,
              (ci.due_date < (CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Addis_Ababa')::date) AS is_overdue
       FROM child_invoices ci
       JOIN children c ON c.id = ci.child_id AND c.daycare_id = ci.daycare_id
       WHERE ci.daycare_id = $2
         AND ci.status <> 'cancelled'
         AND ci.amount > ci.amount_paid
         AND (ci.parent_id = $1 OR EXISTS (
           SELECT 1 FROM guardian_links gl
           WHERE gl.daycare_id = ci.daycare_id AND gl.child_id = ci.child_id AND gl.user_id = $1
         ))
       ORDER BY ci.due_date ASC, ci.id DESC
       LIMIT 20`,
      [userId, user.daycare_id]
    );
    billingNotices = billRows;
  }

  const totalBadges =
    unreadMessagesCount +
    activeAlertsCount +
    unreadAnnouncementsCount +
    unnotifiedHealthCount +
    unpaidOrdersCount +
    pickupRequests.filter(r => r.status === 'pending').length +
    unreadPickups.length +
    billingNotices.filter(b => b.is_due_today || b.is_overdue).length +
    (subscriptionAlert ? 1 : 0);

  return {
    total_badges: totalBadges,
    subscription_alert: subscriptionAlert,
    unread_messages: {
      count: unreadMessagesCount,
      recent: recentMessages,
    },
    pickup_requests: pickupRequests,
    pickups: {
      count: unreadPickups.length,
      recent: unreadPickups.slice(0, 10),
    },
    billing: {
      count: billingNotices.length,
      due_count: billingNotices.filter(b => b.is_due_today || b.is_overdue).length,
      recent: billingNotices,
    },
    alerts: {
      count: activeAlertsCount,
      recent: recentAlerts,
    },
    announcements: {
      count: unreadAnnouncementsCount,
      recent: recentAnnouncements,
      all: announcements.slice(0, 20),
    },
    unnotified_health_records: {
      count: unnotifiedHealthCount,
    },
    unpaid_orders: {
      count: unpaidOrdersCount,
    },
  };
};

module.exports = {
  getNotifications,
};
