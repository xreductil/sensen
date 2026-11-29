import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_ENV_PATH = path.join(__dirname, '.env');
const ENV_PATH = fs.existsSync(LOCAL_ENV_PATH) ? LOCAL_ENV_PATH : path.resolve(__dirname, '../../.env');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 0) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] == null) process.env[key] = value;
  }
}

loadEnvFile(ENV_PATH);

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const IMAGE_UPLOAD_ROOT = path.resolve(ROOT, '..', 'data', 'images');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const PRODUCTS_PATH = path.join(DATA_DIR, 'sensen-products.json');
const TOP_HOUSE_PRODUCTS_PATH = path.join(DATA_DIR, 'sensen-top-house-products.json');
const TOP_HOUSE_CATEGORY_BY_ID = new Map([
  ['top-house-boston-classic', '頂家彌月｜波士頓派系列'],
  ['top-house-boston-new', '頂家彌月｜波士頓派系列'],
  ['top-house-pa1-boston-gift', '頂家彌月｜波士頓派系列'],
  ['top-house-pa2-boston-gift', '頂家彌月｜波士頓派系列'],
  ['top-house-pa3-boston-gift', '頂家彌月｜波士頓派系列'],
  ['top-house-pa4-boston-gift', '頂家彌月｜波士頓派系列'],
  ['top-house-c1-big-bear', '頂家彌月｜大熊禮盒'],
  ['top-house-c2-big-bear', '頂家彌月｜大熊禮盒'],
  ['top-house-c3-big-bear', '頂家彌月｜大熊禮盒'],
  ['top-house-c4-big-bear', '頂家彌月｜大熊禮盒'],
  ['top-house-b1-little-bear', '頂家彌月｜小熊禮盒'],
  ['top-house-b2-little-bear', '頂家彌月｜小熊禮盒'],
  ['top-house-b3-little-bear', '頂家彌月｜小熊禮盒'],
  ['top-house-b4-little-bear', '頂家彌月｜小熊禮盒'],
  ['top-house-l1-country-cheese', '頂家彌月｜鄉村乳酪禮盒'],
  ['top-house-l2-country-cheese', '頂家彌月｜鄉村乳酪禮盒'],
  ['top-house-l3-country-cheese', '頂家彌月｜鄉村乳酪禮盒'],
  ['top-house-k1-creme-brulee', '頂家彌月｜圓圓派'],
  ['top-house-k2-pistachio-marble', '頂家彌月｜圓圓派'],
  ['top-house-k3-cheesecake', '頂家彌月｜圓圓派'],
  ['top-house-k4-light-cheesecake', '頂家彌月｜圓圓派'],
  ['top-house-k5-belgian-chocolate', '頂家彌月｜圓圓派'],
  ['top-house-k6-lemon-cheesecake', '頂家彌月｜圓圓派'],
  ['top-house-a1-strawberry-marble', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a2-honey-cake', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a3-blueberry-angel', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a4-lemon-love', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a5-classic-chocolate', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a6-left-bank-coffee-roll', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a7-vanilla-napoleon', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a7-chocolate-napoleon', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a8-earl-grey-roll', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a9-mocha-chocolate', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a10-violet', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a11-japanese-layer', '頂家彌月｜彌月長條蛋糕'],
  ['top-house-a12-osmanthus-oolong', '頂家彌月｜彌月長條蛋糕'],
]);
const TOP_HOUSE_ORIGINAL_PRICE_BY_ID = new Map([
  ['top-house-boston-classic', 520],
  ['top-house-pa1-boston-gift', 635],
  ['top-house-pa2-boston-gift', 690],
  ['top-house-pa3-boston-gift', 685],
  ['top-house-pa4-boston-gift', 880],
  ['top-house-c1-big-bear', 835],
  ['top-house-c2-big-bear', 670],
  ['top-house-c3-big-bear', 875],
  ['top-house-c4-big-bear', 785],
  ['top-house-b1-little-bear', 720],
  ['top-house-b2-little-bear', 530],
  ['top-house-b3-little-bear', 475],
  ['top-house-b4-little-bear', 515],
  ['top-house-l1-country-cheese', 1145],
  ['top-house-l2-country-cheese', 1355],
  ['top-house-l3-country-cheese', 1000],
  ['top-house-k1-creme-brulee', 760],
  ['top-house-k2-pistachio-marble', 760],
  ['top-house-k3-cheesecake', 760],
  ['top-house-k4-light-cheesecake', 670],
  ['top-house-k5-belgian-chocolate', 670],
  ['top-house-k6-lemon-cheesecake', 670],
  ['top-house-a1-strawberry-marble', 360],
  ['top-house-a2-honey-cake', 360],
  ['top-house-a3-blueberry-angel', 360],
  ['top-house-a4-lemon-love', 360],
  ['top-house-a5-classic-chocolate', 360],
  ['top-house-a6-left-bank-coffee-roll', 580],
  ['top-house-a7-vanilla-napoleon', 580],
  ['top-house-a7-chocolate-napoleon', 580],
  ['top-house-a8-earl-grey-roll', 580],
  ['top-house-a9-mocha-chocolate', 580],
  ['top-house-a10-violet', 580],
  ['top-house-a11-japanese-layer', 580],
  ['top-house-a12-osmanthus-oolong', 580],
]);
const DRINK_PRODUCTS_PATH = path.join(DATA_DIR, 'sensen-drink-products.json');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 8081);
const LINE_CHANNEL_ID = process.env.LINE_CHANNEL_ID || '';
const LINE_CHANNEL_SECRET = process.env.LINE_CHANNEL_SECRET || '';
const LINE_CALLBACK_URL = process.env.LINE_CALLBACK_URL || 'https://www.aq-webdesign.com/auth/line/callback';
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const ORDER_EMAIL_FROM = process.env.ORDER_EMAIL_FROM || '森森點心坊 <orders@example.com>';
const IS_PRODUCTION = ['production', 'prod'].includes(String(process.env.NODE_ENV || process.env.PATRIA_ENV || '').toLowerCase())
  || String(process.env.VERCEL_ENV || '').toLowerCase() === 'production'
  || String(process.env.CF_PAGES || '') === '1';
const LEGACY_BACKEND_ENABLED = /^(1|true|yes)$/i.test(String(process.env.ENABLE_LEGACY_BACKEND || '').trim());
if (!LEGACY_BACKEND_ENABLED) {
  console.error('Legacy sensen-backend is disabled. Set ENABLE_LEGACY_BACKEND=true only for intentional local testing.');
  process.exit(1);
}
if (IS_PRODUCTION && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET is required in production.');
}
// Never use a predictable fallback. Local sessions are intentionally invalidated
// when the process restarts unless SESSION_SECRET is supplied in .env.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = IS_PRODUCTION ? '__Host-patria_session' : 'patria_session';
const GUEST_COOKIE = IS_PRODUCTION ? '__Host-patria_guest' : 'patria_guest';
const COOKIE_SECURE = IS_PRODUCTION || process.env.COOKIE_SECURE === 'true';
const MEMBER_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;
const DEFAULT_FRONTEND_ORIGIN = 'http://127.0.0.1:3000';
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || process.env.FRONTEND_ORIGIN || process.env.VITE_API_BASE_URL || DEFAULT_FRONTEND_ORIGIN)
    .split(',')
    .map(origin => origin.trim().replace(/\/$/, ''))
    .filter(Boolean)
);
if (!IS_PRODUCTION) {
  ALLOWED_ORIGINS.add('http://localhost:5173');
  ALLOWED_ORIGINS.add('http://127.0.0.1:5173');
  ALLOWED_ORIGINS.add('http://localhost:' + PORT);
  ALLOWED_ORIGINS.add('http://127.0.0.1:' + PORT);
}
const RATE_BUCKETS = new Map();
fs.mkdirSync(DATA_DIR, { recursive: true });
const DEFAULT_COUPONS = [
  { code: 'WELCOME15', label: 'Welcome 15% off', type: 'percent', value: 15, min: 0, enabled: true },
  { code: 'PATRIA10', label: 'Patria 10% off', type: 'percent', value: 10, min: 0, enabled: true },
  { code: 'FAMILY5', label: '$5 family order discount', type: 'fixed', value: 5, min: 40, enabled: true }
];

if (!fs.existsSync(DB_PATH)) writeDb({ users: [], sessions: {}, sessionStorageVersion: 2, lineStates: {}, lineTickets: {}, guestCarts: {}, userCarts: {}, orders: [], productOverrides: {}, productAdditions: [], deletedProducts: [], reservations: [], messages: [], subscribers: [], searches: [], coupons: DEFAULT_COUPONS, news: [] });

// This deprecated backend has no complete MFA implementation. Refuse to start
// if its local data contains any privileged account, so an explicit opt-in
// cannot accidentally expose an administrator password-only login path.
const legacyStartupUsers = readDb().users;
if (legacyStartupUsers.some(isAdminUser)) {
  console.error('Legacy sensen-backend refuses to start while privileged accounts exist. Use the Worker API for administrator access.');
  process.exit(1);
}

