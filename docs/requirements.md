# Job Portal & Recruitment System - Business & System Requirements

## 1. Introduction

The Job Portal & Recruitment System is an online platform that connects job seekers, employers, and recruiters throughout the hiring process. Employers can post job openings with requirements, salary, and location. Job seekers can search, filter, and apply for positions by skills, experience, and job type. Applications are tracked from submission through shortlisting, interviews, and offers. The system also provides skill-based candidate matching, interview scheduling, notifications, and analytics on hiring trends and in-demand skills.

---

## 2. Stakeholders

| Stakeholder | Role | Key Needs |
|---|---|---|
| **Job Seeker (Candidate)** | End user searching for employment | Find relevant jobs, submit applications, manage profile, track application status, receive notifications |
| **Recruiter** | Company representative managing the hiring pipeline | Post jobs, review applications, shortlist candidates, schedule interviews, send offers, manage talent pools |
| **Employer / Company** | Organization with hiring needs | Advertise openings, manage recruiters, access hiring analytics, brand presence |
| **Platform Administrator** | System operator | Manage users, moderate content, verify companies, resolve tickets, monitor system |
| **System Owner** | Business stakeholder | Revenue from subscriptions, platform growth, data-driven insights |

---

## 3. Functional Requirements

### FR1 - User Management
- FR1.1: Register and authenticate users (candidates, recruiters, admins)
- FR1.2: Role-based access control (RBAC) via roles and permissions
- FR1.3: Account status management (active, pending, suspended, deactivated)
- FR1.4: Login history tracking with IP and device logging

### FR2 - Candidate Profile
- FR2.1: Create and edit a detailed profile (name, headline, summary, expected salary, availability). A profile need not include an address.
- FR2.2: Add and manage education history with degree level and institution
- FR2.3: Add and manage work experience with current-position tracking
- FR2.4: Add skills with proficiency level and years of experience
- FR2.5: Add certifications with issue/expiry dates and credential URLs
- FR2.6: Add languages with proficiency levels
- FR2.7: Upload multiple resumes (one set as primary)
- FR2.8: Add portfolio projects and professional references
- FR2.9: Connect with other candidates (professional network)

### FR3 - Job Posting & Discovery
- FR3.1: Companies post jobs with title, description, requirements, salary range, location, and vacancies. Remote jobs need not specify a branch.
- FR3.2: Jobs may specify a job category, employment type, and experience level
- FR3.3: Required and preferred skills are associated with each job
- FR3.4: Jobs can be tagged (Urgent, Featured, Remote, etc.)
- FR3.5: Job reposting: link a job to its original version. Original postings have no predecessor.
- FR3.6: Candidates can save/favorite jobs and set up keyword-based job alerts. Keywords alone suffice; both city and category are optional.
- FR3.7: Candidates can follow companies
- FR3.8: Job view tracking for analytics

### FR4 - Application Pipeline
- FR4.1: Candidates submit applications with a cover letter, an optional resume, and answers to screening questions. An initial application has no predecessor.
- FR4.2: Applications progress through status stages: Applied → Screening → Interview → Assessment → Offer → Hired / Rejected / Withdrawn
- FR4.3: Full status change history recorded with timestamps and notes
- FR4.4: Recruiters can add private notes on applications
- FR4.5: Referral system: candidates can refer other candidates to jobs
- FR4.6: Rejection reasons recorded when applications are declined

### FR5 - Assessment & Evaluation
- FR5.1: Companies create assessment templates with questions, passing score, and time limit
- FR5.2: Multiple question types: multiple-choice, true/false, short answer, coding
- FR5.3: Difficulty levels: easy, medium, hard
- FR5.4: Candidates take assessments linked to their application (multiple attempts permitted)
- FR5.5: Auto-grading or manual scoring of answers
- FR5.6: Assessment results with score, percentage, and pass/fail status

### FR6 - Interview Management
- FR6.1: Schedule interviews with date/time, mode (online/in-person/phone), and meeting link. Online and phone interviews need no branch.
- FR6.2: Organize interviews into rounds (HR, Technical, Managerial, Final)
- FR6.3: Form interview panels with assigned recruiters and roles (chair, member, observer)
- FR6.4: Collect structured feedback per interviewer with rating, comments, recommendation
- FR6.5: Track interview status (scheduled, cancelled, completed, no-show)
- FR6.6: Link sequential interview rounds (previous_interview_id). The first round has no predecessor. Each round may have at most one predecessor and one successor.

