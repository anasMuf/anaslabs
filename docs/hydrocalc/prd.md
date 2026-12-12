# HydroCalc

**Kalkulator & Simulasi 3D Pengisian Air**

## Product Overview

**HydroCalc** adalah aplikasi web responsif yang menghitung estimasi waktu pengisian berbagai jenis wadah air — gelas, ember, drum, bak mandi, hingga tandon — hingga penuh atau sampai level tertentu. Aplikasi menyatukan kalkulasi volume, kalibrasi debit nyata, visualisasi pengisian 3D interaktif, dan *countdown timer* dengan alarm pengingat dalam satu antarmuka. Ditujukan untuk penggunaan rumah tangga maupun industri kecil (mis. depot air) guna efisiensi penggunaan air, listrik pompa, dan waktu.

Seluruh kalkulasi, rendering 3D, audio, dan penyimpanan berjalan **100% di sisi klien (browser)** — tanpa API key, database, atau backend.

---

## Background: Problem & Solution

### **Background & Problem**

Memperkirakan waktu pengisian bak mandi atau tandon secara manual sering meleset karena:

- **Geometri wadah berbeda** — bak balok, tabung, dan wadah mengerucut punya rumus volume berbeda.
- **Sisa air awal tidak diperhitungkan** — wadah jarang benar-benar kosong.
- **Debit keran/pompa bervariasi** dan jarang diketahui pengguna.

Perkiraan yang salah berujung pada:

- Pemborosan air (air meluber).
- Lantai menjadi licin atau merusak area sekitar.
- Tagihan air dan listrik pompa membengkak.
- Ketidakpastian waktu; pengguna tidak tahu apakah sempat mengerjakan aktivitas lain selagi menunggu.

### **Solution**

HydroCalc menggabungkan parameter **Volume Wadah**, **Isi Awal (%)**, dan **Debit Air (Flow Rate)** untuk menghasilkan estimasi waktu presisi. Pengguna dapat menyesuaikan isi awal, mengalibrasi debit nyata dengan ember ukur + stopwatch, lalu memantau proses pengisian lewat **animasi 3D real-time** dan **countdown timer** yang memberi alarm saat wadah penuh.

---

## Features

### **Core Features (Must Have)**

- **Penampil Wadah 3D Interaktif (Three.js):** Lima model wadah prosedural multi-bagian yang merespons geometri dan level air.
  - **Gelas (`cup`):** Dinding kaca miring (frustum) transparan, bibir gelas, alas tebal, label kurva `HydroCalc`.
  - **Tandon (`tank`):** Silinder bersirip semi-transparan, tutup ulir, pipa outlet kuningan, indikator level samping, pipa inlet PVC internal.
  - **Bak Mandi (`bathtub`):** Balok dinding keramik dengan dinding depan kaca *cutaway*, saluran pembuangan, keran *chrome* + aerator dan dua tuas.
  - **Drum (`drum`):** Silinder bersirip dengan ring penguat atas-bawah, tutup *bung*, selang pengisian melengkung.
  - **Ember (`bucket`):** Ember kerucut melebar (*flared*) dengan ring bibir, gagang kawat logam lengkung, keran di sisi belakang.
- **Kontrol Kamera 360°:** Putar dengan *drag*, zoom dengan *scroll*, kembalikan posisi lewat tombol **Reset Sudut**.
- **Animasi Aliran & Riak Air:** Saat countdown berjalan, aliran air, tetesan jatuh, dan dua riak permukaan muncul tepat dari mulut keran/pipa inlet tiap wadah.
- **Kalkulator Volume berdasarkan Bentuk:** Input dimensi (Balok/Kubus, Tabung/Silinder, Kerucut Terpancung) dengan satuan `cm` maupun `m` dan konversi otomatis tanpa kehilangan presisi.
- **Pengaturan Isi Awal (%):** Slider, input angka, atau tombol cepat (`0%`, `25%`, `50%`, `75%`, `90%`) — tinggi air 3D, sisa liter, dan estimasi waktu diperbarui langsung.
- **Input & Kalibrasi Debit:** Input langsung dalam `L/menit`, `L/detik`, atau `m³/jam` dengan preset cepat, plus fitur **Kalibrasi Ember + Stopwatch** untuk mengukur debit nyata.
- **Estimasi Waktu Real-time:** Format `HH:MM:SS` plus perkiraan jam selesai sesuai waktu lokal perangkat.
- **Progress Visualization:** Bilah progres pengisian yang mengikuti sisa waktu secara visual.

### **Nice to Have (NTH)**

- **Smart Timer & Alarm:** Notifikasi suara sintetis (Web Audio API) saat wadah penuh, dapat dimatikan lewat tombol **Alarm On/Off**.
- **Preset Cepat:** 6 preset ukuran umum — gelas 480 ml, ember 20 L, drum 200 L, bak mandi 330 L, tandon 500 L, tandon 1000 L.
- **Preset Tersimpan:** Simpan, muat ulang, dan hapus wadah favorit via `localStorage`.
- **Mode Kecepatan Simulasi:** `1x Nyata` untuk pengisian akurat, atau `10x` / `60x` untuk pratinjau cepat wadah berkapasitas besar.
- **Fallback Aman:** Deteksi *Software WebGL* untuk menjaga performa dan pratinjau 2D bila WebGL tidak tersedia.

