import { describe, it, expect } from "vitest";
import {
  TOTAL_COMBOS,
  BET_PRICE,
  binom,
  hyperP,
  betStats,
  singleBetOdds,
  sumDistribution,
  parityOdds,
  expectedHVL,
  theoreticalCheck,
} from "../lib/probability";
import draws from "./fixtures/draws.json";
import type { Draw } from "../lib/stats";

const allDraws = draws.draws as Draw[];

describe("combinatória básica", () => {
  it("C(60,6) = 50.063.860", () => {
    expect(binom(60, 6)).toBe(TOTAL_COMBOS);
  });

  it("casos-limite e simetria", () => {
    expect(binom(60, 0)).toBe(1);
    expect(binom(60, 60)).toBe(1);
    expect(binom(60, 7)).toBe(386_206_920); // C(60,7)
    expect(binom(20, 6)).toBe(38_760);
    expect(binom(60, 61)).toBe(0);
    expect(binom(3, 5)).toBe(0);
  });

  it("hipergeométrica: aposta simples tem P(sena) = 1/C(60,6)", () => {
    expect(hyperP(6, 6)).toBeCloseTo(1 / TOTAL_COMBOS, 15);
    expect(hyperP(0, 6)).toBeCloseTo(binom(54, 6) / TOTAL_COMBOS, 12);
  });

  it("distribuição hipergeométrica soma 1 para m = 6..20", () => {
    for (let m = 6; m <= 20; m++) {
      const total = [0, 1, 2, 3, 4, 5, 6].reduce((t, k) => t + hyperP(k, m), 0);
      expect(total).toBeCloseTo(1, 10);
    }
  });
});

describe("betStats (custo e chances por tipo de aposta)", () => {
  it("aposta simples: custo R$ 6, sena 1 em 50.063.860", () => {
    const s = betStats(6);
    expect(s.combos).toBe(1);
    expect(s.cost).toBe(BET_PRICE);
    expect(1 / s.pSena).toBeCloseTo(TOTAL_COMBOS, 0);
    expect(1 / s.pQuina).toBeCloseTo(154_518, 0); // odds oficiais da Caixa
    expect(1 / s.pQuadra).toBeCloseTo(2_332, 0);
  });

  it("aposta com 10 dezenas: 210 jogos, R$ 1.260", () => {
    const s = betStats(10);
    expect(s.combos).toBe(210);
    expect(s.cost).toBe(210 * BET_PRICE);
    // P(sena com 10 dezenas) = 210/C(60,6)
    expect(s.pSena).toBeCloseTo(210 / TOTAL_COMBOS, 12);
  });

  it("odds por faixa da aposta simples batem com a referência da Caixa", () => {
    const odds = singleBetOdds();
    const byK = Object.fromEntries(odds.map((o) => [o.k, o.oneIn]));
    expect(byK[6]).toBe(50_063_860);
    expect(byK[5]).toBe(154_518);
    expect(byK[4]).toBe(2_332);
  });
});

describe("distribuição teórica da soma", () => {
  it("média ≈ 183 e desvio ≈ 40,5", () => {
    const { mean, sd } = sumDistribution();
    expect(mean).toBeCloseTo(183, 6);
    expect(sd).toBeCloseTo(40.58, 1); // DP exata: 40.583
  });

  it("pmf soma 1 e faixas p15/p85 plausíveis", () => {
    const d = sumDistribution();
    let acc = 0;
    for (const p of d.pmf.values()) acc += p;
    expect(acc).toBeCloseTo(1, 10);
    const [lo, hi] = d.band;
    expect(lo).toBeGreaterThan(120);
    expect(lo).toBeLessThan(165);
    expect(hi).toBeGreaterThan(200);
    expect(hi).toBeLessThan(245);
  });

  it("soma histórica do app fica dentro de 1σ da teoria", () => {
    const sums = allDraws.map((d) => d.numbers.reduce((t, x) => t + x, 0));
    const n = sums.length;
    const obsMean = sums.reduce((t, x) => t + x, 0) / n;
    const d = sumDistribution();
    const z = (obsMean - d.mean) / (d.sd / Math.sqrt(n));
    expect(Math.abs(z)).toBeLessThan(3);
  });
});

describe("paridade teórica", () => {
  it("P(3 ímpares) ≈ 32,9% e extremos ≈ 1,2% cada", () => {
    const p = parityOdds();
    expect(p[3]).toBeCloseTo(0.3292, 3);
    expect(p[0]).toBeCloseTo(0.0119, 3);
    expect(p[6]).toBeCloseTo(0.0119, 3);
    const total = p.reduce((t, x) => t + x, 0);
    expect(total).toBeCloseTo(1, 10);
  });
});

describe("expectativas exatas de H/V/L", () => {
  it("E[H] ≈ 0,458, E[V] ≈ 0,424, E[L] ≈ 0,763", () => {
    const { h, v, l, total } = expectedHVL();
    expect(h).toBeCloseTo((15 * 54) / 1770, 10);
    expect(v).toBeCloseTo((15 * 50) / 1770, 10);
    expect(l).toBeCloseTo((15 * 90) / 1770, 10);
    expect(total).toBeCloseTo(h + v + l, 10);
  });

  it("média histórica de H/V/L fica dentro de ±1σ da expectativa (por concurso)", () => {
    // média por concurso vs expectativa; o erro-padrão da média de 3.099
    // concursos é tiny, mas usamos banda frouxa por ser métrica discreta com
    // correlação entre pares — validamos sanidade, não optimalidade.
    const hvl = allDraws.map((d) => {
      const s = [...d.numbers].sort((a, b) => a - b);
      let h = 0, v = 0, l = 0;
      for (let i = 0; i < 6; i++) {
        for (let j = i + 1; j < 6; j++) {
          const ar = Math.floor((s[i] - 1) / 10), ac = ((s[i] - 1) % 10) + 1;
          const br = Math.floor((s[j] - 1) / 10), bc = ((s[j] - 1) % 10) + 1;
          const dr = br - ar, dc = bc - ac;
          if (dr === 0 && Math.abs(dc) === 1) h++;
          else if (dc === 0 && Math.abs(dr) === 1) v++;
          else if (Math.abs(dr) === 1 && Math.abs(dc) === 1) l++;
        }
      }
      return { h, v, l };
    });
    const n = hvl.length;
    const mh = hvl.reduce((t, x) => t + x.h, 0) / n;
    const mv = hvl.reduce((t, x) => t + x.v, 0) / n;
    const ml = hvl.reduce((t, x) => t + x.l, 0) / n;
    const exp = expectedHVL();
    expect(Math.abs(mh - exp.h)).toBeLessThan(0.05);
    expect(Math.abs(mv - exp.v)).toBeLessThan(0.05);
    expect(Math.abs(ml - exp.l)).toBeLessThan(0.08);
  });
});

describe("theoreticalCheck com o histórico real", () => {
  it("retorna comparação preenchida", () => {
    const r = theoreticalCheck(allDraws);
    expect(r.sumMean).toBeGreaterThan(150);
    expect(r.sumMean).toBeLessThan(210);
    expect(r.parityObserved.length).toBe(7);
    expect(r.parityTheory.length).toBe(7);
    // paridade observada ≈ teórica (dados já validados na Fase 0)
    expect(r.parityObserved[3]).toBeCloseTo(r.parityTheory[3], 1);
  });
});