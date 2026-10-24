import type { IdMenu } from "@/lib/menu";

// Ikon menu dari prototipe Konsep 3.5.
const JALUR: Record<IdMenu, React.ReactNode> = {
  beranda: (
    <>
      <path d="M3 11 12 4l9 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M5 10v10h14V10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  depo: (
    <>
      <path d="M3 10 12 4l9 6v10H3z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 20v-6h8v6" fill="none" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  sarpras: (
    <>
      <rect x="3" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  peminjaman: (
    <path d="M4 8h12l-3-3M20 16H8l3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  ),
  kegiatan: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  laporan: (
    <>
      <path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 12h7M9 16h7" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  log: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  cek: (
    <>
      <path d="M12 3 2 20h20z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 10v4M12 17v.5" stroke="currentColor" strokeWidth="2" />
    </>
  ),
};

export function IkonMenu({ id, className }: { id: IdMenu; className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {JALUR[id]}
    </svg>
  );
}

export function IkonGembok({ className }: { className?: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
