# Security Policy

## Scope & Privacy Guarantees

**wa-status-hd** is designed around local-first media processing and minimal server retention.

| Area | Scope & Behavior | Policy Action |
| :--- | :--- | :--- |
| **Local Browser Encoding** | Video decoding, filtering, and encoding run locally via WebAssembly (`ffmpeg.wasm`). Using **Download** or **Native Share** never transmits media to any server. | Local client memory and browser-level OOM on oversized files are out of scope. |
| **Upload, Webhook, & Delivery Backend** | Direct Vercel Blob uploads (`/api/upload`), short-lived job registration (`/api/jobs`), Meta webhook verification (`/api/whatsapp/webhook`), and scheduled cleanup (`/api/cleanup`). | **In scope.** Report bypasses, unauthorized media access, or secret leaks privately via [Reporting a Vulnerability](#reporting-a-vulnerability). |

## Security Controls & Data Lifecycle

- **Webhook Authentication & Replay Guard:** Every `POST` request to `/api/whatsapp/webhook` is capped at 256 KB and verified against Meta's `X-Hub-Signature-256` header using HMAC-SHA256 and `crypto.timingSafeEqual` (along with constant-time `hub.verify_token` checks on `GET`). Unsigned or tampered payloads are rejected with `HTTP 401`, and job manifests are claimed/deleted before sending to prevent duplicate delivery on retries.
- **Upload & Abuse Controls:** Client uploads (`/api/upload`) and job registration (`/api/jobs`) enforce same-origin validation, per-IP sliding-window rate limits (`HTTP 429`), strict `video/mp4` type and 16 MB caps, and sanitized path regexes (`temp-videos/`).
- **Single-Use Job Codes & Short Retention:** Delivery codes use cryptographically secure randomness (`crypto.randomBytes`), expire after 1 hour, and have their manifests deleted immediately upon claim to prevent replay. Temporary MP4 blobs remain only long enough for Meta's asynchronous media fetch and are swept hourly via a private Vercel Schedule (maximum retention: 1 hour).
- **Zero PII Logging:** No user accounts or message histories are persisted, and sender phone numbers are masked in server logs.
- **Hardened HTTP Headers:** The application enforces `Strict-Transport-Security`, `Content-Security-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Embedder-Policy`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, and `X-Content-Type-Options`.
- **Secret Isolation:** All Meta Cloud API tokens, webhook secrets, and storage tokens are injected exclusively through server environment variables and never bundled into client code.

## Supported Versions

| Version | Status |
| :--- | :--- |
| **Latest (`main`)** | **Supported** |
| Older commits | Unsupported |

## Reporting a Vulnerability

If you identify a vulnerability affecting upload validation, webhook signature verification, unauthorized temporary file access, XSS/CSP bypasses, or secret exposure:

1. Submit a private report through the **Security Advisories** tab on this GitHub repository.
2. Include a clear technical description, reproduction steps, and affected files or endpoints.
3. Do not publicly disclose the issue or run disruptive traffic against live deployments before remediation.
