# Job Portal & Recruitment System — Data Dictionary

All 84 tables, ordered by module.  
**PK** = Primary Key  
**FK** = Foreign Key  
**UQ** = Unique constraint  
**NN** = NOT NULL

---

## A. Users & Access (8 tables)

### User
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| user_id | int | PK, NN, auto |  | System-wide user identity |
| email | varchar(255) | NN, UQ |  | Used for login |
| password_hash | varchar(255) | NN |  | bcrypt hash |
| phone | varchar(25) |  |  | |
| status | varchar(20) | NN, DEFAULT 'active' |  | active / pending / suspended / deactivated |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| role_id | int |  | Role.role_id | References role |

### Role
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| role_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | Candidate, Recruiter, Admin, etc. |
| description | text |  |  | |
| parent_role_id | int |  | Role.role_id | Recursive: role hierarchy |

### Permission
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| permission_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN, UQ |  | e.g., manage_users, post_job, apply_job |
| description | text |  |  | |

### Role_Permission
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| role_id | int | PK, NN | Role.role_id | |
| permission_id | int | PK, NN | Permission.permission_id | |
| granted_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Admin
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| admin_id | int | PK, NN | User.user_id | ISA / 1:1 with User |
| department | varchar(100) |  |  | |
| access_level | varchar(20) | NN, DEFAULT 'standard' |  | standard / senior / super |

### Login_History
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| log_id | int | PK, NN, auto |  | |
| user_id | int | NN | User.user_id | |
| ip_address | varchar(45) |  |  | Compatible with IPv6 |
| device | varchar(255) |  |  | User-agent derived |
| login_time | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Notification
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| notification_id | int | PK, NN, auto |  | |
| user_id | int | NN | User.user_id | Target recipient |
| type | varchar(50) | NN |  | application_update, interview, offer, rejection |
| message | text | NN |  | |
| is_read | boolean | NN, DEFAULT FALSE |  | |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Audit_Log
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| audit_id | int | PK, NN, auto |  | |
| user_id | int | NN | User.user_id | Who performed the action |
| action | varchar(50) | NN |  | CREATE, UPDATE, DELETE |
| table_name | varchar(100) | NN |  | Which table was affected |
| record_id | int |  |  | The row primary key |
| occurred_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | Renamed from "timestamp" to avoid reserved word |

---

## B. Lookup & Location (8 tables)

### Country
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| country_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN |  | |
| iso_code | char(2) |  |  | ISO 3166-1 alpha-2 |
| phone_code | varchar(10) |  |  | +20, +966, etc. |

### City
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| city_id | int | PK, NN, auto |  | |
| country_id | int | NN | Country.country_id | |
| name | varchar(100) | NN |  | |

### Address
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| address_id | int | PK, NN, auto |  | |
| city_id | int | NN | City.city_id | |
| street | varchar(255) | NN |  | |
| postal_code | varchar(20) |  |  | |

### Currency
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| currency_id | int | PK, NN, auto |  | |
| code | char(3) | NN, UQ |  | ISO 4217 (EGP, SAR, USD…) |
| symbol | varchar(10) |  |  |  £, $, € |
| name | varchar(100) | NN |  | Egyptian Pound, etc. |

### Language
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| language_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN |  | |
| iso_code | char(2) |  |  | ar, en, fr… |

### Industry
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| industry_id | int | PK, NN, auto |  | |
| name | varchar(150) | NN, UQ |  | |
| parent_industry_id | int |  | Industry.industry_id | Recursive: sub-industry |

### Employment_Type
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| type_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | Full-time, Part-time, Contract, Internship, Remote |

### Experience_Level
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| level_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN |  | Entry, Mid-Level, Senior, Lead, Executive |
| min_years | int | CHECK (≥ 0) |  | |
| max_years | int |  |  | NULL = no upper limit |

### Degree_Level
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| degree_level_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | High School, Bachelor's, Master's, PhD, MBA |

### Certification
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| certification_id | int | PK, NN, auto |  | |
| name | varchar(150) | NN |  | |
| issuing_organization | varchar(150) |  |  | AWS, PMI, etc. |

### Benefit
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| benefit_id | int | PK, NN, auto |  | |
| name | varchar(150) | NN |  | Health Insurance, Remote Work, etc. |
| description | text |  |  | |

