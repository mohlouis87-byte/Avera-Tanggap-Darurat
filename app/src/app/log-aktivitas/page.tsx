import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman, Menyusul } from "@/components/halaman";

export const metadata: Metadata = { title: "Log Aktivitas" };

export default function Halaman() {
  return (
    <HalamanMenu id="log">
      {(sesi) => (
        <>
          <JudulHalaman id="log" sub={sesi.peran === "operator" ? sesi.unit?.nama : "Nasional"} />
          <Menyusul
            tahap={3}
            isi={[
              "Jejak perubahan: waktu, aktor, aksi, objek, detail, unit kerja (sudah dicatat otomatis oleh database)",
              "Filter per unit kerja, aksi, dan tanggal",
            ]}
          />
        </>
      )}
    </HalamanMenu>
  );
}
