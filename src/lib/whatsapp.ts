import crypto from "crypto";

export interface IncomingWhatsAppMessage {
  id: string;
  from: string;
  text: string;
}

const META_GRAPH_VERSION = "v22.0";
const META_API_TIMEOUT_MS = 15000;

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookToken(
  providedToken: string | null,
  expectedToken: string | undefined
): boolean {
  if (!providedToken || !expectedToken) {
    return false;
  }
  return timingSafeEqualStrings(providedToken, expectedToken);
}

export function verifyWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string | undefined
): boolean {
  if (!signatureHeader || !appSecret) {
    return false;
  }

  const prefix = "sha256=";
  if (!signatureHeader.startsWith(prefix)) {
    return false;
  }

  const providedHex = signatureHeader.slice(prefix.length);
  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  return timingSafeEqualStrings(providedHex, expectedHex);
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 6) {
    return "***";
  }
  return `${digits.slice(0, 3)}***${digits.slice(-4)}`;
}

export function parseIncomingMessages(
  payload: unknown
): IncomingWhatsAppMessage[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const root = payload as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<{
            id?: string;
            from?: string;
            type?: string;
            text?: { body?: string };
          }>;
        };
      }>;
    }>;
  };

  const results: IncomingWhatsAppMessage[] = [];

  for (const entry of root.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const msg of change.value?.messages ?? []) {
        if (msg.type === "text" && msg.from && msg.text?.body) {
          results.push({
            id: msg.id ?? `${msg.from}:${msg.text.body}`,
            from: msg.from,
            text: msg.text.body,
          });
        }
      }
    }
  }

  return results;
}

export function normalizeBotPhoneNumber(raw: string | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 8 || digits.startsWith("0")) {
    return "";
  }
  return digits;
}

export function isWhatsAppBotConfigured(): boolean {
  const botNumber = normalizeBotPhoneNumber(
    process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER
  );
  return Boolean(
    botNumber &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() &&
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_APP_SECRET?.trim() &&
      process.env.BLOB_READ_WRITE_TOKEN?.trim()
  );
}

async function callWhatsAppMessagesApi(
  body: Record<string, unknown>
): Promise<void> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (!phoneNumberId || !accessToken) {
    throw new Error("WHATSAPP_API_NOT_CONFIGURED");
  }

  const response = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        ...body,
      }),
      signal: AbortSignal.timeout(META_API_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `WHATSAPP_SEND_FAILED_${response.status}:${errorText.slice(0, 200)}`
    );
  }
}

export async function sendWhatsAppVideo(options: {
  to: string;
  videoUrl: string;
  caption?: string;
}): Promise<void> {
  await callWhatsAppMessagesApi({
    to: options.to,
    type: "video",
    video: {
      link: options.videoUrl,
      ...(options.caption ? { caption: options.caption } : {}),
    },
  });
}

export async function sendWhatsAppText(to: string, text: string): Promise<void> {
  await callWhatsAppMessagesApi({
    to,
    type: "text",
    text: { body: text },
  });
}
