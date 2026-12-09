'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');
const db = require('../../config/db');
const control = db.control || db;
const { withTenant } = require('../../db/tenant-pool');
const logger = require('../../config/logger');
const security = require('./legacy-security');
const { inbox } = require('./legacy-inbox');
const { getMessages, fillTemplate, normalizeLanguage } = require('../../i18n/messages');

const failure = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const RECOVERY_MESSAGE = 'If that email is registered and active, password reset instructions have been issued.';
const RESET_PATTERN = /^lr1\.[a-f0-9]{64}\.[a-f0-9]{64}$/;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

function emailValue(value) {
  if (typeof value !== 'string' || value.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    throw failure(422, 'A valid email is required');
  }
  return value.trim().toLowerCase();
}

function rejectSharedOperatorCredential(email, password) {
  // Migration 013's historical demo credential must never grant platform access.
  if (email === 'superadmin@ankelba.com' && password === '1234') throw failure(401, 'Invalid credentials');
}

function validateNewPassword(value) {
  if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value, 'utf8') > 72) {
    throw failure(422, 'New password must have at least 8 characters and at most 72 UTF-8 bytes');
  }
}

function buildWorkspaceClaims(accounts = []) {
  const claims = {};
  for (const row of accounts) {
    if (row && row.role === 'parent' && security.activeAccount(row)) {
      claims[row.id] = security.workspaceSig(row);
    }
  }
  return claims;
}

function signUserToken(user, wsClaims = {}) {
  const payload = {
    userId: user.id,
    role: user.role,
    daycareId: user.daycare_id,
    auth_state: security.authState(user),
  };
  if (user.role === 'parent' && wsClaims && Object.keys(wsClaims).length > 0) {
    payload.ws = wsClaims;
  }
  return jwt.sign(payload, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    audience: 'ankelba-legacy',
    expiresIn: process.env.JWT_EXPIRES_IN || (user.role === 'parent' ? '30d' : '24h'),
  });
}

async function publicProfile(user, authWorkspaces = {}) {
  const result = {
    id: user.id, name: user.name, email: user.email, phone: user.phone || null, role: user.role, status: user.status,
    daycare_id: user.daycare_id, daycare_name: user.daycare_name, daycare_logo_url: user.daycare_logo_url || null, daycare_status: user.daycare_status,
    subscription_plan: user.subscription_plan, trial_ends_at: user.trial_ends_at,
    profile_complete: user.profile_complete, photo_url: user.photo_url || null,
    preferred_language: normalizeLanguage(user.preferred_language),
  };
  if (user.role === 'parent') {
    result.linked_children = (await withTenant(user.daycare_id, () => db.query(
      `SELECT c.id, c.full_name, c.dob, c.gender, c.enrollment_status, c.photo_url, g.name AS group_name, gl.relationship
       FROM guardian_links gl JOIN children c ON c.id = gl.child_id LEFT JOIN groups g ON g.id = c.group_id
       WHERE gl.user_id = $1 AND c.daycare_id = $2`, [user.id, user.daycare_id]))).rows;
    result.workspaces = await security.verifiedWorkspaces(control, user, authWorkspaces);
  }
  return result;
}

const login = async (email, password, { daycare_id } = {}) => {
  const normalizedEmail = emailValue(email);
  rejectSharedOperatorCredential(normalizedEmail, password);
  const candidates = await security.findAccountsByEmail(control, normalizedEmail);
  if (!candidates.length || typeof password !== 'string') {
    throw failure(401, 'Invalid credentials');
  }
  const passwordMatches = [];
  for (const candidate of candidates) {
    if (await bcrypt.compare(password, candidate.password_hash)) {
      passwordMatches.push(candidate);
    }
  }
  if (!passwordMatches.length) {
    throw failure(401, 'Invalid credentials');
  }
  const activeMatches = passwordMatches.filter((candidate) => security.activeAccount(candidate));
  if (!activeMatches.length) {
    throw failure(403, 'Account or daycare is inactive or unavailable');
  }
  let user = activeMatches[0];
  if (daycare_id !== undefined && daycare_id !== null) {
    const requested = activeMatches.find((candidate) => Number(candidate.daycare_id) === Number(daycare_id));
    if (!requested) {
      throw failure(401, 'Invalid credentials');
    }
    user = requested;
  }
  const wsClaims = user.role === 'parent' ? buildWorkspaceClaims(activeMatches) : {};
  const token = signUserToken(user, wsClaims);
  logger.info(`User ${user.id} (${user.role}) authenticated`);
  return { token, user: await publicProfile(user, wsClaims) };
};

