# Status HD

[English](README.md) | Bahasa Indonesia · [Aplikasi Live](https://wa-status-hd.vercel.app)

---

**Status HD** (`wa-status-hd`) adalah pengoptimal video berbasis browser yang dirancang khusus untuk WhatsApp Status. Video di-encode dan dipotong otomatis secara lokal menggunakan WebAssembly (`ffmpeg.wasm`) dengan profil H.264 terkalibrasi WhatsApp agar hasil tetap tajam, halus, dan natural tanpa terkena kompresi agresif aplikasi WhatsApp HP.

## Ringkasan Sistem

- **Browser Video Engine:** Berjalan lokal di perangkat pengguna melalui `@ffmpeg/ffmpeg` (mendeteksi WASM multi-thread secara otomatis saat `crossOriginIsolated` aktif dan melakukan fallback mulus ke mode single-thread jika tidak didukung, misalnya pada Safari/iOS).
- **Backend Pengiriman WhatsApp (Opsional):** Serverless Next.js API routes di Vercel menggunakan direct client upload ke Vercel Blob serta webhook resmi Meta WhatsApp Cloud API agar klip hasil dapat dikirim ke chat lalu diteruskan ke **Status Saya** tanpa re-encode ulang di HP.
- **Privasi & Pembersihan Otomatis:** Mode Download dan Bagikan langsung tidak pernah mengunggah file ke server. Manifest kode pengiriman sekali pakai langsung dihapus begitu diklaim, dan klip sementara yang diunggah untuk pengiriman chat WA dibersihkan setiap jam melalui private Vercel Schedule (retensi maksimum: 1 jam).

## Preset Kualitas

Seluruh preset mendukung orientasi **Asli**, **Potret 9:16**, dan **Lanskap 16:9**, memakai pipeline murni YUV H.264 High (`L4.2`, B-frames, `aq-mode=2`, `yuv420p`, BT.709, AAC stereo `48 kHz`, `+faststart`), mempertahankan kehalusan frame rate asli secara default (dengan opsi **50 fps** dan **30 fps** di **Pengaturan lanjutan**), serta memaksimalkan bitrate dengan aman di bawah batas 16 MB WhatsApp. Setiap preset otomatis menyinkronkan panel **Pengaturan lanjutan** (ketajaman, saturasi, kontras, kecerahan, redam noise, frame rate, kecepatan encoder, 1 Pass / 2 Pass, batas ukuran, bitrate audio, dan resolusi maks).

| Preset | Profil Pemrosesan | Rekomendasi Penggunaan |
| :--- | :--- | :--- |
| **HD** | Encoding cepat 720p sesuai frame rate asli tanpa filter warna maupun ketajaman. | Encoding tercepat, klip 60 detik, atau perangkat spesifikasi rendah; menjaga warna dan tekstur asli tetap murni. |
| **FHD** *(Default)* | Encoding 1080p seimbang dengan Contrast Adaptive Sharpening (`CAS`) serta penyesuaian kontras dan saturasi natural. | Video status harian, downscale 4K→1080p, dan video 60 fps yang mulus tanpa pecah. |
| **FHD+** | Encoding 1080p **2 Pass** (dengan fallback otomatis ke 1 Pass), ketajaman adaptif lebih tegas, dan alokasi bitrate dinamis (burst hingga 15,5 Mbps). | Panning kamera cepat, tekstur padat, klip game, atau video yang butuh detail maksimal di bawah 16 MB. |

## Cara Menggunakan

1. **Pilih Video:** Buka aplikasi web dari HP atau desktop, lalu pilih file MP4, MOV, atau WebM (maksimal 500 MB).
2. **Atur Preset, Durasi & Orientasi:** Pilih **HD**, **FHD**, atau **FHD+**, atur panjang klip otomatis **30 detik** atau **60 detik**, pilih **Asli**, **Potret 9:16**, atau **Lanskap 16:9**, dan sesuaikan **Pengaturan lanjutan** bila perlu.
3. **Proses Secara Lokal:** Tekan **Optimasi video** dan tunggu proses encoding selesai di browser perangkat kamu.
4. **Unggah ke Status:**
   - **Kirim ke Chat WhatsApp (Disarankan jika aktif):** Tekan **Kirim ke WhatsApp** untuk mengirim kode sekali pakai ke bot, terima klip HD di chat, lalu pilih **Teruskan (Forward) → Status Saya**.
   - **Download / Bagikan Langsung:** Simpan klip MP4 langsung ke perangkat kamu (100% lokal dan gratis).

<details>
<summary>Self-Hosting & Pengembangan Lokal (Opsional)</summary>

**Prasyarat:** Node.js 22+ dan npm. Encoding lokal di browser serta download langsung dapat berjalan tanpa konfigurasi environment variables apa pun.

```bash
git clone https://github.com/fiadpratama/wa-status-hd.git
cd wa-status-hd
npm install
cp .env.example .env.local
npm run dev
```

Untuk mengaktifkan mode **Kirim ke Chat WhatsApp** di Vercel:

1. Hubungkan **Vercel Blob** store ke proyek kamu (`BLOB_READ_WRITE_TOKEN`).
2. Daftarkan nomor khusus di **Meta Developer Dashboard → WhatsApp → API Setup**, lalu isi variabel berikut:

| Variabel | Deskripsi |
| :--- | :--- |
| `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | Nomor bot dalam format internasional tanpa `+` (contoh: `6281234567890`). |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID dari Meta WhatsApp API Setup. |
| `WHATSAPP_ACCESS_TOKEN` | Token permanen System User dengan izin `whatsapp_business_messaging`. |
| `WHATSAPP_VERIFY_TOKEN` | String acak untuk verifikasi awal webhook Meta. |
| `WHATSAPP_APP_SECRET` | App Secret Meta untuk memverifikasi `X-Hub-Signature-256` di setiap event webhook. |
| `BLOB_READ_WRITE_TOKEN` | Token Vercel Blob untuk penyimpanan video sementara (terpasang otomatis di Vercel). |

3. Deploy ke Vercel (`vercel deploy --prod`) dan arahkan Callback URL webhook Meta ke `https://<domain-kamu>/api/whatsapp/webhook` dengan langganan field `messages`. Pembersihan otomatis tiap jam (`/api/cleanup`) sudah dikonfigurasi di `vercel.json` melalui Vercel Schedules.

</details>

## Privasi & Keamanan

- **Pemrosesan Lokal sebagai Default:** Memilih **Download** atau **Bagikan** menjaga video sepenuhnya di memori browser perangkat kamu tanpa mengunggah apa pun ke server.
- **Retensi Media Sangat Singkat:** Manifest kode pengiriman langsung dihapus saat diklaim untuk mencegah pemakaian ulang, dan file MP4 sementara dibersihkan setiap jam oleh private Vercel Schedule (retensi maksimum: 1 jam).
- **Webhook Terverifikasi & Header Ketat:** Setiap permintaan webhook diverifikasi memakai HMAC-SHA256 (`X-Hub-Signature-256`) dengan perbandingan *constant-time*, endpoint upload dan job menerapkan validasi *same-origin* serta *rate limiting*, disertai header CSP, COOP/COEP, HSTS, Referrer-Policy, dan Permissions-Policy yang ketat.
- **Data Minimal & Tanpa Akun:** Tidak perlu login, tidak memakai cookie pelacakan (hanya cookie fungsional `statushd_lang` untuk menyimpan pilihan bahasa), tidak menyimpan riwayat pesan, dan nomor pengirim selalu di-mask pada log server.

## Lisensi

Dirilis di bawah [Lisensi MIT](LICENSE). Untuk jaminan privasi, batasan keamanan, dan pelaporan kerentanan, lihat [SECURITY.md](SECURITY.md).
