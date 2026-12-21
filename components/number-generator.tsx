"use client";

import React, { useState } from "react";
import { Dices, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Volante } from "@/components/volante";
import { generateGames, gamesStats, type GeneratedGame } from "@/lib/generator";
import { fmtNum, fmtBrl } from "@/lib/data";

const COUNTS = [1, 2, 3, 5, 10];

/** Seed não determinística a partir de entropia do navegador. */
function cryptoSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] >>> 0;
}

/**
 * Gerador de jogos da Mega-Sena com base no perfil estudado no app.
 * Recebe as dezenas do concurso anterior por prop (server component) para o
 * eixo de repetição do score — sem embutir o histórico no bundle cliente.
 */
export function NumberGenerator({ previous }: { previous?: number[] }) {
  const [mode, setMode] = useState<"balanced" | "random">("balanced");
  const [count, setCount] = useState(1);
  const [games, setGames] = useState<GeneratedGame[] | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  function generate() {
    setGames(generateGames({ count, mode, previous, seed: cryptoSeed() }));
  }

  function copy(i: number) {
    const g = games![i];
    const text = g.numbers.map((n) => String(n).padStart(2, "0")).join(" ");
    navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 2000);
  }

  const stats = games ? gamesStats(games.length) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Dices className="size-4" aria-hidden />
          Gerar números para jogar
        </CardTitle>
        <CardDescription>
          Gera jogos de 6 dezenas com base no perfil estudado no app. O gerador não
          aumenta a chance de um jogo — ela é sempre 1 em 50.063.860 — mas escolhe o
          jogo de maior score do motor (perfil histórico, menos jogado, maior fatia de
          prêmio se acertar) ou uma combinação aleatória uniforme.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* controles */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1 rounded-lg border p-0.5"
            role="group"
            aria-label="Modo de geração"
          >
            <Button
              size="xs"
              variant={mode === "balanced" ? "default" : "ghost"}
              onClick={() => setMode("balanced")}
              aria-pressed={mode === "balanced"}
            >
              Perfil histórico
            </Button>
            <Button
              size="xs"
              variant={mode === "random" ? "default" : "ghost"}
              onClick={() => setMode("random")}
              aria-pressed={mode === "random"}
            >
              Aleatório puro
            </Button>
          </div>
          <div className="flex items-center gap-1" role="group" aria-label="Quantidade de jogos">
            {COUNTS.map((c) => (
              <Button
                key={c}
                size="xs"
                variant={count === c ? "default" : "outline"}
                onClick={() => setCount(c)}
                aria-pressed={count === c}
              >
                {c === 1 ? "1 jogo" : `${c} jogos`}
              </Button>
            ))}
          </div>
          <Button onClick={generate} className="gap-2">
            <Dices className="size-4" aria-hidden />
            Gerar números
          </Button>
        </div>

        {/* honestidade */}
        <p className="text-xs text-muted-foreground">
          Mais chance só vem de mais jogos: o lote de{" "}
          <span className="font-medium">n</span> jogos tem{" "}
          <span className="font-medium tabular-nums">n × 1 em 50.063.860</span> de chance
          de sena (R$ 6 por jogo). O app não registra apostas — leve os números a uma
          lotérica ou ao app oficial da Caixa.
        </p>

        {/* resultados */}
        {games && stats && (
          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums">
              <Badge variant="secondary">
                {games.length} {games.length === 1 ? "jogo" : "jogos"}
              </Badge>
              <span className="text-muted-foreground">custo: {fmtBrl(stats.cost)}</span>
              <span className="text-muted-foreground">
                chance de sena: 1 em {fmtNum(stats.oneIn)}
              </span>
              <span className="text-muted-foreground">
                chance de quina (≥ 1 no lote): 1 em {fmtNum(Math.round(1 / stats.pQuina))}
              </span>
            </div>

            {games.map((g, i) => (
              <div key={i} className="space-y-2 rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5 tabular-nums">
                    {g.numbers.map((n) => (
                      <span
                        key={n}
                        className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground shadow-sm sm:size-10 sm:text-base"
                      >
                        {String(n).padStart(2, "0")}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">score {g.score}</Badge>
                    <Badge variant="secondary">{g.verdict}</Badge>
                    <Button size="xs" variant="outline" onClick={() => copy(i)}>
                      {copied === i ? (
                        <Check className="size-3.5" aria-hidden />
                      ) : (
                        <Copy className="size-3.5" aria-hidden />
                      )}
                      {copied === i ? "Copiado" : "Copiar"}
                    </Button>
                  </div>
                </div>
                <Volante numbers={g.numbers} className="w-full sm:w-64" />
              </div>
            ))}

            <p className="text-xs text-muted-foreground">
              O score mede equilíbrio/estética + share, não chance de acerto. Como o jogo
              se compara ao histórico dos 3.099 sorteios: em <span className="underline">/padroes</span>.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
