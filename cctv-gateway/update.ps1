#requires -Version 5.1
#requires -RunAsAdministrator
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$SourceDirectory)
$ErrorActionPreference='Stop'
$Root=Join-Path $env:ProgramData 'Flamboyan4-CCTV'
$App=Join-Path $Root 'app'
$SourceDirectory=(Resolve-Path -LiteralPath $SourceDirectory).Path
if(-not (Test-Path (Join-Path $Root 'gateway.dpapi'))){throw 'Gateway belum diinstal.'}
if($SourceDirectory -eq $App){throw 'Gunakan folder cctv-gateway dari checkout repository terbaru.'}
$files=@('gateway.py','sdk_worker.py','app.js','index.html','requirements.txt','cloudflare-proxy.mjs','wrangler.toml','run.ps1','deploy-worker.ps1','update.ps1')
foreach($file in $files){if(-not(Test-Path (Join-Path $SourceDirectory $file))){throw "File update tidak lengkap: $file"}}
$Venv=Join-Path $Root 'venv\Scripts\python.exe'
& $Venv -B -c "import ast,pathlib,sys; [ast.parse((pathlib.Path(sys.argv[1])/n).read_text(encoding='utf-8')) for n in ('gateway.py','sdk_worker.py')]" $SourceDirectory
if($LASTEXITCODE -ne 0){throw 'Kode Python tidak valid.'}
$backup=Join-Path $Root ('backup-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $backup|Out-Null
foreach($file in $files){Copy-Item -LiteralPath (Join-Path $App $file) -Destination $backup}
Stop-ScheduledTask -TaskName 'Flamboyan4-CCTV-gateway'
Stop-ScheduledTask -TaskName 'Flamboyan4-CCTV-tunnel'
try{
 foreach($file in $files){Copy-Item -LiteralPath (Join-Path $SourceDirectory $file) -Destination $App -Force}
 & $Venv -m pip install -r (Join-Path $App 'requirements.txt')
 if($LASTEXITCODE -ne 0){throw 'Update dependency gagal.'}
}catch{
 foreach($file in $files){Copy-Item -LiteralPath (Join-Path $backup $file) -Destination $App -Force}
 throw
}finally{
 Start-ScheduledTask -TaskName 'Flamboyan4-CCTV-gateway'
 Start-ScheduledTask -TaskName 'Flamboyan4-CCTV-tunnel'
}
Write-Host 'Kode gateway diperbarui tanpa mengganti kredensial, SDK, atau Tunnel.'
