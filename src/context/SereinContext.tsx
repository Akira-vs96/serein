import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type {
  AssociativeBridgeRecord,
  CreativeArtifactRecord,
  GameSessionRecord,
  ReflectionRecord,
  SereinState,
  ThemeMode,
} from "../types/domain";
import {
  getInitialState,
  mergeSereinStates,
  persistState,
  probeCloudAndSync,
  syncArtifact,
  syncBridge,
  syncSession,
  syncTheme,
  type SyncMode,
} from "../lib/storage/hybridRepo";
import { makeClientId } from "../lib/validation";

interface SereinContextValue {
  state: SereinState;
  syncMode: SyncMode;
  toggleTheme: () => void;
  recordSession: (
    sessionInput: Omit<GameSessionRecord, "id" | "completedAt">,
    reflectionInput?: { promptText: string; responseText: string; moodRating: number | null } | null,
  ) => Promise<GameSessionRecord>;
  addBridge: (startConcept: string, endConcept: string, steps: string[]) => Promise<AssociativeBridgeRecord>;
  addArtifact: (
    input: Omit<CreativeArtifactRecord, "id" | "createdAt">,
  ) => Promise<CreativeArtifactRecord>;
}

const SereinContext = createContext<SereinContextValue | null>(null);

export function SereinProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SereinState>(() => getInitialState());
  const [syncMode, setSyncMode] = useState<SyncMode>("local");
  const syncModeRef = useRef<SyncMode>("local");

  useEffect(() => {
    syncModeRef.current = syncMode;
  }, [syncMode]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", state.theme);
  }, [state.theme]);

  useEffect(() => {
    let active = true;
    const localSnapshot = getInitialState();
    void probeCloudAndSync(localSnapshot).then(({ syncMode: mode, remoteState }) => {
      if (!active) return;
      setSyncMode(mode);
      if (remoteState) {
        setState((prev) => {
          const next = mergeSereinStates(prev, remoteState);
          persistState(next);
          return next;
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateState = useCallback((updater: (prev: SereinState) => SereinState) => {
    setState((prev) => {
      const next = updater(prev);
      persistState(next);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    updateState((prev) => {
      const nextTheme: ThemeMode = prev.theme === "light" ? "dark" : "light";
      if (syncModeRef.current === "cloud") {
        void syncTheme(prev.userId, nextTheme);
      }
      return { ...prev, theme: nextTheme };
    });
  }, [updateState]);

  const recordSession = useCallback(
    async (
      sessionInput: Omit<GameSessionRecord, "id" | "completedAt">,
      reflectionInput?: { promptText: string; responseText: string; moodRating: number | null } | null,
    ): Promise<GameSessionRecord> => {
      const now = new Date().toISOString();
      const session: GameSessionRecord = {
        ...sessionInput,
        id: makeClientId("ses"),
        completedAt: now,
      };

      const reflection: ReflectionRecord | null =
        reflectionInput && reflectionInput.responseText.trim().length > 0
          ? {
              id: makeClientId("ref"),
              sessionId: session.id,
              promptText: reflectionInput.promptText.trim(),
              responseText: reflectionInput.responseText.trim(),
              moodRating: reflectionInput.moodRating,
              createdAt: now,
            }
          : null;

      updateState((prev) => ({
        ...prev,
        sessions: [session, ...prev.sessions],
        reflections: reflection ? [reflection, ...prev.reflections] : prev.reflections,
      }));

      if (syncModeRef.current === "cloud") {
        await syncSession(state.userId, session, reflection);
      }
      return session;
    },
    [state.userId, updateState],
  );

  const addBridge = useCallback(
    async (
      startConcept: string,
      endConcept: string,
      steps: string[],
    ): Promise<AssociativeBridgeRecord> => {
      const bridge: AssociativeBridgeRecord = {
        id: makeClientId("brg"),
        startConcept: startConcept.trim(),
        endConcept: endConcept.trim(),
        steps: steps.map((s) => s.trim()),
        createdAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        bridges: [bridge, ...prev.bridges],
      }));
      if (syncModeRef.current === "cloud") {
        await syncBridge(state.userId, bridge);
      }
      return bridge;
    },
    [state.userId, updateState],
  );

  const addArtifact = useCallback(
    async (
      input: Omit<CreativeArtifactRecord, "id" | "createdAt">,
    ): Promise<CreativeArtifactRecord> => {
      const artifact: CreativeArtifactRecord = {
        ...input,
        id: makeClientId("art"),
        createdAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        artifacts: [artifact, ...prev.artifacts],
      }));
      if (syncModeRef.current === "cloud") {
        await syncArtifact(state.userId, artifact);
      }
      return artifact;
    },
    [state.userId, updateState],
  );

  return (
    <SereinContext.Provider
      value={{
        state,
        syncMode,
        toggleTheme,
        recordSession,
        addBridge,
        addArtifact,
      }}
    >
      {children}
    </SereinContext.Provider>
  );
}

export function useSerein(): SereinContextValue {
  const ctx = useContext(SereinContext);
  if (!ctx) throw new Error("useSerein must be used inside SereinProvider");
  return ctx;
}
