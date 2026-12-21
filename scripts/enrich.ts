/**
 * Enriquecimento via API da Caixa (servicebus2.caixa.gov.br).
 *
 * O app NÃO chama esta API em runtime (CORS). Este script roda offline
 * (GitHub Action após os sorteios) e commita o resultado como JSON estático:
 *   - data/enriched.json → prêmios, ganhadores e flag de concurso especial
 *     para os últimos 30 concursos + todas as Mega da Virada;
 *   - data/meta.json     → resumo leve (última atualização, próximo concurso,
 *     valor estimado) usado pelo app.
 *
 * Uso: npm run enrich  (ou npx tsx scripts/enrich.ts)
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const API = "https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena";
const DATA_DIR = resolve(__dirname, "../data");
const THROTTLE_MS = 450;
const RETRIES = 2;

interface ApiContest {
  numero: number;
  dataApuracao: string; // dd/mm/yyyy
  dataProximoConcurso?: string;
  numeroConcursoProximo?: number;
  valorEstimadoProximoConcurso?: number;
  valorAcumuladoConcursoEspecial?: number;
  indicadorConcursoEspecial?: number;
  listaDezenas?: string | string[];
  listaRateioPremio?: {
    descricaoFaixa: string;
    faixa: number;
    numeroDeGanhadores: number;
    valorPremio: number;
  }[];
  listaMunicipioUFGanhadores?: { municipio: string; uf: string; posicao: number }[];
  acumulado?: boolean;
}

interface EnrichedContest {
  contest: number;
  apiDate: string; // ISO (data de apuração informada pela API)
  apiNumbers: number[];
  special: boolean;
  accumulated: boolean;
  prizes: ({ tier: number; description: string; winners: number; value: number } | null)[];
  winners: { city: string; uf: string; position: number }[];
}

function iso(dateBr: string): string {
  const [d, m, y] = dateBr.split("/");
  return `${y}-${m}-${d}`;
}

/** A API devolve listaDezenas como array (ou string); aceita os dois. */
function parseNumbers(field: unknown): number[] {
  if (Array.isArray(field)) return field.map((s) => Number(String(s).trim())).filter((n) => n >= 1 && n <= 60);
  if (typeof field === "string") return field.split(",").map((s) => Number(s.trim())).filter((n) => n >= 1 && n <= 60);
  return [];
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchContest(n: number): Promise<ApiContest | null> {
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(`${API}/${n}`, {
        headers: { "User-Agent": "Mozilla/5.0 (Mega Lab enrichment script)" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as ApiContest;
    } catch (e) {
      if (attempt < RETRIES) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      console.error(`  ✗ concurso ${n}: ${(e as Error).message}`);
      return null;
    }
  }
  return null;
}

function normalize(c: ApiContest): EnrichedContest {
  const prizes = Array.from({ length: 6 }, (_, i) => i + 1).map((t) => {
    const row = c.listaRateioPremio?.find((p) => p.faixa === t);
    return row
      ? { tier: t, description: row.descricaoFaixa, winners: row.numeroDeGanhadores, value: row.valorPremio }
      : null;
  });
  const winners = (c.listaMunicipioUFGanhadores ?? []).map((w) => ({
    city: w.municipio,
    uf: w.uf,
    position: w.posicao,
  }));
  return {
    contest: c.numero,
    apiDate: iso(c.dataApuracao),
    apiNumbers: parseNumbers(c.listaDezenas),
    special: c.indicadorConcursoEspecial === 2,
    accumulated: Boolean(c.acumulado),
    prizes,
    winners,
  };
}

async function main(): Promise<void> {
  const raw = JSON.parse(readFileSync(resolve(DATA_DIR, "draws.json"), "utf8"));
  const draws = raw.draws as { contest: number; date: string; numbers: number[] }[];
  const viradas: number[] = raw.viradaContests ?? [];
  const sorted = [...draws].sort((a, b) => a.contest - b.contest);
  const lastContest = sorted[sorted.length - 1].contest;

  // Alvo: últimos 30 concursos + todas as Viradas (dedup).
  const targets = new Set<number>();
  for (let n = Math.max(1, lastContest - 29); n <= lastContest; n++) targets.add(n);
  for (const v of viradas) targets.add(v);
  const list = [...targets].sort((a, b) => a - b);

  console.log(`Enriquecendo ${list.length} concursos (últimos 30 + ${viradas.length} Viradas)...`);

  const contests: Record<string, EnrichedContest> = {};
  let lastResponse: ApiContest | null = null;
  let mismatch = 0;

  for (const n of list) {
    const api = await fetchContest(n);
    if (!api) continue;
    contests[String(n)] = normalize(api);
    if (n === lastContest) lastResponse = api;
    // validação cruzada com o scrape do As Loterias
    const local = sorted.find((d) => d.contest === n);
    if (local && api.listaDezenas) {
      const apiNums = parseNumbers(api.listaDezenas);
      if (apiNums.length !== local.numbers.length || apiNums.some((x, i) => x !== local.numbers[i])) {
        mismatch++;
        console.error(`  ⚠ concurso ${n}: API ${apiNums.join(",")} ≠ bulk ${local.numbers.join(",")}`);
      }
    }
    await sleep(THROTTLE_MS);
  }

  const enriched = {
    generatedAt: new Date().toISOString(),
    source: API,
    lastContest,
    contests,
  };
  writeFileSync(resolve(DATA_DIR, "enriched.json"), JSON.stringify(enriched, null, 2) + "\n");

  const nextContest = lastResponse
    ? {
        number: lastResponse.numeroConcursoProximo ?? lastContest + 1,
        date: lastResponse.dataProximoConcurso ?? "",
        estimatedValue: lastResponse.valorEstimadoProximoConcurso ?? null,
        specialEstimate: lastResponse.valorAcumuladoConcursoEspecial ?? null,
      }
    : null;

  const meta = {
    updatedAt: new Date().toISOString(),
    drawsCount: draws.length,
    lastContest,
    lastDate: sorted[sorted.length - 1].date,
    viradaCount: viradas.length,
    enrichedCount: Object.keys(contests).length,
    nextContest,
  };
  writeFileSync(resolve(DATA_DIR, "meta.json"), JSON.stringify(meta, null, 2) + "\n");

  console.log(`✓ enriched.json: ${Object.keys(contests).length} concursos | meta.json atualizado`);
  if (mismatch > 0) console.error(`⚠ ${mismatch} divergência(s) API vs bulk (verifique manualmente)`);
  if (nextContest) console.log(`Próximo concurso: ${nextContest.number} em ${nextContest.date} (estimado R$ ${((nextContest.estimatedValue ?? 0) / 1e6).toFixed(0)} mi)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});