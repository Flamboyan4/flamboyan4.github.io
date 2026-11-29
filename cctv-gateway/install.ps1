#requires -Version 5.1
#requires -RunAsAdministrator
[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$SdkDirectory,
 [Parameter(Mandatory=$true)][string]$FFmpeg,
 [Parameter(Mandatory=$true)][string]$Cloudflared,
 [ValidateRange(1,8)][int]$MaxStreams=7
)
$ErrorActionPreference='Stop'
throw 'Installer lama dinonaktifkan: jalur video Tunnel publik tidak sesuai dengan syarat biaya nol. Lihat keputusan arsitektur terbaru di README.md.'
$Root=Join-Path $env:ProgramData 'Flamboyan4-CCTV'
if (-not [Environment]::Is64BitOperatingSystem) { throw 'Windows x64 diperlukan.' }
if (-not [Environment]::Is64BitProcess) { throw 'Jalankan PowerShell 64-bit.' }
if (Test-Path $Root) { throw "Gateway sudah memiliki folder instalasi: $Root. Gunakan update.ps1 untuk memperbarui kode." }
$SdkDirectory=(Resolve-Path -LiteralPath $SdkDirectory).Path
$FFmpeg=(Resolve-Path -LiteralPath $FFmpeg).Path
$Cloudflared=(Resolve-Path -LiteralPath $Cloudflared).Path
if (-not (Test-Path (Join-Path $SdkDirectory 'NetSdk.dll'))) { throw 'NetSdk.dll tidak ditemukan.' }
$Python=(& py -3.12 -c "import sys,struct; assert struct.calcsize('P')==8; print(sys.executable)")
if ($LASTEXITCODE -ne 0) { throw 'Python 3.12 x64 diperlukan.' }
$Python=$Python.Trim()
if ($Python -match '\\Users\\') { throw 'Pasang Python 3.12 x64 untuk semua pengguna, bukan hanya akun pribadi.' }
$null=Get-Command npm.cmd -ErrorAction Stop
& $FFmpeg -version | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'FFmpeg tidak dapat dijalankan.' }
& $Cloudflared --version
if ($LASTEXITCODE -ne 0) { throw 'cloudflared tidak dapat dijalankan.' }

function Plain([Security.SecureString]$Value) {
 $p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
 try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) }
 finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}
function ReadRequired([string]$Prompt) {
 $v=Read-Host $Prompt
 if ([string]::IsNullOrWhiteSpace($v)) { throw 'Nilai wajib belum diisi.' }
 return $v.Trim()
}
function Protect-Config($Value,[string]$Path) {
 Add-Type -AssemblyName System.Security
 $bytes=[Text.Encoding]::UTF8.GetBytes(($Value|ConvertTo-Json -Compress))
 try {
  $encrypted=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::LocalMachine)
  [IO.File]::WriteAllBytes($Path,$encrypted)
 } finally { [Array]::Clear($bytes,0,$bytes.Length) }
}
$DvrId=ReadRequired 'CloudID DVR'
$DvrUser=ReadRequired 'Username DVR (akun hanya-baca)'
$DvrPassword=Plain (Read-Host 'Password DVR (tidak ditampilkan)' -AsSecureString)
$TunnelToken=Plain (Read-Host 'Token named Tunnel khusus CCTV (bukan seluruh perintah install)' -AsSecureString)
if ([string]::IsNullOrWhiteSpace($TunnelToken)) { throw 'Token Tunnel diperlukan.' }
$random=New-Object byte[] 32
$rng=[Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($random) } finally { $rng.Dispose() }
$ProxySecret=[Convert]::ToBase64String($random)
[Array]::Clear($random,0,$random.Length)

# Create a protected directory BEFORE writing any secret or installing binaries.
New-Item -ItemType Directory -Path $Root | Out-Null
& icacls.exe $Root /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-19:(OI)(CI)RX' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Gagal mengamankan ACL instalasi.' }
$App=Join-Path $Root 'app'
$Bin=Join-Path $Root 'bin'
$Sdk=Join-Path $Root 'sdk'
$Runtime=Join-Path $Root 'runtime'
foreach($dir in @($App,$Bin,$Sdk,$Runtime)){New-Item -ItemType Directory -Path $dir | Out-Null}
& icacls.exe $Runtime /grant:r '*S-1-5-19:(OI)(CI)M' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Gagal mengatur ACL runtime.' }
$files=@('gateway.py','sdk_worker.py','app.js','index.html','requirements.txt','cloudflare-proxy.mjs','wrangler.toml','run.ps1','deploy-worker.ps1','update.ps1')
foreach($file in $files){Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $App}
# Copy DLL siblings from a trusted vendor package, not from an arbitrary download.
Get-ChildItem -LiteralPath $SdkDirectory -Filter '*.dll' -File | Copy-Item -Destination $Sdk
Copy-Item -LiteralPath $FFmpeg -Destination (Join-Path $Bin 'ffmpeg.exe')
Copy-Item -LiteralPath $Cloudflared -Destination (Join-Path $Bin 'cloudflared.exe')
& $Python -m venv (Join-Path $Root 'venv')
if ($LASTEXITCODE -ne 0) { throw 'Gagal membuat Python environment.' }
$Venv=Join-Path $Root 'venv\Scripts\python.exe'
& $Venv -m pip install -r (Join-Path $App 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Gagal memasang dependency Python.' }
& npm.cmd install --prefix (Join-Path $App 'vendor') --save-exact hls.js@1.5.18
if ($LASTEXITCODE -ne 0) { throw 'Gagal memasang HLS player.' }
$env:F4_SDK_DIR=$Sdk
Push-Location $App
try {
 & $Venv -B -c "from sdk_worker import SDK; SDK(); print('NetSDK exports available')"
 if ($LASTEXITCODE -ne 0) { throw 'NetSDK tidak kompatibel atau DLL dependensi belum lengkap.' }
} finally { Pop-Location; Remove-Item Env:F4_SDK_DIR -ErrorAction SilentlyContinue }
$config=@{
 F4_DVR_ID=$DvrId; F4_DVR_USER=$DvrUser; F4_DVR_PASSWORD=$DvrPassword
 F4_PROXY_SECRET=$ProxySecret; F4_SDK_DIR=$Sdk
 F4_FFMPEG=(Join-Path $Bin 'ffmpeg.exe'); F4_MAX_STREAMS=[string]$MaxStreams
 F4_RUNTIME_DIR=$Runtime; F4_WEB_ORIGIN='https://api.flamboyan4.web.id'
}
Protect-Config $config (Join-Path $Root 'gateway.dpapi')
Protect-Config @{TUNNEL_TOKEN=$TunnelToken} (Join-Path $Root 'tunnel.dpapi')
$DvrPassword=$null;$TunnelToken=$null;$ProxySecret=$null;$config=$null
$exe=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$principal=New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount -RunLevel Limited
$trigger=New-ScheduledTaskTrigger -AtStartup
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
foreach($role in @('gateway','tunnel')){
 $arguments='-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "'+(Join-Path $App 'run.ps1')+'" -Mode '+$role
 $action=New-ScheduledTaskAction -Execute $exe -Argument $arguments -WorkingDirectory $App
 $name='Flamboyan4-CCTV-'+$role
 Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Dedicated permanent CCTV service' -Force | Out-Null
 Start-ScheduledTask -TaskName $name
}
Write-Host 'Gateway dan Tunnel telah didaftarkan untuk startup otomatis.'
Write-Host 'Status layanan bukan bukti bahwa live/playback sudah berfungsi.'
Write-Host "Setelah Tunnel dan Access siap, jalankan: & '$App\deploy-worker.ps1'"
