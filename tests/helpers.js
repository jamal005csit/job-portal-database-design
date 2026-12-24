// Shared by the integration tests: a throwaway database and the real server.
// Needs TEST_DATABASE_URL (a login that may CREATE DATABASE). Existing databases are not touched.
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const read = p => readFileSync(path.join(ROOT, p), 'utf8');
export const TEST_DB = process.env.TEST_DATABASE_URL;
export const NEEDS_DB = !TEST_DB && 'set TEST_DATABASE_URL to run';

// Synthetic data. The numbers are chosen so that joining the child tables multiplies rows:
// job 1 has 10 views and 3 applications; application 1 has 2 interviews (plus a cancelled one).
export const FIXTURE = `
  INSERT INTO country (name) VALUES ('Testland');
  INSERT INTO city (country_id, name) VALUES (1, 'Bigtown'), (1, 'Smallville');
  INSERT INTO address (city_id, street) VALUES (1, '1 Secret Street'), (2, '2 Secret Street');
  INSERT INTO currency (code, name) VALUES ('AAA', 'A money'), ('BBB', 'B money');
  INSERT INTO industry (name) VALUES ('Testing');
  INSERT INTO experience_level (name) VALUES ('Entry');
  INSERT INTO "User" (email, password_hash, phone) SELECT 'person' || g || '@example.test', 'synthetic-hash-value', '+20 100 555 0199' FROM generate_series(1, 6) g;
  INSERT INTO admin (admin_id) VALUES (5);
  INSERT INTO company (name, industry_id) VALUES ('Test Co', 1), ('=HYPERLINK("x")', 1);
  INSERT INTO branch (company_id, address_id) VALUES (1, 1), (1, 2);
  INSERT INTO recruiter (recruiter_id, company_id) VALUES (4, 1);
  INSERT INTO candidate (candidate_id, first_name, last_name, expected_salary) VALUES (1, 'Synthia', 'Testcase', 4242), (2, 'Other', 'Person', 1), (3, 'Third', 'Person', 1);
  INSERT INTO job_posting (company_id, recruiter_id, branch_id, level_id, currency_id, title, salary_min, salary_max, vacancies, posted_date, status)
    SELECT 1, 4, 1, 1, 1, 'Job ' || g, 100, 200, 1, '2026-01-10', 'published' FROM generate_series(1, 6) g;   -- 6 in Bigtown
  INSERT INTO job_posting (company_id, recruiter_id, branch_id, level_id, currency_id, title, salary_min, salary_max, vacancies, posted_date, deadline, status)
    VALUES (1, 4, 2, 1, 2, 'Small A', 9000, 9900, 1, '2026-02-10', '2026-02-20', 'published'), (1, 4, 2, 1, 2, 'Small B', 9000, 9900, 1, '2026-02-10', NULL, 'published'),
           (2, NULL, NULL, NULL, NULL, 'Hidden draft', NULL, NULL, 1, '2026-02-10', NULL, 'draft');
  INSERT INTO job_view (job_id, candidate_id, viewed_at) SELECT 1, 1 + g % 3, '2026-01-11' FROM generate_series(1, 10) g;
  INSERT INTO skill (name) VALUES ('SQL');
  INSERT INTO job_skill (job_id, skill_id) SELECT job_id, 1 FROM job_posting WHERE status = 'published';
  INSERT INTO candidate_skill (candidate_id, skill_id) VALUES (1, 1), (2, 1);
  -- status ids deliberately not in the order of the real seed
  INSERT INTO application_status (name, sort_order) VALUES ('Withdrawn', 8), ('Hired', 6), ('Applied', 1), ('Rejected', 7);
  INSERT INTO application_source (name) VALUES ('Website');
  INSERT INTO application (job_id, candidate_id, status_id, source_id, applied_at, cover_letter) VALUES
    (1, 1, 2, 1, '2026-01-12 09:00', 'private letter'), (1, 2, 3, 1, '2026-01-20 23:59', 'private letter'), (1, 3, 4, NULL, '2026-02-01', 'private letter');
  INSERT INTO application_status_history (application_id, status_id, changed_at) VALUES (1, 3, '2026-01-12 09:00'), (1, 2, '2026-01-22'), (2, 3, '2026-01-20 23:59'), (3, 4, '2026-02-02');
  INSERT INTO interview_round (name) VALUES ('Technical');
  INSERT INTO interview (application_id, round_id, scheduled_at, status, meeting_link) VALUES (1, 1, '2026-01-14', 'completed', 'x'), (1, 1, '2026-01-15', 'completed', 'x'), (1, 1, '2026-01-16', 'cancelled', 'x');
  ALTER TABLE offer DROP CONSTRAINT offer_expiry_date_check;
  INSERT INTO offer (application_id, status) VALUES (1, 'accepted');
  INSERT INTO employment_contract (offer_id, signed_at) VALUES (1, '2026-01-22 12:00');
  INSERT INTO audit_log (user_id, action, table_name, record_id) VALUES (5, 'approve', 'company', 1);
  INSERT INTO login_history (user_id, ip_address, device) VALUES (5, '203.0.113.51', 'Chrome on Windows'), (1, '198.51.100.7', 'Firefox');`;

/** Creates a database from the project's own SQL files and drops it after the test. */
export async function testDatabase(t, { fixture = FIXTURE, views = true } = {}) {
  const name = `jobportal_test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
  const owner = new pg.Client({ connectionString: TEST_DB });
  await owner.connect();
  await owner.query(`CREATE DATABASE ${name}`);
  t.after(async () => { await owner.query(`DROP DATABASE ${name} WITH (FORCE)`); await owner.end(); });
  const url = new URL(TEST_DB); url.pathname = `/${name}`;
  const run = async sql => {
    const c = new pg.Client({ connectionString: url.href });
    await c.connect();
    try { return await c.query(sql); } finally { await c.end(); }
  };
  await run(read('db/duckdb/schema.sql'));
  if (fixture) await run(fixture);
  if (views) { await run(read('db/duckdb/views.sql')); await run(read('db/duckdb/intelligence_views.sql')); }
  return { url: url.href, query: run };
}

/** Starts server/index.js and signs in as both roles. */
export async function startServer(t, env = {}) {
  const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
  let log = '';
  const child = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: { ...process.env, DATABASE_URL: '', POSTGRES_HOST: '', CHATBOT_DATABASE_URL: '',
    REPORTING_DATABASE_URL: '', ADMIN_AUDIT_USER_ID: '', LLM_API_KEY: '', PORT: port, ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'synthetic-password', ...env } });
  child.stdout.on('data', d => { log += d; }); child.stderr.on('data', d => { log += d; });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await new Promise(r => child.once('exit', r)); } });
  for (let i = 0; !/Assistant schema loaded|No database connected yet/.test(log); i++) {
    if (i > 150) throw new Error(`server did not start:\n${log}`);
    await new Promise(r => setTimeout(r, 100));
  }
  const call = async (cookie, method, url, body) => {
    const r = await fetch(base + url, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, headers: r.headers, text, json };
  };
  const cookieOf = r => r.headers.get('set-cookie').split(';')[0];
  const admin = cookieOf(await call('', 'POST', '/api/auth/admin/login', { username: 'admin', password: 'synthetic-password' }));
  const user = cookieOf(await call('', 'POST', '/api/auth/user/enter', { name: 'Visitor' }));
  return { call, admin, user, log: () => log };
}
