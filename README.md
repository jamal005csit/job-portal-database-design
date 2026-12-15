# Job Portal & Recruitment System - ERD per module (Mermaid)

Each diagram shows the module's entities with all attributes and every relationship whose foreign key lives in that module. Entities from other modules appear as empty boxes where a foreign key points to them.

## Summary

84 tables in total: 71 core entities plus 13 associative (junction) tables, grouped into 8 modules.

| Module | Tables |
| :-- | --: |
| A. Users & Access | 8 |
| B. Lookup & Location | 8 |
| C. Candidate Profile | 18 |
| D. Company / Employer | 10 |
| E. Jobs | 9 |
| F. Application & Hiring Pipeline | 20 |
| G. Communication, Content & Support | 7 |
| H. Billing | 4 |
| **Total** | **84** |

Module F includes the candidate assessment sub-module (5 tables): `Assessment_Template`, `Assessment_Question`, `Candidate_Assessment_Attempt`, `Assessment_Answer`, `Assessment_Result`. `Assessment_Result.attempt_id` is UNIQUE, so each attempt has at most one result.

## Running the Database Explorer (web app)

The `server/` (Node.js + Express) and `public/` (vanilla JS) folders hold a read-only web explorer for this database.

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: ADMIN_USERNAME, ADMIN_PASSWORD, DATABASE_URL (or POSTGRES_*), LLM_*
npm start                   # http://localhost:3000
```

Requires Node.js 20.6 or newer (`--env-file`). Load the database with `db/duckdb/schema.sql`, then `db/seed_realistic.sql`, then `db/duckdb/views.sql`.

### Roles and access control

Opening the site shows a role selection page.

| Role | How to enter | Pages |
| :-- | :-- | :-- |
| **Admin** | Username + password from `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `.env`, verified on the server | Dashboard, Entities, SQL Playground, NL2SQL Assistant, About (and Power BI if configured) |
| **User** | Any name (2–40 letters, digits, spaces, `. ' - _`) | SQL Playground, NL2SQL Assistant, About |

- Sessions are stored on the server; the browser only holds a random token in an `HttpOnly`, `SameSite=Strict` cookie.
- Every page request and every API call is checked against the session's role. A User who opens `/dashboard` or `/entities` gets HTTP 403, and `/api/entities` and `/api/tables/*` return 403.
- Admin login is rate-limited (5 failed attempts per 15 minutes per IP). Logging out deletes the server session.
- The policy lives in one place: `PAGE_ACCESS` in `server/auth.js`.

## A. Users & Access

```mermaid
erDiagram
  User {
    int user_id PK
    string email
    string password_hash
    string phone
    string status
    datetime created_at
    int role_id FK
  }
  Role {
    int role_id PK
    string name
    text description
    int parent_role_id FK "recursive"
  }
  Permission {
    int permission_id PK
    string name
    text description
  }
  Role_Permission {
    int role_id PK, FK
    int permission_id PK, FK
    datetime granted_at
  }
  Login_History {
    int log_id PK
    int user_id FK
    string ip_address
    string device
    datetime login_time
  }
  Notification {
    int notification_id PK
    int user_id FK
    string type
    text message
    boolean is_read
    datetime created_at
  }
  Admin {
    int admin_id PK, FK
    string department
    string access_level
  }
  Audit_Log {
    int audit_id PK
    int user_id FK
    string action
    string table_name
    int record_id
    datetime timestamp
  }
  Role ||--o{ User : "role_id"
  Role ||--o{ Role : "parent_role_id"
  Role ||--o{ Role_Permission : "role_id"
  Permission ||--o{ Role_Permission : "permission_id"
  User ||--o{ Login_History : "user_id"
  User ||--o{ Notification : "user_id"
  User ||--o| Admin : "is a"
  User ||--o{ Audit_Log : "user_id"
```

## B. Lookup & Location

```mermaid
erDiagram
  Country {
    int country_id PK
    string name
    string iso_code
    string phone_code
  }
  City {
    int city_id PK
    int country_id FK
    string name
  }
  Address {
    int address_id PK
    int city_id FK
    string street
    string postal_code
  }
  Currency {
    int currency_id PK
    string code
    string symbol
    string name
  }
  Language {
    int language_id PK
    string name
    string iso_code
  }
  Industry {
    int industry_id PK
    string name
    int parent_industry_id FK "recursive"
  }
  Employment_Type {
    int type_id PK
    string name
  }
  Experience_Level {
    int level_id PK
    string name
    int min_years
    int max_years
  }
  Country ||--o{ City : "country_id"
  City ||--o{ Address : "city_id"
  Industry ||--o{ Industry : "parent_industry_id"
```

