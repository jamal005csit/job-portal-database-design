# Job Portal & Recruitment System — Project Audit & Implementation Log

**Repository:** https://github.com/jamal005csit/job-portal-database-design  
**Date:** November 8, 2026  
**Branch:** main

---

## 1. Initial Assessment: Flaws Found (Priority Order)

### 🔴 Critical
1. **Queries used a completely different schema** — `server/queries.js` queried `customers`/`orders`/`products` from an e-commerce demo, not the job portal ERD.
2. **No executable DDL or data dictionary** — zero `.sql` files; no script to actually create the 84-table database.
3. **Page 3 (LLM text-to-SQL) was an empty stub** — just a "Coming Soon" placeholder.
4. **DBML header said "82 tables"** — should be 84 (8+8+18+10+9+20+7+4 = 84).

### 🟠 Important
5. **Three `category_id` columns mislabeled as "recursive"** — `Skill.category_id` → Skill_Category, `Job_Posting.category_id` → Job_Category, `Job_Alert.category_id` → Job_Category. These are plain foreign keys, not recursive.
6. **Missing constraints across the schema**: no UNIQUE on `User.email`, no UNIQUE guard on `Application(candidate_id, job_id)`, 1:1 relationships not enforced (Rejection_Reason, Invoice, Employment_Contract), no CHECK constraints on status/size/mode columns.
7. **No stakeholder/requirements document** — R#1 deliverable absent from the repo.
8. **`Audit_Log.timestamp`** — column named after a SQL reserved word.

### 🟡 Minor
9. App branded "Meridian" — should reflect Job Portal context.
10. `queries.js` header comment referenced e-commerce schema.
11. Power BI / Explorer pages had no real job-portal query catalog to serve.

---

## 2. Changes Made

### ERD/Documentation Fixes
- **`diagrams/src/job_portal_erd.dbml`**: header 82 → 84; three `category_id` FK notes changed from "Recursive" to correct target tables
- **`README.md`**: same three label corrections in all 8 Mermaid diagrams
- **`docs/requirements.md`** — NEW: 5 stakeholders, 13 functional requirement areas, 8 non-functional requirements, constraints
- **`docs/data_dictionary.md`** — NEW: all 84 tables, every column (type, nullability, PK/FK, CHECK, meaning), ordered by module
- **`docs/reports.md`** — NEW: 10 reports with SQL + full relational algebra notation

### Database Layer (NEW)
- **`db/schema.sql`** — Full PostgreSQL DDL:
  - All 84 tables in dependency order
  - `"User"` quoted (reserved word in Postgres)
  - `UNIQUE` on User.email, Application(candidate_id, job_id)
  - `UNIQUE` on 1:1 relationships: Rejection_Reason.application_id, Invoice.payment_id, Employment_Contract.offer_id, Assessment_Result.attempt_id
  - `CHECK` constraints on all enumerated columns (status, gender, size, proficiency, frequency, mode, priority, contract_type, etc.)
  - `CHECK` bounds on rating (1–5), gpa (0–4), founded_year (≥1800), percentages (0–100)
  - `CHECK (candidate_id <> connected_candidate_id)` on Candidate_Connection
  - `CHECK (sender_id <> receiver_id)` on Message
  - `CHECK (referrer_id <> referred_id)` on Referral
  - `Audit_Log.timestamp` → `occurred_at`
  - 19 indexes on common query patterns
  - Circular FK resolution via ALTER TABLE at the end
- **`db/seed.sql`** — Realistic demo dataset:
  - 6 countries, 10 cities, 5 addresses, 5 currencies, 5 languages
  - 7 industries (with parent-child: IT → Software/Data/AI/Cyber)
  - 5 employment types, 5 experience levels, 6 degree levels, 5 certifications, 7 benefits, 5 tags
  - 4 job categories (with parent-child: Engineering → Backend/Frontend/Full-Stack/DevOps/Data)
  - 8 application statuses, 5 sources, 4 interview rounds
  - 4 roles, 6 permissions, 7 role-permission mappings
  - 10 users (1 super admin, 1 admin, 5 candidates, 3 recruiters)
  - 4 companies with branches, departments, benefits, recruiters
  - 5 candidates with skills, languages, resumes, education, work experience
  - 9 job postings (8 published, 1 draft) with skills, benefits, tags, questions
  - 10 applications with status history, recruiter notes, rejection reasons
  - 3 interviews with panels and feedback
  - 2 assessment templates with questions
  - 4 subscriptions, 4 payments, 4 invoices
  - Messages, notifications, login history, job views, referrals, saved jobs, follows, job alerts
