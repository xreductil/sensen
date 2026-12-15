-- The merged Boston pie is also offered as a single pairing item.
-- Keep it visible under the pairing category in employee inventory.
UPDATE products
SET category_id = (SELECT id FROM categories WHERE slug = 'top-house-pairing'),
    updated_at = CURRENT_TIMESTAMP
WHERE slug = 'top-house-boston-classic'
  AND EXISTS (SELECT 1 FROM categories WHERE slug = 'top-house-pairing')
  AND category_id != (SELECT id FROM categories WHERE slug = 'top-house-pairing');
