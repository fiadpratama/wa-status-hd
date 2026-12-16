import {
  isValidTempBlobUrl,
  MAX_CLIPS_PER_JOB,
  saveDeliveryJob,
  type JobClip,
} from "@/lib/jobs";
import { MAX_WHATSAPP_BYTES } from "@/lib/presets";
import {
  checkRateLimit,
  getClientIp,
  isSameOriginRequest,
} from "@/lib/rateLimit";
import {
  isWhatsAppBotConfigured,
  normalizeBotPhoneNumber,
} from "@/lib/whatsapp";

const JOB_RATE_LIMIT = 12;
const JOB_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_JOB_BODY_BYTES = 32 * 1024;
const MAX_CLIP_DURATION_SEC = 65;

export async function POST(request: Request): Promise<Response> {
  if (!isWhatsAppBotConfigured()) {
    return Response.json(
      { error: "WhatsApp delivery is not enabled on this deployment." },
      { status: 503 }
    );
  }

  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "Cross-origin request denied." }, { status: 403 });
  }

  const rate = checkRateLimit({
    key: `jobs:${getClientIp(request)}`,
    limit: JOB_RATE_LIMIT,
    windowMs: JOB_RATE_WINDOW_MS,
  });

  if (!rate.allowed) {
    return Response.json(
      { error: "Too many delivery requests. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_JOB_BODY_BYTES) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_JOB_BODY_BYTES) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }

    let payload: { clips?: unknown };
    try {
      payload = JSON.parse(rawBody) as { clips?: unknown };
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    if (!Array.isArray(payload.clips) || payload.clips.length === 0) {
      return Response.json(
        { error: "At least one encoded clip is required." },
        { status: 400 }
      );
    }

    if (payload.clips.length > MAX_CLIPS_PER_JOB) {
      return Response.json(
        { error: `Maximum ${MAX_CLIPS_PER_JOB} clips per delivery.` },
        { status: 400 }
      );
    }

    const validatedClips: JobClip[] = [];

    for (const raw of payload.clips) {
      if (!raw || typeof raw !== "object") {
        return Response.json({ error: "Invalid clip entry." }, { status: 400 });
      }
      const item = raw as Partial<JobClip>;
      if (
        typeof item.url !== "string" ||
        !isValidTempBlobUrl(item.url) ||
        typeof item.sizeBytes !== "number" ||
        !Number.isFinite(item.sizeBytes) ||
        item.sizeBytes <= 0 ||
        item.sizeBytes > MAX_WHATSAPP_BYTES ||
        typeof item.durationSec !== "number" ||
        !Number.isFinite(item.durationSec) ||
        item.durationSec <= 0 ||
        item.durationSec > MAX_CLIP_DURATION_SEC
      ) {
        return Response.json(
          { error: "Clip failed validation checks." },
          { status: 400 }
        );
      }

      validatedClips.push({
        url: item.url,
        sizeBytes: item.sizeBytes,
        durationSec: item.durationSec,
      });
    }

    const botNumber = normalizeBotPhoneNumber(
      process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER
    );
    if (!botNumber) {
      return Response.json(
        { error: "WhatsApp bot phone number is not configured." },
        { status: 503 }
      );
    }

    const job = await saveDeliveryJob(validatedClips);
    const waLink = `https://wa.me/${botNumber}?text=${encodeURIComponent(job.code)}`;

    return Response.json({
      code: job.code,
      waLink,
      expiresAt: job.expiresAt,
    });
  } catch (error) {
    console.error("Failed to create delivery job", error);
    return Response.json(
      { error: "Could not register delivery job." },
      { status: 500 }
    );
  }
}
