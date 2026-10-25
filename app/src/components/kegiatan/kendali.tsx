"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buatKegiatan, isiAwalRencana, simpanRencana, ubahStatusKegiatan } from "@/app/kegiatan/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { IkonSarpras } from "@/components/ikon-sarpras";

export function PilihKegiatan({ pilihan, nilai }: { pilihan: { id: string; label: string }[]; nilai: string }) {
  const router = useRouter();
  return (
    <label className="grid gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Pilih kegiatan</span>
      <select
        value={nilai} onChange={(e) => router.push(`/kegiatan?k=${e.target.value}`)}
        className="min-w-[260px] rounded-lg border-2 border-navy bg-card px-3 py-2 text-[15px] font-semibold text-navy"
      >
        {pilihan.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
    </label>
  );
}

export function BuatKegiatan() {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  return (
    <>
      <button type="button" className="btn btn-pri" onClick={() => { setPesan(null); setBuka(true); }}>+ Buat kegiatan</button>
      <Modal judul="Buat kegiatan" buka={buka} onTutup={() => setBuka(false)} lebar="480px">
        <form
          action={(f) => mulai(async () => {
            const h = await buatKegiatan(f);
            if (!h.ok) return setPesan(h.pesan ?? "Gagal.");
            setBuka(false);
            router.push(`/kegiatan?k=${h.id}`);
          })}
          className="grid gap-3"
        >
          <label className="fg">Nama kegiatan *<input name="nama" required placeholder="mis. Mudik Lebaran Idul Fitri 2027" /></label>
          <label className="fg">Jenis *
            <select name="jenis" defaultValue="Mudik Lebaran">
              {["Mudik Lebaran", "Nataru", "Bencana", "Lainnya"].map((j) => <option key={j}>{j}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="fg">Mulai *<input type="date" name="mulai" required /></label>
            <label className="fg">Selesai *<input type="date" name="selesai" required /></label>
          </div>
          <label className="fg">Hari-H (untuk label H-/H+)<input type="date" name="hari_h" /></label>
          <label className="fg">Rujukan kejadian di SITABA (untuk bencana, opsional)<input name="rujukan_kejadian" /></label>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Buat kegiatan"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function UbahStatus({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted">
      Status
      <select
        value={status} disabled={sibuk}
        onChange={(e) => {
          const v = e.target.value;
          mulai(async () => { const h = await ubahStatusKegiatan(id, v); if (!h.ok) setPesan(h.pesan ?? "Gagal."); router.refresh(); });
        }}
        className="rounded-md border border-line bg-card px-2 py-1 text-[12.5px] text-fg"
      >
        {["Persiapan", "Berjalan", "Selesai"].map((s) => <option key={s}>{s}</option>)}
      </select>
      {pesan && <span role="alert" className="text-[#b33030]">{pesan}</span>}
    </label>
  );
}

export function IsiAwalRencana({ kegiatanId, dari }: { kegiatanId: string; dari: { id: string; nama: string } }) {
  const router = useRouter();
  const [pesan, setPesan] = useState<{ t: string; ok: boolean } | null>(null);
  const [sibuk, mulai] = useTransition();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button" className="btn btn-sm" disabled={sibuk}
        onClick={() => mulai(async () => {
          const h = await isiAwalRencana(kegiatanId, dari.id);
          setPesan({ t: h.pesan ?? (h.ok ? "Selesai." : "Gagal."), ok: h.ok });
          router.refresh();
        })}
      >
        Isi awal dari {dari.nama}
      </button>
      {pesan && <span role={pesan.ok ? "status" : "alert"} className={`text-xs ${pesan.ok ? "text-[#17663a]" : "text-[#b33030]"}`}>{pesan.t}</span>}
    </span>
  );
}

export function UbahRencana({
  kegiatanId, unitId, unitNama, jenis, awal, label = "Ubah",
}: {
  kegiatanId: string; unitId: string; unitNama: string;
  jenis: { id: number; nama: string; ikon: string | null; siap: number }[];
  awal: { jumlah_posko: number; kebutuhan: Record<string, number>; catatan: string | null } | null;
  label?: string;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  return (
    <>
      <button type="button" className={label === "Ubah" ? "btn btn-sm" : "btn btn-pri"} onClick={() => { setPesan(null); setBuka(true); }}>{label}</button>
      <Modal judul={`Rencana · ${unitNama}`} buka={buka} onTutup={() => setBuka(false)} lebar="620px">
        <form
          action={(f) => mulai(async () => {
            const keb: Record<string, number> = {};
            for (const j of jenis) keb[j.id] = Math.max(0, Math.trunc(Number(f.get(`j${j.id}`)) || 0));
            const h = await simpanRencana(kegiatanId, unitId, Math.max(0, Math.trunc(Number(f.get("posko")) || 0)), keb, String(f.get("catatan") ?? ""));
            if (!h.ok) return setPesan(h.pesan ?? "Gagal.");
            setBuka(false);
            router.refresh();
          })}
          className="grid gap-3"
        >
          <label className="fg max-w-[200px]">Jumlah rencana posko<input type="number" name="posko" min={0} defaultValue={awal?.jumlah_posko ?? 0} className="tnum text-right" /></label>
          <div className="grid gap-2 min-[521px]:grid-cols-2">
            {jenis.map((j) => (
              <label key={j.id} className="grid grid-cols-[auto_1fr_80px] items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-[12px]">
                <IkonSarpras ikon={j.ikon} ukuran="xs" />
                <span>{j.nama}<small className="block text-muted tnum">siap pakai {j.siap} unit</small></span>
                <input type="number" name={`j${j.id}`} min={0} defaultValue={awal?.kebutuhan[j.id] ?? 0} aria-label={`Kebutuhan ${j.nama}`} className="rounded-md border border-line px-2 py-1 text-right tnum" />
              </label>
            ))}
          </div>
          <label className="fg">Catatan<input name="catatan" defaultValue={awal?.catatan ?? ""} /></label>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan rencana"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
