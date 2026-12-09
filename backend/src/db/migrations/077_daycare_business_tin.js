'use strict';

/**
 * Migration 077: Add registered business name and TIN number columns
 * for public daycare onboarding and tenant records (replacing license file upload).
 */

exports.up = async (knex) => {
  await knex.raw(`
    ALTER TABLE daycare_applications
      ADD COLUMN IF NOT EXISTS business_name varchar(200),
      ADD COLUMN IF NOT EXISTS tin_number varchar(40);

    ALTER TABLE daycares
      ADD COLUMN IF NOT EXISTS business_name varchar(200),
      ADD COLUMN IF NOT EXISTS tin_number varchar(40);

    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_tenant') THEN
        EXECUTE 'GRANT UPDATE (business_name, tin_number) ON daycares TO ankelba_tenant';
      END IF;
    END $$;
  `);
};

exports.down = async (knex) => {
  await knex.raw(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_tenant') THEN
        EXECUTE 'REVOKE UPDATE (business_name, tin_number) ON daycares FROM ankelba_tenant';
      END IF;
    END $$;

    ALTER TABLE daycares
      DROP COLUMN IF EXISTS tin_number,
      DROP COLUMN IF EXISTS business_name;

    ALTER TABLE daycare_applications
      DROP COLUMN IF EXISTS tin_number,
      DROP COLUMN IF EXISTS business_name;
  `);
};

