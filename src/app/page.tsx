import { cookies } from "next/headers";
import { VideoProcessor } from "@/components/VideoProcessor";
import { LOCALE_COOKIE_NAME, type Locale } from "@/lib/i18n";
import { isWhatsAppBotConfigured } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const initialLocale: Locale = savedLocale === "id" ? "id" : "en";
  const whatsappEnabled = isWhatsAppBotConfigured();

  return (
    <VideoProcessor
      initialLocale={initialLocale}
      whatsappEnabled={whatsappEnabled}
    />
  );
}
