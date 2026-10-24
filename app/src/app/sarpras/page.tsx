import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Sarpras" };

export default function Halaman() {
  return (
    <HalamanMenu id="sarpras">
      {(sesi) => (
        <>
          <JudulHalaman id="sarpras" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={4}
            isi={[
              "Pemilih jenis per kategori, tambah jenis baru (admin)",
              "Ringkasan nasional per jenis dan peta sebaran",
              "Peringkat unit kerja",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
