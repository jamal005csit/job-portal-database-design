// Data Quality Monitor: a registry of read-only checks.
//
// `sql` lists the primary keys of the rows that break the rule, as one column named id. The runner
// counts them and keeps the first few ids as examples. Only ids ever leave this file: no names,
// contact details or text. Nothing here repairs data.
//
//   kind      business      a rule the requirements state but the schema does not enforce
//             schema        what the live catalog should contain according to db/duckdb/schema.sql
//             completeness  optional information that is useful to have; never an error
//   severity  error         the data contradicts a rule
//             warning       unusual or out of date; someone should look
//   basis     where the rule comes from (docs/requirements.md unless stated otherwise)
import { readFileSync } from 'node:fs';
import { readOnly } from './db.js';
import { RequestError } from './filters.js';

const CHECK_TIMEOUT_MS = 5000, SAMPLE = 5;

/** What db/duckdb/schema.sql creates. tests/data-quality.test.js compares these with a fresh database. */
export const EXPECTED = { tables: 84, primaryKeys: 84, foreignKeys: 140, uniques: 23, checks: 50 };
const EXPECTED_INDEXES = [...readFileSync(new URL('../db/duckdb/schema.sql', import.meta.url), 'utf8').matchAll(/^CREATE INDEX (\w+)/gm)].map(m => m[1]);

const check = (id, title, severity, tables, basis, fix, sql, extra = {}) => ({ id, title, kind: 'business', severity, tables, basis, fix, sql, ...extra });
const optional = (id, title, tables, basis, fix, sql) => check(id, title, 'warning', tables, basis, fix, sql, { kind: 'completeness' });
const schema = (id, title, severity, basis, fix, sql) => check(id, title, severity, ['catalog'], basis, fix, sql, { kind: 'schema' });

