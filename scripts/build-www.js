'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'www');
const API_BASE = 'https://cadence-habit-tracker.onrender.com';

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

// Copy assets directory recursively (fonts, icons, etc.) — exclude hosted .apk and .zip binaries
const assetsSrc = path.join(ROOT, 'assets');
if (fs.existsSync(assetsSrc)) {
  fs.cpSync(assetsSrc, path.join(OUT, 'assets'), {
    recursive: true,
    filter: (src) => {
      const lower = src.toLowerCase();
      return !lower.endsWith('.apk') && !lower.endsWith('.zip');
    },
  });
}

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

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const APP_VERSION = String(pkg.version || '1.0.0');
const APP_VERSION_CODE = Number(pkg.apkVersionCode) || 1;
const NATIVE_VERSION_CODE = Number(pkg.nativeVersionCode) || APP_VERSION_CODE;

// Transform index.html for standalone offline APK mode:
// 1. Strip external Google Fonts links so mobile offline startup never stalls on DNS
// 2. Rewrite /features, /privacy, /terms to bundled static HTML files
// 3. Inject APK config & version globals before scripts
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<link[^>]+fonts\.googleapis\.com[^>]*>\s*/gi, '');
html = html.replace(/<link[^>]+fonts\.gstatic\.com[^>]*>\s*/gi, '');
html = rewriteApkLinks(html);
html = html.replace(
  '<script src="/i18n.js"></script>',
  `<script>window.CADENCE_OFFLINE_APK = true; window.ERADAY_API_BASE = "${API_BASE}"; window.ERADAY_APP_VERSION = "${APP_VERSION}"; window.ERADAY_APP_VERSION_CODE = ${APP_VERSION_CODE}; window.ERADAY_NATIVE_VERSION_CODE = ${NATIVE_VERSION_CODE};</script>\n  <script src="/i18n.js"></script>`
);
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

// Pure-Node ZIP builder (POSIX forward-slash paths for Android ZipInputStream compatibility)
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, prefix = '') {
  const entries = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      entries.push(...collectFiles(full, rel));
    } else if (stat.isFile()) {
      entries.push({ full, rel });
    }
  }
  return entries;
}

function buildZip(srcDir, outZipPath) {
  const files = collectFiles(srcDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { full, rel } of files) {
    const raw = fs.readFileSync(full);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = compressed.length < raw.length;
    const data = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(raw);
    const nameBuf = Buffer.from(rel, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outZipPath, Buffer.concat([...localParts, centralBuf, eocd]));
}

const bundleZipPath = path.join(ROOT, 'assets', 'eraday-web-bundle.zip');
buildZip(OUT, bundleZipPath);
const zipKb = Math.round(fs.statSync(bundleZipPath).size / 1024);

console.log(`Built standalone offline web bundle in ${OUT} + OTA zip (${zipKb} KB) at ${bundleZipPath}`);
