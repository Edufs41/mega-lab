import type { Metadata } from "next";
import Link from "next/link";
import { getViradas, getEnrichedContest, getMeta, fmtDate, fmtNum, fmtBrl, fmtNumbers } from "@/lib/data";
import { drawStats } from "@/lib/stats";
import { Volante } from "@/components/volante";
import { ViradaPrizeChart } from "@/components/charts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Mega da Virada",
  description:
    "Os 17 concursos de 31 de dezembro (desde 2009): prêmios sena, acumulados, ganhadores e padrões dos sorteios especiais.",
};

export default function ViradaPage() {
  const viradas = getViradas();
  const meta = getMeta();

  // enriquecimento por Virada (prêmios, ganhadores, acumulou)
  const enriched = viradas
    .map((d) => ({
      draw: d,
      info: getEnrichedContest(d.contest),
      stats: drawStats(d),
    }))
    .reverse(); // mais recente primeiro

  const senaValues = enriched
    .map((v) => v.info?.prizes[0]?.value)
    .filter((v): v is number => v != null);

  const totalWinners = enriched.reduce(
    (t, v) => t + (v.info?.prizes[0]?.winners ?? 0),
    0
  );

  const chartData = enriched
    .filter((v) => v.info?.prizes[0]?.value != null)
    .map((v) => ({
      ano: String(v.draw.date.slice(0, 4)),
      premio: v.info!.prizes[0]!.value,
    }));

  const last = enriched[0];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Mega da Virada</h1>
          <Badge>{fmtNum(viradas.length)} concursos</Badge>
          <Badge variant="outline">desde 2009</Badge>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          O concurso especial de 31 de dezembro tem prêmio <strong>não acumulável</strong>: se
          não houver ganhador na Sena, o valor desce para a Quina. É o maior prêmio anual da
          loteria. Regra de identificação: data 31/12 e ano ≥ 2009 (o primeiro concurso especial
          do gênero foi a Virada 2009).
        </p>
      </div>

      {last && (
        <Card>
          <CardHeader>
            <CardTitle>Última Virada — concurso {last.draw.contest}</CardTitle>
            <CardDescription>
              {fmtDate(last.draw.date)}
              {last.info?.prizes[0] &&
                ` · Sena: ${fmtBrl(last.info.prizes[0].value)} (${last.info.prizes[0].winners} ${last.info.prizes[0].winners === 1 ? "ganhador" : "ganhadores"})`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Volante numbers={last.draw.numbers} />
            <div className="grid grid-cols-3 gap-2 text-sm tabular-nums">
              <div>
                <p className="text-xs text-muted-foreground">Dezenas</p>
                <p className="font-semibold">{fmtNumbers(last.draw.numbers)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Soma</p>
                <p className="font-semibold">{last.stats.sum}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Ímpares × pares</p>
                <p className="font-semibold">{last.stats.odds}×{last.stats.evens}</p>
              </div>
            </div>
            <Link href={`/concursos/${last.draw.contest}`} className="text-xs underline underline-offset-2">
              Ver detalhes do concurso →
            </Link>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Prêmio Sena por Virada</CardTitle>
          <CardDescription>
            Valores de referência (API da Caixa). Viradas sem enriquecimento não entram no gráfico.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <ViradaPrizeChart data={chartData} />
          ) : (
            <p className="text-sm text-muted-foreground">Sem dados de prêmio enriquecidos.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Resumo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm tabular-nums">
            <p className="font-semibold">{fmtNum(viradas.length)} Viradas no histórico</p>
            {senaValues.length > 0 && (
              <p className="text-muted-foreground">
                Sena média: {fmtBrl(senaValues.reduce((t, v) => t + v, 0) / senaValues.length)}
              </p>
            )}
            <p className="text-muted-foreground">
              {fmtNum(totalWinners)} ganhadores na Sena em todas as Viradas
            </p>
            <p className="text-xs text-muted-foreground">
              Maior prêmio registrado: {senaValues.length > 0 ? fmtBrl(Math.max(...senaValues)) : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Próxima Virada</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {meta.nextContest?.specialEstimate != null ? (
              <>
                <p className="font-semibold tabular-nums">
                  Estimativa: {fmtBrl(meta.nextContest.specialEstimate)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Estimativa da API da Caixa para o concurso especial; o valor oficial sai no
                  edital. A próxima Virada é o sorteio de 31 de dezembro correspondente ao
                  próximo concurso.
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">Sem estimativa disponível.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Como ler</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p>
              A Virada não tem probabilidade diferente: continua sendo 1/50.063.860 por jogo
              simples. O que muda é o <em>tamanho do prêmio</em> e a regra de não acumulação.
            </p>
            <p>
              Ganhadores em uma Virada tendem a ser mais numerosos (prêmio grande atrai mais
              jogos), o que dilui o valor individual — por isso vale conferir o nº de
              ganhadores, não só o valor.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Todas as Viradas</CardTitle>
          <CardDescription>Doze anos de 31 de dezembro, mais recentes primeiro.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-2 py-2 text-left font-medium text-muted-foreground">Concurso</th>
                  <th className="px-2 py-2 text-left font-medium text-muted-foreground">Data</th>
                  <th className="px-2 py-2 text-left font-medium text-muted-foreground">Dezenas</th>
                  <th className="px-2 py-2 text-right font-medium text-muted-foreground">Soma</th>
                  <th className="px-2 py-2 text-right font-medium text-muted-foreground">Sena (ganhadores)</th>
                  <th className="px-2 py-2 text-left font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {enriched.map((v) => (
                  <tr key={v.draw.contest} className="border-b last:border-0 hover:bg-muted/40">
                    <td className="px-2 py-1.5 font-medium tabular-nums">{v.draw.contest}</td>
                    <td className="px-2 py-1.5 tabular-nums text-muted-foreground">
                      {fmtDate(v.draw.date)}
                    </td>
                    <td className="px-2 py-1.5 tabular-nums">{fmtNumbers(v.draw.numbers)}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{v.stats.sum}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {v.info?.prizes[0]
                        ? `${fmtBrl(v.info.prizes[0].value)} (${v.info.prizes[0].winners})`
                        : "—"}
                    </td>
                    <td className="px-2 py-1.5">
                      <Link href={`/concursos/${v.draw.contest}`} className="underline underline-offset-2">
                        detalhes
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
