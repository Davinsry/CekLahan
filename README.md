# CekLahan

WebGIS open-source tanpa login (100% stateless) untuk mengecek profil kondisi lahan, risiko bencana, geologi, lingkungan sekitar, riwayat citra satelit, dan estimasi pajak properti di seluruh Indonesia.

- Repositori: https://github.com/Davinsry/CekLahan
- Target domain publik (Vercel): https://ceklahan.web.id

## Visi Proyek

Calon pembeli tanah atau rumah di Indonesia biasanya perlu membuka beberapa portal terpisah: InaRISK BNPB, Geoportal ESDM, BHUMI dan GISTARU ATR/BPN, portal Bapenda daerah, hingga SIKD Kemenkeu. CekLahan menghimpun referensi terbuka tersebut ke dalam satu peta interaktif berbasis `/registry` deklaratif (dan opsional Supabase PostgreSQL). Dengan pemisahan ini, kontributor komunitas dapat menambah atau memperbarui data 38 provinsi dan 514 kabupaten/kota tanpa menyentuh kode aplikasi inti.

## Fitur Utama

### Peta, Basemap, Ikon POI, dan Layer Spasial
- Peta interaktif penuh dengan pencarian alamat OpenStreetMap Nominatim dan sinkronisasi URL query (`?lat=...&lng=...`) agar titik lokasi serta bobot skor bisa langsung dibagikan tanpa akun.
- Tiga pilihan peta dasar dari switcher kapsul di pojok kanan atas: Terang (vektor OpenFreeMap Liberty via `/api/style/light`), Satelit (Esri World Imagery + Clarity + slider riwayat tahun Esri Wayback + overlay label jalan dan POI via `/api/style/satellite`), dan Gelap (vektor OpenFreeMap Dark OSM via `/api/style/dark` dengan aliran sungai biru).
- Ikon tempat dan fasilitas publik (masjid, tempat ibadah lain, sekolah, rumah sakit, pasar/toko, halte/stasiun, taman, sungai) tampil di ketiga mode peta dan dapat dinyalakan atau dimatikan lewat panel **Setelan** beserta legenda ikonnya.
- Overlay spasial dari `/registry` mencakup InaRISK BNPB (banjir, gempa bumi, tanah longsor, tsunami) dan Badan Geologi ESDM / InaRISK (gerakan tanah, likuefaksi, patahan aktif) dengan toggle switch, slider opasitas 0% hingga 100%, serta legenda warna.

### Inspeksi Lahan, Lingkungan, dan Tata Ruang
- Ringkasan risiko bencana, geologi, serta status pertanahan dan tata ruang dalam satu klik, lengkap dengan tautan langsung ke koordinat titik di portal resmi (ArcGIS Map Viewer untuk layer InaRISK/ESDM/Geoportal DIY/Jakarta Satu, dan `?lat=&lon=&zoom=17&recenter=1` untuk BHUMI ATR/BPN).
- Untuk DKI Jakarta, inspeksi mengambil RDTR 2022 DCKTRP dan status bidang BPN dari Jakarta Satu; untuk D.I. Yogyakarta, mengambil Pola Ruang RTRW, Lahan Sawah Dilindungi (LSD), dan Tanah Kas Desa dari DISPERTARU DIY. Di wilayah lain yang portal pusat BHUMI/GISTARU-nya membatasi akses API publik langsung, CekLahan menampilkan indikasi tapak bangunan dan penggunaan lahan dari OpenStreetMap.
- Profil fisik dan iklim mikro dari Open-Meteo: elevasi (mdpl), estimasi kemiringan lereng DEM 5-titik, kualitas udara terkini (US AQI, PM2.5, PM10), serta rata-rata suhu dan curah hujan 30 hari.
- Deteksi red flags lingkungan radius 1 km dari OpenStreetMap (SUTET, TPA/TPS, rel kereta api, jalan tol, kawasan industri, pemakaman, sungai) dengan sorotan pin pada peta.
- Daftar fasilitas publik terdekat, kelas jalan terdekat radius 180 m, dan poligon waktu tempuh 5, 10, serta 15 menit (berkendara atau berjalan kaki) via Valhalla/OpenRouteService.
- Skor kecocokan 0 sampai 100 dengan bobot prioritas 1 sampai 5 yang diperbarui real-time; variabel yang sedang tidak tersedia otomatis dikecualikan dari pembagi bobot.

