import { FFmpeg, type FFFSType } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";
import {
  buildAudioArgs,
  buildFfmpegArgs,
  buildPass1Args,
  getPresetDefaults,
  planSegments,
  type AdvancedSettings,
  type AudioNormalizeMode,
  type OrientationMode,
  type PresetId,
  type SegmentPlan,
  type SplitDuration,
  type VideoMetadata,
} from "./presets";

export interface EncodedSegment {
  index: number;
  total: number;
  fileName: string;
  blob: Blob;
  objectUrl: string;
  sizeBytes: number;
  durationSec: number;
  videoBitrateKbps: number;
}

export interface EncodeProgress {
  phase: "loading" | "analyzing" | "encoding";
  engineMode: "multi-thread" | "single-thread";
  passNumber: 1 | 2;
  totalPasses: 1 | 2;
  segmentIndex: number;
  segmentTotal: number;
  segmentProgress: number;
  overallProgress: number;
}

const FFMPEG_CORE_ST_BASE =
  "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm";
const FFMPEG_CORE_MT_BASE =
  "https://cdn.jsdelivr.net/npm/@ffmpeg/core-mt@0.12.10/dist/esm";
const WORKER_SCRIPT_PATH = "/ffmpeg-worker.js";
const CORE_INIT_TIMEOUT_MS = 20000;

let ffmpegInstance: FFmpeg | null = null;
let loadedEngineMode: "multi-thread" | "single-thread" | null = null;
let activeBlobUrls: string[] = [];

function revokeUrls(urls: string[]): void {
  for (const url of urls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
    }
  }
}

export function supportsMultiThreadWasm(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof SharedArrayBuffer !== "undefined" &&
    window.crossOriginIsolated === true
  );
}

async function fetchAsBlobUrl(
  url: string,
  mimeType: string,
  signal?: AbortSignal,
  onProgress?: (ratio: number) => void
): Promise<string> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`FETCH_FAILED_${response.status}`);
  }

  const totalBytes = Number(response.headers.get("content-length") ?? "0");
  if (!response.body || !totalBytes || !onProgress) {
    const buffer = await response.arrayBuffer();
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    onProgress?.(1);
    return URL.createObjectURL(new Blob([buffer], { type: mimeType }));
  }

  const reader = response.body.getReader();
  const chunks: ArrayBuffer[] = [];
  let received = 0;

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel();
        throw new DOMException("Aborted", "AbortError");
      }
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value) {
        const chunkCopy = new Uint8Array(value.byteLength);
        chunkCopy.set(value);
        chunks.push(chunkCopy.buffer);
        received += value.byteLength;
        onProgress(Math.min(1, received / totalBytes));
      }
    }
  } finally {
    reader.releaseLock();
  }

  return URL.createObjectURL(new Blob(chunks, { type: mimeType }));
}

