import { describe, expect, it } from "vitest";
import {
  LIMITS,
  calculateStreakDays,
  toLocalDateKey,
  validateBridgeChain,
  validateIntegerAnswer,
  validateOptionalTextEntry,
  validateTextEntry,
} from "../src/lib/validation";
import { mergeSereinStates } from "../src/lib/storage/hybridRepo";
import type { SereinState } from "../src/types/domain";

describe("Boundary & Input Validation", () => {
  it("rejects empty, non-numeric, out-of-range, and XSS strings in integer inputs", () => {
    expect(validateIntegerAnswer("").ok).toBe(false);
    expect(validateIntegerAnswer("   ").ok).toBe(false);
    expect(validateIntegerAnswer("abc").ok).toBe(false);
    expect(validateIntegerAnswer("12.5").ok).toBe(false);
    expect(validateIntegerAnswer("<script>alert(1)</script>").ok).toBe(false);
    expect(validateIntegerAnswer("999999999999").ok).toBe(false);
    expect(validateIntegerAnswer("-999999999").ok).toBe(false);

    expect(validateIntegerAnswer("42")).toEqual({ ok: true, value: 42 });
    expect(validateIntegerAnswer("-15")).toEqual({ ok: true, value: -15 });
  });

  it("enforces text lengths while preserving unicode, emoji, and special chars safely", () => {
    expect(validateTextEntry("   ", 1, 100, "Поле").ok).toBe(false);
    expect(validateTextEntry("a".repeat(101), 1, 100, "Поле").ok).toBe(false);
    expect(validateTextEntry("Спокойно 🌿 <тест>", 1, 100, "Поле").ok).toBe(true);

    expect(
      validateOptionalTextEntry("x".repeat(LIMITS.MAX_REFLECTION_LEN + 1), LIMITS.MAX_REFLECTION_LEN, "Заметка").ok,
    ).toBe(false);
    expect(validateOptionalTextEntry("", LIMITS.MAX_REFLECTION_LEN, "Заметка").ok).toBe(true);
  });

  it("validates associative bridge chains strictly", () => {
    expect(validateBridgeChain("Мост", "Тишина", ["", "", ""]).ok).toBe(false);
    expect(validateBridgeChain("Мост", "Мост", ["один", "два", "три"]).ok).toBe(false);
    expect(validateBridgeChain("Мост", "Тишина", ["арка", "река"]).ok).toBe(false);
    expect(validateBridgeChain("Мост", "Тишина", ["a", "b", "c", "d", "e", "f"]).ok).toBe(false);

    const ok = validateBridgeChain("Мост", "Тишина", ["Арка", "Река", "Вечер"]);
    expect(ok.ok).toBe(true);
    expect(ok.value).toHaveLength(3);
  });

  it("computes local date keys and streak days accurately", () => {
    const now = new Date(2026, 11, 25, 12, 0, 0);
    expect(toLocalDateKey(now)).toBe("2026-12-25");

    const streak = calculateStreakDays(
      [
        { completedAt: new Date(2026, 11, 25, 8, 0, 0).toISOString() },
        { completedAt: new Date(2026, 11, 24, 21, 30, 0).toISOString() },
        { completedAt: new Date(2026, 11, 23, 19, 0, 0).toISOString() },
        { completedAt: new Date(2026, 11, 21, 10, 0, 0).toISOString() },
      ],
      now,
    );
    expect(streak).toBe(3);

    const aliveYesterday = calculateStreakDays(
      [{ completedAt: new Date(2026, 11, 24, 21, 30, 0).toISOString() }],
      now,
    );
    expect(aliveYesterday).toBe(1);
  });

  it("merges remote state without overwriting concurrent local edits", () => {
    const current: SereinState = {
      userId: "user_123456",
      theme: "dark",
      sessions: [
        {
          id: "ses_local_1",
          gameId: "mental-math",
          score: 90,
          accuracy: 95,
          durationSec: 40,
          difficulty: "standard",
          completedAt: "2026-12-25T10:05:00.000Z",
        },
      ],
      reflections: [],
      bridges: [],
      artifacts: [],
    };
    const merged = mergeSereinStates(current, {
      theme: "light",
      sessions: [
        {
          id: "ses_remote_1",
          gameId: "stroop",
          score: 70,
          accuracy: 80,
          durationSec: 50,
          difficulty: "gentle",
          completedAt: "2026-12-24T10:00:00.000Z",
        },
      ],
    });
    expect(merged.theme).toBe("dark");
    expect(merged.sessions.map((s) => s.id)).toEqual(["ses_local_1", "ses_remote_1"]);
  });
});
