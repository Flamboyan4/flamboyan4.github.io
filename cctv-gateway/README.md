# CCTV Flamboyan 4 — permanent gateway

Status: implementation committed; **not deployed and not verified against the actual DVR**.

**Deployment hold — zero additional cost requirement (29 November 2026).** The public Cloudflare Tunnel/Worker video path below is retained as implementation history, not an approved production transport. Cloudflare's public Tunnel video policy requires appropriate paid services on Free/Pro/Business plans: https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/ . Do not enable paid services, trials, billable overages, or deploy the public video proxy under the current budget. Private network routes are exempt from this particular restriction (https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/private-net/), but require client enrollment and applicable plan limits. A direct HTTPS connection to a secured existing gateway (not to DVR ports) may avoid third-party video fees if an already-online machine and reachable public network are available; neither is confirmed. Preserve the native DVR adapter and portal authorization. Do not claim permanent no-cost uptime before host and transport are established. No deployment has been performed. Do not publish the CCTV menu until the deployed gateway has authenticated to the device and successfully decoded live and recorded video.

## Architecture decision — supersedes the legacy design

Strict budget: no new paid subscription, trial, automatic overage or recurring manual credential refresh. Do not buy hardware or provision a paid host without explicit approval. No service can promise uninterrupted uptime independent of power, network, DVR and provider availability.

Priority 1: verify the manufacturer-hosted browser portal https://v2.xmeye.net/ (documented by https://www.techage.com/pages/how-to-remote-view-on-website-for-security-camera-system). Check whether the actual DVR supports both live and historical playback in modern browsers without a native plug-in, and whether authorized integration with resident sessions and no-fee media is available. Never embed device or administrator credentials in the website. The vendor's documented getPlayUrl endpoint requires separately authorized AppKey and does not establish free historical playback: https://github.com/xmeye/openplatform-docs/blob/master/docs/MiscInterface/MiscInterface-InstructionsForOpeningMiscInterface.md . A vendor portal login is not itself an integrated resident experience.

