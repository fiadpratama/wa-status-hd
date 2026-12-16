# Status HD

English | [Bahasa Indonesia](README.id.md) · [Live App](https://wa-status-hd.vercel.app)

---

**Status HD** (`wa-status-hd`) is a browser-first video optimizer built for WhatsApp Status. It encodes and splits videos locally using WebAssembly (`ffmpeg.wasm`) with WhatsApp-calibrated H.264 profiles to preserve sharpness, smooth motion, and natural colors while avoiding aggressive mobile re-compression.

## System Overview

- **Browser Video Engine:** Runs locally on the user's device via `@ffmpeg/ffmpeg` (auto-detects multi-threaded WASM when `crossOriginIsolated` is available and falls back seamlessly to single-threaded execution when unsupported, such as on Safari/iOS).
- **WhatsApp Delivery Backend (Optional):** Serverless Next.js API routes on Vercel using direct client uploads to Vercel Blob and the official Meta WhatsApp Cloud API webhook so processed clips can be delivered to chat and forwarded straight to **My Status** without mobile re-encoding.
- **Privacy & Automated Cleanup:** Local download and native sharing never leave the browser. Single-use delivery job manifests are deleted immediately upon claim, and temporary clips uploaded for WhatsApp chat delivery are purged hourly via a private Vercel Schedule (maximum retention: 1 hour).

## Quality Presets

All presets support **Original**, **Portrait 9:16**, and **Landscape 16:9** output, encode in pure-YUV H.264 High (`L4.2`, B-frames, `aq-mode=2`, `yuv420p`, BT.709, AAC stereo `48 kHz`, `+faststart`), preserve original frame rate smoothness by default (with **50 fps** and **30 fps** options in **Advanced**), and maximize bitrate cleanly under WhatsApp's 16 MB per-clip limit. Every preset syncs the collapsible **Advanced** controls (sharpness, saturation, contrast, brightness, noise reduction, frame rate, encoder speed, 1 Pass / 2 Pass, target file size, audio bitrate, and max resolution) to its calibrated defaults.

| Preset | Processing Profile | Recommended Use |
| :--- | :--- | :--- |
| **HD** | Fast 720p encoding with original frame rate and zero color or sharpening filters. | Fastest encoding, 60-second clips, or lower-spec devices; keeps original color and texture untouched. |
| **FHD** *(Default)* | Balanced 1080p encoding with Contrast Adaptive Sharpening (`CAS`) and subtle natural contrast and saturation tuning. | Everyday status clips, 4K→1080p downscales, and smooth 60 fps footage without pixelation. |
| **FHD+** | 1080p **2 Pass** encoding (with automatic 1 Pass fallback), stronger adaptive sharpening, and dynamic bitrate burst (up to 15.5 Mbps). | Fast camera pans, dense textures, gaming clips, or footage needing maximum detail under 16 MB. |

## Getting Started

1. **Select a Video:** Open the web app on mobile or desktop and choose an MP4, MOV, or WebM file (up to 500 MB).
2. **Choose Preset, Clip Length & Orientation:** Pick **HD**, **FHD**, or **FHD+**, set **30s** or **60s** automatic splitting, choose **Original**, **Portrait 9:16**, or **Landscape 16:9**, and optionally fine-tune **Advanced** settings.
3. **Encode Locally:** Click **Optimize video** and wait for the browser to finish processing on your device.
4. **Post to Status:**
   - **Send to WhatsApp Chat (Recommended when enabled):** Tap **Send to WhatsApp** to send the generated one-time code to the bot, receive the HD clips in chat, then tap **Forward → My Status**.
   - **Download / Share Directly:** Save the MP4 clips directly to your device (100% local and free).

<details>
<summary>Self-Hosting & Local Development (Optional)</summary>

**Prerequisites:** Node.js 22+ and npm. Local browser encoding and direct download work out of the box without any environment variables.

```bash
git clone https://github.com/fiadpratama/wa-status-hd.git
cd wa-status-hd
npm install
cp .env.example .env.local
npm run dev
```

To enable the **Send to WhatsApp Chat** mode on Vercel:

1. Connect a **Vercel Blob** store to your project (`BLOB_READ_WRITE_TOKEN`).
2. Configure a dedicated phone number in the **Meta Developer Dashboard → WhatsApp → API Setup** and set the variables below:

| Variable | Description |
| :--- | :--- |
| `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | Bot phone number in international format without `+` (e.g., `6281234567890`). |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID from Meta WhatsApp API Setup. |
| `WHATSAPP_ACCESS_TOKEN` | Permanent System User token with `whatsapp_business_messaging` permission. |
| `WHATSAPP_VERIFY_TOKEN` | Random string used for the initial Meta webhook handshake. |
| `WHATSAPP_APP_SECRET` | Meta App Secret used to verify `X-Hub-Signature-256` on every webhook event. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for temporary video storage (auto-injected when connected on Vercel). |

3. Deploy to Vercel (`vercel deploy --prod`) and point your Meta webhook callback to `https://<your-domain>/api/whatsapp/webhook` subscribed to `messages`. Hourly cleanup (`/api/cleanup`) is preconfigured in `vercel.json` via Vercel Schedules.

</details>

## Privacy & Security

- **Local Processing by Default:** Choosing **Download** or **Share** keeps your video strictly in local browser memory — nothing is uploaded to any server.
- **Short-Lived Media Retention:** Delivery manifests are deleted immediately upon claim to prevent replay, and temporary MP4 blobs uploaded for chat delivery are swept hourly by a private Vercel Schedule (maximum retention: 1 hour).
- **Verified Webhooks & Hardened Headers:** Every incoming webhook request is verified via HMAC-SHA256 (`X-Hub-Signature-256`) using constant-time comparison, upload and job endpoints enforce same-origin checks and rate limiting, and the application enforces strict CSP, COOP/COEP, HSTS, Referrer-Policy, and Permissions-Policy headers.
- **Minimal Data & No Accounts:** No login is required, no tracking cookies are used (only a functional `statushd_lang` cookie for language preference), no message history is stored, and phone numbers are masked in server logs.

## License

Released under the [MIT License](LICENSE). For privacy guarantees, security boundaries, and vulnerability reporting, see [SECURITY.md](SECURITY.md).
