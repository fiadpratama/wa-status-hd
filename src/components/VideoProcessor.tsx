"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Info, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import {
  encodeVideoForWhatsApp,
  readVideoMetadata,
  type EncodedSegment,
  type EncodeProgress,
} from "@/lib/ffmpeg";
import { DICTIONARIES, saveLocalePreference, type Locale } from "@/lib/i18n";
import {
  getPresetDefaults,
  planSegments,
  type AdvancedSettings,
  type OrientationMode,
  type PresetId,
  type SplitDuration,
  type VideoMetadata,
} from "@/lib/presets";
import { BrandMark } from "./BrandMark";
import { DropZone } from "./DropZone";
import { OutputList } from "./OutputList";
import { PresetSelector } from "./PresetSelector";

interface VideoProcessorProps {
  initialLocale: Locale;
  whatsappEnabled: boolean;
}

const GITHUB_PROFILE_URL = "https://github.com/fiadpratama";
const GITHUB_REPO_URL = "https://github.com/fiadpratama/wa-status-hd";
const INSTAGRAM_URL = "https://www.instagram.com/fiatpratama_";
const TIKTOK_URL = "https://www.tiktok.com/@fiadpratama";
const MAX_INPUT_FILE_BYTES = 500 * 1024 * 1024;
const LARGE_VIDEO_WARNING_BYTES = 120 * 1024 * 1024;
const LARGE_VIDEO_WARNING_SEC = 180;

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.59 2 12.253c0 4.53 2.865 8.374 6.839 9.73.5.095.683-.222.683-.494 0-.244-.009-.89-.014-1.747-2.782.62-3.369-1.374-3.369-1.374-.455-1.183-1.11-1.498-1.11-1.498-.908-.637.069-.624.069-.624 1.003.072 1.531 1.057 1.531 1.057.892 1.566 2.341 1.114 2.91.852.091-.663.349-1.114.635-1.371-2.221-.259-4.555-1.139-4.555-5.069 0-1.12.39-2.035 1.029-2.752-.103-.259-.446-1.302.098-2.714 0 0 .84-.276 2.75 1.051A9.35 9.35 0 0 1 12 6.844c.85.004 1.705.118 2.504.346 1.909-1.327 2.748-1.051 2.748-1.051.546 1.412.202 2.455.1 2.714.64.717 1.028 1.632 1.028 2.752 0 3.94-2.338 4.807-4.566 5.061.359.317.679.941.679 1.897 0 1.37-.012 2.474-.012 2.81 0 .274.18.594.688.493C19.138 20.623 22 16.781 22 12.253 22 6.59 17.523 2 12 2Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
    </svg>
  );
}

