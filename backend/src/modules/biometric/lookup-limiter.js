'use strict';
const rateLimit = require('express-rate-limit');

// A slot lookup reveals a possible guardian; limit enumeration per staff
// account without locking out manual identity checks or unrelated staff.
module.exports = function createLookupLimiter({max = 30, windowMs = 60_000} = {}) {
  return rateLimit({
    windowMs, max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: req => `${req.user.daycare_id}:${req.user.id}`,
    message: {error:'Too many scanner lookups. Wait a moment or use the manual identity check.'},
  });
};
