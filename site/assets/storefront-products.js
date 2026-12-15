(() => {
  const legacyCards = [...document.querySelectorAll('.top-house-product-card')];
  const updatedTopHouseSpecialIds = new Set([
    'top-house-pa1-boston-gift', 'top-house-pa2-boston-gift',
    'top-house-c1-big-bear', 'top-house-c3-big-bear', 'top-house-c4-big-bear',
    'top-house-l2-country-cheese', 'top-house-l3-country-cheese',
    'top-house-boston-classic'
  ]);
  const formatPrice = value => {
    const amount = Number(value || 0);
    return amount > 0 ? `NT$${amount.toLocaleString('zh-TW')}` : '價格洽詢';
  };
  const productDefaultPrice = product => {
    const variants = product?.variants && typeof product.variants === 'object' ? product.variants : {};
    const sizes = variants.sizes && typeof variants.sizes === 'object' && !Array.isArray(variants.sizes) ? variants.sizes : {};
    const priceTypes = variants.priceTypes && typeof variants.priceTypes === 'object' && !Array.isArray(variants.priceTypes) ? variants.priceTypes : {};
    const defaultSize = String(variants.defaultSize || '').trim();
    const defaultPriceType = String(variants.defaultPriceType || '').trim();
    const sizePrice = Number(sizes[defaultSize]);
    if (defaultSize && Number.isFinite(sizePrice) && sizePrice > 0) return sizePrice;
    const typePrice = Number(priceTypes[defaultPriceType || defaultSize]);
    if ((defaultPriceType || defaultSize) && Number.isFinite(typePrice) && typePrice > 0) return typePrice;
    return Number(product?.priceValue || String(product?.price || '').replace(/[^0-9.]/g, '')) || 0;
  };
  const legacyProductId = card => {
    const href = card.querySelector('a[href*="/商品/"]')?.getAttribute('href') || '';
    const parts = href.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  };
  const fetchAllProducts = async () => {
    const products = [];
    let page = 1;
    let totalPages = 1;
    do {
      const response = await fetch(`/api/products?page=${page}&pageSize=100`, { cache: 'no-store', credentials: 'include', headers: { Accept: 'application/json' } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '商品資料暫時無法載入。');
      products.push(...(Array.isArray(data.products) ? data.products : []));
      totalPages = Math.max(1, Number(data.pagination?.totalPages || 1));
      page += 1;
    } while (page <= totalPages);
    return products;
  };
  const syncLegacyPrices = async () => {
    if (!legacyCards.length) return;
    try {
      const products = new Map((await fetchAllProducts()).map(product => [product.id, product]));
      legacyCards.forEach(card => {
        const id = legacyProductId(card);
        const product = products.get(id);
        card.hidden = !product;
        if (!product) return;
        // 頂家彌月分類卡片維持顯示原價；詳細頁與購物車會依數量套用特價。
        const value = id.startsWith('top-house-') ? (product.originalPrice || productDefaultPrice(product)) : productDefaultPrice(product);
        const price = card.querySelector('.cake-product-price');
        if (price) {
          const originalPrices = Object.values(product.variants?.flavorOriginalPrices || {}).map(Number).filter(Number.isFinite);
          const salePrices = Object.values(product.variants?.flavorPrices || {}).map(Number).filter(Number.isFinite);
          const range = values => values.length ? `${formatPrice(Math.min(...values))}～${formatPrice(Math.max(...values)).replace(/^NT\$/, '')}` : '';
          price.textContent = id === 'top-house-boston-classic' && originalPrices.length && salePrices.length
            ? `原價 ${range(originalPrices)}｜滿30盒特價 ${range(salePrices)}`
            : updatedTopHouseSpecialIds.has(id) && Number(product.originalPrice) > Number(product.priceValue)
              ? `原價 ${formatPrice(product.originalPrice)}｜滿30盒特價 ${formatPrice(product.priceValue)}`
              : formatPrice(value);
        }
        const title = card.querySelector('.top-house-product-title');
        if (title) title.textContent = String(product.title || '商品');
        const description = card.querySelector('.top-house-product-description');
        if (description) description.textContent = String(product.desc || '');
        const image = card.querySelector('.top-house-product-image img');
        if (image && product.img) {
          image.src = String(product.img).replace(/^\/assets\/images\//i, '/images/');
          image.alt = String(product.title || '商品');
        }
        card.classList.toggle('is-sold-out', Number(product.quantity || 0) <= 0);
      });
    } catch (error) {
      console.warn(error);
    }
  };

  const root = document.querySelector('[data-storefront-catalog]');
  if (!root) {
    if (!legacyCards.length) return;
    let refreshTimer = null;
    const requestLegacyRefresh = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        syncLegacyPrices();
      }, 80);
    };
    window.addEventListener('storage', event => {
      if (event.key === 'sensen-products-updated') requestLegacyRefresh();
    });
    if (typeof BroadcastChannel !== 'undefined') {
      const productUpdateChannel = new BroadcastChannel('sensen-products-updated');
      productUpdateChannel.addEventListener('message', requestLegacyRefresh);
    }
    window.addEventListener('focus', requestLegacyRefresh);
    window.addEventListener('pageshow', requestLegacyRefresh);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') requestLegacyRefresh();
    });
    window.setInterval(() => {
      if (document.visibilityState === 'visible') syncLegacyPrices();
    }, 3000);
    syncLegacyPrices();
    return;
  }

  const content = root.querySelector('[data-storefront-catalog-content]');
  const status = root.querySelector('[data-storefront-catalog-status]');
  const sortSelect = root.querySelector('[data-storefront-sort]');
  const view = root.dataset.storefrontView || 'overview';
  let sortMode = sortSelect?.value || 'newest';
  const productUpdateSignalKey = 'sensen-products-updated';
  const productUpdateChannelName = 'sensen-products-updated';
  const categoryRoutes = {
    '造型蛋糕': '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e7%94%9f%e6%97%a5%e8%9b%8b%e7%b3%95-%e4%b8%8b%e6%96%b9%e6%9c%89dm%e4%be%9b%e4%b8%8b%e8%bc%89-264/',
    '冰淇淋蛋糕': '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e7%94%9f%e6%97%a5%e8%9b%8b%e7%b3%95-%e4%b8%8b%e6%96%b9%e6%9c%89dm%e4%be%9b%e4%b8%8b%e8%bc%89-264/',
    '伴手禮': '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/',
    '點心餐盒': '/%E7%94%A2%E5%93%81%E4%BB%8B%E7%B4%B9/%E9%BB%9E%E5%BF%83%E9%A4%90%E7%9B%92/'
  };
  const categoryMeta = {
    '生日蛋糕': { eyebrow: 'BIRTHDAY CAKE', icon: '/images/icon-cake.webp' },
    '造型蛋糕': { eyebrow: 'CARTOON SHAPE CAKE', icon: '/images/icon-cake.webp' },
    '冰淇淋蛋糕': { eyebrow: 'ICE CREAM CAKE', icon: '/images/icon-cake2.webp' },
    '長條蛋糕': { eyebrow: 'LONG CAKE', icon: '/images/icon-cake2.webp' },
    '伴手禮': { eyebrow: 'SOUVENIR', icon: '/images/icon-cupcake.webp' },
    '點心餐盒': { eyebrow: 'TEA PARTY BOX', icon: '/images/icon-cake2.webp' }
  };
  const categoryOrder = ['生日蛋糕', '造型蛋糕', '冰淇淋蛋糕', '伴手禮'];
  const menuSections = [
    {
      title: '伴手禮',
      categories: ['伴手禮'],
      eyebrow: 'SOUVENIR',
      icon: '/images/icon-cupcake.webp',
      href: '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/'
    },
    {
      title: '長條蛋糕',
      categories: ['長條蛋糕', '長條蛋糕(冷凍)'],
      eyebrow: 'LONG CAKE',
      icon: '/images/icon-cake2.webp',
      href: '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e9%95%b7%e6%a2%9d%e8%9b%8b%e7%b3%95/'
    },
    {
      title: '點心餐盒',
      categories: ['點心餐盒'],
      eyebrow: 'TEA PARTY BOX',
      icon: '/images/icon-cake2.webp',
      href: '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e9%bb%9e%e5%bf%83%e9%a4%90%e7%9b%92/'
    },
    {
      title: '歐式麵包(冷凍)',
      categories: ['歐式麵包(冷凍)'],
      eyebrow: 'EUROPEAN BREAD (FROZEN)',
      icon: '/images/icon-wheat.webp',
      href: '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e5%86%b7%e5%87%8d%e9%ba%b5%e5%8c%85/'
    }
  ];
  const hotProductFallback = ['oreo-ice-cream', 'colorful-world', 'macaron-forest', 'caramel-party', 'passion-pear', 'berry-melody'];
  const newProductFallback = ['emerald-lysk', 'strawberry-lysk'];
  const birthdayCakeCategories = new Set(['生日蛋糕', '造型蛋糕', '冰淇淋蛋糕']);
  const liftedThumbnailProductIds = new Set([
    'new-souvenir-image-02',
    'new-souvenir-image-03',
    'new-souvenir-image-04',
    'new-souvenir-image-05',
    'new-souvenir-image-06',
    'new-souvenir-image-07',
    'new-souvenir-image-08',
    'new-souvenir-image-11',
    'rose-salt-red-bean-egg-yolk-gift',
    'rose-salt-taro-egg-yolk-gift',
    'rose-salt-matcha-egg-yolk-gift',
    'rose-salt-date-egg-yolk-gift'
  ]);
  const referenceThumbnailProductIds = new Set([
    'new-birthday-cake-image-01',
    'new-birthday-cake-image-02',
    'new-birthday-cake-image-03',
    'new-birthday-cake-image-04',
    'new-birthday-cake-image-05',
    'new-birthday-cake-image-06',
    'new-birthday-cake-image-07'
  ]);
  // These older portrait assets stored their editor value relative to the
  // original -120px framing baseline. Keep that compatibility behavior while
  // newer products (including the rose-salt gift boxes) use absolute values.
  const legacyRelativeThumbnailProductIds = new Set([
    ...referenceThumbnailProductIds,
    'new-souvenir-image-02',
    'new-souvenir-image-03',
    'new-souvenir-image-04',
    'new-souvenir-image-05',
    'new-souvenir-image-06',
    'new-souvenir-image-07',
    'new-souvenir-image-08',
    'new-souvenir-image-11'
  ]);
  const productDate = product => {
    const value = product.createdAt || product.updatedAt || product.publishedAt || product.releaseDate;
    const timestamp = value ? new Date(value).getTime() : 0;
    return Number.isFinite(timestamp) ? timestamp : 0;
  };
  const productPrice = product => productDefaultPrice(product);
  const orderProducts = products => products
    .map((product, index) => ({ product, index }))
    .sort((a, b) => {
      const dateA = productDate(a.product);
      const dateB = productDate(b.product);
      const priceA = productPrice(a.product);
      const priceB = productPrice(b.product);
      if (sortMode === 'oldest') return dateA - dateB || a.index - b.index;
      if (sortMode === 'price-desc') return priceB - priceA || dateB - dateA || a.index - b.index;
      if (sortMode === 'price-asc') return priceA - priceB || dateB - dateA || a.index - b.index;
      return dateB - dateA || a.index - b.index;
    })
    .map(({ product }) => product);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const normalizeTitle = value => String(value || '')
    .replace(/<br\s*\/?\s*>/gi, '')
    .replace(/\s+/g, '')
    .replace(/[（(]季節限定[）)]/g, '（季節限定）')
    // The API may include the package count while the legacy route map does not.
    .replace(/[（(]\d+入[）)]$/g, '');
  const pathMap = (() => {
    try { return JSON.parse(root.dataset.productPaths || '{}'); } catch (error) { return {}; }
  })();
  const detailPath = product => pathMap[product.id] || pathMap[normalizeTitle(product.title)] || product.url || '';
  const imagePath = product => String(product.img || '/images/icon-cake.webp').replace(/^\/assets\/images\//i, '/images/');
  const thumbnailSettings = product => {
    const source = product?.thumbnail && typeof product.thumbnail === 'object' ? product.thumbnail : {};
    const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
    const normalize = value => ({
      offsetX: Math.max(-1000, Math.min(1000, Math.round(number(value?.offsetX, number(source.offsetX, 0))))),
      offsetY: Math.max(-1000, Math.min(1000, Math.round(number(value?.offsetY, number(source.offsetY, 0))))),
      scale: Math.max(25, Math.min(300, number(value?.scale, number(source.scale, 100)))),
    });
    const desktop = normalize(source.desktop && typeof source.desktop === 'object' ? source.desktop : source);
    const mobile = normalize(source.mobile && typeof source.mobile === 'object' ? source.mobile : desktop);
    return { ...desktop, desktop, mobile };
  };
  const thumbnailLegacyOffset = (product, settings) => {
    if (legacyRelativeThumbnailProductIds.has(product?.id) && product?.id !== 'new-birthday-cake-image-03') {
      return { desktop: -120, mobile: -120 };
    }
    const isDefault = settings.offsetX === 0 && settings.offsetY === 0 && settings.scale === 100;
    if (product?.cat === '伴手禮' && isDefault) return { desktop: -8, mobile: -8 };
    return { desktop: 0, mobile: 0 };
  };
  const applyThumbnailStyle = (card, product) => {
    const thumbnail = thumbnailSettings(product);
    const legacyOffset = thumbnailLegacyOffset(product, thumbnail);
    const values = {
      '--product-thumbnail-x': `${thumbnail.desktop.offsetX}px`,
      '--product-thumbnail-y': `${thumbnail.desktop.offsetY}px`,
      '--product-thumbnail-scale': String(thumbnail.desktop.scale / 100),
      '--product-thumbnail-x-mobile': `${thumbnail.mobile.offsetX}px`,
      '--product-thumbnail-y-mobile': `${thumbnail.mobile.offsetY}px`,
      '--product-thumbnail-scale-mobile': String(thumbnail.mobile.scale / 100),
      '--product-thumbnail-legacy-y': `${legacyOffset.desktop}px`,
      '--product-thumbnail-legacy-y-mobile': `${legacyOffset.mobile}px`,
    };
    Object.entries(values).forEach(([name, value]) => card.style.setProperty(name, value));
  };
  const available = product => product.published !== false && Number(product.priceValue || 0) > 0 && Number(product.quantity ?? 1) > 0;

  const productLink = (product, className, body) => {
    const href = detailPath(product);
    return `<a class="${className}" href="${escapeHtml(href || '#')}"${href ? '' : ' data-product-no-detail="true"'}>${body}</a>`;
  };

  const storefrontProductCard = (product, { articleClass, badge = '' } = {}) => {
    const name = String(product.title || '商品');
    const title = escapeHtml(name).replace(/[（(]季節限定[）)]/, '<br>（季節限定）');
    const amount = productDefaultPrice(product);
    const price = amount > 0 ? `NT$${amount.toLocaleString('zh-TW')}${product.id === 'souvenir-mixed-gift-box' ? ' 起' : ''}` : '價格洽詢';
    const stock = Math.max(0, Number(product.quantity || 0));
    const isSoldOut = !available(product);
    const thumbnail = thumbnailSettings(product);
    const adjustableClass = ['desktop', 'mobile'].some(device => thumbnail[device].offsetX !== 0 || thumbnail[device].offsetY !== 0 || thumbnail[device].scale !== 100)
      ? ' product-thumbnail-adjustable'
      : '';
    const body = `<span class="cake-product-image"><img src="${escapeHtml(imagePath(product))}" alt="${escapeHtml(name)}" loading="lazy"></span>`;
    const meta = `<span class="cake-product-title">${title}</span><span class="cake-product-price">${escapeHtml(price)}</span><span class="cake-product-stock${isSoldOut ? ' is-sold-out' : ''}">${isSoldOut ? '已售罄' : `庫存 ${stock} 件`}</span>`;
    const thumbnailClass = referenceThumbnailProductIds.has(product.id)
      ? ' product-thumbnail-reference'
      : liftedThumbnailProductIds.has(product.id) ? ' product-thumbnail-lifted' : '';
    const desktopStaticClass = product.id === 'new-birthday-cake-image-03' ? ' product-thumbnail-static-desktop' : '';
    return `<article class="${articleClass}${thumbnailClass}${desktopStaticClass}${adjustableClass} product-thumbnail-managed${badge ? ' product-intro-featured-card' : ''}${isSoldOut ? ' is-sold-out' : ''}" data-product-thumbnail-id="${escapeHtml(product.id)}">${badge ? `<span class="product-intro-featured-badge">${escapeHtml(badge)}</span>` : ''}${isSoldOut ? '<span class="product-stock-badge">已售罄</span>' : ''}<div>${productLink(product, 'cake-product-card-link', body)}</div><div class="cake-product-meta">${productLink(product, 'cake-product-title-link', meta)}</div></article>`;
  };

  const productIntroCard = (product, badge = '') => storefrontProductCard(product, { articleClass: 'product-intro-card cake-product-card', badge });

  const cakeCard = product => {
    return storefrontProductCard(product, { articleClass: 'cake-product-card' });
  };

  const souvenirCard = product => storefrontProductCard(product, { articleClass: 'souvenir-card cake-product-card' });

  const heading = (category, icon = true) => {
    const meta = categoryMeta[category] || { eyebrow: category, icon: '/images/icon-cake.webp' };
    return `<div class="product-intro-section-heading"><div><p>${escapeHtml(meta.eyebrow)}</p><h2>${icon ? `<img src="${escapeHtml(meta.icon)}" alt="" aria-hidden="true">` : ''}${escapeHtml(category)}</h2></div><div class="product-intro-carousel-controls"><button type="button" data-storefront-previous aria-label="向左滑動">‹</button><button type="button" data-storefront-next aria-label="向右滑動">›</button></div></div>`;
  };

  const selectFeaturedProducts = (products, rankKey, fallbackIds, limit = 6) => {
    const byId = new Map(products.map(product => [product.id, product]));
    const ranked = products
      .filter(product => rankKey === 'newArrivalRank'
        ? product.newArrival === true || Number(product[rankKey]) > 0
        : Number(product[rankKey]) > 0)
      .sort((a, b) => {
        if (rankKey === 'salesCount') return Number(b[rankKey]) - Number(a[rankKey]);
        if (rankKey === 'newArrivalRank') {
          const aRank = Number(a[rankKey]) || Number.MAX_SAFE_INTEGER;
          const bRank = Number(b[rankKey]) || Number.MAX_SAFE_INTEGER;
          return aRank - bRank || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        }
        return Number(a[rankKey]) - Number(b[rankKey]);
      });
    const fallback = fallbackIds.map(id => byId.get(id)).filter(Boolean);
    const recent = rankKey === 'newArrivalRank'
      ? products.filter(product => product.createdAt && product.newArrival !== false).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      : [];
    return [...new Map([...ranked, ...fallback, ...recent, ...products].map(product => [product.id, product])).values()].slice(0, limit);
  };

  const renderFeaturedSection = (products, { eyebrow, title, icon, badge }) => {
    if (!products.length) return '';
    return `<section class="product-intro-section product-intro-featured-section" data-storefront-section><div class="product-intro-section-heading"><div><p>${escapeHtml(eyebrow)}</p><h2><img src="${escapeHtml(icon)}" alt="" aria-hidden="true">${escapeHtml(title)}</h2></div><div class="product-intro-carousel-controls"><button type="button" data-storefront-previous aria-label="向左滑動">‹</button><button type="button" data-storefront-next aria-label="向右滑動">›</button></div></div><div class="product-intro-carousel"><div class="product-intro-track" data-storefront-track tabindex="0">${products.map((product, index) => productIntroCard(product, typeof badge === 'function' ? badge(product, index) : badge)).join('')}</div></div></section>`;
  };

  const renderOverviewSection = (section, products) => {
    const cards = products.map(productIntroCard).join('');
    const controls = products.length
      ? '<div class="product-intro-carousel-controls"><button type="button" data-storefront-previous aria-label="向左滑動">‹</button><button type="button" data-storefront-next aria-label="向右滑動">›</button></div>'
      : '';
    const productContent = products.length
      ? `<div class="product-intro-carousel"><div class="product-intro-track" data-storefront-track tabindex="0">${cards}</div></div>`
      : '<p class="storefront-catalog-empty storefront-section-empty">商品內容即將上架，敬請期待。</p>';
    return `<section class="product-intro-section" data-storefront-section data-storefront-menu-category="${escapeHtml(section.title)}"><div class="product-intro-section-heading"><div><p>${escapeHtml(section.eyebrow)}</p><h2><img src="${escapeHtml(section.icon)}" alt="" aria-hidden="true">${escapeHtml(section.title)}</h2></div>${controls}</div>${productContent}<a class="product-intro-load-more" href="${escapeHtml(section.href)}">查看全部商品</a></section>`;
  };

  const renderCakes = products => {
    const categories = categoryOrder.filter(category => category !== '伴手禮' && products.some(product => product.cat === category));
    content.innerHTML = categories.map((category, index) => {
      const categoryProducts = products.filter(product => product.cat === category);
      const visible = category === '生日蛋糕' ? categoryProducts.slice(0, 10) : categoryProducts;
      const extra = category === '生日蛋糕' ? categoryProducts.slice(10) : [];
      return `<section class="cake-category ${index === 0 ? 'is-first' : ''}"><div class="cake-category-heading">${index === 0 ? `<img class="cake-section-icon" src="${escapeHtml((categoryMeta[category] || {}).icon || '/images/icon-cake.webp')}" alt="" aria-hidden="true">` : ''}<p>${escapeHtml((categoryMeta[category] || {}).eyebrow || category)}</p><h2>${escapeHtml(category)}</h2></div><div class="cake-product-grid">${visible.map(cakeCard).join('')}</div>${extra.length ? `<div class="cake-product-grid cake-product-grid-more" data-cake-load-more-items hidden>${extra.map(cakeCard).join('')}</div><div class="cake-load-more"><button class="cake-load-more-button" type="button" data-cake-load-more aria-expanded="false">▪▪ Load more</button></div>` : ''}</section>`;
    }).join('') || '<p class="storefront-catalog-empty">目前沒有已上架的商品。</p>';
  };

  const renderLongCakes = products => {
    const items = products.filter(product => ['長條蛋糕', '長條蛋糕(冷凍)'].includes(product.cat));
    content.innerHTML = `<section class="cake-category long-cake-online-category is-first"><div class="cake-category-heading"><img class="cake-section-icon" src="/images/icon-cake2.webp" alt="" aria-hidden="true"></div><div class="cake-product-grid">${items.map(cakeCard).join('')}</div>${items.length ? '' : '<p class="storefront-catalog-empty">目前沒有已上架的長條蛋糕。</p>'}</section>`;
  };

  const renderSouvenirs = products => {
    const items = products.filter(product => product.cat === '伴手禮');
    content.innerHTML = `<section class="souvenir-products"><img class="souvenir-icon" src="/images/icon-cupcake.webp" alt="" aria-hidden="true"><div class="souvenir-grid">${items.map(souvenirCard).join('')}</div>${items.length ? '' : '<p class="storefront-catalog-empty">目前沒有已上架的商品。</p>'}</section>`;
  };

  const renderTeaParty = products => {
    const items = products.filter(product => product.cat === '點心餐盒');
    if (!items.length) {
      content.innerHTML = '';
      return;
    }
    const meta = categoryMeta['點心餐盒'];
    content.innerHTML = `<section class="product-intro-section tea-party-storefront-section"><div class="product-intro-section-heading"><div><p>${meta.eyebrow}</p><h2><img src="${meta.icon}" alt="" aria-hidden="true">點心餐盒商品</h2></div></div><div class="cake-product-grid tea-party-storefront-grid">${items.map(cakeCard).join('')}</div></section>`;
  };

  const bindInteractions = () => {
    content.querySelectorAll('[data-storefront-previous], [data-storefront-next]').forEach(button => button.addEventListener('click', () => {
      const track = button.closest('[data-storefront-section]')?.querySelector('[data-storefront-track]');
      if (track) track.scrollBy({ left: (button.hasAttribute('data-storefront-previous') ? -1 : 1) * Math.max(track.clientWidth * .82, 260), behavior: 'smooth' });
    }));
    if (!content.dataset.storefrontInteractionsBound) {
      content.addEventListener('click', event => {
        const button = event.target.closest('[data-cake-load-more]');
        if (!button || !content.contains(button)) return;
        event.preventDefault();
        const items = button.closest('.cake-category')?.querySelector('[data-cake-load-more-items]');
        if (!items) return;
        const expanded = button.getAttribute('aria-expanded') === 'true';
        items.classList.toggle('is-expanded', !expanded);
        items.hidden = expanded;
        button.setAttribute('aria-expanded', String(!expanded));
        button.textContent = expanded ? '▪▪ Load more' : '▪▪ 收起商品';
      });
      content.addEventListener('click', event => {
        if (event.target.closest('a, button')) return;
        const card = event.target.closest('.cake-product-card');
        const link = card?.querySelector('a[href]:not([href="#"])');
        if (link) link.click();
      });
      content.dataset.storefrontInteractionsBound = 'true';
    }
    content.querySelectorAll('[data-product-no-detail]').forEach(link => link.addEventListener('click', event => event.preventDefault()));
  };

  let lastProductSignature = '';
  const load = async (force = false) => {
    try {
      const products = orderProducts((await fetchAllProducts()).filter(product => product.published !== false));
      const productSignature = JSON.stringify([sortMode, ...products.map(product => [product.id, product.title, product.cat, product.img, product.priceValue, productDefaultPrice(product), product.quantity, product.newArrival, product.salesCount, product.thumbnail, product.variants?.defaultSize, product.variants?.defaultPriceType])]);
      if (!force && productSignature === lastProductSignature) return;
      lastProductSignature = productSignature;
      const storefrontProducts = products.filter(product => !birthdayCakeCategories.has(product.cat));
      if (view === 'overview') {
        const hotProducts = selectFeaturedProducts(storefrontProducts, 'salesCount', hotProductFallback, 5);
        const newProducts = selectFeaturedProducts(storefrontProducts, 'newArrivalRank', newProductFallback);
        content.innerHTML = renderFeaturedSection(hotProducts, {
          eyebrow: 'BEST SELLERS',
          title: '熱銷排行榜',
          icon: '/images/icon-cake.webp',
          badge: (_, index) => `TOP ${index + 1}`
        })
          + renderFeaturedSection(newProducts, {
            eyebrow: 'NEW ARRIVALS',
            title: '新品上市',
            icon: '/images/icon-wheat.webp',
            badge: 'NEW'
          })
          + menuSections.map(section => renderOverviewSection(
            section,
            storefrontProducts.filter(product => section.categories.includes(product.cat))
          )).join('');
      } else if (view === 'cakes') {
        renderCakes(products);
      } else if (view === 'long-cakes') {
        renderLongCakes(products);
      } else if (view === 'tea-party') {
        renderTeaParty(products);
      } else {
        renderSouvenirs(products);
      }
      const productsById = new Map(products.map(product => [String(product.id), product]));
      content.querySelectorAll('[data-product-thumbnail-id]').forEach(card => {
        const product = productsById.get(card.dataset.productThumbnailId);
        if (product) applyThumbnailStyle(card, product);
      });
      status.hidden = true;
      bindInteractions();
    } catch (error) {
      status.textContent = error.message;
      status.className = 'storefront-catalog-error';
    }
  };

  sortSelect?.addEventListener('change', () => {
    sortMode = sortSelect.value || 'newest';
    lastProductSignature = '';
    load(true);
  });

  let refreshTimer = null;
  const requestRefresh = () => {
    if (refreshTimer) window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      refreshTimer = null;
      load();
    }, 80);
  };
  window.addEventListener('storage', event => {
    if (event.key === productUpdateSignalKey) requestRefresh();
  });
  if (typeof BroadcastChannel !== 'undefined') {
    const productUpdateChannel = new BroadcastChannel(productUpdateChannelName);
    productUpdateChannel.addEventListener('message', requestRefresh);
  }
  window.addEventListener('focus', requestRefresh);
  window.addEventListener('pageshow', requestRefresh);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') requestRefresh();
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible') load();
  }, 3000);

  load();
})();
