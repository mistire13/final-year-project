'use strict';
const { Client } = require('pg');

// A session-level database lock elects one active API/realtime/worker process.
// Standby containers can answer liveness checks during a rolling deployment.
async function acquireInstance({ connection, onLost, timeoutMs = 180000, retryMs = 1000 }) {
  const client = new Client({ ...connection, connectionTimeoutMillis: 5000, query_timeout: 5000 });
  let closing = false;
  let acquired = false;
  const lost = () => { if (!closing && acquired) onLost(); };
  client.on('error', lost);
  client.on('end', lost);
  try {
    await client.connect();
    const deadline = Date.now() + timeoutMs;
    while (true) {
      const { rows } = await client.query('SELECT pg_try_advisory_lock(173219, 1) AS acquired');
      if (rows[0].acquired) { acquired = true; break; }
      if (Date.now() >= deadline) throw new Error('Another Ankelba instance is active. Configure exactly one application replica.');
      await new Promise(resolve => setTimeout(resolve, retryMs));
    }
    const heartbeat = setInterval(() => client.query('SELECT 1').catch(lost), 5000);
    heartbeat.unref();
    return { async close() { closing = true; clearInterval(heartbeat); await client.end(); } };
  } catch (error) {
    closing = true;
    await client.end().catch(() => {});
    throw error;
  }
}

/**
 * Coordinates periodic scheduler jobs across replicas using a non-blocking
 * PostgreSQL advisory lock so duplicate emails, pushes, or billing runs cannot fire.
 */
async function runCoordinatedJob(pool, lockId, work) {
  if (!pool || typeof pool.connect !== 'function') return work();
  const client = await pool.connect();
  let locked = false;
  try {
    const { rows } = await client.query('SELECT pg_try_advisory_lock(173220, $1) AS acquired', [Number(lockId)]);
    locked = Boolean(rows[0]?.acquired);
    if (!locked) return false;
    await work();
    return true;
  } finally {
    if (locked) {
      await client.query('SELECT pg_advisory_unlock(173220, $1)', [Number(lockId)]).catch(() => {});
    }
    client.release();
  }
}

module.exports = { acquireInstance, runCoordinatedJob };
