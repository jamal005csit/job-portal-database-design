// npm run views: installs the reporting views in the database the website uses (read from .env).
// Creates views only. Changes no table and no row, and can be repeated.
import { readFileSync } from 'node:fs';
import pg from 'pg';

const env = process.env;
const stop = text => { console.error('\nNOT DONE: ' + text); process.exit(1); };
const read = file => readFileSync(new URL('./duckdb/' + file, import.meta.url), 'utf8').replace(/--.*$/gm, '');
const nameOf = sql => /CREATE (?:OR REPLACE )?VIEW (\w+)/.exec(sql)?.[1];

// The same rules as server/db.js: DATABASE_URL first, then the POSTGRES_ lines
if (!env.DATABASE_URL && !env.POSTGRES_HOST) stop('.env contains no database settings.');
if (env.DATABASE_URL && env.POSTGRES_HOST) console.log('NOTE: DATABASE_URL and POSTGRES_HOST are both set. The website uses DATABASE_URL.');
const db = new pg.Client({
  ...(env.DATABASE_URL ? { connectionString: env.DATABASE_URL } : { host: env.POSTGRES_HOST, port: +(env.POSTGRES_PORT || 5432),
    database: env.POSTGRES_DB, user: env.POSTGRES_USER, password: env.POSTGRES_PASSWORD }),
  ssl: env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : undefined, connectionTimeoutMillis: 8000,
});
try { await db.connect(); } catch (e) { stop('could not connect to the database: ' + (e.message || e.code)); }

const me = (await db.query('SELECT current_database() AS name, current_user AS login')).rows[0];
console.log(`The website uses database "${me.name}" on ${db.host}:${db.port}, login "${me.login}"`);
if (!(await db.query("SELECT to_regclass('job_posting') AS t")).rows[0].t) {
  const all = await db.query('SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY 1');
  stop(`"${me.name}" has no job portal tables, so .env names the wrong database. Databases on this server: ${all.rows.map(r => r.datname).join(', ')}`);
}

const problems = [], views = [];
const statements = file => read(file).split(/;\s*$/m).filter(nameOf);
for (const sql of [...statements('views.sql'), ...statements('intelligence_views.sql')]) {
  const view = nameOf(sql);
  views.push(view);
  const usable = () => db.query(`SELECT 1 FROM ${view} LIMIT 0`);
  try { await usable(); } catch (e) {
    try { if (e.code === '42P01') { await db.query(sql); console.log('created ' + view); } await usable(); }
    catch (e2) { problems.push(`${view}: ${e2.message}`); }
  }
}
if (problems.length) stop(`login "${me.login}" could not create or read these views:\n  ${problems.join('\n  ')}`);
await db.end();
console.log(`\nDONE: all ${views.length} views are installed and readable. Restart the website and reload the page.`);
