import test from 'node:test';
import assert from 'node:assert/strict';
import { recordEvent, recentEvents, auditMapping, auditHealth, deviceName, setStoreForTests } from '../server/audit-store.js';
import { audit } from '../server/chatbot-security.js';
import { maskIp } from '../server/security-center.js';
import { NEEDS_DB, testDatabase, startServer } from './helpers.js';

const fake = (over = {}) => {
  const written = [];
  setStoreForTests({ hasDb: () => true, isAdminUser: async id => id === 5, insertAuditLog: async row => { written.push(row); }, insertLogin: async row => { written.push(row); }, ...over });
  return written;
};

test('mapping: active only for a real administrator, never guessed', async () => {
  const state = async (id, over) => { fake(over); if (id === undefined) delete process.env.ADMIN_AUDIT_USER_ID; else process.env.ADMIN_AUDIT_USER_ID = id; return auditMapping(); };
  assert.deepEqual(await state(undefined), { state: 'not_configured' });
  for (const bad of ['0', '-1', 'admin', '5 OR 1=1', '6']) assert.deepEqual(await state(bad), { state: 'invalid' }, bad);
  assert.deepEqual(await state('5', { hasDb: () => false }), { state: 'unavailable' });
  assert.deepEqual(await state('5', { isAdminUser: async () => { throw new Error('down'); } }), { state: 'unavailable' });
  assert.deepEqual(await state('5'), { state: 'active', userId: 5 });
});

test('only admin events are stored; without a mapping nothing is', async () => {
  process.env.ADMIN_AUDIT_USER_ID = '5';
  const written = fake();
  assert.equal(await recordEvent({ role: 'user', action: 'run_report', resource: 'report:jobs', persist: true }), false);
  assert.equal(await recordEvent({ role: 'admin', action: 'run_report', resource: 'report:jobs', persist: true }), true);
  delete process.env.ADMIN_AUDIT_USER_ID;
  assert.equal(await recordEvent({ role: 'admin', action: 'run_report', resource: 'report:jobs', persist: true }), false);
  assert.deepEqual(written, [{ userId: 5, action: 'run_report', resource: 'report:jobs' }]);
});

test('a failed write is counted, and does not throw', async () => {
  process.env.ADMIN_AUDIT_USER_ID = '5';
  fake({ insertAuditLog: async () => { throw Object.assign(new Error('secret detail'), { code: '42501' }); } });
  const before = auditHealth().failed;
  assert.equal(await recordEvent({ role: 'admin', action: 'x', resource: 'y', persist: true }), false);
  assert.equal(auditHealth().failed, before + 1);
  assert.ok(!JSON.stringify(auditHealth()).includes('secret detail'));
  delete process.env.ADMIN_AUDIT_USER_ID;
});

test('assistant events keep the decision, not the visitor', () => {
  audit({ ip: '203.0.113.9' }, { id: 'abc', role: 'user', name: 'Visitor Name' }, 'denied', { reason: 'column phone' });
  const { at, ...event } = recentEvents()[0];
  assert.deepEqual(event, { role: 'user', action: 'chatbot_denied', resource: 'nl2sql', reason: 'column phone' });
});

test('addresses and devices are shortened', () => {
  assert.deepEqual(['203.0.113.51', '::ffff:10.1.2.3', '2001:db8::1', '', 'junk'].map(maskIp), ['203.0.113.x', '10.1.2.x', '2001:db8:…', null, 'hidden']);
  assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'), 'Chrome on Windows');
  assert.equal(deviceName('<script>'), 'Unknown device');
});

test('against PostgreSQL', { skip: NEEDS_DB }, async t => {
  const db = await testDatabase(t);
  const rows = async sql => (await db.query(sql)).rows;

  await t.test('without a mapping the database stays untouched and the page says so', async t => {
    const { call, admin } = await startServer(t, { DATABASE_URL: db.url });
    await call(admin, 'POST', '/api/reports/run', { report: 'jobs', metrics: ['jobs'], dimension: 'city' });
    const { json } = await call(admin, 'GET', '/api/security/overview');
    assert.equal(json.audit.state, 'not_configured');
    assert.match(json.audit.message, /Persistent DB audit mapping not configured/);
    assert.equal((await rows('SELECT COUNT(*)::int AS n FROM audit_log'))[0].n, 1);
  });

  await t.test('with a mapping, admin actions are stored as codes only', async t => {
    const { call, admin, user } = await startServer(t, { DATABASE_URL: db.url, ADMIN_AUDIT_USER_ID: '5' });
    for (const who of [admin, user]) await call(who, 'POST', '/api/reports/run', { report: 'jobs', metrics: ['jobs'], dimension: 'city', filters: { from: '2026-01-02' } });
    await call(admin, 'POST', '/api/quality/run', { id: 'salary-range' });
    let stored;
    for (let i = 0; i < 40; i++) { stored = await rows('SELECT user_id, action, table_name, record_id FROM audit_log ORDER BY audit_id OFFSET 1'); if (stored.length >= 2) break; await new Promise(r => setTimeout(r, 50)); }
    assert.deepEqual(stored, [{ user_id: 5, action: 'run_report', table_name: 'report:jobs', record_id: null }, { user_id: 5, action: 'run_quality_check', table_name: 'quality:salary-range', record_id: null }]);
    assert.equal((await rows('SELECT COUNT(*)::int AS n FROM login_history WHERE user_id = 5'))[0].n, 2);   // fixture + this sign-in
  });

  await t.test('timeline and sign-ins show roles and shortened addresses, no identities', async t => {
    const { call, admin } = await startServer(t, { DATABASE_URL: db.url });
    const a = await call(admin, 'GET', '/api/security/audit'), l = await call(admin, 'GET', '/api/security/logins');
    assert.ok(a.json.rows.every(r => r.actor === 'Admin #5'));
    assert.ok(l.json.rows.some(r => r.ip === '203.0.113.x'));
    assert.ok(l.json.rows.every(r => r.account === 'Admin #5'));                                            // user 1 is only in the totals
    assert.equal(l.json.totals.accounts, 2);
    assert.doesNotMatch(a.text + l.text, /example\.test|203\.0\.113\.51|198\.51|synthetic-hash/);
    assert.equal((await call(admin, 'GET', '/api/security/audit?page=0')).status, 400);
    assert.equal((await call(admin, 'GET', '/api/security/audit?page=1;DROP')).status, 400);
  });

  await t.test('overview reports settings as yes/no and leaks no secret', async t => {
    const { call, admin } = await startServer(t, { DATABASE_URL: db.url, LLM_API_KEY: 'sk-very-secret', LLM_BASE_URL: 'http://127.0.0.1:1', LLM_MODEL: 'm' });
    const { text, json } = await call(admin, 'GET', '/api/security/overview');
    for (const s of ['synthetic-password', 'sk-very-secret', db.url, new URL(db.url).password].filter(Boolean)) assert.ok(!text.includes(s), s);
    assert.ok(json.settings.every(s => typeof s.on === 'boolean'));
    assert.ok(json.databaseRoles.rows.some(r => r.is_app_login));
  });
});
