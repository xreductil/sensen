# 森森資料保留政策

Worker 的排程會依 `sensen-api/wrangler.jsonc` 中的天數清理可刪除資料：

- 搜尋紀錄：90 天。
- 聯絡表單、預約與電子報訂閱紀錄：730 天。
- `legacy_records` 匯入暫存資料：730 天。
- Session、LINE 登入狀態、MFA 嘗試紀錄與 rate-limit 計數：依其短期生命週期清理。

會員帳號、收件地址、訂單與紅利交易不是匿名分析資料，現階段保留供會員服務、退換貨、會計與爭議處理使用；排程不會直接刪除這些營運資料。若要啟用刪除會員或訂單，應先確認會計、付款、稅務及個資政策，再實作「帳號關閉／訂單封存／匿名化」流程，避免單純依建立日期破壞訂單與點數餘額。

保留天數可透過 Worker variables 調整：

- `RETENTION_SEARCH_DAYS`
- `RETENTION_ENGAGEMENT_DAYS`
- `RETENTION_LEGACY_DAYS`
