import type { LogAktivitas } from "@/lib/data/depo";

const GAYA: Record<string, [string, string, string]> = {
  menambah: ["+", "#e3f5ea", "#17703f"],
  mengubah: ["✎", "#e8effd", "#2f5aa8"],
  menghapus: ["×", "#fde8e8", "#b33030"],
  menonaktifkan: ["–", "#eef1f5", "#69738a"],
  memindahkan: ["⇄", "#fff1d6", "#a65f00"],
};

const KOLOM: Record<string, string> = {
  stok: "Stok", di_depo: "Di depo", dipinjam: "Dipinjam", baik: "Baik", rusak_ringan: "Rusak ringan",
  rusak_berat: "Rusak berat", keterangan: "Keterangan", flags: "Tanda cek", sumber: "Sumber data",
  nama: "Nama", alamat: "Alamat", pic: "PIC", lat: "Lintang", lng: "Bujur", aktif: "Aktif",
  dihapus_pada: "Dihapus", sumber_koordinat: "Sumber koordinat", peran: "Peran", keahlian: "Keahlian",
};

const TABEL: Record<string, string> = {
  inventaris: "inventaris", depo: "depo", personil: "anggota Tim TD", mutasi: "mutasi", jenis_sarpras: "jenis",
  kegiatan: "kegiatan", posko: "posko", peminjaman: "peminjaman", peminjaman_item: "unit peminjaman",
  log_pemanfaat: "log pemanfaat", foto_posko: "foto posko", rencana_kegiatan: "rencana kegiatan",
  pengaturan: "pengaturan", profil: "profil pengguna", posko_armada: "armada posko", impor: "",
};

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

// Ubah "stok: 9 → 8; keterangan: … → …" menjadi kalimat pendek
function rapikanDetail(detail: string | null) {
  if (!detail) return null;
  return detail
    .split("; ")
    .map((bagian) => {
      const m = bagian.match(/^([a-z_]+): ([\s\S]*) → ([\s\S]*)$/);
      if (!m) return bagian.replace(/^no_hp(_pic)? diubah$/, "No. HP diubah");
      const label = KOLOM[m[1]] ?? m[1];
      if (m[1] === "keterangan" || m[1] === "flags" || m[1] === "alamat") return `${label} diubah`;
      return `${label} ${m[2]} → ${m[3]}`;
    })
    .join(" · ");
}

export function DaftarLog({
  log, namaJenis, namaDepo, namaUnit,
}: {
  log: LogAktivitas[];
  namaJenis: Record<number, string>;
  namaDepo: Record<string, string>;
  namaUnit?: Record<string, string>;
}) {
  if (!log.length) return <div className="kosong">Belum ada aktivitas yang tercatat.</div>;

  // "inventaris d-jambi × 1" -> "Mobil Tangki Air di Depo BPBPK Jambi"
  function objek(l: LogAktivitas) {
    const t = l.tabel ?? "";
    const isi = (l.objek ?? "").replace(new RegExp(`^${t} `), "");
    const mut = isi.match(/^(\S+) → (\S+) × (\d+)$/);
    if (mut) return `${namaJenis[Number(mut[3])] ?? "jenis " + mut[3]} dari ${namaDepo[mut[1]] ?? mut[1]} ke ${namaDepo[mut[2]] ?? mut[2]}`;
    const inv = isi.match(/^(\S+) × (\d+)$/);
    if (inv) return `${namaJenis[Number(inv[2])] ?? "jenis " + inv[2]} di ${namaDepo[inv[1]] ?? inv[1]}`;
    return [TABEL[t] ?? t, namaDepo[isi] ?? isi].filter(Boolean).join(" ");
  }

  return (
    <ol className="m-0 grid list-none gap-0 rounded-xl border border-line bg-card p-0">
      {log.map((l) => {
        const g = GAYA[l.aksi] ?? ["•", "#eef1f5", "#3a4458"];
        const detail = rapikanDetail(l.detail);
        return (
          <li key={l.id} className="grid grid-cols-[auto_auto_1fr] items-start gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
            <span className="w-[118px] text-[11.5px] text-muted tnum">{WAKTU.format(new Date(l.waktu))}</span>
            <span className="grid size-6 place-items-center rounded-full text-[13px] font-bold" style={{ background: g[1], color: g[2] }} aria-hidden="true">{g[0]}</span>
            <div className="min-w-0 text-[12.5px]">
              <b>{l.aktor ?? "Pengguna"}</b> {l.aksi} {objek(l)}
              {namaUnit && l.unit_id && <span className="text-muted"> · {namaUnit[l.unit_id] ?? l.unit_id}</span>}
              {detail && <div className="mt-0.5 text-[11.5px] text-muted">{detail}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
