/**
 * Motor de estatística da Mega-Sena.
 *
 * Módulo puro (sem DOM, sem I/O) usado pelo app, pelos scripts e pelos testes.
 * Todas as funções recebem arrays de concurso { contest, date, numbers } e
 * devolvem resultados determinísticos. O Monte Carlo usa uma seed fixa por padrão.
 *
 * Definições de padrões no volante 6×10 (coluna 1 = dezenas 01–10):
 *   H (horizontal): mesma linha, colunas adjacentes   (ex.: 12–13)
 *   V (vertical):   mesma coluna, linhas adjacentes   (ex.: 13–23–33)
 *   L (lateral):    diagonal adjacente                (ex.: 12–23, 13–22)
 * Coordenadas: linha = floor((n-1)/10), coluna = ((n-1) % 10) + 1.
 */

export interface Draw {
  contest: number;
  date: string; // ISO YYYY-MM-DD
  numbers: number[]; // 6 dezenas 1..60
}

export interface DrawStats {
  sum: number;
  odds: number;
  evens: number;
  primes: number;
  fib: number;
  mult3: number;
  low: number; // dezenas 1..31
  decades: number[]; // contagem por década (6)
  maxRun: number; // maior sequência horizontal consecutiva
  h: number; // pares horizontais
  v: number; // pares verticais
  l: number; // pares laterais
  hPairs: [number, number][];
  vPairs: [number, number][];
  lPairs: [number, number][];
}

const PRIMES = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59]);
const FIB = new Set([1, 2, 3, 5, 8, 13, 21, 34, 55]);

export function coords(n: number): { row: number; col: number } {
  return { row: Math.floor((n - 1) / 10), col: ((n - 1) % 10) + 1 };
}

export function drawStats(d: Draw): DrawStats {
  const s = [...d.numbers].sort((a, b) => a - b);
  const decades = [0, 0, 0, 0, 0, 0];
  let odds = 0, primes = 0, fib = 0, mult3 = 0, low = 0;
  const hPairs: [number, number][] = [];
  const vPairs: [number, number][] = [];
  const lPairs: [number, number][] = [];

  for (const n of s) {
    if (n % 2 === 1) odds++;
    if (PRIMES.has(n)) primes++;
    if (FIB.has(n)) fib++;
    if (n % 3 === 0) mult3++;
    if (n <= 31) low++;
    decades[Math.floor((n - 1) / 10)]++;
  }

  let maxRun = 1, run = 1;
  for (let i = 1; i < s.length; i++) {
    run = s[i] - s[i - 1] === 1 ? run + 1 : 1;
    maxRun = Math.max(maxRun, run);
  }

  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j < s.length; j++) {
      const a = coords(s[i]);
      const b = coords(s[j]);
      const dr = b.row - a.row;
      const dc = b.col - a.col;
      if (dr === 0 && Math.abs(dc) === 1) hPairs.push([s[i], s[j]]);
      else if (dc === 0 && Math.abs(dr) === 1) vPairs.push([s[i], s[j]]);
      else if (Math.abs(dr) === 1 && Math.abs(dc) === 1) lPairs.push([s[i], s[j]]);
    }
  }

  return {
    sum: s.reduce((t, x) => t + x, 0),
    odds,
    evens: 6 - odds,
    primes,
    fib,
    mult3,
    low,
    decades,
    maxRun,
    h: hPairs.length,
    v: vPairs.length,
    l: lPairs.length,
    hPairs,
    vPairs,
    lPairs,
  };
}

/** Frequência por dezena (índice 0 unused; posição n = dezena n). */
export function frequencies(draws: Draw[]): number[] {
  const freq = new Array(61).fill(0);
  for (const d of draws) for (const n of d.numbers) freq[n]++;
  return freq;
}

/** Atraso atual de cada dezena: concursos desde a última aparição. */
export function currentDelays(draws: Draw[]): number[] {
  const sorted = [...draws].sort((a, b) => a.contest - b.contest);
  const last = new Array(61).fill(0);
  for (const d of sorted) for (const n of d.numbers) last[n] = d.contest;
  const maxC = sorted[sorted.length - 1].contest;
  const delays = new Array(61).fill(0);
  for (let n = 1; n <= 60; n++) {
    // sem aparição registrada: atraso = todo o histórico
    delays[n] = last[n] ? maxC - last[n] : maxC - sorted[0].contest + 1;
  }
  return delays;
}

/** Todos os intervalos (gaps) entre aparições de cada dezena. */
export function allGaps(draws: Draw[]): number[] {
  const app: number[][] = Array.from({ length: 61 }, () => []);
  const sorted = [...draws].sort((a, b) => a.contest - b.contest);
  for (const d of sorted) for (const n of d.numbers) app[n].push(d.contest);
  const gaps: number[] = [];
  for (let n = 1; n <= 60; n++) {
    const seq = [0, ...app[n], sorted[sorted.length - 1].contest + 1];
    for (let i = 1; i < seq.length; i++) gaps.push(seq[i] - seq[i - 1] - 1);
  }
  return gaps.sort((a, b) => a - b);
}

export function quantile(sortedValues: number[], q: number): number {
  const i = Math.min(sortedValues.length - 1, Math.max(0, Math.round(q * (sortedValues.length - 1))));
  return sortedValues[i];
}

