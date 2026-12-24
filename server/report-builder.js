// Smart SQL Report Builder.
//
// A request only contains keys ("jobs", "industry", …) and filter values. Keys are looked up in the
// catalog below; SQL text comes from the catalog alone. Values become bound parameters. There is
// no code path from request text to SQL text.
//
// `byGroup: true` sorts by the group name and draws no chart, for amounts that must not be ranked
// against each other.
// `admin: true` on a report, metric, dimension or filter hides it from users: it is missing from
// their catalog and refused as unknown if requested anyway.
import { ROLES } from './auth.js';
import { readOnly } from './db.js';
import { RequestError, parseFilters, minGroupSize, FILTER_COLUMNS, FILTER_LABELS } from './filters.js';

const MAX_ROWS = 100, MAX_METRICS = 4;

const metric = (label, sql, help, extra = {}) => ({ label, sql, help, ...extra });
const dim = (label, sql, extra = {}) => ({ label, sql, ...extra });
const month = (label, column) => dim(label, `to_char(date_trunc('month', ${column}), 'YYYY-MM')`, { time: true });
const pct = (part, whole) => `ROUND(100.0 * ${part} / NULLIF(${whole}, 0), 1)`;

const JOB_DIMENSIONS = {
  industry: dim('Industry', 'f.industry'),
  category: dim('Job category', 'f.category'),
  city: dim('City', 'f.city'),
  country: dim('Country', 'f.country'),
  type: dim('Employment type', 'f.employment_type'),
  level: dim('Experience level', 'f.experience_level'),
  company: dim('Company', 'f.company', { admin: true }),
};
const FULL_FILTERS = ['from', 'to', 'industry', 'city', 'type', 'level', 'category', 'company'];
const ADMIN_FILTERS = new Set(['company']);

const APPS = 'v_application_facts a JOIN v_job_facts f ON f.job_id = a.job_id';
const INTERVIEWED = 'COUNT(*) FILTER (WHERE a.interviews > 0)', OFFERED = 'COUNT(*) FILTER (WHERE a.offers > 0)',
  HIRED = 'COUNT(*) FILTER (WHERE a.signed_at IS NOT NULL)';
const APPLICATION_METRICS = {
  applications: metric('Applications', 'COUNT(*)', 'Applications received'),
  interviewed: metric('Interviewed', INTERVIEWED, 'Applications with at least one interview that was not cancelled'),
  offered: metric('Offered', OFFERED, 'Applications with at least one offer'),
  hired: metric('Hired', HIRED, 'Applications with a signed contract'),
  interview_rate: metric('Interview rate %', pct(INTERVIEWED, 'COUNT(*)'), 'Interviewed ÷ applications'),
  offer_rate: metric('Offer rate %', pct(OFFERED, INTERVIEWED), 'Offered ÷ interviewed'),
  hire_rate: metric('Hire rate %', pct(HIRED, 'COUNT(*)'), 'Hired ÷ applications'),
};

