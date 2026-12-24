import pg from 'pg';
import { SECRET_COLUMNS } from './chatbot-data-policy.js';

const env = process.env;
const configured = env.DATABASE_URL || env.POSTGRES_HOST;
const ssl = env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : undefined;

const pool = !configured ? null : new pg.Pool({
  ...(env.DATABASE_URL
    ? { connectionString: env.DATABASE_URL }
    : { host: env.POSTGRES_HOST, port: +(env.POSTGRES_PORT || 5432),
        database: env.POSTGRES_DB, user: env.POSTGRES_USER, password: env.POSTGRES_PASSWORD }),
  ssl, max: 5, connectionTimeoutMillis: 8000, statement_timeout: 8000,
});

// PostgreSQL closing an idle connection (a restart, for example) must not stop the server;
// the pool opens a new connection for the next query.
const keepAlive = p => p?.on('error', e => console.error('[db] idle connection lost:', e.code || e.message));
keepAlive(pool);

/** Runs a predefined query. Falls back to mock rows when no database is configured. */
export async function runQuery(q, limit) {
  const t0 = performance.now();
  if (!pool) {
    await new Promise(r => setTimeout(r, 220));
    return { source: 'mock', rows: q.mock.slice(0, limit), ms: Math.round(performance.now() - t0) };
  }
  const res = await pool.query({ text: q.sql, values: [limit] });
  return { source: 'postgres', rows: res.rows, ms: Math.round(performance.now() - t0) };
}

export class NoDatabaseError extends Error {}

// Reports, Market Insights and view-based benchmarks can use a login that reads the approved
// views and nothing else (jobportal_reporting in db/duckdb/roles.sql). Optional.
export const reportingHasOwnLogin = !!env.REPORTING_DATABASE_URL;
const reportingPool = !reportingHasOwnLogin ? pool : new pg.Pool({
  connectionString: env.REPORTING_DATABASE_URL, ssl, max: 3, connectionTimeoutMillis: 8000, statement_timeout: 8000,
});
if (reportingHasOwnLogin) keepAlive(reportingPool);

/**
 * Runs `fn(query)` in one read-only transaction that is always rolled back. All statements see
 * the same snapshot, so the numbers on a page agree with each other.
 */
export async function readOnly(fn, { timeoutMs = 8000, reporting = false } = {}) {
  const source = reporting ? reportingPool : pool;
  if (!source) throw new NoDatabaseError('No database connected.');
  const client = await source.connect();
  let broken;
  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await client.query(`SET LOCAL statement_timeout = ${Math.trunc(timeoutMs)}`);
    return await fn((text, values) => client.query({ text, values }));
  } finally {
    await client.query('ROLLBACK').catch(e => { broken = e; });
    client.release(broken);
  }
}

// ── Audit writes (the only INSERTs in this application; see audit-store.js) ─
/** Is this the id of an active administrator? */
export async function isAdminUser(id) {
  if (!pool) throw new NoDatabaseError('No database connected.');
  const { rowCount } = await pool.query(
    `SELECT 1 FROM Admin a JOIN "User" u ON u.user_id = a.admin_id WHERE a.admin_id = $1 AND u.status = 'active'`, [id]);
  return rowCount === 1;
}
export const insertAuditLog = ({ userId, action, resource, recordId = null }) =>
  pool.query('INSERT INTO Audit_Log (user_id, action, table_name, record_id) VALUES ($1, $2, $3, $4)',
    [userId, action.slice(0, 50), resource.slice(0, 100), recordId]);
export const insertLogin = ({ userId, ip, device }) =>
  pool.query('INSERT INTO Login_History (user_id, ip_address, device) VALUES ($1, $2, $3)',
    [userId, ip?.slice(0, 45) ?? null, device?.slice(0, 255) ?? null]);

// The assistant's own connection. With CHATBOT_DATABASE_URL set it logs in as a role that
// has no grant on private columns at all (db/duckdb/roles_chatbot.sql).
export const chatbotHasOwnLogin = !!env.CHATBOT_DATABASE_URL;
const chatbotPool = !chatbotHasOwnLogin ? pool : new pg.Pool({
  connectionString: env.CHATBOT_DATABASE_URL, ssl, max: 3, connectionTimeoutMillis: 8000, statement_timeout: 8000,
});
if (chatbotHasOwnLogin) keepAlive(chatbotPool);

/** Runs a statement prepared by guardSql() in a read-only transaction that is always rolled back. */
export async function runGuarded(text) {
  if (!chatbotPool) throw new Error('No database configured');
  const t0 = performance.now();
  const client = await chatbotPool.connect();
  let broken;
  try {
    await client.query('BEGIN TRANSACTION READ ONLY');
    const res = await client.query(text);
    return { rows: res.rows, ms: Math.round(performance.now() - t0) };
  } finally {
    await client.query('ROLLBACK').catch(e => { broken = e; });
    client.release(broken);
  }
}

