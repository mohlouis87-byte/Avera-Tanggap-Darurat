import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Depo" };

export default function Halaman() {
  return (
    <HalamanMenu id="depo">
      {(sesi) => (
        <>
          <JudulHalaman id="depo" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={3}
            isi={[
              "Daftar unit kerja (Depo Pusat + 34 BPBPK) dengan pencarian",
              "Hero: unit, baik, rusak, dipinjam, perlu cek, tim TD (bisa diklik, tampilan Kartu | Tabel)",
              "Isi Depo, Kelola Depo, Riwayat, mutasi antar depo, edit inventaris",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
