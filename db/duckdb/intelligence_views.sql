-- ============================================================================
-- Job Portal: views behind the Dashboard, Market Insights and Smart SQL Reports
-- Run after schema.sql, the seed and views.sql. Safe to run again:
--     psql -d job_portal -v ON_ERROR_STOP=1 -f db/duckdb/intelligence_views.sql
--
-- Additive only: no base table, column, key or row is changed. To undo, run the
-- DROP VIEW line at the bottom of this file.
--
-- Why "facts" views: Job → Views / Applications → Interviews / Offers are all
-- one-to-many. Joining them in one query multiplies rows (50 views x 7
-- applications = 350 rows for one job). Here every child table is counted on its
-- own first, so v_job_facts has exactly one row per job and v_application_facts
-- exactly one row per application, and COUNT(*) and SUM() are always correct.
--
-- No names, contact details, salaries expected/offered or free text of any person.
-- ============================================================================
BEGIN;

-- ── One row per job posting ────────────────────────────────────────────────
CREATE OR REPLACE VIEW v_job_facts AS
  SELECT jp.job_id, jp.title, jp.status, jp.posted_date, jp.deadline, jp.vacancies,
         jp.company_id, c.name AS company,
         c.industry_id, ind.name AS industry,
         jp.recruiter_id,
         jp.category_id, jc.name AS category,
         jp.type_id, et.name AS employment_type,
         jp.level_id, el.name AS experience_level,
         a.city_id, ci.name AS city, co.name AS country,
         cur.code AS currency, jp.salary_min, jp.salary_max,
         jp.status = 'published' AS is_published,
         jp.status = 'published' AND (jp.deadline IS NULL OR jp.deadline >= CURRENT_DATE) AS is_open
  FROM Job_Posting jp
  JOIN Company c                ON c.company_id = jp.company_id
  LEFT JOIN Industry ind        ON ind.industry_id = c.industry_id
  LEFT JOIN Job_Category jc     ON jc.category_id = jp.category_id
  LEFT JOIN Employment_Type et  ON et.type_id = jp.type_id
  LEFT JOIN Experience_Level el ON el.level_id = jp.level_id
  LEFT JOIN Currency cur        ON cur.currency_id = jp.currency_id
  LEFT JOIN Branch b            ON b.branch_id = jp.branch_id
  LEFT JOIN Address a           ON a.address_id = b.address_id
  LEFT JOIN City ci             ON ci.city_id = a.city_id
  LEFT JOIN Country co          ON co.country_id = ci.country_id;

-- ── One row per application ────────────────────────────────────────────────
-- interviews    interviews that were not cancelled
-- offers        offers in any state
-- signed_at     first signed contract; NULL means "not hired (yet)"
-- days_to_hire  calendar days from application to signature
-- is_pending    still needs a decision (not Hired, Rejected or Withdrawn)
CREATE OR REPLACE VIEW v_application_facts AS
  SELECT app.application_id, app.job_id, app.applied_at,
         ast.name AS status, ast.sort_order AS status_order,
         COALESCE(src.name, 'Unknown') AS source,
         COALESCE(i.interviews, 0) AS interviews,
         COALESCE(o.offers, 0) AS offers,
         o.signed_at,
         o.signed_at::date - app.applied_at::date AS days_to_hire,
         ast.name NOT IN ('Hired', 'Rejected', 'Withdrawn') AS is_pending,
         CURRENT_DATE - app.applied_at::date AS age_days
  FROM Application app
  JOIN Application_Status ast      ON ast.status_id = app.status_id
  LEFT JOIN Application_Source src ON src.source_id = app.source_id
  LEFT JOIN (SELECT application_id, COUNT(*) AS interviews
             FROM Interview WHERE status <> 'cancelled'
             GROUP BY application_id) i ON i.application_id = app.application_id
  LEFT JOIN (SELECT ofr.application_id, COUNT(*) AS offers, MIN(ec.signed_at) AS signed_at
             FROM Offer ofr
             LEFT JOIN Employment_Contract ec ON ec.offer_id = ofr.offer_id
             GROUP BY ofr.application_id) o ON o.application_id = app.application_id;

-- ── One row per skill a job asks for ───────────────────────────────────────
CREATE OR REPLACE VIEW v_job_skill_facts AS
  SELECT js.job_id, js.skill_id, s.name AS skill,
         COALESCE(sc.name, 'Uncategorised') AS skill_category,
         js.is_required, js.min_proficiency
  FROM Job_Skill js
  JOIN Skill s                ON s.skill_id = js.skill_id
  LEFT JOIN Skill_Category sc ON sc.category_id = s.category_id;

