# Job Portal database design • change matrix

**Scope:** uploaded project files for `redesigned-platform`, not a live checkout. No commits, pushes, schema migrations or data changes. The supplied `Business-System-Requirements.md` is returned at its specified repository path, `docs/requirements.md`. No corresponding submission PDF was supplied. This matrix is the audit record, not a new academic document.

**Result:** PostgreSQL 16.16 created 84 tables in an isolated database. The catalog contains 432 attributes (289 NOT NULL, 143 nullable), 97 primary-key columns including 13 two-column keys, and 140 foreign keys (97 required, 43 optional). All 21 requested fields are nullable. No documented requirement requires any of those 21 to be mandatory.

## One design rule PostgreSQL does not enforce

The requested ERD, README and FR6.6 describe `Interview.previous_interview_id` as optional one-to-one. The SQL defines a nullable FK without `UNIQUE`. A rollback test inserted **two** successors for the same interview. The diagrams preserve the intended `0..1 ↔ 0..1` rule, and the dictionary, mapping and entity notes distinguish it from SQL enforcement. No uniqueness constraint was added. If database enforcement is wanted later, first review existing duplicate non-null predecessor values, then consider a separately approved UNIQUE constraint. This is not a change to the 12 parent links.

## File-by-file decisions

| File | Changed? | Problem and correction | Validation |
|---|---|---|---|
| `Job_Portal_ERD.xlsx` | Yes | Attributes omitted nullability and the supervisor. Completed the mapping, corrected key labels and counts, and clarified optional participants on the relationship sheets. | Reopened all five sheets and compared each mapped column and its nullability with PostgreSQL. |
| `diagrams/src/job_portal_erd.mmd` | Yes | Mandatory parent symbols hid valid roots and optional FKs. Corrected 42 parent ends, three unique child ends and inaccurate key/recursive labels. | Matched all 140 FKs and rendered the complete source with Mermaid 13. |
| `README.md` | Yes | The eight module diagrams repeated cardinality and attribute errors. Synchronized them with the master ERD and explained the notation and Interview exception. | All eight rendered; their combined fields and links match the full ERD. |
| `diagrams/src/job_portal_erd.dbml` | Yes | Missing mandatory markers, imprecise types and incomplete key definitions obscured constraints. Added explicit `not null`, optional FK notes, defaults, checks, unique keys and corrected reference directions. | Parsed locally with `@dbml/core` 13.1.1 (DBML v2): 84 tables, 432 fields, 140 references, 50 checks. Verified FK targets and required flags. No hosted upload. |
| `docs/data_dictionary.md` | Yes | Blank constraints left nullability ambiguous. Added NULL/NN for every attribute, explicit checks and optionality notes, and fixed the attachment MIME type length. | Compared 432 rows, types, FK targets, PK, single-column UQ and nullability to the catalog. |
| `docs/tables_breakdown.md` | Yes | Supervisor was absent; the old account treated every recursive relationship alike. Added the field, marked FK participation and composite keys, and distinguished the three patterns. | Checked all entity rows against the catalog, including both Recruiter links. |
| `docs/Job_Portal_ERD_Entities.docx` | Yes | The Word tables repeated the same errors. Updated the existing tables and legend, retaining their organization. | Reopened the DOCX and checked all 84 entity rows and the recursive table. Word pagination was not visually tested. |
| `docs/requirements.md` | Yes | Some examples implied required context or omitted initial states. Clarified FR2, FR3, FR4, FR6, FR8, FR9 and FR10, including remote work, first records, independent messages, and pending assignments. | Checked the original stakeholder responsibilities, requirement IDs and unchanged nonfunctional requirements. |
| `diagrams/images/job_portal_erd.svg` | Yes | The old export carried incorrect symbols. Regenerated from Mermaid, using the source DBML module palette with darker headers. Automatic routing and layout differ from the original. | Checked both marker shapes against the expected endpoints for all 140 labeled edges, including separate mentor and supervisor loops. |
| `diagrams/images/job_portal_erd.png` | Yes | Replaced the outdated raster with a full-size rendering of the verified SVG. | Chromium export, 16,015 × 5,286 pixels. Decoded the PNG and inspected the Role loop and labels at full scale. |
| `db/duckdb/schema.sql` | No | All 21 requested FKs were already nullable. Preserved every type, constraint, index and relationship. | Executed the original DDL successfully; see tests below. Output file matches the input byte for byte. |
| `docs/reports.md` | No | The inner joins in Report 4 deliberately exclude branchless jobs. No SQL or algebra change is warranted. | Ran all 10 SQL blocks without error; Report 4 omitted the published branchless job. File matches the input byte for byte. |

