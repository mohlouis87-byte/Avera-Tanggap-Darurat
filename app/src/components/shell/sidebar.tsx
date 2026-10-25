"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
      <div className="sb-teks hidden px-2.5 pt-0.5 pb-2 text-[10px] font-semibold uppercase tracking-widest text-muted min-[901px]:block">
        Menu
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
      <div className="mt-auto hidden gap-2.5 min-[901px]:grid">
        <p className="sb-teks mx-1.5 my-0 border-t border-line pt-3 text-[11px] text-muted">
          {!peran ? null : peran === "publik" ? (
            "Menu bergembok perlu akun. Untuk sementara Depo, Sarpras, dan Mudik & Nataru bisa dilihat (total unit saja)."
          ) : (
            <>
              Masuk sebagai <b>{label ?? PERAN_LABEL[peran]}</b>
            </>
          )}
        </p>
        <KontrolSidebar />
      </div>
    </aside>
  );
}

// Kontrol sidebar ala Supabase (layar lebar saja): Selalu terbuka | Ikon saja | Buka saat kursor di atas.
// Mode disimpan di <html data-sidebar> + localStorage; skrip kecil di app/layout.tsx memasangnya
// sebelum halaman tampil agar tidak berkedip. Tampilan tiap mode diatur di globals.css.
type ModeSidebar = "lebar" | "ciut" | "hover";
const MODE: [ModeSidebar, string][] = [
  ["lebar", "Selalu terbuka"],
  ["ciut", "Ikon saja"],
  ["hover", "Buka saat kursor di atas"],
];
const KUNCI_SIDEBAR = "avera_sidebar"; // sama dengan skrip di app/layout.tsx

function KontrolSidebar() {
  const [buka, setBuka] = useState<{ kiri: number; bawah: number; mode: ModeSidebar } | null>(null);
  const tombol = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !panel.current?.contains(e.target as Node) && !tombol.current?.contains(e.target as Node)) setBuka(null);
    };
    document.addEventListener("pointerdown", tutup);
    document.addEventListener("keydown", tutup);
    return () => { document.removeEventListener("pointerdown", tutup); document.removeEventListener("keydown", tutup); };
  }, [buka]);

  const bukaPanel = () => {
    if (buka) return setBuka(null);
    const r = tombol.current!.getBoundingClientRect();
    const mode = (document.documentElement.dataset.sidebar as ModeSidebar | undefined) ?? "lebar";
    // posisi tetap (fixed) agar tidak terpotong oleh sidebar yang bisa digulir
    setBuka({ kiri: r.left, bawah: window.innerHeight - r.top + 6, mode });
  };

  const pilih = (mode: ModeSidebar) => {
    const html = document.documentElement;
    const lama = html.getAttribute("data-sidebar") ?? "lebar";
    if (mode === "lebar") html.removeAttribute("data-sidebar");
    else html.setAttribute("data-sidebar", mode);
    try { localStorage.setItem(KUNCI_SIDEBAR, mode); } catch {}
    setBuka(null);
    // lebar isi halaman berubah bila pindah dari/ke "Selalu terbuka": peta Leaflet menyesuaikan setelah animasi (0.2s)
    if ((lama === "lebar") !== (mode === "lebar")) setTimeout(() => window.dispatchEvent(new Event("resize")), 250);
  };

  return (
    <div className="sb-kontrol flex px-1.5">
      <button
        ref={tombol}
        type="button"
        onClick={bukaPanel}
        aria-label="Kontrol sidebar"
        aria-expanded={Boolean(buka)}
        title="Kontrol sidebar"
        className={`grid size-8 place-items-center rounded-md border border-line text-[#7a859b] hover:bg-[#f2f5f9] hover:text-navy ${buka ? "bg-[#f2f5f9] text-navy" : ""}`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M9 4v16" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>
      {buka && (
        <div
          ref={panel}
          role="menu"
          aria-label="Kontrol sidebar"
          style={{ left: buka.kiri, bottom: buka.bawah }}
          className="fixed z-50 grid w-[230px] gap-0.5 rounded-xl border border-line bg-card p-1.5 text-[12.5px] shadow-[0_12px_32px_rgba(15,42,95,0.18)]"
        >
          <span className="border-b border-line px-2.5 pt-1 pb-2 text-[11.5px] text-muted">Kontrol sidebar</span>
          {MODE.map(([m, l]) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={buka.mode === m}
              onClick={() => pilih(m)}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left hover:bg-[#f2f5f9] ${buka.mode === m ? "font-semibold text-navy" : "text-[#3a4458]"}`}
            >
              <i className={`inline-block size-1.5 flex-none rounded-full ${buka.mode === m ? "bg-navy" : "bg-transparent"}`} />
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
