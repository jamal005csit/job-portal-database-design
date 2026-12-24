<#
.SYNOPSIS
  Bootstrap the local PostgreSQL database for the Job Portal demo.

.DESCRIPTION
  Creates the job_portal database (optionally re-creating it), loads
  schema.sql -> seed_realistic.sql -> views.sql -> intelligence_views.sql ->
  roles.sql -> roles_chatbot.sql and verifies row counts.
  A database that already has tables is left alone unless you pass -Recreate,
  which DELETES it first.

  Already have the database? Do not use this script; just add the new views:
      psql -d job_portal -v ON_ERROR_STOP=1 -f db/duckdb/intelligence_views.sql

.EXAMPLE
  .\db\duckdb\setup_postgres.ps1

.EXAMPLE
  .\db\duckdb\setup_postgres.ps1 -SkipRoles -WriteEnv

.NOTES
  Requires PostgreSQL 16/17 installed locally, e.g.
      winget install PostgreSQL.PostgreSQL.17
  If psql is not on PATH, pass -PgBin "C:\Program Files\PostgreSQL\17\bin".
#>
param(
  [string]$PgBin     = "C:\Program Files\PostgreSQL\17\bin",
  [Alias("Host")]
  [string]$DbHost    = "localhost",   # $Host itself is reserved by PowerShell
  [int]$Port         = 5432,
  [string]$Database  = "job_portal",
  [string]$User      = "postgres",
  [string]$Password  = "",
  [switch]$Recreate,
  [switch]$SkipRoles,
  [switch]$WriteEnv
)

$ErrorActionPreference = "Stop"

# --- locate psql -----------------------------------------------------------
$psql = Join-Path $PgBin "psql.exe"
if (-not (Test-Path $psql)) {
  $found = Get-Command psql -ErrorAction SilentlyContinue
  if ($found) { $psql = $found.Source }
  else {
    throw "psql.exe not found. Install PostgreSQL (winget install PostgreSQL.PostgreSQL.17) or pass -PgBin."
  }
}
Write-Host "Using psql: $psql"

# --- credentials -----------------------------------------------------------
if ([string]::IsNullOrWhiteSpace($Password)) {
  $secure = Read-Host "Password for $User@$DbHost" -AsSecureString
  $Password = [System.Net.NetworkCredential]::new("", $secure).Password
}
$env:PGPASSWORD = $Password

function Invoke-Psql([string]$dbName, [string[]]$psqlArgs) {
  & $psql -h $DbHost -p $Port -U $User -d $dbName -v ON_ERROR_STOP=1 @psqlArgs
  if ($LASTEXITCODE -ne 0) { throw "psql failed with exit code $LASTEXITCODE" }
}

# --- create / recreate database --------------------------------------------
$exists = "$(& $psql -h $DbHost -p $Port -U $User -d postgres -tAc `
  "SELECT 1 FROM pg_database WHERE datname = '$Database'")".Trim()   # quoted: no row means $null
if ($LASTEXITCODE -ne 0) { throw "Cannot connect to PostgreSQL at ${DbHost}:${Port}" }

if ($exists -eq "1") {
  $tableCount = [int](& $psql -h $DbHost -p $Port -U $User -d $Database -tAc `
    "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'").Trim()
  if ($tableCount -gt 0) {
    if (-not $Recreate) {
      throw "Database '$Database' already contains $tableCount tables. Use -Recreate to drop and reload it."
    }
    Write-Host "Dropping existing database '$Database' ..."
    & $psql -h $DbHost -p $Port -U $User -d postgres -tAc `
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$Database' AND pid <> pg_backend_pid();" | Out-Null
    & $psql -h $DbHost -p $Port -U $User -d postgres -c "DROP DATABASE $Database;"
    if ($LASTEXITCODE -ne 0) { throw "Could not drop database '$Database'" }
    $exists = ""
  }
}
if ($exists -ne "1") {
  Write-Host "Creating database '$Database' ..."
  & $psql -h $DbHost -p $Port -U $User -d postgres -c "CREATE DATABASE $Database;"
  if ($LASTEXITCODE -ne 0) { throw "Could not create database '$Database'" }
}

# --- load SQL files in dependency order ------------------------------------
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)   # this file is in db/duckdb
$files = @("db/duckdb/schema.sql", "db/seed_realistic.sql", "db/duckdb/views.sql", "db/duckdb/intelligence_views.sql")
if (-not $SkipRoles) { $files += "db/duckdb/roles.sql", "db/duckdb/roles_chatbot.sql" }

foreach ($file in $files) {
  $path = Join-Path $root $file
  if (-not (Test-Path $path)) { throw "Missing file: $path" }
  Write-Host "Loading $file ..."
  Invoke-Psql $Database @("-q", "-f", $path)
}
Invoke-Psql $Database @("-q", "-c", "ANALYZE")   # fresh statistics for the query planner

# --- verify ----------------------------------------------------------------
Write-Host "`nVerification:"
$checks = @(
  @{ Label = "tables";        Sql = "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"; Expected = 84 },
  @{ Label = "users";         Sql = 'SELECT count(*) FROM "User"';      Expected = 250 },
  @{ Label = "candidates";    Sql = 'SELECT count(*) FROM candidate';   Expected = 150 },
  @{ Label = "companies";     Sql = 'SELECT count(*) FROM company';     Expected = 30 },
  @{ Label = "jobs";          Sql = 'SELECT count(*) FROM job_posting'; Expected = 120 },
  @{ Label = "applications";  Sql = 'SELECT count(*) FROM application'; Expected = 817 },
  @{ Label = "views"; Sql = "SELECT count(*) FROM information_schema.views WHERE table_schema='public'"; Expected = 18 }
)
$failed = $false
foreach ($check in $checks) {
  # Piped in, because Windows PowerShell 5 drops the double quotes of "User" from arguments
  $actual = [int]"$($check.Sql | & $psql -h $DbHost -p $Port -U $User -d $Database -tA)".Trim()
  $ok = ($actual -eq $check.Expected)
  if (-not $ok) { $failed = $true }
  "{0,-18} {1,5} (expected {2})  {3}" -f $check.Label, $actual, $check.Expected, $(if ($ok) { "OK" } else { "FAIL" })
}
if ($failed) { throw "Verification failed - see counts above." }

# --- optionally write .env -------------------------------------------------
if ($WriteEnv) {
  $envPath = Join-Path $root ".env"
  if (Test-Path $envPath) {
    Write-Host ".env already exists - leaving it unchanged."
  } else {
    $values = @{ POSTGRES_HOST = $DbHost; POSTGRES_PORT = $Port; POSTGRES_DB = $Database; POSTGRES_USER = $User
      POSTGRES_PASSWORD = '"' + $Password + '"'; ADMIN_PASSWORD = "" }
    $lines = Get-Content (Join-Path $root ".env.example") -Encoding UTF8 | ForEach-Object {
      if ($_ -match '^(\w+)=' -and $values.ContainsKey($Matches[1])) { "$($Matches[1])=$($values[$Matches[1]])" } else { $_ }
    }
    [System.IO.File]::WriteAllLines($envPath, [string[]]$lines)   # UTF-8 without BOM, which Node reads correctly
    Write-Host "Wrote .env (git-ignored). Set ADMIN_PASSWORD in it to enable the admin sign-in."
  }
}

if (-not $SkipRoles) {
  Write-Host "`nThe database logins have no password yet. Choose one per login, for example:"
  Write-Host "  psql -h $DbHost -p $Port -U $User -d $Database -c `"\password jobportal_app`""
}
Write-Host "`nDone. Next: npm start. For Power BI: python db/duckdb/export_powerbi.py"