## C. Candidate Profile

```mermaid
erDiagram
  Candidate {
    int candidate_id PK, FK
    string first_name
    string last_name
    date birth_date
    string gender
    string headline
    text summary
    decimal expected_salary
    date availability_date
    int address_id FK
    int nationality_id FK
  }
  Education {
    int education_id PK
    int candidate_id FK
    int institution_id FK
    int degree_level_id FK
    string field_of_study
    date start_date
    date end_date
    decimal gpa
  }
  Institution {
    int institution_id PK
    string name
    int city_id FK
    string type
  }
  Degree_Level {
    int degree_level_id PK
    string name
  }
  Work_Experience {
    int experience_id PK
    int candidate_id FK
    string company_name
    string job_title
    date start_date
    date end_date
    text description
    boolean is_current
  }
  Skill_Category {
    int category_id PK
    string name
    int parent_category_id FK "recursive"
  }
  Skill {
    int skill_id PK
    string name
    int category_id FK "→ Skill_Category"
  }
  Candidate_Skill {
    int candidate_id PK, FK
    int skill_id PK, FK
    string proficiency
    int years_of_experience
  }
  Certification {
    int certification_id PK
    string name
    string issuing_organization
  }
  Candidate_Certification {
    int candidate_id PK, FK
    int certification_id PK, FK
    date issue_date
    date expiry_date
    string credential_url
  }
  Candidate_Language {
    int candidate_id PK, FK
    int language_id PK, FK
    string proficiency_level
  }
  Resume {
    int resume_id PK
    int candidate_id FK
    string file_path
    string title
    boolean is_primary
    datetime uploaded_at
  }
  Project {
    int project_id PK
    int candidate_id FK
    string title
    text description
    string url
    date start_date
    date end_date
  }
  Reference {
    int reference_id PK
    int candidate_id FK
    string name
    string relationship
    string email
    string phone
  }
  Candidate_Connection {
    int candidate_id PK, FK
    int connected_candidate_id PK, FK "recursive"
    string status
    datetime connected_at
  }
  Saved_Job {
    int candidate_id PK, FK
    int job_id PK, FK
    datetime saved_at
  }
  Job_Alert {
    int alert_id PK
    int candidate_id FK
    string keywords
    int category_id FK "→ Job_Category"
    int city_id FK
    string frequency
  }
  Follow_Company {
    int candidate_id PK, FK
    int company_id PK, FK
    datetime followed_at
  }
  User ||--o| Candidate : "is a"
  Address ||--o{ Candidate : "address_id"
  Country ||--o{ Candidate : "nationality_id"
  Candidate ||--o{ Education : "candidate_id"
  Institution ||--o{ Education : "institution_id"
  Degree_Level ||--o{ Education : "degree_level_id"
  City ||--o{ Institution : "city_id"
  Candidate ||--o{ Work_Experience : "candidate_id"
  Skill_Category ||--o{ Skill_Category : "parent_category_id"
  Skill_Category ||--o{ Skill : "category_id"
  Candidate ||--o{ Candidate_Skill : "candidate_id"
  Skill ||--o{ Candidate_Skill : "skill_id"
  Candidate ||--o{ Candidate_Certification : "candidate_id"
  Certification ||--o{ Candidate_Certification : "certification_id"
  Candidate ||--o{ Candidate_Language : "candidate_id"
  Language ||--o{ Candidate_Language : "language_id"
  Candidate ||--o{ Resume : "candidate_id"
  Candidate ||--o{ Project : "candidate_id"
  Candidate ||--o{ Reference : "candidate_id"
  Candidate ||--o{ Candidate_Connection : "candidate_id"
  Candidate ||--o{ Candidate_Connection : "connected_candidate_id"
  Candidate ||--o{ Saved_Job : "candidate_id"
  Job_Posting ||--o{ Saved_Job : "job_id"
  Candidate ||--o{ Job_Alert : "candidate_id"
  Job_Category ||--o{ Job_Alert : "category_id"
  City ||--o{ Job_Alert : "city_id"
  Candidate ||--o{ Follow_Company : "candidate_id"
  Company ||--o{ Follow_Company : "company_id"
```

## D. Company / Employer