const getCurrentUser = async (userId, authWorkspaces = {}) => {
  const user = await security.findAccount(control, { id: userId });
  if (!security.activeAccount(user)) throw failure(401, 'Account or daycare is inactive or unavailable');
  return publicProfile(user, authWorkspaces);
};

const switchDaycare = async (userId, targetDaycareId, { password, authWorkspaces = {} } = {}) => {
  const current = await security.findAccount(control, { id: userId });
  if (!security.activeAccount(current)) {
    throw failure(401, 'Account or daycare is inactive or unavailable');
  }
  if (current.role !== 'parent') {
    throw failure(403, 'Only parent accounts can switch daycares');
  }
  const candidates = (await security.findAccountsByEmail(control, current.email))
    .filter((row) => row.role === 'parent');
  const target = candidates.find((row) => Number(row.daycare_id) === Number(targetDaycareId));
  if (!target) {
    throw failure(404, 'No parent account found for the selected daycare');
  }
  if (!security.activeAccount(target)) {
    throw failure(403, 'Account or daycare is inactive or unavailable');
  }

  const alreadyVerified = target.id === current.id
    || target.password_hash === current.password_hash
    || (authWorkspaces && typeof authWorkspaces[target.id] === 'string'
      && authWorkspaces[target.id] === security.workspaceSig(target));

  if (!alreadyVerified) {
    if (typeof password !== 'string' || !password.length) {
      const err = failure(409, 'Please enter your password for this daycare to switch workspaces.');
      err.code = 'PASSWORD_CONFIRMATION_REQUIRED';
      throw err;
    }
    const ok = await bcrypt.compare(password, target.password_hash);
    if (!ok) {
      throw failure(401, 'Invalid password for the selected daycare');
    }
  }

  const nextClaims = {};
  for (const row of candidates) {
    if (!security.activeAccount(row)) continue;
    const isRowVerified = row.id === current.id
      || row.id === target.id
      || row.password_hash === current.password_hash
      || (authWorkspaces && typeof authWorkspaces[row.id] === 'string'
        && authWorkspaces[row.id] === security.workspaceSig(row));
    if (isRowVerified) {
      nextClaims[row.id] = security.workspaceSig(row);
    }
  }
  const token = signUserToken(target, nextClaims);
  logger.info(`Parent user ${current.id} switched workspace to user ${target.id} (daycare ${target.daycare_id})`);
  return { token, user: await publicProfile(target, nextClaims) };
};

