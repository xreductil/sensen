import {
  env,
  createExecutionContext,
  waitOnExecutionContext,
  SELF,
} from "cloudflare:test";
import { beforeAll, describe, it, expect } from "vitest";
import worker from "../src/index";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe("sensen-api Worker", () => {
  beforeAll(async () => {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
        description TEXT, price INTEGER NOT NULL, stock INTEGER NOT NULL DEFAULT 0, image_key TEXT,
        is_active INTEGER DEFAULT 1, metadata_json TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS product_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, image_key TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0, is_primary INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS news (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL,
        category TEXT, excerpt TEXT, content TEXT, image_key TEXT,
        publish_at TEXT, is_published INTEGER DEFAULT 0, layout_json TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS member_point_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, points INTEGER NOT NULL,
        description TEXT NOT NULL, source_type TEXT NOT NULL DEFAULT 'manual', source_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS cart_items (
        guest_id TEXT NOT NULL, product_id INTEGER NOT NULL, variant_key TEXT NOT NULL DEFAULT '',
        selected_options_json TEXT NOT NULL DEFAULT '{}', quantity INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guest_id, product_id, variant_key)
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS public_rate_limits (
        rate_key TEXT PRIMARY KEY, request_count INTEGER NOT NULL DEFAULT 0,
        window_started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      )`).run();
  });

  it("returns an API 404 for an unknown route", async () => {
    const request = new IncomingRequest("https://example.com/unknown/");
    const ctx = createExecutionContext();
    const response = await worker.fetch(request, env, ctx);
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到 API 路徑。" });
  });

  it("redirects direct production Worker HTTP requests to HTTPS", async () => {
    const request = new IncomingRequest("http://sensen-api.jinfeng8605.workers.dev/health", { redirect: "manual" });
    const ctx = createExecutionContext();
    const response = await worker.fetch(request, env, ctx);
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://sensen-api.jinfeng8605.workers.dev/health");
  });

  it("does not expose discount codes through a public endpoint", async () => {
    const response = await SELF.fetch("https://example.com/api/coupons");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到 API 路徑。" });
  });

  it("only allows configured browser origins for credentialed CORS", async () => {
    const blocked = await SELF.fetch("https://example.com/api/news", {
      headers: { origin: "https://evil.example" },
    });
    expect(blocked.headers.get("access-control-allow-origin")).toBeNull();

    const allowed = await SELF.fetch("https://example.com/api/news", {
      headers: { origin: "https://sensen-three.vercel.app" },
    });
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://sensen-three.vercel.app");
    expect(allowed.headers.get("access-control-allow-credentials")).toBe("true");

    const localhost = await SELF.fetch("https://example.com/api/news", {
      headers: { origin: "http://localhost:3000" },
    });
    expect(localhost.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects oversized JSON request bodies", async () => {
    const response = await SELF.fetch("https://example.com/api/search", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://sensen-three.vercel.app" },
      body: JSON.stringify({ query: "x".repeat(300 * 1024) }),
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "請求內容過大，請縮短內容後再試。" });
  });

  it("adds an active product to a guest cart", async () => {
    await env.DB.prepare(`INSERT OR IGNORE INTO products
      (name, slug, description, price, stock, is_active, metadata_json)
      VALUES ('購物車測試商品', 'cart-add-test-product', '測試', 100, 10, 1, '{}')`).run();

    const response = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://sensen-three.vercel.app",
        cookie: "sensen_guest=cart-add-test-guest",
      },
      body: JSON.stringify({ productId: "cart-add-test-product", qty: 1 }),
    });

    expect(response.status).toBe(200);
    const cart = await response.json() as { items: Array<{ productId: string; qty: number }> };
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ productId: "cart-add-test-product", qty: 1 });
  });

  it("rejects state-changing requests from untrusted origins", async () => {
    const response = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://evil.example",
      },
      body: JSON.stringify({ productId: "cart-add-test-product", qty: 1 }),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "請求來源未通過安全驗證，請重新整理頁面後再試。" });
  });

  it("returns a health response through the deployed Worker entrypoint", async () => {
    const response = await SELF.fetch("https://example.com/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, database: "connected" });
  });

  it("protects member reward points behind a session", async () => {
    const response = await SELF.fetch("https://example.com/api/points");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "請先登入。" });
  });

  it("rejects a legacy news image proxy request for another host", async () => {
    const response = await SELF.fetch("https://example.com/images/legacy-news?url=https%3A%2F%2Fexample.com%2Fimage.jpg");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到圖片。" });
  });

  it("serves canonical and legacy image paths from R2", async () => {
    await env.BUCKET.put("images/test-r2.png", new Uint8Array([1, 2, 3]), {
      httpMetadata: { contentType: "image/png" },
    });
    await env.BUCKET.put("images/測試.png", new Uint8Array([4, 5, 6]), {
      httpMetadata: { contentType: "image/png" },
    });

    for (const pathname of ["/images/test-r2.png", "/assets/images/test-r2.png", `/images/${encodeURIComponent("測試.png")}`]) {
      const response = await SELF.fetch(`https://example.com${pathname}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("image/png");
      expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(pathname.includes("測試") || pathname.includes("%") ? [4, 5, 6] : [1, 2, 3]);
    }
  });

  it("does not serve the old website pages", async () => {
    const request = new IncomingRequest("https://example.com/cart?source=test", { redirect: "manual" });
    const ctx = createExecutionContext();
    const response = await worker.fetch(request, env, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到 API 路徑。" });
  });

  it("does not serve old website redirects", async () => {
    const request = new IncomingRequest(`https://example.com/${encodeURIComponent("隱私權條件")}/`, { redirect: "manual" });
    const ctx = createExecutionContext();
    const response = await worker.fetch(request, env, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到 API 路徑。" });
  });

  it("does not serve retired website content", async () => {
    const request = new IncomingRequest(`https://example.com/latest-news/${encodeURIComponent("2019頂家彌月目錄")}/`);
    const ctx = createExecutionContext();
    const response = await worker.fetch(request, env, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到 API 路徑。" });
  });

  it("does not serve old news article pages", async () => {
    const response = await SELF.fetch("https://example.com/latest-news/article/missing-news-for-seo/");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "找不到 API 路徑。" });
  });
});
