/**
 * Relatório estatístico da Mega-Sena em CLI (reproduz a análise do app).
 *
 * Uso: npm run report
 * Fontes: data/draws.json (bulk As Loterias) + data/enriched.json (API Caixa).
 *
 * Saída: χ² de uniformidade e paridade, frequências/atrasos, gaps,
 * H/V/L vs expectativa teórica, calibration do motor de padrões e
 * bloco Mega da Virada. Tudo determinístico — sem rede.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  drawStats,
  frequencies,
  currentDelays,
  allGaps,
  chiSquareUniform,
  chiSquareParity,
  isVirada,
  quantile,
  type Draw,
} from "../lib/stats";
import { expectedHVL, parityOdds, sumDistribution, betStats, TOTAL_COMBOS } from "../lib/probability";
import { calibrate } from "../lib/patterns";

const DATA_DIR = resolve(__dirname, "../data");

const brl = (v: number): string =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

function fmtP(p: number): string {
  return p < 0.001 ? "< 0,001" : p.toFixed(4).replace(".", ",");
}

function main(): void {
  const raw = JSON.parse(readFileSync(resolve(DATA_DIR, "draws.json"), "utf8"));
  const draws = raw.draws as Draw[];
  const sorted = [...draws].sort((a, b) => a.contest - b.contest);
  const viradas = sorted.filter(isVirada);
  const enrichedPath = resolve(DATA_DIR, "enriched.json");
  let enriched: { contests?: Record<string, { prizes?: ({ tier: number; winners: number; value: number } | null)[] }> } | null = null;
  try {
    enriched = JSON.parse(readFileSync(enrichedPath, "utf8"));
  } catch {
    console.log("(enriched.json ausente — rode npm run enrich para incluir prêmios)");
  }

  const line = "─".repeat(72);
  console.log(line);
  console.log("MEGA LAB — relatório estatístico");
  console.log(`Gerado em ${new Date().toISOString()}`);
  console.log(line);

  // ---- dataset -------------------------------------------------------------
  console.log("\n▌ DATASET");
  console.log(`  Concursos: ${draws.length} (nº ${sorted[0].contest} a ${sorted[sorted.length - 1].contest})`);
  console.log(`  Período:   ${sorted[0].date} → ${sorted[sorted.length - 1].date}`);
  console.log(`  Viradas:   ${viradas.length} (${viradas.map((v) => v.date.slice(0, 4)).join(", ")})`);

  // ---- χ² -------------------------------------------------------------------
  const chi = chiSquareUniform(sorted);
  const chiP = chiSquareParity(sorted);
  console.log("\n▌ TESTES DE UNIFORMIDADE");
  console.log(`  χ² dezenas   = ${chi.chi2.toFixed(2)} (gl ${chi.df}, p ${fmtP(chi.p)}) — esperado ${chi.expected.toFixed(1)} dezenas/ nº`);
  console.log(`  χ² paridade  = ${chiP.chi2.toFixed(2)} (gl ${chiP.df}, p ${fmtP(chiP.p)})`);
  console.log(`  Veredito: ${chi.p > 0.05 ? "histórico consistente com sorteio justo" : "desvio significativo — investigar"}`);

  // ---- frequências / atrasos / gaps -----------------------------------------
  const freq = frequencies(sorted);
  const delays = currentDelays(sorted);
  const gaps = allGaps(sorted);
  const ranked = Array.from({ length: 60 }, (_, i) => i + 1).sort((a, b) => freq[b] - freq[a]);
  const delayRanked = Array.from({ length: 60 }, (_, i) => i + 1).sort((a, b) => delays[b] - delays[a]);
  console.log("\n▌ FREQUÊNCIAS (top 10 / bottom 10)");
  console.log(`  Quentes: ${ranked.slice(0, 10).map((n) => `${String(n).padStart(2, "0")}(${freq[n]})`).join(" ")}`);
  console.log(`  Frios:   ${ranked.slice(-10).reverse().map((n) => `${String(n).padStart(2, "0")}(${freq[n]})`).join(" ")}`);
  console.log("\n▌ ATRASOS ATUAIS (top 10)");
  console.log(`  ${delayRanked.slice(0, 10).map((n) => `${String(n).padStart(2, "0")}(${delays[n]})`).join(" ")}`);
  console.log("\n▌ INTERVALOS (gaps) entre aparições");
  console.log(`  max = ${gaps[gaps.length - 1]} | mediano = ${quantile(gaps, 0.5)} | média = ${(gaps.reduce((t, x) => t + x, 0) / gaps.length).toFixed(1)}`);

  // ---- soma / paridade / HVL -------------------------------------------------
  const sums = sorted.map((d) => d.numbers.reduce((t, x) => t + x, 0));
  const sd = sumDistribution();
  const obsMean = sums.reduce((t, x) => t + x, 0) / sums.length;
  const z = (obsMean - sd.mean) / (sd.sd / Math.sqrt(sums.length));
  console.log("\n▌ SOMA, PARIDADE E GEOMETRIA");
  console.log(`  Soma média = ${obsMean.toFixed(1)} (teórica ${sd.mean.toFixed(1)}, z = ${z.toFixed(2)}) | faixa central p15–p85: ${sd.band[0]}–${sd.band[1]}`);
  const parity = parityOdds();
  const obsP = new Array(7).fill(0);
  for (const d of sorted) obsP[d.numbers.filter((n) => n % 2 === 1).length]++;
  console.log(`  Paridade 3×3: observado ${(obsP[3] / sorted.length * 100).toFixed(1)}% vs teórico ${(parity[3] * 100).toFixed(1)}%`);
  const hvl = expectedHVL();
  let th = 0, tv = 0, tl = 0;
  for (const d of sorted) {
    const st = drawStats(d);
    th += st.h; tv += st.v; tl += st.l;
  }
  const n = sorted.length;
  console.log(`  H/V/L por concurso: obs H=${(th / n).toFixed(3)} V=${(tv / n).toFixed(3)} L=${(tl / n).toFixed(3)} | teórico H=${hvl.h.toFixed(3)} V=${hvl.v.toFixed(3)} L=${hvl.l.toFixed(3)}`);

  // ---- motor de padrões ------------------------------------------------------
  const cal = calibrate(sorted);
  console.log("\n▌ CALIBRAÇÃO DO MOTOR DE PADRÕES (score 0–100)");
  console.log(`  Mediana dos sorteios reais = ${cal.median} | média = ${cal.mean.toFixed(1)} | min/max = ${cal.min}/${cal.max}`);
  console.log(`  Jogos com score ≥ 60: ${(cal.ge60 * 100).toFixed(1)}% do histórico | ≥ 70: ${(cal.ge70 * 100).toFixed(1)}%`);

  // ---- Virada ----------------------------------------------------------------
  console.log("\n▌ MEGA DA VIRADA");
  const vFreq = frequencies(viradas);
  const vRanked = Array.from({ length: 60 }, (_, i) => i + 1).sort((a, b) => vFreq[b] - vFreq[a]);
  console.log(`  Edições: ${viradas.length} | χ² das Viradas: ${chiSquareUniform(viradas).chi2.toFixed(2)} (p ${fmtP(chiSquareUniform(viradas).p)})`);
  console.log(`  Mais frequentes: ${vRanked.slice(0, 8).map((x) => `${String(x).padStart(2, "0")}(${vFreq[x]})`).join(" ")}`);
  const zeros = Array.from({ length: 60 }, (_, i) => i + 1).filter((x) => vFreq[x] === 0);
  console.log(`  Nunca saíram em Virada: ${zeros.length ? zeros.map((x) => String(x).padStart(2, "0")).join(" ") : "(todos já saíram)"}`);
  let vh = 0, vv = 0, vl = 0;
  for (const d of viradas) {
    const st = drawStats(d);
    vh += st.h; vv += st.v; vl += st.l;
  }
  console.log(`  H/V/L nas Viradas: ${vh}/${vv}/${vl} pares`);
  if (enriched?.contests) {
    console.log("  Prêmios (Viradas enriquecidas):");
    for (const v of viradas) {
      const e = enriched.contests[String(v.contest)];
      const f1 = e?.prizes?.[0];
      if (f1) console.log(`    ${v.contest} (${v.date}): ${brl(f1.value)} em ${f1.winners} aposta(s)`);
    }
  }

  // ---- chances por tipo de aposta ---------------------------------------------
  console.log("\n▌ CHANCES POR TIPO DE APOSTA (aposta simples R$ " + String(6) + ")");
  const b = betStats(6);
  console.log(`  Sena:  1 em ${TOTAL_COMBOS.toLocaleString("pt-BR")}`);
  for (const k of [5, 4]) {
    const p = k === 5 ? b.pQuina : b.pQuadra;
    console.log(`  ${k === 5 ? "Quina" : "Quadra"}: 1 em ${Math.round(1 / p).toLocaleString("pt-BR")}`);
  }
  console.log(`  Aposta com 10 dezenas: ${betStats(10).combos} jogos — ${brl(betStats(10).cost)}`);

  console.log("\n" + line);
  console.log("Este relatório é descritivo/educativo. Nenhum número aqui prevê o");
  console.log("próximo concurso: todas as combinações têm a mesma chance.");
  console.log(line);
}

main();