```mermaid
erDiagram
  Company {
    int company_id PK
    string name
    int industry_id FK
    string size
    string website
    string logo
    text description
    int founded_year
    int parent_company_id FK "recursive"
  }
  Branch {
    int branch_id PK
    int company_id FK
    int address_id FK
    string name
    boolean is_headquarters
  }
  Department {
    int department_id PK
    int company_id FK
    string name
    int parent_department_id FK "recursive"
  }
  Recruiter {
    int recruiter_id PK, FK
    int company_id FK
    int department_id FK
    string job_title
    int mentor_id FK "recursive"
    int supervisor_id FK "recursive"
  }
  Benefit {
    int benefit_id PK
    string name
    text description
  }
  Company_Benefit {
    int company_id PK, FK
    int benefit_id PK, FK
  }
  Company_Review {
    int review_id PK
    int company_id FK
    int candidate_id FK
    int rating
    string title
    text comment
    datetime created_at
  }
  Company_Verification {
    int verification_id PK
    int company_id FK
    string document_path
    string status
    int verified_by FK
    datetime verified_at
  }
  Talent_Pool {
    int pool_id PK
    int company_id FK
    string name
    text description
    int created_by FK
  }
  Talent_Pool_Candidate {
    int pool_id PK, FK
    int candidate_id PK, FK
    int added_by PK, FK
    datetime added_at
  }
  Industry ||--o{ Company : "industry_id"
  Company ||--o{ Company : "parent_company_id"
  Company ||--o{ Branch : "company_id"
  Address ||--o{ Branch : "address_id"
  Company ||--o{ Department : "company_id"
  Department ||--o{ Department : "parent_department_id"
  User ||--o| Recruiter : "is a"
  Company ||--o{ Recruiter : "company_id"
  Department ||--o{ Recruiter : "department_id"
  Recruiter ||--o{ Recruiter : "mentor_id"
  Recruiter ||--o{ Recruiter : "supervisor_id"
  Company ||--o{ Company_Benefit : "company_id"
  Benefit ||--o{ Company_Benefit : "benefit_id"
  Company ||--o{ Company_Review : "company_id"
  Candidate ||--o{ Company_Review : "candidate_id"
  Company ||--o{ Company_Verification : "company_id"
  Admin ||--o{ Company_Verification : "verified_by"
  Company ||--o{ Talent_Pool : "company_id"
  Recruiter ||--o{ Talent_Pool : "created_by"
  Talent_Pool ||--o{ Talent_Pool_Candidate : "pool_id"
  Candidate ||--o{ Talent_Pool_Candidate : "candidate_id"
  Recruiter ||--o{ Talent_Pool_Candidate : "added_by"
```

## E. Jobs

```mermaid
erDiagram
  Job_Category {
    int category_id PK
    string name
    int parent_category_id FK "recursive"
  }
  Job_Posting {
    int job_id PK
    int company_id FK
    int recruiter_id FK
    int branch_id FK
    int category_id FK "→ Job_Category"
    int type_id FK
    int level_id FK
    int currency_id FK
    string title
    text description
    decimal salary_min
    decimal salary_max
    int vacancies
    date posted_date
    date deadline
    string status
    int reposted_from_job_id FK "recursive"
  }
  Job_Skill {
    int job_id PK, FK
    int skill_id PK, FK
    boolean is_required
    int min_proficiency
  }
  Job_Benefit {
    int job_id PK, FK
    int benefit_id PK, FK
  }
  Job_Question {
    int question_id PK
    int job_id FK
    text question_text
    string question_type
    boolean is_required
  }
  Tag {
    int tag_id PK
    string name
  }
  Job_Tag {
    int job_id PK, FK
    int tag_id PK, FK
  }
  Job_View {
    int view_id PK
    int job_id FK
    int candidate_id FK
    datetime viewed_at
  }
  Job_Report {
    int report_id PK
    int job_id FK
    int reporter_id FK
    text reason
    string status
    int reviewed_by FK
  }
  Job_Category ||--o{ Job_Category : "parent_category_id"
  Company ||--o{ Job_Posting : "company_id"
  Recruiter ||--o{ Job_Posting : "recruiter_id"
  Branch ||--o{ Job_Posting : "branch_id"
  Job_Category ||--o{ Job_Posting : "category_id"
  Employment_Type ||--o{ Job_Posting : "type_id"
  Experience_Level ||--o{ Job_Posting : "level_id"
  Currency ||--o{ Job_Posting : "currency_id"
  Job_Posting ||--o{ Job_Posting : "reposted_from_job_id"
  Job_Posting ||--o{ Job_Skill : "job_id"
  Skill ||--o{ Job_Skill : "skill_id"
  Job_Posting ||--o{ Job_Benefit : "job_id"
  Benefit ||--o{ Job_Benefit : "benefit_id"
  Job_Posting ||--o{ Job_Question : "job_id"
  Job_Posting ||--o{ Job_Tag : "job_id"
  Tag ||--o{ Job_Tag : "tag_id"
  Job_Posting ||--o{ Job_View : "job_id"
  Candidate ||--o{ Job_View : "candidate_id"
  Job_Posting ||--o{ Job_Report : "job_id"
  User ||--o{ Job_Report : "reporter_id"
  Admin ||--o{ Job_Report : "reviewed_by"
```

