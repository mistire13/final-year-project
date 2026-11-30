'use strict';
const Joi = require('joi');
const passwordSchema = Joi.string().min(12).max(72).custom((value, helpers) =>
  Buffer.byteLength(value, 'utf8') <= 72 ? value : helpers.error('any.custom', { message: 'Password must be at most 72 UTF-8 bytes.' })
).messages({ 'string.min': 'Password must be at least 12 characters', 'any.custom': 'Password must be at most 72 UTF-8 bytes.' });
module.exports = { passwordSchema };
