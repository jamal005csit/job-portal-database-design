import test from 'node:test';
import assert from 'node:assert/strict';
import { REPORTS, reportCatalog, buildReport, toCsv } from '../server/report-builder.js';
import { RequestError } from '../server/filters.js';
import { assertExplainable } from '../server/performance-lab.js';
import { NEEDS_DB, testDatabase, startServer } from './helpers.js';

const jobs = extra => ({ report: 'jobs', metrics: ['jobs'], dimension: 'city', ...extra });
const refused = (role, request) => assert.throws(() => buildReport(role, request), RequestError, JSON.stringify(request));

test('users see public reports only, and cannot ask for the others', () => {
  assert.deepEqual(reportCatalog('user').map(r => r.id), ['jobs', 'skills', 'salaries']);
  assert.equal(reportCatalog('admin').length, Object.keys(REPORTS).length);
  const text = JSON.stringify(reportCatalog('user'));
  assert.doesNotMatch(text, /company"|recruiter|SELECT|v_job/i);
  for (const [id, r] of Object.entries(REPORTS)) if (r.admin) refused('user', { report: id, metrics: [Object.keys(r.metrics)[0]], dimension: Object.keys(r.dimensions)[0] });
  refused('user', jobs({ dimension: 'company' }));
  refused('user', jobs({ filters: { company: 1 } }));
  assert.ok(buildReport('admin', jobs({ dimension: 'company', filters: { company: 1 } })));
  refused(undefined, { report: 'funnel', metrics: ['applications'], dimension: 'company' });
});

test('only catalog keys are accepted', () => {
  for (const bad of ['f.city; DROP TABLE candidate', '1', '__proto__', 'constructor', 'toString', '', null, 5, ['city'], { sql: 'x' }]) {
    refused('admin', jobs({ dimension: bad })); refused('admin', jobs({ metrics: [bad] })); refused('admin', { ...jobs(), report: bad });
  }
  for (const metrics of [[], 'jobs', undefined, ['jobs', 'jobs'], ['jobs', 'open_jobs', 'vacancies', 'companies', 'jobs']]) refused('admin', jobs({ metrics }));
  refused('admin', undefined);
  refused('admin', jobs({ filters: { 'city_id = 1 OR 1': 1 } }));
});

test('filter values are validated and bound, never written into the SQL', () => {
  for (const filters of [{ city: '1 OR 1=1' }, { city: -1 }, { city: 1.5 }, { city: [1] , level: '1;' }, { from: "2026-01-01'--" }, { from: '2026-02-31' }, { from: '2026-03-01', to: '2026-01-01' }, [], 'x']) refused('admin', jobs({ filters }));
  const r = buildReport('user', jobs({ filters: { from: '2026-01-01', to: '2026-12-31', city: '987654', industry: '' } }));
  assert.deepEqual(r.params, ['2026-01-01', '2026-12-31', 987654, 5, 100]);
  assert.doesNotMatch(r.sql, /987654|2026/);
  for (let i = 1; i <= 5; i++) assert.ok(r.sql.includes(`$${i}`));
});

test('every possible report is one approved SELECT without private columns, with a threshold for users', () => {
  for (const role of ['admin', 'user']) for (const c of reportCatalog(role)) for (const d of c.dimensions) for (const m of c.metrics) {
    const { sql } = buildReport(role, { report: c.id, metrics: [m.id], dimension: d.id });
    assertExplainable(sql);
    assert.doesNotMatch(sql, /email|phone|password|first_name|last_name|cover_letter|expected_salary|offered_salary|note|SELECT \*/i);
    assert.equal(/HAVING .* >= \$1/.test(sql), role === 'user', `${role} ${c.id}`);
    assert.match(sql, /LIMIT \$\d$/);
  }
});

test('CSV: formulas are defused, separators quoted, numbers left alone', () => {
  const csv = toCsv(['a', 'b'], [{ a: '=1+1', b: '+cmd' }, { a: '-2+3', b: '@SUM' }, { a: '\tx', b: '\r=1' }, { a: 'a,"b"', b: -5 }, { a: '-5.5', b: null }]);
  assert.equal(csv, `a,b\r\n'=1+1,'+cmd\r\n'-2+3,'@SUM\r\n'\tx,"'\r=1"\r\n"a,""b""",-5\r\n-5.5,\r\n`);
});

test('against PostgreSQL', { skip: NEEDS_DB }, async t => {
  const db = await testDatabase(t), { call, admin, user } = await startServer(t, { DATABASE_URL: db.url });
  const run = (who, body) => call(who, 'POST', '/api/reports/run', body);

  await t.test('users never see the group with two jobs; admins do', async () => {
    assert.deepEqual((await run(user, jobs())).json.rows, [{ City: 'Bigtown', 'Published jobs': '6' }]);
    assert.deepEqual((await run(admin, jobs())).json.rows.map(r => r.City), ['Bigtown', 'Smallville']);
    const pay = await run(user, { report: 'salaries', metrics: ['avg_min', 'jobs'], dimension: 'currency' });
    assert.deepEqual(pay.json.rows, [{ Currency: 'AAA', 'Average minimum': '100', Jobs: '6' }]);
    assert.ok(!pay.text.includes('9000'));
  });

  await t.test('the SQL shown is the SQL that ran', async () => {
    const request = jobs({ filters: { from: '2026-01-01', city: 1 } }), { json } = await run(user, request);
    assert.equal(json.sql, buildReport('user', request).sql);
    assert.equal(json.source, 'postgres');
    assert.equal(json.rowCount, json.rows.length);
  });

  await t.test('every admin report runs', async () => {
    for (const c of reportCatalog('admin')) for (const d of c.dimensions) {
      const r = await run(admin, { report: c.id, metrics: c.metrics.slice(0, 4).map(m => m.id), dimension: d.id, filters: Object.fromEntries(c.filters.map(f => [f.id, ''])) });
      assert.equal(r.status, 200, `${c.id} by ${d.id}: ${r.text}`);
    }
  });

  await t.test('CSV export defuses a company name that is a formula, and obeys the role', async () => {
    const r = await call(admin, 'POST', '/api/reports/export', { report: 'companies', metrics: ['followers'], dimension: 'company' });
    assert.match(r.headers.get('content-type'), /text\/csv/);
    assert.ok(r.text.includes(`"'=HYPERLINK(""x"")",0`), r.text);
    assert.equal((await call(user, 'POST', '/api/reports/export', { report: 'companies', metrics: ['followers'], dimension: 'company' })).status, 400);
  });
});
