# sensen

森森點心坊的本機靜態整站版本。

目前會從爬取結果、WordPress API 與 `WordPress.2026-08-09.xml`、`WordPress.2026-08-09 (2).xml` 匯出資料建立本地頁面。森森網站使用 BeBuilder，文章正文會整合 API 與 WordPress 匯出內容，再以渲染後爬取結果補足；部署後頁面圖片統一經 Cloudflare Worker 的 `/images/*` 讀取 R2。

## 開啟方式

需要先安裝 Node.js，接著在此資料夾執行：

```bash
npm run dev
```

預設只啟動前端 `http://127.0.0.1:3000`；舊本機後端已停用，避免誤用或誤部署。
看到啟動訊息後，用瀏覽器開啟 <http://127.0.0.1:3000>。

若只需要前端，也可直接啟動：

```bash
npm run frontend
```

如需刻意測試舊本機後端，必須明確啟用：

```bash
ENABLE_LEGACY_BACKEND=true npm run backend
```

或：

```bash
ENABLE_LEGACY_BACKEND=true npm run dev
```

前端服務提供 `site/` 與 `frontend/admin/` 的頁面，並將 `/api/*` 代理給後端；後端服務只提供 API 與 LINE 登入回呼，不再直接提供 HTML 管理介面。

客戶與員工可從登入頁以電子郵件重設密碼；員工重設後登入仍須通過 MFA。若郵件服務不可用，管理員可透過 `sensen-api/scripts/rotate-admin-password.mjs` 的緊急復原流程處理。執行前必須設定 `ADMIN_EMAIL`、`BREAK_GLASS_OPERATOR` 與 `BREAK_GLASS_REASON`；腳本只會處理 `role = 'admin'`，撤銷該帳號所有 Session，並將操作寫入 `admin_security_events`。請勿把產生的密碼寫入聊天、日誌或版本庫。

Vercel 部署前台時會執行 `npm run build`，並使用 `site/` 作為輸出目錄；設定已寫在 `vercel.json`。`/api/*` 與 `/images/*` 會代理至 Cloudflare Worker；Worker 使用 D1 提供資料 API，使用 R2 提供圖片。正式部署前先執行 `npm run upload-assets` 將 `data/images/` 與後台圖片上傳至 `sensen-images`，再部署 Worker。

部署購物車安全更新時，先在 `sensen-api/` 執行 `npx wrangler d1 migrations apply sensen-db --remote` 建立 `guest_cart_sessions`，再部署 Worker。舊版未驗證的訪客 Cookie 會換新，未登入的舊購物車商品須重新加入；會員購物車仍以登入帳號讀取。

部署帳號安全更新時，同樣先套用 D1 migration `0083_account_security.sql`，再部署 Worker 與 Vercel 前台。此 migration 會將既有帳號的信箱視為已驗證，撤銷所有既有員工 Session，並在角色變更時撤銷該帳號所有 Session；員工需重新以密碼及 MFA 登入。新客戶須點擊 30 分鐘內有效的一次性郵件連結，才可設定密碼。確認 Worker 和 Vercel 均設定相同的 `EMAIL_INTERNAL_TOKEN`，Vercel SMTP 變數已設定，且 Worker 能連線至 `api.pwnedpasswords.com` 進行密碼外洩檢查；若檢查服務無法連線，新密碼設定會暫時拒絕。更新信箱須輸入目前密碼，員工還須輸入 MFA，並點擊新信箱中的確認連結。郵件連結固定指向 `https://www.sensen.com.tw`。

後台圖片上傳會先經 Wrangler `IMAGES` binding 的 Cloudflare Images 解碼與重新編碼，再寫入 R2；設定位於 `sensen-api/wrangler.jsonc`，正式帳號必須啟用可用的 Cloudflare Images／Transformations 服務。若 `IMAGES` binding 未就緒，上傳 API 會回傳 `503`，不會將未處理的原始檔案寫入 R2。

## 重新產生整站

```bash
npm run build
```

產生結果會放在 `site/`，並由 `npm start` 提供瀏覽。

## 重新下載圖片

```bash
npm run download-images
```

圖片來源對照表會寫入 `data/images/image-map.json`。

上傳圖片至 R2：

```bash
npm run upload-assets
```

只檢查檔案數量與 R2 鍵名、不寫入遠端：`R2_DRY_RUN=1 npm run upload-assets`

前台圖片會使用 `images/<檔名>`，後台資產會使用 `images/admin/<檔名>`；舊有 `/assets/images/*` 連結保留相容轉送，但實際內容仍由 R2 回應。

圖片檔名會依原始網址及產品用途產生可讀的英文名稱；若要重新整理既有圖片名稱，可執行：

```bash
npm run rename-images
```

## 重新爬取網址狀態

```bash
npm run crawl
```

爬取結果會寫入 `data/crawl/crawl-results.json` 和 `data/crawl/crawl-results.csv`。WordPress 匯出檔集中放在 `data/wordpress/`，原始 Firecrawl 資料集中放在 `.firecrawl/`。