### Tag
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| tag_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | Urgent, Featured, Remote-First, etc. |

---

## C. Candidate Profile (18 tables)

### Candidate
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | User.user_id | ISA / 1:1; shared PK with User |
| first_name | varchar(100) | NN |  | |
| last_name | varchar(100) | NN |  | |
| birth_date | date |  |  | |
| gender | varchar(20) | CHECK (male/female/other/undisclosed) |  | |
| headline | varchar(255) |  |  | Profile headline |
| summary | text |  |  | Detailed self-description |
| expected_salary | decimal(12,2) |  |  | In candidate's local currency |
| availability_date | date |  |  | When candidate can start |
| address_id | int |  | Address.address_id | |
| nationality_id | int |  | Country.country_id | |

### Institution
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| institution_id | int | PK, NN, auto |  | |
| name | varchar(150) | NN |  | |
| city_id | int |  | City.city_id | |
| type | varchar(20) | CHECK (university/college/vocational/online) |  | |

### Education
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| education_id | int | PK, NN, auto |  | |
| candidate_id | int | NN | Candidate.candidate_id | |
| institution_id | int | NN | Institution.institution_id | |
| degree_level_id | int | NN | Degree_Level.degree_level_id | |
| field_of_study | varchar(150) | NN |  | |
| start_date | date |  |  | |
| end_date | date |  |  | |
| gpa | decimal(4,2) | CHECK (0–4) |  | On a 4.0 scale |

### Work_Experience
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| experience_id | int | PK, NN, auto |  | |
| candidate_id | int | NN | Candidate.candidate_id | |
| company_name | varchar(150) | NN |  | |
| job_title | varchar(150) | NN |  | |
| start_date | date |  |  | |
| end_date | date |  |  | NULL = still employed |
| description | text |  |  | |
| is_current | boolean | NN, DEFAULT FALSE |  | TRUE means currently working there |

### Skill_Category
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| category_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN |  | Programming, DB, Cloud, AI, Security… |
| parent_category_id | int |  | Skill_Category.category_id | Recursive: sub-category |

### Skill
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| skill_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN, UQ |  | JavaScript, Python, AWS… |
| category_id | int |  | Skill_Category.category_id | NOT recursive (unlike mermaid note) |

### Candidate_Skill
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| skill_id | int | PK, NN | Skill.skill_id | |
| proficiency | varchar(20) | CHECK (beginner/intermediate/advanced/expert) |  | |
| years_of_experience | int | CHECK (≥ 0) |  | |

### Candidate_Certification
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| certification_id | int | PK, NN | Certification.certification_id | |
| issue_date | date |  |  | |
| expiry_date | date |  |  | |
| credential_url | varchar(255) |  |  | Direct link to verify |

### Candidate_Language
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| language_id | int | PK, NN | Language.language_id | |
| proficiency_level | varchar(20) | CHECK (basic/conversational/fluent/native) |  | |

### Resume
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| resume_id | int | PK, NN, auto |  | |
| candidate_id | int | NN | Candidate.candidate_id | |
| file_path | varchar(255) | NN |  | Storage path |
| title | varchar(150) |  |  | User-facing name of the CV |
| is_primary | boolean | NN, DEFAULT FALSE |  | Only one resume should be primary |
| uploaded_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Project
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| project_id | int | PK, NN, auto |  | |
| candidate_id | int | NN | Candidate.candidate_id | |
| title | varchar(150) | NN |  | |
| description | text |  |  | |
| url | varchar(255) |  |  | GitHub / live demo |
| start_date | date |  |  | |
| end_date | date |  |  | |

### Reference
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| reference_id | int | PK, NN, auto |  | |
| candidate_id | int | NN | Candidate.candidate_id | |
| name | varchar(150) | NN |  | Reference person's name |
| relationship | varchar(100) |  |  | Former manager, colleague… |
| email | varchar(255) |  |  | |
| phone | varchar(25) |  |  | |

