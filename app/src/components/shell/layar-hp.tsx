import { LABEL } from "@/lib/label";

// Tampilan HP ditutup sementara (keputusan 26 Okt 2026): fokus ke versi desktop sampai disetujui pimpinan.
// Layar ini hanya muncul di lebar < 768px (lihat ".layar-hp" di globals.css); header & isi halaman disembunyikan.
// Untuk membuka lagi versi HP: hapus <LayarHp /> di app/layout.tsx dan aturan ".layar-hp" di globals.css.
export function LayarHp() {
  return (
    <div className="layar-hp min-h-screen place-content-center gap-5 bg-navy px-6 py-10 text-center text-white">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-orange">
        <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2 3 6v6c0 5 3.8 8.7 9 10 5.2-1.3 9-5 9-10V6z" fill="#0f2a5f" />
          <path d="M11 7h2v4h4v2h-4v4h-2v-4H7v-2h4z" fill="#fff" />
        </svg>
      </span>
      <div className="grid gap-1">
        <b className="text-[18px] tracking-wide">{LABEL.produk}</b>
        <span className="text-[12px] opacity-80">{LABEL.instansi}</span>
      </div>
      <div className="mx-auto grid max-w-[320px] gap-2 rounded-2xl bg-white/10 px-5 py-5">
        <span className="mx-auto rounded-full border border-orange/45 bg-orange/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#ffd28a]">
          Sedang dikembangkan
        </span>
        <p className="m-0 text-[15px] font-semibold">Versi HP sedang disiapkan</p>
        <p className="m-0 text-[13px] leading-relaxed opacity-85">
          Untuk saat ini, silakan buka {LABEL.produk} dari laptop atau komputer.
        </p>
      </div>
      <span className="text-[11px] opacity-60">{LABEL.produkResmi}</span>
    </div>
  );
}
