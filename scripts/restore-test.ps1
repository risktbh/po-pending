param([Parameter(Mandatory)][string]$Archive)
$ErrorActionPreference="Stop"
if($env:PGHOST -notin "localhost","127.0.0.1","::1"){throw "Local test database only"}
$target="po_restore_"+[guid]::NewGuid().ToString("N")+"_test"
createdb $target
if($LASTEXITCODE){throw "Cannot create empty database"}
pg_restore --no-owner --no-privileges --single-transaction --exit-on-error -d $target $Archive
if($LASTEXITCODE){throw "Restore failed"}
psql -X -v ON_ERROR_STOP=1 -d $target -c "select version,dirty from schema_migrations; select count(*) as saves from game_saves"
if($LASTEXITCODE){throw "Restore verification failed"}
Write-Output "Restored to $target"
