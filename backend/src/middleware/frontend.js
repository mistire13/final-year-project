'use strict';
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

function frontendRouter(directory) {
  const root = path.resolve(directory);
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error('FRONTEND_DIST must contain the exported index.html.');
  const router = express.Router();
  router.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next('router');
    next();
  });
  router.use(express.static(root, { index: 'index.html', setHeaders(res, file) {
    res.setHeader('Cache-Control', file.endsWith('.html') ? 'no-cache' : 'public, max-age=3600');
  } }));
  router.get('*', (req, res, next) => {
    if (!req.accepts('html') || path.extname(req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(root, 'index.html'));
  });
  return router;
}
module.exports = { frontendRouter };
