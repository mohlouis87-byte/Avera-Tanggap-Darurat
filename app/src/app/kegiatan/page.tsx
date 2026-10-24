import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Mudik & Nataru" };

export default function Halaman() {
  return (
    <HalamanMenu id="kegiatan">
      {(sesi) => (
        <>
          <JudulHalaman id="kegiatan" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={7}
            isi={[
              "Buat kegiatan, rencana per balai",
              "Daftarkan posko, log pemanfaat harian, dokumentasi foto",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
