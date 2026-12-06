# CineVerse — Cloudflare Stream setup

This integration is designed for the Supabase project `zlyrvmkhvyhyrkgronlg` and GitHub Pages origin `https://ar5212773-ctrl.github.io`.

## 1. Create/enable Cloudflare Stream

1. Sign in or create an account at https://dash.cloudflare.com/.
2. Choose the account that will own CineVerse video assets.
3. Open **Stream** from the Cloudflare dashboard and enable/buy Stream if prompted.
4. Open **Stream → Settings** and copy the customer subdomain/code. The code is the part after `customer-` and before `.cloudflarestream.com` in a Stream playback URL. Do not include the `customer-` prefix or hostname.

## 2. Copy your identifiers

- **Account ID:** Cloudflare dashboard → account home/Overview → Account ID.
- **Customer subdomain:** Stream → Settings (or copy the Stream iframe URL and take the customer code).
- **API token:** create a custom API token with account permissions **Stream:Read** and **Stream:Edit**, scoped to only the CineVerse Cloudflare account. Do not create or use the Global API Key.

## 3. Store secrets in Supabase (never in GitHub or browser code)

Open https://supabase.com/dashboard/project/zlyrvmkhvyhyrkgronlg/functions/secrets and add these exact secret names:

- `CLOUDFLARE_ACCOUNT_ID` = Cloudflare Account ID
- `CLOUDFLARE_API_TOKEN` = the restricted API token
- `CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN` = customer code only (not the full hostname)

The deployed `cloudflare-stream` Edge Function reads these secrets server-side. Never paste the API token into chat, `app.js`, `index.html`, GitHub Actions, or a public environment variable.

## 4. Deploy status

The Supabase Edge Function `cloudflare-stream` is already deployed. The CineVerse Admin Studio upload UI is committed to the repository. The function intentionally reports a configuration error until the three Cloudflare secrets above are saved.

## 5. Upload a licensed movie or episode

1. Sign in to CineVerse using the owner account `ar5212773@gmail.com`.
2. Open **Studio → Cloudflare Stream · Secure Upload**.
3. Choose a movie or episode, select the source video file and start upload.
4. Uploads use resumable TUS. Cloudflare requires TUS for files over 200 MB; this flow also supports resumable uploads for smaller files. Cloudflare's documented file limit is under 30 GB.
5. When upload finishes, Cloudflare encodes it. Use **Check encoding status** until the status is **ready**. The movie/episode can then play from CineVerse using a signed HLS playback URL.

Only upload videos CineVerse owns or is licensed to stream. A metadata record, trailer, or public link does not by itself grant distribution rights.

## 6. Current pricing notes

Cloudflare Stream is usage-billed: storage is prepaid in $5 increments per 1,000 minutes stored, and delivery is $1 per 1,000 minutes delivered (USD, before applicable tax). Uploading and encoding are included. Check Cloudflare's live pricing before uploading a large library: https://developers.cloudflare.com/stream/pricing/.

## Technical notes

- Direct creator TUS uploads are provisioned by the Edge Function. The Cloudflare API token is never returned to the browser.
- Cloudflare video UIDs are stored in `movies.stream_uid` / `episodes.stream_uid`; status is stored in the corresponding `stream_status` field.
- Every uploaded video is requested with signed-URL enforcement. Playback tokens expire after six hours to support feature-length movies.
- Public playback currently permits only published catalog items. Paid-plan entitlement checks are a separate step before CineVerse subscriptions go live.
- The HTML5 player uses HLS via hls.js. Native HLS playback remains available where supported by the browser.
