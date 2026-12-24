-- ============================================================================
-- Job Portal: two optional indexes, kept because they were measured
--     psql -d job_portal -f db/duckdb/performance_indexes.sql
-- The website never creates or drops an index. Nothing depends on this file.
--
-- Median EXPLAIN ANALYZE execution time of 31 runs, warm cache, PostgreSQL 17.12,
-- db/seed_realistic.sql (6,002 job views, 1,173 candidate skills):
--
--   SQL Playground query        before       after     added index
--   Hiring Funnel by Job        19.32 ms     1.59 ms   Job_View(job_id)          64 kB
--   Most In-Demand Skills        2.23 ms     1.01 ms   Candidate_Skill(skill_id) 32 kB
--
-- Both queries look the rows up once per job or skill, and read the whole table each time
-- without the index. Your times will differ; repeat the test in the Performance Lab.
-- Every index also makes inserts slightly slower, so other foreign keys were left alone.
--
-- Undo:  DROP INDEX IF EXISTS idx_job_view_job, idx_candidate_skill_skill;
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_job_view_job          ON Job_View(job_id);
CREATE INDEX IF NOT EXISTS idx_candidate_skill_skill ON Candidate_Skill(skill_id);
ANALYZE Job_View;
ANALYZE Candidate_Skill;
