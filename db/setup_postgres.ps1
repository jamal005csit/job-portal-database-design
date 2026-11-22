<#
.SYNOPSIS
  Bootstrap the local PostgreSQL database for the Job Portal demo.

.DESCRIPTION
  Creates the job_portal database (optionally re-creating it), loads
  schema.sql -> seed.sql -> views.sql -> roles.sql and verifies row counts.

.EXAMPLE
  .\db\setup_postgres.ps1 -Password 'mysecret'

.EXAMPLE
  .\db\setup_postgres.ps1 -Recreate -SkipRoles -WriteEnv

.NOTES
  Requires PostgreSQL 16/17 installed locally, e.g.
      winget install PostgreSQL.PostgreSQL.17
  If psql is not on PATH, pass -PgBin "C:\Program Files\PostgreSQL\17\bin".
#>
param(
  [string]$PgBin     = "C:\Program Files\PostgreSQL\17\bin",
  [string]$Host      = "localhost",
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
  $secure = Read-Host "Password for $User@$Host" -AsSecureString
  $Password = [System.Net.NetworkCredential]::new("", $secure).Password
}
$env:PGPASSWORD = $Password

function Invoke-Psql([string]$dbName, [string[]]$psqlArgs) {
  & $psql -h $Host -p $Port -U $User -d $dbName -v ON_ERROR_STOP=1 @psqlArgs
  if ($LASTEXITCODE -ne 0) { throw "psql failed with exit code $LASTEXITCODE" }
}

# --- create / recreate database --------------------------------------------
$exists = (& $psql -h $Host -p $Port -U $User -d postgres -tAc `
  "SELECT 1 FROM pg_database WHERE datname = '$Database'").Trim()
if ($LASTEXITCODE -ne 0) { throw "Cannot connect to PostgreSQL at ${Host}:${Port}" }

if ($exists -eq "1") {
  $tableCount = [int](& $psql -h $Host -p $Port -U $User -d $Database -tAc `
    "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'").Trim()
  if ($tableCount -gt 0) {
    if (-not $Recreate) {
      throw "Database '$Database' already contains $tableCount tables. Use -Recreate to drop and reload it."
    }
    Write-Host "Dropping existing database '$Database' ..."
    & $psql -h $Host -p $Port -U $User -d postgres -tAc `
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$Database' AND pid <> pg_backend_pid();" | Out-Null
    & $psql -h $Host -p $Port -U $User -d postgres -c "DROP DATABASE $Database;"
    if ($LASTEXITCODE -ne 0) { throw "Could not drop database '$Database'" }
    $exists = ""
  }
}
if ($exists -ne "1") {
  Write-Host "Creating database '$Database' ..."
  & $psql -h $Host -p $Port -U $User -d postgres -c "CREATE DATABASE $Database;"
  if ($LASTEXITCODE -ne 0) { throw "Could not create database '$Database'" }
}

# --- load SQL files in dependency order ------------------------------------
$root = Split-Path -Parent $PSScriptRoot
$files = @("db\schema.sql", "db\seed.sql", "db\views.sql")
if (-not $SkipRoles) { $files += "db\roles.sql" }

foreach ($file in $files) {
  $path = Join-Path $root $file
  if (-not (Test-Path $path)) { throw "Missing file: $path" }
  Write-Host "Loading $file ..."
  Invoke-Psql $Database @("-f", $path)
}

# --- verify ----------------------------------------------------------------
Write-Host "`nVerification:"
$checks = @(
  @{ Label = "tables";        Sql = "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"; Expected = 84 },
  @{ Label = "users";         Sql = 'SELECT count(*) FROM "User"';      Expected = 60 },
  @{ Label = "candidates";    Sql = 'SELECT count(*) FROM candidate';   Expected = 36 },
  @{ Label = "companies";     Sql = 'SELECT count(*) FROM company';     Expected = 20 },
  @{ Label = "jobs";          Sql = 'SELECT count(*) FROM job_posting'; Expected = 65 },
  @{ Label = "applications";  Sql = 'SELECT count(*) FROM application'; Expected = 210 },
  @{ Label = "reporting views"; Sql = "SELECT count(*) FROM information_schema.views WHERE table_schema='public'"; Expected = 12 }
)
$failed = $false
foreach ($check in $checks) {
  $actual = [int](& $psql -h $Host -p $Port -U $User -d $Database -tAc $check.Sql).Trim()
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
    @"
PORT=3000
POWER_BI_EMBED_URL=
DATABASE_URL=
POSTGRES_HOST=$Host
POSTGRES_PORT=$Port
POSTGRES_DB=$Database
POSTGRES_USER=$User
POSTGRES_PASSWORD=$Password
POSTGRES_SSL=false
"@ | Set-Content -Path $envPath -Encoding UTF8
    Write-Host "Wrote .env (git-ignored)."
  }
}

Write-Host "`nDone. Next: python db/duckdb/export_powerbi.py"
