import type { DifficultyLevel } from "../../types/domain";

export type MathOperation = "+" | "-" | "×";
export type MathMode = "mixed" | MathOperation;

export interface MathProblem {
  a: number;
  b: number;
  op: MathOperation;
  answer: number;
  expression: string;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateMathProblem(difficulty: DifficultyLevel, mode: MathMode): MathProblem {
  const ops: MathOperation[] = mode === "mixed" ? ["+", "-", "×"] : [mode];
  const op = ops[randomInt(0, ops.length - 1)] ?? "+";

  let a = 12;
  let b = 15;

  if (op === "+") {
    if (difficulty === "gentle") {
      a = randomInt(11, 49);
      b = randomInt(11, 49);
    } else if (difficulty === "standard") {
      a = randomInt(24, 98);
      b = randomInt(17, 94);
    } else {
      a = randomInt(125, 489);
      b = randomInt(87, 368);
    }
    return { a, b, op, answer: a + b, expression: `${a} + ${b}` };
  }

  if (op === "-") {
    if (difficulty === "gentle") {
      a = randomInt(32, 89);
      b = randomInt(11, a - 5);
    } else if (difficulty === "standard") {
      a = randomInt(54, 150);
      b = randomInt(18, a - 9);
    } else {
      a = randomInt(240, 790);
      b = randomInt(68, a - 25);
    }
    return { a, b, op, answer: a - b, expression: `${a} − ${b}` };
  }

  // Multiplication
  if (difficulty === "gentle") {
    a = randomInt(11, 24);
    b = randomInt(3, 9);
  } else if (difficulty === "standard") {
    a = randomInt(12, 34);
    b = randomInt(11, 26);
  } else {
    a = randomInt(23, 68);
    b = randomInt(14, 49);
  }
  return { a, b, op, answer: a * b, expression: `${a} × ${b}` };
}

/**
 * Generates a calm, human-friendly mental decomposition explaining HOW to compute the problem.
 */
export function decomposeMathProblem(problem: MathProblem): string[] {
  const { a, b, op, answer } = problem;

  if (op === "+") {
    const bTens = Math.floor(b / 10) * 10;
    const bOnes = b % 10;
    if (bOnes === 0 || bTens === 0) {
      return [`Сложите напрямую: ${a} + ${b} = ${answer}.`];
    }
    const mid = a + bTens;
    return [
      `Разложите второе число: ${b} = ${bTens} + ${bOnes}.`,
      `Прибавьте десятки: ${a} + ${bTens} = ${mid}.`,
      `Добавьте единицы: ${mid} + ${bOnes} = ${answer}.`,
    ];
  }

  if (op === "-") {
    const bTens = Math.floor(b / 10) * 10;
    const bOnes = b % 10;
    if (bOnes === 0 || bTens === 0) {
      return [`Вычтите напрямую: ${a} − ${b} = ${answer}.`];
    }
    const mid = a - bTens;
    return [
      `Разложите вычитаемое: ${b} = ${bTens} + ${bOnes}.`,
      `Сначала вычтите десятки: ${a} − ${bTens} = ${mid}.`,
      `Затем вычтите единицы: ${mid} − ${bOnes} = ${answer}.`,
    ];
  }

  // Multiplication decomposition via distributivity
  const bTens = Math.floor(b / 10) * 10;
  const bOnes = b % 10;
  if (bTens === 0) {
    const aTens = Math.floor(a / 10) * 10;
    const aOnes = a % 10;
    if (aTens === 0) {
      return [`Табличное умножение: ${a} × ${b} = ${answer}.`];
    }
    const p1 = aTens * b;
    const p2 = aOnes * b;
    return [
      `Разложите первое число: ${a} = ${aTens} + ${aOnes}.`,
      `Умножьте по частям: ${aTens} × ${b} = ${p1} и ${aOnes} × ${b} = ${p2}.`,
      `Сложите результаты: ${p1} + ${p2} = ${answer}.`,
    ];
  }
  const part1 = a * bTens;
  const part2 = a * bOnes;
  if (bOnes === 0) {
    return [`Умножьте на ${b / 10} и добавьте ноль: ${a} × ${b} = ${answer}.`];
  }
  return [
    `Разложите второй множитель: ${b} = ${bTens} + ${bOnes}.`,
    `Вычислите ${a} × ${bTens} = ${part1}.`,
    `Вычислите ${a} × ${bOnes} = ${part2}.`,
    `Сложите обе части: ${part1} + ${part2} = ${answer}.`,
  ];
}