### Candidate_Connection
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| connected_candidate_id | int | PK, NN | Candidate.candidate_id | Recursive M:N |
| status | varchar(20) | NN, DEFAULT 'accepted' |  | pending / accepted / removed |
| connected_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Follow_Company
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| company_id | int | PK, NN | Company.company_id | |
| followed_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Saved_Job
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| job_id | int | PK, NN | Job_Posting.job_id | |
| saved_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Job_Alert
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| alert_id | int | PK, NN, auto |  | |
| candidate_id | int | NN | Candidate.candidate_id | |
| keywords | varchar(100) |  |  | Comma-separated terms |
| category_id | int |  | Job_Category.category_id | NOT recursive |
| city_id | int |  | City.city_id | |
| frequency | varchar(10) | NN, DEFAULT 'weekly' |  | daily / weekly |

---

## D. Company / Employer (10 tables)

### Company
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| company_id | int | PK, NN, auto |  | |
| name | varchar(150) | NN, UQ |  | |
| industry_id | int |  | Industry.industry_id | |
| size | varchar(20) | CHECK (1-10/11-50/51-200/201-1000/1001-5000/5000+) |  | |
| website | varchar(255) |  |  | |
| logo | varchar(255) |  |  | Storage path |
| description | text |  |  | |
| founded_year | int | CHECK (≥ 1800) |  | |
| parent_company_id | int |  | Company.company_id | Recursive: subsidiary |

### Branch
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| branch_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| address_id | int | NN | Address.address_id | |
| name | varchar(150) |  |  | Branch office name |
| is_headquarters | boolean | NN, DEFAULT FALSE |  | One per company should be TRUE |

### Department
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| department_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| name | varchar(150) | NN |  | |
| parent_department_id | int |  | Department.department_id | Recursive |

### Recruiter
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| recruiter_id | int | PK, NN | User.user_id | ISA / 1:1 |
| company_id | int | NN | Company.company_id | |
| department_id | int |  | Department.department_id | |
| job_title | varchar(150) |  |  | Their title at the company |
| mentor_id | int |  | Recruiter.recruiter_id | Recursive: mentor assignment |
| supervisor_id | int |  | Recruiter.recruiter_id | Recursive: reporting line |

### Company_Benefit
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| company_id | int | PK, NN | Company.company_id | |
| benefit_id | int | PK, NN | Benefit.benefit_id | |

### Company_Review
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| review_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| candidate_id | int | NN | Candidate.candidate_id | |
| rating | int | NN, CHECK (1–5) |  | |
| title | varchar(255) |  |  | |
| comment | text |  |  | |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Company_Verification
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| verification_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| document_path | varchar(255) | NN |  | Uploaded registration document |
| status | varchar(20) | NN, DEFAULT 'pending' |  | pending / approved / rejected |
| verified_by | int |  | Admin.admin_id | |
| verified_at | timestamp |  |  | |

### Talent_Pool
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| pool_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| name | varchar(150) | NN |  | "Backend Shortlist", etc. |
| description | text |  |  | |
| created_by | int |  | Recruiter.recruiter_id | |

### Talent_Pool_Candidate
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| pool_id | int | PK, NN | Talent_Pool.pool_id | |
| candidate_id | int | PK, NN | Candidate.candidate_id | |
| added_by | int |  | Recruiter.recruiter_id | |
| added_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

---

## E. Jobs (9 tables)

### Job_Category
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| category_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN |  | Engineering, Marketing, Sales… |
| parent_category_id | int |  | Job_Category.category_id | Recursive |

### Job_Posting
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| job_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| recruiter_id | int |  | Recruiter.recruiter_id | |
| branch_id | int |  | Branch.branch_id | |
| category_id | int |  | Job_Category.category_id | NOT recursive |
| type_id | int |  | Employment_Type.type_id | |
| level_id | int |  | Experience_Level.level_id | |
| currency_id | int |  | Currency.currency_id | Salary currency |
| title | varchar(255) | NN |  | |
| description | text |  |  | |
| salary_min | decimal(12,2) |  |  | |
| salary_max | decimal(12,2) |  |  | |
| vacancies | int | CHECK (> 0) |  | |
| posted_date | date | NN, DEFAULT CURRENT_DATE |  | |
| deadline | date |  |  | |
| status | varchar(20) | NN, DEFAULT 'draft' |  | draft / published / paused / closed / filled |
| reposted_from_job_id | int |  | Job_Posting.job_id | Recursive: repost chain |

### Job_Skill
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| job_id | int | PK, NN | Job_Posting.job_id | |
| skill_id | int | PK, NN | Skill.skill_id | |
| is_required | boolean | NN, DEFAULT TRUE |  | Required vs. nice-to-have |
| min_proficiency | int | CHECK (1–5) |  | Minimum proficiency level |

