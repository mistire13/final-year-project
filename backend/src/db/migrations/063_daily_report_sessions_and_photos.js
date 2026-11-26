'use strict';

/**
 * Migration 063 — Daily Report Sessions & Photos
 * Adds `session` ('midday' or 'end_of_day') and `photo_url` to `daily_reports`.
 * Updates uniqueness to UNIQUE(child_id, report_date, session) allowing twice-daily reports.
 * SRS Refs: FR-DAR-01..08, FR-COM-08
 */

exports.up = async (knex) => {
  const hasSession = await knex.schema.hasColumn('daily_reports', 'session');
  if (!hasSession) {
    await knex.schema.alterTable('daily_reports', (t) => {
      t.string('session', 20).notNullable().defaultTo('end_of_day');
    });
  }

  const hasPhoto = await knex.schema.hasColumn('daily_reports', 'photo_url');
  if (!hasPhoto) {
    await knex.schema.alterTable('daily_reports', (t) => {
      t.text('photo_url').nullable();
    });
  }

  await knex.raw(`ALTER TABLE daily_reports DROP CONSTRAINT IF EXISTS daily_reports_child_id_report_date_unique`);
  await knex.raw(`ALTER TABLE daily_reports DROP CONSTRAINT IF EXISTS daily_reports_child_date_session_unique`);
  await knex.raw(`ALTER TABLE daily_reports ADD CONSTRAINT daily_reports_child_date_session_unique UNIQUE (child_id, report_date, session)`);
  await knex.raw(`ALTER TABLE daily_reports DROP CONSTRAINT IF EXISTS chk_dr_session`);
  await knex.raw(`ALTER TABLE daily_reports ADD CONSTRAINT chk_dr_session CHECK (session IN ('midday', 'end_of_day'))`);
};

exports.down = async (knex) => {
  await knex.raw(`ALTER TABLE daily_reports DROP CONSTRAINT IF EXISTS chk_dr_session`);
  await knex.raw(`ALTER TABLE daily_reports DROP CONSTRAINT IF EXISTS daily_reports_child_date_session_unique`);
  await knex.raw(`ALTER TABLE daily_reports ADD CONSTRAINT daily_reports_child_id_report_date_unique UNIQUE (child_id, report_date)`);
  await knex.schema.alterTable('daily_reports', (t) => {
    t.dropColumn('photo_url');
    t.dropColumn('session');
  });
};

