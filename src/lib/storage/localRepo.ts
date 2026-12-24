import type {
  AssociativeBridgeRecord,
  CreativeArtifactRecord,
  GameSessionRecord,
  ReflectionRecord,
  SereinState,
  ThemeMode,
} from "../../types/domain";
import { makeClientId } from "../validation";

const STORAGE_KEY = "serein:v1:state";

function createDefaultState(): SereinState {
  return {
    userId: makeClientId("user"),
    theme: "light",
    sessions: [],
    reflections: [],
    bridges: [],
    artifacts: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function loadLocalState(): SereinState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultState();
      saveLocalState(fresh);
      return fresh;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return createDefaultState();

    const userId =
      typeof parsed.userId === "string" && parsed.userId.length >= 8
        ? parsed.userId
        : makeClientId("user");
    const theme: ThemeMode = parsed.theme === "dark" ? "dark" : "light";
    const sessions = Array.isArray(parsed.sessions) ? (parsed.sessions as GameSessionRecord[]) : [];
    const reflections = Array.isArray(parsed.reflections)
      ? (parsed.reflections as ReflectionRecord[])
      : [];
    const bridges = Array.isArray(parsed.bridges)
      ? (parsed.bridges as AssociativeBridgeRecord[])
      : [];
    const artifacts = Array.isArray(parsed.artifacts)
      ? (parsed.artifacts as CreativeArtifactRecord[])
      : [];

    return { userId, theme, sessions, reflections, bridges, artifacts };
  } catch {
    return createDefaultState();
  }
}

export function saveLocalState(state: SereinState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or privacy mode fallback — ignore cleanly without crashing UI
  }
}
