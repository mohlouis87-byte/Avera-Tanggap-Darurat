import type { Metadata } from "next";
import { Suspense } from "react";
import { Poppins } from "next/font/google";
import { Header, AreaPengguna, AreaPenggunaMemuat } from "@/components/shell/header";
import { LayarHp } from "@/components/shell/layar-hp";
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

// Kerangka (header, sidebar) dirender statis; bagian yang membaca sesi menyusul di balik <Suspense>.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: atribut data-sidebar dipasang skrip di bawah sebelum React aktif
    <html lang="id" className={`${poppins.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Pulihkan pilihan sidebar diciutkan sebelum halaman tampil (tanpa kedip) */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("avera_sidebar")==="ciut")document.documentElement.dataset.sidebar="ciut"}catch(e){}` }} />
      </head>
      <body className="min-h-screen">
        <LayarHp />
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
