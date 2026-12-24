-- ============================================================================
-- JOB PORTAL & RECRUITMENT SYSTEM — TEAM DISCUSSION VERSION
-- Source: db/duckdb/schema.sql (PostgreSQL DDL; original SQL preserved)
--
-- SPEAKING ORDER:
-- 1. Hana Selim       | Reference Data + Users & Access
-- 2. Menna            | Company & Employer
-- 3. Rahma            | Jobs
-- 4. Jamal            | Candidate Profile
-- 5. Esraa            | Application & Hiring Pipeline
-- 6. Sondos           | Assessment + Billing
-- 7. Ibrahim Salama   | Interviews & Offers + Communication, Content & Support
--
-- HOW TO USE THIS FILE DURING THE DISCUSSION:
-- Each CREATE TABLE / ALTER TABLE statement is tagged with the teammate
-- responsible for explaining that database object. Keep the original SQL
-- execution order: it follows foreign-key dependencies and should not be
-- rearranged just to match the speaking order.
--
-- Each teammate explains their assigned objects across: ERD, Mapping,
-- Relational Algebra, Normalization, SQL implementation, and SQL queries
-- with outputs. This file contains the schema/DDL; query examples and outputs
-- remain in the separate SQL Queries with Outputs deliverable.
-- ============================================================================

-- ============================================================================
-- Job Portal & Recruitment System — PostgreSQL DDL
-- 84 tables (71 core + 13 junction). Run in order on an empty database:
--     psql -d job_portal -f db/schema.sql
-- Circular FK dependencies (e.g. Job_Alert → Job_Category created later)
-- are resolved with ALTER TABLE at the end.
-- ============================================================================
BEGIN;