## Other conflicts resolved using the DDL

- `Audit_Log.timestamp` in the ERDs, workbook and entity lists is `Audit_Log.occurred_at` in PostgreSQL. The name now matches the implemented column. `Message_Attachment.file_type` is `varchar(120)`, not the dictionary’s `varchar(50)`. The original DBML used 85 type declarations differing from the SQL types or lengths; the corrected file uses the catalog types (`int` plus increment for serial).
- `Talent_Pool_Candidate.added_by` is a nullable FK to Recruiter, not a third PK column. The implemented key is `(pool_id, candidate_id)`. The workbook also included an entity FK-count formula fixed on C2 instead of the current row.
- `Skill.category_id` targets Skill_Category. `Job_Posting.category_id` and `Job_Alert.category_id` target Job_Category. `Application_Answer.question_id` also had a false recursive label: it targets Job_Question. The two Candidate links in each of Candidate_Connection and Referral are ordinary required FKs implementing a recursive M:N relationship, not self-FKs.
- The older DBML missed composite uniqueness on `Application(candidate_id, job_id)` and `Application_Answer(application_id, question_id)`. A previous application link does not override the first constraint. FR3.2 and FR4.1 now distinguish optional classification and resume links from required job and applicant identities.

## Exact relationship changes

Read each row from the referenced table to the referencing table. The 42 originally mandatory-looking parent ends below all allow NULL in PostgreSQL. The three unique, required FKs stay required on the parent side; only their reverse maximum changes. No SQL constraints were modified.

### Direct self-references (12)

Before: exactly one parent. After: zero or one parent, zero or many children.

| Referencing field | References |
|---|---|
| `Role.parent_role_id` | `Role.role_id` |
| `Industry.parent_industry_id` | `Industry.industry_id` |
| `Skill_Category.parent_category_id` | `Skill_Category.category_id` |
| `Company.parent_company_id` | `Company.company_id` |
| `Department.parent_department_id` | `Department.department_id` |
| `Recruiter.mentor_id` | `Recruiter.recruiter_id` |
| `Recruiter.supervisor_id` | `Recruiter.recruiter_id` |
| `Job_Category.parent_category_id` | `Job_Category.category_id` |
| `Job_Posting.reposted_from_job_id` | `Job_Posting.job_id` |
| `Application.previous_application_id` | `Application.application_id` |
| `Message.parent_message_id` | `Message.message_id` |
| `Article_Comment.parent_comment_id` | `Article_Comment.comment_id` |

### Additional requested optional links (9)

Before: exactly one parent. After: zero or one parent, zero or many children.

| Referencing field | References |
|---|---|
| `Candidate.address_id` | `Address.address_id` |
| `Job_Alert.category_id` | `Job_Category.category_id` |
| `Job_Alert.city_id` | `City.city_id` |
| `Company_Verification.verified_by` | `Admin.admin_id` |
| `Job_Posting.branch_id` | `Branch.branch_id` |
| `Job_Report.reviewed_by` | `Admin.admin_id` |
| `Interview.branch_id` | `Branch.branch_id` |
| `Message.application_id` | `Application.application_id` |
| `Support_Ticket.assigned_admin_id` | `Admin.admin_id` |

### Other documented nullable FKs found in the audit (21)

Before: exactly one parent. After: zero or one parent, zero or many children.

