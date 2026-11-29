'use strict';

// DATABASE_URL supplies the migration account. Runtime accounts share only its
// host/database/TLS settings; never accidentally use its privileged login.
function databaseConnection(role = 'migration', env = process.env) {
  let url;
  if (env.DATABASE_URL) {
    try {
      url = new URL(env.DATABASE_URL);
      if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error();
    } catch { throw new Error('DATABASE_URL must be a PostgreSQL connection URL.'); }
  }
  const sslMode = url?.searchParams.get('sslmode');
  const ssl = env.DB_SSL === 'false' ? false
    : env.DB_SSL === 'true' ? { rejectUnauthorized: false }
    : sslMode && sslMode !== 'disable' ? { rejectUnauthorized: true } : false;
  const connection = {
    host: url?.hostname || env.DB_HOST || 'localhost',
    port: Number(url?.port || env.DB_PORT || 5432),
    database: url ? decodeURIComponent(url.pathname.slice(1)) : env.DB_NAME || 'ankelba_dev',
    ssl,
  };
  if (role === 'tenant') return { ...connection, user: env.APP_DB_USER || 'ankelba_tenant_app', password: env.APP_DB_PASSWORD };
  if (role === 'control') return { ...connection, user: env.CONTROL_DB_USER || 'ankelba_control_app', password: env.CONTROL_DB_PASSWORD };
  if (role !== 'migration') throw new Error('Unknown database role.');
  return { ...connection,
    user: url ? decodeURIComponent(url.username) : env.DB_USER || 'postgres',
    password: url ? decodeURIComponent(url.password) : env.DB_PASSWORD,
  };
}
module.exports = { databaseConnection };
