// Label antarmuka yang masih bisa berubah (lihat CLAUDE.md "Penamaan").
// Istilah "sarpras" vs "peralatan & kendaraan" belum final: ganti di sini saja.
export const LABEL = {
  // Nama tampil (keputusan 25 Okt 2026); "AVERA" tetap nama kode proyek.
  produk: "Tanggap Darurat DJCK",
  produkResmi: "Modul Data Inventaris Peralatan dan Kendaraan Tanggap Darurat",
  instansi: "Direktorat Jenderal Cipta Karya",
  sarpras: "Peralatan & Kendaraan",
  sarprasPendek: "sarpras",
  menuSarpras: "Sarpras",
  kegiatan: "Mudik & Nataru",
} as const;

export const PERAN_LABEL = {
  publik: "Publik",
  operator: "Operator BPBPK",
  admin: "Admin Pusat",
  pimpinan: "Pimpinan",
} as const;
