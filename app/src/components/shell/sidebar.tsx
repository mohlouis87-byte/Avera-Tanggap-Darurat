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
      <div className="hidden px-2.5 pt-0.5 pb-2 text-[10px] font-semibold uppercase tracking-widest text-muted min-[901px]:block">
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
            title={!gembok ? undefined : boleh ? "Tampilan publik: total unit saja" : "Pilih akun untuk membuka"}
            className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-medium min-[901px]:py-2.5
              ${on ? "bg-navy text-white" : boleh ? "text-[#3a4458] hover:bg-[#f2f5f9] hover:text-navy" : "text-[#9aa3b5] hover:bg-[#f7f8fb]"}`}
          >
            <IkonMenu id={m.id} className={`flex-none ${on ? "text-white" : "text-[#7a859b]"}`} />
            <span>{m.label}</span>
            {gembok && <IkonGembok className={`ml-auto ${on ? "text-white/70" : "text-[#b4bccb]"}`} />}
          </Link>
        );
      })}
      <p className="mx-1.5 mt-auto hidden border-t border-line pt-3 text-[11px] text-muted min-[901px]:block">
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
