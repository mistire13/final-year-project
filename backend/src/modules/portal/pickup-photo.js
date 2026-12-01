'use strict';
const { createHash } = require('node:crypto');
const photoRevision = photo => photo ? createHash('sha256').update(photo).digest('hex') : null;
module.exports = { photoRevision };
