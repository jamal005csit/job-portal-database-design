// Database Security & Audit Center (admin only).
//
// Shows the rules that are really in force: the access matrix is read from PAGE_ACCESS and from the
// allow() guards on the running routes, the chatbot policy from chatbot-data-policy.js, and the
// grants from PostgreSQL. Settings are reported as yes/no, never as values.
import { ROLES, PAGE_ACCESS, adminConfigured } from './auth.js';
import { CHATBOT_POLICY, SECRET_COLUMNS, buildAccess } from './chatbot-data-policy.js';
import { redactText } from './chatbot-security.js';
import { auditMapping, auditHealth, recentEvents } from './audit-store.js';
import { chatbotHasOwnLogin, reportingHasOwnLogin, getChatbotSchema, hasDb, readOnly } from './db.js';
import { RequestError, minGroupSize } from './filters.js';

const PAGE_SIZE = 25, MAX_PAGE = 400;
const EXAMPLE_PASSWORD = 'change_me_to_a_long_random_password';

/** Every /api route with the roles its allow() guard accepts, straight from Express. No guard: open to anyone (sign-in and sign-out). */
export function apiAccess(app) {
  return app._router.stack.filter(l => l.route && typeof l.route.path === 'string' && l.route.path.startsWith('/api/')).flatMap(l => {
    const roles = l.route.stack.map(s => s.handle.roles).find(Boolean);
    return Object.keys(l.route.methods).map(m => ({ method: m.toUpperCase(), path: l.route.path,
      access: roles ? roles.slice() : 'public' }));
  });
}

/** 203.0.113.51 → 203.0.113.x */
export function maskIp(ip) {
  if (!ip) return null;
  const v4 = ip.match(/(\d+\.\d+\.\d+)\.\d+$/);
  if (v4) return `${v4[1]}.x`;
  return ip.includes(':') ? `${ip.split(':').slice(0, 2).join(':')}:…` : 'hidden';
}

async function chatbotPolicy() {
  const schema = await getChatbotSchema().catch(() => null);
  const real = schema?.filter(t => !/^(v_|syn_)/.test(t.table));
  return Object.keys(CHATBOT_POLICY).map(role => {
    const tables = Object.keys(CHATBOT_POLICY[role]);
    if (!real) return { role, allowedTables: tables.sort(), blockedTables: null, hiddenColumns: null };
    const access = buildAccess(role, real);
    return { role, allowedTables: [...access.tables.keys()].sort(), blockedTables: [...access.restrictedTables].sort(), hiddenColumns: [...access.restrictedColumns].sort() };
  });
}

/** Rights of the project's logins, as PostgreSQL itself evaluates them. */
async function databaseRoles() {
  try {
    return await readOnly(async query => {
      const { rows } = await query(`
        SELECT r.rolname AS name, r.rolname = current_user AS is_app_login, r.rolsuper AS superuser, r.rolcanlogin AS can_login,
          (SELECT COUNT(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND has_table_privilege(r.oid, c.oid, 'SELECT'))::int AS tables_readable,
          (SELECT COUNT(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND NOT has_table_privilege(r.oid, c.oid, 'SELECT') AND has_any_column_privilege(r.oid, c.oid, 'SELECT'))::int AS tables_partly_readable,
          (SELECT COUNT(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'v' AND has_table_privilege(r.oid, c.oid, 'SELECT'))::int AS views_readable,
          (SELECT COUNT(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND has_table_privilege(r.oid, c.oid, 'INSERT, UPDATE, DELETE'))::int AS tables_writable,
          has_column_privilege(r.oid, 'public."User"', 'password_hash', 'SELECT') AS reads_password_hash,
          has_column_privilege(r.oid, 'public."User"', 'email', 'SELECT') OR has_column_privilege(r.oid, 'public."User"', 'phone', 'SELECT') AS reads_contacts
        FROM pg_roles r WHERE r.rolname LIKE 'jobportal\\_%' OR r.rolname = current_user ORDER BY 1`);
      return { available: true, rows };
    });
  } catch (e) {
    if (hasDb()) console.error('[security] grants not readable:', e.code || e.message);
    return { available: false, rows: [] };
  }
}

const AUDIT_TEXT = {
  active: ['ok', 'Admin sign-ins and actions are written to Login_History and Audit_Log.'],
  not_configured: ['warn', 'Persistent DB audit mapping not configured. Set ADMIN_AUDIT_USER_ID to a real administrator to store admin events. Until then they stay in the server log.'],
  invalid: ['warn', 'ADMIN_AUDIT_USER_ID does not match an active administrator, so nothing is written.'],
  unavailable: ['warn', 'The audit mapping cannot be checked because the database is not reachable.'],
};

