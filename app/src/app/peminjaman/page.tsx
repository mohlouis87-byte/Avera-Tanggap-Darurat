import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Peminjaman" };

export default function Halaman() {
  return (
    <HalamanMenu id="peminjaman">
      {(sesi) => (
        <>
          <JudulHalaman id="peminjaman" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={5}
            isi={[
              "Catat pinjam-pakai: unit dari depo, personil, dokumen BAST",
              "Rinci draf dari PDF, tandai sudah kembali",
              "Rekap dan filter status, unit kerja, kegiatan",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
