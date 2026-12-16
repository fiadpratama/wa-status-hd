import { after } from "next/server";
import { del } from "@vercel/blob";
import { extractJobCode, loadDeliveryJob } from "@/lib/jobs";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  maskPhoneNumber,
  parseIncomingMessages,
  sendWhatsAppText,
  sendWhatsAppVideo,
  verifyWebhookToken,
  verifyWhatsAppSignature,
  type IncomingWhatsAppMessage,
} from "@/lib/whatsapp";

export const maxDuration = 60;

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;
const HELP_REPLY_WINDOW_MS = 10 * 60 * 1000;
const MULTI_CLIP_DELAY_MS = 350;
const seenMessageIds = new Set<string>();
const MAX_SEEN_IDS = 500;

function markMessageSeen(messageId: string): boolean {
  if (seenMessageIds.has(messageId)) {
    return false;
  }
  if (seenMessageIds.size >= MAX_SEEN_IDS) {
    const oldest = seenMessageIds.values().next().value;
    if (oldest) {
      seenMessageIds.delete(oldest);
    }
  }
  seenMessageIds.add(messageId);
  return true;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function processIncomingMessages(
  messages: IncomingWhatsAppMessage[]
): Promise<void> {
  for (const message of messages) {
    if (!markMessageSeen(message.id)) {
      continue;
    }

    const code = extractJobCode(message.text);
    const maskedSender = maskPhoneNumber(message.from);

    if (!code) {
      const helpGate = checkRateLimit({
        key: `wa-help:${message.from}`,
        limit: 1,
        windowMs: HELP_REPLY_WINDOW_MS,
      });
      if (helpGate.allowed) {
        await sendWhatsAppText(
          message.from,
          "Send your HD-XXXXXXXX code from Status HD to receive your video clips."
        ).catch(() => {});
      }
      continue;
    }

    try {
      const record = await loadDeliveryJob(code);
      if (!record) {
        await sendWhatsAppText(
          message.from,
          `Code ${code} was not found or has expired. Please optimize your video again.`
        );
        continue;
      }

      const { job, manifestUrl } = record;
      await del([manifestUrl]);

      const total = job.clips.length;

      for (let i = 0; i < total; i += 1) {
        const clip = job.clips[i];
        const caption =
          total > 1
            ? `Part ${i + 1}/${total} — Forward to My Status`
            : "Forward to My Status";

        await sendWhatsAppVideo({
          to: message.from,
          videoUrl: clip.url,
          caption,
        });

        if (i < total - 1) {
          await waitMs(MULTI_CLIP_DELAY_MS);
        }
      }
    } catch (error) {
      console.error(`Webhook delivery failed for ${maskedSender}`, error);
      await sendWhatsAppText(
        message.from,
        "Could not deliver your video clip. Please try again or download it directly from Status HD."
      ).catch(() => {});
    }
  }
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    verifyWebhookToken(token, process.env.WHATSAPP_VERIFY_TOKEN?.trim()) &&
    challenge
  ) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request): Promise<Response> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_WEBHOOK_BODY_BYTES) {
    return Response.json({ error: "Payload too large" }, { status: 413 });
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BODY_BYTES) {
    return Response.json({ error: "Payload too large" }, { status: 413 });
  }

  const signature = request.headers.get("x-hub-signature-256");

  if (
    !verifyWhatsAppSignature(
      rawBody,
      signature,
      process.env.WHATSAPP_APP_SECRET?.trim()
    )
  ) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const messages = parseIncomingMessages(parsedBody);
  if (messages.length > 0) {
    after(async () => {
      await processIncomingMessages(messages);
    });
  }

  return Response.json({ received: true });
}
