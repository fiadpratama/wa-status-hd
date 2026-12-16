import type {
  DenoiseLevel,
  EncoderSpeed,
  FrameRateMode,
  OrientationMode,
  PresetId,
} from "./presets";

export type Locale = "en" | "id";
export const LOCALE_COOKIE_NAME = "statushd_lang";

export function saveLocalePreference(locale: Locale): void {
  if (typeof document !== "undefined") {
    document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }
}

export interface Dictionary {
  appName: string;
  tagline: string;
  heroTitle: string;
  privacyLine: string;
  dropTitle: string;
  dropSubtitle: string;
  dropAction: string;
  changeVideo: string;
  resolution: string;
  duration: string;
  fileSize: string;
  estimatedClips: string;
  clipsUnit: string;
  presetHeading: string;
  presets: Record<PresetId, { label: string; description: string }>;
  splitHeading: string;
  split30: string;
  split60: string;
  orientationHeading: string;
  orientations: Record<OrientationMode, string>;
  advancedHeading: string;
  advancedCustomBadge: string;
  advancedReset: string;
  advancedGroupImage: string;
  advancedGroupEncoder: string;
  advancedSharpness: string;
  advancedSaturation: string;
  advancedContrast: string;
  advancedBrightness: string;
  advancedFrameRate: string;
  frameRateLabels: Record<FrameRateMode, string>;
  advancedDenoise: string;
  denoiseLabels: Record<DenoiseLevel, string>;
  advancedPasses: string;
  pass1Label: string;
  pass2Label: string;
  advancedEncoderSpeed: string;
  encoderSpeedLabels: Record<EncoderSpeed, string>;
  advancedTargetSize: string;
  advancedAudioBitrate: string;
  advancedMaxRes: string;
  warning60sBitrate: string;
  warningLargeVideo: string;
  processButton: string;
  cancelButton: string;
  loadingEngine: (percent: number) => string;
  analyzingProgress: (current: number, total: number, percent: number) => string;
  encodingProgress: (
    current: number,
    total: number,
    percent: number,
    passNumber: 1 | 2,
    totalPasses: 1 | 2
  ) => string;
  engineMultiThread: string;
  engineSingleThread: string;
  outputHeading: string;
  outputEmptyTitle: string;
  outputEmptySubtitle: string;
  partLabel: (index: number, total: number) => string;
  downloadButton: string;
  shareButton: string;
  whatsappHeading: string;
  whatsappDescription: string;
  sendToWhatsappButton: string;
  uploadingClips: (current: number, total: number) => string;
  whatsappReadyTitle: string;
  whatsappReadySteps: string[];
  openWhatsappButton: string;
  copyCodeButton: string;
  copiedLabel: string;
  expiresNote: string;
  whatsappUnavailableNote: string;
  errorInvalidVideo: string;
  errorFileTooLarge: string;
  errorUnsupportedCodec: string;
  errorEncodeFailed: string;
  errorCancelled: string;
  errorUploadFailed: string;
  footerPrivacy: string;
  footerSummary: string;
  footerColProject: string;
  footerColConnect: string;
  footerRepo: string;
  footerSecurityLink: string;
  footerIssues: string;
  footerLicense: string;
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: {
    appName: "Status HD",
    heroTitle: "Optimize videos for WhatsApp Status",
    tagline:
      "Encode and split clips directly in your browser to keep video quality intact.",
    privacyLine:
      "Runs locally in your browser. Files are uploaded temporarily only when sending to WhatsApp, and deleted within 1 hour.",
    dropTitle: "Drop a video here",
    dropSubtitle: "MP4, MOV, or WebM · Processed locally",
    dropAction: "Select file",
    changeVideo: "Replace",
    resolution: "Resolution",
    duration: "Duration",
    fileSize: "Size",
    estimatedClips: "Output",
    clipsUnit: "clip(s)",
    presetHeading: "Quality",
    presets: {
      hd: {
        label: "HD",
        description:
          "720p smooth output with original frame rate and no filters. Fastest encoding.",
      },
      fhd: {
        label: "FHD",
        description:
          "1080p smooth output with adaptive sharpening, noise stabilization, and natural color clarity.",
      },
      "fhd-plus": {
        label: "FHD+",
        description:
          "1080p 2 pass encoding with maximum edge clarity and bitrate burst for fast motion.",
      },
    },
    splitHeading: "Clip length",
    split30: "30 seconds",
    split60: "60 seconds",
    orientationHeading: "Orientation",
    orientations: {
      auto: "Original",
      portrait: "Portrait 9:16",
      landscape: "Landscape 16:9",
    },
    advancedHeading: "Advanced",
    advancedCustomBadge: "Custom",
    advancedReset: "Reset to preset",
    advancedGroupImage: "Image",
    advancedGroupEncoder: "Encoder",
    advancedSharpness: "Sharpness",
    advancedSaturation: "Saturation",
    advancedContrast: "Contrast",
    advancedBrightness: "Brightness",
    advancedFrameRate: "Frame rate",
    frameRateLabels: {
      "30": "30 fps",
      "50": "50 fps",
      original: "Original",
    },
    advancedDenoise: "Noise reduction",
    denoiseLabels: {
      off: "Off",
      light: "Light",
      medium: "Medium",
    },
    advancedPasses: "Encoding pass",
    pass1Label: "1 Pass",
    pass2Label: "2 Pass",
    advancedEncoderSpeed: "Encoder speed",
    encoderSpeedLabels: {
      fast: "Fast",
      balanced: "Balanced",
      best: "Best",
    },
    advancedTargetSize: "Target file size",
    advancedAudioBitrate: "Audio bitrate",
    advancedMaxRes: "Max resolution",
    warning60sBitrate:
      "60s clips share the 16 MB limit (~1.9 Mbps). For fast-motion video, 30s clips or HD 720p stay sharper.",
    warningLargeVideo:
      "Large or long videos may take a few minutes to encode in the browser.",
    processButton: "Optimize video",
    cancelButton: "Cancel",
    loadingEngine: (percent) =>
      percent > 0 && percent < 100
        ? `Loading encoder — ${percent}%`
        : "Initializing encoder...",
    analyzingProgress: (current, total, percent) =>
      total > 1
        ? `Pass 1/2 · Analyzing clip ${current}/${total} — ${percent}%`
        : `Pass 1/2 · Analyzing video — ${percent}%`,
    encodingProgress: (current, total, percent, passNumber, totalPasses) => {
      const target = total > 1 ? `clip ${current}/${total}` : "video";
      return totalPasses === 2
        ? `Pass ${passNumber}/2 · Encoding ${target} — ${percent}%`
        : `Encoding ${target} — ${percent}%`;
    },
    engineMultiThread: "Multi-thread",
    engineSingleThread: "Single-thread",
    outputHeading: "Output",
    outputEmptyTitle: "No output yet",
    outputEmptySubtitle:
      "Select a video and click Optimize video. Clips under 16 MB will appear here.",
    partLabel: (index, total) =>
      total > 1 ? `Clip ${index} of ${total}` : "Clip 1",
    downloadButton: "Download MP4",
    shareButton: "Share",
    whatsappHeading: "Send to WhatsApp",
    whatsappDescription:
      "Receive clips in your WhatsApp chat, then forward them to My Status to avoid mobile re-compression.",
    sendToWhatsappButton: "Send to WhatsApp",
    uploadingClips: (current, total) =>
      `Uploading clip ${current} of ${total}...`,
    whatsappReadyTitle: "Delivery code ready",
    whatsappReadySteps: [
      "Open WhatsApp below and send the pre-filled code.",
      "Wait a few seconds for the bot to send your clips.",
      "Forward the video to My Status without trimming or editing.",
    ],
    openWhatsappButton: "Open WhatsApp",
    copyCodeButton: "Copy code",
    copiedLabel: "Copied",
    expiresNote: "Temporary files are deleted automatically within 1 hour.",
    whatsappUnavailableNote:
      "To avoid WhatsApp mobile compression manually: send the downloaded MP4 with the HD toggle to Message Yourself, then tap Forward -> My Status.",
    errorInvalidVideo:
      "Unable to read this video file. Use a standard MP4, MOV, or WebM file.",
    errorFileTooLarge:
      "File is too large for browser encoding. Maximum supported size is 500 MB.",
    errorUnsupportedCodec:
      "This video codec is not supported by the browser encoder (for example, AV1). Convert it to standard H.264 or HEVC MP4 first.",
    errorEncodeFailed:
      "Encoding failed. Try a shorter clip or a different preset.",
    errorCancelled: "Encoding cancelled.",
    errorUploadFailed:
      "Could not upload for WhatsApp delivery. You can still download the clips directly.",
    footerPrivacy: "Client-side encoding",
    footerSummary: "Open-source video optimizer for WhatsApp Status.",
    footerColProject: "Project",
    footerColConnect: "Connect",
    footerRepo: "Repository",
    footerSecurityLink: "Security",
    footerIssues: "Issues",
    footerLicense: "MIT License",
  },
  id: {
    appName: "Status HD",
    heroTitle: "Optimasi video untuk WhatsApp Status",
    tagline:
      "Encode dan potong video langsung di browser agar kualitas tetap terjaga.",
    privacyLine:
      "Berjalan lokal di browser. File hanya diunggah sementara jika dikirim ke WhatsApp, lalu dihapus maksimal 1 jam.",
    dropTitle: "Letakkan video di sini",
    dropSubtitle: "MP4, MOV, atau WebM · Diproses lokal",
    dropAction: "Pilih file",
    changeVideo: "Ganti",
    resolution: "Resolusi",
    duration: "Durasi",
    fileSize: "Ukuran",
    estimatedClips: "Hasil",
    clipsUnit: "klip",
    presetHeading: "Kualitas",
    presets: {
      hd: {
        label: "HD",
        description:
          "720p halus sesuai frame rate asli tanpa filter warna atau ketajaman. Encoding tercepat.",
      },
      fhd: {
        label: "FHD",
        description:
          "1080p halus dengan ketajaman adaptif, stabilisasi noise, dan kejernihan warna natural.",
      },
      "fhd-plus": {
        label: "FHD+",
        description:
          "1080p 2 pass dengan detail maksimal dan alokasi bitrate tinggi untuk adegan gerak cepat.",
      },
    },
    splitHeading: "Durasi klip",
    split30: "30 detik",
    split60: "60 detik",
    orientationHeading: "Orientasi",
    orientations: {
      auto: "Asli",
      portrait: "Potret 9:16",
      landscape: "Lanskap 16:9",
    },
    advancedHeading: "Pengaturan lanjutan",
    advancedCustomBadge: "Kustom",
    advancedReset: "Reset ke preset",
    advancedGroupImage: "Gambar",
    advancedGroupEncoder: "Encoder",
    advancedSharpness: "Ketajaman",
    advancedSaturation: "Saturasi",
    advancedContrast: "Kontras",
    advancedBrightness: "Kecerahan",
    advancedFrameRate: "Frame rate",
    frameRateLabels: {
      "30": "30 fps",
      "50": "50 fps",
      original: "Asli",
    },
    advancedDenoise: "Redam noise",
    denoiseLabels: {
      off: "Mati",
      light: "Ringan",
      medium: "Sedang",
    },
    advancedPasses: "Mode encoding",
    pass1Label: "1 Pass",
    pass2Label: "2 Pass",
    advancedEncoderSpeed: "Kecepatan encoder",
    encoderSpeedLabels: {
      fast: "Cepat",
      balanced: "Seimbang",
      best: "Terbaik",
    },
    advancedTargetSize: "Batas ukuran",
    advancedAudioBitrate: "Bitrate audio",
    advancedMaxRes: "Resolusi maks",
    warning60sBitrate:
      "Klip 60 detik berbagi batas 16 MB (~1,9 Mbps). Untuk video banyak gerakan, pilih klip 30 detik atau HD 720p agar lebih tajam.",
    warningLargeVideo:
      "Video berukuran besar atau panjang membutuhkan waktu encoding lebih lama di browser.",
    processButton: "Optimasi video",
    cancelButton: "Batal",
    loadingEngine: (percent) =>
      percent > 0 && percent < 100
        ? `Memuat encoder — ${percent}%`
        : "Menyiapkan encoder...",
    analyzingProgress: (current, total, percent) =>
      total > 1
        ? `Pass 1/2 · Menganalisis klip ${current}/${total} — ${percent}%`
        : `Pass 1/2 · Menganalisis video — ${percent}%`,
    encodingProgress: (current, total, percent, passNumber, totalPasses) => {
      const target = total > 1 ? `klip ${current}/${total}` : "video";
      return totalPasses === 2
        ? `Pass ${passNumber}/2 · Mengencode ${target} — ${percent}%`
        : `Memproses ${target} — ${percent}%`;
    },
    engineMultiThread: "Multi-thread",
    engineSingleThread: "Single-thread",
    outputHeading: "Hasil",
    outputEmptyTitle: "Belum ada hasil",
    outputEmptySubtitle:
      "Pilih video lalu tekan Optimasi video. Klip di bawah 16 MB akan tampil di sini.",
    partLabel: (index, total) =>
      total > 1 ? `Klip ${index} dari ${total}` : "Klip 1",
    downloadButton: "Download MP4",
    shareButton: "Bagikan",
    whatsappHeading: "Kirim ke WhatsApp",
    whatsappDescription:
      "Terima klip di chat WhatsApp, lalu teruskan ke Status Saya agar tidak dikompres ulang oleh aplikasi HP.",
    sendToWhatsappButton: "Kirim ke WhatsApp",
    uploadingClips: (current, total) =>
      `Mengunggah klip ${current} dari ${total}...`,
    whatsappReadyTitle: "Kode pengiriman siap",
    whatsappReadySteps: [
      "Buka WhatsApp di bawah lalu kirim kode yang sudah terisi.",
      "Tunggu beberapa detik hingga bot mengirim klip kamu.",
      "Teruskan video ke Status Saya tanpa memotong atau mengedit ulang.",
    ],
    openWhatsappButton: "Buka WhatsApp",
    copyCodeButton: "Salin kode",
    copiedLabel: "Tersalin",
    expiresNote: "File sementara dihapus otomatis maksimal dalam 1 jam.",
    whatsappUnavailableNote:
      "Agar tidak dikompres ulang saat upload manual: kirim MP4 hasil download dengan tombol HD ke chat diri sendiri (Message Yourself), lalu tekan Teruskan -> Status Saya.",
    errorInvalidVideo:
      "File video tidak dapat dibaca. Gunakan file MP4, MOV, atau WebM standar.",
    errorFileTooLarge:
      "Ukuran file terlalu besar untuk browser. Batas maksimum adalah 500 MB.",
    errorUnsupportedCodec:
      "Codec video ini belum didukung oleh encoder browser (misalnya AV1). Konversi dulu ke MP4 H.264 atau HEVC standar.",
    errorEncodeFailed:
      "Encoding gagal. Coba klip lebih pendek atau pilih preset lain.",
    errorCancelled: "Encoding dibatalkan.",
    errorUploadFailed:
      "Gagal mengunggah untuk pengiriman WhatsApp. Kamu tetap bisa download klip langsung.",
    footerPrivacy: "Encoding di browser",
    footerSummary: "Pengoptimal video open-source untuk WhatsApp Status.",
    footerColProject: "Proyek",
    footerColConnect: "Sosial",
    footerRepo: "Repositori",
    footerSecurityLink: "Keamanan",
    footerIssues: "Laporkan masalah",
    footerLicense: "Lisensi MIT",
  },
};
