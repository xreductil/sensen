const JSON_CONTENT_TYPE = "application/json; charset=utf-8";
const GUEST_COOKIE = "sensen_guest";
const SESSION_COOKIE = "sensen_session";
const VERCEL_EMAIL_ENDPOINT = "https://sensen-three.vercel.app/api/send-email";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const GUEST_CART_TTL_SECONDS = 90 * 24 * 60 * 60;
const GUEST_COOKIE_PATTERN = /^v1\.[0-9a-f]{64}$/;
const PASSWORD_SALT_PREFIX = "v2$";
const PASSWORD_LEGACY_ITERATIONS = 100000;
// Cloudflare Workers WebCrypto rejects PBKDF2 iteration counts above 100,000.
// Keep new hashes and verification on the supported maximum for this runtime.
const PASSWORD_ITERATIONS = 100000;
const ACCOUNT_SITE_ORIGIN = "https://www.sensen.com.tw";
const ACCOUNT_TOKEN_TTL_SECONDS = 30 * 60;
const ALLOWED_CORS_ORIGINS = new Set([
  "https://sensen-three.vercel.app",
  "https://www.sensen.com.tw",
  "https://sensen.com.tw",
]);
const MAX_JSON_BODY_BYTES = 256 * 1024;
const MAX_MULTIPART_BODY_BYTES = 16 * 1024 * 1024;
const RATE_LIMIT_RETENTION_SECONDS = 24 * 60 * 60;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const LINE_STATE_COOKIE = "sensen_line_state";
const MAX_ADMIN_PAGE_SIZE = 100;
const MAX_IMAGE_UPLOAD_BYTES = 16 * 1024 * 1024;
const MAX_IMAGE_FILES = 10;
const MAX_IMAGE_PIXELS = 40_000_000;
const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;
const DEFAULT_RETENTION_DAYS = {
  search: 90,
  engagement: 730,
  legacy: 730,
};

// Keep the current `admin` role fully privileged while allowing future staff
// accounts to receive only the capabilities they need.
const ADMIN_ROLE_PERMISSIONS: Record<string, ReadonlySet<string>> = {
  admin: new Set(["*"]),
  viewer: new Set([
    "dashboard:read", "content:read", "inventory:read", "orders:read",
    "customers:read", "engagement:read", "marketing:read", "loyalty:read", "calendar:read",
  ]),
  support: new Set(["dashboard:read", "orders:read", "orders:write", "customers:read", "engagement:read", "calendar:read", "calendar:write"]),
  content_manager: new Set(["dashboard:read", "content:read", "content:write", "inventory:read", "inventory:write", "calendar:read", "calendar:write"]),
  order_manager: new Set(["dashboard:read", "orders:read", "orders:write", "customers:read", "engagement:read", "calendar:read", "calendar:write"]),
  marketing_manager: new Set(["dashboard:read", "marketing:read", "marketing:write", "calendar:read", "calendar:write"]),
};

const isPrivilegedRole = (role: unknown) => Object.prototype.hasOwnProperty.call(
  ADMIN_ROLE_PERMISSIONS,
  String(role || "").trim().toLowerCase(),
);

const adminPermissionForRequest = (pathname: string, method: string) => {
  if (pathname === "/api/admin/summary") return "dashboard:read";
  if (pathname === "/api/admin/pickup-closures") return method === "GET" ? "calendar:read" : "calendar:write";
  if (pathname === "/api/admin/points/rules") return method === "GET" ? "loyalty:read" : "loyalty:write";
  if (pathname === "/api/admin/images" || pathname === "/api/admin/news") {
    return method === "GET" ? "content:read" : "content:write";
  }
  if (pathname === "/api/admin/products" || pathname === "/api/admin/categories") {
    return method === "GET" ? "inventory:read" : "inventory:write";
  }
  if (pathname === "/api/admin/orders") return "orders:read";
  if (pathname === "/api/admin/orders/status") return "orders:write";
  if (pathname === "/api/admin/customers") return "customers:read";
  if (pathname === "/api/admin/engagement") return "engagement:read";
  if (pathname === "/api/admin/coupons") return method === "GET" ? "marketing:read" : "marketing:write";
  return "admin:read";
};

const hasAdminPermission = (user: UserRow, permission: string) => {
  const role = String(user.role || "").trim().toLowerCase();
  const permissions = ADMIN_ROLE_PERMISSIONS[role];
  return Boolean(permissions && (permissions.has("*") || permissions.has(permission)));
};

const configuredRetentionDays = (env: Env, key: string, fallback: number) => {
  const value = Number.parseInt(String((env as unknown as Record<string, unknown>)[key] || ""), 10);
  return Number.isFinite(value) ? Math.max(30, Math.min(3650, value)) : fallback;
};

const emailInternalToken = (env: Env) => String((env as unknown as Record<string, unknown>).EMAIL_INTERNAL_TOKEN || "").trim();
const emailRequestHeaders = (env: Env) => ({
  "content-type": "application/json",
  accept: "application/json",
  authorization: `Bearer ${emailInternalToken(env)}`,
});
const sessionExpiresAt = (role?: unknown) => Math.floor(Date.now() / 1000)
  + (isPrivilegedRole(role) ? ADMIN_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS);

const sendOrderCompletionEmail = async (env: Env, row: Record<string, unknown>, items: Record<string, unknown>[]) => {
  const recipient = String(row.customer_email || row.user_email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(recipient)) return { status: "not_requested", recipient };
  const customerName = String(row.customer_name || row.user_name || "會員").trim();
  const orderNumber = String(row.order_number || "").trim();
  const itemLines = items.length
    ? items.map(item => `- ${String(item.title || "商品")} × ${Number(item.qty || 0)}｜$${(Number(item.priceValue || 0) * Number(item.qty || 0)).toFixed(0)}`).join("\n")
    : "（訂單商品明細請至會員中心查看）";
  const message = [
    `您好 ${customerName}：`, "", `您的訂單「${orderNumber}」已完成。`, "", "訂單內容：", itemLines, "",
    `訂單金額：$${Number(row.total_amount || 0).toFixed(0)}`,
    `取貨／配送方式：${shippingLabel(String(row.shipping_method || "pickup"))}`,
    `取貨／配送日期：${String(row.fulfillment_date || "請依訂單資料確認")}`, "",
    "感謝您的訂購，森森點心坊祝您順心！",
  ].join("\n");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(VERCEL_EMAIL_ENDPOINT, {
      method: "POST",
      headers: emailRequestHeaders(env),
      body: JSON.stringify({ type: "order_status", name: customerName, email: recipient, subject: `您的訂單 ${orderNumber} 已完成`, message }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error("Order completion email returned", response.status);
      return { status: "pending", recipient };
    }
    return { status: "sent", recipient };
  } catch (error) {
    console.error("Order completion email failed", error instanceof Error ? error.message : error);
    return { status: "pending", recipient };
  } finally {
    clearTimeout(timeout);
  }
};

const sendOrderCreatedEmail = async (env: Env, row: Record<string, unknown>, items: Record<string, unknown>[]) => {
  const recipient = String(row.customer_email || row.user_email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(recipient)) return { status: "not_requested", recipient };
  const customerName = String(row.customer_name || row.user_name || "會員").trim();
  const orderNumber = String(row.order_number || "").trim();
  const itemLines = items.length
    ? items.map(item => `- ${String(item.title || "商品")} × ${Number(item.qty || 0)}｜$${(Number(item.priceValue || 0) * Number(item.qty || 0)).toFixed(0)}`).join("\n")
    : "（訂單商品明細請至後台訂單管理查看）";
  const shippingAddress = parseJson<Record<string, unknown> | null>(String(row.shipping_address || ""), null);
  const address = shippingAddress
    ? [shippingAddress.city, shippingAddress.zip, shippingAddress.address].filter(Boolean).join(" ")
    : "";
  const message = [
    "郵件內容來自 森森官網-線上商城訂單",
    "===== 以下為內容 ====",
    `訂單編號：${orderNumber}`,
    `顧客姓名：${customerName}`,
    `電子信箱：${recipient}`,
    `連絡電話：${String(row.customer_phone || row.user_phone || "")}`,
    "",
    "訂單商品：",
    itemLines,
    "",
    `訂單金額：$${Number(row.total_amount || 0).toFixed(0)}`,
    `取貨／配送方式：${shippingLabel(String(row.shipping_method || "pickup"))}`,
    `取貨／配送日期：${String(row.fulfillment_date || "")}`,
    address ? `宅配地址：${address}` : "",
    row.customer_note ? `備註：${String(row.customer_note)}` : "",
    "----完畢----",
    "",
    "這封電子郵件由《森森點心坊》線上商城傳送，網站網址為 https://www.sensen.com.tw",
  ].filter(Boolean).join("\n");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(VERCEL_EMAIL_ENDPOINT, {
      method: "POST",
      headers: emailRequestHeaders(env),
      body: JSON.stringify({
        type: "order_created",
        name: customerName,
        email: recipient,
        subject: `顧客「${customerName}」的新訂單 ${orderNumber}`,
        message,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error("Order notification email returned", response.status);
      return { status: "pending", recipient };
    }
    return { status: "sent", recipient };
  } catch (error) {
    console.error("Order notification email failed", error instanceof Error ? error.message : error);
    return { status: "pending", recipient };
  } finally {
    clearTimeout(timeout);
  }
};

// D1/SQLite CURRENT_TIMESTAMP is UTC but is returned without an offset.
// Mark that value explicitly so browsers do not parse it as local time.
const utcDateString = (value: unknown) => {
  const text = String(value || "").trim();
  if (!text) return "";
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(text)
    ? `${text.replace(" ", "T")}Z`
    : text;
};

type ProductRow = {
  db_id: number;
  slug: string;
  title: string;
  description: string | null;
  price: number;
  stock: number;
  image_key: string | null;
  is_active: number;
  category: string | null;
  metadata_json: string | null;
  created_at: string | null;
  gallery_json: string | null;
  cart_quantity?: number;
  cart_variant_key?: string | null;
  cart_selected_options_json?: string | null;
};

// Existing top-house products were created before original/sale prices were
// stored in metadata. Keep their established original prices available until
// each product is saved from the admin editor.
const TOP_HOUSE_ORIGINAL_PRICE_BY_ID: Record<string, number> = {
  "top-house-boston-classic": 520,
  "top-house-boston-new": 600,
  "top-house-pa1-boston-gift": 635,
  "top-house-pa2-boston-gift": 690,
  "top-house-pa3-boston-gift": 685,
  "top-house-pa4-boston-gift": 880,
  "top-house-c1-big-bear": 835,
  "top-house-c2-big-bear": 670,
  "top-house-c3-big-bear": 875,
  "top-house-c4-big-bear": 785,
  "top-house-b1-little-bear": 720,
  "top-house-b2-little-bear": 530,
  "top-house-b3-little-bear": 475,
  "top-house-b4-little-bear": 515,
  "top-house-l1-country-cheese": 1145,
  "top-house-l2-country-cheese": 1355,
  "top-house-l3-country-cheese": 1000,
  "top-house-k1-creme-brulee": 760,
  "top-house-k2-pistachio-marble": 760,
  "top-house-k3-cheesecake": 760,
  "top-house-k4-light-cheesecake": 670,
  "top-house-k5-belgian-chocolate": 670,
  "top-house-k6-lemon-cheesecake": 670,
  "top-house-a1-strawberry-marble": 360,
  "top-house-a2-honey-cake": 360,
  "top-house-a3-blueberry-angel": 360,
  "top-house-a4-lemon-love": 360,
  "top-house-a5-classic-chocolate": 360,
  "top-house-a6-left-bank-coffee-roll": 580,
  "top-house-a7-vanilla-napoleon": 580,
  "top-house-a7-chocolate-napoleon": 580,
  "top-house-a8-earl-grey-roll": 580,
  "top-house-a9-mocha-chocolate": 580,
  "top-house-a10-violet": 580,
  "top-house-a11-japanese-layer": 580,
  "top-house-a12-osmanthus-oolong": 580,
};

const BOSTON_GIFT_PRODUCT_IDS = new Set([
  "top-house-pa1-boston-gift",
  "top-house-pa2-boston-gift",
  "top-house-pa3-boston-gift",
  "top-house-pa4-boston-gift",
]);
const BOSTON_GIFT_FLAVORS = ["P2 草莓", "P3 藍莓", "P4 香草", "P5 焦糖", "P6 雙倍可可", "P7 檸檬"];
const BOSTON_GIFT_NEW_FLAVORS = new Set(["P5 焦糖", "P6 雙倍可可", "P7 檸檬"]);

type StoreProduct = {
  id: string;
  title: string;
  url: string;
  cat: string;
  price: string;
  priceValue: number;
  originalPrice: number;
  priceOptions: Record<string, number>;
  quantity: number;
  day: string;
  img: string;
  images: string[];
  desc: string;
  spec: string;
  size: string;
  storage: string;
  other: string;
  emphasis: string;
  note: string;
  variants: Record<string, unknown>;
  createdAt: string;
  likes: number;
  dietary: string;
  dietaryImage: string;
  published: boolean;
  thumbnail: ThumbnailSettings;
};

type ThumbnailAdjustment = {
  offsetX: number;
  offsetY: number;
  scale: number;
};

type ThumbnailSettings = ThumbnailAdjustment & {
  desktop: ThumbnailAdjustment;
  mobile: ThumbnailAdjustment;
};

type UserRow = {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  line_user_id?: string | null;
  line_display_name?: string | null;
  line_picture_url?: string | null;
  line_status_message?: string | null;
  role: string | null;
  password_salt: string | null;
  password_hash: string | null;
  email_verified_at?: string | null;
  totp_secret?: string | null;
  totp_enabled?: number | null;
  totp_setup_token_hash?: string | null;
  totp_setup_expires_at?: string | null;
};

type MemberPointRuleRow = {
  id: number;
  enabled: number;
  spend_amount: number;
  earn_points: number;
  minimum_order_amount: number;
  redeem_points: number;
  redeem_amount: number;
  description: string;
  updated_at: string;
};

const publicMemberPointRule = (row: MemberPointRuleRow | null | undefined) => {
  const number = (value: unknown, fallback: number) => value === null || value === undefined ? fallback : Number(value);
  return {
    enabled: number(row?.enabled, 0) === 1,
    spendAmount: number(row?.spend_amount, 100),
    earnPoints: number(row?.earn_points, 1),
    minimumOrderAmount: number(row?.minimum_order_amount, 0),
    redeemPoints: number(row?.redeem_points, 1),
    redeemAmount: number(row?.redeem_amount, 1),
    description: String(row?.description || "訂單完成後依規則發放紅利點數。"),
    updatedAt: utcDateString(row?.updated_at),
  };
};

const readMemberPointRule = async (env: Env) => env.DB.prepare(`
  SELECT id, enabled, spend_amount, earn_points, minimum_order_amount,
         redeem_points, redeem_amount, description, updated_at
  FROM member_point_rules
  WHERE id = 1
  LIMIT 1
`).first<MemberPointRuleRow>();

const awardCompletedOrderPoints = async (env: Env, order: Record<string, unknown>) => {
  const userId = Number(order.user_id || 0);
  const orderNumber = String(order.order_number || "").trim();
  const totalAmount = Number(order.total_amount || 0);
  if (!userId || !orderNumber || totalAmount <= 0) return null;
  const rule = await readMemberPointRule(env);
  if (!rule || Number(rule.enabled) !== 1 || Number(rule.spend_amount) <= 0 || Number(rule.earn_points) <= 0 || totalAmount < Number(rule.minimum_order_amount || 0)) return null;
  const points = Math.floor(totalAmount / Number(rule.spend_amount)) * Number(rule.earn_points);
  if (points <= 0) return null;
  const result = await env.DB.prepare(`
    INSERT OR IGNORE INTO member_point_transactions
      (user_id, points, description, source_type, source_id)
    VALUES (?1, ?2, ?3, 'order', ?4)
  `).bind(userId, points, `訂單 ${orderNumber} 完成回饋`, orderNumber).run();
  return result.meta.changes ? { points, orderNumber } : null;
};

const getGuestId = async (env: Env, request: Request) => {
  const cookie = getCookie(request, GUEST_COOKIE);
  if (GUEST_COOKIE_PATTERN.test(cookie)) {
    const tokenHash = await sha256Hex(cookie);
    const session = await env.DB.prepare(`
      SELECT guest_id, expires_at FROM guest_cart_sessions
      WHERE token_hash = ?1 AND expires_at > unixepoch()
    `).bind(tokenHash).first<{ guest_id: string; expires_at: number }>();
    if (session?.guest_id?.startsWith("guest:")) {
      if (session.expires_at - Math.floor(Date.now() / 1000) < 30 * 24 * 60 * 60) {
        await env.DB.prepare("UPDATE guest_cart_sessions SET expires_at = unixepoch() + ?1 WHERE token_hash = ?2")
          .bind(GUEST_CART_TTL_SECONDS, tokenHash).run();
      }
      return { id: session.guest_id, cookie };
    }
  }

  // Old unsigned cookies cannot prove ownership, including of member:<id> carts.
  const token = `v1.${randomToken()}`;
  const tokenHash = await sha256Hex(token);
  const guestId = `guest:${tokenHash}`;
  await env.DB.prepare(`
    INSERT INTO guest_cart_sessions (token_hash, guest_id, expires_at)
    VALUES (?1, ?2, unixepoch() + ?3)
  `).bind(tokenHash, guestId, GUEST_CART_TTL_SECONDS).run();
  return { id: guestId, cookie: token };
};

const responseHeaders = (request: Request, extra: Record<string, string> = {}) => {
  const origin = request.headers.get("Origin");
  const headers: Record<string, string> = {
    "Content-Type": JSON_CONTENT_TYPE,
    "Cache-Control": "no-store, max-age=0",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, X-CSRF-Token",
    Vary: "Origin",
    ...extra,
  };
  if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  return headers;
};

const securityLog = (request: Request, status: number, event = "http_security_event") => {
  if (![401, 403, 429].includes(status)) return;
  const category = status === 429 ? "rate_limit" : status === 401 ? "authentication" : "authorization";
  console.warn(JSON.stringify({
    event,
    category,
    status,
    method: request.method,
    path: new URL(request.url).pathname,
    at: new Date().toISOString(),
  }));
};

const json = (request: Request, body: unknown, status = 200, guestId?: string, sessionToken?: string, sessionRole?: unknown) => {
  securityLog(request, status);
  const headers = new Headers(responseHeaders(request));
  const secureCookie = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  if (guestId) {
    headers.append("Set-Cookie", `${GUEST_COOKIE}=${encodeURIComponent(guestId)}; Path=/; Max-Age=${GUEST_CART_TTL_SECONDS}; HttpOnly; SameSite=Lax${secureCookie}`);
  }
  if (sessionToken !== undefined) {
    const cookie = sessionToken
      ? sessionCookieHeader(request, sessionToken, sessionRole)
      : `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureCookie}`;
    headers.append("Set-Cookie", cookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
};

const noStoreJson = (request: Request, body: unknown, status = 200, guestId?: string, sessionToken?: string, sessionRole?: unknown) => {
  const response = json(request, body, status, guestId, sessionToken, sessionRole);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
};

class RequestBodyTooLargeError extends Error {}

const parseBody = async (request: Request) => {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BODY_BYTES) {
    throw new RequestBodyTooLargeError();
  }
  if (!request.body) return {};

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_JSON_BODY_BYTES) {
        await reader.cancel();
        throw new RequestBodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
};

const textField = (value: unknown, maxLength: number) => String(value ?? "").trim().slice(0, maxLength);

const strictTextInput = (value: unknown, maxLength: number, required = false) => {
  if (value === undefined) return required ? null : "";
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (normalized.length > maxLength || (required && !normalized)) return null;
  return normalized;
};

const strictTextFromBody = (body: Record<string, unknown>, key: string, fallback: unknown, maxLength: number, required = false) => (
  strictTextInput(Object.prototype.hasOwnProperty.call(body, key) ? body[key] : fallback, maxLength, required)
);

const strictEmailInput = (value: unknown) => {
  const email = strictTextInput(value, 254, true);
  return email && /^\S+@\S+\.\S+$/.test(email) ? email.toLowerCase() : null;
};

const strictIntegerInput = (value: unknown, minimum: number, maximum: number, required = true) => {
  if (value === undefined || value === null || value === "") return required ? null : undefined;
  const parsed = typeof value === "number"
    ? value
    : typeof value === "string" && /^\d+$/.test(value.trim())
      ? Number(value.trim())
      : NaN;
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
};

const strictNumberInput = (value: unknown, minimum: number, maximum: number, integer = false) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < minimum || value > maximum || (integer && !Number.isSafeInteger(value))) return null;
  return value;
};

const strictDateInput = (value: unknown) => {
  const date = strictTextInput(value, 10, true);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date ? null : date;
};

const strictTimeInput = (value: unknown) => {
  const time = strictTextInput(value, 5, true);
  return time && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null;
};

const isPlainRecord = (value: unknown): value is Record<string, unknown> => (
  Boolean(value) && typeof value === "object" && !Array.isArray(value)
);

const readLimitedRequestBytes = async (request: Request, maxBytes: number) => {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new RequestBodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
};

const readPagination = (url: URL, defaultPageSize = 50) => {
  const page = Math.max(1, Math.min(100000, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1));
  const pageSize = Math.max(1, Math.min(MAX_ADMIN_PAGE_SIZE, Number.parseInt(url.searchParams.get("pageSize") || String(defaultPageSize), 10) || defaultPageSize));
  return { page, pageSize, offset: (page - 1) * pageSize };
};

const getCookie = (request: Request, name: string) => {
  const cookie = request.headers.get("Cookie") || "";
  return cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1] || "";
};

const bytesToHex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

const TOTP_ISSUER = "森森點心坊";
const TOTP_STEP_SECONDS = 30;
const TOTP_MAX_ATTEMPTS = 8;
const TOTP_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

const base32Encode = (bytes: Uint8Array) => {
  let output = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = buffer * 256 + byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += BASE32_ALPHABET[Math.floor(buffer / 2 ** bits) & 31];
      buffer %= 2 ** bits;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(buffer * 2 ** (5 - bits)) & 31];
  return output;
};

const base32Decode = (value: string) => {
  const normalized = value.replace(/=+$/g, "").replace(/\s+/g, "").toUpperCase();
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const character of normalized) {
    const digit = BASE32_ALPHABET.indexOf(character);
    if (digit < 0) throw new Error("Invalid TOTP secret.");
    buffer = buffer * 32 + digit;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push(Math.floor(buffer / 2 ** bits) & 255);
      buffer %= 2 ** bits;
    }
  }
  return new Uint8Array(bytes);
};

const sha256Hex = async (value: string) => bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const hashSessionToken = (token: string) => sha256Hex(token);

const base64UrlEncode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

const base64UrlDecode = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(normalized);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
};

const requestClientAddress = (request: Request) => (
  request.headers.get("CF-Connecting-IP")
  || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim()
  || "unknown"
);

const recordAdminAudit = async (env: Env, request: Request, admin: UserRow) => {
  const url = new URL(request.url);
  const targetId = (url.searchParams.get("id") || "").trim().slice(0, 100);
  await env.DB.prepare(`
    INSERT INTO admin_audit_logs (actor_user_id, actor_role, action, method, path, target_id, ip_hash)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
  `).bind(
    admin.id,
    String(admin.role || "").trim().toLowerCase(),
    "admin_request",
    request.method,
    url.pathname,
    targetId,
    await sha256Hex(requestClientAddress(request)),
  ).run();
};

const trustedRequestOrigin = (request: Request) => {
  const origin = request.headers.get("Origin")?.trim();
  if (origin) return ALLOWED_CORS_ORIGINS.has(origin);
  const referer = request.headers.get("Referer")?.trim();
  if (!referer) return false;
  try {
    return ALLOWED_CORS_ORIGINS.has(new URL(referer).origin);
  } catch {
    return false;
  }
};

const csrfRequestAllowed = (request: Request) => (
  !UNSAFE_METHODS.has(request.method) || trustedRequestOrigin(request)
);

const allowRateLimit = async (env: Env, request: Request, bucket: string, limit: number, windowSeconds: number, identity?: string) => {
  const rateKey = `${bucket}:${await sha256Hex(identity || requestClientAddress(request))}`;
  const now = Math.floor(Date.now() / 1000);
  const result = await env.DB.prepare(`
    INSERT INTO public_rate_limits (rate_key, request_count, window_started_at, updated_at)
    VALUES (?1, 1, ?2, ?2)
    ON CONFLICT(rate_key) DO UPDATE SET
      request_count = CASE WHEN public_rate_limits.window_started_at <= ?3 THEN 1 ELSE public_rate_limits.request_count + 1 END,
      window_started_at = CASE WHEN public_rate_limits.window_started_at <= ?3 THEN excluded.window_started_at ELSE public_rate_limits.window_started_at END,
      updated_at = excluded.updated_at
    WHERE public_rate_limits.window_started_at <= ?3 OR public_rate_limits.request_count < ?4
  `).bind(rateKey, now, now - windowSeconds, limit).run();
  return Number(result.meta.changes || 0) > 0;
};

