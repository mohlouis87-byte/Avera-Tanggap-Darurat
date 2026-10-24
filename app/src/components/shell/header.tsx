import Link from "next/link";
import { daftarUnitKerja } from "@/app/actions/peran";
import { LABEL, PERAN_LABEL } from "@/lib/label";
import { modeDemo, sesiSaya } from "@/lib/sesi";
import { PemilihPeran } from "./pemilih-peran";

// Header bergaya Satu Cipta Karya: biru tua, tanda merek oranye, tombol pengguna di kanan.
export function Header({ children }: { children: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 bg-navy text-white">
      <div className="flex min-h-[var(--hdr)] flex-wrap items-center gap-5 px-4 py-1.5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 text-white no-underline">
          <span className="grid size-[30px] flex-none place-items-center rounded-[7px] bg-orange">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2 3 6v6c0 5 3.8 8.7 9 10 5.2-1.3 9-5 9-10V6z" fill="#0f2a5f" />
              <path d="M11 7h2v4h4v2h-4v4h-2v-4H7v-2h4z" fill="#fff" />
            </svg>
          </span>
          <span className="leading-tight">
            <b className="block text-[13px] tracking-wide">{LABEL.produk}</b>
            <span className="text-[11px] opacity-80">{LABEL.instansi}</span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-2.5">{children}</div>
      </div>
    </header>
  );
}

export async function AreaPengguna() {
  const [sesi, unitKerja] = await Promise.all([sesiSaya(), daftarUnitKerja()]);
  const demo = modeDemo();
  const nama = sesi.peran === "publik" ? "Masuk" : sesi.nama;
  const keterangan =
    sesi.peran === "publik" ? "Akses publik" : demo ? "Ganti peran (simulasi)" : PERAN_LABEL[sesi.peran];

  return (
    <>
      {demo && (
        <span className="rounded-full border border-orange/45 bg-orange/20 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#ffd28a]">
          Mode demo
        </span>
      )}
      <PemilihPeran sesi={sesi} demo={demo} unitKerja={unitKerja} nama={nama} keterangan={keterangan} />
    </>
  );
}

export function AreaPenggunaMemuat() {
  return <span className="h-[36px] w-[150px] rounded-full border border-white/20 bg-white/10" aria-hidden="true" />;
}
