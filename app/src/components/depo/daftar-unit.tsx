"use client";

import Link from "next/link";
import { useState } from "react";

export type ItemUnit = { id: string; nama: string; unit: number; perluCek: number };

// Daftar unit kerja di kiri halaman Depo, dengan pencarian.
export function DaftarUnit({ items, aktif, href }: { items: ItemUnit[]; aktif: string; href: Record<string, string> }) {
  const [q, setQ] = useState("");
  const tampil = items.filter((x) => !q || x.nama.toLowerCase().includes(q.toLowerCase()));
  return (
    <aside className="panel grid content-start gap-2 p-3 min-[1101px]:sticky min-[1101px]:top-[calc(var(--hdr)+12px)] min-[1101px]:max-h-[calc(100vh-var(--hdr)-24px)]">
      <label className="fg">
        <span className="sr-only">Cari unit kerja</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari unit kerja…" type="search" />
      </label>
      <nav aria-label="Unit kerja" className="grid max-h-[320px] gap-0.5 overflow-auto min-[1101px]:max-h-none">
        {tampil.map((x) => {
          const on = x.id === aktif;
          return (
            <Link
              key={x.id}
              href={href[x.id]}
              aria-current={on ? "page" : undefined}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] no-underline ${on ? "bg-navy text-white" : "text-[#3a4458] hover:bg-[#f2f5f9]"}`}
            >
              <span className={`size-1.5 flex-none rounded-full ${x.perluCek ? "bg-mid" : on ? "bg-white/60" : "bg-[#8fa6d6]"}`} title={x.perluCek ? `${x.perluCek} baris perlu cek` : undefined} />
              <span className="min-w-0 flex-1 truncate">{x.nama}</span>
              <small className={`tnum ${on ? "text-white/80" : "text-muted"}`}>{x.unit.toLocaleString("id-ID")} unit</small>
            </Link>
          );
        })}
        {!tampil.length && <p className="m-0 px-2 py-3 text-xs text-muted">Tidak ada unit kerja yang cocok.</p>}
      </nav>
    </aside>
  );
}
