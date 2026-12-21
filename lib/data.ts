/**
 * Acesso aos dados estáticos do app.
 *
 * Os JSONs em data/ são gerados pelos scripts (ingest/enrich) e commitados no
 * repositório — o app apenas os lê em build time. Nenhuma chamada de rede em
 * runtime (a API da Caixa tem CORS bloqueado para o navegador; por isso o
 * enriquecimento roda offline via GitHub Action).
 */

import type { Draw } from "@/lib/stats";
import { isVirada } from "@/lib/stats";
import rawDraws from "@/data/draws.json";
import rawEnriched from "@/data/enriched.json";
import rawMeta from "@/data/meta.json";

export interface Prize {
  tier: number; // 1 = sena, 2 = quina, 3 = quadra...
  description: string;
  winners: number;
  value: number; // R$
}

export interface Winner {
  city: string;
  uf: string;
  position: number;
}

export interface EnrichedContest {
  contest: number;
  apiDate: string; // ISO (data de apuração informada pela API)
  apiNumbers: number[];
  special: boolean; // indicadorConcursoEspecial === 2 (Virada)
  accumulated: boolean;
  prizes: (Prize | null)[]; // índice 0 = faixa 1
  winners: Winner[];
}

export interface EnrichedData {
  generatedAt: string;
  source: string;
  lastContest: number;
  contests: Record<string, EnrichedContest>;
}

export interface NextContest {
  number: number;
  date: string; // dd/mm/yyyy (formato da API)
  estimatedValue: number | null;
  specialEstimate: number | null;
}

export interface MetaData {
  updatedAt: string;
  drawsCount: number;
  lastContest: number;
  lastDate: string; // ISO
  viradaCount: number;
  enrichedCount: number;
  nextContest: NextContest | null;
}

const sortedDraws = (rawDraws.draws as Draw[]).sort((a, b) => a.contest - b.contest);

/** Todos os concursos, ordenados por número. */
export function getDraws(): Draw[] {
  return sortedDraws;
}

/** Um concurso pelo número (ou undefined). */
export function getContest(n: number): Draw | undefined {
  return sortedDraws.find((d) => d.contest === n);
}

/** Todas as Mega da Virada (31/12, ano ≥ 2009). */
export function getViradas(): Draw[] {
  return sortedDraws.filter(isVirada);
}

export function getMeta(): MetaData {
  return rawMeta as MetaData;
}

export function getEnriched(): EnrichedData {
  return rawEnriched as unknown as EnrichedData;
}

/** Prêmio de uma faixa (1-based) de um concurso enriquecido, se existir. */
export function getPrize(n: number, tier = 1): Prize | null {
  const c = getEnriched().contests[String(n)];
  return c?.prizes[tier - 1] ?? null;
}

/** O concurso enriquecido, se existir. */
export function getEnrichedContest(n: number): EnrichedContest | undefined {
  return getEnriched().contests[String(n)];
}

// ---- formatters (pt-BR) -------------------------------------------------

/** ISO (YYYY-MM-DD) → dd/mm/yyyy. */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Número com separador de milhar pt-BR. */
export function fmtNum(v: number): string {
  return v.toLocaleString("pt-BR");
}

/** Valor em reais, sem casas decimais. */
export function fmtBrl(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

/** Dezenas como texto com zero à esquerda: "01 05 12". */
export function fmtNumbers(nums: number[]): string {
  return nums.map((n) => String(n).padStart(2, "0")).join("  ");
}

/** P-valor formatado (pt-BR). */
export function fmtP(p: number): string {
  return p < 0.001 ? "< 0,001" : p.toFixed(4).replace(".", ",");
}