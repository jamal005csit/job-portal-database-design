// Who may open which page and call which endpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.js';
import { PAGE_ACCESS, pagesFor, HOME } from '../server/auth.js';
import { QUERIES, catalog, byId } from '../server/queries.js';

const ADMIN_PAGES = ['dashboard', 'entities', 'playground', 'ask', 'reports', 'performance', 'quality', 'security', 'powerbi', 'about'];
const USER_PAGES = ['insights', 'playground', 'ask', 'reports', 'about'];
const ADMIN_API = [['GET', '/api/entities'], ['GET', '/api/tables/User/sample'], ['GET', '/api/analytics/admin'], ['GET', '/api/performance/queries'], ['POST', '/api/performance/explain'],
  ['GET', '/api/performance/indexes'], ['GET', '/api/security/overview'], ['GET', '/api/security/audit'], ['GET', '/api/security/logins'], ['GET', '/api/quality/summary'], ['POST', '/api/quality/run']];
const SHARED_API = [['GET', '/api/config'], ['GET', '/api/queries'], ['GET', '/api/filters'], ['GET', '/api/analytics/public'], ['GET', '/api/reports/catalog'], ['POST', '/api/reports/run'], ['POST', '/api/reports/export']];

test('page matrix is exactly the agreed one', () => {
  assert.deepEqual(pagesFor('admin').sort(), [...ADMIN_PAGES].sort());
  assert.deepEqual(pagesFor('user').sort(), [...USER_PAGES].sort());
  for (const role of ['admin', 'user']) assert.ok(PAGE_ACCESS[HOME[role]].includes(role));
  assert.deepEqual(pagesFor('recruiter'), []);
});

test('users get only approved playground queries, and a new query is admin-only by default', () => {
  assert.deepEqual(catalog('user').map(q => q.id), ['skill-demand', 'company-engagement', 'jobs-by-industry', 'posting-trend', 'salary-by-currency']);
  assert.equal(catalog('admin').length, QUERIES.length);
  assert.equal(byId('hiring-funnel', 'user'), undefined);
  for (const q of catalog('user')) assert.doesNotMatch(q.sql, /\b(Application|Candidate|Interview|Offer|Recruiter|"User")\b/i, q.id);
  QUERIES.push({ id: 'brand-new', title: '', description: '', sql: '' });
  assert.equal(byId('brand-new', 'user'), undefined);
  QUERIES.pop();
});

test('server without a database', async t => {
  const { call, admin, user } = await startServer(t);

  await t.test('pages: 200, 403 or redirect to sign-in', async () => {
    for (const page of Object.keys(PAGE_ACCESS)) {
      assert.equal((await call(admin, 'GET', `/${page}`)).status, ADMIN_PAGES.includes(page) ? 200 : 403, `admin ${page}`);
      assert.equal((await call(user, 'GET', `/${page}`)).status, USER_PAGES.includes(page) ? 200 : 403, `user ${page}`);
      assert.equal((await call('', 'GET', `/${page}`)).headers.get('location'), '/login');
    }
  });

  await t.test('API: 401 without a session, 403 for users on admin endpoints', async () => {
    for (const [m, url] of [...ADMIN_API, ...SHARED_API]) assert.equal((await call('', m, url, m === 'POST' ? {} : undefined)).status, 401, url);
    for (const [m, url] of ADMIN_API) {
      assert.equal((await call(user, m, url, m === 'POST' ? {} : undefined)).status, 403, `user ${url}`);
      assert.notEqual((await call(admin, m, url, m === 'POST' ? {} : undefined)).status, 403, `admin ${url}`);
    }
    for (const [m, url] of SHARED_API) assert.notEqual((await call(user, m, url, m === 'POST' ? {} : undefined)).status, 403, url);
  });

  await t.test('every API route is in one of the lists above, so none is forgotten', async () => {
    const { json } = await call(admin, 'GET', '/api/security/overview');
    const known = new Map([...ADMIN_API.map(([m, u]) => [`${m} ${u}`, 'admin']), ...SHARED_API.map(([m, u]) => [`${m} ${u}`, 'admin,user']),
      ['POST /api/ask', 'admin,user'], ['GET /api/queries/:id/run', 'admin,user'], ['GET /api/tables/:name/sample', 'admin']]);
    for (const r of json.api.filter(r => !r.path.startsWith('/api/auth/')))
      assert.equal(String(r.access), known.get(`${r.method} ${r.path}`), `${r.method} ${r.path}`);
    assert.ok(json.api.filter(r => r.path.startsWith('/api/auth/')).every(r => r.access === 'public'));
  });

  await t.test('a role in the request body or an admin query id changes nothing', async () => {
    assert.equal((await call(user, 'POST', '/api/quality/run', { role: 'admin' })).status, 403);
    assert.equal((await call(user, 'GET', '/api/queries/time-in-pipeline/run')).status, 404);
  });

  await t.test('no figures are invented while the database is missing', async () => {
    for (const [m, url, body] of [['GET', '/api/analytics/admin'], ['GET', '/api/analytics/public'], ['GET', '/api/performance/indexes'], ['GET', '/api/security/audit'], ['POST', '/api/quality/run', {}],
      ['POST', '/api/performance/explain', { id: 'view-job-funnel' }], ['POST', '/api/reports/run', { report: 'jobs', metrics: ['jobs'], dimension: 'city' }]]) {
      const r = await call(admin, m, url, body);
      assert.equal(r.status, 503, url);
      assert.deepEqual(Object.keys(r.json), ['error']);
    }
    assert.equal((await call(admin, 'GET', '/api/quality/summary')).json.summary.passed, 0);
    assert.equal((await call(admin, 'GET', '/api/security/overview')).json.databaseRoles.available, false);
  });

  await t.test('refused requests show up in the Security Center, without the visitor name', async () => {
    const { json, text } = await call(admin, 'GET', '/api/security/overview');
    assert.ok(json.activity.counts.find(c => /access refused/.test(c.label)).count > 0);
    assert.ok(!text.includes('Visitor') && !text.includes('synthetic-password'));
  });
});