async function loadCoreVariant(options: {
  mode: "multi-thread" | "single-thread";
  signal?: AbortSignal;
  onDownloadProgress?: (ratio: number) => void;
}): Promise<FFmpeg> {
  const baseUrl =
    options.mode === "multi-thread" ? FFMPEG_CORE_MT_BASE : FFMPEG_CORE_ST_BASE;
  const createdUrls: string[] = [];

  try {
    const coreURL = await fetchAsBlobUrl(
      `${baseUrl}/ffmpeg-core.js`,
      "text/javascript",
      options.signal
    );
    createdUrls.push(coreURL);

    const workerURL =
      options.mode === "multi-thread"
        ? await fetchAsBlobUrl(
            `${baseUrl}/ffmpeg-core.worker.js`,
            "text/javascript",
            options.signal
          )
        : undefined;
    if (workerURL) {
      createdUrls.push(workerURL);
    }

    const wasmURL = await fetchAsBlobUrl(
      `${baseUrl}/ffmpeg-core.wasm`,
      "application/wasm",
      options.signal,
      options.onDownloadProgress
    );
    createdUrls.push(wasmURL);

    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const instance = new FFmpeg();
    const timeoutController = new AbortController();
    const timerId = window.setTimeout(
      () => timeoutController.abort(),
      CORE_INIT_TIMEOUT_MS
    );

    const onUserAbort = () => {
      timeoutController.abort();
      try {
        instance.terminate();
      } catch {
      }
    };

    options.signal?.addEventListener("abort", onUserAbort, { once: true });

    const classWorkerURL = new URL(
      WORKER_SCRIPT_PATH,
      window.location.origin
    ).href;

    try {
      await instance.load(
        {
          classWorkerURL,
          coreURL,
          wasmURL,
          ...(workerURL ? { workerURL } : {}),
        },
        { signal: timeoutController.signal }
      );
      activeBlobUrls = createdUrls;
      return instance;
    } catch (error) {
      try {
        instance.terminate();
      } catch {
      }
      if (options.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      throw error;
    } finally {
      window.clearTimeout(timerId);
      options.signal?.removeEventListener("abort", onUserAbort);
    }
  } catch (error) {
    revokeUrls(createdUrls);
    throw error;
  }
}

function getAdaptiveEncoderThreads(
  mode: "multi-thread" | "single-thread"
): number {
  if (mode === "single-thread") {
    return 1;
  }
  const cores =
    typeof navigator !== "undefined" && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 4;
  return Math.max(2, Math.min(6, Math.floor(cores * 0.6)));
}

export async function ensureFfmpegLoaded(
  signal?: AbortSignal,
  onDownloadProgress?: (
    ratio: number,
    mode: "multi-thread" | "single-thread"
  ) => void,
  forceSingleThread = false
): Promise<{
  ffmpeg: FFmpeg;
  mode: "multi-thread" | "single-thread";
}> {
  if (
    ffmpegInstance &&
    loadedEngineMode &&
    (!forceSingleThread || loadedEngineMode === "single-thread")
  ) {
    return { ffmpeg: ffmpegInstance, mode: loadedEngineMode };
  }

  if (forceSingleThread && loadedEngineMode === "multi-thread") {
    resetFfmpegEngine();
  }

  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const useMultiThread = !forceSingleThread && supportsMultiThreadWasm();

  if (useMultiThread) {
    try {
      const mtInstance = await loadCoreVariant({
        mode: "multi-thread",
        signal,
        onDownloadProgress: (ratio) =>
          onDownloadProgress?.(ratio, "multi-thread"),
      });
      ffmpegInstance = mtInstance;
      loadedEngineMode = "multi-thread";
      return { ffmpeg: mtInstance, mode: "multi-thread" };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      ffmpegInstance = null;
    }
  }

  const stInstance = await loadCoreVariant({
    mode: "single-thread",
    signal,
    onDownloadProgress: (ratio) =>
      onDownloadProgress?.(ratio, "single-thread"),
  });
  ffmpegInstance = stInstance;
  loadedEngineMode = "single-thread";
  return { ffmpeg: stInstance, mode: "single-thread" };
}

export function resetFfmpegEngine(): void {
  if (ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {
    }
  }
  revokeUrls(activeBlobUrls);
  activeBlobUrls = [];
  ffmpegInstance = null;
  loadedEngineMode = null;
}

export function readVideoMetadata(file: File): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute("src");
      video.load();
    };

    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      const duration = video.duration;
      cleanup();

      if (!width || !height || !Number.isFinite(duration) || duration <= 0) {
        reject(new Error("INVALID_VIDEO_METADATA"));
        return;
      }

      resolve({
        name: file.name,
        width,
        height,
        duration,
        sizeBytes: file.size,
      });
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("UNREADABLE_VIDEO"));
    };

    video.src = objectUrl;
  });
}

function getExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  const ext = parts.length > 1 ? parts[parts.length - 1] : "mp4";
  const allowed = ["mp4", "mov", "webm", "mkv", "m4v", "3gp"];
  return allowed.includes(ext) ? ext : "mp4";
}

function getBaseStem(fileName: string): string {
  return (
    fileName
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "wa-status"
  );
}

async function cleanupFiles(ffmpeg: FFmpeg, paths: string[]): Promise<void> {
  const work = (async () => {
    for (const filePath of paths) {
      try {
        await ffmpeg.deleteFile(filePath);
      } catch {
      }
    }
  })();
  await Promise.race([
    work,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1500);
    }),
  ]);
}

