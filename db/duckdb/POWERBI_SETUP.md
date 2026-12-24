# Local PostgreSQL → DuckDB → Power BI (demo setup)

Three layers:

| Layer | Role |
|---|---|
| **PostgreSQL** | System of record. Loads `schema.sql`, `seed_realistic.sql`, `views.sql`, `intelligence_views.sql`. |
| **DuckDB** | Local ETL engine. Reads PostgreSQL, builds a small star schema, writes Parquet. |
| **Power BI** | Charts. Either connects to PostgreSQL views directly or imports the Parquet files. |

> Do **not** try to run `db/schema.sql` in DuckDB — it is PostgreSQL DDL
> (`serial`, `pg_get_serial_sequence`, `ALTER TABLE … ADD CONSTRAINT`).

---

## 1. Install and load PostgreSQL (Windows)

```powershell
winget install PostgreSQL.PostgreSQL.17
# choose a postgres password; default port 5432
```

Then run the bootstrap script from the repository root:

```powershell
.\db\duckdb\setup_postgres.ps1 -Password 'your_password' -WriteEnv
```

What it does:
1. creates `job_portal` (use `-Recreate` to drop/reload an existing one),
2. loads `schema.sql` → `seed_realistic.sql` → `views.sql` → `intelligence_views.sql` → `roles.sql` → `roles_chatbot.sql`,
3. verifies 84 tables / 250 users / 120 jobs / 817 applications / 18 views,
4. with `-WriteEnv`, writes a git-ignored `.env` for the Node API and DuckDB.

Useful variants:
```powershell
.\db\duckdb\setup_postgres.ps1 -Recreate -WriteEnv     # clean reload
.\db\duckdb\setup_postgres.ps1 -SkipRoles              # keep existing DB roles
.\db\duckdb\setup_postgres.ps1 -PgBin "C:\Program Files\PostgreSQL\16\bin" -Password '...'
```

Verify manually:
```powershell
$env:PGPASSWORD='your_password'
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -d job_portal -c 'SELECT count(*) FROM "User";'
```

Start the API with real data instead of mocks: `npm start`.

---

## 2. Build Power BI extracts with DuckDB

```powershell
python -m pip install duckdb      # you already have 2.0.0
python db/duckdb/export_powerbi.py
```

Output (default `exports/powerbi/`):

| File | Use |
|---|---|
| `fact_application.parquet` | Application counts by status/source/time, days-to-hire |
| `fact_interview.parquet` | Interview volume, modes, feedback ratings |
| `dim_job.parquet` | Job attributes: title, company, industry, salary, location |
| `dim_candidate.parquet` | Candidate profile attributes |
| `dim_company.parquet` | Company attributes |
| `dim_date.parquet` | Date dimension (2025–2027) for time intelligence |
| `mart_hiring_funnel.parquet` | Per-job views → applications → interviews → offers → hires |
| `mart_pipeline_status.parquet` | Application status breakdown |
| `mart_time_to_hire.parquet` | Days from application to signed contract |
| `mart_company_engagement.parquet` | Reviews, rating, followers, active jobs |
| `mart_candidate_skills.parquet` | Skills listed per candidate |
| `mart_active_jobs.parquet` | Published jobs with company/location context |
| `manifest.json` | Row counts + generation timestamp |

Re-run the script after any data change; it overwrites the Parquet files.

---

## 3. Connect Power BI

### Option A — direct PostgreSQL connection (live source)
1. **Get Data → Database → PostgreSQL Database**
2. Server: `localhost:5432`, Database: `job_portal`
3. Credentials: use `jobportal_reporting` (read-only, from `roles.sql`). Choose its password first: `psql -U postgres -d job_portal -c "\password jobportal_reporting"`.
4. Select the six `v_*` views (and dimension tables if needed).
5. Use **Import** mode for a fast demo. **DirectQuery** needs a Personal Gateway once published.

### Option B — Parquet folder (portable, no DB credentials)
1. **Get Data → File → Folder** → select `exports/powerbi/`
2. **Combine & Transform** → load all Parquet files.
3. Create relationships: `fact_application[job_id] → dim_job[job_id]`,
   `fact_application[candidate_id] → dim_candidate[candidate_id]`,
   `fact_application[applied_at] → dim_date[date_key]` (use a date-only column).

### Chart ideas
| Visual | Dataset / fields |
|---|---|
| Hiring funnel | `mart_hiring_funnel` → views, applications, interviews, offers, hires by job |
| Status donut | `mart_pipeline_status` → application_count by status |
| Jobs by country/industry | `mart_active_jobs` → count by country / industry (map + bar) |
| Time-to-hire histogram | `mart_time_to_hire` → days_to_hire distribution |
| Company engagement | `mart_company_engagement` → avg_rating vs followers scatter |
| Top skills | `mart_candidate_skills` → skills / skills_listed |
| Application trend | `fact_application` + `dim_date` → count by month |

---

## Troubleshooting

- **`password authentication failed`** → check `.env` / `PGPASSWORD`; on Windows the `postgres` user needs a password set during install.
- **`psql.exe not found`** → pass `-PgBin "C:\Program Files\PostgreSQL\17\bin"`.
- **`database already contains tables`** → use `-Recreate` (destructive: reloads the demo dataset).
- **DuckDB `ATTACH` fails** → confirm the server is up, port 5432 is open, and `pg_hba.conf` permits local MD5/SCRAM connections.
- **Power BI can't see views** → grant `SELECT` to the reporting role, run `db/duckdb/roles.sql` after `views.sql` and `intelligence_views.sql`.
