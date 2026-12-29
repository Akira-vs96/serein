import { Hono } from "hono";
import {
  validateDifficulty,
  validateId,
  validateIsoTimestamp,
  validateNumber,
  validateOptionalText,
  validateText,
  validateTheme,
} from "./validation";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

interface SessionRow {
  id: string;
  user_id: string;
  game_id: string;
  score: number;
  accuracy: number | null;
  duration_sec: number;
  difficulty: "gentle" | "standard" | "deep";
  completed_at: string;
}

interface ReflectionRow {
  id: string;
  user_id: string;
  session_id: string | null;
  prompt_text: string;
  response_text: string;
  mood_rating: number | null;
  created_at: string;
}

interface BridgeRow {
  id: string;
  user_id: string;
  start_concept: string;
  end_concept: string;
  created_at: string;
}

interface BridgeStepRow {
  bridge_id: string;
  step_order: number;
  step_text: string;
}

interface ArtifactRow {
  id: string;
  user_id: string;
  game_id: string;
  title: string;
  summary: string;
  created_at: string;
}

interface ArtifactItemRow {
  artifact_id: string;
  item_key: string;
  item_order: number;
  content: string;
}

const app = new Hono<{ Bindings: Env }>();

const MAX_WRITE_BODY_BYTES = 65_536; // 64 KB
const WRITE_RATE_LIMIT_MAX = 30;
const WRITE_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const MAX_RATE_KEYS = 5_000;
const MAX_USER_SESSIONS = 500;
const MAX_USER_REFLECTIONS = 500;
const MAX_USER_BRIDGES = 200;
const MAX_USER_ARTIFACTS = 200;

const writeRateLimits = new Map<string, { count: number; windowStart: number }>();

export function _resetRateLimiterForTests(): void {
  writeRateLimits.clear();
}

function getClientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function isAllowedOrigin(origin: string, requestUrl: string): boolean {
  try {
    const reqOrigin = new URL(requestUrl).origin;
    if (origin === reqOrigin || origin === "https://sereinapp.pages.dev") return true;
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

function checkWriteRateLimit(ip: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  if (writeRateLimits.size >= MAX_RATE_KEYS && !writeRateLimits.has(ip)) {
    for (const [k, v] of writeRateLimits) {
      if (now - v.windowStart >= WRITE_RATE_LIMIT_WINDOW_MS) writeRateLimits.delete(k);
    }
    if (writeRateLimits.size >= MAX_RATE_KEYS) {
      const oldest = writeRateLimits.keys().next().value;
      if (oldest !== undefined) writeRateLimits.delete(oldest);
    }
  }
  const entry = writeRateLimits.get(ip);
  if (entry && now - entry.windowStart < WRITE_RATE_LIMIT_WINDOW_MS) {
    if (entry.count >= WRITE_RATE_LIMIT_MAX) {
      const retryAfter = Math.max(
        1,
        Math.ceil((WRITE_RATE_LIMIT_WINDOW_MS - (now - entry.windowStart)) / 1000),
      );
      return { allowed: false, retryAfter };
    }
    entry.count += 1;
  } else {
    writeRateLimits.set(ip, { count: 1, windowStart: now });
  }
  return { allowed: true, retryAfter: 0 };
}

async function exceedsUserRowCap(
  db: D1Database,
  table: "game_sessions" | "reflection_entries" | "associative_bridges" | "creative_artifacts",
  userId: string,
  cap: number,
): Promise<boolean> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM ${table} WHERE user_id = ?`)
    .bind(userId)
    .first<{ cnt: number }>();
  return Number(row?.cnt ?? 0) >= cap;
}

function logEvent(level: "info" | "error", payload: Record<string, unknown>): void {
  console.log(JSON.stringify({ level, ts: new Date().toISOString(), ...payload }));
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function applyHeaders(res: Response, extra: Record<string, string> = {}): Response {
  const headers = new Headers(res.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    headers.set(key, value);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

app.use("*", async (c, next) => {
  await next();
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    c.header(key, value);
  }
});

app.use("/api/*", async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method === "POST" || method === "PATCH" || method === "PUT" || method === "DELETE") {
    const contentLengthRaw = c.req.header("content-length");
    if (contentLengthRaw !== undefined && Number(contentLengthRaw) > MAX_WRITE_BODY_BYTES) {
      return c.json({ error: "Слишком большой размер запроса (лимит 64 КБ)." }, 413);
    }
    const origin = c.req.header("origin");
    if (origin && !isAllowedOrigin(origin, c.req.url)) {
      return c.json({ error: "Запрос с этого источника запрещён." }, 403);
    }
    const rl = checkWriteRateLimit(getClientIp(c.req.raw));
    if (!rl.allowed) {
      c.header("Retry-After", String(rl.retryAfter));
      return c.json({ error: "Слишком много запросов. Повторите позже." }, 429);
    }
  }
  const started = Date.now();
  await next();
  if (!c.res.headers.has("Cache-Control")) {
    c.header("Cache-Control", "no-store");
  }
  logEvent("info", {
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    durationMs: Date.now() - started,
  });
});

app.onError((err, c) => {
  const message = err instanceof Error ? err.message : "Внутренняя ошибка сервера.";
  const isConstraint = /constraint|UNIQUE|FOREIGN KEY|CHECK|NOT NULL/i.test(message);
  logEvent("error", {
    method: c.req.method,
    path: c.req.path,
    error: message,
    isConstraint,
  });
  if (isConstraint) {
    return c.json({ error: "Данные нарушают ограничения целостности базы данных." }, 409);
  }
  return c.json({ error: "Не удалось обработать запрос." }, 500);
});

async function safeJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

app.get("/api/health", async (c) => {
  c.header("Cache-Control", "no-store");
  if (c.req.query("db") !== "1") {
    return c.json({ ok: true, db: "lazy", timestamp: new Date().toISOString() });
  }
  try {
    await c.env.DB.prepare("SELECT 1 AS ok").first();
    return c.json({ ok: true, db: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database unavailable";
    logEvent("error", { method: c.req.method, path: c.req.path, error: message });
    return c.json({ ok: false, db: "error", timestamp: new Date().toISOString() }, 503);
  }
});

app.get("/api/health/ready", async (c) => {
  c.header("Cache-Control", "no-store");
  try {
    await c.env.DB.prepare("SELECT 1 AS ok").first();
    return c.json({ ok: true, db: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database unavailable";
    logEvent("error", { method: c.req.method, path: c.req.path, error: message });
    return c.json({ ok: false, db: "error", timestamp: new Date().toISOString() }, 503);
  }
});

app.get("/api/catalog", async (c) => {
  const [categories, games, biases, biasScenarios, puzzles, puzzleQuestions] = await Promise.all([
    c.env.DB.prepare("SELECT id, slug, title, description, sort_order FROM categories ORDER BY sort_order").all(),
    c.env.DB.prepare(
      "SELECT id, category_id, slug, title, summary, estimated_minutes FROM games ORDER BY category_id, title",
    ).all(),
    c.env.DB.prepare("SELECT id, name, description, healthy_habit FROM cognitive_biases ORDER BY name").all(),
    c.env.DB.prepare(
      "SELECT id, correct_bias_id, context_title, scenario_text, explanation, healthy_reframe FROM bias_scenarios ORDER BY id",
    ).all(),
    c.env.DB.prepare("SELECT id, title, premise, solution, difficulty FROM situation_puzzles ORDER BY id").all(),
    c.env.DB.prepare(
      "SELECT id, puzzle_id, parent_question_id, question_text, answer_type, hint_text, sort_order FROM situation_puzzle_questions ORDER BY puzzle_id, sort_order",
    ).all(),
  ]);

  c.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
  return c.json({
    categories: categories.results,
    games: games.results,
    biases: biases.results,
    biasScenarios: biasScenarios.results,
    puzzles: puzzles.results,
    puzzleQuestions: puzzleQuestions.results,
  });
});

app.post("/api/users/ensure", async (c) => {
  const body = await safeJson(c.req.raw);
  if (!body) return c.json({ error: "Ожидается корректный JSON-объект." }, 400);

  const idRes = validateId(body.id, 8, 64, "Идентификатор пользователя");
  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);

  const nameRes = validateOptionalText(body.displayName, 64, "Имя");
  if (!nameRes.ok) return c.json({ error: nameRes.error }, 400);

  const themeRes = body.preferredTheme === undefined ? { ok: true, value: "light" as const } : validateTheme(body.preferredTheme);
  if (!themeRes.ok || !themeRes.value) return c.json({ error: themeRes.error }, 400);

  const now = new Date().toISOString();
  const displayName = nameRes.value || "Практикующий";

  await c.env.DB.batch([
    c.env.DB.prepare("PRAGMA foreign_keys = ON"),
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO users (id, display_name, preferred_theme, created_at) VALUES (?, ?, ?, ?)",
    ).bind(idRes.value, displayName, themeRes.value, now),
  ]);

  const user = await c.env.DB.prepare(
    "SELECT id, display_name, preferred_theme, created_at FROM users WHERE id = ?",
  )
    .bind(idRes.value)
    .first();

  return c.json({ user });
});

app.patch("/api/users/:id/theme", async (c) => {
  const idRes = validateId(c.req.param("id"), 8, 64, "Идентификатор пользователя");
  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);

  const body = await safeJson(c.req.raw);
  if (!body) return c.json({ error: "Ожидается корректный JSON-объект." }, 400);

  const themeRes = validateTheme(body.preferredTheme);
  if (!themeRes.ok || !themeRes.value) return c.json({ error: themeRes.error }, 400);

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO users (id, display_name, preferred_theme, created_at)
     VALUES (?, 'Практикующий', ?, ?)
     ON CONFLICT(id) DO UPDATE SET preferred_theme = excluded.preferred_theme`,
  )
    .bind(idRes.value, themeRes.value, now)
    .run();

  return c.json({ ok: true, preferredTheme: themeRes.value });
});

