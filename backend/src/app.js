'use strict';
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');

const logger = require('./config/logger');
const errorHandler = require('./middleware/errorHandler');
const { loadDaycareAuthConfig } = require('./config/daycare-auth');
const daycareAuthConfig = loadDaycareAuthConfig();

// Module routers
const authRoutes = daycareAuthConfig.enabled
  ? require('./modules/daycare-auth/runtime').router
  : require('./modules/auth/auth.routes');
const usersRoutes = daycareAuthConfig.enabled
  ? require('./modules/daycare-auth/runtime').usersRouter
  : require('./modules/users/users.routes');
const childrenRoutes = require('./modules/children/children.routes');
const parentRoutes = require('./modules/children/children.parent.routes');
const attendanceRoutes = require('./modules/attendance/attendance.routes');
const reportsRoutes = require('./modules/reports/reports.routes');
const healthRoutes = require('./modules/health/health.routes');
const communicationRoutes = require('./modules/communication/communication.routes');
const aiGuideRoutes = require('./modules/ai-guide/ai-guide.routes');
const biometricRoutes = require('./modules/biometric/biometric.routes');
const storeRoutes = require('./modules/store/store.routes');
const paymentsRoutes = require('./modules/payments/payments.routes');
const eventsRoutes = require('./modules/events/events.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const groupsRoutes = require('./modules/groups/groups.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const notificationsRoutes = require('./modules/notifications/notifications.routes');
const searchRoutes = require('./modules/search/search.routes');
const saasRoutes = require('./modules/saas/saas.routes');
const financesRoutes = require('./modules/finances/finances.routes');
const subscriptionDb = require('./config/db');
const subscriptionAccess = require('./middleware/subscription-access')
  .createSubscriptionAccess(subscriptionDb.control || subscriptionDb);

const app = express();
app.locals.instanceReady = process.env.NODE_ENV !== 'production';
app.get('/readyz', (req, res) => res.status(app.locals.instanceReady ? 200 : 503).json({ ready: app.locals.instanceReady }));
app.use('/api', (req, res, next) => {
  if (app.locals.instanceReady) return next();
  res.set('Retry-After', '2').status(503).json({ error: 'Application is starting. Please retry shortly.' });
});
if (process.env.TRUST_PROXY_HOPS) {
  const hops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isInteger(hops) || hops < 1) throw new Error('TRUST_PROXY_HOPS must be a positive integer.');
  app.set('trust proxy', hops);
}

// ──────────────────────────────────────────────
// 1. Security headers (NFR-SEC-04)
// ──────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: process.env.FRONTEND_DIST ? { directives: {
    ...helmet.contentSecurityPolicy.getDefaultDirectives(),
    'script-src': ["'self'"],
    'connect-src': ["'self'", 'wss:'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'", 'data:'],
    'worker-src': ["'self'", 'blob:'],
  } } : undefined,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// ──────────────────────────────────────────────
// 2. CORS policy
// ──────────────────────────────────────────────
const defaultAllowedOrigins = [
  'https://ankelba.pro.et',
  'http://ankelba.pro.et',
  'https://www.ankelba.pro.et',
  'http://www.ankelba.pro.et',
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost:5000',
];

function normalizeConfiguredOrigin(value) {
  const trimmed = String(value || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '*') return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    try {
      return new URL(`https://${trimmed}`).origin;
    } catch {
      return null;
    }
  }
}

function isSameOriginRequest(req, origin) {
  if (!process.env.FRONTEND_DIST) return false;
  const trustProxy = Boolean(req.app.get('trust proxy'));
  const rawHost = (trustProxy ? (req.get('x-forwarded-host') || req.get('host')) : req.get('host')) || '';
  const host = rawHost.split(',')[0].trim().toLowerCase();
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    if (parsed.host.toLowerCase() !== host) return false;
    const forwardedProto = trustProxy ? (req.get('x-forwarded-proto') || req.protocol) : req.protocol;
    const proto = String(forwardedProto || 'http').split(',')[0].trim().toLowerCase();
    return parsed.protocol === 'https:' || proto === 'http';
  } catch {
    return false;
  }
}

function isAllowedOrigin(req, origin) {
  if (!origin) return true;
  if (daycareAuthConfig.enabled) {
    return daycareAuthConfig.allowedOrigins.includes(origin);
  }
  if (process.env.NODE_ENV !== 'production') {
    // In development allow localhost, 127.0.0.1, LAN IPs (192.168.*), tunnels, etc.
    return true;
  }
  if (process.env.FRONTEND_URL === '*') return true;
  if (isSameOriginRequest(req, origin)) return true;

  const configured = (process.env.FRONTEND_URL || '')
    .split(',')
    .map(normalizeConfiguredOrigin)
    .filter(Boolean);
  const allowed = new Set([...configured, ...defaultAllowedOrigins]);
  if (allowed.has(origin)) return true;

  // Also match ankelba.pro.et and any subdomains (*.ankelba.pro.et)
  try {
    const parsed = new URL(origin);
    if (parsed.hostname === 'ankelba.pro.et' || parsed.hostname.endsWith('.ankelba.pro.et')) {
      return true;
    }
  } catch {}

  return false;
}

const corsBaseOptions = {
  credentials: true,             // allow HttpOnly cookies to be passed
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Payment-Token',
    'X-Requested-With',
    'Accept',
    'Origin',
    ...(daycareAuthConfig.enabled ? ['X-CSRF-Token'] : []),
  ],
};