export function VideoProcessor({
  initialLocale,
  whatsappEnabled,
}: VideoProcessorProps) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [file, setFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<PresetId>("fhd");
  const [splitDuration, setSplitDuration] = useState<SplitDuration>(30);
  const [orientation, setOrientation] = useState<OrientationMode>("auto");
  const [advanced, setAdvanced] = useState<AdvancedSettings>(() =>
    getPresetDefaults("fhd")
  );
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<EncodeProgress | null>(null);
  const [segments, setSegments] = useState<EncodedSegment[]>([]);
  const [outputBatchId, setOutputBatchId] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const segmentsRef = useRef<EncodedSegment[]>([]);
  const previewRef = useRef<string | null>(null);

  const t = DICTIONARIES[locale];

  const handleLocaleChange = (nextLocale: Locale) => {
    setLocale(nextLocale);
    saveLocalePreference(nextLocale);
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  useEffect(() => {
    previewRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
      for (const seg of segmentsRef.current) {
        URL.revokeObjectURL(seg.objectUrl);
      }
    };
  }, []);

  const clearOutputs = () => {
    for (const seg of segmentsRef.current) {
      URL.revokeObjectURL(seg.objectUrl);
    }
    setSegments([]);
    setOutputBatchId((prev) => prev + 1);
  };

  const handleFileSelected = async (nextFile: File) => {
    setErrorMessage(null);
    clearOutputs();
    setProgress(null);

    if (nextFile.size > MAX_INPUT_FILE_BYTES) {
      setErrorMessage(t.errorFileTooLarge);
      return;
    }

    try {
      const nextMeta = await readVideoMetadata(nextFile);
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
      const nextPreview = URL.createObjectURL(nextFile);
      setFile(nextFile);
      setMetadata(nextMeta);
      setPreviewUrl(nextPreview);
    } catch {
      setErrorMessage(t.errorInvalidVideo);
    }
  };

  const estimatedClipCount = useMemo(() => {
    if (!metadata) {
      return 0;
    }
    return planSegments(metadata.duration, splitDuration).length;
  }, [metadata, splitDuration]);

  const handlePresetChange = (nextPreset: PresetId) => {
    setPresetId(nextPreset);
    setAdvanced(getPresetDefaults(nextPreset));
  };

  const handleAdvancedReset = () => {
    setAdvanced(getPresetDefaults(presetId));
  };

  const handleProcess = async () => {
    if (!file || !metadata || processing) {
      return;
    }

    setErrorMessage(null);
    clearOutputs();
    setProcessing(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await encodeVideoForWhatsApp({
        file,
        metadata,
        presetId,
        splitDuration,
        orientation,
        advanced,
        signal: controller.signal,
        onProgress: (nextProgress) => {
          setProgress(nextProgress);
        },
      });
      setSegments(result.segments);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setErrorMessage(t.errorCancelled);
      } else if (
        error instanceof Error &&
        error.message.startsWith("UNSUPPORTED_VIDEO_CODEC")
      ) {
        setErrorMessage(t.errorUnsupportedCodec);
      } else {
        console.error("Video optimization failed:", error);
        setErrorMessage(t.errorEncodeFailed);
      }
    } finally {
      abortRef.current = null;
      setProcessing(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const percent = progress
    ? Math.round(progress.overallProgress * 100)
    : 0;

  const show60sHint = Boolean(
    metadata &&
      metadata.duration > 30 &&
      splitDuration === 60 &&
      advanced.maxResolution === 1080
  );

  const showLargeHint = Boolean(
    metadata &&
      (metadata.sizeBytes > LARGE_VIDEO_WARNING_BYTES ||
        metadata.duration > LARGE_VIDEO_WARNING_SEC)
  );

  const progressLabel = progress
    ? progress.phase === "loading"
      ? t.loadingEngine(percent)
      : progress.phase === "analyzing"
        ? t.analyzingProgress(
            progress.segmentIndex,
            progress.segmentTotal,
            percent
          )
        : t.encodingProgress(
            progress.segmentIndex,
            progress.segmentTotal,
            percent,
            progress.passNumber,
            progress.totalPasses
          )
    : "";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between gap-4 py-5 sm:py-6">
        <div className="flex items-center gap-2.5">
          <BrandMark size={28} />
          <span className="flex items-baseline gap-1 text-xl leading-none tracking-tight text-[var(--ink-primary)]">
            <span className="font-display font-medium">Status</span>
            <span className="font-sans text-[0.76em] font-bold tracking-wide text-[var(--accent)]">
              HD
            </span>
          </span>
        </div>

        <div
          role="group"
          aria-label="Language"
          className="relative grid grid-cols-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-0.5"
        >
          <span
            aria-hidden="true"
            className="segment-pill-indicator"
            style={{
              width: "calc((100% - 4px) / 2)",
              transform: `translateX(${locale === "id" ? 100 : 0}%)`,
            }}
          />
          {(["en", "id"] as const).map((code) => {
            const active = locale === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => handleLocaleChange(code)}
                className={`relative z-10 rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                  active
                    ? "text-[var(--surface-canvas)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {code}
              </button>
            );
          })}
        </div>
      </header>

      <section className="reveal-up pt-2 pb-6 sm:pt-4 sm:pb-8">
        <h1 className="font-display max-w-2xl text-[clamp(1.45rem,1.1rem+1.25vw,2.15rem)] leading-[1.18] font-normal tracking-tight text-[var(--ink-primary)]">
          {t.heroTitle}
        </h1>
        <p className="mt-2 max-w-xl text-[0.875rem] leading-relaxed text-[var(--ink-secondary)] sm:text-[0.9375rem]">
          {t.tagline}
        </p>
      </section>

      <main className="reveal-up reveal-delay-1 grid flex-1 items-start gap-5 md:grid-cols-[minmax(0,380px)_1fr] md:gap-6 lg:grid-cols-[minmax(0,450px)_1fr] lg:gap-8 xl:grid-cols-[minmax(0,490px)_1fr]">
        <div className="flex flex-col gap-4">
          <DropZone
            t={t}
            metadata={metadata}
            previewUrl={previewUrl}
            estimatedClipCount={estimatedClipCount}
            disabled={processing}
            onFileSelected={handleFileSelected}
          />

          <PresetSelector
            t={t}
            presetId={presetId}
            splitDuration={splitDuration}
            orientation={orientation}
            advanced={advanced}
            show60sHint={show60sHint}
            disabled={processing}
            onPresetChange={handlePresetChange}
            onSplitChange={setSplitDuration}
            onOrientationChange={setOrientation}
            onAdvancedChange={setAdvanced}
            onAdvancedReset={handleAdvancedReset}
          />

          <div className="space-y-2.5">
            {showLargeHint && !processing ? (
              <p className="reveal-soft flex items-start gap-1.5 px-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                <Info
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>{t.warningLargeVideo}</span>
              </p>
            ) : null}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!file || !metadata || processing}
                onClick={handleProcess}
                className="cta-primary inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>{t.processButton}</span>
              </button>

              {processing ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>{t.cancelButton}</span>
                </button>
              ) : null}
            </div>

            {processing && progress ? (
              <div className="workbench-panel reveal-soft space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    role="status"
                    aria-live="polite"
                    className="font-medium text-[var(--ink-primary)]"
                  >
                    {progressLabel}
                  </span>
                  <span className="font-mono-tech shrink-0 text-[0.7rem] text-[var(--ink-secondary)]">
                    {progress.engineMode === "multi-thread"
                      ? t.engineMultiThread
                      : t.engineSingleThread}
                  </span>
                </div>
                {progress.phase === "loading" &&
                (percent === 0 || percent >= 100) ? (
                  <progress
                    className="hd-progress"
                    aria-label={progressLabel}
                  />
                ) : (
                  <progress
                    className="hd-progress"
                    max={100}
                    value={percent}
                    aria-label={progressLabel}
                  />
                )}
              </div>
            ) : null}

            {errorMessage ? (
              <div
                role="alert"
                className="reveal-soft flex items-start gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <p className="flex items-start gap-2 px-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>{t.privacyLine}</span>
            </p>
          </div>
        </div>

        <OutputList
          key={outputBatchId}
          t={t}
          segments={segments}
          orientation={orientation}
          maxResolution={advanced.maxResolution}
          whatsappEnabled={whatsappEnabled}
        />
      </main>

      <footer className="mt-16 border-t border-[var(--border-hairline)] py-10">
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-stretch">
          <div className="flex max-w-sm flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <BrandMark size={22} />
                <span className="flex items-baseline gap-1 text-base leading-none tracking-tight text-[var(--ink-primary)]">
                  <span className="font-display font-medium">Status</span>
                  <span className="font-sans text-[0.76em] font-bold tracking-wide text-[var(--accent)]">
                    HD
                  </span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {t.footerSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
              <span>© 2026 Status HD</span>
              <span aria-hidden="true">·</span>
              <span>{t.footerLicense}</span>
              <span aria-hidden="true">·</span>
              <span>{t.footerPrivacy}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-12 sm:gap-16">
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[var(--ink-primary)]">
                {t.footerColProject}
              </h2>
              <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                <li>
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--ink-primary)] hover:underline underline-offset-4"
                  >
                    {t.footerRepo}
                  </a>
                </li>
                <li>
                  <a
                    href={`${GITHUB_REPO_URL}/blob/main/SECURITY.md`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--ink-primary)] hover:underline underline-offset-4"
                  >
                    {t.footerSecurityLink}
                  </a>
                </li>
                <li>
                  <a
                    href={`${GITHUB_REPO_URL}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--ink-primary)] hover:underline underline-offset-4"
                  >
                    {t.footerIssues}
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-[var(--ink-primary)]">
                {t.footerColConnect}
              </h2>
              <ul className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                <li>
                  <a
                    href={GITHUB_PROFILE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub @fiadpratama"
                    className="inline-flex items-center gap-2 hover:text-[var(--ink-primary)] hover:underline underline-offset-4"
                  >
                    <GitHubIcon className="h-3.5 w-3.5" />
                    <span>@fiadpratama</span>
                  </a>
                </li>
                <li>
                  <a
                    href={INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram @fiatpratama_"
                    className="inline-flex items-center gap-2 hover:text-[var(--ink-primary)] hover:underline underline-offset-4"
                  >
                    <InstagramIcon className="h-3.5 w-3.5" />
                    <span>@fiatpratama_</span>
                  </a>
                </li>
                <li>
                  <a
                    href={TIKTOK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="TikTok @fiadpratama"
                    className="inline-flex items-center gap-2 hover:text-[var(--ink-primary)] hover:underline underline-offset-4"
                  >
                    <TikTokIcon className="h-3.5 w-3.5" />
                    <span>@fiadpratama</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