-- ── Funnel per job, without the row explosion of v_hiring_funnel ────────────
-- unique_viewers, applications and offered match v_hiring_funnel. hires does not
-- always: a hire here needs a signed contract, the older view also counts
-- contracts that were drafted but never signed.
CREATE OR REPLACE VIEW v_job_funnel AS
  SELECT f.job_id, f.title, f.company_id, f.company, f.recruiter_id, f.status,
         COALESCE(v.views, 0) AS views,
         COALESCE(v.unique_viewers, 0) AS unique_viewers,
         COALESCE(a.applications, 0) AS applications,
         COALESCE(a.pending, 0) AS pending,
         COALESCE(a.interviewed, 0) AS interviewed,
         COALESCE(a.interviews, 0) AS interviews,
         COALESCE(a.offered, 0) AS offered,
         COALESCE(a.hires, 0) AS hires
  FROM v_job_facts f
  LEFT JOIN (SELECT job_id, COUNT(*) AS views, COUNT(DISTINCT candidate_id) AS unique_viewers
             FROM Job_View GROUP BY job_id) v ON v.job_id = f.job_id
  LEFT JOIN (SELECT job_id, COUNT(*) AS applications,
                    COUNT(*) FILTER (WHERE is_pending) AS pending,
                    COUNT(*) FILTER (WHERE interviews > 0) AS interviewed,
                    SUM(interviews)::bigint AS interviews,
                    COUNT(*) FILTER (WHERE offers > 0) AS offered,
                    COUNT(*) FILTER (WHERE signed_at IS NOT NULL) AS hires
             FROM v_application_facts GROUP BY job_id) a ON a.job_id = f.job_id;

-- ── Demand (jobs asking) against supply (candidates listing), per skill ────
CREATE OR REPLACE VIEW v_skill_demand_supply AS
  SELECT s.skill_id, s.name AS skill,
         COALESCE(sc.name, 'Uncategorised') AS skill_category,
         COALESCE(d.jobs, 0) AS jobs,
         COALESCE(p.candidates, 0) AS candidates
  FROM Skill s
  LEFT JOIN Skill_Category sc ON sc.category_id = s.category_id
  LEFT JOIN (SELECT js.skill_id, COUNT(*) AS jobs
             FROM Job_Skill js JOIN Job_Posting jp ON jp.job_id = js.job_id AND jp.status = 'published'
             GROUP BY js.skill_id) d ON d.skill_id = s.skill_id
  LEFT JOIN (SELECT skill_id, COUNT(*) AS candidates
             FROM Candidate_Skill GROUP BY skill_id) p ON p.skill_id = s.skill_id;

-- ── One row per company ────────────────────────────────────────────────────
CREATE OR REPLACE VIEW v_company_activity AS
  SELECT c.company_id, c.name AS company, COALESCE(ind.name, 'Unspecified') AS industry,
         COALESCE(j.jobs, 0) AS jobs, COALESCE(j.published_jobs, 0) AS published_jobs,
         COALESCE(j.applications, 0) AS applications, COALESCE(j.hires, 0) AS hires,
         COALESCE(r.reviews, 0) AS reviews, r.avg_rating,
         COALESCE(fc.followers, 0) AS followers
  FROM Company c
  LEFT JOIN Industry ind ON ind.industry_id = c.industry_id
  LEFT JOIN (SELECT company_id, COUNT(*) AS jobs,
                    COUNT(*) FILTER (WHERE status = 'published') AS published_jobs,
                    SUM(applications)::bigint AS applications, SUM(hires)::bigint AS hires
             FROM v_job_funnel GROUP BY company_id) j ON j.company_id = c.company_id
  LEFT JOIN (SELECT company_id, COUNT(*) AS reviews, ROUND(AVG(rating), 2) AS avg_rating
             FROM Company_Review GROUP BY company_id) r ON r.company_id = c.company_id
  LEFT JOIN (SELECT company_id, COUNT(*) AS followers
             FROM Follow_Company GROUP BY company_id) fc ON fc.company_id = c.company_id;

COMMIT;

-- Undo:
-- DROP VIEW IF EXISTS v_company_activity, v_skill_demand_supply, v_job_funnel,
--   v_job_skill_facts, v_application_facts, v_job_facts;
