import crypto from "crypto";
import { describe, expect, it } from "vitest";
import {
  extractJobCode,
  generateJobCode,
  isValidTempBlobUrl,
} from "../jobs";
import {
  maskPhoneNumber,
  normalizeBotPhoneNumber,
  parseIncomingMessages,
  verifyWhatsAppSignature,
} from "../whatsapp";

describe("WhatsApp security and job helpers", () => {
  it("verifies valid Meta X-Hub-Signature-256 and rejects tampered payloads", () => {
    const secret = "test-app-secret-123";
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const digest = crypto
      .createHmac("sha256", secret)
      .update(body, "utf8")
      .digest("hex");
    const validHeader = `sha256=${digest}`;

    expect(verifyWhatsAppSignature(body, validHeader, secret)).toBe(true);
    expect(verifyWhatsAppSignature(`${body} `, validHeader, secret)).toBe(false);
    expect(verifyWhatsAppSignature(body, validHeader, "wrong-secret")).toBe(false);
    expect(verifyWhatsAppSignature(body, null, secret)).toBe(false);
    expect(verifyWhatsAppSignature(body, "sha1=deadbeef", secret)).toBe(false);
  });

  it("generates and extracts valid HD-XXXXXXXX codes", () => {
    const code = generateJobCode();
    expect(code).toMatch(/^HD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    expect(extractJobCode(`Send video ${code.toLowerCase()} please`)).toBe(code);
    expect(extractJobCode("hello without code")).toBeNull();
  });

  it("validates temporary Vercel Blob URLs strictly", () => {
    expect(
      isValidTempBlobUrl(
        "https://abc123.public.blob.vercel-storage.com/temp-videos/clip-1.mp4"
      )
    ).toBe(true);
    expect(
      isValidTempBlobUrl("http://abc123.public.blob.vercel-storage.com/temp-videos/clip.mp4")
    ).toBe(false);
    expect(isValidTempBlobUrl("https://evil.example.com/temp-videos/clip.mp4")).toBe(
      false
    );
    expect(
      isValidTempBlobUrl("https://abc123.public.blob.vercel-storage.com/jobs/secret.json")
    ).toBe(false);
  });

  it("masks phone numbers, validates international bot numbers, and parses text webhook events", () => {
    expect(maskPhoneNumber("6281234567890")).toBe("628***7890");
    expect(maskPhoneNumber("12345")).toBe("***");
    expect(normalizeBotPhoneNumber("+62 812-3456-7890")).toBe("6281234567890");
    expect(normalizeBotPhoneNumber("081234567890")).toBe("");
    expect(normalizeBotPhoneNumber("12345")).toBe("");

    const parsed = parseIncomingMessages({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: "wamid.1",
                    from: "6281234567890",
                    type: "text",
                    text: { body: "HD-ABCD2345" },
                  },
                  { id: "wamid.2", from: "6281234567890", type: "image" },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(parsed).toEqual([
      { id: "wamid.1", from: "6281234567890", text: "HD-ABCD2345" },
    ]);
  });
});
