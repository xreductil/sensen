# 安全監控、備份與事件應變

本文件是森森網站正式環境的操作基準。所有備份包含會員、地址、訂單或稽核資料，必須使用受限制的管理環境執行，不得提交到 Git、聊天、Issue 或一般日誌。

## 正式 D1 Migration

先確認目前狀態：

```bash
cd sensen-api
npx wrangler d1 migrations list sensen-db --remote
```

目前 Worker 程式需要 0073、0074、0075。確認已完成備份並取得部署核准後，才執行：

```bash
npx wrangler d1 migrations apply sensen-db --remote
npx wrangler d1 migrations list sensen-db --remote
```

Migration 與 Worker 程式必須同一個發布流程完成；若 Migration 尚未套用，不應發布依賴新欄位或資料表的正式 Worker。

## D1 備份與還原

備份應至少在正式 Migration 前、重大版本發布前，以及依營運需求定期執行：

```bash
mkdir -p .backups/d1
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
npx wrangler d1 export sensen-db --remote \
  --output ".backups/d1/sensen-db-${STAMP}.sql" \
  --compatibility d1
shasum -a 256 ".backups/d1/sensen-db-${STAMP}.sql"
```

備份檔需加密、限制存取權限並設定獨立保留期限。還原前先匯入隔離的測試／預備資料庫，執行完整性檢查與登入、訂單、付款測試；正式還原只能由核准的維運人員執行：

```bash
npx wrangler d1 execute <approved-target-database> --remote \
  --file ".backups/d1/<validated-backup>.sql"
```

不要直接把未驗證的備份覆蓋正式 D1，也不要在聊天或 CI 輸出備份內容。

## 監控事件

Worker Logs／Traces 已啟用。Worker 會輸出不含密碼、Session Token、OAuth Token 或付款內容的結構化事件：

- `authentication`：401、登入／MFA 失敗
- `authorization`：403、權限拒絕
- `rate_limit`：429、暴力嘗試或高頻 API 請求
- `payment_request_failed`：LINE Pay 建立付款失敗
- `payment_confirmation_failed`：LINE Pay 確認付款失敗

正式環境應在 Cloudflare Logs／Logpush 或既有 SIEM 建立告警：

1. 同一時間窗內 401、403、429 異常增加。
2. 同一帳號或來源對登入、MFA、結帳、付款反覆失敗。
3. `/images/*` 回應數與流量突然增加，或出現大量不同資產下載。
4. `payment_*_failed` 事件增加、同一訂單重複請求或付款狀態長時間停留在 `requesting`／`confirming`。
5. Migration、Worker 例外或資料庫錯誤出現。

告警內容只保留事件類型、時間、方法、路徑、狀態與必要的匿名識別值，不記錄請求 body、Cookie、Token、密碼或完整付款資料。

## 帳號遭入侵處理

1. 立即停用或降權可疑帳號，並撤銷該帳號全部 Session。
2. 透過 break-glass 腳本重設管理員密碼；填寫 `BREAK_GLASS_OPERATOR` 與 `BREAK_GLASS_REASON`。
3. 檢查 `admin_audit_logs`、Worker Logs、登入失敗、MFA 與付款事件。
4. 若疑似金鑰外洩，輪替 LINE、Email、MFA 加密及其他 Worker Secrets。
5. 檢查最近的付款、訂單狀態、會員資料與圖片上傳，必要時暫停付款或後台上傳。
6. 完成修補、測試、Migration 狀態確認與部署後，再恢復服務並記錄時間線。

## 個資保留基準

目前自動清理範圍如下：

| 資料 | 預設處理 |
| --- | --- |
| 過期 Session | 排程清理 |
| 購物車 | 90 天未更新後清理 |
| LINE Login state | 10 分鐘後清理 |
| 搜尋紀錄 | 由 `RETENTION_SEARCH_DAYS` 控制，預設 90 天 |
| 聯絡／預約／訂閱紀錄 | 由 `RETENTION_ENGAGEMENT_DAYS` 控制，預設 730 天 |
| Legacy 匯入資料 | 由 `RETENTION_LEGACY_DAYS` 控制，預設 730 天 |
| 管理員稽核紀錄 | 730 天 |
| 會員、地址、訂單、紅利 | 暫不自動刪除，需依營運與法規核准保留期限 |

會員、地址、訂單與紅利資料涉及帳務、售後及法定保存義務，未取得明確期限前不啟用自動刪除。核准期限後，應先在預備資料庫驗證匿名化／刪除規則，再加入 Migration 與排程測試。
