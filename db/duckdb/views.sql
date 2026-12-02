-- ============================================================================
-- Job Portal & Recruitment System — Views & Synonyms
-- Run after seed:  psql -d job_portal -f db/views.sql
-- ============================================================================

-- ── 1. Active published jobs with company/industry context ─────────────────
CREATE VIEW v_active_jobs AS
  SELECT jp.job_id, jp.title, c.name AS company,
         ind.name AS industry, et.name AS employment_type,
         el.name AS experience_level, jp.salary_min, jp.salary_max,
         cur.code AS currency, jp.vacancies, jp.posted_date, jp.deadline,
         jp.status, ci.name AS city, co.name AS country
  FROM Job_Posting jp
  JOIN Company c          ON c.company_id = jp.company_id
  LEFT JOIN Industry ind  ON ind.industry_id = c.industry_id
  JOIN Employment_Type et ON et.type_id = jp.type_id
  JOIN Experience_Level el ON el.level_id = jp.level_id
  LEFT JOIN Currency cur  ON cur.currency_id = jp.currency_id
  LEFT JOIN Branch b      ON b.branch_id = jp.branch_id
  LEFT JOIN Address a     ON a.address_id = b.address_id
  LEFT JOIN City ci       ON ci.city_id = a.city_id
  LEFT JOIN Country co    ON co.country_id = ci.country_id
  WHERE jp.status = 'published';

-- ── Synonym: syn_active_jobs (Postgres has no CREATE SYNONYM; alias view) ─
CREATE OR REPLACE VIEW syn_job_list AS SELECT * FROM v_active_jobs;

-- ── 2. Hiring funnel (per-job conversion rates) ───────────────────────────
CREATE VIEW v_hiring_funnel AS
  SELECT jp.job_id, jp.title, c.name AS company,
         COUNT(DISTINCT jv.candidate_id) AS views,
         COUNT(DISTINCT app.application_id) AS applications,
         COUNT(DISTINCT intv.interview_id) AS interviews,
         COUNT(DISTINCT o.offer_id) AS offers,
         COUNT(DISTINCT ec.contract_id) AS hires,
         ROUND(
           CASE WHEN COUNT(DISTINCT app.application_id) = 0 THEN 0
                ELSE 100.0 * COUNT(DISTINCT o.offer_id) / COUNT(DISTINCT app.application_id)
           END, 1) AS offer_conversion_pct
  FROM Job_Posting jp
  JOIN Company c      ON c.company_id = jp.company_id
  LEFT JOIN Job_View jv ON jv.job_id = jp.job_id
  LEFT JOIN Application app ON app.job_id = jp.job_id
  LEFT JOIN Interview intv ON intv.application_id = app.application_id
  LEFT JOIN Offer o       ON o.application_id = app.application_id
  LEFT JOIN Employment_Contract ec ON ec.offer_id = o.offer_id
  GROUP BY jp.job_id, jp.title, c.name
  ORDER BY applications DESC;

-- ── Synonym: syn_funnel ───────────────────────────────────────────────────
CREATE OR REPLACE VIEW syn_funnel AS SELECT * FROM v_hiring_funnel;

-- ── 3. Candidate skill match score ────────────────────────────────────────
CREATE VIEW v_candidate_skill_match AS
  SELECT ca.candidate_id, ca.first_name || ' ' || ca.last_name AS candidate_name,
         COUNT(cs.skill_id) AS skills_listed,
         STRING_AGG(s.name, ', ' ORDER BY s.name) AS skills,
         ca.expected_salary
  FROM Candidate ca
  JOIN Candidate_Skill cs ON cs.candidate_id = ca.candidate_id
  JOIN Skill s            ON s.skill_id = cs.skill_id
  GROUP BY ca.candidate_id, ca.first_name, ca.last_name, ca.expected_salary;

-- ── Synonym: syn_skills ───────────────────────────────────────────────────
CREATE OR REPLACE VIEW syn_skills AS SELECT * FROM v_candidate_skill_match;

-- ── 4. Time to hire (days from application to contract signed) ────────────
CREATE VIEW v_time_to_hire AS
  SELECT app.application_id, jp.title AS job_title,
         ca.first_name || ' ' || ca.last_name AS candidate,
         app.applied_at,
         ec.signed_at,
         (ec.signed_at::date - app.applied_at::date) AS days_to_hire
  FROM Application app
  JOIN Job_Posting jp       ON jp.job_id = app.job_id
  JOIN Candidate ca         ON ca.candidate_id = app.candidate_id
  JOIN Offer o              ON o.application_id = app.application_id
  JOIN Employment_Contract ec ON ec.offer_id = o.offer_id
  WHERE ec.signed_at IS NOT NULL;

-- ── Synonym: syn_tth ──────────────────────────────────────────────────────
CREATE OR REPLACE VIEW syn_tth AS SELECT * FROM v_time_to_hire;

-- ── 5. Application pipeline status breakdown ──────────────────────────────
CREATE VIEW v_application_pipeline AS
  SELECT ast.name AS status, COUNT(app.application_id) AS application_count
  FROM Application app
  JOIN Application_Status ast ON ast.status_id = app.status_id
  GROUP BY ast.name, ast.sort_order
  ORDER BY ast.sort_order;

-- ── Synonym: syn_pipeline ─────────────────────────────────────────────────
CREATE OR REPLACE VIEW syn_pipeline AS SELECT * FROM v_application_pipeline;

-- ── 6. Company engagement summary ─────────────────────────────────────────
CREATE VIEW v_company_engagement AS
  SELECT c.name AS company,
         COUNT(DISTINCT cr.review_id) AS reviews,
         ROUND(AVG(cr.rating), 2) AS avg_rating,
         COUNT(DISTINCT fc.candidate_id) AS followers,
         COUNT(DISTINCT jp.job_id) AS active_jobs
  FROM Company c
  LEFT JOIN Company_Review cr ON cr.company_id = c.company_id
  LEFT JOIN Follow_Company fc ON fc.company_id = c.company_id
  LEFT JOIN Job_Posting jp   ON jp.company_id = c.company_id AND jp.status = 'published'
  GROUP BY c.company_id, c.name;

-- ── Synonym: syn_engagement ──────────────────────────────────────────────
CREATE OR REPLACE VIEW syn_engagement AS SELECT * FROM v_company_engagement;
