'use strict';
/**
 * src/modules/ai-guide/ai-guide.validator.js
 * Validation schema for AI Parent Guide inquiries.
 * SRS Refs: FR-AI-01–10
 */
const { Joi } = require('../../middleware/validator');

const aiGuideSchema = Joi.object({
  question: Joi.string().trim().min(1).max(1000).required(),
  child_id: Joi.number().integer().allow(null),
  session_id: Joi.number().integer().positive().allow(null).optional(),
  language: Joi.string().valid('en', 'am').optional(),
});

const createSessionSchema = Joi.object({
  title: Joi.string().trim().min(1).max(160).optional(),
  child_id: Joi.number().integer().allow(null).optional(),
});

module.exports = {
  aiGuideSchema,
  createSessionSchema,
};