## F. Application & Hiring Pipeline

```mermaid
erDiagram
  Application {
    int application_id PK
    int job_id FK
    int candidate_id FK
    int resume_id FK
    int status_id FK
    int source_id FK
    text cover_letter
    datetime applied_at
    int previous_application_id FK "recursive"
  }
  Application_Status {
    int status_id PK
    string name
    int sort_order
  }
  Application_Status_History {
    int history_id PK
    int application_id FK
    int status_id FK
    int changed_by FK
    datetime changed_at
    text note
  }
  Application_Source {
    int source_id PK
    string name
  }
  Application_Answer {
    int answer_id PK
    int application_id FK
    int question_id FK "recursive"
    text answer_text
  }
  Rejection_Reason {
    int reason_id PK
    int application_id FK
    text reason_text
    int rejected_by FK
  }
  Recruiter_Note {
    int note_id PK
    int application_id FK
    int recruiter_id FK
    text note_text
    datetime created_at
  }
  Background_Check {
    int check_id PK
    int application_id FK
    string provider
    string status
    text result
    datetime checked_at
  }
  Referral {
    int referral_id PK
    int referrer_id FK "recursive"
    int referred_id FK "recursive"
    int job_id FK
    string status
    datetime created_at
  }
  Assessment_Template {
    int assessment_id PK
    int company_id FK
    int created_by FK
    string assessment_title
    text description
    int duration_minutes
    int total_marks
    int passing_score
    datetime created_at
    boolean is_active
  }
  Assessment_Question {
    int question_id PK
    int assessment_id FK
    text question_text
    string question_type
    string difficulty_level
    int marks
    text correct_answer
    datetime created_at
  }
  Candidate_Assessment_Attempt {
    int attempt_id PK
    int assessment_id FK
    int application_id FK
    datetime started_at
    datetime submitted_at
    string attempt_status
    int attempt_number
  }
  Assessment_Answer {
    int answer_id PK
    int attempt_id FK
    int question_id FK
    text answer_text
    decimal marks_awarded
    boolean is_correct
    datetime submitted_at
  }
  Assessment_Result {
    int result_id PK
    int attempt_id FK "unique"
    decimal total_score
    decimal percentage
    boolean passed
    datetime evaluated_at
    string evaluation_status
  }
  Interview_Round {
    int round_id PK
    string name
    int round_order
  }
  Interview {
    int interview_id PK
    int application_id FK
    int round_id FK
    datetime scheduled_at
    string mode
    string meeting_link
    int branch_id FK
    string status
    int previous_interview_id FK "recursive"
  }
  Interview_Panel {
    int interview_id PK, FK
    int recruiter_id PK, FK
    string panel_role
  }
  Interview_Feedback {
    int feedback_id PK
    int interview_id FK
    int recruiter_id FK
    int rating
    text comments
    string recommendation
  }
  Offer {
    int offer_id PK
    int application_id FK
    int currency_id FK
    decimal offered_salary
    date start_date
    date expiry_date
    string status
    int issued_by FK
  }
  Employment_Contract {
    int contract_id PK
    int offer_id FK
    string contract_type
    date start_date
    date end_date
    datetime signed_at
  }
  Job_Posting ||--o{ Application : "job_id"
  Candidate ||--o{ Application : "candidate_id"
  Resume ||--o{ Application : "resume_id"
  Application_Status ||--o{ Application : "status_id"
  Application_Source ||--o{ Application : "source_id"
  Application ||--o{ Application : "previous_application_id"
  Application ||--o{ Application_Status_History : "application_id"
  Application_Status ||--o{ Application_Status_History : "status_id"
  User ||--o{ Application_Status_History : "changed_by"
  Application ||--o{ Application_Answer : "application_id"
  Job_Question ||--o{ Application_Answer : "question_id"
  Application ||--o{ Rejection_Reason : "application_id"
  Recruiter ||--o{ Rejection_Reason : "rejected_by"
  Application ||--o{ Recruiter_Note : "application_id"
  Recruiter ||--o{ Recruiter_Note : "recruiter_id"
  Application ||--o{ Background_Check : "application_id"
  Candidate ||--o{ Referral : "referrer_id"
  Candidate ||--o{ Referral : "referred_id"
  Job_Posting ||--o{ Referral : "job_id"
  Company ||--o{ Assessment_Template : "company_id"
  User ||--o{ Assessment_Template : "created_by"
  Assessment_Template ||--o{ Assessment_Question : "assessment_id"
  Assessment_Template ||--o{ Candidate_Assessment_Attempt : "assessment_id"
  Application ||--o{ Candidate_Assessment_Attempt : "application_id"
  Candidate_Assessment_Attempt ||--o{ Assessment_Answer : "attempt_id"
  Assessment_Question ||--o{ Assessment_Answer : "question_id"
  Candidate_Assessment_Attempt ||--o| Assessment_Result : "attempt_id"
  Application ||--o{ Interview : "application_id"
  Interview_Round ||--o{ Interview : "round_id"
  Branch ||--o{ Interview : "branch_id"
  Interview |o--o| Interview : "previous_interview_id"
  Interview ||--o{ Interview_Panel : "interview_id"
  Recruiter ||--o{ Interview_Panel : "recruiter_id"
  Interview ||--o{ Interview_Feedback : "interview_id"
  Recruiter ||--o{ Interview_Feedback : "recruiter_id"
  Application ||--o{ Offer : "application_id"
  Currency ||--o{ Offer : "currency_id"
  Recruiter ||--o{ Offer : "issued_by"
  Offer ||--o{ Employment_Contract : "offer_id"
```

