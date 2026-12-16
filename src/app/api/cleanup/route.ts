import { handleSchedule } from "@vercel/schedules";
import { purgeExpiredBlobs } from "@/lib/jobs";

export const maxDuration = 60;

export const POST = handleSchedule(async (metadata) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return;
  }
  try {
    const removed = await purgeExpiredBlobs();
    console.info(
      `Scheduled cleanup ${metadata.executionId}: removed ${removed} expired blob(s)`
    );
  } catch (error) {
    console.error("Scheduled cleanup failed", error);
    throw error;
  }
});
