"use client";

import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, XAxis, YAxis,
} from "recharts";

import { WARNA_GRAFIK as WARNA } from "@/lib/laporan";

// Grafik laporan bergaya grafik Excel di PDF sumber (warna tema Office: biru tua, oranye, hijau).
// Tanpa animasi agar langsung lengkap saat dicetak ke PDF.

const fmt = (n: number) => n.toLocaleString("id-ID");
const huruf = { fontSize: 12, fill: "#404040", fontFamily: "inherit" };

function Bingkai({ judul, tinggi, children }: { judul?: string; tinggi: number; children: React.ReactElement }) {
  return (
    <figure className="m-0 grid gap-1 border border-[#bfbfbf] bg-white px-3 pt-2 pb-1">
      {judul && <figcaption className="text-center text-[14px] font-semibold text-[#404040]">{judul}</figcaption>}
      <div style={{ height: tinggi }}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </figure>
  );
}

// Label sumbu X dipecah per kata agar nama panjang tetap terbaca
function TickBertingkat({ x, y, payload, lebar = 110 }: { x?: number; y?: number; payload?: { value: string }; lebar?: number }) {
  const kata = String(payload?.value ?? "").split(" ");
  const baris: string[] = [];
  const maks = Math.max(8, Math.floor(lebar / 7));
  for (const k of kata) {
    const akhir = baris[baris.length - 1];
    if (akhir && (akhir + " " + k).length <= maks) baris[baris.length - 1] = akhir + " " + k;
    else baris.push(k);
  }
  return (
    <text x={x} y={(y ?? 0) + 4} textAnchor="middle" {...huruf} fontSize={11}>
      {baris.slice(0, 4).map((b, i) => <tspan key={i} x={x} dy={i ? 13 : 9}>{b}</tspan>)}
    </text>
  );
}

