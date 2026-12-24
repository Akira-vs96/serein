export type StroopColorId = "sage" | "indigo" | "ochre" | "rose";
export type StroopRule = "color" | "word";

export interface StroopColorDef {
  id: StroopColorId;
  label: string;
  hexLight: string;
  hexDark: string;
}

export const STROOP_COLORS: StroopColorDef[] = [
  { id: "sage", label: "Зелёный", hexLight: "#2E6F65", hexDark: "#63B3A4" },
  { id: "indigo", label: "Синий", hexLight: "#3F5D8A", hexDark: "#7FA4DB" },
  { id: "ochre", label: "Янтарный", hexLight: "#A66E38", hexDark: "#DFAA6C" },
  { id: "rose", label: "Бордовый", hexLight: "#9E4F5E", hexDark: "#DA8A99" },
];

export interface StroopTrial {
  index: number;
  wordColorId: StroopColorId;
  inkColorId: StroopColorId;
  rule: StroopRule;
  isIncongruent: boolean;
  correctColorId: StroopColorId;
}

export function generateStroopTrials(count: number, flipEvery = 4): StroopTrial[] {
  const trials: StroopTrial[] = [];
  for (let i = 0; i < count; i += 1) {
    const rule: StroopRule = Math.floor(i / flipEvery) % 2 === 0 ? "color" : "word";
    const wordIdx = Math.floor(Math.random() * STROOP_COLORS.length);
    const wordDef = STROOP_COLORS[wordIdx] ?? STROOP_COLORS[0]!;
    const makeIncongruent = Math.random() < 0.78;

    let inkDef = wordDef;
    if (makeIncongruent) {
      let inkIdx = Math.floor(Math.random() * STROOP_COLORS.length);
      while (inkIdx === wordIdx) {
        inkIdx = Math.floor(Math.random() * STROOP_COLORS.length);
      }
      inkDef = STROOP_COLORS[inkIdx] ?? STROOP_COLORS[1]!;
    }

    trials.push({
      index: i,
      wordColorId: wordDef.id,
      inkColorId: inkDef.id,
      rule,
      isIncongruent: wordDef.id !== inkDef.id,
      correctColorId: rule === "color" ? inkDef.id : wordDef.id,
    });
  }
  return trials;
}

export function getColorLabel(id: StroopColorId): string {
  return STROOP_COLORS.find((c) => c.id === id)?.label ?? id;
}