## G. Communication, Content & Support

```mermaid
erDiagram
  Message {
    int message_id PK
    int sender_id FK
    int receiver_id FK
    int application_id FK
    text body
    datetime sent_at
    boolean is_read
    int parent_message_id FK "recursive"
  }
  Message_Attachment {
    int attachment_id PK
    int message_id FK
    string file_path
    string file_type
  }
  Email_Template {
    int template_id PK
    int company_id FK
    string name
    string subject
    text body
  }
  Support_Ticket {
    int ticket_id PK
    int user_id FK
    int assigned_admin_id FK
    string subject
    string status
    string priority
    datetime created_at
  }
  Ticket_Reply {
    int reply_id PK
    int ticket_id FK
    int user_id FK
    text body
    datetime sent_at
  }
  Career_Article {
    int article_id PK
    int author_id FK
    string title
    text body
    string category
    datetime published_at
  }
  Article_Comment {
    int comment_id PK
    int article_id FK
    int user_id FK
    text body
    datetime created_at
    int parent_comment_id FK "recursive"
  }
  User ||--o{ Message : "sender_id"
  User ||--o{ Message : "receiver_id"
  Application ||--o{ Message : "application_id"
  Message ||--o{ Message : "parent_message_id"
  Message ||--o{ Message_Attachment : "message_id"
  Company ||--o{ Email_Template : "company_id"
  User ||--o{ Support_Ticket : "user_id"
  Admin ||--o{ Support_Ticket : "assigned_admin_id"
  Support_Ticket ||--o{ Ticket_Reply : "ticket_id"
  User ||--o{ Ticket_Reply : "user_id"
  Admin ||--o{ Career_Article : "author_id"
  Career_Article ||--o{ Article_Comment : "article_id"
  User ||--o{ Article_Comment : "user_id"
  Article_Comment ||--o{ Article_Comment : "parent_comment_id"
```

## H. Billing

```mermaid
erDiagram
  Subscription_Plan {
    int plan_id PK
    string name
    decimal price
    int currency_id FK
    int duration_days
    int max_job_posts
  }
  Company_Subscription {
    int subscription_id PK
    int company_id FK
    int plan_id FK
    date start_date
    date end_date
    string status
  }
  Payment {
    int payment_id PK
    int subscription_id FK
    decimal amount
    string method
    datetime paid_at
    string transaction_ref
  }
  Invoice {
    int invoice_id PK
    int payment_id FK
    string invoice_number
    datetime issued_at
    decimal tax_amount
  }
  Currency ||--o{ Subscription_Plan : "currency_id"
  Company ||--o{ Company_Subscription : "company_id"
  Subscription_Plan ||--o{ Company_Subscription : "plan_id"
  Company_Subscription ||--o{ Payment : "subscription_id"
  Payment ||--o{ Invoice : "payment_id"
```
