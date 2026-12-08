require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { query, withTransaction, initDatabase } = require('./db');
const { sendPasswordResetEmail, sendVerificationEmail } = require('./mailer');
const {
  SESSION_COOKIE,
  USER_SESSION_TTL_MS,
  ADMIN_SESSION_TTL_MS,
  DUMMY_PASSWORD_HASH,
  isAdminRole,
  getPermissions,
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  generateSessionToken,
  hashToken,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  getClientIp,
  checkLoginRateLimit,
  recordFailedLogin,
  clearLoginAttempts,
  checkApiRateLimit,
} = require('./auth');

const app = express();
const PORT = Number(process.env.PORT || 4173);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Security response headers (CSP, HSTS, Permissions-Policy, anti-clickjacking)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  const isCrossOriginAllowed =
    req.path.startsWith('/assets/') ||
    req.path.startsWith('/download/') ||
    MOBILE_APP_ORIGINS.has(String(req.headers.origin || '').trim());
  res.setHeader('Cross-Origin-Resource-Policy', isCrossOriginAllowed ? 'cross-origin' : 'same-origin');

  if (process.env.NODE_ENV === 'production' || req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  const isPromoPage = req.path === '/promo.html';
  const scriptSrc = isPromoPage ? "'self' 'unsafe-inline'" : "'self'";
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.googleusercontent.com",
      "media-src 'self' blob:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; ')
  );

  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});

// Global API rate limit + hardened Origin/Referer CSRF protection (+ Capacitor Android/iOS WebView CORS)
const MOBILE_APP_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

function isMobileAppOrigin(req) {
  return MOBILE_APP_ORIGINS.has(String(req.headers.origin || '').trim());
}

app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  const mobileOrigin = isMobileAppOrigin(req);
  if (mobileOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Cadence-Client');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') return res.status(204).end();
  }

  const apiRate = checkApiRateLimit(getClientIp(req));
  if (!apiRate.allowed) {
    res.setHeader('Retry-After', String(apiRate.retryAfterSec));
    return res.status(429).json({ error: 'Too many API requests. Please slow down.' });
  }

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (mobileOrigin) return next();

  const host = req.headers.host;
  const referer = req.headers.referer;
  const fetchSite = req.headers['sec-fetch-site'];

  if (fetchSite && !['same-origin', 'same-site', 'none'].includes(fetchSite)) {
    return res.status(403).json({ error: 'Cross-site request blocked (CSRF protection).' });
  }

  const sourceHeader = origin || referer;
  if (sourceHeader && host) {
    try {
      const sourceHost = new URL(sourceHeader).host;
      if (sourceHost !== host) {
        return res.status(403).json({ error: 'Cross-origin request blocked (CSRF protection).' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
  } else if (host && !req.is('application/json') && req.headers['content-length'] && req.headers['content-length'] !== '0') {
    return res.status(403).json({ error: 'Missing request origin (CSRF protection).' });
  }
  next();
});

// Strict allowlist for public frontend files (never expose server.js, db.js, auth.js, .env, schema.sql, package.json)
const PUBLIC_FILES = new Set([
  '/styles.css',
  '/app.js',
  '/tasks.js',
  '/checklists.js',
  '/routine.js',
  '/reminders.js',
  '/i18n.js',
  '/promo.html',
  '/promo-engine.js',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/sw.js',
  '/googlebdb69b7aa4d0e083.html',
]);

app.use('/assets', express.static(path.join(__dirname, 'assets'), { dotfiles: 'ignore' }));

app.get(Array.from(PUBLIC_FILES), (req, res) => {
  if (req.path === '/sw.js') {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
  } else if (req.path === '/manifest.webmanifest') {
    res.type('application/manifest+json');
  }
  res.sendFile(path.join(__dirname, req.path.slice(1)));
});

app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'privacy.html'));
});

app.get('/terms', (req, res) => {
  res.sendFile(path.join(__dirname, 'terms.html'));
});

app.get('/features', (req, res) => {
  const baseUrl = getAppBaseUrl(req);
  const template = fs.readFileSync(path.join(__dirname, 'features.html'), 'utf8');
  res.type('text/html').send(template.replace(/__APP_BASE_URL__/g, baseUrl));
});

function getAppVersionMeta(req) {
  let pkg = {};
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  } catch { /* ignore */ }
  const version = String(pkg.version || '1.0.0');
  const versionCode = Number(pkg.apkVersionCode) || 1;
  const nativeVersionCode = Number(pkg.nativeVersionCode) || versionCode;
  const releaseNotes = String(pkg.apkReleaseNotes || '');
  const baseUrl = getAppBaseUrl(req);
  const assetsApk = path.join(__dirname, 'assets', 'Eraday.apk');
  const distApk = path.join(__dirname, 'dist', 'Eraday-offline.apk');
  const apkFilePath = fs.existsSync(assetsApk) ? assetsApk : (fs.existsSync(distApk) ? distApk : '');
  const bundleZipPath = path.join(__dirname, 'assets', 'eraday-web-bundle.zip');
  const hasBundle = fs.existsSync(bundleZipPath);
  let bundleChecksum = '';
  if (hasBundle) {
    try {
      bundleChecksum = crypto.createHash('sha256').update(fs.readFileSync(bundleZipPath)).digest('hex');
    } catch { /* ignore */ }
  }
  const apkUrl = String(process.env.APK_DOWNLOAD_URL || '').trim() || `${baseUrl}/download/Eraday.apk`;
  const bundleUrl = `${baseUrl}/download/eraday-web-bundle.zip?v=${encodeURIComponent(version)}-${versionCode}`;
  return {
    version,
    versionCode,
    nativeVersionCode,
    releaseNotes,
    apkUrl,
    hasApk: Boolean(apkFilePath || process.env.APK_DOWNLOAD_URL),
    apkFilePath,
    bundleUrl,
    bundleChecksum,
    hasBundle: Boolean(hasBundle && bundleChecksum),
    bundleZipPath,
  };
}

app.get('/api/app/version', (req, res) => {
  const meta = getAppVersionMeta(req);
  res.json({
    version: meta.version,
    versionCode: meta.versionCode,
    nativeVersionCode: meta.nativeVersionCode,
    releaseNotes: meta.releaseNotes,
    bundleUrl: meta.bundleUrl,
    bundleChecksum: meta.bundleChecksum,
    hasBundle: meta.hasBundle,
    apkUrl: meta.apkUrl,
    hasApk: meta.hasApk,
  });
});

app.get('/download/eraday-web-bundle.zip', (req, res) => {
  const meta = getAppVersionMeta(req);
  if (!meta.hasBundle || !fs.existsSync(meta.bundleZipPath)) {
    return res.status(404).type('text/plain').send('OTA web bundle is not available yet.');
  }
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(meta.bundleZipPath);
});

app.get('/download/Eraday.apk', (req, res) => {
  const meta = getAppVersionMeta(req);
  if (!meta.apkFilePath || !fs.existsSync(meta.apkFilePath)) {
    return res.status(404).type('text/plain').send('APK download is not available yet.');
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="Eraday-v${meta.version}.apk"`);
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(meta.apkFilePath);
});

app.get('/robots.txt', (req, res) => {
  const baseUrl = getAppBaseUrl(req);
  res.type('text/plain').send([
    'User-agent: *',
    'Allow: /',
    'Allow: /features',
    'Allow: /privacy',
    'Allow: /terms',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /reset-password',
    'Disallow: /verify-email',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n'));
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = getAppBaseUrl(req);
  const today = formatDateKey(new Date());
  const urls = [
    { loc: `${baseUrl}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${baseUrl}/features`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${baseUrl}/privacy`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${baseUrl}/terms`, changefreq: 'monthly', priority: '0.4' },
  ];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
    '</urlset>',
  ].join('\n');
  res.type('application/xml').send(xml);
});

app.use((req, res, next) => {
  if (
    req.path.startsWith('/admin') ||
    req.path === '/reset-password' ||
    req.path === '/verify-email'
  ) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});

function formatDateKey(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  const d = new Date(value);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function safeServerError(err) {
  return process.env.NODE_ENV === 'production' ? 'Internal server error.' : err.message;
}

// ============================================================
// Real-Time Cross-Device Sync Hub (Server-Sent Events / SSE)
// ============================================================
const sseClientsByUser = new Map(); // userId -> Set<{ res, clientId }>

function getRequestClientId(req) {
  return String(req.headers['x-cadence-client'] || req.query?.clientId || '').trim().slice(0, 64);
}

function broadcastUserUpdate(userId, eventType = 'state', originClientId = '') {
  const clients = sseClientsByUser.get(userId);
  if (!clients || clients.size === 0) return;
  const payload = JSON.stringify({ type: eventType, ts: Date.now() });
  const frame = `event: update\ndata: ${payload}\n\n`;
  for (const client of clients) {
    if (originClientId && client.clientId && client.clientId === originClientId) continue;
    try {
      client.res.write(frame);
    } catch {
      clients.delete(client);
    }
  }
  if (clients.size === 0) sseClientsByUser.delete(userId);
}

async function writeAuditLog(entry) {
  try {
    await query(
      `INSERT INTO audit_logs (actor_id, actor_username, action, target_id, target_label, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        entry.actorId || null,
        String(entry.actorUsername || 'anonymous').slice(0, 60),
        String(entry.action || 'unknown').slice(0, 60),
        entry.targetId || null,
        String(entry.targetLabel || '').slice(0, 120),
        String(entry.details || '').slice(0, 400),
        String(entry.ipAddress || '').slice(0, 64),
      ]
    );
  } catch (err) {
    console.error('Audit log write warning:', err.message);
  }
}

async function createSession(userId, role) {
  const ttlMs = isAdminRole(role) ? ADMIN_SESSION_TTL_MS : USER_SESSION_TTL_MS;
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + ttlMs);
  await query(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)',
    [tokenHash, userId, expiresAt]
  );
  return { token, ttlMs, sameSite: isAdminRole(role) ? 'Strict' : 'Lax' };
}

