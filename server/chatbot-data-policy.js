// What the NL2SQL assistant may read, per role. This is an ALLOWLIST: a table or
// column that is not written here does not exist as far as the assistant is
// concerned, including anything added to the database later.
//
// Left out for every role on purpose:
//   • contact details:  "User".email / phone, Reference.*, Address.street / postal_code
//   • credentials:      "User".password_hash
//   • private profile:  birth_date, gender, resumes, cover letters, background checks
//   • private text:     messages, notes, answers, feedback, tickets, audit and login logs
// Regular users only type a display name to get in, so they are treated as
// anonymous: they get analytics, never a person's name or pay.
import { ROLES } from './auth.js';

const USER_TABLES = {
  // Lookup & location
  country: 'country_id name iso_code',
  city: 'city_id country_id name',
  address: 'address_id city_id',
  currency: 'currency_id code symbol name',
  language: 'language_id name iso_code',
  industry: 'industry_id name parent_industry_id',
  employment_type: 'type_id name',
  experience_level: 'level_id name min_years max_years',
  role: 'role_id name',
  degree_level: 'degree_level_id name',
  certification: 'certification_id name issuing_organization',
  institution: 'institution_id name city_id type',
  skill_category: 'category_id name parent_category_id',
  skill: 'skill_id name category_id',
  benefit: 'benefit_id name description',
  tag: 'tag_id name',

  // Companies
  company: 'company_id name industry_id size website description founded_year parent_company_id',
  branch: 'branch_id company_id address_id name is_headquarters',
  department: 'department_id company_id name parent_department_id',
  company_benefit: 'company_id benefit_id',
  company_review: 'review_id company_id rating created_at',
  recruiter: 'recruiter_id company_id department_id job_title',

  // Jobs
  job_category: 'category_id name parent_category_id',
  job_posting: 'job_id company_id recruiter_id branch_id category_id type_id level_id currency_id title description salary_min salary_max vacancies posted_date deadline status reposted_from_job_id',
  job_skill: 'job_id skill_id is_required min_proficiency',
  job_benefit: 'job_id benefit_id',
  job_tag: 'job_id tag_id',
  job_view: 'view_id job_id viewed_at',

  // People, by id only
  user: 'user_id status created_at role_id',
  candidate: 'candidate_id address_id nationality_id availability_date',
  candidate_skill: 'candidate_id skill_id proficiency years_of_experience',
  candidate_certification: 'candidate_id certification_id issue_date expiry_date',
  candidate_language: 'candidate_id language_id proficiency_level',
  education: 'education_id candidate_id institution_id degree_level_id field_of_study start_date end_date',
  follow_company: 'candidate_id company_id followed_at',
  saved_job: 'candidate_id job_id saved_at',

  // Hiring pipeline
  application_status: 'status_id name sort_order',
  application_source: 'source_id name',
  application: 'application_id job_id candidate_id status_id source_id applied_at previous_application_id',
  application_status_history: 'history_id application_id status_id changed_at',
  interview_round: 'round_id name round_order',
  interview: 'interview_id application_id round_id scheduled_at mode branch_id status previous_interview_id',
  offer: 'offer_id application_id currency_id start_date expiry_date status',
  employment_contract: 'contract_id offer_id contract_type start_date end_date signed_at',

  // Content & plans
  career_article: 'article_id title category published_at',
  subscription_plan: 'plan_id name price currency_id duration_days max_job_posts',
};

