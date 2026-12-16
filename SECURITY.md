# Security Policy

## Scope & Privacy Guarantees

**Status HD** (`wa-status-hd`) is designed around local-first media processing and minimal server retention.

| Area | Scope & Behavior | Policy Action |
| :--- | :--- | :--- |
| **Local Browser Encoding** | Video decoding, filtering, and encoding run locally via WebAssembly (`@ffmpeg/core@0.12.10` / `@ffmpeg/core-mt@0.12.10` fetched from jsDelivr CDN), capped at 500 MB per input file. Using **Download** or **Share** never transmits media to any server. | Local client memory limits and browser-level OOM on oversized files are out of scope. |
| **Upload, Webhook, & Delivery Backend** | Direct Vercel Blob uploads (`/api/upload`), short-lived job registration (`/api/jobs`), Meta webhook verification (`/api/whatsapp/webhook`), and private scheduled cleanup (`/api/cleanup`). | **In scope.** Report bypasses, unauthorized media access, SSRF, or secret leaks privately via [Reporting a Vulnerability](#reporting-a-vulnerability). |

## Security Controls & Data Lifecycle

- **Webhook Authentication & Replay Guard:** Every `POST` request to `/api/whatsapp/webhook` is capped at 256 KB (`HTTP 413`) and verified against Meta's `X-Hub-Signature-256` header using HMAC-SHA256 and `crypto.timingSafeEqual` (along with constant-time `hub.verify_token` checks on `GET`). Unsigned or tampered payloads are rejected with `HTTP 401`. Delivery runs asynchronously via `after()` with message ID deduplication, per-sender rate-limited help replies, and manifest deletion before sending to prevent replay or duplicate delivery. Outbound Meta Graph API (`v22.0`) calls enforce a 15-second timeout.
- **Upload, Job & SSRF Controls:** Both `/api/upload` and `/api/jobs` fail closed (`HTTP 503`) when WhatsApp delivery is disabled, enforce same-origin validation (`HTTP 403`), apply per-IP sliding-window rate limits (`HTTP 429`: 24 uploads and 12 jobs per 10 minutes), and cap request bodies (`64 KB` / `32 KB`). Uploads restrict content type to `video/mp4`, size to 16 MB, and paths to `temp-videos/` with random suffixes. Job registration caps clips at 10 per delivery (max 65s each) and validates every clip URL against a strict HTTPS `*.blob.vercel-storage.com/temp-videos/` allowlist to prevent SSRF.
- **Single-Use Job Codes & Short Retention:** Delivery codes (`HD-XXXXXXXX`) use cryptographically secure randomness (`crypto.randomBytes`), expire after 1 hour, and have their manifests deleted immediately upon claim or expiry check. Temporary MP4 blobs remain only long enough for Meta's asynchronous media fetch and are swept hourly (in batches of 500 across `temp-videos/` and `jobs/`) via a private Vercel Schedule (`@vercel/schedules`, `schedule/v1beta`), guaranteeing a maximum retention of 1 hour.
- **Zero PII Logging & Minimal Cookies:** No user accounts, analytics, or message histories are persisted. Sender phone numbers are masked in server logs. The only browser cookie set is a functional `statushd_lang` (`SameSite=Lax`) cookie storing the chosen interface language (`en` or `id`).
- **Hardened HTTP Headers:** The application disables `X-Powered-By` and enforces `Strict-Transport-Security`, `Content-Security-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`, and `X-Content-Type-Options: nosniff`.
- **Secret Isolation:** All Meta Cloud API tokens, webhook secrets, and Vercel Blob tokens are injected exclusively through server environment variables (marked sensitive on Vercel) and never bundled into client code.

## Supported Versions

| Version | Status |
| :--- | :--- |
| **Latest (`main`)** | **Supported** |
| Older commits | Unsupported |

## Reporting a Vulnerability

If you identify a vulnerability affecting upload validation, SSRF protection, webhook signature verification, unauthorized temporary file access, XSS/CSP bypasses, or secret exposure:

1. Submit a private report through the **Security Advisories** tab on this GitHub repository.
2. Include a clear technical description, reproduction steps, and affected files or endpoints.
3. Do not publicly disclose the issue or run disruptive traffic against live deployments before remediation.