function parseAvatarTransform(raw) {
  const fallback = { zoom: 1, nx: 0, ny: 0 };
  if (!raw) return fallback;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const zoom = Math.max(1, Math.min(3, Number(obj?.zoom) || 1));
    const nx = Math.max(-2, Math.min(2, Number(obj?.nx) || 0));
    const ny = Math.max(-2, Math.min(2, Number(obj?.ny) || 0));
    return { zoom, nx, ny };
  } catch {
    return fallback;
  }
}

function extractRawSessionToken(req) {
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  if (req.path === '/api/events' && typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE] || '';
}

async function getSessionUser(req) {
  const rawToken = extractRawSessionToken(req);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const result = await query(
    `SELECT u.id, u.username, u.email, u.display_name, u.role, u.is_active,
            u.deactivated_at, u.must_change_password, u.avatar_url, u.avatar_transform, s.expires_at
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token = $1`,
    [tokenHash]
  );

  const row = result.rows[0];
  if (!row) return null;

  if (!row.is_active || row.deactivated_at || new Date(row.expires_at) < new Date()) {
    await query('DELETE FROM sessions WHERE token = $1', [tokenHash]);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    email: row.email || '',
    displayName: row.display_name,
    role: row.role,
    avatarUrl: row.avatar_url || '',
    avatarTransform: parseAvatarTransform(row.avatar_transform),
    mustChangePassword: Boolean(row.must_change_password),
    token: tokenHash,
  };
}

