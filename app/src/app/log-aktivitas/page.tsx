import type { Metadata } from "next";
import { HalamanMenu, JudulHalaman } from "@/components/halaman";
import { DaftarLog } from "@/components/log-list";
import { muatInventaris, muatLog } from "@/lib/data/depo";
import { angka } from "@/lib/format";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Log Aktivitas" };

const AKSI = ["menambah", "mengubah", "memindahkan", "menghapus", "menonaktifkan"];

export default function Halaman(props: PageProps<"/log-aktivitas">) {
  return (
    <HalamanMenu id="log">
      {(sesi) => <Log sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function Log({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/log-aktivitas">["searchParams"] }) {
  const sp = (await searchParams) as { u?: string; a?: string };
  const data = await muatInventaris(sesi);
  const unit = data.unitKerja.some((u) => u.id === sp.u) ? sp.u : undefined;
  const aksi = AKSI.includes(sp.a ?? "") ? sp.a : undefined;
  const log = await muatLog({ unit, aksi, batas: 300 });

  return (
    <>
      <JudulHalaman id="log" sub="Jejak perubahan data: siapa, kapan, apa. Log tidak bisa diubah atau dihapus siapa pun." />
      <form className="mb-3 flex flex-wrap items-end gap-2" method="get">
        <label className="fg">
          Unit kerja
          <select name="u" defaultValue={unit ?? ""}>
            <option value="">Semua unit kerja</option>
            {data.unitKerja.map((u) => <option key={u.id} value={u.id}>{u.tipe === "pusat" ? "Depo Pusat Bekasi" : u.nama}</option>)}
          </select>
        </label>
        <label className="fg">
          Aksi
          <select name="a" defaultValue={aksi ?? ""}>
            <option value="">Semua aksi</option>
            {AKSI.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <button type="submit" className="btn">Terapkan</button>
        <span className="ml-auto text-xs text-muted">{angka(log.length)} aktivitas terbaru ditampilkan</span>
      </form>
      <DaftarLog
        log={log}
        namaJenis={Object.fromEntries(data.jenis.map((j) => [j.id, j.nama]))}
        namaDepo={Object.fromEntries(data.depo.map((d) => [d.id, d.nama]))}
        namaUnit={Object.fromEntries(data.unitKerja.map((u) => [u.id, u.tipe === "pusat" ? "Depo Pusat Bekasi" : u.nama]))}
      />
    </>
  );
}
