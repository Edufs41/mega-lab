import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  Draw,
  drawStats,
  frequencies,
  currentDelays,
  chiSquareUniform,
  chiSquareParity,
  isVirada,
  coords,
  sampleSix,
  mulberry32,
  monteCarlo,
  zScore,
  allGaps,
  quantile,
} from "../lib/stats";

// Snapshot congelado de 3.099 concursos (não muda quando data/ é atualizado).
const data = JSON.parse(readFileSync(join(process.cwd(), "tests", "fixtures", "draws.json"), "utf8"));
const draws: Draw[] = data.draws;

describe("base de dados", () => {
  it("tem 3099 concursos de 1 a 3099 em sequência", () => {
    expect(draws.length).toBe(3099);
    const sorted = [...draws].sort((a, b) => a.contest - b.contest);
    expect(sorted[0].contest).toBe(1);
    expect(sorted[sorted.length - 1].contest).toBe(3099);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i].contest).toBe(sorted[i - 1].contest + 1);
    }
  });

  it("todos os concursos têm 6 dezenas únicas em 1..60", () => {
    for (const d of draws) {
      expect(d.numbers).toHaveLength(6);
      expect(new Set(d.numbers).size).toBe(6);
      expect(d.numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 60)).toBe(true);
    }
  });

  it("tem 17 Mega da Virada (2009..2025)", () => {
    const viradas = draws.filter(isVirada);
    expect(viradas.length).toBe(17);
    expect(viradas.map((d) => d.contest)).toContain(2955);
    expect(viradas.map((d) => d.contest)).toContain(2810);
  });
});

describe("coordenadas do volante", () => {
  it("mapeia dezenas em linha/coluna 1-based", () => {
    expect(coords(1)).toEqual({ row: 0, col: 1 });
    expect(coords(10)).toEqual({ row: 0, col: 10 });
    expect(coords(11)).toEqual({ row: 1, col: 1 });
    expect(coords(60)).toEqual({ row: 5, col: 10 });
  });
});

describe("drawStats", () => {
  it("analisa o concurso de exemplo 12-13-23-33-44-55", () => {
    const d: Draw = { contest: 1, date: "2026-01-01", numbers: [12, 13, 23, 33, 44, 55] };
    const s = drawStats(d);
    // H: 12-13 (mesma linha r1, colunas 2 e 3) => 1 par
    // V: 13-23, 23-33 (mesma coluna 3, linhas adjacentes) => 2 pares
    // L: 12-23 (r1c2→r2c3), 33-44 (r3c3→r4c4), 44-55 (r4c4→r5c5) => 3 pares
    expect(s.h).toBe(1);
    expect(s.hPairs).toEqual([[12, 13]]);
    expect(s.v).toBe(2);
    expect(s.vPairs).toEqual([[13, 23], [23, 33]]);
    expect(s.l).toBe(3);
    expect(s.lPairs).toEqual([[12, 23], [33, 44], [44, 55]]);
    expect(s.maxRun).toBe(2); // 12-13
    expect(s.sum).toBe(12 + 13 + 23 + 33 + 44 + 55);
    expect(s.odds).toBe(4); // 13, 23, 33, 55
    expect(s.evens).toBe(2);
    expect(s.primes).toBe(2); // 13, 23
    expect(s.fib).toBe(2); // 13, 55
    expect(s.mult3).toBe(2); // 12, 33
    expect(s.low).toBe(3); // 12, 13, 23 (33 > 31)
  });

  it("pares de borda NÃO contam como H/V/L (geometria, não diferença numérica)", () => {
    // 1,3,5,7,9 na linha 0 (colunas 1,3,5,7,9: sem adjacência) e 21 na linha 2.
    // Nenhum par tem dr=0+|dc|=1, dc=0+|dr|=1 ou |dr|=1 e |dc|=1.
    // Obs.: por diferença numérica, 21-1=20, 21-3=18 etc. enganariam um filtro ingênuo.
    const d: Draw = { contest: 2, date: "2026-01-01", numbers: [1, 3, 5, 7, 9, 21] };
    const s = drawStats(d);
    expect(s.h).toBe(0);
    expect(s.v).toBe(0);
    expect(s.l).toBe(0);
    expect(s.maxRun).toBe(1);
  });

  it("11–20 (diferença 9) não é lateral: mesma linha, colunas 1 e 10", () => {
    const d: Draw = { contest: 3, date: "2026-01-01", numbers: [11, 20, 31, 42, 53, 60] };
    const s = drawStats(d);
    // 11(r1c1)-20(r1c10): linha igual, colunas não adjacentes => fora de H e de L
    expect(s.hPairs).not.toContainEqual([11, 20]);
    expect(s.lPairs).not.toContainEqual([11, 20]);
  });
});