const clearRateLimit = async (env: Env, bucket: string, identity: string) => {
  const rateKey = `${bucket}:${await sha256Hex(identity)}`;
  await env.DB.prepare("DELETE FROM public_rate_limits WHERE rate_key = ?1").bind(rateKey).run();
};

const cleanupScheduledData = async (env: Env) => {
  const now = Math.floor(Date.now() / 1000);
  const searchRetentionDays = configuredRetentionDays(env, "RETENTION_SEARCH_DAYS", DEFAULT_RETENTION_DAYS.search);
  const engagementRetentionDays = configuredRetentionDays(env, "RETENTION_ENGAGEMENT_DAYS", DEFAULT_RETENTION_DAYS.engagement);
  const legacyRetentionDays = configuredRetentionDays(env, "RETENTION_LEGACY_DAYS", DEFAULT_RETENTION_DAYS.legacy);
  const expiredReservations = await env.DB.prepare(`
    SELECT id FROM orders
    WHERE stock_reserved_at IS NOT NULL AND stock_released_at IS NULL
      AND payment_status != 'paid'
      AND status IN ('created', 'pending', 'pending_payment')
      AND (
        (payment_callback_expires_at IS NOT NULL AND payment_callback_expires_at <= CURRENT_TIMESTAMP)
        OR (payment_callback_expires_at IS NULL AND created_at < datetime('now', '-1 hour'))
      )
    ORDER BY created_at ASC
    LIMIT 100
  `).all<{ id: number }>();
  for (const order of expiredReservations.results) await releaseOrderStock(env, Number(order.id));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?1").bind(now),
    env.DB.prepare("DELETE FROM guest_cart_sessions WHERE expires_at <= ?1").bind(now),
    env.DB.prepare("DELETE FROM account_action_tokens WHERE expires_at <= ?1 OR consumed_at IS NOT NULL").bind(now),
    env.DB.prepare("DELETE FROM cart_items WHERE updated_at < datetime('now', '-90 days')"),
    env.DB.prepare("DELETE FROM line_login_states WHERE created_at < datetime('now', '-10 minutes')"),
    env.DB.prepare("DELETE FROM admin_mfa_attempts WHERE window_started_at < datetime('now', '-1 day')"),
    env.DB.prepare("DELETE FROM engagement_records WHERE record_type = 'search' AND created_at < datetime('now', ?1)").bind(`-${searchRetentionDays} days`),
    env.DB.prepare("DELETE FROM engagement_records WHERE record_type IN ('message', 'reservation', 'subscriber') AND created_at < datetime('now', ?1)").bind(`-${engagementRetentionDays} days`),
    // Legacy import payloads are no longer needed by the runtime after users,
    // products and news have been migrated. Keep a configurable safety window;
    // operational orders, member accounts, addresses and point ledgers are
    // intentionally retained for business and legal review.
    env.DB.prepare("DELETE FROM legacy_records WHERE created_at < datetime('now', ?1)").bind(`-${legacyRetentionDays} days`),
    env.DB.prepare("DELETE FROM admin_audit_logs WHERE created_at < datetime('now', '-730 days')"),
    env.DB.prepare("DELETE FROM public_rate_limits WHERE updated_at < ?1").bind(now - RATE_LIMIT_RETENTION_SECONDS),
  ]);
};

const mfaEncryptionKey = async (env: Env) => {
  const configuredSecret = String((env as unknown as Record<string, unknown>).MFA_ENCRYPTION_KEY || "").trim();
  if (!configuredSecret) throw new Error("MFA_ENCRYPTION_KEY is not configured.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(configuredSecret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
};

const encryptTotpSecret = async (env: Env, secret: string) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await mfaEncryptionKey(env),
    new TextEncoder().encode(secret),
  );
  return `v1.${base64UrlEncode(iv)}.${base64UrlEncode(new Uint8Array(encrypted))}`;
};

const decryptTotpSecret = async (env: Env, storedSecret: string) => {
  if (!storedSecret || !storedSecret.startsWith("v1.")) return storedSecret;
  const [, encodedIv, encodedCiphertext] = storedSecret.split(".");
  if (!encodedIv || !encodedCiphertext) throw new Error("Invalid encrypted TOTP secret.");
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlDecode(encodedIv) },
    await mfaEncryptionKey(env),
    base64UrlDecode(encodedCiphertext),
  );
  return new TextDecoder().decode(decrypted);
};

const secureStringEqual = (left: string, right: string) => {
  const leftBytes = new TextEncoder().encode(left);
  const rightBytes = new TextEncoder().encode(right);
  let difference = leftBytes.length ^ rightBytes.length;
  const length = Math.max(leftBytes.length, rightBytes.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (leftBytes[index] || 0) ^ (rightBytes[index] || 0);
  }
  return difference === 0;
};

