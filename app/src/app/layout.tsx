import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Poppins } from "next/font/google";
import { Header, AreaPengguna, AreaPenggunaMemuat } from "@/components/shell/header";
import { Sidebar, SidebarKerangka } from "@/components/shell/sidebar";
import { LABEL } from "@/lib/label";
import { sesiSaya } from "@/lib/sesi";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: LABEL.produk, template: `%s · ${LABEL.produk}` },
  description: `${LABEL.produkResmi} — ${LABEL.instansi}`,
};

// Versi HP belum dikerjakan (fokus desktop sampai disetujui pimpinan, 26 Okt 2026):
// HP membuka tampilan desktop apa adanya (lebar 1280px, diperkecil agar muat), bisa dicubit untuk zoom.
// Untuk versi HP nanti: hapus ekspor ini (Next.js kembali ke width=device-width).
export const viewport: Viewport = { width: 1280, initialScale: undefined };

// Kerangka (header, sidebar) dirender statis; bagian yang membaca sesi menyusul di balik <Suspense>.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: atribut data-sidebar dipasang skrip di bawah sebelum React aktif
    <html lang="id" className={`${poppins.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Pulihkan mode sidebar (ciut / hover) sebelum halaman tampil (tanpa kedip) */}
        <script dangerouslySetInnerHTML={{ __html: `try{var m=localStorage.getItem("avera_sidebar");if(m==="ciut"||m==="hover")document.documentElement.dataset.sidebar=m}catch(e){}` }} />
      </head>
      <body className="min-h-screen">
        <Header>
          <Suspense fallback={<AreaPenggunaMemuat />}>
            <AreaPengguna />
          </Suspense>
        </Header>
        <div className="grid items-start min-[901px]:grid-cols-[220px_minmax(0,1fr)]">
          <Suspense fallback={<SidebarKerangka />}>
            <SidebarSesi />
          </Suspense>
          <main className="min-w-0 px-4 pt-[18px] pb-10">
            <Suspense fallback={<p className="text-xs text-muted">Memuat…</p>}>{children}</Suspense>
          </main>
        </div>
      </body>
    </html>
  );
}

async function SidebarSesi() {
  const sesi = await sesiSaya();
  return <Sidebar peran={sesi.peran} label={sesi.peran === "operator" ? sesi.unit?.nama : undefined} />;
}
