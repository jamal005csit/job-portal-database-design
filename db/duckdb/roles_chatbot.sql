-- ============================================================================
-- Job Portal: database login used only by the NL2SQL assistant
-- Run after schema.sql, as the database owner, connected to the job portal database:
--     psql -d job_portal -f db/duckdb/roles_chatbot.sql
-- then choose a password (psql asks for it; it is not stored in this file):
--     psql -d job_portal -c "\password jobportal_chatbot"
-- and set CHATBOT_DATABASE_URL in .env. Safe to run again.
--
-- The grants list single columns, so PostgreSQL itself refuses phone, email,
-- password_hash and anything else missing here. They mirror the admin list in
-- server/chatbot-data-policy.js; npm test fails if the two drift apart.
-- ============================================================================
BEGIN;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jobportal_chatbot') THEN
    CREATE ROLE jobportal_chatbot LOGIN CONNECTION LIMIT 5;
  END IF;
END $$;
ALTER ROLE jobportal_chatbot SET default_transaction_read_only = on;
ALTER ROLE jobportal_chatbot SET statement_timeout = '8s';

-- Start from nothing, so a column removed from the policy also loses its grant.
DROP OWNED BY jobportal_chatbot;
GRANT USAGE ON SCHEMA public TO jobportal_chatbot;

