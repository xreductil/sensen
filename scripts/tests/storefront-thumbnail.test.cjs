const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('saved desktop and mobile thumbnail settings reach catalog cards under strict CSP', async () => {
  const cards = [];
  const content = {
    dataset: {},
    addEventListener() {},
    querySelectorAll(selector) {
      return selector === '[data-product-thumbnail-id]' ? cards : [];
    },
    set innerHTML(markup) {
      this.markup = markup;
      cards.length = 0;
      for (const match of markup.matchAll(/<article\b[^>]*data-product-thumbnail-id="([^"]+)"[^>]*>/g)) {
        const properties = new Map();
        cards.push({
          dataset: { productThumbnailId: match[1] },
          style: { setProperty(name, value) { properties.set(name, value); } },
          properties,
          openingTag: match[0],
        });
      }
    },
  };
  const root = {
    dataset: { storefrontView: 'souvenirs' },
    querySelector(selector) {
      if (selector === '[data-storefront-catalog-content]') return content;
      if (selector === '[data-storefront-catalog-status]') return {};
      return null;
    },
  };
  const product = {
    id: 'souvenir-pineapple-cake', title: '土鳳梨酥禮盒', cat: '伴手禮',
    img: '/images/S__294150148_0.webp', priceValue: 360, quantity: 25,
    thumbnail: {
      desktop: { offsetX: 0, offsetY: -55, scale: 100 },
      mobile: { offsetX: 0, offsetY: -46, scale: 100 },
    },
  };
  const document = {
    querySelectorAll: () => [],
    querySelector: selector => selector === '[data-storefront-catalog]' ? root : null,
    addEventListener() {},
  };
  const window = { addEventListener() {}, setInterval() {} };
  const source = fs.readFileSync(path.join(__dirname, '..', 'storefront-products.js'), 'utf8');
  vm.runInNewContext(source, {
    document, window, console,
    fetch: async () => ({ ok: true, json: async () => ({ products: [product], pagination: { totalPages: 1 } }) }),
  });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(cards.length, 1);
  assert.doesNotMatch(cards[0].openingTag, /\bstyle=/);
  assert.equal(cards[0].properties.get('--product-thumbnail-y'), '-55px');
  assert.equal(cards[0].properties.get('--product-thumbnail-y-mobile'), '-46px');
  assert.equal(cards[0].properties.get('--product-thumbnail-legacy-y'), '0px');
});
