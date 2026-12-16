import { describe, expect, it } from "vitest";
import {
  buildAudioArgs,
  buildFfmpegArgs,
  buildPass1Args,
  buildVideoFilterChain,
  calculateTargetBitrateKbps,
  computeTargetDimensions,
  getPresetDefaults,
  isAdvancedCustomized,
  MAX_WHATSAPP_BYTES,
  planSegments,
} from "../presets";

describe("presets, pure-YUV filters, and bitrate budgeting", () => {
  it("keeps worst-case clip size strictly below 16 MB for 5s, 10s, 15s, 30s, and 60s clips", () => {
    for (const duration of [5, 10, 15, 30, 60]) {
      const segments = planSegments(duration, duration > 30 ? 60 : 30);
      expect(segments).toHaveLength(1);
      expect(segments[0].estimatedBytes).toBeLessThan(MAX_WHATSAPP_BYTES);
    }
    expect(calculateTargetBitrateKbps(10)).toBeGreaterThanOrEqual(10500);
    expect(calculateTargetBitrateKbps(15)).toBeGreaterThanOrEqual(7500);
  });

  it("splits longer videos into 30s or 60s segments under 16 MB each", () => {
    const split30 = planSegments(75, 30);
    expect(split30.map((s) => s.durationSec)).toEqual([30, 30, 15]);
    for (const seg of split30) {
      expect(seg.estimatedBytes).toBeLessThan(MAX_WHATSAPP_BYTES);
    }

    const split60 = planSegments(125, 60);
    expect(split60.map((s) => s.durationSec)).toEqual([60, 60, 5]);
    for (const seg of split60) {
      expect(seg.estimatedBytes).toBeLessThan(MAX_WHATSAPP_BYTES);
    }
  });

  it("sets HD to 720p no-filter and FHD/FHD+ to 1080p with spline downscale and zero redundant scale", () => {
    expect(getPresetDefaults("hd").maxResolution).toBe(720);
    expect(getPresetDefaults("fhd").maxResolution).toBe(1080);
    expect(getPresetDefaults("fhd-plus").maxResolution).toBe(1080);
    expect(getPresetDefaults("fhd").frameRate).toBe("original");
    expect(getPresetDefaults("fhd-plus").passes).toBe(2);

    expect(computeTargetDimensions(3840, 2160, 1080)).toEqual({
      width: 1920,
      height: 1080,
    });
    expect(computeTargetDimensions(1920, 1080, 720)).toEqual({
      width: 1280,
      height: 720,
    });
    expect(computeTargetDimensions(1920, 906, 1080)).toEqual({
      width: 1920,
      height: 906,
    });
    expect(computeTargetDimensions(2560, 1080, 1080)).toEqual({
      width: 1920,
      height: 810,
    });
    expect(computeTargetDimensions(1080, 2400, 1080)).toEqual({
      width: 864,
      height: 1920,
    });
    expect(computeTargetDimensions(1440, 1440, 1080)).toEqual({
      width: 1080,
      height: 1080,
    });
    expect(computeTargetDimensions(720, 1280, 1080)).toEqual({
      width: 720,
      height: 1280,
    });
    expect(computeTargetDimensions(1920, 905, 1080)).toEqual({
      width: 1920,
      height: 904,
    });

    const hdFrom1080 = buildVideoFilterChain("hd", 1920, 1080, "auto");
    expect(hdFrom1080).toBe(
      "scale=1280:720:flags=spline+accurate_rnd+full_chroma_int,setsar=1,format=yuv420p"
    );

    const hdFrom720 = buildVideoFilterChain("hd", 1280, 720, "auto");
    expect(hdFrom720).toBe("format=yuv420p");

    const fhdFrom4k = buildVideoFilterChain("fhd", 3840, 2160, "auto");
    expect(fhdFrom4k).toContain(
      "scale=1920:1080:flags=spline+accurate_rnd+full_chroma_int,setsar=1"
    );

    const fhdFromUltrawide = buildVideoFilterChain("fhd", 1920, 906, "auto");
    expect(fhdFromUltrawide.startsWith("format=yuv420p,")).toBe(true);
    expect(fhdFromUltrawide).not.toContain("scale=");

    const fhdFrom1080 = buildVideoFilterChain("fhd", 1920, 1080, "auto");
    expect(fhdFrom1080.startsWith("format=yuv420p,")).toBe(true);
    expect(fhdFrom1080).not.toContain("scale=");
  });

  it("builds visible pure-YUV CAS, unsharp, eq, and denoise chains without RGB vibrance", () => {
    const hd = buildVideoFilterChain("hd", 1280, 720);
    const fhd = buildVideoFilterChain("fhd", 1920, 1080);
    const fhdPlus = buildVideoFilterChain("fhd-plus", 1920, 1080);
    const denoised = buildVideoFilterChain("fhd", 1920, 1080, "auto", {
      ...getPresetDefaults("fhd"),
      denoise: "light",
    });

    expect(hd).toBe("format=yuv420p");
    expect(hd).not.toContain("cas=");
    expect(hd).not.toContain("eq=");

    expect(fhd).toContain("cas=strength=0.21");
    expect(fhd).not.toContain("unsharp=");
    expect(fhd).toContain("eq=contrast=1.03:saturation=1.06");
    expect(fhd).not.toContain("vibrance=");

    expect(fhdPlus).toContain("cas=strength=0.32");
    expect(fhdPlus).not.toContain("unsharp=");
    expect(fhdPlus).toContain("eq=contrast=1.04:saturation=1.08");

    const highSharp = buildVideoFilterChain("fhd", 1920, 1080, "auto", {
      ...getPresetDefaults("fhd"),
      sharpness: 85,
      brightness: 10,
    });
    expect(highSharp).toContain("unsharp=3:3:");
    expect(highSharp).toContain("brightness=0.1");

    expect(denoised).toContain("hqdn3d=2.2:1.6:4.0:3.0");
  });

  it("maps only primary audio track, preserves original fps by default, and supports 30/50 fps and 2-pass", () => {
    const [segment] = planSegments(10.35, 30);

    const fhdArgs = buildFfmpegArgs({
      inputName: "input.mp4",
      outputName: "part_1.mp4",
      presetId: "fhd",
      width: 3840,
      height: 2160,
      segment,
      encoderThreads: 6,
    });
    expect(fhdArgs).toContain("0:a:0?");
    expect(fhdArgs).not.toContain("0:a?");
    expect(fhdArgs).toContain("-fpsmax");
    expect(fhdArgs[fhdArgs.indexOf("-fpsmax") + 1]).toBe("60");
    expect(fhdArgs).toContain("-bf");
    expect(fhdArgs).toContain("3");
    expect(fhdArgs).toContain("4.2");
    expect(fhdArgs.some((a) => a.includes("ref=2:subme=5:trellis=1"))).toBe(true);
    expect(fhdArgs.some((a) => a.includes("direct=auto:qcomp=0.68"))).toBe(true);
    expect(fhdArgs.some((a) => a.includes("threads=6"))).toBe(true);

    const hdSpeedArgs = buildFfmpegArgs({
      inputName: "input.mp4",
      outputName: "part_1.mp4",
      presetId: "hd",
      width: 1920,
      height: 1080,
      segment,
    });
    expect(hdSpeedArgs.some((a) => a.includes("ref=1:subme=2:trellis=0"))).toBe(true);
    expect(hdSpeedArgs[hdSpeedArgs.indexOf("-bf") + 1]).toBe("2");

    const fps50Args = buildFfmpegArgs({
      inputName: "input.mp4",
      outputName: "part_1.mp4",
      presetId: "fhd",
      width: 1920,
      height: 1080,
      segment,
      advanced: { ...getPresetDefaults("fhd"), frameRate: "50" },
      encoderThreads: 1,
    });
    expect(fps50Args).toContain("-fpsmax");
    expect(fps50Args[fps50Args.indexOf("-fpsmax") + 1]).toBe("50");
    expect(fps50Args[1]).toBe("1");

    const pass1Args = buildPass1Args({
      inputName: "input.mp4",
      passLogFile: "passlog_1",
      presetId: "fhd-plus",
      width: 1920,
      height: 1080,
      segment,
    });
    expect(pass1Args).toContain("-pass");
    expect(pass1Args).toContain("1");
    expect(pass1Args).toContain("veryfast");

    const pass2Args = buildFfmpegArgs({
      inputName: "input.mp4",
      outputName: "part_1.mp4",
      presetId: "fhd-plus",
      width: 1920,
      height: 1080,
      segment,
      passLogFile: "passlog_1",
    });
    expect(pass2Args).toContain("-pass");
    expect(pass2Args).toContain("2");
    expect(pass2Args).toContain("fast");
    expect(pass2Args.some((a) => a.includes("ref=3:subme=6:trellis=1"))).toBe(true);
    expect(pass2Args).toContain("+faststart");
    expect(segment.twoPassBitrateKbps).toBeGreaterThan(segment.videoBitrateKbps);
  });

  it("supports portrait 9:16, landscape 16:9, and detects custom advanced overrides", () => {
    const portrait = buildVideoFilterChain("fhd", 1920, 1080, "portrait");
    const landscape = buildVideoFilterChain("fhd", 1080, 1920, "landscape");

    expect(portrait).toContain("scale=1080:1920:force_original_aspect_ratio=increase");
    expect(portrait).toContain("crop=1080:1920");
    expect(landscape).toContain("scale=1920:1080:force_original_aspect_ratio=increase");
    expect(landscape).toContain("crop=1920:1080");

    const defaults = getPresetDefaults("fhd");
    expect(isAdvancedCustomized("fhd", defaults)).toBe(false);
    expect(isAdvancedCustomized("fhd", { ...defaults, sharpness: 80 })).toBe(true);
    expect(isAdvancedCustomized("fhd", { ...defaults, frameRate: "50" })).toBe(true);
    expect(isAdvancedCustomized("fhd", { ...defaults, brightness: 5 })).toBe(true);
    expect(isAdvancedCustomized("fhd", { ...defaults, encoderSpeed: "best" })).toBe(true);
    expect(isAdvancedCustomized("fhd", { ...defaults, targetSizeMb: 8 })).toBe(true);
    expect(isAdvancedCustomized("fhd", { ...defaults, audioBitrateKbps: 192 })).toBe(true);

    const smallBudget = planSegments(15, 30, { targetSizeMb: 8, audioBitrateKbps: 96 });
    expect(smallBudget[0].estimatedBytes).toBeLessThan(8 * 1024 * 1024);

    const customAudioArgs = buildFfmpegArgs({
      inputName: "input.mp4",
      outputName: "part_1.mp4",
      presetId: "fhd",
      width: 1920,
      height: 1080,
      segment: smallBudget[0],
      advanced: { ...defaults, audioBitrateKbps: 192 },
    });
    expect(customAudioArgs[customAudioArgs.indexOf("-b:a") + 1]).toBe("192k");

    const normAudioArgs = buildAudioArgs({
      inputName: "/input/input.mp4",
      outputName: "audio_1.m4a",
      segment: smallBudget[0],
      audioBitrateKbps: 128,
      mode: "channelmap-stereo",
    });
    expect(normAudioArgs).toContain("channelmap=channel_layout=stereo");
    expect(normAudioArgs).toContain("-vn");
    expect(normAudioArgs).toContain("0:a:0");

    const muxedAudioArgs = buildFfmpegArgs({
      inputName: "/input/input.mp4",
      audioInputName: "audio_1.m4a",
      outputName: "part_1.mp4",
      presetId: "fhd-plus",
      width: 1920,
      height: 906,
      segment: smallBudget[0],
      passLogFile: "passlog_1",
    });
    expect(muxedAudioArgs).toContain("1:a:0");
    expect(muxedAudioArgs[muxedAudioArgs.indexOf("-c:a") + 1]).toBe("copy");
    expect(muxedAudioArgs).toContain("-shortest");

    const silentArgs = buildFfmpegArgs({
      inputName: "/input/input.mp4",
      disableAudio: true,
      outputName: "part_1.mp4",
      presetId: "hd",
      width: 1280,
      height: 720,
      segment: smallBudget[0],
    });
    expect(silentArgs).toContain("-an");
    expect(silentArgs).not.toContain("0:a:0?");
  });
});
