"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

/** Histograma da soma das 6 dezenas (eixo numérico; linhas = média e faixa teóricas). */
export function SumHistogram({
  bins,
  mean,
  band,
}: {
  bins: { x: number; count: number }[];
  mean: number;
  band: [number, number];
}) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={bins}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="x" type="number" domain={[20, 350]} tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
        <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
        <Tooltip
          formatter={(value) => [value, "Concursos"]}
          labelFormatter={(label) => `Soma ${label}`}
        />
        <Bar dataKey="count" fill="var(--chart-2)" radius={[2, 2, 0, 0]} />
        <ReferenceLine x={mean} stroke="var(--chart-4)" strokeDasharray="4 4" label={{ value: "média teórica", fontSize: 10, fill: "var(--chart-4)" }} />
        <ReferenceLine x={band[0]} stroke="var(--chart-1)" strokeDasharray="4 4" strokeOpacity={0.6} />
        <ReferenceLine x={band[1]} stroke="var(--chart-1)" strokeDasharray="4 4" strokeOpacity={0.6} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Prêmio sena de cada Virada (coluna por ano). */
export function ViradaPrizeChart({
  data,
}: {
  data: { ano: string; premio: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="ano" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
        <YAxis
          tick={{ fontSize: 10 }}
          stroke="var(--muted-foreground)"
          tickFormatter={(v: number) => `${(v / 1_000_000).toFixed(0)}M`}
        />
        <Tooltip
          formatter={(value) => [
            Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }),
            "Sena",
          ]}
          labelFormatter={(label) => `Virada ${label}`}
        />
        <Bar dataKey="premio" fill="var(--chart-1)" radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Frequência observada de cada dezena (60 barras) + linha de expectativa. */
export function FrequencyChart({
  data,
  expected,
}: {
  data: { dezena: string; vezes: number }[];
  expected: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="dezena" tick={{ fontSize: 8 }} interval={1} stroke="var(--muted-foreground)" />
        <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
        <Tooltip formatter={(value) => [value, "Aparições"]} />
        <Bar dataKey="vezes" fill="var(--chart-2)" radius={[2, 2, 0, 0]} />
        <ReferenceLine y={expected} stroke="var(--chart-4)" strokeDasharray="4 4" />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Paridade (nº de ímpares por sorteio): observado vs hipergeométrico teórico. */
export function ParityChart({
  data,
}: {
  data: { k: string; observado: number; teorico: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="k" tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
        <YAxis tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" />
        <Tooltip formatter={(value, name) => [`${Number(value).toFixed(1)}%`, name === "observado" ? "Observado" : "Teórico"]} />
        <Bar dataKey="observado" fill="var(--chart-2)" radius={[2, 2, 0, 0]} />
        <Bar dataKey="teorico" fill="var(--chart-1)" radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
