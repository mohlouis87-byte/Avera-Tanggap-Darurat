"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tandaiKembali, tautanDokumen } from "@/app/peminjaman/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { hariIniWIB, type ItemPinjam } from "@/lib/peminjaman";

export function FormKembali({
  id, peminjam, tglPinjam, items, namaJenis, namaDepo,
}: {
  id: string;
  peminjam: string;
  tglPinjam: string | null;
  items: ItemPinjam[];
  namaJenis: Record<number, string>;
  namaDepo: Record<string, string>;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [rusak, setRusak] = useState(() => items.map(() => ({ rr: 0, rb: 0 })));
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  function kirim(form: FormData) {
    setPesan(null);
    const tgl = String(form.get("tgl") ?? "");
    if (tglPinjam && tgl < tglPinjam) return setPesan("Tanggal kembali tidak boleh sebelum tanggal pinjam.");
    const lebih = items.findIndex((it, i) => rusak[i].rr + rusak[i].rb > it.jumlah);
    if (lebih >= 0) return setPesan(`${namaJenis[items[lebih].jenis_id]}: jumlah rusak melebihi ${items[lebih].jumlah} unit.`);
    mulai(async () => {
      const h = await tandaiKembali(id, tgl, String(form.get("catatan") ?? ""),
        items.map((it, i) => ({ depo_id: it.depo_id, jenis_id: it.jenis_id, rr: rusak[i].rr, rb: rusak[i].rb })));
      if (!h.ok) return setPesan(h.pesan ?? "Gagal menyimpan.");
      setBuka(false);
      router.refresh();
    });
  }

  const angkaInput = (i: number, k: "rr" | "rb") => (
    <input
      type="number" min={0} max={items[i].jumlah} value={rusak[i][k]} aria-label={k === "rr" ? "Rusak ringan" : "Rusak berat"}
      onChange={(e) => setRusak(rusak.map((r, j) => (j === i ? { ...r, [k]: Math.max(0, Math.trunc(Number(e.target.value) || 0)) } : r)))}
      className="w-20 rounded-md border border-line px-2 py-1 text-right tnum"
    />
  );

  return (
    <>
      <button type="button" className="btn btn-pri btn-sm" onClick={() => { setPesan(null); setBuka(true); }}>Tandai sudah kembali</button>
      <Modal judul="Tandai sudah kembali" buka={buka} onTutup={() => setBuka(false)}>
        <form action={kirim} className="grid gap-3">
          <p className="m-0 text-xs text-muted">{peminjam}</p>
          <div className="grid gap-2.5 min-[521px]:grid-cols-2">
            <label className="fg">Tanggal kembali *<input type="date" name="tgl" required defaultValue={hariIniWIB()} /></label>
            <label className="fg">Catatan kondisi<input name="catatan" placeholder="mis. 1 unit bocor" /></label>
          </div>
          <div className="grid gap-1">
            <b className="text-[12.5px] text-navy">Kondisi unit saat kembali</b>
            <span className="text-xs text-muted">Isi berapa unit yang kembali rusak. Sisanya dianggap baik.</span>
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Jenis</th><th className="angka">Jumlah (unit)</th><th className="angka">Rusak ringan</th><th className="angka">Rusak berat</th></tr></thead>
                <tbody>{items.map((it, i) => (
                  <tr key={`${it.depo_id}-${it.jenis_id}`}>
                    <td>{namaJenis[it.jenis_id]}<div className="text-[11px] text-muted">{namaDepo[it.depo_id] ?? it.depo_id}</div></td>
                    <td className="angka">{it.jumlah}</td>
                    <td className="angka">{angkaInput(i, "rr")}</td>
                    <td className="angka">{angkaInput(i, "rb")}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function BukaDokumen({ path }: { path: string }) {
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button" className="btn btn-link px-0" disabled={sibuk}
        onClick={() => mulai(async () => {
          const h = await tautanDokumen(path);
          if (h.url) window.open(h.url, "_blank", "noopener");
          else setPesan(h.pesan ?? "Gagal membuka dokumen.");
        })}
      >
        📎 {path.split("/").pop()?.replace(/^\d+-/, "")}
      </button>
      {pesan && <span role="alert" className="text-xs text-[#b33030]">{pesan}</span>}
    </span>
  );
}