### Job_Benefit
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| job_id | int | PK, NN | Job_Posting.job_id | |
| benefit_id | int | PK, NN | Benefit.benefit_id | |

### Job_Question
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| question_id | int | PK, NN, auto |  | |
| job_id | int | NN | Job_Posting.job_id | |
| question_text | text | NN |  | |
| question_type | varchar(20) | NN, DEFAULT 'text' |  | text / textarea / yesno / multiple_choice |
| is_required | boolean | NN, DEFAULT TRUE |  | Must answer to submit |

### Job_Tag
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| job_id | int | PK, NN | Job_Posting.job_id | |
| tag_id | int | PK, NN | Tag.tag_id | |

### Job_View
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| view_id | int | PK, NN, auto |  | |
| job_id | int | NN | Job_Posting.job_id | |
| candidate_id | int | NN | Candidate.candidate_id | |
| viewed_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Job_Report
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| report_id | int | PK, NN, auto |  | |
| job_id | int | NN | Job_Posting.job_id | |
| reporter_id | int | NN | User.user_id | Who reports the job |
| reason | text | NN |  | |
| status | varchar(20) | NN, DEFAULT 'pending' |  | pending / resolved / dismissed |
| reviewed_by | int |  | Admin.admin_id | |

---

## F. Application & Hiring Pipeline (20 tables)

### Application_Status
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| status_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | Applied, Screening, Interview, Offer, Hired, Rejected… |
| sort_order | int |  |  | For visual ordering in UI |

### Application_Source
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| source_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | Website, LinkedIn, Referral, Indeed, Career Fair |

### Application
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| application_id | int | PK, NN, auto |  | |
| job_id | int | NN | Job_Posting.job_id | |
| candidate_id | int | NN | Candidate.candidate_id | |
| resume_id | int |  | Resume.resume_id | |
| status_id | int | NN | Application_Status.status_id | |
| source_id | int |  | Application_Source.source_id | |
| cover_letter | text |  |  | |
| applied_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| previous_application_id | int |  | Application.application_id | Recursive: re-application |
| *UNIQUE* |  | (candidate_id, job_id) |  | Prevents duplicate applications |

### Application_Status_History
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| history_id | int | PK, NN, auto |  | |
| application_id | int | NN | Application.application_id | |
| status_id | int | NN | Application_Status.status_id | |
| changed_by | int |  | User.user_id | Who made the change |
| changed_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| note | text |  |  | Optional explanation |

### Application_Answer
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| answer_id | int | PK, NN, auto |  | |
| application_id | int | NN | Application.application_id | |
| question_id | int | NN | Job_Question.question_id | |
| answer_text | text | NN |  | |
| *UNIQUE* |  | (application_id, question_id) |  | One answer per question per application |

### Rejection_Reason
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| reason_id | int | PK, NN, auto |  | |
| application_id | int | NN, UQ | Application.application_id | 1:1 — one reason per rejected app |
| reason_text | text | NN |  | |
| rejected_by | int |  | Recruiter.recruiter_id | |

### Recruiter_Note
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| note_id | int | PK, NN, auto |  | |
| application_id | int | NN | Application.application_id | |
| recruiter_id | int | NN | Recruiter.recruiter_id | |
| note_text | text | NN |  | |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Background_Check
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| check_id | int | PK, NN, auto |  | |
| application_id | int | NN | Application.application_id | |
| provider | varchar(150) |  |  | Third-party check company |
| status | varchar(20) | NN, DEFAULT 'requested' |  | requested / in_progress / completed / passed / failed |
| result | text |  |  | |
| checked_at | timestamp |  |  | |

### Referral
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| referral_id | int | PK, NN, auto |  | |
| referrer_id | int | NN | Candidate.candidate_id | Who refers |
| referred_id | int | NN | Candidate.candidate_id | Who is referred |
| job_id | int | NN | Job_Posting.job_id | |
| status | varchar(20) | NN, DEFAULT 'pending' |  | pending / accepted / expired |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Assessment_Template
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| assessment_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| created_by | int |  | User.user_id | |
| assessment_title | varchar(255) | NN |  | |
| description | text |  |  | |
| duration_minutes | int | CHECK (> 0) |  | |
| total_marks | int | CHECK (> 0) |  | |
| passing_score | int |  |  | Minimum score to pass |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| is_active | boolean | NN, DEFAULT TRUE |  | Soft-delete toggle |

