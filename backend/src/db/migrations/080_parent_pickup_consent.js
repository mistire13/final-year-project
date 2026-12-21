'use strict';

// Knex runs this migration transactionally. Keep prior decisions even after revocation.
exports.up = async knex => {
  await knex.raw(`
    ALTER TABLE pickup_guardians ADD COLUMN decision_history jsonb NOT NULL DEFAULT '[]';
    CREATE FUNCTION archive_pickup_decision() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF OLD.reviewed_by IS NOT NULL AND OLD.status <> NEW.status THEN
        NEW.decision_history := OLD.decision_history || jsonb_build_object(
          'status', OLD.status, 'reviewed_by', OLD.reviewed_by, 'reviewed_at', OLD.reviewed_at,
          'review_note', OLD.review_note, 'version', OLD.version);
      END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER archive_pickup_decision BEFORE UPDATE OF status ON pickup_guardians
      FOR EACH ROW EXECUTE FUNCTION archive_pickup_decision();

    -- Only the table owner may migrate all tenants under the exclusive DDL lock.
    ALTER TABLE pickup_guardians NO FORCE ROW LEVEL SECURITY;
    UPDATE pickup_guardians SET status='pending', reviewed_by=NULL, reviewed_at=NULL, review_note=NULL
      WHERE status='approved';
    ALTER TABLE pickup_guardians FORCE ROW LEVEL SECURITY;
  `);
};

exports.down = async () => { throw new Error('Pickup consent history must be retained.'); };
