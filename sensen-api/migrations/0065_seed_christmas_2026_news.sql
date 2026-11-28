-- Publish the 2026 Christmas seasonal announcement with its cover image.
-- The insert is idempotent so it is safe to apply once per environment.

INSERT INTO news
  (id, title, slug, category, excerpt, content, image_key, publish_at, is_published)
SELECT
  'christmas-2026',
  '森森聖誕節',
  'christmas-2026',
  'season-only',
  '森森聖誕節限定商品登場，歡迎提前預訂，陪你一起歡度甜蜜聖誕！',
  '/images/news/christmas-2026.jpg' || char(10) || '森森聖誕節限定商品登場，歡迎提前預訂，陪你一起歡度甜蜜聖誕！',
  'images/news/christmas-2026.jpg',
  '2026-11-28T16:00:00.000Z',
  1
WHERE NOT EXISTS (
  SELECT 1 FROM news WHERE id = 'christmas-2026'
);
