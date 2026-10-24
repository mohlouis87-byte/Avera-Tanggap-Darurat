import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Cek Data" };

export default function Halaman() {
  return (
    <HalamanMenu id="cek">
      {(sesi) => (
        <>
          <JudulHalaman id="cek" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={9}
            isi={[
              "Baris inventaris bertanda (flags) dari impor PDF",
              "Posko dengan koordinat meragukan, koordinat perkiraan, draf peminjaman belum dilengkapi",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
