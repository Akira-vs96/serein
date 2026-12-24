export interface ValidationResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

const VALID_DIFFICULTIES = new Set(["gentle", "standard", "deep"]);
const VALID_THEMES = new Set(["light", "dark"]);

export function validateId(raw: unknown, min = 8, max = 64, label = "ID"): ValidationResult<string> {
  if (typeof raw !== "string") return { ok: false, error: `${label} должен быть строкой.` };
  const trimmed = raw.trim();
  if (trimmed.length < min || trimmed.length > max) {
    return { ok: false, error: `${label} должен содержать от ${min} до ${max} символов.` };
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return { ok: false, error: `${label} содержит недопустимые символы.` };
  }
  return { ok: true, value: trimmed };
}

export function validateText(
  raw: unknown,
  min: number,
  max: number,
  label: string,
): ValidationResult<string> {
  if (typeof raw !== "string") return { ok: false, error: `${label} должен быть текстом.` };
  const trimmed = raw.trim();
  if (trimmed.length < min) {
    return { ok: false, error: `${label} не может быть пустым (минимум ${min} симв.).` };
  }
  if (trimmed.length > max) {
    return { ok: false, error: `${label} слишком длинный (максимум ${max} симв.).` };
  }
  return { ok: true, value: trimmed };
}

export function validateOptionalText(
  raw: unknown,
  max: number,
  label: string,
): ValidationResult<string> {
  if (raw === undefined || raw === null) return { ok: true, value: "" };
  if (typeof raw !== "string") return { ok: false, error: `${label} должен быть текстом.` };
  if (raw.length > max) {
    return { ok: false, error: `${label} слишком длинный (максимум ${max} симв.).` };
  }
  return { ok: true, value: raw.trim() };
}

export function validateNumber(
  raw: unknown,
  min: number,
  max: number,
  label: string,
): ValidationResult<number> {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return { ok: false, error: `${label} должен быть конечным числом.` };
  }
  if (raw < min || raw > max) {
    return { ok: false, error: `${label} должен находиться в диапазоне от ${min} до ${max}.` };
  }
  return { ok: true, value: raw };
}

export function validateDifficulty(raw: unknown): ValidationResult<"gentle" | "standard" | "deep"> {
  if (raw === undefined || raw === null) return { ok: true, value: "standard" };
  if (typeof raw !== "string" || !VALID_DIFFICULTIES.has(raw)) {
    return { ok: false, error: "Недопустимый уровень сложности." };
  }
  return { ok: true, value: raw as "gentle" | "standard" | "deep" };
}

export function validateTheme(raw: unknown): ValidationResult<"light" | "dark"> {
  if (typeof raw !== "string" || !VALID_THEMES.has(raw)) {
    return { ok: false, error: "Тема должна быть 'light' или 'dark'." };
  }
  return { ok: true, value: raw as "light" | "dark" };
}

export function validateIsoTimestamp(raw: unknown): ValidationResult<string> {
  if (raw === undefined || raw === null) return { ok: true, value: new Date().toISOString() };
  if (typeof raw !== "string") return { ok: false, error: "Некорректный формат времени." };
  const trimmed = raw.trim();
  if (trimmed.length < 10 || Number.isNaN(Date.parse(trimmed))) {
    return { ok: false, error: "Некорректная дата ISO-8601." };
  }
  return { ok: true, value: trimmed };
}
