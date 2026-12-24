// Dashboard (admin) and Market Insights (users): every number comes from one of these statements.
//
// They read the pre-aggregated views in db/duckdb/intelligence_views.sql, where each job and each
// application is exactly one row, so counts cannot be inflated by joins. Filters are always the
// same bound parameters; a NULL parameter means "no filter".
import { readOnly } from './db.js';
import { parseFilters, minGroupSize, FILTER_COLUMNS } from './filters.js';

export const ADMIN_FILTERS = ['from', 'to', ...Object.keys(FILTER_COLUMNS)];
export const PUBLIC_FILTERS = ['industry', 'city', 'type', 'level', 'category'];

// ── Admin ──────────────────────────────────────────────────────────────────
// jobs   – postings that match the job filters, whatever their date
// apps   – applications to those jobs, received in the selected period
const ADMIN_PARAMS = ['from', 'to', 'company', 'industry', 'city', 'type', 'level', 'category'];
const SCOPE = `WITH jobs AS (
  SELECT * FROM v_job_facts
  WHERE ($3::int IS NULL OR company_id = $3) AND ($4::int IS NULL OR industry_id = $4)
    AND ($5::int IS NULL OR city_id = $5)    AND ($6::int IS NULL OR type_id = $6)
    AND ($7::int IS NULL OR level_id = $7)   AND ($8::int IS NULL OR category_id = $8)
), apps AS (
  SELECT a.*, j.company_id, j.company, j.recruiter_id
  FROM v_application_facts a JOIN jobs j ON j.job_id = a.job_id
  WHERE ($1::date IS NULL OR a.applied_at >= $1::date)
    AND ($2::date IS NULL OR a.applied_at < $2::date + 1)
)`;