async function requireAuth(req, res, next) {
  try {
    const user = await getSessionUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (user.mustChangePassword && req.path !== '/auth/change-password') {
      return res.status(403).json({
        error: 'You must update your password before continuing.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }
    req.user = user;
    next();
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
}

function requireUserRole(req, res, next) {
  if (!req.user || req.user.role !== 'user') {
    return res.status(403).json({ error: 'This endpoint is only available to regular user accounts.' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || !isAdminRole(req.user.role)) {
    return res.status(403).json({ error: 'Admin portal access required' });
  }
  req.permissions = getPermissions(req.user.role);
  next();
}

// ============================================================
// Health & Authentication Routes
// ============================================================

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1 AS ok');
    res.json({ ok: true, database: 'postgresql' });
  } catch (err) {
    res.status(503).json({ ok: false, error: safeServerError(err) });
  }
});

app.get('/api/auth/me', async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email || '',
        displayName: user.displayName,
        role: user.role,
        avatarUrl: user.avatarUrl || '',
        avatarTransform: user.avatarTransform || { zoom: 1, nx: 0, ny: 0 },
        permissions: getPermissions(user.role),
        mustChangePassword: user.mustChangePassword,
      },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase().slice(0, 160);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function getAppBaseUrl(req) {
  if (process.env.APP_BASE_URL && process.env.APP_BASE_URL.trim()) {
    return process.env.APP_BASE_URL.trim().replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

async function issueAndSendVerificationEmail(req, user) {
  await query(
    'DELETE FROM email_verification_tokens WHERE user_id = $1 AND used_at IS NULL',
    [user.id]
  );

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);

  await query(
    'INSERT INTO email_verification_tokens (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
    [tokenHash, user.id, expiresAt]
  );

  const verifyUrl = `${getAppBaseUrl(req)}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const delivery = await sendVerificationEmail({
    toEmail: user.email,
    username: user.username,
    displayName: user.displayName,
    verifyUrl,
  });

  return { verifyUrl, delivery };
}

app.post('/api/auth/register', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const rate = checkLoginRateLimit(`reg:${ip}`);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Too many requests. Try again in ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      });
    }

    const rawUsername = String(req.body?.username || '').trim().toLowerCase();
    const rawEmail = normalizeEmail(req.body?.email);
    const displayName = String(req.body?.displayName || '').trim() || rawUsername;
    const password = String(req.body?.password || '');

    if (!/^[a-z0-9._-]{3,32}$/.test(rawUsername)) {
      return res.status(400).json({
        error: 'Username must be 3–32 characters (letters, numbers, ., _, -).',
      });
    }
    if (!rawEmail || !isValidEmail(rawEmail)) {
      return res.status(400).json({ error: 'A valid email address is required to create an account.' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const existing = await query('SELECT id FROM users WHERE username = $1', [rawUsername]);
    if (existing.rows.length > 0) {
      recordFailedLogin(`reg:${ip}`);
      return res.status(409).json({ error: 'That username is already taken.' });
    }

    const existingEmail = await query('SELECT id FROM users WHERE LOWER(email) = $1', [rawEmail]);
    if (existingEmail.rows.length > 0) {
      recordFailedLogin(`reg:${ip}`);
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    const userId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const passwordHash = hashPassword(password);
    const safeDisplayName = displayName.slice(0, 100);

    await query(
      `INSERT INTO users (id, username, email, display_name, password_hash, role, is_active, email_verified, must_change_password)
       VALUES ($1, $2, $3, $4, $5, 'user', TRUE, FALSE, FALSE)`,
      [userId, rawUsername, rawEmail, safeDisplayName, passwordHash]
    );

    const { verifyUrl, delivery } = await issueAndSendVerificationEmail(req, {
      id: userId,
      username: rawUsername,
      email: rawEmail,
      displayName: safeDisplayName,
    });

    await writeAuditLog({
      actorId: userId,
      actorUsername: rawUsername,
      action: 'auth.register',
      targetId: userId,
      targetLabel: rawUsername,
      details: `Self-registered; verification email sent (${delivery.mode})`,
      ipAddress: ip,
    });

    const payload = {
      requiresVerification: true,
      email: rawEmail,
      message: `Account created! We sent a verification link to ${rawEmail}. Please verify your email before signing in.`,
    };
    if (process.env.NODE_ENV !== 'production' && delivery.mode === 'dev_preview') {
      payload.devVerifyUrl = verifyUrl;
    }
    res.status(201).json(payload);
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.get('/api/auth/verify-email', async (req, res) => {
  try {
    const rawToken = String(req.query?.token || '').trim();
    if (!rawToken || rawToken.length < 32) {
      return res.status(400).json({ error: 'Invalid or missing verification link.' });
    }

    const tokenHash = hashToken(rawToken);
    const result = await query(
      `SELECT t.user_id, t.expires_at, t.used_at,
              u.username, u.email, u.display_name, u.role, u.is_active,
              u.must_change_password, u.avatar_url, u.avatar_transform
       FROM email_verification_tokens t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = $1`,
      [tokenHash]
    );

    const row = result.rows[0];
    if (!row || row.used_at || !row.is_active || new Date(row.expires_at) < new Date()) {
      return res.status(400).json({ error: 'This verification link is invalid or has expired. Please request a new one.' });
    }

    await withTransaction(async (client) => {
      await client.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [row.user_id]);
      await client.query('UPDATE email_verification_tokens SET used_at = NOW() WHERE token_hash = $1', [tokenHash]);
    });

    const { token, ttlMs, sameSite } = await createSession(row.user_id, row.role);
    setSessionCookie(req, res, token, ttlMs, sameSite);

    await writeAuditLog({
      actorId: row.user_id,
      actorUsername: row.username,
      action: 'auth.email_verified',
      targetId: row.user_id,
      targetLabel: row.username,
      details: 'Email verified via activation link',
      ipAddress: getClientIp(req),
    });

    res.json({
      ok: true,
      user: {
        id: row.user_id,
        username: row.username,
        email: row.email || '',
        displayName: row.display_name,
        role: row.role,
        avatarUrl: row.avatar_url || '',
        avatarTransform: parseAvatarTransform(row.avatar_transform),
        permissions: getPermissions(row.role),
        mustChangePassword: Boolean(row.must_change_password),
      },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/auth/resend-verification', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const rate = checkLoginRateLimit(`verify:${ip}`);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Too many requests. Try again in ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      });
    }

    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    if (!identifier) {
      return res.status(400).json({ error: 'Email or username is required.' });
    }

    recordFailedLogin(`verify:${ip}`);

    const genericMessage =
      'If an unverified account matches that email or username, a new verification link has been sent.';

    const lookup = await query(
      `SELECT id, username, email, display_name, role, is_active, email_verified
       FROM users
       WHERE username = $1 OR (email IS NOT NULL AND LOWER(email) = $1)`,
      [identifier]
    );

    const user = lookup.rows[0];
    if (!user || !user.is_active || user.role !== 'user' || user.email_verified || !user.email) {
      return res.json({ ok: true, message: genericMessage });
    }

    const { verifyUrl, delivery } = await issueAndSendVerificationEmail(req, {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.display_name,
    });

    await writeAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: 'auth.verification_resent',
      targetId: user.id,
      targetLabel: user.username,
      details: `Resent verification email (${delivery.mode})`,
      ipAddress: ip,
    });

    const payload = { ok: true, message: genericMessage };
    if (process.env.NODE_ENV !== 'production' && delivery.mode === 'dev_preview') {
      payload.devVerifyUrl = verifyUrl;
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

async function handlePortalLogin(req, res, expectedRole) {
  try {
    const ip = getClientIp(req);
    const identifier = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const rateKey = `login:${expectedRole}:${ip}:${identifier || '_'}`;

    const rate = checkLoginRateLimit(rateKey);
    if (!rate.allowed) {
      await writeAuditLog({
        actorUsername: identifier || 'anonymous',
        action: 'auth.login_rate_limited',
        targetLabel: identifier,
        details: `Rate limit exceeded on ${expectedRole} portal; retry after ${rate.retryAfterSec}s`,
        ipAddress: ip,
      });
      return res.status(429).json({
        error: `Too many failed sign-in attempts. Try again in ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      });
    }

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const result = await query(
      `SELECT id, username, email, display_name, password_hash, role, is_active,
              deactivated_at, email_verified, must_change_password, avatar_url, avatar_transform
       FROM users
       WHERE username = $1 OR (email IS NOT NULL AND LOWER(email) = $1)`,
      [identifier]
    );

    const user = result.rows[0];
    const passwordMatches = user
      ? verifyPassword(password, user.password_hash)
      : (verifyPassword(password, DUMMY_PASSWORD_HASH), false);

    if (!user || !passwordMatches) {
      recordFailedLogin(rateKey);
      await writeAuditLog({
        actorId: user?.id || null,
        actorUsername: identifier,
        action: 'auth.login_failed',
        targetId: user?.id || null,
        targetLabel: identifier,
        details: `Invalid credentials on ${expectedRole} portal`,
        ipAddress: ip,
      });
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const roleAllowed = expectedRole === 'admin' ? isAdminRole(user.role) : user.role === 'user';
    if (!roleAllowed) {
      recordFailedLogin(rateKey);
      await writeAuditLog({
        actorId: user.id,
        actorUsername: user.username,
        action: 'auth.login_failed',
        targetId: user.id,
        targetLabel: user.username,
        details: `Role "${user.role}" denied on ${expectedRole} portal`,
        ipAddress: ip,
      });
      if (expectedRole === 'admin') {
        return res.status(403).json({ error: 'Staff or administrator account required for the Admin Portal.' });
      }
      return res.status(403).json({ error: 'Staff and admin accounts must sign in through the Admin Portal (/admin/login).' });
    }

    if (!user.is_active) {
      recordFailedLogin(rateKey);
      await writeAuditLog({
        actorId: user.id,
        actorUsername: user.username,
        action: 'auth.login_failed',
        targetId: user.id,
        targetLabel: user.username,
        details: 'Account is disabled',
        ipAddress: ip,
      });
      return res.status(403).json({ error: 'This account has been disabled by an administrator.' });
    }

    if (user.role === 'user' && !user.email_verified) {
      return res.status(403).json({
        error: 'Please verify your email address before signing in.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email || '',
      });
    }

    clearLoginAttempts(rateKey);

    const wasDeactivated = Boolean(user.deactivated_at);
    if (wasDeactivated) {
      await query('UPDATE users SET deactivated_at = NULL WHERE id = $1', [user.id]);
      await writeAuditLog({
        actorId: user.id,
        actorUsername: user.username,
        action: 'account.reactivated',
        targetId: user.id,
        targetLabel: user.username,
        details: 'Account automatically reactivated upon sign-in',
        ipAddress: ip,
      });
    }

    const { token, ttlMs, sameSite } = await createSession(user.id, user.role);
    setSessionCookie(req, res, token, ttlMs, sameSite);

    await writeAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: 'auth.login_success',
      targetId: user.id,
      targetLabel: user.username,
      details: `Signed in via ${expectedRole} portal`,
      ipAddress: ip,
    });

    const payload = {
      reactivated: wasDeactivated,
      user: {
        id: user.id,
        username: user.username,
        email: user.email || '',
        displayName: user.display_name,
        role: user.role,
        avatarUrl: user.avatar_url || '',
        avatarTransform: parseAvatarTransform(user.avatar_transform),
        permissions: getPermissions(user.role),
        mustChangePassword: Boolean(user.must_change_password),
      },
    };
    if (isMobileAppOrigin(req) && expectedRole === 'user') {
      payload.token = token;
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
}

app.post('/api/auth/login', (req, res) => handlePortalLogin(req, res, 'user'));
app.post('/api/admin/login', (req, res) => handlePortalLogin(req, res, 'admin'));

// ============================================================
// Google OAuth 2.0 Sign-In (/api/auth/google & callback)
// ============================================================
function getGoogleOAuthConfig(req) {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const callbackUrl = String(process.env.GOOGLE_CALLBACK_URL || '').trim() || `${getAppBaseUrl(req)}/api/auth/google/callback`;
  return { clientId, clientSecret, callbackUrl, configured: Boolean(clientId && clientSecret) };
}

function parseCookieValue(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return '';
}

function setOAuthStateCookie(req, res, stateVal) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  const parts = [
    `cadence_oauth_state=${encodeURIComponent(stateVal)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=600',
  ];
  if (isSecure) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

function clearOAuthStateCookie(req, res) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  const parts = [
    'cadence_oauth_state=',
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecure) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

async function generateUniqueUsernameFromEmail(email, displayName) {
  const baseRaw = (String(email || '').split('@')[0] || String(displayName || 'user'))
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24);
  const base = baseRaw.length >= 3 ? baseRaw : `user_${crypto.randomBytes(2).toString('hex')}`;
  const check = await query('SELECT id FROM users WHERE LOWER(username) = LOWER($1)', [base]);
  if (check.rows.length === 0) return base;
  for (let i = 0; i < 6; i++) {
    const candidate = `${base.slice(0, 20)}_${crypto.randomBytes(2).toString('hex')}`;
    const c = await query('SELECT id FROM users WHERE LOWER(username) = LOWER($1)', [candidate]);
    if (c.rows.length === 0) return candidate;
  }
  return `user_${Date.now().toString(36)}`;
}

app.get('/api/auth/providers', (req, res) => {
  const g = getGoogleOAuthConfig(req);
  res.json({ google: g.configured });
});

app.get('/api/auth/google', (req, res) => {
  const g = getGoogleOAuthConfig(req);
  const isMobile = String(req.query.mobile || '').trim() === '1';
  if (!g.configured) {
    return res.redirect(
      isMobile
        ? 'eraday://auth-callback?auth_error=google_not_configured'
        : '/?auth_error=google_not_configured'
    );
  }
  const stateVal = `${isMobile ? 'm_' : 'w_'}${crypto.randomBytes(32).toString('hex')}`;
  setOAuthStateCookie(req, res, stateVal);
  const params = new URLSearchParams({
    client_id: g.clientId,
    redirect_uri: g.callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state: stateVal,
    prompt: 'select_account',
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (req, res) => {
  const g = getGoogleOAuthConfig(req);
  const ip = getClientIp(req);
  const returnedError = String(req.query.error || '').trim();
  const code = String(req.query.code || '').trim();
  const stateParam = String(req.query.state || '').trim();
  const stateCookie = parseCookieValue(req, 'cadence_oauth_state');
  const isMobile = stateParam.startsWith('m_') || stateCookie.startsWith('m_');
  const redirectError = (errCode) =>
    res.redirect(
      isMobile
        ? `eraday://auth-callback?auth_error=${encodeURIComponent(errCode)}`
        : `/?auth_error=${encodeURIComponent(errCode)}`
    );
  clearOAuthStateCookie(req, res);

  if (!g.configured) {
    return redirectError('google_not_configured');
  }
  if (returnedError) {
    return redirectError('google_cancelled');
  }
  if (!code || !stateParam || !stateCookie || stateParam.length !== stateCookie.length) {
    return redirectError('google_state_mismatch');
  }
  const stateOk = crypto.timingSafeEqual(Buffer.from(stateParam), Buffer.from(stateCookie));
  if (!stateOk) {
    return redirectError('google_state_mismatch');
  }

  try {
    // 1. Exchange authorization code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: g.clientId,
        client_secret: g.clientSecret,
        redirect_uri: g.callbackUrl,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      return redirectError('google_token_failed');
    }
    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;
    if (!accessToken) {
      return redirectError('google_token_failed');
    }

    // 2. Fetch verified user profile from Google OIDC UserInfo
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!infoRes.ok) {
      return redirectError('google_profile_failed');
    }
    const profile = await infoRes.json();
    const googleId = String(profile.sub || '').trim();
    const email = String(profile.email || '').trim().toLowerCase();
    const emailVerified = Boolean(profile.email_verified);
    const displayName = String(profile.name || email.split('@')[0] || 'Eraday User').trim().slice(0, 100);
    const picture = String(profile.picture || '').trim();

    if (!googleId || !email || !emailVerified) {
      return redirectError('google_email_unverified');
    }

    // 3. Find existing user by google_id or verified email, or create a new user
    let userRes = await query(
      'SELECT id, username, email, display_name, role, is_active, deactivated_at, avatar_url, google_id FROM users WHERE google_id = $1',
      [googleId]
    );
    let user = userRes.rows[0];

    if (!user) {
      userRes = await query(
        'SELECT id, username, email, display_name, role, is_active, deactivated_at, avatar_url, google_id FROM users WHERE LOWER(email) = LOWER($1)',
        [email]
      );
      user = userRes.rows[0];
    }

    if (user) {
      if (user.role !== 'user') {
        return redirectError('google_admin_blocked');
      }
      if (!user.is_active) {
        return redirectError('account_suspended');
      }
      const nextAvatar = user.avatar_url || picture || null;
      await query(
        `UPDATE users
         SET google_id = COALESCE(google_id, $1),
             email_verified = TRUE,
             deactivated_at = NULL,
             avatar_url = COALESCE(NULLIF(avatar_url, ''), $2)
         WHERE id = $3`,
        [googleId, nextAvatar, user.id]
      );
    } else {
      const newId = `u_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const username = await generateUniqueUsernameFromEmail(email, displayName);
      const randomPassHash = hashPassword(crypto.randomBytes(32).toString('hex'));
      await query(
        `INSERT INTO users (id, username, email, display_name, password_hash, role, is_active, email_verified, must_change_password, avatar_url, google_id)
         VALUES ($1, $2, $3, $4, $5, 'user', TRUE, TRUE, FALSE, $6, $7)`,
        [newId, username, email, displayName, randomPassHash, picture || null, googleId]
      );
      user = { id: newId, username, role: 'user' };
    }

    const { token, ttlMs, sameSite } = await createSession(user.id, 'user');
    setSessionCookie(req, res, token, ttlMs, sameSite);

    await writeAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: 'auth.google_login',
      targetId: user.id,
      targetLabel: user.username,
      details: isMobile ? 'Signed in with Google OAuth 2.0 (Android APK)' : 'Signed in with Google OAuth 2.0',
      ipAddress: ip,
    });

    if (isMobile) {
      return res.redirect(`eraday://auth-callback?token=${encodeURIComponent(token)}`);
    }
    return res.redirect('/');
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return redirectError('google_failed');
  }
});