export const CHECKS = [
  // ── Schema: is the database the one the project defines? ─────────────────
  schema('base-tables', `${EXPECTED.tables} base tables exist`, 'error', 'db/duckdb/schema.sql', 'Compare the database with schema.sql.',
    `SELECT g AS id FROM (SELECT COUNT(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') t,
     generate_series(1, ABS(${EXPECTED.tables} - n)) g`),
  schema('foreign-keys', `${EXPECTED.foreignKeys} foreign keys exist and are validated`, 'error', 'NFR4: all foreign keys enforced. PostgreSQL then rejects orphans itself, so rows are not scanned for them.',
    'Recreate the missing key from schema.sql, or run ALTER TABLE … VALIDATE CONSTRAINT.',
    `SELECT g AS id FROM (SELECT COUNT(*) FILTER (WHERE convalidated)::int AS n FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace) t,
     generate_series(1, GREATEST(0, ${EXPECTED.foreignKeys} - n)) g`),
  schema('keys-and-uniques', `${EXPECTED.primaryKeys} primary keys and ${EXPECTED.uniques} unique constraints exist`, 'error', 'NFR4: unique constraints on business-critical combinations',
    'Recreate the missing constraint from schema.sql.',
    `SELECT g AS id FROM (SELECT COUNT(*)::int AS n FROM pg_constraint WHERE contype IN ('p', 'u') AND connamespace = 'public'::regnamespace) t,
     generate_series(1, GREATEST(0, ${EXPECTED.primaryKeys + EXPECTED.uniques} - n)) g`),
  schema('check-constraints', `${EXPECTED.checks} CHECK constraints exist`, 'warning', 'NFR4: CHECK constraints on enumerated values',
    'One missing is expected after loading db/seed_realistic.sql: it drops offer_expiry_date_check on purpose, because that rule compares with today\'s date and would reject older offers on every reload. More than one missing needs a look.',
    `SELECT g AS id FROM (SELECT COUNT(*)::int AS n FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace) t,
     generate_series(1, GREATEST(0, ${EXPECTED.checks} - n)) g`),
  schema('documented-indexes', `${EXPECTED_INDEXES.length} indexes from schema.sql exist`, 'warning', 'db/duckdb/schema.sql, "Indexes for common query patterns"', 'Run the CREATE INDEX line from schema.sql.',
    `SELECT row_number() OVER ()::int AS id FROM unnest(ARRAY[${EXPECTED_INDEXES.map(i => `'${i}'`)}]) AS e(name)
     WHERE NOT EXISTS (SELECT 1 FROM pg_indexes i WHERE i.schemaname = 'public' AND i.indexname = e.name)`),

  // ── Jobs ─────────────────────────────────────────────────────────────────
  check('salary-range', 'Minimum salary is above the maximum', 'error', ['Job_Posting'], 'FR3.1: jobs have a salary range', 'Correct salary_min or salary_max.',
    'SELECT job_id AS id FROM Job_Posting WHERE salary_min > salary_max'),
  check('published-past-deadline', 'Published, but the deadline has passed', 'warning', ['Job_Posting'], 'FR3.1 and the status list in the schema', 'Close the posting or extend its deadline.',
    `SELECT job_id AS id FROM Job_Posting WHERE status = 'published' AND deadline < CURRENT_DATE`),
  check('job-other-company', 'Recruiter or branch belongs to another company', 'error', ['Job_Posting', 'Recruiter', 'Branch'], 'FR9.2 and FR9.4: branches and recruiters belong to one company', 'Assign a recruiter and branch of the posting\'s own company.',
    `SELECT jp.job_id AS id FROM Job_Posting jp LEFT JOIN Recruiter r ON r.recruiter_id = jp.recruiter_id LEFT JOIN Branch b ON b.branch_id = jp.branch_id
     WHERE r.company_id <> jp.company_id OR b.company_id <> jp.company_id`),

  // ── Applications ─────────────────────────────────────────────────────────
  check('applied-before-posted', 'Application is older than the job posting', 'warning', ['Application', 'Job_Posting'], 'FR12.2: the funnel starts with the posting', 'Check applied_at, and whether the job was re-posted under the same id.',
    'SELECT a.application_id AS id FROM Application a JOIN Job_Posting j ON j.job_id = a.job_id WHERE a.applied_at < j.posted_date'),
  check('applied-after-deadline', 'Application arrived after the deadline', 'warning', ['Application', 'Job_Posting'], 'FR3.1: jobs may have a deadline', 'Confirm the late application was accepted on purpose.',
    'SELECT a.application_id AS id FROM Application a JOIN Job_Posting j ON j.job_id = a.job_id WHERE a.applied_at >= j.deadline + 1'),
  check('no-status-history', 'Application without any status history', 'error', ['Application', 'Application_Status_History'], 'FR4.3: full status history is recorded', 'Add the missing history rows from the audit log.',
    'SELECT a.application_id AS id FROM Application a WHERE NOT EXISTS (SELECT 1 FROM Application_Status_History h WHERE h.application_id = a.application_id)'),
  check('status-mismatch', 'Current status differs from the latest history entry', 'error', ['Application', 'Application_Status_History'], 'FR4.3', 'Find out which one is right, then add the missing change to the history.',
    `SELECT a.application_id AS id FROM Application a
     JOIN (SELECT DISTINCT ON (application_id) application_id, status_id FROM Application_Status_History ORDER BY application_id, changed_at DESC, history_id DESC) h ON h.application_id = a.application_id
     WHERE h.status_id <> a.status_id`),
  check('history-before-application', 'Status changed before the application existed', 'error', ['Application', 'Application_Status_History'], 'FR4.3', 'Correct changed_at or applied_at.',
    'SELECT DISTINCT a.application_id AS id FROM Application a JOIN Application_Status_History h ON h.application_id = a.application_id WHERE h.changed_at < a.applied_at'),
  check('rejected-without-reason', 'Rejected without a recorded reason', 'warning', ['Application', 'Rejection_Reason'], 'FR4.6: rejection reasons are recorded', 'Ask the recruiter to record the reason.',
    `SELECT a.application_id AS id FROM Application a JOIN Application_Status s ON s.status_id = a.status_id AND s.name = 'Rejected'
     WHERE NOT EXISTS (SELECT 1 FROM Rejection_Reason r WHERE r.application_id = a.application_id)`),
  check('other-candidates-resume', 'Resume belongs to a different candidate', 'error', ['Application', 'Resume'], 'FR4.1: candidates apply with their own resume', 'Attach one of the applicant\'s own resumes.',
    'SELECT a.application_id AS id FROM Application a JOIN Resume r ON r.resume_id = a.resume_id WHERE r.candidate_id <> a.candidate_id'),

  // ── Interviews ───────────────────────────────────────────────────────────
  check('interview-details', 'Scheduled interview without a time, or online without a link', 'error', ['Interview'], 'FR6.1: date/time, mode and meeting link', 'Add the time, and the meeting link for online interviews.',
    `SELECT interview_id AS id FROM Interview WHERE status = 'scheduled' AND (scheduled_at IS NULL OR (mode = 'online' AND meeting_link IS NULL))`),
  check('interview-no-branch', 'In-person interview without a branch', 'warning', ['Interview'], 'FR6.1: only online and phone interviews need no branch', 'Set the branch where the interview takes place.',
    `SELECT interview_id AS id FROM Interview WHERE mode = 'in_person' AND branch_id IS NULL AND status <> 'cancelled'`),
  check('interview-overdue', 'Still "scheduled" although the time has passed', 'warning', ['Interview'], 'FR6.5: interview status is tracked', 'Set the status to completed, no-show or cancelled.',
    `SELECT interview_id AS id FROM Interview WHERE status = 'scheduled' AND scheduled_at < CURRENT_TIMESTAMP`),
  check('interview-chain', 'Two follow-up rounds for the same interview, or a predecessor from another application', 'error', ['Interview'], 'FR6.6: at most one predecessor and one successor', 'Point previous_interview_id at the round directly before it.',
    `SELECT i.interview_id AS id FROM Interview i JOIN Interview p ON p.interview_id = i.previous_interview_id
     WHERE p.application_id <> i.application_id
        OR EXISTS (SELECT 1 FROM Interview x WHERE x.previous_interview_id = i.previous_interview_id AND x.interview_id <> i.interview_id)`),

  // ── Offers and contracts ─────────────────────────────────────────────────
  check('offer-overdue', 'Offer still "pending" after its expiry date', 'warning', ['Offer'], 'FR7.2: offer status is tracked', 'Set the status to expired, or extend the offer.',
    `SELECT offer_id AS id FROM Offer WHERE status = 'pending' AND expiry_date < CURRENT_DATE`),
  check('contract-without-acceptance', 'Contract for an offer that was not accepted', 'error', ['Employment_Contract', 'Offer'], 'FR7.3: contracts follow offer acceptance', 'Correct the offer status or withdraw the contract.',
    `SELECT ec.contract_id AS id FROM Employment_Contract ec JOIN Offer o ON o.offer_id = ec.offer_id WHERE o.status <> 'accepted'`),
  check('accepted-without-contract', 'Accepted offer without a contract', 'warning', ['Offer', 'Employment_Contract'], 'FR7.3', 'Generate the contract.',
    `SELECT o.offer_id AS id FROM Offer o WHERE o.status = 'accepted' AND NOT EXISTS (SELECT 1 FROM Employment_Contract ec WHERE ec.offer_id = o.offer_id)`),
  check('contract-unsigned', 'Contract created but not signed yet', 'warning', ['Employment_Contract'], 'FR7.3. These are not counted as hires.', 'Follow up on the signature.',
    'SELECT contract_id AS id FROM Employment_Contract WHERE signed_at IS NULL'),
  check('contract-dates', 'Contract ends before it starts, or was signed before the application', 'error', ['Employment_Contract', 'Application'], 'FR7.3 and FR12.2: time to hire cannot be negative', 'Correct the contract dates.',
    `SELECT ec.contract_id AS id FROM Employment_Contract ec JOIN Offer o ON o.offer_id = ec.offer_id JOIN Application a ON a.application_id = o.application_id
     WHERE ec.end_date < ec.start_date OR ec.signed_at < a.applied_at`),
  check('hired-mismatch', 'Status "Hired" and a signed contract do not agree', 'error', ['Application', 'Offer', 'Employment_Contract'], 'FR4.2 and FR7.3', 'Update the application status or complete the contract.',
    `SELECT a.application_id AS id FROM Application a JOIN Application_Status s ON s.status_id = a.status_id
     WHERE (s.name = 'Hired') <> EXISTS (SELECT 1 FROM Offer o JOIN Employment_Contract ec ON ec.offer_id = o.offer_id WHERE o.application_id = a.application_id AND ec.signed_at IS NOT NULL)`),

  // ── Profiles and companies ───────────────────────────────────────────────
  check('history-dates', 'Education or project ends before it starts', 'error', ['Education', 'Project'], 'FR2.2 and FR2.8. Work_Experience has a CHECK for this; these two tables do not.', 'Correct the start or end date.',
    `SELECT candidate_id AS id FROM Education WHERE end_date < start_date UNION ALL SELECT candidate_id FROM Project WHERE end_date < start_date`, { idLabel: 'candidate' }),
  check('current-job-ended', 'Marked as current job but has an end date', 'warning', ['Work_Experience'], 'FR2.3: current position tracking', 'Clear is_current or the end date.',
    'SELECT experience_id AS id FROM Work_Experience WHERE is_current AND end_date IS NOT NULL'),
  check('several-primary-resumes', 'More than one primary resume', 'error', ['Resume'], 'FR2.7: one resume is primary', 'Keep one resume marked as primary.',
    'SELECT candidate_id AS id FROM Resume WHERE is_primary GROUP BY candidate_id HAVING COUNT(*) > 1', { idLabel: 'candidate' }),
  check('duplicate-login', 'Same login email with different upper/lower case', 'error', ['User'], 'FR1.1 and UNIQUE("User".email), which is case-sensitive', 'Merge the accounts.',
    `SELECT user_id AS id FROM (SELECT user_id, COUNT(*) OVER (PARTITION BY LOWER(email)) AS n FROM "User") u WHERE n > 1`),
  check('subscription-overdue', 'Subscription still "active" after its end date', 'warning', ['Company_Subscription'], 'FR11.2', 'Renew it or set the status to expired.',
    `SELECT subscription_id AS id FROM Company_Subscription WHERE (status = 'active' AND end_date < CURRENT_DATE) OR end_date < start_date`),
  check('verification-unsigned', 'Approved company without a verifier or date', 'warning', ['Company_Verification'], 'FR9.8: verification needs admin approval', 'Record who approved it and when.',
    `SELECT verification_id AS id FROM Company_Verification WHERE status = 'approved' AND (verified_by IS NULL OR verified_at IS NULL)`),

  // ── Completeness ─────────────────────────────────────────────────────────
  optional('candidate-no-resume', 'Candidate without a resume', ['Candidate', 'Resume'], 'FR4.1: a resume is optional', 'Suggest uploading one.',
    'SELECT c.candidate_id AS id FROM Candidate c WHERE NOT EXISTS (SELECT 1 FROM Resume r WHERE r.candidate_id = c.candidate_id)'),
  optional('candidate-no-skills', 'Candidate without any skill', ['Candidate', 'Candidate_Skill'], 'FR2.4. Skill matching ignores these candidates.', 'Suggest adding skills.',
    'SELECT c.candidate_id AS id FROM Candidate c WHERE NOT EXISTS (SELECT 1 FROM Candidate_Skill s WHERE s.candidate_id = c.candidate_id)'),
  optional('job-no-skills', 'Published job without any skill', ['Job_Posting', 'Job_Skill'], 'FR3.3', 'Add the required and preferred skills.',
    `SELECT j.job_id AS id FROM Job_Posting j WHERE j.status = 'published' AND NOT EXISTS (SELECT 1 FROM Job_Skill s WHERE s.job_id = j.job_id)`),
  optional('job-incomplete', 'Published job without category, type, level or salary', ['Job_Posting'], 'FR3.2: these are optional. Such jobs show as "Not specified" in reports.', 'Fill in the missing fields.',
    `SELECT job_id AS id FROM Job_Posting WHERE status = 'published' AND (category_id IS NULL OR type_id IS NULL OR level_id IS NULL OR salary_min IS NULL OR salary_max IS NULL)`),
  optional('company-incomplete', 'Company without industry or description', ['Company'], 'FR9.1: company profile', 'Complete the company profile.',
    'SELECT company_id AS id FROM Company WHERE industry_id IS NULL OR description IS NULL'),
];

