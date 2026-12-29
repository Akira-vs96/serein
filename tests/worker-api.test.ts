import { beforeEach, describe, expect, it } from "vitest";
import worker, { _resetRateLimiterForTests, type Env } from "../worker/index";

function createMockEnv(options?: { failDb?: boolean; rowCount?: number }) {
  const executed: Array<{ sql: string; params: unknown[] }> = [];

  const makeStatement = (sql: string) => {
    let params: unknown[] = [];
    const stmt = {
      bind: (...args: unknown[]) => {
        params = args;
        return stmt;
      },
      first: async () => {
        executed.push({ sql, params });
        if (options?.failDb) throw new Error("D1 unavailable");
        if (sql.includes("SELECT 1")) return { ok: 1 };
        if (sql.includes("SELECT COUNT(*) AS cnt")) return { cnt: options?.rowCount ?? 0 };
        if (sql.includes("FROM users")) {
          return {
            id: params[0] ?? "user_123456",
            display_name: "Практикующий",
            preferred_theme: "light",
            created_at: "2026-12-25T10:00:00.000Z",
          };
        }
        return null;
      },
      all: async () => {
        executed.push({ sql, params });
        if (options?.failDb) throw new Error("D1 unavailable");
        return { results: [] };
      },
      run: async () => {
        executed.push({ sql, params });
        if (options?.failDb) throw new Error("D1 unavailable");
        return { success: true, meta: { changes: 1 } };
      },
    };
    return stmt;
  };

  const env: Env = {
    DB: {
      prepare: (sql: string) => makeStatement(sql),
      batch: async (stmts: Array<{ run: () => Promise<unknown> }>) => {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        return out;
      },
    } as unknown as D1Database,
    ASSETS: {
      fetch: async (req: Request) => {
        const url = new URL(req.url);
        if (url.pathname.startsWith("/assets/")) {
          return new Response("console.log('ok')", {
            status: 200,
            headers: { "Content-Type": "application/javascript" },
          });
        }
        if (url.pathname === "/missing") {
          return new Response("Not found", { status: 404 });
        }
        return new Response("<!doctype html><html></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    } as unknown as Fetcher,
  };

  return { env, executed };
}

describe("Cloudflare Worker API", () => {
  beforeEach(() => {
    _resetRateLimiterForTests();
  });

  it("returns 200 without hitting D1 on /api/health", async () => {
    const { env, executed } = createMockEnv();
    const res = await worker.fetch(new Request("https://sereinapp.pages.dev/api/health"), env);
    expect(res.status).toBe(200);
    expect(executed).toHaveLength(0);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    const body = (await res.json()) as { ok: boolean; db: string };
    expect(body.ok).toBe(true);
    expect(body.db).toBe("lazy");
  });

  it("checks D1 on /api/health/ready and returns 503 when D1 fails", async () => {
    const okEnv = createMockEnv();
    const okRes = await worker.fetch(new Request("https://sereinapp.pages.dev/api/health/ready"), okEnv.env);
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { ok: boolean; db: string };
    expect(okBody.ok).toBe(true);
    expect(okBody.db).toBe("connected");

    const { env } = createMockEnv({ failDb: true });
    const res = await worker.fetch(new Request("https://sereinapp.pages.dev/api/health/ready"), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { ok: boolean; db: string };
    expect(body.ok).toBe(false);
    expect(body.db).toBe("error");
  });

  it("enforces body size cap (413), same-origin check (403), write rate limit (429), and per-user row cap", async () => {
    const { env } = createMockEnv();

    const tooBig = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/users/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Content-Length": "70000" },
        body: JSON.stringify({ id: "user_123456" }),
      }),
      env,
    );
    expect(tooBig.status).toBe(413);

    const badOrigin = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/users/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
        body: JSON.stringify({ id: "user_123456" }),
      }),
      env,
    );
    expect(badOrigin.status).toBe(403);

    for (let i = 0; i < 30; i += 1) {
      const r = await worker.fetch(
        new Request("https://sereinapp.pages.dev/api/users/ensure", {
          method: "POST",
          headers: { "Content-Type": "application/json", "CF-Connecting-IP": "1.2.3.4" },
          body: JSON.stringify({ id: "bad" }),
        }),
        env,
      );
      expect(r.status).toBe(400);
    }
    const rl = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/users/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "1.2.3.4" },
        body: JSON.stringify({ id: "bad" }),
      }),
      env,
    );
    expect(rl.status).toBe(429);

    _resetRateLimiterForTests();
    const capped = createMockEnv({ rowCount: 500 });
    const capRes = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "ses_12345678",
          userId: "user_12345678",
          gameId: "mental-math",
          score: 100,
          durationSec: 60,
          difficulty: "standard",
          completedAt: "2026-12-25T10:00:00.000Z",
        }),
      }),
      capped.env,
    );
    expect(capRes.status).toBe(429);
  });

  it("caches /api/catalog briefly and uses immutable caching for /assets/*", async () => {
    const { env } = createMockEnv();
    const catalogRes = await worker.fetch(new Request("https://sereinapp.pages.dev/api/catalog"), env);
    expect(catalogRes.status).toBe(200);
    expect(catalogRes.headers.get("Cache-Control")).toContain("max-age=300");

    const assetRes = await worker.fetch(
      new Request("https://sereinapp.pages.dev/assets/index-abc123.js"),
      env,
    );
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(assetRes.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const spaRes = await worker.fetch(new Request("https://sereinapp.pages.dev/missing"), env);
    expect(spaRes.status).toBe(200);
    expect(spaRes.headers.get("Cache-Control")).toBe("no-cache");
  });

  it("upserts theme preference on PATCH /api/users/:id/theme", async () => {
    const { env, executed } = createMockEnv();
    const res = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/users/user_123456/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredTheme: "dark" }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(executed.some((q) => q.sql.includes("ON CONFLICT(id) DO UPDATE"))).toBe(true);
  });

  it("bounds child queries in GET /api/users/:id/state", async () => {
    const { env, executed } = createMockEnv();
    const res = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/users/user_123456/state"),
      env,
    );
    expect(res.status).toBe(200);
    const stepsQuery = executed.find((q) => q.sql.includes("associative_bridge_steps"));
    const itemsQuery = executed.find((q) => q.sql.includes("creative_artifact_items"));
    expect(stepsQuery?.sql).toContain("LIMIT 100");
    expect(itemsQuery?.sql).toContain("LIMIT 150");
  });

  it("validates POST /api/users/ensure, /api/sessions, /api/bridges, /api/artifacts and 404", async () => {
    const { env } = createMockEnv();

    const badEnsure = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/users/ensure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "bad" }),
      }),
      env,
    );
    expect(badEnsure.status).toBe(400);

    const badSession = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "ses_12345678", userId: "user_12345678", gameId: "mental-math", score: -1 }),
      }),
      env,
    );
    expect(badSession.status).toBe(400);

    const badBridge = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/bridges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "brg_12345678",
          userId: "user_12345678",
          startConcept: "Мост",
          endConcept: "Мост",
          steps: ["a", "b", "c"],
        }),
      }),
      env,
    );
    expect(badBridge.status).toBe(400);

    const badArtifact = await worker.fetch(
      new Request("https://sereinapp.pages.dev/api/artifacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "art_12345678",
          userId: "user_12345678",
          gameId: "reframing",
          title: "Запись",
          items: [],
        }),
      }),
      env,
    );
    expect(badArtifact.status).toBe(400);

    const notFound = await worker.fetch(new Request("https://sereinapp.pages.dev/api/unknown"), env);
    expect(notFound.status).toBe(404);
  });
});
