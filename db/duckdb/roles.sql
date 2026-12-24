-- ============================================================================
-- Job Portal: database logins and their rights
-- Run last, as the database owner, connected to the job portal database:
--     psql -d job_portal -v ON_ERROR_STOP=1 -f db/duckdb/roles.sql
-- Needs schema.sql, views.sql and intelligence_views.sql. Safe to run again: existing
-- logins are kept, and their rights are set back to exactly what is listed here.
--
-- No passwords are stored in this file. New logins have none and cannot sign in with a
-- password until you choose one. psql asks for it without showing or logging it:
--     psql -d job_portal -c "\password jobportal_app"
-- An older version of this file contained fixed passwords. They are in the git history,
-- so if you ever ran it, set new ones for jobportal_app, jobportal_admin and
-- jobportal_reporting as well.
--
--   jobportal_app        the website (DATABASE_URL). Reads everything except password hashes;
--                        may only add rows to Audit_Log and Login_History.
--   jobportal_insights   reports and Market Insights (REPORTING_DATABASE_URL, optional).
--                        Reads six views without any personal data, and no table.
--   jobportal_reporting  Power BI. Reads the reporting views, and no table. Two of them
--                        (v_candidate_skill_match, v_time_to_hire) contain candidate names.
--   jobportal_admin      data maintenance by hand. Can change rows, not the schema.
--                        The website never uses it.
-- The assistant's login is in roles_chatbot.sql.
-- ============================================================================
BEGIN;

DO $$
DECLARE login text;
BEGIN
  FOREACH login IN ARRAY ARRAY['jobportal_app', 'jobportal_insights', 'jobportal_reporting', 'jobportal_admin'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = login) THEN
      EXECUTE format('CREATE ROLE %I LOGIN CONNECTION LIMIT 10', login);
    END IF;
    -- Start from nothing, including the default privileges the older script handed out
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', login);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', login);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', login);
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), login);
    EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', login);
  END LOOP;
END $$;

-- ── Website ───────────────────────────────────────────────────────────────
GRANT SELECT ON ALL TABLES IN SCHEMA public TO jobportal_app;
REVOKE SELECT ON "User" FROM jobportal_app;
GRANT SELECT (user_id, email, phone, status, created_at, role_id) ON "User" TO jobportal_app;   -- not password_hash
GRANT INSERT ON Audit_Log, Login_History TO jobportal_app;
GRANT USAGE ON SEQUENCE audit_log_audit_id_seq, login_history_log_id_seq TO jobportal_app;

-- ── Reports and Market Insights ───────────────────────────────────────────
GRANT SELECT ON v_job_facts, v_application_facts, v_job_skill_facts, v_job_funnel,
  v_skill_demand_supply, v_company_activity TO jobportal_insights;
ALTER ROLE jobportal_insights SET default_transaction_read_only = on;

-- ── Power BI ──────────────────────────────────────────────────────────────
GRANT SELECT ON v_active_jobs, v_hiring_funnel, v_candidate_skill_match, v_time_to_hire,
  v_application_pipeline, v_company_engagement,
  syn_job_list, syn_funnel, syn_skills, syn_tth, syn_pipeline, syn_engagement,
  v_job_facts, v_application_facts, v_job_skill_facts, v_job_funnel,
  v_skill_demand_supply, v_company_activity TO jobportal_reporting;
ALTER ROLE jobportal_reporting SET default_transaction_read_only = on;

-- ── Maintenance by hand ───────────────────────────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO jobportal_admin;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO jobportal_admin;

COMMIT;
