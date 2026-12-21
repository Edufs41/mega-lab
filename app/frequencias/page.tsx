import type { Metadata } from "next";
import { getDraws, fmtNum, fmtP } from "@/lib/data";
import {
  frequencies,
  currentDelays,
  allGaps,
  chiSquareUniform,
  chiSquareParity,
  quantile,
} from "@/lib/stats";
import { sumDistribution } from "@/lib/probability";
import { FrequencyChart, ParityChart } from "@/components/charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Frequências",
  description:
    "Frequência das 60 dezenas no histórico, atrasos atuais, χ² de uniformidade e paridade observada vs. hipergeométrica.",
};

export default function FrequenciasPage() {
  const draws = getDraws();
  const n = draws.length;
  const freq = frequencies(draws);
  const delays = currentDelays(draws);
  const gaps = allGaps(draws);

  const expected = (n * 6) / 60;
  const maxFreq = Math.max(...freq.slice(1));
  const minFreq = Math.min(...freq.slice(1));
  const maxDelay = Math.max(...delays.slice(1));
  const medianGap = quantile(gaps, 0.5);
  const p90Gap = quantile(gaps, 0.9);

  const chiU = chiSquareUniform(draws);
  const chiP = chiSquareParity(draws);

  const parityData = Array.from({ length: 7 }, (_, k) => ({
    k: `${k}ímpar${k === 1 ? "" : "es"}`,
    observado: (chiP.observed[k] / n) * 100,
    teorico: (chiP.expected[k] / n) * 100,
  }));

  const freqData = Array.from({ length: 60 }, (_, i) => ({
    dezena: String(i + 1).padStart(2, "0"),
    vezes: freq[i + 1],
  }));

  // ranking para destaques
  const ranked = freq
    .slice(1)
    .map((c, i) => ({ dezena: i + 1, count: c }))
    .sort((a, b) => b.count - a.count || a.dezena - b.dezena);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Frequências</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Como cada dezena se comportou em {fmtNum(n)} concursos ({fmtNum(n * 6)} sorteios de
          dezenas). Em um mundo perfeitamente uniforme, cada dezena apareceria{" "}
          <span className="font-medium text-foreground">{expected.toFixed(1)} vezes</span>.
          Desvios são esperados amostralmente — e não tornam nenhuma dezena “devidora” de
          aparecer: sorteios são independentes.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>χ² de uniformidade</CardTitle>
            <CardDescription>Dezenas equiprováveis (gl = 59).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm tabular-nums">
            <p className="font-semibold">χ² = {chiU.chi2.toFixed(2)}</p>
            <p className="text-muted-foreground">p-valor = {fmtP(chiU.p)}</p>
            <p className="text-xs text-muted-foreground">
              {chiU.p < 0.05
                ? "Desvio significativo: o conjunto não é perfeitamente uniforme (limitação do equipamento, não “sorteio viciado”)."
                : "Desvio compatível com uniformidade."}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>χ² de paridade</CardTitle>
            <CardDescription>Ímpares por sorteio vs. hipergeométrico (gl = 6).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm tabular-nums">
            <p className="font-semibold">χ² = {chiP.chi2.toFixed(2)}</p>
            <p className="text-muted-foreground">p-valor = {fmtP(chiP.p)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Intervalos entre aparições</CardTitle>
            <CardDescription>Todos os gaps das 60 dezenas.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm tabular-nums">
            <p className="font-semibold">Mediana: {medianGap} concursos</p>
            <p className="text-muted-foreground">p90: {p90Gap} concursos</p>
            <p className="text-xs text-muted-foreground">
              Um atraso alto só diz que a dezena não saiu há X concursos — não aumenta sua chance
              no próximo.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Frequência por dezena</CardTitle>
          <CardDescription>
            Mais: {ranked[0].dezena.toString().padStart(2, "0")} ({maxFreq}×) · Menos:{" "}
            {ranked[ranked.length - 1].dezena.toString().padStart(2, "0")} ({minFreq}×) · Linha
            tracejada = expectativa uniforme.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FrequencyChart data={freqData} expected={expected} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Paridade por sorteio</CardTitle>
            <CardDescription>
              Observado (histórico) vs. teórico (hipergeométrico com 30 ímpares / 30 pares).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ParityChart data={parityData} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ranking de frequência</CardTitle>
            <CardDescription>
              Todas as 60 dezenas ordenadas por aparições (empates por número).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-2 py-2 text-left font-medium text-muted-foreground">#</th>
                    <th className="px-2 py-2 text-left font-medium text-muted-foreground">Dezena</th>
                    <th className="px-2 py-2 text-right font-medium text-muted-foreground">Aparições</th>
                    <th className="px-2 py-2 text-right font-medium text-muted-foreground">Atraso atual</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((r, i) => (
                    <tr key={r.dezena} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="px-2 py-1 tabular-nums text-muted-foreground">{i + 1}</td>
                      <td className="px-2 py-1 font-medium tabular-nums">
                        {String(r.dezena).padStart(2, "0")}
                      </td>
                      <td className="px-2 py-1 text-right tabular-nums">{r.count}</td>
                      <td className="px-2 py-1 text-right tabular-nums text-muted-foreground">
                        {delays[r.dezena]}
                        {delays[r.dezena] === maxDelay && <Badge variant="secondary">máx</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">
        Soma de referência para contexto: média teórica das somas de 6 dezenas ≈{" "}
        {sumDistribution().mean.toFixed(1)}. Nenhuma análise desta página muda a probabilidade
        de um jogo simples: 1/50.063.860.
      </p>
    </div>
  );
}
