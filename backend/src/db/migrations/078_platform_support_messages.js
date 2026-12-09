'use strict';

/**
 * Migration 078:
 * Create platform_support_messages table for website & daycare-admin contact
 * inquiries (failed transactions, manual verification, refunds, onboarding,
 * billing), strictly owned/readable by ankelba_control (Super Admin), and
 * allow platform_support_messages as an audited target_table.
 */

exports.up = async (knex) => {
  await knex.raw(`
    CREATE TABLE IF NOT EXISTS platform_support_messages (
      id bigserial PRIMARY KEY,
      category varchar(40) NOT NULL CHECK (
        category IN (
          'failed_payment',
          'manual_verification',
          'refund_request',
          'registration_help',
          'subscription_billing',
          'general'
        )
      ),
      status varchar(30) NOT NULL DEFAULT 'open' CHECK (
        status IN ('open', 'in_progress', 'resolved', 'closed')
      ),
      sender_name varchar(200) NOT NULL CHECK (btrim(sender_name) <> ''),
      sender_email varchar(255) NOT NULL CHECK (btrim(sender_email) <> ''),
      sender_phone varchar(50),
      daycare_name varchar(200),
      daycare_id integer REFERENCES daycares(id) ON DELETE SET NULL,
      application_id integer REFERENCES daycare_applications(id) ON DELETE SET NULL,
      payment_intent_id uuid REFERENCES subscription_payment_intents(id) ON DELETE SET NULL,
      payment_reference varchar(255),
      subject varchar(250) NOT NULL CHECK (btrim(subject) <> ''),
      message text NOT NULL CHECK (btrim(message) <> ''),
      source_page varchar(120),
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      admin_notes text,
      reviewed_by integer REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at timestamptz,
      resolved_at timestamptz,
      version integer NOT NULL DEFAULT 1,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_platform_support_messages_status_created
      ON platform_support_messages (status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_platform_support_messages_email
      ON platform_support_messages (lower(sender_email));
    CREATE INDEX IF NOT EXISTS idx_platform_support_messages_daycare_id
      ON platform_support_messages (daycare_id) WHERE daycare_id IS NOT NULL;

    REVOKE ALL ON platform_support_messages FROM PUBLIC;
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_tenant') THEN
        EXECUTE 'REVOKE ALL ON platform_support_messages FROM ankelba_tenant';
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ankelba_control') THEN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE ON platform_support_messages TO ankelba_control';
        EXECUTE 'GRANT USAGE, SELECT ON SEQUENCE platform_support_messages_id_seq TO ankelba_control';
      END IF;
    END $$;

    ALTER TABLE platform_support_messages ENABLE ROW LEVEL SECURITY;
    ALTER TABLE platform_support_messages FORCE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS platform_support_messages_control ON platform_support_messages;
    CREATE POLICY platform_support_messages_control ON platform_support_messages
      TO ankelba_control USING (true) WITH CHECK (true);

    CREATE OR REPLACE FUNCTION public.ti_audit_actor()
    RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $$
    DECLARE actor_daycare integer; actor_role smallint;
    BEGIN
      IF NEW.actor_id IS NULL THEN RETURN NEW; END IF;
      SELECT daycare_id,role_id INTO actor_daycare,actor_role FROM public.users WHERE id=NEW.actor_id FOR KEY SHARE;
      IF NOT FOUND OR ((actor_daycare IS NOT NULL AND actor_daycare=NEW.daycare_id)
        OR (actor_daycare IS NULL AND actor_role=0 AND NEW.target_table IN
          ('daycares','subscription_packages','daycare_applications','subscription_payment_intents','subscription_payment_settings','platform_support_messages'))) IS NOT TRUE THEN
        RAISE EXCEPTION 'Audit actor does not belong to this scope' USING ERRCODE='23503';
      END IF;
      RETURN NEW;
    END $$;

    DROP POLICY IF EXISTS control_audit_read ON audit_logs;
    DROP POLICY IF EXISTS control_audit_insert ON audit_logs;
    CREATE POLICY control_audit_read ON audit_logs FOR SELECT TO ankelba_control USING(target_table IN
      ('daycares','subscription_packages','daycare_applications','subscription_payment_intents','subscription_payment_settings','platform_support_messages'));
    CREATE POLICY control_audit_insert ON audit_logs FOR INSERT TO ankelba_control WITH CHECK(target_table IN
      ('daycares','subscription_packages','daycare_applications','subscription_payment_intents','subscription_payment_settings','platform_support_messages'));
  `);
};

exports.down = async (knex) => {
  await knex.raw(`
    DROP POLICY IF EXISTS control_audit_read ON audit_logs;
    DROP POLICY IF EXISTS control_audit_insert ON audit_logs;
    CREATE POLICY control_audit_read ON audit_logs FOR SELECT TO ankelba_control USING(target_table IN
      ('daycares','subscription_packages','daycare_applications','subscription_payment_intents','subscription_payment_settings'));
    CREATE POLICY control_audit_insert ON audit_logs FOR INSERT TO ankelba_control WITH CHECK(target_table IN
      ('daycares','subscription_packages','daycare_applications','subscription_payment_intents','subscription_payment_settings'));

    CREATE OR REPLACE FUNCTION public.ti_audit_actor()
    RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $$
    DECLARE actor_daycare integer; actor_role smallint;
    BEGIN
      IF NEW.actor_id IS NULL THEN RETURN NEW; END IF;
      SELECT daycare_id,role_id INTO actor_daycare,actor_role FROM public.users WHERE id=NEW.actor_id FOR KEY SHARE;
      IF NOT FOUND OR ((actor_daycare IS NOT NULL AND actor_daycare=NEW.daycare_id)
        OR (actor_daycare IS NULL AND actor_role=0 AND NEW.target_table IN
          ('daycares','subscription_packages','daycare_applications','subscription_payment_intents','subscription_payment_settings'))) IS NOT TRUE THEN
        RAISE EXCEPTION 'Audit actor does not belong to this scope' USING ERRCODE='23503';
      END IF;
      RETURN NEW;
    END $$;

    DROP TABLE IF EXISTS platform_support_messages;
  `);
};

