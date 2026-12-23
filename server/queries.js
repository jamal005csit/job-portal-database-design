// Job Portal & Recruitment System — Analytical Queries (DQL)
// Each query showcases different SQL constructs: aggregates, joins, set ops, window functions, subqueries, CTEs.
// Faster run per query, from the Query Performance Report (one run each, row limit 25).
// Old SQL: 1, 2, 5, 6, 9, 10.  New SQL: 3, 4, 7, 8, 11.  (1, 4, 10 are identical in both.)

const rows = (keys, data) => data.map(r => Object.fromEntries(keys.map((k, i) => [k, r[i]])));

const K = 7; // limit multiplier for mock (real queries use $1 limit)

export const QUERIES = [
  // ── 1. Core metrics (UNION ALL, aggregates) ─────────────────────────
  { id: 'core-metrics', title: 'Core System Metrics', description: 'Counts across the entire platform',
    sql: `SELECT 'Registered Users' AS metric, COUNT(*) AS value FROM "User"
UNION ALL
SELECT 'Companies', COUNT(*) FROM Company
UNION ALL
SELECT 'Published Jobs', COUNT(*) FROM Job_Posting WHERE status = 'published'
UNION ALL
SELECT 'Applications', COUNT(*) FROM Application
UNION ALL
SELECT 'Interviews Scheduled', COUNT(*) FROM Interview WHERE status = 'scheduled'
UNION ALL
SELECT 'Offers Made', COUNT(*) FROM Offer
LIMIT $1;`,
    mock: rows(['metric', 'value'],
      [['Registered Users',10],['Companies',4],['Published Jobs',8],['Applications',10],['Interviews Scheduled',3],['Offers Made',0]]) },

  // ── 2. Hiring funnel per job (CTE, LEFT JOINs, aggregates) ──────────
  { id: 'hiring-funnel', title: 'Hiring Funnel by Job', description: 'Views → Applications → Interviews → Offers per job posting',
    sql: `WITH funnel AS (
  SELECT jp.job_id, jp.title, c.name AS company,
    (SELECT COUNT(*) FROM Job_View jv WHERE jv.job_id = jp.job_id) AS views,
    COUNT(DISTINCT app.application_id) AS applications,
    COUNT(DISTINCT intv.interview_id) AS interviews,
    COUNT(DISTINCT o.offer_id) AS offers
  FROM Job_Posting jp
  JOIN Company c ON c.company_id = jp.company_id
  LEFT JOIN Application app ON app.job_id = jp.job_id
  LEFT JOIN Interview intv ON intv.application_id = app.application_id
  LEFT JOIN Offer o ON o.application_id = app.application_id
  WHERE jp.status = 'published'
  GROUP BY jp.job_id, jp.title, c.name
)
SELECT title, company, views, applications, interviews, offers,
  ROUND(CASE WHEN applications = 0 THEN 0 ELSE 100.0 * offers / applications END, 1) AS offer_pct
FROM funnel
ORDER BY applications DESC
LIMIT $1;`,
    mock: rows(['title','company','views','applications','interviews','offers','offer_pct'],
      [['Backend Developer (Node.js)','TechCorp Egypt',6,2,1,0,0],
       ['React Frontend Developer','TechCorp Egypt',1,1,1,0,0],
       ['Data Scientist (Senior)','HealthPlus',1,2,1,0,0],
       ['DevOps Engineer','TechCorp Egypt',2,2,0,0,0],
       ['Java Engineer','BuildIT Construction',1,1,0,0,0]]) },

  // ── 3. Most in-demand skills (aggregates, JOIN, ORDER BY + LIMIT) ───
  { id: 'skill-demand', title: 'Most In-Demand Skills', description: 'Skills requested by the most job postings with applicant counts',
    sql: `WITH ranked_skills AS (
  SELECT s.skill_id, s.name AS skill, COUNT(DISTINCT js.job_id) AS job_postings,
         ROUND(AVG(js.min_proficiency), 1) AS avg_min_proficiency
  FROM Skill s
  JOIN Job_Skill js ON js.skill_id = s.skill_id
  GROUP BY s.skill_id, s.name
  ORDER BY job_postings DESC, s.skill_id
  LIMIT $1
)
SELECT s.skill, s.job_postings, s.avg_min_proficiency,
  (SELECT COUNT(DISTINCT cs.candidate_id) FROM Candidate_Skill cs
   WHERE cs.skill_id = s.skill_id) AS candidates_with_skill
FROM ranked_skills s
ORDER BY s.job_postings DESC, s.skill_id;`,
    mock: rows(['skill','job_postings','avg_min_proficiency','candidates_with_skill'],
      [['PostgreSQL',4,3,3], ['Python',4,3.3,4], ['React',2,4,1],
       ['Kubernetes',3,3.3,1], ['TypeScript',2,3.5,1], ['AWS',3,4,2]]) },

  // ── 4. Salary analysis by city (JOINs, aggregates, GROUP BY) ────────
  { id: 'salary-by-city', title: 'Average Salary by City', description: 'Average salary range (midpoint) per city for published jobs',
    sql: `SELECT ci.name AS city, co.name AS country,
      COUNT(jp.job_id) AS jobs,
      ROUND(AVG((jp.salary_min + jp.salary_max) / 2.0), 0) AS avg_mid_salary,
      ROUND(MIN(jp.salary_min), 0) AS lowest,
      ROUND(MAX(jp.salary_max), 0) AS highest
FROM Job_Posting jp
JOIN Branch b ON b.branch_id = jp.branch_id
JOIN Address a ON a.address_id = b.address_id
JOIN City ci ON ci.city_id = a.city_id
JOIN Country co ON co.country_id = ci.country_id
WHERE jp.status = 'published' AND jp.salary_min IS NOT NULL
GROUP BY ci.name, co.name
ORDER BY avg_mid_salary DESC
LIMIT $1;`,
    mock: rows(['city','country','jobs','avg_mid_salary','lowest','highest'],
      [['Dubai','UAE',1,215000,180000,250000],
       ['Cairo','Egypt',3,39333,25000,60000],
       ['Riyadh','Saudi Arabia',1,150000,120000,180000]]) },

  // ── 5. Application pipeline breakdown (aggregate, GROUP BY, ORDER BY)─
  { id: 'pipeline-status', title: 'Applications by Status', description: 'Distribution of applications across pipeline stages',
    sql: `SELECT ast.name AS status, ast.sort_order,
      COUNT(app.application_id) AS applications,
      ROUND(100.0 * COUNT(app.application_id) / (SELECT COUNT(*) FROM Application), 1) AS percent
FROM Application app
JOIN Application_Status ast ON ast.status_id = app.status_id
GROUP BY ast.name, ast.sort_order
ORDER BY ast.sort_order
LIMIT $1;`,
    mock: rows(['status','sort_order','applications','percent'],
      [['Applied',1,3,30],['Screening',2,2,20],['Interview',3,3,30],
       ['Rejected',7,2,20]]) },

  // ── 6. Time in pipeline (window function: DENSE_RANK, date math) ─────
  { id: 'time-in-pipeline', title: 'Applications Aging', description: 'Days since application with window-function ranking',
    adminColumns: ['candidate'], // names: removed from the result for regular users
    sql: `SELECT app.application_id, jp.title, ca.first_name || ' ' || ca.last_name AS candidate,
      app.applied_at::date AS applied, CURRENT_DATE - app.applied_at::date AS days_aging,
      ast.name AS status,
      DENSE_RANK() OVER (ORDER BY CURRENT_DATE - app.applied_at::date DESC) AS age_rank
FROM Application app
JOIN Job_Posting jp ON jp.job_id = app.job_id
JOIN Candidate ca ON ca.candidate_id = app.candidate_id
JOIN Application_Status ast ON ast.status_id = app.status_id
WHERE ast.status_id NOT IN (6,7,8)  -- exclude Hired, Rejected, Withdrawn
ORDER BY days_aging DESC
LIMIT $1;`,
    mock: rows(['application_id','title','candidate','applied','days_aging','status','age_rank'],
      [['1','Backend Developer','Ahmed Hassan','2026-10-15',24,'Interview',1],
       ['2','React Frontend','Sara Khaled','2026-10-16',23,'Screening',2],
       ['6','Java Engineer','Ahmed Hassan','2026-10-23',16,'Applied',3],
       ['7','Lead Full-Stack','Layla Nour','2026-10-25',14,'Screening',4]]) },

  // ── 7. Source effectiveness (aggregates, LEFT JOIN, GROUP BY) ──────
  { id: 'source-effectiveness', title: 'Application Source Effectiveness', description: 'Which channels produce the most applications',
    sql: `SELECT src.name AS source,
      COUNT(app.application_id) AS applications,
      COUNT(DISTINCT app.candidate_id) AS unique_candidates,
      COUNT(app.application_id) FILTER (WHERE ast.name IN ('Interview','Offer','Hired')) AS advanced_pipeline
FROM Application_Source src
LEFT JOIN Application app ON app.source_id = src.source_id
LEFT JOIN Application_Status ast ON ast.status_id = app.status_id
GROUP BY src.name
ORDER BY applications DESC
LIMIT $1;`,
    mock: rows(['source','applications','unique_candidates','advanced_pipeline'],
      [['Website',5,4,2],['LinkedIn',3,3,1],['Referral',1,1,0],['Indeed',1,1,0]]) },

  // ── 8. Skill match report (subquery: candidates matching job skills) ─
  { id: 'skill-match', title: 'Candidate–Job Skill Match', description: 'For each published job, how many matching candidates exist',
    sql: `SELECT jp.title, jp.job_id,
      (SELECT COUNT(DISTINCT js.skill_id) FROM Job_Skill js
       WHERE js.job_id = jp.job_id) AS required_skills,
      (SELECT COUNT(*)
       FROM Candidate ca
       WHERE NOT EXISTS (
         SELECT 1 FROM Job_Skill js2
         WHERE js2.job_id = jp.job_id AND js2.is_required = TRUE
           AND js2.skill_id NOT IN (
             SELECT cs2.skill_id FROM Candidate_Skill cs2 WHERE cs2.candidate_id = ca.candidate_id
           )
       )) AS matching_candidates
FROM Job_Posting jp
WHERE jp.status = 'published'
ORDER BY matching_candidates DESC
LIMIT $1;`,
    mock: rows(['title','job_id','required_skills','matching_candidates'],
      [['Backend Developer',1,3,3],['Lead Full-Stack',7,4,2],
       ['DevOps Engineer',3,3,1],['React Frontend',2,2,1]]) },

  // ── 9. Company engagement (aggregates with LEFT JOINs) ──────────────
  { id: 'company-engagement', title: 'Company Engagement', description: 'Reviews, followers, and active jobs per company',
    sql: `SELECT c.name AS company,
      COUNT(DISTINCT cr.review_id) AS reviews,
      ROUND(AVG(cr.rating), 2) AS avg_rating,
      COUNT(DISTINCT fc.candidate_id) AS followers,
      COUNT(DISTINCT jp.job_id) AS active_jobs
FROM Company c
LEFT JOIN Company_Review cr ON cr.company_id = c.company_id
LEFT JOIN Follow_Company fc ON fc.company_id = c.company_id
LEFT JOIN Job_Posting jp ON jp.company_id = c.company_id AND jp.status = 'published'
GROUP BY c.company_id, c.name
ORDER BY active_jobs DESC
LIMIT $1;`,
    mock: rows(['company','reviews','avg_rating','followers','active_jobs'],
      [['TechCorp Egypt',0,null,4,4],['HealthPlus',0,null,0,1],
       ['BuildIT Construction',0,null,0,2],['DataViz Analytics',0,null,1,2]]) },

  // ── 10. Experience vs salary (scatter-type: JOIN, aggregates) ───────
  { id: 'experience-salary', title: 'Salary vs. Experience Level', description: 'Average salary range by required experience level',
    sql: `SELECT el.name AS experience_level,
      COUNT(jp.job_id) AS jobs,
      ROUND(AVG(jp.salary_min), 0) AS avg_min,
      ROUND(AVG(jp.salary_max), 0) AS avg_max,
      ROUND(AVG((jp.salary_min + jp.salary_max) / 2.0), 0) AS avg_midpoint
FROM Experience_Level el
JOIN Job_Posting jp ON jp.level_id = el.level_id
WHERE jp.salary_min IS NOT NULL AND jp.status = 'published'
GROUP BY el.level_id, el.name
ORDER BY el.level_id
LIMIT $1;`,
    mock: rows(['experience_level','jobs','avg_min','avg_max','avg_midpoint'],
      [['Entry',2,12500,25500,19000],['Mid-Level',3,24333,39333,31833],
       ['Senior',2,110000,155000,132500],['Lead',1,60000,90000,75000]]) },

  // ── 11. Monthly trend (CTE, generate_series, correlated subqueries) ──
  { id: 'monthly-trend', title: 'Applications & Hires per Month', description: 'Last 6 months: applications received vs. contracts signed',
    sql: `WITH months AS (
  SELECT generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
                         date_trunc('month', CURRENT_DATE), INTERVAL '1 month')::date AS month
)
SELECT to_char(m.month, 'Mon') AS label, m.month,
  (SELECT COUNT(*) FROM Application a WHERE a.applied_at >= m.month
     AND a.applied_at < m.month + INTERVAL '1 month') AS applications,
  (SELECT COUNT(*) FROM Employment_Contract ec WHERE ec.signed_at >= m.month
     AND ec.signed_at < m.month + INTERVAL '1 month') AS hires
FROM months m
ORDER BY m.month
LIMIT $1;`,
    mock: rows(['label','month','applications','hires'],
      [['Jul','2026-07-01',0,0],['Aug','2026-08-01',0,0],['Sep','2026-09-01',0,0],
       ['Oct','2026-10-01',7,0],['Nov','2026-11-01',3,0],['Dec','2026-12-01',0,0]]) },
];

export const byId  = id => QUERIES.find(q => q.id === id);
export const catalog = () => QUERIES.map(({ id, title, description, sql }) => ({ id, title, description, sql }));
