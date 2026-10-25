"use client";

import { useEffect } from "react";

// Tandai <body> selama halaman cetak terbuka (sidebar disembunyikan, lebar = area cetak).
// Memakai efek, bukan :has(), karena Next.js menyimpan halaman sebelumnya secara tersembunyi;
// efek dilepas saat halaman ditinggalkan sehingga tanda tidak ikut ke halaman lain.
export function ModeCetak() {
  useEffect(() => {
    document.body.classList.add("mode-cetak");
    return () => document.body.classList.remove("mode-cetak");
  }, []);
  return null;
}
