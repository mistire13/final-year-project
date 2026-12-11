'use strict';

/**
 * Migration 079:
 * Distinguish 3-day pre-expiry warnings from post-due overdue subscription alerts
 * so each daycare admin receives both a 3-day warning before period_end and an
 * overdue alert once the subscription period has ended.
 */

exports.up = async (knex) => {
  await knex.raw(`
    ALTER TABLE subscription_reminders
      ADD COLUMN IF NOT EXISTS alert_kind varchar(30) NOT NULL DEFAULT 'three_day_warning';

    ALTER TABLE subscription_reminders
      DROP CONSTRAINT IF EXISTS subscription_reminders_alert_kind_check;
    ALTER TABLE subscription_reminders
      ADD CONSTRAINT subscription_reminders_alert_kind_check
      CHECK (alert_kind IN ('three_day_warning', 'overdue_due'));

    ALTER TABLE subscription_reminders
      DROP CONSTRAINT IF EXISTS subscription_reminders_daycare_id_user_id_period_end_unique;

    DO $$
    DECLARE
      c_name text;
    BEGIN
      FOR c_name IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'subscription_reminders'::regclass
          AND contype = 'u'
          AND conname <> 'subscription_reminders_daycare_user_period_kind_unique'
      LOOP
        EXECUTE format('ALTER TABLE subscription_reminders DROP CONSTRAINT IF EXISTS %I', c_name);
      END LOOP;
    END $$;

    ALTER TABLE subscription_reminders
      ADD CONSTRAINT subscription_reminders_daycare_user_period_kind_unique
      UNIQUE (daycare_id, user_id, period_end, alert_kind);
  `);
};

exports.down = async (knex) => {
  await knex.raw(`
    DELETE FROM subscription_reminders WHERE alert_kind <> 'three_day_warning';
    ALTER TABLE subscription_reminders
      DROP CONSTRAINT IF EXISTS subscription_reminders_daycare_user_period_kind_unique;
    ALTER TABLE subscription_reminders
      DROP CONSTRAINT IF EXISTS subscription_reminders_alert_kind_check;
    ALTER TABLE subscription_reminders
      DROP COLUMN IF EXISTS alert_kind;
    ALTER TABLE subscription_reminders
      ADD CONSTRAINT subscription_reminders_daycare_id_user_id_period_end_unique
      UNIQUE (daycare_id, user_id, period_end);
  `);
};
