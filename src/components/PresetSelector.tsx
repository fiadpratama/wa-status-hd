"use client";

import { ChevronDown, Info, RotateCcw } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import {
  AUDIO_BITRATE_OPTIONS,
  DENOISE_LEVELS,
  ENCODER_SPEEDS,
  FRAME_RATE_MODES,
  isAdvancedCustomized,
  ORIENTATION_MODES,
  PRESET_SPECS,
  TARGET_SIZE_OPTIONS,
  type AdvancedSettings,
  type OrientationMode,
  type PresetId,
  type SplitDuration,
} from "@/lib/presets";

interface PresetSelectorProps {
  t: Dictionary;
  presetId: PresetId;
  splitDuration: SplitDuration;
  orientation: OrientationMode;
  advanced: AdvancedSettings;
  show60sHint: boolean;
  disabled: boolean;
  onPresetChange: (presetId: PresetId) => void;
  onSplitChange: (split: SplitDuration) => void;
  onOrientationChange: (orientation: OrientationMode) => void;
  onAdvancedChange: (next: AdvancedSettings) => void;
  onAdvancedReset: () => void;
}

export function PresetSelector({
  t,
  presetId,
  splitDuration,
  orientation,
  advanced,
  show60sHint,
  disabled,
  onPresetChange,
  onSplitChange,
  onOrientationChange,
  onAdvancedChange,
  onAdvancedReset,
}: PresetSelectorProps) {
  const activeCopy = t.presets[presetId];
  const presetIndex = Math.max(
    0,
    PRESET_SPECS.findIndex((item) => item.id === presetId)
  );
  const splitIndex = splitDuration === 60 ? 1 : 0;
  const orientationIndex = Math.max(
    0,
    ORIENTATION_MODES.findIndex((item) => item === orientation)
  );
  const frameRateIndex = Math.max(
    0,
    FRAME_RATE_MODES.findIndex((item) => item === advanced.frameRate)
  );
  const denoiseIndex = Math.max(
    0,
    DENOISE_LEVELS.findIndex((item) => item === advanced.denoise)
  );
  const speedIndex = Math.max(
    0,
    ENCODER_SPEEDS.findIndex((item) => item === advanced.encoderSpeed)
  );
  const targetSizeIndex = Math.max(
    0,
    TARGET_SIZE_OPTIONS.findIndex((item) => item === advanced.targetSizeMb)
  );
  const audioBitrateIndex = Math.max(
    0,
    AUDIO_BITRATE_OPTIONS.findIndex((item) => item === advanced.audioBitrateKbps)
  );
  const passIndex = advanced.passes === 2 ? 1 : 0;
  const resIndex = advanced.maxResolution === 1080 ? 1 : 0;
  const customized = isAdvancedCustomized(presetId, advanced);

  const formatSignedPercent = (value: number) =>
    value > 0 ? `+${value}%` : `${value}%`;

  return (
    <section className="workbench-panel space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-4">
      <fieldset disabled={disabled} className="space-y-2.5">
        <legend className="text-xs font-medium text-[var(--ink-secondary)]">
          {t.presetHeading}
        </legend>

        <div className="segment-track grid-cols-3 rounded-xl bg-[var(--surface-recessed)] p-1">
          <span
            aria-hidden="true"
            className="segment-indicator"
            style={{
              width: "calc((100% - 8px) / 3)",
              transform: `translateX(${presetIndex * 100}%)`,
            }}
          />
          {PRESET_SPECS.map((spec) => {
            const copy = t.presets[spec.id];
            const selected = presetId === spec.id;
            return (
              <label
                key={spec.id}
                className={`segment-option flex cursor-pointer items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] ${
                  disabled ? "cursor-not-allowed opacity-60" : ""
                }`}
              >
                <input
                  type="radio"
                  name="quality-preset"
                  value={spec.id}
                  checked={selected}
                  onChange={() => onPresetChange(spec.id)}
                  className="sr-only"
                />
                <span className="font-mono-tech">{copy.label}</span>
              </label>
            );
          })}
        </div>

        <p
          key={presetId}
          className="reveal-soft min-h-8 text-xs leading-relaxed text-[var(--ink-secondary)]"
        >
          {activeCopy.description}
        </p>
      </fieldset>

      <fieldset disabled={disabled} className="space-y-2">
        <legend className="text-xs font-medium text-[var(--ink-secondary)]">
          {t.orientationHeading}
        </legend>

        <div className="segment-track grid-cols-3 rounded-xl bg-[var(--surface-recessed)] p-1">
          <span
            aria-hidden="true"
            className="segment-indicator"
            style={{
              width: "calc((100% - 8px) / 3)",
              transform: `translateX(${orientationIndex * 100}%)`,
            }}
          />
          {ORIENTATION_MODES.map((mode) => {
            const selected = orientation === mode;
            return (
              <label
                key={mode}
                className={`segment-option flex cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-center text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] sm:px-2 sm:text-xs ${
                  disabled ? "cursor-not-allowed opacity-60" : ""
                }`}
              >
                <input
                  type="radio"
                  name="orientation-mode"
                  value={mode}
                  checked={selected}
                  onChange={() => onOrientationChange(mode)}
                  className="sr-only"
                />
                <span>{t.orientations[mode]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset disabled={disabled} className="space-y-2">
        <legend className="text-xs font-medium text-[var(--ink-secondary)]">
          {t.splitHeading}
        </legend>

        <div className="segment-track grid-cols-2 rounded-xl bg-[var(--surface-recessed)] p-1">
          <span
            aria-hidden="true"
            className="segment-indicator"
            style={{
              width: "calc((100% - 8px) / 2)",
              transform: `translateX(${splitIndex * 100}%)`,
            }}
          />
          {([30, 60] as const).map((seconds) => {
            const selected = splitDuration === seconds;
            const label = seconds === 30 ? t.split30 : t.split60;
            return (
              <label
                key={seconds}
                className={`segment-option flex cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] ${
                  disabled ? "cursor-not-allowed opacity-60" : ""
                }`}
              >
                <input
                  type="radio"
                  name="split-duration"
                  value={seconds}
                  checked={selected}
                  onChange={() => onSplitChange(seconds)}
                  className="sr-only"
                />
                <span>{label}</span>
              </label>
            );
          })}
        </div>

        {show60sHint ? (
          <p className="reveal-soft flex items-start gap-1.5 pt-1 text-[0.72rem] leading-relaxed text-[var(--ink-secondary)]">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
              aria-hidden="true"
            />
            <span>{t.warning60sBitrate}</span>
          </p>
        ) : null}
      </fieldset>

      <details className="group rounded-xl bg-[var(--surface-recessed)] px-3.5 py-2.5">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-[var(--ink-primary)]">
          <span className="flex items-center gap-2">
            <span>{t.advancedHeading}</span>
            {customized ? (
              <span className="rounded-full bg-[var(--accent-wash)] px-2 py-0.5 text-[0.65rem] font-semibold text-[var(--accent)]">
                {t.advancedCustomBadge}
              </span>
            ) : null}
          </span>
          <ChevronDown
            className="h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="reveal-soft mt-3 space-y-4 border-t border-[var(--border-hairline)] pt-3">
          <div className="space-y-3">
            <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.advancedGroupImage}
            </p>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="adv-sharpness"
                  className="text-[var(--ink-secondary)]"
                >
                  {t.advancedSharpness}
                </label>
                <span className="font-mono-tech text-[0.72rem] font-medium text-[var(--ink-primary)]">
                  {advanced.sharpness}%
                </span>
              </div>
              <input
                id="adv-sharpness"
                type="range"
                min={0}
                max={100}
                step={1}
                disabled={disabled}
                value={advanced.sharpness}
                onChange={(event) =>
                  onAdvancedChange({
                    ...advanced,
                    sharpness: Number(event.target.value),
                  })
                }
                className="hd-range"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="adv-saturation"
                  className="text-[var(--ink-secondary)]"
                >
                  {t.advancedSaturation}
                </label>
                <span className="font-mono-tech text-[0.72rem] font-medium text-[var(--ink-primary)]">
                  {formatSignedPercent(advanced.saturation)}
                </span>
              </div>
              <input
                id="adv-saturation"
                type="range"
                min={-20}
                max={40}
                step={1}
                disabled={disabled}
                value={advanced.saturation}
                onChange={(event) =>
                  onAdvancedChange({
                    ...advanced,
                    saturation: Number(event.target.value),
                  })
                }
                className="hd-range"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="adv-contrast"
                  className="text-[var(--ink-secondary)]"
                >
                  {t.advancedContrast}
                </label>
                <span className="font-mono-tech text-[0.72rem] font-medium text-[var(--ink-primary)]">
                  {formatSignedPercent(advanced.contrast)}
                </span>
              </div>
              <input
                id="adv-contrast"
                type="range"
                min={-10}
                max={20}
                step={1}
                disabled={disabled}
                value={advanced.contrast}
                onChange={(event) =>
                  onAdvancedChange({
                    ...advanced,
                    contrast: Number(event.target.value),
                  })
                }
                className="hd-range"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="adv-brightness"
                  className="text-[var(--ink-secondary)]"
                >
                  {t.advancedBrightness}
                </label>
                <span className="font-mono-tech text-[0.72rem] font-medium text-[var(--ink-primary)]">
                  {formatSignedPercent(advanced.brightness)}
                </span>
              </div>
              <input
                id="adv-brightness"
                type="range"
                min={-15}
                max={15}
                step={1}
                disabled={disabled}
                value={advanced.brightness}
                onChange={(event) =>
                  onAdvancedChange({
                    ...advanced,
                    brightness: Number(event.target.value),
                  })
                }
                className="hd-range"
              />
            </div>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedDenoise}
              </legend>
              <div className="segment-track grid-cols-3 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 3)",
                    transform: `translateX(${denoiseIndex * 100}%)`,
                  }}
                />
                {DENOISE_LEVELS.map((level) => (
                  <label
                    key={level}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-denoise"
                      value={level}
                      checked={advanced.denoise === level}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, denoise: level })
                      }
                      className="sr-only"
                    />
                    <span>{t.denoiseLabels[level]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
            <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.advancedGroupEncoder}
            </p>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedFrameRate}
              </legend>
              <div className="segment-track grid-cols-3 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 3)",
                    transform: `translateX(${frameRateIndex * 100}%)`,
                  }}
                />
                {FRAME_RATE_MODES.map((fpsMode) => (
                  <label
                    key={fpsMode}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-fps"
                      value={fpsMode}
                      checked={advanced.frameRate === fpsMode}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, frameRate: fpsMode })
                      }
                      className="sr-only"
                    />
                    <span>{t.frameRateLabels[fpsMode]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedEncoderSpeed}
              </legend>
              <div className="segment-track grid-cols-3 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 3)",
                    transform: `translateX(${speedIndex * 100}%)`,
                  }}
                />
                {ENCODER_SPEEDS.map((speed) => (
                  <label
                    key={speed}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-speed"
                      value={speed}
                      checked={advanced.encoderSpeed === speed}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, encoderSpeed: speed })
                      }
                      className="sr-only"
                    />
                    <span>{t.encoderSpeedLabels[speed]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedPasses}
              </legend>
              <div className="segment-track grid-cols-2 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 2)",
                    transform: `translateX(${passIndex * 100}%)`,
                  }}
                />
                {([1, 2] as const).map((passes) => (
                  <label
                    key={passes}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-passes"
                      value={passes}
                      checked={advanced.passes === passes}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, passes })
                      }
                      className="sr-only"
                    />
                    <span>{passes === 1 ? t.pass1Label : t.pass2Label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedTargetSize}
              </legend>
              <div className="segment-track grid-cols-3 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 3)",
                    transform: `translateX(${targetSizeIndex * 100}%)`,
                  }}
                />
                {TARGET_SIZE_OPTIONS.map((sizeMb) => (
                  <label
                    key={sizeMb}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-target-size"
                      value={sizeMb}
                      checked={advanced.targetSizeMb === sizeMb}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, targetSizeMb: sizeMb })
                      }
                      className="sr-only"
                    />
                    <span className="font-mono-tech">{sizeMb} MB</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedAudioBitrate}
              </legend>
              <div className="segment-track grid-cols-3 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 3)",
                    transform: `translateX(${audioBitrateIndex * 100}%)`,
                  }}
                />
                {AUDIO_BITRATE_OPTIONS.map((kbps) => (
                  <label
                    key={kbps}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-audio"
                      value={kbps}
                      checked={advanced.audioBitrateKbps === kbps}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, audioBitrateKbps: kbps })
                      }
                      className="sr-only"
                    />
                    <span className="font-mono-tech">{kbps}k</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset disabled={disabled} className="space-y-1.5">
              <legend className="text-xs text-[var(--ink-secondary)]">
                {t.advancedMaxRes}
              </legend>
              <div className="segment-track grid-cols-2 rounded-lg bg-[var(--surface-panel)] p-1">
                <span
                  aria-hidden="true"
                  className="segment-indicator"
                  style={{
                    width: "calc((100% - 8px) / 2)",
                    transform: `translateX(${resIndex * 100}%)`,
                  }}
                />
                {([720, 1080] as const).map((res) => (
                  <label
                    key={res}
                    className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-[0.72rem] font-medium text-[var(--ink-secondary)]"
                  >
                    <input
                      type="radio"
                      name="adv-res"
                      value={res}
                      checked={advanced.maxResolution === res}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, maxResolution: res })
                      }
                      className="sr-only"
                    />
                    <span className="font-mono-tech">{res}p</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {customized ? (
            <button
              type="button"
              disabled={disabled}
              onClick={onAdvancedReset}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline underline-offset-4 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.advancedReset}</span>
            </button>
          ) : null}
        </div>
      </details>
    </section>
  );
}
