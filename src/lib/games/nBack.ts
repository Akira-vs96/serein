export interface NBackTrial {
  index: number;
  position: number; // 0..8 on 3x3 grid
  isTarget: boolean;
}

export interface NBackScore {
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
  accuracy: number;
  score: number;
}

export function generateNBackSequence(nLevel: 1 | 2 | 3, totalTrials: number): NBackTrial[] {
  const trials: NBackTrial[] = [];
  const targetProbability = 0.34;

  for (let i = 0; i < totalTrials; i += 1) {
    const canBeTarget = i >= nLevel;
    const forceTarget = canBeTarget && Math.random() < targetProbability;

    if (forceTarget) {
      const prev = trials[i - nLevel];
      trials.push({
        index: i,
        position: prev ? prev.position : 0,
        isTarget: true,
      });
    } else {
      const forbidden = canBeTarget ? trials[i - nLevel]?.position : undefined;
      let pos = Math.floor(Math.random() * 9);
      while (pos === forbidden) {
        pos = Math.floor(Math.random() * 9);
      }
      trials.push({
        index: i,
        position: pos,
        isTarget: false,
      });
    }
  }

  // Guarantee at least one target in any playable sequence
  if (totalTrials > nLevel && !trials.some((t) => t.isTarget)) {
    const targetIdx = nLevel + Math.floor((totalTrials - nLevel) / 2);
    const ref = trials[targetIdx - nLevel];
    if (ref && trials[targetIdx]) {
      trials[targetIdx] = { index: targetIdx, position: ref.position, isTarget: true };
    }
  }

  return trials;
}

export function evaluateNBack(
  trials: NBackTrial[],
  responses: Map<number, boolean>,
  nLevel: 1 | 2 | 3,
): NBackScore {
  let hits = 0;
  let misses = 0;
  let falseAlarms = 0;
  let correctRejections = 0;

  for (const trial of trials) {
    if (trial.index < nLevel) continue;
    const pressed = responses.get(trial.index) === true;
    if (trial.isTarget && pressed) hits += 1;
    else if (trial.isTarget && !pressed) misses += 1;
    else if (!trial.isTarget && pressed) falseAlarms += 1;
    else correctRejections += 1;
  }

  const totalEvaluated = hits + misses + falseAlarms + correctRejections;
  const accuracy =
    totalEvaluated > 0 ? Math.round(((hits + correctRejections) / totalEvaluated) * 100) : 100;
  const score = Math.max(0, hits * 20 + correctRejections * 5 - falseAlarms * 8);

  return { hits, misses, falseAlarms, correctRejections, accuracy, score };
}
