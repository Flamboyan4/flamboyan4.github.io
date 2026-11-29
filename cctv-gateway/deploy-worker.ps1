#requires -Version 5.1
#requires -RunAsAdministrator
param([switch]$ConfirmedCompliantMediaDelivery)
$ErrorActionPreference='Stop'
if(-not $ConfirmedCompliantMediaDelivery){throw 'Deployment ditahan: jalur video Tunnel publik belum memenuhi persyaratan biaya nol dan ketentuan Cloudflare. Jangan aktifkan layanan berbayar atau jalur ini tanpa persetujuan.'}
$Root=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Security
function Plain([Security.SecureString]$Value){
 $p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
 try{[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)}
 finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p)}
}
$origin=Read-Host 'HTTPS hostname named Tunnel CCTV yang sudah dilindungi Access'
$uri=[Uri]$origin
if(-not $uri.IsAbsoluteUri -or $uri.Scheme -ne 'https' -or $uri.Host -eq 'api.flamboyan4.web.id' -or $uri.AbsolutePath -ne '/' -or $uri.Query -or $uri.Fragment -or $uri.UserInfo){throw 'Hostname Tunnel tidak valid.'}
$id=Plain (Read-Host 'Cloudflare Access service token Client ID' -AsSecureString)
$secret=Plain (Read-Host 'Cloudflare Access service token Client Secret' -AsSecureString)
if(-not $id -or -not $secret){throw 'Access service token diperlukan.'}
$bytes=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes((Join-Path $Root 'gateway.dpapi')),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine)
try{$cfg=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json}finally{[Array]::Clear($bytes,0,$bytes.Length)}
$values=@{CCTV_TUNNEL_ORIGIN=$uri.GetLeftPart([UriPartial]::Authority);F4_PROXY_SECRET=$cfg.F4_PROXY_SECRET;CF_ACCESS_CLIENT_ID=$id;CF_ACCESS_CLIENT_SECRET=$secret}
# Verify the protected origin is really our running gateway, then ensure requests without its secret are denied.
$ready=Invoke-RestMethod -Uri ($values.CCTV_TUNNEL_ORIGIN+'/internal/ready') -Headers @{'CF-Access-Client-Id'=$id;'CF-Access-Client-Secret'=$secret;'X-F4-Gateway-Secret'=$cfg.F4_PROXY_SECRET} -MaximumRedirection 0 -TimeoutSec 15
if($ready.service -ne 'flamboyan4-cctv' -or $ready.ready -ne $true){throw 'Gateway belum siap.'}
try{
 $null=Invoke-WebRequest -UseBasicParsing -Uri $values.CCTV_TUNNEL_ORIGIN -Headers @{'CF-Access-Client-Id'=$id;'CF-Access-Client-Secret'=$secret} -MaximumRedirection 0 -TimeoutSec 15 -ErrorAction Stop
 throw 'Gateway seharusnya menolak permintaan tanpa proxy secret.'
}catch{
 $response=$_.Exception.Response
 if(-not $response -or [int]$response.StatusCode -ne 403){throw}
}
$private=Join-Path $Root ('deploy-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $private|Out-Null
$path=Join-Path $private 'worker-secrets.json'
try{
 # Lock the directory BEFORE writing plaintext deployment secrets.
 & icacls.exe $private /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
 if($LASTEXITCODE -ne 0){throw 'Gagal mengamankan folder secrets.'}
 [IO.File]::WriteAllText($path,($values|ConvertTo-Json -Compress),(New-Object Text.UTF8Encoding($false)))
 Push-Location $PSScriptRoot
 try{
  & npx.cmd --yes wrangler@latest deploy --config wrangler.toml --secrets-file $path
  if($LASTEXITCODE -ne 0){throw 'Deployment Worker gagal.'}
 }finally{Pop-Location}
}finally{
 Remove-Item -LiteralPath $private -Recurse -Force -ErrorAction SilentlyContinue
 $cfg=$null;$values=$null;$id=$null;$secret=$null
}
Write-Host 'Worker CCTV diterbitkan. Verifikasi akses warga dan video DVR sebelum menampilkan menu portal.'