app.get("/api/users/:id/state", async (c) => {
  const idRes = validateId(c.req.param("id"), 8, 64, "Идентификатор пользователя");
  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);

  const userId = idRes.value;
  const [sessionsRes, reflectionsRes, bridgesRes, bridgeStepsRes, artifactsRes, artifactItemsRes] =
    await Promise.all([
      c.env.DB.prepare(
        "SELECT id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at FROM game_sessions WHERE user_id = ? ORDER BY completed_at DESC LIMIT 200",
      )
        .bind(userId)
        .all<SessionRow>(),
      c.env.DB.prepare(
        "SELECT id, user_id, session_id, prompt_text, response_text, mood_rating, created_at FROM reflection_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT 200",
      )
        .bind(userId)
        .all<ReflectionRow>(),
      c.env.DB.prepare(
        "SELECT id, user_id, start_concept, end_concept, created_at FROM associative_bridges WHERE user_id = ? ORDER BY created_at DESC LIMIT 100",
      )
        .bind(userId)
        .all<BridgeRow>(),
      c.env.DB.prepare(
        `SELECT s.bridge_id, s.step_order, s.step_text
         FROM associative_bridge_steps s
         WHERE s.bridge_id IN (
           SELECT id FROM associative_bridges WHERE user_id = ? ORDER BY created_at DESC LIMIT 100
         )
         ORDER BY s.bridge_id, s.step_order ASC`,
      )
        .bind(userId)
        .all<BridgeStepRow>(),
      c.env.DB.prepare(
        "SELECT id, user_id, game_id, title, summary, created_at FROM creative_artifacts WHERE user_id = ? ORDER BY created_at DESC LIMIT 150",
      )
        .bind(userId)
        .all<ArtifactRow>(),
      c.env.DB.prepare(
        `SELECT i.artifact_id, i.item_key, i.item_order, i.content
         FROM creative_artifact_items i
         WHERE i.artifact_id IN (
           SELECT id FROM creative_artifacts WHERE user_id = ? ORDER BY created_at DESC LIMIT 150
         )
         ORDER BY i.artifact_id, i.item_key, i.item_order ASC`,
      )
        .bind(userId)
        .all<ArtifactItemRow>(),
    ]);

  const stepsByBridge = new Map<string, string[]>();
  for (const row of bridgeStepsRes.results) {
    const list = stepsByBridge.get(row.bridge_id) ?? [];
    list.push(row.step_text);
    stepsByBridge.set(row.bridge_id, list);
  }

  const itemsByArtifact = new Map<string, Array<{ key: string; order: number; content: string }>>();
  for (const row of artifactItemsRes.results) {
    const list = itemsByArtifact.get(row.artifact_id) ?? [];
    list.push({ key: row.item_key, order: row.item_order, content: row.content });
    itemsByArtifact.set(row.artifact_id, list);
  }

  return c.json({
    sessions: sessionsRes.results.map((s) => ({
      id: s.id,
      gameId: s.game_id,
      score: s.score,
      accuracy: s.accuracy,
      durationSec: s.duration_sec,
      difficulty: s.difficulty,
      completedAt: s.completed_at,
    })),
    reflections: reflectionsRes.results.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      promptText: r.prompt_text,
      responseText: r.response_text,
      moodRating: r.mood_rating,
      createdAt: r.created_at,
    })),
    bridges: bridgesRes.results.map((b) => ({
      id: b.id,
      startConcept: b.start_concept,
      endConcept: b.end_concept,
      steps: stepsByBridge.get(b.id) ?? [],
      createdAt: b.created_at,
    })),
    artifacts: artifactsRes.results.map((a) => ({
      id: a.id,
      gameId: a.game_id,
      title: a.title,
      summary: a.summary,
      items: itemsByArtifact.get(a.id) ?? [],
      createdAt: a.created_at,
    })),
  });
});

