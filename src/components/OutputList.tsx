"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Share2,
} from "lucide-react";
import type { EncodedSegment } from "@/lib/ffmpeg";
import type { Dictionary } from "@/lib/i18n";
import {
  formatBytes,
  formatDuration,
  type MaxResolution,
  type OrientationMode,
} from "@/lib/presets";

interface OutputListProps {
  t: Dictionary;
  segments: EncodedSegment[];
  orientation: OrientationMode;
  maxResolution: MaxResolution;
  whatsappEnabled: boolean;
}

interface DeliveryResult {
  code: string;
  waLink: string;
  expiresAt: string;
}

export function OutputList({
  t,
  segments,
  orientation,
  maxResolution,
  whatsappEnabled,
}: OutputListProps) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [delivery, setDelivery] = useState<DeliveryResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function";

  const handleDownload = (segment: EncodedSegment) => {
    const link = document.createElement("a");
    link.href = segment.objectUrl;
    link.download = segment.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleShare = async (segment: EncodedSegment) => {
    const file = new File([segment.blob], segment.fileName, {
      type: "video/mp4",
    });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: segment.fileName,
        });
        return;
      } catch {
        return;
      }
    }
    handleDownload(segment);
  };

  const handlePrepareWhatsApp = async () => {
    if (segments.length === 0) {
      return;
    }

    setUploadError(null);
    setDelivery(null);

    try {
      const uploadedClips: Array<{
        url: string;
        sizeBytes: number;
        durationSec: number;
      }> = [];

      for (let i = 0; i < segments.length; i += 1) {
        setUploadingIndex(i + 1);
        const seg = segments[i];
        const file = new File([seg.blob], seg.fileName, { type: "video/mp4" });
        const uniqueSuffix =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID().slice(0, 8)
            : Math.random().toString(36).slice(2, 10);
        const safePath = `temp-videos/clip-${Date.now()}-${uniqueSuffix}-${i + 1}.mp4`;
        const blob = await upload(safePath, file, {
          access: "public",
          handleUploadUrl: "/api/upload",
        });

        uploadedClips.push({
          url: blob.url,
          sizeBytes: seg.sizeBytes,
          durationSec: seg.durationSec,
        });
      }

      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clips: uploadedClips }),
      });

      if (!response.ok) {
        throw new Error("JOB_CREATE_FAILED");
      }

      const data = (await response.json()) as DeliveryResult;
      setDelivery(data);
    } catch {
      setUploadError(t.errorUploadFailed);
    } finally {
      setUploadingIndex(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
    }
  };

  if (segments.length === 0) {
    const isLandscape = orientation === "landscape";
    const ratioLabel = isLandscape
      ? `16:9 · ${maxResolution}p`
      : orientation === "portrait"
        ? `9:16 · ${maxResolution}p`
        : maxResolution === 1080
          ? "1080p FHD"
          : "720p HD";

    return (
      <section className="workbench-panel flex min-h-72 flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-5 text-center sm:min-h-[480px] sm:p-8 md:sticky md:top-8">
        <div
          className={`flex w-full flex-col justify-between rounded-[22px] border border-[var(--border-strong)] bg-[var(--surface-canvas)] p-4 transition-all duration-300 ${
            isLandscape
              ? "aspect-video max-w-[380px]"
              : "aspect-[9/16] max-w-[200px] sm:max-w-[235px]"
          }`}
        >
          <div className="grid grid-cols-2 gap-1.5">
            <span className="h-1 rounded-full bg-[var(--accent-soft-tone)]" />
            <span className="h-1 rounded-full bg-[var(--border-hairline)]" />
          </div>

          <div className="px-1 py-4">
            <p className="font-display text-lg font-medium text-[var(--ink-primary)]">
              {t.outputEmptyTitle}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {t.outputEmptySubtitle}
            </p>
          </div>

          <div className="font-mono-tech flex items-center justify-between border-t border-[var(--border-hairline)] pt-2.5 text-[0.65rem] text-[var(--ink-muted)]">
            <span>{ratioLabel}</span>
            <span>&lt;16 MB</span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="workbench-panel space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-4 md:sticky md:top-8">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-[var(--ink-secondary)]">
          {t.outputHeading}
        </h2>
        <span className="font-mono-tech text-xs text-[var(--ink-secondary)]">
          {segments.length} {t.clipsUnit}
        </span>
      </div>

      <div className="space-y-3">
        {segments.map((segment) => (
          <article
            key={segment.fileName}
            className="reveal-soft overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)]"
          >
            <div className="bg-[#0e0d0c]">
              <video
                src={segment.objectUrl}
                controls
                playsInline
                preload="metadata"
                className="mx-auto max-h-72 w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">
                  {t.partLabel(segment.index, segment.total)}
                </p>
                <p className="font-mono-tech mt-0.5 text-[0.7rem] text-[var(--ink-secondary)]">
                  {formatBytes(segment.sizeBytes)} ·{" "}
                  {formatDuration(segment.durationSec)} ·{" "}
                  {segment.videoBitrateKbps} kbps
                </p>
              </div>

              <div className="flex items-center gap-2">
                {canShareFiles ? (
                  <button
                    type="button"
                    onClick={() => handleShare(segment)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.shareButton}</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => handleDownload(segment)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-medium text-[var(--surface-canvas)] hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.downloadButton}</span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="rounded-xl bg-[var(--surface-recessed)] p-4">
        <div className="flex items-start gap-2.5">
          <MessageCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                {t.whatsappHeading}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {whatsappEnabled
                  ? t.whatsappDescription
                  : t.whatsappUnavailableNote}
              </p>
            </div>

            {whatsappEnabled && !delivery ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={uploadingIndex !== null}
                  onClick={handlePrepareWhatsApp}
                  className="cta-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold sm:w-auto"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {uploadingIndex !== null
                      ? t.uploadingClips(uploadingIndex, segments.length)
                      : t.sendToWhatsappButton}
                  </span>
                </button>

                {uploadingIndex !== null ? (
                  <progress
                    className="hd-progress"
                    aria-label={t.uploadingClips(uploadingIndex, segments.length)}
                  />
                ) : null}

                {uploadError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] p-2.5 text-xs text-[var(--danger)]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{uploadError}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {delivery ? (
              <div className="reveal-soft space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink-primary)]">
                    {t.whatsappReadyTitle}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <code className="font-mono-tech rounded-md border border-[var(--accent-border)] bg-[var(--accent-wash)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)]">
                      {delivery.code}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(delivery.code)}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? t.copiedLabel : t.copyCodeButton}</span>
                    </button>
                  </div>
                </div>

                <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {t.whatsappReadySteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>

                <a
                  href={delivery.waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cta-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold sm:w-auto"
                >
                  <span>{t.openWhatsappButton}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>

                <p className="text-[0.7rem] text-[var(--ink-muted)]">
                  {t.expiresNote}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
