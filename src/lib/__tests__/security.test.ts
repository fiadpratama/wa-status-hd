import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIp,
  isSameOriginRequest,
  resetRateLimitStore,
} from "../rateLimit";
import { verifyWebhookToken } from "../whatsapp";

describe("rate limiting and origin security", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("enforces sliding window rate limits and computes retry-after", () => {
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit({ key: "ip:1", limit: 2, windowMs: 60000, nowMs: t0 }).allowed).toBe(true);
    expect(checkRateLimit({ key: "ip:1", limit: 2, windowMs: 60000, nowMs: t0 + 1000 }).allowed).toBe(true);

    const blocked = checkRateLimit({ key: "ip:1", limit: 2, windowMs: 60000, nowMs: t0 + 2000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(58);

    const recovered = checkRateLimit({ key: "ip:1", limit: 2, windowMs: 60000, nowMs: t0 + 61000 });
    expect(recovered.allowed).toBe(true);
  });

  it("extracts x-real-ip before x-forwarded-for", () => {
    const req = new Request("https://statushd.example/api/jobs", {
      headers: {
        "x-real-ip": "203.0.113.10",
        "x-forwarded-for": "198.51.100.2, 10.0.0.1",
      },
    });
    expect(getClientIp(req)).toBe("203.0.113.10");
  });

  it("rejects mismatched cross-origin requests and allows same-origin", () => {
    const same = new Request("https://statushd.example/api/jobs", {
      headers: { origin: "https://statushd.example" },
    });
    const cross = new Request("https://statushd.example/api/jobs", {
      headers: { origin: "https://evil.example" },
    });
    const crossReferer = new Request("https://statushd.example/api/jobs", {
      headers: { referer: "https://evil.example/page" },
    });
    expect(isSameOriginRequest(same)).toBe(true);
    expect(isSameOriginRequest(cross)).toBe(false);
    expect(isSameOriginRequest(crossReferer)).toBe(false);
  });

  it("verifies webhook verify_token using constant-time equality", () => {
    expect(verifyWebhookToken("secret-token", "secret-token")).toBe(true);
    expect(verifyWebhookToken("secret-tokeN", "secret-token")).toBe(false);
    expect(verifyWebhookToken(null, "secret-token")).toBe(false);
  });
});
