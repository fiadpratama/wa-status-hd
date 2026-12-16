import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { MAX_WHATSAPP_BYTES } from "@/lib/presets";
import {
  checkRateLimit,
  getClientIp,
  isSameOriginRequest,
} from "@/lib/rateLimit";
import { isWhatsAppBotConfigured } from "@/lib/whatsapp";

const SAFE_UPLOAD_PATH_RE = /^temp-videos\/[a-zA-Z0-9_-]{1,64}\.mp4$/;
const UPLOAD_RATE_LIMIT = 24;
const UPLOAD_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_UPLOAD_BODY_BYTES = 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (!isWhatsAppBotConfigured()) {
    return Response.json(
      { error: "WhatsApp delivery is not enabled on this deployment." },
      { status: 503 }
    );
  }

  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "Cross-origin upload denied." }, { status: 403 });
  }

  const rate = checkRateLimit({
    key: `upload:${getClientIp(request)}`,
    limit: UPLOAD_RATE_LIMIT,
    windowMs: UPLOAD_RATE_WINDOW_MS,
  });

  if (!rate.allowed) {
    return Response.json(
      { error: "Too many upload requests. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_UPLOAD_BODY_BYTES) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }
    const body = (await request.json()) as HandleUploadBody;
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!SAFE_UPLOAD_PATH_RE.test(pathname)) {
          throw new Error("Invalid upload path");
        }
        return {
          allowedContentTypes: ["video/mp4"],
          maximumSizeInBytes: MAX_WHATSAPP_BYTES,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });

    return Response.json(jsonResponse);
  } catch (error) {
    console.error("Upload token generation failed", error);
    return Response.json(
      { error: "Upload rejected. Only MP4 clips up to 16 MB are allowed." },
      { status: 400 }
    );
  }
}
