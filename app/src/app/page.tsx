import { Suspense } from "react";
import { JudulHalaman, Memuat, Menyusul } from "@/components/halaman";
import { createClient } from "@/lib/supabase/server";
import { sesiSaya } from "@/lib/sesi";
import { LABEL } from "@/lib/label";
import { angka, hariMenuju, tanggal } from "@/lib/format";

type Ringkasan = {
  total_unit: number;
  jumlah_jenis: number;
  depo_aktif: number;
  kegiatan_berikutnya: { nama: string; mulai: string; hari_h: string | null } | null;
  kegiatan_terakhir: { nama: string; posko: number; pemanfaat: number } | null;
};

function Kartu({ judul, nilai, satuan, sub, utama }: { judul: string; nilai: string; satuan: string; sub?: React.ReactNode; utama?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 rounded-xl border border-line bg-card px-[18px] py-4`}>
      <span className="eyebrow">{judul}</span>
      <b className={`font-bold leading-none tracking-tight text-navy tnum ${utama ? "text-[40px]" : "text-[30px]"}`}>
        {nilai} <small className="text-[0.45em] font-medium tracking-normal text-muted">{satuan}</small>
      </b>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  );
}

export default function Beranda() {
  return (
    <>
      <JudulHalaman id="beranda" sub={LABEL.produkResmi} />
      <Suspense fallback={<Memuat />}>
        <IsiBeranda />
      </Suspense>
    </>
  );
}

async function IsiBeranda() {
  const supabase = await createClient();
  const [sesi, { data }] = await Promise.all([sesiSaya(), supabase.rpc("publik_ringkasan")]);
  const r = (data ?? {}) as Partial<Ringkasan>;
  const berikut = r.kegiatan_berikutnya;
  // Hitung mundur ke tanggal mulai kegiatan (sama dengan prototipe Konsep 3.5)
  const hariH = berikut ? hariMenuju(berikut.mulai) : null;

  return (
    <>
      <section className="grid gap-3 min-[1001px]:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] min-[521px]:grid-cols-2">
        <Kartu utama judul={`Total ${LABEL.sarpras.toLowerCase()} nasional`} nilai={angka(r.total_unit)} satuan="unit" sub="Depo Pusat dan 34 BPBPK" />
        <Kartu judul="Jenis" nilai={angka(r.jumlah_jenis)} satuan="jenis" sub={LABEL.sarpras} />
        <Kartu
          judul="Kegiatan berikutnya"
          nilai={hariH === null ? "–" : hariH > 0 ? `H-${angka(hariH)}` : "Berlangsung"}
          satuan={hariH !== null && hariH > 0 ? "hari" : ""}
          sub={berikut ? `${berikut.nama} · ${tanggal(berikut.mulai)}` : "Belum ada kegiatan terjadwal"}
        />
        <Kartu judul="Depo aktif" nilai={angka(r.depo_aktif)} satuan="depo" />
      </section>

      {!r.total_unit && (
        <p className="mt-3 rounded-lg border border-[#f1d39a] bg-[#fff3dc] px-3 py-2 text-xs text-[#7a4500]">
          Data awal belum diimpor. Angka akan terisi setelah Tahap 2 (impor data dari PDF).
        </p>
      )}

      <div className="mt-4">
        <Menyusul
          tahap={6}
          isi={[
            "Peta Indonesia (Leaflet + OpenStreetMap) dengan titik depo dan total unit",
            "Panel kategori: jumlah per jenis (unit)",
            "Panel kegiatan terakhir: jumlah posko dan pemanfaat (orang)",
            ...(sesi.peran === "publik"
              ? []
              : ["Kartu kondisi unit nasional (baik, rusak ringan, rusak berat, belum terdata), pinjam-pakai, perlu dicek"]),
          ]}
        />
      </div>
    </>
  );
}