export const REPORTS = {
  // ── Everyone: published postings, grouped, small groups left out ─────────
  jobs: {
    title: 'Job demand', domain: 'Job market', description: 'Published jobs by industry, city, type and more.',
    from: 'v_job_facts f', where: 'f.is_published', date: 'f.posted_date', dateLabel: 'posted', group: 'jobs',
    metrics: {
      jobs: metric('Published jobs', 'COUNT(*)', 'Postings with status "published"'),
      open_jobs: metric('Open jobs', 'COUNT(*) FILTER (WHERE f.is_open)', 'Published and the deadline has not passed'),
      vacancies: metric('Vacancies', 'SUM(f.vacancies)', 'Positions offered across those postings'),
      companies: metric('Companies', 'COUNT(DISTINCT f.company_id)', 'Different companies hiring'),
    },
    dimensions: { ...JOB_DIMENSIONS, month: month('Month posted', 'f.posted_date') }, filters: FULL_FILTERS,
  },
  skills: {
    title: 'Requested skills', domain: 'Job market', description: 'Which skills published jobs ask for.',
    from: 'v_job_skill_facts s JOIN v_job_facts f ON f.job_id = s.job_id', where: 'f.is_published',
    date: 'f.posted_date', dateLabel: 'posted', group: 'jobs', groupSql: 'COUNT(DISTINCT f.job_id)',
    metrics: {
      jobs: metric('Jobs asking', 'COUNT(DISTINCT f.job_id)', 'Published jobs that list the skill'),
      required: metric('Jobs requiring it', 'COUNT(DISTINCT f.job_id) FILTER (WHERE s.is_required)', 'Listed as required, not just preferred'),
      min_level: metric('Avg. minimum proficiency', 'ROUND(AVG(s.min_proficiency), 1)', 'Scale 1 to 5'),
    },
    dimensions: { skill: dim('Skill', 's.skill'), skill_category: dim('Skill category', 's.skill_category') }, filters: FULL_FILTERS,
  },
  salaries: {
    title: 'Advertised salaries', domain: 'Job market', description: 'Average monthly range. Every row is one currency; compare amounts only between rows of the same currency.', byGroup: true,
    from: 'v_job_facts f', where: 'f.is_published AND f.salary_min IS NOT NULL AND f.salary_max IS NOT NULL AND f.currency IS NOT NULL',
    date: 'f.posted_date', dateLabel: 'posted', group: 'jobs',
    metrics: {
      avg_min: metric('Average minimum', 'ROUND(AVG(f.salary_min))', 'Mean of the lower bound'),
      avg_max: metric('Average maximum', 'ROUND(AVG(f.salary_max))', 'Mean of the upper bound'),
      jobs: metric('Jobs', 'COUNT(*)', 'Published jobs with a salary range'),
    },
    dimensions: {
      currency: dim('Currency', 'f.currency'),
      currency_level: dim('Currency and experience level', `f.currency || ' · ' || f.experience_level`),
      currency_industry: dim('Currency and industry', `f.currency || ' · ' || f.industry`),
      currency_city: dim('Currency and city', `f.currency || ' · ' || f.city`),
    }, filters: FULL_FILTERS,
  },

  // ── Admin only ───────────────────────────────────────────────────────────
  funnel: {
    admin: true, title: 'Hiring funnel', domain: 'Recruitment', description: 'Applications → interviews → offers → hires.',
    from: APPS, date: 'a.applied_at', dateLabel: 'applied', metrics: APPLICATION_METRICS,
    dimensions: { company: JOB_DIMENSIONS.company, job: dim('Job', `f.title || ' (#' || f.job_id || ')'`), ...JOB_DIMENSIONS,
      status: dim('Application status', 'a.status'), month: month('Month applied', 'a.applied_at') }, filters: FULL_FILTERS,
  },
  sources: {
    admin: true, title: 'Source effectiveness', domain: 'Recruitment', description: 'Which channels lead to interviews and hires.',
    from: APPS, date: 'a.applied_at', dateLabel: 'applied', metrics: APPLICATION_METRICS,
    dimensions: { source: dim('Application source', 'a.source'), source_company: dim('Source and company', `a.source || ' · ' || f.company`) }, filters: FULL_FILTERS,
  },
  time_to_hire: {
    admin: true, title: 'Time to hire', domain: 'Recruitment', description: 'Days from application to signed contract.',
    from: APPS, where: 'a.signed_at IS NOT NULL', date: 'a.signed_at', dateLabel: 'signed',
    metrics: {
      avg_days: metric('Average days', 'ROUND(AVG(a.days_to_hire), 1)', 'Mean days from application to signature'),
      median_days: metric('Median days', 'ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY a.days_to_hire)::numeric, 1)', 'Half of the hires were faster than this'),
      slowest: metric('Slowest (days)', 'MAX(a.days_to_hire)', 'Longest time in the group'),
      hires: metric('Hires', 'COUNT(*)', 'Signed contracts'),
    },
    dimensions: { ...JOB_DIMENSIONS, source: dim('Application source', 'a.source'), month: month('Month signed', 'a.signed_at') }, filters: FULL_FILTERS,
  },
  aging: {
    admin: true, title: 'Pipeline aging', domain: 'Recruitment', description: 'Applications still waiting for a decision.',
    from: APPS, where: 'a.is_pending', date: 'a.applied_at', dateLabel: 'applied',
    metrics: {
      waiting: metric('Waiting', 'COUNT(*)', 'Not hired, rejected or withdrawn'),
      avg_age: metric('Average age (days)', 'ROUND(AVG(a.age_days), 1)', 'Days since the application'),
      over_30: metric('Older than 30 days', 'COUNT(*) FILTER (WHERE a.age_days > 30)', 'Waiting for more than 30 days'),
      oldest: metric('Oldest (days)', 'MAX(a.age_days)', 'Longest wait in the group'),
    },
    dimensions: { status: dim('Application status', 'a.status'),
      age: dim('Age group', `CASE WHEN a.age_days <= 14 THEN '00-14 days' WHEN a.age_days <= 30 THEN '15-30 days' WHEN a.age_days <= 60 THEN '31-60 days' ELSE '61+ days' END`, { time: true }),
      ...JOB_DIMENSIONS }, filters: FULL_FILTERS,
  },
  recruiters: {
    admin: true, title: 'Recruiter workload', domain: 'Recruitment', description: 'Totals per recruiter number. Names and contacts are not included.',
    from: 'v_job_funnel w JOIN v_job_facts f ON f.job_id = w.job_id', where: 'f.recruiter_id IS NOT NULL', date: 'f.posted_date', dateLabel: 'posted',
    metrics: {
      waiting: metric('Waiting for decision', 'SUM(w.pending)', 'Open applications on their jobs'),
      jobs: metric('Jobs', 'COUNT(*)', 'Postings they own'),
      applications: metric('Applicants', 'SUM(w.applications)', 'Applications to their jobs'),
      interviews: metric('Interviews', 'SUM(w.interviews)', 'Interviews that were not cancelled'),
    },
    dimensions: { recruiter: dim('Recruiter', `'Recruiter #' || f.recruiter_id || ' · ' || f.company`), company: JOB_DIMENSIONS.company }, filters: FULL_FILTERS,
  },
  skill_gap: {
    admin: true, title: 'Skill demand and supply', domain: 'Talent', description: 'Published jobs asking for a skill against candidates who list it.',
    from: 'v_skill_demand_supply s', where: 's.jobs > 0',
    metrics: {
      jobs: metric('Jobs asking', 'SUM(s.jobs)', 'Published jobs that list the skill'),
      candidates: metric('Candidates listing', 'SUM(s.candidates)', 'Candidates with the skill on their profile'),
      ratio: metric('Candidates per job', 'ROUND(1.0 * SUM(s.candidates) / NULLIF(SUM(s.jobs), 0), 1)', 'Below 1 means more jobs than candidates'),
    },
    dimensions: { skill: dim('Skill', 's.skill'), skill_category: dim('Skill category', 's.skill_category') }, filters: [],
  },
  companies: {
    admin: true, title: 'Company engagement', domain: 'Companies', description: 'Followers, reviews and activity.',
    from: 'v_company_activity c',
    metrics: {
      followers: metric('Followers', 'SUM(c.followers)', 'Candidates following'),
      reviews: metric('Reviews', 'SUM(c.reviews)', 'Company reviews'),
      rating: metric('Average rating', 'ROUND(SUM(c.avg_rating * c.reviews) / NULLIF(SUM(c.reviews), 0), 2)', 'Weighted by number of reviews, 1 to 5'),
      published_jobs: metric('Published jobs', 'SUM(c.published_jobs)', 'Status "published"'),
    },
    dimensions: { company: dim('Company', 'c.company'), industry: dim('Industry', 'c.industry') }, filters: [],
  },
};

