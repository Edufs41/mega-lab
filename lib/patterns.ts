/**
 * Motor heurístico de avaliação de padrões (Mega-Sena, volante 6×10).
 *
 * IMPORTANTE (honestidade estatística): nenhum heurístico aqui aumenta a
 * probabilidade de acertar o concurso — todo jogo de 6 dezenas tem exatamente
 * 1/50.063.860 de chance. O que o score faz de legítimo:
 *   1. Equilíbrio/estética: favorece jogos "equilibrados" (paridade, soma,
 *      distribuição espacial), que são o tipo que historicamente saiu;
 *   2. Share: penaliza combinações populares (todas ≤ 31, múltiplas de 5,
 *      simétrias) — se você ganhar com um jogo menos jogado, a fatia do
 *      prêmio tende a ser maior. Este é o único eixo que melhora o valor
 *      esperado condicional, não a chance de ganhar;
 *   3. Educação: o breakdown por eixo mostra por que um padrão é raro.
 *
 * Calibration: os pesos abaixo foram verificados contra os 3.099 concursos
 * históricos (tests/patterns.test.ts): o score mediano dos sorteios reais
 * fica alto (~75+) e jogos patológicos (1-2-3-4-5-6, linha inteira, etc.)
 * pontuam baixo.
 */

import { coords, drawStats, type Draw } from "./stats";
import { sumDistribution } from "./probability";

export interface AxisScore {
  axis: string;
  label: string;
  points: number; // obtido
  max: number; // peso do eixo
  note: string;
}

export interface PatternScore {
  score: number; // 0–100
  verdict: string;
  flags: string[]; // avisos legíveis
  breakdown: AxisScore[];
}

export interface PatternContext {
  /** Dezenas do concurso anterior (para o eixo de repetição). */
  previous?: number[];
  /** Histórico para faixas de soma/paridade (opcional; senão usa teoria). */
  history?: Draw[];
}

const WEIGHTS = {
  parity: 18,
  sumBand: 14,
  space: 24,
  sequences: 16,
  repeat: 8,
  share: 20,
} as const;

const AXIS_LABELS: Record<keyof typeof WEIGHTS, string> = {
  parity: "Paridade (pares × ímpares)",
  sumBand: "Soma na faixa central",
  space: "Cobertura espacial (linhas/colunas/quadrantes/dezadas)",
  sequences: "Sequências óbvias",
  repeat: "Repetição do concurso anterior",
  share: "Combinações populares (share)",
};

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/**
 * Avalia um jogo de 6 dezenas (1..60, sem repetição) e devolve score 0–100
 * com breakdown por eixo. Determinístico; sem dependência de rede.
 */
