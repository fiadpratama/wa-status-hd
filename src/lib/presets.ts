export type PresetId = "hd" | "fhd" | "fhd-plus";
export type SplitDuration = 30 | 60;
export type OrientationMode = "auto" | "portrait" | "landscape";
export type DenoiseLevel = "off" | "light" | "medium";
export type EncodingPasses = 1 | 2;
export type MaxResolution = 720 | 1080;
export type FrameRateMode = "30" | "50" | "original";
export type EncoderSpeed = "fast" | "balanced" | "best";
export type TargetSizeMb = 8 | 12 | 15;
export type AudioBitrateKbps = 96 | 128 | 192;

export interface VideoMetadata {
  name: string;
  width: number;
  height: number;
  duration: number;
  sizeBytes: number;
}

export interface AdvancedSettings {
  sharpness: number;
  saturation: number;
  contrast: number;
  brightness: number;
  denoise: DenoiseLevel;
  frameRate: FrameRateMode;
  passes: EncodingPasses;
  maxResolution: MaxResolution;
  encoderSpeed: EncoderSpeed;
  targetSizeMb: TargetSizeMb;
  audioBitrateKbps: AudioBitrateKbps;
}

export interface PresetSpec {
  id: PresetId;
  label: string;
  crf: number;
  psyRd: string;
  defaults: AdvancedSettings;
  recommended?: boolean;
}

export interface SegmentPlan {
  index: number;
  startSec: number;
  durationSec: number;
  videoBitrateKbps: number;
  twoPassBitrateKbps: number;
  maxrateKbps: number;
  bufsizeKbps: number;
  estimatedBytes: number;
}

export const MAX_WHATSAPP_BYTES = 16 * 1024 * 1024;
export const SAFE_TARGET_BYTES = Math.floor(14.8 * 1024 * 1024);
export const SAFE_TWO_PASS_BYTES = Math.floor(15.2 * 1024 * 1024);
export const AUDIO_BITRATE_KBPS = 128;
export const MAX_VIDEO_BITRATE_KBPS = 11500;
export const MAX_TWO_PASS_BITRATE_KBPS = 12500;
export const MIN_VIDEO_BITRATE_KBPS = 600;

export const ORIENTATION_MODES: readonly OrientationMode[] = [
  "auto",
  "portrait",
  "landscape",
] as const;

export const DENOISE_LEVELS: readonly DenoiseLevel[] = [
  "off",
  "light",
  "medium",
] as const;

export const FRAME_RATE_MODES: readonly FrameRateMode[] = [
  "30",
  "50",
  "original",
] as const;

export const ENCODER_SPEEDS: readonly EncoderSpeed[] = [
  "fast",
  "balanced",
  "best",
] as const;

export const TARGET_SIZE_OPTIONS: readonly TargetSizeMb[] = [8, 12, 15] as const;

export const AUDIO_BITRATE_OPTIONS: readonly AudioBitrateKbps[] = [
  96,
  128,
  192,
] as const;

export const PRESET_SPECS: readonly PresetSpec[] = [
  {
    id: "hd",
    label: "HD",
    crf: 19,
    psyRd: "1.0,0.10",
    defaults: {
      sharpness: 0,
      saturation: 0,
      contrast: 0,
      brightness: 0,
      denoise: "off",
      frameRate: "original",
      passes: 1,
      maxResolution: 720,
      encoderSpeed: "fast",
      targetSizeMb: 15,
      audioBitrateKbps: 128,
    },
  },
  {
    id: "fhd",
    label: "FHD",
    crf: 18,
    psyRd: "1.0,0.10",
    recommended: true,
    defaults: {
      sharpness: 25,
      saturation: 6,
      contrast: 3,
      brightness: 0,
      denoise: "off",
      frameRate: "original",
      passes: 1,
      maxResolution: 1080,
      encoderSpeed: "balanced",
      targetSizeMb: 15,
      audioBitrateKbps: 128,
    },
  },
  {
    id: "fhd-plus",
    label: "FHD+",
    crf: 17,
    psyRd: "1.0,0.10",
    defaults: {
      sharpness: 38,
      saturation: 8,
      contrast: 4,
      brightness: 0,
      denoise: "off",
      frameRate: "original",
      passes: 2,
      maxResolution: 1080,
      encoderSpeed: "best",
      targetSizeMb: 15,
      audioBitrateKbps: 128,
    },
  },
] as const;

