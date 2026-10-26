"use client";

import { useEffect, useRef, useState } from "react";

// Pratinjau laporan di halaman Laporan: tiap halaman 16:9 (16in × 9in) diperkecil selebar kolom isi,
// sehingga tampilannya sama dengan PDF tanpa geser ke samping.
export function Pratinjau({ children }: { children: React.ReactNode }) {
  const wadah = useRef<HTMLDivElement>(null);
  const [skala, setSkala] = useState(0.6);
  useEffect(() => {
    const el = wadah.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSkala(Math.min(1, e.contentRect.width / 1536)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    // min-w-0 + overflow-hidden: lebar wadah mengikuti kolom, bukan lebar halaman (agar skala tidak ikut membesar)
    <div ref={wadah} className="pratinjau grid min-w-0 gap-3 overflow-hidden" style={{ "--skala": skala } as React.CSSProperties}>
      {children}
    </div>
  );
}
