-- Update the Christmas seasonal announcement copy.
-- Keep the image path as the first line for the article layout.

UPDATE news
SET
  excerpt = '🎄 森森聖誕點心｜今年的交換禮物，想送一份可以吃的！',
  content = '/images/news/christmas-2026.jpg' || char(10)
    || '🎄 森森聖誕點心｜今年的交換禮物，想送一份可以吃的！' || char(10) || char(10)
    || '聖誕拐杖、粉紅彩球甜甜圈，還有裝在聖誕老人杯裡的小泡芙！不管是班上辦同樂會、交換禮物，還是想帶點小驚喜回家，都可以挑一款喜歡的。🎅' || char(10) || char(10)
    || '🍪 聖誕雙色杏加杯｜40 元' || char(10)
    || '🎄 聖誕拐杖｜原味 32 元，草莓、巧克力各 38 元' || char(10)
    || '🍩 聖誕彩球甜甜圈｜38 元' || char(10)
    || '✨ 聖誕珍珠泡芙｜40 元' || char(10)
    || '🧁 聖誕杯子｜香草 35 元，草莓、巧克力各 38 元' || char(10) || char(10)
    || '🎁 歡迎學校、幼兒園、安親班提前預訂' || char(10)
    || '私訊森森，告訴我們需要的日期、品項和份數，就能詢問訂購喔！' || char(10) || char(10)
    || '#森森歐式點心坊 #聖誕點心 #聖誕同樂會 #學校團體訂購',
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'christmas-2026';
