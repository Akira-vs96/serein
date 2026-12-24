import { describe, expect, it } from "vitest";
import {
  LIMITS,
  validateBridgeChain,
  validateIntegerAnswer,
  validateOptionalTextEntry,
  validateTextEntry,
} from "../src/lib/validation";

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
});
