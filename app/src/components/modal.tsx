"use client";

import { useEffect, useRef } from "react";

// Kotak dialog sederhana berbasis <dialog> (Esc & klik latar menutup).
export function Modal({
  judul,
  buka,
  onTutup,
  children,
  lebar,
}: {
  judul: string;
  buka: boolean;
  onTutup: () => void;
  children: React.ReactNode;
  lebar?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) d.showModal();
    if (!buka && d.open) d.close();
  }, [buka]);

  return (
    <dialog
      ref={ref}
      className="modal"
      style={lebar ? { width: `min(${lebar}, calc(100vw - 32px))` } : undefined}
      aria-label={judul}
      onClose={onTutup}
      onClick={(e) => e.target === ref.current && onTutup()}
    >
      {buka && (
        <div className="grid gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="ttl">{judul}</h2>
            <button type="button" onClick={onTutup} aria-label="Tutup" className="cursor-pointer rounded-md px-2 text-lg leading-none text-muted hover:bg-bg">
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function PesanHasil({ pesan, ok }: { pesan: string | null; ok?: boolean }) {
  if (!pesan) return null;
  return (
    <p role={ok ? "status" : "alert"} className={`m-0 rounded-lg border px-3 py-2 text-xs ${ok ? "border-[#bfe3cc] bg-[#e3f5ea] text-[#17663a]" : "border-[#f1d39a] bg-[#fff3dc] text-[#7a4500]"}`}>
      {pesan}
    </p>
  );
}
