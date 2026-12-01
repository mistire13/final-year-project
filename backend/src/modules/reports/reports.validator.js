'use strict';
/**
 * src/modules/reports/reports.validator.js
 * Validation schemas for Daily Activity Reports.
 * SRS Refs: FR-DAR-01–08
 */
const { Joi } = require('../../middleware/validator');

const createReportSchema = Joi.object({
  child_id: Joi.number().integer().required(),
  caregiver_id: Joi.number().integer().positive().allow(null).optional(),
  report_date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).default(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())),
  session: Joi.string().valid('midday', 'end_of_day').default('end_of_day'),
  photo_url: require('../users/portrait.schema'),
  sleep_duration_min: Joi.number().integer().min(0).allow(null),
  sleep_notes: Joi.string().allow(null, ''),
  sleep_photo_url: require('../users/portrait.schema'),
  mood: Joi.string().valid('happy', 'calm', 'fussy', 'tired', 'excited').allow(null),
  behavior_notes: Joi.string().allow(null, ''),
  general_observations: Joi.string().allow(null, ''),
  meals: Joi.array().items(
    Joi.object({
      meal_type: Joi.string().valid('breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner').required(),
      description: Joi.string().allow('').default(''),
      portion: Joi.string().valid('good', 'fair', 'poor', 'none').allow(null),
      photo_url: require('../users/portrait.schema'),
    }).custom((val, helpers) => {
      if (!(val.description && val.description.trim()) && !val.photo_url) {
        return helpers.error('any.invalid');
      }
      return { ...val, description: (val.description || '').trim() };
    })
  ).default([]),
  activities: Joi.array().items(
    Joi.object({
      activity_type: Joi.string().valid('learning', 'play').required(),
      description: Joi.string().allow('').default(''),
      location: Joi.string().valid('indoor', 'outdoor', 'n_a').allow(null),
      photo_url: require('../users/portrait.schema'),
    }).custom((val, helpers) => {
      if (!(val.description && val.description.trim()) && !val.photo_url) {
        return helpers.error('any.invalid');
      }
      return { ...val, description: (val.description || '').trim() };
    })
  ).default([]),
});

module.exports = {
  createReportSchema,
};