| Referencing field | References |
|---|---|
| `User.role_id` | `Role.role_id` |
| `Candidate.nationality_id` | `Country.country_id` |
| `Institution.city_id` | `City.city_id` |
| `Skill.category_id` | `Skill_Category.category_id` |
| `Company.industry_id` | `Industry.industry_id` |
| `Recruiter.department_id` | `Department.department_id` |
| `Talent_Pool.created_by` | `Recruiter.recruiter_id` |
| `Talent_Pool_Candidate.added_by` | `Recruiter.recruiter_id` |
| `Job_Posting.recruiter_id` | `Recruiter.recruiter_id` |
| `Job_Posting.category_id` | `Job_Category.category_id` |
| `Job_Posting.type_id` | `Employment_Type.type_id` |
| `Job_Posting.level_id` | `Experience_Level.level_id` |
| `Job_Posting.currency_id` | `Currency.currency_id` |
| `Application.resume_id` | `Resume.resume_id` |
| `Application.source_id` | `Application_Source.source_id` |
| `Application_Status_History.changed_by` | `User.user_id` |
| `Rejection_Reason.rejected_by` | `Recruiter.recruiter_id` |
| `Assessment_Template.created_by` | `User.user_id` |
| `Offer.currency_id` | `Currency.currency_id` |
| `Offer.issued_by` | `Recruiter.recruiter_id` |
| `Subscription_Plan.currency_id` | `Currency.currency_id` |

### Unique foreign keys (3)

Before: one required parent, many possible children. After: one required parent, zero or one child because the FK is unique.

| Referencing field | References |
|---|---|
| `Rejection_Reason.application_id` | `Application.application_id` |
| `Employment_Contract.offer_id` | `Offer.offer_id` |
| `Invoice.payment_id` | `Payment.payment_id` |

## Execution evidence

The test cluster listened on a private Unix socket. A single transaction inserted root roles, industries, both category types, a company and department; a recruiter without mentor or supervisor; an addressless candidate; an original branchless posting; a keyword-only alert; an initial application; online and phone interviews without branches; a standalone message; a top-level article comment; an unassigned ticket; an unreviewed job report; and a verification awaiting a verifier. The test queried the stored NULLs, exercised the reports, then demonstrated the Interview exception. The transaction was rolled back and the test company was absent afterward. This was a schema and report smoke test, not an application or production-data test.

## Platform features (2026-12-23)

Starting commit `fbb64f8`. This section records the dashboard, reports, Performance Lab, Data Quality and Security additions. The audit above is unchanged.

### Schema preservation

No base table, column, key or constraint was added, changed or removed. `schema.sql`, the seed, the DBML and Mermaid sources, the diagram images, the workbook and `Job_Portal_ERD_Entities.docx` are untouched. The only new database objects are six views (`intelligence_views.sql`), two optional indexes (`performance_indexes.sql`) and logins (`roles.sql`). Columns and constraints of all 84 tables were listed before and after the scripts ran, and the lists were identical.

### Files

| File | Change |
|---|---|
| `db/duckdb/intelligence_views.sql` | New. One row per job and per application, children counted before joining |
| `db/duckdb/performance_indexes.sql` | New, optional. Two indexes with their measurements |
| `db/duckdb/roles.sql` | Fixed passwords and role drops removed; the website login loses `password_hash`; new view-only login `jobportal_insights` |
| `db/duckdb/setup_postgres.ps1` | Could not start (`$Host` is reserved in PowerShell) and pointed to files that do not exist. Fixed, with the current row counts |
| `server/analytics.js`, `report-builder.js`, `performance-lab.js`, `data-quality.js`, `audit-store.js`, `security-center.js`, `filters.js`, `platform-routes.js` | New. One module per feature, shared filter checks, routes |
| `server/auth.js` | New pages in `PAGE_ACCESS`; users start on Market Insights |
| `server/queries.js` | Roles per query, admin-only by default; three public queries added; status names instead of ids in query 6 |
| `server/db.js` | Read-only transactions, audit inserts, optional reporting login; password hashes are no longer read; a PostgreSQL restart no longer stops the server |
| `server/index.js`, `server/chatbot-security.js`, `server/chatbot-sql-validator.js` | Mount the routes; record refused requests; export the function allowlist |
| `public/app.js`, `public/styles.css`, `public/login.html` | The new pages and role descriptions |
| `tests/*` | Six new test files and shared helpers. In `chatbot-security.test.js` one test is stricter: users can no longer run query 6 at all, before only the name column was removed |

Data quality checks live in `server/data-quality.js` only. The optional `data_quality_checks.sql` was not created, because a second copy of the rules could drift.

### Validation

`node --test`: 119 of 119 passed, with PostgreSQL 17.12 and Node.js 26. The setup script was run with PowerShell 7.4 on Linux against an empty server; it was not run on Windows. The assistant was tested with a scripted LLM, not a real provider.
