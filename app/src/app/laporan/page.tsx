import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Laporan" };

export default function Halaman() {
  return (
    <HalamanMenu id="laporan">
      {(sesi) => (
        <>
          <JudulHalaman id="laporan" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={8}
            isi={[
              "Laporan inventaris dan laporan akhir kegiatan (nasional / per balai)",
              "Unduh Excel dan halaman cetak 16:9 ke PDF",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
