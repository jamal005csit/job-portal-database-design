import test from 'node:test';
import assert from 'node:assert/strict';
import { NEEDS_DB, testDatabase, startServer } from './helpers.js';
import { LAB_QUERIES, assertExplainable, readPlan, explain } from '../server/performance-lab.js';

test('every catalog entry is an approved SELECT', () => {
  assert.ok(LAB_QUERIES.length > 30);
  assert.equal(new Set(LAB_QUERIES.map(q => q.id)).size, LAB_QUERIES.length);
  for (const q of LAB_QUERIES) assert.doesNotThrow(() => assertExplainable(q.sql), q.id);
});

const REFUSED = {
  insert: 'INSERT INTO skill (name) VALUES (1)', update: 'UPDATE skill SET name = name', delete: 'DELETE FROM skill', drop: 'DROP TABLE skill', index: 'CREATE INDEX x ON skill (name)',
  'data-modifying CTE': 'WITH x AS (DELETE FROM skill RETURNING *) SELECT * FROM x', 'second statement': 'SELECT 1; SELECT 2', copy: 'COPY skill TO STDOUT', transaction: 'COMMIT',
  'nested explain': 'EXPLAIN SELECT 1', 'select into': 'SELECT name INTO t FROM skill', 'row lock': 'SELECT name FROM skill FOR UPDATE',
  'system catalog': 'SELECT * FROM pg_authid', 'qualified catalog': 'SELECT * FROM pg_catalog.pg_roles', 'schema prefix': 'SELECT * FROM public.skill', 'catalog behind a CTE': 'WITH pg_authid AS (SELECT 1) SELECT * FROM pg_authid',
  'table that is not approved': 'SELECT * FROM message', 'audit log': 'SELECT * FROM audit_log', sleep: 'SELECT pg_sleep(1)', 'file access': `SELECT pg_read_file('x')`, setting: `SELECT set_config('a', 'b', true)`, nonsense: 'SELEC',
};
for (const [name, sql] of Object.entries(REFUSED)) test(`refused: ${name}`, () => assert.throws(() => assertExplainable(sql)));

test('requests are ids and small numbers only', async () => {
  for (const body of [{}, { id: 'SELECT 1' }, { id: 'view-job-funnel', limit: '5' }, { id: 'view-job-funnel', limit: 0 }, { id: 'view-job-funnel', limit: 1e6 }, { id: 'view-job-funnel', runs: 99 }])
    await assert.rejects(explain(body), e => e.status === 404 || e.status === 400);
});

test('plan reading: own time, multiplied rows, repeated and small scans', () => {
  const scan = (rel, extra) => ({ 'Node Type': 'Seq Scan', 'Relation Name': rel, 'Plan Rows': 10, 'Actual Rows': 10, 'Actual Loops': 1, 'Actual Total Time': 1, ...extra });
  const plan = join => readPlan({ 'Planning Time': 1, 'Execution Time': 9, Plan: { 'Node Type': 'Aggregate', 'Plan Rows': 1, 'Actual Rows': 1, 'Actual Loops': 1, 'Actual Total Time': 9, Plans: [join] } }, { tiny: { blocks: 1 }, big: { blocks: 500 } });
  const p = plan({ 'Node Type': 'Hash Join', 'Join Type': 'Left', 'Plan Rows': 100, 'Actual Rows': 5000, 'Actual Loops': 1, 'Actual Total Time': 6, Plans: [scan('tiny'), scan('big', { 'Actual Loops': 20, 'Actual Total Time': .1 })] });
  assert.deepEqual(p.nodes.map(n => [n.depth, n.selfMs]), [[0, 3], [1, 3], [2, 1], [2, 2]]);
  assert.equal(p.largestStepRows, 5000);
  const notes = p.notes.map(n => `${n.level}: ${n.text}`).join('\n');
  assert.match(notes, /warn: The largest step handled 5,000 rows/);
  assert.match(notes, /warn: big was read from start to end 20 times/);
  assert.match(notes, /warn: Hash Join returned 5,000 rows, 50 times/);
  assert.match(notes, /info: .*small tables.*tiny \(1 page\)/);
  assert.deepEqual(plan(scan('tiny')).notes.map(n => n.level), ['info']);
});

test('against PostgreSQL', { skip: NEEDS_DB }, async t => {
  const db = await testDatabase(t);
  const { call, admin, user } = await startServer(t, { DATABASE_URL: db.url });

  await t.test('all approved queries return a measured plan', async () => {
    for (const q of LAB_QUERIES) {
      const r = await call(admin, 'POST', '/api/performance/explain', { id: q.id, runs: 1 });
      assert.equal(r.status, 200, `${q.id}: ${r.text}`);
      assert.ok(r.json.medianMs > 0 && r.json.plan.nodes.length > 0);
    }
    const { json } = await call(admin, 'GET', '/api/performance/queries');
    assert.equal(json.history.length, LAB_QUERIES.length);
  });
  await t.test('users are refused', async () => assert.equal((await call(user, 'POST', '/api/performance/explain', { id: 'view-job-funnel' })).status, 403));
  await t.test('index report finds the uncovered foreign key and creates nothing', async () => {
    const count = async () => (await db.query(`SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public'`)).rows[0].count, before = await count();
    const { json } = await call(admin, 'GET', '/api/performance/indexes');
    assert.ok(json.unindexed.some(u => u.table === 'job_view' && u.column === 'job_id'));
    assert.ok(json.redundant.some(r => r.index === 'idx_user_email'));
    assert.equal(await count(), before);
  });

  await t.test('transactions are read-only, time-limited, and always give the connection back', async t => {
    process.env.DATABASE_URL = db.url;
    const { readOnly } = await import('../server/db.js?with-database');
    await assert.rejects(readOnly(q => q(`INSERT INTO skill (name) VALUES ('x')`)), { code: '25006' });
    for (let i = 0; i < 12; i++) await assert.rejects(readOnly(q => q('SELECT pg_sleep(5)'), { timeoutMs: 30 }), { code: '57014' });   // more than the pool holds
    assert.equal((await readOnly(q => q('SELECT 1 AS ok'))).rows[0].ok, 1);
  });
});
