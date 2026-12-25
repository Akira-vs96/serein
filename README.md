# Serein

**Serein** — спокойное веб-приложение для когнитивной практики и осознанности: 12 коротких упражнений для внимания, памяти, логики, критического мышления и мягкой рефлексии.

## Возможности
- **12 практик** в 5 направлениях: устный счёт, N-Back, тест Струпа, охота на когнитивные искажения, ассоциативные мосты, данетки, наблюдатель, замедление времени, рефрейминг, эффект бабочки, шесть шляп, минимальные ходы (Ханойские башни).
- **Осознанная пауза (5 секунд)** после сессий с необязательной заметкой и оценкой спокойствия.
- **Гибридное хранилище:** мгновенная работа через `localStorage` и фоновая синхронизация с **Cloudflare D1** при наличии API.
- **Журнал практики:** сводка серии дней, баланс направлений, заметки, ассоциативные мосты и разборы.
- **Светлая и тёмная темы** с уважением `prefers-reduced-motion` и клавиатурного фокуса.

## Стек
- **Frontend:** React 18, TypeScript, Vite 6, React Router 6, Lucide Icons, route-level code splitting (`React.lazy`).
- **Backend / Edge:** Cloudflare Pages + Hono Worker (`worker/index.ts`).
- **Database:** Cloudflare D1 (SQLite) в строгой 3NF (`migrations/0001_initial_3nf.sql`, `migrations/0002_seed_content.sql`).
- **Тесты:** Vitest (unit + API + 3NF SQLite constraints), Playwright (E2E).

## Локальный запуск

```bash
npm ci
npm run dev
```

Приложение откроется на `http://127.0.0.1:5173`. Без запущенного Worker API оно автоматически работает в локальном режиме (`localStorage`).

### Локальный запуск с Cloudflare D1 (опционально)

```bash
npx wrangler d1 migrations apply serein-db --local
npm run build
npm run build:worker
npx wrangler pages dev dist --d1 DB=serein-db
```

## Переменные окружения
См. [`.env.example`](.env.example). Для деплоя через GitHub Actions используются секреты репозитория:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

## Команды и проверка

| Команда | Описание |
| --- | --- |
| `npm run lint` | Проверка ESLint |
| `npm run typecheck` | Проверка типов TypeScript |
| `npm run test` | Unit-тесты (Vitest) |
| `npm run build` | Сборка фронтенда в `dist/` |
| `npm run build:worker` | Сборка Cloudflare Worker в `dist/_worker.js` |
| `npm run check` | `lint` + `typecheck` + `test` + `build` |
| `npm run test:e2e` | E2E-тесты (Playwright) |

## API (Cloudflare Worker)
- `GET /api/health` — проверка доступности Worker и D1 (`503` при ошибке БД).
- `GET /api/catalog` — справочник категорий, практик, искажений и данеток (кэш `max-age=300`).
- `POST /api/users/ensure` — создание/получение профиля практикующего.
- `PATCH /api/users/:id/theme` — сохранение темы (upsert).
- `GET /api/users/:id/state` — загрузка сессий, заметок, мостов и артефактов (с ограниченной выборкой дочерних таблиц).
- `POST /api/sessions`, `POST /api/reflections`, `POST /api/bridges`, `POST /api/artifacts` — сохранение результатов практик.