const corsMiddleware = cors((req, callback) => {
  const origin = req.get('origin');
  if (isAllowedOrigin(req, origin)) {
    return callback(null, { ...corsBaseOptions, origin: true });
  }
  // Never fail static frontend assets with a server error when an Origin header is sent.
  if (process.env.FRONTEND_DIST && req.path !== '/api' && !req.path.startsWith('/api/')) {
    return callback(null, { ...corsBaseOptions, origin: false });
  }
  return callback(Object.assign(new Error('Not allowed by CORS'), { statusCode: 403 }));
});

app.use(corsMiddleware);
app.options('*', corsMiddleware);

// ──────────────────────────────────────────────
// 3. Rate limiting (global — prevents brute force)
// ──────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 200 : 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api', limiter);

// Stricter limiter for auth endpoints (NFR-SEC-04)
const authLimiter = require('./middleware/auth-rate-limit')();

// ──────────────────────────────────────────────
// 4. Body parsing
// ──────────────────────────────────────────────
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ limit: '12mb', extended: false }));

// ──────────────────────────────────────────────
// 5. HTTP request logging (NFR-MNT-03)
// ──────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
  }));
}

// ──────────────────────────────────────────────
// 6. Cookie parser (for HttpOnly JWT cookies)
// ──────────────────────────────────────────────
app.use(cookieParser());  // Required for req.cookies to be populated (JWT cookie auth)

// ──────────────────────────────────────────────
// 7. Health & Root Check (unauthenticated)
// ──────────────────────────────────────────────
app.get(['/health', '/healthz'], (req, res) => {
  res.json({ status: 'ok', service: 'ankelba-backend', timestamp: new Date().toISOString() });
});

app.get('/', (req, res, next) => {
  if (process.env.FRONTEND_DIST) return next();
  res.json({
    status: 'ok',
    message: 'Ankelba Backend API is running.',
    frontend_app_url: 'http://localhost:8081',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      parent: '/api/parent',
      portal: '/api/portal',
      store: '/api/store',
      events: '/api/events',
      communication: '/api/communication',
    },
    timestamp: new Date().toISOString(),
  });
});

app.get('/favicon.ico', (req, res, next) => process.env.FRONTEND_DIST ? next() : res.status(204).end());

// ──────────────────────────────────────────────
// 8. API routes
// ──────────────────────────────────────────────
app.use(require('./modules/realtime/resource-invalidation').notifySuccessfulMutation);
// The legacy application endpoint also provisions an administrator. Both aliases
// stay closed in preview until the owner-approved application workflow exists.
if (daycareAuthConfig.enabled) {
  app.post(['/api/saas/register-daycare', '/api/register-daycare'],
    require('./modules/daycare-auth/runtime').disabledProvisioning);
}
app.use('/api/saas', saasRoutes);
app.use('/api', saasRoutes);
// Platform operators manage tenants through SaaS APIs, not private daycare records.
app.use([
  '/api/portal', '/api/children', '/api/parent', '/api/attendance',
  '/api/reports', '/api/health', '/api/communication', '/api/announcements',
  '/api/messages', '/api/contacts', '/api/alerts', '/api/ai', '/api/biometric',
  '/api/store', '/api/events', '/api/groups', '/api/dashboard',
  '/api/notifications', '/api/search', '/api/users', '/api/audit',
  '/api/finances', '/api/plus', '/api/billing-automation', '/api/staff-scheduling', '/api/daycare-payments',
], require('./middleware/auth'), (req, res, next) => {
  if (!req.user?.daycare_id || !['admin', 'caregiver', 'parent'].includes(req.user.role) || req.user.is_impersonating) {
    return res.status(403).json({ error: 'Daycare account required' });
  }
  if (req.user.daycare_status && req.user.daycare_status !== 'active') {
    return res.status(403).json({ error: 'Daycare account is not active' });
  }
  next();
}, subscriptionAccess);
app.use('/api/portal', require('./modules/portal/portal.routes'));
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/email', require('./modules/email/routes'));
if (daycareAuthConfig.enabled) {
  app.use('/api/platform/auth', authLimiter, require('./modules/daycare-auth/runtime').platformRouter);
}
app.use('/api/users', usersRoutes);
app.use('/api/children', childrenRoutes);
app.use('/api/parent', parentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api', communicationRoutes);
app.use('/api/ai', aiGuideRoutes);
app.use('/api/biometric', biometricRoutes);
app.use('/api/store', storeRoutes);
// Store callbacks are unauthenticated; customer-initiated writes are subject
// to the same subscription policy as the rest of the daycare workspace.
app.use('/api/payments', (req, res, next) => {
  if (req.method === 'POST' && req.path === '/webhook') return next();
  return require('./middleware/auth')(req, res, () => {
    if (!req.user?.daycare_id || !['admin', 'caregiver', 'parent'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Daycare account required' });
    }
    return subscriptionAccess(req, res, next);
  });
}, paymentsRoutes);
app.use('/api/finances', financesRoutes);
app.use('/api/daycare-payments', require('./modules/daycare-payments/routes'));
app.use('/api/plus/analytics', require('./modules/analytics/plus-analytics.routes'));
app.use('/api/billing-automation', require('./modules/billing-automation/routes'));
app.use('/api/staff-scheduling', require('./modules/staff-scheduling/staff-scheduling.routes'));
app.use('/api/events', eventsRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/search', searchRoutes);

// ──────────────────────────────────────────────
// 9. 404 handler
// ──────────────────────────────────────────────
if (process.env.FRONTEND_DIST) {
  app.use(require('./middleware/frontend').frontendRouter(process.env.FRONTEND_DIST));
}
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ──────────────────────────────────────────────
// 10. Centralized error handler (NFR-MNT-03)
// ──────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