### Assessment_Question
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| question_id | int | PK, NN, auto |  | |
| assessment_id | int | NN | Assessment_Template.assessment_id | |
| question_text | text | NN |  | |
| question_type | varchar(20) | NN, DEFAULT 'multiple_choice' |  | multiple_choice / true_false / short_answer / coding |
| difficulty_level | varchar(10) | NN, DEFAULT 'medium' |  | easy / medium / hard |
| marks | int | CHECK (> 0) |  | |
| correct_answer | text |  |  | For auto-grading |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Candidate_Assessment_Attempt
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| attempt_id | int | PK, NN, auto |  | |
| assessment_id | int | NN | Assessment_Template.assessment_id | |
| application_id | int | NN | Application.application_id | |
| started_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| submitted_at | timestamp |  |  | NULL = still in progress |
| attempt_status | varchar(20) | NN, DEFAULT 'in_progress' |  | in_progress / submitted / timed_out |
| attempt_number | int | NN, DEFAULT 1, CHECK (> 0) |  | |
| *UNIQUE* |  | (application_id, assessment_id, attempt_number) |  | |

### Assessment_Answer
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| answer_id | int | PK, NN, auto |  | |
| attempt_id | int | NN | Candidate_Assessment_Attempt.attempt_id | |
| question_id | int | NN | Assessment_Question.question_id | |
| answer_text | text | NN |  | |
| marks_awarded | decimal(6,2) |  |  | Points awarded by grader |
| is_correct | boolean |  |  | |
| submitted_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| *UNIQUE* |  | (attempt_id, question_id) |  | |

### Assessment_Result
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| result_id | int | PK, NN, auto |  | |
| attempt_id | int | NN, UQ | Candidate_Assessment_Attempt.attempt_id | 1:1 |
| total_score | decimal(6,2) |  |  | |
| percentage | decimal(5,2) | CHECK (0–100) |  | |
| passed | boolean |  |  | Based on passing_score |
| evaluated_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| evaluation_status | varchar(20) | NN, DEFAULT 'completed' |  | pending / completed / manually_reviewed |

### Interview_Round
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| round_id | int | PK, NN, auto |  | |
| name | varchar(50) | NN, UQ |  | HR Screening, Technical, Managerial, Final |
| round_order | int |  |  | |

### Interview
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| interview_id | int | PK, NN, auto |  | |
| application_id | int | NN | Application.application_id | |
| round_id | int | NN | Interview_Round.round_id | |
| scheduled_at | timestamp |  |  | |
| mode | varchar(20) | NN, DEFAULT 'online' |  | online / in_person / phone |
| meeting_link | varchar(255) |  |  | |
| branch_id | int |  | Branch.branch_id | For in-person interviews |
| status | varchar(20) | NN, DEFAULT 'scheduled' |  | scheduled / cancelled / completed / no_show |
| previous_interview_id | int |  | Interview.interview_id | Recursive: previous round in sequence |

### Interview_Panel
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| interview_id | int | PK, NN | Interview.interview_id | |
| recruiter_id | int | PK, NN | Recruiter.recruiter_id | |
| panel_role | varchar(50) | NN, DEFAULT 'member' |  | chair / member / observer |

### Interview_Feedback
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| feedback_id | int | PK, NN, auto |  | |
| interview_id | int | NN | Interview.interview_id | |
| recruiter_id | int | NN | Recruiter.recruiter_id | |
| rating | int | CHECK (1–5) |  | |
| comments | text |  |  | |
| recommendation | varchar(20) |  |  | hire / reject / consider / undecided |

### Offer
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| offer_id | int | PK, NN, auto |  | |
| application_id | int | NN | Application.application_id | |
| currency_id | int |  | Currency.currency_id | |
| offered_salary | decimal(12,2) |  |  | |
| start_date | date |  |  | |
| expiry_date | date |  |  | |
| status | varchar(20) | NN, DEFAULT 'pending' |  | pending / accepted / declined / expired / withdrawn |
| issued_by | int |  | Recruiter.recruiter_id | |

