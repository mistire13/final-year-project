'use strict';
const { Joi } = require('../../middleware/validator');

// Uploaded CV/resume/certification document (PDF or image data URI, or web URL), with fallback for short legacy notes.
const qualificationsSchema = Joi.alternatives().try(
  Joi.string().valid('', null),
  Joi.string()
    .max(12 * 1024 * 1024)
    .pattern(/^(?:https?:\/\/[^\s]+|data:(?:application\/pdf|image\/(?:jpeg|png|webp|gif));base64,[A-Za-z0-9+/=]+)$/),
  Joi.string().trim().max(1000)
).allow(null);

const createUserSchema = Joi.object({
  name:     Joi.string().trim().max(150).required(),
  email:    Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(255).required(),
  password: require('../../config/password-policy').passwordSchema.required(),
  role:     Joi.string().valid('caregiver', 'parent').required(),
  phone:    Joi.string().trim().max(50).allow('', null),
  photo_url: require('./portrait.schema'),
  title:    Joi.string().trim().max(100).allow('', null),
  qualifications: qualificationsSchema,
  emergency_contact: Joi.string().trim().max(255).allow('', null),
  shift:    Joi.string().trim().max(100).allow('', null),
});

const updateUserSchema = Joi.object({
  name:  Joi.string().trim().max(150),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(255),
  phone: Joi.string().trim().max(50).allow('', null),
  photo_url: require('./portrait.schema'),
  title: Joi.string().trim().max(100).allow('', null),
  qualifications: qualificationsSchema,
  emergency_contact: Joi.string().trim().max(255).allow('', null),
  shift: Joi.string().trim().max(100).allow('', null),
}).min(1);

const updateStatusSchema = Joi.object({
  status: Joi.string().valid('active', 'inactive').required(),
});

const updateMyProfileSchema = Joi.object({
  name:  Joi.string().trim().max(150),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(255),
  phone: Joi.string().trim().max(50).allow('', null),
}).min(1);

module.exports = { createUserSchema, updateUserSchema, updateStatusSchema, updateMyProfileSchema };
