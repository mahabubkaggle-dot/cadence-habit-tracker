'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'www');

const FILES = [
  'styles.css',
  'i18n.js',
  'tasks.js',
  'checklists.js',
  'routine.js',
  'reminders.js',
  'app.js',
  'promo-engine.js',
  'favicon.svg',
  'manifest.webmanifest',
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const file of FILES) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(OUT, file));
  }
}

// Copy assets directory recursively (fonts, icons, etc.) — exclude any hosted .apk binary!
const assetsSrc = path.join(ROOT, 'assets');
if (fs.existsSync(assetsSrc)) {
  fs.cpSync(assetsSrc, path.join(OUT, 'assets'), {
    recursive: true,
    filter: (src) => !src.toLowerCase().endsWith('.apk'),
  });
}

const API_BASE = 'https://cadence-habit-tracker.onrender.com';

function rewriteApkLinks(source) {
  return source
    .replace(/__APP_BASE_URL__/g, API_BASE)
    .replace(/href="\/features"/g, 'href="/features.html"')
    .replace(/href="\/privacy"\s+target="_blank"\s+rel="noopener"/g, 'href="/privacy.html"')
    .replace(/href="\/privacy"/g, 'href="/privacy.html"')
    .replace(/href="\/terms"\s+target="_blank"\s+rel="noopener"/g, 'href="/terms.html"')
    .replace(/href="\/terms"/g, 'href="/terms.html"');
}

// Bundle static info/legal pages so Features, Privacy Policy, and Terms work offline inside the APK
for (const page of ['features.html', 'privacy.html', 'terms.html']) {
  const src = path.join(ROOT, page);
  if (fs.existsSync(src)) {
    const pageHtml = rewriteApkLinks(fs.readFileSync(src, 'utf8'));
    fs.writeFileSync(path.join(OUT, page), pageHtml, 'utf8');
  }
}

// Transform index.html for standalone offline APK mode:
// 1. Strip external Google Fonts links so mobile offline startup never stalls on DNS
// 2. Rewrite /features, /privacy, /terms to bundled static HTML files
// 3. Inject window.CADENCE_OFFLINE_APK = true and live API base URL before scripts
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\s*/gi, '');
html = html.replace(/<link[^>]+fonts\.gstatic\.com[^>]*>\s*/gi, '');
html = rewriteApkLinks(html);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const APP_VERSION = String(pkg.version || '1.0.0');
const APP_VERSION_CODE = Number(pkg.apkVersionCode) || 1;

html = html.replace(
  '<script src="/i18n.js"></script>',
  `<script>window.CADENCE_OFFLINE_APK = true; window.ERADAY_API_BASE = "${API_BASE}"; window.ERADAY_APP_VERSION = "${APP_VERSION}"; window.ERADAY_APP_VERSION_CODE = ${APP_VERSION_CODE};</script>\n  <script src="/i18n.js"></script>`
);
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

console.log(`Built standalone offline web bundle in ${OUT}`);
