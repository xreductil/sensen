-- Keep the classic product ID so existing links and inventory edits remain stable.
-- The former new-flavor row stays archived for historical order references.
UPDATE products
SET name = '波士頓派',
    description = '9吋波士頓鮮奶派。經典口味：P2 草莓、P3 藍莓、P4 香草；新品口味：P5 焦糖、P6 雙倍可可、P7 檸檬。',
    price = 260,
    stock = stock + COALESCE((SELECT stock FROM products WHERE slug = 'top-house-boston-new' AND is_active = 1), 0),
    metadata_json = json_set(
      COALESCE(metadata_json, '{}'),
      '$.originalPrice', 520,
      '$.variants.sizes', json_object('9吋', 260),
      '$.variants.defaultSize', '9吋',
      '$.variants.priceTypes', json_object('原價', 520, '特價', 260),
      '$.variants.flavors', json_array('P2 草莓', 'P3 藍莓', 'P4 香草', 'P5 焦糖', 'P6 雙倍可可', 'P7 檸檬'),
      '$.variants.flavorCount', 1,
      '$.variants.flavorPrices', json_object('P2 草莓', 260, 'P3 藍莓', 260, 'P4 香草', 260, 'P5 焦糖', 300, 'P6 雙倍可可', 300, 'P7 檸檬', 300),
      '$.variants.flavorOriginalPrices', json_object('P2 草莓', 520, 'P3 藍莓', 520, 'P4 香草', 520, 'P5 焦糖', 600, 'P6 雙倍可可', 600, 'P7 檸檬', 600)
    ),
    updated_at = CURRENT_TIMESTAMP
WHERE slug = 'top-house-boston-classic';

-- Carry over carts created before the old product is archived.
UPDATE cart_items
SET product_id = (SELECT id FROM products WHERE slug = 'top-house-boston-classic')
WHERE product_id = (SELECT id FROM products WHERE slug = 'top-house-boston-new');

UPDATE products
SET is_active = 0,
    stock = 0,
    metadata_json = json_set(COALESCE(metadata_json, '{}'), '$.mergedInto', 'top-house-boston-classic'),
    updated_at = CURRENT_TIMESTAMP
WHERE slug = 'top-house-boston-new';
