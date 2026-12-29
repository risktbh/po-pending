$ErrorActionPreference="Stop"
$base="http://127.0.0.1:8088"
foreach($path in "/healthz","/health","/ready","/api/v1/version","/demo","/play"){
 $r=Invoke-WebRequest "$base$path"
 Write-Output "$path $($r.StatusCode)"
}
$guest=Invoke-WebRequest "$base/api/v1/auth/guest" -Method Post -Headers @{Origin="https://localhost"}
if(($guest.Headers['Set-Cookie'] -join '') -notmatch "Secure"){throw "Expected secure cookie"}
$auth=@{Authorization="Bearer "+($guest.Content|ConvertFrom-Json).data.access_token}
$slot=(Invoke-RestMethod "$base/api/v1/saves" -Method Post -ContentType "application/json" -Headers $auth -Body '{"name":"Rani","avatar":1,"difficulty":"Normal","slot":1}').data
$path="$base/api/v1/saves/"+$slot.id+"/bootstrap"
if((Invoke-RestMethod $path -Headers $auth).data.player.name -ne "Rani"){throw "Unexpected player"}
if ($env:COMPOSE_PROJECT_NAME -eq "po-rc7-isolated") {
 ./localtools/compose.exe -p po-rc7-isolated -f docker-compose.prod.yml restart api
 if($LASTEXITCODE){throw "Restart failed"}
 for($i=0;$i -lt 30;$i++){
 Start-Sleep -Seconds 1
 try{ $restored=(Invoke-RestMethod $path -Headers $auth).data;break }catch{continue}
 }
 if($restored.id -ne $slot.id -or $restored.player.name -ne "Rani"){throw "Restore failed"}
 Write-Output "Restored guest after API restart"
}