### **Plan to Have (PTH)**

- **Cost Estimator:** Estimasi biaya air per pengisian berdasarkan tarif PDAM setempat.
- **Multi-Device Sync:** Sinkronisasi preset wadah antar perangkat menggunakan akun.
- **IoT Integration:** Integrasi sensor aliran air (*flow sensor*) untuk monitoring dan pengisian otomatis.

---

## User Stories

| Role | User Story |
| --- | --- |
| **Ibu Rumah Tangga** | Sebagai pengguna, saya ingin tahu berapa lama bak mandi saya penuh, sehingga saya bisa memasak tanpa takut air meluber. |
| **Pemilik Depot Air** | Sebagai pemilik depot, saya ingin menghitung waktu pengisian galon/drum secara presisi agar antrean lebih teratur. |
| **Pengguna Rumah** | Sebagai pengguna, saya ingin menyimpan ukuran tandon rumah saya agar tidak perlu mengukur ulang setiap kali ingin mengisi. |
| **Pengguna Baru** | Sebagai pengguna yang tidak tahu debit air, saya ingin mengukur debit keran dengan ember dan stopwatch agar hasil estimasi akurat. |

---

## Reference & Logic

Seluruh dimensi dinormalisasi ke sentimeter ($\text{cm}$), lalu dikonversi ke liter ($1\ \text{L} = 1000\ \text{cm}^3$).

**Rumus Volume Wadah:**

| Bentuk Wadah | Rumus Volume ($\text{cm}^3$) |
| --- | --- |
| **Bak Mandi (Balok)** | $V = P \times L \times T$ |
| **Tandon & Drum (Silinder)** | $V = \pi \times r^2 \times t$ |
| **Gelas & Ember (Kerucut Terpancung)** | $V = \frac{\pi \cdot h}{3}\left(R_1^2 + R_1 R_2 + R_2^2\right)$ |

**Sisa Volume yang Harus Diisi:**

$$
V_{\text{sisa}} = V_{\text{total}} \times \left(1 - \frac{\text{Isi Awal (%)}}{100}\right)
$$

**Estimasi Waktu Pengisian (detik):**

$$
t_{\text{detik}} = \frac{V_{\text{sisa}}}{Q_{\text{L/menit}}} \times 60
$$

**Kalibrasi Debit dari Wadah Ukur:**

$$
Q_{\text{L/menit}} = \frac{V_{\text{ukur (L)}}}{t_{\text{ukur (detik)}}} \times 60
$$

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4
- **3D & Animasi:** Three.js (WebGL), Motion
- **UI & Ikon:** Lucide React
- **Audio:** Web Audio API (efek klik & chime sintetis, tanpa file audio eksternal)
- **Penyimpanan:** LocalStorage
- **Deployment:** Docker (multi-stage, `output: 'standalone'`), Google Cloud Build, Google Cloud Run

---

## Struktur Direktori

```
.
├── app/
│   ├── globals.css               # Tailwind CSS v4 & styling slider
│   ├── layout.tsx                # Root layout, Google Fonts & metadata SEO
│   └── page.tsx                  # Halaman utama (Server Component)
├── components/
│   ├── ContainerViewport3D.tsx   # Scene 3D Three.js, pencahayaan, model & animasi air
│   └── HydroCalcApp.tsx          # Kalkulator, kalibrasi, timer & preset tersimpan
├── lib/
│   ├── hydrocalc.ts              # Rumus volume, konversi debit, formatter & Web Audio SFX
│   └── utils.ts                  # Utilitas className
├── hooks/
│   └── use-mobile.ts             # Deteksi viewport mobile
├── Dockerfile                    # Multi-stage build Next.js standalone untuk Cloud Run
├── next.config.ts                # Konfigurasi Next.js (output: 'standalone')
└── package.json                  # Dependensi & skrip npm
```

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js 20+** (atau bun).

```bash
npm install     # pasang dependensi
npm run dev     # jalankan server pengembangan di http://localhost:3000
```

Perintah lain: `npm run lint`, `npm run build`, `npm run start`.

---

## Environment Variables

Aplikasi berjalan 100% di sisi klien — kalkulasi, rendering 3D, audio, dan penyimpanan lokal. **Tidak ada API key, database, maupun secret environment variable** yang wajib dikonfigurasi.

---

## Deployment

Proyek sudah dikonfigurasi dengan `output: 'standalone'` dan `Dockerfile` multi-stage berbasis `node:20-alpine` pada port `8080` (`HOSTNAME="0.0.0.0"`).

**Opsi 1 — CLI `gcloud`:**

```bash
gcloud run deploy hydrocalc \
  --source . \
  --project <GCP_PROJECT_ID> \
  --region asia-southeast2 \
  --allow-unauthenticated
```

**Opsi 2 — Continuous Deployment (Cloud Build):** Hubungkan repo GitHub ke Cloud Run/Cloud Build Trigger, pilih build via `Dockerfile`, dan setiap push ke branch utama akan otomatis membangun image dan men-deploy revisi terbaru.
