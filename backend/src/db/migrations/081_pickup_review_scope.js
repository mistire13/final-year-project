'use strict';

// A link created after enrollment is for profile access. Preserve the original
// enrollment link and record which historical grants need fresh consent.
exports.up = async knex => {
  await knex.raw(`
    ALTER TABLE guardian_links ADD COLUMN can_review_pickups boolean NOT NULL DEFAULT true,
      ADD COLUMN prior_pickup_authorized boolean;
    ALTER TABLE pickup_guardians DROP CONSTRAINT pickup_guardian_status,
      ADD CONSTRAINT pickup_guardian_status CHECK (status IN ('pending','approved','rejected','revoked','expired'));

    -- The migration runs as table owner in a single transaction. Restore the
    -- existing FORCE settings before releasing the exclusive DDL locks.
    ALTER TABLE children NO FORCE ROW LEVEL SECURITY;
    ALTER TABLE users NO FORCE ROW LEVEL SECURITY;
    ALTER TABLE audit_logs NO FORCE ROW LEVEL SECURITY;
    ALTER TABLE guardian_links NO FORCE ROW LEVEL SECURITY;
    ALTER TABLE pickup_guardians NO FORCE ROW LEVEL SECURITY;

    UPDATE guardian_links g
       SET can_review_pickups=false, prior_pickup_authorized=g.pickup_authorized,
           pickup_authorized=false
      FROM children c
     WHERE g.child_id=c.id AND g.daycare_id=c.daycare_id AND g.created_at>c.created_at
       AND EXISTS (SELECT 1 FROM audit_logs a
         WHERE a.daycare_id=g.daycare_id AND a.target_table='guardian_links'
           AND a.target_id=g.id AND a.action='GUARDIAN_LINKED'
           AND a.actor_id=g.created_by AND a.created_at=g.created_at
           AND a.metadata->>'child_id'=g.child_id::text);

    -- Keep the old requester, timestamp and history. Expiry releases the open
    -- contact index so the admin can resend with a fresh idempotency key.
    UPDATE pickup_guardians p SET status='expired'
      FROM users u JOIN roles r ON r.id=u.role_id
     WHERE u.id=p.requested_by AND u.daycare_id=p.daycare_id
       AND p.status='pending' AND r.name='parent';

    ALTER TABLE pickup_guardians FORCE ROW LEVEL SECURITY;
    ALTER TABLE guardian_links FORCE ROW LEVEL SECURITY;
    ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
    ALTER TABLE users FORCE ROW LEVEL SECURITY;
    ALTER TABLE children FORCE ROW LEVEL SECURITY;
  `);
};
exports.down = async () => { throw new Error('Cannot restore unverified pickup permissions automatically.'); };