export function scoreGame(numbers: number[], ctx: PatternContext = {}): PatternScore {
  if (numbers.length !== 6 || new Set(numbers).size !== 6 || numbers.some((n) => n < 1 || n > 60)) {
    throw new Error("scoreGame: exatamente 6 dezenas distintas em 1..60");
  }
  const s = [...numbers].sort((a, b) => a - b);
  const st = drawStats({ contest: 0, date: "", numbers: s });

  // ---- 1. Paridade -------------------------------------------------------
  // f = 1 quando 3×3; decai linearmente até 0 em 6×0/0×6.
  const parityF = clamp01(1 - Math.abs(st.odds - 3) / 3);

  // ---- 2. Soma na faixa central ------------------------------------------
  const { band } = sumDistribution();
  const lo = band[0];
  const hi = band[1];
  let sumF: number;
  if (st.sum >= lo && st.sum <= hi) sumF = 1;
  else {
    const dist = st.sum < lo ? lo - st.sum : st.sum - hi;
    sumF = clamp01(1 - dist / 45); // decai em ~45 pontos fora da faixa
  }

  // ---- 3. Cobertura espacial ----------------------------------------------
  const rowCount = new Array(6).fill(0);
  const colCount = new Array(10).fill(0);
  const quadCount = new Array(4).fill(0); // (linha<3 ? 0 : 2) + (col<5 ? 0 : 1)
  for (const n of s) {
    const { row, col } = coords(n);
    rowCount[row]++;
    colCount[col - 1]++;
    quadCount[(row < 3 ? 0 : 2) + (col <= 5 ? 0 : 1)]++;
  }
  const crowded = rowCount.filter((c) => c >= 3).length + colCount.filter((c) => c >= 3).length;
  const crowdingPenalty = Math.min(0.6, crowded * 0.25); // até -60% do eixo
  const quadUsed = quadCount.filter((c) => c > 0).length;
  const quadF = (quadUsed - 1) / 3; // 1 quadrante → 0; 4 → 1
  const decUsed = st.decades.filter((c) => c > 0).length;
  const decF = decUsed >= 4 ? 1 : decUsed === 3 ? 0.6 : decUsed === 2 ? 0.2 : 0;
  const spaceF = clamp01(0.4 * quadF + 0.2 * decF + 0.4 * (1 - crowdingPenalty));

  // ---- 4. Sequências óbvias ------------------------------------------------
  // maxRun 1–2 → 1; 3 → 0.5; 4 → 0.2; ≥5 → 0.
  const seqF = st.maxRun <= 2 ? 1 : st.maxRun === 3 ? 0.5 : st.maxRun === 4 ? 0.2 : 0;

  // ---- 5. Repetição do anterior --------------------------------------------
  let repF = 1; // sem contexto: neutro
  let repeated = 0;
  if (ctx.previous && ctx.previous.length === 6) {
    repeated = s.filter((n) => ctx.previous!.includes(n)).length;
    repF = repeated <= 2 ? 1 : repeated === 3 ? 0.5 : 0.1;
  }

  // ---- 6. Share (combinações populares) ------------------------------------
  let shareF = 1;
  const shareFlags: string[] = [];
  const allLow = s.every((n) => n <= 31);
  if (allLow) {
    shareF -= 0.55; // "aniversário-like": todos ≤ 31 são jogados por muitos
    shareFlags.push("Todas as dezenas ≤ 31 (padrão de datas de aniversário — muito jogado)");
  }
  const mult5 = s.filter((n) => n % 5 === 0).length;
  if (mult5 >= 3) {
    shareF -= 0.3;
    shareFlags.push(`${mult5} múltiplas de 5 (padrão visível no volante)`);
  }
  // simetria horizontal no volante: pares espelhados (c + c' = 11 em ambas)
  const mirrored = s.filter((n) => coords(n).col >= 6 && s.some((m) => m !== n && coords(m).col === 11 - coords(n).col && coords(m).row === coords(n).row)).length;
  if (mirrored >= 2) {
    shareF -= 0.2;
    shareFlags.push("Pares espelhados no volante (padrão simétrico chamativo)");
  }
  shareF = clamp01(shareF);

  const axes: [keyof typeof WEIGHTS, number, string][] = [
    ["parity", parityF, `${st.odds} ímpar(es) / ${st.evens} par(es)`],
    ["sumBand", sumF, `soma ${st.sum} (faixa central teórica ${lo}–${hi})`],
    ["space", spaceF, `${quadUsed}/4 quadrantes, ${decUsed}/6 décadas, ${crowded} linha(s)/coluna(s) com 3+`],
    ["sequences", seqF, `maior sequência consecutiva: ${st.maxRun}`],
    ["repeat", repF, ctx.previous ? `${repeated} dezena(s) repetida(s) do anterior` : "sem referência"],
    ["share", shareF, shareFlags.length ? shareFlags.join("; ") : "sem padrões populares"],
  ];

  const breakdown: AxisScore[] = axes.map(([key, f, note]) => ({
    axis: key,
    label: AXIS_LABELS[key],
    points: Math.round(WEIGHTS[key] * f * 10) / 10,
    max: WEIGHTS[key],
    note,
  }));

  const score = Math.round(breakdown.reduce((t, a) => t + a.points, 0));

  const flags: string[] = [];
  if (st.maxRun >= 4) flags.push(`Sequência longa: ${s.filter((_, i) => i > 0 && s[i] - s[i - 1] === 1).length} consecutivos (raro no histórico)`);
  if (rowCount.some((c) => c >= 4) || colCount.some((c) => c >= 4)) flags.push("Concentração forte em uma linha ou coluna do volante");
  if (quadUsed <= 1) flags.push("Dezenas concentradas em um único quadrante");
  if (allLow) flags.push("Jogo 'popular': todas ≤ 31");
  if (st.odds === 0 || st.odds === 6) flags.push("Paridade extrema (todos pares ou todos ímpares)");

  const verdict =
    score >= 75 ? "Equilibrado" : score >= 55 ? "Aceitável" : score >= 35 ? "Questionável" : "Padrão extremo — evite";

  return { score, verdict, flags, breakdown };
}

/**
 * Calibração: pontua o histórico completo e devolve estatísticas do score.
 * Uso em /metodologia e nos testes de aceitação.
 */
export function calibrate(history: Draw[]): {
  scores: number[];
  median: number;
  mean: number;
  min: number;
  max: number;
  ge60: number; // fraction com score ≥ 60
  ge70: number;
} {
  const sorted = [...history].sort((a, b) => a.contest - b.contest);
  const scores: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const prev = i > 0 ? sorted[i - 1].numbers : undefined;
    scores.push(scoreGame(sorted[i].numbers, { previous: prev }).score);
  }
  const asc = [...scores].sort((a, b) => a - b);
  const median = asc[Math.floor(asc.length / 2)];
  const mean = scores.reduce((t, x) => t + x, 0) / scores.length;
  return {
    scores,
    median,
    mean,
    min: asc[0],
    max: asc[asc.length - 1],
    ge60: scores.filter((x) => x >= 60).length / scores.length,
    ge70: scores.filter((x) => x >= 70).length / scores.length,
  };
}