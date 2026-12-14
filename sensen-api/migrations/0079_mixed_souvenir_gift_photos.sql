-- Replace the temporary package photo with the seven supplied pairing photos.
UPDATE products
SET image_key = 'S__304472079_0.jpg',
    description = '七種雙拼搭配任選一款，提供 10 入與 12 入禮盒。',
    metadata_json = json_set(
      COALESCE(metadata_json, '{}'),
      '$.other', '',
      '$.variants.sizeImages', json_object(
        '蝴蝶酥5＋鐵觀音鳳梨酥5', json_array('/images/S__304472079_0.jpg'),
        '蝴蝶酥5＋土鳳梨酥5', json_array('/images/S__304472080_0.jpg'),
        '肉鬆餅5＋鐵觀音鳳梨酥5', json_array('/images/S__304472087_0.jpg'),
        '肉鬆餅5＋蝴蝶酥5', json_array('/images/S__304472083_0.jpg'),
        '法西斯5＋蝴蝶酥5', json_array('/images/S__304472084_0.jpg'),
        '法西斯5＋奶油餅5', json_array('/images/S__304472085_0.jpg'),
        '奶油餅6＋鐵觀音鳳梨酥6', json_array('/images/S__304472086_0.jpg')
      )
    ),
    updated_at = CURRENT_TIMESTAMP
WHERE slug = 'souvenir-mixed-gift-box';

DELETE FROM product_images
WHERE product_id = (SELECT id FROM products WHERE slug = 'souvenir-mixed-gift-box')
  AND image_key = 'images/palmiers-gift-box-2.jpg';

WITH photos(image_key, sort_order) AS (
  VALUES
    ('images/S__304472079_0.jpg', 0),
    ('images/S__304472080_0.jpg', 1),
    ('images/S__304472087_0.jpg', 2),
    ('images/S__304472083_0.jpg', 3),
    ('images/S__304472084_0.jpg', 4),
    ('images/S__304472085_0.jpg', 5),
    ('images/S__304472086_0.jpg', 6)
)
INSERT INTO product_images (product_id, image_key, sort_order, is_primary)
SELECT p.id, photos.image_key, photos.sort_order,
       CASE WHEN photos.sort_order = 0 THEN 1 ELSE 0 END
FROM products p CROSS JOIN photos
WHERE p.slug = 'souvenir-mixed-gift-box'
  AND NOT EXISTS (
    SELECT 1 FROM product_images existing
    WHERE existing.product_id = p.id AND existing.image_key = photos.image_key
  );
