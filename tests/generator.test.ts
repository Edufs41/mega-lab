import { describe, it, expect } from "vitest";
import { generateGames, gamesStats, generateRandomGame, mulberry32 } from "../lib/generator";
import { TOTAL_COMBOS, BET_PRICE } from "../lib/probability";

const VALID = (nums: number[]) =>
  nums.length === 6 &&
  new Set(nums).size === 6 &&
  nums.every((n) => Number.isInteger(n) && n >= 1 && n <= 60);

describe("gerador de jogos", () => {
  it("gera jogos válidos e ordenados", () => {
    const games = generateGames({ count: 10, mode: "balanced", seed: 42 });
    expect(games).toHaveLength(10);
    for (const g of games) {
      expect(VALID(g.numbers)).toBe(true);
      expect(g.numbers).toEqual([...g.numbers].sort((a, b) => a - b));
      expect(g.score).toBeGreaterThanOrEqual(0);
      expect(g.score).toBeLessThanOrEqual(100);
    }
  });

  it("é determinístico com a mesma seed", () => {
    const a = generateGames({ count: 5, mode: "balanced", seed: 7, previous: [1, 2, 3, 4, 5, 6] });
    const b = generateGames({ count: 5, mode: "balanced", seed: 7, previous: [1, 2, 3, 4, 5, 6] });
    expect(a.map((g) => g.numbers.join(","))).toEqual(b.map((g) => g.numbers.join(",")));
    expect(a.map((g) => g.score)).toEqual(b.map((g) => g.score));
  });

  it("sem seed, gera jogos válidos (aleatório)", () => {
    const games = generateGames({ count: 3, mode: "random" });
    expect(games).toHaveLength(3);
    for (const g of games) expect(VALID(g.numbers)).toBe(true);
  });

  it("lote sem jogos duplicados", () => {
    const games = generateGames({ count: 10, seed: 123 });
    const keys = games.map((g) => g.numbers.join(","));
    expect(new Set(keys).size).toBe(10);
  });

  it("modo equilibrado pontua alto (perfil histórico)", () => {
    const games = generateGames({ count: 3, mode: "balanced", seed: 99 });
    for (const g of games) expect(g.score).toBeGreaterThanOrEqual(90);
  });

  it("não repete o concurso anterior em excesso", () => {
    const previous = [3, 17, 26, 38, 45, 59];
    const games = generateGames({ count: 5, mode: "balanced", seed: 5, previous });
    for (const g of games) {
      expect(g.numbers.filter((n) => previous.includes(n)).length).toBeLessThanOrEqual(3);
    }
  });

  it("clamp de quantidade (1–10)", () => {
    expect(generateGames({ count: 0, seed: 1 })).toHaveLength(1);
    expect(generateGames({ count: 999, seed: 1 })).toHaveLength(10);
  });

  it("modo aleatório também pontua (score visível)", () => {
    const games = generateGames({ count: 2, mode: "random", seed: 3 });
    for (const g of games) {
      expect(g.score).toBeGreaterThanOrEqual(0);
      expect(g.verdict).toBeTruthy();
    }
  });

  it("generateRandomGame cobre todas as dezenas com amostras suficientes", () => {
    const rng = mulberry32(1);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) for (const n of generateRandomGame(rng)) seen.add(n);
    expect(seen.size).toBe(60);
  });
});

describe("estatísticas do lote", () => {
  it("custo e odds de um jogo simples", () => {
    const s1 = gamesStats(1);
    expect(s1.cost).toBe(BET_PRICE);
    expect(s1.pSena).toBe(1 / TOTAL_COMBOS);
    expect(s1.oneIn).toBe(TOTAL_COMBOS);
  });

  it("lote de n jogos: chance linear, custo linear", () => {
    const s10 = gamesStats(10);
    expect(s10.cost).toBe(10 * BET_PRICE);
    expect(s10.pSena).toBeCloseTo(10 / TOTAL_COMBOS);
    expect(s10.oneIn).toBe(TOTAL_COMBOS / 10);
    const s1 = gamesStats(1);
    expect(s10.pQuina).toBeGreaterThan(s1.pQuina);
    expect(s10.pQuina).toBeLessThanOrEqual(1);
  });
});
