import type { Metadata } from "next";
import Link from "next/link";
import { HalamanMenu } from "@/components/halaman";
import { IsiLaporan, IsiLengkap, Sampul, SampulLengkap } from "@/components/laporan/isi";
import { TombolCetak } from "@/components/laporan/tombol";
import { ModeCetak } from "@/components/laporan/mode-cetak";
import { muatKegiatanBeranda } from "@/lib/data/beranda";
import { cakupanLaporan, cariLaporanFinal, susunLaporanInventaris, susunLaporanKegiatan, susunLaporanLengkap, tautanFotoLaporan } from "@/lib/data/laporan";
import { judulLaporan, judulLengkap } from "@/lib/laporan";
import type { Sesi } from "@/lib/sesi";

// Judul halaman = nama berkas PDF saat "Simpan sebagai PDF" (mis. "Laporan Akhir Mudik Lebaran 2026 - BPBPK Jambi")
export async function generateMetadata(props: PageProps<"/laporan/cetak">): Promise<Metadata> {
  const sp = (await props.searchParams) as { j?: string; k?: string };
  if (sp.j === "semua") return { title: { absolute: `Laporan Tanggap Darurat Cipta Karya ${new Date().getFullYear()}` } };
  if (sp.j === "inventaris") return { title: { absolute: "Laporan Inventaris Peralatan dan Kendaraan" } };
  const keg = (await muatKegiatanBeranda()).find((k) => k.id === sp.k);
  return { title: { absolute: keg ? `Laporan Akhir ${keg.nama.replace(/ Idul Fitri/, "")}` : "Laporan" } };
}

export default function Halaman(props: PageProps<"/laporan/cetak">) {
  return (
    <HalamanMenu id="laporan">
      {(sesi) => <Cetak sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function Cetak({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/laporan/cetak">["searchParams"] }) {
  const sp = (await searchParams) as { j?: string; k?: string; u?: string };
  const unitId = cakupanLaporan(sesi, sp.u);
  if (sp.j === "semua") return <CetakSemua sesi={sesi} unitId={unitId} />;
  const jenis = sp.j === "inventaris" ? "inventaris" : "kegiatan";
  const kegId = jenis === "kegiatan" ? sp.k ?? null : null;
  const final = await cariLaporanFinal(jenis, kegId, unitId);
  const d = final?.snapshot
    ?? (jenis === "kegiatan" ? (kegId ? await susunLaporanKegiatan(sesi, kegId, unitId) : null) : await susunLaporanInventaris(sesi, unitId));
  if (!d) return <div className="kosong">Laporan tidak ditemukan.</div>;
  const urlFoto = await tautanFotoLaporan(d);

  return (
    <div className="lembar-cetak grid gap-3">
      <ModeCetak />
      <Petunjuk judul={judulLaporan(d)} />
      <Sampul d={d} final={final ? { nama: final.difinalkan_nama, pada: final.difinalkan_pada } : undefined} />
      <IsiLaporan d={d} urlFoto={urlFoto} />
    </div>
  );
}

// Export gabungan: inventaris + semua kegiatan berdata posko dalam satu PDF
async function CetakSemua({ sesi, unitId }: { sesi: Sesi; unitId: string | null }) {
  const d = await susunLaporanLengkap(sesi, unitId);
  const urlFoto = await tautanFotoLaporan(d);
  return (
    <div className="lembar-cetak grid gap-3">
      <ModeCetak />
      <Petunjuk judul={judulLengkap(d)} />
      <SampulLengkap d={d} />
      <IsiLengkap d={d} urlFoto={urlFoto} />
    </div>
  );
}

function Petunjuk({ judul }: { judul: string }) {
  return (
    <div className="cetak-sembunyi panel flex flex-wrap items-center justify-between gap-3">
      <div className="text-xs text-muted">
        <b className="block text-[14px] text-navy">{judul}</b>
        Tekan tombol di kanan, lalu pilih <b>Simpan sebagai PDF</b>. Ukuran kertas 16:9 landscape sudah diatur otomatis; aktifkan &quot;Grafik latar belakang&quot; bila warna tidak muncul.
      </div>
      <div className="flex gap-2">
        <Link href="/laporan" className="btn">← Kembali</Link>
        <TombolCetak />
      </div>
    </div>
  );
}
