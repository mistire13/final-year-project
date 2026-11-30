'use strict';
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

const APK_FILENAME = 'Ankelba-Parent-v1.0.0.apk';
const APK_CONTENT_TYPE = 'application/vnd.android.package-archive';

function resolveExternalApkUrl() {
  const raw = String(process.env.ANDROID_APK_URL || process.env.APK_DOWNLOAD_URL || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && parsed.protocol === 'http:')
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function sendApkHeaders(res, filename = APK_FILENAME) {
  res.setHeader('Content-Type', APK_CONTENT_TYPE);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  // no-transform prevents proxies/CDNs from buffering or compressing binary streams,
  // preserving Content-Length and byte-range resume progress on mobile browsers.
  res.setHeader('Cache-Control', 'public, max-age=3600, no-transform');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function frontendRouter(directory) {
  const root = path.resolve(directory);
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error('FRONTEND_DIST must contain the exported index.html.');
  const router = express.Router();
  router.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next('router');
    next();
  });
  router.get('/app-release.json', (req, res) => {
    const externalUrl = resolveExternalApkUrl();
    const localApk = path.join(root, APK_FILENAME);
    let sizeBytes = null;
    try {
      const stat = fs.statSync(localApk);
      if (stat.isFile()) sizeBytes = stat.size;
    } catch {}
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      available: Boolean(externalUrl || sizeBytes),
      filename: APK_FILENAME,
      downloadUrl: externalUrl || `/${APK_FILENAME}`,
      external: Boolean(externalUrl),
      sizeBytes,
    });
  });
  router.get([`/${APK_FILENAME}`, '/download/apk'], (req, res, next) => {
    const externalUrl = resolveExternalApkUrl();
    if (externalUrl) {
      res.setHeader('Cache-Control', 'no-cache');
      return res.redirect(302, externalUrl);
    }
    const apkPath = path.join(root, APK_FILENAME);
    if (!fs.existsSync(apkPath)) return next();
    // Large mobile downloads over slower networks can exceed default socket idle cutoffs.
    req.setTimeout?.(0);
    res.setTimeout?.(0);
    req.socket?.setTimeout?.(0);
    sendApkHeaders(res, APK_FILENAME);
    return res.sendFile(apkPath, {
      acceptRanges: true,
      cacheControl: false,
      dotfiles: 'deny',
    }, err => {
      if (err && !res.headersSent) next(err);
    });
  });
  router.use(express.static(root, { index: 'index.html', setHeaders(res, file) {
    if (file.endsWith('.apk')) {
      sendApkHeaders(res, path.basename(file));
      return;
    }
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
