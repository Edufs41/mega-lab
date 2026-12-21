import type { Metadata } from "next";
import { getMeta, getDraws, fmtNum, fmtDate, fmtP } from "@/lib/data";
import { chiSquareUniform, chiSquareParity } from "@/lib/stats";
import { expectedHVL } from "@/lib/probability";
import { calibrate } from "@/lib/patterns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Metodologia",
  description:
    "Fontes de dados, definições estatísticas, motor de padrões e limitações do Mega Lab — leitura recomendada antes de usar o app.",
};

export default function MetodologiaPage() {
  const meta = getMeta();
  const draws = getDraws();
  const chiU = chiSquareUniform(draws);
  const chiP = chiSquareParity(draws);
  const hvl = expectedHVL();
  const cal = calibrate(draws);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Metodologia</h1>
          <Badge variant="secondary">Leia antes de confiar nos números</Badge>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Como o Mega Lab gera dados, o que cada métrica significa e — principalmente — o que
          ela <strong>não</strong> significa.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>1. Fonte dos dados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <span className="font-medium text-foreground">Histórico completo:</span> lista de
              resultados pública da Caixa (todos os concursos, dezenas e datas). Arquivo{" "}
              <code className="text-xs">data/draws.json</code> commitado no repositório.
            </li>
            <li>
              <span className="font-medium text-foreground">Enriquecimento:</span> API da Caixa
              (prêmios por faixa, acumulou, cidade/UF dos ganhadores, concurso especial) — usada
              apenas nos últimos 30 concursos e em todas as Viradas, por limitação da API.
              Arquivo <code className="text-xs">data/enriched.json</code>.
            </li>
            <li>
              <span className="font-medium text-foreground">Metadados:</span>{" "}
              <code className="text-xs">data/meta.json</code> (última atualização, próximo
              concurso e estimativas de prêmio).
            </li>
          </ul>
          <p>
            O app <strong>não chama a API da Caixa em runtime</strong> (o navegador sofre bloqueio
            de CORS); a atualização é offline, via GitHub Action.
          </p>
          <p className="text-xs">
            Última atualização: {fmtDate(meta.updatedAt.slice(0, 10))} ·{" "}
            {fmtNum(meta.drawsCount)} concursos · {fmtNum(meta.enrichedCount)} enriquecidos ·{" "}
            {fmtNum(meta.viradaCount)} Viradas.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Atualização automática</CardTitle>
          <CardDescription>GitHub Action agenda o pipeline após os sorteios.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1 pl-4">
            <li>Sorteios ocorrem ter/qui/sáb; o action roda ~21h30 (horário de Brasília) após cada um.</li>
            <li>Job extra em 31/12–01/01 para capturar a Virada e o próximo concurso especial.</li>
            <li>Pipeline: <code className="text-xs">ingest</code> (lista de resultados) →{" "}
              <code className="text-xs">enrich</code> (API da Caixa) →{" "}
              <code className="text-xs">report</code> (fixtures de validação) → commit dos JSONs → deploy na Vercel.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Métricas e definições</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="space-y-2">
            <p>
              <span className="font-medium text-foreground">Volante 6×10:</span> as 60 casas em
              linhas de 10 (linha 1 = 01–10 … linha 6 = 51–60). Pares geométricos usam{" "}
              <em>coordenadas (linha, coluna)</em>, nunca diferenças numéricas:
            </p>
            <ul className="list-disc space-y-1 pl-4 text-xs">
              <li><span className="font-medium text-foreground">H (horizontal):</span> mesma linha, colunas adjacentes (ex.: 07–08).</li>
              <li><span className="font-medium text-foreground">V (vertical):</span> mesma coluna, linhas adjacentes (ex.: 07–17).</li>
              <li><span className="font-medium text-foreground">L (lateral):</span> diagonal, linha e coluna adjacentes (ex.: 07–16, 07–18).</li>
            </ul>
            <p className="text-xs">
              Sob uniformidade, por concurso: H ≈ {hvl.h.toFixed(3)}, V ≈ {hvl.v.toFixed(3)}, L ≈{" "}
              {hvl.l.toFixed(3)} (de C(60,2) = 1.770 pares: 54 H, 50 V, 90 L).
            </p>
          </div>
          <div className="space-y-1">
            <p>
              <span className="font-medium text-foreground">Paridade:</span> nº de ímpares em 6
              de 60 (30 ímpares/30 pares) segue hipergeométrica; 3×3 é o modo (≈ 35%).
            </p>
            <p>
              <span className="font-medium text-foreground">Soma:</span> média teórica ≈ 183,
              desvio ≈ 40,6; faixa central p15–p85 ≈ 140–226.
            </p>
            <p>
              <span className="font-medium text-foreground">χ² de uniformidade:</span> compara
              frequências observadas das 60 dezenas com a expectativa uniforme (gl = 59).{" "}
              Atual: χ² = {chiU.chi2.toFixed(2)}, p = {fmtP(chiU.p)}.
            </p>
            <p>
              <span className="font-medium text-foreground">χ² de paridade:</span> idem para o
              número de ímpares por sorteio (gl = 6). Atual: χ² = {chiP.chi2.toFixed(2)}, p ={" "}
              {fmtP(chiP.p)}.
            </p>
            <p>
              <span className="font-medium text-foreground">Atraso (delay):</span> concursos
              desde a última aparição da dezena. É descritivo — não implica “dever” de sair.
            </p>
            <p>
              <span className="font-medium text-foreground">Virada:</span> data 31/12 e ano ≥
              2009 (heurística de data; o indicador oficial “concurso especial” da API confirma
              os mesmos concursos). A API informa a apuração como 01/01 do ano seguinte em alguns
              casos — guardamos ambas as datas.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. Motor de padrões (score 0–100)</CardTitle>
          <CardDescription>Determinístico, auditável e calibrado no histórico.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Seis eixos com pesos fixos (paridade 18, faixa de soma 14, espaço 24, sequências 16,
            repetição 8, share 20 = 100). Calibration atual nos {fmtNum(draws.length)} concursos:
            mediana {cal.median}, média {cal.mean.toFixed(1)}, mínimo {cal.min}, máximo {cal.max};{" "}
            {(cal.ge70 * 100).toFixed(1)}% dos sorteios pontuam ≥ 70.
          </p>
          <p>
            O que o score faz de legítimo: mede <em>equilíbrio/estética</em> (o perfil que
            historicamente saiu) e <em>share</em> (penaliza combinações populares, aumentando a
            fatia de prêmio condicional ao acertamento). O que não faz: prever o próximo sorteio.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>5. Limitações — leia isto</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <span className="font-medium text-foreground">Independência:</span> sorteios são
              independentes. Nenhum histórico, atraso ou χ² altera a chance de um jogo: sempre
              1/50.063.860 (sena), 1/154.518 (quina), 1/2.332 (quadra) para jogo simples.
            </li>
            <li>
              <span className="font-medium text-foreground">Desvio ≠ vício:</span> um χ²
              significativo mede a aderência do conjunto ao modelo uniforme; não torna nenhuma
              dezena “mais provável” no próximo sorteio.
            </li>
            <li>
              <span className="font-medium text-foreground">Enriquecimento parcial:</span> só os
              últimos 30 concursos + Viradas têm prêmios/ganhadores detalhados (limite da API
              pública). O resto do histórico tem apenas dezenas e datas.
            </li>
            <li>
              <span className="font-medium text-foreground">Estimativas:</span> valores do
              próximo concurso vêm da API da Caixa e são estimativas; o oficial é publicado no
              edital.
            </li>
            <li>
              <span className="font-medium text-foreground">Educational:</span> este app é um
              laboratório de estatística descritiva/inferencial/educativa. Nada aqui é advice de
              aposta ou garantia de retorno.
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>6. Stack e reprodutibilidade</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1 pl-4 text-xs">
            <li>Next.js 15 (App Router) + TypeScript + Tailwind v4 + shadcn/ui + Recharts + TanStack Table v9.</li>
            <li>Motor estatístico em <code>lib/</code> (stats, probability, patterns) — funções puras, sem rede.</li>
            <li>Testes com Vitest cobrindo o motor e os fixtures de dados (<code>npm test</code>).</li>
            <li>Deploy na Vercel; dados estáticos commitados — o build não depende de nenhuma API externa.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
