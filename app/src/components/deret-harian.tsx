import { angka, tanggal } from "@/lib/format";

export const labelH = (h: number) => (h === 0 ? "H" : h > 0 ? `H+${h}` : `H${h}`);
const selisihHari = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const tambahHari = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Deret hari kegiatan dari tanggal mulai rekap sampai selesai, dengan label H-/H+ terhadap Hari-H
export function susunDeret(harian: { tanggal: string; jumlah: number }[], mulai: string | null | undefined, selesai: string, hariH: string | null) {
  const awal = mulai ?? harian[0]?.tanggal;
  if (!awal) return [];
  return Array.from({ length: Math.max(0, selisihHari(awal, selesai) + 1) }, (_, i) => {
    const tgl = tambahHari(awal, i);
    return { tgl, jumlah: harian.find((h) => h.tanggal === tgl)?.jumlah ?? 0, h: hariH ? selisihHari(hariH, tgl) : i };
  });
}

export function DeretHarian({ deret }: { deret: { tgl: string; jumlah: number; h: number }[] }) {
  if (!deret.length) return null;
  const maks = Math.max(1, ...deret.map((d) => d.jumlah));
  return (
    <div className="grid gap-1">
      <span className="text-[11.5px] text-muted">Pemanfaat per hari (orang) · rb = ribu</span>
      <div className="overflow-x-auto">
        <div className="grid min-w-[640px] gap-1" style={{ gridTemplateColumns: `repeat(${deret.length}, minmax(34px, 1fr))` }}>
          {deret.map((d) => {
            const a = d.jumlah / maks;
            return (
              <div key={d.tgl} className="grid justify-items-center gap-0.5 text-center" title={`${tanggal(d.tgl)}: ${angka(d.jumlah)} orang`}>
                <span className={`text-[10px] font-semibold ${d.h === 0 ? "text-[#b36b00]" : "text-muted"}`}>{labelH(d.h)}</span>
                <span className="w-full rounded-md py-1 text-[11px] font-semibold tnum" style={{ background: `rgba(47,111,228,${(0.08 + a * 0.85).toFixed(2)})`, color: a > 0.55 ? "#fff" : "var(--fg)" }}>
                  {d.jumlah >= 1000 ? `${(d.jumlah / 1000).toFixed(1).replace(".", ",")}rb` : d.jumlah}
                </span>
                <span className="text-[10px] text-muted">{Number(d.tgl.slice(8))}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
