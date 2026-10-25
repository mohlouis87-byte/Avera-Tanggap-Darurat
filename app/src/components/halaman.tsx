import { Suspense } from "react";
import { menu, bergembok, bolehBuka, type IdMenu } from "@/lib/menu";
import { sesiSaya, type Sesi } from "@/lib/sesi";
import { PERAN_LABEL } from "@/lib/label";
import { IkonGembok, IkonMenu } from "./shell/ikon-menu";

// Penjaga halaman: menampilkan layar terkunci bila peran tidak berhak.
// Ini hanya lapisan tampilan; akses data tetap ditegakkan RLS di database.
// Isi yang membaca sesi dirender di balik <Suspense> agar navigasi tetap instan.
export function HalamanMenu(props: { id: IdMenu; children: (sesi: Sesi) => React.ReactNode }) {
  return (
    <Suspense fallback={<Memuat />}>
      <IsiHalamanMenu {...props} />
    </Suspense>
  );
}

export function Memuat() {
  return <p className="text-xs text-muted">Memuat…</p>;
}

async function IsiHalamanMenu({
  id,
  children,
}: {
  id: IdMenu;
  children: (sesi: Sesi) => React.ReactNode;
}) {
  const sesi = await sesiSaya();
  const item = menu(id);
  if (!bolehBuka(item, sesi.peran)) {
    const siapa = item.peran.filter((p) => p !== "publik").map((p) => PERAN_LABEL[p]);
    return (
      <section className="mx-auto mt-10 grid max-w-md justify-items-center gap-3 rounded-xl border border-line bg-card px-6 py-10 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-bg text-[#9aa3b5]">
          <IkonGembok className="size-5" />
        </span>
        <h1 className="m-0 text-lg font-semibold text-navy">{item.label} terkunci</h1>
        <p className="m-0 text-[13px] text-muted">
          Halaman ini hanya untuk {siapa.join(", ").replace(/, ([^,]*)$/, " dan $1")}.
          {sesi.peran === "publik" && " Pilih akun lewat tombol di kanan atas."}
        </p>
      </section>
    );
  }
  return (
    <>
      {bergembok(item, sesi.peran) && (
        <p className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-2 text-xs text-muted">
          <IkonGembok className="flex-none text-[#9aa3b5]" />
          Tampilan publik: hanya total unit, tanpa kondisi dan tanpa isian. Pilih akun di kanan atas untuk melihat rinciannya.
        </p>
      )}
      {children(sesi)}
    </>
  );
}

export function JudulHalaman({ id, sub }: { id: IdMenu; sub?: React.ReactNode }) {
  const item = menu(id);
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-lg bg-card text-navy shadow-[0_0_0_1px_var(--line)]">
        <IkonMenu id={id} />
      </span>
      <div>
        <h1 className="m-0 text-[19px] font-semibold leading-tight text-navy">{item.label}</h1>
        {sub && <p className="m-0 text-xs text-muted">{sub}</p>}
      </div>
    </div>
  );
}

export function Menyusul({ tahap, isi }: { tahap: number; isi: string[] }) {
  return (
    <section className="rounded-xl border border-dashed border-[#c9d1de] bg-card p-5">
      <span className="eyebrow">Menyusul di Tahap {tahap}</span>
      <ul className="mt-2 mb-0 grid gap-1 pl-5 text-[13px] text-[#3a4458]">
        {isi.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </section>
  );
}