const totpCode = async (secret: string, timestamp = Date.now()) => {
  const counter = Math.floor(timestamp / 1000 / TOTP_STEP_SECONDS);
  const message = new ArrayBuffer(8);
  const view = new DataView(message);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const key = await crypto.subtle.importKey(
    "raw",
    base32Decode(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const offset = signature[signature.length - 1] & 0x0f;
  const binary = ((signature[offset] & 0x7f) << 24)
    | (signature[offset + 1] << 16)
    | (signature[offset + 2] << 8)
    | signature[offset + 3];
  return String(binary % 1_000_000).padStart(6, "0");
};

const verifyTotp = async (secret: string, code: string) => {
  const normalized = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  const now = Date.now();
  for (const offset of [-1, 0, 1]) {
    const expected = await totpCode(secret, now + offset * TOTP_STEP_SECONDS * 1000);
    if (secureStringEqual(normalized, expected)) return true;
  }
  return false;
};

const totpUri = (account: string, secret: string) => {
  const label = `${TOTP_ISSUER}:${account}`;
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(TOTP_ISSUER)}&algorithm=SHA1&digits=6&period=${TOTP_STEP_SECONDS}`;
};

const adminMfaAttemptAllowed = async (env: Env, userId: number) => {
  const row = await env.DB.prepare("SELECT attempt_count, window_started_at FROM admin_mfa_attempts WHERE user_id = ?1 LIMIT 1")
    .bind(userId).first<{ attempt_count: number; window_started_at: string }>();
  const startedAt = row ? Date.parse(`${String(row.window_started_at).replace(" ", "T")}Z`) : NaN;
  const activeWindow = Number.isFinite(startedAt) && Date.now() - startedAt < TOTP_ATTEMPT_WINDOW_MS;
  if (activeWindow && Number(row?.attempt_count || 0) >= TOTP_MAX_ATTEMPTS) return false;
  if (activeWindow) {
    await env.DB.prepare("UPDATE admin_mfa_attempts SET attempt_count = attempt_count + 1 WHERE user_id = ?1").bind(userId).run();
  } else {
    await env.DB.prepare(`
      INSERT INTO admin_mfa_attempts (user_id, attempt_count, window_started_at)
      VALUES (?1, 1, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET attempt_count = 1, window_started_at = CURRENT_TIMESTAMP
    `).bind(userId).run();
  }
  return true;
};

const clearAdminMfaAttempts = async (env: Env, userId: number) => {
  await env.DB.prepare("DELETE FROM admin_mfa_attempts WHERE user_id = ?1").bind(userId).run();
};

const LINE_PAY_API_PATH = "/v3/payments";
const LINE_PAY_PRODUCTION_ORIGIN = "https://api-pay.line.me";
const LINE_PAY_SANDBOX_ORIGIN = "https://sandbox-api-pay.line.me";
const PAYMENT_SITE_ORIGIN = "https://sensen-three.vercel.app";

const linePayConfig = (env: Env) => {
  const bindings = env as unknown as Record<string, unknown>;
  const channelId = String(bindings.LINE_PAY_CHANNEL_ID || "").trim();
  const channelSecret = String(bindings.LINE_PAY_CHANNEL_SECRET || "").trim();
  const environment = String(bindings.LINE_PAY_ENV || "production").trim().toLowerCase();
  const siteOrigin = String(bindings.LINE_PAY_SITE_ORIGIN || PAYMENT_SITE_ORIGIN).trim().replace(/\/+$/, "");
  return {
    channelId,
    channelSecret,
    apiOrigin: environment === "sandbox" ? LINE_PAY_SANDBOX_ORIGIN : LINE_PAY_PRODUCTION_ORIGIN,
    siteOrigin,
  };
};

const LINE_LOGIN_AUTHORIZE_ORIGIN = "https://access.line.me";
const LINE_LOGIN_API_ORIGIN = "https://api.line.me";

const lineLoginConfig = (env: Env) => {
  const bindings = env as unknown as Record<string, unknown>;
  const siteOrigin = String(bindings.LINE_LOGIN_SITE_ORIGIN || PAYMENT_SITE_ORIGIN).trim().replace(/\/+$/, "");
  return {
    channelId: String(bindings.LINE_LOGIN_CHANNEL_ID || bindings.LINE_CHANNEL_ID || "").trim(),
    channelSecret: String(bindings.LINE_LOGIN_CHANNEL_SECRET || bindings.LINE_CHANNEL_SECRET || "").trim(),
    callbackUrl: String(bindings.LINE_LOGIN_CALLBACK_URL || bindings.LINE_CALLBACK_URL || `${siteOrigin}/api/auth/line/callback`).trim(),
    scope: String(bindings.LINE_LOGIN_SCOPE || "profile openid").trim(),
    siteOrigin,
  };
};

const safeAccountReturnPath = (value: unknown, fallback = "/customer/admin/backup/") => {
  const candidate = String(value || "").trim();
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  try {
    const url = new URL(candidate, PAYMENT_SITE_ORIGIN);
    return url.origin === PAYMENT_SITE_ORIGIN ? candidate : fallback;
  } catch {
    return fallback;
  }
};

const lineLoginPageUrl = (siteOrigin: string, returnTo: string, errorCode: string) => {
  const url = new URL("/customer/admin/", siteOrigin);
  if (returnTo && returnTo !== "/customer/admin/backup/") url.searchParams.set("return", returnTo);
  url.searchParams.set("line_error", errorCode);
  return url.toString();
};

const lineLoginResultUrl = (siteOrigin: string, returnTo: string, name: string, value: string) => {
  const url = new URL(returnTo, siteOrigin);
  url.searchParams.set(name, value);
  return url.toString();
};

const sessionCookieHeader = (request: Request, sessionToken: string, role?: unknown) => {
  const secureCookie = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  const maxAge = isPrivilegedRole(role) ? ADMIN_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS;
  return `${SESSION_COOKIE}=${encodeURIComponent(sessionToken)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secureCookie}`;
};

const lineStateCookieHeader = (request: Request, state: string) => {
  const secureCookie = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${LINE_STATE_COOKIE}=${encodeURIComponent(state)}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${secureCookie}`;
};

const clearLineStateCookieHeader = (request: Request) => lineStateCookieHeader(request, "").replace("Max-Age=600", "Max-Age=0");

const base64FromBytes = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

const linePayAuthorization = async (channelSecret: string, message: string) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(channelSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64FromBytes(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
};

const parseLinePayResponse = (text: string) => {
  // LINE Pay transaction IDs can exceed JavaScript's safe integer range.
  const safeText = text.replace(/:\s*(\d{16,})(\b)/g, ': "$1"$2');
  try {
    return JSON.parse(safeText) as Record<string, unknown>;
  } catch {
    return { returnCode: "9000", returnMessage: "LINE Pay 回應格式無法解析。" };
  }
};

const callLinePay = async (env: Env, apiPath: string, data: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const config = linePayConfig(env);
  if (!config.channelId || !config.channelSecret) {
    return { configured: false, returnCode: "CONFIG_MISSING", returnMessage: "LINE Pay 尚未完成正式環境設定。" };
  }
  const body = JSON.stringify(data);
  const nonce = crypto.randomUUID();
  const authorization = await linePayAuthorization(config.channelSecret, config.channelSecret + apiPath + body + nonce);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 40000);
  try {
    const response = await fetch(`${config.apiOrigin}${apiPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-LINE-Authorization": authorization,
        "X-LINE-Authorization-Nonce": nonce,
        "X-LINE-ChannelId": config.channelId,
      },
      body,
      signal: controller.signal,
    });
    return { configured: true, httpStatus: response.status, ...parseLinePayResponse(await response.text()) };
  } finally {
    clearTimeout(timeout);
  }
};

const paymentRedirect = (env: Env, orderId: string, result: string) => {
  const { siteOrigin } = linePayConfig(env);
  const params = new URLSearchParams({ order: orderId, payment: result });
  return Response.redirect(`${siteOrigin}/orders/?${params.toString()}`, 302);
};

const randomToken = () => bytesToHex(crypto.getRandomValues(new Uint8Array(32)));

const derivePasswordHash = async (password: string, salt: string, iterations: number) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations, hash: "SHA-512" },
    key,
    512,
  );
  return bytesToHex(new Uint8Array(bits));
};

const createPasswordHash = async (password: string) => {
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt: `${PASSWORD_SALT_PREFIX}${salt}`, hash: await derivePasswordHash(password, salt, PASSWORD_ITERATIONS) };
};

const verifyPassword = async (password: string, user: UserRow) => {
  if (!user.password_salt || !user.password_hash) return false;
  try {
    const current = user.password_salt.startsWith(PASSWORD_SALT_PREFIX);
    const salt = current ? user.password_salt.slice(PASSWORD_SALT_PREFIX.length) : user.password_salt;
    return secureStringEqual(await derivePasswordHash(password, salt, current ? PASSWORD_ITERATIONS : PASSWORD_LEGACY_ITERATIONS), user.password_hash);
  } catch {
    return false;
  }
};

const passwordPolicyError = async (password: unknown, privileged = false): Promise<string | null> => {
  const minimum = privileged ? 12 : 15;
  if (typeof password !== "string" || password.length < minimum || password.length > 128) {
    return `密碼長度須介於 ${minimum} 至 128 碼。`;
  }
  const digest = bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password)))).toUpperCase();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${digest.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" }, signal: controller.signal,
    });
    if (!response.ok) throw new Error(`password range service returned ${response.status}`);
    const suffix = digest.slice(5);
    return (await response.text()).split(/\r?\n/).some(line => line.split(":", 1)[0] === suffix && Number(line.split(":")[1]) > 0)
      ? "此密碼已出現在外洩資料中，請換一組密碼。" : null;
  } catch {
    return "密碼安全檢查暫時無法使用，請稍後再試。";
  } finally {
    clearTimeout(timeout);
  }
};

type AccountAction = "verify_email" | "change_email" | "reset_password";
const issueAccountToken = async (env: Env, userId: number, action: AccountAction, targetEmail = "") => {
  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM account_action_tokens WHERE user_id = ?1 AND action = ?2").bind(userId, action),
    env.DB.prepare(`INSERT INTO account_action_tokens (token_hash, user_id, action, target_email, expires_at)
      VALUES (?1, ?2, ?3, ?4, unixepoch() + ?5)`)
      .bind(await sha256Hex(token), userId, action, targetEmail, ACCOUNT_TOKEN_TTL_SECONDS),
  ]);
  return token;
};

const consumeAccountToken = async (env: Env, token: unknown, action: AccountAction) => {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(`SELECT user_id, target_email FROM account_action_tokens
    WHERE token_hash = ?1 AND action = ?2 AND expires_at > unixepoch() AND consumed_at IS NULL`)
    .bind(tokenHash, action).first<{ user_id: number; target_email: string }>();
  if (!row) return null;
  const used = await env.DB.prepare(`UPDATE account_action_tokens SET consumed_at = unixepoch()
    WHERE token_hash = ?1 AND action = ?2 AND expires_at > unixepoch() AND consumed_at IS NULL`)
    .bind(tokenHash, action).run();
  return used.meta.changes ? row : null;
};

const sendAccountEmail = async (env: Env, action: AccountAction | "email_changed_notice", email: string, token = "", privileged = false) => {
  if (!emailInternalToken(env)) return false;
  const url = token ? new URL(privileged ? "/admin/reset-password.html" : "/customer/admin/security/", ACCOUNT_SITE_ORIGIN) : null;
  if (url) {
    url.searchParams.set("action", action);
    url.searchParams.set("token", token);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(VERCEL_EMAIL_ENDPOINT, {
      method: "POST", headers: emailRequestHeaders(env),
      body: JSON.stringify({ type: "account_action", action, email, url: url?.toString() || "" }),
      signal: controller.signal,
    });
    return response.ok;
  } catch (error) {
    console.error("Account email failed", error instanceof Error ? error.message : String(error));
    return false;
  } finally {
    clearTimeout(timeout);
  }
};

const getSessionUser = async (env: Env, request: Request) => {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await hashSessionToken(token);
  return env.DB.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.line_user_id, u.line_display_name, u.line_picture_url, u.line_status_message,
           u.role, u.password_salt, u.password_hash, u.email_verified_at, u.totp_secret, u.totp_enabled,
           s.created_at AS session_created_at,
           s.mfa_verified_at AS session_mfa_verified_at
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token = ?1
      AND s.expires_at > unixepoch()
  `).bind(tokenHash).first<UserRow & { session_created_at: string | null; session_mfa_verified_at: string | null }>().then((session) => {
    if (!session || !isPrivilegedRole(session.role)) return session;
    const createdAt = Date.parse(`${String(session.session_created_at || "").replace(" ", "T")}Z`);
    return session.session_mfa_verified_at && Number.isFinite(createdAt) && createdAt + ADMIN_SESSION_TTL_SECONDS * 1000 > Date.now() ? session : null;
  });
};

const cartOwner = async (env: Env, request: Request, knownUser?: UserRow | null) => {
  const browser = await getGuestId(env, request);
  const user = knownUser === undefined ? await getSessionUser(env, request) : knownUser;
  if (!user) return { id: browser.id, browserId: browser.cookie };
  const id = `member:${user.id}`;
  if (browser.id !== id) {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO cart_items (guest_id, product_id, variant_key, selected_options_json, quantity)
        SELECT ?1, product_id, variant_key, selected_options_json, quantity
        FROM cart_items WHERE guest_id = ?2
        ON CONFLICT
        DO UPDATE SET quantity = MIN(99, cart_items.quantity + excluded.quantity),
          updated_at = CURRENT_TIMESTAMP
      `).bind(id, browser.id),
      env.DB.prepare("DELETE FROM cart_items WHERE guest_id = ?1").bind(browser.id),
    ]);
  }
  return { id, browserId: browser.cookie };
};

const publicUser = (user: UserRow) => ({
  id: user.id,
  name: user.name || "會員",
  email: user.email || "",
  phone: user.phone || "",
  role: user.role || "customer",
  isAdmin: isPrivilegedRole(user.role),
  lineProfile: {
    displayName: user.line_display_name || "",
    pictureUrl: user.line_picture_url || "",
    statusMessage: user.line_status_message || "",
  },
});

const parseJson = <T>(value: string | null | undefined, fallback: T): T => {
  try { return value ? JSON.parse(value) as T : fallback; } catch { return fallback; }
};

const normalizeThumbnailSettings = (value: unknown): ThumbnailSettings => {
  const source = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const number = (candidate: unknown, fallback: number) => {
    const parsed = Number(candidate);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const normalize = (candidate: Record<string, unknown>, fallback: Record<string, unknown>) => ({
    offsetX: Math.max(-1000, Math.min(1000, Math.round(number(candidate.offsetX, number(fallback.offsetX, 0))))),
    offsetY: Math.max(-1000, Math.min(1000, Math.round(number(candidate.offsetY, number(fallback.offsetY, 0))))),
    scale: Math.max(25, Math.min(300, number(candidate.scale, number(fallback.scale, 100)))),
  });
  const desktopSource = source.desktop && typeof source.desktop === "object" && !Array.isArray(source.desktop)
    ? source.desktop as Record<string, unknown>
    : source;
  const mobileSource = source.mobile && typeof source.mobile === "object" && !Array.isArray(source.mobile)
    ? source.mobile as Record<string, unknown>
    : source;
  const desktop = normalize(desktopSource, source);
  const mobile = normalize(mobileSource, desktop);
  return { ...desktop, desktop, mobile };
};

const slugify = (value: string) => {
  const slug = value.trim().toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `product-${Date.now()}`;
};

const shippingLabel = (method: string | null | undefined) => ({
  pickup: "門市自取",
  home: "宅配",
  frozen: "冷藏宅配",
}[String(method || "pickup")] || "門市自取");

type ShippingGroup = "long-cake" | "little-bear-boston" | "big-bear" | "country" | "souvenir" | "cold-souvenir";

const shippingGroup = (item: Record<string, unknown>): ShippingGroup | null => {
  const productId = String(item.productId || item.id || "").split("::", 1)[0].toLowerCase();
  if (/^top-house-a\d+/.test(productId)) return "long-cake";
  if (/^top-house-(?:boston|pa\d+|b\d+)/.test(productId)) return "little-bear-boston";
  if (/^top-house-c\d+/.test(productId)) return "big-bear";
  if (/^top-house-l\d+/.test(productId)) return "country";
  if (["souvenir-daifuku", "souvenir-dacquoise"].includes(productId)) return "cold-souvenir";
  if (/^(?:souvenir-|new-souvenir-)/.test(productId)) return "souvenir";
  return null;
};

const frozenFeeForGroup = (group: Exclude<ShippingGroup, "souvenir">, quantity: number) => {
  const qty = Math.max(1, Math.ceil(Number(quantity || 1)));
  if (group === "cold-souvenir") {
    if (qty === 1) return 180;
    if (qty <= 3) return 250;
    return Math.ceil(qty / 18) * 300;
  }
  if (group === "long-cake") {
    if (qty === 1) return 180;
    if (qty <= 3) return 250;
    return Math.ceil(qty / 18) * 300;
  }
  if (group === "little-bear-boston") {
    if (qty === 1) return 180;
    if (qty === 2) return 250;
    return Math.ceil(qty / 8) * 300;
  }
  if (qty === 1) return 250;
  return Math.ceil(qty / 6) * 300;
};

const souvenirFee = (quantity: number) => {
  const qty = Math.max(1, Math.ceil(Number(quantity || 1)));
  if (qty === 1) return 140;
  if (qty <= 3) return 180;
  return Math.ceil(qty / 10) * 220;
};

const frozenShippingFee = (items: Record<string, unknown>[]) => {
  if (!items.length) return 0;
  const quantities = new Map<ShippingGroup, number>();
  let hasLegacyItem = false;
  items.forEach((item) => {
    const group = shippingGroup(item);
    if (!group) {
      hasLegacyItem = true;
      return;
    }
    quantities.set(group, (quantities.get(group) || 0) + Math.max(1, Number(item.qty || 1)));
  });
  const groupFees = [...quantities.entries()].map(([group, quantity]) => (
    group === "souvenir" ? souvenirFee(quantity) : frozenFeeForGroup(group, quantity)
  ));
  // Products not covered by the supplied table keep the previous cold-shipping
  // price until their own packaging rule is provided.
  if (hasLegacyItem) groupFees.push(240);
  return Math.max(...groupFees, 0);
};

const archivedNewsImages: Record<string, string> = {
  "/wp-content/uploads/2025/07/1-scaled.jpg": "/images/photo-1-8.jpg",
  "/wp-content/uploads/2025/07/2-1528x1080.jpg": "/images/photo-2-3.jpg",
  "/wp-content/uploads/2025/07/3-1528x1080.jpg": "/images/photo-3-3.jpg",
  "/wp-content/uploads/2025/07/4-1528x1080.jpg": "/images/photo-4-2.jpg",
};

const publicNewsImageUrl = (value: unknown) => {
  const image = String(value || "").trim();
  if (!image) return "";
  if (/^\/?images\/legacy-news(?:\?|$)/i.test(image)) {
    try {
      const source = new URL(image, SITE_ORIGIN).searchParams.get("url") || "";
      const pathname = new URL(source).pathname;
      return archivedNewsImages[pathname] || "";
    } catch {
      return "";
    }
  }
  try {
    const source = new URL(image);
    if (source.hostname === "www.sensen.com.tw" && source.pathname.startsWith("/wp-content/uploads/")) {
      if (archivedNewsImages[source.pathname]) return archivedNewsImages[source.pathname];
      return "";
    }
  } catch {
    // Relative image paths are normalized below.
  }
  const localKey = image.replace(/^\/?(?:assets\/)?images\//i, "").replace(/^\/+/, "");
  if (localKey !== image && localKey) return `/images/${localKey}`;
  return image;
};

const newsFromRow = (row: Record<string, unknown>) => ({
  id: row.id,
  title: row.title,
  slug: row.slug,
  category: row.category || "latest-news",
  excerpt: row.excerpt || "",
  content: row.content || "",
  image: publicNewsImageUrl(row.image_key),
  layout: parseJson<Record<string, unknown>[] | null>(String(row.layout_json || ""), null)?.map(block => ({
    ...block,
    ...(block.type === "image" ? { src: publicNewsImageUrl(block.src) } : {}),
    ...(block.type === "gallery" && Array.isArray(block.images) ? { images: block.images.map(publicNewsImageUrl) } : {}),
  })) ?? null,
  publishAt: row.publish_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  status: Number(row.is_published) === 1 ? "published" : "draft",
});

const SITE_ORIGIN = "https://www.sensen.com.tw";
const RETIRED_CONTENT_PATHS = new Set([
  "/author/admin", "/slide-types/index-slider",
  "/產品介紹/page/2", "/產品介紹/page/3", "/產品介紹/生日蛋糕-下方有dm供下載-264/page/2",
  "/latest-news/²⁰²¹-𝐅𝐚𝐭𝐡𝐞𝐫𝐬-𝐃𝐚𝐲✨-2", "/latest-news/父親節蛋糕預購開跑囉-2",
  "/latest-news/吉祥桂圓糕-2", "/latest-news/肉鬆餅-2", "/latest-news/彌月試吃品項-2",
  "/new-arrival/多佳米拉-2", "/new-arrival/芒果奶露麵包-2", "/new-arrival/草莓甜心-2",
  "/latest-news/📣澄和店週年慶📣", "/latest-news/2019頂家彌月目錄", "/latest-news/2021母親節蛋糕",
  "/latest-news/2022中秋dm", "/latest-news/2023中秋dm", "/latest-news/2023母親節蛋糕",
  "/latest-news/2024母親節蛋糕", "/latest-news/2024新春禮盒", "/latest-news/88節蛋糕預購開跑",
  "/latest-news/中秋dm出爐囉", "/latest-news/今年的森森芒果季開始囉-3", "/latest-news/文龍年中慶",
  "/latest-news/文龍初秋賞", "/latest-news/生日蛋糕卷", "/latest-news/肉鬆餅禮盒", "/latest-news/芋見幸福",
  "/latest-news/波蘿蛋黃酥-2", "/latest-news/春節禮盒預購開跑囉", "/latest-news/草莓大福禮盒",
  "/latest-news/頂家彌月🔥人氣波士頓派🔥", "/latest-news/森森吐司", "/latest-news/新富店開幕慶",
  "/latest-news/澄和店優惠", "/latest-news/餐盒", "/latest-news/餐盒menu", "/latest-news/歡慶新富店開幕",
  "/latest-news/bebuilder-1930", "/new-arrival/布丁燒", "/new-arrival/栗子蒙布朗-mont-blanc",
  "/new-arrival/森森蝴蝶酥", "/new-arrival/新品上市", "/new-arrival/新品上市-2", "/new-arrival/蝴蝶酥",
  "/new-arrival/優荔-lichi", "/new-arrival/new-杏仁千層酥-new",
  // 90 orphaned latest-news pages and 22 orphaned new-arrival pages.
  "/latest-news/【2019moon-cake】",
  "/latest-news/🍍🍍🍍鳳梨來了🍍🍍🍍",
  "/latest-news/🍓🍓🍓黃金草莓捲🍓🍓🍓",
  "/latest-news/🍓草莓蛋糕罐子🍓",
  "/latest-news/🍹森森全新飲品上市🍹",
  "/latest-news/🎀2019母親節蛋糕🎀預購開跑囉",
  "/latest-news/🎉春節伴手禮系列🎉",
  "/latest-news/💐明天就是母親節了💐",
  "/latest-news/100元生日蛋糕抵用卷",
  "/latest-news/11月份的好康大放送將於10號開始舉行囉",
  "/latest-news/11月份的好康大放送熱烈進行中",
  "/latest-news/1460",
  "/latest-news/1489",
  "/latest-news/1522",
  "/latest-news/1577",
  "/latest-news/2019中秋目錄即將出爐",
  "/latest-news/2019母親節蛋糕預告",
  "/latest-news/2019頂家彌月新目錄",
  "/latest-news/2019聖誕新品",
  "/latest-news/2020中秋禮盒",
  "/latest-news/2020父親節",
  "/latest-news/2020母親節蛋糕",
  "/latest-news/²⁰²¹-𝐅𝐚𝐭𝐡𝐞𝐫𝐬-𝐃𝐚𝐲✨",
  "/latest-news/2021中秋dm",
  "/latest-news/2021父親節蛋糕",
  "/latest-news/2022母親節蛋糕",
  "/latest-news/2022新春禮盒",
  "/latest-news/88節快樂",
  "/latest-news/土鳳梨酥禮盒",
  "/latest-news/中秋月圓",
  "/latest-news/中秋預購開跑",
  "/latest-news/丹麥波羅",
  "/latest-news/五倍券優惠",
  "/latest-news/文龍周年慶",
  "/latest-news/文龍週年慶",
  "/latest-news/文龍感恩季",
  "/latest-news/父愛",
  "/latest-news/父親節蛋糕預購",
  "/latest-news/父親節蛋糕預購開跑囉",
  "/latest-news/布丁燒禮盒",
  "/latest-news/生吐司",
  "/latest-news/仲夏88折",
  "/latest-news/吉祥桂圓糕",
  "/latest-news/肉鬆餅",
  "/latest-news/初夏賞",
  "/latest-news/芋頭蛋糕罐",
  "/latest-news/咖啡買一送一",
  "/latest-news/果乾塔",
  "/latest-news/法式經典檸檬塔",
  "/latest-news/法式蝴蝶酥",
  "/latest-news/波蘿蛋黃酥",
  "/latest-news/春節日式大福禮盒",
  "/latest-news/春節限定-如意發糕",
  "/latest-news/春節禮盒-買10送1",
  "/latest-news/活力陽光三明治",
  "/latest-news/重要公告",
  "/latest-news/振興券專屬優惠",
  "/latest-news/桂圓糕",
  "/latest-news/㊙情人節限定㊙",
  "/latest-news/草莓芙蓮蛋糕盒-2",
  "/latest-news/草莓芙蓮蛋糕盒-3",
  "/latest-news/草莓蛋糕盒開賣",
  "/latest-news/草莓蛋糕盒熱銷中🔥🔥🔥",
  "/latest-news/草莓藏心－季節限定",
  "/latest-news/頂家彌月油飯",
  "/latest-news/頂家彌月試吃",
  "/latest-news/森森日式烤年糕",
  "/latest-news/森森春節伴手禮預購中",
  "/latest-news/森森特調",
  "/latest-news/森森草莓季",
  "/latest-news/森森感恩季part2",
  "/latest-news/森森vip集點卡",
  "/latest-news/週三新富優惠日",
  "/latest-news/陽光三明治",
  "/latest-news/新春禮盒",
  "/latest-news/新富仲夏賞",
  "/latest-news/預購活動",
  "/latest-news/實聯制登記",
  "/latest-news/瑪格麗特",
  "/latest-news/維也納麵包",
  "/latest-news/聚財金元寶",
  "/latest-news/慶新年",
  "/latest-news/摩登媽咪",
  "/latest-news/摯愛森林",
  "/latest-news/澄和初夏賞",
  "/latest-news/澄和感恩季",
  "/latest-news/澄和慶新年",
  "/latest-news/蝴蝶酥宅配訂購",
  "/latest-news/彌月試吃品項",
  "/latest-news/職人手感",
  "/new-arrival/🍫義式巧克🍫",
  "/new-arrival/🎉蛋糕罐子-新發售🎉",
  "/new-arrival/3吋草莓塔",
  "/new-arrival/日式烤年糕",
  "/new-arrival/白葡萄",
  "/new-arrival/多佳米拉",
  "/new-arrival/芒果仙境",
  "/new-arrival/芒果奶酪",
  "/new-arrival/芒果奶露麵包",
  "/new-arrival/芒果季即將開始囉",
  "/new-arrival/芒果蛋糕盒",
  "/new-arrival/芒果輕乳酪",
  "/new-arrival/芒果慕斯",
  "/new-arrival/法式核桃",
  "/new-arrival/洛神花小吐司",
  "/new-arrival/香芒泡芙",
  "/new-arrival/草莓甜心",
  "/new-arrival/新品上市✨肉鬆球✨",
  "/new-arrival/新品上市✨蔥酥熱狗✨",
  "/new-arrival/聖誕草莓泡芙",
  "/new-arrival/葡萄圓舞曲",
  "/new-arrival/戀戀草莓季",
]);
const escapeMarkup = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character] || character));
const newsImageUrl = (value: unknown) => {
  const image = publicNewsImageUrl(value);
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  return `${SITE_ORIGIN}${image.startsWith("/") ? "" : "/"}${image}`;
};
const newsDate = (value: unknown) => {
  const raw = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw.replace(/-/g, ".") : "";
};
const newsCopyHtml = (value: unknown) => {
  const imagePattern = /^(?:https?:\/\/|\/images\/)\S+\.(?:avif|gif|jpe?g|png|webp)(?:\?\S*)?$/i;
  return String(value || "").split(/\r?\n/).filter(line => !imagePattern.test(line.trim())).map(escapeMarkup).join("<br>");
};
const renderNewsArticleShell = (row: Record<string, unknown>) => {
  const title = String(row.title || "最新消息");
  const copy = newsCopyHtml(row.content || row.excerpt || "目前沒有文章內容。");
  const date = newsDate(row.publish_at || row.created_at);
  const layout = parseJson<Record<string, unknown>[] | null>(String(row.layout_json || ""), null);
  if (layout?.length) {
    const blocks = layout.filter(block => ["date", "title", "copy", "image", "gallery", "text"].includes(String(block.type || "")));
    const hasMedia = blocks.some(block => ["image", "gallery"].includes(String(block.type || "")));
    const blockHtml = (block: Record<string, unknown>) => {
      if (block.type === "date") return `<p class="latest-news-layout-date"><span aria-hidden="true">◷</span>${escapeMarkup(date)}</p>`;
      if (block.type === "title") return `<h1 class="latest-news-layout-title">${escapeMarkup(title)}</h1>`;
      if (block.type === "copy") return `<div class="latest-news-layout-copy">${copy}</div>`;
      if (block.type === "text") return `<div class="latest-news-layout-copy">${escapeMarkup(block.value).replace(/\r?\n/g, "<br>")}</div>`;
      if (block.type === "image") return `<img class="latest-news-layout-image" src="${escapeMarkup(newsImageUrl(block.src))}" alt="${escapeMarkup(title)}－內文圖片" loading="lazy">`;
      const images = Array.isArray(block.images) ? block.images : [];
      return `<div class="latest-news-layout-gallery">${images.map(image => `<img class="latest-news-layout-image" src="${escapeMarkup(newsImageUrl(image))}" alt="${escapeMarkup(title)}－內文圖片" loading="lazy">`).join("")}</div>`;
    };
    return `<div class="latest-news-article-shell is-free-layout">${blocks.map(block => {
      const markup = blockHtml(block);
      const link = /^(https?:\/\/|\/)/i.test(String(block.link || "").trim()) ? String(block.link).trim() : "";
      const role = ["image", "gallery"].includes(String(block.type || "")) ? "media" : ["copy", "text"].includes(String(block.type || "")) ? (hasMedia ? "copy" : "full") : "header";
      return `<section class="latest-news-layout-block is-${role}">${link ? `<a class="latest-news-layout-link" href="${escapeMarkup(link)}">${markup}</a>` : markup}</section>`;
    }).join("")}</div>`;
  }
  const imagePattern = /^(?:https?:\/\/|\/images\/)\S+\.(?:avif|gif|jpe?g|png|webp)(?:\?\S*)?$/i;
  const images = String(row.content || "").split(/\r?\n/).map(line => line.trim()).filter(line => imagePattern.test(line));
  return `<div class="latest-news-article-shell${images.length ? "" : " has-no-images"}"><header class="latest-news-article-header"><p class="latest-news-card-date"><span aria-hidden="true">◷</span>${escapeMarkup(date)}</p><h1 id="latest-news-article-title">${escapeMarkup(title)}</h1></header><div class="latest-news-article-image"${images.length ? "" : " hidden"}>${images.map((image, index) => `<img src="${escapeMarkup(newsImageUrl(image))}" alt="${escapeMarkup(title)}－內文圖片 ${index + 1}" loading="lazy">`).join("")}</div><div class="latest-news-article-copy"><div class="latest-news-article-content">${copy}</div></div></div>`;
};

const renderNewsArticlePage = (template: string, row: Record<string, unknown>) => {
  const title = String(row.title || "最新消息");
  const description = String(row.excerpt || newsCopyHtml(row.content).replace(/<br>/g, " ") || title).replace(/\s+/g, " ").trim().slice(0, 155);
  const articleKey = String(row.slug || row.id || "");
  const canonical = `${SITE_ORIGIN}/latest-news/article/${encodeURIComponent(articleKey)}/`;
  const image = newsImageUrl(row.image_key);
  const seo = `<title>${escapeMarkup(title)} – 森森點心坊</title>\n  <meta name="description" content="${escapeMarkup(description)}">\n  <link rel="canonical" href="${escapeMarkup(canonical)}">\n  <meta name="robots" content="index, follow">\n  <meta property="og:locale" content="zh_TW">\n  <meta property="og:type" content="article">\n  <meta property="og:site_name" content="森森點心坊">\n  <meta property="og:title" content="${escapeMarkup(title)}">\n  <meta property="og:description" content="${escapeMarkup(description)}">\n  <meta property="og:url" content="${escapeMarkup(canonical)}">${image ? `\n  <meta property="og:image" content="${escapeMarkup(image)}">` : ""}`;
  return template
    .replace(/<title>[\s\S]*?<\/title>[\s\S]*?<meta property="og:url"[^>]*>/i, seo)
    .replace('data-latest-news-article-page', 'data-latest-news-article-page data-article-hydrated="true"')
    .replace(/<!-- NEWS_ARTICLE_SHELL_START -->[\s\S]*?<!-- NEWS_ARTICLE_SHELL_END -->/, `<!-- NEWS_ARTICLE_SHELL_START -->${renderNewsArticleShell(row)}<!-- NEWS_ARTICLE_SHELL_END -->`);
};

const adminProductFromRow = (row: ProductRow) => {
  const product = productFromRow(row);
  const metadata = parseJson<Record<string, unknown>>(row.metadata_json, {});
  return {
    ...product,
    sku: String(metadata.sku || product.id),
    spec: normalizeProductSpec(metadata.spec || product.size || ""),
    day: String(metadata.day || 5),
    // Keep the employee inventory thumbnail aligned with the storefront,
    // which reads its primary image from products.image_key/product_images.
    // Older metadata.img values can outlive a primary-image replacement.
    img: String(product.img || metadata.img || ""),
  };
};

const normalizeDietary = (value: unknown) => {
  if (value === true) return "蛋奶素";
  const normalized = String(value ?? "").trim();
  return ["蛋奶素", "奶蛋素"].includes(normalized) ? "蛋奶素" : "";
};

const normalizeProductSpec = (value: unknown) => {
  const normalized = String(value ?? "").trim();
  return ["原價", "特價", "不指定", "售價"].includes(normalized) ? "" : normalized;
};

const orderFromRow = (row: Record<string, unknown>, items: Record<string, unknown>[]) => {
  const total = Number(row.total_amount || 0);
  const shippingFee = Number(row.shipping_fee || 0);
  const discount = Number(row.discount_amount || 0);
  const shippingAddress = parseJson<Record<string, unknown> | null>(String(row.shipping_address || ""), null);
  const status = String(row.status || "created");
  return {
    id: row.order_number,
    userId: row.user_id,
    createdAt: utcDateString(row.created_at),
    updatedAt: utcDateString(row.updated_at),
    status,
    statusHistory: [{ status, at: utcDateString(row.updated_at || row.created_at) }],
    paymentMethod: row.payment_method || "",
    paymentStatus: row.payment_status || "unpaid",
    paidAt: utcDateString(row.paid_at),
    total,
    subtotal: Number((total - shippingFee + discount).toFixed(2)),
    shippingFee,
    discount,
    shippingMethod: row.shipping_method || "pickup",
    shippingLabel: shippingLabel(String(row.shipping_method || "pickup")),
    fulfillmentDate: row.fulfillment_date || "",
    trackingNumber: row.tracking_number || "",
    shippingAddress,
    customerNote: row.customer_note || "",
    customer: {
      id: row.user_id,
      name: row.customer_name || row.user_name || "會員",
      email: row.customer_email || row.user_email || "",
      phone: row.customer_phone || row.user_phone || "",
    },
    items,
  };
};

const productFromRow = (row: ProductRow): StoreProduct => {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = row.metadata_json ? JSON.parse(row.metadata_json) : {};
  } catch {
    metadata = {};
  }
  const priceValue = Number(row.price || 0);
  const imageKey = String(row.image_key || "").replace(/^images\//, "");
  const description = row.description || String(metadata.desc || metadata.description || "");
  const galleryKeys = parseJson<unknown[]>(row.gallery_json, [])
    .map((value) => String(value || "").trim())
    .filter(Boolean);
  const images = [...new Set([
    imageKey ? `/images/${imageKey}` : "",
    ...galleryKeys.map((value) => imagePathFromKey(value)),
  ].filter(Boolean))];
  const variants = metadata.variants && typeof metadata.variants === "object" && !Array.isArray(metadata.variants)
    ? metadata.variants as Record<string, unknown>
    : {};
  const productVariants = BOSTON_GIFT_PRODUCT_IDS.has(row.slug)
    ? { ...variants, flavors: BOSTON_GIFT_FLAVORS, flavorCount: 1 }
    : variants;
  const priceTypes = variants.priceTypes && typeof variants.priceTypes === "object" && !Array.isArray(variants.priceTypes)
    ? variants.priceTypes as Record<string, unknown>
    : {};
  const originalPrice = Number(
    metadata.originalPrice
      ?? metadata.priceOriginal
      ?? priceTypes["原價"]
      ?? TOP_HOUSE_ORIGINAL_PRICE_BY_ID[row.slug]
      ?? priceValue,
  ) || priceValue;
  const priceOptions = metadata.priceOptions && typeof metadata.priceOptions === "object" && !Array.isArray(metadata.priceOptions)
    ? Object.fromEntries(Object.entries(metadata.priceOptions).reduce<Array<[string, number]>>((entries, [size, value]) => {
      const amount = Number(value);
      if (Number.isFinite(amount) && amount > 0) entries.push([size, amount]);
      return entries;
    }, []))
    : {};
  return {
    id: row.slug,
    title: row.title,
    url: `/product-item/${encodeURIComponent(String(row.slug || ""))}/`,
    cat: row.category || String(metadata.cat || "未分類"),
    price: `$${priceValue.toFixed(2)}`,
    priceValue,
    originalPrice,
    priceOptions,
    quantity: Math.max(0, Number(row.stock || 0)),
    day: String(metadata.day || 5),
    img: images[0] || "",
    images,
    desc: description,
    spec: normalizeProductSpec(metadata.spec || metadata.productSpec || ""),
    size: normalizeProductSpec(metadata.size || metadata.productSize || ""),
    storage: String(metadata.storage || metadata.storageMethod || ""),
    other: String(metadata.other || metadata.otherNotes || ""),
    emphasis: String(metadata.emphasis || ""),
    note: String(metadata.note || ""),
    variants: {
      ...productVariants,
      sizes: Object.keys((productVariants.sizes || {}) as Record<string, unknown>).length ? productVariants.sizes : priceOptions,
    },
    createdAt: String(row.created_at || ""),
    likes: Math.max(0, Number(metadata.likes || 0)),
    dietary: String(metadata.dietary || metadata.dietaryLabel || ""),
    dietaryImage: imagePathFromKey(metadata.dietaryImage || metadata.badgeImage || ""),
    published: row.is_active === 1,
    thumbnail: normalizeThumbnailSettings(metadata.thumbnail),
  };
};

const renderProductDetailTemplate = (template: string, product: StoreProduct) => {
  const title = String(product.title || "商品").trim() || "商品";
  const description = String(product.desc || `${title}｜森森點心坊商品介紹與訂購資訊。`)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 155);
  const canonical = `${SITE_ORIGIN}/product-item/${encodeURIComponent(product.id)}/`;
  const image = product.img
    ? (/^https?:\/\//i.test(product.img) ? product.img : `${SITE_ORIGIN}${product.img}`)
    : "";
  const attributes = `data-product-id="${escapeMarkup(product.id)}"`;
  return template
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeMarkup(title)} – 森森點心坊</title>`)
    .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${escapeMarkup(description)}">`)
    .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${escapeMarkup(canonical)}">`)
    .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${escapeMarkup(title)} – 森森點心坊">`)
    .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${escapeMarkup(description)}">`)
    .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${escapeMarkup(canonical)}">`)
    .replace(/(<meta property="og:type"[^>]*>)/i, `$1${image ? `\n  <meta property="og:image" content="${escapeMarkup(image)}">` : ""}`)
    .replace('data-product-kind="cake" data-product-id=""', `data-product-kind="cake" ${attributes}`)
    .replace(/data-product-hero-title>商品<\/h1>/i, `data-product-hero-title>${escapeMarkup(title)}</h1>`)
    .replace(/data-product-title>商品<\/h2>/i, `data-product-title>${escapeMarkup(title)}</h2>`);
};

const productSizeOptions = (product: StoreProduct) => {
  const variants = product.variants && typeof product.variants === "object" ? product.variants : {};
  const sizes = variants.sizes && typeof variants.sizes === "object" && !Array.isArray(variants.sizes)
    ? variants.sizes as Record<string, unknown>
    : product.priceOptions;
  return Object.fromEntries(Object.entries(sizes || {}).reduce<Array<[string, number]>>((entries, [size, value]) => {
    const label = String(size).trim();
    const amount = Number(value);
    if (label && Number.isFinite(amount) && amount > 0) entries.push([label, amount]);
    return entries;
  }, []));
};

const productVariant = (product: StoreProduct, options: Record<string, unknown> = {}) => {
  const sizes = productSizeOptions(product);
  const labels = Object.keys(sizes);
  const variants = product.variants && typeof product.variants === "object" ? product.variants : {};
  const hasFlavors = Array.isArray(variants.flavors) && variants.flavors.length > 0;
  if (!labels.length && !hasFlavors) return null;
  const configuredDefaultSize = String(variants.defaultSize || "").trim();
  const size = labels.includes(String(options.size || ""))
    ? String(options.size)
    : labels.includes(configuredDefaultSize)
      ? configuredDefaultSize
      : labels[0] || "";
  const temperatures = Array.isArray(variants.temperatures) && variants.temperatures.length
    ? variants.temperatures.map(value => String(value).trim()).filter(Boolean)
    : ["冷"];
  const sugars = Array.isArray(variants.sugars) && variants.sugars.length
    ? variants.sugars.map(value => String(value).trim()).filter(Boolean)
    : ["正常甜"];
  const flavors = Array.isArray(variants.flavors) && variants.flavors.length
    ? variants.flavors.map(value => String(value).trim()).filter(Boolean)
    : [];
  const flavorCount = Math.max(0, Number(variants.flavorCount || 0));
  const requestedFlavors = Array.isArray(options.flavors)
    ? options.flavors.map(value => String(value).trim()).filter(value => flavors.includes(value))
    : String(options.flavor || "").trim() && flavors.includes(String(options.flavor).trim())
      ? [String(options.flavor).trim()]
      : [];
  const selectedFlavors = flavorCount > 1
    ? [...new Set(requestedFlavors)].slice(0, flavorCount)
    : requestedFlavors.slice(0, 1);
  const flavor = selectedFlavors.length ? selectedFlavors.join("、") : flavors[0];
  const temperature = temperatures.includes(String(options.temperature || "")) ? String(options.temperature) : temperatures[0];
  const sugar = sugars.includes(String(options.sugar || "")) ? String(options.sugar) : sugars[0];
  const flavorPrices = variants.flavorPrices && typeof variants.flavorPrices === "object" && !Array.isArray(variants.flavorPrices)
    ? variants.flavorPrices as Record<string, unknown>
    : {};
  const flavorPrice = Number(flavorPrices[flavor] ?? (selectedFlavors.length === 1 ? flavorPrices[selectedFlavors[0]] : NaN));
  const sizePrice = Number(sizes[size] || 0);
  return {
    size,
    flavor,
    flavors: selectedFlavors,
    flavorCount,
    temperature,
    sugar,
    priceValue: Number.isFinite(flavorPrice) && flavorPrice > 0 ? flavorPrice : sizePrice,
  };
};

const productPriceForQuantity = (product: StoreProduct, quantity: number, variant: ReturnType<typeof productVariant>) => {
  const variants = product.variants && typeof product.variants === "object" ? product.variants : {};
  const priceTypes = variants.priceTypes && typeof variants.priceTypes === "object" && !Array.isArray(variants.priceTypes)
    ? variants.priceTypes as Record<string, unknown>
    : {};
  const flavorOriginalPrices = variants.flavorOriginalPrices && typeof variants.flavorOriginalPrices === "object" && !Array.isArray(variants.flavorOriginalPrices)
    ? variants.flavorOriginalPrices as Record<string, unknown>
    : {};
  const basePrice = variant?.priceValue ?? product.priceValue;
  const originalPrice = Number(flavorOriginalPrices[variant?.flavor || ""] ?? priceTypes["原價"] ?? product.originalPrice ?? basePrice) || 0;
  const salePrice = Number(basePrice || priceTypes["特價"] || product.priceValue) || 0;
  const hasSingleExplicitPriceType = Object.keys(priceTypes).length === 1;
  const hasTieredPrice = !hasSingleExplicitPriceType && originalPrice > salePrice && salePrice > 0;
  const currentQuantity = Math.max(1, Number(quantity || 1));
  const saleQuantityThreshold = product.id === "top-house-boston-classic" ? 35 : 30;
  const useSalePrice = hasTieredPrice && currentQuantity >= saleQuantityThreshold;
  const hasBostonGiftNewFlavor = BOSTON_GIFT_PRODUCT_IDS.has(product.id)
    && BOSTON_GIFT_NEW_FLAVORS.has(variant?.flavor || "");
  const originalSurcharge = hasBostonGiftNewFlavor ? 80 : 0;
  const saleSurcharge = hasBostonGiftNewFlavor ? 40 : 0;
  const tieredOriginalPrice = originalPrice + originalSurcharge;
  const tieredSalePrice = salePrice + saleSurcharge;
  const priceValue = hasTieredPrice
    ? (useSalePrice ? tieredSalePrice : tieredOriginalPrice)
    : (Number(basePrice || salePrice || originalPrice) || 0) + (useSalePrice ? saleSurcharge : originalSurcharge);
  return {
    originalPrice: hasTieredPrice ? tieredOriginalPrice : priceValue,
    salePrice: hasTieredPrice ? tieredSalePrice : priceValue,
    priceValue,
    priceMode: useSalePrice ? "特價" : hasTieredPrice ? "原價" : "不指定",
  };
};

const variantKey = (variant: ReturnType<typeof productVariant>) => variant
  ? encodeURIComponent([variant.flavor, variant.size, variant.temperature, variant.sugar].filter(Boolean).join("|"))
  : "";

const variantTitle = (title: string, variant: ReturnType<typeof productVariant>) => {
  if (!variant) return title;
  const details = [variant.flavor, variant.size !== "單杯" ? variant.size : "", variant.temperature, variant.sugar].filter(Boolean).join("・");
  return details ? `${title}（${details}）` : title;
};

const baseProductLookup = (value: string) => String(value || "").split("::", 1)[0];

const imagePathFromKey = (value: unknown) => {
  const key = String(value || "").trim().replace(/^\/?(?:assets\/)?images\//i, "");
  return key ? `/images/${key}` : "";
};

const imageKeyFromValue = (value: unknown) => String(value || "")
  .trim()
  .replace(/^\/?(?:assets\/)?images\//i, "")
  .replace(/^\/+/, "");

const imageKeysFromValues = (value: unknown) => {
  const values = Array.isArray(value) ? value : [value];
  return [...new Set(values.map(imageKeyFromValue).filter(Boolean))];
};

const replaceProductImages = async (env: Env, productId: number, imageKeys: string[]) => {
  const statements = [env.DB.prepare("DELETE FROM product_images WHERE product_id = ?1").bind(productId)];
  imageKeys.forEach((key, index) => {
    statements.push(env.DB.prepare(`
      INSERT INTO product_images (product_id, image_key, sort_order, is_primary)
      VALUES (?1, ?2, ?3, ?4)
    `).bind(productId, `images/${key}`, index, index === 0 ? 1 : 0));
  });
  await env.DB.batch(statements);
};

const adminOrderItemFromRow = (item: Record<string, unknown>) => ({
  ...item,
  cat: String(item.category || "Menu"),
  price: `$${Number(item.priceValue || 0).toFixed(2)}`,
  img: imagePathFromKey(item.imageKey),
});

const productSelect = `
  SELECT
    p.id AS db_id,
    p.slug,
    p.name AS title,
    p.description,
    p.price,
    p.stock,
    p.image_key,
    p.is_active,
    c.name AS category,
    p.metadata_json,
    p.created_at,
    (SELECT json_group_array(image_key) FROM (
      SELECT image_key
      FROM product_images
      WHERE product_id = p.id
      ORDER BY sort_order ASC, id ASC
    )) AS gallery_json
  FROM products p
`;

const findProduct = async (env: Env, value: string) => {
  const lookup = baseProductLookup(value);
  if (!lookup) return null;
  const row = await env.DB.prepare(`${productSelect}
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.is_active = 1 AND (p.slug = ?1 OR p.name = ?1)
    LIMIT 1`).bind(lookup).first<ProductRow>();
  return row || null;
};

const cartSummary = async (env: Env, guestId: string) => {
  const cartProductSelect = productSelect.replace(
    "    p.created_at,\n",
    "    p.created_at,\n    ci.quantity AS cart_quantity,\n    ci.variant_key AS cart_variant_key,\n    ci.selected_options_json AS cart_selected_options_json,\n",
  );
  const result = await env.DB.prepare(`${cartProductSelect}
    LEFT JOIN categories c ON c.id = p.category_id
    INNER JOIN cart_items ci ON ci.product_id = p.id
    WHERE ci.guest_id = ?1 AND p.is_active = 1
    ORDER BY ci.created_at ASC`).bind(guestId).all<ProductRow & { quantity: number }>();
  const items = result.results.map((row) => {
    const product = productFromRow(row);
    const options = parseJson<Record<string, unknown>>(row.cart_selected_options_json, {});
    const variant = productVariant(product, options);
    const key = String(row.cart_variant_key || variantKey(variant));
    const qty = Math.max(1, Number(row.cart_quantity || 1));
    const pricing = productPriceForQuantity(product, qty, variant);
    return {
      ...product,
      dbProductId: Number(row.db_id),
      id: key ? `${product.id}::${key}` : product.id,
      productId: product.id,
      title: variantTitle(product.title, variant),
      price: `$${pricing.priceValue.toFixed(2)}`,
      priceValue: pricing.priceValue,
      originalPrice: pricing.originalPrice,
      salePrice: pricing.salePrice,
      priceMode: pricing.priceMode,
      selectedOptions: variant ? { ...(variant.flavorCount > 1 ? { flavors: variant.flavors } : (variant.flavor ? { flavor: variant.flavor } : {})), size: variant.size, temperature: variant.temperature, sugar: variant.sugar } : undefined,
      qty,
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.priceValue * item.qty, 0);
  const leadDays = items.reduce((max, item) => Math.max(max, Number(item.day || 5)), 0);
  return {
    items,
    subtotal: Number(subtotal.toFixed(2)),
    total: Number(subtotal.toFixed(2)),
    leadDays,
  };
};

type CartSummary = Awaited<ReturnType<typeof cartSummary>>;

const cartStockIssue = (cart: CartSummary) => {
  const requested = new Map<number, { title: string; quantity: number; stock: number }>();
  for (const item of cart.items) {
    const productId = Number(item.dbProductId || 0);
    const current = requested.get(productId) || { title: item.title, quantity: 0, stock: Math.max(0, Number(item.quantity || 0)) };
    current.quantity += Math.max(0, Number(item.qty || 0));
    current.stock = Math.max(0, Number(item.quantity || 0));
    requested.set(productId, current);
  }
  return [...requested.values()].find(item => item.quantity > item.stock);
};

const releaseOrderStock = async (env: Env, orderId: number) => {
  const results = await env.DB.batch([
    env.DB.prepare(`
      UPDATE products
      SET stock = stock + COALESCE((
        SELECT SUM(oi.quantity) FROM order_items oi
        WHERE oi.order_id = ?1 AND oi.product_id = products.id
      ), 0), updated_at = CURRENT_TIMESTAMP
      WHERE id IN (SELECT product_id FROM order_items WHERE order_id = ?1 AND product_id IS NOT NULL)
        AND EXISTS (
          SELECT 1 FROM orders
          WHERE id = ?1 AND stock_reserved_at IS NOT NULL AND stock_released_at IS NULL
        )
    `).bind(orderId),
    env.DB.prepare(`
      UPDATE orders
      SET stock_released_at = CURRENT_TIMESTAMP,
          status = 'cancelled',
          payment_status = CASE WHEN payment_status = 'paid' THEN payment_status ELSE 'cancelled' END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?1 AND stock_reserved_at IS NOT NULL AND stock_released_at IS NULL
    `).bind(orderId),
  ]);
  return Number(results[1]?.meta.changes || 0) > 0;
};

const couponDiscount = async (env: Env, code: unknown, subtotal: number) => {
  const normalizedCode = String(code || "").trim().toUpperCase();
  if (!normalizedCode) return { discount: 0, coupon: null as Record<string, unknown> | null };

  const coupon = await env.DB.prepare(`
    SELECT code, label, type, value, min_amount AS min
    FROM coupons
    WHERE code = ?1 AND enabled = 1
    LIMIT 1
  `).bind(normalizedCode).first<Record<string, unknown>>();
  if (!coupon) return { discount: 0, coupon: null, error: "優惠碼不存在或已停用。" };

  const minimum = Math.max(0, Number(coupon.min || 0));
  if (subtotal < minimum) {
    return { discount: 0, coupon, error: `此優惠碼須滿 $${minimum.toFixed(2)} 才能使用。` };
  }

  const value = Math.max(0, Number(coupon.value || 0));
  const discount = coupon.type === "percent"
    ? subtotal * Math.min(value, 100) / 100
    : value;
  return { discount: Number(Math.min(subtotal, discount).toFixed(2)), coupon };
};

const imageResponse = async (request: Request, env: Env) => {
  const url = new URL(request.url);
  let requestedKey: string;
  try {
    requestedKey = decodeURIComponent(url.pathname.slice("/images/".length));
  } catch {
    return json(request, { error: "圖片路徑無效。" }, 400);
  }
  if (!requestedKey || requestedKey.split("/").includes("..")) {
    return json(request, { error: "圖片路徑無效。" }, 400);
  }

  const object = await env.BUCKET.get("images/" + requestedKey);
  if (!object) return json(request, { error: "找不到圖片。" }, 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", headers.get("cache-control") || "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
};

const imageSignatureMatches = async (file: File) => {
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length));
  const png = bytes.length >= 8 && bytes.slice(0, 8).every((value, index) => value === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index]);
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const gif = bytes.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a");
  const webp = bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP";
  const avif = bytes.length >= 12 && ascii(4, 4) === "ftyp" && (ascii(8, 4) === "avif" || ascii(8, 4) === "avis");
  return {
    "image/png": png,
    "image/jpeg": jpeg,
    "image/gif": gif,
    "image/webp": webp,
    "image/avif": avif,
  }[file.type] === true;
};

const imageOutputFormats: Record<string, ImageOutputOptions["format"]> = {
  "image/avif": "image/avif",
  "image/gif": "image/gif",
  "image/jpeg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
};

const reencodeImageForStorage = async (env: Env, file: File) => {
  const images = env.IMAGES;
  if (!images) {
    return { error: "圖片處理服務尚未設定。", status: 503 as const };
  }

  try {
    const info = await images.info(file.stream());
    if (info.format === "image/svg+xml" || !("width" in info) || !("height" in info)) {
      return { error: "僅支援可解碼的點陣圖片。", status: 415 as const };
    }
    if (info.width <= 0 || info.height <= 0 || info.width * info.height > MAX_IMAGE_PIXELS) {
      return { error: "圖片尺寸過大。", status: 413 as const };
    }

    const format = imageOutputFormats[file.type];
    if (!format) return { error: "圖片格式不受支援。", status: 415 as const };

    // Images input/output forces a real decode and re-encode before R2 storage.
    // Keep the original supported format so existing public URLs remain stable.
    const transformed = await images.input(file.stream()).output({
      format,
      ...(file.type === "image/gif" ? { anim: true } : {}),
    });
    return {
      body: transformed.image(),
      contentType: transformed.contentType(),
      extension: {
        "image/avif": "avif",
        "image/gif": "gif",
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
      }[file.type] || "bin",
    };
  } catch (error) {
    console.error("Image decode or re-encode failed", error instanceof Error ? error.message : String(error));
    return { error: "圖片內容無法驗證或重新編碼。", status: 415 as const };
  }
};

export default {
  async scheduled(_controller, env, ctx): Promise<void> {
    ctx.waitUntil(cleanupScheduledData(env).catch(error => {
      console.error("Scheduled data cleanup failed", error instanceof Error ? error.message : error);
    }));
  },

  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.protocol === "http:" && url.hostname.endsWith(".workers.dev")) {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: responseHeaders(request) });
    }

    if (!csrfRequestAllowed(request)) {
      return json(request, { error: "請求來源未通過安全驗證，請重新整理頁面後再試。" }, 403);
    }

    try {
      const decodedPathname = decodeURI(url.pathname);

      // Keep old asset URLs working while ensuring the image bytes come from R2.
      if ((request.method === "GET" || request.method === "HEAD") && decodedPathname.startsWith("/assets/images/")) {
        const r2Url = new URL(request.url);
        r2Url.pathname = `/images/${decodedPathname.slice("/assets/images/".length)}`;
        return imageResponse(new Request(r2Url, request), env);
      }

      if (url.pathname === "/health" && request.method === "GET") {
        const result = await env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>();
        return json(request, { ok: result?.ok === 1, database: "connected" });
      }

      if (url.pathname === "/api/auth/line/start" && request.method === "GET") {
        const config = lineLoginConfig(env);
        const returnTo = safeAccountReturnPath(url.searchParams.get("return"));
        if (!config.channelId || !config.channelSecret || !config.callbackUrl) {
          return Response.redirect(lineLoginPageUrl(config.siteOrigin, returnTo, "LINE_LOGIN_NOT_CONFIGURED"), 302);
        }

        const state = randomToken();
        const nonce = randomToken();
        await env.DB.prepare("DELETE FROM line_login_states WHERE created_at < datetime('now', '-10 minutes')").run();
        await env.DB.prepare(`
          INSERT INTO line_login_states (state, nonce, return_to)
          VALUES (?1, ?2, ?3)
        `).bind(state, nonce, returnTo).run();

        const authorizationUrl = new URL("/oauth2/v2.1/authorize", LINE_LOGIN_AUTHORIZE_ORIGIN);
        authorizationUrl.search = new URLSearchParams({
          response_type: "code",
          client_id: config.channelId,
          redirect_uri: config.callbackUrl,
          state,
          scope: config.scope,
          nonce,
          bot_prompt: "aggressive",
        }).toString();
        return new Response(null, {
          status: 302,
          headers: {
            Location: authorizationUrl.toString(),
            "Cache-Control": "no-store, max-age=0",
            "Set-Cookie": lineStateCookieHeader(request, state),
          },
        });
      }

      if (url.pathname === "/api/auth/line/callback" && request.method === "GET") {
        const config = lineLoginConfig(env);
        const state = String(url.searchParams.get("state") || "").trim();
        const stateCookie = getCookie(request, LINE_STATE_COOKIE);
        const stateRow = state
          && stateCookie
          && secureStringEqual(state, stateCookie)
          ? await env.DB.prepare(`
              SELECT state, nonce, return_to
              FROM line_login_states
              WHERE state = ?1 AND created_at >= datetime('now', '-10 minutes')
              LIMIT 1
            `).bind(state).first<{ state: string; nonce: string; return_to: string }>()
          : null;
        if (!stateRow) return Response.redirect(lineLoginPageUrl(config.siteOrigin, "/customer/admin/backup/", "LINE_LOGIN_STATE_INVALID"), 302);
        await env.DB.prepare("DELETE FROM line_login_states WHERE state = ?1").bind(state).run();

        if (url.searchParams.get("error")) {
          return Response.redirect(lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_CANCELLED"), 302);
        }
        if (!config.channelId || !config.channelSecret || !config.callbackUrl) {
          return Response.redirect(lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_NOT_CONFIGURED"), 302);
        }

        const code = String(url.searchParams.get("code") || "").trim();
        if (!code) return Response.redirect(lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_CODE_INVALID"), 302);

        const tokenResponse = await fetch(`${LINE_LOGIN_API_ORIGIN}/oauth2/v2.1/token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: `Basic ${btoa(`${config.channelId}:${config.channelSecret}`)}`,
          },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: config.callbackUrl,
          }),
        });
        const tokenPayload = await tokenResponse.json().catch(() => ({})) as Record<string, unknown>;
        const idToken = String(tokenPayload.id_token || "").trim();
        if (!tokenResponse.ok || !idToken) {
          console.error("LINE Login token exchange failed", {
            status: tokenResponse.status,
            error: String(tokenPayload.error || "unknown"),
            description: String(tokenPayload.error_description || "unknown"),
          });
          return Response.redirect(lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_TOKEN_INVALID"), 302);
        }

        const verifyResponse = await fetch(`${LINE_LOGIN_API_ORIGIN}/oauth2/v2.1/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ id_token: idToken, client_id: config.channelId, nonce: stateRow.nonce }),
        });
        const claims = await verifyResponse.json().catch(() => ({})) as Record<string, unknown>;
        const lineUserId = String(claims.sub || "").trim();
        const expiresAt = Number(claims.exp || 0);
        const validClaims = verifyResponse.ok
          && claims.iss === "https://access.line.me"
          && claims.aud === config.channelId
          && lineUserId
          && expiresAt > Math.floor(Date.now() / 1000)
          && claims.nonce === stateRow.nonce;
        if (!validClaims) {
          console.error("LINE Login ID token verification failed", verifyResponse.status);
          return Response.redirect(lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_ID_TOKEN_INVALID"), 302);
        }

        // The access token carries the LINE profile permission. Sync the
        // current display name, avatar and status message on every login.
        const profileResponse = await fetch(`${LINE_LOGIN_API_ORIGIN}/v2/profile`, {
          headers: { Authorization: `Bearer ${String(tokenPayload.access_token || "")}` },
        });
        const profile = await profileResponse.json().catch(() => ({})) as Record<string, unknown>;
        const profileUserId = String(profile.userId || "").trim();
        const profileMatchesToken = !profileUserId || profileUserId === lineUserId;
        const lineDisplayName = profileMatchesToken
          ? String(profile.displayName || claims.name || "").trim().slice(0, 100)
          : String(claims.name || "").trim().slice(0, 100);
        const rawPictureUrl = profileMatchesToken ? String(profile.pictureUrl || claims.picture || "").trim() : String(claims.picture || "").trim();
        const linePictureUrl = /^https:\/\//i.test(rawPictureUrl) ? rawPictureUrl.slice(0, 2000) : "";
        const lineStatusMessage = profileMatchesToken ? String(profile.statusMessage || "").trim().slice(0, 500) : "";
        const profilePlusAddress = claims.address && typeof claims.address === "object" && !Array.isArray(claims.address)
          ? claims.address as Record<string, unknown>
          : {};
        const profilePlusName = [claims.family_name, claims.given_name]
          .map(value => String(value || "").trim())
          .filter(Boolean)
          .join("")
          .slice(0, 100);
        const lineMemberName = profilePlusName || lineDisplayName || "LINE 會員";
        const linePhone = String(claims.phone_number || "").trim().slice(0, 50);
        const lineZip = String(profilePlusAddress.postal_code || "").trim().slice(0, 20);
        const lineCity = [profilePlusAddress.region, profilePlusAddress.locality]
          .map(value => String(value || "").trim())
          .filter(Boolean)
          .join("，")
          .slice(0, 100);
        const lineAddress = String(profilePlusAddress.street_address || "").trim().replace(/\n/g, " ").slice(0, 500);
        const hasProfilePlusAddress = Boolean(linePhone || lineZip || lineCity || lineAddress);

        let user = await env.DB.prepare(`
          SELECT id, name, email, phone, line_user_id, line_display_name, line_picture_url, line_status_message, role, password_salt, password_hash
          FROM users WHERE line_user_id = ?1 LIMIT 1
        `).bind(lineUserId).first<UserRow>();
        if (!user) {
          const lineEmail = String(claims.email || "").trim().toLowerCase();
          const syntheticEmail = `line_${lineUserId}@line.local`;
          const email = /^\S+@\S+\.\S+$/.test(lineEmail)
            && !(await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ?1 LIMIT 1").bind(lineEmail).first<{ id: number }>())
            ? lineEmail
            : syntheticEmail;
          const name = lineMemberName;
          const inserted = await env.DB.prepare(`
            INSERT INTO users (name, email, phone, password_salt, password_hash, line_user_id, line_display_name, line_picture_url, line_status_message)
            VALUES (?1, ?2, ?3, NULL, NULL, ?4, ?5, ?6, ?7)
          `).bind(name, email, linePhone, lineUserId, lineDisplayName || name, linePictureUrl, lineStatusMessage).run();
          user = await env.DB.prepare(`
            SELECT id, name, email, phone, line_user_id, line_display_name, line_picture_url, line_status_message, role, password_salt, password_hash
            FROM users WHERE id = ?1 LIMIT 1
          `).bind(inserted.meta.last_row_id).first<UserRow>();
        } else {
          await env.DB.prepare(`
            UPDATE users
            SET name = CASE WHEN ?1 != '' THEN ?1 ELSE name END,
                phone = CASE WHEN ?2 != '' THEN ?2 ELSE phone END,
                line_display_name = ?3,
                line_picture_url = ?4,
                line_status_message = ?5,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?6
          `).bind(lineMemberName, linePhone, lineDisplayName || lineMemberName, linePictureUrl, lineStatusMessage, user.id).run();
          user = await env.DB.prepare(`
            SELECT id, name, email, phone, line_user_id, line_display_name, line_picture_url, line_status_message, role, password_salt, password_hash
            FROM users WHERE id = ?1 LIMIT 1
          `).bind(user.id).first<UserRow>();
        }
        if (!user) return Response.redirect(lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_ACCOUNT_FAILED"), 302);
        if (isPrivilegedRole(user.role)) {
          const response = new Response(null, {
            status: 302,
            headers: {
              Location: lineLoginPageUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "LINE_LOGIN_ADMIN_MFA_REQUIRED"),
              "Cache-Control": "no-store, max-age=0",
            },
          });
          response.headers.append("Set-Cookie", clearLineStateCookieHeader(request));
          return response;
        }

        if (hasProfilePlusAddress) {
          const existingAddress = await env.DB.prepare("SELECT id FROM user_addresses WHERE user_id = ?1 ORDER BY is_default DESC, id ASC LIMIT 1").bind(user.id).first<{ id: number }>();
          if (existingAddress) {
            await env.DB.prepare(`
              UPDATE user_addresses
              SET full_name = CASE WHEN ?1 != '' THEN ?1 ELSE full_name END,
                  phone = CASE WHEN ?2 != '' THEN ?2 ELSE phone END,
                  address = CASE WHEN ?3 != '' THEN ?3 ELSE address END,
                  city = CASE WHEN ?4 != '' THEN ?4 ELSE city END,
                  zip = CASE WHEN ?5 != '' THEN ?5 ELSE zip END,
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ?6
            `).bind(lineMemberName, linePhone, lineAddress, lineCity, lineZip, existingAddress.id).run();
          } else {
            await env.DB.prepare(`
              INSERT INTO user_addresses (user_id, label, full_name, phone, address, city, zip)
              VALUES (?1, 'default', ?2, ?3, ?4, ?5, ?6)
            `).bind(user.id, lineMemberName, linePhone, lineAddress, lineCity, lineZip).run();
          }
        }

        const sessionToken = randomToken();
        await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?1, ?2, ?3)").bind(await hashSessionToken(sessionToken), user.id, sessionExpiresAt(user.role)).run();
        const redirectUrl = lineLoginResultUrl(config.siteOrigin, safeAccountReturnPath(stateRow.return_to), "line_success", "1");
        const headers = new Headers({ Location: redirectUrl, "Cache-Control": "no-store, max-age=0" });
        headers.append("Set-Cookie", clearLineStateCookieHeader(request));
        headers.append("Set-Cookie", sessionCookieHeader(request, sessionToken, user.role));
        return new Response(null, { status: 302, headers });
      }

      if (url.pathname.startsWith("/api/products/") && request.method === "GET") {
        let lookup = "";
        try {
          lookup = decodeURIComponent(url.pathname.slice("/api/products/".length)).replace(/\/+$/, "");
        } catch {
          return noStoreJson(request, { error: "商品路徑無效。" }, 400);
        }
        const row = await findProduct(env, lookup);
        if (!row) return noStoreJson(request, { error: "找不到此商品，可能已下架。" }, 404);
        return noStoreJson(request, { product: productFromRow(row) });
      }

      if (url.pathname === "/api/products" && request.method === "GET") {
        const category = String(url.searchParams.get("category") || "").trim();
        const pagination = readPagination(url, 100);
        const totalStatement = category
          ? "SELECT COUNT(*) AS count FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.is_active = 1 AND (c.name = ?1 OR c.slug = ?1)"
          : "SELECT COUNT(*) AS count FROM products p WHERE p.is_active = 1";
        const total = category
          ? await env.DB.prepare(totalStatement).bind(category).first<{ count: number }>()
          : await env.DB.prepare(totalStatement).first<{ count: number }>();
        const statement = `${productSelect}
          LEFT JOIN categories c ON c.id = p.category_id
          WHERE p.is_active = 1${category ? " AND (c.name = ?1 OR c.slug = ?1)" : ""}
          ORDER BY p.id DESC LIMIT ?${category ? "2" : "1"} OFFSET ?${category ? "3" : "2"}`;
        const result = category
          ? await env.DB.prepare(statement).bind(category, pagination.pageSize, pagination.offset).all<ProductRow>()
          : await env.DB.prepare(statement).bind(pagination.pageSize, pagination.offset).all<ProductRow>();
        const totalCount = Number(total?.count || 0);
        return noStoreJson(request, {
          products: result.results.map(productFromRow),
          pagination: {
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: totalCount,
            totalPages: Math.ceil(totalCount / pagination.pageSize),
          },
        });
      }

      if (url.pathname === "/api/news" && request.method === "GET") {
        const id = url.searchParams.get("id");
        if (id) {
          const result = await env.DB.prepare(`
            SELECT * FROM news
            WHERE is_published = 1
              AND (publish_at IS NULL OR datetime(replace(publish_at, 'T', ' ')) <= CURRENT_TIMESTAMP)
              AND (id = ?1 OR slug = ?1)
            LIMIT 1
          `).bind(id).all<Record<string, unknown>>();
          return json(request, { news: result.results.map(newsFromRow) });
        }
        const pagination = readPagination(url, 100);
        const publishedWhere = "WHERE is_published = 1 AND (publish_at IS NULL OR datetime(replace(publish_at, 'T', ' ')) <= CURRENT_TIMESTAMP)";
        const total = await env.DB.prepare(`SELECT COUNT(*) AS count FROM news ${publishedWhere}`).first<{ count: number }>();
        const result = await env.DB.prepare(`SELECT * FROM news ${publishedWhere} ORDER BY COALESCE(publish_at, created_at) DESC LIMIT ?1 OFFSET ?2`)
          .bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
        const totalCount = Number(total?.count || 0);
        return json(request, {
          news: result.results.map(newsFromRow),
          pagination: {
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: totalCount,
            totalPages: Math.ceil(totalCount / pagination.pageSize),
          },
        });
      }

      if (url.pathname === "/api/contact" && request.method === "POST") {
        const body = await parseBody(request);
        const sessionUser = await getSessionUser(env, request);
        if (!emailInternalToken(env)) return json(request, { error: "寄信服務尚未完成安全設定。" }, 503);
        if (!(await allowRateLimit(env, request, "contact", 5, 15 * 60))) {
          return json(request, { error: "送出次數過多，請稍後再試。" }, 429);
        }
        const name = strictTextFromBody(body, "name", undefined, 120, true);
        const email = strictEmailInput(strictTextFromBody(body, "email", sessionUser?.email || "", 254, true));
        const phone = strictTextFromBody(body, "phone", undefined, 50);
        const subject = strictTextFromBody(body, "subject", "外燴詢價", 200, true);
        const messageValue = Object.prototype.hasOwnProperty.call(body, "message") ? body.message : body.requests;
        const message = strictTextInput(messageValue, 10000, true);
        if (!name || !email || phone === null || !subject || !message) return json(request, { error: "請填寫有效的姓名、Email、電話與需求內容。" }, 400);
        await env.DB.prepare(`
          INSERT INTO engagement_records (record_type, payload_json)
          VALUES ('message', ?1)
        `).bind(JSON.stringify({ name, email, phone, subject, message })).run();
        const emailController = new AbortController();
        const emailTimeout = setTimeout(() => emailController.abort(), 5000);
        const notification = await fetch(VERCEL_EMAIL_ENDPOINT, {
          method: "POST",
          headers: emailRequestHeaders(env),
          body: JSON.stringify({ type: "contact", name, email, phone, subject, message }),
          signal: emailController.signal,
        }).catch(error => {
          console.error("Vercel email notification failed", error instanceof Error ? error.message : error);
          return null;
        }).finally(() => clearTimeout(emailTimeout));
        if (notification && !notification.ok) {
          console.error("Vercel email notification returned", notification.status);
        }
        return json(request, {
          message: "訊息已送出，我們會盡快與您聯絡。",
          record: { name, email, phone, subject, message },
          email: { status: notification?.ok ? "sent" : "pending" },
          ok: true,
        }, 201);
      }

      if (url.pathname === "/api/reservations" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "reservation", 5, 15 * 60))) {
          return noStoreJson(request, { error: "預約送出次數過多，請稍後再試。" }, 429);
        }
        const sessionUser = await getSessionUser(env, request);
        const name = strictTextFromBody(body, "name", undefined, 120, true);
        const phone = strictTextFromBody(body, "phone", undefined, 50, true);
        const email = strictEmailInput(strictTextFromBody(body, "email", sessionUser?.email || "", 254, true));
        const date = strictDateInput(body.date);
        const time = strictTimeInput(body.time);
        const guests = strictIntegerInput(body.guests, 1, 100, true);
        const requestValue = Object.prototype.hasOwnProperty.call(body, "requests") ? body.requests : body.specialRequests;
        const requests = strictTextInput(requestValue, 2000, false);
        if (!name || !phone || !email || !date || !time || guests === null || guests === undefined || requests === null) return json(request, { error: "請填寫有效的預約姓名、電話、Email、日期、時間與人數。" }, 400);
        await env.DB.prepare("INSERT INTO engagement_records (record_type, payload_json) VALUES ('reservation', ?1)")
          .bind(JSON.stringify({ name, phone, email, guests, date, time, requests })).run();
        return json(request, { reservation: { name, phone, email, guests, date, time, requests }, ok: true }, 201);
      }

      if (url.pathname === "/api/newsletter" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "newsletter", 5, 60 * 60))) {
          return noStoreJson(request, { error: "訂閱送出次數過多，請稍後再試。" }, 429);
        }
        const sessionUser = await getSessionUser(env, request);
        const email = strictEmailInput(strictTextFromBody(body, "email", sessionUser?.email || "", 254, true));
        if (!email) return json(request, { error: "請填寫有效的 Email。" }, 400);
        await env.DB.prepare("INSERT INTO engagement_records (record_type, payload_json) VALUES ('subscriber', ?1)")
          .bind(JSON.stringify({ email, status: "active" })).run();
        return json(request, { subscriber: { email, status: "active" }, ok: true }, 201);
      }

      if (url.pathname === "/api/search" && (request.method === "GET" || request.method === "POST")) {
        if (!(await allowRateLimit(env, request, "search", 120, 60))) {
          return noStoreJson(request, { error: "搜尋次數過多，請稍後再試。" }, 429);
        }
        const body = request.method === "POST" ? await parseBody(request) : {};
        const query = textField(request.method === "POST" ? body.query || body.q || "" : url.searchParams.get("q") || "", 120);
        if (!query) return json(request, { query: "", products: [] });
        const like = `%${query}%`;
        const result = await env.DB.prepare(`${productSelect}
          LEFT JOIN categories c ON c.id = p.category_id
          WHERE p.is_active = 1 AND (p.name LIKE ?1 OR p.description LIKE ?1 OR c.name LIKE ?1)
          ORDER BY p.id DESC LIMIT 50`).bind(like).all<ProductRow>();
        await env.DB.prepare("INSERT INTO engagement_records (record_type, payload_json) VALUES ('search', ?1)")
          .bind(JSON.stringify({ query, resultCount: result.results.length })).run();
        return json(request, { query, products: result.results.map(productFromRow) });
      }

      if (url.pathname.startsWith("/api/admin/")) {
        const admin = await getSessionUser(env, request);
        const permission = adminPermissionForRequest(url.pathname, request.method);
        if (!admin || !hasAdminPermission(admin, permission)) {
          return json(request, { error: "需要管理員權限。" }, 403);
        }
        await recordAdminAudit(env, request, admin).catch(error => {
          console.error("Admin audit log write failed", error instanceof Error ? error.message : String(error));
        });

        if (url.pathname === "/api/admin/staff-applications") {
          if (String(admin.role || "").toLowerCase() !== "admin") return noStoreJson(request, { error: "僅管理員可審核員工申請。" }, 403);
          if (request.method === "GET") {
            const result = await env.DB.prepare("SELECT id, name, email, phone, status, created_at AS createdAt FROM staff_applications ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 200").all();
            return noStoreJson(request, { applications: result.results });
          }
          if (request.method === "POST") {
            const body = await parseBody(request);
            const id = strictNumberInput(body.id, 1, 2147483647, true);
            const decision = strictTextInput(body.decision, 20);
            if (!id || !["approve", "reject"].includes(decision || "")) return noStoreJson(request, { error: "審核資料格式錯誤。" }, 400);
            const application = await env.DB.prepare("SELECT id, name, email, phone, password_salt, password_hash FROM staff_applications WHERE id = ?1 AND status = 'pending'").bind(id).first<{id:number;name:string;email:string;phone:string;password_salt:string;password_hash:string}>();
            if (!application) return noStoreJson(request, { error: "申請不存在或已處理。" }, 404);
            if (decision === "reject") {
              await env.DB.prepare("UPDATE staff_applications SET status = 'rejected', reviewed_by = ?1, reviewed_at = CURRENT_TIMESTAMP, password_salt = NULL, password_hash = NULL WHERE id = ?2 AND status = 'pending'").bind(admin.id, id).run();
              return noStoreJson(request, { ok: true });
            }
            const role = strictTextInput(body.role, 40);
            if (!role || !["viewer", "support", "content_manager", "order_manager", "marketing_manager"].includes(role)) return noStoreJson(request, { error: "請指定有效的員工職務。" }, 400);
            if (await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ?1 LIMIT 1").bind(application.email).first()) return noStoreJson(request, { error: "此信箱已有帳號，無法核准。" }, 409);
            const inserted = await env.DB.prepare("INSERT INTO users (name, email, phone, role, password_salt, password_hash, email_verified_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL)").bind(application.name, application.email, application.phone, role, application.password_salt, application.password_hash).run();
            const userId = Number(inserted.meta.last_row_id);
            const changed = await env.DB.prepare("UPDATE staff_applications SET status = 'approved', reviewed_by = ?1, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?2 AND status = 'pending'").bind(admin.id, id).run();
            if (!changed.meta.changes) {
              await env.DB.prepare("DELETE FROM users WHERE id = ?1").bind(userId).run();
              return noStoreJson(request, { error: "申請已由其他管理員處理。" }, 409);
            }
            await env.DB.prepare("UPDATE staff_applications SET password_salt = NULL, password_hash = NULL WHERE id = ?1").bind(id).run();
            const token = await issueAccountToken(env, userId, "verify_email", application.email);
            const delivered = await sendAccountEmail(env, "verify_email", application.email, token, true);
            return noStoreJson(request, { ok: true, message: delivered ? "已核准並寄出信箱驗證連結。" : "已核准；驗證信寄送失敗，請管理員稍後協助重寄。" }, 202);
          }
        }

        if (url.pathname === "/api/admin/pickup-closures") {
          if (request.method === "GET") {
            const result = await env.DB.prepare("SELECT closed_date AS date, reason FROM pickup_closures WHERE closed_date >= date('now') ORDER BY closed_date LIMIT 400").all();
            return noStoreJson(request, { closures: result.results });
          }
          if (request.method === "POST") {
            const body = await parseBody(request);
            const start = strictDateInput(body.startDate);
            const end = strictDateInput(body.endDate);
            const reason = strictTextInput(body.reason, 200) || "員工休假";
            if (!start || !end || start > end) return noStoreJson(request, { error: "請選擇有效的休假日期範圍。" }, 400);
            const first = Date.parse(`${start}T00:00:00Z`);
            const last = Date.parse(`${end}T00:00:00Z`);
            const days = Math.floor((last - first) / 86400000) + 1;
            if (days > 366) return noStoreJson(request, { error: "單次最多設定 366 天。" }, 400);
            await env.DB.batch(Array.from({ length: days }, (_, offset) => {
              const date = new Date(first + offset * 86400000).toISOString().slice(0, 10);
              return env.DB.prepare("INSERT INTO pickup_closures (closed_date, reason, created_by) VALUES (?1, ?2, ?3) ON CONFLICT(closed_date) DO UPDATE SET reason = excluded.reason, created_by = excluded.created_by, updated_at = CURRENT_TIMESTAMP").bind(date, reason, admin.id);
            }));
            return noStoreJson(request, { ok: true, count: days });
          }
          if (request.method === "DELETE") {
            const date = strictDateInput((await parseBody(request)).date);
            if (!date) return noStoreJson(request, { error: "日期格式無效。" }, 400);
            await env.DB.prepare("DELETE FROM pickup_closures WHERE closed_date = ?1").bind(date).run();
            return noStoreJson(request, { ok: true });
          }
        }

        if (url.pathname === "/api/admin/points/rules" && request.method === "GET") {
          const rule = await readMemberPointRule(env);
          const totals = await env.DB.prepare(`
            SELECT COALESCE(SUM(points), 0) AS points,
                   COUNT(*) AS transactionCount,
                   COUNT(DISTINCT user_id) AS memberCount
            FROM member_point_transactions
          `).first<{ points: number; transactionCount: number; memberCount: number }>();
          const transactions = await env.DB.prepare(`
            SELECT t.id, t.points, t.description, t.source_type AS sourceType,
                   t.source_id AS sourceId, t.created_at AS createdAt,
                   u.name AS memberName, u.email AS memberEmail
            FROM member_point_transactions t
            INNER JOIN users u ON u.id = t.user_id
            ORDER BY t.created_at DESC, t.id DESC
            LIMIT 100
          `).all<Record<string, unknown>>();
          return json(request, {
            rule: publicMemberPointRule(rule),
            summary: {
              points: Number(totals?.points || 0),
              transactionCount: Number(totals?.transactionCount || 0),
              memberCount: Number(totals?.memberCount || 0),
            },
            transactions: transactions.results.map(transaction => ({
              ...transaction,
              points: Number(transaction.points || 0),
              createdAt: utcDateString(transaction.createdAt),
            })),
          });
        }

        if (url.pathname === "/api/admin/points/rules" && request.method === "PUT") {
          const body = await parseBody(request);
          const integer = (value: unknown, fallback: number, minimum: number) => {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? Math.max(minimum, Math.min(1000000, Math.round(parsed))) : fallback;
          };
          const enabled = body.enabled === true ? 1 : 0;
          const spendAmount = integer(body.spendAmount, 100, 1);
          const earnPoints = integer(body.earnPoints, 1, 0);
          const minimumOrderAmount = integer(body.minimumOrderAmount, 0, 0);
          const redeemPoints = integer(body.redeemPoints, 1, 1);
          const redeemAmount = integer(body.redeemAmount, 1, 0);
          const description = strictTextInput(body.description === undefined ? "訂單完成後依規則發放紅利點數。" : body.description, 500, true);
          if (!description) return json(request, { error: "紅利規則說明格式錯誤。" }, 400);
          await env.DB.prepare(`
            INSERT INTO member_point_rules
              (id, enabled, spend_amount, earn_points, minimum_order_amount,
               redeem_points, redeem_amount, description, updated_at)
            VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET
              enabled = excluded.enabled,
              spend_amount = excluded.spend_amount,
              earn_points = excluded.earn_points,
              minimum_order_amount = excluded.minimum_order_amount,
              redeem_points = excluded.redeem_points,
              redeem_amount = excluded.redeem_amount,
              description = excluded.description,
              updated_at = CURRENT_TIMESTAMP
          `).bind(enabled, spendAmount, earnPoints, minimumOrderAmount, redeemPoints, redeemAmount, description).run();
          const rule = await readMemberPointRule(env);
          return json(request, { rule: publicMemberPointRule(rule) });
        }

        if (url.pathname === "/api/admin/images" && request.method === "POST") {
          const declaredLength = Number(request.headers.get("content-length") || 0);
          const contentType = request.headers.get("content-type") || "";
          if (!/^multipart\/form-data;\s*boundary=/i.test(contentType)) {
            return json(request, { error: "圖片上傳格式無效。" }, 415);
          }
          if (!Number.isSafeInteger(declaredLength) || declaredLength <= 0) {
            return json(request, { error: "圖片上傳需要提供內容長度。" }, 411);
          }
          if (declaredLength > MAX_MULTIPART_BODY_BYTES) {
            return json(request, { error: "圖片上傳總容量不可超過 16 MB。" }, 413);
          }
          const requestBytes = await readLimitedRequestBytes(request, MAX_MULTIPART_BODY_BYTES);
          const form = await new Request(request.url, {
            method: "POST",
            headers: { "content-type": contentType },
            body: requestBytes,
          }).formData();
          const files = form.getAll("image").filter((value): value is File => value instanceof File && value.size > 0);
          if (!files.length) {
            return json(request, { error: "請選擇圖片檔案。" }, 400);
          }
          if (files.length > MAX_IMAGE_FILES || files.reduce((total, file) => total + file.size, 0) > MAX_IMAGE_UPLOAD_BYTES) {
            return json(request, { error: "圖片上傳最多 10 張，總容量不可超過 16 MB。" }, 413);
          }
          const requestedFolder = form.get("folder");
          const folder = typeof requestedFolder === "string"
            ? requestedFolder.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "news"
            : "news";
          const uploaded = [];
          for (const file of files) {
            if (!imageOutputFormats[file.type]) return json(request, { error: "僅支援 JPG、PNG、WebP、GIF 或 AVIF 圖片。" }, 415);
            if (file.size > 8 * 1024 * 1024) return json(request, { error: "單張圖片不可超過 8 MB。" }, 413);
            if (!(await imageSignatureMatches(file))) return json(request, { error: "圖片內容與檔案類型不符。" }, 415);
            const processed = await reencodeImageForStorage(env, file);
            if ("error" in processed) return json(request, { error: processed.error }, processed.status);
            const key = `${folder}/${Date.now()}-${crypto.randomUUID()}.${processed.extension}`;
            await env.BUCKET.put(`images/${key}`, processed.body, {
              httpMetadata: { contentType: processed.contentType, cacheControl: "public, max-age=31536000, immutable" },
            });
            uploaded.push(`/images/${key}`);
          }
          return json(request, { image: uploaded[0], images: uploaded }, 201);
        }

        if (url.pathname === "/api/admin/categories" && request.method === "GET") {
          const result = await env.DB.prepare(`
            SELECT c.id, c.name, c.slug
            FROM categories c
            INNER JOIN products p ON p.category_id = c.id AND p.is_active = 1
            GROUP BY c.id, c.name, c.slug
            ORDER BY c.id
          `).all<{ id: number; name: string; slug: string }>();
          return json(request, { categories: result.results });
        }

        if (url.pathname === "/api/admin/products" && request.method === "GET") {
          const pagination = readPagination(url, 100);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM products WHERE COALESCE(json_extract(metadata_json, '$.mergedInto'), '') = ''").first<{ count: number }>();
          const result = await env.DB.prepare(`${productSelect}
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE COALESCE(json_extract(p.metadata_json, '$.mergedInto'), '') = ''
            ORDER BY p.id DESC LIMIT ?1 OFFSET ?2`).bind(pagination.pageSize, pagination.offset).all<ProductRow>();
          return json(request, {
            products: result.results.map(adminProductFromRow),
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/products" && (request.method === "POST" || request.method === "PATCH")) {
          const body = await parseBody(request);
          const lookup = strictTextInput(body.id, 100, true);
          if (!lookup) return json(request, { error: "商品識別碼格式無效。" }, 400);
          const existing = request.method === "PATCH"
            ? await env.DB.prepare(`${productSelect} LEFT JOIN categories c ON c.id = p.category_id WHERE p.slug = ?1 OR CAST(p.id AS TEXT) = ?1 LIMIT 1`).bind(lookup).first<ProductRow>()
            : null;
          if (request.method === "PATCH" && !existing) return json(request, { error: "找不到商品。" }, 404);
          if (request.method === "PATCH" && Object.keys(body).every((key) => ["id", "quantity"].includes(key)) && Object.hasOwn(body, "quantity")) {
            const stock = strictNumberInput(body.quantity, 0, 1000000, true);
            if (stock === null) return json(request, { error: "庫存數量必須是 0 至 1,000,000 的整數。" }, 400);
            await env.DB.prepare("UPDATE products SET stock = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2").bind(stock, existing?.db_id).run();
            const updated = await env.DB.prepare(`${productSelect} LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?1`).bind(existing?.db_id).first<ProductRow>();
            return json(request, { product: updated ? adminProductFromRow(updated) : null });
          }
          const existingMetadata = parseJson<Record<string, unknown>>(existing?.metadata_json, {});
          const existingVariants = existingMetadata.variants && typeof existingMetadata.variants === "object" && !Array.isArray(existingMetadata.variants)
            ? existingMetadata.variants as Record<string, unknown>
            : {};
          const submittedVariants = body.variants && typeof body.variants === "object" && !Array.isArray(body.variants)
            ? body.variants as Record<string, unknown>
            : {};
          const existingPriceTypes = existingVariants.priceTypes && typeof existingVariants.priceTypes === "object" && !Array.isArray(existingVariants.priceTypes)
            ? existingVariants.priceTypes as Record<string, unknown>
            : {};
          const submittedPriceTypes = submittedVariants.priceTypes && typeof submittedVariants.priceTypes === "object" && !Array.isArray(submittedVariants.priceTypes)
            ? submittedVariants.priceTypes as Record<string, unknown>
            : {};
          const title = strictTextInput(body.title ?? existing?.title ?? "", 200, true);
          const categoryName = strictTextInput(body.cat ?? existing?.category ?? "未分類", 100, true);
          const price = strictNumberInput(body.priceValue ?? body.price ?? submittedPriceTypes["特價"] ?? existing?.price ?? 0, 0, 100000000, true);
          const originalPrice = strictNumberInput(
            body.originalPrice
              ?? body.priceOriginal
              ?? submittedPriceTypes["原價"]
              ?? existingMetadata.originalPrice
              ?? existingMetadata.priceOriginal
              ?? existingPriceTypes["原價"]
              ?? (existing?.slug ? TOP_HOUSE_ORIGINAL_PRICE_BY_ID[existing.slug] : undefined)
              ?? price,
            0,
            100000000,
            true,
          );
          const stock = strictNumberInput(body.quantity ?? existing?.stock ?? 0, 0, 1000000, true);
          const published = body.published !== undefined
            ? body.published !== false
            : request.method === "POST"
              ? true
              : existing?.is_active === 1;
          const description = strictTextInput(body.desc ?? existing?.description ?? existingMetadata.desc ?? existingMetadata.description ?? "", 10000);
          const size = strictTextInput(body.size ?? body.spec ?? existingMetadata.size ?? existingMetadata.productSize ?? existingMetadata.spec ?? "", 500);
          const storage = strictTextInput(body.storage ?? body.storageMethod ?? existingMetadata.storage ?? existingMetadata.storageMethod ?? "", 500);
          const other = strictTextInput(body.other ?? body.otherNotes ?? existingMetadata.other ?? existingMetadata.otherNotes ?? "", 2000);
          const dietary = body.dietary === undefined
            ? normalizeDietary(existingMetadata.dietary ?? existingMetadata.dietaryLabel)
            : normalizeDietary(body.dietary);
          if (!title || !categoryName || description === null || size === null || storage === null || other === null) return json(request, { error: "商品文字欄位格式錯誤或超過長度限制。" }, 400);
          if (price === null || originalPrice === null || stock === null) return json(request, { error: "售價或庫存格式錯誤。" }, 400);

          let category = await env.DB.prepare("SELECT id FROM categories WHERE name = ?1 OR slug = ?1 LIMIT 1").bind(categoryName).first<{ id: number }>();
          if (!category) {
            const insertedCategory = await env.DB.prepare("INSERT INTO categories (name, slug) VALUES (?1, ?2)").bind(categoryName, slugify(categoryName)).run();
            category = { id: Number(insertedCategory.meta.last_row_id) };
          }
          const existingImageValues = [existing?.image_key, ...parseJson<unknown[]>(existing?.gallery_json, [])];
          const imageKeys = body.images !== undefined
            ? imageKeysFromValues(body.images)
            : request.method === "PATCH"
              ? imageKeysFromValues([body.img ?? existing?.image_key, ...existingImageValues])
              : imageKeysFromValues(body.img ?? existingMetadata.img ?? existing?.image_key ?? "");
          const imageKey = imageKeys[0] || "";
          const imageValue = imageKey ? `/images/${imageKey}` : String(body.img ?? existingMetadata.img ?? "").trim();
          const metadata = JSON.stringify({
            ...existingMetadata,
            sku: strictTextInput(body.sku ?? existingMetadata.sku ?? "", 100) || "",
            spec: size,
            size,
            storage,
            other,
            dietary,
            day: strictTextInput(body.day ?? existingMetadata.day ?? "5", 20) || "5",
            img: imageValue,
            priceValue: price,
            originalPrice,
            thumbnail: normalizeThumbnailSettings(body.thumbnail ?? existingMetadata.thumbnail),
            ...(body.variants !== undefined ? { variants: body.variants } : {}),
          });

          if (request.method === "POST") {
            let slug = slugify(title);
            const duplicate = await env.DB.prepare("SELECT id FROM products WHERE slug = ?1 OR name = ?2 LIMIT 1").bind(slug, title).first<{ id: number }>();
            if (duplicate) slug = `${slug}-${Date.now().toString(36)}`;
            const result = await env.DB.prepare(`
              INSERT INTO products (category_id, name, slug, description, price, stock, image_key, is_active, metadata_json)
              VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            `).bind(category.id, title, slug, description, price, stock, imageKey, published ? 1 : 0, metadata).run();
            const productId = Number(result.meta.last_row_id);
            await replaceProductImages(env, productId, imageKeys);
            const row = await env.DB.prepare(`${productSelect} LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?1`).bind(productId).first<ProductRow>();
            const product = row ? adminProductFromRow(row) : null;
            return json(request, {
              product,
              pageUrl: product?.url || null,
              pageTemplate: "product-detail",
            }, 201);
          }

          await env.DB.prepare(`
            UPDATE products SET category_id = ?1, name = ?2, description = ?3, price = ?4,
              stock = ?5, image_key = ?6, is_active = ?7, metadata_json = ?8, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?9
          `).bind(category.id, title, description, price, stock, imageKey, published ? 1 : 0, metadata, existing?.db_id).run();
          await replaceProductImages(env, Number(existing?.db_id), imageKeys);
          const updated = await env.DB.prepare(`${productSelect} LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?1`).bind(existing?.db_id).first<ProductRow>();
          return json(request, { product: updated ? adminProductFromRow(updated) : null });
        }

        if (url.pathname === "/api/admin/products" && request.method === "DELETE") {
          const body = await parseBody(request);
          const lookup = strictTextInput(body.id, 100, true);
          if (!lookup) return json(request, { error: "商品識別碼格式無效。" }, 400);
          const row = await env.DB.prepare("SELECT id FROM products WHERE slug = ?1 OR CAST(id AS TEXT) = ?1 LIMIT 1").bind(lookup).first<{ id: number }>();
          if (!row) return json(request, { error: "找不到商品。" }, 404);

          const orderReferences = await env.DB.prepare("SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?1").bind(row.id).first<{ count: number }>();
          const cartReferences = await env.DB.prepare("SELECT COUNT(*) AS count FROM cart_items WHERE product_id = ?1").bind(row.id).first<{ count: number }>();
          const hasReferences = Number(orderReferences?.count || 0) > 0 || Number(cartReferences?.count || 0) > 0;

          if (!hasReferences) {
            await env.DB.prepare("DELETE FROM product_images WHERE product_id = ?1").bind(row.id).run();
            await env.DB.prepare("DELETE FROM products WHERE id = ?1").bind(row.id).run();
            return json(request, { ok: true, id: lookup, deleted: true });
          }

          await env.DB.prepare("UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?1").bind(row.id).run();
          return json(request, { ok: true, id: lookup, deleted: false, archived: true });
        }

        if (url.pathname === "/api/admin/news" && request.method === "GET") {
          const pagination = readPagination(url, 100);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM news").first<{ count: number }>();
          const result = await env.DB.prepare("SELECT * FROM news ORDER BY COALESCE(publish_at, created_at) DESC LIMIT ?1 OFFSET ?2")
            .bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
          return json(request, {
            news: result.results.map(newsFromRow),
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/news" && (request.method === "POST" || request.method === "PATCH")) {
          const body = await parseBody(request);
          const title = strictTextInput(body.title, 200, true);
          const content = strictTextInput(body.content, 50000, true);
          const excerpt = strictTextInput(body.excerpt, 2000);
          const category = strictTextInput(body.category === undefined ? "latest-news" : body.category, 100, true);
          const image = strictTextInput(body.image, 1000);
          const layout = Array.isArray(body.layout) ? JSON.stringify(body.layout) : null;
          const status = strictTextInput(body.status === undefined ? "draft" : body.status, 20, true);
          const publishAt = strictTextInput(body.publishAt === undefined ? new Date().toISOString() : body.publishAt, 40, true);
          const published = status === "published";
          if (!title || !content || excerpt === null || !category || image === null || !status || !publishAt || !["draft", "published"].includes(status)) {
            return json(request, { error: "消息欄位格式錯誤或超過長度限制。" }, 400);
          }
          if (Number.isNaN(Date.parse(publishAt))) return json(request, { error: "發布時間格式無效。" }, 400);
          if (request.method === "POST") {
            const id = `news-${Date.now().toString(36)}`;
            const slug = `${slugify(title)}-${id}`;
            await env.DB.prepare(`
              INSERT INTO news (id, title, slug, category, excerpt, content, image_key, publish_at, is_published, layout_json)
              VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
            `).bind(id, title, slug, category, excerpt, content, image, publishAt, published ? 1 : 0, layout).run();
            const row = await env.DB.prepare("SELECT * FROM news WHERE id = ?1").bind(id).first<Record<string, unknown>>();
            return json(request, { news: row ? newsFromRow(row) : null }, 201);
          }
          const id = strictTextInput(body.id, 100, true);
          if (!id) return json(request, { error: "消息識別碼格式無效。" }, 400);
          const exists = await env.DB.prepare("SELECT id FROM news WHERE id = ?1").bind(id).first<{ id: string }>();
          if (!exists) return json(request, { error: "找不到文章。" }, 404);
          await env.DB.prepare(`
            UPDATE news SET title = ?1, category = ?2, excerpt = ?3, content = ?4, image_key = ?5,
              publish_at = ?6, is_published = ?7, layout_json = ?8, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?9
          `).bind(title, category, excerpt, content, image, publishAt, published ? 1 : 0, layout, id).run();
          const row = await env.DB.prepare("SELECT * FROM news WHERE id = ?1").bind(id).first<Record<string, unknown>>();
          return json(request, { news: row ? newsFromRow(row) : null });
        }

        if (url.pathname === "/api/admin/news" && request.method === "DELETE") {
          const body = await parseBody(request);
          const id = strictTextInput(body.id, 100, true);
          if (!id) return json(request, { error: "消息識別碼格式無效。" }, 400);
          await env.DB.prepare("DELETE FROM news WHERE id = ?1").bind(id).run();
          return json(request, { ok: true, id });
        }

        if (url.pathname === "/api/admin/coupons" && request.method === "GET") {
          const pagination = readPagination(url, 100);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM coupons").first<{ count: number }>();
          const result = await env.DB.prepare("SELECT code, label, type, value, min_amount AS min, enabled, updated_at AS updatedAt FROM coupons ORDER BY updated_at DESC LIMIT ?1 OFFSET ?2")
            .bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
          return json(request, {
            coupons: result.results,
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/coupons" && request.method === "POST") {
          const body = await parseBody(request);
          const rawCode = strictTextInput(body.code, 64, true);
          const code = rawCode?.toUpperCase() || "";
          const label = strictTextInput(body.label, 200, true);
          const type = strictTextInput(body.type === undefined ? "fixed" : body.type, 20, true);
          const value = strictNumberInput(body.value === undefined ? 0 : body.value, 0, 100000000);
          const min = strictNumberInput(body.min === undefined ? 0 : body.min, 0, 100000000);
          if (
            !/^[A-Z0-9_-]{2,64}$/.test(code)
            || !label
            || !type
            || !["fixed", "percent"].includes(type)
            || value === null
            || min === null
            || (type === "percent" && value > 100)
          ) return json(request, { error: "優惠碼資料格式錯誤。" }, 400);
          const existing = await env.DB.prepare("SELECT code FROM coupons WHERE code = ?1 LIMIT 1").bind(code).first<{ code: string }>();
          if (existing) {
            await env.DB.prepare("UPDATE coupons SET label = ?1, type = ?2, value = ?3, min_amount = ?4, enabled = ?5, updated_at = CURRENT_TIMESTAMP WHERE code = ?6")
              .bind(label, type, value, min, body.enabled === false ? 0 : 1, code)
              .run();
          } else {
            await env.DB.prepare("INSERT INTO coupons (code, label, type, value, min_amount, enabled, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, CURRENT_TIMESTAMP)")
              .bind(code, label, type, value, min, body.enabled === false ? 0 : 1)
              .run();
          }
          const coupon = await env.DB.prepare("SELECT code, label, type, value, min_amount AS min, enabled, updated_at AS updatedAt FROM coupons WHERE code = ?1").bind(code).first<Record<string, unknown>>();
          return json(request, { coupon });
        }

        if (url.pathname === "/api/admin/coupons" && (request.method === "PATCH" || request.method === "DELETE")) {
          const body = await parseBody(request);
          const rawCode = strictTextInput(body.code, 64, true);
          const code = rawCode?.toUpperCase() || "";
          if (!/^[A-Z0-9_-]{2,64}$/.test(code)) return json(request, { error: "優惠碼格式錯誤。" }, 400);
          if (request.method === "DELETE") await env.DB.prepare("DELETE FROM coupons WHERE code = ?1").bind(code).run();
          else await env.DB.prepare("UPDATE coupons SET enabled = ?1, updated_at = CURRENT_TIMESTAMP WHERE code = ?2").bind(body.enabled === false ? 0 : 1, code).run();
          const pagination = readPagination(url, 100);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM coupons").first<{ count: number }>();
          const result = await env.DB.prepare("SELECT code, label, type, value, min_amount AS min, enabled, updated_at AS updatedAt FROM coupons ORDER BY updated_at DESC LIMIT ?1 OFFSET ?2")
            .bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
          return json(request, {
            coupons: result.results,
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/orders" && request.method === "GET") {
          const pagination = readPagination(url);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM orders").first<{ count: number }>();
          const result = await env.DB.prepare(`
            SELECT o.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
            FROM orders o
            LEFT JOIN users u ON u.id = o.user_id
            ORDER BY o.created_at DESC
            LIMIT ?1 OFFSET ?2
          `).bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
          const orders = [];
          for (const row of result.results) {
            const items = await env.DB.prepare(`
              SELECT oi.id, oi.product_id AS dbProductId, p.slug AS productId, oi.product_name AS title,
                oi.price AS priceValue, oi.quantity AS qty, p.image_key AS imageKey,
                c.name AS category
              FROM order_items oi
              LEFT JOIN products p ON p.id = oi.product_id
              LEFT JOIN categories c ON c.id = p.category_id
              WHERE oi.order_id = ?1 ORDER BY oi.id ASC
            `).bind(row.id).all<Record<string, unknown>>();
            orders.push(orderFromRow(row, items.results.map(adminOrderItemFromRow)));
          }
          return json(request, {
            orders,
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/orders/status" && request.method === "PATCH") {
          const body = await parseBody(request);
          const orderId = strictTextInput(body.orderId, 100, true);
          const status = strictTextInput(body.status === undefined ? "processing" : body.status, 30, true);
          const trackingNumber = strictTextInput(body.trackingNumber, 100);
          const allowedStatuses = ["created", "pending", "pending_payment", "processing", "shipped", "ready_for_pickup", "completed", "picked_up", "cancelled"];
          if (!orderId || !status || trackingNumber === null || !allowedStatuses.includes(status)) return json(request, { error: "訂單狀態資料格式錯誤。" }, 400);
          const existing = await env.DB.prepare("SELECT id, status, payment_status, stock_released_at FROM orders WHERE order_number = ?1 OR CAST(id AS TEXT) = ?1 LIMIT 1").bind(orderId).first<{ id: number; status: string; payment_status: string; stock_released_at: string | null }>();
          if (!existing) return json(request, { error: "找不到訂單。" }, 404);
          if (existing.stock_released_at && status !== "cancelled") {
            return json(request, { error: "此訂單已取消並歸還庫存，不能重新開啟；請建立新訂單。" }, 409);
          }
          const manualPayment = body.manualPayment === true;
          if (manualPayment && !["admin", "order_manager"].includes(String(admin.role || ""))) {
            return json(request, { error: "此帳號沒有人工收款登記權限。" }, 403);
          }
          if (manualPayment && !["processing", "shipped", "ready_for_pickup", "completed", "picked_up"].includes(status)) {
            return json(request, { error: "登記人工收款時，請將訂單設為處理中或後續狀態。" }, 400);
          }
          if (manualPayment && !["unpaid", "failed"].includes(existing.payment_status)) {
            return json(request, { error: "此訂單已有付款流程或已取消，不能登記人工收款。" }, 409);
          }
          if (["processing", "shipped", "ready_for_pickup", "completed", "picked_up"].includes(status) && existing.payment_status !== "paid" && !manualPayment) {
            return json(request, { error: "請先確認 LINE Pay 已付款，或明確登記門市／人工收款。" }, 409);
          }
          if (manualPayment) {
            const paid = await env.DB.prepare(`
              UPDATE orders SET payment_status = 'paid', payment_method = 'manual', paid_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = ?1 AND payment_status IN ('unpaid', 'failed') AND stock_released_at IS NULL
            `).bind(existing.id).run();
            if (!paid.meta.changes) return json(request, { error: "訂單付款狀態已變更，請重新整理。" }, 409);
          }
          if (status === "cancelled") {
            await releaseOrderStock(env, existing.id);
            await env.DB.prepare("UPDATE orders SET status = 'cancelled', tracking_number = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2")
              .bind(trackingNumber, existing.id).run();
            await env.DB.prepare(`
              INSERT OR IGNORE INTO member_point_transactions (user_id, points, description, source_type, source_id)
              SELECT t.user_id, -t.points, '訂單 ' || o.order_number || ' 取消扣回', 'order_reversal', o.order_number
              FROM orders o JOIN member_point_transactions t
                ON t.source_type = 'order' AND t.source_id = o.order_number
              WHERE o.id = ?1 AND o.status = 'cancelled'
                AND NOT EXISTS (
                  SELECT 1 FROM member_point_transactions r
                  WHERE r.source_type = 'order_reversal' AND r.source_id = o.order_number
                )
            `).bind(existing.id).run();
          } else {
            await env.DB.prepare(`UPDATE orders SET status = ?1, tracking_number = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?3`)
              .bind(status, trackingNumber, existing.id).run();
          }
          const row = await env.DB.prepare(`
            SELECT o.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
            FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.id = ?1
          `).bind(existing.id).first<Record<string, unknown>>();
          const items = await env.DB.prepare(`
            SELECT oi.id, oi.product_id AS dbProductId, p.slug AS productId, oi.product_name AS title,
              oi.price AS priceValue, oi.quantity AS qty, p.image_key AS imageKey,
              c.name AS category
            FROM order_items oi
            LEFT JOIN products p ON p.id = oi.product_id
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE oi.order_id = ?1 ORDER BY oi.id ASC
          `).bind(existing.id).all<Record<string, unknown>>();
          const pointReward = ["completed", "picked_up"].includes(status) && row ? await awardCompletedOrderPoints(env, row) : null;
          const completionNotification = status === "completed" && String(existing.status || "").toLowerCase() !== "completed"
            ? await sendOrderCompletionEmail(env, row || {}, items.results.map(adminOrderItemFromRow))
            : { status: "not_requested", recipient: row?.customer_email || row?.user_email || "" };
          return json(request, {
            order: row ? {
              ...orderFromRow(row, items.results.map(adminOrderItemFromRow)),
              completionNotification,
              pointReward,
              shippingNotification: body.notify ? { status: "pending", recipient: row.customer_email || row.user_email || "" } : { status: "not_requested" },
            } : null,
          });
        }

        if (url.pathname === "/api/admin/customers" && request.method === "GET") {
          const customerId = url.searchParams.get("id");
          if (customerId) {
            const row = await env.DB.prepare(`
              SELECT u.*, a.full_name AS address_name, a.phone AS address_phone, a.address, a.city, a.zip
              FROM users u LEFT JOIN user_addresses a ON a.id = (
                SELECT id FROM user_addresses WHERE user_id = u.id ORDER BY is_default DESC, id ASC LIMIT 1
              ) WHERE u.id = ?1
                AND (u.role IS NULL OR u.role NOT IN ('admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager'))
            `).bind(customerId).first<Record<string, unknown>>();
            if (!row) return json(request, { error: "找不到會員。" }, 404);
            const totals = await env.DB.prepare("SELECT COUNT(*) AS orderCount, COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS totalSpent FROM orders WHERE user_id = ?1").bind(row.id).first<{ orderCount: number; totalSpent: number }>();
            const orderPagination = readPagination(url, 50);
            const orders = await env.DB.prepare("SELECT order_number AS id, total_amount AS total, status, created_at AS createdAt FROM orders WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ?2 OFFSET ?3")
              .bind(row.id, orderPagination.pageSize, orderPagination.offset).all<Record<string, unknown>>();
            return json(request, {
              customer: {
                id: row.id, name: row.name || "", email: row.email || "", phone: row.phone || "",
                address: row.address ? { fullName: row.address_name || row.name || "", phone: row.address_phone || row.phone || "", address: row.address, city: row.city || "", zip: row.zip || "" } : null,
                orderCount: Number(totals?.orderCount || 0), totalSpent: Number(totals?.totalSpent || 0),
              },
              orders: orders.results.map(order => ({ ...order, createdAt: utcDateString(order.createdAt) })),
              pagination: {
                page: orderPagination.page,
                pageSize: orderPagination.pageSize,
                total: Number(totals?.orderCount || 0),
                totalPages: Math.ceil(Number(totals?.orderCount || 0) / orderPagination.pageSize),
              },
            });
          }
          const pagination = readPagination(url);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role IS NULL OR role NOT IN ('admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager')").first<{ count: number }>();
          const result = await env.DB.prepare(`
            SELECT u.id, u.name, u.email, u.phone,
              a.full_name AS address_name, a.address, a.city, a.zip,
              COUNT(o.id) AS orderCount, COALESCE(SUM(CASE WHEN o.payment_status = 'paid' AND o.status != 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS totalSpent
            FROM users u
            LEFT JOIN user_addresses a ON a.id = (SELECT id FROM user_addresses WHERE user_id = u.id ORDER BY is_default DESC, id ASC LIMIT 1)
            LEFT JOIN orders o ON o.user_id = u.id
            WHERE u.role IS NULL OR u.role NOT IN ('admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager')
            GROUP BY u.id ORDER BY u.created_at DESC
            LIMIT ?1 OFFSET ?2
          `).bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
          return json(request, {
            customers: result.results.map(row => ({
            id: row.id, name: row.name || "", email: row.email || "", phone: row.phone || "",
            address: row.address ? { fullName: row.address_name || row.name || "", address: row.address, city: row.city || "", zip: row.zip || "" } : null,
            orderCount: Number(row.orderCount || 0), totalSpent: Number(row.totalSpent || 0),
            })),
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/engagement" && request.method === "GET") {
          const pagination = readPagination(url, 100);
          const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM engagement_records").first<{ count: number }>();
          const result = await env.DB.prepare(`
            SELECT id, record_type, payload_json, created_at, updated_at
            FROM engagement_records ORDER BY created_at DESC
            LIMIT ?1 OFFSET ?2
          `).bind(pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
          const grouped: Record<string, Record<string, unknown>[]> = { reservations: [], messages: [], subscribers: [], searches: [] };
          const groupName: Record<string, string> = { reservation: "reservations", message: "messages", subscriber: "subscribers", search: "searches" };
          for (const row of result.results) {
            const group = groupName[String(row.record_type)] || "messages";
            grouped[group].push({ id: row.id, ...parseJson<Record<string, unknown>>(String(row.payload_json || ""), {}), createdAt: row.created_at, updatedAt: row.updated_at });
          }
          return json(request, {
            ...grouped,
            pagination: {
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: Number(total?.count || 0),
              totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
            },
          });
        }

        if (url.pathname === "/api/admin/summary" && request.method === "GET") {
          const totals = await env.DB.prepare(`
            SELECT COUNT(*) AS orderCount,
              COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS totalSales,
              COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status IN ('completed', 'picked_up') THEN total_amount ELSE 0 END), 0) AS completedSales,
              COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status NOT IN ('completed', 'picked_up', 'cancelled') THEN total_amount ELSE 0 END), 0) AS pendingSales,
              SUM(CASE WHEN payment_status = 'paid' AND status IN ('completed', 'picked_up') THEN 1 ELSE 0 END) AS completedOrderCount
            FROM orders
          `).first<Record<string, unknown>>();
          const itemCount = await env.DB.prepare(`
            SELECT COALESCE(SUM(oi.quantity), 0) AS itemCount
            FROM order_items oi JOIN orders o ON o.id = oi.order_id
            WHERE o.payment_status = 'paid' AND o.status != 'cancelled'
          `).first<{ itemCount: number }>();
          const productCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM products").first<{ count: number }>();
          const customerCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM users WHERE role IS NULL OR role NOT IN ('admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager')").first<{ count: number }>();
          const customersWithOrders = await env.DB.prepare("SELECT COUNT(DISTINCT user_id) AS count FROM orders WHERE user_id IS NOT NULL").first<{ count: number }>();
          const pending = await env.DB.prepare("SELECT order_number, status, customer_name, created_at FROM orders WHERE status NOT IN ('completed', 'picked_up', 'cancelled') ORDER BY created_at DESC LIMIT 5").all<Record<string, unknown>>();
          return json(request, {
            summary: {
              totalSales: Number(totals?.totalSales || 0), itemCount: Number(itemCount?.itemCount || 0),
              productCount: Number(productCount?.count || 0),
              completedSales: Number(totals?.completedSales || 0), pendingSales: Number(totals?.pendingSales || 0),
              completedOrderCount: Number(totals?.completedOrderCount || 0), orderCount: Number(totals?.orderCount || 0),
              customerCount: Number(customerCount?.count || 0), customersWithOrders: Number(customersWithOrders?.count || 0),
            },
            notifications: pending.results.map(row => ({ type: "order", title: `訂單 ${row.order_number} 待處理`, status: row.status, customer: row.customer_name || "會員", time: utcDateString(row.created_at) })),
          });
        }

      }

      if (url.pathname === "/api/cart" && request.method === "GET") {
        if (!(await allowRateLimit(env, request, "cart", 180, 60))) {
          return noStoreJson(request, { error: "購物車操作次數過多，請稍後再試。" }, 429);
        }
        const owner = await cartOwner(env, request);
        return json(request, await cartSummary(env, owner.id), 200, owner.browserId);
      }

      if (url.pathname === "/api/cart/add" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "cart", 180, 60))) {
          return noStoreJson(request, { error: "購物車操作次數過多，請稍後再試。" }, 429);
        }
        const lookupValue = Object.prototype.hasOwnProperty.call(body, "productId") ? body.productId : body.title;
        const lookup = strictTextInput(lookupValue, 200, true);
        if (!lookup) return json(request, { error: "商品識別碼格式無效。" }, 400);
        const product = await findProduct(env, lookup);
        if (!product) return json(request, { error: "找不到此商品，請重新整理商品頁。" }, 404);

        const storeProduct = productFromRow(product);
        const requestedOptions = body.options && typeof body.options === "object" && !Array.isArray(body.options) ? body.options as Record<string, unknown> : {};
        const variants = storeProduct.variants && typeof storeProduct.variants === "object" ? storeProduct.variants : {};
        const requiredFlavorCount = Math.max(0, Number(variants.flavorCount || 0));
        if (requiredFlavorCount > 1) {
          const selectedFlavors = Array.isArray(requestedOptions.flavors) ? [...new Set(requestedOptions.flavors.map(value => String(value).trim()).filter(Boolean))] : [];
          if (selectedFlavors.length !== requiredFlavorCount) return json(request, { error: `請選擇${requiredFlavorCount}種口味。` }, 400);
        }
        const variant = productVariant(storeProduct, requestedOptions);
        const selectedOptions = variant ? { ...(variant.flavorCount > 1 ? { flavors: variant.flavors } : (variant.flavor ? { flavor: variant.flavor } : {})), size: variant.size, temperature: variant.temperature, sugar: variant.sugar } : {};
        const selectedVariantKey = variantKey(variant);
        const owner = await cartOwner(env, request);
        const guestId = owner.id;
        const quantity = strictIntegerInput(body.qty, 1, 99, false);
        if (quantity === null) return json(request, { error: "商品數量格式無效。" }, 400);
        const added = await env.DB.prepare(`
          INSERT INTO cart_items (guest_id, product_id, variant_key, selected_options_json, quantity)
          SELECT ?1, p.id, ?3, ?4, ?5
          FROM products p
          WHERE p.id = ?2 AND p.is_active = 1
            AND p.stock >= ?5 + COALESCE((
              SELECT SUM(ci.quantity) FROM cart_items ci
              WHERE ci.guest_id = ?1 AND ci.product_id = p.id
            ), 0)
          ON CONFLICT
          DO UPDATE SET quantity = quantity + excluded.quantity,
            selected_options_json = excluded.selected_options_json,
            updated_at = CURRENT_TIMESTAMP
        `).bind(guestId, product.db_id, selectedVariantKey, JSON.stringify(selectedOptions), quantity).run();
        if (!added.meta.changes) {
          return json(request, { error: `「${storeProduct.title}」庫存僅剩 ${storeProduct.quantity} 件，請調整數量。` }, 409, owner.browserId);
        }
        return json(request, await cartSummary(env, guestId), 200, owner.browserId);
      }

      if (url.pathname === "/api/cart/item" && (request.method === "PATCH" || request.method === "DELETE")) {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "cart", 180, 60))) {
          return noStoreJson(request, { error: "購物車操作次數過多，請稍後再試。" }, 429);
        }
        const lookup = strictTextInput(body.productId, 200, true);
        if (!lookup) return json(request, { error: "商品識別碼格式無效。" }, 400);
        const product = await findProduct(env, lookup);
        if (!product) return json(request, { error: "購物車商品不存在。" }, 404);
        const owner = await cartOwner(env, request);
        const guestId = owner.id;
        const separator = lookup.indexOf("::");
        const selectedVariantKey = separator >= 0 ? lookup.slice(separator + 2) : "";
        const quantity = strictIntegerInput(body.qty, 0, 99, request.method !== "DELETE");
        if (quantity === null) return json(request, { error: "商品數量格式無效。" }, 400);
        if (request.method === "DELETE" || quantity === undefined || quantity === 0) {
          await env.DB.prepare("DELETE FROM cart_items WHERE guest_id = ?1 AND product_id = ?2 AND variant_key = ?3").bind(guestId, product.db_id, selectedVariantKey).run();
        } else {
          const updated = await env.DB.prepare(`
            UPDATE cart_items
            SET quantity = ?1, updated_at = CURRENT_TIMESTAMP
            WHERE guest_id = ?2 AND product_id = ?3 AND variant_key = ?4
              AND EXISTS (
                SELECT 1 FROM products p
                WHERE p.id = cart_items.product_id AND p.is_active = 1
                  AND p.stock >= ?1 + COALESCE((
                    SELECT SUM(other.quantity) FROM cart_items other
                    WHERE other.guest_id = ?2 AND other.product_id = ?3 AND other.variant_key != ?4
                  ), 0)
              )
          `).bind(quantity, guestId, product.db_id, selectedVariantKey).run();
          if (!updated.meta.changes) {
            return json(request, { error: `此商品庫存僅剩 ${Math.max(0, Number(product.stock || 0))} 件，請調整數量。` }, 409, owner.browserId);
          }
        }
        return json(request, await cartSummary(env, guestId), 200, owner.browserId);
      }

      if (url.pathname === "/api/cart/quote" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "cart", 180, 60))) {
          return noStoreJson(request, { error: "購物車操作次數過多，請稍後再試。" }, 429);
        }
        const owner = await cartOwner(env, request);
        const guestId = owner.id;
        const cart = await cartSummary(env, guestId);
        const stockIssue = cartStockIssue(cart);
        if (stockIssue) return json(request, { error: `「${stockIssue.title}」庫存僅剩 ${stockIssue.stock} 件，請調整購物車數量。` }, 409, owner.browserId);
        const shippingMethod = strictTextFromBody(body, "shippingMethod", "pickup", 20, true);
        if (!shippingMethod) return json(request, { error: "物流方式格式無效。" }, 400, owner.browserId);
        if (!shippingMethod || !["pickup", "frozen"].includes(shippingMethod)) {
          return json(request, { error: "目前僅提供門市自取或冷藏宅配。" }, 400, owner.browserId);
        }
        const shippingFee = shippingMethod === "frozen" ? frozenShippingFee(cart.items) : 0;
        const coupon = await couponDiscount(env, body.couponCode, cart.subtotal);
        if (coupon.error) return json(request, { error: coupon.error }, 400, owner.browserId);
        return json(request, {
          ...cart,
          shippingMethod,
          shippingFee,
          discount: coupon.discount,
          coupon: coupon.coupon,
          total: Number((cart.subtotal + shippingFee - coupon.discount).toFixed(2)),
        }, 200, owner.browserId);
      }

      if (url.pathname === "/api/pickup-closures" && request.method === "GET") {
        const from = strictDateInput(url.searchParams.get("from")) || new Date().toISOString().slice(0, 10);
        const to = strictDateInput(url.searchParams.get("to")) || from;
        const result = await env.DB.prepare("SELECT closed_date AS date, reason FROM pickup_closures WHERE closed_date >= ?1 AND closed_date <= ?2 ORDER BY closed_date LIMIT 400").bind(from, to).all();
        return noStoreJson(request, { closures: result.results });
      }

      if (url.pathname === "/api/staff-applications" && request.method === "POST") {
        const body = await parseBody(request);
        const email = strictEmailInput(body.email);
        const name = strictTextFromBody(body, "name", "", 120, true);
        const phone = strictTextFromBody(body, "phone", "", 50);
        const passwordError = await passwordPolicyError(body.password, true);
        if (passwordError) return noStoreJson(request, { error: passwordError }, passwordError.includes("暫時") ? 503 : 400);
        if (!email || !name || phone === null) return noStoreJson(request, { error: "請填寫有效姓名、信箱與電話。" }, 400);
        if (!(await allowRateLimit(env, request, "staff-application-ip", 5, 60 * 60)) || !(await allowRateLimit(env, request, "staff-application-email", 2, 24 * 60 * 60, email))) return noStoreJson(request, { error: "申請次數過多，請稍後再試。" }, 429);
        if (await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ?1 LIMIT 1").bind(email).first()) return noStoreJson(request, { error: "此信箱已有帳號，請聯絡管理員。" }, 409);
        const pending = await env.DB.prepare("SELECT id FROM staff_applications WHERE lower(email) = ?1 AND status = 'pending' LIMIT 1").bind(email).first();
        const credentials = await createPasswordHash(String(body.password));
        if (!pending) await env.DB.prepare("INSERT INTO staff_applications (name, email, phone, password_salt, password_hash) VALUES (?1, ?2, ?3, ?4, ?5)").bind(name, email, phone, credentials.salt, credentials.hash).run();
        else await env.DB.prepare("UPDATE staff_applications SET name = ?1, phone = ?2, password_salt = ?3, password_hash = ?4 WHERE id = ?5 AND status = 'pending'").bind(name, phone, credentials.salt, credentials.hash, pending.id).run();
        return noStoreJson(request, { ok: true, message: "申請已送出，待管理員審核。核准後會收到信箱驗證連結。" }, 202);
      }

      if (url.pathname === "/api/register" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "register", 5, 15 * 60))) {
          return noStoreJson(request, { error: "註冊嘗試次數過多，請稍後再試。" }, 429);
        }
        if (!emailInternalToken(env)) return noStoreJson(request, { error: "帳號郵件服務尚未設定。" }, 503);
        const email = strictEmailInput(body.email);
        const name = strictTextFromBody(body, "name", email?.split("@")[0] || "Customer", 120, true);
        const phone = strictTextFromBody(body, "phone", undefined, 50);
        if (!email || !name || phone === null) {
          return json(request, { error: "請填寫有效的姓名與電子信箱。" }, 400);
        }
        if (!(await allowRateLimit(env, request, "register-email", 5, 60 * 60, email))) {
          return noStoreJson(request, { error: "請稍後再試。" }, 429);
        }
        const existing = await env.DB.prepare("SELECT id, email_verified_at, password_hash FROM users WHERE lower(email) = ?1 LIMIT 1")
          .bind(email).first<{ id: number; email_verified_at: string | null; password_hash: string | null }>();
        let userId = existing?.id;
        if (!existing) {
          const inserted = await env.DB.prepare(`INSERT INTO users (name, email, phone, password_salt, password_hash, email_verified_at)
            VALUES (?1, ?2, ?3, NULL, NULL, NULL)`).bind(name, email, phone).run();
          userId = Number(inserted.meta.last_row_id);
        }
        if (userId && !existing?.email_verified_at && !existing?.password_hash) {
          const token = await issueAccountToken(env, userId, "verify_email", email);
          if (!(await sendAccountEmail(env, "verify_email", email, token))) {
            console.error("Registration verification email was not delivered");
          }
        }
        return noStoreJson(request, { ok: true, message: "若資料符合註冊條件，請查看信箱中的驗證連結。" }, 202);
      }

      if (url.pathname === "/api/auth/verify-email" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "verify-email", 10, 15 * 60))) return noStoreJson(request, { error: "嘗試次數過多。" }, 429);
        const passwordError = await passwordPolicyError(body.password);
        if (passwordError) return noStoreJson(request, { error: passwordError }, passwordError.includes("暫時") ? 503 : 400);
        const action = await consumeAccountToken(env, body.token, "verify_email");
        if (!action) return noStoreJson(request, { error: "驗證連結已失效，請重新註冊。" }, 400);
        const credentials = await createPasswordHash(body.password as string);
        const updated = await env.DB.prepare(`UPDATE users SET password_salt = ?1, password_hash = ?2,
          email_verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?3 AND lower(email) = ?4 AND email_verified_at IS NULL`)
          .bind(credentials.salt, credentials.hash, action.user_id, action.target_email).run();
        return updated.meta.changes
          ? noStoreJson(request, { ok: true, message: "信箱已驗證，請登入。" })
          : noStoreJson(request, { error: "驗證連結已失效。" }, 400);
      }

      if (url.pathname === "/api/auth/password-reset/request" && request.method === "POST") {
        const body = await parseBody(request);
        const email = strictEmailInput(body.email);
        if (!email) return noStoreJson(request, { error: "請填寫有效的電子信箱。" }, 400);
        if (!(await allowRateLimit(env, request, "reset-ip", 5, 15 * 60))
          || !(await allowRateLimit(env, request, "reset-email", 3, 60 * 60, email))) {
          return noStoreJson(request, { error: "請稍後再試。" }, 429);
        }
        const user = await env.DB.prepare("SELECT id, role FROM users WHERE lower(email) = ?1 AND email_verified_at IS NOT NULL LIMIT 1")
          .bind(email).first<{ id: number; role: string }>();
        if (user) {
          const token = await issueAccountToken(env, user.id, "reset_password", email);
          if (!(await sendAccountEmail(env, "reset_password", email, token, isPrivilegedRole(user.role)))) {
            console.error("Password reset email was not delivered");
          }
        }
        return noStoreJson(request, { ok: true, message: "若帳號存在，請查看信箱中的重設連結。" });
      }

      if (url.pathname === "/api/auth/password-reset/confirm" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "reset-confirm", 10, 15 * 60))) return noStoreJson(request, { error: "嘗試次數過多。" }, 429);
        const record = typeof body.token === "string" && /^[0-9a-f]{64}$/.test(body.token)
          ? await env.DB.prepare(`SELECT u.role FROM account_action_tokens t JOIN users u ON u.id = t.user_id
              WHERE t.token_hash = ?1 AND t.action = 'reset_password' AND t.expires_at > unixepoch() AND t.consumed_at IS NULL`)
            .bind(await sha256Hex(body.token)).first<{ role: string }>() : null;
        if (!record) return noStoreJson(request, { error: "重設連結已失效。" }, 400);
        const passwordError = await passwordPolicyError(body.password, isPrivilegedRole(record.role));
        if (passwordError) return noStoreJson(request, { error: passwordError }, passwordError.includes("暫時") ? 503 : 400);
        const action = await consumeAccountToken(env, body.token, "reset_password");
        if (!action) return noStoreJson(request, { error: "重設連結已失效。" }, 400);
        const credentials = await createPasswordHash(body.password as string);
        await env.DB.batch([
          env.DB.prepare("UPDATE users SET password_salt = ?1, password_hash = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?3 AND lower(email) = ?4")
            .bind(credentials.salt, credentials.hash, action.user_id, action.target_email),
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(action.user_id),
          env.DB.prepare("DELETE FROM account_action_tokens WHERE user_id = ?1 AND action != 'reset_password'").bind(action.user_id),
        ]);
        return noStoreJson(request, { ok: true, message: "密碼已更新，請重新登入。" });
      }

      if (url.pathname === "/api/login" && request.method === "POST") {
        const body = await parseBody(request);
        const login = strictTextInput(
          Object.prototype.hasOwnProperty.call(body, "login") ? body.login : body.email,
          254,
          true,
        )?.toLowerCase() || "";
        const ipAllowed = await allowRateLimit(env, request, "login", 10, 15 * 60);
        if (!ipAllowed) {
          return noStoreJson(request, { error: "登入嘗試次數過多，請 15 分鐘後再試。" }, 429);
        }
        const password = typeof body.password === "string" ? body.password : "";
        const user = await env.DB.prepare(`
          SELECT id, name, email, phone, role, password_salt, password_hash, email_verified_at,
                 totp_secret, totp_enabled, totp_setup_token_hash, totp_setup_expires_at
          FROM users
          WHERE lower(email) = ?1 OR lower(name) = ?1
          LIMIT 1
        `).bind(login).first<UserRow>();
        const accountRateIdentity = user ? `${user.id}:${requestClientAddress(request)}` : "";
        const accountAllowed = user
          ? await allowRateLimit(env, request, "login-account", 8, 15 * 60, accountRateIdentity)
          : true;
        const distributedAllowed = user
          ? await allowRateLimit(env, request, "login-account-global", 20, 60 * 60, `user:${user.id}`)
          : true;
        if (!accountAllowed || !distributedAllowed) {
          return noStoreJson(request, { error: "登入嘗試次數過多，請 15 分鐘後再試。" }, 429);
        }
        if (!user || !(await verifyPassword(password, user))) {
          return noStoreJson(request, { error: "帳號或密碼錯誤。" }, 401);
        }
        if (!user.email_verified_at) return noStoreJson(request, { error: "請先完成信箱驗證。" }, 403);

        if (isPrivilegedRole(user.role)) {
          const storedTotp = String(user.totp_secret || "").trim();
          const totp = storedTotp ? await decryptTotpSecret(env, storedTotp) : "";
          const totpCodeInput = strictTextInput(
            Object.prototype.hasOwnProperty.call(body, "totp") ? body.totp : body.totpCode,
            20,
          ) || "";
          const setupToken = strictTextInput(body.mfaSetupToken, 200) || "";
          if (Number(user.totp_enabled || 0) === 1 && totp) {
            if (!totpCodeInput) {
              return noStoreJson(request, { error: "請輸入 Microsoft Authenticator 驗證碼。", mfaRequired: true }, 401);
            }
            if (!(await adminMfaAttemptAllowed(env, user.id))) {
              return noStoreJson(request, { error: "驗證碼嘗試次數過多，請 15 分鐘後再試。", mfaRequired: true }, 429);
            }
            if (!(await verifyTotp(totp, totpCodeInput))) {
              return noStoreJson(request, { error: "Microsoft Authenticator 驗證碼錯誤。", mfaRequired: true }, 401);
            }
            if (!storedTotp.startsWith("v1.")) {
              await env.DB.prepare("UPDATE users SET totp_secret = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
                .bind(await encryptTotpSecret(env, totp), user.id).run();
            }
            await clearAdminMfaAttempts(env, user.id);
            if (body.showMfaQr === true) {
              return noStoreJson(request, {
                mfaQrAvailable: true,
                account: user.email || user.name || "管理員",
                secret: totp,
                otpauthUri: totpUri(user.email || user.name || "admin", totp),
              });
            }
          } else {
            if (setupToken && totpCodeInput) {
              const tokenHash = await sha256Hex(setupToken);
              const expiresAt = Date.parse(`${String(user.totp_setup_expires_at || "").replace(" ", "T")}Z`);
              const tokenValid = Number.isFinite(expiresAt)
                && expiresAt >= Date.now()
                && secureStringEqual(tokenHash, String(user.totp_setup_token_hash || ""));
              if (!tokenValid) {
                return noStoreJson(request, { error: "設定流程已逾時，請重新登入開始設定。", mfaSetupRequired: true }, 401);
              }
              if (!(await adminMfaAttemptAllowed(env, user.id))) {
                return noStoreJson(request, { error: "驗證碼嘗試次數過多，請 15 分鐘後再試。", mfaSetupRequired: true }, 429);
              }
              if (!(await verifyTotp(totp, totpCodeInput))) {
                return noStoreJson(request, { error: "Microsoft Authenticator 驗證碼錯誤。", mfaSetupRequired: true }, 401);
              }
              await env.DB.prepare(`
                UPDATE users
                SET totp_secret = ?1, totp_enabled = 1, totp_setup_token_hash = NULL, totp_setup_expires_at = NULL,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?2
              `).bind(await encryptTotpSecret(env, totp), user.id).run();
              await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(user.id).run();
              await clearAdminMfaAttempts(env, user.id);
            } else {
              const refreshSetup = body.refreshMfaSetup === true;
              const secret = refreshSetup || !totp ? base32Encode(crypto.getRandomValues(new Uint8Array(20))) : totp;
              const nextSetupToken = randomToken();
              await env.DB.prepare(`
                UPDATE users
                SET totp_secret = ?1, totp_setup_token_hash = ?2,
                    totp_setup_expires_at = datetime('now', '+15 minutes'), updated_at = CURRENT_TIMESTAMP
                WHERE id = ?3
              `).bind(await encryptTotpSecret(env, secret), await sha256Hex(nextSetupToken), user.id).run();
              return noStoreJson(request, {
                mfaSetupRequired: true,
                mfaSetupToken: nextSetupToken,
                issuer: TOTP_ISSUER,
                account: user.email || user.name || "管理員",
                secret,
                otpauthUri: totpUri(user.email || user.name || "admin", secret),
              });
            }
          }
        }
        if (user.password_salt && user.password_hash && !user.password_salt.startsWith(PASSWORD_SALT_PREFIX)) {
          const upgraded = await createPasswordHash(password);
          await env.DB.prepare(`
            UPDATE users SET password_salt = ?1, password_hash = ?2, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?3 AND password_salt = ?4 AND password_hash = ?5
          `).bind(upgraded.salt, upgraded.hash, user.id, user.password_salt, user.password_hash).run();
        }
        if (accountRateIdentity) await clearRateLimit(env, "login-account", accountRateIdentity);
        await clearRateLimit(env, "login-account-global", `user:${user.id}`);
        const sessionToken = randomToken();
        await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at, mfa_verified_at) VALUES (?1, ?2, ?3, ?4)")
          .bind(await hashSessionToken(sessionToken), user.id, sessionExpiresAt(user.role), isPrivilegedRole(user.role) ? new Date().toISOString() : null).run();
        return noStoreJson(request, { user: publicUser(user) }, 200, undefined, sessionToken, user.role);
      }

      if (url.pathname === "/api/logout" && request.method === "POST") {
        const token = getCookie(request, SESSION_COOKIE);
        if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(await hashSessionToken(token)).run();
        return json(request, { ok: true }, 200, undefined, "");
      }

      if (url.pathname === "/api/logout-all" && request.method === "POST") {
        const user = await getSessionUser(env, request);
        if (!user) return json(request, { error: "尚未登入。" }, 401);
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(user.id).run();
        const sessionToken = randomToken();
        await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at, mfa_verified_at) VALUES (?1, ?2, ?3, ?4)")
          .bind(await hashSessionToken(sessionToken), user.id, sessionExpiresAt(user.role), isPrivilegedRole(user.role) ? new Date().toISOString() : null).run();
        return noStoreJson(request, { ok: true, user: publicUser(user) }, 200, undefined, sessionToken, user.role);
      }

      if (url.pathname === "/api/me" && request.method === "GET") {
        const user = await getSessionUser(env, request);
        if (!user) return json(request, { error: "尚未登入。" }, 401);
        const address = await env.DB.prepare(`
          SELECT full_name AS fullName, phone, address, city, zip
          FROM user_addresses
          WHERE user_id = ?1
          ORDER BY is_default DESC, id ASC
          LIMIT 1
        `).bind(user.id).first<Record<string, unknown>>();
        const orderCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM orders WHERE user_id = ?1").bind(user.id).first<{ count: number }>();
        return json(request, { user: publicUser(user), orderCount: Number(orderCount?.count || 0), address: address || null });
      }

      if (url.pathname === "/api/auth/email-change/request" && request.method === "POST") {
        const user = await getSessionUser(env, request);
        if (!user) return noStoreJson(request, { error: "請先登入。" }, 401);
        const body = await parseBody(request);
        const newEmail = strictEmailInput(body.email);
        if (!newEmail || newEmail === user.email) return noStoreJson(request, { error: "請填寫新的有效信箱。" }, 400);
        if (!(await allowRateLimit(env, request, "email-change-user", 5, 15 * 60, `user:${user.id}`))) {
          return noStoreJson(request, { error: "嘗試次數過多。" }, 429);
        }
        if (!user.password_hash || !(await verifyPassword(String(body.currentPassword || ""), user))) {
          return noStoreJson(request, { error: "目前密碼錯誤；LINE 帳號請聯絡店家變更信箱。" }, 403);
        }
        if (isPrivilegedRole(user.role)) {
          const secret = await decryptTotpSecret(env, String(user.totp_secret || ""));
          if (!(await adminMfaAttemptAllowed(env, user.id)) || !secret || !(await verifyTotp(secret, String(body.totp || "")))) {
            return noStoreJson(request, { error: "員工驗證碼錯誤或嘗試次數過多。" }, 403);
          }
          await clearAdminMfaAttempts(env, user.id);
        }
        const duplicate = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ?1 AND id != ?2 LIMIT 1")
          .bind(newEmail, user.id).first<{ id: number }>();
        if (duplicate) return noStoreJson(request, { error: "此信箱無法使用。" }, 409);
        const token = await issueAccountToken(env, user.id, "change_email", newEmail);
        if (!(await sendAccountEmail(env, "change_email", newEmail, token, isPrivilegedRole(user.role)))) {
          return noStoreJson(request, { error: "驗證信暫時無法寄送，請稍後再試。" }, 503);
        }
        return noStoreJson(request, { ok: true, message: "請至新信箱點擊確認連結。" }, 202);
      }

      if (url.pathname === "/api/auth/email-change/confirm" && request.method === "POST") {
        const body = await parseBody(request);
        if (!(await allowRateLimit(env, request, "email-change-confirm", 10, 15 * 60))) {
          return noStoreJson(request, { error: "嘗試次數過多。" }, 429);
        }
        if (typeof body.token !== "string" || !/^[0-9a-f]{64}$/.test(body.token)) {
          return noStoreJson(request, { error: "確認連結已失效。" }, 400);
        }
        const pending = await env.DB.prepare(`SELECT t.user_id, t.target_email, u.email AS old_email FROM account_action_tokens t
          JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?1 AND t.action = 'change_email'
          AND t.expires_at > unixepoch() AND t.consumed_at IS NULL`)
          .bind(await sha256Hex(body.token)).first<{ user_id: number; target_email: string; old_email: string }>();
        if (!pending) return noStoreJson(request, { error: "確認連結已失效。" }, 400);
        const duplicate = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ?1 AND id != ?2 LIMIT 1")
          .bind(pending.target_email, pending.user_id).first<{ id: number }>();
        if (duplicate) return noStoreJson(request, { error: "此信箱無法使用。" }, 409);
        const action = await consumeAccountToken(env, body.token, "change_email");
        if (!action) return noStoreJson(request, { error: "確認連結已失效。" }, 400);
        const updated = await env.DB.prepare(`UPDATE users SET email = ?1, email_verified_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP WHERE id = ?2 AND NOT EXISTS
          (SELECT 1 FROM users WHERE lower(email) = ?3 AND id != ?2)`)
          .bind(action.target_email, action.user_id, action.target_email).run();
        if (!updated.meta.changes) return noStoreJson(request, { error: "此信箱無法使用。" }, 409);
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(action.user_id).run();
        await sendAccountEmail(env, "email_changed_notice", pending.old_email);
        return noStoreJson(request, { ok: true, message: "信箱已更新，請重新登入。" });
      }

      if (url.pathname === "/api/me" && request.method === "PUT") {
        const user = await getSessionUser(env, request);
        if (!user) return json(request, { error: "尚未登入。" }, 401);
        const body = await parseBody(request);
        const email = strictEmailInput(strictTextFromBody(body, "email", user.email || "", 254, true));
        const name = strictTextFromBody(body, "name", user.name || "", 120, true);
        const phone = strictTextFromBody(body, "phone", user.phone || "", 50);
        if (!email || !name || phone === null) return json(request, { error: "會員資料格式錯誤或超過長度限制。" }, 400);
        if (!/^\S+@\S+\.\S+$/.test(email)) return json(request, { error: "請填寫有效的 Email。" }, 400);
        if (email !== user.email) return noStoreJson(request, { error: "請使用信箱變更驗證流程。" }, 400);
        const duplicate = await env.DB.prepare("SELECT id FROM users WHERE lower(email) = ?1 AND id != ?2 LIMIT 1").bind(email, user.id).first<{ id: number }>();
        if (duplicate) return json(request, { error: "此 Email 已被其他會員使用。" }, 409);
        let salt = user.password_salt;
        let hash = user.password_hash;
        const passwordChangeRequested = Object.prototype.hasOwnProperty.call(body, "password");
        if (passwordChangeRequested) {
          const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
          const nextPassword = typeof body.password === "string" ? body.password : "";
          if (!(await allowRateLimit(env, request, "password-change-user", 5, 15 * 60, `user:${user.id}`)))
            return noStoreJson(request, { error: "嘗試次數過多。" }, 429);
          if (!currentPassword || !(await verifyPassword(currentPassword, user))) {
            return json(request, { error: "目前密碼錯誤，無法修改密碼。" }, 403);
          }
          if (isPrivilegedRole(user.role)) {
            const secret = await decryptTotpSecret(env, String(user.totp_secret || ""));
            if (!(await adminMfaAttemptAllowed(env, user.id)) || !secret || !(await verifyTotp(secret, String(body.totp || ""))))
              return noStoreJson(request, { error: "員工驗證碼錯誤或嘗試次數過多。" }, 403);
            await clearAdminMfaAttempts(env, user.id);
          }
          const passwordError = await passwordPolicyError(nextPassword, isPrivilegedRole(user.role));
          if (passwordError) return noStoreJson(request, { error: passwordError }, passwordError.includes("暫時") ? 503 : 400);
          const credentials = await createPasswordHash(nextPassword);
          salt = credentials.salt;
          hash = credentials.hash;
        }
        await env.DB.prepare(`
          UPDATE users
          SET name = ?1, email = ?2, phone = ?3, password_salt = ?4, password_hash = ?5, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?6
        `).bind(name, email, phone, salt, hash, user.id).run();
        let rotatedSessionToken = "";
        if (passwordChangeRequested) {
          await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(user.id).run();
          rotatedSessionToken = randomToken();
          await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at, mfa_verified_at) VALUES (?1, ?2, ?3, ?4)")
            .bind(await hashSessionToken(rotatedSessionToken), user.id, sessionExpiresAt(user.role), isPrivilegedRole(user.role) ? new Date().toISOString() : null).run();
        }
        const updated = await env.DB.prepare("SELECT id, name, email, phone, role, password_salt, password_hash FROM users WHERE id = ?1").bind(user.id).first<UserRow>();
        return json(request, { user: updated ? publicUser(updated) : null }, 200, undefined, passwordChangeRequested ? rotatedSessionToken : undefined, user.role);
      }

      if (url.pathname === "/api/address" && request.method === "PUT") {
        const user = await getSessionUser(env, request);
        if (!user) return json(request, { error: "請先登入。" }, 401);
        const body = await parseBody(request);
        const values = [
          strictTextInput(body.fullName, 120, true),
          strictTextInput(body.phone, 50, true),
          strictTextInput(body.address, 500, true),
          strictTextInput(body.city, 100, true),
          strictTextInput(body.zip, 20, true),
        ];
        if (values.some(value => !value)) return json(request, { error: "地址資料格式錯誤或超過長度限制。" }, 400);
        const existing = await env.DB.prepare("SELECT id FROM user_addresses WHERE user_id = ?1 ORDER BY is_default DESC, id ASC LIMIT 1").bind(user.id).first<{ id: number }>();
        if (existing) {
          await env.DB.prepare(`UPDATE user_addresses SET full_name = ?1, phone = ?2, address = ?3, city = ?4, zip = ?5, updated_at = CURRENT_TIMESTAMP WHERE id = ?6`).bind(...values, existing.id).run();
        } else {
          await env.DB.prepare(`INSERT INTO user_addresses (user_id, label, full_name, phone, address, city, zip) VALUES (?1, 'default', ?2, ?3, ?4, ?5, ?6)`).bind(user.id, ...values).run();
        }
        return json(request, { user: publicUser(user) });
      }

      if (url.pathname === "/api/orders" && request.method === "GET") {
        const user = await getSessionUser(env, request);
        if (!user) return json(request, { error: "請先登入。" }, 401);
        const pagination = readPagination(url, 50);
        const total = await env.DB.prepare("SELECT COUNT(*) AS count FROM orders WHERE user_id = ?1").bind(user.id).first<{ count: number }>();
        const result = await env.DB.prepare(`
          SELECT order_number AS id, total_amount AS total, status, payment_status AS paymentStatus, created_at AS createdAt,
                 shipping_method AS shippingMethod, fulfillment_date AS fulfillmentDate,
                 tracking_number AS trackingNumber, shipping_address AS shippingAddress,
                 customer_note AS customerNote
          FROM orders
          WHERE user_id = ?1
          ORDER BY created_at DESC
          LIMIT ?2 OFFSET ?3
        `).bind(user.id, pagination.pageSize, pagination.offset).all<Record<string, unknown>>();
        return json(request, {
          orders: result.results.map(order => ({ ...order, createdAt: utcDateString(order.createdAt) })),
          pagination: {
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: Number(total?.count || 0),
            totalPages: Math.ceil(Number(total?.count || 0) / pagination.pageSize),
          },
        });
      }

      if (url.pathname === "/api/points" && request.method === "GET") {
        const user = await getSessionUser(env, request);
        if (!user) return json(request, { error: "請先登入。" }, 401);
        const rule = await readMemberPointRule(env);
        const balance = await env.DB.prepare(`
          SELECT COALESCE(SUM(points), 0) AS points
          FROM member_point_transactions
          WHERE user_id = ?1
        `).bind(user.id).first<{ points: number }>();
        const transactions = await env.DB.prepare(`
          SELECT id, points, description, source_type AS sourceType, source_id AS sourceId, created_at AS createdAt
          FROM member_point_transactions
          WHERE user_id = ?1
          ORDER BY created_at DESC, id DESC
          LIMIT 100
        `).bind(user.id).all<Record<string, unknown>>();
        return json(request, {
          rule: publicMemberPointRule(rule),
          points: Number(balance?.points || 0),
          transactions: transactions.results.map(transaction => ({
            ...transaction,
            points: Number(transaction.points || 0),
            createdAt: utcDateString(transaction.createdAt),
          })),
        });
      }

      if (url.pathname === "/api/checkout" && request.method === "POST") {
        const body = await parseBody(request);
        const paymentConfig = linePayConfig(env);
        if (!paymentConfig.channelId || !paymentConfig.channelSecret) {
          return noStoreJson(request, { error: "LINE Pay 目前尚未開通，請稍後再結帳或聯絡店家。" }, 503);
        }
        if (!(await allowRateLimit(env, request, "checkout-ip", 30, 15 * 60))) {
          return noStoreJson(request, { error: "結帳請求次數過多，請稍後再試。" }, 429);
        }
        const sessionUser = await getSessionUser(env, request);
        if (!sessionUser) return json(request, { error: "請先登入會員，再完成結帳，訂單才會同步到會員後台。" }, 401);
        const owner = await cartOwner(env, request, sessionUser);
        const guestId = owner.id;
        if (!(await allowRateLimit(env, request, "checkout-user", 10, 15 * 60, `user:${sessionUser.id}`))) {
          return noStoreJson(request, { error: "結帳請求次數過多，請稍後再試。" }, 429);
        }
        const cart = await cartSummary(env, guestId);
        if (!cart.items.length) return json(request, { error: "購物車是空的。" }, 400);
        const stockIssue = cartStockIssue(cart);
        if (stockIssue) return json(request, { error: `「${stockIssue.title}」庫存僅剩 ${stockIssue.stock} 件，請調整購物車數量。` }, 409, owner.browserId);

        const coupon = await couponDiscount(env, body.couponCode, cart.subtotal);
        if (coupon.error) return json(request, { error: coupon.error }, 400);

        const shippingMethod = strictTextFromBody(body, "shippingMethod", "pickup", 20, true);
        if (!shippingMethod || !["pickup", "frozen"].includes(shippingMethod)) {
          return json(request, { error: "物流方式無效。" }, 400);
        }
        const fulfillmentDate = strictDateInput(body.fulfillmentDate);
        const requestedAddress = body.shippingAddress === undefined
          ? {}
          : isPlainRecord(body.shippingAddress)
            ? body.shippingAddress
            : null;
        if (!fulfillmentDate || !requestedAddress) return json(request, { error: "取貨／配送日期或地址格式無效。" }, 400);
        if (shippingMethod === "pickup" && await env.DB.prepare("SELECT closed_date FROM pickup_closures WHERE closed_date = ?1 LIMIT 1").bind(fulfillmentDate).first()) {
          return json(request, { error: "這一天店休無法取貨，請改選其他日期。" }, 400);
        }
        const savedAddress = sessionUser
          ? await env.DB.prepare("SELECT full_name AS fullName, phone, address, city, zip FROM user_addresses WHERE user_id = ?1 ORDER BY is_default DESC, id ASC LIMIT 1").bind(sessionUser.id).first<Record<string, unknown>>()
          : null;
        const shippingAddress = { ...(savedAddress || {}), ...requestedAddress };
        const name = strictTextFromBody(shippingAddress, "fullName", sessionUser?.name || body.name, 120, true);
        const email = strictEmailInput(Object.prototype.hasOwnProperty.call(body, "email") ? body.email : sessionUser?.email);
        const phone = strictTextFromBody(shippingAddress, "phone", sessionUser?.phone || body.phone, 50, true);
        const address = strictTextFromBody(shippingAddress, "address", "", 500);
        const city = strictTextFromBody(shippingAddress, "city", "", 100);
        const zip = strictTextFromBody(shippingAddress, "zip", "", 20);
        const customerNote = strictTextInput(body.customerNote, 2000);
        if (!name || !email || !phone || address === null || city === null || zip === null || customerNote === null) {
          return json(request, { error: "請填寫姓名、電子信箱、電話與取貨／配送日期。" }, 400);
        }
        if (shippingMethod !== "pickup" && (!address || !city || !zip)) {
          return json(request, { error: "宅配訂單請填寫地址、縣市與郵遞區號。" }, 400);
        }

        const shippingFee = shippingMethod === "frozen" ? frozenShippingFee(cart.items) : 0;
        const discount = coupon.discount;
        const total = Number((cart.subtotal + shippingFee - discount).toFixed(2));
        const orderNumber = `S${Date.now().toString(36).toUpperCase()}-${randomToken().slice(0, 8).toUpperCase()}`;
        const addressJson = JSON.stringify({
          fullName: name,
          phone,
          address,
          city,
          zip,
        });

        const checkoutStatements = [env.DB.prepare(`
          INSERT INTO orders (
            user_id, order_number, total_amount, status, customer_name, customer_email,
            customer_phone, shipping_method, shipping_address, fulfillment_date,
            customer_note, shipping_fee, discount_amount, stock_reserved_at
          )
          SELECT ?1, ?2, ?3, 'pending_payment', ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, CURRENT_TIMESTAMP
          WHERE EXISTS (SELECT 1 FROM cart_items WHERE guest_id = ?13)
            AND NOT EXISTS (
              SELECT 1
              FROM (
                SELECT product_id, SUM(quantity) AS requested_quantity
                FROM cart_items WHERE guest_id = ?13 GROUP BY product_id
              ) requested
              LEFT JOIN products p ON p.id = requested.product_id
              WHERE p.id IS NULL OR p.is_active != 1 OR p.stock < requested.requested_quantity
            )
        `).bind(
          sessionUser?.id || null,
          orderNumber,
          total,
          name,
          email,
          phone,
          shippingMethod,
          addressJson,
          fulfillmentDate,
          customerNote || "",
          shippingFee,
          discount,
          guestId,
        )];
        for (const item of cart.items) {
          checkoutStatements.push(env.DB.prepare(`
            INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
            SELECT id, ?2, ?3, ?4, ?5 FROM orders WHERE order_number = ?1
          `).bind(orderNumber, item.dbProductId, item.title, item.priceValue, item.qty));
        }
        const requestedByProduct = new Map<number, number>();
        for (const item of cart.items) {
          const productId = Number(item.dbProductId || 0);
          requestedByProduct.set(productId, (requestedByProduct.get(productId) || 0) + Number(item.qty || 0));
        }
        for (const [productId, requestedQuantity] of requestedByProduct) {
          checkoutStatements.push(env.DB.prepare(`
            UPDATE products
            SET stock = stock - ?1, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?2 AND stock >= ?1
              AND EXISTS (SELECT 1 FROM orders WHERE order_number = ?3 AND stock_released_at IS NULL)
          `).bind(requestedQuantity, productId, orderNumber));
        }
        const checkoutResults = await env.DB.batch(checkoutStatements);
        if (!checkoutResults[0]?.meta.changes) {
          return json(request, { error: "部分商品庫存已變動，請重新整理購物車後再結帳。" }, 409, owner.browserId);
        }

        const order = await env.DB.prepare("SELECT id, order_number, total_amount, status, created_at FROM orders WHERE order_number = ?1").bind(orderNumber).first<Record<string, unknown>>();
        if (sessionUser) {
          await env.DB.prepare(`
            UPDATE users SET name = ?1, phone = ?2, updated_at = CURRENT_TIMESTAMP WHERE id = ?3
          `).bind(name, phone, sessionUser.id).run();

          const city = textField(shippingAddress.city, 100);
          const zip = textField(shippingAddress.zip, 20);
          if (address || city || zip) {
            const existingAddress = await env.DB.prepare(`
              SELECT id FROM user_addresses WHERE user_id = ?1 ORDER BY is_default DESC, id ASC LIMIT 1
            `).bind(sessionUser.id).first<{ id: number }>();
            if (existingAddress) {
              await env.DB.prepare(`
                UPDATE user_addresses
                SET full_name = ?1, phone = ?2, address = ?3, city = ?4, zip = ?5, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?6
              `).bind(name, phone, address, city, zip, existingAddress.id).run();
            } else {
              await env.DB.prepare(`
                INSERT INTO user_addresses (user_id, label, full_name, phone, address, city, zip)
                VALUES (?1, 'default', ?2, ?3, ?4, ?5, ?6)
              `).bind(sessionUser.id, name, phone, address, city, zip).run();
            }
          }
        }
        await env.DB.prepare("DELETE FROM cart_items WHERE guest_id = ?1").bind(guestId).run();
        return json(request, {
          order: { ...order, id: orderNumber, total },
          email: { status: "pending", recipient: email },
        }, 201, owner.browserId);
      }

      if (url.pathname === "/api/line-pay/request" && request.method === "POST") {
        if (!(await allowRateLimit(env, request, "line-pay-ip", 30, 15 * 60))) {
          return noStoreJson(request, { error: "付款請求次數過多，請稍後再試。" }, 429);
        }
        const sessionUser = await getSessionUser(env, request);
        if (!sessionUser) return json(request, { error: "請先登入會員，再使用 LINE Pay 付款。" }, 401);
        if (!(await allowRateLimit(env, request, "line-pay-user", 10, 15 * 60, `user:${sessionUser.id}`))) {
          return noStoreJson(request, { error: "付款請求次數過多，請稍後再試。" }, 429);
        }
        const body = await parseBody(request);
        const orderId = strictTextInput(body.orderId, 100, true);
        if (!orderId) return json(request, { error: "找不到待付款訂單。" }, 400);

        const row = await env.DB.prepare(`
          SELECT * FROM orders WHERE order_number = ?1 AND user_id = ?2 LIMIT 1
        `).bind(orderId, sessionUser.id).first<Record<string, unknown>>();
        if (!row) return json(request, { error: "找不到待付款訂單。" }, 404);
        if (row.stock_released_at || String(row.status || "") === "cancelled") return json(request, { error: "此訂單已取消並歸還庫存，請重新下單。" }, 409);
        if (!["created", "pending", "pending_payment"].includes(String(row.status || ""))) {
          return json(request, { error: "訂單已進入處理流程，請聯絡店家確認付款。" }, 409);
        }
        if (String(row.payment_status || "") === "paid") return json(request, { error: "此訂單已完成付款。" }, 409);
        const callbackExpiresAt = Date.parse(String(row.payment_callback_expires_at || ""));
        if (String(row.payment_status || "") === "pending" && String(row.payment_url || "").trim()
          && Number.isFinite(callbackExpiresAt) && callbackExpiresAt > Date.now()) {
          return json(request, { orderId, paymentUrl: String(row.payment_url) });
        }
        if (["requesting", "confirming"].includes(String(row.payment_status || ""))) {
          const claimedAt = Date.parse(String(row.payment_request_claimed_at || row.payment_confirm_claimed_at || ""));
          if (Number.isFinite(claimedAt) && claimedAt > Date.now() - 5 * 60 * 1000) {
            return noStoreJson(request, { error: "此訂單付款正在建立中，請稍候再試。" }, 409);
          }
          await env.DB.prepare(`
            UPDATE orders
            SET payment_status = CASE WHEN payment_status = 'confirming' THEN 'pending' ELSE 'unpaid' END,
                payment_request_claimed_at = NULL, payment_confirm_claimed_at = NULL,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?1 AND payment_status IN ('requesting', 'confirming')
          `).bind(row.id).run();
        }
        if (!(await allowRateLimit(env, request, "line-pay-order", 3, 60 * 60, `user:${sessionUser.id}:order:${orderId}`))) {
          return noStoreJson(request, { error: "此訂單付款請求次數過多，請稍後再試。" }, 429);
        }

        const config = linePayConfig(env);
        if (!config.channelId || !config.channelSecret) {
          return json(request, { error: "LINE Pay 正式環境尚未設定，請聯絡店家。" }, 503);
        }
        const amount = Math.round(Number(row.total_amount || 0));
        if (!Number.isFinite(amount) || amount <= 0) return json(request, { error: "訂單金額無效。" }, 400);
        const claimed = await env.DB.prepare(`
          UPDATE orders
          SET payment_status = 'requesting', payment_request_claimed_at = CURRENT_TIMESTAMP,
              payment_confirm_claimed_at = NULL, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?1 AND user_id = ?2 AND payment_status NOT IN ('paid', 'requesting', 'confirming')
        `).bind(row.id, sessionUser.id).run();
        if (!claimed.meta.changes) return noStoreJson(request, { error: "此訂單付款正在建立中，請稍候再試。" }, 409);
        const paymentRequestId = `${orderId}-${randomToken()}`;
        const callbackToken = randomToken();
        const callbackTokenHash = await sha256Hex(callbackToken);
        const paymentCallbackExpiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        const confirmUrl = new URL("/api/line-pay/confirm", config.siteOrigin);
        const cancelUrl = new URL("/api/line-pay/cancel", config.siteOrigin);
        confirmUrl.searchParams.set("callbackToken", callbackToken);
        cancelUrl.searchParams.set("callbackToken", callbackToken);
        const paymentBody = {
          amount,
          currency: "TWD",
          orderId: paymentRequestId,
          packages: [{
            id: paymentRequestId,
            amount,
            products: [{ id: orderId, name: `森森點心坊訂單 ${orderId}`, quantity: 1, price: amount }],
          }],
          redirectUrls: {
            confirmUrl: confirmUrl.toString(),
            cancelUrl: cancelUrl.toString(),
          },
        };
        const result = await callLinePay(env, `${LINE_PAY_API_PATH}/request`, paymentBody);
        const returnCode = String(result.returnCode || "");
        const info = (result.info || {}) as Record<string, unknown>;
        const paymentUrl = String(((info.paymentUrl || {}) as Record<string, unknown>).web || "").trim();
        const transactionId = String(info.transactionId || "").trim();
        if (returnCode !== "0000" || !paymentUrl || !transactionId) {
          console.error(JSON.stringify({
            event: "payment_request_failed",
            provider: "line_pay",
            returnCode: returnCode.slice(0, 32),
            at: new Date().toISOString(),
          }));
          await env.DB.prepare("UPDATE orders SET payment_status = 'unpaid', payment_request_claimed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?1 AND payment_status = 'requesting'").bind(row.id).run();
          return json(request, { error: "目前無法連線到 LINE Pay，請稍後再試。" }, 502);
        }
        const stored = await env.DB.prepare(`
          UPDATE orders
          SET payment_method = 'linepay', payment_status = 'pending', payment_transaction_id = ?1,
              payment_request_id = ?2, payment_url = ?3, payment_callback_expires_at = ?4,
              payment_callback_used_at = NULL, payment_callback_token_hash = ?5,
              payment_request_claimed_at = NULL, status = 'pending_payment', updated_at = CURRENT_TIMESTAMP
          WHERE id = ?6 AND payment_status = 'requesting'
        `).bind(transactionId, paymentRequestId, paymentUrl, paymentCallbackExpiresAt, callbackTokenHash, row.id).run();
        if (!stored.meta.changes) return noStoreJson(request, { error: "付款狀態已變更，請重新整理訂單。" }, 409);
        return json(request, { orderId, paymentUrl });
      }

      if (url.pathname === "/api/line-pay/confirm" && request.method === "GET") {
        const paymentRequestId = String(url.searchParams.get("orderId") || "").trim();
        const transactionId = String(url.searchParams.get("transactionId") || "").trim();
        const row = paymentRequestId
          ? await env.DB.prepare("SELECT * FROM orders WHERE payment_request_id = ?1 LIMIT 1").bind(paymentRequestId).first<Record<string, unknown>>()
          : null;
        if (!row || !transactionId || String(row.payment_transaction_id || "") !== transactionId) {
          return paymentRedirect(env, String(row?.order_number || ""), "failed");
        }
        const callbackToken = strictTextInput(url.searchParams.get("callbackToken"), 200, true);
        const callbackTokenHash = String(row.payment_callback_token_hash || "").trim();
        if (callbackTokenHash && (!callbackToken || !secureStringEqual(await sha256Hex(callbackToken), callbackTokenHash))) {
          return paymentRedirect(env, String(row.order_number), "failed");
        }
        if (String(row.payment_status || "") === "paid") return paymentRedirect(env, String(row.order_number), "success");
        const callbackExpiresAt = Date.parse(String(row.payment_callback_expires_at || ""));
        if (!Number.isFinite(callbackExpiresAt) || callbackExpiresAt <= Date.now() || String(row.payment_callback_used_at || "")) {
          return paymentRedirect(env, String(row.order_number), "failed");
        }

        const amount = Math.round(Number(row.total_amount || 0));
        if (!Number.isFinite(amount) || amount <= 0) return paymentRedirect(env, String(row.order_number), "failed");
        if (String(row.payment_status || "") === "confirming") {
          const claimedAt = Date.parse(String(row.payment_confirm_claimed_at || ""));
          if (Number.isFinite(claimedAt) && claimedAt > Date.now() - 5 * 60 * 1000) {
            return paymentRedirect(env, String(row.order_number), "failed");
          }
          await env.DB.prepare("UPDATE orders SET payment_status = 'pending', payment_confirm_claimed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?1 AND payment_status = 'confirming'").bind(row.id).run();
        }
        const claimed = await env.DB.prepare(`
          UPDATE orders
          SET payment_status = 'confirming', payment_confirm_claimed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?1 AND payment_status = 'pending' AND payment_callback_used_at IS NULL
        `).bind(row.id).run();
        if (!claimed.meta.changes) return paymentRedirect(env, String(row.order_number), "success");
        const result = await callLinePay(env, `${LINE_PAY_API_PATH}/${encodeURIComponent(transactionId)}/confirm`, { amount, currency: "TWD" });
        if (String(result.returnCode || "") !== "0000") {
          console.error(JSON.stringify({
            event: "payment_confirmation_failed",
            provider: "line_pay",
            returnCode: String(result.returnCode || "").slice(0, 32),
            at: new Date().toISOString(),
          }));
          await env.DB.prepare("UPDATE orders SET payment_status = 'failed', payment_callback_used_at = CURRENT_TIMESTAMP, payment_confirm_claimed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?1 AND payment_status = 'confirming' AND payment_callback_used_at IS NULL").bind(row.id).run();
          return paymentRedirect(env, String(row.order_number), "failed");
        }
        const finalized = await env.DB.prepare(`
          UPDATE orders
          SET status = 'processing', payment_status = 'paid', paid_at = CURRENT_TIMESTAMP,
              payment_callback_used_at = CURRENT_TIMESTAMP, payment_confirm_claimed_at = NULL, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?1 AND payment_status = 'confirming' AND payment_callback_used_at IS NULL
        `).bind(row.id).run();
        if (!finalized.meta.changes) return paymentRedirect(env, String(row.order_number), "success");
        const items = await env.DB.prepare(`
          SELECT oi.product_name AS title, oi.price AS priceValue, oi.quantity AS qty
          FROM order_items oi
          WHERE oi.order_id = ?1 ORDER BY oi.id ASC
        `).bind(row.id).all<Record<string, unknown>>();
        await sendOrderCreatedEmail(env, { ...row, status: "processing", payment_status: "paid" }, items.results);
        return paymentRedirect(env, String(row.order_number), "success");
      }

      if (url.pathname === "/api/line-pay/cancel" && request.method === "GET") {
        const paymentRequestId = String(url.searchParams.get("orderId") || "").trim();
        const row = paymentRequestId
          ? await env.DB.prepare("SELECT id, order_number, payment_status, payment_callback_expires_at, payment_callback_used_at, payment_callback_token_hash FROM orders WHERE payment_request_id = ?1 LIMIT 1").bind(paymentRequestId).first<{ id: number; order_number: string; payment_status: string; payment_callback_expires_at: string | null; payment_callback_used_at: string | null; payment_callback_token_hash: string | null }>()
          : null;
        const callbackToken = strictTextInput(url.searchParams.get("callbackToken"), 200, true);
        const callbackTokenHash = String(row?.payment_callback_token_hash || "").trim();
        const callbackExpiresAt = Date.parse(String(row?.payment_callback_expires_at || ""));
        if (row && callbackTokenHash && (!callbackToken || !secureStringEqual(await sha256Hex(callbackToken), callbackTokenHash))) {
          return paymentRedirect(env, String(row.order_number || ""), "failed");
        }
        if (row && row.payment_status === "pending" && Number.isFinite(callbackExpiresAt) && callbackExpiresAt > Date.now() && !row.payment_callback_used_at) {
          const cancelled = await env.DB.prepare("UPDATE orders SET payment_status = 'cancelled', payment_callback_used_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?1 AND payment_status != 'paid' AND payment_callback_used_at IS NULL").bind(row.id).run();
          if (cancelled.meta.changes) await releaseOrderStock(env, row.id);
        }
        return paymentRedirect(env, String(row?.order_number || ""), "cancelled");
      }

      if (url.pathname.startsWith("/images/") && request.method === "GET") {
        return imageResponse(request, env);
      }

      if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
        return json(request, { error: "找不到 API 路徑。" }, 404);
      }
      return json(request, { error: "找不到 API 路徑。" }, 404);
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return json(request, { error: "請求內容過大，請縮短內容後再試。" }, 413);
      }
      const requestId = crypto.randomUUID();
      const detail = error instanceof Error ? error.message : String(error);
      console.error("Worker request failed", { requestId, method: request.method, path: url.pathname, detail });
      const message = /no such table|no such column/i.test(detail)
        ? "會員資料庫尚未完成初始化，請先執行 D1 migration。"
        : "服務暫時無法處理請求。";
      return json(request, { error: message, requestId }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
