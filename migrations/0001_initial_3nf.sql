-- Serein 3NF Relational Schema (Cloudflare D1 / SQLite)
-- Every non-key attribute depends on the key, the whole key, and nothing but the key.
-- Strict constraints: PRIMARY KEY, FOREIGN KEY, UNIQUE, NOT NULL, CHECK.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 2 AND 32),
  slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) BETWEEN 2 AND 32),
  title TEXT NOT NULL UNIQUE CHECK (length(trim(title)) BETWEEN 2 AND 64),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 5 AND 240),
  sort_order INTEGER NOT NULL UNIQUE CHECK (sort_order BETWEEN 1 AND 50)
);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 2 AND 48),
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE CHECK (length(trim(slug)) BETWEEN 2 AND 48),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 80),
  summary TEXT NOT NULL CHECK (length(trim(summary)) BETWEEN 5 AND 280),
  estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes BETWEEN 1 AND 60)
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  display_name TEXT NOT NULL DEFAULT 'Практикующий' CHECK (length(trim(display_name)) BETWEEN 1 AND 64),
  preferred_theme TEXT NOT NULL DEFAULT 'light' CHECK (preferred_theme IN ('light', 'dark')),
  created_at TEXT NOT NULL CHECK (length(trim(created_at)) >= 10)
);

CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  score REAL NOT NULL CHECK (score >= 0 AND score <= 100000),
  accuracy REAL CHECK (accuracy IS NULL OR (accuracy >= 0 AND accuracy <= 100)),
  duration_sec INTEGER NOT NULL CHECK (duration_sec >= 0 AND duration_sec <= 86400),
  difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('gentle', 'standard', 'deep')),
  completed_at TEXT NOT NULL CHECK (length(trim(completed_at)) >= 10)
);

CREATE TABLE IF NOT EXISTS reflection_entries (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT UNIQUE REFERENCES game_sessions(id) ON DELETE SET NULL,
  prompt_text TEXT NOT NULL CHECK (length(trim(prompt_text)) BETWEEN 1 AND 300),
  response_text TEXT NOT NULL CHECK (length(trim(response_text)) BETWEEN 1 AND 1000),
  mood_rating INTEGER CHECK (mood_rating IS NULL OR (mood_rating BETWEEN 1 AND 5)),
  created_at TEXT NOT NULL CHECK (length(trim(created_at)) >= 10)
);

CREATE TABLE IF NOT EXISTS associative_bridges (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_concept TEXT NOT NULL CHECK (length(trim(start_concept)) BETWEEN 1 AND 80),
  end_concept TEXT NOT NULL CHECK (length(trim(end_concept)) BETWEEN 1 AND 80),
  created_at TEXT NOT NULL CHECK (length(trim(created_at)) >= 10),
  CHECK (lower(trim(start_concept)) <> lower(trim(end_concept)))
);

CREATE TABLE IF NOT EXISTS associative_bridge_steps (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  bridge_id TEXT NOT NULL REFERENCES associative_bridges(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL CHECK (step_order BETWEEN 1 AND 5),
  step_text TEXT NOT NULL CHECK (length(trim(step_text)) BETWEEN 1 AND 120),
  UNIQUE (bridge_id, step_order)
);

CREATE TABLE IF NOT EXISTS cognitive_biases (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 2 AND 48),
  name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 2 AND 100),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 5 AND 400),
  healthy_habit TEXT NOT NULL CHECK (length(trim(healthy_habit)) BETWEEN 5 AND 300)
);

CREATE TABLE IF NOT EXISTS bias_scenarios (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 2 AND 48),
  correct_bias_id TEXT NOT NULL REFERENCES cognitive_biases(id) ON DELETE RESTRICT,
  context_title TEXT NOT NULL CHECK (length(trim(context_title)) BETWEEN 2 AND 120),
  scenario_text TEXT NOT NULL CHECK (length(trim(scenario_text)) BETWEEN 10 AND 800),
  explanation TEXT NOT NULL CHECK (length(trim(explanation)) BETWEEN 10 AND 600),
  healthy_reframe TEXT NOT NULL CHECK (length(trim(healthy_reframe)) BETWEEN 5 AND 400)
);

CREATE TABLE IF NOT EXISTS situation_puzzles (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 2 AND 48),
  title TEXT NOT NULL UNIQUE CHECK (length(trim(title)) BETWEEN 2 AND 120),
  premise TEXT NOT NULL CHECK (length(trim(premise)) BETWEEN 10 AND 800),
  solution TEXT NOT NULL CHECK (length(trim(solution)) BETWEEN 10 AND 1000),
  difficulty TEXT NOT NULL DEFAULT 'standard' CHECK (difficulty IN ('gentle', 'standard', 'deep'))
);

CREATE TABLE IF NOT EXISTS situation_puzzle_questions (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 2 AND 64),
  puzzle_id TEXT NOT NULL REFERENCES situation_puzzles(id) ON DELETE CASCADE,
  parent_question_id TEXT REFERENCES situation_puzzle_questions(id) ON DELETE SET NULL,
  question_text TEXT NOT NULL CHECK (length(trim(question_text)) BETWEEN 4 AND 240),
  answer_type TEXT NOT NULL CHECK (answer_type IN ('yes', 'no', 'irrelevant')),
  hint_text TEXT NOT NULL CHECK (length(trim(hint_text)) BETWEEN 2 AND 300),
  sort_order INTEGER NOT NULL CHECK (sort_order >= 1),
  UNIQUE (puzzle_id, sort_order)
);

CREATE TABLE IF NOT EXISTS creative_artifacts (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
  summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 2000),
  created_at TEXT NOT NULL CHECK (length(trim(created_at)) >= 10)
);

CREATE TABLE IF NOT EXISTS creative_artifact_items (
  id TEXT PRIMARY KEY CHECK (length(trim(id)) BETWEEN 8 AND 64),
  artifact_id TEXT NOT NULL REFERENCES creative_artifacts(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL CHECK (length(trim(item_key)) BETWEEN 1 AND 64),
  item_order INTEGER NOT NULL CHECK (item_order >= 1),
  content TEXT NOT NULL CHECK (length(trim(content)) BETWEEN 1 AND 1000),
  UNIQUE (artifact_id, item_key, item_order)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON game_sessions(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_game ON game_sessions(game_id);
CREATE INDEX IF NOT EXISTS idx_reflections_user_date ON reflection_entries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bridges_user_date ON associative_bridges(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_artifacts_user_game_date ON creative_artifacts(user_id, game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_puzzle_questions_puzzle ON situation_puzzle_questions(puzzle_id, sort_order);
