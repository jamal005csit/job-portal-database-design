r"""Build Power BI-ready Parquet marts from the PostgreSQL demo database.

DuckDB is used only as an ETL/analytics engine: it attaches PostgreSQL with
the `postgres` extension, materialises a small star schema plus the reporting
marts, and writes one Parquet file per table into exports/powerbi/.

Usage:
    python db/duckdb/export_powerbi.py
    python db/duckdb/export_powerbi.py --out C:\temp\powerbi

Requires: pip install duckdb
Credentials are read from .env (POSTGRES_* or DATABASE_URL) or the environment.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote, urlparse

try:
    import duckdb
except ImportError:
    sys.exit("DuckDB is not installed. Run: python -m pip install duckdb")

ROOT = Path(__file__).resolve().parents[2]

# --------------------------------------------------------------------------
# SQL templates. {schema} is the attached PostgreSQL catalog (default: pg).
# --------------------------------------------------------------------------
MARTS: list[tuple[str, str]] = [
    ("dim_job", """
SELECT j.job_id, j.title, c.name AS company, i.name AS industry,
       et.name AS employment_type, el.name AS experience_level,
       cur.code AS currency, j.salary_min, j.salary_max, j.vacancies,
       j.posted_date, j.deadline, j.status, j.reposted_from_job_id,
       br.name AS branch, ci.name AS city, co.name AS country
FROM {schema}.job_posting j
LEFT JOIN {schema}.company c           ON c.company_id = j.company_id
LEFT JOIN {schema}.industry i          ON i.industry_id = c.industry_id
LEFT JOIN {schema}.employment_type et  ON et.type_id = j.type_id
LEFT JOIN {schema}.experience_level el ON el.level_id = j.level_id
LEFT JOIN {schema}.currency cur        ON cur.currency_id = j.currency_id
LEFT JOIN {schema}.branch br           ON br.branch_id = j.branch_id
LEFT JOIN {schema}.address ad          ON ad.address_id = br.address_id
LEFT JOIN {schema}.city ci             ON ci.city_id = ad.city_id
LEFT JOIN {schema}.country co          ON co.country_id = ci.country_id
"""),
    ("dim_candidate", """
SELECT ca.candidate_id, ca.first_name || ' ' || ca.last_name AS candidate_name,
       ca.headline, ca.gender, ca.expected_salary, ca.availability_date,
       ca.birth_date, nat.name AS nationality, ci.name AS city, co.name AS country
FROM {schema}.candidate ca
LEFT JOIN {schema}.country nat  ON nat.country_id = ca.nationality_id
LEFT JOIN {schema}.address ad   ON ad.address_id = ca.address_id
LEFT JOIN {schema}.city ci      ON ci.city_id = ad.city_id
LEFT JOIN {schema}.country co   ON co.country_id = ci.country_id
"""),
    ("dim_company", """
SELECT c.company_id, c.name AS company, i.name AS industry, c.size,
       c.website, c.founded_year, c.parent_company_id, co.name AS country
FROM {schema}.company c
LEFT JOIN {schema}.industry i ON i.industry_id = c.industry_id
LEFT JOIN {schema}.branch br  ON br.company_id = c.company_id AND br.is_headquarters = TRUE
LEFT JOIN {schema}.address ad ON ad.address_id = br.address_id
LEFT JOIN {schema}.city ci    ON ci.city_id = ad.city_id
LEFT JOIN {schema}.country co ON co.country_id = ci.country_id
"""),
    ("fact_application", """
WITH offer_stats AS (
  SELECT application_id, COUNT(*) AS offer_count,
         SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS accepted_offers
  FROM {schema}.offer GROUP BY 1
), interview_stats AS (
  SELECT application_id, COUNT(*) AS interview_count,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_interviews
  FROM {schema}.interview GROUP BY 1
), signed_contract AS (
  SELECT o.application_id, MIN(ec.signed_at) AS signed_at
  FROM {schema}.employment_contract ec
  JOIN {schema}.offer o ON o.offer_id = ec.offer_id
  GROUP BY 1
)
SELECT a.application_id, a.job_id, a.candidate_id,
       st.name AS application_status, src.name AS source,
       a.applied_at,
       COALESCE(os.offer_count, 0) AS offer_count,
       COALESCE(os.accepted_offers, 0) AS accepted_offers,
       COALESCE(ist.interview_count, 0) AS interview_count,
       COALESCE(ist.completed_interviews, 0) AS completed_interviews,
       sc.signed_at,
       CASE WHEN sc.signed_at IS NOT NULL
            THEN DATE_DIFF('day', CAST(a.applied_at AS DATE), CAST(sc.signed_at AS DATE))
       END AS days_to_hire
FROM {schema}.application a
LEFT JOIN {schema}.application_status st  ON st.status_id = a.status_id
LEFT JOIN {schema}.application_source src ON src.source_id = a.source_id
LEFT JOIN offer_stats os       ON os.application_id = a.application_id
LEFT JOIN interview_stats ist  ON ist.application_id = a.application_id
LEFT JOIN signed_contract sc   ON sc.application_id = a.application_id
"""),
    ("fact_interview", """
SELECT i.interview_id, i.application_id, a.job_id, a.candidate_id,
       r.name AS round_name, i.scheduled_at, i.mode, i.status, i.branch_id,
       COALESCE(f.feedback_count, 0) AS feedback_count, f.avg_rating
