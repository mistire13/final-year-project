'use strict';

exports.up = async knex => {
  await knex.raw(`
    DO $$
    DECLARE
      c_name text;
    BEGIN
      FOR c_name IN
        SELECT con.conname
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        WHERE rel.relname = 'daycare_payment_requests'
          AND con.contype = 'c'
          AND pg_get_constraintdef(con.oid) LIKE '%status%awaiting_proof%'
      LOOP
        EXECUTE format('ALTER TABLE daycare_payment_requests DROP CONSTRAINT %I', c_name);
      END LOOP;
    END $$;

    ALTER TABLE daycare_payment_requests
      ADD CONSTRAINT daycare_payment_requests_status_check
      CHECK (status IN ('awaiting_proof','checking','review_pending','verified_unapplied','applied','rejected','expired','resolved','cancelled'));
  `);
};

exports.down = async knex => {
  await knex.raw(`
    ALTER TABLE daycare_payment_requests DROP CONSTRAINT IF EXISTS daycare_payment_requests_status_check;
    ALTER TABLE daycare_payment_requests
      ADD CONSTRAINT daycare_payment_requests_status_check
      CHECK (status IN ('awaiting_proof','checking','review_pending','verified_unapplied','applied','rejected','expired','resolved'));
  `);
};