// Batang tegak satu warna dengan angka di atas batang (tren tahunan, 5 posko terendah/tertinggi)
export function GrafikBatang({ judul, data, warna, satuan, tinggi = 260, legenda, lebarLabel = 110 }: {
  judul?: string; data: { nama: string; nilai: number }[]; warna: string; satuan: string; tinggi?: number; legenda?: string; lebarLabel?: number;
}) {
  return (
    <Bingkai judul={judul} tinggi={tinggi}>
      <BarChart data={data} margin={{ top: 22, right: 12, left: 4, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke="#d9d9d9" />
        <XAxis dataKey="nama" interval={0} height={62} tickLine={false} axisLine={{ stroke: "#bfbfbf" }}
          tick={<TickBertingkat lebar={lebarLabel} />} />
        <YAxis tickFormatter={fmt} tick={huruf} width={56} tickLine={false} axisLine={false}
          label={{ value: satuan, angle: -90, position: "insideLeft", style: { ...huruf, fontSize: 11, textAnchor: "middle" } }} />
        <Bar dataKey="nilai" name={legenda ?? satuan} fill={warna} maxBarSize={72} isAnimationActive={false}>
          <LabelList dataKey="nilai" position="top" formatter={(v) => fmt(Number(v))} style={huruf} />
        </Bar>
        {legenda && <Legend verticalAlign="bottom" iconType="square" wrapperStyle={{ fontSize: 12 }} />}
      </BarChart>
    </Bingkai>
  );
}

// Garis jumlah pemanfaat harian; tanggal Hari-H & puncak diberi kotak oranye seperti di PDF sumber
function TickHarian({ x, y, payload, sorot }: { x?: number; y?: number; payload?: { value: string }; sorot: Map<string, string> }) {
  const v = String(payload?.value ?? "");
  const [tgl, ...sisa] = v.split(" ");
  const s = sorot.get(v);
  return (
    <g>
      {s && <rect x={(x ?? 0) - 24} y={(y ?? 0) + 2} width={48} height={34} fill="none" stroke={WARNA.oranye} strokeWidth={2.5} />}
      <text x={x} y={(y ?? 0) + 4} textAnchor="middle" {...huruf} fontSize={10.5}>
        <tspan x={x} dy={10}>{tgl} {sisa[0]}</tspan>
        <tspan x={x} dy={12}>{sisa.slice(1).join(" ")}</tspan>
      </text>
      {s && <text x={x} y={(y ?? 0) + 54} textAnchor="middle" fill={WARNA.oranye} fontSize={13} fontWeight={700}>{s}</text>}
    </g>
  );
}

export function GrafikGarisHarian({ data, tinggi = 330 }: { data: { tgl: string; jumlah: number; sorot?: string }[]; tinggi?: number }) {
  const sorot = new Map(data.filter((d) => d.sorot).map((d) => [d.tgl, d.sorot!]));
  return (
    <Bingkai tinggi={tinggi}>
      <LineChart data={data} margin={{ top: 26, right: 26, left: 4, bottom: 8 }}>
        <CartesianGrid stroke="#d9d9d9" />
        <XAxis dataKey="tgl" interval={0} height={64} tickLine={false} axisLine={{ stroke: "#bfbfbf" }} tick={<TickHarian sorot={sorot} />} />
        <YAxis tickFormatter={fmt} tick={huruf} width={58} tickLine={false} axisLine={false}
          label={{ value: "orang", angle: -90, position: "insideLeft", style: { ...huruf, fontSize: 11, textAnchor: "middle" } }} />
        <Line dataKey="jumlah" name="Jumlah pemanfaat harian (orang)" stroke={WARNA.biru} strokeWidth={2.5} dot={false} isAnimationActive={false}>
          <LabelList dataKey="jumlah" position="top" offset={10} formatter={(v) => fmt(Number(v))} style={huruf} />
        </Line>
        <Legend verticalAlign="bottom" align="right" iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
      </LineChart>
    </Bingkai>
  );
}

// Batang mendatar bertumpuk per tahun (pemanfaat posko yang sama sejak tahun pertama)
export function GrafikTumpukTahun({ judul, data, tahun, tinggi = 330 }: { judul: string; data: Record<string, string | number>[]; tahun: number[]; tinggi?: number }) {
  const warna = [WARNA.biru, WARNA.oranye, WARNA.hijauTua, WARNA.hijau];
  return (
    <Bingkai judul={judul} tinggi={tinggi}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#d9d9d9" />
        <XAxis type="number" tickFormatter={fmt} tick={huruf} tickLine={false} axisLine={false}
          label={{ value: "orang", position: "insideBottomRight", offset: -2, style: { ...huruf, fontSize: 11 } }} />
        <YAxis type="category" dataKey="nama" width={250} tick={{ ...huruf, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
        {tahun.map((t, i) => <Bar key={t} dataKey={String(t)} name={String(t)} stackId="a" fill={warna[i % warna.length]} barSize={11} isAnimationActive={false} />)}
        <Legend verticalAlign="bottom" iconType="square" wrapperStyle={{ fontSize: 12 }} />
      </BarChart>
    </Bingkai>
  );
}

// Pria vs wanita: dua batang tegak berdampingan (CLAUDE.md aturan tampilan no. 6), legenda di kanan
export function GrafikPriaWanita({ pria, wanita, tinggi = 230 }: { pria: number; wanita: number; tinggi?: number }) {
  const data = [{ k: "Pemanfaat (orang)", Pria: pria, Wanita: wanita }];
  return (
    <Bingkai tinggi={tinggi}>
      <BarChart data={data} margin={{ top: 22, right: 8, left: 0, bottom: 4 }} barGap={0}>
        <CartesianGrid vertical={false} stroke="#d9d9d9" />
        <XAxis dataKey="k" tick={huruf} tickLine={false} axisLine={{ stroke: "#bfbfbf" }} />
        <YAxis tickFormatter={fmt} tick={huruf} width={48} tickLine={false} axisLine={false} />
        {([["Pria", WARNA.biru], ["Wanita", WARNA.oranye]] as const).map(([k, w]) => (
          <Bar key={k} dataKey={k} fill={w} maxBarSize={90} isAnimationActive={false}>
            <Cell fill={w} />
            <LabelList dataKey={k} position="top" formatter={(v) => fmt(Number(v))} style={huruf} />
          </Bar>
        ))}
        <Legend layout="vertical" verticalAlign="middle" align="right" iconType="square" wrapperStyle={{ fontSize: 12, paddingLeft: 12 }} />
      </BarChart>
    </Bingkai>
  );
}