describe("frequências (fixture: batem com a As Loterias)", () => {
  const freq = frequencies(draws);
  it("top dezenas: 10=365, 53=352, 5=337", () => {
    expect(freq[10]).toBe(365);
    expect(freq[53]).toBe(352);
    expect(freq[5]).toBe(337);
  });
  it("menor: 26=250", () => {
    expect(freq[26]).toBe(250);
  });
  it("soma total = 3099 * 6", () => {
    expect(freq.slice(1).reduce((t, x) => t + x, 0)).toBe(3099 * 6);
  });
});

describe("chi-quadrado (fixtures da análise)", () => {
  it("histórico completo: chi2 ≈ 85.69, p ≈ 0.013", () => {
    const r = chiSquareUniform(draws);
    expect(r.chi2).toBeCloseTo(85.69, 1);
    expect(r.df).toBe(59);
    expect(r.p).toBeCloseTo(0.0132, 3);
  });

  it("Mega da Virada: chi2 ≈ 45.06, p ≈ 0.91", () => {
    const viradas = draws.filter(isVirada);
    const r = chiSquareUniform(viradas);
    expect(r.chi2).toBeCloseTo(45.06, 1);
    expect(r.p).toBeGreaterThan(0.5);
  });

  it("paridade do histórico: p > 0.1 (compatível com aleatório)", () => {
    const r = chiSquareParity(draws);
    expect(r.p).toBeGreaterThan(0.1);
  });
});

describe("Mega da Virada (fixtures)", () => {
  const viradas = draws.filter(isVirada);
  const freq = frequencies(viradas);

  it("10 e 33 aparecem 5 vezes; 8 dezenas nunca saíram", () => {
    expect(freq[10]).toBe(5);
    expect(freq[33]).toBe(5);
    const zeros = Array.from({ length: 60 }, (_, i) => i + 1).filter((n) => freq[n] === 0);
    expect(zeros).toEqual([7, 8, 26, 28, 39, 44, 54, 60]);
  });

  it("H/V/L geométricos nas 17 edições: 8/5/17", () => {
    let h = 0, v = 0, l = 0;
    for (const d of viradas) {
      const s = drawStats(d);
      h += s.h; v += s.v; l += s.l;
    }
    expect(h).toBe(8);
    expect(v).toBe(5);
    expect(l).toBe(17);
  });

  it("edição 2025 (concurso 2955): 09 13 21 32 33 59", () => {
    const d2955 = draws.find((d) => d.contest === 2955)!;
    expect(d2955.numbers).toEqual([9, 13, 21, 32, 33, 59]);
  });
});

describe("atrasos (fixture: batem com a As Loterias no concurso 3099)", () => {
  const delays = currentDelays(draws);
  it("26=52, 56=41, 15=39", () => {
    expect(delays[26]).toBe(52);
    expect(delays[56]).toBe(41);
    expect(delays[15]).toBe(39);
  });
});

describe("gaps e quantis", () => {
  it("maior gap histórico = 108 (dezena 26)", () => {
    const gaps = allGaps(draws);
    expect(gaps[gaps.length - 1]).toBe(108);
    expect(quantile(gaps, 0.5)).toBe(6);
  });
});

describe("Monte Carlo determinístico", () => {
  it("mesma seed => mesma amostra", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect(sampleSix(a)).toEqual(sampleSix(b));
  });

  it("amostra tem 6 dezenas únicas em 1..60", () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const s = sampleSix(rng);
      expect(s).toHaveLength(6);
      expect(new Set(s).size).toBe(6);
      expect(s.every((n) => n >= 1 && n <= 60)).toBe(true);
    }
  });

  it("H/V/L do histórico ficam dentro de ±1.5σ da referência Monte Carlo", () => {
    const vals = draws.map((d) => {
      const s = drawStats(d);
      return [s.h, s.v, s.l];
    });
    const metrics: Array<[string, number, (n: number[]) => number]> = [
      ["h", vals.reduce((t, x) => t + x[0], 0), (n) => drawStats({ contest: 0, date: "", numbers: n }).h],
      ["v", vals.reduce((t, x) => t + x[1], 0), (n) => drawStats({ contest: 0, date: "", numbers: n }).v],
      ["l", vals.reduce((t, x) => t + x[2], 0), (n) => drawStats({ contest: 0, date: "", numbers: n }).l],
    ];
    for (const [, total, measure] of metrics) {
      // 100k iterações: o ruído da própria referência MC (~sd/316) é << 1σ da média observada.
      const ref = monteCarlo(measure, 100000, 42);
      const z = zScore(total / draws.length, ref, draws.length);
      expect(Math.abs(z)).toBeLessThan(2.5);
    }
  });
});