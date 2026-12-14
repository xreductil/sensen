-- One souvenir product with seven selectable, independently priced pairings.
INSERT OR IGNORE INTO categories (name, slug) VALUES ('伴手禮', '伴手禮');

INSERT OR IGNORE INTO products
  (category_id, name, slug, description, price, stock, image_key, is_active, metadata_json)
VALUES (
  (SELECT id FROM categories WHERE slug = '伴手禮'),
  '綜合禮盒',
  'souvenir-mixed-gift-box',
  '七種雙拼搭配任選一款，提供 10 入與 12 入禮盒。圖片為包裝示意，實際內容依所選搭配為準。',
  350,
  25,
  'palmiers-gift-box-2.jpg',
  1,
  json_object(
    'day', '5',
    'size', '10入／12入',
    'spec', '10入／12入',
    'other', '圖片為包裝示意，實際內容依所選搭配為準。',
    'originalPrice', 350,
    'variants', json_object(
      'optionLabel', '搭配組合',
      'sizes', json_object(
        '蝴蝶酥5＋鐵觀音鳳梨酥5', 350,
        '蝴蝶酥5＋土鳳梨酥5', 350,
        '肉鬆餅5＋鐵觀音鳳梨酥5', 475,
        '肉鬆餅5＋蝴蝶酥5', 525,
        '法西斯5＋蝴蝶酥5', 425,
        '法西斯5＋奶油餅5', 415,
        '奶油餅6＋鐵觀音鳳梨酥6', 408
      ),
      'defaultSize', '蝴蝶酥5＋鐵觀音鳳梨酥5'
    )
  )
);

INSERT INTO product_images (product_id, image_key, sort_order, is_primary)
SELECT id, 'images/palmiers-gift-box-2.jpg', 0, 1
FROM products
WHERE slug = 'souvenir-mixed-gift-box'
  AND NOT EXISTS (
    SELECT 1 FROM product_images
    WHERE product_id = products.id AND image_key = 'images/palmiers-gift-box-2.jpg'
  );
