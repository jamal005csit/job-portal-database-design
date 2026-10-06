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
  const res = await pool.query({ text: q.sql, values: [limit] }); // always parameterized
  return { source: 'postgres', rows: res.rows, ms: Math.round(performance.now() - t0) };
}
