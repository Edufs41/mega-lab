import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getDraws,
  getContest,
  getEnrichedContest,
  fmtDate,
  fmtNum,
  fmtBrl,
  fmtNumbers,
} from "@/lib/data";
import { drawStats, isVirada } from "@/lib/stats";
import { sumDistribution } from "@/lib/probability";
import { Volante } from "@/components/volante";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  params: Promise<{ n: string }>;
}

export async function generateStaticParams() {
  return getDraws().map((d) => ({ n: String(d.contest) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { n } = await params;
  const contest = Number(n);
  const d = getContest(contest);
  if (!d) return { title: "Concurso não encontrado" };
  return {
    title: `Concurso ${d.contest}`,
    description: `Detalhes do concurso ${d.contest} da Mega-Sena (${fmtDate(d.date)}): dezenas sorteadas, soma, paridade e pares geométricos.`,
  };
}

export default async function ContestPage({ params }: Props) {
  const { n } = await params;
  const contest = Number(n);
  const d = getContest(contest);
  if (!d) notFound();

  const st = drawStats(d);
  const enriched = getEnrichedContest(contest);
  const virada = isVirada(d);
  const draws = getDraws();
  const idx = draws.findIndex((x) => x.contest === contest);
  const prev = idx > 0 ? draws[idx - 1] : null;
  const next = idx < draws.length - 1 ? draws[idx + 1] : null;
  const sumDist = sumDistribution();

  const inBand = st.sum >= sumDist.band[0] && st.sum <= sumDist.band[1];
  const gapFromMean = Math.abs(st.sum - sumDist.mean) / sumDist.sd;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Concurso {fmtNum(contest)}
          </h1>
          <Badge variant="outline">{fmtDate(d.date)}</Badge>
          {virada && <Badge>Mega da Virada</Badge>}
          {enriched?.special && !virada && <Badge variant="secondary">Concurso especial</Badge>}
          {enriched?.accumulated && <Badge variant="secondary">Acumulou</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          Soma {st.sum} · {st.odds} ímpar{st.odds !== 1 && "es"} / {st.evens} par{st.evens !== 1 && "es"} ·
          {" "}{st.h}H {st.v}V {st.l}L
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>Dezenas sorteadas</CardTitle>
            <CardDescription>
              {fmtNumbers(d.numbers)} · destaque no volante 6×10
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Volante numbers={d.numbers} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Perfil do sorteio</CardTitle>
            <CardDescription>
              Média teórica da soma ≈ {sumDist.mean.toFixed(1)} (desvio {sumDist.sd.toFixed(1)})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <Stat label="Soma" value={String(st.sum)} note={inBand ? "na faixa central (p15–p85)" : `${gapFromMean.toFixed(1)} desvios da média`} />
              <Stat label="Ímpares × pares" value={`${st.odds}×${st.evens}`} />
              <Stat label="Primos" value={String(st.primes)} />
              <Stat label="Fibonacci" value={String(st.fib)} />
              <Stat label="Múltiplos de 3" value={String(st.mult3)} />
              <Stat label="Dezenas 1–31" value={String(st.low)} note="mais jogadas por datas de aniversário" />
              <Stat label="Maior sequência" value={String(st.maxRun)} />
              <Stat label="Pares H/V/L" value={`${st.h}/${st.v}/${st.l}`} />
            </div>
            <p className="text-xs text-muted-foreground">
              Cada jogo de 6 dezenas tem sempre 1 chance em 50.063.860 — o perfil acima descreve
              o passado, não altera o próximo sorteio.
            </p>
          </CardContent>
        </Card>
      </div>

      {enriched && (
        <Card>
          <CardHeader>
            <CardTitle>Prêmios e ganhadores</CardTitle>
            <CardDescription>
              Dados da API da Caixa · apuração informada como {fmtDate(enriched.apiDate)}
              {enriched.apiNumbers.length === 6 &&
                JSON.stringify(enriched.apiNumbers) === JSON.stringify(d.numbers)
                  ? " · dezenas confirmadas"
                  : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ul className="space-y-1 text-sm">
              {enriched.prizes.map((p, i) =>
                p ? (
                  <li key={i} className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-muted-foreground">{p.description}</span>
                    <span className="tabular-nums">
                      {p.winners} {p.winners === 1 ? "ganhador" : "ganhadores"} · {fmtBrl(p.value)}
                    </span>
                  </li>
                ) : null
              )}
            </ul>
            {enriched.winners.length > 0 && (
              <div className="text-xs text-muted-foreground">
                {enriched.winners.map((w) => `${w.city}/${w.uf}`).join(" · ")}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {prev ? (
          <Link href={`/concursos/${prev.contest}`} className="text-sm underline underline-offset-2">
            ← Concurso {prev.contest} ({fmtDate(prev.date)})
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">Primeiro concurso da Mega-Sena</span>
        )}
        <span className="ml-auto" />
        {next ? (
          <Link href={`/concursos/${next.contest}`} className="text-sm underline underline-offset-2">
            Concurso {next.contest} ({fmtDate(next.date)}) →
          </Link>
        ) : (
          <span className="text-sm text-muted-foreground">Último concurso carregado</span>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
      {note && <p className="text-[10px] text-muted-foreground">{note}</p>}
    </div>
  );
}
