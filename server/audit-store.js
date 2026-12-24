// Security events and the optional database audit trail.
//
// • Every event is kept in memory (last 500, lost on restart) for the Security Center.
// • With ADMIN_AUDIT_USER_ID set to a real, active administrator, admin actions are also written
//   to the existing Audit_Log and Login_History tables. Without it nothing is written: the admin
//   signs in with .env credentials, so there is no database user to name, and none is invented.
// • Name-only users are anonymous. Their events are never stored against a person.
//
// Only codes are recorded: no questions, SQL, result rows, passwords or contact details.
import { authEvents, ROLES } from './auth.js';
import { hasDb, isAdminUser, insertAuditLog, insertLogin } from './db.js';

const MAX_EVENTS = 500, RECHECK_MS = 60_000;
const events = [];
const health = { written: 0, failed: 0, lastWriteAt: null, lastFailureAt: null };

const store = { isAdminUser, insertAuditLog, insertLogin, hasDb };   // replaced in tests
export function setStoreForTests(fake) { Object.assign(store, fake); mapping = null; }

// ── Who may an event be attributed to? ─────────────────────────────────────
let mapping = null, mappingAt = 0;

/** state: 'active' | 'not_configured' | 'invalid' | 'unavailable'. `userId` only when active. */
export async function auditMapping() {
  const raw = process.env.ADMIN_AUDIT_USER_ID?.trim();
  if (!raw) return { state: 'not_configured' };
  if (!/^[1-9]\d{0,8}$/.test(raw)) return { state: 'invalid' };
  if (!store.hasDb()) return { state: 'unavailable' };
  if (mapping && Date.now() - mappingAt < RECHECK_MS) return mapping;
  try {
    mapping = await store.isAdminUser(Number(raw)) ? { state: 'active', userId: Number(raw) } : { state: 'invalid' };
    mappingAt = Date.now();
    return mapping;
  } catch (e) {
    console.error('[audit] could not check ADMIN_AUDIT_USER_ID:', e.code || e.message);
    return { state: 'unavailable' };
  }
}
export const auditHealth = () => ({ ...health });

/** Best effort: a failed audit write is counted and logged, and never breaks the request. */
async function persist(write) {
  try {
    const { state, userId } = await auditMapping();
    if (state !== 'active') return false;
    await write(userId);
    health.written++; health.lastWriteAt = new Date().toISOString();
    return true;
  } catch (e) {
    health.failed++; health.lastFailureAt = new Date().toISOString();
    console.error('[audit] write failed:', e.code || 'unknown error');
    return false;
  }
}

/**
 * Records one event. `action` and `resource` are fixed codes from our own code, never user text.
 * `persist` asks for a row in Audit_Log; it is honoured for admins only.
 */
export function recordEvent({ role = null, action, resource, reason = null, persist: wanted = false }) {
  events.push({ at: new Date().toISOString(), role, action, resource, reason });
  if (events.length > MAX_EVENTS) events.shift();
  return wanted && role === ROLES.ADMIN
    ? persist(userId => store.insertAuditLog({ userId, action, resource }))
    : Promise.resolve(false);
}
export const recentEvents = () => events.slice().reverse();

/** "Chrome on Windows": enough to recognise a device, without the full fingerprint. */
export function deviceName(userAgent = '') {
  const find = list => list.find(([re]) => re.test(userAgent))?.[1];
  const browser = find([[/Edg\//, 'Edge'], [/OPR\//, 'Opera'], [/Firefox\//, 'Firefox'], [/Chrome\//, 'Chrome'], [/Safari\//, 'Safari']]);
  const system = find([[/Windows/, 'Windows'], [/Android/, 'Android'], [/iPhone|iPad/, 'iOS'], [/Mac OS X/, 'macOS'], [/Linux/, 'Linux']]);
  return browser || system ? `${browser || 'Unknown browser'} on ${system || 'unknown system'}` : 'Unknown device';
}

authEvents.on('admin-login', req => {
  recordEvent({ role: ROLES.ADMIN, action: 'admin_login', resource: 'session' });
  persist(userId => store.insertLogin({ userId, ip: req.ip, device: deviceName(req.headers['user-agent']) }));
});
authEvents.on('admin-login-failed', () => recordEvent({ action: 'admin_login_failed', resource: 'session' }));
authEvents.on('denied', (req, session) => recordEvent({ role: session.role, action: 'access_denied',
  resource: req.route?.path && typeof req.route.path === 'string' ? req.route.path : 'page' }));
