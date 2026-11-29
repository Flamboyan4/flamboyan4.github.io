# CCTV Flamboyan 4 — permanent gateway

Status: implementation committed; **not deployed and not verified against the actual DVR**. Do not publish the CCTV menu until the deployed gateway has authenticated to the device and successfully decoded live and recorded video.

## Architecture

Existing DVR (disk remains authoritative) -> Xiongmai CloudID/RPS via native NetSDK -> permanent Windows x64 gateway -> Cloudflare Tunnel protected by Access service credentials -> separate Worker route at `https://api.flamboyan4.web.id/cctv/` -> authenticated browser.

Windows is the proposed **permanent** gateway host, not a migration or temporary prototype. The relevant known CloudID client uses Windows x64 DLLs; no working Linux CloudID + RPS + DVR playback stack has been established. The host can be outside the DVR network. A Windows VPS or an existing always-on Windows machine is required; there is no confirmed free hosted Windows option. Do not purchase anything without approval.

No change to recorder settings, inbound router ports or the existing account database. HLS transport uses transient rolling segments on the gateway host and deletes them after sessions close. There is no R2 upload or second recording archive. Camera names are placeholders until assigned.

## Dependencies

- Windows x64, Python 3.12 x64, FFmpeg with libx264, a licensed matching Xiongmai NetSDK x64 package including its dependent DLLs, and cloudflared.
- Obtain the SDK from the manufacturer or authorized distribution. Never commit DLLs or device credentials. The cloud login example at https://github.com/wire67/xmeye_cloud_to_rtsp reports a problem with one 2024 SDK build and working older DLLs; the required combination of cloud login and V2 playback must be checked against the actual SDK export table and firmware.
- The adapter uses `H264_DVR_Login_Cloud`, `H264_DVR_RealPlay`, `H264_DVR_SetRealDataCallBack_V2`, `H264_DVR_FindFile`, and `H264_DVR_PlayBackByTime_V2`. ABI declarations are based on documented Windows structures and must match the installed binaries.
- Official interface reference: https://github.com/xmeye/openplatform-docs/blob/master/docs/NetSDKWindows/NetSDKWindows-InterfaceFunctionUsage.md
- Structures: https://github.com/xmeye/openplatform-docs/blob/master/docs/NetSDKWindows/NetSDKWindows-enumerationandstruction.md

## Install on the permanent host

Clone the repository into a protected local directory. From cctv-gateway:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm install --prefix vendor --save-exact hls.js@1.5.18
```

Set environment variables for the service account, using a protected local configuration or Windows secret management (not the public repository, URL, frontend or logs).

| Variable | Required value |
| --- | --- |
| F4_DVR_ID | Device CloudID, privately entered |
| F4_DVR_USER | Dedicated read-only DVR user |
| F4_DVR_PASSWORD | Its password |
| F4_SDK_DIR | Absolute directory holding the matching SDK DLLs |
| F4_FFMPEG | Absolute path to ffmpeg.exe |
| F4_PROXY_SECRET | Strong random string, at least 32 characters; identical to Worker secret |
| F4_WEB_ORIGIN | https://api.flamboyan4.web.id (default) |
| F4_MAX_STREAMS | Default 7; tune to DVR relay limits, never above 8 |

Run `.\.venv\Scripts\python.exe gateway.py` under the permanent service account, with automatic startup and restart (e.g. Task Scheduler configured to run whether logged on or not). Bind only to loopback 127.0.0.1:8765. Use a private, access-restricted local account with no administrative DVR privileges. Install cloudflared as an automatically started service.

## Cloudflare deployment (one production route)

1. Create a named Tunnel mapping a dedicated gateway hostname to http://127.0.0.1:8765. Protect the whole hostname using Access Service Auth and a dedicated service token. Do not expose the loopback port separately.
2. Deploy `cloudflare-proxy.mjs` as a **separate** Worker using `wrangler.toml` in this directory (`npx wrangler deploy --config wrangler.toml` after authenticating). Configure secrets CCTV_TUNNEL_ORIGIN (HTTPS hostname), F4_PROXY_SECRET, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET. Assign only the route `api.flamboyan4.web.id/cctv*`. Leave the existing API worker and all other routes unchanged.
3. The separate Worker forwards the original portal session cookie to the gateway. The gateway revalidates it against the existing /api/v2/auth/session endpoint and denies all guests and donor accounts. A user never receives gateway or DVR secrets. No CORS exception is necessary because the CCTV page and stream paths share the same API origin. Confirm the existing cookie's path allows /cctv/ (if not, adjust the existing cookie scope deliberately before release).
4. After deployment and validation, add a private CCTV link in the portal navigation pointing to https://api.flamboyan4.web.id/cctv/. An optional vanity route on the public website can redirect there. Do not add a nonfunctional menu or pretend the gateway is available.

## Behavior

- 7 selectable live channels, with a start-all action and automatic cleanup after leaving the page.
- Live and playback are available to authenticated warga (anggota), admin and superadmin. Guests and donor accounts are denied by the gateway on every API and media request.
- Playback queries real file intervals from DVR. Select camera/date/time in WIB, click an interval or the 24-hour timeline to request playback. The browser receives video on demand. Playback is limited to one concurrent stream per authenticated browser session, not one for the entire neighborhood. Multiple residents may watch concurrently subject to the global SDK capacity. Requests run from the selected time until the end of the selected WIB date (or current time for today's recording); there is no fixed 20-minute limit or one-hour expiry. Active requests and player heartbeats keep a session alive; idle sessions expire after 120 seconds. The HLS transport is a short rolling window; long pauses, exact frame seek, and automatic continuation to the next date are not implemented. To seek to a different time, use the DVR timeline. No audio or download feature in this release.
- No fabricated camera images, record ranges or connected status. Missing SDK, missing credentials and failed video receive produce errors.
- Review host clock and DVR clock for WIB consistency. Verify the recorder and gateway capacity for concurrent users; the cap is global rather than per viewer.

## Release acceptance

Use the final deployed stack, not a separate throwaway project. Verify account enforcement (guest, warga, admin), real live frames and original DVR playback over CloudID, correct timestamps, cleanup and relay capacity. A successfully installed gateway or an SDK login alone is not proof of working video. The public portal stays unchanged until the release is usable.