### Pajak Daerah, Catatan Warga, Supabase, dan Arsitektur Proxy
- Kalkulator estimasi BPHTB yang membaca NPOPTKP dan tarif daerah dari `/registry/regions/` (fallback nasional Rp80.000.000 dan tarif 5% jika daerah belum terdaftar), tautan resmi e-SPPT PBB Bapenda, dan ringkasan APBD/PAD.
- Catatan warga bersifat read-only dari `/registry/community-notes/*.geojson` (dan dapat diperkaya dari tabel `community_notes` Supabase bila dikonfigurasi) dalam radius 2 km, dengan penambahan dan moderasi melalui GitHub Issue atau Pull Request.
- Backend proxy dan agregator Next.js Route Handlers dengan allowlist domain dinamis dari `/registry` untuk mencegah SSRF, retry otomatis saat gangguan sementara, dan cache spasial pembulatan 4 desimal (~11 m) menggunakan urutan prioritas: in-memory, Supabase `spatial_cache`, lalu Redis (24 jam saat sumber inti lengkap, 60 detik saat ada gangguan sementara).

## Disclaimer Legal

Data di CekLahan dihimpun dari layanan geospasial publik, OpenStreetMap, dan catatan komunitas sebagai referensi awal saja, bukan dasar hukum transaksi jual beli properti. CekLahan tidak meminta, memproses, atau menyimpan data pribadi (PII) seperti NIK, NOP, nomor sertifikat, atau nama pemilik. Verifikasi legalitas sertifikat dan pajak resmi tetap dilakukan melalui Kementerian ATR/BPN, PPAT/Notaris, dan Bapenda Pemerintah Daerah setempat.

## Cara Menjalankan

### 1. Menjalankan secara Lokal (Pengembangan)

Prasyarat: Node.js 20+ (disarankan Node.js 22/24).

```bash
npm install
cp .env.example .env.local
# Tanpa env Supabase/Redis, aplikasi otomatis memakai in-memory cache dan /registry lokal.
npm run dev
```

Buka `http://localhost:3000` di browser.

### 2. Menghubungkan Supabase (Opsional, Disarankan untuk Deploy Vercel)

1. Buat proyek baru di [Supabase](https://supabase.com/) lalu jalankan file SQL [supabase/migrations/0001_initial_schema.sql](./supabase/migrations/0001_initial_schema.sql) di SQL Editor Supabase.
2. Isi variabel lingkungan berikut di `.env.local` (lokal) atau Environment Variables Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (khusus server untuk menulis `spatial_cache`, jangan pernah di-prefix `NEXT_PUBLIC_`)
3. Tabel yang dibuat:
   - `spatial_cache`: cache JSONB respons inspeksi, cuaca, isochrone, dan style peta (RLS aktif, hanya diakses service role server).
   - `regional_configs`: tarif NPOPTKP, link Bapenda, dan layer daerah (read-only publik).
   - `community_notes`: catatan lapangan terverifikasi tanpa PII (read-only publik hanya untuk `record_status = 'terverifikasi-komunitas'`).

### 3. Menjalankan dengan Docker Compose (Self-Hosting)

```bash
cp .env.example .env
docker compose up --build -d
```

Aplikasi berjalan di `http://localhost:3000` dengan cache Redis (`redis:7-alpine`) dan tetap mendukung Supabase jika variabel lingkungannya diisi.

### Perintah Verifikasi & Pengembangan

```bash
npm run registry:validate   # Validasi seluruh JSON/GeoJSON di /registry terhadap JSON Schema
npm run registry:health     # Uji ketersediaan endpoint GIS publik di /registry/national
npm run typecheck           # Pemeriksaan tipe TypeScript ketat
npm run lint                # Linting ESLint Next.js
npm test                    # Unit test, builder style peta, fallback Supabase, dan keamanan proxy (Vitest)
npm run build               # Build produksi Next.js
```

## Struktur Direktori

```text
registry/
  schemas/           # JSON Schema validasi untuk national, regions, dan community-notes
  national/          # Konfigurasi endpoint nasional (InaRISK, ESDM, BHUMI, GISTARU)
  regions/           # Konfigurasi pajak, link Bapenda, dan layer publik per daerah (+ _default.json)
  community-notes/   # Catatan warga dalam format GeoJSON (read-only)
scripts/             # Script validasi skema dan health check endpoint
supabase/
  migrations/        # Skema PostgreSQL & kebijakan RLS Supabase
src/
  app/api/           # Route Handlers: inspect, proxy/wms, geocode, isochrone, wayback, style/{light,dark,satellite}, registry, health
  components/        # Antarmuka peta MapLibre, rail navigasi kiri, kartu mengambang, pengaturan legenda POI, dan switcher basemap
  lib/               # Mesin skor, kalkulator BPHTB, cache berlapis, klien Supabase, builder style peta, deep-link portal, upstream clients
tests/               # Suite pengujian Vitest
```

## Berkontribusi

Kontribusi data NPOPTKP daerah, tautan resmi e-SPPT Bapenda, layer geoportal Pemda, dan catatan warga diterima lewat Issue atau Pull Request di https://github.com/Davinsry/CekLahan. Baca langkah lengkapnya di [CONTRIBUTING.md](./CONTRIBUTING.md).

## Lisensi

Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
