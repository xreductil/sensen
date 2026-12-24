import {
  env,
  createExecutionContext,
  waitOnExecutionContext,
  SELF,
} from "cloudflare:test";
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { beforeAll, describe, it, expect } from "vitest";
import { vi } from "vitest";
import worker from "../src/index";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;
const accountEmails: Array<{ action: string; email: string; url: string }> = [];
const testPasswordHash = (password: string) => {
  const salt = randomBytes(16).toString("hex");
  return { salt: `v2$${salt}`, hash: pbkdf2Sync(password, salt, 100_000, 64, "sha512").toString("hex") };
};

const createSession = async (name: string, email: string, role = "customer", expiresInSeconds = 3600) => {
  const user = await env.DB.prepare("INSERT INTO users (name, email, role, email_verified_at) VALUES (?1, ?2, ?3, CURRENT_TIMESTAMP) RETURNING id")
    .bind(name, email, role).first<{ id: number }>();
  const token = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(token).digest("hex");
  await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at, mfa_verified_at) VALUES (?1, ?2, unixepoch() + ?3, ?4)")
    .bind(digest, user?.id, expiresInSeconds, role === "customer" ? null : new Date().toISOString()).run();
  return { id: Number(user?.id), cookie: `sensen_session=${token}` };
};

const sessionCookieFromResponse = (response: Response) => String(response.headers.get("set-cookie") || "").split(";", 1)[0];
const createGuestCookie = async () => {
  const response = await SELF.fetch("https://example.com/api/cart");
  expect(response.status).toBe(200);
  const cookie = String(response.headers.get("set-cookie") || "").match(/sensen_guest=v1\.[0-9a-f]{64}/)?.[0];
  expect(cookie).toBeTruthy();
  return cookie!;
};

const base32DecodeForTest = (value: string) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const normalized = value.replace(/=+$/, "").toUpperCase();
  let bits = "";
  for (const character of normalized) {
    const index = alphabet.indexOf(character);
    if (index < 0) throw new Error(`Invalid test base32 character: ${character}`);
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let offset = 0; offset + 8 <= bits.length; offset += 8) bytes.push(Number.parseInt(bits.slice(offset, offset + 8), 2));
  return Buffer.from(bytes);
};

const totpForTest = (secret: string, timestamp = Date.now()) => {
  const counter = BigInt(Math.floor(timestamp / 1000 / 30));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const signature = createHmac("sha1", base32DecodeForTest(secret)).update(message).digest();
  const offset = signature[signature.length - 1] & 0x0f;
  const binary = ((signature[offset] & 0x7f) << 24)
    | (signature[offset + 1] << 16)
    | (signature[offset + 2] << 8)
    | signature[offset + 3];
  return String(binary % 1_000_000).padStart(6, "0");
};

const createTestAdmin = async (label: string, totpEnabled = true, setupToken?: string, setupExpiresAt?: string) => {
  const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
  const password = `AdminPassword-${suffix}!`;
  const email = `security-admin-${label}-${suffix}@example.com`;
  const secret = "JBSWY3DPEHPK3PXP";
  const passwordRecord = testPasswordHash(password);
  const user = await env.DB.prepare(`INSERT INTO users (name, email, role, password_salt, password_hash, email_verified_at)
    VALUES (?1, ?2, 'admin', ?3, ?4, CURRENT_TIMESTAMP) RETURNING id`)
    .bind(`測試管理員 ${label}`, email, passwordRecord.salt, passwordRecord.hash).first<{ id: number }>();
  const tokenHash = setupToken ? createHash("sha256").update(setupToken).digest("hex") : null;
  await env.DB.prepare(`
    UPDATE users
    SET role = 'admin', totp_secret = ?1, totp_enabled = ?2,
        totp_setup_token_hash = ?3, totp_setup_expires_at = ?4
    WHERE id = ?5
  `).bind(secret, totpEnabled ? 1 : 0, tokenHash, setupExpiresAt || null, user?.id).run();
  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(user?.id).run();
  await env.DB.prepare("DELETE FROM admin_mfa_attempts WHERE user_id = ?1").bind(user?.id).run();
  return { id: Number(user?.id), email, password, secret };
};

