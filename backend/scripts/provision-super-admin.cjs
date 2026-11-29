'use strict';
require('dns').setDefaultResultOrder?.('ipv4first');
require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env') });

const bcrypt = require('bcryptjs');
const { Client } = require('pg');
const { databaseConnection } = require('../src/config/database-connection');

async function provisionSuperAdmin(client, { email, password, name = 'Platform Super Admin' }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || normalizedEmail.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('SUPER_ADMIN_EMAIL must be a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('SUPER_ADMIN_PASSWORD must contain 12 to 72 UTF-8 bytes.');
  }
  if (normalizedEmail === 'superadmin@ankelba.com' && password === '1234') {
    throw new Error('Refusing insecure default Super Admin password.');
  }

  const existingRole = await client.query(
    'SELECT id FROM users WHERE role_id = 0 AND status = $1 LIMIT 1',
    ['active'],
  );
  if (existingRole.rows.length > 0) {
    return { created: false, reason: 'already_exists' };
  }

  const existingEmail = await client.query(
    'SELECT id FROM users WHERE lower(email) = $1 LIMIT 1',
    [normalizedEmail],
  );
  if (existingEmail.rows.length > 0) {
    throw new Error('A non-super-admin account already uses SUPER_ADMIN_EMAIL.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role_id, status, daycare_id, profile_complete)
     VALUES ($1, $2, $3, 0, 'active', NULL, true)
     RETURNING id, email`,
    [name, normalizedEmail, passwordHash],
  );
  return { created: true, user: rows[0] };
}

async function main() {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!email && !password) return;
  if (!email || !password) {
    throw new Error('Set both SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to provision the initial Super Admin.');
  }
  const client = new Client(databaseConnection('migration'));
  await client.connect();
  try {
    const result = await provisionSuperAdmin(client, {
      email,
      password,
      name: process.env.SUPER_ADMIN_NAME || 'Platform Super Admin',
    });
    if (result.created) {
      console.log(`Initial Super Admin provisioned for ${result.user.email}.`);
    } else {
      console.log('Active Super Admin already exists; skipping auto-provisioning.');
    }
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { provisionSuperAdmin };