app.post('/api/auth/deactivate', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Staff and admin accounts cannot be self-deactivated.' });
    }

    const password = String(req.body?.password || '');
    if (!password) {
      return res.status(400).json({ error: 'Please enter your current password to confirm.' });
    }

    const userRes = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const row = userRes.rows[0];
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    await withTransaction(async (client) => {
      await client.query('UPDATE users SET deactivated_at = NOW() WHERE id = $1', [req.user.id]);
      await client.query('DELETE FROM sessions WHERE user_id = $1', [req.user.id]);
    });

    const clients = sseClientsByUser.get(req.user.id);
    if (clients) {
      for (const client of clients) {
        try {
          client.res.end();
        } catch { /* ignore */ }
      }
      sseClientsByUser.delete(req.user.id);
    }

    await writeAuditLog({
      actorId: req.user.id,
      actorUsername: req.user.username,
      action: 'account.deactivated',
      targetId: req.user.id,
      targetLabel: req.user.username,
      details: 'User temporarily deactivated account until next login',
      ipAddress: getClientIp(req),
    });

    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/auth/account', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Staff and admin accounts cannot be self-deleted.' });
    }

    const confirmation = String(req.body?.confirmation || '').trim().toUpperCase();
    if (confirmation !== 'DELETE') {
      return res.status(400).json({ error: 'Please type DELETE to permanently delete your account.' });
    }

    const userId = req.user.id;
    const username = req.user.username;

    await writeAuditLog({
      actorId: userId,
      actorUsername: username,
      action: 'account.deleted',
      targetId: userId,
      targetLabel: username,
      details: 'User permanently deleted account and all associated data',
      ipAddress: getClientIp(req),
    });

    await query('DELETE FROM users WHERE id = $1', [userId]);

    const clients = sseClientsByUser.get(userId);
    if (clients) {
      for (const client of clients) {
        try {
          client.res.end();
        } catch { /* ignore */ }
      }
      sseClientsByUser.delete(userId);
    }

    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.patch('/api/auth/profile', requireAuth, async (req, res) => {
  try {
    const displayName = String(req.body?.displayName || '').trim().slice(0, 100);
    if (!displayName) {
      return res.status(400).json({ error: 'Display name is required.' });
    }

    let nextAvatarUrl = req.user.avatarUrl || '';
    if (req.body?.avatarUrl !== undefined) {
      const rawAvatar = String(req.body.avatarUrl || '').trim();
      if (rawAvatar === '') {
        nextAvatarUrl = '';
      } else if (/^data:image\/(png|jpeg|jpg|webp);base64,/.test(rawAvatar) && rawAvatar.length <= 900000) {
        nextAvatarUrl = rawAvatar;
      } else {
        return res.status(400).json({ error: 'Invalid profile picture format or image is too large.' });
      }
    }

    const nextTransform =
      nextAvatarUrl === ''
        ? { zoom: 1, nx: 0, ny: 0 }
        : req.body?.avatarTransform !== undefined
          ? parseAvatarTransform(req.body.avatarTransform)
          : req.user.avatarTransform || { zoom: 1, nx: 0, ny: 0 };

    let nextEmail = req.user.email || '';
    if (req.body?.email !== undefined) {
      const candidateEmail = normalizeEmail(req.body.email);
      if (candidateEmail && !isValidEmail(candidateEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (candidateEmail) {
        const dup = await query(
          'SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2',
          [candidateEmail, req.user.id]
        );
        if (dup.rows.length > 0) {
          return res.status(409).json({ error: 'That email address is already linked to another account.' });
        }
      }
      nextEmail = candidateEmail;
    }

    await query(
      'UPDATE users SET display_name = $1, email = $2, avatar_url = $3, avatar_transform = $4 WHERE id = $5',
      [displayName, nextEmail || null, nextAvatarUrl || null, nextAvatarUrl ? JSON.stringify(nextTransform) : null, req.user.id]
    );

    await writeAuditLog({
      actorId: req.user.id,
      actorUsername: req.user.username,
      action: 'auth.profile_updated',
      targetId: req.user.id,
      targetLabel: req.user.username,
      details: `Updated profile (${displayName})`,
      ipAddress: getClientIp(req),
    });

    broadcastUserUpdate(req.user.id, 'profile', getRequestClientId(req));

    res.json({
      user: {
        id: req.user.id,
        username: req.user.username,
        email: nextEmail,
        displayName,
        role: req.user.role,
        avatarUrl: nextAvatarUrl,
        avatarTransform: nextTransform,
        permissions: getPermissions(req.user.role),
        mustChangePassword: false,
      },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required' });

    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) return res.status(400).json({ error: pwErr });
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from your current password.' });
    }

    const resUser = await query('SELECT password_hash FROM users WHERE id = $1', [user.id]);
    const row = resUser.rows[0];
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const newHash = hashPassword(newPassword);
    await withTransaction(async (client) => {
      await client.query(
        'UPDATE users SET password_hash = $1, must_change_password = FALSE WHERE id = $2',
        [newHash, user.id]
      );
      await client.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
    });

    const { token, ttlMs, sameSite } = await createSession(user.id, user.role);
    setSessionCookie(req, res, token, ttlMs, sameSite);

    await writeAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: 'auth.password_changed',
      targetId: user.id,
      targetLabel: user.username,
      details: 'Password updated and existing sessions rotated',
      ipAddress: getClientIp(req),
    });

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email || '',
        displayName: user.displayName,
        role: user.role,
        avatarUrl: user.avatarUrl || '',
        avatarTransform: user.avatarTransform || { zoom: 1, nx: 0, ny: 0 },
        permissions: getPermissions(user.role),
        mustChangePassword: false,
      },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const rate = checkLoginRateLimit(`forgot:${ip}`);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Too many reset requests. Try again in ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      });
    }

    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    if (!identifier) {
      return res.status(400).json({ error: 'Please enter your email address or username.' });
    }

    recordFailedLogin(`forgot:${ip}`);

    const genericMessage =
      'If an account matches that email or username, a password reset link has been sent.';

    const lookup = await query(
      `SELECT id, username, email, display_name, role, is_active
       FROM users
       WHERE username = $1 OR (email IS NOT NULL AND LOWER(email) = $1)`,
      [identifier]
    );

    const user = lookup.rows[0];
    if (!user || !user.is_active || user.role !== 'user') {
      return res.json({ ok: true, message: genericMessage });
    }

    await query(
      'DELETE FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL',
      [user.id]
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await query(
      'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [tokenHash, user.id, expiresAt]
    );

    const resetUrl = `${getAppBaseUrl(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const delivery = await sendPasswordResetEmail({
      toEmail: user.email || '',
      username: user.username,
      displayName: user.display_name,
      resetUrl,
    });

    await writeAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: 'auth.password_reset_requested',
      targetId: user.id,
      targetLabel: user.username,
      details: `Reset link issued (${delivery.mode})`,
      ipAddress: ip,
    });

    const payload = { ok: true, message: genericMessage };
    if (process.env.NODE_ENV !== 'production' && delivery.mode === 'dev_preview') {
      payload.devResetUrl = resetUrl;
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.get('/api/auth/reset-password/verify', async (req, res) => {
  try {
    const rawToken = String(req.query?.token || '').trim();
    if (!rawToken || rawToken.length < 32) {
      return res.status(400).json({ valid: false, error: 'Invalid or missing reset token.' });
    }

    const tokenHash = hashToken(rawToken);
    const result = await query(
      `SELECT t.expires_at, t.used_at, u.username, u.is_active, u.role
       FROM password_reset_tokens t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = $1`,
      [tokenHash]
    );

    const row = result.rows[0];
    if (!row || row.used_at || !row.is_active || row.role !== 'user' || new Date(row.expires_at) < new Date()) {
      return res.status(400).json({ valid: false, error: 'This password reset link is invalid or has expired.' });
    }

    res.json({ valid: true, username: row.username });
  } catch (err) {
    res.status(500).json({ valid: false, error: safeServerError(err) });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const rate = checkLoginRateLimit(`reset:${ip}`);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Too many attempts. Try again in ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      });
    }
    recordFailedLogin(`reset:${ip}`);

    const rawToken = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!rawToken || rawToken.length < 32) {
      return res.status(400).json({ error: 'Invalid or missing reset token.' });
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const tokenHash = hashToken(rawToken);
    const result = await query(
      `SELECT t.user_id, t.expires_at, t.used_at, u.username, u.is_active, u.role
       FROM password_reset_tokens t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = $1`,
      [tokenHash]
    );

    const row = result.rows[0];
    if (!row || row.used_at || !row.is_active || row.role !== 'user' || new Date(row.expires_at) < new Date()) {
      return res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
    }

    const newHash = hashPassword(newPassword);
    await withTransaction(async (client) => {
      await client.query(
        'UPDATE users SET password_hash = $1, must_change_password = FALSE WHERE id = $2',
        [newHash, row.user_id]
      );
      await client.query(
        'UPDATE password_reset_tokens SET used_at = NOW() WHERE token_hash = $1',
        [tokenHash]
      );
      await client.query('DELETE FROM sessions WHERE user_id = $1', [row.user_id]);
    });

    await writeAuditLog({
      actorId: row.user_id,
      actorUsername: row.username,
      action: 'auth.password_reset_completed',
      targetId: row.user_id,
      targetLabel: row.username,
      details: 'Password reset completed via recovery link; existing sessions invalidated',
      ipAddress: ip,
    });

    res.json({ ok: true, message: 'Password updated! You can now sign in with your new password.' });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const user = await getSessionUser(req).catch(() => null);
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE];
    if (token) {
      await query('DELETE FROM sessions WHERE token = $1', [hashToken(token)]);
      if (user) {
        await writeAuditLog({
          actorId: user.id,
          actorUsername: user.username,
          action: 'auth.logout',
          targetId: user.id,
          targetLabel: user.username,
          details: 'Signed out',
          ipAddress: getClientIp(req),
        });
      }
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

// ============================================================
// User Habit & Journal Routes (Scoped to req.user.id)
// ============================================================

app.get('/api/events', requireAuth, requireUserRole, (req, res) => {
  const userId = req.user.id;
  const clientId = getRequestClientId(req);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const clientEntry = { res, clientId };
  if (!sseClientsByUser.has(userId)) {
    sseClientsByUser.set(userId, new Set());
  }
  sseClientsByUser.get(userId).add(clientEntry);

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    const set = sseClientsByUser.get(userId);
    if (set) {
      set.delete(clientEntry);
      if (set.size === 0) sseClientsByUser.delete(userId);
    }
  });
});

function normalizeScheduleDays(raw) {
  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw.map((n) => parseInt(n, 10));
  } else if (typeof raw === 'string' && raw.trim()) {
    arr = raw.split(',').map((n) => parseInt(n.trim(), 10));
  }
  const clean = [...new Set(arr.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b);
  return clean.length > 0 ? clean : [0, 1, 2, 3, 4, 5, 6];
}

function serializeScheduleDays(raw) {
  return normalizeScheduleDays(raw).join(',');
}

app.get('/api/state', requireAuth, requireUserRole, async (req, res) => {
  try {
    const userId = req.user.id;
    const [settingsRes, habitsRes, habitLogsRes, journalsRes] = await Promise.all([
      query('SELECT setting_key, setting_value FROM app_settings WHERE user_id = $1', [userId]),
      query(
        `SELECT id, name, category, goal, target_count, schedule_days, icon, color, created_at
         FROM habits
         WHERE user_id = $1
         ORDER BY sort_order ASC`,
        [userId]
      ),
      query(
        `SELECT hl.habit_id, hl.log_date, hl.completed, hl.count, hl.note
         FROM habit_logs hl
         INNER JOIN habits h ON h.id = hl.habit_id
         WHERE h.user_id = $1`,
        [userId]
      ),
      query('SELECT log_date, journal, mood FROM daily_journals WHERE user_id = $1', [userId]),
    ]);

    const settings = Object.fromEntries(
      settingsRes.rows.map((r) => [r.setting_key, r.setting_value])
    );

    const habits = habitsRes.rows.map((h) => ({
      id: h.id,
      name: h.name,
      category: h.category,
      goal: h.goal || '',
      targetCount: Math.max(1, Number(h.target_count) || 1),
      scheduleDays: normalizeScheduleDays(h.schedule_days),
      icon: h.icon || 'activity',
      color: h.color || '#0f766e',
      createdAt: formatDateKey(h.created_at),
    }));

    const logs = {};
    const ensureDay = (dateKey) => {
      if (!logs[dateKey]) {
        logs[dateKey] = { completed: {}, counts: {}, notes: {}, journal: '', mood: '' };
      }
      return logs[dateKey];
    };

    const habitTargetById = new Map(habits.map((h) => [h.id, h.targetCount]));
    for (const row of habitLogsRes.rows) {
      const dateKey = formatDateKey(row.log_date);
      const day = ensureDay(dateKey);
      const target = habitTargetById.get(row.habit_id) || 1;
      const countVal = Math.max(0, Number(row.count) || (row.completed ? target : 0));
      if (row.completed) day.completed[row.habit_id] = true;
      if (countVal > 0) day.counts[row.habit_id] = countVal;
      if (row.note) day.notes[row.habit_id] = row.note;
    }

    for (const row of journalsRes.rows) {
      const dateKey = formatDateKey(row.log_date);
      const day = ensureDay(dateKey);
      day.journal = row.journal || '';
      day.mood = row.mood || '';
    }

    res.json({
      theme: settings.theme || 'light',
      habits,
      logs,
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/settings/theme', requireAuth, async (req, res) => {
  try {
    const theme = req.body.theme === 'dark' ? 'dark' : 'light';
    await query(
      `INSERT INTO app_settings (user_id, setting_key, setting_value)
       VALUES ($1, 'theme', $2)
       ON CONFLICT (user_id, setting_key)
       DO UPDATE SET setting_value = EXCLUDED.setting_value`,
      [req.user.id, theme]
    );
    broadcastUserUpdate(req.user.id, 'theme', getRequestClientId(req));
    res.json({ theme });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/habits', requireAuth, requireUserRole, async (req, res) => {
  try {
    const { id, name, category, goal = '', targetCount = 1, scheduleDays, icon = 'activity', color = '#0f766e', createdAt } = req.body;
    if (!id || !name) return res.status(400).json({ error: 'id and name are required' });
    const safeTargetCount = Math.min(99, Math.max(1, parseInt(targetCount, 10) || 1));
    const safeScheduleDays = serializeScheduleDays(scheduleDays);

    await query(
      `INSERT INTO habits (id, user_id, name, category, goal, target_count, schedule_days, icon, color, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        req.user.id,
        String(name).slice(0, 100),
        String(category || 'Personal').slice(0, 50),
        String(goal || '').slice(0, 100),
        safeTargetCount,
        safeScheduleDays,
        String(icon || 'activity').slice(0, 32),
        String(color || '#0f766e').slice(0, 16),
        createdAt || new Date().toISOString().slice(0, 10),
      ]
    );
    broadcastUserUpdate(req.user.id, 'habits', getRequestClientId(req));
    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/habits/reorder', requireAuth, requireUserRole, async (req, res) => {
  try {
    const rawIds = req.body?.habitIds;
    if (!Array.isArray(rawIds) || rawIds.length === 0 || rawIds.length > 500) {
      return res.status(400).json({ error: 'habitIds must be a non-empty array' });
    }
    const habitIds = [...new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))];
    if (habitIds.length === 0) {
      return res.status(400).json({ error: 'No valid habit IDs provided' });
    }

    await withTransaction(async (client) => {
      for (let i = 0; i < habitIds.length; i++) {
        await client.query(
          'UPDATE habits SET sort_order = $1 WHERE id = $2 AND user_id = $3',
          [i + 1, habitIds[i], req.user.id]
        );
      }
    });

    broadcastUserUpdate(req.user.id, 'habits', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/habits/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    const { name, category, goal = '', targetCount = 1, scheduleDays, icon = 'activity', color = '#0f766e' } = req.body;
    const safeTargetCount = Math.min(99, Math.max(1, parseInt(targetCount, 10) || 1));
    const safeScheduleDays = serializeScheduleDays(scheduleDays);

    await query(
      `UPDATE habits
       SET name = $1, category = $2, goal = $3, target_count = $4, schedule_days = $5, icon = $6, color = $7
       WHERE id = $8 AND user_id = $9`,
      [
        String(name || '').slice(0, 100),
        String(category || 'Personal').slice(0, 50),
        String(goal || '').slice(0, 100),
        safeTargetCount,
        safeScheduleDays,
        String(icon || 'activity').slice(0, 32),
        String(color || '#0f766e').slice(0, 16),
        req.params.id,
        req.user.id,
      ]
    );
    broadcastUserUpdate(req.user.id, 'habits', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/habits/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    await query('DELETE FROM habits WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    broadcastUserUpdate(req.user.id, 'habits', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

// ============================================================
// Tasks API (PostgreSQL + Real-Time SSE Sync)
// ============================================================
const VALID_TASK_PRIORITIES = new Set(['low', 'medium', 'high']);

function sanitizeTaskTags(raw) {
  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) arr = parsed;
      } catch {
        arr = trimmed.split(',');
      }
    } else if (trimmed) {
      arr = trimmed.split(',');
    }
  }
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const cleaned = String(item || '')
      .replace(/^#+/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 24);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 5) break;
  }
  return out;
}