export async function securityOverview(app) {
  const [policy, grants, mapping] = await Promise.all([chatbotPolicy(), databaseRoles(), auditMapping()]);
  const appLogin = grants.rows.find(r => r.is_app_login);
  const secure = process.env.COOKIE_SECURE === 'true';
  const setting = (label, on, help, tone = on ? 'ok' : 'warn') => ({ label, on, tone, help });

  const events = recentEvents(), by = action => events.filter(e => e.action === action);
  return {
    roles: Object.values(ROLES),
    pages: Object.entries(PAGE_ACCESS).map(([page, roles]) => ({ page, access: roles.slice() })),
    api: apiAccess(app), chatbot: { policy, neverShown: [...SECRET_COLUMNS] }, databaseRoles: grants,
    audit: { state: mapping.state, tone: AUDIT_TEXT[mapping.state][0], message: AUDIT_TEXT[mapping.state][1], ...auditHealth() },
    settings: [
      setting('Admin sign-in configured', adminConfigured(), 'ADMIN_USERNAME and ADMIN_PASSWORD are set.'),
      setting('Admin password changed from the example', adminConfigured() && process.env.ADMIN_PASSWORD !== EXAMPLE_PASSWORD, 'The value from .env.example is public.'),
      setting('Secure cookies', secure, 'COOKIE_SECURE=true. Needed as soon as the site is served over HTTPS; leave off for http://localhost.'),
      setting('Separate database login for the assistant', chatbotHasOwnLogin, 'CHATBOT_DATABASE_URL. PostgreSQL itself then refuses private columns.'),
      setting('Separate database login for reports', reportingHasOwnLogin, 'REPORTING_DATABASE_URL. That login can only read the approved views.'),
      setting('Application login is not a superuser', !!appLogin && !appLogin.superuser, appLogin ? 'jobportal_app in db/duckdb/roles.sql has only the rights the site needs.' : 'Not available: the database could not be asked.'),
      setting('Admin events stored in the database', mapping.state === 'active', AUDIT_TEXT[mapping.state][1]),
      { label: 'Assistant (LLM) connected', on: !!(process.env.LLM_API_KEY && process.env.LLM_BASE_URL && process.env.LLM_MODEL), tone: 'info', help: 'Questions and permitted result rows are sent to the configured provider.' },
    ],
    minGroupSize: minGroupSize(),
    activity: {
      note: 'Since the server started, at most the last 500 events. Kept in memory.',
      counts: [
        ['Assistant requests refused', by('chatbot_denied').length], ['Page or API access refused', by('access_denied').length],
        ['Failed admin sign-ins', by('admin_login_failed').length], ['Assistant rate limits', by('chatbot_rate_limited').length],
      ].map(([label, count]) => ({ label, count })),
      recent: events.filter(e => /denied|failed|rate_limited/.test(e.action)).slice(0, 20),
    },
  };
}

function pageNumber(raw) {
  if (raw === undefined) return 1;
  if (!/^\d{1,4}$/.test(raw) || +raw < 1 || +raw > MAX_PAGE) throw new RequestError('Unknown page.');
  return +raw;
}
const paged = (rows, page) => ({ source: 'postgres', page, hasMore: rows.length > PAGE_SIZE && page < MAX_PAGE, rows: rows.slice(0, PAGE_SIZE) });

/** Audit_Log, newest first. People appear as "Admin #1", never by name or email. */
export async function auditTimeline({ page: rawPage } = {}) {
  const page = pageNumber(rawPage);
  const rows = await readOnly(async query => (await query(`
    SELECT to_char(l.occurred_at, 'YYYY-MM-DD HH24:MI') AS occurred_at, l.action, l.table_name AS resource, l.record_id,
      CASE WHEN ad.admin_id IS NOT NULL THEN 'Admin' WHEN r.recruiter_id IS NOT NULL THEN 'Recruiter'
           WHEN c.candidate_id IS NOT NULL THEN 'Candidate' ELSE 'User' END || ' #' || l.user_id AS actor
    FROM Audit_Log l
    LEFT JOIN Admin ad ON ad.admin_id = l.user_id
    LEFT JOIN Recruiter r ON r.recruiter_id = l.user_id
    LEFT JOIN Candidate c ON c.candidate_id = l.user_id
    ORDER BY l.occurred_at DESC, l.audit_id DESC LIMIT $1 OFFSET $2`, [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE])).rows);
  return paged(rows.map(r => ({ ...r, action: redactText(r.action), resource: redactText(r.resource) })), page);
}

/** Admin sign-ins with a shortened IP, plus totals for everyone else. */
export async function loginHistory({ page: rawPage } = {}) {
  const page = pageNumber(rawPage);
  return readOnly(async query => {
    const { rows } = await query(`
      SELECT to_char(l.login_time, 'YYYY-MM-DD HH24:MI') AS login_time, 'Admin #' || l.user_id AS account, l.ip_address, l.device
      FROM Login_History l JOIN Admin a ON a.admin_id = l.user_id
      ORDER BY l.login_time DESC, l.log_id DESC LIMIT $1 OFFSET $2`, [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]);
    const { rows: [totals] } = await query(`
      SELECT COUNT(*)::int AS sign_ins, COUNT(DISTINCT l.user_id)::int AS accounts, COUNT(*) FILTER (WHERE a.admin_id IS NOT NULL)::int AS admin_sign_ins
      FROM Login_History l LEFT JOIN Admin a ON a.admin_id = l.user_id`);
    return { ...paged(rows.map(({ ip_address, device, ...r }) => ({ ...r, ip: maskIp(ip_address), device: device && redactText(device) })), page), totals };
  });
}
