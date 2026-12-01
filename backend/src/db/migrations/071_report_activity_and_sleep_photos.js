'use strict';

/**
 * Migration 071 — Optional Photos for Learning, Play, and Sleep in Daily Reports
 * Adds optional `photo_url` to `report_activities` (learning & play) and optional
 * `sleep_photo_url` to `daily_reports`. Pictures remain completely optional.
 * SRS Refs: FR-DAR-01..08
 */

exports.up = async (knex) => {
  const hasActivityPhoto = await knex.schema.hasColumn('report_activities', 'photo_url');
  if (!hasActivityPhoto) {
    await knex.schema.alterTable('report_activities', (t) => {
      t.text('photo_url').nullable();
    });
  }

  const hasSleepPhoto = await knex.schema.hasColumn('daily_reports', 'sleep_photo_url');
  if (!hasSleepPhoto) {
    await knex.schema.alterTable('daily_reports', (t) => {
      t.text('sleep_photo_url').nullable();
    });
  }
};

exports.down = async (knex) => {
  const hasActivityPhoto = await knex.schema.hasColumn('report_activities', 'photo_url');
  if (hasActivityPhoto) {
    await knex.schema.alterTable('report_activities', (t) => {
      t.dropColumn('photo_url');
    });
  }

  const hasSleepPhoto = await knex.schema.hasColumn('daily_reports', 'sleep_photo_url');
  if (hasSleepPhoto) {
    await knex.schema.alterTable('daily_reports', (t) => {
      t.dropColumn('sleep_photo_url');
    });
  }
};