export const ADMIN_PANELS = {
  kpis: `${SCOPE}
SELECT (SELECT COUNT(*) FROM "User") AS registered_users,
  (SELECT COUNT(*) FROM Company) AS companies,
  (SELECT COUNT(*) FROM jobs WHERE is_published) AS published_jobs,
  (SELECT COUNT(*) FROM jobs WHERE is_open) AS open_jobs,
  (SELECT COUNT(*) FROM apps) AS applications,
  (SELECT COUNT(*) FROM Interview i JOIN apps a ON a.application_id = i.application_id WHERE i.status = 'scheduled') AS interviews_scheduled,
  (SELECT COUNT(*) FROM Interview i JOIN apps a ON a.application_id = i.application_id
   WHERE i.status = 'scheduled' AND i.scheduled_at >= CURRENT_TIMESTAMP) AS interviews_upcoming,
  (SELECT COALESCE(SUM(offers), 0) FROM apps) AS offers_issued,
  (SELECT COUNT(*) FROM Offer o JOIN apps a ON a.application_id = o.application_id WHERE o.status = 'pending') AS offers_pending,
  (SELECT COUNT(*) FROM apps WHERE signed_at IS NOT NULL) AS hires,
  (SELECT ROUND(AVG(days_to_hire), 1) FROM apps) AS avg_days_to_hire,
  (SELECT ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY days_to_hire)::numeric, 1) FROM apps) AS median_days_to_hire`,

  funnel: `${SCOPE}
SELECT (SELECT COUNT(*) FROM Job_View v JOIN jobs j ON j.job_id = v.job_id
        WHERE ($1::date IS NULL OR v.viewed_at >= $1::date) AND ($2::date IS NULL OR v.viewed_at < $2::date + 1)) AS views,
  COUNT(*) AS applications,
  COUNT(*) FILTER (WHERE interviews > 0) AS interviewed,
  COUNT(*) FILTER (WHERE offers > 0) AS offered,
  COUNT(*) FILTER (WHERE signed_at IS NOT NULL) AS hired
FROM apps`,

  monthly: `${SCOPE}, events AS (
  SELECT date_trunc('month', posted_date)::date AS month, 1 AS job, 0 AS application, 0 AS hire FROM jobs
  WHERE status <> 'draft' AND ($1::date IS NULL OR posted_date >= $1::date) AND ($2::date IS NULL OR posted_date <= $2::date)
  UNION ALL SELECT date_trunc('month', applied_at)::date, 0, 1, 0 FROM apps
  UNION ALL SELECT date_trunc('month', signed_at)::date, 0, 0, 1 FROM apps WHERE signed_at IS NOT NULL
), months AS (
  SELECT generate_series(GREATEST(MIN(month), MAX(month) - INTERVAL '23 months'), MAX(month), INTERVAL '1 month')::date AS month FROM events
)
SELECT to_char(m.month, 'Mon YYYY') AS month, COALESCE(SUM(e.job), 0) AS job_postings,
  COALESCE(SUM(e.application), 0) AS applications, COALESCE(SUM(e.hire), 0) AS hires
FROM months m LEFT JOIN events e ON e.month = m.month
GROUP BY m.month ORDER BY m.month`,

  pipeline: `${SCOPE}
SELECT status, COUNT(*) AS applications, ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS percent
FROM apps GROUP BY status, status_order ORDER BY status_order`,

  aging: `${SCOPE}
SELECT status,
  COUNT(*) FILTER (WHERE age_days <= 14) AS "0-14 days",
  COUNT(*) FILTER (WHERE age_days BETWEEN 15 AND 30) AS "15-30 days",
  COUNT(*) FILTER (WHERE age_days BETWEEN 31 AND 60) AS "31-60 days",
  COUNT(*) FILTER (WHERE age_days > 60) AS "61+ days",
  COUNT(*) AS waiting
FROM apps WHERE is_pending GROUP BY status, status_order ORDER BY status_order`,

  timeToHire: `${SCOPE}
SELECT to_char(date_trunc('month', signed_at), 'Mon YYYY') AS month_signed, COUNT(*) AS hires,
  ROUND(AVG(days_to_hire), 1) AS avg_days,
  ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY days_to_hire)::numeric, 1) AS median_days
FROM apps WHERE signed_at IS NOT NULL
GROUP BY date_trunc('month', signed_at) ORDER BY date_trunc('month', signed_at) DESC LIMIT 24`,

  sources: `${SCOPE}
SELECT source, COUNT(*) AS applications,
  COUNT(*) FILTER (WHERE interviews > 0) AS interviewed,
  COUNT(*) FILTER (WHERE offers > 0) AS offered,
  COUNT(*) FILTER (WHERE signed_at IS NOT NULL) AS hired,
  ROUND(100.0 * COUNT(*) FILTER (WHERE interviews > 0) / NULLIF(COUNT(*), 0), 1) AS interview_rate_pct,
  ROUND(100.0 * COUNT(*) FILTER (WHERE signed_at IS NOT NULL) / NULLIF(COUNT(*), 0), 1) AS hire_rate_pct
FROM apps GROUP BY source ORDER BY applications DESC, source`,

  skills: `${SCOPE}, demand AS (
  SELECT s.skill_id, s.skill, COUNT(*) AS jobs
  FROM v_job_skill_facts s JOIN jobs j ON j.job_id = s.job_id AND j.is_published
  GROUP BY s.skill_id, s.skill
)
SELECT d.skill, d.jobs AS jobs_asking, s.candidates AS candidates_listing,
  ROUND(1.0 * s.candidates / NULLIF(d.jobs, 0), 1) AS candidates_per_job
FROM demand d JOIN v_skill_demand_supply s ON s.skill_id = d.skill_id
ORDER BY d.jobs DESC, d.skill LIMIT 12`,

  companies: `${SCOPE}, posted AS (
  SELECT company_id, company, COUNT(*) FILTER (WHERE is_published) AS published_jobs FROM jobs GROUP BY company_id, company
), received AS (
  SELECT company_id, COUNT(*) AS applications, COUNT(*) FILTER (WHERE interviews > 0) AS interviewed,
    COUNT(*) FILTER (WHERE signed_at IS NOT NULL) AS hired, ROUND(AVG(days_to_hire), 1) AS avg_days_to_hire
  FROM apps GROUP BY company_id
)
SELECT p.company, p.published_jobs, COALESCE(r.applications, 0) AS applications,
  COALESCE(r.interviewed, 0) AS interviewed, COALESCE(r.hired, 0) AS hired,
  ROUND(100.0 * r.hired / NULLIF(r.applications, 0), 1) AS hire_rate_pct, r.avg_days_to_hire
FROM posted p LEFT JOIN received r ON r.company_id = p.company_id
ORDER BY applications DESC, p.company LIMIT 15`,

  recruiters: `${SCOPE}, posted AS (
  SELECT recruiter_id, company, COUNT(*) FILTER (WHERE is_published) AS published_jobs
  FROM jobs WHERE recruiter_id IS NOT NULL GROUP BY recruiter_id, company
), received AS (
  SELECT recruiter_id, COUNT(*) AS applicants, COUNT(*) FILTER (WHERE is_pending) AS waiting, SUM(interviews) AS interviews
  FROM apps GROUP BY recruiter_id
)
SELECT 'Recruiter #' || p.recruiter_id AS recruiter, p.company, p.published_jobs,
  COALESCE(r.applicants, 0) AS applicants, COALESCE(r.waiting, 0) AS waiting_for_decision, COALESCE(r.interviews, 0) AS interviews
FROM posted p LEFT JOIN received r ON r.recruiter_id = p.recruiter_id
ORDER BY waiting_for_decision DESC, applicants DESC, p.recruiter_id LIMIT 15`,
};

export const adminParams = filters => ADMIN_PARAMS.map(k => filters[k] ?? null);

