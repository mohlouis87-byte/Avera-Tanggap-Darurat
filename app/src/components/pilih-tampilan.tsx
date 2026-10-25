"use client";

import { useOptimistic, useTransition } from "react";
import { simpanTampilan } from "@/app/actions/tampilan";

export type Tampilan = "kartu" | "tabel";

// Pilihan Kartu | Tabel yang diingat (cookie), dibaca server agar tampilan langsung benar saat dimuat.
export function PilihTampilan({ nama, nilai }: { nama: string; nilai: Tampilan }) {
  const [, mulai] = useTransition();
  const [tampil, setTampil] = useOptimistic(nilai);

  function pilih(v: Tampilan) {
    mulai(async () => {
      setTampil(v);
      await simpanTampilan(nama, v);
    });
  }

  return (
    <div className="seg" role="group" aria-label="Bentuk tampilan">
      {(["kartu", "tabel"] as const).map((v) => (
        <button key={v} type="button" className={tampil === v ? "on" : ""} aria-pressed={tampil === v} onClick={() => pilih(v)}>
          {v === "kartu" ? "Kartu" : "Tabel"}
        </button>
      ))}
    </div>
  );
}
