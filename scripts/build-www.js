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

// Copy assets directory recursively (fonts, icons, etc.)
const assetsSrc = path.join(ROOT, 'assets');
if (fs.existsSync(assetsSrc)) {
  fs.cpSync(assetsSrc, path.join(OUT, 'assets'), { recursive: true });
}

// Transform index.html for standalone offline APK mode:
// 1. Strip external Google Fonts links so mobile offline startup never stalls on DNS
// 2. Inject window.CADENCE_OFFLINE_APK = true and live API base URL before scripts
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\s*/gi, '');
html = html.replace(/<link[^>]+fonts\.gstatic\.com[^>]*>\s*/gi, '');
html = html.replace(
  '<script src="/i18n.js"></script>',
  '<script>window.CADENCE_OFFLINE_APK = true; window.ERADAY_API_BASE = "https://cadence-habit-tracker.onrender.com";</script>\n  <script src="/i18n.js"></script>'
);
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

console.log(`Built standalone offline web bundle in ${OUT}`);
