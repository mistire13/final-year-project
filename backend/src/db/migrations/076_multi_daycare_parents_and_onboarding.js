'use strict';

/**
 * Migration 076:
 * 1. Allow parents (role_id = 3) to maintain strictly isolated, separate accounts
 *    across multiple daycares using the same email address, while keeping non-parent
 *    accounts (super_admin, admin, caregiver) globally unique by normalized email.
 * 2. Add detailed center onboarding & business license document fields to
 *    daycare_applications and daycares.
 */

exports.up = async (knex) => {
  await knex.raw(`
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_unique;
    DROP INDEX IF EXISTS users_email_unique;

    CREATE UNIQUE INDEX IF NOT EXISTS users_non_parent_email_unique
      ON users (lower(btrim(email))) WHERE role_id <> 3;

    CREATE UNIQUE INDEX IF NOT EXISTS users_parent_daycare_email_unique
      ON users (daycare_id, lower(btrim(email))) WHERE role_id = 3;

    CREATE INDEX IF NOT EXISTS idx_users_parent_normalized_email
      ON users (lower(btrim(email))) WHERE role_id = 3;

    ALTER TABLE daycare_applications
      ADD COLUMN IF NOT EXISTS address text,
      ADD COLUMN IF NOT EXISTS license_document_url text,
      ADD COLUMN IF NOT EXISTS planned_capacity integer,
      ADD COLUMN IF NOT EXISTS operating_hours varchar(120),
      ADD COLUMN IF NOT EXISTS center_description text;

    ALTER TABLE daycares
      ADD COLUMN IF NOT EXISTS license_document_url text,
      ADD COLUMN IF NOT EXISTS planned_capacity integer,
      ADD COLUMN IF NOT EXISTS operating_hours varchar(120),
      ADD COLUMN IF NOT EXISTS center_description text;

    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_tenant') THEN
        EXECUTE 'GRANT UPDATE (license_document_url, planned_capacity, operating_hours, center_description) ON daycares TO ankelba_tenant';
      END IF;
    END $$;
  `);
};

exports.down = async (knex) => {
  await knex.raw(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_tenant') THEN
        EXECUTE 'REVOKE UPDATE (license_document_url, planned_capacity, operating_hours, center_description) ON daycares FROM ankelba_tenant';
      END IF;
    END $$;

    ALTER TABLE daycares
      DROP COLUMN IF EXISTS center_description,
      DROP COLUMN IF EXISTS operating_hours,
      DROP COLUMN IF EXISTS planned_capacity,
      DROP COLUMN IF EXISTS license_document_url;

    ALTER TABLE daycare_applications
      DROP COLUMN IF EXISTS center_description,
      DROP COLUMN IF EXISTS operating_hours,
      DROP COLUMN IF EXISTS planned_capacity,
      DROP COLUMN IF EXISTS license_document_url,
      DROP COLUMN IF EXISTS address;

    DROP INDEX IF EXISTS idx_users_parent_normalized_email;
    DROP INDEX IF EXISTS users_parent_daycare_email_unique;
    DROP INDEX IF EXISTS users_non_parent_email_unique;

    ALTER TABLE users ADD CONSTRAINT users_email_unique UNIQUE (email);
  `);
};

