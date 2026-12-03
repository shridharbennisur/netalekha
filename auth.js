// NetaLekha — admin login. One admin account (email + password) in its own SQLite database, db/admin.db.
// It is separate from db/netalekha.db because every data sync rebuilds that file from scratch.
//
// First start: if there is no admin yet, one is created ONCE with a random password, and the sign-in details
// are written to ADMIN_CREDENTIALS.txt in the project folder (readable by your user only). Sign in, then change
// the password with `npm run admin:password` and delete that file. Only a salted scrypt hash is stored.
//
// Sessions: random token in an HttpOnly, SameSite=Strict cookie, kept in memory (a restart signs everyone out),
// 8 hours. Five wrong passwords from one address lock it out for 15 minutes.
//
//   GET  /api/admin/me      → { signedIn, user, setup }
//   POST /api/admin/login   body { email, password } → sets the session cookie
//   POST /api/admin/logout
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const COOKIE = 'jd_admin';
const SESSION_MS = 8 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const DEFAULT_EMAIL = 'admin@netalekha.local';
const CRED_FILE = 'ADMIN_CREDENTIALS.txt';

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') };
}

function openAdminDb(root) {
  const file = path.join(root, 'db', 'admin.db');
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, salt TEXT NOT NULL, hash TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  try { fs.chmodSync(file, 0o600); } catch {}
  return db;
}

function getAdmin(root) {
  const db = openAdminDb(root);
  try { return db.prepare('SELECT email, salt, hash, created_at, updated_at FROM admins LIMIT 1').get() || null; } finally { db.close(); }
}

// Create or replace the single admin account
function setAdmin(root, email, password) {
  const db = openAdminDb(root);
  const { salt, hash } = hashPassword(password);
  const now = new Date().toISOString();
  const old = db.prepare('SELECT created_at FROM admins LIMIT 1').get();
  db.exec('BEGIN');
  db.prepare('DELETE FROM admins').run();
  db.prepare('INSERT INTO admins (email, salt, hash, created_at, updated_at) VALUES (?,?,?,?,?)').run(email.trim().toLowerCase(), salt, hash, old?.created_at || now, now);
  db.exec('COMMIT');
  db.close();
}

// One-time setup: create the first admin with a random password and write the details to a private file
function ensureAdmin(root) {
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) return null;
  if (getAdmin(root)) return null;
  const password = crypto.randomBytes(12).toString('base64url'); // 16 characters
  setAdmin(root, DEFAULT_EMAIL, password);
  const file = path.join(root, CRED_FILE);
  fs.writeFileSync(file, [
    'NetaLekha admin sign-in (created once, on first start)',
    '',
    `Page:     http://localhost:${process.env.PORT || 4321}/#/admin`,
    `Email:    ${DEFAULT_EMAIL}`,
    `Password: ${password}`,
    '',
    'After you sign in:',
    '  1. Change the password (and the email if you like):  npm run admin:password',
    '     (that also deletes this file)',
    '',
  ].join('\n'), { mode: 0o600 });
  return file;
}

function createAuth({ root }) {
  const created = ensureAdmin(root);
  if (created) console.log(`🔐 Admin account created once. Sign-in details are in ${CRED_FILE} in the project folder.`);
  const sessions = new Map(); // token → { user, expires }
  const fails = new Map(); // ip → { n, until }

  // Read on every login so a password changed while the server runs takes effect straight away
  const account = () => {
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) return { email: process.env.ADMIN_EMAIL.trim().toLowerCase(), ...hashPassword(process.env.ADMIN_PASSWORD, 'env') };
    try { return getAdmin(root); } catch { return null; }
  };
  const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
  const ipOf = (req) => req.socket.remoteAddress || '?';
  const cookieOf = (req) => (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).find(([k]) => k === COOKIE)?.[1];

  function session(req) {
    const t = cookieOf(req); if (!t) return null;
    const s = sessions.get(t);
    if (!s || s.expires < Date.now()) { sessions.delete(t); return null; }
    return s;
  }
  // Cookie-authenticated writes must come from this site (blocks cross-site form posts)
  function sameOrigin(req) {
    const o = req.headers.origin || req.headers.referer;
    if (!o) return true;
    try { return new URL(o).host === req.headers.host; } catch { return false; }
  }

  const readBody = (req) => new Promise((resolve) => {
    let b = ''; req.on('data', (d) => { b += d; if (b.length > 10000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });

  async function handle(req, res, url, send) {
    const p = url.pathname;
    if (!p.startsWith('/api/admin/')) return false;
    if (p === '/api/admin/me' && req.method === 'GET') {
      const s = session(req);
      send(res, 200, { signedIn: !!s, user: s?.user || null, role: s ? 'admin' : null, setup: !!account() });
      return true;
    }
    if (p === '/api/admin/login' && req.method === 'POST') {
      const ip = ipOf(req); const f = fails.get(ip);
      if (f && f.until > Date.now()) { send(res, 429, { error: `Too many wrong attempts. Try again in ${Math.ceil((f.until - Date.now()) / 60000)} minutes.` }); return true; }
      if (!sameOrigin(req)) { send(res, 403, { error: 'Cross-site request refused' }); return true; }
      const acc = account();
      if (!acc) { send(res, 503, { error: 'No admin account yet. On the server, run: npm run admin:password' }); return true; }
      const { email = '', password = '' } = await readBody(req);
      const ok = same(String(email).trim().toLowerCase(), acc.email) && same(hashPassword(String(password), acc.salt).hash, acc.hash);
      if (!ok) {
        const n = (f && f.until && f.until <= Date.now() ? 0 : f?.n || 0) + 1; // restart the count once an old lock has expired
        fails.set(ip, { n, until: n >= MAX_FAILS ? Date.now() + LOCK_MS : 0 });
        await new Promise((r) => setTimeout(r, 600)); // slow down guessing
        send(res, 401, { error: n >= MAX_FAILS ? 'Too many wrong attempts. Locked for 15 minutes.' : `Wrong email or password (${MAX_FAILS - n} ${MAX_FAILS - n === 1 ? 'try' : 'tries'} left).` });
        return true;
      }
      fails.delete(ip);
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, { user: acc.email, expires: Date.now() + SESSION_MS });
      const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
      res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${secure}`);
      send(res, 200, { signedIn: true, user: acc.email, role: 'admin' });
      return true;
    }
    if (p === '/api/admin/logout' && req.method === 'POST') {
      const t = cookieOf(req); if (t) sessions.delete(t);
      res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
      send(res, 200, { signedIn: false });
      return true;
    }
    send(res, 404, { error: 'Not found' });
    return true;
  }

  return { handle, session, sameOrigin };
}

module.exports = { createAuth, hashPassword, setAdmin, getAdmin, DEFAULT_EMAIL, CRED_FILE };