describe("sensen-api Worker", () => {
  beforeAll(async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.startsWith("https://api.pwnedpasswords.com/range/")) return new Response("", { status: 200 });
      if (url === "https://sensen-three.vercel.app/api/send-email") {
        const body = JSON.parse(String(init?.body || "{}")) as { action: string; email: string; url: string };
        accountEmails.push(body);
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return realFetch(input, init);
    };
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT UNIQUE,
        phone TEXT, role TEXT NOT NULL DEFAULT 'customer', password_salt TEXT, password_hash TEXT,
        email_verified_at TEXT,
        line_user_id TEXT, line_display_name TEXT, line_picture_url TEXT, line_status_message TEXT,
        totp_secret TEXT, totp_enabled INTEGER NOT NULL DEFAULT 0,
        totp_setup_token_hash TEXT, totp_setup_expires_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY, user_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at INTEGER, mfa_verified_at TEXT
      )`).run();
    await env.DB.prepare(`CREATE TRIGGER IF NOT EXISTS users_role_change_revoke_sessions
      AFTER UPDATE OF role ON users WHEN OLD.role != NEW.role
      BEGIN DELETE FROM sessions WHERE user_id = NEW.id; END`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS account_action_tokens (
        token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, action TEXT NOT NULL,
        target_email TEXT NOT NULL DEFAULT '', expires_at INTEGER NOT NULL,
        consumed_at INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS admin_mfa_attempts (
        user_id INTEGER PRIMARY KEY, attempt_count INTEGER NOT NULL DEFAULT 0,
        window_started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT, actor_user_id INTEGER NOT NULL,
        actor_role TEXT NOT NULL, action TEXT NOT NULL, method TEXT NOT NULL,
        path TEXT NOT NULL, target_id TEXT NOT NULL DEFAULT '', ip_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS pickup_closures (
        closed_date TEXT PRIMARY KEY, reason TEXT NOT NULL DEFAULT '', created_by INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS line_login_states (
        state TEXT PRIMARY KEY, nonce TEXT NOT NULL,
        return_to TEXT NOT NULL DEFAULT '/customer/admin/backup/',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS user_addresses (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, label TEXT,
        full_name TEXT, phone TEXT, address TEXT, city TEXT, zip TEXT,
        is_default INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, order_number TEXT NOT NULL UNIQUE,
        total_amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
        customer_name TEXT, customer_email TEXT, customer_phone TEXT,
        shipping_method TEXT NOT NULL DEFAULT 'pickup', shipping_address TEXT,
        fulfillment_date TEXT, customer_note TEXT, shipping_fee INTEGER NOT NULL DEFAULT 0,
        discount_amount INTEGER NOT NULL DEFAULT 0, tracking_number TEXT,
        payment_method TEXT, payment_status TEXT NOT NULL DEFAULT 'unpaid',
        payment_transaction_id TEXT, payment_request_id TEXT, payment_url TEXT, paid_at TEXT,
        payment_callback_expires_at TEXT, payment_callback_used_at TEXT,
        payment_request_claimed_at TEXT, payment_confirm_claimed_at TEXT, payment_callback_token_hash TEXT,
        stock_reserved_at TEXT, stock_released_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL,
        product_id INTEGER, product_name TEXT NOT NULL, price INTEGER NOT NULL,
        quantity INTEGER NOT NULL
      )`).run();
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
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS member_point_rules (
        id INTEGER PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, spend_amount INTEGER NOT NULL DEFAULT 100,
        earn_points INTEGER NOT NULL DEFAULT 1, minimum_order_amount INTEGER NOT NULL DEFAULT 0,
        redeem_points INTEGER NOT NULL DEFAULT 1, redeem_amount INTEGER NOT NULL DEFAULT 1,
        description TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`).run();
    await env.DB.prepare(`INSERT OR IGNORE INTO member_point_rules (id, enabled, spend_amount, earn_points, minimum_order_amount, redeem_points, redeem_amount, description)
      VALUES (1, 1, 100, 1, 0, 1, 1, 'test')`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS cart_items (
        guest_id TEXT NOT NULL, product_id INTEGER NOT NULL, variant_key TEXT NOT NULL DEFAULT '',
        selected_options_json TEXT NOT NULL DEFAULT '{}', quantity INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guest_id, product_id, variant_key)
      )`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS guest_cart_sessions (
        token_hash TEXT PRIMARY KEY, guest_id TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at INTEGER NOT NULL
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
      },
      body: JSON.stringify({ productId: "cart-add-test-product", qty: 1 }),
    });

    expect(response.status).toBe(200);
    const cart = await response.json() as { items: Array<{ productId: string; qty: number }> };
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ productId: "cart-add-test-product", qty: 1 });
  });

  it("keeps each mixed gift box pairing and its price in the cart", async () => {
    const suffix = randomBytes(5).toString("hex");
    const slug = `mixed-gift-test-${suffix}`;
    const sizes = {
      "蝴蝶酥5＋鐵觀音鳳梨酥5": 350,
      "肉鬆餅5＋蝴蝶酥5": 525,
      "奶油餅6＋鐵觀音鳳梨酥6": 408,
    };
    await env.DB.prepare(`
      INSERT INTO products (name, slug, description, price, stock, is_active, metadata_json)
      VALUES ('綜合禮盒測試', ?1, '測試', 350, 25, 1, ?2)
    `).bind(slug, JSON.stringify({ originalPrice: 350, variants: { sizes, defaultSize: "蝴蝶酥5＋鐵觀音鳳梨酥5" } })).run();

    for (const [size, price] of Object.entries(sizes)) {
      const response = await SELF.fetch("https://example.com/api/cart/add", {
        method: "POST",
        headers: {
          origin: "https://sensen-three.vercel.app",
          "content-type": "application/json",
        },
        body: JSON.stringify({ productId: slug, qty: 1, options: { size } }),
      });
      expect(response.status).toBe(200);
      const cart = await response.json() as { items: Array<{ priceValue: number; selectedOptions: { size: string } }> };
      expect(cart.items[0].priceValue).toBe(price);
      expect(cart.items[0].selectedOptions.size).toBe(size);
    }
  });

  it("prices merged Boston pie flavors by their own original and 30-box sale prices", async () => {
    const suffix = randomBytes(5).toString("hex");
    const slug = `boston-merged-${suffix}`;
    const variants = {
      sizes: { "9吋": 260 }, defaultSize: "9吋",
      priceTypes: { "原價": 520, "特價": 260 },
      flavors: ["P2 草莓", "P5 焦糖"], flavorCount: 1,
      flavorPrices: { "P2 草莓": 260, "P5 焦糖": 300 },
      flavorOriginalPrices: { "P2 草莓": 520, "P5 焦糖": 600 },
    };
    await env.DB.prepare(`
      INSERT INTO products (name, slug, description, price, stock, is_active, metadata_json)
      VALUES ('波士頓派', ?1, '測試', 260, 50, 1, ?2)
    `).bind(slug, JSON.stringify({ originalPrice: 520, variants })).run();

    for (const [flavor, qty, expected] of [
      ["P2 草莓", 1, 520], ["P5 焦糖", 1, 600],
      ["P2 草莓", 30, 260], ["P5 焦糖", 30, 300],
    ] as Array<[string, number, number]>) {
      const response = await SELF.fetch("https://example.com/api/cart/add", {
        method: "POST",
        headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json" },
        body: JSON.stringify({ productId: slug, qty, options: { flavor } }),
      });
      expect(response.status).toBe(200);
      const cart = await response.json() as { items: Array<{ priceValue: number; selectedOptions: { flavor: string } }> };
      expect(cart.items).toHaveLength(1);
      expect(cart.items[0].priceValue).toBe(expected);
      expect(cart.items[0].selectedOptions.flavor).toBe(flavor);
    }
  });

  it("enforces stock in the cart, reserves it at checkout, and restores it once on cancellation", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const slug = `inventory-${suffix}`;
    const email = `inventory-${suffix}@example.com`;
    await env.DB.prepare(`
      INSERT INTO products (name, slug, description, price, stock, is_active, metadata_json)
      VALUES ('庫存連動測試商品', ?1, '測試', 120, 2, 1, '{}')
    `).bind(slug).run();

    const guestCookie = await createGuestCookie();
    const overstock = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: guestCookie },
      body: JSON.stringify({ productId: slug, qty: 3 }),
    });
    expect(overstock.status).toBe(409);

    const added = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: guestCookie },
      body: JSON.stringify({ productId: slug, qty: 2 }),
    });
    expect(added.status).toBe(200);

    const member = await createSession(`庫存會員 ${suffix}`, email);
    const checkout = await SELF.fetch("https://example.com/api/checkout", {
      method: "POST",
      headers: {
        origin: "https://sensen-three.vercel.app",
        "content-type": "application/json",
        cookie: `${guestCookie}; ${member.cookie}`,
      },
      body: JSON.stringify({
        shippingMethod: "pickup",
        fulfillmentDate: "2027-01-15",
        email,
        shippingAddress: { fullName: `庫存會員 ${suffix}`, phone: "0912345678" },
      }),
    });
    expect(checkout.status).toBe(201);
    const checkoutBody = await checkout.json() as { order: { id: string } };
    const reserved = await env.DB.prepare("SELECT stock FROM products WHERE slug = ?1").bind(slug).first<{ stock: number }>();
    expect(Number(reserved?.stock)).toBe(0);

    const otherGuest = await createGuestCookie();
    const soldOut = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: otherGuest },
      body: JSON.stringify({ productId: slug, qty: 1 }),
    });
    expect(soldOut.status).toBe(409);

    const admin = await createSession(`庫存管理員 ${suffix}`, `inventory-admin-${suffix}@example.com`, "admin");
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const cancelled = await SELF.fetch("https://example.com/api/admin/orders/status", {
        method: "PATCH",
        headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: admin.cookie },
        body: JSON.stringify({ orderId: checkoutBody.order.id, status: "cancelled" }),
      });
      expect(cancelled.status).toBe(200);
    }
    const restored = await env.DB.prepare("SELECT stock FROM products WHERE slug = ?1").bind(slug).first<{ stock: number }>();
    expect(Number(restored?.stock)).toBe(2);
    const order = await env.DB.prepare("SELECT stock_reserved_at, stock_released_at FROM orders WHERE order_number = ?1").bind(checkoutBody.order.id).first<{ stock_reserved_at: string | null; stock_released_at: string | null }>();
    expect(order?.stock_reserved_at).toBeTruthy();
    expect(order?.stock_released_at).toBeTruthy();
  });

  it("merges a browser cart into the member cart and keeps it available on another device", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const slug = `shared-cart-${suffix}`;
    await env.DB.prepare("INSERT INTO products (name, slug, price, stock, is_active, metadata_json) VALUES ('會員購物車商品', ?1, 100, 10, 1, '{}')")
      .bind(slug).run();
    const member = await createSession(`購物車會員 ${suffix}`, `shared-cart-${suffix}@example.com`);
    const guest = await createGuestCookie();
    const add = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: guest },
      body: JSON.stringify({ productId: slug, qty: 2 }),
    });
    expect(add.status).toBe(200);
    const merged = await SELF.fetch("https://example.com/api/cart", { headers: { cookie: `${guest}; ${member.cookie}` } });
    expect((await merged.json() as { items: Array<{ qty: number }> }).items[0]?.qty).toBe(2);
    const otherDevice = await SELF.fetch("https://example.com/api/cart", { headers: { cookie: member.cookie } });
    expect((await otherDevice.json() as { items: Array<{ qty: number }> }).items[0]?.qty).toBe(2);
    const oldGuest = await SELF.fetch("https://example.com/api/cart", { headers: { cookie: guest } });
    expect((await oldGuest.json() as { items: unknown[] }).items).toHaveLength(0);
  });

  it("rejects forged member cart cookies for guests and during account cart merging", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const slug = `cart-owner-${suffix}`;
    await env.DB.prepare("INSERT INTO products (name, slug, price, stock, is_active, metadata_json) VALUES ('隔離測試商品', ?1, 100, 10, 1, '{}')")
      .bind(slug).run();
    const victim = await createSession(`購物車受測會員 ${suffix}`, `cart-victim-${suffix}@example.com`);
    const other = await createSession(`其他會員 ${suffix}`, `cart-other-${suffix}@example.com`);
    await env.DB.prepare("INSERT INTO cart_items (guest_id, product_id, quantity) SELECT ?1, id, 2 FROM products WHERE slug = ?2")
      .bind(`member:${victim.id}`, slug).run();

    const forged = `sensen_guest=member:${victim.id}`;
    const guestResponse = await SELF.fetch("https://example.com/api/cart", { headers: { cookie: forged } });
    expect(guestResponse.status).toBe(200);
    expect((await guestResponse.json() as { items: unknown[] }).items).toHaveLength(0);
    expect(guestResponse.headers.get("set-cookie")).toMatch(/sensen_guest=v1\.[0-9a-f]{64}/);

    const unissued = await SELF.fetch("https://example.com/api/cart", {
      headers: { cookie: `sensen_guest=v1.${randomBytes(32).toString("hex")}` },
    });
    expect((await unissued.json() as { items: unknown[] }).items).toHaveLength(0);
    expect(unissued.headers.get("set-cookie")).toMatch(/sensen_guest=v1\.[0-9a-f]{64}/);

    const forgedAdd = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: forged },
      body: JSON.stringify({ productId: slug, qty: 1 }),
    });
    expect(forgedAdd.status).toBe(200);

    const otherResponse = await SELF.fetch("https://example.com/api/cart", { headers: { cookie: `${forged}; ${other.cookie}` } });
    expect((await otherResponse.json() as { items: unknown[] }).items).toHaveLength(0);
    const victimCart = await env.DB.prepare("SELECT quantity FROM cart_items WHERE guest_id = ?1").bind(`member:${victim.id}`).first<{ quantity: number }>();
    expect(victimCart?.quantity).toBe(2);
  });

  it("upgrades a legacy password hash after a successful login", async () => {
    const suffix = randomBytes(5).toString("hex");
    const email = `legacy-password-${suffix}@example.com`;
    const password = `LegacyPassword-${suffix}!`;
    const salt = randomBytes(16).toString("hex");
    const legacyHash = pbkdf2Sync(password, Buffer.from(salt), 100000, 64, "sha512").toString("hex");
    await env.DB.prepare("INSERT INTO users (name, email, password_salt, password_hash, email_verified_at) VALUES (?1, ?2, ?3, ?4, CURRENT_TIMESTAMP)")
      .bind("舊密碼會員", email, salt, legacyHash).run();

    const login = (candidate: string) => SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json" },
      body: JSON.stringify({ login: email, password: candidate }),
    });
    expect((await login(`${password}wrong`)).status).toBe(401);
    const before = await env.DB.prepare("SELECT password_salt FROM users WHERE email = ?1").bind(email).first<{ password_salt: string }>();
    expect(before?.password_salt).toBe(salt);

    expect((await login(password)).status).toBe(200);
    const after = await env.DB.prepare("SELECT password_salt, password_hash FROM users WHERE email = ?1").bind(email).first<{ password_salt: string; password_hash: string }>();
    expect(after?.password_salt).toMatch(/^v2\$[0-9a-f]{32}$/);
    expect(after?.password_hash).not.toBe(legacyHash);
    expect((await login(password)).status).toBe(200);
  });

  it("requires payment confirmation before fulfillment and reverses earned points on cancellation", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const member = await createSession(`收款會員 ${suffix}`, `manual-payment-${suffix}@example.com`);
    const admin = await createSession(`收款管理員 ${suffix}`, `manual-payment-admin-${suffix}@example.com`, "admin");
    const privilegedCustomer = await SELF.fetch(`https://example.com/api/admin/customers?id=${admin.id}`, { headers: { cookie: admin.cookie } });
    expect(privilegedCustomer.status).toBe(404);
    const orderId = `MANUAL-${suffix}`;
    await env.DB.prepare("INSERT INTO orders (user_id, order_number, total_amount, status, payment_status) VALUES (?1, ?2, 200, 'pending_payment', 'unpaid')")
      .bind(member.id, orderId).run();
    const update = async (status: string, manualPayment = false) => SELF.fetch("https://example.com/api/admin/orders/status", {
      method: "PATCH",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: admin.cookie },
      body: JSON.stringify({ orderId, status, manualPayment }),
    });
    expect((await update("picked_up")).status).toBe(409);
    expect((await update("picked_up", true)).status).toBe(200);
    const paid = await env.DB.prepare("SELECT status, payment_status, payment_method FROM orders WHERE order_number = ?1")
      .bind(orderId).first<{ status: string; payment_status: string; payment_method: string }>();
    expect(paid).toMatchObject({ status: "picked_up", payment_status: "paid", payment_method: "manual" });
    const beforeCancel = await env.DB.prepare("SELECT COALESCE(SUM(points), 0) AS balance FROM member_point_transactions WHERE user_id = ?1 AND source_id = ?2")
      .bind(member.id, orderId).first<{ balance: number }>();
    expect(Number(beforeCancel?.balance)).toBe(2);
    expect((await update("cancelled")).status).toBe(200);
    expect((await update("cancelled")).status).toBe(200);
    const afterCancel = await env.DB.prepare("SELECT COALESCE(SUM(points), 0) AS balance FROM member_point_transactions WHERE user_id = ?1 AND source_id = ?2")
      .bind(member.id, orderId).first<{ balance: number }>();
    expect(Number(afterCancel?.balance)).toBe(0);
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

  it("does not reveal whether a registration email already exists", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const email = `duplicate-${suffix}@example.com`;
    const first = await SELF.fetch("https://example.com/api/register", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", "x-forwarded-for": "203.0.113.220" },
      body: JSON.stringify({ name: "註冊測試", email, password: `RegisterPassword-${suffix}!` }),
    });
    expect(first.status).toBe(202);
    const duplicate = await SELF.fetch("https://example.com/api/register", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", "x-forwarded-for": "203.0.113.221" },
      body: JSON.stringify({ name: "註冊測試", email, password: `RegisterPassword-${suffix}!` }),
    });
    expect(duplicate.status).toBe(202);
    const duplicateBody = await duplicate.text();
    expect(JSON.parse(duplicateBody)).toMatchObject({ ok: true });
    expect(duplicateBody).not.toContain("已註冊");
  });

  it("requires one-time email proof before a new customer can set a password or log in", async () => {
    const suffix = randomBytes(6).toString("hex");
    const email = `verify-${suffix}@example.com`;
    const password = `VerifiedPassword-${suffix}!`;
    const headers = { origin: "https://sensen-three.vercel.app", "content-type": "application/json" };
    const registered = await SELF.fetch("https://example.com/api/register", {
      method: "POST", headers, body: JSON.stringify({ name: "驗證會員", email }),
    });
    expect(registered.status).toBe(202);
    expect(registered.headers.get("set-cookie")).toBeNull();
    const pending = await env.DB.prepare("SELECT password_hash, email_verified_at FROM users WHERE email = ?1")
      .bind(email).first<{ password_hash: string | null; email_verified_at: string | null }>();
    expect(pending?.password_hash).toBeNull();
    expect(pending?.email_verified_at).toBeNull();
    const mail = accountEmails.findLast(item => item.action === "verify_email" && item.email === email);
    expect(mail).toBeTruthy();
    const token = new URL(mail!.url).searchParams.get("token");
    const compromised = "CompromisedPassword123";
    const digest = createHash("sha1").update(compromised).digest("hex").toUpperCase();
    const baseFetch = globalThis.fetch;
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes(`/range/${digest.slice(0, 5)}`)
        ? new Response(`${digest.slice(5)}:42\r\n`, { status: 200 })
        : baseFetch(input, init);
    try {
      const rejected = await SELF.fetch("https://example.com/api/auth/verify-email", {
        method: "POST", headers, body: JSON.stringify({ token, password: compromised }),
      });
      expect(rejected.status).toBe(400);
    } finally { globalThis.fetch = baseFetch; }
    const verified = await SELF.fetch("https://example.com/api/auth/verify-email", {
      method: "POST", headers, body: JSON.stringify({ token, password }),
    });
    expect(verified.status).toBe(200);
    const replay = await SELF.fetch("https://example.com/api/auth/verify-email", {
      method: "POST", headers, body: JSON.stringify({ token, password }),
    });
    expect(replay.status).toBe(400);
    const login = await SELF.fetch("https://example.com/api/login", {
      method: "POST", headers, body: JSON.stringify({ login: email, password }),
    });
    expect(login.status).toBe(200);
  });

  it("requires current password and proof of the new email, then revokes sessions", async () => {
    const suffix = randomBytes(6).toString("hex");
    const member = await createSession("信箱變更會員", `old-${suffix}@example.com`);
    const password = `CurrentPassword-${suffix}!`;
    const newEmail = `new-${suffix}@example.com`;
    const credentials = testPasswordHash(password);
    await env.DB.prepare("UPDATE users SET password_salt = ?1, password_hash = ?2 WHERE id = ?3")
      .bind(credentials.salt, credentials.hash, member.id).run();
    const headers = { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: member.cookie };
    const direct = await SELF.fetch("https://example.com/api/me", {
      method: "PUT", headers, body: JSON.stringify({ email: newEmail, name: "信箱變更會員" }),
    });
    expect(direct.status).toBe(400);
    const wrong = await SELF.fetch("https://example.com/api/auth/email-change/request", {
      method: "POST", headers, body: JSON.stringify({ email: newEmail, currentPassword: "wrong" }),
    });
    expect(wrong.status).toBe(403);
    const requested = await SELF.fetch("https://example.com/api/auth/email-change/request", {
      method: "POST", headers, body: JSON.stringify({ email: newEmail, currentPassword: password }),
    });
    expect(requested.status).toBe(202);
    const oldRecord = await env.DB.prepare("SELECT email FROM users WHERE id = ?1").bind(member.id).first<{ email: string }>();
    expect(oldRecord?.email).toBe(`old-${suffix}@example.com`);
    const mail = accountEmails.findLast(item => item.action === "change_email" && item.email === newEmail);
    const token = new URL(mail!.url).searchParams.get("token");
    const confirmed = await SELF.fetch("https://example.com/api/auth/email-change/confirm", {
      method: "POST", headers, body: JSON.stringify({ token }),
    });
    expect(confirmed.status).toBe(200);
    expect((await SELF.fetch("https://example.com/api/me", { headers: { cookie: member.cookie } })).status).toBe(401);
    const updated = await env.DB.prepare("SELECT email FROM users WHERE id = ?1").bind(member.id).first<{ email: string }>();
    expect(updated?.email).toBe(newEmail);
  });

  it("resets a password with a single-use link and revokes old sessions", async () => {
    const suffix = randomBytes(6).toString("hex");
    const email = `reset-${suffix}@example.com`;
    const member = await createSession("重設會員", email);
    const headers = { origin: "https://sensen-three.vercel.app", "content-type": "application/json" };
    const request = await SELF.fetch("https://example.com/api/auth/password-reset/request", {
      method: "POST", headers, body: JSON.stringify({ email }),
    });
    expect(request.status).toBe(200);
    const mail = accountEmails.findLast(item => item.action === "reset_password" && item.email === email);
    const token = new URL(mail!.url).searchParams.get("token");
    const password = `NewResetPassword-${suffix}!`;
    const confirmed = await SELF.fetch("https://example.com/api/auth/password-reset/confirm", {
      method: "POST", headers, body: JSON.stringify({ token, password }),
    });
    expect(confirmed.status).toBe(200);
    expect((await SELF.fetch("https://example.com/api/me", { headers: { cookie: member.cookie } })).status).toBe(401);
    const replay = await SELF.fetch("https://example.com/api/auth/password-reset/confirm", {
      method: "POST", headers, body: JSON.stringify({ token, password }),
    });
    expect(replay.status).toBe(400);
  });

  it("does not grant staff access to a customer session after a role change", async () => {
    const suffix = randomBytes(6).toString("hex");
    const member = await createSession("升權測試", `promotion-${suffix}@example.com`);
    await env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?1").bind(member.id).run();
    const response = await SELF.fetch("https://example.com/api/admin/products", { headers: { cookie: member.cookie } });
    expect(response.status).toBe(403);
    const remaining = await env.DB.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?1")
      .bind(member.id).first<{ count: number }>();
    expect(remaining?.count).toBe(0);
  });

  it("requires staff MFA again to request an email change", async () => {
    const admin = await createTestAdmin("email-change");
    const headers = { origin: "https://sensen-three.vercel.app", "content-type": "application/json" };
    const login = await SELF.fetch("https://example.com/api/login", {
      method: "POST", headers,
      body: JSON.stringify({ login: admin.email, password: admin.password, totp: totpForTest(admin.secret) }),
    });
    expect(login.status).toBe(200);
    const newEmail = `updated-${randomBytes(5).toString("hex")}@example.com`;
    const sessionHeaders = { ...headers, cookie: sessionCookieFromResponse(login) };
    const withoutMfa = await SELF.fetch("https://example.com/api/auth/email-change/request", {
      method: "POST", headers: sessionHeaders,
      body: JSON.stringify({ email: newEmail, currentPassword: admin.password }),
    });
    expect(withoutMfa.status).toBe(403);
    const withMfa = await SELF.fetch("https://example.com/api/auth/email-change/request", {
      method: "POST", headers: sessionHeaders,
      body: JSON.stringify({ email: newEmail, currentPassword: admin.password, totp: totpForTest(admin.secret) }),
    });
    expect(withMfa.status).toBe(202);
    const mail = accountEmails.findLast(item => item.action === "change_email" && item.email === newEmail);
    expect(mail).toBeTruthy();
    expect(new URL(mail!.url).pathname).toBe("/admin/reset-password.html");
  });

  it("rejects malformed cart quantities and spoofed image content", async () => {
    const invalidCart = await SELF.fetch("https://example.com/api/cart/add", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", "x-forwarded-for": "203.0.113.222" },
      body: JSON.stringify({ productId: "cart-add-test-product", qty: "not-a-number" }),
    });
    expect(invalidCart.status).toBe(400);

    const admin = await createSession(`圖片驗證管理員 ${Date.now()}`, `image-admin-${Date.now()}@example.com`, "admin");
    const form = new FormData();
    form.append("image", new Blob([new TextEncoder().encode("not a png")], { type: "image/png" }), "fake.png");
    const invalidImage = await SELF.fetch("https://example.com/api/admin/images", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", cookie: admin.cookie },
      body: form,
    });
    expect(invalidImage.status).toBe(415);
    const audit = await env.DB.prepare("SELECT COUNT(*) AS count FROM admin_audit_logs WHERE actor_user_id = ?1 AND path = '/api/admin/images'").bind(admin.id).first<{ count: number }>();
    expect(Number(audit?.count)).toBeGreaterThan(0);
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

  it("keeps member data scoped to the current session and blocks customer admin access", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const memberA = await createSession(`會員 A ${suffix}`, `idor-a-${suffix}@example.com`);
    const memberB = await createSession(`會員 B ${suffix}`, `idor-b-${suffix}@example.com`);
    const orderA = `IDOR-A-${suffix}`;
    const orderB = `IDOR-B-${suffix}`;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO user_addresses (user_id, full_name, phone, address, city, zip) VALUES (?1, 'A 收件人', '0900000001', 'A 地址', '高雄市', '800')").bind(memberA.id),
      env.DB.prepare("INSERT INTO user_addresses (user_id, full_name, phone, address, city, zip) VALUES (?1, 'B 收件人', '0900000002', 'B 地址', '台北市', '100')").bind(memberB.id),
      env.DB.prepare("INSERT INTO orders (user_id, order_number, total_amount, status, shipping_address) VALUES (?1, ?2, 100, 'pending', '{\"address\":\"A 地址\"}')").bind(memberA.id, orderA),
      env.DB.prepare("INSERT INTO orders (user_id, order_number, total_amount, status, shipping_address) VALUES (?1, ?2, 200, 'pending', '{\"address\":\"B 地址\"}')").bind(memberB.id, orderB),
      env.DB.prepare("INSERT INTO member_point_transactions (user_id, points, description, source_type, source_id) VALUES (?1, 7, 'A points', 'manual', ?2)").bind(memberA.id, `A-${suffix}`),
      env.DB.prepare("INSERT INTO member_point_transactions (user_id, points, description, source_type, source_id) VALUES (?1, 13, 'B points', 'manual', ?2)").bind(memberB.id, `B-${suffix}`),
    ]);

    const orders = await SELF.fetch("https://example.com/api/orders", { headers: { cookie: memberA.cookie } });
    expect(orders.status).toBe(200);
    const ordersBody = await orders.json() as { orders: Array<{ id: string }> };
    expect(ordersBody.orders.map(order => order.id)).toContain(orderA);
    expect(ordersBody.orders.map(order => order.id)).not.toContain(orderB);

    const me = await SELF.fetch("https://example.com/api/me", { headers: { cookie: memberA.cookie } });
    expect(me.status).toBe(200);
    const meBody = await me.json() as { address: { address: string } };
    expect(meBody.address.address).toBe("A 地址");

    const points = await SELF.fetch("https://example.com/api/points", { headers: { cookie: memberA.cookie } });
    expect(points.status).toBe(200);
    const pointsBody = await points.json() as { points: number };
    expect(pointsBody.points).toBe(7);

    const adminData = await SELF.fetch(`https://example.com/api/admin/customers?id=${memberB.id}`, { headers: { cookie: memberA.cookie } });
    expect(adminData.status).toBe(403);
  });

  it("enforces scoped staff permissions", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const viewer = await createSession(`唯讀人員 ${suffix}`, `viewer-${suffix}@example.com`, "viewer");
    const support = await createSession(`客服人員 ${suffix}`, `support-${suffix}@example.com`, "support");

    const viewerProducts = await SELF.fetch("https://example.com/api/admin/products", { headers: { cookie: viewer.cookie } });
    expect(viewerProducts.status).toBe(200);

    const supportProducts = await SELF.fetch("https://example.com/api/admin/products", { headers: { cookie: support.cookie } });
    expect(supportProducts.status).toBe(403);
  });

  it("rejects expired sessions and revokes all sessions on request", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const expired = await createSession(`逾期會員 ${suffix}`, `expired-${suffix}@example.com`, "customer", -1);
    const expiredResponse = await SELF.fetch("https://example.com/api/me", { headers: { cookie: expired.cookie } });
    expect(expiredResponse.status).toBe(401);

    const oldStaff = await createSession(`舊人員 Session ${suffix}`, `old-staff-${suffix}@example.com`, "viewer", 86400);
    await env.DB.prepare("UPDATE sessions SET created_at = datetime('now', '-13 hours') WHERE token = ?1")
      .bind(createHash("sha256").update(oldStaff.cookie.split("=", 2)[1]).digest("hex")).run();
    const oldStaffResponse = await SELF.fetch("https://example.com/api/me", { headers: { cookie: oldStaff.cookie } });
    expect(oldStaffResponse.status).toBe(401);

    const member = await createSession(`撤銷會員 ${suffix}`, `revoke-${suffix}@example.com`);
    const secondToken = randomBytes(32).toString("hex");
    await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?1, ?2, unixepoch() + 3600)")
      .bind(createHash("sha256").update(secondToken).digest("hex"), member.id).run();
    const revoke = await SELF.fetch("https://example.com/api/logout-all", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", cookie: member.cookie },
    });
    expect(revoke.status).toBe(200);
    expect(sessionCookieFromResponse(revoke)).toMatch(/^sensen_session=/);

    const staleCurrent = await SELF.fetch("https://example.com/api/me", { headers: { cookie: member.cookie } });
    const staleSecond = await SELF.fetch("https://example.com/api/me", { headers: { cookie: `sensen_session=${secondToken}` } });
    expect(staleCurrent.status).toBe(401);
    expect(staleSecond.status).toBe(401);

    const freshCookie = sessionCookieFromResponse(revoke);
    const logout = await SELF.fetch("https://example.com/api/logout", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", cookie: freshCookie },
    });
    expect(logout.status).toBe(200);
    const afterLogout = await SELF.fetch("https://example.com/api/me", { headers: { cookie: freshCookie } });
    expect(afterLogout.status).toBe(401);
  });

  it("revokes all existing sessions after a password change", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const oldPassword = `OldPassword-${suffix}!`;
    const member = await createSession(`密碼會員 ${suffix}`, `password-${suffix}@example.com`);
    const credentials = testPasswordHash(oldPassword);
    await env.DB.prepare("UPDATE users SET password_salt = ?1, password_hash = ?2 WHERE id = ?3")
      .bind(credentials.salt, credentials.hash, member.id).run();
    const currentCookie = member.cookie;
    const secondToken = randomBytes(32).toString("hex");
    await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?1, ?2, unixepoch() + 3600)")
      .bind(createHash("sha256").update(secondToken).digest("hex"), member.id).run();

    const changed = await SELF.fetch("https://example.com/api/me", {
      method: "PUT",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: currentCookie },
      body: JSON.stringify({ password: `NewPassword-${suffix}!`, currentPassword: oldPassword }),
    });
    expect(changed.status).toBe(200);

    const staleSecond = await SELF.fetch("https://example.com/api/me", { headers: { cookie: `sensen_session=${secondToken}` } });
    expect(staleSecond.status).toBe(401);
  });

  it("enforces the administrator TOTP failure limit", async () => {
    const admin = await createTestAdmin("attempt-limit");
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await SELF.fetch("https://example.com/api/login", {
        method: "POST",
        headers: {
          origin: "https://sensen-three.vercel.app",
          "content-type": "application/json",
          "x-forwarded-for": `198.51.100.${attempt + 10}`,
        },
        body: JSON.stringify({ login: admin.email, password: admin.password, totp: "000000" }),
      });
      expect(response.status).toBe(401);
    }

    const blocked = await SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: {
        origin: "https://sensen-three.vercel.app",
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.99",
      },
      body: JSON.stringify({ login: admin.email, password: admin.password, totp: "000000" }),
    });
    expect(blocked.status).toBe(429);
    expect((await blocked.json() as { mfaRequired?: boolean }).mfaRequired).toBe(true);
    const attempts = await env.DB.prepare("SELECT attempt_count FROM admin_mfa_attempts WHERE user_id = ?1").bind(admin.id).first<{ attempt_count: number }>();
    expect(Number(attempts?.attempt_count)).toBe(8);
  });

  it("reveals the existing MFA QR only after password and current TOTP are verified", async () => {
    const admin = await createTestAdmin("add-mfa-device");
    const response = await SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json" },
      body: JSON.stringify({ login: admin.email, password: admin.password, totp: totpForTest(admin.secret), showMfaQr: true }),
    });
    expect(response.status).toBe(200);
    const data = await response.json() as { mfaQrAvailable?: boolean; secret?: string; otpauthUri?: string };
    expect(data.mfaQrAvailable).toBe(true);
    expect(data.secret).toBe(admin.secret);
    expect(data.otpauthUri).toContain("otpauth://totp/");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects expired MFA setup tokens and prevents setup-token replay", async () => {
    const expiredToken = randomBytes(32).toString("hex");
    const expired = await createTestAdmin(
      "setup-expired",
      false,
      expiredToken,
      new Date(Date.now() - 60_000).toISOString().slice(0, 19).replace("T", " "),
    );
    const expiredResponse = await SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json" },
      body: JSON.stringify({ login: expired.email, password: expired.password, mfaSetupToken: expiredToken, totp: "000000" }),
    });
    expect(expiredResponse.status).toBe(401);
    expect((await expiredResponse.json() as { mfaSetupRequired?: boolean }).mfaSetupRequired).toBe(true);

    const setupToken = randomBytes(32).toString("hex");
    const setupAdmin = await createTestAdmin(
      "setup-replay",
      false,
      setupToken,
      new Date(Date.now() + 15 * 60_000).toISOString().slice(0, 19).replace("T", " "),
    );
    const setupResponse = await SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json" },
      body: JSON.stringify({ login: setupAdmin.email, password: setupAdmin.password, mfaSetupToken: setupToken, totp: totpForTest(setupAdmin.secret) }),
    });
    expect(setupResponse.status).toBe(200);
    expect(String(setupResponse.headers.get("set-cookie"))).toContain("Max-Age=43200");

    const setupState = await env.DB.prepare("SELECT totp_enabled, totp_setup_token_hash FROM users WHERE id = ?1").bind(setupAdmin.id).first<{ totp_enabled: number; totp_setup_token_hash: string | null }>();
    expect(Number(setupState?.totp_enabled)).toBe(1);
    expect(setupState?.totp_setup_token_hash).toBeNull();

    const replayResponse = await SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: {
        origin: "https://sensen-three.vercel.app",
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.150",
      },
      body: JSON.stringify({ login: setupAdmin.email, password: setupAdmin.password, mfaSetupToken: setupToken, totp: "000000" }),
    });
    expect(replayResponse.status).toBe(401);
    expect((await replayResponse.json() as { mfaRequired?: boolean }).mfaRequired).toBe(true);
  });

  it("serializes LINE Pay requests and requires the one-time callback token", async () => {
    const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
    const member = await createSession(`付款會員 ${suffix}`, `payment-${suffix}@example.com`);
    const orderNumber = `PAY-${suffix}`;
    await env.DB.prepare(`
      INSERT INTO orders (user_id, order_number, total_amount, status, payment_status, customer_name, customer_email)
      VALUES (?1, ?2, 100, 'pending_payment', 'unpaid', '付款測試', ?3)
    `).bind(member.id, orderNumber, `payment-${suffix}@example.com`).run();

    let linePayCalls = 0;
    let requestPayload: Record<string, unknown> | null = null;
    const originalFetch = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (input: unknown, init?: RequestInit) => {
      const target = String(input);
      if (target.includes("api-pay.line.me")) {
        linePayCalls += 1;
        if (init?.body) requestPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({
          returnCode: "0000",
          info: { transactionId: "123456789", paymentUrl: { web: "https://pay.example.test/checkout" } },
        }), { status: 200 });
      }
      if (target.includes("/api/send-email")) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      return new Response("unexpected external request", { status: 500 });
    }));

    try {
      const requestPayment = await SELF.fetch("https://example.com/api/line-pay/request", {
        method: "POST",
        headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: member.cookie },
        body: JSON.stringify({ orderId: orderNumber }),
      });
      expect(requestPayment.status).toBe(200);
      expect(linePayCalls).toBe(1);
      const orderAfterRequest = await env.DB.prepare("SELECT payment_status, payment_callback_token_hash, payment_transaction_id FROM orders WHERE order_number = ?1").bind(orderNumber).first<{ payment_status: string; payment_callback_token_hash: string; payment_transaction_id: string }>();
      expect(orderAfterRequest?.payment_status).toBe("pending");
      expect(orderAfterRequest?.payment_callback_token_hash).toMatch(/^[a-f0-9]{64}$/);
      expect(orderAfterRequest?.payment_transaction_id).toBe("123456789");
      const redirectUrls = (requestPayload?.redirectUrls || {}) as Record<string, string>;
      const callbackToken = new URL(redirectUrls.confirmUrl).searchParams.get("callbackToken");
      expect(callbackToken).toBeTruthy();

      const duplicateRequest = await SELF.fetch("https://example.com/api/line-pay/request", {
        method: "POST",
        headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json", cookie: member.cookie },
        body: JSON.stringify({ orderId: orderNumber }),
      });
      expect(duplicateRequest.status).toBe(200);
      expect(linePayCalls).toBe(1);

      const paymentRequest = await env.DB.prepare("SELECT payment_request_id FROM orders WHERE order_number = ?1").bind(orderNumber).first<{ payment_request_id: string }>();
      const wrongCallback = await SELF.fetch(`https://example.com/api/line-pay/confirm?orderId=${encodeURIComponent(paymentRequest?.payment_request_id || "")}&transactionId=123456789&callbackToken=wrong`, { redirect: "manual" });
      expect(wrongCallback.status).toBe(302);
      expect(linePayCalls).toBe(1);

      const confirmed = await SELF.fetch(`https://example.com/api/line-pay/confirm?orderId=${encodeURIComponent(paymentRequest?.payment_request_id || "")}&transactionId=123456789&callbackToken=${encodeURIComponent(callbackToken || "")}`, { redirect: "manual" });
      expect(confirmed.status).toBe(302);
      expect(linePayCalls).toBe(2);
      const paid = await env.DB.prepare("SELECT payment_status, payment_callback_used_at FROM orders WHERE order_number = ?1").bind(orderNumber).first<{ payment_status: string; payment_callback_used_at: string | null }>();
      expect(paid?.payment_status).toBe("paid");
      expect(paid?.payment_callback_used_at).toBeTruthy();

      const replay = await SELF.fetch(`https://example.com/api/line-pay/confirm?orderId=${encodeURIComponent(paymentRequest?.payment_request_id || "")}&transactionId=123456789&callbackToken=${encodeURIComponent(callbackToken || "")}`, { redirect: "manual" });
      expect(replay.status).toBe(302);
      expect(linePayCalls).toBe(2);
    } finally {
      vi.stubGlobal("fetch", originalFetch);
    }
  });

  it("starts LINE Login with a state cookie and authorization redirect", async () => {
    const response = await SELF.fetch("https://example.com/api/auth/line/start?return=%2Fcheckout%2F", { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("https://access.line.me/oauth2/v2.1/authorize?");
    expect(response.headers.get("location")).toContain("redirect_uri=https%3A%2F%2Fexample.com%2Fapi%2Fauth%2Fline%2Fcallback");
    expect(response.headers.get("set-cookie")).toContain("sensen_line_state=");
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
  });

  it("blocks a privileged account in the LINE callback before issuing a session", async () => {
    const admin = await createTestAdmin("line-admin");
    const state = `line-state-${Date.now()}-${randomBytes(4).toString("hex")}`;
    const nonce = `line-nonce-${randomBytes(4).toString("hex")}`;
    const lineUserId = `line-admin-${admin.id}`;
    await env.DB.prepare("UPDATE users SET line_user_id = ?1 WHERE id = ?2").bind(lineUserId, admin.id).run();
    await env.DB.prepare("INSERT INTO line_login_states (state, nonce, return_to) VALUES (?1, ?2, '/customer/admin/backup/')").bind(state, nonce).run();

    const originalFetch = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (input: unknown) => {
      const target = String(input);
      if (target.includes("/oauth2/v2.1/token")) {
        return new Response(JSON.stringify({ id_token: "test-id-token", access_token: "test-access-token" }), { status: 200 });
      }
      if (target.includes("/oauth2/v2.1/verify")) {
        return new Response(JSON.stringify({
          sub: lineUserId,
          iss: "https://access.line.me",
          aud: "local-vitest-line-channel",
          exp: Math.floor(Date.now() / 1000) + 300,
          nonce,
          name: "測試管理員",
        }), { status: 200 });
      }
      if (target.includes("/v2/profile")) {
        return new Response(JSON.stringify({ userId: lineUserId, displayName: "測試管理員" }), { status: 200 });
      }
      return new Response("unexpected provider request", { status: 500 });
    }));

    try {
      const response = await SELF.fetch(`https://example.com/api/auth/line/callback?state=${encodeURIComponent(state)}&code=test-code`, {
        headers: { cookie: `sensen_line_state=${state}` },
        redirect: "manual",
      });
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toContain("LINE_LOGIN_ADMIN_MFA_REQUIRED");
      expect(String(response.headers.get("set-cookie"))).not.toContain("sensen_session=");
      const sessions = await env.DB.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?1").bind(admin.id).first<{ count: number }>();
      expect(Number(sessions?.count)).toBe(0);
    } finally {
      vi.stubGlobal("fetch", originalFetch);
    }
  });

  it("issues administrator cookies with a 12-hour Max-Age", async () => {
    const admin = await createTestAdmin("cookie-ttl");
    const response = await SELF.fetch("https://example.com/api/login", {
      method: "POST",
      headers: { origin: "https://sensen-three.vercel.app", "content-type": "application/json" },
      body: JSON.stringify({ login: admin.email, password: admin.password, totp: totpForTest(admin.secret) }),
    });
    expect(response.status).toBe(200);
    expect(String(response.headers.get("set-cookie"))).toContain("Max-Age=43200");
    expect(String(response.headers.get("set-cookie"))).not.toContain("Max-Age=2592000");
  });

  it("does not expose a published news article before its publish time", async () => {
    const id = `future-${Date.now()}-${randomBytes(4).toString("hex")}`;
    await env.DB.prepare("INSERT INTO news (id, title, slug, publish_at, is_published) VALUES (?1, ?2, ?3, datetime('now', '+1 day'), 1)")
      .bind(id, "Future test", `${id}-slug`).run();
    const response = await SELF.fetch(`https://example.com/api/news?id=${encodeURIComponent(id)}`);
    expect(response.status).toBe(200);
    expect((await response.json() as { news: unknown[] }).news).toEqual([]);
    await env.DB.prepare("DELETE FROM news WHERE id = ?1").bind(id).run();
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
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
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