### Employment_Contract
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| contract_id | int | PK, NN, auto |  | |
| offer_id | int | NN, UQ | Offer.offer_id | 1:1 |
| contract_type | varchar(50) | NN, DEFAULT 'permanent' |  | permanent / fixed_term / internship / consultancy |
| start_date | date |  |  | |
| end_date | date |  |  | |
| signed_at | timestamp |  |  | |

---

## G. Communication, Content & Support (7 tables)

### Message
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| message_id | int | PK, NN, auto |  | |
| sender_id | int | NN | User.user_id | |
| receiver_id | int | NN | User.user_id | |
| application_id | int |  | Application.application_id | Optional thread context |
| body | text | NN |  | |
| sent_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| is_read | boolean | NN, DEFAULT FALSE |  | |
| parent_message_id | int |  | Message.message_id | Recursive: reply threading |
| *CHECK* |  | sender_id <> receiver_id |  | Cannot message yourself |

### Message_Attachment
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| attachment_id | int | PK, NN, auto |  | |
| message_id | int | NN | Message.message_id | |
| file_path | varchar(255) | NN |  | |
| file_type | varchar(50) |  |  | MIME type |

### Email_Template
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| template_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| name | varchar(150) | NN |  | |
| subject | varchar(255) |  |  | |
| body | text |  |  | HTML-capable |

### Support_Ticket
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| ticket_id | int | PK, NN, auto |  | |
| user_id | int | NN | User.user_id | Who opened the ticket |
| assigned_admin_id | int |  | Admin.admin_id | |
| subject | varchar(255) | NN |  | |
| status | varchar(20) | NN, DEFAULT 'open' |  | open / in_progress / resolved / closed |
| priority | varchar(20) | NN, DEFAULT 'normal' |  | low / normal / high / urgent |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Ticket_Reply
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| reply_id | int | PK, NN, auto |  | |
| ticket_id | int | NN | Support_Ticket.ticket_id | |
| user_id | int | NN | User.user_id | |
| body | text | NN |  | |
| sent_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Career_Article
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| article_id | int | PK, NN, auto |  | |
| author_id | int | NN | Admin.admin_id | |
| title | varchar(255) | NN |  | |
| body | text | NN |  | |
| category | varchar(100) |  |  | |
| published_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |

### Article_Comment
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| comment_id | int | PK, NN, auto |  | |
| article_id | int | NN | Career_Article.article_id | |
| user_id | int | NN | User.user_id | |
| body | text | NN |  | |
| created_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| parent_comment_id | int |  | Article_Comment.comment_id | Recursive: nested replies |

---

## H. Billing (4 tables)

### Subscription_Plan
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| plan_id | int | PK, NN, auto |  | |
| name | varchar(100) | NN, UQ |  | Starter, Business, Enterprise… |
| price | decimal(12,2) | NN |  | |
| currency_id | int |  | Currency.currency_id | |
| duration_days | int | CHECK (> 0) |  | |
| max_job_posts | int | CHECK (> 0) |  | |

### Company_Subscription
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| subscription_id | int | PK, NN, auto |  | |
| company_id | int | NN | Company.company_id | |
| plan_id | int | NN | Subscription_Plan.plan_id | |
| start_date | date | NN, DEFAULT CURRENT_DATE |  | |
| end_date | date |  |  | |
| status | varchar(20) | NN, DEFAULT 'active' |  | active / expired / cancelled |

### Payment
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| payment_id | int | PK, NN, auto |  | |
| subscription_id | int | NN | Company_Subscription.subscription_id | |
| amount | decimal(12,2) | NN |  | |
| method | varchar(50) | NN |  | Credit Card, Bank Transfer, PayPal |
| paid_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| transaction_ref | varchar(255) |  |  | Payment gateway reference |

### Invoice
| Column | Type | Constraint | FK → | Notes |
|---|---|---|---|---|
| invoice_id | int | PK, NN, auto |  | |
| payment_id | int | NN, UQ | Payment.payment_id | 1:1 |
| invoice_number | varchar(50) | NN, UQ |  | Human-readable reference |
| issued_at | timestamp | NN, DEFAULT CURRENT_TIMESTAMP |  | |
| tax_amount | decimal(12,2) | DEFAULT 0 |  | VAT / GST |