- **`db/views.sql`** — 6 analytical views + 6 synonym alias views:
  - `v_active_jobs` / `syn_job_list`
  - `v_hiring_funnel` / `syn_funnel`
  - `v_candidate_skill_match` / `syn_skills`
  - `v_time_to_hire` / `syn_tth`
  - `v_application_pipeline` / `syn_pipeline`
  - `v_company_engagement` / `syn_engagement`
- **`db/roles.sql`** — 3 PostgreSQL roles:
  - `jobportal_app` — SELECT-only (API consumer)
  - `jobportal_admin` — full CRUD (admin panel)
  - `jobportal_reporting` — views-only (dashboard/analytics)

### Server Layer
- **`server/queries.js`** — Replaced e-commerce queries with 10 job-portal analytical reports:
  1. Core System Metrics (UNION ALL, aggregates)
  2. Hiring Funnel by Job (CTE, LEFT JOINs, aggregate with CASE)
  3. Most In-Demand Skills (JOINs, COUNT DISTINCT, AVG)
  4. Average Salary by City (5-table JOIN chain, AVG/MIN/MAX)
  5. Applications by Status (GROUP BY, scalar subquery, percentage)
  6. Applications Aging (DENSE_RANK window function, date arithmetic)
  7. Source Effectiveness (CASE conditional aggregation)
  8. Candidate–Job Skill Match (correlated NOT EXISTS anti-join)
  9. Company Engagement (multiple LEFT JOINs)
  10. Salary vs. Experience Level (AVG with arithmetic in aggregate)
  - Each query has matching mock rows so the app runs without a DB
- **`server/db.js`** — Extended with:
  - `runRaw(sql, limit)` — executes pre-validated SELECT/WITH statements (for LLM)
  - `buildSchemaDigest()` — builds a ~1,500-token schema catalog from information_schema at boot
  - `getSchemaDigest()` — returns the cached digest for the LLM endpoint
- **`server/index.js`** — Extended with:
  - `POST /api/ask` endpoint: natural-language → text-to-SQL → execute → SQL-to-text
  - Guardrails: only SELECT/WITH allowed, LIMIT 25 injected, 8s timeout, one retry on DB error
  - `/api/config` now also reports `llmEnabled` status
  - Boot sequence builds schema digest on startup

### Frontend Layer
- **`public/index.html`** — Rebranded:
  - Title: "Meridian" → "Job Portal"
  - Dashboard hero: "Data, Designed to Be Understood" → "Job Portal & Recruitment Analytics Dashboard"
  - Flow steps: "Database → Data → Analytics → Insights" → "Job Postings → Applications → Pipeline → Analytics"
  - Nav: "Coming Soon" → "Ask AI"
  - Page 3: full chat UI with input bar and send button
- **`public/app.js`** — Rewritten:
  - Route "soon" → "ask"
  - `initAsk()`: checks LLM config, sets up chat input
  - `submitAsk()`: sends question → renders SQL (collapsible) → answer text → result table
  - Banner text references Job Portal
- **`public/styles.css`** — Extended with:
  - `.ask-container`, `.ask-chat`, `.ask-bar` layout
  - `.bubble` (user/assistant/system) with distinct colors
  - `.sql-detail` collapsible summary/pre
  - `.load.small` pulse animation for thinking indicator
  - Input bar with focus glow, send button with hover effect

### Configuration
- **`.env.example`** — Added LLM variables:
  - `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`
  - Default model: `gpt-4o-mini` for lowest cost

---

## 3. Requirements Mapping

