"use client";

import { useRef, useState } from "react";
import { Film, RefreshCw, Upload } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import {
  formatBytes,
  formatDuration,
  type VideoMetadata,
} from "@/lib/presets";

interface DropZoneProps {
  t: Dictionary;
  metadata: VideoMetadata | null;
  previewUrl: string | null;
  estimatedClipCount: number;
  disabled: boolean;
  onFileSelected: (file: File) => void;
}

export function DropZone({
  t,
  metadata,
  previewUrl,
  estimatedClipCount,
  disabled,
  onFileSelected,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) {
      return;
    }
    onFileSelected(files[0]);
  };

  return (
    <section>
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/*"
        disabled={disabled}
        className="sr-only"
        id="video-file-input"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
      />

      {!metadata ? (
        <label
          htmlFor="video-file-input"
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) {
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFiles(event.dataTransfer.files);
          }}
          className={`drop-surface workbench-panel group flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-6 text-center transition-colors ${
            dragging
              ? "border-[var(--accent)] bg-[var(--accent-wash)]"
              : "border-[var(--border-strong)] bg-[var(--surface-panel)] hover:border-[var(--accent-border)] hover:bg-[var(--surface-recessed)]"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          <Upload
            className="mb-2.5 h-5 w-5 text-[var(--accent)] transition-transform group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold text-[var(--ink-primary)]">
            {t.dropTitle}
          </span>
          <span className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {t.dropSubtitle}
          </span>
          <span className="mt-3.5 inline-flex items-center rounded-full bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-medium text-[var(--surface-canvas)]">
            {t.dropAction}
          </span>
        </label>
      ) : (
        <div className="workbench-panel space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <Film
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {metadata.name}
              </span>
            </div>
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-1 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>{t.changeVideo}</span>
            </button>
          </div>

          {previewUrl ? (
            <div className="overflow-hidden rounded-xl bg-[#0e0d0c]">
              <video
                src={previewUrl}
                controls
                playsInline
                preload="metadata"
                className="mx-auto max-h-52 w-full object-contain"
              />
            </div>
          ) : null}

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg bg-[var(--surface-recessed)] px-2.5 py-2">
              <dt className="text-[0.68rem] text-[var(--ink-secondary)]">
                {t.resolution}
              </dt>
              <dd className="font-mono-tech mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                {metadata.width}×{metadata.height}
              </dd>
            </div>
            <div className="rounded-lg bg-[var(--surface-recessed)] px-2.5 py-2">
              <dt className="text-[0.68rem] text-[var(--ink-secondary)]">
                {t.duration}
              </dt>
              <dd className="font-mono-tech mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                {formatDuration(metadata.duration)}
              </dd>
            </div>
            <div className="rounded-lg bg-[var(--surface-recessed)] px-2.5 py-2">
              <dt className="text-[0.68rem] text-[var(--ink-secondary)]">
                {t.fileSize}
              </dt>
              <dd className="font-mono-tech mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                {formatBytes(metadata.sizeBytes)}
              </dd>
            </div>
            <div className="rounded-lg bg-[var(--surface-recessed)] px-2.5 py-2">
              <dt className="text-[0.68rem] text-[var(--ink-secondary)]">
                {t.estimatedClips}
              </dt>
              <dd className="font-mono-tech mt-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                {estimatedClipCount} {t.clipsUnit}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
