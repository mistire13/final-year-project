'use strict';
/**
 * Auth Validators — Joi schemas for auth endpoints
 * SRS Refs: NFR-USA-03, NFR-SEC-04
 */
const { Joi } = require('../../middleware/validator');
const { passwordSchema } = require('../../config/password-policy');

const loginSchema = Joi.object({
  email:      Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(255).required()
                .messages({ 'string.email': 'Please enter a valid email address', 'any.required': 'Email is required' }),
  password:   Joi.string().min(1).max(128).required()
                .messages({ 'string.min': 'Password is required', 'any.required': 'Password is required' }),
  daycare_id: Joi.number().integer().positive().optional(),
});

const switchDaycareSchema = Joi.object({
  daycare_id: Joi.number().integer().positive().required()
                .messages({ 'any.required': 'Daycare selection is required' }),
  password:   Joi.string().min(1).max(128).optional(),
});

const registerSchema = Joi.object({
  name:     Joi.string().trim().max(255).required()
              .messages({ 'string.empty': 'Please enter your full name', 'any.required': 'Please enter your full name' }),
  email:    Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(255).required()
              .messages({ 'string.email': 'Please enter a valid email address', 'any.required': 'Email is required' }),
  password: passwordSchema.required()
              .messages({ 'string.min': 'Password must be at least 8 characters', 'any.required': 'Password is required' }),
  phone:    Joi.string().allow(null, '').optional(),
});

const recoveryEmail = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(255).required();
const newPassword = passwordSchema.required();
const forgotPasswordSchema = Joi.object({ email: recoveryEmail });
const resetPasswordSchema = Joi.object({ token: Joi.string().pattern(/^lr1\.[a-f0-9]{64}\.[a-f0-9]{64}$/).required(), new_password: newPassword });
const changePasswordSchema = Joi.object({ current_password: Joi.string().max(128).required(), new_password: newPassword });
const languageSchema = Joi.object({ preferred_language: Joi.string().valid('en', 'am').required() });

module.exports = { loginSchema, switchDaycareSchema, registerSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, languageSchema };

