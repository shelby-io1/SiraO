# Local SQLite database backup script (Windows)
# Usage: powershell -ExecutionPolicy Bypass -File scripts/backup-db.ps1
param(
  [string]$SourceDb = "prisma\indel.db",
  [string]$BackupDir = "backups",
  [int]$RetentionDays = 14
)

if (-not (Test-Path $SourceDb)) {
  Write-Error "Database file not found: $SourceDb"
  exit 1
}

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd_HHmmss")
$dest = Join-Path $BackupDir "sirao-sqlite-$timestamp.db"
Copy-Item -Path $SourceDb -Destination $dest -Force

# Prune old backups
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "sirao-sqlite-*.db" |
  Where-Object { $_.LastWriteTime -lt $cutoff } |
  Remove-Item -Force

Write-Output "Backup created: $dest"
