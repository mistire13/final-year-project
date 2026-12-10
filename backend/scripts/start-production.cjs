'use strict';
require('dns').setDefaultResultOrder?.('ipv4first');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');
process.chdir(path.resolve(__dirname, '..'));

for (const name of ['JWT_SECRET', 'APP_DB_PASSWORD', 'CONTROL_DB_PASSWORD']) {
  if ((process.env[name] || '').length < 32) throw new Error(`${name} must contain at least 32 characters.`);
}
if (process.env.APP_DB_PASSWORD === process.env.CONTROL_DB_PASSWORD) throw new Error('Runtime database passwords must be different.');
if (!process.env.DATABASE_URL && !process.env.DB_HOST) throw new Error('Configure DATABASE_URL or DB_HOST before starting.');
if (!process.env.FRONTEND_URL || process.env.FRONTEND_URL === '*') throw new Error('Set FRONTEND_URL to the public HTTPS origin.');

const TRANSIENT_CODES = new Set(['EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', '57P03']);
const isTransientDbError = (err) => Boolean(err && (TRANSIENT_CODES.has(err.code) || /EAI_AGAIN|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(String(err.message || ''))));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDatabase(connection, { maxAttempts = 45, delayMs = 2000 } = {}) {
  let printedDnsHint = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const client = new Client({ ...connection, connectionTimeoutMillis: 5000 });
    try {
      await client.connect();
      await client.query('SELECT 1');
      await client.end().catch(() => {});
      return;
    } catch (err) {
      await client.end().catch(() => {});
      if (!printedDnsHint && (err.code === 'EAI_AGAIN' || err.code === 'ENOTFOUND')) {
        printedDnsHint = true;
        try {
          const dns = require('node:dns');
          console.warn(`[startup] DNS servers: ${(dns.getServers() || []).join(', ') || 'none'}`);
        } catch {}
      }
      if (!isTransientDbError(err) || attempt === maxAttempts) {
        throw err;
      }
      console.warn(`[startup] Waiting for PostgreSQL (${connection.host}:${connection.port}, attempt ${attempt}/${maxAttempts}): ${err.code || err.message}`);
      await sleep(delayMs);
    }
  }
}

async function runStepWithRetry(args, { maxAttempts = 5, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
    if (!result.error && result.status === 0) return;
    if (attempt === maxAttempts) {
      process.exit(result.status || 1);
    }
    console.warn(`[startup] Step "${args.join(' ')}" exited (${result.status}); retrying (${attempt}/${maxAttempts})...`);
    await sleep(delayMs);
  }
}

async function boot() {
  const { databaseConnection } = require('../src/config/database-connection');
  if (process.env.RUN_MIGRATIONS !== 'false') {
    await waitForDatabase(databaseConnection('migration'));
    for (const args of [
      ['node_modules/knex/bin/cli.js', 'migrate:latest', '--knexfile', 'src/config/knexfile.js'],
      ['scripts/setup-runtime-roles.cjs'],
    ]) {
      await runStepWithRetry(args);
    }
  }
  if (process.env.SUPER_ADMIN_EMAIL || process.env.SUPER_ADMIN_PASSWORD) {
    await runStepWithRetry(['scripts/provision-super-admin.cjs']);
  }
  delete process.env.SUPER_ADMIN_EMAIL;
  delete process.env.SUPER_ADMIN_PASSWORD;
  delete process.env.SUPER_ADMIN_NAME;
  // The HTTP process needs the destination but never the migration credentials.
  const destination = databaseConnection('tenant');
  process.env.DB_HOST = destination.host;
  process.env.DB_PORT = String(destination.port);
  process.env.DB_NAME = destination.database;
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    url.username = ''; url.password = '';
    process.env.DATABASE_URL = url.toString();
  }
  delete process.env.DB_USER;
  delete process.env.DB_PASSWORD;
  require('../server');
}

boot().catch((err) => {
  console.error('[startup] Fatal startup error:', err?.message || err);
  process.exit(1);
});
