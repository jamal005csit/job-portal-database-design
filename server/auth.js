// Role-based authentication & authorization for the JobPortal Database Explorer.
//
// • Admin  – username + password checked against ADMIN_USERNAME / ADMIN_PASSWORD
//            from the server's .env (never sent to the browser).
// • User   – name-only entry that creates a *restricted* session.
//
// Sessions live on the server (in memory). The browser only holds an opaque,
// random token in an HttpOnly + SameSite=Strict cookie, so the role cannot be
// changed from dev tools, localStorage or a hand-crafted request: every
// protected page and API call looks the role up on the server.
// No extra dependencies: only node:crypto.
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

// ── Access policy (single source of truth) ─────────────────────────────────
export const ROLES = Object.freeze({ ADMIN: 'admin', USER: 'user' });

/** Which roles may open which page of the single-page app. */
export const PAGE_ACCESS = Object.freeze({
  dashboard:   [ROLES.ADMIN],
  insights:    [ROLES.USER],                // public subset; admins have the full dashboard
  entities:    [ROLES.ADMIN],
  playground:  [ROLES.ADMIN, ROLES.USER],
  ask:         [ROLES.ADMIN, ROLES.USER],
  reports:     [ROLES.ADMIN, ROLES.USER],   // each role gets its own report catalog
  performance: [ROLES.ADMIN],
  quality:     [ROLES.ADMIN],
  security:    [ROLES.ADMIN],
  powerbi:     [ROLES.ADMIN],
  about:       [ROLES.ADMIN, ROLES.USER],
});

/** Landing page after login, per role. */
export const HOME = Object.freeze({ [ROLES.ADMIN]: 'dashboard', [ROLES.USER]: 'insights' });

/** Emits 'admin-login' (req), 'admin-login-failed' (req) and 'denied' (req, session). See audit-store.js. */
export const authEvents = new EventEmitter();

export const pagesFor = role => Object.keys(PAGE_ACCESS).filter(p => PAGE_ACCESS[p].includes(role));
export const canOpen = (role, page) => !!PAGE_ACCESS[page]?.includes(role);

// ── Settings ───────────────────────────────────────────────────────────────
const COOKIE = 'jp_session';
const num = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);
const TTL_MS  = num(process.env.SESSION_TTL_HOURS, 8) * 3600_000;      // absolute lifetime
const IDLE_MS = num(process.env.SESSION_IDLE_MINUTES, 120) * 60_000;   // inactivity timeout
const MAX_SESSIONS = 5000;
const NAME_MIN = 2, NAME_MAX = 40;
// Letters (any language), marks, digits, spaces and . ' - _ ; must start with a letter or digit.
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'_-]*$/u;

export function adminConfigured() {
  return !!(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD);
}

// ── Session store ──────────────────────────────────────────────────────────
// Keyed by SHA-256 of the token so the raw token never sits in server memory maps.
const sessions = new Map();
const digest = s => crypto.createHash('sha256').update(String(s), 'utf8').digest();
const keyOf = token => digest(token).toString('hex');

function createSession(res, req, role, name) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  if (sessions.size >= MAX_SESSIONS) {           // evict the oldest restricted session first
    const victim = [...sessions].find(([, s]) => s.role === ROLES.USER) || [...sessions][0];
    if (victim) sessions.delete(victim[0]);
  }
  sessions.set(keyOf(token), { role, name, createdAt: now, lastSeen: now, expiresAt: now + TTL_MS });
  setCookie(res, req, token, Math.floor(TTL_MS / 1000));
  return { role, name };
}

function destroySession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) sessions.delete(keyOf(token));
  setCookie(res, req, '', 0);
}

/** Returns { id, role, name } for a valid session, or null. Slides the idle timer. `id` is a log reference, not the token. */
export function getSession(req) {
  if (req._session !== undefined) return req._session;
  const token = readCookie(req, COOKIE);
  let s = null;
  if (token && token.length <= 128) {
    const k = keyOf(token), rec = sessions.get(k), now = Date.now();
    if (rec && now < rec.expiresAt && now - rec.lastSeen < IDLE_MS) { rec.lastSeen = now; s = { id: k.slice(0, 12), role: rec.role, name: rec.name }; }
    else if (rec) sessions.delete(k);
  }
  return (req._session = s);
}

setInterval(() => {                                // housekeeping
  const now = Date.now();
  for (const [k, s] of sessions) if (now >= s.expiresAt || now - s.lastSeen >= IDLE_MS) sessions.delete(k);
  for (const [k, b] of buckets) if (now >= b.resetAt) buckets.delete(k);
}, 60_000).unref();

// ── Cookies ────────────────────────────────────────────────────────────────
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

