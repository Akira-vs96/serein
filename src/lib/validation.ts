export interface FieldValidation<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

export const LIMITS = {
  MAX_NUMERIC_INPUT: 100000,
  MIN_NUMERIC_INPUT: -100000,
  MAX_REFLECTION_LEN: 1000,
  MAX_PROMPT_LEN: 300,
  MAX_CONCEPT_LEN: 80,
  MAX_STEP_LEN: 120,
  MIN_BRIDGE_STEPS: 3,
  MAX_BRIDGE_STEPS: 5,
  MAX_ARTIFACT_TITLE: 200,
  MAX_ARTIFACT_ITEM: 1000,
} as const;

export function validateIntegerAnswer(raw: string): FieldValidation<number> {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Введите число перед проверкой." };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false, error: "Используйте только цифры (при необходимости со знаком минус)." };
  }
  if (trimmed.length > 16) {
    return { ok: false, error: "Число слишком длинное." };
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < LIMITS.MIN_NUMERIC_INPUT || num > LIMITS.MAX_NUMERIC_INPUT) {
    return {
      ok: false,
      error: `Допустимый диапазон: от ${LIMITS.MIN_NUMERIC_INPUT} до ${LIMITS.MAX_NUMERIC_INPUT}.`,
    };
  }
  return { ok: true, value: num };
}

export function validateTextEntry(
  raw: string,
  min: number,
  max: number,
  label: string,
): FieldValidation<string> {
  const trimmed = raw.trim();
  if (trimmed.length < min) {
    return { ok: false, error: `${label}: заполните поле (минимум ${min} симв.).` };
  }
  if (trimmed.length > max) {
    return { ok: false, error: `${label}: максимум ${max} символов (сейчас ${trimmed.length}).` };
  }
  return { ok: true, value: trimmed };
}

export function validateOptionalTextEntry(
  raw: string,
  max: number,
  label: string,
): FieldValidation<string> {
  if (raw.length > max) {
    return { ok: false, error: `${label}: максимум ${max} символов (сейчас ${raw.length}).` };
  }
  return { ok: true, value: raw.trim() };
}

export function validateBridgeChain(
  startConcept: string,
  endConcept: string,
  rawSteps: string[],
): FieldValidation<string[]> {
  const start = startConcept.trim();
  const end = endConcept.trim();
  if (!start || !end) {
    return { ok: false, error: "Укажите оба понятия — начальное и конечное." };
  }
  if (start.toLowerCase() === end.toLowerCase()) {
    return { ok: false, error: "Начальное и конечное понятия должны различаться." };
  }
  if (start.length > LIMITS.MAX_CONCEPT_LEN || end.length > LIMITS.MAX_CONCEPT_LEN) {
    return { ok: false, error: `Понятие не должно превышать ${LIMITS.MAX_CONCEPT_LEN} символов.` };
  }

  const nonEmpty = rawSteps.map((s) => s.trim()).filter((s) => s.length > 0);
  if (nonEmpty.length < LIMITS.MIN_BRIDGE_STEPS) {
    return {
      ok: false,
      error: `Заполните минимум ${LIMITS.MIN_BRIDGE_STEPS} шага-связки, чтобы построить мост.`,
    };
  }
  if (nonEmpty.length > LIMITS.MAX_BRIDGE_STEPS) {
    return {
      ok: false,
      error: `Максимум ${LIMITS.MAX_BRIDGE_STEPS} шагов в одной цепочке.`,
    };
  }
  for (let i = 0; i < nonEmpty.length; i += 1) {
    const step = nonEmpty[i] ?? "";
    if (step.length > LIMITS.MAX_STEP_LEN) {
      return {
        ok: false,
        error: `Шаг ${i + 1} слишком длинный (максимум ${LIMITS.MAX_STEP_LEN} символов).`,
      };
    }
  }
  return { ok: true, value: nonEmpty };
}

export function makeClientId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function toLocalDateKey(input: Date | string): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return typeof input === "string" ? input.slice(0, 10) : "";
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function calculateStreakDays(
  sessions: Array<{ completedAt: string }>,
  now: Date = new Date(),
): number {
  if (sessions.length === 0) return 0;
  const days = new Set<string>();
  for (const s of sessions) {
    const key = toLocalDateKey(s.completedAt);
    if (key.length === 10) days.add(key);
  }
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < 365; i += 1) {
    const key = toLocalDateKey(cursor);
    if (days.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Allow streak to stay alive if user practiced yesterday
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}
