import type { Category, GameDefinition } from "../types/domain";

export const CATEGORIES: Category[] = [
  {
    id: "cat-logic",
    slug: "logic",
    title: "Логика",
    description: "Спокойный анализ, проверка гипотез и планирование шагов.",
    sortOrder: 1,
  },
  {
    id: "cat-memory",
    slug: "memory",
    title: "Память",
    description: "Рабочая память, удержание контекста и гибкие ассоциации.",
    sortOrder: 2,
  },
  {
    id: "cat-attention",
    slug: "attention",
    title: "Внимание",
    description: "Тормозной контроль, мягкая концентрация и наблюдение.",
    sortOrder: 3,
  },
  {
    id: "cat-mindfulness",
    slug: "mindfulness",
    title: "Осознанность",
    description: "Чувство времени и внимательный взгляд на последствия решений.",
    sortOrder: 4,
  },
  {
    id: "cat-eq",
    slug: "eq",
    title: "Эмоциональный интеллект",
    description: "Бережная переформулировка мыслей и многогранный разбор задач.",
    sortOrder: 5,
  },
];

export const GAMES: GameDefinition[] = [
  {
    id: "mental-math",
    categorySlug: "logic",
    slug: "mental-math",
    title: "Ментальная арифметика",
    summary: "Счёт в уме с пошаговым разложением и выбором спокойного или мягкого темпа.",
    estimatedMinutes: 4,
    iconName: "calculator",
  },
  {
    id: "n-back",
    categorySlug: "memory",
    slug: "n-back",
    title: "N-Back",
    summary: "Удерживайте позиции на сетке 1, 2 или 3 шага назад без суеты и шума.",
    estimatedMinutes: 5,
    iconName: "grid",
  },
  {
    id: "stroop",
    categorySlug: "attention",
    slug: "stroop",
    title: "Эффект Струпа",
    summary: "Дзен-тренировка тормозного контроля с мягким переключением правила.",
    estimatedMinutes: 3,
    iconName: "palette",
  },
  {
    id: "bias-hunt",
    categorySlug: "logic",
    slug: "bias-hunt",
    title: "Охота на искажения",
    summary: "16 жизненных ситуаций для распознавания когнитивных ловушек.",
    estimatedMinutes: 6,
    iconName: "search",
  },
  {
    id: "associative-bridges",
    categorySlug: "memory",
    slug: "associative-bridges",
    title: "Ассоциативные мосты",
    summary: "Соедините два далёких понятия цепочкой из 3–5 осмысленных шагов.",
    estimatedMinutes: 4,
    iconName: "git-branch",
  },
  {
    id: "situation-puzzles",
    categorySlug: "logic",
    slug: "situation-puzzles",
    title: "Да-нетки",
    summary: "12 продуманных загадок с интерактивным деревом вопросов и подсказок.",
    estimatedMinutes: 7,
    iconName: "help-circle",
  },
  {
    id: "observer",
    categorySlug: "attention",
    slug: "observer",
    title: "Наблюдатель",
    summary: "Дышащий круг и проплывающие мысли: фиксируйте отвлечения пробелом.",
    estimatedMinutes: 3,
    iconName: "wind",
  },
  {
    id: "time-slowdown",
    categorySlug: "mindfulness",
    slug: "time-slowdown",
    title: "Замедлитель",
    summary: "Почувствуйте 15, 30 или 60 секунд без часов и сравните с реальностью.",
    estimatedMinutes: 2,
    iconName: "clock",
  },
  {
    id: "reframing",
    categorySlug: "eq",
    slug: "reframing",
    title: "Рефрейминг",
    summary: "Перепишите резкую фразу в спокойное «Я-сообщение» и сравните с примером.",
    estimatedMinutes: 5,
    iconName: "message-circle",
  },
  {
    id: "butterfly-effect",
    categorySlug: "mindfulness",
    slug: "butterfly-effect",
    title: "Эффект бабочки",
    summary: "Проследите последствия события на 1-м, 2-м и 3-м уровне.",
    estimatedMinutes: 6,
    iconName: "network",
  },
  {
    id: "six-hats",
    categorySlug: "eq",
    slug: "six-hats",
    title: "Шесть шляп",
    summary: "Пошаговый разбор личной задачи через 6 ролей мышления с сохранением вывода.",
    estimatedMinutes: 8,
    iconName: "layers",
  },
  {
    id: "minimal-moves",
    categorySlug: "logic",
    slug: "minimal-moves",
    title: "Планирование маршрута",
    summary: "Ханойские башни с режимом обдумывания перед первым ходом.",
    estimatedMinutes: 4,
    iconName: "align-end-vertical",
  },
];

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function getGameById(id: string): GameDefinition | undefined {
  return GAMES.find((g) => g.id === id);
}
