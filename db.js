const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');
const { hashPassword } = require('./auth');

// Return PostgreSQL DATE columns (OID 1082) as exact 'YYYY-MM-DD' strings
// without local-timezone Date conversion (prevents off-by-one day shifts across timezones).
types.setTypeParser(1082, (val) => val);

function buildPoolConfig() {
  let connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not set. Add your PostgreSQL connection string (e.g., from Neon or Supabase) to .env.'
    );
  }

  // Silence pg v8.20+ sslmode=require deprecation warning while keeping explicit TLS config
  if (/[?&]sslmode=(require|prefer|verify-ca)\b/i.test(connectionString) && !/[?&]uselibpqcompat=/i.test(connectionString)) {
    connectionString += (connectionString.includes('?') ? '&' : '?') + 'uselibpqcompat=true';
  }

  const isLocal =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');

  const sslDisabled = (process.env.PGSSLMODE || '').toLowerCase() === 'disable';

  return {
    connectionString,
    ssl: isLocal || sslDisabled ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
}

let pool = null;
let schemaInitialized = false;
let initPromise = null;

async function getPool() {
  if (!pool) {
    pool = new Pool(buildPoolConfig());
    pool.on('error', (err) => {
      console.error('PostgreSQL pool error:', err.message);
    });
  }

  if (!schemaInitialized) {
    if (!initPromise) {
      initPromise = (async () => {
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');
        await pool.query(schemaSql);
        await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ NULL');

        // Seed default super_admin account if no users exist yet
        const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM users');
        if (countRes.rows[0].cnt === 0) {
          const adminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
          const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
          const passwordHash = hashPassword(adminPassword);
          await pool.query(
            `INSERT INTO users (id, username, display_name, password_hash, role, is_active, must_change_password)
             VALUES ($1, $2, $3, $4, $5, TRUE, TRUE)`,
            ['u_admin', adminUsername, 'Super Admin', passwordHash, 'super_admin']
          );
          console.log(
            `Seeded initial super_admin account -> username: "${adminUsername}" (must change password on first login)`
          );
        }

        // Ensure at least one super_admin exists
        const superAdminRes = await pool.query(
          "SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'super_admin'"
        );
        if (superAdminRes.rows[0].cnt === 0) {
          await pool.query(`
            UPDATE users
            SET role = 'super_admin'
            WHERE id = (SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1)
          `);
        }

        schemaInitialized = true;
      })().catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    await initPromise;
  }

  return pool;
}

async function query(text, params = []) {
  const p = await getPool();
  return p.query(text, params);
}

async function withTransaction(fn) {
  const p = await getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function initDatabase() {
  await getPool();
}

module.exports = {
  getPool,
  query,
  withTransaction,
  initDatabase,
};
