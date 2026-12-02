-- ============================================================================
-- Job Portal & Recruitment System — User Control (Roles & Grants)
-- Run after schema + views:
--     psql -d job_portal -f db/roles.sql
-- ============================================================================

-- Remove existing roles if they exist (safe to ignore errors)
DROP ROLE IF EXISTS jobportal_app;
DROP ROLE IF EXISTS jobportal_admin;
DROP ROLE IF EXISTS jobportal_reporting;

-- ── Application role: read-only, used by the Express API ──────────────────
CREATE ROLE jobportal_app WITH LOGIN PASSWORD 'jp_app_secure'
  CONNECTION LIMIT 10;
GRANT CONNECT ON DATABASE job_portal TO jobportal_app;
GRANT USAGE ON SCHEMA public TO jobportal_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO jobportal_app;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO jobportal_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO jobportal_app;

-- ── Admin role: full data access, no schema changes ───────────────────────
CREATE ROLE jobportal_admin WITH LOGIN PASSWORD 'jp_admin_secure'
  CONNECTION LIMIT 5;
GRANT CONNECT ON DATABASE job_portal TO jobportal_admin;
GRANT USAGE ON SCHEMA public TO jobportal_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO jobportal_admin;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO jobportal_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO jobportal_admin;

-- ── Reporting role: read-only views only (least privilege for dashboards) ─
CREATE ROLE jobportal_reporting WITH LOGIN PASSWORD 'jp_report_secure'
  CONNECTION LIMIT 5;
GRANT CONNECT ON DATABASE job_portal TO jobportal_reporting;
GRANT USAGE ON SCHEMA public TO jobportal_reporting;
-- Grant only views, not tables
GRANT SELECT ON v_active_jobs TO jobportal_reporting;
GRANT SELECT ON v_hiring_funnel TO jobportal_reporting;
GRANT SELECT ON v_candidate_skill_match TO jobportal_reporting;
GRANT SELECT ON v_time_to_hire TO jobportal_reporting;
GRANT SELECT ON v_application_pipeline TO jobportal_reporting;
GRANT SELECT ON v_company_engagement TO jobportal_reporting;
GRANT SELECT ON syn_job_list TO jobportal_reporting;
GRANT SELECT ON syn_funnel TO jobportal_reporting;
GRANT SELECT ON syn_skills TO jobportal_reporting;
GRANT SELECT ON syn_tth TO jobportal_reporting;
GRANT SELECT ON syn_pipeline TO jobportal_reporting;
GRANT SELECT ON syn_engagement TO jobportal_reporting;
