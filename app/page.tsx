import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Volante } from "@/components/volante";
import { SumHistogram, FrequencyChart } from "@/components/charts";
import { NumberGenerator } from "@/components/number-generator";
import { getDraws, getMeta, getPrize, fmtDate, fmtNum, fmtBrl, fmtP } from "@/lib/data";
import { drawStats, chiSquareUniform, frequencies } from "@/lib/stats";
import { sumDistribution, expectedHVL } from "@/lib/probability";

export default function HomePage() {
  const draws = getDraws();
  const meta = getMeta();
  const last = draws[draws.length - 1];
  const lastStats = drawStats(last);
  const chi = chiSquareUniform(draws);
  const hvlTheory = expectedHVL();

  // médias observadas de H/V/L em todo o histórico
  let hObs = 0, vObs = 0, lObs = 0;
  for (const d of draws) {
    const st = drawStats(d);
    hObs += st.h;
    vObs += st.v;
    lObs += st.l;
  }
  const n = draws.length;

  // histograma de soma (bins de 10)
  const bins: { x: number; count: number }[] = [];
  for (let b = 20; b <= 340; b += 10) bins.push({ x: b, count: 0 });
  for (const d of draws) {
    const s = d.numbers.reduce((t, x) => t + x, 0);
    const idx = Math.min(bins.length - 1, Math.max(0, Math.floor((s - 20) / 10)));
    bins[idx].count++;
  }
  const sumDist = sumDistribution();

  // frequências
  const freq = frequencies(draws);
  const freqData = Array.from({ length: 60 }, (_, i) => ({
    dezena: String(i + 1).padStart(2, "0"),
    vezes: freq[i + 1],
  }));
  const sortedFreq = freq.slice(1).sort((a, b) => b - a);
  const expectedPerNumber = (n * 6) / 60;

  const lastPrize = getPrize(last.contest, 1);

  const pages = [
    { href: "/concursos", title: "Concursos", desc: "Tabela navegável de todos os sorteios: busca, ordenação e detalhes por concurso." },
    { href: "/frequencias", title: "Frequências", desc: "Aparições por dezena, atrasos atuais, χ² de uniformidade e paridade." },
    { href: "/mega-da-virada", title: "Mega da Virada", desc: "Os 17 concursos de 31/12 (desde 2009): prêmios, acumulados e padrões." },
    { href: "/padroes", title: "Padrões", desc: "Avaliador de jogos (0–100) por paridade, soma, espaço, sequências e share." },
    { href: "/metodologia", title: "Metodologia", desc: "Fontes de dados, definições, testes estatísticos e limitações — leia antes." },
  ];

  return (
    <div className="space-y-8">
      {/* hero */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Mega Lab</h1>
          <Badge variant="secondary">Estatística, não previsão</Badge>
          <Badge variant="outline">{fmtNum(meta.drawsCount)} concursos</Badge>
          <Badge variant="outline">{meta.viradaCount} Viradas</Badge>
        </div>
        <p className="max-w-2xl text-muted-foreground">
          Histórico completo da Mega-Sena com análises estatísticas honestas. Nenhum padrão
          prevê o próximo sorteio — cada jogo de 6 dezenas tem exatamente{" "}
          <span className="font-medium text-foreground">1 chance em 50.063.860</span>. O que
          este app faz: mostra o que já aconteceu, mede desvios do esperado e educa sobre
          probabilidade.
        </p>
      </section>

      {/* gerador de jogos */}
      <section>
        <NumberGenerator previous={last.numbers} />
      </section>

      {/* cards principais */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Próximo concurso</CardTitle>
            <CardDescription>
              {meta.nextContest
                ? `Concurso ${meta.nextContest.number} · ${meta.nextContest.date}`
                : "Sem previsão de próximo concurso"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {meta.nextContest?.estimatedValue != null && (
              <p className="text-2xl font-bold tabular-nums">{fmtBrl(meta.nextContest.estimatedValue)}</p>
            )}
            {meta.nextContest?.specialEstimate != null && (
              <p className="text-xs text-muted-foreground">
                Estimativa especial (Virada): {fmtBrl(meta.nextContest.specialEstimate)}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Valores estimados pela API da Caixa; o oficial é publicado no edital do concurso.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Último concurso</CardTitle>
            <CardDescription>
              Concurso {last.contest} · {fmtDate(last.date)}
              {lastPrize && ` · Sena: ${fmtBrl(lastPrize.value)} (${lastPrize.winners} ${lastPrize.winners === 1 ? "ganhador" : "ganhadores"})`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Volante numbers={last.numbers} />
            <div className="grid grid-cols-3 gap-2 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Soma</p>
                <p className="font-semibold tabular-nums">{lastStats.sum}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Ímpares/Par</p>
                <p className="font-semibold tabular-nums">{lastStats.odds}×{lastStats.evens}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">H/V/L</p>
                <p className="font-semibold tabular-nums">{lastStats.h}/{lastStats.v}/{lastStats.l}</p>
              </div>
            </div>
            <Link href={`/concursos/${last.contest}`} className="text-xs underline underline-offset-2">
              Ver detalhes do concurso {last.contest}
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Uniformidade das dezenas (χ²)</CardTitle>
            <CardDescription>
              Teste de aderência ao modelo “todas as dezenas equiprováveis”.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-xs text-muted-foreground">χ² (gl = 59)</p>
                <p className="font-semibold tabular-nums">{chi.chi2.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">p-valor</p>
                <p className="font-semibold tabular-nums">{fmtP(chi.p)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Esperado/dezena</p>
                <p className="font-semibold tabular-nums">{expectedPerNumber.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Concursos</p>
                <p className="font-semibold tabular-nums">{fmtNum(n)}</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Um desvio statisticamente significativo não torna nenhuma dezena “mais provável”
              no próximo sorteio — sorteios são independentes. Mas é um sinal de que o
              equipamento físico não é perfeitamente uniforme.
            </p>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2 lg:col-span-2">
          <CardHeader>
            <CardTitle>Pares geométricos H/V/L (médias por concurso)</CardTitle>
            <CardDescription>
              Observado no histórico vs. esperado pelo modelo uniforme no volante 6×10.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-2 text-sm">
              {[
                { label: "H (horizontal)", obs: hObs / n, exp: hvlTheory.h },
                { label: "V (vertical)", obs: vObs / n, exp: hvlTheory.v },
                { label: "L (lateral)", obs: lObs / n, exp: hvlTheory.l },
                { label: "Total", obs: (hObs + vObs + lObs) / n, exp: hvlTheory.total },
              ].map((r) => (
                <div key={r.label}>
                  <p className="text-xs text-muted-foreground">{r.label}</p>
                  <p className="font-semibold tabular-nums">{r.obs.toFixed(3)}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">teórico: {r.exp.toFixed(3)}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dezenas mais e menos frequentes</CardTitle>
            <CardDescription>Histórico completo ({fmtNum(n)} concursos).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Mais frequentes</p>
                <ul className="space-y-0.5 tabular-nums">
                  {sortedFreq.slice(0, 5).map((c, i) => (
                    <li key={i} className="flex justify-between">
                      <span>{String(sortedFreq.indexOf(c) + 1).padStart(2, "0")}</span>
                      <span className="text-muted-foreground">{c}×</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Menos frequentes</p>
                <ul className="space-y-0.5 tabular-nums">
                  {sortedFreq.slice(-5).reverse().map((c, i) => (
                    <li key={i} className="flex justify-between">
                      <span>{String(60 - i).padStart(2, "0")}</span>
                      <span className="text-muted-foreground">{c}×</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Link href="/frequencias" className="mt-2 inline-block text-xs underline underline-offset-2">
              Ver todas as 60 dezenas e atrasos →
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* gráficos */}
      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Distribuição da soma das dezenas</CardTitle>
            <CardDescription>
              Média teórica {sumDist.mean.toFixed(1)} · desvio {sumDist.sd.toFixed(1)} · faixa central{" "}
              {sumDist.band[0]}–{sumDist.band[1]} (p15–p85).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SumHistogram bins={bins} mean={sumDist.mean} band={sumDist.band} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Frequência por dezena</CardTitle>
            <CardDescription>
              Linha tracejada = expectativa uniforme ({expectedPerNumber.toFixed(1)} aparições).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FrequencyChart data={freqData} expected={expectedPerNumber} />
          </CardContent>
        </Card>
      </section>

      {/* navegação rápida */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pages.map((p) => (
          <Link key={p.href} href={p.href} className="group rounded-xl border p-4 transition-colors hover:bg-muted/40">
            <p className="font-medium">{p.title} →</p>
            <p className="mt-1 text-xs text-muted-foreground">{p.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
