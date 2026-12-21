'use strict';
const dns = require('node:dns');
const dnsPromises = dns.promises;
dns.setDefaultResultOrder?.('ipv4first');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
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

async function resolveIpv4Fallback(host) {
  if (!host || net.isIP(host)) return { ip: null, detail: `isIP=${net.isIP(host)}` };
  let lookup4;
  let resolve4;
  try {
    const res = await dnsPromises.lookup(host, { family: 4 });
    lookup4 = res?.address || 'empty';
  } catch (e) {
    lookup4 = `err:${e.code || e.message}`;
  }
  try {
    const addrs = await dnsPromises.resolve4(host);
    resolve4 = Array.isArray(addrs) && addrs.length ? addrs[0] : 'empty';
  } catch (e) {
    resolve4 = `err:${e.code || e.message}`;
  }
  const ip = net.isIPv4(lookup4) ? lookup4 : (net.isIPv4(resolve4) ? resolve4 : null);
  return { ip, detail: `lookup4=${lookup4} resolve4=${resolve4}` };
}

function logDnsDiagnostics(host, detail) {
  let resolv = '';
  try {
    resolv = fs.readFileSync('/etc/resolv.conf', 'utf8').replace(/\s+/g, ' ').trim();
  } catch {}
  const ifaces = Object.entries(os.networkInterfaces() || {})
    .map(([name, list]) => `${name}:${(list || []).filter(a => a.family === 'IPv4').map(a => a.address).join(',')}`)
    .filter(Boolean)
    .join(' ');
  console.warn(`[startup] DNS diag: host=${host} dns=${(dns.getServers() || []).join(',') || 'none'} ${detail} resolv="${resolv}" ifaces="${ifaces}"`);
}

function applyResolvedHost(hostname, ip) {
  if (process.env.DB_HOST === hostname) process.env.DB_HOST = ip;
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    if (url.hostname === hostname) {
      url.hostname = ip;
      process.env.DATABASE_URL = url.toString();
    }
  }
}

async function tryConnectSelectOne(connection) {
  const client = new Client({ ...connection, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    await client.query('SELECT 1');
    await client.end().catch(() => {});
  } catch (err) {
    await client.end().catch(() => {});
    throw err;
  }
}

async function waitForDatabase(connection, { maxAttempts = 25, delayMs = 2000 } = {}) {
  let printedDnsHint = false;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await tryConnectSelectOne(connection);
      return;
    } catch (err) {
      const isDnsErr = err.code === 'EAI_AGAIN' || err.code === 'ENOTFOUND';
      if (isDnsErr) {
        const fallback = await resolveIpv4Fallback(connection.host);
        let connect4 = '';
        if (fallback.ip && !connection.ssl?.rejectUnauthorized) {
          try {
            await tryConnectSelectOne({ ...connection, host: fallback.ip });
            applyResolvedHost(connection.host, fallback.ip);
            console.warn(`[startup] Resolved ${connection.host} to IPv4 ${fallback.ip} via ${fallback.detail}.`);
            return;
          } catch (e) {
            connect4 = ` connect4=err:${e.code || e.message}`;
          }
        }
        if (!printedDnsHint) {
          printedDnsHint = true;
          logDnsDiagnostics(connection.host, `${fallback.detail}${connect4}`);
        }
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
  await waitForDatabase(destination);
  const check = new Client({ ...destination, connectionTimeoutMillis: 5000 });
  try {
    await check.connect();
    await require('./verify-pickup-schema.cjs').verifyPickupSchema(check);
    console.log('[startup] Pickup consent schema verified (080, 081).');
  } finally {
    await check.end().catch(() => {});
  }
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