/** Added on top of USER_TABLES for administrators. Still no contact details or secrets. */
const ADMIN_EXTRA = {
  candidate: 'first_name last_name headline expected_salary',
  recruiter: 'mentor_id supervisor_id',
  work_experience: 'experience_id candidate_id company_name job_title start_date end_date is_current',
  education: 'gpa',
  company_review: 'candidate_id title',
  company_verification: 'verification_id company_id status verified_at',
  talent_pool: 'pool_id company_id name description',
  talent_pool_candidate: 'pool_id candidate_id added_at',
  job_view: 'candidate_id',
  job_report: 'report_id job_id status',
  referral: 'referral_id referrer_id referred_id job_id status created_at',
  offer: 'offered_salary issued_by',
  interview_panel: 'interview_id recruiter_id panel_role',
  interview_feedback: 'feedback_id interview_id recruiter_id rating recommendation',
  assessment_template: 'assessment_id company_id assessment_title duration_minutes total_marks passing_score created_at is_active',
  candidate_assessment_attempt: 'attempt_id assessment_id application_id started_at submitted_at attempt_status attempt_number',
  assessment_result: 'result_id attempt_id total_score percentage passed evaluated_at evaluation_status',
  support_ticket: 'ticket_id user_id assigned_admin_id status priority created_at',
  company_subscription: 'subscription_id company_id plan_id start_date end_date status',
  payment: 'payment_id subscription_id amount method paid_at',
  invoice: 'invoice_id payment_id issued_at tax_amount',
};

const split = tables => Object.fromEntries(Object.entries(tables).map(([t, cols]) => [t, cols.split(' ')]));
const merge = (a, b) => {
  const out = { ...a };
  for (const [t, cols] of Object.entries(b)) out[t] = [...(out[t] || []), ...cols];
  return out;
};
const user = split(USER_TABLES);

/** role → { lower-case table name: [column, …] } */
export const CHATBOT_POLICY = Object.freeze({
  [ROLES.USER]: user,
  [ROLES.ADMIN]: merge(user, split(ADMIN_EXTRA)),
});

/** Never sent to a browser by any endpoint, for any role. */
export const SECRET_COLUMNS = new Set(['password_hash']);

const quote = name => `"${name.replace(/"/g, '""')}"`;

/**
 * Combines the policy for one role with the live schema.
 * `schema` is [{ table, columns: [{ name, type, pk, ref: { table, column } | null }] }].
 *   tables     – Map: real table name → visible column names
 *   restricted – tables and columns that exist but this role may not use
 *   digest     – the only schema text the LLM ever sees
 */
export function buildAccess(role, schema) {
  const policy = CHATBOT_POLICY[role];
  if (!policy) throw new Error(`No chatbot policy for role "${role}"`);

  const tables = new Map(), restrictedTables = new Set(), hidden = new Set(), shown = new Set();
  for (const t of schema) {
    const allowed = policy[t.table.toLowerCase()] || [];
    const visible = t.columns.filter(c => allowed.includes(c.name));
    if (visible.length) tables.set(t.table, visible.map(c => c.name));
    else restrictedTables.add(t.table);
    for (const c of t.columns) (visible.includes(c) ? shown : hidden).add(c.name);
  }
  // A name such as "status" can be hidden in one table and fine in another; only
  // names this role can see nowhere count as restricted.
  const restrictedColumns = new Set([...hidden].filter(c => !shown.has(c)));

  const digest = schema.filter(t => tables.has(t.table)).map(t => {
    const cols = t.columns.filter(c => tables.get(t.table).includes(c.name)).map(c => {
      const ref = c.ref && tables.get(c.ref.table)?.includes(c.ref.column) ? ` → ${c.ref.table}.${c.ref.column}` : '';
      return `${c.name} ${c.type}${c.pk ? ' PK' : ''}${ref}`;
    });
    return `-- ${/^[a-z_][a-z0-9_]*$/.test(t.table) ? t.table : quote(t.table)}(${cols.join(', ')})`;
  }).join('\n');

  return { role, tables, restrictedTables, restrictedColumns, digest };
}

/** Column grants for the assistant's own database login (see db/duckdb/roles_chatbot.sql). */
export function grantStatements() {
  return Object.entries(CHATBOT_POLICY[ROLES.ADMIN]).map(([t, cols]) =>
    `GRANT SELECT (${cols.join(', ')}) ON ${t === 'user' ? '"User"' : t} TO jobportal_chatbot;`).join('\n');
}
