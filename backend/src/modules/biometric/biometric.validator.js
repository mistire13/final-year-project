'use strict';
/**
 * src/modules/biometric/biometric.validator.js
 * Validation schemas for Biometric enrollment & guardian verification.
 * SRS Refs: FR-BIO-01–10
 */
const { Joi } = require('../../middleware/validator');

const enrollSchema = Joi.object({
  guardian_link_id: Joi.number().integer().positive().required(),
  // The Arduino retains templates; the API accepts slot metadata only.
  reference_data: Joi.forbidden(),
  slot_id: Joi.number().integer().min(1).max(300).required(),
  device_id: Joi.string().trim().min(1).max(64).default('R307S'),
  recover_existing: Joi.boolean().default(false),
  identity_confirmed: Joi.boolean().valid(true).when('recover_existing', {is:true,then:Joi.required(),otherwise:Joi.forbidden()}),
});

const identifySchema = Joi.object({
  child_id: Joi.number().integer().positive().required(),
  slot_id: Joi.number().integer().min(1).max(300).required(),
});

const verifySchema = Joi.object({
  child_id: Joi.number().integer().required(),
  guardian_user_id: Joi.number().integer().required(),
  method: Joi.string().valid('biometric', 'manual').required(),
  sample_data: Joi.string().allow(null, ''),
});

module.exports = {
  enrollSchema,
  identifySchema,
  verifySchema,
};
