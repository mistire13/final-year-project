'use strict';

if (process.env.NODE_ENV === 'production') {
  require('./start-production.cjs');
} else {
  require('../server');
}
