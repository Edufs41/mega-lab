import { describe, it, expect } from "vitest";
import { scoreGame, calibrate } from "../lib/patterns";
import draws from "./fixtures/draws.json";
import type { Draw } from "../lib/stats";

const allDraws = draws.draws as Draw[];

describe("validação de entrada", () => {
  it("rejeita jogo inválido", () => {
    expect(() => scoreGame([1, 2, 3, 4, 5])).toThrow(); // só 5
    expect(() => scoreGame([1, 2, 3, 4, 5, 5])).toThrow(); // repetida
    expect(() => scoreGame([0, 2, 3, 4, 5, 6])).toThrow(); // fora do intervalo
    expect(() => scoreGame([1, 2, 3, 4, 5, 61])).toThrow();
  });

  it("é determinístico", () => {
    const a = scoreGame([4, 15, 23, 33, 42, 58]);
    const b = scoreGame([58, 42, 33, 23, 15, 4]); // mesma dezena, outra ordem
    expect(a.score).toBe(b.score);
    expect(a.verdict).toBe(b.verdict);
  });

  it("score sempre em 0–100 e breakdown soma ao score", () => {
    const r = scoreGame([7, 19, 28, 36, 44, 55]);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    const sumPoints = Math.round(r.breakdown.reduce((t, a) => t + a.points, 0));
    expect(Math.abs(sumPoints - r.score)).toBeLessThanOrEqual(1); // arredondamento por eixo
    expect(r.breakdown).toHaveLength(6);
    expect(r.breakdown.reduce((t, a) => t + a.max, 0)).toBe(100);
  });
});

describe("jogos patológicos pontuam baixo", () => {
  it("1-2-3-4-5-6 (sequência total + todos ≤ 31)", () => {
    const r = scoreGame([1, 2, 3, 4, 5, 6], { previous: [1, 2, 3, 4, 5, 6] });
    expect(r.score).toBeLessThanOrEqual(45);
    expect(r.verdict).not.toBe("Equilibrado");
    expect(r.flags.join(" ")).toMatch(/sequência|popular/i);
  });

  it("todos pares (paridade extrema)", () => {
    const r = scoreGame([2, 4, 6, 8, 10, 12]);
    expect(r.score).toBeLessThanOrEqual(50);
    expect(r.flags.join(" ")).toMatch(/paridade extrema/i);
  });

  it("linha inteira do volante (11–16) é questionável", () => {
    const r = scoreGame([11, 12, 13, 14, 15, 16], { previous: [11, 12, 13, 14, 15, 16] });
    expect(r.score).toBeLessThanOrEqual(45);
  });

  it("repetir o concurso anterior penaliza o eixo de repetição", () => {
    const prev = [5, 12, 23, 34, 45, 56];
    const same = scoreGame(prev, { previous: prev });
    const diff = scoreGame([6, 13, 24, 35, 46, 57], { previous: prev });
    const repAxis = same.breakdown.find((a) => a.axis === "repeat")!;
    expect(repAxis.points).toBeLessThanOrEqual(1); // 6 repetidas → 8 * 0.1
    expect(same.score).toBeLessThan(diff.score + 5);
  });
});

describe("jogos equilibrados pontuam alto", () => {
  it("concurso real 2955 (09-13-21-32-33-59) é Equilibrado", () => {
    const r = scoreGame([9, 13, 21, 32, 33, 59]);
    expect(r.score).toBeGreaterThanOrEqual(75);
    expect(r.verdict).toBe("Equilibrado");
    // todos os eixos com pontuação plena, exceto paridade (5 ímpares)
    const par = r.breakdown.find((a) => a.axis === "parity")!;
    expect(par.points).toBeLessThan(par.max);
  });

  it("jogo bem distribuído genérico ≥ 70", () => {
    const r = scoreGame([4, 17, 26, 38, 45, 59]);
    expect(r.score).toBeGreaterThanOrEqual(70);
  });

  it("soma fora da faixa central perde o eixo de soma", () => {
    const r = scoreGame([51, 52, 53, 54, 55, 56]); // soma 331, extrema
    const sum = r.breakdown.find((a) => a.axis === "sumBand")!;
    expect(sum.points).toBe(0);
  });
});

describe("calibração contra os 3.099 concursos históricos", () => {
  it("score mediano dos sorteios reais é alto (o heurístico não exclui resultados comuns)", () => {
    const cal = calibrate(allDraws);
    expect(cal.min).toBeGreaterThanOrEqual(0);
    expect(cal.max).toBeLessThanOrEqual(100);
    expect(cal.median).toBeGreaterThanOrEqual(65);
    expect(cal.ge60).toBeGreaterThanOrEqual(0.6);
    expect(cal.ge70).toBeGreaterThanOrEqual(0.35);
  });

  it("todos os scores do histórico estão em 0–100", () => {
    const cal = calibrate(allDraws);
    expect(cal.scores).toHaveLength(allDraws.length);
    for (const s of cal.scores) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
});