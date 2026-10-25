"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const fmt = (n: number) => n.toLocaleString("id-ID");
const ringkas = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} rb` : String(n));
const WARNA_TAHUN = ["#b8c7ea", "#6f8fcf", "#1f3f99"];

// Pemanfaat 14 titik yang sama 2024–2026 (orang), batang mendatar per titik
export function GrafikTitik({ data, tahun }: { data: Record<string, string | number>[]; tahun: number[] }) {
  return (
    <div className="w-full" style={{ height: Math.max(320, data.length * 34 + 60) }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} stroke="#eef1f5" />
          <XAxis type="number" tickFormatter={ringkas} tick={{ fontSize: 10 }} tickLine={false} axisLine={false}
            label={{ value: "orang", position: "insideBottomRight", offset: -2, fontSize: 10, fill: "#6b7487" }} />
          <YAxis type="category" dataKey="nama" width={170} tick={{ fontSize: 10.5 }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v, n) => [`${fmt(Number(v))} orang`, n]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {tahun.map((t, i) => <Bar key={t} dataKey={String(t)} name={String(t)} fill={WARNA_TAHUN[i % WARNA_TAHUN.length]} radius={[0, 3, 3, 0]} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 5 tertinggi & 5 terendah (orang)
export function GrafikUjung({ data }: { data: { nama: string; jumlah: number; kelompok: "tinggi" | "rendah" }[] }) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="#eef1f5" />
          <XAxis type="number" tickFormatter={ringkas} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="nama" width={170} tick={{ fontSize: 10.5 }} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => [`${fmt(Number(v))} orang`, "Pemanfaat"]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
          <Bar dataKey="jumlah" radius={[0, 3, 3, 0]} shape={(p: unknown) => {
            const { x, y, width, height, payload } = p as { x: number; y: number; width: number; height: number; payload: { kelompok: string } };
            return <rect x={x} y={y} width={Math.max(0, width)} height={height} rx={3} fill={payload.kelompok === "tinggi" ? "#2f6fe4" : "#f0a020"} />;
          }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
