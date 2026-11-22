import pg from 'pg';

const env = process.env;
const configured = env.DATABASE_URL || env.POSTGRES_HOST;
const ssl = env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : undefined;

const pool = !configured ? null : new pg.Pool({
  ...(env.DATABASE_URL
    ? { connectionString: env.DATABASE_URL }
    : { host: env.POSTGRES_HOST, port: +(env.POSTGRES_PORT || 5432),
        database: env.POSTGRES_DB, user: env.POSTGRES_USER, password: env.POSTGRES_PASSWORD }),
  ssl, max: 5, statement_timeout: 8000,
});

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

/** Runs arbitrary SQL (pre-validated as SELECT/WITH only). Returns rows with a limit. */
export async function runRaw(sql, limit = 25) {
  if (!pool) throw new Error('No database configured');
  const t0 = performance.now();
  const clean = sql.trim().replace(/;+\s*$/, '');
  const safe = `SELECT * FROM (${clean}) AS q LIMIT ${Math.min(limit, 25)}`;
  const res = await pool.query(safe);
  return { source: 'postgres', rows: res.rows, ms: Math.round(performance.now() - t0) };
}

/** One-time digest: full schema for the LLM, built at boot (~1500 tokens). */
let schemaDigest = null;

export async function buildSchemaDigest() {
  if (!pool) return;
  const { rows: tables } = await pool.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name`);
  const parts = [];
  for (const t of tables) {
    const { rows: cols } = await pool.query(`
      SELECT column_name, data_type, is_nullable,
        (SELECT tc.constraint_type
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu USING (constraint_name)
         WHERE tc.table_name = c.table_name AND kcu.column_name = c.column_name
           AND constraint_type IN ('PRIMARY KEY','UNIQUE')
         LIMIT 1) AS constraint_type,
        (SELECT ccu.table_name || '.' || ccu.column_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu USING (constraint_name)
         JOIN information_schema.constraint_column_usage ccu
           ON tc.constraint_name = ccu.constraint_name
         WHERE tc.table_name = c.table_name AND kcu.column_name = c.column_name
           AND tc.constraint_type = 'FOREIGN KEY'
         LIMIT 1) AS fk_ref
      FROM information_schema.columns c
      WHERE c.table_name = $1
      ORDER BY c.ordinal_position`, [t.table_name]);
    const colDefs = cols.map(c => {
      let def = `${c.column_name} ${c.data_type}`;
      if (c.constraint_type === 'PRIMARY KEY') def += ' PK';
      if (c.constraint_type === 'UNIQUE') def += ' UQ';
      if (c.is_nullable === 'NO') def += ' NOTNULL';
      if (c.fk_ref) def += ` → ${c.fk_ref}`;
      return def;
    }).join(', ');
    parts.push(`-- ${t.table_name}(${colDefs})`);
  }
  schemaDigest = parts.join('\n');
  return schemaDigest;
}

export function getSchemaDigest() { return schemaDigest; }
