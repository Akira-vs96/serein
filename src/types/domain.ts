export type ThemeMode = "light" | "dark";
export type DifficultyLevel = "gentle" | "standard" | "deep";

export type CategorySlug =
  | "logic"
  | "memory"
  | "attention"
  | "mindfulness"
  | "eq";

export interface Category {
  id: string;
  slug: CategorySlug;
  title: string;
  description: string;
  sortOrder: number;
}

export interface GameDefinition {
  id: string;
  categorySlug: CategorySlug;
  slug: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  iconName: string;
}

export interface GameSessionRecord {
  id: string;
  gameId: string;
  score: number;
  accuracy: number | null;
  durationSec: number;
  difficulty: DifficultyLevel;
  completedAt: string;
}

export interface ReflectionRecord {
  id: string;
  sessionId: string | null;
  promptText: string;
  responseText: string;
  moodRating: number | null;
  createdAt: string;
}

export interface AssociativeBridgeRecord {
  id: string;
  startConcept: string;
  endConcept: string;
  steps: string[];
  createdAt: string;
}

export interface CreativeArtifactItem {
  key: string;
  order: number;
  content: string;
}

export interface CreativeArtifactRecord {
  id: string;
  gameId: string;
  title: string;
  summary: string;
  items: CreativeArtifactItem[];
  createdAt: string;
}

export interface CognitiveBias {
  id: string;
  name: string;
  description: string;
  healthyHabit: string;
}

export interface BiasScenario {
  id: string;
  correctBiasId: string;
  contextTitle: string;
  scenarioText: string;
  explanation: string;
  healthyReframe: string;
}

export interface PuzzleQuestionNode {
  id: string;
  puzzleId: string;
  parentQuestionId: string | null;
  questionText: string;
  answerType: "yes" | "no" | "irrelevant";
  hintText: string;
  sortOrder: number;
}

export interface SituationPuzzle {
  id: string;
  title: string;
  premise: string;
  solution: string;
  difficulty: DifficultyLevel;
  questions: PuzzleQuestionNode[];
}

export interface ReframingPrompt {
  id: string;
  category: string;
  harshPhrase: string;
  examples: string[];
}

export interface ButterflyStarter {
  id: string;
  title: string;
  description: string;
}

export interface SereinState {
  userId: string;
  theme: ThemeMode;
  sessions: GameSessionRecord[];
  reflections: ReflectionRecord[];
  bridges: AssociativeBridgeRecord[];
  artifacts: CreativeArtifactRecord[];
}

export interface SessionCompletionPayload {
  gameId: string;
  score: number;
  accuracy: number | null;
  durationSec: number;
  difficulty: DifficultyLevel;
  summaryLine: string;
}