-- ============================================================================
-- B. Lookup & Location                                          (8 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Country
CREATE TABLE Country (
  country_id   serial PRIMARY KEY,
  name         varchar(100) NOT NULL,
  iso_code     char(2),
  phone_code   varchar(10)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: City
CREATE TABLE City (
  city_id      serial PRIMARY KEY,
  country_id   int NOT NULL REFERENCES Country(country_id),
  name         varchar(100) NOT NULL
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Address
CREATE TABLE Address (
  address_id   serial PRIMARY KEY,
  city_id      int NOT NULL REFERENCES City(city_id),
  street       varchar(255) NOT NULL,
  postal_code  varchar(20)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Currency
CREATE TABLE Currency (
  currency_id  serial PRIMARY KEY,
  code         char(3) NOT NULL UNIQUE,
  symbol       varchar(10),
  name         varchar(100) NOT NULL
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Language
CREATE TABLE Language (
  language_id  serial PRIMARY KEY,
  name         varchar(100) NOT NULL,
  iso_code     char(2)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Industry
CREATE TABLE Industry (
  industry_id        serial PRIMARY KEY,
  name               varchar(150) NOT NULL UNIQUE,
  parent_industry_id int REFERENCES Industry(industry_id)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Employment_Type
CREATE TABLE Employment_Type (
  type_id   serial PRIMARY KEY,
  name      varchar(50) NOT NULL UNIQUE
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Experience_Level
CREATE TABLE Experience_Level (
  level_id    serial PRIMARY KEY,
  name        varchar(50) NOT NULL,
  min_years   int CHECK (min_years >= 0),
  max_years   int
);

-- ============================================================================
-- A. Users & Access                                             (8 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Role
CREATE TABLE Role (
  role_id          serial PRIMARY KEY,
  name             varchar(50) NOT NULL UNIQUE,
  description      text,
  parent_role_id   int REFERENCES Role(role_id)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Permission
CREATE TABLE Permission (
  permission_id serial PRIMARY KEY,
  name          varchar(100) NOT NULL UNIQUE,
  description   text
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: User
CREATE TABLE "User" (
  user_id        serial PRIMARY KEY,
  email          varchar(255) NOT NULL UNIQUE,
  password_hash  varchar(255) NOT NULL,
  phone          varchar(25),
  status         varchar(20) NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','pending','suspended','deactivated')),
  created_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  role_id        int REFERENCES Role(role_id)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Role_Permission
CREATE TABLE Role_Permission (
  role_id        int NOT NULL REFERENCES Role(role_id),
  permission_id  int NOT NULL REFERENCES Permission(permission_id),
  granted_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id, permission_id)
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Admin
CREATE TABLE Admin (
  admin_id      int PRIMARY KEY REFERENCES "User"(user_id),
  department    varchar(100),
  access_level  varchar(20) NOT NULL DEFAULT 'standard'
                CHECK (access_level IN ('standard','senior','super'))
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Login_History
CREATE TABLE Login_History (
  log_id      serial PRIMARY KEY,
  user_id     int NOT NULL REFERENCES "User"(user_id),
  ip_address  varchar(45),
  device      varchar(255),
  login_time  timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Notification
CREATE TABLE Notification (
  notification_id serial PRIMARY KEY,
  user_id     int NOT NULL REFERENCES "User"(user_id),
  type        varchar(50) NOT NULL,
  message     text NOT NULL,
  is_read     boolean NOT NULL DEFAULT FALSE,
  created_at  timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Hana Selim | TABLE: Audit_Log
CREATE TABLE Audit_Log (
  audit_id    serial PRIMARY KEY,
  user_id     int NOT NULL REFERENCES "User"(user_id),
  action      varchar(50) NOT NULL,
  table_name  varchar(100) NOT NULL,
  record_id   int,
  occurred_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- D. Company / Employer                                        (10 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Menna | TABLE: Company
CREATE TABLE Company (
  company_id        serial PRIMARY KEY,
  name              varchar(150) NOT NULL UNIQUE,   -- verification 
  industry_id       int REFERENCES Industry(industry_id),   -- FK
  size              varchar(20) CHECK (size IN ('1-10','11-50','51-200','201-1000','1001-5000','5000+')), -- number of employees 
  website           varchar(255),
  logo              varchar(255),
  description       text,    -- larger char size
  founded_year      int CHECK (founded_year >= 1800),
  parent_company_id int REFERENCES Company(company_id)  -- recursive relationship (unary) FK
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Branch
CREATE TABLE Branch (
  branch_id       serial PRIMARY KEY,
  company_id      int NOT NULL REFERENCES Company(company_id),
  address_id      int NOT NULL REFERENCES Address(address_id),
  name            varchar(150),
  is_headquarters boolean NOT NULL DEFAULT FALSE
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Department
CREATE TABLE Department (
  department_id        serial PRIMARY KEY,
  company_id           int NOT NULL REFERENCES Company(company_id),
  name                 varchar(150) NOT NULL,
  parent_department_id int REFERENCES Department(department_id)   -- self refrencing FK
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Recruiter
CREATE TABLE Recruiter (
  recruiter_id   int PRIMARY KEY REFERENCES "User"(user_id),   -- PK & FK (ISA Relationship), "User" because it's predefined in SQL
  company_id     int NOT NULL REFERENCES Company(company_id),
  department_id  int REFERENCES Department(department_id),
  job_title      varchar(150),
  mentor_id      int REFERENCES Recruiter(recruiter_id),
  supervisor_id  int REFERENCES Recruiter(recruiter_id)
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Benefit
CREATE TABLE Benefit (
  benefit_id  serial PRIMARY KEY,   -- serial for auto-incrementing integer
  name        varchar(150) NOT NULL,
  description text
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Company_Benefit
CREATE TABLE Company_Benefit (      -- Junction table M_to_M
  company_id int NOT NULL REFERENCES Company(company_id),
  benefit_id int NOT NULL REFERENCES Benefit(benefit_id),
  PRIMARY KEY (company_id, benefit_id)
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Company_Review
CREATE TABLE Company_Review (
  review_id    serial PRIMARY KEY,
  company_id   int NOT NULL REFERENCES Company(company_id),
  candidate_id int NOT NULL,
  rating       int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title        varchar(255),
  comment      text,
  created_at   timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Company_Verification
CREATE TABLE Company_Verification (
  verification_id serial PRIMARY KEY,
  company_id      int NOT NULL REFERENCES Company(company_id),
  document_path   varchar(255) NOT NULL,
  status          varchar(20) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','rejected')),
  verified_by     int REFERENCES Admin(admin_id),
  verified_at     timestamp
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Talent_Pool
CREATE TABLE Talent_Pool (
  pool_id      serial PRIMARY KEY,
  company_id   int NOT NULL REFERENCES Company(company_id),
  name         varchar(150) NOT NULL,
  description  text,
  created_by   int REFERENCES Recruiter(recruiter_id)
);

-- >>> DISCUSSION OWNER: Menna | TABLE: Talent_Pool_Candidate
CREATE TABLE Talent_Pool_Candidate (  -- to store candidates in the pool
  pool_id      int NOT NULL REFERENCES Talent_Pool(pool_id),
  candidate_id int NOT NULL,
  added_by     int REFERENCES Recruiter(recruiter_id),
  added_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pool_id, candidate_id)
);

-- ============================================================================
-- E. Jobs                                                     ( 9 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Category
CREATE TABLE Job_Category (
  category_id        serial PRIMARY KEY,
  name               varchar(100) NOT NULL,
  parent_category_id int REFERENCES Job_Category(category_id)
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Posting
CREATE TABLE Job_Posting (
  job_id               serial PRIMARY KEY,
  company_id           int NOT NULL REFERENCES Company(company_id),
  recruiter_id         int REFERENCES Recruiter(recruiter_id),
  branch_id            int REFERENCES Branch(branch_id),
  category_id          int REFERENCES Job_Category(category_id),
  type_id              int REFERENCES Employment_Type(type_id),
  level_id             int REFERENCES Experience_Level(level_id),
  currency_id          int REFERENCES Currency(currency_id),
  title                varchar(255) NOT NULL,
  description          text,
  salary_min           decimal(12,2),
  salary_max           decimal(12,2),
  vacancies            int CHECK (vacancies > 0),
  posted_date          date NOT NULL DEFAULT CURRENT_DATE,
  deadline             date,
  status               varchar(20) NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft','published','paused','closed','filled')),
  reposted_from_job_id int REFERENCES Job_Posting(job_id),
  CHECK (deadline IS NULL OR deadline >= posted_date)
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Skill
CREATE TABLE Job_Skill (
  job_id          int NOT NULL REFERENCES Job_Posting(job_id),
  skill_id        int NOT NULL,
  is_required     boolean NOT NULL DEFAULT TRUE,
  min_proficiency int CHECK (min_proficiency BETWEEN 1 AND 5),
  PRIMARY KEY (job_id, skill_id)
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Benefit
CREATE TABLE Job_Benefit (
  job_id     int NOT NULL REFERENCES Job_Posting(job_id),
  benefit_id int NOT NULL REFERENCES Benefit(benefit_id),
  PRIMARY KEY (job_id, benefit_id)
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Question
CREATE TABLE Job_Question (
  question_id  serial PRIMARY KEY,
  job_id       int NOT NULL REFERENCES Job_Posting(job_id),
  question_text text NOT NULL,
  question_type varchar(20) NOT NULL DEFAULT 'text'
               CHECK (question_type IN ('text','textarea','yesno','multiple_choice')),
  is_required  boolean NOT NULL DEFAULT TRUE
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Tag
CREATE TABLE Tag (
  tag_id  serial PRIMARY KEY,
  name    varchar(50) NOT NULL UNIQUE
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Tag
CREATE TABLE Job_Tag (
  job_id int NOT NULL REFERENCES Job_Posting(job_id),
  tag_id int NOT NULL REFERENCES Tag(tag_id),
  PRIMARY KEY (job_id, tag_id)
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_View
CREATE TABLE Job_View (
  view_id      serial PRIMARY KEY,
  job_id       int NOT NULL REFERENCES Job_Posting(job_id),
  candidate_id int NOT NULL,
  viewed_at    timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Rahma | TABLE: Job_Report
CREATE TABLE Job_Report (
  report_id   serial PRIMARY KEY,
  job_id      int NOT NULL REFERENCES Job_Posting(job_id),
  reporter_id int NOT NULL REFERENCES "User"(user_id),
  reason      text NOT NULL,
  status      varchar(20) NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','investigating','resolved','dismissed')),
  reviewed_by int REFERENCES Admin(admin_id)
);

-- ============================================================================
-- C. Candidate Profile  (depends on D/E: Company, Job_Category, Job_Posting)
--                          (18 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Jamal | TABLE: Degree_Level
CREATE TABLE Degree_Level (
  degree_level_id serial PRIMARY KEY,
  name            varchar(50) NOT NULL UNIQUE
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Certification
CREATE TABLE Certification (
  certification_id  serial PRIMARY KEY,
  name              varchar(150) NOT NULL,
  issuing_organization varchar(150)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Candidate
CREATE TABLE Candidate (
  candidate_id        int PRIMARY KEY REFERENCES "User"(user_id),
  first_name          varchar(100) NOT NULL,
  last_name           varchar(100) NOT NULL,
  birth_date          date,
  gender              varchar(20) CHECK (gender IN ('male','female','other','undisclosed')),
  headline            varchar(255),
  summary             text,
  expected_salary     decimal(12,2),
  availability_date   date,
  address_id          int REFERENCES Address(address_id),
  nationality_id      int REFERENCES Country(country_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Institution
CREATE TABLE Institution (
  institution_id serial PRIMARY KEY,
  name           varchar(150) NOT NULL,
  city_id        int REFERENCES City(city_id),
  type           varchar(20) CHECK (type IN ('university','college','vocational','online'))
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Education
CREATE TABLE Education (
  education_id     serial PRIMARY KEY,
  candidate_id     int NOT NULL REFERENCES Candidate(candidate_id),
  institution_id   int NOT NULL REFERENCES Institution(institution_id),
  degree_level_id  int NOT NULL REFERENCES Degree_Level(degree_level_id),
  field_of_study   varchar(150) NOT NULL,
  start_date       date,
  end_date         date,
  gpa              decimal(4,2) CHECK (gpa >= 0 AND gpa <= 4)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Work_Experience
CREATE TABLE Work_Experience (
  experience_id  serial PRIMARY KEY,
  candidate_id   int NOT NULL REFERENCES Candidate(candidate_id),
  company_name   varchar(150) NOT NULL,
  job_title      varchar(150) NOT NULL,
  start_date     date,
  end_date       date,
  description    text,
  is_current     boolean NOT NULL DEFAULT FALSE,
  CHECK (end_date IS NULL OR end_date >= start_date)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Skill_Category
CREATE TABLE Skill_Category (
  category_id        serial PRIMARY KEY,
  name               varchar(100) NOT NULL,
  parent_category_id int REFERENCES Skill_Category(category_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Skill
CREATE TABLE Skill (
  skill_id     serial PRIMARY KEY,
  name         varchar(100) NOT NULL UNIQUE,
  category_id  int REFERENCES Skill_Category(category_id)
);

-- >>> DISCUSSION OWNER: Rahma | ALTER TABLE: Job_Skill
ALTER TABLE Job_Skill
  ADD CONSTRAINT fk_job_skill_skill
  FOREIGN KEY (skill_id) REFERENCES Skill(skill_id);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Candidate_Skill
CREATE TABLE Candidate_Skill (
  candidate_id        int NOT NULL REFERENCES Candidate(candidate_id),
  skill_id            int NOT NULL REFERENCES Skill(skill_id),
  proficiency         varchar(20) CHECK (proficiency IN ('beginner','intermediate','advanced','expert')),
  years_of_experience int CHECK (years_of_experience >= 0),
  PRIMARY KEY (candidate_id, skill_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Candidate_Certification
CREATE TABLE Candidate_Certification (
  candidate_id      int NOT NULL REFERENCES Candidate(candidate_id),
  certification_id  int NOT NULL REFERENCES Certification(certification_id),
  issue_date        date,
  expiry_date       date,
  credential_url    varchar(255),
  PRIMARY KEY (candidate_id, certification_id),
  CHECK (expiry_date IS NULL OR expiry_date >= issue_date)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Candidate_Language
CREATE TABLE Candidate_Language (
  candidate_id      int NOT NULL REFERENCES Candidate(candidate_id),
  language_id       int NOT NULL REFERENCES Language(language_id),
  proficiency_level varchar(20) CHECK (proficiency_level IN ('basic','conversational','fluent','native')),
  PRIMARY KEY (candidate_id, language_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Resume
CREATE TABLE Resume (
  resume_id    serial PRIMARY KEY,
  candidate_id int NOT NULL REFERENCES Candidate(candidate_id),
  file_path    varchar(255) NOT NULL,
  title        varchar(150),
  is_primary   boolean NOT NULL DEFAULT FALSE,
  uploaded_at  timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Project
CREATE TABLE Project (
  project_id   serial PRIMARY KEY,
  candidate_id int NOT NULL REFERENCES Candidate(candidate_id),
  title        varchar(150) NOT NULL,
  description  text,
  url          varchar(255),
  start_date   date,
  end_date     date
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Reference
CREATE TABLE Reference (
  reference_id  serial PRIMARY KEY,
  candidate_id  int NOT NULL REFERENCES Candidate(candidate_id),
  name          varchar(150) NOT NULL,
  relationship  varchar(100),
  email         varchar(255),
  phone         varchar(25)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Candidate_Connection
CREATE TABLE Candidate_Connection (
  candidate_id           int NOT NULL REFERENCES Candidate(candidate_id),
  connected_candidate_id int NOT NULL REFERENCES Candidate(candidate_id),
  status                 varchar(20) NOT NULL DEFAULT 'accepted'
                         CHECK (status IN ('pending','accepted','removed')),
  connected_at           timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (candidate_id, connected_candidate_id),
  CHECK (candidate_id <> connected_candidate_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Follow_Company
CREATE TABLE Follow_Company (
  candidate_id int NOT NULL REFERENCES Candidate(candidate_id),
  company_id   int NOT NULL REFERENCES Company(company_id),
  followed_at  timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (candidate_id, company_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Saved_Job
CREATE TABLE Saved_Job (
  candidate_id int NOT NULL REFERENCES Candidate(candidate_id),
  job_id       int NOT NULL REFERENCES Job_Posting(job_id),
  saved_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (candidate_id, job_id)
);

-- >>> DISCUSSION OWNER: Jamal | TABLE: Job_Alert
CREATE TABLE Job_Alert (
  alert_id     serial PRIMARY KEY,
  candidate_id int NOT NULL REFERENCES Candidate(candidate_id),
  keywords     varchar(100),
  category_id  int REFERENCES Job_Category(category_id),
  city_id      int REFERENCES City(city_id),
  frequency    varchar(10) NOT NULL DEFAULT 'weekly'
               CHECK (frequency IN ('daily','weekly'))
);

-- ============================================================================
-- F. Application & Hiring Pipeline                             (20 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Esraa | TABLE: Application_Status
CREATE TABLE Application_Status (
  status_id  serial PRIMARY KEY,
  name       varchar(50) NOT NULL UNIQUE,
  sort_order int
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Application_Source
CREATE TABLE Application_Source (
  source_id serial PRIMARY KEY,
  name      varchar(50) NOT NULL UNIQUE
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Application
CREATE TABLE Application (
  application_id          serial PRIMARY KEY,
  job_id                  int NOT NULL REFERENCES Job_Posting(job_id),
  candidate_id            int NOT NULL REFERENCES Candidate(candidate_id),
  resume_id               int REFERENCES Resume(resume_id),
  status_id               int NOT NULL REFERENCES Application_Status(status_id),
  source_id               int REFERENCES Application_Source(source_id),
  cover_letter            text,
  applied_at              timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  previous_application_id int REFERENCES Application(application_id),
  UNIQUE (candidate_id, job_id)
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Application_Status_History
CREATE TABLE Application_Status_History (
  history_id     serial PRIMARY KEY,
  application_id int NOT NULL REFERENCES Application(application_id),
  status_id      int NOT NULL REFERENCES Application_Status(status_id),
  changed_by     int REFERENCES "User"(user_id),
  changed_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note           text
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Application_Answer
CREATE TABLE Application_Answer (
  answer_id      serial PRIMARY KEY,
  application_id int NOT NULL REFERENCES Application(application_id),
  question_id    int NOT NULL REFERENCES Job_Question(question_id),
  answer_text    text NOT NULL,
  UNIQUE (application_id, question_id)
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Rejection_Reason
CREATE TABLE Rejection_Reason (
  reason_id      serial PRIMARY KEY,
  application_id int NOT NULL UNIQUE REFERENCES Application(application_id),
  reason_text    text NOT NULL,
  rejected_by    int REFERENCES Recruiter(recruiter_id)
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Recruiter_Note
CREATE TABLE Recruiter_Note (
  note_id        serial PRIMARY KEY,
  application_id int NOT NULL REFERENCES Application(application_id),
  recruiter_id   int NOT NULL REFERENCES Recruiter(recruiter_id),
  note_text      text NOT NULL,
  created_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Background_Check
CREATE TABLE Background_Check (
  check_id       serial PRIMARY KEY,
  application_id int NOT NULL REFERENCES Application(application_id),
  provider       varchar(150),
  status         varchar(20) NOT NULL DEFAULT 'requested'
                 CHECK (status IN ('requested','in_progress','completed','passed','failed')),
  result         text,
  checked_at     timestamp
);

-- >>> DISCUSSION OWNER: Esraa | TABLE: Referral
CREATE TABLE Referral (
  referral_id  serial PRIMARY KEY,
  referrer_id  int NOT NULL REFERENCES Candidate(candidate_id),
  referred_id  int NOT NULL REFERENCES Candidate(candidate_id),
  job_id       int NOT NULL REFERENCES Job_Posting(job_id),
  status       varchar(20) NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','accepted','expired')),
  created_at   timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (referrer_id <> referred_id)
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Assessment_Template
CREATE TABLE Assessment_Template (
  assessment_id    serial PRIMARY KEY,
  company_id       int NOT NULL REFERENCES Company(company_id),
  created_by       int REFERENCES "User"(user_id),
  assessment_title varchar(255) NOT NULL,
  description      text,
  duration_minutes int CHECK (duration_minutes > 0),
  total_marks      int CHECK (total_marks > 0),
  passing_score    int,
  created_at       timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_active        boolean NOT NULL DEFAULT TRUE
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Assessment_Question
CREATE TABLE Assessment_Question (
  question_id    serial PRIMARY KEY,
  assessment_id  int NOT NULL REFERENCES Assessment_Template(assessment_id),
  question_text  text NOT NULL,
  question_type  varchar(20) NOT NULL DEFAULT 'multiple_choice'
                 CHECK (question_type IN ('multiple_choice','true_false','short_answer','coding')),
  difficulty_level varchar(10) NOT NULL DEFAULT 'medium'
                   CHECK (difficulty_level IN ('easy','medium','hard')),
  marks          int CHECK (marks > 0),
  correct_answer text,
  created_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Candidate_Assessment_Attempt
CREATE TABLE Candidate_Assessment_Attempt (
  attempt_id     serial PRIMARY KEY,
  assessment_id  int NOT NULL REFERENCES Assessment_Template(assessment_id),
  application_id int NOT NULL REFERENCES Application(application_id),
  started_at     timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at   timestamp,
  attempt_status varchar(20) NOT NULL DEFAULT 'in_progress'
                 CHECK (attempt_status IN ('in_progress','submitted','timed_out')),
  attempt_number int NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  UNIQUE (application_id, assessment_id, attempt_number)
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Assessment_Answer
CREATE TABLE Assessment_Answer (
  answer_id     serial PRIMARY KEY,
  attempt_id    int NOT NULL REFERENCES Candidate_Assessment_Attempt(attempt_id),
  question_id   int NOT NULL REFERENCES Assessment_Question(question_id),
  answer_text   text NOT NULL,
  marks_awarded decimal(6,2),
  is_correct    boolean,
  submitted_at  timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (attempt_id, question_id)
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Assessment_Result
CREATE TABLE Assessment_Result (
  result_id          serial PRIMARY KEY,
  attempt_id         int NOT NULL UNIQUE REFERENCES Candidate_Assessment_Attempt(attempt_id),
  total_score        decimal(6,2),
  percentage         decimal(5,2) CHECK (percentage >= 0 AND percentage <= 100),
  passed             boolean,
  evaluated_at       timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  evaluation_status  varchar(20) NOT NULL DEFAULT 'completed'
                     CHECK (evaluation_status IN ('pending','completed','manually_reviewed'))
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Interview_Round
CREATE TABLE Interview_Round (
  round_id    serial PRIMARY KEY,
  name        varchar(50) NOT NULL UNIQUE,
  round_order int
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Interview
CREATE TABLE Interview (
  interview_id          serial PRIMARY KEY,
  application_id        int NOT NULL REFERENCES Application(application_id),
  round_id              int NOT NULL REFERENCES Interview_Round(round_id),
  scheduled_at          timestamp,
  mode                  varchar(20) NOT NULL DEFAULT 'online'
                        CHECK (mode IN ('online','in_person','phone')),
  meeting_link          varchar(255),
  branch_id             int REFERENCES Branch(branch_id),
  status                varchar(20) NOT NULL DEFAULT 'scheduled'
                        CHECK (status IN ('scheduled','cancelled','completed','no_show')),
  previous_interview_id int REFERENCES Interview(interview_id)
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Interview_Panel
CREATE TABLE Interview_Panel (
  interview_id int NOT NULL REFERENCES Interview(interview_id),
  recruiter_id int NOT NULL REFERENCES Recruiter(recruiter_id),
  panel_role   varchar(50) NOT NULL DEFAULT 'member'
               CHECK (panel_role IN ('chair','member','observer')),
  PRIMARY KEY (interview_id, recruiter_id)
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Interview_Feedback
CREATE TABLE Interview_Feedback (
  feedback_id    serial PRIMARY KEY,
  interview_id   int NOT NULL REFERENCES Interview(interview_id),
  recruiter_id   int NOT NULL REFERENCES Recruiter(recruiter_id),
  rating         int CHECK (rating BETWEEN 1 AND 5),
  comments       text,
  recommendation varchar(20)
                 CHECK (recommendation IN ('hire','reject','consider','undecided'))
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Offer
CREATE TABLE Offer (
  offer_id       serial PRIMARY KEY,
  application_id int NOT NULL REFERENCES Application(application_id),
  currency_id    int REFERENCES Currency(currency_id),
  offered_salary decimal(12,2),
  start_date     date,
  expiry_date    date,
  status         varchar(20) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','accepted','declined','expired','withdrawn')),
  issued_by      int REFERENCES Recruiter(recruiter_id),
  CHECK (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Employment_Contract
CREATE TABLE Employment_Contract (
  contract_id   serial PRIMARY KEY,
  offer_id      int NOT NULL UNIQUE REFERENCES Offer(offer_id),
  contract_type varchar(50) NOT NULL DEFAULT 'permanent'
                CHECK (contract_type IN ('permanent','fixed_term','internship','consultancy')),
  start_date    date,
  end_date      date,
  signed_at     timestamp
);

-- ============================================================================
-- G. Communication, Content & Support                           (7 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Message
CREATE TABLE Message (
  message_id        serial PRIMARY KEY,
  sender_id         int NOT NULL REFERENCES "User"(user_id),
  receiver_id       int NOT NULL REFERENCES "User"(user_id),
  application_id    int REFERENCES Application(application_id),
  body              text NOT NULL,
  sent_at           timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_read           boolean NOT NULL DEFAULT FALSE,
  parent_message_id int REFERENCES Message(message_id),
  CHECK (sender_id <> receiver_id)
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Message_Attachment
CREATE TABLE Message_Attachment (
  attachment_id serial PRIMARY KEY,
  message_id    int NOT NULL REFERENCES Message(message_id),
  file_path     varchar(255) NOT NULL,
  file_type     varchar(120)
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Email_Template
CREATE TABLE Email_Template (
  template_id serial PRIMARY KEY,
  company_id  int NOT NULL REFERENCES Company(company_id),
  name        varchar(150) NOT NULL,
  subject     varchar(255),
  body        text
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Support_Ticket
CREATE TABLE Support_Ticket (
  ticket_id          serial PRIMARY KEY,
  user_id            int NOT NULL REFERENCES "User"(user_id),
  assigned_admin_id  int REFERENCES Admin(admin_id),
  subject            varchar(255) NOT NULL,
  status             varchar(20) NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open','in_progress','resolved','closed')),
  priority           varchar(20) NOT NULL DEFAULT 'normal'
                     CHECK (priority IN ('low','normal','high','urgent')),
  created_at         timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Ticket_Reply
CREATE TABLE Ticket_Reply (
  reply_id  serial PRIMARY KEY,
  ticket_id int NOT NULL REFERENCES Support_Ticket(ticket_id),
  user_id   int NOT NULL REFERENCES "User"(user_id),
  body      text NOT NULL,
  sent_at   timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Career_Article
CREATE TABLE Career_Article (
  article_id  serial PRIMARY KEY,
  author_id   int NOT NULL REFERENCES Admin(admin_id),
  title       varchar(255) NOT NULL,
  body        text NOT NULL,
  category    varchar(100),
  published_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- >>> DISCUSSION OWNER: Ibrahim Salama | TABLE: Article_Comment
CREATE TABLE Article_Comment (
  comment_id        serial PRIMARY KEY,
  article_id        int NOT NULL REFERENCES Career_Article(article_id),
  user_id           int NOT NULL REFERENCES "User"(user_id),
  body              text NOT NULL,
  created_at        timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  parent_comment_id int REFERENCES Article_Comment(comment_id)
);

-- ============================================================================
-- H. Billing                                                    (4 tables)
-- ============================================================================
-- >>> DISCUSSION OWNER: Sondos | TABLE: Subscription_Plan
CREATE TABLE Subscription_Plan (
  plan_id       serial PRIMARY KEY,
  name          varchar(100) NOT NULL UNIQUE,
  price         decimal(12,2) NOT NULL,
  currency_id   int REFERENCES Currency(currency_id),
  duration_days int CHECK (duration_days > 0),
  max_job_posts int CHECK (max_job_posts > 0)
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Company_Subscription
CREATE TABLE Company_Subscription (
  subscription_id serial PRIMARY KEY,
  company_id      int NOT NULL REFERENCES Company(company_id),
  plan_id         int NOT NULL REFERENCES Subscription_Plan(plan_id),
  start_date      date NOT NULL DEFAULT CURRENT_DATE,
  end_date        date,
  status          varchar(20) NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','expired','cancelled'))
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Payment
CREATE TABLE Payment (
  payment_id       serial PRIMARY KEY,
  subscription_id  int NOT NULL REFERENCES Company_Subscription(subscription_id),
  amount           decimal(12,2) NOT NULL,
  method           varchar(50) NOT NULL,
  paid_at          timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  transaction_ref  varchar(255)
);

-- >>> DISCUSSION OWNER: Sondos | TABLE: Invoice
CREATE TABLE Invoice (
  invoice_id     serial PRIMARY KEY,
  payment_id     int NOT NULL UNIQUE REFERENCES Payment(payment_id),
  invoice_number varchar(50) NOT NULL UNIQUE,
  issued_at      timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tax_amount     decimal(12,2) DEFAULT 0
);

-- ============================================================================
-- Circular FK: Candidate tables referencing Company, Review, etc.
-- ============================================================================
-- >>> DISCUSSION OWNER: Menna | ALTER TABLE: Company_Review
ALTER TABLE Company_Review  ADD CONSTRAINT fk_review_candidate  FOREIGN KEY (candidate_id) REFERENCES Candidate(candidate_id);
-- >>> DISCUSSION OWNER: Menna | ALTER TABLE: Talent_Pool_Candidate
ALTER TABLE Talent_Pool_Candidate ADD CONSTRAINT fk_tpc_candidate FOREIGN KEY (candidate_id) REFERENCES Candidate(candidate_id);
-- >>> DISCUSSION OWNER: Rahma | ALTER TABLE: Job_View
ALTER TABLE Job_View        ADD CONSTRAINT fk_view_candidate    FOREIGN KEY (candidate_id) REFERENCES Candidate(candidate_id);

-- ============================================================================
-- Indexes for common query patterns
-- ============================================================================
CREATE INDEX idx_user_email       ON "User"(email);
CREATE INDEX idx_user_role        ON "User"(role_id);
CREATE INDEX idx_candidate_name   ON Candidate(last_name, first_name);
CREATE INDEX idx_candidate_addr   ON Candidate(address_id);
CREATE INDEX idx_job_company      ON Job_Posting(company_id);
CREATE INDEX idx_job_status       ON Job_Posting(status);
CREATE INDEX idx_job_category     ON Job_Posting(category_id);
CREATE INDEX idx_job_deadline     ON Job_Posting(deadline);
CREATE INDEX idx_job_posted       ON Job_Posting(posted_date);
CREATE INDEX idx_application_job  ON Application(job_id);
CREATE INDEX idx_application_cand ON Application(candidate_id);
CREATE INDEX idx_application_stat ON Application(status_id);
CREATE INDEX idx_applied_at       ON Application(applied_at);
CREATE INDEX idx_skill_name       ON Skill(name);
CREATE INDEX idx_resume_candidate ON Resume(candidate_id);
CREATE INDEX idx_notification_user ON Notification(user_id, is_read);
CREATE INDEX idx_message_app      ON Message(application_id);
CREATE INDEX idx_interview_app    ON Interview(application_id);
CREATE INDEX idx_offer_app        ON Offer(application_id);
CREATE INDEX idx_city_country     ON City(country_id);

COMMIT;