const describe = ({ sql, ...rest }) => rest;
export const checkCatalog = () => CHECKS.map(describe);

// Latest result per check, in memory. Lost on restart, and shown as "not run yet".
const results = new Map();
let lastFullScan = null;

/** Counts of the results we have. `failed` checks could not run and are never counted as passed. */
export function summarize(list) {
  const count = status => list.filter(r => r.status === status).length;
  return { passed: count('passed'), warnings: count('warning'), errors: count('error'), failed: count('failed'), notRun: CHECKS.length - list.length };
}
export const qualitySummary = () => ({ lastFullScan, summary: summarize([...results.values()]), results: Object.fromEntries(results), checks: checkCatalog() });

async function runOne(c) {
  const t0 = performance.now(), at = new Date().toISOString();
  try {
    const row = await readOnly(async query => (await query(
      `WITH bad AS (${c.sql}) SELECT COUNT(*)::int AS affected, ARRAY(SELECT id FROM bad ORDER BY id LIMIT ${SAMPLE}) AS examples FROM bad`)).rows[0], { timeoutMs: CHECK_TIMEOUT_MS });
    return { status: row.affected ? c.severity : 'passed', affected: row.affected, examples: c.kind === 'schema' ? [] : row.examples, at, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    if (!/^[0-9A-Z]{5}$/.test(e.code || '') || /^(08|57P|28)/.test(e.code)) throw e;   // no connection: the whole scan is unavailable
    console.error(`[quality] check ${c.id} failed:`, e.code, e.message);
    return { status: 'failed', affected: null, examples: [], at, ms: Math.round(performance.now() - t0) };
  }
}

/** Runs one check, or all of them when no id is given. */
export async function runChecks(id) {
  const selected = id === undefined ? CHECKS : CHECKS.filter(c => c.id === id);
  if (!selected.length) throw new RequestError('Unknown check.', 404);
  for (const c of selected) results.set(c.id, await runOne(c));
  if (id === undefined) lastFullScan = new Date().toISOString();
  return qualitySummary();
}