### FR7 - Offer & Contract Management
- FR7.1: Extend job offers with salary, currency, start date, and expiry
- FR7.2: Track offer status (pending, accepted, declined, expired, withdrawn)
- FR7.3: Generate employment contracts upon offer acceptance
- FR7.4: Support contract types: permanent, fixed term, internship, consultancy

### FR8 - Communication & Notifications
- FR8.1: In-platform messaging between users (candidate–recruiter, optionally linked to an application)
- FR8.2: File attachments on messages
- FR8.3: Threaded message replies. A top-level message has no parent.
- FR8.4: Email templates per company for standardized communication
- FR8.5: System notifications for status changes, interviews, offers, rejections

### FR9 - Company & Employer Tools
- FR9.1: Company profile with industry, size, description, logo, website
- FR9.2: Multi-branch support with addresses
- FR9.3: Department hierarchy (recursive: department → sub-department). A top-level department has no parent.
- FR9.4: Recruiter management with optional mentor and supervisor assignments; either or both may be absent
- FR9.5: Company benefits listing (per company and per job)
- FR9.6: Talent pools for grouping and tracking promising candidates
- FR9.7: Company reviews by candidates (1–5 rating)
- FR9.8: Company verification with document upload and admin approval. A verifier may be assigned after submission.

### FR10 - Content & Support
- FR10.1: Career advice articles published by admins with user comments
- FR10.2: Nested comment threads. A top-level comment has no parent.
- FR10.3: Support ticket system (open, in progress, resolved). New tickets may be unassigned.
- FR10.4: Ticket replies tracked by user
- FR10.5: Job reporting by users with admin review. Reports may initially have no reviewer.

### FR11 - Billing & Subscription
- FR11.1: Subscription plans with pricing, duration, and job post limits
- FR11.2: Company subscriptions with start/end dates
- FR11.3: Payment tracking with method, amount, and transaction reference
- FR11.4: Invoice generation with tax amount and unique invoice number

### FR12 - Audit & Analytics
- FR12.1: Audit log for every data-changing action (who, what, when)
- FR12.2: Hiring funnel analytics: views → applications → interviews → offers → hires
- FR12.3: In-demand skills report
- FR12.4: Salary analytics by city and experience level
- FR12.5: Application source effectiveness
- FR12.6: Time-in-pipeline / aging report
- FR12.7: Company engagement metrics (reviews, followers, active jobs)
- FR12.8: Candidate–job skill matching report

### FR13 - Integration
- FR13.1: Power BI embedded dashboard for real-time analytics (configurable)
- FR13.2: REST API for querying data (predefined query catalog)
- FR13.3: LLM-powered natural-language query interface (text-to-SQL)
- FR13.4: Background check integration with third-party providers

---

## 4. Non-Functional Requirements

| NFR | Category | Description |
|---|---|---|
| NFR1 | **Performance** | Database queries must return within 8 seconds (enforced by `statement_timeout`) |
| NFR2 | **Security** | Password hashing (bcrypt), parameterized queries (SQL injection prevention), role-based access control, read-only API role (`jobportal_app`) |
| NFR3 | **Availability** | System must remain available 24/7 with connection pooling (max 5 connections) |
| NFR4 | **Data Integrity** | All foreign keys enforced; UNIQUE constraints on business-critical combinations; CHECK constraints on enumerated values |
| NFR5 | **Auditability** | Every write operation logged with user, action, table, record, and timestamp |
| NFR6 | **Scalability** | Any relational database compatible with PostgreSQL; schema supports multi-country, multi-currency operations |
| NFR7 | **Usability** | Responsive web interface; dark color scheme; accessible (skip links, ARIA roles, live regions, keyboard navigation) |
| NFR8 | **Internationalization** | Support for Arabic, English (ISO language codes), multiple currencies, and country-specific salary data |

---

## 5. Constraints

1. **Database**: PostgreSQL 13+ or compatible (uses `serial`, `CHECK`, `BOOLEAN`, window functions, `UNIQUE (a,b)`)
2. **Backend**: Node.js ≥ 20.6 with Express 4 and pg driver
3. **Frontend**: Vanilla JavaScript (no framework), modern browsers
4. **LLM**: Any OpenAI-compatible chat API endpoint (configurable via environment variable); cost-optimized (only schema sent as context, not table data)
