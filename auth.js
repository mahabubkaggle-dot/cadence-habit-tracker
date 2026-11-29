const crypto = require('crypto');

const SESSION_COOKIE = 'cadence_session';
const USER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const ADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000;     // 2 hours for admin portal roles

const ADMIN_ROLES = ['super_admin', 'admin', 'moderator'];

const ROLE_PERMISSIONS = {
  super_admin: {
    canViewUsers: true,
    canCreateUsers: true,
    canToggleUsers: true,
    canDeleteUsers: true,
    canViewStaff: true,
    canManageStaff: true,
    canViewAuditLogs: true,
  },
  admin: {
    canViewUsers: true,
    canCreateUsers: true,
    canToggleUsers: true,
    canDeleteUsers: true,
    canViewStaff: true,
    canManageStaff: false,
    canViewAuditLogs: true,
  },
  moderator: {
    canViewUsers: true,
    canCreateUsers: false,
    canToggleUsers: true,
    canDeleteUsers: false,
    canViewStaff: false,
    canManageStaff: false,
    canViewAuditLogs: false,
  },
  user: {
    canViewUsers: false,
    canCreateUsers: false,
    canToggleUsers: false,
    canDeleteUsers: false,
    canViewStaff: false,
    canManageStaff: false,
    canViewAuditLogs: false,
  },
};

function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

function getPermissions(role) {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.user;
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const API_WINDOW_MS = 60 * 1000;        // 1 minute
const MAX_API_REQUESTS = 180;           // 180 req/min per IP
const MAX_RATE_LIMIT_ENTRIES = 10000;
const loginAttempts = new Map();
const apiRateLimits = new Map();

// Dummy hash for constant-time login response when username does not exist
const DUMMY_PASSWORD_HASH =
  'scrypt$00112233445566778899aabbccddeeff$' + '0'.repeat(128);

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function pruneMapIfNeeded(map, now) {
  if (map.size < MAX_RATE_LIMIT_ENTRIES) return;
  for (const [k, v] of map.entries()) {
    if (now > v.resetAt) map.delete(k);
  }
  if (map.size >= MAX_RATE_LIMIT_ENTRIES) {
    // Evict oldest 20% to prevent memory exhaustion under DDoS
    let toRemove = Math.floor(MAX_RATE_LIMIT_ENTRIES * 0.2);
    for (const k of map.keys()) {
      map.delete(k);
      if (--toRemove <= 0) break;
    }
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(hexKey, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function validatePasswordStrength(password) {
  const pw = String(password || '');
  if (pw.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function isSecureRequest(req) {
  return (
    process.env.NODE_ENV === 'production' ||
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https'
  );
}

function setSessionCookie(req, res, token, ttlMs = USER_SESSION_TTL_MS, sameSite = 'Lax') {
  const maxAgeSec = Math.floor(ttlMs / 1000);
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  const safeSameSite = sameSite === 'Strict' ? 'Strict' : 'Lax';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=${safeSameSite}; Max-Age=${maxAgeSec}${secureFlag}`
  );
}

function clearSessionCookie(req, res) {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`
  );
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkLoginRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: MAX_LOGIN_ATTEMPTS, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, remaining: MAX_LOGIN_ATTEMPTS - entry.count, retryAfterSec: 0 };
}

function recordFailedLogin(key) {
  const now = Date.now();
  pruneMapIfNeeded(loginAttempts, now);
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearLoginAttempts(key) {
  loginAttempts.delete(key);
}

function checkApiRateLimit(ip) {
  const now = Date.now();
  pruneMapIfNeeded(apiRateLimits, now);
  const entry = apiRateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    apiRateLimits.set(ip, { count: 1, resetAt: now + API_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  entry.count += 1;
  if (entry.count > MAX_API_REQUESTS) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

module.exports = {
  SESSION_COOKIE,
  USER_SESSION_TTL_MS,
  ADMIN_SESSION_TTL_MS,
  ADMIN_ROLES,
  ROLE_PERMISSIONS,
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
};
