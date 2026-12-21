"use client";

import React, { useMemo, useState } from "react";
import { scoreGame, type PatternScore } from "@/lib/patterns";
import { getDraws } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Volante } from "@/components/volante";

function parseNumbers(input: string): number[] | null {
  const nums = (input.match(/\d+/g) ?? []).map(Number);
  if (nums.length !== 6) return null;
  if (new Set(nums).size !== 6) return null;
  if (nums.some((n) => n < 1 || n > 60)) return null;
  return [...nums].sort((a, b) => a - b);
}

export function PatternScorer() {
  const previous = useMemo(() => {
    const draws = getDraws();
    return draws[draws.length - 1].numbers;
  }, []);

  const [input, setInput] = useState("");
  const [result, setResult] = useState<PatternScore | null>(null);
  const [error, setError] = useState<string | null>(null);

  function evaluate() {
    const nums = parseNumbers(input);
    if (!nums) {
      setError("Digite exatamente 6 dezenas distintas entre 01 e 60.");
      setResult(null);
      return;
    }
    setError(null);
    try {
      setResult(scoreGame(nums, { previous }));
    } catch {
      setError("Não foi possível avaliar esse jogo.");
      setResult(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") evaluate();
          }}
          placeholder="Ex.: 04 08 15 16 23 42"
          className="h-8 flex-1 rounded-lg border bg-background px-3 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Dezenas do jogo (6 dezenas, separadas por espaço)"
        />
        <Button onClick={evaluate}>Avaliar jogo</Button>
      </div>

      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      {result && (
        <div className="space-y-4 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Volante numbers={parseNumbers(input) ?? []} className="w-64 shrink-0" />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-3xl font-bold tabular-nums">{result.score}</span>
                <span className="text-xs text-muted-foreground">/100</span>
                <Badge variant="secondary">{result.verdict}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Score de equilíbrio/estética + share. Não altera a chance de acertar
                (sempre 1/50.063.860 por jogo simples).
              </p>
            </div>
          </div>

          {result.flags.length > 0 && (
            <ul className="space-y-1 text-sm">
              {result.flags.map((f, i) => (
                <li key={i} className="flex gap-2 text-muted-foreground">
                  <span aria-hidden>⚠</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-2">
            {result.breakdown.map((ax) => (
              <div key={ax.axis} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium">{ax.label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {ax.points.toFixed(1)} / {ax.max}
                  </span>
                </div>
                <Progress value={(ax.points / ax.max) * 100} aria-label={`${ax.label}: ${ax.points} de ${ax.max} pontos`} />
                <p className="text-xs text-muted-foreground">{ax.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
