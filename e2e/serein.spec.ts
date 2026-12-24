import { expect, test } from "@playwright/test";

test.describe("Serein E2E & Boundary Suite", () => {
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        // Ignore harmless local /api/health probe 404 when running static preview server
        const text = msg.text();
        if (!text.includes("404") && !text.includes("/api/") && !text.includes("500")) {
          errors.push(`console.error: ${text}`);
        }
      }
    });
    page.setDefaultTimeout(10000);
    await page.route("**/api/**", (route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "offline" }) }),
    );
    await page.goto("/");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByRole("heading", { name: /Пространство тихой ясности/i })).toBeVisible();
    (page as unknown as { __sereinErrors?: string[] }).__sereinErrors = errors;
  });

  test.afterEach(async ({ page }) => {
    const errors = (page as unknown as { __sereinErrors?: string[] }).__sereinErrors ?? [];
    expect(errors, `Unexpected runtime errors:\n${errors.join("\n")}`).toEqual([]);
  });

  test("Dashboard displays all 12 games, filters by category, and persists theme toggle after F5", async ({
    page,
  }) => {
    await expect(page.locator("[data-testid^='game-card-']")).toHaveCount(12);

    // Filter to Logic (4 games)
    await page.getByRole("button", { name: "Логика" }).click();
    await expect(page.locator("[data-testid^='game-card-']")).toHaveCount(4);

    // Filter to Memory (2 games)
    await page.getByRole("button", { name: "Память" }).click();
    await expect(page.locator("[data-testid^='game-card-']")).toHaveCount(2);

    // Filter back to All
    await page.getByRole("button", { name: /Все/i }).click();
    await expect(page.locator("[data-testid^='game-card-']")).toHaveCount(12);

    // Toggle dark theme and verify persistence on reload
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: /Переключить на тёмную тему/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("Mental Math validates boundary inputs, shows decomposition, completes session with Mindful Pause, and saves reflection", async ({
    page,
  }) => {
    await page.getByTestId("game-card-mental-math").click();
    await page.getByRole("button", { name: "Мягкая" }).click();
    await page.getByRole("button", { name: "Начать практику" }).click();

    const input = page.locator("#math-answer");
    const submitBtn = page.getByRole("button", { name: "Проверить" });

    // Boundary checks
    await submitBtn.click();
    await expect(page.getByRole("alert")).toContainText("Введите число");

    await input.fill("abc");
    await submitBtn.click();
    await expect(page.getByRole("alert")).toContainText("только цифры");

    await input.fill("999999999");
    await submitBtn.click();
    await expect(page.getByRole("alert")).toContainText("диапазон");

    await input.fill("<script>alert(1)</script>");
    await submitBtn.click();
    await expect(page.getByRole("alert")).toContainText("только цифры");

    // Step-by-step method button
    await page.getByRole("button", { name: "Показать способ" }).click();
    await expect(page.getByTestId("math-method")).toBeVisible();

    // Complete 5 problems
    for (let i = 0; i < 5; i += 1) {
      await input.fill("1");
      await page.getByRole("button", { name: "Проверить" }).click();
      await page.getByRole("button", { name: i === 4 ? "Завершить сессию" : "Следующий пример" }).click();
    }

    // Mindful Pause screen
    await expect(page.getByTestId("mindful-pause")).toBeVisible();
    await page.locator("#reflection-input").fill("Спокойно разобрал примеры 🌿");
    await page.getByRole("button", { name: "Пропустить паузу" }).click();
    await expect(page.getByText("Сессия сохранена в журнале")).toBeVisible();

    // Verify persistence in Journal across F5
    await page.getByRole("button", { name: "Открыть журнал" }).click();
    await expect(page.getByText("Спокойно разобрал примеры 🌿")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Спокойно разобрал примеры 🌿")).toBeVisible();
  });

  test("N-Back starts cleanly and tears down timers when navigating away", async ({ page }) => {
    await page.getByTestId("game-card-n-back").click();
    await page.getByRole("button", { name: "1-Back", exact: true }).click();
    await page.getByRole("button", { name: "Начать 1-Back" }).click();
    await expect(page.getByRole("img", { name: /Сетка N-Back/i })).toBeVisible();
    await expect(page.locator(".nback-cell")).toHaveCount(9);
    const nbackBox = await page.locator(".nback-cell").first().boundingBox();
    expect(nbackBox).not.toBeNull();
    expect(nbackBox!.width).toBeGreaterThanOrEqual(80);
    expect(nbackBox!.height).toBeGreaterThanOrEqual(80);
    await page.waitForTimeout(600);
    await page.getByRole("link", { name: /К списку практик/i }).click();
    await expect(page.locator("[data-testid^='game-card-']")).toHaveCount(12);
  });

  test("Stroop Zen mode switches rule and handles rapid double-click safely", async ({ page }) => {
    await page.getByTestId("game-card-stroop").click();
    await page.getByRole("button", { name: "Начать дзен-режим" }).click();
    await expect(page.getByTestId("stroop-rule")).toBeVisible();
    await expect(page.getByTestId("stroop-word")).toBeVisible();

    // Rapid double click should advance only 1 step due to lock
    const firstOpt = page.locator(".stroop-btn").first();
    await firstOpt.dblclick();
    await expect(page.getByText(/Шаг 2 из 10/)).toBeVisible();

    // Finish remaining trials
    for (let i = 0; i < 9; i += 1) {
      await page.waitForTimeout(210);
      await firstOpt.click();
    }
    await expect(page.getByTestId("mindful-pause")).toBeVisible();
  });

  test("Cognitive Bias Hunt displays explanation and healthy alternative", async ({ page }) => {
    await page.getByTestId("game-card-bias-hunt").click();
    await page.locator(".option-btn").first().click();
    await expect(page.getByText("Здоровая альтернатива:")).toBeVisible();
    await expect(page.getByRole("button", { name: "Следующая ситуация" })).toBeVisible();
  });

  test("Associative Bridges blocks empty submit and persists valid 3-step chain across F5", async ({
    page,
  }) => {
    await page.getByTestId("game-card-associative-bridges").click();

    // Empty submit must be rejected
    await page.getByRole("button", { name: "Сохранить мост" }).click();
    await expect(page.getByRole("alert")).toContainText("минимум 3 шага");

    // Fill 3 valid steps including special chars/emoji
    await page.getByLabel("Шаг 1").fill("Звук дождя 🌿");
    await page.getByLabel("Шаг 2").fill("Окно в <сумерках>");
    await page.getByLabel("Шаг 3").fill("Тихий ритм");
    await page.getByRole("button", { name: "Сохранить мост" }).click();

    await expect(page.getByTestId("mindful-pause")).toBeVisible();
    await page.getByRole("button", { name: "Пропустить паузу" }).click();
    await page.getByRole("button", { name: "Открыть журнал" }).click();

    await expect(page.getByText("Звук дождя 🌿")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Звук дождя 🌿")).toBeVisible();
  });

  test("Situation Puzzles reveals Yes/No/Irrelevant answers and solution", async ({ page }) => {
    await page.getByTestId("game-card-situation-puzzles").click();
    await page.locator(".option-btn").first().click();
    await expect(page.locator(".chip.yes, .chip.no, .chip.irrelevant").first()).toBeVisible();
    await page.getByRole("button", { name: "Открыть разгадку" }).click();
    await expect(page.getByText("Разгадка:")).toBeVisible();
  });

  test("The Observer logs distractions with Space and exits cleanly", async ({ page }) => {
    await page.getByTestId("game-card-observer").click();
    await page.getByRole("button", { name: "Начать наблюдение" }).click();
    await expect(page.getByTestId("observer-count")).toContainText("0");
    const orbBox = await page.locator(".observer-orb").boundingBox();
    expect(orbBox).not.toBeNull();
    expect(orbBox!.width).toBeGreaterThanOrEqual(220);
    expect(orbBox!.height).toBeGreaterThanOrEqual(220);
    await page.keyboard.press("Space");
    await expect(page.getByTestId("observer-count")).toContainText("1");
    await page.getByRole("button", { name: "Завершить" }).click();
    await expect(page.getByTestId("mindful-pause")).toBeVisible();
  });

  test("Time Slowdown measures hidden interval and shows error delta", async ({ page }) => {
    await page.getByTestId("game-card-time-slowdown").click();
    await page.getByRole("button", { name: "15 сек" }).click();
    await page.getByRole("button", { name: "Запустить скрытый отсчёт" }).click();
    await page.waitForTimeout(450);
    await page.getByRole("button", { name: "Остановить" }).click();
    await expect(page.getByTestId("time-result")).toBeVisible();
    await expect(page.getByText("Погрешность:")).toBeVisible();
  });

  test("Minimal Moves / Towers enforces think-first banner, blocks illegal move, and solves optimally in 7 moves", async ({
    page,
  }) => {
    await page.getByTestId("game-card-minimal-moves").click();
    await expect(page.getByTestId("hanoi-think-banner")).toContainText("Продумай перед первым кликом");
    const pegBox = await page.locator(".peg-btn").first().boundingBox();
    expect(pegBox).not.toBeNull();
    expect(pegBox!.height).toBeGreaterThanOrEqual(240);

    const peg0 = page.getByTestId("hanoi-peg-0");
    const peg1 = page.getByTestId("hanoi-peg-1");
    const peg2 = page.getByTestId("hanoi-peg-2");

    // Move 1: disk 1 (peg0 -> peg2)
    await peg0.click();
    await peg2.click();
    await expect(page.getByTestId("hanoi-moves")).toContainText("Ходов: 1");

    // Illegal move: disk 2 onto disk 1 (peg0 -> peg2)
    await peg0.click();
    await peg2.click();
    await expect(page.getByTestId("hanoi-error")).toContainText("Нельзя положить больший диск на меньший");
    await expect(page.getByTestId("hanoi-moves")).toContainText("Ходов: 1");

    // Remaining 6 optimal moves for 3 disks
    const optimalMovesList = [
      [peg0, peg1],
      [peg2, peg1],
      [peg0, peg2],
      [peg1, peg0],
      [peg1, peg2],
      [peg0, peg2],
    ];
    for (const [from, to] of optimalMovesList) {
      await from!.click();
      await to!.click();
    }

    await expect(page.getByTestId("mindful-pause")).toBeVisible();
    await expect(page.getByText("за 7 ходов")).toBeVisible();
  });

  test("Reframing, Butterfly Effect, and Six Hats validate empty input, save artifacts, and persist in Journal", async ({
    page,
  }) => {
    // Reframing
    await page.getByTestId("game-card-reframing").click();
    await page.getByRole("button", { name: "Сохранить и сравнить с примером" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.locator("#reframe-input").fill("Мне важно быть услышанным, давайте обсудим спокойно.");
    await page.getByRole("button", { name: "Сохранить и сравнить с примером" }).click();
    await expect(page.getByText("Эталонные варианты для вдохновения:")).toBeVisible();

    // Butterfly Effect
    await page.goto("/");
    await page.getByTestId("game-card-butterfly-effect").click();
    await page.getByRole("button", { name: "Сохранить дерево последствий" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.locator("#bf-l1").fill("Появится полчаса тишины утром.");
    await page.locator("#bf-l2").fill("Снизится усталость от лишних встреч.");
    await page.locator("#bf-l3").fill("Укрепится привычка глубокой работы.");
    await page.getByRole("button", { name: "Сохранить дерево последствий" }).click();
    await expect(page.getByTestId("mindful-pause")).toBeVisible();

    // Six Hats
    await page.goto("/");
    await page.getByTestId("game-card-six-hats").click();
    await page.getByRole("button", { name: "Перейти к белой шляпе" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.locator("#hats-topic").fill("Планирование спокойного квартала");
    await page.getByRole("button", { name: "Перейти к белой шляпе" }).click();
    for (let i = 0; i < 6; i += 1) {
      await page.locator("#hat-note").fill(`Краткая мысль для шага ${i + 1}`);
      if (i === 5) {
        await expect(page.getByRole("button", { name: "Скачать Markdown" })).toBeVisible();
      }
      await page
        .getByRole("button", {
          name: i < 5 ? "Следующая шляпа" : "Сохранить вывод и завершить",
        })
        .click();
    }
    await expect(page.getByTestId("mindful-pause")).toBeVisible();

    // Verify all three artifacts persisted in Journal across F5
    await page.goto("/journal");
    await expect(page.getByText("Рефрейминг: Общение")).toBeVisible();
    await expect(page.getByText(/Эффект бабочки:/)).toBeVisible();
    await expect(page.getByText("Шесть шляп: Планирование спокойного квартала")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Шесть шляп: Планирование спокойного квартала")).toBeVisible();
  });

  test("Mobile viewport (390x844) renders with zero horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflowHome).toBe(false);

    await page.getByTestId("game-card-minimal-moves").click();
    const overflowGame = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflowGame).toBe(false);

    await page.goto("/journal");
    const overflowJournal = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflowJournal).toBe(false);
  });
});
