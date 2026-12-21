import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Invariantes dos dados vivos (data/draws.json) — valem para qualquer
 * quantidade de concursos, então continuam passando após a auto-atualização
 * agendada. Os valores históricos exatos (3.099 concursos, χ² etc.) ficam no
 * snapshot congelado tests/fixtures/draws.json.
 */
const raw = JSON.parse(readFileSync(join(process.cwd(), "data", "draws.json"), "utf8"));
const draws = raw.draws as { contest: number; date: string; numbers: number[] }[];

describe("dados vivos (data/draws.json)", () => {
  it("payload coerente com a lista de concursos", () => {
    expect(draws.length).toBe(raw.count);
    expect(raw.firstContest).toBe(1);
    expect(raw.lastContest).toBe(draws[draws.length - 1].contest);
    expect(raw.lastContest).toBeGreaterThanOrEqual(3099);
  });

  it("concursos sequenciais de 1 a N", () => {
    for (let i = 0; i < draws.length; i++) {
      expect(draws[i].contest).toBe(i + 1);
    }
  });

  it("cada sorteio tem 6 dezenas distintas em 1..60", () => {
    for (const d of draws) {
      expect(d.numbers).toHaveLength(6);
      expect(new Set(d.numbers).size).toBe(6);
      expect(d.numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 60)).toBe(true);
    }
  });

  it("datas ISO válidas e não decrescentes", () => {
    let prev = "";
    for (const d of draws) {
      expect(/^\d{4}-\d{2}-\d{2}$/.test(d.date)).toBe(true);
      expect(d.date >= prev).toBe(true);
      prev = d.date;
    }
  });

  it("meta.json coerente com draws.json", () => {
    const meta = JSON.parse(readFileSync(join(process.cwd(), "data", "meta.json"), "utf8"));
    expect(meta.drawsCount).toBe(draws.length);
    expect(meta.lastContest).toBe(raw.lastContest);
    expect(meta.lastDate).toBe(draws[draws.length - 1].date);
  });
});
