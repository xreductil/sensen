-- 頂家彌月特價仍沿用現行單次訂購滿 30 盒的結帳規則。
-- 保留既有 metadata 欄位，僅更新本次指定的價格與口味。
UPDATE products
SET price = CASE slug
    WHEN 'top-house-pa1-boston-gift' THEN 380
    WHEN 'top-house-pa2-boston-gift' THEN 430
    WHEN 'top-house-c1-big-bear' THEN 516
    WHEN 'top-house-c3-big-bear' THEN 500
    WHEN 'top-house-c4-big-bear' THEN 475
    WHEN 'top-house-l2-country-cheese' THEN 753
    WHEN 'top-house-l3-country-cheese' THEN 625
  END,
  metadata_json = json_set(
    COALESCE(metadata_json, '{}'),
    '$.originalPrice', CASE slug
      WHEN 'top-house-pa1-boston-gift' THEN 635
      WHEN 'top-house-pa2-boston-gift' THEN 690
      WHEN 'top-house-c1-big-bear' THEN 835
      WHEN 'top-house-c3-big-bear' THEN 875
      WHEN 'top-house-c4-big-bear' THEN 785
      WHEN 'top-house-l2-country-cheese' THEN 1355
      WHEN 'top-house-l3-country-cheese' THEN 1000
    END,
    '$.variants.priceTypes', json_object(
      '原價', CASE slug
        WHEN 'top-house-pa1-boston-gift' THEN 635
        WHEN 'top-house-pa2-boston-gift' THEN 690
        WHEN 'top-house-c1-big-bear' THEN 835
        WHEN 'top-house-c3-big-bear' THEN 875
        WHEN 'top-house-c4-big-bear' THEN 785
        WHEN 'top-house-l2-country-cheese' THEN 1355
        WHEN 'top-house-l3-country-cheese' THEN 1000
      END,
      '特價', CASE slug
        WHEN 'top-house-pa1-boston-gift' THEN 380
        WHEN 'top-house-pa2-boston-gift' THEN 430
        WHEN 'top-house-c1-big-bear' THEN 516
        WHEN 'top-house-c3-big-bear' THEN 500
        WHEN 'top-house-c4-big-bear' THEN 475
        WHEN 'top-house-l2-country-cheese' THEN 753
        WHEN 'top-house-l3-country-cheese' THEN 625
      END
    )
  )
WHERE slug IN (
  'top-house-pa1-boston-gift', 'top-house-pa2-boston-gift',
  'top-house-c1-big-bear', 'top-house-c3-big-bear', 'top-house-c4-big-bear',
  'top-house-l2-country-cheese', 'top-house-l3-country-cheese'
);

UPDATE products
SET name = '波士頓派（新品口味）', price = 300,
  metadata_json = json_set(
    COALESCE(metadata_json, '{}'),
    '$.originalPrice', 600,
    '$.variants.sizes', json_object('9吋', 300),
    '$.variants.defaultSize', '9吋',
    '$.variants.priceTypes', json_object('原價', 600, '特價', 300),
    '$.variants.flavors', json_array('P5 焦糖', 'P6 雙倍可可', 'P7 檸檬')
  )
WHERE slug = 'top-house-boston-new';

UPDATE products
SET price = 260,
  metadata_json = json_set(
    COALESCE(metadata_json, '{}'),
    '$.originalPrice', 520,
    '$.variants.sizes', json_object('9吋', 260),
    '$.variants.defaultSize', '9吋',
    '$.variants.priceTypes', json_object('原價', 520, '特價', 260),
    '$.variants.flavors', json_array('P2 草莓', 'P3 藍莓', 'P4 香草')
  )
WHERE slug = 'top-house-boston-classic';

UPDATE products
SET metadata_json = json_set(
    COALESCE(metadata_json, '{}'),
    '$.variants.sizes', json_object('單片', 45),
    '$.variants.defaultSize', '單片',
    '$.variants.flavors', json_array('葡萄燕麥', '杏仁巧克力', '伯爵茶', '巧克力')
  )
WHERE slug IN (
  'top-house-pairing-handmade-cookie-s13',
  'top-house-pairing-handmade-cookie-s22',
  'top-house-pairing-handmade-cookie-1',
  'top-house-pairing-handmade-cookie-2'
);

UPDATE products
SET metadata_json = json_set(
    COALESCE(metadata_json, '{}'),
    '$.variants.sizes', json_object('單個', 60),
    '$.variants.defaultSize', '單個',
    '$.variants.flavors', json_array('香草', '抹茶', '巧克力')
  )
WHERE slug = 'top-house-pairing-dacquoise';