GRANT SELECT (country_id, name, iso_code) ON country TO jobportal_chatbot;
GRANT SELECT (city_id, country_id, name) ON city TO jobportal_chatbot;
GRANT SELECT (address_id, city_id) ON address TO jobportal_chatbot;
GRANT SELECT (currency_id, code, symbol, name) ON currency TO jobportal_chatbot;
GRANT SELECT (language_id, name, iso_code) ON language TO jobportal_chatbot;
GRANT SELECT (industry_id, name, parent_industry_id) ON industry TO jobportal_chatbot;
GRANT SELECT (type_id, name) ON employment_type TO jobportal_chatbot;
GRANT SELECT (level_id, name, min_years, max_years) ON experience_level TO jobportal_chatbot;
GRANT SELECT (role_id, name) ON role TO jobportal_chatbot;
GRANT SELECT (degree_level_id, name) ON degree_level TO jobportal_chatbot;
GRANT SELECT (certification_id, name, issuing_organization) ON certification TO jobportal_chatbot;
GRANT SELECT (institution_id, name, city_id, type) ON institution TO jobportal_chatbot;
GRANT SELECT (category_id, name, parent_category_id) ON skill_category TO jobportal_chatbot;
GRANT SELECT (skill_id, name, category_id) ON skill TO jobportal_chatbot;
GRANT SELECT (benefit_id, name, description) ON benefit TO jobportal_chatbot;
GRANT SELECT (tag_id, name) ON tag TO jobportal_chatbot;
GRANT SELECT (company_id, name, industry_id, size, website, description, founded_year, parent_company_id) ON company TO jobportal_chatbot;
GRANT SELECT (branch_id, company_id, address_id, name, is_headquarters) ON branch TO jobportal_chatbot;
GRANT SELECT (department_id, company_id, name, parent_department_id) ON department TO jobportal_chatbot;
GRANT SELECT (company_id, benefit_id) ON company_benefit TO jobportal_chatbot;
GRANT SELECT (review_id, company_id, rating, created_at, candidate_id, title) ON company_review TO jobportal_chatbot;
GRANT SELECT (recruiter_id, company_id, department_id, job_title, mentor_id, supervisor_id) ON recruiter TO jobportal_chatbot;
GRANT SELECT (category_id, name, parent_category_id) ON job_category TO jobportal_chatbot;
GRANT SELECT (job_id, company_id, recruiter_id, branch_id, category_id, type_id, level_id, currency_id, title, description, salary_min, salary_max, vacancies, posted_date, deadline, status, reposted_from_job_id) ON job_posting TO jobportal_chatbot;
GRANT SELECT (job_id, skill_id, is_required, min_proficiency) ON job_skill TO jobportal_chatbot;
GRANT SELECT (job_id, benefit_id) ON job_benefit TO jobportal_chatbot;
GRANT SELECT (job_id, tag_id) ON job_tag TO jobportal_chatbot;
GRANT SELECT (view_id, job_id, viewed_at, candidate_id) ON job_view TO jobportal_chatbot;
GRANT SELECT (user_id, status, created_at, role_id) ON "User" TO jobportal_chatbot;
GRANT SELECT (candidate_id, address_id, nationality_id, availability_date, first_name, last_name, headline, expected_salary) ON candidate TO jobportal_chatbot;
GRANT SELECT (candidate_id, skill_id, proficiency, years_of_experience) ON candidate_skill TO jobportal_chatbot;
GRANT SELECT (candidate_id, certification_id, issue_date, expiry_date) ON candidate_certification TO jobportal_chatbot;
GRANT SELECT (candidate_id, language_id, proficiency_level) ON candidate_language TO jobportal_chatbot;
GRANT SELECT (education_id, candidate_id, institution_id, degree_level_id, field_of_study, start_date, end_date, gpa) ON education TO jobportal_chatbot;
GRANT SELECT (candidate_id, company_id, followed_at) ON follow_company TO jobportal_chatbot;
GRANT SELECT (candidate_id, job_id, saved_at) ON saved_job TO jobportal_chatbot;
GRANT SELECT (status_id, name, sort_order) ON application_status TO jobportal_chatbot;
GRANT SELECT (source_id, name) ON application_source TO jobportal_chatbot;
GRANT SELECT (application_id, job_id, candidate_id, status_id, source_id, applied_at, previous_application_id) ON application TO jobportal_chatbot;
GRANT SELECT (history_id, application_id, status_id, changed_at) ON application_status_history TO jobportal_chatbot;
GRANT SELECT (round_id, name, round_order) ON interview_round TO jobportal_chatbot;
GRANT SELECT (interview_id, application_id, round_id, scheduled_at, mode, branch_id, status, previous_interview_id) ON interview TO jobportal_chatbot;
GRANT SELECT (offer_id, application_id, currency_id, start_date, expiry_date, status, offered_salary, issued_by) ON offer TO jobportal_chatbot;
GRANT SELECT (contract_id, offer_id, contract_type, start_date, end_date, signed_at) ON employment_contract TO jobportal_chatbot;
GRANT SELECT (article_id, title, category, published_at) ON career_article TO jobportal_chatbot;
GRANT SELECT (plan_id, name, price, currency_id, duration_days, max_job_posts) ON subscription_plan TO jobportal_chatbot;
GRANT SELECT (experience_id, candidate_id, company_name, job_title, start_date, end_date, is_current) ON work_experience TO jobportal_chatbot;
GRANT SELECT (verification_id, company_id, status, verified_at) ON company_verification TO jobportal_chatbot;
GRANT SELECT (pool_id, company_id, name, description) ON talent_pool TO jobportal_chatbot;
GRANT SELECT (pool_id, candidate_id, added_at) ON talent_pool_candidate TO jobportal_chatbot;
GRANT SELECT (report_id, job_id, status) ON job_report TO jobportal_chatbot;
GRANT SELECT (referral_id, referrer_id, referred_id, job_id, status, created_at) ON referral TO jobportal_chatbot;
GRANT SELECT (interview_id, recruiter_id, panel_role) ON interview_panel TO jobportal_chatbot;
GRANT SELECT (feedback_id, interview_id, recruiter_id, rating, recommendation) ON interview_feedback TO jobportal_chatbot;
GRANT SELECT (assessment_id, company_id, assessment_title, duration_minutes, total_marks, passing_score, created_at, is_active) ON assessment_template TO jobportal_chatbot;
GRANT SELECT (attempt_id, assessment_id, application_id, started_at, submitted_at, attempt_status, attempt_number) ON candidate_assessment_attempt TO jobportal_chatbot;
GRANT SELECT (result_id, attempt_id, total_score, percentage, passed, evaluated_at, evaluation_status) ON assessment_result TO jobportal_chatbot;
GRANT SELECT (ticket_id, user_id, assigned_admin_id, status, priority, created_at) ON support_ticket TO jobportal_chatbot;
GRANT SELECT (subscription_id, company_id, plan_id, start_date, end_date, status) ON company_subscription TO jobportal_chatbot;
GRANT SELECT (payment_id, subscription_id, amount, method, paid_at) ON payment TO jobportal_chatbot;
GRANT SELECT (invoice_id, payment_id, issued_at, tax_amount) ON invoice TO jobportal_chatbot;

COMMIT;
