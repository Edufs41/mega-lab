/**
 * Análise combinatorial e probabilidade da Mega-Sena.
 *
 * Módulo puro: números exatos (bigint-safe via float64 para C(60,6)),
 * distribuições teóricas por DP e por hipergeométrica. Sem I/O.
 *
 * Referências de valor:
 *   - C(60,6) = 50.063.860 combinações possíveis.
 *   - Aposta simples (6 dezenas): R$ 6 por jogo (preço mínimo da Caixa).
 *   - Aposta com mais dezenas: cada combinação de 6 é um jogo; o custo
 *     escala linearmente com o número de combinações.
 */

import type { Draw } from "./stats";

/** Total de combinações de 6 dezenas em 60. */
export const TOTAL_COMBOS = 50_063_860;

/** Preço mínimo por aposta simples de 6 dezenas (R$). */
export const BET_PRICE = 6;

/** C(n, k) exato para n ≤ 60, k ≤ 12 (cabe em float64 com precisão inteira). */
export function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/**
 * P(exatamente k das 6 dezenas sorteadas estão entre as m jogadas).
 * Hipergeométrica: escolher 6 de 60, "sucesso" = uma das m jogadas.
 */
export function hyperP(k: number, m: number): number {
  return (binom(m, k) * binom(60 - m, 6 - k)) / TOTAL_COMBOS;
}

export interface BetStats {
  numbersPlayed: number;
  combos: number;
  cost: number; // R$
  pSena: number; // 1 chance em 1/pSena
  pQuina: number;
  pQuadra: number;
  /** P(no mínimo uma quina) se 5 das m saírem, etc. — ver docs da página. */
  guaranteeNote: string;
}

/**
 * Estatísticas de uma aposta com `m` dezenas (6 ≤ m ≤ 20).
 * Para m = 6: sena 1/50.063.860, quina 1/8.668.315, quadra 1/647.260.
 */
export function betStats(m: number): BetStats {
  const combos = binom(m, 6);
  // P(exatamente 6 acertos) = hyperP(6, m); para m=6 dá 1/C(60,6).
  const pSena = hyperP(6, m);
  const pQuina = hyperP(5, m);
  const pQuadra = hyperP(4, m);
  const note =
    m === 6
      ? "Aposta simples: cada faixa exige o exato conjunto."
      : `Com ${m} dezenas você cobre ${combos} jogos simples. Se saírem k das suas ${m}, os prêmios se distribuem entre os sub-jogos de 6 que contêm essas dezenas.`;
  return {
    numbersPlayed: m,
    combos,
    cost: combos * BET_PRICE,
    pSena,
    pQuina,
    pQuadra,
    guaranteeNote: note,
  };
}

/** Tabela de odds por faixa de acertos para aposta simples (m = 6). */
export function singleBetOdds(): { k: number; p: number; oneIn: number }[] {
  return [6, 5, 4, 3, 2, 1, 0].map((k) => {
    const p = hyperP(k, 6);
    return { k, p, oneIn: Math.round(1 / p) };
  });
}

interface SumDistributionResult {
  pmf: Map<number, number>;
  mean: number;
  sd: number;
  band: [number, number]; // p15..p85 (referência de "faixa central")
}

/** Cache do DP (determinístico; evita recalcular em calibrate/scoreGame). */
let cachedSum: SumDistributionResult | null = null;

/**
 * Distribuição teórica da soma de 6 dezenas (DP exata sobre 1..60).
 * média ≈ 183, desvio ≈ 40,5.
 */
export function sumDistribution(): SumDistributionResult {
  if (cachedSum) return cachedSum;
  const MAX = 345; // 55+56+57+58+59+60
  const dp: Float64Array[] = Array.from({ length: 7 }, () => new Float64Array(MAX + 1));
  dp[0][0] = 1;
  for (let n = 1; n <= 60; n++) {
    for (let c = Math.min(6, n); c >= 1; c--) {
      for (let s = MAX; s >= n; s--) dp[c][s] += dp[c - 1][s - n];
    }
  }
  const pmf = new Map<number, number>();
  for (let s = 0; s <= MAX; s++) {
    if (dp[6][s] > 0) {
      pmf.set(s, dp[6][s] / TOTAL_COMBOS);
    }
  }
  let mean = 0;
  for (const [s, p] of pmf) mean += s * p;
  let varSum = 0;
  for (const [s, p] of pmf) varSum += (s - mean) ** 2 * p;
  const sd = Math.sqrt(varSum);
  // p15/p85 varrendo a pmf cumulativa
  const cum: [number, number][] = [];
  let acc = 0;
  for (const [s, p] of [...pmf].sort((a, b) => a[0] - b[0])) {
    acc += p;
    cum.push([s, acc]);
  }
  const at = (q: number) => {
    for (const [s, c] of cum) if (c >= q) return s;
    return MAX;
  };
  const result = { pmf, mean, sd, band: [at(0.15), at(0.85)] as [number, number] };
  cachedSum = result;
  return result;
}

/** P(k ímpares em um sorteio) — hipergeométrica 30 ímpares / 30 pares em 60. */
export function parityOdds(): number[] {
  return [0, 1, 2, 3, 4, 5, 6].map((k) => (binom(30, k) * binom(30, 6 - k)) / TOTAL_COMBOS);
}

/**
 * Expectativas exatas de pares H/V/L no volante 6×10.
 * Pares de posições adjacentes: H = 6 linhas × 9 = 54; V = 10 colunas × 5 = 50;
 * L = 5 pares de linhas × 9 pares de colunas × 2 diagonais = 90.
 * E[pares] = C(6,2) × contagem / C(60,2).
 */
export function expectedHVL(): { h: number; v: number; l: number; total: number } {
  const pairs = binom(60, 2); // 1770
  const chosen = binom(6, 2); // 15
  const f = (count: number) => (chosen * count) / pairs;
  return { h: f(54), v: f(50), l: f(90), total: f(194) };
}

/** Comparação observado vs teórico para o histórico (uso em /metodologia e report). */
export function theoreticalCheck(draws: Draw[]): {
  sumMean: number;
  sumSd: number;
  theoryMean: number;
  theorySd: number;
  parityObserved: number[];
  parityTheory: number[];
} {
  const sums = draws.map((d) => d.numbers.reduce((t, x) => t + x, 0));
  const n = sums.length;
  const mean = sums.reduce((t, x) => t + x, 0) / n;
  const sd = Math.sqrt(sums.reduce((t, x) => t + (x - mean) ** 2, 0) / n);
  const observed = new Array(7).fill(0);
  for (const d of draws) observed[d.numbers.filter((x) => x % 2 === 1).length]++;
  const obsProp = observed.map((c) => c / n);
  return {
    sumMean: mean,
    sumSd: sd,
    theoryMean: sumDistribution().mean,
    theorySd: sumDistribution().sd,
    parityObserved: obsProp,
    parityTheory: parityOdds(),
  };
}