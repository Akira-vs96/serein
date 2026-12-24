import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SCHEMA_PATH = resolve(process.cwd(), "migrations/0001_initial_3nf.sql");
const SEED_PATH = resolve(process.cwd(), "migrations/0002_seed_content.sql");

describe("D1 3NF Schema & Constraints (SQLite enforcement)", () => {
  it("applies migrations cleanly and rejects NOT NULL, UNIQUE, FOREIGN KEY, and CHECK violations", () => {
    const pyScript = `
import sqlite3, json

conn = sqlite3.connect(":memory:")
conn.execute("PRAGMA foreign_keys = ON;")

with open(${JSON.stringify(SCHEMA_PATH)}, "r", encoding="utf-8") as f:
    conn.executescript(f.read())
with open(${JSON.stringify(SEED_PATH)}, "r", encoding="utf-8") as f:
    conn.executescript(f.read())

# Re-enable after executescript resets pragmas in some SQLite builds
conn.execute("PRAGMA foreign_keys = ON;")

counts = {
    "categories": conn.execute("SELECT COUNT(*) FROM categories").fetchone()[0],
    "games": conn.execute("SELECT COUNT(*) FROM games").fetchone()[0],
    "biases": conn.execute("SELECT COUNT(*) FROM cognitive_biases").fetchone()[0],
    "bias_scenarios": conn.execute("SELECT COUNT(*) FROM bias_scenarios").fetchone()[0],
    "puzzles": conn.execute("SELECT COUNT(*) FROM situation_puzzles").fetchone()[0],
}

def assert_fails(label, sql, params=()):
    try:
        conn.execute(sql, params)
    except sqlite3.IntegrityError:
        return True
    raise AssertionError(f"Expected IntegrityError for: {label}")

# Valid baseline user + session + bridge
conn.execute("INSERT INTO users (id, display_name, preferred_theme, created_at) VALUES (?, ?, ?, ?)",
             ("user_valid_01", "Практик", "light", "2026-12-24T10:00:00Z"))
conn.execute("INSERT INTO game_sessions (id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
             ("ses_valid_01", "user_valid_01", "mental-math", 80, 80, 65, "standard", "2026-12-24T10:01:00Z"))
conn.execute("INSERT INTO reflection_entries (id, user_id, session_id, prompt_text, response_text, mood_rating, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
             ("ref_valid_01", "user_valid_01", "ses_valid_01", "Что заметили?", "Спокойный темп", 4, "2026-12-24T10:01:05Z"))
conn.execute("INSERT INTO associative_bridges (id, user_id, start_concept, end_concept, created_at) VALUES (?, ?, ?, ?, ?)",
             ("brg_valid_01", "user_valid_01", "Мост", "Тишина", "2026-12-24T10:02:00Z"))
conn.execute("INSERT INTO associative_bridge_steps (id, bridge_id, step_order, step_text) VALUES (?, ?, ?, ?)",
             ("st_valid_01", "brg_valid_01", 1, "Река"))

# NOT NULL
assert_fails("NOT NULL game title",
             "INSERT INTO games (id, category_id, slug, title, summary, estimated_minutes) VALUES ('g-null', 'cat-logic', 'g-null', NULL, 'desc desc', 3)")

# UNIQUE
assert_fails("UNIQUE category slug",
             "INSERT INTO categories (id, slug, title, description, sort_order) VALUES ('cat-dup', 'logic', 'Другая логика', 'Описание теста', 9)")
assert_fails("UNIQUE bridge step order",
             "INSERT INTO associative_bridge_steps (id, bridge_id, step_order, step_text) VALUES ('st_dup', 'brg_valid_01', 1, 'Другой шаг')")
assert_fails("UNIQUE reflection per session",
             "INSERT INTO reflection_entries (id, user_id, session_id, prompt_text, response_text, mood_rating, created_at) VALUES ('ref_dup', 'user_valid_01', 'ses_valid_01', 'Q', 'A', 3, '2026-12-24T10:03:00Z')")

# FOREIGN KEY
assert_fails("FK invalid game_id",
             "INSERT INTO game_sessions (id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at) VALUES ('ses_bad_fk', 'user_valid_01', 'missing-game', 10, 50, 10, 'standard', '2026-12-24T10:04:00Z')")
assert_fails("FK invalid bridge_id",
             "INSERT INTO associative_bridge_steps (id, bridge_id, step_order, step_text) VALUES ('st_bad_fk', 'missing-bridge', 2, 'Шаг')")

# CHECK
assert_fails("CHECK negative score",
             "INSERT INTO game_sessions (id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at) VALUES ('ses_neg', 'user_valid_01', 'mental-math', -5, 50, 10, 'standard', '2026-12-24T10:04:00Z')")
assert_fails("CHECK accuracy > 100",
             "INSERT INTO game_sessions (id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at) VALUES ('ses_acc', 'user_valid_01', 'mental-math', 10, 150, 10, 'standard', '2026-12-24T10:04:00Z')")
assert_fails("CHECK invalid difficulty",
             "INSERT INTO game_sessions (id, user_id, game_id, score, accuracy, duration_sec, difficulty, completed_at) VALUES ('ses_diff', 'user_valid_01', 'mental-math', 10, 50, 10, 'extreme', '2026-12-24T10:04:00Z')")
assert_fails("CHECK mood_rating out of 1..5",
             "INSERT INTO reflection_entries (id, user_id, session_id, prompt_text, response_text, mood_rating, created_at) VALUES ('ref_mood', 'user_valid_01', NULL, 'Q', 'A', 7, '2026-12-24T10:04:00Z')")
assert_fails("CHECK blank response_text",
             "INSERT INTO reflection_entries (id, user_id, session_id, prompt_text, response_text, mood_rating, created_at) VALUES ('ref_blank', 'user_valid_01', NULL, 'Q', '   ', 3, '2026-12-24T10:04:00Z')")
assert_fails("CHECK identical bridge concepts (exact Cyrillic)",
             "INSERT INTO associative_bridges (id, user_id, start_concept, end_concept, created_at) VALUES ('brg_same_ru', 'user_valid_01', 'Мост', 'Мост', '2026-12-24T10:04:00Z')")
assert_fails("CHECK identical bridge concepts (case-insensitive ASCII)",
             "INSERT INTO associative_bridges (id, user_id, start_concept, end_concept, created_at) VALUES ('brg_same_en', 'user_valid_01', 'Bridge', 'bridge', '2026-12-24T10:04:00Z')")
assert_fails("CHECK step_order > 5",
             "INSERT INTO associative_bridge_steps (id, bridge_id, step_order, step_text) VALUES ('st_order', 'brg_valid_01', 6, 'Лишний шаг')")

print(json.dumps({"ok": True, "counts": counts}))
`;

    const stdout = execFileSync("python3", ["-c", pyScript], { encoding: "utf8" });
    const result = JSON.parse(stdout) as { ok: boolean; counts: Record<string, number> };
    expect(result.ok).toBe(true);
    expect(result.counts.categories).toBe(5);
    expect(result.counts.games).toBe(12);
    expect(result.counts.bias_scenarios).toBeGreaterThanOrEqual(16);
    expect(result.counts.puzzles).toBeGreaterThanOrEqual(12);
  });
});
