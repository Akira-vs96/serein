import type {
  AssociativeBridgeRecord,
  CreativeArtifactRecord,
  GameSessionRecord,
  ReflectionRecord,
  SereinState,
  ThemeMode,
} from "../../types/domain";
import { loadLocalState, saveLocalState } from "./localRepo";

export type SyncMode = "cloud" | "local";

async function safeFetch(url: string, init?: RequestInit): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) return null;
    return res;
  } catch {
    return null;
  }
}

export function mergeSereinStates(
  current: SereinState,
  remote: Partial<SereinState>,
): SereinState {
  const mergeById = <T extends { id: string }>(localItems: T[], remoteItems: T[] | undefined): T[] => {
    const map = new Map<string, T>();
    for (const item of remoteItems ?? []) map.set(item.id, item);
    for (const item of localItems) map.set(item.id, item);
    return Array.from(map.values());
  };

  return {
    ...current,
    sessions: mergeById(current.sessions, remote.sessions).sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt),
    ),
    reflections: mergeById(current.reflections, remote.reflections).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    bridges: mergeById(current.bridges, remote.bridges).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    artifacts: mergeById(current.artifacts, remote.artifacts).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
  };
}

export async function probeCloudAndSync(local: SereinState): Promise<{
  syncMode: SyncMode;
  remoteState: Partial<SereinState> | null;
}> {
  const health = await safeFetch("/api/health", { method: "GET" });
  if (!health) {
    return { syncMode: "local", remoteState: null };
  }
  try {
    const payload = (await health.json()) as { ok?: boolean };
    if (payload.ok !== true) {
      return { syncMode: "local", remoteState: null };
    }
  } catch {
    return { syncMode: "local", remoteState: null };
  }

  await safeFetch("/api/users/ensure", {
    method: "POST",
    body: JSON.stringify({
      id: local.userId,
      preferredTheme: local.theme,
    }),
  });

  const remoteRes = await safeFetch(`/api/users/${encodeURIComponent(local.userId)}/state`, {
    method: "GET",
  });
  if (!remoteRes) {
    return { syncMode: "cloud", remoteState: null };
  }

  try {
    const data = (await remoteRes.json()) as Partial<SereinState>;
    return { syncMode: "cloud", remoteState: data };
  } catch {
    return { syncMode: "cloud", remoteState: null };
  }
}

export async function syncTheme(userId: string, theme: ThemeMode): Promise<void> {
  await safeFetch(`/api/users/${encodeURIComponent(userId)}/theme`, {
    method: "PATCH",
    body: JSON.stringify({ preferredTheme: theme }),
  });
}

export async function syncSession(
  userId: string,
  session: GameSessionRecord,
  reflection?: ReflectionRecord | null,
): Promise<boolean> {
  const res = await safeFetch("/api/sessions", {
    method: "POST",
    body: JSON.stringify({
      id: session.id,
      userId,
      gameId: session.gameId,
      score: session.score,
      accuracy: session.accuracy,
      durationSec: session.durationSec,
      difficulty: session.difficulty,
      completedAt: session.completedAt,
      reflection: reflection
        ? {
            id: reflection.id,
            promptText: reflection.promptText,
            responseText: reflection.responseText,
            moodRating: reflection.moodRating,
          }
        : undefined,
    }),
  });
  return Boolean(res);
}

export async function syncBridge(
  userId: string,
  bridge: AssociativeBridgeRecord,
): Promise<boolean> {
  const res = await safeFetch("/api/bridges", {
    method: "POST",
    body: JSON.stringify({
      id: bridge.id,
      userId,
      startConcept: bridge.startConcept,
      endConcept: bridge.endConcept,
      steps: bridge.steps,
      createdAt: bridge.createdAt,
    }),
  });
  return Boolean(res);
}

export async function syncArtifact(
  userId: string,
  artifact: CreativeArtifactRecord,
): Promise<boolean> {
  const res = await safeFetch("/api/artifacts", {
    method: "POST",
    body: JSON.stringify({
      id: artifact.id,
      userId,
      gameId: artifact.gameId,
      title: artifact.title,
      summary: artifact.summary,
      items: artifact.items,
      createdAt: artifact.createdAt,
    }),
  });
  return Boolean(res);
}

export function getInitialState(): SereinState {
  return loadLocalState();
}

export function persistState(state: SereinState): void {
  saveLocalState(state);
}