const INPUT_MOUNT_DIR = "/input";
const MP4_COPY_AUDIO_EXTS = new Set(["mp4", "m4v", "mov"]);

function hasUnsupportedCodecLog(logTail: string[]): boolean {
  const joined = logTail.join(" ").toLowerCase();
  return (
    joined.includes("unknown decoder") ||
    joined.includes("decoder (codec av1)") ||
    joined.includes("unsupported codec") ||
    joined.includes("could not find codec")
  );
}

function hasNoAudioStreamLog(logTail: string[]): boolean {
  const joined = logTail.join(" ").toLowerCase();
  return (
    joined.includes("matches no streams") ||
    joined.includes("does not contain any stream")
  );
}

function shouldRetrySingleThread(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "AbortError") {
    return false;
  }
  if (error instanceof Error && error.message.startsWith("UNSUPPORTED_VIDEO_CODEC")) {
    return false;
  }
  if (error instanceof Error && error.message.startsWith("FFMPEG_DETERMINISTIC:")) {
    return false;
  }
  return true;
}

async function mountOrWriteInput(
  ffmpeg: FFmpeg,
  file: File,
  inputName: string,
  signal?: AbortSignal
): Promise<{ inputPath: string; mounted: boolean }> {
  try {
    await ffmpeg.createDir(INPUT_MOUNT_DIR);
  } catch {
  }

  try {
    const ok = await ffmpeg.mount(
      "WORKERFS" as FFFSType,
      { blobs: [{ name: inputName, data: file }] },
      INPUT_MOUNT_DIR
    );
    if (ok) {
      return {
        inputPath: `${INPUT_MOUNT_DIR}/${inputName}`,
        mounted: true,
      };
    }
  } catch {
  }

  await ffmpeg.writeFile(inputName, await fetchFile(file), { signal });
  return { inputPath: inputName, mounted: false };
}

async function cleanupInput(
  ffmpeg: FFmpeg,
  inputPath: string,
  mounted: boolean
): Promise<void> {
  if (!mounted) {
    await cleanupFiles(ffmpeg, [inputPath]);
    return;
  }

  const work = (async () => {
    try {
      await ffmpeg.unmount(INPUT_MOUNT_DIR);
    } catch {
    }
    try {
      await ffmpeg.deleteDir(INPUT_MOUNT_DIR);
    } catch {
    }
  })();

  await Promise.race([
    work,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1500);
    }),
  ]);
}

