"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MENU, bergembok, bolehBuka } from "@/lib/menu";
import type { Peran } from "@/lib/sesi";
import { PERAN_LABEL } from "@/lib/label";
import { IkonGembok, IkonMenu } from "./ikon-menu";

// Sidebar kiri Konsep 3.5. Menu yang perlu login tampil dengan gembok; sebagian tetap bisa dibuka Publik
// selama tahap presentasi (lihat `publikSementara` di lib/menu.ts).
// Di layar sempit berubah menjadi strip mendatar di bawah header.
export function Sidebar({ peran, label }: { peran: Peran; label?: string }) {
  return <IsiSidebar peran={peran} label={label} path={usePathname()} />;
}

// Kerangka selagi sesi dimuat: netral (tanpa gembok & tanpa menu aktif) dan tidak membaca URL,
// agar halaman berparameter tetap bisa dirender statis.
export function SidebarKerangka() {
  return <IsiSidebar path="" />;
}

function IsiSidebar({ peran, label, path }: { peran?: Peran; label?: string; path: string }) {
  const aktif = (href: string) => Boolean(path) && (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <aside
      aria-label="Menu"
      className="sticky top-[var(--hdr)] z-20 flex gap-0.5 overflow-auto border-b border-line bg-card px-2.5 py-1.5
        min-[901px]:h-[calc(100vh-var(--hdr))] min-[901px]:flex-col min-[901px]:border-r min-[901px]:border-b-0 min-[901px]:py-3.5"
    >
      <div className="sb-kepala hidden items-center justify-between gap-1 pb-2 pl-2.5 min-[901px]:flex">
        <span className="sb-teks text-[10px] font-semibold uppercase tracking-widest text-muted">Menu</span>
        <TombolCiutkan />
      </div>
      {MENU.map((m) => {
        const boleh = !peran || bolehBuka(m, peran);
        const gembok = Boolean(peran) && bergembok(m, peran!);
        const on = aktif(m.href);
        return (
          <Link
            key={m.id}
            href={m.href}
            aria-current={on ? "page" : undefined}
            // nama menu ikut di title agar tetap terbaca saat sidebar diciutkan (ikon saja)
            title={!gembok ? m.label : `${m.label} · ${boleh ? "Tampilan publik: total unit saja" : "Pilih akun untuk membuka"}`}
            className={`sb-menu relative flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-medium min-[901px]:py-2.5
              ${on ? "bg-navy text-white" : boleh ? "text-[#3a4458] hover:bg-[#f2f5f9] hover:text-navy" : "text-[#9aa3b5] hover:bg-[#f7f8fb]"}`}
          >
            <IkonMenu id={m.id} className={`flex-none ${on ? "text-white" : "text-[#7a859b]"}`} />
            <span className="sb-teks">{m.label}</span>
            {gembok && <IkonGembok className={`sb-gembok ml-auto ${on ? "text-white/70" : "text-[#b4bccb]"}`} />}
          </Link>
        );
      })}
      <p className="sb-teks mx-1.5 mt-auto hidden border-t border-line pt-3 text-[11px] text-muted min-[901px]:block">
        {!peran ? null : peran === "publik" ? (
          "Menu bergembok perlu akun. Untuk sementara Depo, Sarpras, dan Mudik & Nataru bisa dilihat (total unit saja)."
        ) : (
          <>
            Masuk sebagai <b>{label ?? PERAN_LABEL[peran]}</b>
          </>
        )}
      </p>
    </aside>
  );
}

// Ciutkan/lebarkan sidebar (layar lebar saja). Status disimpan di <html data-sidebar> + localStorage;
// skrip kecil di layout.tsx memasangnya sebelum halaman tampil agar tidak berkedip.
function TombolCiutkan() {
  const ubah = () => {
    const ciut = document.documentElement.dataset.sidebar !== "ciut";
    if (ciut) document.documentElement.dataset.sidebar = "ciut";
    else delete document.documentElement.dataset.sidebar;
    try { localStorage.setItem(KUNCI_SIDEBAR, ciut ? "ciut" : "lebar"); } catch {}
    // peta Leaflet menyesuaikan lebar baru setelah animasi kolom (0.2s) selesai
    setTimeout(() => window.dispatchEvent(new Event("resize")), 250);
  };
  return (
    <button
      type="button"
      onClick={ubah}
      aria-label="Ciutkan atau lebarkan menu"
      title="Ciutkan / lebarkan menu"
      className="grid size-7 flex-none place-items-center rounded-md text-[#7a859b] hover:bg-[#f2f5f9] hover:text-navy"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="sb-panah">
        <path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

const KUNCI_SIDEBAR = "avera_sidebar"; // sama dengan skrip di app/layout.tsx
