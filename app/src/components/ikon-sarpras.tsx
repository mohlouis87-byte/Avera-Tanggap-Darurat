import { IKON_BAWAAN } from "@/lib/ikon-data";

const UKURAN = {
  xs: "h-[17px] w-[26px]",
  sm: "h-[21px] w-[32px]",
  lg: "h-[30px] w-[46px]",
} as const;

// Ikon jenis peralatan & kendaraan. Jenis tanpa ikon (mis. jenis baru dari admin) = kotak garis putus-putus.
export function IkonSarpras({ ikon, ukuran = "sm" }: { ikon: string | null; ukuran?: keyof typeof UKURAN }) {
  const svg = ikon ? IKON_BAWAAN[ikon] : undefined;
  if (!svg) {
    return (
      <i
        title="Belum ada ikon"
        aria-hidden="true"
        className={`inline-block flex-none rounded-[5px] border border-dashed border-[#b4bccb] ${UKURAN[ukuran]}`}
      />
    );
  }
  // SVG statis dari ikon-data.ts (bukan masukan pengguna)
  return (
    <i
      aria-hidden="true"
      className={`inline-block flex-none leading-none [&_svg]:h-full [&_svg]:w-full ${UKURAN[ukuran]}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