app.post("/api/sessions", async (c) => {
  const body = await safeJson(c.req.raw);
  if (!body) return c.json({ error: "Ожидается корректный JSON-объект." }, 400);

  const idRes = validateId(body.id, 8, 64, "ID сессии");
  const userIdRes = validateId(body.userId, 8, 64, "ID пользователя");
  const gameIdRes = validateId(body.gameId, 2, 48, "ID практики");
  const scoreRes = validateNumber(body.score, 0, 100000, "Результат");
  const durationRes = validateNumber(body.durationSec, 0, 86400, "Длительность");
  const difficultyRes = validateDifficulty(body.difficulty);
  const completedRes = validateIsoTimestamp(body.completedAt);

  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);
  if (!userIdRes.ok || !userIdRes.value) return c.json({ error: userIdRes.error }, 400);
  if (!gameIdRes.ok || !gameIdRes.value) return c.json({ error: gameIdRes.error }, 400);
  if (!scoreRes.ok || scoreRes.value === undefined) return c.json({ error: scoreRes.error }, 400);
  if (!durationRes.ok || durationRes.value === undefined) return c.json({ error: durationRes.error }, 400);
  if (!difficultyRes.ok || !difficultyRes.value) return c.json({ error: difficultyRes.error }, 400);
  if (!completedRes.ok || !completedRes.value) return c.json({ error: completedRes.error }, 400);

  let accuracy: number | null = null;
  if (body.accuracy !== null && body.accuracy !== undefined) {
    const accRes = validateNumber(body.accuracy, 0, 100, "Точность");
    if (!accRes.ok || accRes.value === undefined) return c.json({ error: accRes.error }, 400);
    accuracy = accRes.value;
  }

  if (await exceedsUserRowCap(c.env.DB, "game_sessions", userIdRes.value, MAX_USER_SESSIONS)) {
    return c.json({ error: "Достигнут лимит сохранённых сессий." }, 429);
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare("PRAGMA foreign_keys = ON"),
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO users (id, display_name, preferred_theme, created_at) VALUES (?, 'Практикующий', 'light', ?)",
    ).bind(userIdRes.value, completedRes.value),
    c.env.DB.prepare(
      `INSERT INTO game_sessions (id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      idRes.value,
      userIdRes.value,
      gameIdRes.value,
      scoreRes.value,
      accuracy,
      Math.round(durationRes.value),
      difficultyRes.value,
      completedRes.value,
    ),
  ];

  const reflection = body.reflection;
  if (reflection && typeof reflection === "object" && !Array.isArray(reflection)) {
    const refObj = reflection as Record<string, unknown>;
    const refIdRes = validateId(refObj.id, 8, 64, "ID рефлексии");
    const promptRes = validateText(refObj.promptText, 1, 300, "Вопрос рефлексии");
    const responseRes = validateText(refObj.responseText, 1, 1000, "Текст рефлексии");
    if (!refIdRes.ok || !refIdRes.value) return c.json({ error: refIdRes.error }, 400);
    if (!promptRes.ok || !promptRes.value) return c.json({ error: promptRes.error }, 400);
    if (!responseRes.ok || !responseRes.value) return c.json({ error: responseRes.error }, 400);

    let moodRating: number | null = null;
    if (refObj.moodRating !== null && refObj.moodRating !== undefined) {
      const moodRes = validateNumber(refObj.moodRating, 1, 5, "Оценка состояния");
      if (!moodRes.ok || moodRes.value === undefined) return c.json({ error: moodRes.error }, 400);
      moodRating = Math.round(moodRes.value);
    }

    statements.push(
      c.env.DB.prepare(
        `INSERT INTO reflection_entries (id, user_id, session_id, prompt_text, response_text, mood_rating, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        refIdRes.value,
        userIdRes.value,
        idRes.value,
        promptRes.value,
        responseRes.value,
        moodRating,
        completedRes.value,
      ),
    );
  }

  await c.env.DB.batch(statements);
  return c.json({ ok: true, id: idRes.value }, 201);
});

