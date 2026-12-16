# wa-status-hd

English | [Bahasa Indonesia](README.id.md)

---

**wa-status-hd** is a browser-first video optimizer built for WhatsApp Status. It pre-encodes and splits videos locally using WebAssembly (`ffmpeg.wasm`) with WhatsApp-calibrated H.264 profiles, preserving sharpness, smooth motion, and natural colors while avoiding aggressive mobile client re-compression.

## System Overview

- **Browser Video Engine:** Runs entirely on the user's device via `@ffmpeg/ffmpeg` (auto-detects multi-threaded WASM when `crossOriginIsolated` is available and falls back seamlessly to single-threaded execution on Safari/iOS).
- **WhatsApp Delivery Backend:** Serverless Next.js API routes on Vercel using direct client uploads to Vercel Blob and the official Meta WhatsApp Cloud API webhook so processed clips can be forwarded straight from chat to **My Status** without client-side re-encoding.
- **Privacy & Automated Cleanup:** Local download and native sharing never leave the browser. Delivery job manifests are deleted immediately upon claim, and temporary clips uploaded for WhatsApp chat delivery are purged hourly via a private Vercel Schedule (maximum retention: 1 hour).

## Quality Presets

All presets support **Original**, **Portrait 9:16**, and **Landscape 16:9** output, encode in pure-YUV H.264 High (`L4.2`, B-frames, `aq-mode=2`, `yuv420p`, BT.709, AAC, `+faststart`), preserve original frame rate smoothness by default (with **50 fps** and **30 fps** options in **Advanced**), and maximize bitrate cleanly under WhatsApp's 16 MB per-clip limit. Every preset syncs the collapsible **Advanced** controls (sharpness, saturation, contrast, brightness, noise reduction, frame rate, encoder speed, 1 Pass / 2 Pass, target file size, audio bitrate, max resolution) to its calibrated defaults.

| Preset | Processing Profile | Recommended Use |
| :--- | :--- | :--- |
| **HD** | Fast 720p encoding with original frame rate and zero color or sharpening filters. | Fastest encoding, 60-second clips, or lower-spec phones; keeps original color and texture untouched. |
| **FHD** *(Default)* | Smooth 1080p encoding with Contrast Adaptive Sharpening (`CAS`), subtle luma micro-detail, DCT noise stabilization, and balanced color clarity. | Everyday clips, 4K→1080p downscales, and smooth 60 fps TikTok videos without pixelation. |
| **FHD+** | 1080p **2 Pass** encoding with dynamic bitrate burst (up to 14 Mbps) and stronger edge clarity. | Fast camera pans, wet asphalt/foliage scenes, gaming edits, or footage needing maximum detail under 16 MB. |

## Getting Started

1. **Select a Video:** Open the web app on mobile or desktop and choose an MP4, MOV, or WebM clip.
2. **Choose Preset & Split Length:** Pick **HD**, **FHD**, or **FHD+**, and choose **30s** or **60s** automatic segmentation.
3. **Encode Locally:** Wait for the browser to finish processing. All encoding runs on your device.
4. **Post to Status:**
   - **Send to WhatsApp Chat (Recommended when enabled):** Tap the WhatsApp button to send the generated one-time code to the bot, receive the HD clips in chat, then tap **Forward → My Status**.
   - **Download / Share Directly:** Save the MP4 clips directly to your device (always free, unlimited, and 100% offline-capable).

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

3. Deploy to Vercel (`vercel deploy --prod`) and point your Meta webhook callback to `https://<your-domain>/api/whatsapp/webhook` subscribed to `messages`.

</details>

## Privacy & Security

- **Local Processing by Default:** Choosing **Download** or **Native Share** keeps your video strictly in local browser memory — nothing is uploaded to any server.
- **Short-Lived Media Retention:** Delivery manifests are deleted immediately upon claim to prevent replay, and temporary MP4 blobs uploaded for chat delivery are swept hourly by an automated cleanup job (maximum retention: 1 hour).
- **Verified Webhooks & Hardened Headers:** Every incoming webhook request is verified via HMAC-SHA256 (`X-Hub-Signature-256`) using constant-time comparison, and the application enforces strict CSP, COOP/COEP, Referrer-Policy, and Permissions-Policy headers.
- **Minimal Data & No Accounts:** No login is required, no message history is stored, and phone numbers are masked in server logs.

## License

Released under the [MIT License](LICENSE). For privacy guarantees, security boundaries, and vulnerability reporting, see [SECURITY.md](SECURITY.md).
