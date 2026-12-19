import os, duckdb

PG = f"host=localhost port=5432 dbname=job_portal user=postgres password={os.environ['PGPASSWORD']}"
OUT = "exports/powerbi"
os.makedirs(OUT, exist_ok=True)

con = duckdb.connect()
con.execute("INSTALL postgres; LOAD postgres;")
con.execute(f"ATTACH '{PG}' AS pg (TYPE postgres, READ_ONLY);")

views = con.execute("""
    SELECT table_name FROM information_schema.tables
    WHERE table_catalog = 'pg' AND table_schema = 'public' AND table_type = 'VIEW'
""").fetchall()

for (name,) in views:
    path = f"{OUT}/{name}.parquet".replace("\\", "/")
    con.execute(f'COPY (SELECT * FROM pg.public."{name}") TO \'{path}\' (FORMAT parquet)')
    print("exported", name)