function setCookie(res, req, value, maxAgeSec) {
  const secure = process.env.COOKIE_SECURE === 'true' || req.secure;
  res.append('Set-Cookie', [
    `${COOKIE}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Strict',
    `Max-Age=${maxAgeSec}`, secure ? 'Secure' : null,
  ].filter(Boolean).join('; '));
}

// ── Rate limiting (in memory, per client IP) ───────────────────────────────
const buckets = new Map();
export function limiter(kind, max, windowMs) {
  return {
    blocked(req) {
      const b = buckets.get(kind + req.ip);
      if (!b || Date.now() >= b.resetAt) return 0;
      return b.count >= max ? Math.ceil((b.resetAt - Date.now()) / 1000) : 0;
    },
    hit(req) {
      const k = kind + req.ip, now = Date.now();
      const b = buckets.get(k);
      if (!b || now >= b.resetAt) buckets.set(k, { count: 1, resetAt: now + windowMs });
      else b.count++;
    },
    reset(req) { buckets.delete(kind + req.ip); },
  };
}
const adminFailures = limiter('admin:', 5, 15 * 60_000);   // 5 wrong passwords / 15 min
const userEntries   = limiter('user:', 30, 15 * 60_000);   // 30 name entries / 15 min

// ── Helpers ────────────────────────────────────────────────────────────────
/** Constant-time string comparison (hashing first equalises lengths). */
const safeEqual = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));

export function validateName(raw) {
  if (typeof raw !== 'string') return { error: 'Please enter your name.' };
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!name) return { error: 'Please enter your name.' };
  if ([...name].length < NAME_MIN) return { error: `Name must be at least ${NAME_MIN} characters.` };
  if ([...name].length > NAME_MAX) return { error: `Name must be at most ${NAME_MAX} characters.` };
  if (!NAME_RE.test(name)) return { error: "Use letters, numbers, spaces and . ' - _ only." };
  return { name };
}

const sessionView = s => ({ authenticated: true, role: s.role, name: s.name, pages: pagesFor(s.role), home: HOME[s.role] });

/** Rejects cross-site state-changing requests (defence in depth on top of SameSite=Strict). */
export function sameOrigin(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const origin = req.headers.origin;
  if (origin) {
    let host = null;
    try { host = new URL(origin).host; } catch { /* malformed */ }
    if (host !== req.headers.host) return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }
  if (!req.is('application/json')) return res.status(415).json({ error: 'Expected a JSON request body.' });
  next();
}

// ── Middleware ─────────────────────────────────────────────────────────────
/** Any signed-in role. */
export function requireAuth(req, res, next) {
  if (!getSession(req)) return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  next();
}

/** Only the listed roles; checked against the server-side session on every request. */
export function allow(...roles) {
  const guard = (req, res, next) => {
    const s = getSession(req);
    if (!s) return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    if (!roles.includes(s.role)) {
      authEvents.emit('denied', req, s);
      return res.status(403).json({ error: 'You do not have permission to access this resource.' });
    }
    next();
  };
  guard.roles = roles;   // the Security Center reads the API access matrix from here
  return guard;
}

// ── Routes: /api/auth/* ────────────────────────────────────────────────────
export function mountAuthRoutes(app) {
  app.get('/api/auth/session', (req, res) => {
    const s = getSession(req);
    if (!s) return res.status(401).json({ authenticated: false });
    res.json(sessionView(s));
  });

  app.get('/api/auth/status', (_req, res) => res.json({ adminLoginEnabled: adminConfigured() }));

  app.post('/api/auth/admin/login', sameOrigin, (req, res) => {
    if (!adminConfigured())
      return res.status(503).json({ error: 'Admin login is not configured on the server. Set ADMIN_USERNAME and ADMIN_PASSWORD in .env.' });
    const wait = adminFailures.blocked(req);
    if (wait) {
      res.set('Retry-After', String(wait));
      return res.status(429).json({ error: `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).` });
    }
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password)
      return res.status(400).json({ error: 'Please enter both username and password.' });
    if (username.length > 200 || password.length > 500)
      return res.status(400).json({ error: 'Incorrect username or password.' });

    // Evaluate both comparisons (no short-circuit) so timing does not reveal which one failed.
    const okUser = safeEqual(username.trim(), process.env.ADMIN_USERNAME);
    const okPass = safeEqual(password, process.env.ADMIN_PASSWORD);
    if (!(okUser & okPass)) {
      adminFailures.hit(req);
      console.warn(`[auth] failed admin login from ${req.ip}`);
      authEvents.emit('admin-login-failed', req);
      return res.status(401).json({ error: 'Incorrect username or password.' });
    }
    adminFailures.reset(req);
    destroySession(req, res);                       // never reuse a pre-login token (session fixation)
    res.removeHeader('Set-Cookie');
    const s = createSession(res, req, ROLES.ADMIN, 'Administrator');
    console.log(`[auth] admin signed in from ${req.ip}`);
    authEvents.emit('admin-login', req);
    res.json(sessionView(s));
  });

  app.post('/api/auth/user/enter', sameOrigin, (req, res) => {
    const wait = userEntries.blocked(req);
    if (wait) {
      res.set('Retry-After', String(wait));
      return res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    }
    const v = validateName(req.body?.name);
    if (v.error) return res.status(400).json({ error: v.error });
    userEntries.hit(req);
    destroySession(req, res);
    res.removeHeader('Set-Cookie');
    const s = createSession(res, req, ROLES.USER, v.name);   // always a restricted session
    res.json(sessionView(s));
  });

  app.post('/api/auth/logout', sameOrigin, (req, res) => {
    destroySession(req, res);
    res.json({ ok: true });
  });
}