/** Chi-quadrado de uniformidade das 60 dezenas + p-valor (gl = 59). */
export function chiSquareUniform(draws: Draw[]): { chi2: number; df: number; p: number; expected: number } {
  const freq = frequencies(draws);
  const N = draws.length;
  const expected = (N * 6) / 60;
  let chi2 = 0;
  for (let n = 1; n <= 60; n++) chi2 += (freq[n] - expected) ** 2 / expected;
  return { chi2, df: 59, p: chiSf(chi2, 59), expected };
}

/** Chi-quadrado da paridade (hipergeométrico, gl = 6). */
export function chiSquareParity(draws: Draw[]): { chi2: number; df: number; p: number; observed: number[]; expected: number[] } {
  const observed = new Array(7).fill(0);
  for (const d of draws) observed[oddsOf(d)]++;
  const N = draws.length;
  const expected = [0, 1, 2, 3, 4, 5, 6].map((k) => N * hyper(k));
  let chi2 = 0;
  for (let k = 0; k <= 6; k++) chi2 += (observed[k] - expected[k]) ** 2 / expected[k];
  return { chi2, df: 6, p: chiSf(chi2, 6), observed, expected };
}

function oddsOf(d: Draw): number {
  return d.numbers.filter((n) => n % 2 === 1).length;
}

function hyper(k: number): number {
  // P(exatamente k ímpares em 6 de 60, com 30 ímpares / 30 pares)
  return (binom(30, k) * binom(30, 6 - k)) / binom(60, 6);
}

function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/**
 * Gama incompleta superior regularizada Q(a, x) = P(X > x) para X ~ Gamma(a, 1).
 * Implementação numerically stable (series + continued fraction, Numerical Recipes).
 */
export function gammaincc(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) {
    // série
    let s = 1 / a;
    let t = s;
    for (let i = 1; i < 1000; i++) {
      t *= x / (a + i);
      s += t;
      if (Math.abs(t) < Math.abs(s) * 1e-15) break;
    }
    return Math.max(0, Math.min(1, 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * s));
  }
  // continued fraction
  let b = x + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.max(0, Math.min(1, Math.exp(-x + a * Math.log(x) - lgamma(a)) * h));
}

function lgamma(x: number): number {
  // Lanczos approximation
  const g = 7;
  const coef = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.6150291621401, 12.5073403729979, -0.13853945242230117, 9.9843695780195716e-6, 1.5056325462677406e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  const xx = x - 1;
  let a = coef[0];
  const t = xx + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += coef[i] / (xx + i);
  return 0.5 * Math.log(2 * Math.PI) + (xx + 0.5) * Math.log(t) - t + Math.log(a);
}

/** P(X > x) para X ~ Chi²(k). */
export function chiSf(x: number, k: number): number {
  return gammaincc(k / 2, x / 2);
}

/** PRNG mulberry32 com seed — determinístico para Monte Carlo reprodutível. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sorteia 6 de 60 com PRNG dado (Fisher–Yates parcial, sem viés). */
export function sampleSix(rng: () => number): number[] {
  const pool = Array.from({ length: 60 }, (_, i) => i + 1);
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
    out.push(pool[i]);
  }
  return out.sort((a, b) => a - b);
}

export interface MonteCarloResult {
  metric: string;
  mean: number;
  sd: number;
  trials: number;
}

/**
 * Distribuição de referência via Monte Carlo para um métrica de sorteio.
 * `measure` recebe 6 dezenas ordenadas e devolve um número.
 */
export function monteCarlo(
  measure: (nums: number[]) => number,
  trials = 20000,
  seed = 42
): MonteCarloResult {
  const rng = mulberry32(seed);
  const vals: number[] = [];
  for (let i = 0; i < trials; i++) vals.push(measure(sampleSix(rng)));
  const mean = vals.reduce((t, x) => t + x, 0) / trials;
  const sd = Math.sqrt(vals.reduce((t, x) => t + (x - mean) ** 2, 0) / trials);
  return { metric: "montecarlo", mean, sd, trials };
}

/** z-score da média observada vs distribuição de referência. */
export function zScore(obsMean: number, ref: MonteCarloResult, nObs: number): number {
  return (obsMean - ref.mean) / (ref.sd / Math.sqrt(nObs));
}

/** Resumo de um agregado (média, sd, total, z vs referência). */
export function summarize(values: number[], ref: MonteCarloResult): {
  total: number;
  mean: number;
  sd: number;
  z: number;
} {
  const n = values.length;
  const mean = values.reduce((t, x) => t + x, 0) / n;
  const sd = Math.sqrt(values.reduce((t, x) => t + (x - mean) ** 2, 0) / n);
  return { total: values.reduce((t, x) => t + x, 0), mean, sd, z: (mean - ref.mean) / (ref.sd / Math.sqrt(n)) };
}

/** É Mega da Virada? (31/12 e ano >= 2009; enriquecimento pode sobrescrever via API). */
export function isVirada(d: Draw): boolean {
  return d.date.endsWith("-12-31") && Number(d.date.slice(0, 4)) >= 2009;
}

/** Intervalo de confiança Wilson para proporção p observada em n trials. */
export function wilsonCI(successes: number, n: number, z = 1.96): [number, number] {
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const center = p + (z * z) / (2 * n);
  const spread = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(center - spread) / denom, (center + spread) / denom];
}