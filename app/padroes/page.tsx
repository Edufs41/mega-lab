import type { Metadata } from "next";
import { getDraws } from "@/lib/data";
import { calibrate } from "@/lib/patterns";
import { PatternScorer } from "@/components/pattern-scorer";
import { NumberGenerator } from "@/components/number-generator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Padrões",
  description:
    "Avaliador de jogos da Mega-Sena por paridade, soma, cobertura espacial, sequências, repetição e share — com calibration no histórico completo.",
};

const AXES = [
  { name: "Paridade", weight: 18, desc: "Equilíbrio pares × ímpares (3×3 pontua cheio; 6×0 ou 0×6 zeram)." },
  { name: "Faixa de soma", weight: 14, desc: "Soma dentro da faixa central teórica (p15–p85 ≈ 140–226); decai linearmente fora dela." },
  { name: "Cobertura espacial", weight: 24, desc: "Espalhamento no volante 6×10: linhas, colunas, quadrantes e décadas sem concentração." },
  { name: "Sequências", weight: 16, desc: "Penaliza sequências óbvias (1-2-3-4-5-6, 10-20-30…) e blocos consecutivos longos." },
  { name: "Repetição", weight: 8, desc: "Leve penalidade para repetir as 6 dezenas do concurso anterior (nunca acontece na prática, mas o eixo existe)." },
  { name: "Share", weight: 20, desc: "Penaliza combinações populares (todas ≤ 31, múltiplas de 5, simétrias): se ganhar, a fatia do prêmio tende a ser maior." },
];

export default function PadroesPage() {
  const draws = getDraws();
  const cal = calibrate(draws);
  const previous = draws[draws.length - 1].numbers;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Padrões</h1>
          <Badge variant="secondary">Score 0–100 · heurístico</Badge>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Avalie um jogo de 6 dezenas e veja como ele se compara ao perfil dos{" "}
          <span className="font-medium text-foreground">3.099 sorteios reais</span>. O score não
          aumenta sua chance de acertar — ela é sempre 1/50.063.860 — mas favorece jogos
          “equilibrados” (o tipo que historicamente saiu) e menos jogados (maior fatia de
          prêmio se houver acertamento). Quer um jogo pronto para levar à lotérica? Gere com o
          gerador abaixo.
        </p>
      </div>

      <NumberGenerator previous={previous} />

      <PatternScorer />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Os 6 eixos</CardTitle>
            <CardDescription>Pesos somados = 100 pontos. Todos determinísticos e auditáveis.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {AXES.map((a) => (
              <div key={a.name} className="flex gap-2">
                <span className="w-14 shrink-0 font-semibold tabular-nums text-muted-foreground">
                  {a.weight} pts
                </span>
                <div>
                  <p className="font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{a.desc}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Calibração no histórico</CardTitle>
            <CardDescription>
              O mesmo score aplicado aos 3.099 concursos reais.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm tabular-nums">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Mediana dos sorteios reais</p>
                <p className="font-semibold">{cal.median}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Média</p>
                <p className="font-semibold">{cal.mean.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Mínimo histórico</p>
                <p className="font-semibold">{cal.min}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Máximo histórico</p>
                <p className="font-semibold">{cal.max}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Sorteios com score ≥ 60</p>
                <p className="font-semibold">{(cal.ge60 * 100).toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Sorteios com score ≥ 70</p>
                <p className="font-semibold">{(cal.ge70 * 100).toFixed(1)}%</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Leitura: sorteios reais pontuam alto em média porque o motor premia o perfil
              típico (soma central, paridade 3×3, espalhamento). Jogos “estranhos” (sequências,
              tudo em uma linha, só datas de aniversário) pontuam baixo — e, de fato, são
              sub-representados no histórico.
            </p>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">
        Honestidade estatística: nenhum eixo deste motor altera a probabilidade de um jogo.
        O único que melhora algo é <em>share</em> — e só o valor esperado condicional (fatia
        do prêmio), nunca a chance de acertar. Detalhes e limitações em{" "}
        <span className="underline">/metodologia</span>.
      </p>
    </div>
  );
}