function readDb() {
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  if (db.sessionStorageVersion !== 2) {
    // Invalidate legacy bearer-token keys once when upgrading this deprecated
    // local backend. New sessions are stored as SHA-256 digests only.
    db.sessions = {};
    db.lineTickets = {};
    db.sessionStorageVersion = 2;
    writeDb(db);
  }
  db.users ||= [];
  db.sessions ||= {};
  db.lineStates ||= {};
  db.lineTickets ||= {};
  db.guestCarts ||= {};
  db.userCarts ||= {};
  db.orders ||= [];
  db.productOverrides ||= {};
  db.productAdditions ||= [];
  db.deletedProducts ||= [];
  db.reservations ||= [];
  db.messages ||= [];
  db.subscribers ||= [];
  db.searches ||= [];
  db.coupons ||= DEFAULT_COUPONS;
  db.news ||= [];
  // Keep legacy Patria/sample orders out of the SenSen customer and admin views.
  // Orders created from the current SenSen product catalog remain available.
  const sensenProductIds = new Set([
    ...productsFromData().map(product => product.id),
    ...(db.productAdditions || []).map(product => product.id)
  ]);
  const validOrders = db.orders.filter(order => {
    const items = Array.isArray(order.items) ? order.items : [];
    return items.length > 0 && items.every(item => sensenProductIds.has(item.productId || item.id));
  });
  if (validOrders.length !== db.orders.length) {
    db.orders = validOrders;
    writeDb(db);
  }
  db.users = db.users.map(normalizeUser);
  return db;
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function hashSessionToken(sessionToken) {
  return crypto.createHash('sha256').update(String(sessionToken)).digest('hex');
}

function saveSession(db, sessionToken, userId) {
  const user = db.users.find(item => item.id === userId);
  const privileged = ['admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager'].includes(String(user?.role || '').trim().toLowerCase());
  db.sessions[hashSessionToken(sessionToken)] = {
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: Date.now() + (privileged ? ADMIN_SESSION_TTL_SECONDS : MEMBER_SESSION_TTL_SECONDS) * 1000
  };
}

function corsHeaders(req) {
  const origin = String(req && req.headers.origin || '').replace(/\/$/, '');
  const headers = {
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin'
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function originAllowed(req) {
  const origin = String(req.headers.origin || '').replace(/\/$/, '');
  return !origin || ALLOWED_ORIGINS.has(origin);
}

function send(res, status, data, extraHeaders = {}) {
  const req = res._patriaReq;
  const setCookies = [
    ...(res._patriaGuestCookie ? [res._patriaGuestCookie] : []),
    ...(extraHeaders['Set-Cookie'] ? (Array.isArray(extraHeaders['Set-Cookie']) ? extraHeaders['Set-Cookie'] : [extraHeaders['Set-Cookie']]) : [])
  ];
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    ...corsHeaders(req),
    ...extraHeaders
  };
  delete headers['Set-Cookie'];
  if (setCookies.length) headers['Set-Cookie'] = setCookies;
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

function readMultipartImage(req) {
  const contentType = String(req.headers['content-type'] || '');
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  const boundary = boundaryMatch?.[1] || boundaryMatch?.[2]?.trim();
  if (!boundary) {
    const error = new Error('圖片上傳格式不正確。');
    error.status = 400;
    return Promise.reject(error);
  }
  const maxBodySize = 9 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBodySize) {
        settled = true;
        const error = new Error('圖片不可超過 8 MB。');
        error.status = 413;
        reject(error);
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      const buffer = Buffer.concat(chunks);
      const marker = Buffer.from(`--${boundary}`);
      const headerSeparator = Buffer.from('\r\n\r\n');
      const fields = {};
      let file = null;
      let cursor = buffer.indexOf(marker);
      while (cursor >= 0) {
        const partStart = cursor + marker.length;
        if (buffer.subarray(partStart, partStart + 2).toString() === '--') break;
        const headersStart = buffer.subarray(partStart, partStart + 2).toString() === '\r\n' ? partStart + 2 : partStart;
        const headersEnd = buffer.indexOf(headerSeparator, headersStart);
        if (headersEnd < 0) break;
        const nextBoundary = buffer.indexOf(marker, headersEnd + headerSeparator.length);
        if (nextBoundary < 0) break;
        const headers = buffer.subarray(headersStart, headersEnd).toString('utf8');
        const disposition = headers.match(/content-disposition:[^\r\n]*\bname="([^"]+)"[^\r\n]*/i);
        if (disposition) {
          const name = disposition[1];
          const dataEnd = Math.max(headersEnd + headerSeparator.length, nextBoundary - 2);
          const data = buffer.subarray(headersEnd + headerSeparator.length, dataEnd);
          const partType = headers.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim() || '';
          if (name === 'image' && /filename="[^"]*"/i.test(headers)) file = { data, contentType: partType };
          else fields[name] = data.toString('utf8');
        }
        cursor = nextBoundary;
      }
      resolve({ file, fields });
    });
    req.on('error', error => {
      if (!settled) reject(error);
    });
  });
}

function token() {
  return crypto.randomBytes(32).toString('hex');
}

function hmac(value) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(value).digest('hex');
}

function signedCookieValue(value) {
  return 's:' + value + '.' + hmac(value);
}

function unsignCookieValue(value) {
  const raw = decodeURIComponent(String(value || ''));
  if (!raw.startsWith('s:')) return null;
  const dot = raw.lastIndexOf('.');
  if (dot < 3) return null;
  const payload = raw.slice(2, dot);
  const signature = raw.slice(dot + 1);
  const expected = hmac(payload);
  if (signature.length !== expected.length) return null;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected)) ? payload : null;
}

function parseCookies(req) {
  return String(req.headers.cookie || '').split(';').reduce((cookies, part) => {
    const index = part.indexOf('=');
    if (index < 0) return cookies;
    cookies[part.slice(0, index).trim()] = part.slice(index + 1).trim();
    return cookies;
  }, {});
}

function cookieOptions(maxAge) {
  return 'HttpOnly; Path=/; SameSite=Lax; Max-Age=' + maxAge + (COOKIE_SECURE ? '; Secure' : '');
}

function sessionCookie(sessionToken, role = 'customer') {
  const privileged = ['admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager'].includes(String(role || '').trim().toLowerCase());
  return SESSION_COOKIE + '=' + encodeURIComponent(signedCookieValue(sessionToken)) + '; ' + cookieOptions(privileged ? ADMIN_SESSION_TTL_SECONDS : MEMBER_SESSION_TTL_SECONDS);
}

function clearSessionCookie() {
  return SESSION_COOKIE + '=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0' + (COOKIE_SECURE ? '; Secure' : '');
}

function guestCookie(guestId) {
  return GUEST_COOKIE + '=' + encodeURIComponent(signedCookieValue(guestId)) + '; ' + cookieOptions(180 * 24 * 60 * 60);
}

function lineConfigured() {
  return Boolean(LINE_CHANNEL_ID && LINE_CHANNEL_SECRET && LINE_CALLBACK_URL);
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

async function lineTokenExchange(code) {
  const response = await fetch('https://api.line.me/oauth2/v2.1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: LINE_CALLBACK_URL,
      client_id: LINE_CHANNEL_ID,
      client_secret: LINE_CHANNEL_SECRET
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'LINE token exchange failed.');
  return data;
}

async function lineProfile(accessToken) {
  const response = await fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: 'Bearer ' + accessToken }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'LINE profile request failed.');
  return data;
}

async function lineVerifyIdToken(idToken, nonce) {
  const response = await fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ id_token: idToken, client_id: LINE_CHANNEL_ID, nonce })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'LINE ID token verification failed.');
  return data;
}

function lineCallbackPage(res, message) {
  res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><meta charset="utf-8"><title>LINE Login</title><p>' + String(message).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</p>');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.pbkdf2Sync(password, salt, 120000, 64, 'sha512').toString('hex');
  return { salt, hash };
}

