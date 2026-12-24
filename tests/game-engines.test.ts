import { describe, expect, it } from "vitest";
import { decomposeMathProblem, generateMathProblem } from "../src/lib/games/mentalMath";
import { evaluateNBack, generateNBackSequence } from "../src/lib/games/nBack";
import { generateStroopTrials } from "../src/lib/games/stroop";
import {
  applyMove,
  canMoveDisk,
  createInitialTowers,
  isTowersSolved,
  optimalMoves,
} from "../src/lib/games/hanoi";

describe("Mental Math engine", () => {
  it("generates accurate arithmetic problems across difficulties", () => {
    for (const diff of ["gentle", "standard", "deep"] as const) {
      const add = generateMathProblem(diff, "+");
      expect(add.answer).toBe(add.a + add.b);
      expect(decomposeMathProblem(add).length).toBeGreaterThanOrEqual(1);

      const sub = generateMathProblem(diff, "-");
      expect(sub.answer).toBe(sub.a - sub.b);
      expect(sub.answer).toBeGreaterThan(0);
      expect(decomposeMathProblem(sub).length).toBeGreaterThanOrEqual(1);

      const mul = generateMathProblem(diff, "×");
      expect(mul.answer).toBe(mul.a * mul.b);
      expect(decomposeMathProblem(mul).join(" ")).toContain(String(mul.answer));
    }
  });
});

describe("N-Back engine", () => {
  it("creates sequences with valid target markers and scores accurately", () => {
    for (const n of [1, 2, 3] as const) {
      const trials = generateNBackSequence(n, 10 + n);
      expect(trials).toHaveLength(10 + n);
      expect(trials.slice(0, n).every((t) => !t.isTarget)).toBe(true);
      expect(trials.some((t) => t.isTarget)).toBe(true);

      const perfect = new Map<number, boolean>();
      for (const t of trials) {
        if (t.isTarget) perfect.set(t.index, true);
      }
      const res = evaluateNBack(trials, perfect, n);
      expect(res.accuracy).toBe(100);
      expect(res.falseAlarms).toBe(0);
      expect(res.misses).toBe(0);
    }
  });
});

describe("Stroop engine", () => {
  it("switches rules periodically and computes correct target colors", () => {
    const trials = generateStroopTrials(12, 4);
    expect(trials).toHaveLength(12);
    expect(trials[0]?.rule).toBe("color");
    expect(trials[4]?.rule).toBe("word");
    expect(trials[8]?.rule).toBe("color");
    for (const t of trials) {
      expect(t.correctColorId).toBe(t.rule === "color" ? t.inkColorId : t.wordColorId);
    }
  });
});

describe("Towers / Hanoi engine", () => {
  it("blocks illegal moves (larger disk onto smaller) and solves optimally in 7 moves for 3 disks", () => {
    expect(optimalMoves(3)).toBe(7);
    expect(optimalMoves(4)).toBe(15);
    expect(optimalMoves(5)).toBe(31);

    let board = createInitialTowers(3);
    const m1 = applyMove(board, 0, 2); // disk 1 -> peg 2
    expect(m1.ok).toBe(true);
    board = m1.state;

    // Illegal: disk 2 onto disk 1
    expect(canMoveDisk(board, 0, 2)).toBe(false);
    const illegal = applyMove(board, 0, 2);
    expect(illegal.ok).toBe(false);
    expect(illegal.reason).toContain("Нельзя положить больший диск на меньший");

    // Finish optimal 7-move solution
    const moves: Array<[number, number]> = [
      [0, 1],
      [2, 1],
      [0, 2],
      [1, 0],
      [1, 2],
      [0, 2],
    ];
    for (const [from, to] of moves) {
      const r = applyMove(board, from, to);
      expect(r.ok).toBe(true);
      board = r.state;
    }
    expect(isTowersSolved(board, 3)).toBe(true);
  });
});
