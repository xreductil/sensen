(() => {
  const productPage = document.querySelector('.emerald-product-page');
  if (!productPage) return;

  const copy = productPage.querySelector('.emerald-product-copy');
  const titleElement = copy?.querySelector('[data-product-title]');
  if (!copy || !titleElement) return;
  const isTopHousePage = () => productPage.dataset.productId?.startsWith('top-house-') || productPage.classList.contains('top-house-product-page');
  let isCakeDetail = ['cake', 'emerald'].includes(productPage.dataset.productKind) && !isTopHousePage();
  const cakeCategories = new Set(['生日蛋糕', '造型蛋糕', '冰淇淋蛋糕', '長條蛋糕', '長條蛋糕(冷凍)']);

  const normalize = value => String(value || '')
    .normalize('NFKC')
    .replace(/<br\s*\/?\s*>/gi, '')
    .replace(/[\s（）()\-]/g, '')
    .replace('季節限定', '')
    .toLowerCase();
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const money = value => `NT$${Number(value || 0).toLocaleString('zh-TW')}`;
  const updateProductStructuredData = product => {
    const optionPrices = Object.values(product.priceOptions || {}).map(Number).filter(value => Number.isFinite(value) && value > 0);
    const price = Number(product.priceValue) > 0 ? Number(product.priceValue) : Math.min(...optionPrices);
    const image = (Array.isArray(product.images) && product.images[0]) || product.img || '';
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': window.location.origin + window.location.pathname + '#product',
      name: String(product.title || '').trim(),
      url: window.location.origin + window.location.pathname,
      ...(String(product.desc || '').trim() ? { description: String(product.desc).trim() } : {}),
      ...(image ? { image: new URL(image, window.location.origin).href } : {}),
      ...(Number.isFinite(price) && price > 0 ? { offers: {
        '@type': 'Offer',
        priceCurrency: 'TWD',
        price: price.toFixed(2),
        availability: Number(product.quantity || 0) > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
        url: window.location.origin + window.location.pathname
      } } : {})
    };
    let script = document.querySelector('script[data-product-structured-data]');
    if (!script) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.dataset.productStructuredData = '';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(schema).replace(/</g, '\\u003c');
  };
  const topHouseOriginalPrices = {
    'top-house-boston-classic': 520,
    'top-house-pa1-boston-gift': 635,
    'top-house-pa2-boston-gift': 690,
    'top-house-pa3-boston-gift': 685,
    'top-house-pa4-boston-gift': 880,
    'top-house-c1-big-bear': 835,
    'top-house-c2-big-bear': 670,
    'top-house-c3-big-bear': 875,
    'top-house-c4-big-bear': 785,
    'top-house-b1-little-bear': 720,
    'top-house-b2-little-bear': 530,
    'top-house-b3-little-bear': 475,
    'top-house-b4-little-bear': 515,
    'top-house-l1-country-cheese': 1145,
    'top-house-l2-country-cheese': 1355,
    'top-house-l3-country-cheese': 1000,
    'top-house-k1-creme-brulee': 760,
    'top-house-k2-pistachio-marble': 760,
    'top-house-k3-cheesecake': 760,
    'top-house-k4-light-cheesecake': 670,
    'top-house-k5-belgian-chocolate': 670,
    'top-house-k6-lemon-cheesecake': 670,
    'top-house-a1-strawberry-marble': 360,
    'top-house-a2-honey-cake': 360,
    'top-house-a3-blueberry-angel': 360,
    'top-house-a4-lemon-love': 360,
    'top-house-a5-classic-chocolate': 360,
    'top-house-a6-left-bank-coffee-roll': 580,
    'top-house-a7-vanilla-napoleon': 580,
    'top-house-a7-chocolate-napoleon': 580,
    'top-house-a8-earl-grey-roll': 580,
    'top-house-a9-mocha-chocolate': 580,
    'top-house-a10-violet': 580,
    'top-house-a11-japanese-layer': 580,
    'top-house-a12-osmanthus-oolong': 580
  };
  const bostonGiftProductIds = new Set([
    'top-house-pa1-boston-gift', 'top-house-pa2-boston-gift',
    'top-house-pa3-boston-gift', 'top-house-pa4-boston-gift'
  ]);
  const bostonGiftNewFlavors = new Set(['P5 焦糖', 'P6 雙倍可可', 'P7 檸檬']);
  const topHouseCardTitles = {
    'top-house-boston-classic': '波士頓派',
    'top-house-pa1-boston-gift': 'PA1 波士頓派禮盒',
    'top-house-pa2-boston-gift': 'PA2 波士頓派禮盒',
    'top-house-pa3-boston-gift': 'PA3 波士頓派禮盒',
    'top-house-pa4-boston-gift': 'PA4 波士頓派禮盒',
    'top-house-c1-big-bear': 'C1 大熊禮盒',
    'top-house-c2-big-bear': 'C2 大熊禮盒',
    'top-house-c3-big-bear': 'C3 大熊禮盒',
    'top-house-c4-big-bear': 'C4 大熊禮盒',
    'top-house-b1-little-bear': 'B1 小熊禮盒',
    'top-house-b2-little-bear': 'B2 小熊禮盒',
    'top-house-b3-little-bear': 'B3 小熊禮盒',
    'top-house-b4-little-bear': 'B4 小熊禮盒',
    'top-house-l1-country-cheese': 'L1 鄉村禮盒',
    'top-house-l2-country-cheese': 'L2 鄉村禮盒',
    'top-house-l3-country-cheese': 'L3 鄉村禮盒',
    'top-house-k1-creme-brulee': 'K1 烤布蕾',
    'top-house-k2-pistachio-marble': 'K2 開心果雲石',
    'top-house-k3-cheesecake': 'K3 重乳酪(草莓/藍莓)',
    'top-house-k4-light-cheesecake': 'K4 輕乳酪',
    'top-house-k5-belgian-chocolate': 'K5 比利時巧克力',
    'top-house-k6-lemon-cheesecake': 'K6 檸檬老奶奶',
    'top-house-a1-strawberry-marble': 'A1 草莓大理石',
    'top-house-a2-honey-cake': 'A2 蜂蜜蛋糕',
    'top-house-a3-blueberry-angel': 'A3 藍莓天使',
    'top-house-a4-lemon-love': 'A4 檸檬之戀',
    'top-house-a5-classic-chocolate': 'A5 經典巧克力',
    'top-house-a6-left-bank-coffee-roll': 'A6 左岸咖啡捲',
    'top-house-a7-vanilla-napoleon': 'A7 香草拿破崙派',
    'top-house-a7-chocolate-napoleon': 'A7 巧克力拿破崙派',
    'top-house-a8-earl-grey-roll': 'A8 伯爵甜心捲',
    'top-house-a9-mocha-chocolate': 'A9 摩卡巧克力',
    'top-house-a10-violet': 'A10 紫羅蘭',
    'top-house-a11-japanese-layer': 'A11 日式千層',
    'top-house-a12-osmanthus-oolong': 'A12 桂花烏龍甜心'
  };
  const sizeOptions = product => {
    const variants = product.variants && typeof product.variants === 'object' ? product.variants : {};
    const source = Object.keys(variants.sizes || {}).length ? variants.sizes : product.priceOptions;
    return Object.entries(source || {})
      .filter(([, value]) => Number.isFinite(Number(value)) && Number(value) > 0);
  };
  const flavorOptions = product => {
    const variants = product.variants && typeof product.variants === 'object' ? product.variants : {};
    return Array.isArray(variants.flavors)
      ? [...new Set(variants.flavors.map(value => String(value || '').trim()).filter(Boolean))]
      : [];
  };
  const imagePath = value => String(value || '').trim();
  const imageList = value => Array.isArray(value)
    ? value.flatMap(imageList)
    : (imagePath(value) ? [imagePath(value)] : []);
  const flavorImages = product => {
    const variants = product.variants && typeof product.variants === 'object' ? product.variants : {};
    const source = variants.flavorImages && typeof variants.flavorImages === 'object' && !Array.isArray(variants.flavorImages)
      ? variants.flavorImages
      : {};
    return Object.fromEntries(Object.entries(source)
      .map(([flavor, image]) => [String(flavor || '').trim(), [...new Set(imageList(image))]])
      .filter(([flavor, images]) => flavor && images.length));
  };
  const sizeImages = product => {
    const variants = product.variants && typeof product.variants === 'object' ? product.variants : {};
    const source = variants.sizeImages && typeof variants.sizeImages === 'object' && !Array.isArray(variants.sizeImages)
      ? variants.sizeImages
      : {};
    return Object.fromEntries(Object.entries(source)
      .map(([size, images]) => [String(size || '').trim(), [...new Set(imageList(images))]])
      .filter(([size, images]) => size && images.length));
  };
  const productOriginalPrice = product => Number(product.originalPrice || product.priceOriginal || topHouseOriginalPrices[product.id] || 0);
  const priceMarkup = (product, value, showSale = true, originalPrice = productOriginalPrice(product)) => {
    const amount = Number(value || 0);
    const original = Number(originalPrice || 0);
    if (original > amount && amount > 0) {
      return showSale
        ? `<span class="product-detail-original-price">原價 ${money(original)}</span><strong class="product-detail-sale-price">特價 ${money(amount)}</strong>`
        : `<strong class="product-detail-current-price">原價 ${money(original)}</strong><span class="product-detail-sale-price is-inactive">特價 ${money(amount)}</span>`;
    }
    return money(amount);
  };
  const pagePath = decodeURI(window.location.pathname).replace(/\/$/, '');
  const productId = productPage.dataset.productId || (pagePath.startsWith('/product-item/')
    ? decodeURIComponent(pagePath.slice('/product-item/'.length)) : '');
  const fallbackProduct = (() => {
    try { return JSON.parse(productPage.dataset.productFallback || 'null'); } catch { return null; }
  })();
  const pathMap = (() => {
    try { return JSON.parse(productPage.dataset.productPaths || '{}'); } catch { return {}; }
  })();

  const setText = (element, value, fallback = '') => {
    if (!element) return;
    const text = String(value ?? '').replace(/<br\s*\/?\s*>/gi, '\n').trim();
    element.textContent = text || fallback;
    element.style.whiteSpace = 'pre-line';
  };
  const setHidden = (element, hidden) => {
    if (element) element.hidden = hidden;
  };
  const productPath = product => {
    if (pathMap[product.id]) return pathMap[product.id];
    if (pathMap[normalize(product.title)]) return pathMap[normalize(product.title)];
    if (product.url) {
      try {
        return decodeURI(new URL(product.url, window.location.origin).pathname).replace(/\/$/, '');
      } catch { /* use the local route map */ }
    }
    return '';
  };
  const formatDate = value => String(value || '').slice(0, 10);
  const thumbnailSettings = product => {
    const source = product?.thumbnail && typeof product.thumbnail === 'object' ? product.thumbnail : {};
    const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
    const normalize = value => ({
      offsetX: Math.max(-1000, Math.min(1000, Math.round(number(value?.offsetX, number(source.offsetX, 0))))),
      offsetY: Math.max(-1000, Math.min(1000, Math.round(number(value?.offsetY, number(source.offsetY, 0))))),
      scale: Math.max(25, Math.min(300, number(value?.scale, number(source.scale, 100))))
    });
    const desktop = normalize(source.desktop && typeof source.desktop === 'object' ? source.desktop : source);
    const mobile = normalize(source.mobile && typeof source.mobile === 'object' ? source.mobile : desktop);
    return { ...desktop, desktop, mobile };
  };
  const legacyRelativeThumbnailProductIds = new Set([
    'new-birthday-cake-image-01',
    'new-birthday-cake-image-02',
    'new-birthday-cake-image-04',
    'new-birthday-cake-image-05',
    'new-birthday-cake-image-06',
    'new-birthday-cake-image-07',
    'new-souvenir-image-02',
    'new-souvenir-image-03',
    'new-souvenir-image-04',
    'new-souvenir-image-05',
    'new-souvenir-image-06',
    'new-souvenir-image-07',
    'new-souvenir-image-08',
    'new-souvenir-image-11'
  ]);
  const applyThumbnailStyle = (card, settings, product) => {
    const legacyOffset = legacyRelativeThumbnailProductIds.has(product?.id)
      ? -120
      : 0;
    const values = {
      '--product-thumbnail-x': `${settings.desktop.offsetX}px`,
      '--product-thumbnail-y': `${settings.desktop.offsetY + legacyOffset}px`,
      '--product-thumbnail-scale': String(settings.desktop.scale / 100),
      '--product-thumbnail-x-mobile': `${settings.mobile.offsetX}px`,
      '--product-thumbnail-y-mobile': `${settings.mobile.offsetY + legacyOffset}px`,
      '--product-thumbnail-scale-mobile': String(settings.mobile.scale / 100),
    };
    Object.entries(values).forEach(([name, value]) => card.style.setProperty(name, value));
  };

  let orderInfoModal;
  let lastOrderInfoTrigger;

  const closeOrderInfoModal = () => {
    if (!orderInfoModal) return;
    orderInfoModal.hidden = true;
    document.body.classList.remove('product-order-info-open');
    lastOrderInfoTrigger?.focus();
  };

  const ensureOrderInfoModal = () => {
    if (orderInfoModal) return orderInfoModal;
    orderInfoModal = document.createElement('div');
    orderInfoModal.className = 'product-order-info-modal';
    orderInfoModal.hidden = true;
    orderInfoModal.innerHTML = '<div class="product-order-info-backdrop" data-product-order-info-close></div><article class="product-order-info-dialog" role="dialog" aria-modal="true" aria-labelledby="product-order-info-title"><button class="product-order-info-close" type="button" data-product-order-info-close aria-label="關閉訂購資訊">×</button><div class="product-order-info-content"><p class="product-order-info-eyebrow">訂購資訊</p><h2 id="product-order-info-title">請聯絡門市訂購</h2><p class="product-order-info-message">客人自行跟門市聯絡下訂</p><a class="product-order-info-store-link" href="/門市資訊/">前往門市資訊</a></div></article>';
    document.body.appendChild(orderInfoModal);
    orderInfoModal.addEventListener('click', event => {
      if (event.target.closest('[data-product-order-info-close]')) closeOrderInfoModal();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && orderInfoModal && !orderInfoModal.hidden) closeOrderInfoModal();
    });
    return orderInfoModal;
  };

  const openOrderInfoModal = trigger => {
    const modal = ensureOrderInfoModal();
    lastOrderInfoTrigger = trigger;
    modal.hidden = false;
    document.body.classList.add('product-order-info-open');
    modal.querySelector('.product-order-info-close')?.focus();
  };

  const updateMeta = product => {
    const title = String(product.title || '商品');
    document.title = `${title} – 森森點心坊`;
    const description = String(product.desc || '').replace(/\s+/g, ' ').trim().slice(0, 155);
    const meta = document.querySelector('meta[name="description"]');
    if (meta && description) meta.content = description;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = `${title} – 森森點心坊`;
    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (ogDescription && description) ogDescription.content = description;
  };

  const renderGallery = product => {
    const sourceImages = Array.isArray(product.images) && product.images.length ? product.images : [product.img];
    const images = [...new Set(sourceImages.flatMap(imageList))];
    const gallery = productPage.querySelector('[data-product-gallery]');
    const mainImage = productPage.querySelector('[data-product-main-image]');
    if (gallery) {
      gallery.classList.toggle('is-carousel', images.length > 1);
      if (!images.length) {
        gallery.innerHTML = '<p class="product-detail-empty">尚未提供商品圖片。</p>';
      } else if (images.length === 1) {
        gallery.innerHTML = `<img src="${escapeHtml(images[0])}" alt="${escapeHtml(product.title || '商品')}" loading="lazy">`;
      } else {
        const title = escapeHtml(product.title || '商品');
        gallery.innerHTML = `<div class="product-gallery-viewport" data-product-gallery-viewport><div class="product-gallery-track" data-product-gallery-track>${images.map((src, index) => `<figure class="product-gallery-slide"><img src="${escapeHtml(src)}" alt="${title} 商品圖片 ${index + 1}" loading="lazy"></figure>`).join('')}</div><button class="product-gallery-control product-gallery-control-previous" type="button" data-product-gallery-previous aria-label="上一張商品圖片">‹</button><button class="product-gallery-control product-gallery-control-next" type="button" data-product-gallery-next aria-label="下一張商品圖片">›</button></div><div class="product-gallery-dots" data-product-gallery-dots role="tablist" aria-label="商品圖片選擇">${images.map((_, index) => `<button type="button" role="tab" data-product-gallery-dot="${index}" aria-label="查看第 ${index + 1} 張商品圖片" aria-selected="${index === 0 ? 'true' : 'false'}"${index === 0 ? ' class="is-selected"' : ''}></button>`).join('')}</div>`;
        const track = gallery.querySelector('[data-product-gallery-track]');
        const dots = [...gallery.querySelectorAll('[data-product-gallery-dot]')];
        let currentIndex = 0;
        const goTo = index => {
          currentIndex = (index + images.length) % images.length;
          if (track) track.style.transform = `translateX(-${currentIndex * 100}%)`;
          dots.forEach((dot, dotIndex) => {
            const selected = dotIndex === currentIndex;
            dot.classList.toggle('is-selected', selected);
            dot.setAttribute('aria-selected', String(selected));
          });
        };
        gallery.querySelector('[data-product-gallery-previous]')?.addEventListener('click', () => goTo(currentIndex - 1));
        gallery.querySelector('[data-product-gallery-next]')?.addEventListener('click', () => goTo(currentIndex + 1));
        dots.forEach(dot => dot.addEventListener('click', () => goTo(Number(dot.dataset.productGalleryDot || 0))));
      }
    }
    if (mainImage) {
      if (images[0]) {
        mainImage.src = images[0];
        mainImage.alt = String(product.title || '商品');
        mainImage.hidden = false;
      } else {
        mainImage.removeAttribute('src');
        mainImage.alt = '';
        mainImage.hidden = true;
      }
    }
  };

  const updateSpec = (labels, value) => {
    const item = [...productPage.querySelectorAll('[data-product-specs] > div')]
      .find(entry => labels.includes(entry.querySelector('dt')?.textContent.trim()));
    setText(item?.querySelector('dd'), value, '—');
  };

  const productSizeText = product => String(product?.size || '').trim();

  const syncProductDetails = product => {
    const apiTitle = String(product.title || '商品');
    const isTopHouseDetail = isTopHousePage();
    isCakeDetail = !isTopHouseDetail && cakeCategories.has(String(product.cat || '').trim());
    productPage.dataset.productKind = isTopHouseDetail ? 'top-house' : isCakeDetail ? 'cake' : 'souvenir';
    productPage.classList.toggle('cake-product-page', isCakeDetail);
    productPage.classList.toggle('bean-tart-product-page', !isTopHouseDetail && !isCakeDetail);
    productPage.classList.toggle('souvenir-product-page', !isTopHouseDetail && !isCakeDetail);
    const title = apiTitle;
    titleElement.textContent = title;
    // The banner is always the product's current name from the product data.
    // Keep the legacy top-house body heading fallback, but do not let it leave
    // the banner showing a stale route title.
    const heroTitleElement = productPage.querySelector('[data-product-hero-title]');
    const isLongCakeDetail = productPage.classList.contains('long-cake-product-page') || productPage.classList.contains('top-house-hero-long-cake');
    const isBirthdayCakeDetail = !isTopHouseDetail && (productPage.classList.contains('birthday-cake-product-page') || String(product.cat || '').trim() === '生日蛋糕');
    productPage.classList.toggle('birthday-cake-product-page', isCakeDetail && isBirthdayCakeDetail);
    setText(heroTitleElement, apiTitle, '商品');
    updateProductStructuredData(product);
    if (!isLongCakeDetail && !isBirthdayCakeDetail) setText(productPage.querySelector('[data-product-hero-category]'), String(product.cat || '').trim() || '產品介紹');
    setText(productPage.querySelector('[data-product-description-value]'), product.desc, '尚未提供商品說明。');
    updateSpec(['商品尺寸', '蛋糕吋數', '規格'], productSizeText(product));
    updateSpec(['保存方式'], product.storage);
    updateSpec(['其他'], product.other);

    const emphasis = productPage.querySelector('[data-product-emphasis]');
    setText(emphasis, product.emphasis);
    setHidden(emphasis, !String(product.emphasis || '').trim());
    const note = productPage.querySelector('[data-product-note]');
    setText(note, product.note);
    setHidden(note, !String(product.note || '').trim());
    const divider = productPage.querySelector('[data-product-spec-divider]');
    setHidden(divider, false);

    const dietary = productPage.querySelector('[data-product-dietary]');
    const dietaryImage = productPage.querySelector('[data-product-dietary-image]');
    if (dietary && String(product.dietary || '').trim()) {
      dietary.hidden = false;
      dietary.setAttribute('aria-label', product.dietary);
      if (dietaryImage) {
        dietaryImage.src = product.dietaryImage || '/images/icon-vlml.webp';
        dietaryImage.alt = product.dietary;
      }
    } else {
      setHidden(dietary, true);
    }
    const likes = productPage.querySelector('[data-product-likes]');
    if (likes) {
      likes.textContent = String(Math.max(0, Number(product.likes || 0)));
      likes.closest('.emerald-likes')?.setAttribute('aria-label', `${likes.textContent} 個喜歡`);
    }
    updateMeta({ ...product, title });
    renderGallery(product);
  };

  const renderRelated = (product, products) => {
    const related = productPage.querySelector('[data-product-related]');
    const track = related?.querySelector('[data-related-track]');
    if (!related || !track) return;
    const category = String(product.cat || '').trim();
    const candidates = products
      .filter(item => item.id !== product.id && productPath(item) && category && String(item.cat || '').trim() === category)
      .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
    if (!candidates.length) {
      related.hidden = true;
      return;
    }
    related.hidden = false;
    track.innerHTML = candidates.map(item => {
      const image = (Array.isArray(item.images) && item.images[0]) || item.img || '';
      const href = productPath(item);
      const displayTitle = topHouseCardTitles[item.id] || item.title || '商品';
      const thumbnail = thumbnailSettings(item);
      const adjustableClass = thumbnail.offsetX !== 0 || thumbnail.offsetY !== 0 || thumbnail.scale !== 100
        ? ' product-thumbnail-adjustable'
        : '';
      return `<article class="emerald-related-card product-thumbnail-managed${adjustableClass}"><a href="${escapeHtml(href)}"><div class="emerald-related-image"><img src="${escapeHtml(image)}" alt="${escapeHtml(displayTitle)}" loading="lazy"></div><span>${escapeHtml(formatDate(item.createdAt))}</span><h3>${escapeHtml(displayTitle)}</h3><b aria-hidden="true">▪▪&nbsp; 更多</b></a></article>`;
    }).join('');
    track.querySelectorAll('.emerald-related-card').forEach((card, index) => {
      const item = candidates[index];
      if (item) applyThumbnailStyle(card, thumbnailSettings(item), item);
    });
  };

  const bindRelatedControls = () => {
    productPage.querySelectorAll('[data-related-carousel]').forEach(carousel => {
      const track = carousel.querySelector('[data-related-track]');
      const move = direction => track?.scrollBy({ left: direction * Math.max((track.clientWidth || 0) * .82, 280), behavior: 'smooth' });
      carousel.querySelector('[data-related-previous]')?.addEventListener('click', () => move(-1));
      carousel.querySelector('[data-related-next]')?.addEventListener('click', () => move(1));
    });
  };

  const renderPurchase = product => {
    productPage.querySelectorAll('.product-detail-purchase, .product-detail-pending-price').forEach(element => element.remove());
    const purchaseSlot = copy.querySelector('[data-product-purchase-slot]');
    const insertPurchase = element => {
      if (purchaseSlot) {
        purchaseSlot.appendChild(element);
        return;
      }
      const badge = copy.querySelector('[data-product-dietary]');
      if (badge && !badge.hidden) badge.insertAdjacentElement('afterend', element);
      else titleElement.insertAdjacentElement('afterend', element);
    };
    const options = sizeOptions(product);
    const flavors = flavorOptions(product);
    const imageOptions = flavorImages(product);
    const sizeImageOptions = sizeImages(product);
    const flavorCount = Number(product.variants?.flavorCount || 0);
    let flavorHasBeenChanged = false;
    let lastGallerySize = '';
    const configuredDefaultSize = String(product.variants?.defaultSize || '').trim();
    let selectedSize = options.some(([size]) => size === configuredDefaultSize) ? configuredDefaultSize : (options[0]?.[0] || '');
    let selectedFlavors = flavorCount > 1 ? [] : (flavors[0] ? [flavors[0]] : []);
    const selectedFlavor = () => selectedFlavors.join('、');
    const priceTypes = product.variants?.priceTypes && typeof product.variants.priceTypes === 'object' && !Array.isArray(product.variants.priceTypes)
      ? product.variants.priceTypes
      : {};
    const isTopHouseDetail = productPage.classList.contains('top-house-product-page') || productPage.dataset.productId?.startsWith('top-house-');
    const isBostonGift = bostonGiftProductIds.has(product.id);
    const hasBostonGiftNewFlavor = () => isBostonGift && bostonGiftNewFlavors.has(selectedFlavor());
    const flavorPrices = product.variants?.flavorPrices && typeof product.variants.flavorPrices === 'object' && !Array.isArray(product.variants.flavorPrices)
      ? product.variants.flavorPrices
      : {};
    const flavorOriginalPrices = product.variants?.flavorOriginalPrices && typeof product.variants.flavorOriginalPrices === 'object' && !Array.isArray(product.variants.flavorOriginalPrices)
      ? product.variants.flavorOriginalPrices
      : {};
    const selectedOriginalPrice = () => Number(flavorOriginalPrices[selectedFlavor()] || productOriginalPrice(product))
      + (hasBostonGiftNewFlavor() ? 80 : 0);
    const selectedPrice = () => {
      const flavorKey = selectedFlavor();
      const flavorPrice = Number(flavorPrices[flavorKey] ?? (selectedFlavors.length === 1 ? flavorPrices[selectedFlavors[0]] : NaN));
      const basePrice = Number.isFinite(flavorPrice) && flavorPrice > 0
        ? flavorPrice
        : Number(options.find(([size]) => size === selectedSize)?.[1]
          || (isTopHouseDetail ? priceTypes['特價'] : undefined)
          || product.priceValue
          || 0);
      return basePrice > 0 ? basePrice + (hasBostonGiftNewFlavor() ? 40 : 0) : 0;
    };
    const hasSalePrice = () => isTopHouseDetail && selectedOriginalPrice() > selectedPrice() && selectedPrice() > 0;
    let showSale = !isTopHouseDetail;
    const hasRequiredFlavors = () => flavorCount <= 1 || selectedFlavors.length === flavorCount;
    const stock = Math.max(0, Number(product.quantity || 0));
    const saleQuantityThreshold = product.id === 'top-house-boston-classic' ? 35 : 30;
    const inStock = () => product.published !== false && selectedPrice() > 0 && stock > 0 && hasRequiredFlavors();
    // Long cakes are maintained as cake products for layout purposes, but they
    // are sold directly through the storefront cart like regular products.
    const hasDirectCart = !isCakeDetail || cakeCategories.has(String(product.cat || '').trim());
    if (selectedPrice() <= 0) {
      const pending = document.createElement('p');
      pending.className = 'product-detail-pending-price';
      pending.textContent = '價格待設定';
      insertPurchase(pending);
      return;
    }
    const section = document.createElement('section');
    section.className = 'product-detail-purchase';
    section.setAttribute('aria-label', hasDirectCart ? '商品購買' : '訂購資訊');
    const sizeLabel = String(product.variants?.optionLabel || '商品尺寸');
    const sizeMarkup = options.length > 1
      ? `<div class="product-detail-size-options"><span class="product-detail-size-options-label">${escapeHtml(sizeLabel)}</span><div class="product-detail-size-options-list" role="group" aria-label="選擇${escapeHtml(sizeLabel)}">${options.map(([size, value]) => { const selected = size === selectedSize; return `<button class="product-detail-size-option${selected ? ' is-selected' : ''}" type="button" data-product-size="${escapeHtml(size)}" aria-pressed="${selected ? 'true' : 'false'}">${escapeHtml(size)}<span>${money(value)}</span></button>`; }).join('')}</div></div>`
      : '';
    const flavorMarkup = flavors.length
      ? `<fieldset class="product-detail-flavor-options"><legend>${flavorCount > 1 ? `口味選擇（任選${flavorCount}種）` : '口味選擇'}</legend><div class="product-detail-flavor-list" role="group" aria-label="選擇商品口味">${flavors.map(flavor => `<button class="product-detail-flavor-option${selectedFlavors.includes(flavor) ? ' is-selected' : ''}" type="button" data-product-flavor="${escapeHtml(flavor)}" aria-pressed="${selectedFlavors.includes(flavor) ? 'true' : 'false'}">${escapeHtml(flavor)}</button>`).join('')}</div>${isBostonGift ? '<p>新品口味（P5–P7）需補差額：未滿 30 盒每盒 NT$80；滿 30 盒每盒 NT$40。</p>' : ''}</fieldset>`
      : '';
    const purchaseLabel = inStock() ? '加入購物車' : (stock <= 0 ? '已售罄' : (flavorCount > 1 ? `請選擇${flavorCount}種口味` : '暫停供應'));
    const saleToggleMarkup = hasSalePrice()
      ? `<button class="product-detail-sale-toggle" type="button" data-product-sale-toggle aria-pressed="false" aria-label="訂購滿${saleQuantityThreshold}盒以上享有特價優惠"${stock < saleQuantityThreshold ? ' disabled' : ''}>${stock < saleQuantityThreshold ? `目前庫存不足 ${saleQuantityThreshold} 盒` : `訂購滿${saleQuantityThreshold}盒以上享有特價優惠`}</button>`
      : '';
    const purchaseMarkup = isCakeDetail && !hasDirectCart
      ? '<div class="cake-product-purchase"><button class="product-order-info-button cake-add-cart" type="button" data-product-order-info>訂購資訊</button></div>'
      : `<div class="cake-product-purchase"><div class="cake-quantity-control" aria-label="選擇數量"><button type="button" data-cake-quantity-change="-1"${inStock() ? '' : ' disabled'} aria-label="減少數量">−</button><output data-cake-quantity aria-live="polite">1</output><button type="button" data-cake-quantity-change="1"${inStock() ? '' : ' disabled'} aria-label="增加數量">＋</button></div><button class="cake-add-cart" type="button" data-product-detail-add-cart${inStock() ? '' : ' disabled'}>${purchaseLabel}</button></div><p class="product-detail-purchase-message" data-product-detail-message role="status"></p>`;
    section.innerHTML = `${flavorMarkup}${sizeMarkup}<p class="product-detail-price" data-product-detail-price>${priceMarkup(product, selectedPrice(), showSale, selectedOriginalPrice())}</p><p class="product-detail-stock${stock <= 0 ? ' is-sold-out' : ''}" data-product-detail-stock>${stock <= 0 ? '目前已售罄' : `目前庫存：${stock} 件`}</p>${saleToggleMarkup}${purchaseMarkup}`;
    insertPurchase(section);

    const updateVariant = () => {
      const available = inStock();
      const currentQuantity = Number(section.querySelector('[data-cake-quantity]')?.textContent || 1);
      if (hasSalePrice()) showSale = currentQuantity >= saleQuantityThreshold;
      else showSale = false;
      const priceElement = section.querySelector('[data-product-detail-price]');
      if (priceElement) priceElement.innerHTML = priceMarkup(product, selectedPrice(), showSale, selectedOriginalPrice());
      const saleToggle = section.querySelector('[data-product-sale-toggle]');
      if (saleToggle) {
        saleToggle.hidden = !hasSalePrice();
        saleToggle.disabled = stock < saleQuantityThreshold;
        saleToggle.setAttribute('aria-pressed', String(showSale));
        saleToggle.textContent = stock < saleQuantityThreshold ? `目前庫存不足 ${saleQuantityThreshold} 盒` : `訂購滿${saleQuantityThreshold}盒以上享有特價優惠`;
        saleToggle.setAttribute('aria-label', showSale ? '返回原價' : `訂購滿${saleQuantityThreshold}盒以上享有特價優惠`);
      }
      section.querySelectorAll('[data-product-size]').forEach(button => {
        const isSelected = button.dataset.productSize === selectedSize;
        button.classList.toggle('is-selected', isSelected);
        button.setAttribute('aria-pressed', String(isSelected));
      });
      section.querySelectorAll('[data-product-flavor]').forEach(button => {
        const isSelected = selectedFlavors.includes(button.dataset.productFlavor || '');
        button.classList.toggle('is-selected', isSelected);
        button.setAttribute('aria-pressed', String(isSelected));
      });
      section.querySelectorAll('[data-cake-quantity-change]').forEach(button => {
        const delta = Number(button.dataset.cakeQuantityChange || 0);
        button.disabled = !available || (delta > 0 && currentQuantity >= stock) || (delta < 0 && currentQuantity <= 1);
      });
      const addButton = section.querySelector('[data-product-detail-add-cart]');
      if (addButton) {
        addButton.disabled = !available;
        addButton.textContent = available ? '加入購物車' : (stock <= 0 ? '已售罄' : (flavorCount > 1 ? `請選擇${flavorCount}種口味` : '暫停供應'));
      }
      const selectedSizeImages = sizeImageOptions[selectedSize] || [];
      const selectedFlavorImages = selectedFlavors.flatMap(flavor => imageOptions[flavor] || []);
      if (selectedSizeImages.length && lastGallerySize !== selectedSize) {
        // A selected pairing owns its gallery. Mixing in the full product
        // gallery lets customers browse photos of different pairings.
        const images = [...new Set(selectedSizeImages)];
        renderGallery({ ...product, title: `${product.title}（${selectedSize}）`, img: images[0], images });
        lastGallerySize = selectedSize;
      } else if (!selectedSizeImages.length && selectedFlavorImages.length && (flavorCount > 1 || flavorHasBeenChanged)) {
        const images = [...new Set(selectedFlavorImages)];
        renderGallery({ ...product, img: images[0], images });
      } else if (!selectedSizeImages.length) {
        renderGallery(product);
      }
    };

    section.querySelectorAll('[data-product-size]').forEach(button => button.addEventListener('click', () => {
      selectedSize = button.dataset.productSize || '';
      updateVariant();
    }));
    section.querySelectorAll('[data-product-flavor]').forEach(button => button.addEventListener('click', () => {
      const flavor = button.dataset.productFlavor || '';
      flavorHasBeenChanged = true;
      if (flavorCount > 1) {
        if (selectedFlavors.includes(flavor)) selectedFlavors = selectedFlavors.filter(item => item !== flavor);
        else if (selectedFlavors.length < flavorCount) selectedFlavors = [...selectedFlavors, flavor];
      } else {
        selectedFlavors = flavor ? [flavor] : [];
      }
      updateVariant();
    }));

    section.querySelector('[data-product-sale-toggle]')?.addEventListener('click', () => {
      const quantityOutput = section.querySelector('[data-cake-quantity]');
      if (quantityOutput && stock >= saleQuantityThreshold) quantityOutput.textContent = String(Math.min(stock, Math.max(saleQuantityThreshold, Number(quantityOutput.textContent || 1))));
      showSale = true;
      updateVariant();
    });

    updateVariant();

    section.querySelectorAll('[data-cake-quantity-change]').forEach(button => button.addEventListener('click', () => {
      const output = section.querySelector('[data-cake-quantity]');
      output.textContent = String(Math.max(1, Math.min(stock, 99, Number(output.textContent || 1) + Number(button.dataset.cakeQuantityChange || 0))));
      updateVariant();
    }));
    const orderInfoButton = section.querySelector('[data-product-order-info]');
    if (orderInfoButton) {
      orderInfoButton.addEventListener('click', () => openOrderInfoModal(orderInfoButton));
      return;
    }
    const addButton = section.querySelector('[data-product-detail-add-cart]');
    addButton.addEventListener('click', async () => {
      const message = section.querySelector('[data-product-detail-message]');
      const quantity = Number(section.querySelector('[data-cake-quantity]').textContent || 1);
      addButton.disabled = true;
      addButton.textContent = '加入中…';
      message.textContent = '';
      try {
        const response = await fetch('/api/cart/add', { method: 'POST', credentials: 'include', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ productId: product.id, qty: quantity, options: { ...(selectedSize ? { size: selectedSize } : {}), ...(flavorCount > 1 ? { flavors: selectedFlavors } : (selectedFlavor() ? { flavor: selectedFlavor() } : {})) } }) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || '加入購物車失敗。');
        addButton.textContent = '已加購物車';
        document.querySelector('.cart-trigger')?.click();
      } catch (error) {
        message.textContent = error.message;
        addButton.textContent = '加入購物車';
      } finally {
        updateVariant();
      }
    });
  };

  const showError = message => {
    const status = document.createElement('p');
    status.className = 'product-detail-error';
    status.setAttribute('role', 'status');
    status.textContent = message;
    productPage.prepend(status);
  };

  const productRequest = productId
    ? fetch(`/api/products/${encodeURIComponent(productId)}`, { cache: 'no-store', credentials: 'include', headers: { Accept: 'application/json' } })
    : fetch('/api/products', { cache: 'no-store', credentials: 'include', headers: { Accept: 'application/json' } });
  productRequest
    .then(response => response.ok ? response.json() : Promise.reject(new Error(response.status === 404 ? '此商品已下架或不存在。' : '商品資料暫時無法載入。')))
    .then(data => {
      const products = Array.isArray(data.products) ? data.products : data.product ? [data.product] : [];
      const product = products.find(item => productId && item.id === productId)
        || products.find(item => {
          const itemPath = productPath(item);
          return itemPath === pagePath || normalize(item.title) === normalize(titleElement.textContent);
        });
      if (!product) throw new Error('找不到此商品，可能已下架。');
      syncProductDetails(product);
      renderPurchase(product);
      return fetch(`/api/products?category=${encodeURIComponent(product.cat || '')}`, { cache: 'no-store', credentials: 'include', headers: { Accept: 'application/json' } })
        .then(response => response.ok ? response.json() : { products: [] })
        .then(relatedData => {
          const relatedProducts = Array.isArray(relatedData.products) ? relatedData.products : products;
          renderRelated(product, relatedProducts);
          bindRelatedControls();
          productPage.dataset.productLoaded = 'true';
        });
    })
    .catch(error => {
      console.warn(error);
      titleElement.textContent = '商品暫時無法提供';
      setText(productPage.querySelector('[data-product-description-value]'), error.message || '商品資料載入失敗。');
      productPage.querySelector('[data-product-gallery]')?.replaceChildren();
      productPage.querySelector('[data-product-purchase-slot]')?.replaceChildren();
      const related = productPage.querySelector('[data-product-related]');
      if (related) related.hidden = true;
      productPage.dataset.productLoaded = 'false';
    });
})();
