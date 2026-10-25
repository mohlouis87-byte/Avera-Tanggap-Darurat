"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { simpanDokumen, simpanPeminjaman } from "@/app/peminjaman/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { createClient } from "@/lib/supabase/client";
import { namaDepoPendek, type BarisInventaris, type Depo, type Jenis } from "@/lib/inventaris";
import { hariIniWIB } from "@/lib/peminjaman";

export type DataFormPinjam = {
  unitId: string;
  unitNama: string;
  depo: Depo[];
  jenis: Jenis[];
  baris: BarisInventaris[];
  rinciAktif: Record<string, number>; // "depo|jenis" -> unit pada peminjaman aktif
  personil: { id: string; nama: string; peran: string | null }[];
  kegiatan: { id: string; nama: string }[];
};

type Baris = { depo_id: string; jenis_id: number; jumlah: number };

export function FormPeminjaman({
  data,
  mode,
  draf,
  awal,
  label,
  kelasTombol = "btn btn-pri btn-sm",
}: {
  data: DataFormPinjam;
  mode: "baru" | "rinci";
  draf?: { id: string; peminjam: string; keterangan_asli: string | null; catatan: string | null; items: Baris[] };
  awal?: Baris;
  label: string;
  kelasTombol?: string;
}) {
  const router = useRouter();
  const depoAktif = data.depo.filter((d) => d.aktif && !d.dihapus_pada);
  const barisAwal = (): Baris[] =>
    draf?.items.length ? draf.items.map((i) => ({ ...i }))
    : awal ? [{ ...awal }]
    : [{ depo_id: depoAktif[0]?.id ?? "", jenis_id: data.jenis[0]?.id ?? 0, jumlah: 1 }];

  const [buka, setBuka] = useState(false);
  const [items, setItems] = useState<Baris[]>(barisAwal);
  const [kegiatan, setKegiatan] = useState("lain");
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  const rinci = mode === "rinci" || Boolean(draf);

  const tersedia = (depo: string, jenis: number) => {
    const b = data.baris.find((r) => r.depo_id === depo && r.jenis_id === jenis);
    if (!b) return 0;
    return rinci ? Math.max(0, (b.dipinjam ?? 0) - (data.rinciAktif[`${depo}|${jenis}`] ?? 0)) : (b.di_depo ?? 0);
  };

  const masalah = useMemo(() => {
    const total = new Map<string, number>();
    items.forEach((i) => total.set(`${i.depo_id}|${i.jenis_id}`, (total.get(`${i.depo_id}|${i.jenis_id}`) ?? 0) + i.jumlah));
    const m: string[] = [];
    for (const [k, n] of total) {
      const [d, j] = k.split("|");
      const ada = tersedia(d, Number(j));
      if (n > ada) {
        const nama = data.jenis.find((x) => x.id === Number(j))?.nama;
        m.push(`${nama} di ${namaDepoPendek(data.depo.find((x) => x.id === d)?.nama ?? d)}: hanya ${ada} unit ${rinci ? "belum dirinci" : "tersedia di depo"}.`);
      }
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, rinci]);

  function ubah(i: number, perubahan: Partial<Baris>) {
    setItems(items.map((x, k) => (k === i ? { ...x, ...perubahan } : x)));
  }

  function kirim(form: FormData) {
    setPesan(null);
    const t = (k: string) => String(form.get(k) ?? "").trim();
    if (masalah.length) return setPesan(masalah.join(" "));
    if (items.some((i) => !i.jumlah || i.jumlah < 1)) return setPesan("Jumlah setiap baris minimal 1 unit.");
    if (t("rencana_kembali") < t("tgl_pinjam")) return setPesan("Rencana kembali tidak boleh sebelum tanggal pinjam.");
    const berkas = form.get("dokumen") as File | null;
    if (berkas && berkas.size > 10 * 1024 * 1024) return setPesan("Ukuran surat/BAST maksimal 10 MB.");

    mulai(async () => {
      const h = await simpanPeminjaman({
        id: draf?.id, mode: rinci ? "rinci" : "baru", unit_id: data.unitId,
        peminjam: t("peminjam"), pic: t("pic"), no_hp_pic: t("no_hp_pic"),
        kegiatan_id: kegiatan === "lain" ? "" : kegiatan, kegiatan_lain: t("kegiatan_lain"),
        rujukan_kejadian: t("rujukan_kejadian"), lokasi: t("lokasi"),
        tgl_pinjam: t("tgl_pinjam"), rencana_kembali: t("rencana_kembali"),
        no_surat: t("no_surat"), kondisi_pinjam: t("kondisi_pinjam"), catatan: t("catatan"),
        items, personil: form.getAll("personil").map(String),
      });
      if (!h.ok || !h.id) return setPesan(h.pesan ?? "Gagal menyimpan peminjaman.");

      if (berkas && berkas.size > 0) {
        const aman = berkas.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
        const path = `${data.unitId}/${h.id}/${Date.now()}-${aman}`;
        const { error } = await createClient().storage.from("dokumen").upload(path, berkas, { contentType: berkas.type || undefined });
        if (error) {
          setPesan(`Peminjaman tersimpan, tetapi surat/BAST gagal diunggah: ${error.message}`);
          router.refresh();
          return;
        }
        await simpanDokumen(h.id, path);
      }
      setBuka(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className={kelasTombol} onClick={() => { setItems(barisAwal()); setPesan(null); setBuka(true); }}>
        {label}
      </button>
      <Modal judul={draf ? "Lengkapi peminjaman dari PDF" : rinci ? "Rinci peminjaman" : "Catat peminjaman"} buka={buka} onTutup={() => setBuka(false)} lebar="720px">
        <form action={kirim} className="grid gap-3">
          <p className="m-0 text-xs text-muted">Dipinjamkan oleh <b className="text-fg">{data.unitNama}</b></p>
          {rinci && (
            <div className="catatan">
              Merinci unit yang di data PDF sudah tercatat dipinjam. <b>Stok di depo tidak berkurang lagi.</b>
              {draf?.keterangan_asli && <div className="mt-1 whitespace-pre-line text-muted">Keterangan PDF: {draf.keterangan_asli}</div>}
            </div>
          )}
          <div className="grid gap-2.5 min-[621px]:grid-cols-2">
            <label className="fg">Peminjam (instansi) *<input name="peminjam" required defaultValue={draf?.peminjam.startsWith("(") ? "" : draf?.peminjam} placeholder="mis. BPBD Kab. Kerinci" /></label>
            <label className="fg">Lokasi pemakaian *<input name="lokasi" required placeholder="Kab./Kota, provinsi" /></label>
            <label className="fg">PIC peminjam<input name="pic" placeholder="Nama" /></label>
            <label className="fg">No. HP PIC<input name="no_hp_pic" inputMode="tel" /></label>
            <label className="fg">
              Untuk kegiatan *
              <select value={kegiatan} onChange={(e) => setKegiatan(e.target.value)}>
                {data.kegiatan.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
                <option value="lain">Tanggap darurat bencana / lainnya</option>
              </select>
            </label>
            {kegiatan === "lain" ? (
              <label className="fg">Nama kegiatan *<input name="kegiatan_lain" required placeholder="mis. Tanggap darurat banjir Demak" /></label>
            ) : <span className="hidden min-[621px]:block" />}
            <label className="fg">Rujukan kejadian (SITABA, opsional)<input name="rujukan_kejadian" placeholder="ID / nama kejadian di SITABA" /></label>
            <span className="hidden min-[621px]:block" />
            <label className="fg">Tanggal pinjam *<input type="date" name="tgl_pinjam" required defaultValue={hariIniWIB()} /></label>
            <label className="fg">Rencana kembali *<input type="date" name="rencana_kembali" required /></label>
            <label className="fg">No. surat / BAST<input name="no_surat" /></label>
            <label className="fg">Unggah surat / BAST (PDF/foto, maks. 10 MB)<input type="file" name="dokumen" accept=".pdf,image/jpeg,image/png" /></label>
          </div>

          <fieldset className="grid gap-2 rounded-[10px] border border-line p-3">
            <legend className="px-1 text-[12.5px] font-semibold text-navy">Unit yang dipinjam *</legend>
            <span className="text-xs text-muted">{rinci ? "Jumlah tidak boleh melebihi unit yang belum dirinci." : "Hanya unit yang ada di depo (tidak sedang dipinjam) yang bisa dipinjamkan."}</span>
            {items.map((it, i) => (
              <div key={i} className="grid items-end gap-2 min-[621px]:grid-cols-[1fr_1.4fr_90px_auto_auto]">
                <label className="fg">Depo
                  <select value={it.depo_id} onChange={(e) => ubah(i, { depo_id: e.target.value })}>
                    {depoAktif.map((d) => <option key={d.id} value={d.id}>{namaDepoPendek(d.nama)}</option>)}
                  </select>
                </label>
                <label className="fg">Jenis
                  <select value={it.jenis_id} onChange={(e) => ubah(i, { jenis_id: Number(e.target.value) })}>
                    {data.jenis.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
                  </select>
                </label>
                <label className="fg">Jumlah
                  <input type="number" min={1} step={1} value={it.jumlah} onChange={(e) => ubah(i, { jumlah: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })} className="tnum text-right" />
                </label>
                <span className="pb-2 text-xs text-muted tnum">{rinci ? "belum dirinci" : "tersedia"} {tersedia(it.depo_id, it.jenis_id)} unit</span>
                <button type="button" className="btn btn-sm mb-1" disabled={items.length === 1} aria-label="Hapus baris" onClick={() => setItems(items.filter((_, k) => k !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className="btn btn-link justify-self-start" onClick={() => setItems([...items, { ...items[items.length - 1] }])}>+ Tambah baris</button>
            {masalah.length > 0 && <div className="catatan catatan-warn">{masalah.map((m) => <div key={m}>{m}</div>)}</div>}
          </fieldset>

          <fieldset className="grid gap-2 rounded-[10px] border border-line p-3">
            <legend className="px-1 text-[12.5px] font-semibold text-navy">Personil yang ikut</legend>
            {data.personil.length ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {data.personil.map((p) => (
                  <label key={p.id} className="inline-flex items-center gap-1.5 text-[12.5px]">
                    <input type="checkbox" name="personil" value={p.id} /> {p.nama} {p.peran && <small className="text-muted">{p.peran}</small>}
                  </label>
                ))}
              </div>
            ) : <span className="text-xs text-muted">Daftar Tim TD unit ini belum diisi. Isi lewat angka &quot;tim TD&quot; di halaman Depo.</span>}
          </fieldset>

          <div className="grid gap-2.5 min-[621px]:grid-cols-2">
            <label className="fg">Kondisi unit saat dipinjam<input name="kondisi_pinjam" defaultValue="Baik" /></label>
            <label className="fg">Catatan<input name="catatan" defaultValue={draf?.catatan ?? ""} /></label>
          </div>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk || masalah.length > 0}>{sibuk ? "Menyimpan…" : "Simpan peminjaman"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