async function prepareSegmentAudio(options: {
  ffmpeg: FFmpeg;
  inputPath: string;
  inputExt: string;
  outputName: string;
  segment: SegmentPlan;
  audioBitrateKbps: AdvancedSettings["audioBitrateKbps"];
  signal?: AbortSignal;
}): Promise<{ audioPath?: string; workerHealthy: boolean }> {
  const modes: AudioNormalizeMode[] = ["standard", "channelmap-stereo", "mono-safe"];
  if (MP4_COPY_AUDIO_EXTS.has(options.inputExt)) {
    modes.push("copy");
  }

  for (const mode of modes) {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const audioLogTail: string[] = [];
    const onAudioLog = ({ message }: { message: string }) => {
      if (message) {
        audioLogTail.push(message);
        if (audioLogTail.length > 20) {
          audioLogTail.shift();
        }
      }
    };

    options.ffmpeg.on("log", onAudioLog);
    let exitCode = -1;
    try {
      const audioArgs = buildAudioArgs({
        inputName: options.inputPath,
        outputName: options.outputName,
        segment: options.segment,
        audioBitrateKbps: options.audioBitrateKbps,
        mode,
      });
      exitCode = await options.ffmpeg.exec(audioArgs, undefined, {
        signal: options.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      return { workerHealthy: false };
    } finally {
      options.ffmpeg.off("log", onAudioLog);
    }

    if (exitCode === 0) {
      return { audioPath: options.outputName, workerHealthy: true };
    }

    await cleanupFiles(options.ffmpeg, [options.outputName]);

    if (hasNoAudioStreamLog(audioLogTail)) {
      return { workerHealthy: true };
    }
  }

  return { workerHealthy: true };
}

async function runEncodePipeline(options: {
  file: File;
  metadata: VideoMetadata;
  presetId: PresetId;
  splitDuration: SplitDuration;
  orientation?: OrientationMode;
  advanced: AdvancedSettings;
  forceSingleThread: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: EncodeProgress) => void;
}): Promise<{
  segments: EncodedSegment[];
  engineMode: "multi-thread" | "single-thread";
}> {
  const settings = options.advanced;
  const totalPasses: 1 | 2 = settings.passes;
  const segmentsPlan = planSegments(
    options.metadata.duration,
    options.splitDuration,
    {
      targetSizeMb: settings.targetSizeMb,
      audioBitrateKbps: settings.audioBitrateKbps,
    }
  );

  options.onProgress?.({
    phase: "loading",
    engineMode:
      !options.forceSingleThread && supportsMultiThreadWasm()
        ? "multi-thread"
        : "single-thread",
    passNumber: 1,
    totalPasses,
    segmentIndex: 0,
    segmentTotal: segmentsPlan.length,
    segmentProgress: 0,
    overallProgress: 0,
  });

  const { ffmpeg, mode } = await ensureFfmpegLoaded(
    options.signal,
    (ratio, activeMode) => {
      options.onProgress?.({
        phase: "loading",
        engineMode: activeMode,
        passNumber: 1,
        totalPasses,
        segmentIndex: 0,
        segmentTotal: segmentsPlan.length,
        segmentProgress: ratio,
        overallProgress: ratio,
      });
    },
    options.forceSingleThread
  );

  if (options.signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const encoderThreads = getAdaptiveEncoderThreads(mode);
  const inputExt = getExtension(options.file.name);
  const inputName = `input.${inputExt}`;
  const stem = getBaseStem(options.file.name);
  const { inputPath, mounted } = await mountOrWriteInput(
    ffmpeg,
    options.file,
    inputName,
    options.signal
  );

  const results: EncodedSegment[] = [];
  let workerHealthy = true;

  try {
    for (let i = 0; i < segmentsPlan.length; i += 1) {
      if (options.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const plan = segmentsPlan[i];
      const outputName = `part_${i + 1}.mp4`;
      const audioName = `audio_${i + 1}.m4a`;
      const passLogFile = `passlog_${i + 1}`;
      const logTail: string[] = [];

      const audioPrep = await prepareSegmentAudio({
        ffmpeg,
        inputPath,
        inputExt,
        outputName: audioName,
        segment: plan,
        audioBitrateKbps: settings.audioBitrateKbps,
        signal: options.signal,
      });
      if (!audioPrep.workerHealthy) {
        workerHealthy = false;
        throw new Error("FFMPEG_WORKER_CRASH");
      }

      const handleLog = ({ message }: { message: string }) => {
        if (message) {
          logTail.push(message);
          if (logTail.length > 25) {
            logTail.shift();
          }
        }
      };

      ffmpeg.on("log", handleLog);

      try {
        let activePassLog: string | undefined;

        if (totalPasses === 2) {
          options.onProgress?.({
            phase: "analyzing",
            engineMode: mode,
            passNumber: 1,
            totalPasses: 2,
            segmentIndex: i + 1,
            segmentTotal: segmentsPlan.length,
            segmentProgress: 0,
            overallProgress: i / segmentsPlan.length,
          });

          const handlePass1Progress = ({ progress }: { progress: number }) => {
            const clamped = Math.max(0, Math.min(1, progress));
            const segmentFraction = clamped * 0.35;
            options.onProgress?.({
              phase: "analyzing",
              engineMode: mode,
              passNumber: 1,
              totalPasses: 2,
              segmentIndex: i + 1,
              segmentTotal: segmentsPlan.length,
              segmentProgress: segmentFraction,
              overallProgress: (i + segmentFraction) / segmentsPlan.length,
            });
          };

          ffmpeg.on("progress", handlePass1Progress);
          try {
            const pass1Args = buildPass1Args({
              inputName: inputPath,
              passLogFile,
              presetId: options.presetId,
              width: options.metadata.width,
              height: options.metadata.height,
              segment: plan,
              orientation: options.orientation,
              advanced: settings,
              encoderThreads,
            });

            const pass1Exit = await ffmpeg.exec(pass1Args, undefined, {
              signal: options.signal,
            });

            if (pass1Exit === 0) {
              activePassLog = passLogFile;
            } else if (hasUnsupportedCodecLog(logTail)) {
              throw new Error(
                `UNSUPPORTED_VIDEO_CODEC: ${logTail.slice(-5).join(" | ")}`
              );
            }
          } catch (error) {
            if (
              (error instanceof DOMException && error.name === "AbortError") ||
              (error instanceof Error &&
                error.message.startsWith("UNSUPPORTED_VIDEO_CODEC"))
            ) {
              throw error;
            }
            workerHealthy = false;
            throw error;
          } finally {
            ffmpeg.off("progress", handlePass1Progress);
          }
        }

        if (options.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }

        const useTwoPassNow = Boolean(activePassLog);
        const baseOffset = useTwoPassNow ? 0.35 : 0;
        const pass2Weight = useTwoPassNow ? 0.65 : 1;

        options.onProgress?.({
          phase: "encoding",
          engineMode: mode,
          passNumber: useTwoPassNow ? 2 : 1,
          totalPasses: useTwoPassNow ? 2 : 1,
          segmentIndex: i + 1,
          segmentTotal: segmentsPlan.length,
          segmentProgress: baseOffset,
          overallProgress: (i + baseOffset) / segmentsPlan.length,
        });

        const handlePass2Progress = ({ progress }: { progress: number }) => {
          const clamped = Math.max(0, Math.min(1, progress));
          const segmentFraction = baseOffset + clamped * pass2Weight;
          options.onProgress?.({
            phase: "encoding",
            engineMode: mode,
            passNumber: useTwoPassNow ? 2 : 1,
            totalPasses: useTwoPassNow ? 2 : 1,
            segmentIndex: i + 1,
            segmentTotal: segmentsPlan.length,
            segmentProgress: segmentFraction,
            overallProgress: (i + segmentFraction) / segmentsPlan.length,
          });
        };

        ffmpeg.on("progress", handlePass2Progress);

        try {
          const primaryArgs = buildFfmpegArgs({
            inputName: inputPath,
            outputName,
            presetId: options.presetId,
            width: options.metadata.width,
            height: options.metadata.height,
            segment: plan,
            orientation: options.orientation,
            advanced: settings,
            encoderThreads,
            ...(audioPrep.audioPath
              ? { audioInputName: audioPrep.audioPath }
              : { disableAudio: true }),
            ...(activePassLog ? { passLogFile: activePassLog } : {}),
          });

          let exitCode: number;
          try {
            exitCode = await ffmpeg.exec(primaryArgs, undefined, {
              signal: options.signal,
            });
          } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") {
              throw error;
            }
            workerHealthy = false;
            throw error;
          }

          if (exitCode !== 0 && activePassLog) {
            ffmpeg.off("progress", handlePass2Progress);
            const handleFallbackProgress = ({ progress }: { progress: number }) => {
              const clamped = Math.max(0, Math.min(1, progress));
              options.onProgress?.({
                phase: "encoding",
                engineMode: mode,
                passNumber: 1,
                totalPasses: 1,
                segmentIndex: i + 1,
                segmentTotal: segmentsPlan.length,
                segmentProgress: clamped,
                overallProgress: (i + clamped) / segmentsPlan.length,
              });
            };
            options.onProgress?.({
              phase: "encoding",
              engineMode: mode,
              passNumber: 1,
              totalPasses: 1,
              segmentIndex: i + 1,
              segmentTotal: segmentsPlan.length,
              segmentProgress: 0,
              overallProgress: i / segmentsPlan.length,
            });
            ffmpeg.on("progress", handleFallbackProgress);

            const fallbackArgs = buildFfmpegArgs({
              inputName: inputPath,
              outputName,
              presetId: options.presetId,
              width: options.metadata.width,
              height: options.metadata.height,
              segment: plan,
              orientation: options.orientation,
              advanced: { ...settings, passes: 1 },
              encoderThreads,
              ...(audioPrep.audioPath
                ? { audioInputName: audioPrep.audioPath }
                : { disableAudio: true }),
            });
            try {
              exitCode = await ffmpeg.exec(fallbackArgs, undefined, {
                signal: options.signal,
              });
            } catch (error) {
              if (error instanceof DOMException && error.name === "AbortError") {
                throw error;
              }
              workerHealthy = false;
              throw error;
            } finally {
              ffmpeg.off("progress", handleFallbackProgress);
            }
          }

          if (exitCode !== 0) {
            if (hasUnsupportedCodecLog(logTail)) {
              throw new Error(
                `UNSUPPORTED_VIDEO_CODEC: ${logTail.slice(-5).join(" | ")}`
              );
            }
            throw new Error(
              `FFMPEG_DETERMINISTIC: exit=${exitCode} ${logTail.slice(-5).join(" | ")}`
            );
          }

          const rawData = await ffmpeg.readFile(outputName, "binary", {
            signal: options.signal,
          });
          if (!(rawData instanceof Uint8Array)) {
            throw new Error("FFMPEG_INVALID_OUTPUT");
          }

          const copy = new Uint8Array(rawData.byteLength);
          copy.set(rawData);
          const blob = new Blob([copy.buffer], { type: "video/mp4" });
          const partLabel = segmentsPlan.length > 1 ? `-part${i + 1}` : "";
          const fileName = `${stem}-${options.presetId}${partLabel}.mp4`;
          const actualBitrateKbps = Math.round(
            (blob.size * 8) / 1000 / Math.max(1, plan.durationSec)
          );

          results.push({
            index: i + 1,
            total: segmentsPlan.length,
            fileName,
            blob,
            objectUrl: URL.createObjectURL(blob),
            sizeBytes: blob.size,
            durationSec: plan.durationSec,
            videoBitrateKbps: actualBitrateKbps,
          });
        } finally {
          ffmpeg.off("progress", handlePass2Progress);
        }
      } finally {
        ffmpeg.off("log", handleLog);
        if (workerHealthy && !options.signal?.aborted) {
          await cleanupFiles(ffmpeg, [
            outputName,
            audioName,
            `${passLogFile}-0.log`,
            `${passLogFile}-0.log.mbtree`,
          ]);
        }
      }
    }
  } catch (error) {
    for (const seg of results) {
      URL.revokeObjectURL(seg.objectUrl);
    }
    if (options.signal?.aborted || !workerHealthy) {
      resetFfmpegEngine();
    }
    throw error;
  } finally {
    if (workerHealthy && !options.signal?.aborted) {
      await cleanupInput(ffmpeg, inputPath, mounted);
    }
  }

  return { segments: results, engineMode: mode };
}

export async function encodeVideoForWhatsApp(options: {
  file: File;
  metadata: VideoMetadata;
  presetId: PresetId;
  splitDuration: SplitDuration;
  orientation?: OrientationMode;
  advanced?: AdvancedSettings;
  signal?: AbortSignal;
  onProgress?: (progress: EncodeProgress) => void;
}): Promise<{
  segments: EncodedSegment[];
  engineMode: "multi-thread" | "single-thread";
}> {
  const settings = options.advanced ?? getPresetDefaults(options.presetId);
  const startedInMultiThread =
    loadedEngineMode === "multi-thread" ||
    (loadedEngineMode === null && supportsMultiThreadWasm());

  try {
    return await runEncodePipeline({
      ...options,
      advanced: settings,
      forceSingleThread: false,
    });
  } catch (error) {
    if (!shouldRetrySingleThread(error)) {
      throw error;
    }
    if (startedInMultiThread) {
      resetFfmpegEngine();
      return await runEncodePipeline({
        ...options,
        advanced: settings,
        forceSingleThread: true,
      });
    }
    throw error;
  }
}