function verifyPassword(password, user) {
  if (!user?.passwordHash || !/^[a-f0-9]{128}$/i.test(String(user.passwordHash))) return false;
  const check = hashPassword(password, user.salt);
  const expected = Buffer.from(user.passwordHash, 'hex');
  const actual = Buffer.from(check.hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function getAuth(req, db) {
  const cookies = parseCookies(req);
  let sessionToken = unsignCookieValue(cookies[SESSION_COOKIE]);
  if (!sessionToken && !IS_PRODUCTION) {
    const header = req.headers.authorization || '';
    sessionToken = header.startsWith('Bearer ') ? header.slice(7) : '';
  }
  const sessionKey = sessionToken && hashSessionToken(sessionToken);
  const session = sessionKey && db.sessions[sessionKey];
  if (!session) return null;
  const user = db.users.find(u => u.id === session.userId);
  if (!user) return null;
  const privileged = ['admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager'].includes(String(user.role || '').trim().toLowerCase());
  const fallbackExpiry = Date.parse(String(session.createdAt || "")) + (privileged ? ADMIN_SESSION_TTL_SECONDS : MEMBER_SESSION_TTL_SECONDS) * 1000;
  const expiresAt = Number(session.expiresAt || fallbackExpiry);
  return Number.isFinite(expiresAt) && expiresAt > Date.now() ? { user, sessionToken, sessionKey } : null;
}

function getGuestId(req, res) {
  const cookies = parseCookies(req);
  const existing = unsignCookieValue(cookies[GUEST_COOKIE]);
  if (existing) return existing;
  const guestId = token();
  res._patriaGuestCookie = guestCookie(guestId);
  return guestId;
}

function normalizeUser(user) {
  const role = user.role || (user.isAdmin === true ? 'admin' : 'customer');
  return {
    ...user,
    role,
    isAdmin: user.isAdmin === true || ['admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager'].includes(role)
  };
}

const ADMIN_ROLE_PERMISSIONS = {
  admin: new Set(['*']),
  viewer: new Set(['dashboard:read', 'content:read', 'inventory:read', 'orders:read', 'customers:read', 'engagement:read', 'marketing:read', 'loyalty:read']),
  support: new Set(['dashboard:read', 'orders:read', 'orders:write', 'customers:read', 'engagement:read']),
  content_manager: new Set(['dashboard:read', 'content:read', 'content:write', 'inventory:read', 'inventory:write']),
  order_manager: new Set(['dashboard:read', 'orders:read', 'orders:write', 'customers:read', 'engagement:read']),
  marketing_manager: new Set(['dashboard:read', 'marketing:read', 'marketing:write'])
};

function isAdminUser(user) {
  return Boolean(user && (user.isAdmin === true || Object.prototype.hasOwnProperty.call(ADMIN_ROLE_PERMISSIONS, String(user.role || '').trim().toLowerCase())));
}

function adminPermissionForRequest(pathName, method) {
  if (pathName === '/api/admin/summary') return 'dashboard:read';
  if (pathName === '/api/admin/points/rules') return method === 'GET' ? 'loyalty:read' : 'loyalty:write';
  if (pathName === '/api/admin/images' || pathName === '/api/admin/news') return method === 'GET' ? 'content:read' : 'content:write';
  if (pathName === '/api/admin/products' || pathName === '/api/admin/categories') return method === 'GET' ? 'inventory:read' : 'inventory:write';
  if (pathName === '/api/admin/orders') return 'orders:read';
  if (pathName === '/api/admin/orders/status') return 'orders:write';
  if (pathName === '/api/admin/customers') return 'customers:read';
  if (pathName === '/api/admin/engagement') return 'engagement:read';
  if (pathName === '/api/admin/coupons') return method === 'GET' ? 'marketing:read' : 'marketing:write';
  return 'admin:read';
}

function requireAdmin(res, auth, permission = 'admin:read') {
  if (!auth) {
    send(res, 401, { error: 'Admin login required.' });
    return false;
  }
  const role = String(auth.user.role || '').trim().toLowerCase();
  const permissions = ADMIN_ROLE_PERMISSIONS[role];
  if (!permissions || (!permissions.has('*') && !permissions.has(permission))) {
    send(res, 403, { error: 'Administrator role required.' });
    return false;
  }
  return true;
}

function clientIp(req) {
  return String(req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
    .split(',')[0]
    .trim() || 'unknown';
}

function rateLimit(req, key, limit, windowMs) {
  const now = Date.now();
  const bucketKey = key + ':' + clientIp(req);
  const bucket = (RATE_BUCKETS.get(bucketKey) || []).filter(timestamp => now - timestamp < windowMs);
  if (bucket.length >= limit) {
    RATE_BUCKETS.set(bucketKey, bucket);
    return false;
  }
  bucket.push(now);
  RATE_BUCKETS.set(bucketKey, bucket);
  if (RATE_BUCKETS.size > 10000) {
    for (const [entryKey, entries] of RATE_BUCKETS.entries()) {
      if (!entries.some(timestamp => now - timestamp < 60 * 60 * 1000)) RATE_BUCKETS.delete(entryKey);
    }
  }
  return true;
}

function checkRateLimit(req, res, pathName) {
  if (!IS_PRODUCTION) return true;
  const rules = {
    '/api/login': [8, 15 * 60 * 1000],
    '/api/register': [5, 60 * 60 * 1000],
    '/api/contact': [6, 10 * 60 * 1000],
    '/api/newsletter': [6, 10 * 60 * 1000]
  };
  const rule = rules[pathName];
  if (!rule) return true;
  if (rateLimit(req, pathName, rule[0], rule[1])) return true;
  send(res, 429, { error: 'Too many requests. Please try again later.' });
  return false;
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    address: user.address || null,
    role: user.role || 'customer',
    isAdmin: isAdminUser(user)
  };
}

function productsFromData() {
  const products = [PRODUCTS_PATH, TOP_HOUSE_PRODUCTS_PATH, DRINK_PRODUCTS_PATH]
    .filter(filePath => fs.existsSync(filePath))
    .flatMap(filePath => JSON.parse(fs.readFileSync(filePath, 'utf8')));
  return products.map(product => {
    const priceTypes = product.variants?.priceTypes && typeof product.variants.priceTypes === 'object' ? product.variants.priceTypes : {};
    const priceValue = Number(product.priceValue || priceTypes['特價'] || String(product.price || '').replace(/[^0-9.]/g, '')) || 0;
    const productId = product.id || slug(product.title);
    const originalPrice = Number(product.originalPrice ?? product.priceOriginal ?? priceTypes['原價'] ?? TOP_HOUSE_ORIGINAL_PRICE_BY_ID.get(productId) ?? priceValue) || 0;
    const normalized = {
      ...product,
      img: normalizeProductImage(product.img),
      id: productId,
      source: product.source || 'static',
      sku: String(product.sku || product.id || '').trim(),
      spec: String(product.spec || '').trim(),
      published: product.published !== false,
      cat: TOP_HOUSE_CATEGORY_BY_ID.get(productId)
        || (productId.startsWith('top-house-pairing-') ? '頂家彌月｜搭配單品' : null)
        || product.cat || 'NOODLES',
      priceValue,
      originalPrice,
      price: product.price || ('$' + priceValue.toFixed(2)),
      quantity: Math.max(0, Number(product.quantity ?? 25)),
      day: String(product.day || '5')
    };
    normalized.url = normalized.url || '/product-item/' + encodeURIComponent(normalized.id) + '/';
    if (product.variants || product.priceOptions) {
      normalized.variants = normalizeProductVariants(product.variants || { sizes: product.priceOptions }, priceValue);
    }
    return normalized;
  });
}

function normalizeProductVariants(value, fallbackPrice = 0) {
  const variants = value && typeof value === 'object' ? value : {};
  const rawSizes = Object.fromEntries(Object.entries(variants.sizes || {})
    .map(([label, price]) => [String(label).trim(), Number(price)])
    .filter(([label, price]) => label && Number.isFinite(price) && price >= 0));
  const priceTypeNames = new Set(['原價', '特價', '不指定']);
  const explicitPriceTypes = Object.fromEntries(Object.entries(variants.priceTypes || {})
    .map(([label, price]) => [String(label).trim(), Number(price)])
    .filter(([label, price]) => priceTypeNames.has(label) && Number.isFinite(price) && price >= 0));
  const legacyPriceTypes = Object.keys(rawSizes).length && Object.keys(rawSizes).every(label => priceTypeNames.has(label))
    ? rawSizes
    : {};
  const priceTypes = Object.keys(explicitPriceTypes).length ? explicitPriceTypes : legacyPriceTypes;
  const sizes = Object.fromEntries(Object.entries(rawSizes).filter(([label]) => !priceTypeNames.has(label)));
  const temperatures = Array.isArray(variants.temperatures) && variants.temperatures.length
    ? variants.temperatures.map(item => String(item).trim()).filter(Boolean)
    : ['冷'];
  const sugars = Array.isArray(variants.sugars) && variants.sugars.length
    ? variants.sugars.map(item => String(item).trim()).filter(Boolean)
    : ['正常甜'];
  const flavors = Array.isArray(variants.flavors) && variants.flavors.length
    ? variants.flavors.map(item => String(item).trim()).filter(Boolean)
    : [];
  const normalizedSizes = Object.keys(sizes).length ? sizes : { '單杯': Number(fallbackPrice) || 0 };
  const requestedDefaultSize = String(variants.defaultSize || '').trim();
  const defaultSize = Object.prototype.hasOwnProperty.call(normalizedSizes, requestedDefaultSize)
    ? requestedDefaultSize
    : Object.keys(normalizedSizes)[0];
  const requestedDefaultPriceType = String(variants.defaultPriceType || '').trim();
  const defaultPriceType = Object.prototype.hasOwnProperty.call(priceTypes, requestedDefaultPriceType)
    ? requestedDefaultPriceType
    : Object.keys(priceTypes)[0] || '';
  return {
    flavors: [...new Set(flavors)],
    flavorCount: Math.max(0, Number(variants.flavorCount || 0)),
    temperatures: temperatures.length ? [...new Set(temperatures)] : ['冷'],
    sugars: sugars.length ? [...new Set(sugars)] : ['正常甜'],
    sizes: normalizedSizes,
    defaultSize,
    ...(Object.keys(priceTypes).length ? { priceTypes } : {}),
    ...(defaultPriceType ? { defaultPriceType } : {}),
    ...(variants.flavorImages && typeof variants.flavorImages === 'object' && !Array.isArray(variants.flavorImages)
      ? { flavorImages: Object.fromEntries(Object.entries(variants.flavorImages).map(([flavor, image]) => [String(flavor).trim(), Array.isArray(image) ? image.map(item => String(item).trim()).filter(Boolean) : String(image || '').trim()]).filter(([flavor, image]) => flavor && (Array.isArray(image) ? image.length : image))) }
      : {})
  };
}

function normalizeProductImage(image) {
  const value = String(image || '').trim();
  const match = value.match(/(?:https?:\/\/[^/]+)?\/assets\/images\/([^?#]+)/i);
  return match ? '/assets/images/' + match[1] : value;
}

function normalizeThumbnailSettings(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const number = (candidate, fallback) => {
    const parsed = Number(candidate);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    offsetX: Math.max(-1000, Math.min(1000, Math.round(number(source.offsetX, 0)))),
    offsetY: Math.max(-1000, Math.min(1000, Math.round(number(source.offsetY, 0)))),
    scale: Math.max(25, Math.min(300, number(source.scale, 100)))
  };
}

function productsWithOverrides(db) {
  const overrides = db.productOverrides || {};
  const deleted = new Set(db.deletedProducts || []);
  const baseProducts = [...productsFromData(), ...(db.productAdditions || []).map(product => ({ ...product, source: product.source || 'admin' }))];
  return baseProducts.filter(product => !deleted.has(product.id)).map(product => {
    const edited = overrides[product.id] || {};
    const merged = { ...product, ...edited, id: product.id };
    merged.url = merged.url || '/product-item/' + encodeURIComponent(merged.id) + '/';
    merged.img = normalizeProductImage(merged.img);
    const priceTypes = merged.variants?.priceTypes && typeof merged.variants.priceTypes === 'object' ? merged.variants.priceTypes : {};
    merged.priceValue = Number(merged.priceValue || priceTypes['特價'] || String(merged.price || '').replace(/[^0-9.]/g, '')) || 0;
    merged.originalPrice = Number(merged.originalPrice ?? merged.priceOriginal ?? priceTypes['原價'] ?? merged.priceValue) || 0;
    merged.price = merged.price || ('$' + merged.priceValue.toFixed(2));
    if (merged.variants || merged.priceOptions) {
      merged.variants = normalizeProductVariants(merged.variants || { sizes: merged.priceOptions }, merged.priceValue);
    }
    merged.sku = String(merged.sku || merged.id || '').trim();
    merged.spec = String(merged.spec || '').trim();
    merged.thumbnail = normalizeThumbnailSettings(merged.thumbnail);
    merged.published = merged.published !== false;
    merged.quantity = Math.max(0, Number(merged.quantity ?? 0));
    return merged;
  });
}

function sensenOrders(db, products = productsWithOverrides(db)) {
  const productIds = new Set(products.map(product => product.id));
  return (db.orders || []).filter(order => {
    const items = Array.isArray(order.items) ? order.items : [];
    return items.length > 0 && items.every(item => productIds.has(item.productId || item.id));
  });
}

function productSalesCounts(db, products) {
  const counts = new Map();
  sensenOrders(db, products).forEach(order => {
    (order.items || []).forEach(item => {
      const productId = item.productId || item.id;
      if (!productId) return;
      counts.set(productId, (counts.get(productId) || 0) + Math.max(0, Number(item.qty || 0)));
    });
  });
  return counts;
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function uniqueProductId(title, db) {
  const base = slug(title) || 'product';
  const used = new Set([...productsFromData(), ...(db.productAdditions || [])].map(product => product.id));
  let id = base;
  let index = 2;
  while (used.has(id)) {
    id = base + '-' + index;
    index += 1;
  }
  return id;
}

function productVariant(product, options = {}) {
  if (!product.variants) return null;
  const variants = normalizeProductVariants(product.variants, product.priceValue);
  const sizeLabels = Object.keys(variants.sizes);
  const requestedSize = String(options.size || '').trim();
  const size = sizeLabels.includes(requestedSize) ? requestedSize : variants.defaultSize;
  const requestedFlavors = Array.isArray(options.flavors)
    ? options.flavors.map(item => String(item).trim()).filter(item => variants.flavors.includes(item))
    : variants.flavors.includes(String(options.flavor || '')) ? [String(options.flavor)] : [];
  const selectedFlavors = variants.flavorCount > 1
    ? [...new Set(requestedFlavors)].slice(0, variants.flavorCount)
    : requestedFlavors.slice(0, 1);
  const flavor = selectedFlavors.length ? selectedFlavors.join('、') : variants.flavors[0];
  const temperature = variants.temperatures.includes(String(options.temperature || ''))
    ? String(options.temperature)
    : variants.temperatures[0];
  const sugar = variants.sugars.includes(String(options.sugar || ''))
    ? String(options.sugar)
    : variants.sugars[0];
  return { size, flavor, flavors: selectedFlavors, flavorCount: variants.flavorCount, temperature, sugar, priceValue: Number(variants.sizes[size] || 0) };
}

function productPriceForQuantity(product, quantity, basePrice = product.priceValue) {
  const variants = product.variants ? normalizeProductVariants(product.variants, product.priceValue) : {};
  const priceTypes = variants.priceTypes && typeof variants.priceTypes === 'object' ? variants.priceTypes : {};
  const originalPrice = Number(priceTypes['原價'] ?? product.originalPrice ?? basePrice) || 0;
  const salePrice = Number(priceTypes['特價'] ?? product.priceValue ?? basePrice) || 0;
  const hasSingleExplicitPriceType = Object.keys(priceTypes).length === 1;
  const hasTieredPrice = !hasSingleExplicitPriceType && originalPrice > salePrice && salePrice > 0;
  const currentQuantity = Math.max(1, Number(quantity || 1));
  const useSalePrice = hasTieredPrice && currentQuantity >= 30;
  const priceValue = hasTieredPrice ? (useSalePrice ? salePrice : originalPrice) : Number(basePrice || salePrice || originalPrice) || 0;
  return {
    originalPrice: hasTieredPrice ? originalPrice : priceValue,
    salePrice: hasTieredPrice ? salePrice : priceValue,
    priceValue,
    priceMode: useSalePrice ? '特價' : hasTieredPrice ? '原價' : '不指定'
  };
}

function variantCartId(product, variant) {
  if (!variant) return product.id;
  return product.id + '::' + encodeURIComponent([variant.flavor, variant.size, variant.temperature, variant.sugar].filter(Boolean).join('|'));
}

function variantTitle(title, variant) {
  if (!variant) return title;
  const details = [variant.flavor, variant.size !== '單杯' ? variant.size : '', variant.temperature, variant.sugar].filter(Boolean).join('・');
  return details ? `${title}（${details}）` : title;
}

function cartItemForProduct(product, qty, options = {}) {
  const variant = productVariant(product, options);
  if (!variant) return { ...product, qty };
  const pricing = productPriceForQuantity(product, qty, variant.priceValue);
  return {
    ...product,
    id: variantCartId(product, variant),
    productId: product.id,
    title: variantTitle(product.title, variant),
    price: '$' + pricing.priceValue.toFixed(2),
    priceValue: pricing.priceValue,
    originalPrice: pricing.originalPrice,
    salePrice: pricing.salePrice,
    priceMode: pricing.priceMode,
    selectedOptions: {
      ...(variant.flavorCount > 1 ? { flavors: variant.flavors } : (variant.flavor ? { flavor: variant.flavor } : {})),
      size: variant.size,
      temperature: variant.temperature,
      sugar: variant.sugar
    },
    qty
  };
}

function getCart(db, auth, guestId) {
  if (auth) {
    db.userCarts[auth.user.id] ||= [];
    return db.userCarts[auth.user.id];
  }
  const key = guestId || 'guest';
  db.guestCarts[key] ||= [];
  return db.guestCarts[key];
}

function currentCartItems(cart, products = []) {
  const catalog = new Map(products.map(product => [product.id, product]));
  return cart.map(item => {
    const current = catalog.get(item.productId || item.id);
    if (!current) return item;
    const variant = item.selectedOptions && current.variants
      ? productVariant(current, item.selectedOptions)
      : null;
    const pricing = productPriceForQuantity(current, item.qty, variant?.priceValue ?? current.priceValue);
    const refreshed = {
      ...item,
      ...current,
      id: item.id,
      productId: current.id,
      qty: item.qty,
      price: '$' + pricing.priceValue.toFixed(2),
      priceValue: pricing.priceValue,
      originalPrice: pricing.originalPrice,
      salePrice: pricing.salePrice,
      priceMode: pricing.priceMode
    };
    if (variant) {
      refreshed.title = variantTitle(current.title, variant);
      refreshed.selectedOptions = { ...(variant.flavorCount > 1 ? { flavors: variant.flavors } : (variant.flavor ? { flavor: variant.flavor } : {})), size: variant.size, temperature: variant.temperature, sugar: variant.sugar };
    }
    return refreshed;
  });
}

function cartSummary(cart, products = []) {
  const items = currentCartItems(cart, products);
  const subtotal = items.reduce((sum, item) => sum + item.priceValue * item.qty, 0);
  const leadDays = items.reduce((max, item) => {
    const days = Number(item.day == null || item.day === '' ? 5 : item.day);
    return Math.max(max, Number.isFinite(days) ? days : 5);
  }, 0);
  return {
    items,
    subtotal: Number(subtotal.toFixed(2)),
    total: Number(subtotal.toFixed(2)),
    leadDays
  };
}

const SHIPPING_METHODS = {
  pickup: { label: '門市自取', fee: 0 },
  home: { label: '宅配', fee: 120 },
  frozen: { label: '冷凍宅配', fee: 240 }
};

const ORDER_STATUS_LABELS = {
  created: '訂單已建立',
  pending_payment: '待付款',
  processing: '處理中',
  shipped: '已出貨',
  ready_for_pickup: '待取貨',
  completed: '已完成',
  picked_up: '已取貨',
  cancelled: '取消'
};

function normalizeOrderStatus(value) {
  const status = String(value || 'pending_payment').trim().toLowerCase();
  return ORDER_STATUS_LABELS[status] ? status : 'processing';
}

function shippingDetails(value) {
  const method = String(value || 'pickup').trim().toLowerCase();
  return SHIPPING_METHODS[method] ? { method, ...SHIPPING_METHODS[method] } : null;
}

function publicOrder(order) {
  return {
    ...order,
    shippingMethod: order.shippingMethod || 'pickup',
    shippingLabel: order.shippingLabel || shippingDetails(order.shippingMethod || 'pickup').label,
    shippingFee: Number(order.shippingFee || 0),
    trackingNumber: order.trackingNumber || ''
  };
}

function emailHtml(order, user) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const items = (order.items || []).map(item => `<li>${escape(item.title)} × ${Number(item.qty || 0)} — $${(Number(item.priceValue || 0) * Number(item.qty || 0)).toFixed(2)}</li>`).join('');
  return `<h2>森森點心坊訂單確認</h2><p>${escape(user.name || '顧客')} 您好，已收到您的訂單。</p><p>訂單編號：<strong>#${escape(order.id)}</strong></p><ul>${items}</ul><p>物流方式：${escape(order.shippingLabel)}<br>取貨／配送日期：${escape(order.fulfillmentDate)}<br>運費：$${Number(order.shippingFee || 0).toFixed(2)}<br>訂單合計：<strong>$${Number(order.total || 0).toFixed(2)}</strong></p>`;
}

async function sendOrderConfirmationEmail(order, user) {
  const recipient = String(user.email || '').trim();
  if (!recipient) return { status: 'skipped', reason: 'missing_recipient' };
  if (!RESEND_API_KEY) return { status: 'pending', reason: 'RESEND_API_KEY_not_configured', recipient };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: ORDER_EMAIL_FROM, to: [recipient], subject: `森森點心坊訂單確認 #${order.id}`, html: emailHtml(order, user) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { status: 'failed', recipient, error: data.message || data.error || `HTTP ${response.status}` };
    return { status: 'sent', recipient, providerId: data.id || '' };
  } catch (error) {
    return { status: 'failed', recipient, error: error.message || 'Email provider unavailable.' };
  }
}

async function sendOrderStatusEmail(order, user) {
  const recipient = String(user?.email || '').trim();
  if (!recipient) return { status: 'skipped', reason: 'missing_recipient' };
  if (!RESEND_API_KEY) return { status: 'pending', reason: 'RESEND_API_KEY_not_configured', recipient };
  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: ORDER_EMAIL_FROM,
        to: [recipient],
        subject: `森森點心坊訂單 #${order.id} 狀態更新`,
        html: `<h2>森森點心坊物流通知</h2><p>${String(user.name || '顧客').replace(/[&<>]/g, '')} 您好，您的訂單 <strong>#${order.id}</strong> 目前狀態為：<strong>${statusLabel}</strong>。</p><p>物流方式：${order.shippingLabel || '門市自取'}<br>貨運單號：${order.trackingNumber || '尚未提供'}</p>`
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { status: 'failed', recipient, error: data.message || data.error || `HTTP ${response.status}` };
    return { status: 'sent', recipient, providerId: data.id || '' };
  } catch (error) {
    return { status: 'failed', recipient, error: error.message || 'Email provider unavailable.' };
  }
}

function normalizeCoupon(coupon) {
  const type = coupon && coupon.type === 'fixed' ? 'fixed' : 'percent';
  let value = Math.max(0, Number(coupon && coupon.value) || 0);
  if (type === 'percent') value = Math.min(100, value);
  return {
    code: String(coupon && coupon.code || '').trim().toUpperCase(),
    label: String(coupon && coupon.label || '').trim(),
    type,
    value,
    min: Math.max(0, Number(coupon && coupon.min) || 0),
    enabled: coupon && coupon.enabled === false ? false : true,
    updatedAt: coupon && coupon.updatedAt ? coupon.updatedAt : new Date().toISOString()
  };
}

function normalizeNews(article = {}) {
  const status = article.status === 'published' ? 'published' : 'draft';
  const category = String(article.category || 'latest-news').trim() || 'latest-news';
  const now = new Date().toISOString();
  return {
    id: String(article.id || '').trim(),
    title: String(article.title || '').trim(),
    excerpt: String(article.excerpt || '').trim(),
    content: String(article.content || '').trim(),
    image: String(article.image || '').trim(),
    category,
    status,
    publishAt: String(article.publishAt || article.createdAt || now).trim(),
    createdAt: String(article.createdAt || now),
    updatedAt: String(article.updatedAt || now)
  };
}

function publicNews(article) {
  const normalized = normalizeNews(article);
  return { ...normalized, id: article.id || normalized.id };
}

function couponDetails(db, code, subtotal) {
  const normalized = String(code || '').trim().toUpperCase();
  const coupon = (db.coupons || []).map(normalizeCoupon).find(item => item.enabled && item.code === normalized);
  if (!coupon) return null;
  if (subtotal < Number(coupon.min || 0)) return { code: normalized, coupon, valid: false, discount: 0 };
  const discount = coupon.type === 'percent' ? subtotal * (Number(coupon.value || 0) / 100) : Number(coupon.value || 0);
  return { code: normalized, coupon, valid: true, discount: Math.min(subtotal, Math.max(0, discount)) };
}

function mergeGuestCart(db, userId, guestId) {
  if (!guestId || !db.guestCarts[guestId]) return;
  db.userCarts[userId] ||= [];
  for (const item of db.guestCarts[guestId]) {
    const existing = db.userCarts[userId].find(x => x.id === item.id);
    if (existing) existing.qty += item.qty;
    else db.userCarts[userId].push(item);
  }
  delete db.guestCarts[guestId];
}

async function handleApi(req, res) {
  res._patriaReq = req;
  if (!originAllowed(req)) return send(res, 403, { error: 'Origin is not allowed.' });
  if (req.method === 'OPTIONS') return send(res, 200, { ok: true });
  const url = new URL(req.url, 'http://localhost');
  const db = readDb();
  const products = productsWithOverrides(db);
  const auth = getAuth(req, db);
  const guestId = getGuestId(req, res);

  try {
    if (!checkRateLimit(req, res, url.pathname)) return;
    if (url.pathname.startsWith('/api/admin/') && !requireAdmin(res, auth, adminPermissionForRequest(url.pathname, req.method))) return;
    if (req.method === 'POST' && url.pathname === '/api/admin/images') {
      try {
        const upload = await readMultipartImage(req);
        const file = upload.file;
        const extensions = {
          'image/avif': 'avif',
          'image/gif': 'gif',
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp'
        };
        const extension = extensions[file?.contentType];
        if (!file || !file.data.length) return send(res, 400, { error: '請選擇圖片檔案。' });
        if (!extension) return send(res, 415, { error: '僅支援 JPG、PNG、WebP、GIF 或 AVIF 圖片。' });
        if (file.data.length > 8 * 1024 * 1024) return send(res, 413, { error: '圖片不可超過 8 MB。' });
        const folder = String(upload.fields.folder || 'news').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'news';
        const filename = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
        const folderPath = path.join(IMAGE_UPLOAD_ROOT, folder);
        fs.mkdirSync(folderPath, { recursive: true });
        fs.writeFileSync(path.join(folderPath, filename), file.data);
        return send(res, 201, { image: `/images/${folder}/${filename}` });
      } catch (error) {
        return send(res, error.status || 400, { error: error.message || '圖片上傳失敗。' });
      }
    }
    const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req) : {};
    if (req.method === 'GET' && url.pathname === '/api/products') {
      const salesCounts = productSalesCounts(db, products);
      return send(res, 200, { products: products.map(product => ({ ...product, salesCount: salesCounts.get(product.id) || 0 })) }, { 'Cache-Control': 'no-store, max-age=0' });
    }

    if (req.method === 'GET' && url.pathname === '/api/news') {
      const now = Date.now();
      const category = String(url.searchParams.get('category') || '').trim();
      const requestedId = String(url.searchParams.get('id') || '').trim();
      const news = (db.news || [])
        .map(publicNews)
        .filter(article => article.status === 'published' && (!article.publishAt || new Date(article.publishAt).getTime() <= now))
        .filter(article => !requestedId || article.id === requestedId)
        .filter(article => !category || article.category === category)
        .sort((a, b) => new Date(b.publishAt || b.createdAt || 0) - new Date(a.publishAt || a.createdAt || 0));
      return send(res, 200, { news });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/products') {
      return send(res, 200, { products, categories: [...new Set(products.map(product => product.cat).filter(Boolean))].sort() });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/categories') {
      const categories = [...new Set(products.map(product => String(product.cat || '').trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'zh-Hant'))
        .map(name => ({ id: name, name, slug: slug(name) || name }));
      return send(res, 200, { categories });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/news') {
      const news = (db.news || []).map(publicNews).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
      return send(res, 200, { news });
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/news') {
      const title = String(body.title || '').trim();
      if (!title) return send(res, 400, { error: '文章標題為必填。' });
      const now = new Date().toISOString();
      const article = normalizeNews({
        ...body,
        id: 'news-' + Date.now() + '-' + token().slice(0, 6),
        title,
        createdAt: now,
        updatedAt: now,
        publishAt: body.publishAt || now
      });
      db.news.push(article);
      writeDb(db);
      return send(res, 201, { news: publicNews(article) });
    }

    if (req.method === 'PATCH' && url.pathname === '/api/admin/news') {
      const id = String(body.id || '').trim();
      const index = db.news.findIndex(item => String(item.id || '') === id);
      if (index < 0) return send(res, 404, { error: '文章不存在。' });
      const existing = normalizeNews(db.news[index]);
      const title = String(body.title ?? existing.title).trim();
      if (!title) return send(res, 400, { error: '文章標題為必填。' });
      const article = normalizeNews({
        ...existing,
        ...body,
        id,
        title,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString()
      });
      db.news[index] = article;
      writeDb(db);
      return send(res, 200, { news: publicNews(article) });
    }

    if (req.method === 'DELETE' && url.pathname === '/api/admin/news') {
      const id = String(body.id || '').trim();
      const before = db.news.length;
      db.news = db.news.filter(item => String(item.id || '') !== id);
      if (db.news.length === before) return send(res, 404, { error: '文章不存在。' });
      writeDb(db);
      return send(res, 200, { ok: true, id });
    }

    if (req.method === 'GET' && url.pathname === '/api/coupons') {
      return send(res, 200, { coupons: (db.coupons || []).map(normalizeCoupon).filter(coupon => coupon.enabled) });
    }

    if (req.method === 'POST' && url.pathname === '/api/reservations') {
      const required = ['name', 'phone', 'email', 'guests', 'date', 'time'];
      for (const field of required) {
        if (!String(body[field] || '').trim()) return send(res, 400, { error: 'Please complete all required reservation fields.' });
      }
      const reservation = {
        id: token().slice(0, 12),
        name: String(body.name || '').trim(),
        phone: String(body.phone || '').trim(),
        email: String(body.email || '').trim().toLowerCase(),
        guests: String(body.guests || '').trim(),
        date: String(body.date || '').trim(),
        time: String(body.time || '').trim(),
        requests: String(body.requests || '').trim(),
        status: 'new',
        createdAt: new Date().toISOString()
      };
      db.reservations.push(reservation);
      writeDb(db);
      return send(res, 201, { reservation });
    }

    if (req.method === 'POST' && url.pathname === '/api/contact') {
      const required = ['name', 'email', 'subject', 'message'];
      for (const field of required) {
        if (!String(body[field] || '').trim()) return send(res, 400, { error: 'Please complete all required contact fields.' });
      }
      const message = {
        id: token().slice(0, 12),
        name: String(body.name || '').trim(),
        email: String(body.email || '').trim().toLowerCase(),
        phone: String(body.phone || '').trim(),
        subject: String(body.subject || '').trim(),
        message: String(body.message || '').trim(),
        status: 'new',
        createdAt: new Date().toISOString()
      };
      db.messages.push(message);
      writeDb(db);
      return send(res, 201, { message });
    }

    if (req.method === 'POST' && url.pathname === '/api/newsletter') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) return send(res, 400, { error: 'Please enter a valid email address.' });
      let subscriber = db.subscribers.find(item => item.email === email);
      if (!subscriber) {
        subscriber = { id: token().slice(0, 12), email, status: 'active', createdAt: new Date().toISOString() };
        db.subscribers.push(subscriber);
      } else {
        subscriber.status = 'active';
        subscriber.updatedAt = new Date().toISOString();
      }
      writeDb(db);
      return send(res, 201, { subscriber });
    }

    if (req.method === 'POST' && url.pathname === '/api/search') {
      const query = String(body.query || '').trim();
      const matchedProducts = query
        ? products.filter(product => {
            const haystack = [product.title, product.cat, product.desc, product.tags].join(' ').toLowerCase();
            return product.published !== false && haystack.includes(query.toLowerCase());
          })
        : [];
      if (query) {
        db.searches.push({ id: token().slice(0, 12), query, resultCount: matchedProducts.length, createdAt: new Date().toISOString() });
        writeDb(db);
      }
      return send(res, 200, { query, products: matchedProducts });
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/products') {
      const title = String(body.title || '').trim();
      const cat = String(body.cat || 'NOODLES').trim().toUpperCase();
      const sku = String(body.sku || '').trim();
      const img = String(body.img || 'img/menu/1.webp').trim();
      const desc = String(body.desc || '').trim();
      const spec = String(body.spec || '').trim();
      const day = String(body.day || '5').trim();
      const published = body.published !== false;
      const quantity = Math.max(0, Number(body.quantity ?? 0));
      const priceValue = Number(body.priceValue || String(body.price || '').replace(/[^0-9.]/g, ''));
      const originalPrice = Number(body.originalPrice ?? body.priceOriginal ?? priceValue);
      const variants = body.variants ? normalizeProductVariants(body.variants, priceValue) : undefined;
      const newArrival = body.newArrival == null ? true : body.newArrival === true;
      const thumbnail = normalizeThumbnailSettings(body.thumbnail);
      if (!title) return send(res, 400, { error: 'Product title is required.' });
      if (!Number.isFinite(priceValue) || priceValue < 0) return send(res, 400, { error: 'Product price is invalid.' });
      if (!Number.isFinite(originalPrice) || originalPrice < 0) return send(res, 400, { error: 'Product original price is invalid.' });
      if (!Number.isFinite(quantity)) return send(res, 400, { error: 'Product quantity is invalid.' });

      const product = {
        id: uniqueProductId(title, db),
        url: '',
        source: 'admin',
        title,
        sku,
        spec,
        cat,
        priceValue: Number(priceValue.toFixed(2)),
        originalPrice: Number(originalPrice.toFixed(2)),
        price: '$' + Number(priceValue).toFixed(2),
        quantity,
        published,
        newArrival,
        thumbnail,
        day,
        img: (Array.isArray(body.images) && body.images.length ? body.images[0] : img),
        images: [...new Set((Array.isArray(body.images) && body.images.length ? body.images : [img]).map(value => String(value || '').trim()).filter(Boolean))],
        desc,
        rating: '4.8',
        reviews: '24',
        cal: '520',
        time: '15',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      product.url = '/product-item/' + encodeURIComponent(product.id) + '/';
      if (variants) product.variants = variants;
      db.productAdditions ||= [];
      db.productAdditions.push(product);
      writeDb(db);
      return send(res, 201, { product });
    }

    if (req.method === 'PATCH' && url.pathname === '/api/admin/products') {
      const product = products.find(p => p.id === body.id);
      if (!product) return send(res, 404, { error: 'Product not found.' });
      const title = String(body.title || product.title).trim();
      const cat = String(body.cat || product.cat || 'Menu').trim();
      const img = String(body.img || product.img || '').trim();
      const desc = String(body.desc || product.desc || '').trim();
      const spec = String(body.spec ?? product.spec ?? '').trim();
      const sku = String(body.sku ?? product.sku ?? product.id).trim();
      const day = String(body.day || product.day || '5').trim();
      const published = body.published == null ? product.published !== false : body.published !== false;
      const quantity = Math.max(0, Number(body.quantity ?? product.quantity ?? 0));
      const priceValue = Number(body.priceValue || String(body.price || product.price).replace(/[^0-9.]/g, ''));
      const originalPrice = Number(body.originalPrice ?? body.priceOriginal ?? product.originalPrice ?? priceValue);
      const variants = body.variants === null ? null : body.variants === undefined ? product.variants : normalizeProductVariants(body.variants, priceValue);
      const newArrival = body.newArrival == null ? product.newArrival === true : body.newArrival === true;
      const thumbnail = normalizeThumbnailSettings(body.thumbnail === undefined ? product.thumbnail : body.thumbnail);
      if (!title) return send(res, 400, { error: 'Product title is required.' });
      if (!Number.isFinite(priceValue) || priceValue < 0) return send(res, 400, { error: 'Product price is invalid.' });
      if (!Number.isFinite(originalPrice) || originalPrice < 0) return send(res, 400, { error: 'Product original price is invalid.' });
      if (!Number.isFinite(quantity)) return send(res, 400, { error: 'Product quantity is invalid.' });

      db.productOverrides ||= {};
      db.productOverrides[product.id] = {
        title,
        cat,
        sku,
        spec,
        img: Array.isArray(body.images) && body.images.length ? String(body.images[0]).trim() : img,
        ...(body.images !== undefined ? { images: [...new Set((Array.isArray(body.images) ? body.images : [body.images]).map(value => String(value || '').trim()).filter(Boolean))] } : {}),
        desc,
        quantity,
        day,
        published,
        newArrival,
        thumbnail,
        priceValue: Number(priceValue.toFixed(2)),
        originalPrice: Number(originalPrice.toFixed(2)),
        price: '$' + Number(priceValue).toFixed(2),
        variants,
        updatedAt: new Date().toISOString()
      };
      writeDb(db);
      return send(res, 200, { product: { ...product, ...db.productOverrides[product.id], id: product.id } });
    }

    if (req.method === 'DELETE' && url.pathname === '/api/admin/products') {
      const product = products.find(p => p.id === body.id);
      if (!product) return send(res, 404, { error: 'Product not found.' });
      db.deletedProducts ||= [];
      if (!db.deletedProducts.includes(product.id)) db.deletedProducts.push(product.id);
      if (db.productOverrides) delete db.productOverrides[product.id];
      writeDb(db);
      return send(res, 200, { ok: true, id: product.id });
    }

    if (req.method === 'POST' && url.pathname === '/api/register') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const name = String(body.name || email.split('@')[0] || 'Customer').trim();
      const phone = String(body.phone || '').trim();
      if (!email || password.length < 12 || password.length > 128) return send(res, 400, { error: 'Email and password (12-128 characters) are required.' });
      if (db.users.some(u => u.email === email)) return send(res, 409, { error: 'Email already registered.' });
      const pw = hashPassword(password);
      const user = { id: token(), name, email, phone, salt: pw.salt, passwordHash: pw.hash, address: null, role: 'customer', isAdmin: false, createdAt: new Date().toISOString() };
      db.users.push(user);
      const sessionToken = token();
      saveSession(db, sessionToken, user.id);
      mergeGuestCart(db, user.id, guestId);
      writeDb(db);
      return send(res, 201, { user: publicUser(user), cart: cartSummary(db.userCarts[user.id] || [], products) }, { 'Set-Cookie': sessionCookie(sessionToken, user.role) });
    }

    if (req.method === 'POST' && url.pathname === '/api/login') {
      const login = String(body.login || body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = db.users.find(u => u.email === login || u.name.toLowerCase() === login);
      if (!user || !verifyPassword(password, user)) return send(res, 401, { error: 'Invalid login or password.' });
      if (isAdminUser(user)) return send(res, 403, { error: 'Legacy backend does not support privileged login. Use the Worker API with MFA.' });
      const sessionToken = token();
      saveSession(db, sessionToken, user.id);
      mergeGuestCart(db, user.id, guestId);
      writeDb(db);
      return send(res, 200, { user: publicUser(user), cart: cartSummary(db.userCarts[user.id] || [], products) }, { 'Set-Cookie': sessionCookie(sessionToken, user.role) });
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/line/exchange') {
      const ticket = String(body.ticket || '');
      const entry = db.lineTickets[ticket];
      if (!entry || entry.expiresAt < Date.now()) return send(res, 401, { error: 'LINE login ticket is invalid or expired.' });
      delete db.lineTickets[ticket];
      const user = db.users.find(item => item.id === entry.userId);
      if (!user) return send(res, 401, { error: 'LINE session is no longer available.' });
      if (isAdminUser(user)) return send(res, 403, { error: 'LINE Login is not available for staff accounts. Use password and MFA.' });
      const sessionToken = token();
      saveSession(db, sessionToken, user.id);
      mergeGuestCart(db, user.id, guestId);
      writeDb(db);
      return send(res, 200, { user: publicUser(user), cart: cartSummary(db.userCarts[user.id] || [], products) }, { 'Set-Cookie': sessionCookie(sessionToken, user.role) });
    }

    if (req.method === 'POST' && url.pathname === '/api/logout') {
      if (auth) delete db.sessions[auth.sessionKey];
      writeDb(db);
      return send(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
    }

    if (req.method === 'POST' && url.pathname === '/api/logout-all') {
      if (!auth) return send(res, 401, { error: 'Not logged in.' });
      for (const [sessionKey, session] of Object.entries(db.sessions)) {
        if (session.userId === auth.user.id) delete db.sessions[sessionKey];
      }
      const sessionToken = token();
      saveSession(db, sessionToken, auth.user.id);
      writeDb(db);
      return send(res, 200, { ok: true, user: publicUser(auth.user) }, { 'Set-Cookie': sessionCookie(sessionToken, auth.user.role) });
    }

    if (req.method === 'GET' && url.pathname === '/api/me') {
      if (!auth) return send(res, 401, { error: 'Not logged in.' });
      const orders = sensenOrders(db, products).filter(o => o.userId === auth.user.id);
      return send(res, 200, { user: publicUser(auth.user), orderCount: orders.length, address: auth.user.address || null });
    }

    if (req.method === 'PUT' && url.pathname === '/api/me') {
      if (!auth) return send(res, 401, { error: 'Not logged in.' });
      const email = String(body.email || auth.user.email).trim().toLowerCase();
      if (!email) return send(res, 400, { error: 'Email is required.' });
      if (db.users.some(u => u.id !== auth.user.id && u.email === email)) return send(res, 409, { error: 'Email already registered.' });
      auth.user.name = String(body.name || auth.user.name).trim();
      auth.user.email = email;
      auth.user.phone = String(body.phone || '').trim();
      let rotatedSessionToken = '';
      if (Object.prototype.hasOwnProperty.call(body, 'password')) {
        const currentPassword = String(body.currentPassword || '');
        const nextPassword = String(body.password || '');
        if (nextPassword.length < 12 || nextPassword.length > 128) return send(res, 400, { error: 'New password must be between 12 and 128 characters.' });
        if (!currentPassword || !verifyPassword(currentPassword, auth.user)) return send(res, 403, { error: 'Current password is incorrect.' });
        const pw = hashPassword(nextPassword);
        auth.user.salt = pw.salt;
        auth.user.passwordHash = pw.hash;
        for (const [sessionKey, session] of Object.entries(db.sessions)) {
          if (session.userId === auth.user.id) delete db.sessions[sessionKey];
        }
        rotatedSessionToken = token();
        saveSession(db, rotatedSessionToken, auth.user.id);
      }
      writeDb(db);
      return send(res, 200, { user: publicUser(auth.user) }, rotatedSessionToken ? { 'Set-Cookie': sessionCookie(rotatedSessionToken, auth.user.role) } : {});
    }

    if (req.method === 'GET' && url.pathname === '/api/cart') {
      return send(res, 200, cartSummary(getCart(db, auth, guestId), products));
    }

    if (req.method === 'POST' && url.pathname === '/api/cart/quote') {
      const cart = getCart(db, auth, guestId);
      const currentCart = currentCartItems(cart, products);
      const subtotal = currentCart.reduce((sum, item) => sum + item.priceValue * item.qty, 0);
      const shipping = shippingDetails(body.shippingMethod || 'pickup');
      if (!shipping) return send(res, 400, { error: '物流方式無效。' });
      const code = String(body.couponCode || '').trim();
      const coupon = code ? couponDetails(db, code, subtotal) : null;
      if (code && !coupon) return send(res, 400, { error: '優惠碼無效。' });
      if (code && coupon && !coupon.valid) return send(res, 400, { error: '優惠碼未達使用門檻。' });
      const discount = coupon && coupon.valid ? coupon.discount : 0;
      return send(res, 200, {
        subtotal: Number(subtotal.toFixed(2)),
        discount: Number(discount.toFixed(2)),
        shippingMethod: shipping.method,
        shippingLabel: shipping.label,
        shippingFee: Number(shipping.fee.toFixed(2)),
        total: Number(Math.max(0, subtotal - discount + shipping.fee).toFixed(2)),
        couponCode: coupon && coupon.valid ? coupon.code : '',
        coupon: coupon && coupon.valid ? coupon.coupon : null
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/cart/add') {
      const product = products.find(p => p.id === body.productId || p.title === body.title);
      const qty = Math.max(1, Number(body.qty || 1));
      if (!product) return send(res, 404, { error: 'Product not found.' });
      if (product.published === false) return send(res, 409, { error: '此商品目前未上架。' });
      const requiredFlavorCount = Math.max(0, Number(product.variants?.flavorCount || 0));
      if (requiredFlavorCount > 1) {
        const selectedFlavors = Array.isArray(body.options?.flavors) ? [...new Set(body.options.flavors.map(item => String(item).trim()).filter(Boolean))] : [];
        if (selectedFlavors.length !== requiredFlavorCount) return send(res, 400, { error: `請選擇${requiredFlavorCount}種口味。` });
      }
      const cart = getCart(db, auth, guestId);
      const item = cartItemForProduct(product, qty, body.options || {});
      if (!item.productId) {
        const pricing = productPriceForQuantity(product, qty, product.priceValue);
        item.productId = product.id;
        item.price = '$' + pricing.priceValue.toFixed(2);
        item.priceValue = pricing.priceValue;
        item.originalPrice = pricing.originalPrice;
        item.salePrice = pricing.salePrice;
        item.priceMode = pricing.priceMode;
      }
      const existing = cart.find(cartItem => cartItem.id === item.id);
      if (existing) existing.qty += qty;
      else cart.push(item);
      writeDb(db);
      return send(res, 200, cartSummary(cart, products));
    }

    if (req.method === 'PATCH' && url.pathname === '/api/cart/item') {
      const cart = getCart(db, auth, guestId);
      const item = cart.find(x => x.id === body.productId);
      if (!item) return send(res, 404, { error: 'Cart item not found.' });
      item.qty = Math.max(0, Number(body.qty || 0));
      if (item.qty === 0) cart.splice(cart.indexOf(item), 1);
      writeDb(db);
      return send(res, 200, cartSummary(cart, products));
    }

    if (req.method === 'DELETE' && url.pathname === '/api/cart/item') {
      const cart = getCart(db, auth, guestId);
      const idx = cart.findIndex(x => x.id === body.productId);
      if (idx >= 0) cart.splice(idx, 1);
      writeDb(db);
      return send(res, 200, cartSummary(cart, products));
    }

    if (req.method === 'PUT' && url.pathname === '/api/address') {
      if (!auth) return send(res, 401, { error: 'Please log in first.' });
      auth.user.address = {
        fullName: String(body.fullName || '').trim(),
        phone: String(body.phone || '').trim(),
        address: String(body.address || '').trim(),
        city: String(body.city || '').trim(),
        zip: String(body.zip || '').trim()
      };
      writeDb(db);
      return send(res, 200, { user: publicUser(auth.user) });
    }

    if (req.method === 'DELETE' && url.pathname === '/api/address') {
      if (!auth) return send(res, 401, { error: 'Please log in first.' });
      auth.user.address = null;
      writeDb(db);
      return send(res, 200, { user: publicUser(auth.user) });
    }

    if (req.method === 'POST' && url.pathname === '/api/checkout') {
      if (!auth) return send(res, 401, { error: 'Please log in before checkout.' });
      const cart = db.userCarts[auth.user.id] || [];
      if (!cart.length) return send(res, 400, { error: 'Cart is empty.' });
      const currentCart = currentCartItems(cart, products);
      const fulfillmentDate = String(body.fulfillmentDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fulfillmentDate)) return send(res, 400, { error: 'Please choose a pickup date.' });
      const shipping = shippingDetails(body.shippingMethod || 'pickup');
      if (!shipping) return send(res, 400, { error: '物流方式無效。' });
      const shippingAddress = body.shippingAddress || auth.user.address || null;
      if (shipping.method !== 'pickup' && (!shippingAddress || !String(shippingAddress.fullName || '').trim() || !String(shippingAddress.phone || '').trim() || !String(shippingAddress.address || '').trim())) {
        return send(res, 400, { error: '宅配訂單請先填寫收件人、電話與地址。' });
      }
      for (const item of cart) {
        const currentProduct = products.find(product => product.id === (item.productId || item.id));
        if (!currentProduct || currentProduct.published === false) return send(res, 409, { error: `商品「${item.title || item.id}」目前無法購買。` });
        if (Number(currentProduct.quantity || 0) < Number(item.qty || 0)) return send(res, 409, { error: `商品「${currentProduct.title}」庫存不足。` });
      }
      const leadDays = currentCart.reduce((max, item) => {
        const days = Number(item.day == null || item.day === '' ? 5 : item.day);
        return Math.max(max, Number.isFinite(days) ? days : 5);
      }, 0);
      const minDate = new Date();
      minDate.setHours(0, 0, 0, 0);
      minDate.setDate(minDate.getDate() + leadDays);
      const selectedDate = new Date(fulfillmentDate + 'T00:00:00');
      const minDateText = minDate.getFullYear() + '-' + String(minDate.getMonth() + 1).padStart(2, '0') + '-' + String(minDate.getDate()).padStart(2, '0');
      if (selectedDate < minDate) return send(res, 400, { error: 'Pickup date must be on or after ' + minDateText + '.' });
      const subtotal = currentCart.reduce((sum, item) => sum + item.priceValue * item.qty, 0);
      const couponCode = String(body.couponCode || '').trim();
      const coupon = couponCode ? couponDetails(db, couponCode, subtotal) : null;
      if (couponCode && !coupon) return send(res, 400, { error: '優惠碼無效。' });
      if (couponCode && coupon && !coupon.valid) return send(res, 400, { error: '優惠碼未達使用門檻。' });
      const discount = coupon && coupon.valid ? coupon.discount : 0;
      const total = Math.max(0, subtotal - discount + shipping.fee);
      const order = {
        id: token().slice(0, 12),
        userId: auth.user.id,
        items: currentCart,
        subtotal: Number(subtotal.toFixed(2)),
        discount: Number(discount.toFixed(2)),
        couponCode: coupon && coupon.valid ? coupon.code : '',
        shippingMethod: shipping.method,
        shippingLabel: shipping.label,
        shippingFee: Number(shipping.fee.toFixed(2)),
        shippingAddress: shipping.method === 'pickup' ? null : {
          fullName: String(shippingAddress.fullName || '').trim(),
          phone: String(shippingAddress.phone || '').trim(),
          address: String(shippingAddress.address || '').trim(),
          city: String(shippingAddress.city || '').trim(),
          zip: String(shippingAddress.zip || '').trim()
        },
        customerNote: String(body.customerNote || '').trim(),
        total: Number(total.toFixed(2)),
        fulfillmentDate,
        leadDays,
        status: 'pending_payment',
        statusHistory: [{ status: 'pending_payment', at: new Date().toISOString() }],
        createdAt: new Date().toISOString()
      };
      db.orders.push(order);
      db.userCarts[auth.user.id] = [];
      db.productOverrides ||= {};
      const quantities = new Map();
      for (const item of cart) {
        const productId = item.productId || item.id;
        quantities.set(productId, (quantities.get(productId) || 0) + Number(item.qty || 0));
      }
      for (const [productId, quantity] of quantities) {
        const currentProduct = products.find(product => product.id === productId);
        if (!currentProduct) continue;
        db.productOverrides[productId] = {
          ...(db.productOverrides[productId] || {}),
          quantity: Math.max(0, Number(currentProduct.quantity || 0) - quantity),
          updatedAt: new Date().toISOString()
        };
      }
      if (shipping.method !== 'pickup' && shippingAddress && !auth.user.address) auth.user.address = order.shippingAddress;
      order.confirmationEmail = await sendOrderConfirmationEmail(order, auth.user);
      writeDb(db);
      return send(res, 201, { order: publicOrder(order), email: order.confirmationEmail, cart: cartSummary([], products) });
    }

    if (req.method === 'GET' && url.pathname === '/api/orders') {
      if (!auth) return send(res, 401, { error: 'Please log in first.' });
      const orders = sensenOrders(db, products)
        .filter(o => o.userId === auth.user.id)
        .map(publicOrder)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      return send(res, 200, { orders });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/orders') {
      const adminOrders = sensenOrders(db, products).map(order => {
        const user = db.users.find(u => u.id === order.userId);
        return {
          ...publicOrder(order),
          customer: user ? { name: user.name, email: user.email, phone: user.phone || '' } : null
        };
      }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      return send(res, 200, { orders: adminOrders });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/customers') {
      const orders = sensenOrders(db, products);
      const requestedId = String(url.searchParams.get('id') || '').trim();
      if (requestedId) {
        const user = db.users.find(item => item.id === requestedId);
        if (!user) return send(res, 404, { error: 'Customer not found.' });
        const customerOrders = orders.filter(order => order.userId === requestedId).map(publicOrder).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        return send(res, 200, {
          customer: { ...publicUser(user), orderCount: customerOrders.length, totalSpent: Number(customerOrders.reduce((sum, order) => sum + Number(order.total || 0), 0).toFixed(2)) },
          orders: customerOrders
        });
      }
      const customers = db.users.map(user => ({
        ...publicUser(user),
        orderCount: orders.filter(order => order.userId === user.id).length,
        totalSpent: Number(orders.filter(order => order.userId === user.id).reduce((sum, order) => sum + Number(order.total || 0), 0).toFixed(2)),
        lastOrderAt: orders.filter(order => order.userId === user.id).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0]?.createdAt || ''
      }));
      return send(res, 200, { customers });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/coupons') {
      db.coupons = (db.coupons || DEFAULT_COUPONS).map(normalizeCoupon);
      writeDb(db);
      return send(res, 200, { coupons: db.coupons });
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/coupons') {
      db.coupons = (db.coupons || DEFAULT_COUPONS).map(normalizeCoupon);
      const coupon = normalizeCoupon({ ...body, updatedAt: new Date().toISOString() });
      if (!coupon.code) return send(res, 400, { error: 'Please enter a coupon code.' });
      if (db.coupons.some(item => item.code === coupon.code)) return send(res, 409, { error: 'This coupon code already exists.' });
      db.coupons.push(coupon);
      writeDb(db);
      return send(res, 201, { coupon, coupons: db.coupons });
    }

    if (req.method === 'PATCH' && url.pathname === '/api/admin/coupons') {
      db.coupons = (db.coupons || DEFAULT_COUPONS).map(normalizeCoupon);
      const code = String(body.code || '').trim().toUpperCase();
      const existing = db.coupons.find(coupon => coupon.code === code);
      if (!existing) return send(res, 404, { error: 'Coupon not found.' });
      db.coupons = db.coupons.map(coupon => coupon.code === code ? normalizeCoupon({ ...coupon, ...body, code, updatedAt: new Date().toISOString() }) : coupon);
      writeDb(db);
      return send(res, 200, { coupon: db.coupons.find(coupon => coupon.code === code), coupons: db.coupons });
    }

    if (req.method === 'DELETE' && url.pathname === '/api/admin/coupons') {
      db.coupons = (db.coupons || DEFAULT_COUPONS).map(normalizeCoupon);
      const code = String(body.code || '').trim().toUpperCase();
      db.coupons = db.coupons.filter(coupon => coupon.code !== code);
      writeDb(db);
      return send(res, 200, { ok: true, coupons: db.coupons });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/engagement') {
      return send(res, 200, {
        reservations: db.reservations.slice().reverse(),
        messages: db.messages.slice().reverse(),
        subscribers: db.subscribers.slice().reverse(),
        searches: db.searches.slice().reverse()
      });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/summary') {
      const orders = sensenOrders(db, products);
      const completedOrders = orders.filter(order => ['completed', 'picked_up'].includes(String(order.status || '').toLowerCase()));
      const customersWithOrders = new Set(orders.map(order => order.userId).filter(Boolean));
      const customersWithAddresses = db.users.filter(user => user.address && user.address.address).length;
      const totalSales = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
      const completedSales = completedOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);
      const itemCount = orders.reduce((sum, order) => {
        return sum + (order.items || []).reduce((itemSum, item) => itemSum + Number(item.qty || 0), 0);
      }, 0);
      const notifications = [
        ...orders.slice(-5).map(order => {
          const user = db.users.find(u => u.id === order.userId);
          const status = String(order.status || '').toLowerCase();
          return {
            type: 'order',
            title: status === 'picked_up' ? 'Order picked up' : (status === 'completed' ? 'Order completed' : 'New order received'),
            message: 'Order #' + order.id + ' from ' + (user ? user.name : 'Guest customer'),
            time: order.updatedAt || order.createdAt || new Date().toISOString()
          };
        }),
        ...db.users.slice(-3).map(user => ({
          type: 'user',
          title: 'Customer account active',
          message: user.name + ' is connected to My Account',
          time: user.createdAt || new Date().toISOString()
        }))
      ].sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 5);

      return send(res, 200, {
        summary: {
          totalSales: Number(totalSales.toFixed(2)),
          completedSales: Number(completedSales.toFixed(2)),
          pendingSales: Number(Math.max(0, totalSales - completedSales).toFixed(2)),
          itemCount,
          customerCount: db.users.length,
          customersWithOrders: customersWithOrders.size,
          customersWithAddresses,
          orderCount: orders.length,
          completedOrderCount: completedOrders.length,
          notificationCount: notifications.length
        },
        notifications
      });
    }

    if (req.method === 'PATCH' && url.pathname === '/api/admin/orders/status') {
      const order = db.orders.find(o => o.id === body.orderId);
      if (!order) return send(res, 404, { error: 'Order not found.' });
      order.status = normalizeOrderStatus(body.status || order.status || 'processing');
      order.trackingNumber = String(body.trackingNumber || order.trackingNumber || '').trim();
      order.updatedAt = new Date().toISOString();
      order.statusHistory ||= [];
      order.statusHistory.push({ status: order.status, at: order.updatedAt, trackingNumber: order.trackingNumber });
      if (body.notify === true) {
        const customer = db.users.find(u => u.id === order.userId);
        order.shippingNotification = await sendOrderStatusEmail(order, customer);
      }
      writeDb(db);
      const user = db.users.find(u => u.id === order.userId);
      return send(res, 200, {
        order: {
          ...publicOrder(order),
          customer: user ? { name: user.name, email: user.email, phone: user.phone || '' } : null
        }
      });
    }

    return send(res, 404, { error: 'API not found.' });
  } catch (err) {
    return send(res, 500, { error: err.message || 'Server error.' });
  }
}

async function handleLineCallback(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (!lineConfigured()) return lineCallbackPage(res, 'LINE Login is not configured on this server.');
  const state = url.searchParams.get('state');
  const db = readDb();
  const lineState = state && db.lineStates[state];
  if (!lineState || Date.now() - lineState.createdAt > 10 * 60 * 1000) {
    return lineCallbackPage(res, 'LINE Login state is invalid or expired.');
  }
  delete db.lineStates[state];
  writeDb(db);
  if (url.searchParams.get('error')) return redirect(res, '/?line_error=' + encodeURIComponent(url.searchParams.get('error_description') || 'LINE Login was cancelled.'));

  const code = url.searchParams.get('code');
  if (!code) return lineCallbackPage(res, 'LINE did not return an authorization code.');

  try {
    const lineTokens = await lineTokenExchange(code);
    const lineUser = await lineVerifyIdToken(lineTokens.id_token, lineState.nonce);
    if (lineUser.nonce !== lineState.nonce) return lineCallbackPage(res, 'LINE Login nonce verification failed.');
    if (lineUser.aud !== LINE_CHANNEL_ID) return lineCallbackPage(res, 'LINE Login client verification failed.');
    if (lineUser.iss !== 'https://access.line.me') return lineCallbackPage(res, 'LINE Login issuer verification failed.');
    if (!lineUser.exp || Number(lineUser.exp) * 1000 <= Date.now()) return lineCallbackPage(res, 'LINE Login token is expired.');
    const lineProfile = {
      lineUserId: lineUser.sub,
      name: lineUser.name ?? null,
      avatar: lineUser.picture ?? null
    };
    db.lineTickets ||= {};
    let user = db.users.find(item => item.lineUserId === lineProfile.lineUserId);
    if (!user) {
      user = {
        id: token(),
        name: String(lineProfile.name || 'LINE Customer').trim(),
        email: 'line_' + lineProfile.lineUserId + '@line.local',
        phone: '',
        lineUserId: lineProfile.lineUserId,
        linePictureUrl: lineProfile.avatar || '',
        address: null,
        role: 'customer',
        isAdmin: false,
        createdAt: new Date().toISOString()
      };
      db.users.push(user);
    } else {
      user.name = String(lineProfile.name || user.name || 'LINE Customer').trim();
      user.linePictureUrl = lineProfile.avatar || user.linePictureUrl || '';
    }

    if (isAdminUser(user)) return lineCallbackPage(res, 'LINE Login is not available for staff accounts. Use password and MFA.');

    const ticket = token();
    db.lineTickets[ticket] = { userId: user.id, expiresAt: Date.now() + 5 * 60 * 1000 };
    writeDb(db);
    return redirect(res, '/?line_ticket=' + encodeURIComponent(ticket));
  } catch (error) {
    return lineCallbackPage(res, error.message || 'LINE Login failed.');
  }
}

function startLineLogin(req, res) {
  if (!lineConfigured()) return lineCallbackPage(res, 'LINE Login is not configured on this server.');
  const state = token();
  const nonce = token();
  const db = readDb();
  db.lineStates[state] = { nonce, createdAt: Date.now() };
  writeDb(db);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: LINE_CHANNEL_ID,
    redirect_uri: LINE_CALLBACK_URL,
    state,
    scope: 'profile openid',
    nonce
  });
  return redirect(res, 'https://access.line.me/oauth2/v2.1/authorize?' + params.toString());
}

http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/auth/line' || req.url.startsWith('/auth/line?'))) return startLineLogin(req, res);
  if (req.method === 'GET' && req.url.startsWith('/auth/line/start')) return startLineLogin(req, res);
  if (req.method === 'GET' && req.url.startsWith('/auth/line/callback')) return handleLineCallback(req, res);
  if (req.url.startsWith('/api/')) return handleApi(req, res);
  if (req.url === '/admin' || req.url.startsWith('/admin/')) {
    const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:3000';
    const requestUrl = new URL(req.url, frontendOrigin);
    return redirect(res, frontendOrigin + requestUrl.pathname + requestUrl.search);
  }
  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: '後端僅提供 API。請使用前端服務。' }));
}).listen(PORT, HOST, () => {
  console.log('森森官網後端 running at http://' + HOST + ':' + PORT);
});