app.post("/api/reflections", async (c) => {
  const body = await safeJson(c.req.raw);
  if (!body) return c.json({ error: "Ожидается корректный JSON-объект." }, 400);

  const idRes = validateId(body.id, 8, 64, "ID рефлексии");
  const userIdRes = validateId(body.userId, 8, 64, "ID пользователя");
  const promptRes = validateText(body.promptText, 1, 300, "Вопрос рефлексии");
  const responseRes = validateText(body.responseText, 1, 1000, "Текст рефлексии");
  const createdRes = validateIsoTimestamp(body.createdAt);

  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);
  if (!userIdRes.ok || !userIdRes.value) return c.json({ error: userIdRes.error }, 400);
  if (!promptRes.ok || !promptRes.value) return c.json({ error: promptRes.error }, 400);
  if (!responseRes.ok || !responseRes.value) return c.json({ error: responseRes.error }, 400);
  if (!createdRes.ok || !createdRes.value) return c.json({ error: createdRes.error }, 400);

  let sessionId: string | null = null;
  if (body.sessionId !== null && body.sessionId !== undefined && body.sessionId !== "") {
    const sRes = validateId(body.sessionId, 8, 64, "ID сессии");
    if (!sRes.ok || !sRes.value) return c.json({ error: sRes.error }, 400);
    sessionId = sRes.value;
  }

  let moodRating: number | null = null;
  if (body.moodRating !== null && body.moodRating !== undefined) {
    const mRes = validateNumber(body.moodRating, 1, 5, "Оценка состояния");
    if (!mRes.ok || mRes.value === undefined) return c.json({ error: mRes.error }, 400);
    moodRating = Math.round(mRes.value);
  }

  if (await exceedsUserRowCap(c.env.DB, "reflection_entries", userIdRes.value, MAX_USER_REFLECTIONS)) {
    return c.json({ error: "Достигнут лимит записей рефлексии." }, 429);
  }

  await c.env.DB.batch([
    c.env.DB.prepare("PRAGMA foreign_keys = ON"),
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO users (id, display_name, preferred_theme, created_at) VALUES (?, 'Практикующий', 'light', ?)",
    ).bind(userIdRes.value, createdRes.value),
    c.env.DB.prepare(
      `INSERT INTO reflection_entries (id, user_id, session_id, prompt_text, response_text, mood_rating, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(idRes.value, userIdRes.value, sessionId, promptRes.value, responseRes.value, moodRating, createdRes.value),
  ]);

  return c.json({ ok: true, id: idRes.value }, 201);
});

app.post("/api/bridges", async (c) => {
  const body = await safeJson(c.req.raw);
  if (!body) return c.json({ error: "Ожидается корректный JSON-объект." }, 400);

  const idRes = validateId(body.id, 8, 64, "ID моста");
  const userIdRes = validateId(body.userId, 8, 64, "ID пользователя");
  const startRes = validateText(body.startConcept, 1, 80, "Начальное понятие");
  const endRes = validateText(body.endConcept, 1, 80, "Конечное понятие");
  const createdRes = validateIsoTimestamp(body.createdAt);

  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);
  if (!userIdRes.ok || !userIdRes.value) return c.json({ error: userIdRes.error }, 400);
  if (!startRes.ok || !startRes.value) return c.json({ error: startRes.error }, 400);
  if (!endRes.ok || !endRes.value) return c.json({ error: endRes.error }, 400);
  if (!createdRes.ok || !createdRes.value) return c.json({ error: createdRes.error }, 400);

  if (startRes.value.toLowerCase() === endRes.value.toLowerCase()) {
    return c.json({ error: "Начальное и конечное понятия должны различаться." }, 400);
  }

  if (!Array.isArray(body.steps) || body.steps.length < 3 || body.steps.length > 5) {
    return c.json({ error: "Цепочка должна содержать от 3 до 5 шагов." }, 400);
  }

  const validSteps: string[] = [];
  for (let i = 0; i < body.steps.length; i += 1) {
    const stepRes = validateText(body.steps[i], 1, 120, `Шаг ${i + 1}`);
    if (!stepRes.ok || !stepRes.value) return c.json({ error: stepRes.error }, 400);
    validSteps.push(stepRes.value);
  }

  if (await exceedsUserRowCap(c.env.DB, "associative_bridges", userIdRes.value, MAX_USER_BRIDGES)) {
    return c.json({ error: "Достигнут лимит ассоциативных мостов." }, 429);
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare("PRAGMA foreign_keys = ON"),
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO users (id, display_name, preferred_theme, created_at) VALUES (?, 'Практикующий', 'light', ?)",
    ).bind(userIdRes.value, createdRes.value),
    c.env.DB.prepare(
      `INSERT INTO associative_bridges (id, user_id, start_concept, end_concept, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).bind(idRes.value, userIdRes.value, startRes.value, endRes.value, createdRes.value),
  ];

  validSteps.forEach((step, idx) => {
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO associative_bridge_steps (id, bridge_id, step_order, step_text)
         VALUES (?, ?, ?, ?)`,
      ).bind(`${idRes.value}-s${idx + 1}`, idRes.value, idx + 1, step),
    );
  });

  await c.env.DB.batch(statements);
  return c.json({ ok: true, id: idRes.value }, 201);
});

app.post("/api/artifacts", async (c) => {
  const body = await safeJson(c.req.raw);
  if (!body) return c.json({ error: "Ожидается корректный JSON-объект." }, 400);

  const idRes = validateId(body.id, 8, 64, "ID записи");
  const userIdRes = validateId(body.userId, 8, 64, "ID пользователя");
  const gameIdRes = validateId(body.gameId, 2, 48, "ID практики");
  const titleRes = validateText(body.title, 1, 200, "Заголовок");
  const summaryRes = validateOptionalText(body.summary, 2000, "Итог");
  const createdRes = validateIsoTimestamp(body.createdAt);

  if (!idRes.ok || !idRes.value) return c.json({ error: idRes.error }, 400);
  if (!userIdRes.ok || !userIdRes.value) return c.json({ error: userIdRes.error }, 400);
  if (!gameIdRes.ok || !gameIdRes.value) return c.json({ error: gameIdRes.error }, 400);
  if (!titleRes.ok || !titleRes.value) return c.json({ error: titleRes.error }, 400);
  if (!summaryRes.ok) return c.json({ error: summaryRes.error }, 400);
  if (!createdRes.ok || !createdRes.value) return c.json({ error: createdRes.error }, 400);

  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 40) {
    return c.json({ error: "Необходимо передать от 1 до 40 элементов записи." }, 400);
  }

  if (await exceedsUserRowCap(c.env.DB, "creative_artifacts", userIdRes.value, MAX_USER_ARTIFACTS)) {
    return c.json({ error: "Достигнут лимит сохранённых записей." }, 429);
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare("PRAGMA foreign_keys = ON"),
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO users (id, display_name, preferred_theme, created_at) VALUES (?, 'Практикующий', 'light', ?)",
    ).bind(userIdRes.value, createdRes.value),
    c.env.DB.prepare(
      `INSERT INTO creative_artifacts (id, user_id, game_id, title, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).bind(idRes.value, userIdRes.value, gameIdRes.value, titleRes.value, summaryRes.value ?? "", createdRes.value),
  ];

  for (let i = 0; i < body.items.length; i += 1) {
    const rawItem: unknown = body.items[i];
    if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
      return c.json({ error: `Элемент ${i + 1} имеет неверный формат.` }, 400);
    }
    const item = rawItem as Record<string, unknown>;
    const keyRes = validateText(item.key, 1, 64, `Ключ элемента ${i + 1}`);
    const orderRes = validateNumber(item.order, 1, 100, `Порядок элемента ${i + 1}`);
    const contentRes = validateText(item.content, 1, 1000, `Текст элемента ${i + 1}`);
    if (!keyRes.ok || !keyRes.value) return c.json({ error: keyRes.error }, 400);
    if (!orderRes.ok || orderRes.value === undefined) return c.json({ error: orderRes.error }, 400);
    if (!contentRes.ok || !contentRes.value) return c.json({ error: contentRes.error }, 400);

    statements.push(
      c.env.DB.prepare(
        `INSERT INTO creative_artifact_items (id, artifact_id, item_key, item_order, content)
         VALUES (?, ?, ?, ?, ?)`,
      ).bind(`${idRes.value}-i${i + 1}`, idRes.value, keyRes.value, Math.round(orderRes.value), contentRes.value),
    );
  }

  await c.env.DB.batch(statements);
  return c.json({ ok: true, id: idRes.value }, 201);
});

app.all("/api/*", (c) => c.json({ error: "Маршрут API не найден." }, 404));

app.get("*", async (c) => {
  const reqUrl = new URL(c.req.url);
  const assetRes = await c.env.ASSETS.fetch(c.req.raw);
  if (assetRes.status === 404 && c.req.method === "GET") {
    const indexUrl = new URL("/index.html", reqUrl.origin);
    const fallbackRes = await c.env.ASSETS.fetch(new Request(indexUrl.toString(), c.req.raw));
    return applyHeaders(fallbackRes, { "Cache-Control": "no-cache" });
  }
  if (reqUrl.pathname.startsWith("/assets/")) {
    return applyHeaders(assetRes, { "Cache-Control": "public, max-age=31536000, immutable" });
  }
  const contentType = assetRes.headers.get("Content-Type") ?? "";
  if (contentType.includes("text/html") || reqUrl.pathname === "/") {
    return applyHeaders(assetRes, { "Cache-Control": "no-cache" });
  }
  return applyHeaders(assetRes);
});

export default app;
