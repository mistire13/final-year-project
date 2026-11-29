'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));

for (const name of ['JWT_SECRET', 'APP_DB_PASSWORD', 'CONTROL_DB_PASSWORD']) {
  if ((process.env[name] || '').length < 32) throw new Error(`${name} must contain at least 32 characters.`);
}
if (process.env.APP_DB_PASSWORD === process.env.CONTROL_DB_PASSWORD) throw new Error('Runtime database passwords must be different.');
if (!process.env.DATABASE_URL && !process.env.DB_HOST) throw new Error('Configure DATABASE_URL or DB_HOST before starting.');
if (!process.env.FRONTEND_URL || process.env.FRONTEND_URL === '*') throw new Error('Set FRONTEND_URL to the public HTTPS origin.');
if (process.env.RUN_MIGRATIONS !== 'false') {
  for (const args of [
    ['node_modules/knex/bin/cli.js', 'migrate:latest', '--knexfile', 'src/config/knexfile.js'],
    ['scripts/setup-runtime-roles.cjs'],
  ]) {
    const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
    if (result.error || result.status !== 0) process.exit(result.status || 1);
  }
}
if (process.env.SUPER_ADMIN_EMAIL || process.env.SUPER_ADMIN_PASSWORD) {
  const result = spawnSync(process.execPath, ['scripts/provision-super-admin.cjs'], { stdio: 'inherit', env: process.env });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
delete process.env.SUPER_ADMIN_EMAIL;
delete process.env.SUPER_ADMIN_PASSWORD;
delete process.env.SUPER_ADMIN_NAME;
// The HTTP process needs the destination but never the migration credentials.
const { databaseConnection } = require('../src/config/database-connection');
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
