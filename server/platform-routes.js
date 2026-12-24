// Routes for the dashboard, Market Insights, reports, Performance Lab, Security Center and Data
// Quality. Each line states who may call it; the work happens in the service modules.
import { ROLES, allow, getSession, limiter } from './auth.js';
import { NoDatabaseError } from './db.js';
import { RequestError } from './filters.js';
import { adminAnalytics, publicInsights, filterOptions } from './analytics.js';
import { reportCatalog, runReport, toCsv } from './report-builder.js';
import { labCatalog, labHistory, explain, indexReport } from './performance-lab.js';
import { qualitySummary, runChecks } from './data-quality.js';
import { securityOverview, auditTimeline, loginHistory } from './security-center.js';
import { recordEvent } from './audit-store.js';

const ADMIN = ROLES.ADMIN, USER = ROLES.USER;
const heavy = limiter('platform:', 240, 5 * 60_000);   // database work per client IP, per 5 minutes

const CONNECTION = /^(08|28|3D|57P|ECONN|ENOTFOUND|ETIMEDOUT)/;

/** Error → [status, message]. PostgreSQL's own text stays in the server log. */
function publicError(e, role) {
  if (e instanceof RequestError) return [e.status, e.message];
  if (e instanceof NoDatabaseError || CONNECTION.test(e.code || '') || /timeout exceeded when trying to connect|Connection terminated/.test(e.message))
    return [503, 'PostgreSQL is not available. Nothing is shown rather than sample numbers.'];
  if (e.code === '42P01') return [503, role === ADMIN
    ? 'The reporting views are not installed yet. Run db/duckdb/intelligence_views.sql on the database (see README), then reload.'
    : 'This page is not set up yet. Please ask the administrator.'];
  if (e.code === '42501') return [503, 'The database login of this site may not read this data.'];
  if (e.code === '57014') return [504, 'The query took too long and was stopped.'];
  return [500, 'The request could not be completed.'];
}

const handler = fn => async (req, res) => {
  const { role } = getSession(req);
  try {
    const wait = heavy.blocked(req);
    if (wait) { res.set('Retry-After', String(wait)); throw new RequestError('Too many requests. Please wait a moment.', 429); }
    heavy.hit(req);
    await fn(req, res, role);
  } catch (e) {
    const [status, error] = publicError(e, role);
    if (status >= 500) console.error(`[${req.route.path}]`, e.code || '', e.message);
    res.status(status).json({ error });
  }
};
const logged = (role, action, resource) => recordEvent({ role, action, resource, persist: true });

export function mountPlatformRoutes(app) {
  // Dashboard and Market Insights
  app.get('/api/filters', allow(ADMIN, USER), handler(async (_req, res, role) => res.json(await filterOptions(role === ADMIN))));
  app.get('/api/analytics/admin', allow(ADMIN), handler(async (req, res) => res.json(await adminAnalytics(req.query))));
  app.get('/api/analytics/public', allow(ADMIN, USER), handler(async (req, res) => res.json(await publicInsights(req.query))));

  // Smart SQL Reports: the catalog and every request are checked against the caller's role
  app.get('/api/reports/catalog', allow(ADMIN, USER), handler((_req, res, role) => res.json(reportCatalog(role))));
  app.post('/api/reports/run', allow(ADMIN, USER), handler(async (req, res, role) => {
    const report = await runReport(role, req.body);
    logged(role, 'run_report', `report:${report.id}`);
    res.json(report);
  }));
  app.post('/api/reports/export', allow(ADMIN, USER), handler(async (req, res, role) => {
    const report = await runReport(role, req.body);
    logged(role, 'export_report', `report:${report.id}`);
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${report.id}.csv"` });
    res.send('\uFEFF' + toCsv(report.columns, report.rows));   // BOM: Excel then reads it as UTF-8
  }));

  // Performance Lab
  app.get('/api/performance/queries', allow(ADMIN), handler((_req, res) => res.json({ queries: labCatalog(), history: labHistory() })));
  app.post('/api/performance/explain', allow(ADMIN), handler(async (req, res, role) => {
    const result = await explain({ id: req.body?.id, limit: req.body?.limit, runs: req.body?.runs });
    logged(role, 'explain_query', `query:${result.id}`);
    res.json({ ...result, history: labHistory() });
  }));
  app.get('/api/performance/indexes', allow(ADMIN), handler(async (_req, res) => res.json(await indexReport())));

  // Security & Audit
  app.get('/api/security/overview', allow(ADMIN), handler(async (_req, res) => res.json(await securityOverview(app))));
  app.get('/api/security/audit', allow(ADMIN), handler(async (req, res) => res.json(await auditTimeline(req.query))));
  app.get('/api/security/logins', allow(ADMIN), handler(async (req, res) => res.json(await loginHistory(req.query))));

  // Data Quality
  app.get('/api/quality/summary', allow(ADMIN), handler((_req, res) => res.json(qualitySummary())));
  app.post('/api/quality/run', allow(ADMIN), handler(async (req, res, role) => {
    const result = await runChecks(req.body?.id);
    logged(role, 'run_quality_check', `quality:${req.body?.id ?? 'all'}`);
    res.json(result);
  }));
}
