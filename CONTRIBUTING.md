# Panduan Kontribusi CekLahan

Terima kasih telah membantu melengkapi peta informasi lahan dan pajak daerah untuk seluruh Indonesia. Karena CekLahan memisahkan kode aplikasi dari data spasial dan pajak di folder `/registry`, Anda dapat berkontribusi data daerah atau catatan warga tanpa mengubah kode inti.

## Aturan Privasi & Keamanan Data

Sebelum membuka Issue atau Pull Request, pastikan kontribusi Anda mematuhi tiga aturan berikut:

1. Jangan sertakan data pribadi (PII) seperti NIK, nama pemilik sertifikat, nomor telepon pribadi, nomor sertifikat, atau NOP PBB milik individu.
2. Gunakan hanya URL publik resmi dari server pemerintah atau data terbuka yang dapat diakses tanpa bypass autentikasi atau CAPTCHA.
3. Sertakan rujukan Peraturan Daerah (Perda) atau portal resmi untuk setiap penambahan atau perubahan nilai NPOPTKP dan tarif BPHTB.

---

## 1. Menambahkan atau Memperbarui Data Daerah (`/registry/regions/`)

Setiap kabupaten/kota atau provinsi memiliki file JSON dengan pola nama:

```text
registry/regions/id-<kode-kemendagri>-<nama-slug>.json
```

Contoh:
- Provinsi DKI Jakarta: `registry/regions/id-31-jakarta.json`
- Kota Bandung: `registry/regions/id-3273-bandung.json`
- Kota Surabaya: `registry/regions/id-3578-surabaya.json`

### Langkah-langkah

1. Salin salah satu file contoh, misalnya `registry/regions/id-3273-bandung.json`.
2. Isi field wajib sesuai skema `registry/schemas/region.schema.json`:
   - `code`: kode Kemendagri (misalnya `"32.73"` atau `"31"`).
   - `name`: nama resmi wilayah (misalnya `"Kota Semarang"`).
   - `province`: nama provinsi.
   - `aliases`: variasi nama yang mungkin dikembalikan oleh Nominatim OSM (misalnya `["Kota Semarang", "Semarang"]`).
   - `bbox`: `[minLng, minLat, maxLng, maxLat]` untuk pencocokan hybrid saat reverse geocoding sibuk.
   - `bphtb_npoptkp`: nilai NPOPTKP jual beli dalam Rupiah (angka bulat, minimal Rp80.000.000 sesuai UU HKPD).
   - `bphtb_rate`: tarif BPHTB desimal (umumnya `0.05` untuk 5%).
   - `bapenda_pbb_url`: URL resmi cek PBB / e-SPPT daerah (atau `null` jika belum tersedia).
   - `layers`: daftar layer WMS/ArcGIS lokal yang tersedia publik (kosongkan `[]` jika belum ada).
   - `apbd_summary`: ringkasan APBD/PAD/Pajak Daerah dari SIKD DJPK Kemenkeu (atau `null` jika belum terverifikasi).
3. Jalankan validasi sebelum commit:

```bash
npm run registry:validate
```

4. Kirim Pull Request dengan mencantumkan referensi Perda atau portal Bapenda pada deskripsi PR.

---

## 2. Menambahkan Catatan Warga (`/registry/community-notes/`)

Catatan warga membantu calon pembeli memahami kondisi mikro yang tidak tampak di peta instansi (genangan hujan lokal, kualitas air sumur/PDAM, jangkauan ISP fiber, atau kebisingan sekitar).

### Cara Termudah (Tanpa Menulis Kode)

Buka tab **Catatan Warga** di aplikasi CekLahan setelah mengklik titik lokasi, lalu klik tombol **Tambah Catatan via GitHub**. Koordinat lokasi akan terisi otomatis ke formulir GitHub Issue untuk dimoderasi oleh maintainer.

### Cara Langsung via Pull Request

1. Tambahkan fitur `Point` baru ke file GeoJSON wilayah yang sesuai di `registry/community-notes/` (atau buat file `<nama-daerah>.geojson` baru mengikuti `registry/schemas/community-notes.schema.json`).
2. Perhatikan urutan koordinat standar GeoJSON adalah `[longitude, latitude]`, misalnya `[106.8272, -6.1754]`.
3. Pilih kategori yang valid:
   - `Banjir Lokal`
   - `Air Tanah`
   - `ISP Fiber`
   - `Keamanan/Kebisingan`
   - `Akses Jalan`
4. Setel `record_status` ke `"terverifikasi-komunitas"` setelah verifikasi lokasi dan isi ringkasan yang objektif, faktual, dan tanpa mencantumkan nama pribadi atau tudingan tidak berdasar.
5. Validasi dengan:

```bash
npm run registry:validate
```

---

## 3. Memperbarui Endpoint Nasional (`/registry/national/`)

Jika ada endpoint BNPB, ESDM, BHUMI, atau GISTARU yang pindah URL:

1. Perbarui file terkait di `registry/national/`.
2. Pastikan setiap layer tetap memiliki field `id`, `name`, `category`, `type`, `url`, `layer_name`, `attribution`, dan `default_opacity`.
3. Jalankan pemeriksaan skema dan koneksi:

```bash
npm run registry:validate
npm run registry:health
```

## 4. Alur Pengembangan Kode

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

Gunakan format pesan commit konvensional (`feat:`, `fix:`, `docs:`, `data:`, `refactor:`, `test:`).
