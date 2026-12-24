// Are the numbers right? The fixture in helpers.js is small enough to count by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_PANELS, PUBLIC_PANELS } from '../server/analytics.js';
import { parseFilters, minGroupSize } from '../server/filters.js';
import { assertExplainable } from '../server/performance-lab.js';
import { NEEDS_DB, read, testDatabase, startServer } from './helpers.js';

test('all panels are approved SELECTs; the public ones never touch people or applications', () => {
  for (const sql of Object.values(ADMIN_PANELS)) assertExplainable(sql);
  for (const [name, sql] of Object.entries(PUBLIC_PANELS))
    for (const table of assertExplainable(sql)) assert.ok(['v_job_facts', 'v_job_skill_facts'].includes(table), `${name} reads ${table}`);
  assert.doesNotMatch(Object.values(ADMIN_PANELS).join(), /status_id\s*(=|IN|NOT)/i);   // names, not numbers
});

test('the new views contain no personal data', () => {
  assert.doesNotMatch(read('db/duckdb/intelligence_views.sql').replace(/--.*$/gm, ''), /first_name|last_name|email|phone|password|cover_letter|expected_salary|offered_salary|CREATE TABLE|ALTER|INSERT|UPDATE|DELETE/i);
});

test('the minimum group size cannot be switched off', () => {
  const set = v => { process.env.PUBLIC_MIN_GROUP_SIZE = v; return minGroupSize(); };
  assert.deepEqual(['8', '0', '1', '-5', 'abc', '', '2.5'].map(set), [8, 5, 5, 5, 5, 5, 5]);
  delete process.env.PUBLIC_MIN_GROUP_SIZE;
});

test('filters outside the allowed list are refused', () => {
  assert.throws(() => parseFilters({ company: 1 }, ['city']), /not available/);
  assert.deepEqual(parseFilters({ city: '3', from: '' }, ['city', 'from']), { city: 3 });
});

test('against PostgreSQL', { skip: NEEDS_DB }, async t => {
  const db = await testDatabase(t), { call, admin, user } = await startServer(t, { DATABASE_URL: db.url });
  const dash = async (query = '') => { const r = await call(admin, 'GET', `/api/analytics/admin${query}`); assert.equal(r.status, 200, r.text); return r.json.data; };

  await t.test('funnel counts are not multiplied by joins', async () => {
    const d = await dash();
    assert.deepEqual(d.funnel, [{ views: '10', applications: '3', interviewed: '1', offered: '1', hired: '1' }]);
    const k = d.kpis[0];
    assert.deepEqual([k.registered_users, k.companies, k.published_jobs, k.open_jobs, k.offers_issued, k.hires], ['6', '2', '8', '7', '1', '1']);
    assert.deepEqual([k.avg_days_to_hire, k.median_days_to_hire], ['10.0', '10.0']);
    const { rows } = await db.query('SELECT views, applications, interviews, hires FROM v_job_funnel WHERE job_id = 1');
    assert.deepEqual(rows, [{ views: '10', applications: '3', interviews: '2', hires: '1' }]);   // the cancelled interview is not counted
  });

  await t.test('status names decide what is waiting, whatever the ids are', async () => {
    const d = await dash();
    assert.deepEqual(d.aging.map(r => [r.status, r.waiting]), [['Applied', '1']]);
    assert.deepEqual(d.pipeline.map(r => r.status), ['Applied', 'Hired', 'Rejected']);
  });

  await t.test('date filter includes the whole last day', async () => {
    assert.equal((await dash('?from=2026-01-12&to=2026-01-20')).funnel[0].applications, '2');   // 09:00 on the first day, 23:59 on the last
    assert.equal((await dash('?from=2026-01-13&to=2026-01-19')).funnel[0].applications, '0');
  });

  await t.test('nothing selected: zero counts, empty rates, no error', async () => {
    const d = await dash('?company=2');
    assert.deepEqual(d.funnel, [{ views: '0', applications: '0', interviewed: '0', offered: '0', hired: '0' }]);
    assert.equal(d.kpis[0].avg_days_to_hire, null);
    assert.equal(d.companies[0].hire_rate_pct, null);
    assert.deepEqual([d.monthly, d.sources, d.timeToHire], [[], [], []]);
    assert.deepEqual((await dash('?company=999')).companies, []);
  });

  await t.test('bad filters: 400, nothing about the database in the answer', async () => {
    for (const q of ['?city=1%20OR%201=1', '?from=yesterday', '?status=1', '?city[]=1', '?city=1&city=2']) {
      const r = await call(admin, 'GET', `/api/analytics/admin${q}`);
      assert.equal(r.status, 400, q);
      assert.doesNotMatch(r.text, /SELECT|v_job|syntax/i);
    }
  });

  await t.test('Market Insights: small groups are merged or left out, no company list', async () => {
    const r = await call(user, 'GET', '/api/analytics/public');
    assert.deepEqual(r.json.data.cities, [{ name: 'Bigtown', jobs: '6' }, { name: 'Other (small groups)', jobs: '2' }]);
    assert.deepEqual(r.json.data.salaries.map(s => s.currency), ['AAA']);
    assert.deepEqual(r.json.data.skills, [{ skill: 'SQL', jobs: '8' }]);
    assert.doesNotMatch(r.text, /Smallville|9000|Test Co|Synthia|Hidden draft/);
    assert.equal((await call(user, 'GET', '/api/analytics/public?company=1')).status, 400);
    assert.ok(!('company' in (await call(user, 'GET', '/api/filters')).json));
  });

  await t.test('without the views the page explains what to install', async t => {
    const bare = await testDatabase(t, { views: false }), s = await startServer(t, { DATABASE_URL: bare.url });
    const a = await s.call(s.admin, 'GET', '/api/analytics/admin'), u = await s.call(s.user, 'GET', '/api/analytics/public');
    assert.deepEqual([a.status, u.status], [503, 503]);
    assert.match(a.json.error, /intelligence_views\.sql/);
    assert.doesNotMatch(u.json.error, /sql|v_job/i);
  });
});
