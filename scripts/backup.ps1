param([ValidateRange(1,3650)][int]$RetentionDays=30)
$ErrorActionPreference="Stop"
if (!$env:PGDATABASE) { throw "Set PGDATABASE and PostgreSQL connection variables" }
$dir=New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot "../backups")
$file=Join-Path $dir ("po-"+(Get-Date -Format "yyyyMMdd-HHmmss-fff")+".dump")
pg_dump --format=custom --no-owner --file=$file
if($LASTEXITCODE){throw "Backup failed"}
pg_restore --list $file | Out-Null
if($LASTEXITCODE){throw "Invalid backup"}
Write-Output $file
Get-ChildItem -LiteralPath $dir -Filter "po-*.dump" | Where-Object LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) | ForEach-Object {Write-Warning "Review expired archive $($_.Name)"}