const isAdmin = role => role === ROLES.ADMIN;
const visible = (entries, role) => Object.entries(entries).filter(([, e]) => isAdmin(role) || !e.admin);
const filtersFor = (report, role) => report.filters.filter(k => isAdmin(role) || !ADMIN_FILTERS.has(k));

/** What this role may build. This is all the browser ever learns about the catalog. */
export const reportCatalog = role => visible(REPORTS, role).map(([id, r]) => ({
  id, title: r.title, domain: r.domain, description: r.description, dateLabel: r.dateLabel || null,
  metrics: visible(r.metrics, role).map(([k, m]) => ({ id: k, label: m.label, help: m.help })),
  dimensions: visible(r.dimensions, role).map(([k, d]) => ({ id: k, label: d.label })),
  filters: filtersFor(r, role).map(k => ({ id: k, label: FILTER_LABELS[k] })),
}));

const pick = (entries, key, role, what) => {
  const found = typeof key === 'string' && Object.hasOwn(entries, key) ? entries[key] : null;
  if (!found || (found.admin && !isAdmin(role))) throw new RequestError(`Unknown ${what}.`);
  return found;
};

/** Turns a request into { sql, params, columns }. Pure: no database, so it can be tested on its own. */
export function buildReport(role, request) {
  const r = pick(REPORTS, request?.report, role, 'report');
  const metrics = request.metrics;
  if (!Array.isArray(metrics) || !metrics.length || metrics.length > MAX_METRICS || new Set(metrics).size !== metrics.length)
    throw new RequestError(`Choose between 1 and ${MAX_METRICS} different metrics.`);
  const chosen = metrics.map(k => [k, pick(r.metrics, k, role, 'metric')]);
  const dimension = pick(r.dimensions, request.dimension, role, 'grouping');
  const filters = parseFilters(request.filters, filtersFor(r, role));

  const params = [], bind = v => `$${params.push(v)}`;
  const where = r.where ? [r.where] : [];
  if (filters.from) where.push(`${r.date} >= ${bind(filters.from)}::date`);
  if (filters.to) where.push(`${r.date} < ${bind(filters.to)}::date + 1`);
  for (const [key, column] of Object.entries(FILTER_COLUMNS))
    if (filters[key]) where.push(`f.${column} = ${bind(filters[key])}`);

  const threshold = isAdmin(role) ? null : minGroupSize();
  const sql = [
    `SELECT COALESCE(${dimension.sql}, 'Not specified') AS "${dimension.label}",`,
    chosen.map(([, m]) => `  ${m.sql} AS "${m.label}"`).join(',\n'),
    `FROM ${r.from}`,
    where.length && `WHERE ${where.join('\n  AND ')}`,
    'GROUP BY 1',
    threshold && `HAVING ${r.groupSql || 'COUNT(*)'} >= ${bind(threshold)}`,
    `ORDER BY ${dimension.time || r.byGroup ? '1' : '2 DESC NULLS LAST, 1'}`,
    `LIMIT ${bind(MAX_ROWS)}`,
  ].filter(Boolean).join('\n');

  return { id: request.report, title: `${r.title} by ${dimension.label.toLowerCase()}`, sql, params, filters,
    columns: [dimension.label, ...chosen.map(([, m]) => m.label)], time: !!dimension.time, chart: !r.byGroup,
    note: threshold ? `Groups with fewer than ${threshold} ${r.group} are left out.` : null, maxRows: MAX_ROWS };
}

/** Builds and runs a report. The SQL returned is the exact statement that ran. */
export async function runReport(role, request) {
  const report = buildReport(role, request);
  const t0 = performance.now();
  const { rows } = await readOnly(query => query(report.sql, report.params), { reporting: true });
  return { ...report, source: 'postgres', ms: Math.round(performance.now() - t0), rowCount: rows.length, rows };
}

/** CSV with cells that a spreadsheet would run as a formula turned into plain text. */
export function toCsv(columns, rows) {
  const cell = v => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns, ...rows.map(r => columns.map(c => r[c]))].map(line => line.map(cell).join(',')).join('\r\n') + '\r\n';
}
