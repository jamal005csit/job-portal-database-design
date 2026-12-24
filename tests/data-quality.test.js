import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSync } from 'libpg-query';
import '../server/chatbot-sql-validator.js';   // loads the parser
import { CHECKS, EXPECTED, checkCatalog, qualitySummary, runChecks, summarize } from '../server/data-quality.js';
import { NEEDS_DB, read, testDatabase, startServer } from './helpers.js';

const TABLES = new Set([...read('db/duckdb/schema.sql').matchAll(/CREATE TABLE "?(\w+)"? \(/g)].map(m => m[1].toLowerCase()));

test('checks are complete, unique, and single SELECTs over real tables', () => {
  assert.equal(TABLES.size, EXPECTED.tables);
  assert.equal(new Set(CHECKS.map(c => c.id)).size, CHECKS.length);
  for (const c of CHECKS) {
    for (const key of ['title', 'severity', 'kind', 'basis', 'fix', 'sql']) assert.ok(c[key], `${c.id}.${key}`);
    assert.ok(['error', 'warning'].includes(c.severity));
    if (c.kind === 'completeness') assert.equal(c.severity, 'warning');
    if (c.kind !== 'schema') for (const t of c.tables) assert.ok(TABLES.has(t.toLowerCase()), `${c.id}: ${t}`);
    const tree = parseSync(c.sql);
    assert.equal(tree.stmts.length, 1);
    assert.ok(tree.stmts[0].stmt.SelectStmt, c.id);
    assert.doesNotMatch(JSON.stringify(tree), /(Insert|Update|Delete|Merge)Stmt|lockingClause|intoClause/);
  }
  assert.ok(checkCatalog().every(c => !('sql' in c)));
});

test('nothing counts as passed before it ran, or when it could not run', async () => {
  assert.equal(qualitySummary().summary.passed, 0);
  assert.equal(qualitySummary().summary.notRun, CHECKS.length);
  assert.deepEqual(summarize([{ status: 'failed' }, { status: 'warning' }, { status: 'passed' }]), { passed: 1, warnings: 1, errors: 0, failed: 1, notRun: CHECKS.length - 3 });
  await assert.rejects(runChecks(), /No database/);
  await assert.rejects(runChecks('nope'), { status: 404 });
  assert.equal(qualitySummary().summary.passed, 0);
});

test('against PostgreSQL', { skip: NEEDS_DB }, async t => {
  await t.test('an empty database built from schema.sql passes everything', async t => {
    const db = await testDatabase(t, { fixture: null }), { call, admin } = await startServer(t, { DATABASE_URL: db.url });
    const { json } = await call(admin, 'POST', '/api/quality/run', {});
    assert.deepEqual(json.summary, { passed: CHECKS.length, warnings: 0, errors: 0, failed: 0, notRun: 0 });
  });

  await t.test('planted problems are found, counted, and not repaired', async t => {
    const db = await testDatabase(t), { call, admin } = await startServer(t, { DATABASE_URL: db.url });
    const problems = async () => {
      const { json, text } = await call(admin, 'POST', '/api/quality/run', {});
      assert.equal(json.summary.failed, 0);
      assert.doesNotMatch(text, /Synthia|example\.test|0199|private letter/);
      return Object.fromEntries(Object.entries(json.results).filter(([, r]) => r.status !== 'passed').map(([id, r]) => [id, `${r.status} ${r.affected}`]));
    };
    const before = await problems();
    assert.equal(before['published-past-deadline'], 'warning 1');
    assert.equal(before['check-constraints'], 'warning 1');
    assert.equal(before['rejected-without-reason'], 'warning 1');
    assert.equal(Object.values(before).filter(v => v.startsWith('error')).length, 0, JSON.stringify(before));

    await db.query(`UPDATE job_posting SET salary_min = 500 WHERE job_id = 1;
      UPDATE application SET status_id = 1 WHERE application_id = 1;                                      -- Withdrawn, but signed, and history says Hired
      INSERT INTO project (candidate_id, title, start_date, end_date) VALUES (1, 'x', '2026-01-02', '2026-01-01');
      INSERT INTO resume (candidate_id, file_path, is_primary) VALUES (1, 'secret.pdf', true), (1, 'secret2.pdf', true);
      INSERT INTO interview (application_id, round_id, mode) VALUES (2, 1, 'online');
      INSERT INTO interview (application_id, round_id, status, previous_interview_id) VALUES (2, 1, 'completed', 1);
      INSERT INTO "User" (email, password_hash) VALUES ('PERSON1@example.test', 'x');
      DROP INDEX idx_offer_app;`);
    const after = await problems();
    assert.deepEqual(Object.fromEntries(Object.entries(after).filter(([id, v]) => before[id] !== v)), {
      'documented-indexes': 'warning 1', 'salary-range': 'error 1', 'status-mismatch': 'error 1', 'interview-details': 'error 1', 'interview-chain': 'error 1', 'hired-mismatch': 'error 1',
      'history-dates': 'error 1', 'several-primary-resumes': 'error 1', 'duplicate-login': 'error 2',
      'candidate-no-resume': 'warning 2',   // was 3: candidate 1 has resumes now
    });
    assert.deepEqual(await problems(), after);   // running again repairs nothing
    const one = await call(admin, 'POST', '/api/quality/run', { id: 'salary-range' });
    assert.deepEqual(one.json.results['salary-range'].examples, [1]);
  });

  await t.test('expected constraint numbers match schema.sql', async t => {
    const db = await testDatabase(t, { fixture: null, views: false });
    const { rows } = await db.query(`SELECT contype, COUNT(*)::int AS n FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND contype IN ('p','f','u','c') GROUP BY 1`);
    assert.deepEqual(Object.fromEntries(rows.map(r => [r.contype, r.n])), { p: EXPECTED.primaryKeys, f: EXPECTED.foreignKeys, u: EXPECTED.uniques, c: EXPECTED.checks });
  });
});