// Development/test delivery only. A public response never contains a token,
// account identifier, expiry, or inbox ID, whether or not the account exists.
const forgotPassword = async email => {
  const normalizedEmail = emailValue(email);
  const mailer = require('../email/transport').mailer;
  if (!mailer) inbox.assertAvailable();
  await security.transaction(control, async client => {
    const user = await security.lockAccount(client, { email: normalizedEmail });
    if (!security.activeAccount(user)) return;
    // Bound local delivery per account as well as the router's IP rate limit.
    const recent = (await client.query(`SELECT count(*)::int AS count FROM password_reset_tokens
      WHERE user_id = $1 AND created_at > clock_timestamp() - interval '15 minutes'`, [user.id])).rows[0];
    if (Number(recent.count) >= 5) return;
    const rawToken = `lr1.${crypto.randomBytes(32).toString('hex')}.${security.authState(user)}`;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await client.query('UPDATE password_reset_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE', [user.id]);
    await client.query('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, hash(rawToken), expiresAt]);
    // Write encrypted mail before commit; delivery failure rolls back the token.
    // If commit fails, a leftover encrypted message cannot reset any account.
    const msg = getMessages(user.preferred_language).email;
    const resetSubject = msg.legacyResetSubject;
    const resetText = fillTemplate(msg.legacyResetText, { token: rawToken });
    if (mailer) await require('../email/outbox').enqueue(client, {
      recipient: user.email, userId: user.id, daycareId: user.daycare_id, kind: 'legacy_password_reset', expiresAt,
      subject: resetSubject,
      text: resetText,
    });
    else await inbox.enqueue({ to: user.email, subject: resetSubject, token: rawToken, expires_at: expiresAt });
  });
  return { message: RECOVERY_MESSAGE };
};

const resetPassword = async (rawToken, newPassword) => {
  // Reject tokens from the former publicly disclosed-token flow as well.
  if (typeof rawToken !== 'string' || !RESET_PATTERN.test(rawToken)) throw failure(400, 'Invalid or expired reset token');
  validateNewPassword(newPassword);
  const tokenHash = hash(rawToken);
  const newHash = await bcrypt.hash(newPassword, 12);
  await security.transaction(control, async client => {
    const hint = (await client.query('SELECT user_id FROM password_reset_tokens WHERE token_hash = $1', [tokenHash])).rows[0];
    const user = hint && await security.lockAccount(client, { id: hint.user_id });
    if (!security.activeAccount(user) || !security.matchesState(rawToken.split('.')[2], user)) {
      throw failure(400, 'Invalid or expired reset token');
    }
    const record = (await client.query(`SELECT id FROM password_reset_tokens WHERE token_hash = $1
      AND user_id = $2 AND used = FALSE AND expires_at > clock_timestamp() FOR UPDATE`, [tokenHash, user.id])).rows[0];
    if (!record) throw failure(400, 'Invalid or expired reset token');
    const previousHash = user.password_hash;
    await client.query('UPDATE users SET password_hash = $1, updated_at = clock_timestamp() WHERE id = $2', [newHash, user.id]);
    await client.query('UPDATE password_reset_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE', [user.id]);
    if (user.role === 'parent') {
      const { rows: siblings } = await client.query(
        `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
         WHERE r.name = 'parent' AND lower(btrim(u.email)) = lower(btrim($1))
           AND u.id <> $2 AND u.password_hash = $3 AND u.status = 'active'
         ORDER BY u.id ASC FOR UPDATE OF u`,
        [user.email, user.id, previousHash]
      );
      for (const sibling of siblings) {
        await client.query('UPDATE users SET password_hash = $1, updated_at = clock_timestamp() WHERE id = $2', [newHash, sibling.id]);
        await client.query('UPDATE password_reset_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE', [sibling.id]);
      }
    }
  });
  return { message: 'Password has been reset successfully. Please sign in again.' };
};

const changePassword = async (userId, currentPassword, newPassword) => {
  validateNewPassword(newPassword);
  if (typeof currentPassword !== 'string' || currentPassword.length > 128) throw failure(422, 'Current password is required');
  if (currentPassword === newPassword) throw failure(422, 'New password must be different from current password');
  const newHash = await bcrypt.hash(newPassword, 12);
  await security.transaction(control, async client => {
    const user = await security.lockAccount(client, { id: userId });
    if (!security.activeAccount(user) || !await bcrypt.compare(currentPassword, user.password_hash)) {
      throw failure(401, 'Current password is incorrect or account is unavailable');
    }
    await client.query('UPDATE users SET password_hash = $1, updated_at = clock_timestamp() WHERE id = $2', [newHash, userId]);
    await client.query('UPDATE password_reset_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE', [userId]);
    if (user.role === 'parent') {
      const { rows: siblings } = await client.query(
        `SELECT u.id, u.password_hash FROM users u JOIN roles r ON r.id = u.role_id
         WHERE r.name = 'parent' AND lower(btrim(u.email)) = lower(btrim($1))
           AND u.id <> $2 AND u.status = 'active'
         ORDER BY u.id ASC FOR UPDATE OF u`,
        [user.email, userId]
      );
      for (const sibling of siblings) {
        if (await bcrypt.compare(currentPassword, sibling.password_hash)) {
          await client.query('UPDATE users SET password_hash = $1, updated_at = clock_timestamp() WHERE id = $2', [newHash, sibling.id]);
          await client.query('UPDATE password_reset_tokens SET used = TRUE WHERE user_id = $1 AND used = FALSE', [sibling.id]);
        }
      }
    }
  });
  return { message: 'Password changed successfully. Please sign in again.' };
};

// Keep the service closed as well as its HTTP route. Parent enrollment belongs
// to the daycare administrator and never fabricates a child or pickup permission.
const register = async () => {
  throw failure(403, 'Public parent registration is unavailable. Contact your daycare administrator to create your account.');
};

const logout = async userId => security.transaction(control, async client => {
  const account = await security.lockAccount(client, { id: userId });
  if (!account) return;
  const modern = (await client.query("SELECT to_jsonb(u) ? 'security_revision' AS modern FROM users u WHERE id=$1", [userId])).rows[0].modern;
  if (modern) await client.query('UPDATE users SET security_revision=$2,updated_at=clock_timestamp() WHERE id=$1', [userId, crypto.randomUUID()]);
  else await client.query('UPDATE users SET updated_at=clock_timestamp() WHERE id=$1', [userId]);
});

const updatePreferredLanguage = async (userId, lang) => {
  const normalized = normalizeLanguage(lang);
  await control.query('UPDATE users SET preferred_language = $1, updated_at = clock_timestamp() WHERE id = $2', [normalized, userId]);
  return { preferred_language: normalized };
};

module.exports = { login, switchDaycare, register, getCurrentUser, forgotPassword, resetPassword, changePassword, logout, updatePreferredLanguage };

