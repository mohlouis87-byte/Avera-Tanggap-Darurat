"use client";

import {
  Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const fmt = (n: number) => n.toLocaleString("id-ID");
const ringkas = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} rb` : String(n));

// Pemanfaat per hari (orang), Hari-H ditandai garis
export function GrafikHarian({ data, labelHariH }: { data: { label: string; tgl: string; jumlah: number }[]; labelHariH?: string }) {
  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#eef1f5" />
          <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" tickLine={false} axisLine={{ stroke: "#e3e7ef" }} />
          <YAxis tickFormatter={ringkas} tick={{ fontSize: 10 }} width={44} tickLine={false} axisLine={false}
            label={{ value: "orang", angle: -90, position: "insideLeft", fontSize: 10, fill: "#6b7487" }} />
          <Tooltip
            formatter={(v) => [`${fmt(Number(v))} orang`, "Pemanfaat"]}
            labelFormatter={(l, p) => `${l} · ${p?.[0]?.payload?.tgl ?? ""}`}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          {labelHariH && <ReferenceLine x={labelHariH} stroke="#f39c12" strokeDasharray="3 3" label={{ value: "Hari-H", fontSize: 10, fill: "#b36b00", position: "top" }} />}
          <Bar dataKey="jumlah" fill="#2f6fe4" radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Tren Mudik: pemanfaat (orang, batang) & jumlah lokasi posko (posko, garis)
export function GrafikTren({ data }: { data: { tahun: number; pemanfaat: number; lokasi: number }[] }) {
  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#eef1f5" />
          <XAxis dataKey="tahun" tick={{ fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#e3e7ef" }} />
          <YAxis yAxisId="o" tickFormatter={ringkas} tick={{ fontSize: 10 }} width={44} tickLine={false} axisLine={false}
            label={{ value: "orang", angle: -90, position: "insideLeft", fontSize: 10, fill: "#6b7487" }} />
          <YAxis yAxisId="p" orientation="right" tick={{ fontSize: 10 }} width={36} tickLine={false} axisLine={false}
            label={{ value: "posko", angle: 90, position: "insideRight", fontSize: 10, fill: "#6b7487" }} />
          <Tooltip
            formatter={(v, nama) => (nama === "Pemanfaat" ? [`${fmt(Number(v))} orang`, nama] : [`${fmt(Number(v))} posko`, nama])}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar yAxisId="o" dataKey="pemanfaat" name="Pemanfaat" fill="#2f6fe4" radius={[3, 3, 0, 0]} maxBarSize={48} />
          <Line yAxisId="p" dataKey="lokasi" name="Lokasi posko" stroke="#f39c12" strokeWidth={2} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
