export type PegState = [number[], number[], number[]];

export interface MoveResult {
  ok: boolean;
  state: PegState;
  reason?: string;
}

export function createInitialTowers(diskCount: number): PegState {
  const clamped = Math.max(3, Math.min(5, Math.round(diskCount)));
  const start: number[] = [];
  for (let size = clamped; size >= 1; size -= 1) {
    start.push(size);
  }
  return [start, [], []];
}

export function optimalMoves(diskCount: number): number {
  return Math.pow(2, diskCount) - 1;
}

export function canMoveDisk(state: PegState, fromPeg: number, toPeg: number): boolean {
  if (fromPeg === toPeg) return false;
  if (fromPeg < 0 || fromPeg > 2 || toPeg < 0 || toPeg > 2) return false;
  const source = state[fromPeg];
  const target = state[toPeg];
  if (!source || !target || source.length === 0) return false;
  const movingDisk = source[source.length - 1];
  const targetTop = target[target.length - 1];
  if (movingDisk === undefined) return false;
  if (targetTop === undefined) return true;
  return movingDisk < targetTop;
}

export function applyMove(state: PegState, fromPeg: number, toPeg: number): MoveResult {
  if (fromPeg === toPeg) {
    return { ok: false, state, reason: "Выберите другой стержень." };
  }
  const source = state[fromPeg];
  const target = state[toPeg];
  if (!source || !target || source.length === 0) {
    return { ok: false, state, reason: "На выбранном стержне нет дисков." };
  }
  if (!canMoveDisk(state, fromPeg, toPeg)) {
    return {
      ok: false,
      state,
      reason: "Нельзя положить больший диск на меньший.",
    };
  }

  const next: PegState = [[...state[0]], [...state[1]], [...state[2]]];
  const disk = next[fromPeg]?.pop();
  if (disk !== undefined) {
    next[toPeg]?.push(disk);
  }
  return { ok: true, state: next };
}

export function isTowersSolved(state: PegState, diskCount: number): boolean {
  return state[2].length === diskCount;
}
