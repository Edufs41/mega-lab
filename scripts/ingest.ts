/**
 * Ingestão da base completa de concursos da Mega-Sena.
 *
 * Fonte: lista de resultados da As Loterias (https://asloterias.com.br/mega-sena).
 * Faz 1 request, parseia por regex, valida e grava data/draws.json.
 *
 * Uso: npx tsx scripts/ingest.ts [--url <url>]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_URL = "https://asloterias.com.br/lista-de-resultados-da-mega-sena";

interface RawDraw {
  contest: number;
  date: string; // ISO (YYYY-MM-DD)
  numbers: number[];
}

function parseDateBR(br: string): string {
  const [dd, mm, yyyy] = br.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

function parsePage(html: string): RawDraw[] {
  const out: RawDraw[] = [];

  // Estratégia: divide o HTML em blocos por "Concurso: <strong>"
  const parts = html.split(/Concurso:\s*<strong>/);
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    const head = /^(\d{4})<\/strong>\s*-\s*(\d{2}\/\d{2}\/\d{4})/.exec(part);
    if (!head) continue;
    const contest = Number(head[1]);
    const date = parseDateBR(head[2]);
    // As 6 dezenas são os primeiros 6 spans após o <br /> do bloco
    const brIdx = part.indexOf("<br");
    const region = brIdx >= 0 ? part.slice(brIdx) : part.slice(0, 4000);
    const nums: number[] = [];
    const spanRe = />(\d{2})<\/span>/g;
    const sm = region.matchAll(spanRe);
    for (const m of sm) {
      nums.push(Number(m[1]));
      if (nums.length === 6) break;
    }
    if (nums.length === 6) out.push({ contest, date, numbers: nums });
  }

  if (out.length > 0) return out;

  // Fallback: formato texto na página "lista de resultados":
  // <strong>3099</strong> - 15/12/2026 -  28 30 33 43 51 57
  // (ou versão markdown com escapes: **3099** - ...)
  const re = /(?:<strong>|\\?\*\*?)(\d{4})(?:<\/strong>|\\?\*\*?)\s*\\?-\s*(\d{2}\/\d{2}\/\d{4})\s*\\?-\s*((?:\d{2}\s+){5}\d{2})/g;
  for (const m of html.matchAll(re)) {
    out.push({
      contest: Number(m[1]),
      date: parseDateBR(m[2]),
      numbers: m[3].trim().split(/\s+/).map(Number),
    });
  }
  return out;
}

function validate(draws: RawDraw[]): string[] {
  const errors: string[] = [];
  draws.sort((a, b) => a.contest - b.contest);

  if (draws.length === 0) errors.push("Nenhum concurso encontrado.");

  // Continuidade dos concursos
  const contests = draws.map((d) => d.contest);
  const min = Math.min(...contests);
  const max = Math.max(...contests);
  if (max - min + 1 !== draws.length) {
    const seen = new Set(contests);
    const missing: number[] = [];
    for (let c = min; c <= max; c++) if (!seen.has(c)) missing.push(c);
    errors.push(`Concursos ausentes na sequência ${min}..${max}: ${missing.join(", ")}`);
  }

  // Sanidade de cada concurso
  for (const d of draws) {
    if (d.numbers.length !== 6) errors.push(`Concurso ${d.contest}: ${d.numbers.length} dezenas (esperado 6).`);
    if (new Set(d.numbers).size !== d.numbers.length) errors.push(`Concurso ${d.contest}: dezenas duplicadas.`);
    if (d.numbers.some((n) => n < 1 || n > 60 || !Number.isInteger(n))) errors.push(`Concurso ${d.contest}: dezena fora de 1..60.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errors.push(`Concurso ${d.contest}: data inválida "${d.date}".`);
  }

  return errors;
}

async function main() {
  const urlIdx = process.argv.indexOf("--url");
  const url = urlIdx >= 0 ? process.argv[urlIdx + 1] : DEFAULT_URL;

  console.log(`Buscando ${url} ...`);
  const res = await fetch(url, {
    headers: {
      "User-Agent": "megasena-lab/0.1 (análise estatística pessoal; contato: projeto local)",
      Accept: "text/html",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ao buscar ${url}`);
  const html = await res.text();

  const draws = parsePage(html);
  const errors = validate(draws);
  if (errors.length > 0) {
    console.error("VALIDAÇÃO FALHOU:");
    errors.slice(0, 20).forEach((e) => console.error(" -", e));
    process.exit(1);
  }

  const last = draws[draws.length - 1];
  const first = draws[0];
  const viradas = draws.filter((d) => d.date.endsWith("-12-31") && Number(d.date.slice(0, 4)) >= 2009);

  const payload = {
    generatedAt: new Date().toISOString(),
    source: url,
    game: "mega-sena",
    count: draws.length,
    firstContest: first.contest,
    lastContest: last.contest,
    viradaContests: viradas.map((d) => d.contest),
    draws,
  };

  mkdirSync(join(process.cwd(), "data"), { recursive: true });
  writeFileSync(join(process.cwd(), "data", "draws.json"), JSON.stringify(payload, null, 2) + "\n");

  console.log(`OK: ${draws.length} concursos (${first.contest} a ${last.contest}), ${viradas.length} Viradas.`);
  console.log(`Último: ${last.contest} ${last.date} ${last.numbers.join(" ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});