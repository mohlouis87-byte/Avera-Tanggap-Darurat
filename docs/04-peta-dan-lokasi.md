# 04 — Peta & lokasi

## Keputusan tahap awal

- **Leaflet + tile OpenStreetMap** (sama seperti dashboard SITABA/SIGI PU). Cukup untuk menampilkan titik depo & posko, zoom sampai level jalan, popup info, dan klaster titik.
- Alamat server tile **wajib berupa pengaturan**, bukan ditulis mati: `NEXT_PUBLIC_MAP_TILE_URL` dan `NEXT_PUBLIC_MAP_ATTRIBUTION`. Default:
  `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, atribusi `© OpenStreetMap contributors`.
- Patuhi kebijakan server tile OSM: atribusi selalu tampil, **tidak ada** fitur unduh/pra-muat peta massal (offline). Server OSM tidak untuk trafik tinggi; bila trafik naik, ganti URL ke alternatif di bawah.

## Alternatif (cukup ganti pengaturan)

| Pilihan | Biaya | Catatan |
|---|---|---|
| OpenFreeMap (vektor, gaya Positron) | gratis, tanpa daftar | lapisan bisa diatur (matikan jalur kapal, bandara, ikon transportasi); perlu MapLibre/plugin |
| PMTiles disimpan sendiri (Protomaps) | biaya storage saja | paling mandiri |
| Ina-Geoportal (BIG) | gratis | resmi, tetapi tampilan peta dasar ramai; lebih cocok sebagai sumber data batas wilayah |
| MapTiler / Stadia / Carto / Mapbox / Google | berbayar untuk pemakaian resmi | paket gratis umumnya non-komersial atau kuota kecil |

## Batas wilayah (tahap berikutnya)

- Tersedia SVG batas wilayah dari kolega (folder `Peta/SVG.rar`): kab/kota per provinsi (34), kecamatan per kab/kota (514), desa per kab/kota (514), kecamatan nasional, `desa.json`. Nama file memakai kode wilayah (mis. `15_jambi.svg`, `1505_muaro_jambi.svg`).
- Data ini **versi 34 provinsi** (sebelum pemekaran Papua 2022): susun ulang Papua menjadi 6 provinsi dari kabupaten penyusunnya; cocokkan kode dengan daftar Kemendagri terbaru.
- Georeferensi SVG **belum dicek** (perlu diekstrak dulu). Alternatif resmi: unduh "Data Batas Wilayah" dari portal tanahair.indonesia.go.id (BIG), format Shapefile/GDB, lalu konversi ke GeoJSON/TopoJSON per tingkat (mapshaper/QGIS/ogr2ogr).
- Pemakaian: pewarnaan provinsi menurut data (halaman Sarpras), zoom bertingkat provinsi → desa, peta di PDF, dan **otomatis menentukan desa/kecamatan dari koordinat** (PostGIS).

## Mendapatkan koordinat (gratis)

Simpan setiap koordinat bersama `sumber_koordinat`:
1. **GPS HP** (`gps_hp`): tombol "Ambil lokasi saya" — tampilkan hanya di perangkat bergerak; di laptop lokasi tidak akurat.
2. **EXIF foto** (`exif_foto`): baca lokasi & waktu dari foto yang diunggah (foto dari WhatsApp biasanya kehilangan EXIF; kirim sebagai dokumen).
3. **Tempel link Google Maps** (`link_maps`): ambil lintang-bujur dari URL tanpa API berbayar.
4. **Manual / klik peta** (`manual`): salin dari Google Maps (klik kanan → koordinat) atau klik di peta Leaflet.
5. **Perkiraan desa** (`perkiraan_desa`): titik tengah desa, setelah batas wilayah tersedia; otomatis masuk Cek Data.
6. Data PDF (`import_pdf`): 35 depo dan 45 posko Mudik 2026 sudah berkoordinat.

Opsional: pencarian nama tempat via Nominatim/Photon (gratis, terbatas 1 permintaan/detik) hanya sebagai bantuan saat mengisi form.
