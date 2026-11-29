'use strict';

/**
 * Migration 067 — Per-Meal Photos in Daily Reports
 * Adds optional `photo_url` column to `report_meals` so caregivers can attach
 * pictures for Breakfast, Lunch, Afternoon Snack, and other meals.
 */

exports.up = async (knex) => {
  const hasPhoto = await knex.schema.hasColumn('report_meals', 'photo_url');
  if (!hasPhoto) {
    await knex.schema.alterTable('report_meals', (t) => {
      t.text('photo_url').nullable();
    });
  }
};

exports.down = async (knex) => {
  const hasPhoto = await knex.schema.hasColumn('report_meals', 'photo_url');
  if (hasPhoto) {
    await knex.schema.alterTable('report_meals', (t) => {
      t.dropColumn('photo_url');
    });
  }
};