function sanitizeTaskSubtasks(raw) {
  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      arr = [];
    }
  }
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (!item || typeof item !== 'object') continue;
    const title = String(item.title || '').trim().slice(0, 140);
    if (!title) continue;
    const id = String(item.id || `st_${Date.now()}_${i}`).slice(0, 48);
    out.push({ id, title, completed: Boolean(item.completed) });
    if (out.length >= 12) break;
  }
  return out;
}

app.get('/api/tasks', requireAuth, requireUserRole, async (req, res) => {
  try {
    const result = await query(
      `SELECT id, title, notes, priority, due_date, tags, subtasks, completed, completed_at, created_at
       FROM tasks
       WHERE user_id = $1
       ORDER BY completed ASC, due_date ASC NULLS LAST, sort_order ASC, created_at DESC`,
      [req.user.id]
    );
    const tasks = result.rows.map((r) => ({
      id: r.id,
      title: r.title,
      notes: r.notes || '',
      priority: VALID_TASK_PRIORITIES.has(r.priority) ? r.priority : 'medium',
      dueDate: r.due_date ? formatDateKey(r.due_date) : '',
      tags: sanitizeTaskTags(r.tags),
      subtasks: sanitizeTaskSubtasks(r.subtasks),
      completed: Boolean(r.completed),
      completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
    }));
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/tasks', requireAuth, requireUserRole, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim().slice(0, 180);
    if (!title) return res.status(400).json({ error: 'Task title is required.' });
    const id = String(req.body?.id || `t_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 64);
    const notes = String(req.body?.notes || '').trim().slice(0, 2000);
    const rawPriority = String(req.body?.priority || 'medium').toLowerCase();
    const priority = VALID_TASK_PRIORITIES.has(rawPriority) ? rawPriority : 'medium';
    const rawDue = String(req.body?.dueDate || '').trim();
    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : null;
    const tags = sanitizeTaskTags(req.body?.tags);
    const subtasks = sanitizeTaskSubtasks(req.body?.subtasks);

    await query(
      `INSERT INTO tasks (id, user_id, title, notes, priority, due_date, tags, subtasks, completed)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE)`,
      [id, req.user.id, title, notes, priority, dueDate, JSON.stringify(tags), JSON.stringify(subtasks)]
    );
    broadcastUserUpdate(req.user.id, 'tasks', getRequestClientId(req));
    res.status(201).json({
      task: {
        id,
        title,
        notes,
        priority,
        dueDate: dueDate || '',
        tags,
        subtasks,
        completed: false,
        completedAt: null,
      },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/tasks/completed', requireAuth, requireUserRole, async (req, res) => {
  try {
    await query('DELETE FROM tasks WHERE user_id = $1 AND completed = TRUE', [req.user.id]);
    broadcastUserUpdate(req.user.id, 'tasks', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/tasks/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    const existingRes = await query(
      'SELECT id, title, notes, priority, due_date, tags, subtasks, completed FROM tasks WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    const existing = existingRes.rows[0];
    if (!existing) return res.status(404).json({ error: 'Task not found.' });

    const title = req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 180) : existing.title;
    if (!title) return res.status(400).json({ error: 'Task title is required.' });
    const notes = req.body?.notes !== undefined ? String(req.body.notes).trim().slice(0, 2000) : existing.notes || '';
    const rawPriority = req.body?.priority !== undefined ? String(req.body.priority).toLowerCase() : existing.priority;
    const priority = VALID_TASK_PRIORITIES.has(rawPriority) ? rawPriority : 'medium';
    let dueDate = existing.due_date ? formatDateKey(existing.due_date) : null;
    if (req.body?.dueDate !== undefined) {
      const rawDue = String(req.body.dueDate || '').trim();
      dueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : null;
    }
    const tags = req.body?.tags !== undefined ? sanitizeTaskTags(req.body.tags) : sanitizeTaskTags(existing.tags);
    const subtasks = req.body?.subtasks !== undefined ? sanitizeTaskSubtasks(req.body.subtasks) : sanitizeTaskSubtasks(existing.subtasks);
    const completed = req.body?.completed !== undefined ? Boolean(req.body.completed) : Boolean(existing.completed);

    await query(
      `UPDATE tasks
       SET title = $1,
           notes = $2,
           priority = $3,
           due_date = $4,
           tags = $5,
           subtasks = $6,
           completed = $7,
           completed_at = CASE WHEN $7 THEN COALESCE(completed_at, NOW()) ELSE NULL END
       WHERE id = $8 AND user_id = $9`,
      [title, notes, priority, dueDate, JSON.stringify(tags), JSON.stringify(subtasks), completed, req.params.id, req.user.id]
    );
    broadcastUserUpdate(req.user.id, 'tasks', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/tasks/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    await query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    broadcastUserUpdate(req.user.id, 'tasks', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

function sanitizeChecklistItems(raw) {
  let arr = raw;
  if (typeof arr === 'string') {
    try {
      arr = JSON.parse(arr);
    } catch {
      arr = [];
    }
  }
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (!item || typeof item !== 'object') continue;
    const text = String(item.text || '').trim().slice(0, 180);
    if (!text) continue;
    const id = String(item.id || `ci_${Date.now()}_${i}`).slice(0, 48);
    out.push({ id, text, done: Boolean(item.done) });
    if (out.length >= 60) break;
  }
  return out;
}

const VALID_CHECKLIST_COLORS = new Set(['#0f766e', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2']);

app.get('/api/checklists', requireAuth, requireUserRole, async (req, res) => {
  try {
    const result = await query(
      `SELECT id, title, color, pinned, items, created_at, updated_at
       FROM checklists
       WHERE user_id = $1
       ORDER BY pinned DESC, sort_order ASC, created_at DESC`,
      [req.user.id]
    );
    const checklists = result.rows.map((r) => ({
      id: r.id,
      title: r.title,
      color: VALID_CHECKLIST_COLORS.has(r.color) ? r.color : '#0f766e',
      pinned: Boolean(r.pinned),
      items: sanitizeChecklistItems(r.items),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null,
    }));
    res.json({ checklists });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/checklists', requireAuth, requireUserRole, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim().slice(0, 140);
    if (!title) return res.status(400).json({ error: 'Checklist title is required.' });
    const id = String(req.body?.id || `cl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 64);
    const rawColor = String(req.body?.color || '#0f766e').trim();
    const color = VALID_CHECKLIST_COLORS.has(rawColor) ? rawColor : '#0f766e';
    const pinned = Boolean(req.body?.pinned);
    const items = sanitizeChecklistItems(req.body?.items);

    await query(
      `INSERT INTO checklists (id, user_id, title, color, pinned, items)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, req.user.id, title, color, pinned, JSON.stringify(items)]
    );
    broadcastUserUpdate(req.user.id, 'checklists', getRequestClientId(req));
    res.status(201).json({
      checklist: {
        id,
        title,
        color,
        pinned,
        items,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/checklists/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    const existingRes = await query(
      'SELECT id, title, color, pinned, items FROM checklists WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    const existing = existingRes.rows[0];
    if (!existing) return res.status(404).json({ error: 'Checklist not found.' });

    const title = req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 140) : existing.title;
    if (!title) return res.status(400).json({ error: 'Checklist title is required.' });
    const rawColor = req.body?.color !== undefined ? String(req.body.color).trim() : existing.color;
    const color = VALID_CHECKLIST_COLORS.has(rawColor) ? rawColor : '#0f766e';
    const pinned = req.body?.pinned !== undefined ? Boolean(req.body.pinned) : Boolean(existing.pinned);
    const items = req.body?.items !== undefined ? sanitizeChecklistItems(req.body.items) : sanitizeChecklistItems(existing.items);

    await query(
      `UPDATE checklists
       SET title = $1,
           color = $2,
           pinned = $3,
           items = $4,
           updated_at = NOW()
       WHERE id = $5 AND user_id = $6`,
      [title, color, pinned, JSON.stringify(items), req.params.id, req.user.id]
    );
    broadcastUserUpdate(req.user.id, 'checklists', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/checklists/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    await query('DELETE FROM checklists WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    broadcastUserUpdate(req.user.id, 'checklists', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

// ============================================================
// DAILY TIME-BLOCK ROUTINE API
// ============================================================
function sanitizeRoutineTime(raw, allowEmpty = false) {
  const s = String(raw || '').trim();
  if (!s && allowEmpty) return '';
  if (!/^\d{2}:\d{2}$/.test(s)) return allowEmpty ? '' : '08:00';
  const [hh, mm] = s.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return allowEmpty ? '' : '08:00';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function sanitizeRoutineDays(raw) {
  let arr = [];
  if (Array.isArray(raw)) {
    arr = raw.map((d) => Number(d));
  } else if (typeof raw === 'string') {
    arr = raw.split(',').map((d) => Number(d.trim()));
  }
  const valid = [...new Set(arr.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  return valid.length ? valid : [0, 1, 2, 3, 4, 5, 6];
}

function sanitizeCompletedDates(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  const clean = [...new Set(list.map((d) => String(d || '').trim()).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))];
  clean.sort();
  return clean.slice(-90);
}

app.get('/api/routine', requireAuth, requireUserRole, async (req, res) => {
  try {
    const result = await query(
      `SELECT id, title, start_time, end_time, days, color, note, completed_dates, created_at
       FROM routine_blocks
       WHERE user_id = $1
       ORDER BY start_time ASC, created_at ASC`,
      [req.user.id]
    );
    const blocks = result.rows.map((r) => ({
      id: r.id,
      title: r.title,
      startTime: sanitizeRoutineTime(r.start_time, false),
      endTime: sanitizeRoutineTime(r.end_time, true),
      days: sanitizeRoutineDays(r.days),
      color: VALID_CHECKLIST_COLORS.has(r.color) ? r.color : '#0f766e',
      note: r.note || '',
      completedDates: sanitizeCompletedDates(r.completed_dates),
      createdAt: r.created_at,
    }));
    res.json({ blocks });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

function routineTimeToMinutes(hhmm) {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return -1;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

async function findServerRoutineConflict(userId, startTime, endTime, days, ignoreId = '') {
  const sA = routineTimeToMinutes(startTime);
  const eA = routineTimeToMinutes(endTime);
  if (endTime && eA <= sA) {
    return { error: 'End time must be after start time.' };
  }
  const endA = eA > sA ? eA : sA + 1;
  const existingRes = await query(
    'SELECT id, title, start_time, end_time, days FROM routine_blocks WHERE user_id = $1',
    [userId]
  );
  for (const r of existingRes.rows) {
    if (ignoreId && r.id === ignoreId) continue;
    const bDays = sanitizeRoutineDays(r.days);
    const sharesDay = days.some((d) => bDays.includes(d));
    if (!sharesDay) continue;
    const sB = routineTimeToMinutes(r.start_time);
    const eB = routineTimeToMinutes(r.end_time);
    const endB = eB > sB ? eB : sB + 1;
    if (sA < endB && sB < endA) {
      return { error: `Time conflict with "${r.title}" (${r.start_time}${r.end_time ? '–' + r.end_time : ''}).` };
    }
  }
  return null;
}

app.post('/api/routine', requireAuth, requireUserRole, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim().slice(0, 140);
    if (!title) return res.status(400).json({ error: 'Routine block title is required.' });
    const id = String(req.body?.id || '').trim().slice(0, 80) || crypto.randomUUID();
    const startTime = sanitizeRoutineTime(req.body?.startTime, false);
    const endTime = sanitizeRoutineTime(req.body?.endTime, true);
    const days = sanitizeRoutineDays(req.body?.days);
    const rawColor = String(req.body?.color || '#0f766e').trim();
    const color = VALID_CHECKLIST_COLORS.has(rawColor) ? rawColor : '#0f766e';
    const note = String(req.body?.note || '').trim().slice(0, 300);
    const completedDates = sanitizeCompletedDates(req.body?.completedDates);

    const conflict = await findServerRoutineConflict(req.user.id, startTime, endTime, days, '');
    if (conflict) return res.status(409).json({ error: conflict.error });

    await query(
      `INSERT INTO routine_blocks (id, user_id, title, start_time, end_time, days, color, note, completed_dates)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, req.user.id, title, startTime, endTime, days.join(','), color, note, JSON.stringify(completedDates)]
    );
    broadcastUserUpdate(req.user.id, 'routine', getRequestClientId(req));
    res.status(201).json({
      block: { id, title, startTime, endTime, days, color, note, completedDates },
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/routine/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    const existingRes = await query(
      'SELECT id, title, start_time, end_time, days, color, note, completed_dates FROM routine_blocks WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    const existing = existingRes.rows[0];
    if (!existing) return res.status(404).json({ error: 'Routine block not found.' });

    const title = req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 140) : existing.title;
    if (!title) return res.status(400).json({ error: 'Routine block title is required.' });
    const startTime = req.body?.startTime !== undefined ? sanitizeRoutineTime(req.body.startTime, false) : existing.start_time;
    const endTime = req.body?.endTime !== undefined ? sanitizeRoutineTime(req.body.endTime, true) : existing.end_time;
    const days = req.body?.days !== undefined ? sanitizeRoutineDays(req.body.days) : sanitizeRoutineDays(existing.days);
    const rawColor = req.body?.color !== undefined ? String(req.body.color).trim() : existing.color;
    const color = VALID_CHECKLIST_COLORS.has(rawColor) ? rawColor : '#0f766e';
    const note = req.body?.note !== undefined ? String(req.body.note).trim().slice(0, 300) : existing.note;
    const completedDates =
      req.body?.completedDates !== undefined
        ? sanitizeCompletedDates(req.body.completedDates)
        : sanitizeCompletedDates(existing.completed_dates);

    const conflict = await findServerRoutineConflict(req.user.id, startTime, endTime, days, req.params.id);
    if (conflict) return res.status(409).json({ error: conflict.error });

    await query(
      `UPDATE routine_blocks
       SET title = $1,
           start_time = $2,
           end_time = $3,
           days = $4,
           color = $5,
           note = $6,
           completed_dates = $7,
           updated_at = NOW()
       WHERE id = $8 AND user_id = $9`,
      [title, startTime, endTime, days.join(','), color, note, JSON.stringify(completedDates), req.params.id, req.user.id]
    );
    broadcastUserUpdate(req.user.id, 'routine', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/routine/:id', requireAuth, requireUserRole, async (req, res) => {
  try {
    await query('DELETE FROM routine_blocks WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    broadcastUserUpdate(req.user.id, 'routine', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

// Live Daily Motivational Quote proxy (caches a daily pool of 50 quotes so daily + random are instant and never rate-limited)
let cachedQuotePool = { date: '', quotes: [] };

app.get('/api/quote', async (req, res) => {
  const isRandom = req.query.random === '1' || req.query.random === 'true';
  const todayKey = formatDateKey(new Date());

  if (cachedQuotePool.date !== todayKey || cachedQuotePool.quotes.length === 0) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const upstream = await fetch('https://zenquotes.io/api/quotes', { signal: controller.signal });
      clearTimeout(timeout);
      if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
      const data = await upstream.json();
      const parsed = (Array.isArray(data) ? data : [])
        .map((item) => ({
          text: String(item?.q || '').trim(),
          author: String(item?.a || '').trim() || 'Unknown',
          date: todayKey,
        }))
        .filter((q) => q.text && !q.text.toLowerCase().includes('too many requests'));
      if (parsed.length > 0) {
        cachedQuotePool = { date: todayKey, quotes: parsed };
      }
    } catch { /* fall through to cached/503 */ }
  }

  if (cachedQuotePool.quotes.length > 0) {
    const pool = cachedQuotePool.quotes;
    const quote = isRandom
      ? pool[Math.floor(Math.random() * pool.length)]
      : pool[0];
    return res.json({ quote, source: 'live' });
  }
  res.status(503).json({ error: 'Live quote temporarily unavailable' });
});

app.put('/api/logs/:date/habit/:habitId', requireAuth, requireUserRole, async (req, res) => {
  try {
    const { completed = false, count, note = '' } = req.body;
    const check = await query(
      'SELECT id, target_count FROM habits WHERE id = $1 AND user_id = $2',
      [req.params.habitId, req.user.id]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Habit not found' });
    }

    const targetCount = Math.max(1, Number(check.rows[0].target_count) || 1);
    const safeCount =
      count !== undefined && count !== null
        ? Math.min(999, Math.max(0, parseInt(count, 10) || 0))
        : completed
          ? targetCount
          : 0;
    const isCompleted = safeCount >= targetCount;

    await query(
      `INSERT INTO habit_logs (habit_id, log_date, completed, count, note)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (habit_id, log_date)
       DO UPDATE SET completed = EXCLUDED.completed, count = EXCLUDED.count, note = EXCLUDED.note`,
      [req.params.habitId, req.params.date, isCompleted, safeCount, String(note || '')]
    );
    broadcastUserUpdate(req.user.id, 'log', getRequestClientId(req));
    res.json({ ok: true, count: safeCount, completed: isCompleted });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.put('/api/logs/:date/journal', requireAuth, requireUserRole, async (req, res) => {
  try {
    const { journal = '', mood = '' } = req.body;
    await query(
      `INSERT INTO daily_journals (user_id, log_date, journal, mood)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, log_date)
       DO UPDATE SET journal = EXCLUDED.journal, mood = EXCLUDED.mood`,
      [req.user.id, req.params.date, String(journal || ''), String(mood || '').slice(0, 20)]
    );
    broadcastUserUpdate(req.user.id, 'journal', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/import', requireAuth, requireUserRole, async (req, res) => {
  const userId = req.user.id;
  const { theme = 'light', habits = [], logs = {} } = req.body || {};
  try {
    await withTransaction(async (client) => {
      await client.query(
        'DELETE FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id = $1)',
        [userId]
      );
      await client.query('DELETE FROM daily_journals WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM habits WHERE user_id = $1', [userId]);

      await client.query(
        `INSERT INTO app_settings (user_id, setting_key, setting_value)
         VALUES ($1, 'theme', $2)
         ON CONFLICT (user_id, setting_key)
         DO UPDATE SET setting_value = EXCLUDED.setting_value`,
        [userId, theme === 'dark' ? 'dark' : 'light']
      );

      const idMap = new Map();
      const targetMap = new Map();
      for (const h of habits) {
        if (!h.id || !h.name) continue;
        const scopedId = `${userId}_${h.id}`.slice(0, 64);
        const safeTargetCount = Math.min(99, Math.max(1, parseInt(h.targetCount, 10) || 1));
        idMap.set(h.id, scopedId);
        targetMap.set(h.id, safeTargetCount);
        await client.query(
          `INSERT INTO habits (id, user_id, name, category, goal, target_count, schedule_days, icon, color, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            scopedId,
            userId,
            String(h.name).slice(0, 100),
            String(h.category || 'Personal').slice(0, 50),
            String(h.goal || '').slice(0, 100),
            safeTargetCount,
            serializeScheduleDays(h.scheduleDays),
            String(h.icon || 'activity').slice(0, 32),
            String(h.color || '#0f766e').slice(0, 16),
            h.createdAt || new Date().toISOString().slice(0, 10),
          ]
        );
      }

      for (const [dateKey, dayLog] of Object.entries(logs)) {
        if (dayLog.journal || dayLog.mood) {
          await client.query(
            `INSERT INTO daily_journals (user_id, log_date, journal, mood)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (user_id, log_date)
             DO UPDATE SET journal = EXCLUDED.journal, mood = EXCLUDED.mood`,
            [userId, dateKey, String(dayLog.journal || ''), String(dayLog.mood || '').slice(0, 20)]
          );
        }

        const habitIds = new Set([
          ...Object.keys(dayLog.completed || {}),
          ...Object.keys(dayLog.counts || {}),
          ...Object.keys(dayLog.notes || {}),
        ]);

        for (const oldHid of habitIds) {
          const scopedId = idMap.get(oldHid);
          if (!scopedId) continue;
          const targetCount = targetMap.get(oldHid) || 1;
          const rawCount = dayLog.counts?.[oldHid];
          const countVal =
            rawCount !== undefined
              ? Math.max(0, parseInt(rawCount, 10) || 0)
              : dayLog.completed?.[oldHid]
                ? targetCount
                : 0;
          const completed = countVal >= targetCount;
          const note = dayLog.notes?.[oldHid] || '';
          if (countVal === 0 && !note) continue;
          await client.query(
            `INSERT INTO habit_logs (habit_id, log_date, completed, count, note)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (habit_id, log_date)
             DO UPDATE SET completed = EXCLUDED.completed, count = EXCLUDED.count, note = EXCLUDED.note`,
            [scopedId, dateKey, completed, countVal, String(note)]
          );
        }
      }
    });
    broadcastUserUpdate(userId, 'import', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/data', requireAuth, requireUserRole, async (req, res) => {
  const userId = req.user.id;
  try {
    await withTransaction(async (client) => {
      await client.query(
        'DELETE FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id = $1)',
        [userId]
      );
      await client.query('DELETE FROM daily_journals WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM habits WHERE user_id = $1', [userId]);
    });
    broadcastUserUpdate(userId, 'clear', getRequestClientId(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

// ============================================================
// Admin Dashboard Routes (Admin Role Only)
// ============================================================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (req, res) => {
  try {
    const canViewStaff = req.permissions.canViewStaff;
    const usersQuery = canViewStaff
      ? `
        SELECT
          u.id, u.username, u.display_name, u.role, u.is_active, u.created_at,
          (SELECT COUNT(*)::int FROM habits h WHERE h.user_id = u.id) AS habit_count,
          (SELECT COUNT(*)::int FROM habit_logs hl INNER JOIN habits h ON h.id = hl.habit_id WHERE h.user_id = u.id AND hl.completed = TRUE) AS checkin_count
        FROM users u
        ORDER BY u.created_at ASC
      `
      : `
        SELECT
          u.id, u.username, u.display_name, u.role, u.is_active, u.created_at,
          (SELECT COUNT(*)::int FROM habits h WHERE h.user_id = u.id) AS habit_count,
          (SELECT COUNT(*)::int FROM habit_logs hl INNER JOIN habits h ON h.id = hl.habit_id WHERE h.user_id = u.id AND hl.completed = TRUE) AS checkin_count
        FROM users u
        WHERE u.role = 'user'
        ORDER BY u.created_at ASC
      `;

    const [statsRes, usersRes] = await Promise.all([
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users WHERE role = 'user') AS total_users,
          (SELECT COUNT(*)::int FROM users WHERE role = 'user' AND is_active = TRUE) AS active_users,
          (SELECT COUNT(*)::int FROM users WHERE role IN ('super_admin', 'admin', 'moderator')) AS total_staff,
          (SELECT COUNT(*)::int FROM habits) AS total_habits,
          (SELECT COUNT(*)::int FROM habit_logs WHERE completed = TRUE) AS total_checkins,
          (SELECT COUNT(*)::int FROM daily_journals WHERE LENGTH(TRIM(journal)) > 0) AS total_reflections
      `),
      query(usersQuery),
    ]);

    const s = statsRes.rows[0] || {};
    res.json({
      stats: {
        totalUsers: s.total_users || 0,
        activeUsers: s.active_users || 0,
        totalAdmins: s.total_staff || 0,
        totalHabits: s.total_habits || 0,
        totalCheckIns: s.total_checkins || 0,
        totalReflections: s.total_reflections || 0,
      },
      users: usersRes.rows.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.display_name,
        role: u.role,
        isActive: Boolean(u.is_active),
        createdAt: formatDateKey(u.created_at),
        habitCount: u.habit_count || 0,
        checkInCount: u.checkin_count || 0,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (req, res) => {
  if (!req.permissions.canViewAuditLogs) {
    return res.status(403).json({ error: 'Your role does not have permission to view audit logs.' });
  }
  try {
    const result = await query(`
      SELECT id, actor_username, action, target_label, details, ip_address, created_at
      FROM audit_logs
      ORDER BY created_at DESC, id DESC
      LIMIT 100
    `);
    res.json({
      logs: result.rows.map((r) => ({
        id: r.id,
        actor: r.actor_username,
        action: r.action,
        target: r.target_label || '—',
        details: r.details || '',
        ip: r.ip_address || '—',
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
      })),
    });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || '').trim() || username;
    const password = String(req.body?.password || '');
    const requestedRole = String(req.body?.role || 'user');
    const allowedRoles = ['user', 'moderator', 'admin'];
    const role = allowedRoles.includes(requestedRole) ? requestedRole : 'user';

    if (isAdminRole(role)) {
      if (!req.permissions.canManageStaff) {
        return res.status(403).json({ error: 'Only Super Admins can create staff/admin accounts.' });
      }
    } else if (!req.permissions.canCreateUsers) {
      return res.status(403).json({ error: 'Your role does not have permission to create accounts.' });
    }

    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      return res.status(400).json({ error: 'Username must be 3–32 characters (letters, numbers, ., _, -).' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const existing = await query('SELECT id FROM users WHERE username = $1', [username]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'That username already exists.' });
    }

    const id = `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await query(
      `INSERT INTO users (id, username, display_name, password_hash, role, is_active, must_change_password)
       VALUES ($1, $2, $3, $4, $5, TRUE, TRUE)`,
      [id, username, displayName.slice(0, 100), hashPassword(password), role]
    );

    await writeAuditLog({
      actorId: req.user.id,
      actorUsername: req.user.username,
      action: 'admin.user_created',
      targetId: id,
      targetLabel: username,
      details: `Created ${role} account (must change password on first sign-in)`,
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const targetId = req.params.id;
    const { role, isActive, password } = req.body || {};

    if (role !== undefined) {
      return res.status(400).json({
        error: 'Account roles cannot be changed under strict separation. Create a dedicated account instead.',
      });
    }

    if (targetId === req.user.id && isActive === false) {
      return res.status(400).json({ error: 'You cannot disable your own account.' });
    }

    const targetRes = await query('SELECT username, role FROM users WHERE id = $1', [targetId]);
    const target = targetRes.rows[0];
    if (!target) return res.status(404).json({ error: 'Account not found.' });

    if (target.role === 'super_admin') {
      return res.status(403).json({ error: 'Super Admin accounts are protected and cannot be modified here.' });
    }
    if (isAdminRole(target.role) && !req.permissions.canManageStaff) {
      return res.status(403).json({ error: 'Only Super Admins can modify staff/admin accounts.' });
    }
    if (!isAdminRole(target.role) && password && !req.permissions.canCreateUsers) {
      return res.status(403).json({ error: 'Your role cannot reset user passwords.' });
    }
    if (!isAdminRole(target.role) && typeof isActive === 'boolean' && !req.permissions.canToggleUsers) {
      return res.status(403).json({ error: 'Your role cannot change user account status.' });
    }

    const targetUsername = target.username;

    if (typeof isActive === 'boolean') {
      await query('UPDATE users SET is_active = $1 WHERE id = $2', [isActive, targetId]);
      if (!isActive) {
        await query('DELETE FROM sessions WHERE user_id = $1', [targetId]);
      }
      await writeAuditLog({
        actorId: req.user.id,
        actorUsername: req.user.username,
        action: 'admin.status_changed',
        targetId,
        targetLabel: targetUsername,
        details: isActive ? 'Enabled account' : 'Disabled account and revoked sessions',
        ipAddress: getClientIp(req),
      });
    }

    if (password) {
      const pwErr = validatePasswordStrength(password);
      if (pwErr) return res.status(400).json({ error: pwErr });
      await withTransaction(async (client) => {
        await client.query(
          'UPDATE users SET password_hash = $1, must_change_password = TRUE WHERE id = $2',
          [hashPassword(String(password)), targetId]
        );
        await client.query('DELETE FROM sessions WHERE user_id = $1', [targetId]);
      });
      await writeAuditLog({
        actorId: req.user.id,
        actorUsername: req.user.username,
        action: 'admin.password_reset',
        targetId,
        targetLabel: targetUsername,
        details: 'Reset password and revoked sessions',
        ipAddress: getClientIp(req),
      });
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }

    const targetRes = await query('SELECT username, role FROM users WHERE id = $1', [targetId]);
    const target = targetRes.rows[0];
    if (!target) return res.status(404).json({ error: 'Account not found.' });

    if (target.role === 'super_admin') {
      return res.status(403).json({ error: 'Super Admin accounts are protected and cannot be deleted.' });
    }
    if (isAdminRole(target.role)) {
      if (!req.permissions.canManageStaff) {
        return res.status(403).json({ error: 'Only Super Admins can delete staff/admin accounts.' });
      }
    } else if (!req.permissions.canDeleteUsers) {
      return res.status(403).json({ error: 'Your role does not have permission to delete user accounts.' });
    }

    const targetUsername = target.username;

    await query('DELETE FROM users WHERE id = $1', [targetId]);

    await writeAuditLog({
      actorId: req.user.id,
      actorUsername: req.user.username,
      action: 'admin.user_deleted',
      targetId,
      targetLabel: targetUsername,
      details: 'Deleted user account and all habit data',
      ipAddress: getClientIp(req),
    });

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: safeServerError(err) });
  }
});

// Serve SPA for /, /tasks, /focus, /admin, /settings, /reset-password, etc. with absolute og:image URLs
const indexHtmlPath = path.join(__dirname, 'index.html');
const cachedIndexHtml = fs.readFileSync(indexHtmlPath, 'utf8');

app.get('*', (req, res) => {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers.host;
  const baseUrl = host ? `${proto}://${host}` : getAppBaseUrl(req);
  const template = process.env.NODE_ENV === 'production' ? cachedIndexHtml : fs.readFileSync(indexHtmlPath, 'utf8');
  const html = template.replace(/__APP_BASE_URL__/g, baseUrl);
  res.type('html').send(html);
});

// Periodic cleanup of expired sessions and password reset tokens (every hour)
async function cleanupExpiredAuthTokens() {
  try {
    await query('DELETE FROM sessions WHERE expires_at < NOW()');
    await query('DELETE FROM password_reset_tokens WHERE expires_at < NOW() OR used_at IS NOT NULL');
    await query('DELETE FROM email_verification_tokens WHERE expires_at < NOW() OR used_at IS NOT NULL');
  } catch (err) {
    console.error('Auth token cleanup warning:', err.message);
  }
}

function start() {
  app.listen(PORT, () => {
    console.log(`Eraday Habit Tracker running at http://localhost:${PORT}`);
  });

  initDatabase()
    .then(() => {
      console.log('Connected to PostgreSQL and verified schema.');
      cleanupExpiredAuthTokens();
      setInterval(cleanupExpiredAuthTokens, 60 * 60 * 1000).unref();
    })
    .catch((err) => {
      console.error('PostgreSQL connection warning:', err.message);
      console.error('Ensure DATABASE_URL is set in .env. API calls will retry on demand.');
    });
}

start();