// ── Users ──────────────────────────────────────────────────────────────────
// Published job postings only. Nothing here reads applications, candidates or recruiters.
// $6 is the minimum group size: smaller groups are added together, or left out for salaries.
const MARKET = `WITH market AS (
  SELECT * FROM v_job_facts
  WHERE is_published
    AND ($1::int IS NULL OR industry_id = $1) AND ($2::int IS NULL OR city_id = $2)
    AND ($3::int IS NULL OR type_id = $3)     AND ($4::int IS NULL OR level_id = $4)
    AND ($5::int IS NULL OR category_id = $5) AND $6::int > 0
)`;
const byGroup = column => `${MARKET}, sized AS (
  SELECT COALESCE(${column}, 'Not specified') AS name, COUNT(*) AS jobs FROM market GROUP BY 1
), labelled AS (
  SELECT CASE WHEN jobs >= $6 THEN name ELSE 'Other (small groups)' END AS name, jobs, jobs < $6 AS small FROM sized
)
SELECT name, SUM(jobs) AS jobs FROM labelled GROUP BY name, small ORDER BY small, jobs DESC, name LIMIT 20`;

export const PUBLIC_PANELS = {
  totals: `${MARKET}
SELECT COUNT(*) AS published_jobs, COUNT(*) FILTER (WHERE is_open) AS open_jobs, COALESCE(SUM(vacancies), 0) AS vacancies,
  COUNT(DISTINCT company_id) AS hiring_companies, COUNT(DISTINCT city_id) AS cities FROM market`,
  trend: `${MARKET}
SELECT to_char(date_trunc('month', posted_date), 'Mon YYYY') AS month, COUNT(*) AS job_postings
FROM market GROUP BY date_trunc('month', posted_date) ORDER BY date_trunc('month', posted_date) DESC LIMIT 24`,
  industries: byGroup('industry'),
  categories: byGroup('category'),
  cities: byGroup('city'),
  types: byGroup('employment_type'),
  skills: `${MARKET}
SELECT s.skill, COUNT(*) AS jobs FROM v_job_skill_facts s JOIN market m ON m.job_id = s.job_id
GROUP BY s.skill HAVING COUNT(*) >= $6 ORDER BY jobs DESC, s.skill LIMIT 12`,
  salaries: `${MARKET}
SELECT currency, experience_level, COUNT(*) AS jobs, ROUND(AVG(salary_min)) AS avg_min, ROUND(AVG(salary_max)) AS avg_max
FROM market WHERE salary_min IS NOT NULL AND salary_max IS NOT NULL AND currency IS NOT NULL
GROUP BY currency, experience_level HAVING COUNT(*) >= $6 ORDER BY currency, avg_min`,
};

const publicParams = filters => [...PUBLIC_FILTERS.map(k => filters[k] ?? null), minGroupSize()];

// ── Running them ───────────────────────────────────────────────────────────
async function runPanels(panels, params, options) {
  const t0 = performance.now();
  const data = await readOnly(async query => {
    const out = {};
    for (const [name, sql] of Object.entries(panels)) out[name] = (await query(sql, params)).rows;
    return out;
  }, options);
  return { source: 'postgres', generatedAt: new Date().toISOString(), ms: Math.round(performance.now() - t0), data };
}

export async function adminAnalytics(input) {
  const filters = parseFilters(input, ADMIN_FILTERS);
  const result = await runPanels(ADMIN_PANELS, adminParams(filters));
  return { ...result, filters };
}

export async function publicInsights(input) {
  const filters = parseFilters(input, PUBLIC_FILTERS);
  const result = await runPanels(PUBLIC_PANELS, publicParams(filters), { reporting: true });
  return { ...result, filters, minGroupSize: minGroupSize() };
}

/** Choices for the filter bar. Users only see values that occur on published jobs, and no company list. */
export async function filterOptions(isAdmin) {
  const pairs = [['industry', 'industry_id', 'industry'], ['city', 'city_id', 'city'], ['type', 'type_id', 'employment_type'],
    ['level', 'level_id', 'experience_level'], ['category', 'category_id', 'category']];
  if (isAdmin) pairs.unshift(['company', 'company_id', 'company']);
  const sql = pairs.map(([key, id, name]) =>
    `SELECT DISTINCT '${key}' AS filter, ${id} AS id, ${name}::text AS name FROM v_job_facts WHERE ${id} IS NOT NULL${isAdmin ? '' : ' AND is_published'}`).join('\nUNION ALL ');
  const { rows } = await readOnly(query => query(`SELECT * FROM (${sql}) o ORDER BY filter, name`), { reporting: true });
  const out = Object.fromEntries(pairs.map(([key]) => [key, []]));
  for (const r of rows) out[r.filter].push({ id: r.id, name: r.name });
  return out;
}