export function getPresetSpec(presetId: PresetId): PresetSpec {
  const found = PRESET_SPECS.find((item) => item.id === presetId);
  return found ?? PRESET_SPECS[1];
}

export function getPresetDefaults(presetId: PresetId): AdvancedSettings {
  return { ...getPresetSpec(presetId).defaults };
}

export function isAdvancedCustomized(
  presetId: PresetId,
  settings: AdvancedSettings
): boolean {
  const base = getPresetSpec(presetId).defaults;
  return (
    settings.sharpness !== base.sharpness ||
    settings.saturation !== base.saturation ||
    settings.contrast !== base.contrast ||
    settings.brightness !== base.brightness ||
    settings.denoise !== base.denoise ||
    settings.frameRate !== base.frameRate ||
    settings.passes !== base.passes ||
    settings.maxResolution !== base.maxResolution ||
    settings.encoderSpeed !== base.encoderSpeed ||
    settings.targetSizeMb !== base.targetSizeMb ||
    settings.audioBitrateKbps !== base.audioBitrateKbps
  );
}

function roundEven(value: number): number {
  return Math.max(2, Math.floor(value / 2) * 2);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function resolveSpeedProfile(speed: EncoderSpeed): {
  x264Preset: "veryfast" | "fast";
  ref: number;
  subme: number;
  trellis: 0 | 1;
  bframes: 2 | 3;
  rcLookahead: number;
  aqStrength: string;
} {
  if (speed === "fast") {
    return {
      x264Preset: "veryfast",
      ref: 1,
      subme: 2,
      trellis: 0,
      bframes: 2,
      rcLookahead: 10,
      aqStrength: "0.85",
    };
  }
  if (speed === "best") {
    return {
      x264Preset: "fast",
      ref: 3,
      subme: 6,
      trellis: 1,
      bframes: 3,
      rcLookahead: 25,
      aqStrength: "0.9",
    };
  }
  return {
    x264Preset: "veryfast",
    ref: 2,
    subme: 5,
    trellis: 1,
    bframes: 3,
    rcLookahead: 20,
    aqStrength: "0.85",
  };
}

function resolveTargetBytes(targetSizeMb: TargetSizeMb, twoPass: boolean): number {
  if (targetSizeMb === 8) {
    return Math.floor((twoPass ? 7.9 : 7.7) * 1024 * 1024);
  }
  if (targetSizeMb === 12) {
    return Math.floor((twoPass ? 11.9 : 11.7) * 1024 * 1024);
  }
  return twoPass ? SAFE_TWO_PASS_BYTES : SAFE_TARGET_BYTES;
}

export type AudioNormalizeMode =
  | "standard"
  | "channelmap-stereo"
  | "mono-safe"
  | "copy";

export function computeTargetDimensions(
  width: number,
  height: number,
  maxShortEdge: MaxResolution = 1080
): { width: number; height: number } {
  const safeWidth = Math.max(2, Math.round(width));
  const safeHeight = Math.max(2, Math.round(height));
  const maxLongEdge = maxShortEdge === 720 ? 1280 : 1920;
  const isLandscape = safeWidth >= safeHeight;
  const maxWidth = isLandscape ? maxLongEdge : maxShortEdge;
  const maxHeight = isLandscape ? maxShortEdge : maxLongEdge;
  const scaleRatio = Math.min(1, maxWidth / safeWidth, maxHeight / safeHeight);

  if (scaleRatio >= 1) {
    return {
      width: roundEven(safeWidth),
      height: roundEven(safeHeight),
    };
  }

  return {
    width: roundEven(safeWidth * scaleRatio),
    height: roundEven(safeHeight * scaleRatio),
  };
}

function pickScaleFlags(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): string {
  const isDownscale = dstW < srcW || dstH < srcH;
  return isDownscale
    ? "spline+accurate_rnd+full_chroma_int"
    : "lanczos+accurate_rnd+full_chroma_int";
}

function buildGeometryFilters(
  width: number,
  height: number,
  orientation: OrientationMode,
  maxResolution: MaxResolution
): string[] {
  const longEdge = maxResolution === 720 ? 1280 : 1920;
  const shortEdge = maxResolution === 720 ? 720 : 1080;

  if (orientation === "portrait") {
    if (width === shortEdge && height === longEdge) {
      return [];
    }
    const flags = pickScaleFlags(width, height, shortEdge, longEdge);
    return [
      `scale=${shortEdge}:${longEdge}:force_original_aspect_ratio=increase:flags=${flags}`,
      `crop=${shortEdge}:${longEdge}`,
      "setsar=1",
    ];
  }

  if (orientation === "landscape") {
    if (width === longEdge && height === shortEdge) {
      return [];
    }
    const flags = pickScaleFlags(width, height, longEdge, shortEdge);
    return [
      `scale=${longEdge}:${shortEdge}:force_original_aspect_ratio=increase:flags=${flags}`,
      `crop=${longEdge}:${shortEdge}`,
      "setsar=1",
    ];
  }

  const target = computeTargetDimensions(width, height, maxResolution);
  if (target.width === width && target.height === height) {
    return [];
  }

  const flags = pickScaleFlags(width, height, target.width, target.height);
  return [`scale=${target.width}:${target.height}:flags=${flags}`, "setsar=1"];
}

export function buildScaleFilterChain(
  width: number,
  height: number,
  orientation: OrientationMode = "auto",
  maxResolution: MaxResolution = 1080
): string {
  const geometry = buildGeometryFilters(
    width,
    height,
    orientation,
    maxResolution
  );
  return [...geometry, "format=yuv420p"].join(",");
}

export function buildVideoFilterChain(
  presetId: PresetId,
  width: number,
  height: number,
  orientation: OrientationMode = "auto",
  customSettings?: AdvancedSettings
): string {
  const settings = customSettings ?? getPresetDefaults(presetId);
  const filters: string[] = [
    ...buildGeometryFilters(width, height, orientation, settings.maxResolution),
    "format=yuv420p",
  ];

  if (settings.denoise === "light") {
    filters.push("hqdn3d=2.2:1.6:4.0:3.0");
  } else if (settings.denoise === "medium") {
    filters.push("hqdn3d=5.0:3.8:8.0:6.0");
  }

  const sharpness = clamp(settings.sharpness, 0, 100);
  if (sharpness > 0) {
    const casStrength = Number(((sharpness / 100) * 0.85).toFixed(2));
    filters.push(`cas=strength=${casStrength}`);
    if (sharpness > 70) {
      const microAmount = Number((((sharpness - 70) / 30) * 0.25).toFixed(2));
      if (microAmount >= 0.04) {
        filters.push(`unsharp=3:3:${microAmount}:3:3:0.0`);
      }
    }
  }

  const saturation = clamp(settings.saturation, -20, 40);
  const contrast = clamp(settings.contrast, -10, 20);
  const brightness = clamp(settings.brightness, -15, 15);
  if (saturation !== 0 || contrast !== 0 || brightness !== 0) {
    const eqParts: string[] = [];
    if (brightness !== 0) {
      eqParts.push(`brightness=${Number((brightness / 100).toFixed(2))}`);
    }
    if (contrast !== 0) {
      eqParts.push(`contrast=${Number((1 + contrast / 100).toFixed(2))}`);
    }
    if (saturation !== 0) {
      eqParts.push(`saturation=${Number((1 + saturation / 100).toFixed(2))}`);
    }
    filters.push(`eq=${eqParts.join(":")}`);
  }

  return filters.join(",");
}

export function calculateTargetBitrateKbps(
  durationSec: number,
  targetSizeMb: TargetSizeMb = 15,
  audioBitrateKbps: AudioBitrateKbps = AUDIO_BITRATE_KBPS
): number {
  const safeDuration = Math.max(1, durationSec);
  const safeBudgetKbits = (resolveTargetBytes(targetSizeMb, false) * 8) / 1000;
  const audioKbits = audioBitrateKbps * safeDuration;
  const rawVideoKbps = Math.floor(
    (safeBudgetKbits - audioKbits) / (safeDuration + 1)
  );
  return Math.max(
    MIN_VIDEO_BITRATE_KBPS,
    Math.min(MAX_VIDEO_BITRATE_KBPS, rawVideoKbps)
  );
}

export function calculateTwoPassBitrateKbps(
  durationSec: number,
  targetSizeMb: TargetSizeMb = 15,
  audioBitrateKbps: AudioBitrateKbps = AUDIO_BITRATE_KBPS
): number {
  const safeDuration = Math.max(1, durationSec);
  const safeBudgetKbits = (resolveTargetBytes(targetSizeMb, true) * 8) / 1000;
  const audioKbits = audioBitrateKbps * safeDuration;
  const rawVideoKbps = Math.floor(
    (safeBudgetKbits - audioKbits) / safeDuration
  );
  return Math.max(
    MIN_VIDEO_BITRATE_KBPS,
    Math.min(MAX_TWO_PASS_BITRATE_KBPS, rawVideoKbps)
  );
}

export function planSegments(
  totalDurationSec: number,
  splitDuration: SplitDuration,
  options?: {
    targetSizeMb?: TargetSizeMb;
    audioBitrateKbps?: AudioBitrateKbps;
  }
): SegmentPlan[] {
  const safeTotal = Math.max(1, totalDurationSec);
  const targetSizeMb = options?.targetSizeMb ?? 15;
  const audioKbps = options?.audioBitrateKbps ?? AUDIO_BITRATE_KBPS;
  const plans: SegmentPlan[] = [];
  let cursor = 0;
  let index = 0;

  while (cursor < safeTotal) {
    const remaining = safeTotal - cursor;
    if (index > 0 && remaining < 0.4) {
      break;
    }

    const durationSec = Math.min(splitDuration, remaining);
    const videoBitrateKbps = calculateTargetBitrateKbps(
      durationSec,
      targetSizeMb,
      audioKbps
    );
    const twoPassBitrateKbps = calculateTwoPassBitrateKbps(
      durationSec,
      targetSizeMb,
      audioKbps
    );
    const burstMaxrate = Math.round(twoPassBitrateKbps * 1.65);
    const hardCapMaxrate = Math.min(15500, burstMaxrate);
    const safeMaxrate = Math.max(twoPassBitrateKbps, hardCapMaxrate);
    const bufsizeKbps = Math.min(20000, Math.round(safeMaxrate * 1.3));
    const estimatedBytes = Math.round(
      ((videoBitrateKbps * (durationSec + 1) + audioKbps * durationSec) * 1000) /
        8
    );

    plans.push({
      index,
      startSec: Number(cursor.toFixed(3)),
      durationSec: Number(durationSec.toFixed(3)),
      videoBitrateKbps,
      twoPassBitrateKbps,
      maxrateKbps: safeMaxrate,
      bufsizeKbps,
      estimatedBytes,
    });

    cursor += durationSec;
    index += 1;
  }

  return plans;
}

function resolveNoiseReduction(denoise: DenoiseLevel): number {
  if (denoise === "medium") {
    return 420;
  }
  if (denoise === "light") {
    return 240;
  }
  return 0;
}

function buildX264Params(
  preset: PresetSpec,
  settings: AdvancedSettings,
  encoderThreads: number,
  isPass1 = false
): string {
  const speed = resolveSpeedProfile(settings.encoderSpeed);
  const nr = resolveNoiseReduction(settings.denoise);
  const parts = [
    `threads=${encoderThreads}`,
    "lookahead-threads=1",
    `ref=${isPass1 ? 1 : speed.ref}`,
    `subme=${isPass1 ? 2 : speed.subme}`,
    `trellis=${isPass1 ? 0 : speed.trellis}`,
    "direct=auto",
    "qcomp=0.68",
    "aq-mode=2",
    `aq-strength=${speed.aqStrength}`,
    `psy-rd=${preset.psyRd}`,
    "deblock=-1,-1",
    `rc-lookahead=${speed.rcLookahead}`,
  ];
  if (!isPass1 && nr > 0) {
    parts.push(`nr=${nr}`);
  }
  return parts.join(":");
}

function appendFrameRateArgs(args: string[], frameRate: FrameRateMode): void {
  if (frameRate === "30") {
    args.push("-fpsmax", "30");
  } else if (frameRate === "50") {
    args.push("-fpsmax", "50");
  } else {
    args.push("-fpsmax", "60");
  }
}

export function buildAudioArgs(options: {
  inputName: string;
  outputName: string;
  segment: SegmentPlan;
  audioBitrateKbps: AudioBitrateKbps;
  mode: AudioNormalizeMode;
}): string[] {
  const args: string[] = [];

  if (options.segment.startSec > 0) {
    args.push("-ss", String(options.segment.startSec));
  }

  args.push(
    "-i",
    options.inputName,
    "-t",
    String(options.segment.durationSec),
    "-map",
    "0:a:0",
    "-vn"
  );

  if (options.mode === "copy") {
    args.push("-c:a", "copy");
  } else if (options.mode === "channelmap-stereo") {
    args.push(
      "-af",
      "channelmap=channel_layout=stereo",
      "-c:a",
      "aac",
      "-b:a",
      `${options.audioBitrateKbps}k`,
      "-ar",
      "48000",
      "-ac",
      "2"
    );
  } else if (options.mode === "mono-safe") {
    args.push(
      "-af",
      "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono",
      "-c:a",
      "aac",
      "-b:a",
      `${options.audioBitrateKbps}k`,
      "-ar",
      "48000",
      "-ac",
      "1"
    );
  } else {
    args.push(
      "-c:a",
      "aac",
      "-b:a",
      `${options.audioBitrateKbps}k`,
      "-ar",
      "48000",
      "-ac",
      "2"
    );
  }

  args.push("-y", options.outputName);
  return args;
}

export function buildPass1Args(options: {
  inputName: string;
  passLogFile: string;
  presetId: PresetId;
  width: number;
  height: number;
  segment: SegmentPlan;
  orientation?: OrientationMode;
  advanced?: AdvancedSettings;
  encoderThreads?: number;
}): string[] {
  const spec = getPresetSpec(options.presetId);
  const settings = options.advanced ?? getPresetDefaults(options.presetId);
  const speed = resolveSpeedProfile(settings.encoderSpeed);
  const encoderThreads = clamp(options.encoderThreads ?? 4, 1, 6);
  const decoderThreads = Math.min(2, encoderThreads);
  const scaleChain = buildScaleFilterChain(
    options.width,
    options.height,
    options.orientation ?? "auto",
    settings.maxResolution
  );

  const args: string[] = ["-threads", String(decoderThreads)];

  if (options.segment.startSec > 0) {
    args.push("-ss", String(options.segment.startSec));
  }

  args.push(
    "-i",
    options.inputName,
    "-t",
    String(options.segment.durationSec),
    "-map",
    "0:v:0"
  );

  appendFrameRateArgs(args, settings.frameRate);

  args.push(
    "-filter_threads",
    String(decoderThreads),
    "-vf",
    scaleChain,
    "-c:v",
    "libx264",
    "-threads",
    String(encoderThreads),
    "-x264-params",
    buildX264Params(spec, settings, encoderThreads, true),
    "-preset",
    "veryfast",
    "-profile:v",
    "high",
    "-level",
    "4.2",
    "-bf",
    String(speed.bframes),
    "-pix_fmt",
    "yuv420p",
    "-b:v",
    `${options.segment.twoPassBitrateKbps}k`,
    "-maxrate",
    `${options.segment.maxrateKbps}k`,
    "-bufsize",
    `${options.segment.bufsizeKbps}k`,
    "-pass",
    "1",
    "-passlogfile",
    options.passLogFile,
    "-an",
    "-f",
    "null",
    "/dev/null"
  );

  return args;
}

export function buildFfmpegArgs(options: {
  inputName: string;
  outputName: string;
  presetId: PresetId;
  width: number;
  height: number;
  segment: SegmentPlan;
  orientation?: OrientationMode;
  advanced?: AdvancedSettings;
  passLogFile?: string;
  encoderThreads?: number;
  audioInputName?: string;
  disableAudio?: boolean;
}): string[] {
  const spec = getPresetSpec(options.presetId);
  const settings = options.advanced ?? getPresetDefaults(options.presetId);
  const speed = resolveSpeedProfile(settings.encoderSpeed);
  const encoderThreads = clamp(options.encoderThreads ?? 4, 1, 6);
  const decoderThreads = Math.min(2, encoderThreads);
  const filterChain = buildVideoFilterChain(
    options.presetId,
    options.width,
    options.height,
    options.orientation ?? "auto",
    settings
  );

  const isTwoPass = settings.passes === 2 && Boolean(options.passLogFile);
  const args: string[] = ["-threads", String(decoderThreads)];

  if (options.segment.startSec > 0) {
    args.push("-ss", String(options.segment.startSec));
  }

  args.push("-i", options.inputName);

  if (options.audioInputName) {
    args.push("-i", options.audioInputName);
  }

  args.push("-t", String(options.segment.durationSec), "-map", "0:v:0");

  if (options.audioInputName) {
    args.push("-map", "1:a:0");
  } else if (!options.disableAudio) {
    args.push("-map", "0:a:0?");
  }

  appendFrameRateArgs(args, settings.frameRate);

  args.push(
    "-filter_threads",
    String(decoderThreads),
    "-vf",
    filterChain,
    "-c:v",
    "libx264",
    "-threads",
    String(encoderThreads),
    "-x264-params",
    buildX264Params(spec, settings, encoderThreads, false),
    "-preset",
    speed.x264Preset,
    "-profile:v",
    "high",
    "-level",
    "4.2",
    "-bf",
    String(speed.bframes),
    "-pix_fmt",
    "yuv420p",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709"
  );

  if (isTwoPass && options.passLogFile) {
    args.push(
      "-b:v",
      `${options.segment.twoPassBitrateKbps}k`,
      "-maxrate",
      `${options.segment.maxrateKbps}k`,
      "-bufsize",
      `${options.segment.bufsizeKbps}k`,
      "-pass",
      "2",
      "-passlogfile",
      options.passLogFile
    );
  } else {
    args.push(
      "-crf",
      String(spec.crf),
      "-maxrate",
      `${options.segment.videoBitrateKbps}k`,
      "-bufsize",
      `${options.segment.videoBitrateKbps}k`
    );
  }

  if (options.audioInputName) {
    args.push("-c:a", "copy", "-shortest");
  } else if (options.disableAudio) {
    args.push("-an");
  } else {
    args.push(
      "-c:a",
      "aac",
      "-b:a",
      `${settings.audioBitrateKbps}k`,
      "-ar",
      "48000",
      "-ac",
      "2"
    );
  }

  args.push(
    "-movflags",
    "+faststart",
    "-max_muxing_queue_size",
    "1024",
    "-y",
    options.outputName
  );

  return args;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
