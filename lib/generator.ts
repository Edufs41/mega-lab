/**
 * Gerador de jogos da Mega-Sena (motor puro, determinístico com seed).
 *
 * IMPORTANTE (honestidade estatística): nenhum gerador aumenta a probabilidade
 * de um jogo específico — todo jogo de 6 dezenas tem exatamente
 * 1/50.063.860 de chance. O que o modo "equilibrado" faz de legítimo:
 *   1. Amostra candidatos aleatórios e escolhe o de maior score do motor de
 *      padrões (lib/patterns.ts): o jogo que mais se parece com o perfil
 *      histórico dos sorteios reais (soma central, paridade 3×3, espalhamento,
 *      sem sequências) e menos é jogado por outros — maior fatia de prêmio se
 *      houver acertamento (eixo share);
 *   2. O modo "aleatorio" é uma combinação uniforme (surpresinha);
 *   3. A chance de um LOTE de n jogos cresce linearmente: n × 1/50.063.860.
 *      Mais chance só vem de mais jogos (custo escala linearmente).
 *
 * Determinismo: com seed, a geração é reproduzível (testes); sem seed, usa
 * entropia de Math.random(). No cliente, a seed vem de crypto.getRandomValues.
 */

import { scoreGame } from "./patterns";
import { hyperP, TOTAL_COMBOS, BET_PRICE } from "./probability";

/**
 * PRNG determinístico (mulberry32): seed → sequência reproduzível de [0, 1).
 * Suficiente para geração de jogos; não é criptográfico por si só.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Combinação uniforme de 6 dezenas em 60 (Fisher-Yates parcial sobre o pool).
 * Sem viés de sorteio: cada combinação tem chance igual.
 */
export function generateRandomGame(rng: () => number): number[] {
  const pool = Array.from({ length: 60 }, (_, i) => i + 1);
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    const j = i + Math.floor(rng() * (60 - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    out.push(pool[i]);
  }
  return out.sort((a, b) => a - b);
}

export interface GeneratedGame {
  /** Dezenas ordenadas, 6 distintas em 1..60. */
  numbers: number[];
  /** Score 0–100 do motor de padrões (lib/patterns.ts). */
  score: number;
  /** Veredito legível do score ("Equilibrado", "Aceitável"…). */
  verdict: string;
}

export interface GenerateOptions {
  /** Quantos jogos no lote (1–10, clampado). */
  count: number;
  /** "equilibrado" = maior score do motor (padrão); "aleatorio" = uniforme. */
  mode?: "balanced" | "random";
  /** Dezenas do concurso anterior (eixo de repetição do score). */
  previous?: number[];
  /** Seed para determinismo (testes). Sem ela, entropia de Math.random(). */
  seed?: number;
}

/** Candidatos por jogo no modo equilibrado (amostra → maior score). */
const SAMPLES_PER_GAME = 500;

/**
 * Modo equilibrado: amostra `SAMPLES_PER_GAME` combinações uniformes e devolve
 * o de maior score (desempate = primeiro amostrado, determinístico com seed).
 */
function generateBalancedGame(
  rng: () => number,
  previous?: number[]
): { numbers: number[]; score: number; verdict: string } {
  let best: number[] | null = null;
  let bestScore = -1;
  let bestVerdict = "";
  for (let i = 0; i < SAMPLES_PER_GAME; i++) {
    const g = generateRandomGame(rng);
    const r = scoreGame(g, previous ? { previous } : {});
    if (r.score > bestScore) {
      bestScore = r.score;
      bestVerdict = r.verdict;
      best = g;
    }
  }
  return { numbers: best!, score: bestScore, verdict: bestVerdict };
}

function generateCandidate(
  rng: () => number,
  mode: "balanced" | "random",
  previous?: number[]
): GeneratedGame {
  if (mode === "balanced") return generateBalancedGame(rng, previous);
  const numbers = generateRandomGame(rng);
  const r = scoreGame(numbers, previous ? { previous } : {});
  return { numbers, score: r.score, verdict: r.verdict };
}

/**
 * Gera um lote de jogos (sem duplicatas no lote). Determinístico com seed.
 */
export function generateGames(options: GenerateOptions): GeneratedGame[] {
  const count = Math.max(1, Math.min(10, Math.floor(options.count)));
  const rng = mulberry32(options.seed ?? (Math.floor(Math.random() * 0xffffffff) >>> 0));
  const seen = new Set<string>();
  const games: GeneratedGame[] = [];
  let attempts = 0;
  const maxAttempts = count * 100; // guarda contra loop; na prática nunca atinge
  while (games.length < count && attempts < maxAttempts) {
    attempts++;
    const g = generateCandidate(rng, options.mode ?? "balanced", options.previous);
    const key = g.numbers.join(",");
    if (seen.has(key)) continue; // duplicata no lote: tenta outro
    seen.add(key);
    games.push(g);
  }
  return games;
}

export interface GamesStats {
  games: number;
  cost: number; // R$ (R$ 6 por jogo simples)
  pSena: number; // chance de sena no lote (n jogos independentes)
  oneIn: number; // "1 em X" para sena
  pQuina: number; // chance de ao menos uma quina no lote
}

/** Estatísticas de um lote de `games` jogos simples. */
export function gamesStats(games: number): GamesStats {
  const pSena = games * hyperP(6, 6); // = games / TOTAL_COMBOS
  const pQuina = 1 - Math.pow(1 - hyperP(5, 6), games); // ≥ 1 quina no lote
  return {
    games,
    cost: games * BET_PRICE,
    pSena,
    oneIn: Math.round(TOTAL_COMBOS / games),
    pQuina,
  };
}