FROM {schema}.interview i
LEFT JOIN {schema}.interview_round r ON r.round_id = i.round_id
LEFT JOIN (
  SELECT interview_id, COUNT(*) AS feedback_count, AVG(rating) AS avg_rating
  FROM {schema}.interview_feedback GROUP BY 1
) f ON f.interview_id = i.interview_id
LEFT JOIN {schema}.application a ON a.application_id = i.application_id
"""),
    ("dim_date", """
SELECT CAST(d AS DATE) AS date_key,
       YEAR(CAST(d AS DATE)) AS year,
       QUARTER(CAST(d AS DATE)) AS quarter,
       MONTH(CAST(d AS DATE)) AS month,
       DAY(CAST(d AS DATE)) AS day,
       DAYNAME(CAST(d AS DATE)) AS day_name
FROM generate_series(DATE '2025-01-01', DATE '2027-12-31', INTERVAL 1 DAY) t(d)
"""),
    ("mart_hiring_funnel",      "SELECT * FROM {schema}.v_hiring_funnel"),
    ("mart_pipeline_status",    "SELECT * FROM {schema}.v_application_pipeline"),
    ("mart_time_to_hire",       "SELECT * FROM {schema}.v_time_to_hire"),
    ("mart_company_engagement", "SELECT * FROM {schema}.v_company_engagement"),
    ("mart_candidate_skills",   "SELECT * FROM {schema}.v_candidate_skill_match"),
    ("mart_active_jobs",        "SELECT * FROM {schema}.v_active_jobs"),
]


def read_env() -> dict[str, str]:
    """Minimal .env reader (no external dependency)."""
    values: dict[str, str] = {}
    path = ROOT / ".env"
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def pg_config(env: dict[str, str]) -> dict[str, object]:
    url = os.environ.get("DATABASE_URL") or env.get("DATABASE_URL")
    if url:
        u = urlparse(url)
        return {
            "host": u.hostname or "localhost",
            "port": u.port or 5432,
            "database": unquote(u.path).lstrip("/") or "job_portal",
            "user": unquote(u.username or "postgres"),
            "password": unquote(u.password or ""),
        }
    get = lambda key: os.environ.get(key) or env.get(key, "")
    return {
        "host": get("POSTGRES_HOST") or "localhost",
        "port": int(get("POSTGRES_PORT") or 5432),
        "database": get("POSTGRES_DB") or "job_portal",
        "user": get("POSTGRES_USER") or "postgres",
        "password": get("POSTGRES_PASSWORD") or os.environ.get("PGPASSWORD", ""),
    }


def attach_postgres(con, cfg: dict[str, object], alias: str) -> None:
    if not cfg["password"]:
        raise SystemExit(
            "No PostgreSQL password found. Set POSTGRES_PASSWORD in .env "
            "or export PGPASSWORD before running."
        )
    password = str(cfg["password"]).replace("'", "''")
    conn = (f"dbname={cfg['database']} host={cfg['host']} "
            f"port={cfg['port']} user={cfg['user']} password={password}")
    try:
        con.execute("INSTALL postgres")
        con.execute("LOAD postgres")
        con.execute(f"ATTACH '{conn}' AS {alias} (TYPE POSTGRES)")
    except Exception as exc:
        raise SystemExit(
            f"Could not attach PostgreSQL ({cfg['host']}:{cfg['port']}): {exc}\n"
            "Make sure the server is running and db/setup_postgres.ps1 was executed."
        ) from exc


def build_marts(con, schema: str = "pg") -> None:
    for name, sql in MARTS:
        con.execute(f"CREATE OR REPLACE TABLE {name} AS {sql.format(schema=schema)}")


def export_marts(con, out_dir: Path, source: str) -> dict[str, int]:
    out_dir.mkdir(parents=True, exist_ok=True)
    counts: dict[str, int] = {}
    for name, _ in MARTS:
        count = con.execute(f"SELECT count(*) FROM {name}").fetchone()[0]
        target = str(out_dir / f"{name}.parquet").replace("\\", "/")
        con.execute(f"COPY {name} TO '{target}' (FORMAT PARQUET)")
        counts[name] = count
        print(f"  {name:26s} {count:6,d} rows -> {target}")
    manifest = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": source,
        "tables": counts,
    }
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    return counts


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=ROOT / "exports" / "powerbi",
                    help="directory for Parquet output (default: exports/powerbi)")
    ap.add_argument("--schema", default="pg",
                    help="PostgreSQL catalog alias used in SQL (default: pg)")
    ap.add_argument("--no-attach", action="store_true",
                    help="skip INSTALL/LOAD/ATTACH (for testing with local stub tables)")
    args = ap.parse_args()

    con = duckdb.connect()  # in-memory; nothing persisted except Parquet files
    source = "local DuckDB stub schema"
    if not args.no_attach:
        cfg = pg_config(read_env())
        attach_postgres(con, cfg, args.schema)
        source = f"postgresql://{cfg['host']}:{cfg['port']}/{cfg['database']}"

    print(f"Building {len(MARTS)} marts from {source} ...")
    build_marts(con, args.schema)
    counts = export_marts(con, args.out, source)
    print(f"\nDone: {len(counts)} Parquet files in {args.out}")


if __name__ == "__main__":
    main()
