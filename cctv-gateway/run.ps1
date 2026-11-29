#requires -Version 5.1
param([Parameter(Mandatory=$true)][ValidateSet('gateway','tunnel')][string]$Mode)
$ErrorActionPreference='Stop'
$Root=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Security
function Unprotect-Config([string]$path){
 $bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($path),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine)
 try { [Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json }
 finally { [Array]::Clear($bytes,0,$bytes.Length) }
}
$cfg=Unprotect-Config (Join-Path $Root "$Mode.dpapi")
foreach($p in $cfg.PSObject.Properties){[Environment]::SetEnvironmentVariable($p.Name,[string]$p.Value,'Process')}
$cfg=$null
$env:PYTHONDONTWRITEBYTECODE='1'
$env:TEMP=Join-Path $Root 'runtime'
$env:TMP=$env:TEMP
# The task runs as LocalService, not SYSTEM. Secret values never enter command arguments.
try{
 if($Mode -eq 'gateway'){
  & (Join-Path $Root 'venv\Scripts\python.exe') -B (Join-Path $PSScriptRoot 'gateway.py')
 }else{
  & (Join-Path $Root 'bin\cloudflared.exe') tunnel --no-autoupdate run
 }
}finally{
 if($Mode -eq 'gateway'){
  foreach($name in @('F4_DVR_ID','F4_DVR_USER','F4_DVR_PASSWORD','F4_PROXY_SECRET')){Remove-Item "Env:$name" -ErrorAction SilentlyContinue}
 }else{Remove-Item Env:TUNNEL_TOKEN -ErrorAction SilentlyContinue}
}
# Any exit triggers task-scheduler recovery; an intentional stop uses Stop-ScheduledTask.
exit 1