/** Tables, columns, keys and references, read once. Input for buildAccess(). */
let chatbotSchema = null;
export async function getChatbotSchema() {
  if (!pool) return null;
  if (chatbotSchema) return chatbotSchema;
  const { rows } = await pool.query(`
    SELECT cl.relname AS table_name, a.attname AS name, format_type(a.atttypid, NULL) AS type,
      EXISTS (SELECT 1 FROM pg_constraint p
              WHERE p.conrelid = cl.oid AND p.contype = 'p' AND a.attnum = ANY (p.conkey)) AS pk,
      fk.ref_table, fk.ref_column
    FROM pg_class cl
    JOIN pg_namespace n ON n.oid = cl.relnamespace AND n.nspname = 'public'
    JOIN pg_attribute a ON a.attrelid = cl.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN LATERAL (
      SELECT rcl.relname AS ref_table, ra.attname AS ref_column
      FROM pg_constraint f
      JOIN pg_class rcl ON rcl.oid = f.confrelid
      JOIN pg_attribute ra ON ra.attrelid = f.confrelid AND ra.attnum = f.confkey[1]
      WHERE f.conrelid = cl.oid AND f.contype = 'f' AND f.conkey = ARRAY[a.attnum]
      LIMIT 1) fk ON true
    WHERE cl.relkind IN ('r', 'p', 'v', 'm', 'f')
    ORDER BY cl.relname, a.attnum`);
  const byTable = new Map();
  for (const r of rows) {
    if (!byTable.has(r.table_name)) byTable.set(r.table_name, { table: r.table_name, columns: [] });
    byTable.get(r.table_name).columns.push({ name: r.name, type: r.type, pk: r.pk,
      ref: r.ref_table ? { table: r.ref_table, column: r.ref_column } : null });
  }
  return (chatbotSchema = byTable.size ? [...byTable.values()] : null);
}

export const hasDb = () => !!pool;
export async function checkConnection() {
  if (!pool) return false;
  try { await pool.query("SELECT 1"); return true; } catch { return false; }
}

/** Live schema for the Entities pages: columns, PK/FK, row counts. Cached for 60s. */
let infoCache = null, infoAt = 0;
export async function getSchemaInfo() {
  if (!pool) return null;
  if (infoCache && Date.now() - infoAt < 60_000) return infoCache;

  const [cols, pks, fks, tables] = await Promise.all([
    pool.query(`SELECT table_name, column_name, data_type, is_nullable
                FROM information_schema.columns WHERE table_schema = 'public'
                ORDER BY table_name, ordinal_position`),
    // pg_constraint, not information_schema: the latter hides keys from a read-only login
    pool.query(`SELECT cl.relname AS table_name, a.attname AS column_name
                FROM pg_constraint c
                JOIN pg_class cl ON cl.oid = c.conrelid
                JOIN pg_namespace n ON n.oid = cl.relnamespace AND n.nspname = 'public'
                CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, position)
                JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
                WHERE c.contype = 'p' ORDER BY cl.relname, k.position`),
    pool.query(`SELECT cl.relname AS table_name, a.attname AS column_name,
                       rcl.relname AS ref_table, ra.attname AS ref_column
                FROM pg_constraint c
                JOIN pg_class cl  ON cl.oid = c.conrelid
                JOIN pg_namespace n ON n.oid = cl.relnamespace AND n.nspname = 'public'
                JOIN pg_class rcl ON rcl.oid = c.confrelid
                CROSS JOIN LATERAL unnest(c.conkey, c.confkey) AS k(attnum, fattnum)
                JOIN pg_attribute a  ON a.attrelid  = c.conrelid  AND a.attnum  = k.attnum
                JOIN pg_attribute ra ON ra.attrelid = c.confrelid AND ra.attnum = k.fattnum
                WHERE c.contype = 'f'`),
    pool.query(`SELECT table_name FROM information_schema.tables
                WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`),
  ]);

  const info = {};
  for (const { table_name: t } of tables.rows) info[t] = { name: t, columns: [], pk: [], fks: [], rows: 0 };
  for (const c of cols.rows) info[c.table_name]?.columns.push(
    { name: c.column_name, type: c.data_type, nullable: c.is_nullable === 'YES' });
  for (const p of pks.rows) info[p.table_name]?.pk.push(p.column_name);
  for (const f of fks.rows) info[f.table_name]?.fks.push(
    { column: f.column_name, refTable: f.ref_table, refColumn: f.ref_column });
  await Promise.all(Object.values(info).map(async t => {
    const r = await pool.query(`SELECT COUNT(*)::int AS n FROM "${t.name.replace(/"/g, '""')}"`);
    t.rows = r.rows[0].n;
  }));

  infoCache = info; infoAt = Date.now();
  return info;
}

/** First rows of one table (name must exist in the schema info). Secrets are never read from the database. */
export async function getSample(table, n = 5) {
  const info = await getSchemaInfo();
  if (!info?.[table]) return null;
  const quote = name => `"${name.replace(/"/g, '""')}"`;
  const columns = info[table].columns.map(c => SECRET_COLUMNS.has(c.name) ? `'[hidden]' AS ${quote(c.name)}` : quote(c.name));
  const r = await pool.query(`SELECT ${columns.join(', ')} FROM ${quote(table)} LIMIT ${Math.min(n, 20)}`);
  return r.rows;
}