Priority 2, only if existing equipment/network are confirmed: an already-online community-owned or donated host reachable by direct HTTPS. Use DNS-only, Caddy automatic TLS (https://caddyserver.com/docs/automatic-https), and authenticated gateway sessions; Cloudflare may handle ordinary account/signaling traffic, never video proxying. No public DVR ports. If the host shares the DVR LAN, prefer an open DVRIP adapter for live and actual recorded ranges; reference https://github.com/RuhanSA079/dvrip-web and https://github.com/Moxnatiy/hass-xmeye . If it is offsite, https://github.com/ddev-io/icsee-p2p-camera-client demonstrates Python CloudID access without native DLL, but multichannel DVR playback and compatibility with this firmware are unverified. Do not replace the adapter until the required device capabilities are established. Direct HTTPS requires reachable inbound networking and sufficient existing upload capacity; STUN-only WebRTC cannot guarantee connectivity behind every NAT, and paid TURN is excluded. Oracle Always Free compute can be reclaimed when idle, so it is not an uptime guarantee.

Preserve the existing UI, authentication contract, seven channels and resident playback permissions. No 20-minute viewing quota. Do not write a second speculative gateway or publish an unusable menu before the transport prerequisites are established. The legacy installer and proxy below are retired under the current budget; they must not be run.

## Legacy architecture (retired; reference only)

Existing DVR (disk remains authoritative) -> Xiongmai CloudID/RPS via native NetSDK -> permanent Windows x64 gateway -> Cloudflare Tunnel protected by Access service credentials -> separate Worker route at `https://api.flamboyan4.web.id/cctv/` -> authenticated browser.

Windows is the proposed **permanent** gateway host, not a migration or temporary prototype. The relevant known CloudID client uses Windows x64 DLLs; no working Linux CloudID + RPS + DVR playback stack has been established. The host can be outside the DVR network. A Windows VPS or an existing always-on Windows machine is required; there is no confirmed free hosted Windows option. Do not purchase anything without approval.

No change to recorder settings, inbound router ports or the existing account database. HLS transport uses transient rolling segments on the gateway host and deletes them after sessions close. There is no R2 upload or second recording archive. Camera names are placeholders until assigned.

## Dependencies

- Windows x64, Python 3.12 x64, FFmpeg with libx264, a licensed matching Xiongmai NetSDK x64 package including its dependent DLLs, and cloudflared.
- Obtain the SDK from the manufacturer or authorized distribution. Never commit DLLs or device credentials. The cloud login example at https://github.com/wire67/xmeye_cloud_to_rtsp reports a problem with one 2024 SDK build and working older DLLs; the required combination of cloud login and V2 playback must be checked against the actual SDK export table and firmware.
- The adapter uses `H264_DVR_Login_Cloud`, `H264_DVR_RealPlay`, `H264_DVR_SetRealDataCallBack_V2`, `H264_DVR_FindFile`, and `H264_DVR_PlayBackByTime_V2`. ABI declarations are based on documented Windows structures and must match the installed binaries.
- Official interface reference: https://github.com/xmeye/openplatform-docs/blob/master/docs/NetSDKWindows/NetSDKWindows-InterfaceFunctionUsage.md
- Structures: https://github.com/xmeye/openplatform-docs/blob/master/docs/NetSDKWindows/NetSDKWindows-enumerationandstruction.md

## Install once on the permanent host

Prerequisites: machine-wide Python 3.12 x64, Node.js/npm, trusted NetSDK x64 package (all matching DLLs), a standalone FFmpeg executable with libx264, and current cloudflared x64. A Windows host must remain online 24/7. Use trusted binaries only.

In the Cloudflare dashboard, create a remotely managed named Tunnel dedicated to CCTV, map a dedicated HTTPS hostname (e.g. gateway-cctv.flamboyan4.web.id, only if available) to http://127.0.0.1:8765, and protect the whole hostname with a dedicated Access Service Auth policy/service token. Never use a quick tunnel or expose port 8765 directly. Keep the connector token and Access service token private.

Clone the repository on that Windows host, open 64-bit PowerShell as administrator, and run from the cctv-gateway directory:

```powershell
.\install.ps1 -SdkDirectory 'C:\Path\To\TrustedNetSDK' -FFmpeg 'C:\Path\To\ffmpeg.exe' -Cloudflared 'C:\Path\To\cloudflared.exe'
```

The installer prompts locally for the DVR CloudID, read-only account username/password and the dedicated named Tunnel token. It generates the shared proxy secret, installs Python/HLS dependencies, checks SDK exports, copies binaries into a protected ProgramData directory, encrypts local configuration with machine DPAPI, and registers two startup tasks under LocalService. Both tasks have restart-on-failure enabled and no execution time limit. LocalService can read the installed code/config but only write runtime files. Administrators control the install directory. The SDK export check is NOT a connection or video compatibility check.

Install path: `C:\ProgramData\Flamboyan4-CCTV`. If the installer fails midway, review the error and have an administrator remove the partial install directory and tasks only after confirming no valid configuration is being lost. Do not reuse another production Tunnel. The installer does not create Cloudflare resources or purchase a server.

## Cloudflare deployment (one production route)

On the host, authenticate Wrangler to the existing Cloudflare account if necessary, then run as administrator:

```powershell
& "$env:ProgramData\Flamboyan4-CCTV\app\deploy-worker.ps1"
```

Enter the dedicated HTTPS Tunnel origin and Access service token credentials locally. The script verifies the protected origin's readiness endpoint, checks rejection without the proxy secret, then deploys only the CCTV Worker using wrangler.toml and a temporary ACL-restricted secrets file (deleted in finally). The existing API worker and routes are not replaced.

The separate Worker forwards the original portal session cookie to the gateway. The gateway revalidates it against the existing /api/v2/auth/session endpoint on requests and denies guests/donors. Confirm the existing cookie's path permits /cctv/. Review Cloudflare's applicable traffic limits and video delivery terms for the intended account before release.

## Maintenance without migration

```powershell
Get-ScheduledTask -TaskName 'Flamboyan4-CCTV-*'
& "$env:ProgramData\Flamboyan4-CCTV\app\update.ps1" -SourceDirectory 'C:\Path\To\LatestCheckout\cctv-gateway'
```

Update preserves encrypted device credentials, SDK binaries and named Tunnel. It backs up code and restarts the two tasks. Changes to the Worker also require rerunning its deployment script. After actual live and playback verification, add a private navigation link to https://api.flamboyan4.web.id/cctv/; do not publish a nonfunctional CCTV menu.

## Behavior

- 7 selectable live channels, with a start-all action and automatic cleanup after leaving the page.
- Live and playback are available to authenticated warga (anggota), admin and superadmin. Guests and donor accounts are denied by the gateway on every API and media request.
- Playback queries real file intervals from DVR. Select camera/date/time in WIB, click an interval or the 24-hour timeline to request playback. The browser receives video on demand. Playback is limited to one concurrent stream per authenticated browser session, not one for the entire neighborhood. Multiple residents may watch concurrently subject to the global SDK capacity. Requests run from the selected time until the end of the selected WIB date (or current time for today's recording); there is no fixed 20-minute limit or one-hour expiry. Active requests and player heartbeats keep a session alive; idle sessions expire after 120 seconds. The HLS transport is a short rolling window; long pauses, exact frame seek, and automatic continuation to the next date are not implemented. To seek to a different time, use the DVR timeline. No audio or download feature in this release.
- No fabricated camera images, record ranges or connected status. Missing SDK, missing credentials and failed video receive produce errors.
- Review host clock and DVR clock for WIB consistency. Verify the recorder and gateway capacity for concurrent users; the cap is global rather than per viewer.

## Release acceptance

Use the final deployed stack, not a separate throwaway project. Verify account enforcement (guest, warga, admin), real live frames and original DVR playback over CloudID, correct timestamps, cleanup and relay capacity. A successfully installed gateway or an SDK login alone is not proof of working video. The public portal stays unchanged until the release is usable.