| Requirement | Status | Deliverable |
|---|---|---|
| R#1 — Business Requirements + Stakeholders | ✅ Done | `docs/requirements.md` |
| R#2 — ERD Design (A3 hard copy) | ✅ Fixed | `README.md` (Mermaid), `diagrams/` (DBML/PNG/SVG) |
| R#3 — DB Schema + Data Dictionary | ✅ Done | `db/schema.sql`, `db/seed.sql`, `docs/data_dictionary.md` |
| R#4 — DQL Reports + Relational Algebra | ✅ Done | `server/queries.js`, `docs/reports.md` |
| Bonus — GUI (DML) | ✅ Done | `public/` (3-page web app) |
| Bonus — Views + Synonyms | ✅ Done | `db/views.sql` |
| Bonus — User Control | ✅ Done | `db/roles.sql` |

---

## 4. LLM Pipeline Design (Page 3)

```
POST /api/ask { question }
         │
         ▼
┌────────────────────────┐
│ Schema Digest (~1500   │  Built once at boot from information_schema
│ tokens, cached in RAM) │  Tables, columns, types, PKs, FKs, NOT NULL
└────────┬───────────────┘
         │
         ▼
┌────────────────────────┐
│ TEXT → SQL             │  1 cheap model call
│ System: schema digest  │  Temperature 0, max_tokens 500
│ + "emit only SELECT"   │  ~800 input tokens → ~100 output tokens
└────────┬───────────────┘
         │
         ▼
┌────────────────────────┐
│ Guardrails             │  Regex: only SELECT/WITH allowed
│                        │  Inject LIMIT 25
│                        │  8s statement_timeout
│                        │  Read-only DB role (jobportal_app)
└────────┬───────────────┘
         │
    ┌────┴────┐
    │ success │  DB error?
    ▼         ▼
┌───────┐ ┌──────────────┐
│ 25    │ │ Retry: send  │  1 cheap model call
│ rows  │ │ error → LLM  │  ~600 input tokens → ~100 output tokens
│ max   │ │ → fix SQL    │
└───┬───┘ └──────┬───────┘
    │            │
    └─────┬──────┘
          ▼
┌────────────────────────┐
│ SQL → TEXT             │  1 cheap model call
│ System: "summarize"    │  ~500 input tokens → ~100 output tokens
│ Input: question +      │  Temperature 0.3
│   result rows (≤25)    │
└────────┬───────────────┘
         │
         ▼
    Response JSON:
    { question, sql, answer, rows, ms }
```

**Cost per question:** 3 small model calls, ~2,500 total input tokens, ~300 output tokens.  
At GPT-4o-mini pricing (~$0.15/1M input, ~$0.60/1M output): **~$0.00056 per question.**

The LLM **never reads table data** — only the schema structure and the final query result (capped at 25 rows).

---

## 5. How to Deploy

```bash
# 1. Clone
git clone https://github.com/jamal005csit/job-portal-database-design.git
cd job-portal-database-design

# 2. Install
npm install

# 3. Set up PostgreSQL
cp .env.example .env
# Edit .env with your Postgres credentials + LLM keys

# 4. Build database
psql -d job_portal -f db/schema.sql
psql -d job_portal -f db/seed.sql
psql -d job_portal -f db/views.sql
psql -d job_portal -f db/roles.sql

# 5. Run
npm run dev
# → http://localhost:3000
```

Without a database, the Explorer serves mock data for all 10 reports. Page 3 requires LLM credentials.

---

## 6. File Inventory (non-node_modules, non-.git)

```
.env.example
.gitignore
README.md
Job_Portal_ERD.xlsx
package.json
db/schema.sql          (NEW)
db/seed.sql            (NEW)
db/views.sql           (NEW)
db/roles.sql           (NEW)
docs/requirements.md   (NEW)
docs/data_dictionary.md(NEW)
docs/reports.md        (NEW)
docs/tables_breakdown.md
docs/Job_Portal_ERD_Entities.docx
diagrams/src/job_portal_erd.dbml  (EDITED)
diagrams/src/job_portal_erd.mmd
diagrams/images/*.png, *.svg
server/index.js        (EDITED)
server/db.js           (EDITED)
server/queries.js      (REWRITTEN)
public/index.html      (REWRITTEN)
public/app.js          (REWRITTEN)
public/styles.css      (EDITED)
```
