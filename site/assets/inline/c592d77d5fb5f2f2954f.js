(() => {
    const overlay = document.querySelector('[data-site-search]');
    const input = overlay?.querySelector('[data-site-search-input]');
    const form = overlay?.querySelector('[data-site-search-form]');
    const results = overlay?.querySelector('[data-site-search-results]');
    const closeButton = overlay?.querySelector('[data-site-search-close]');
    const triggers = document.querySelectorAll('[data-site-search-open]');
    if (!overlay || !input || !form || !results || !triggers.length) return;
    const productPathMap = (() => {
      try { return JSON.parse(overlay.dataset.siteSearchPaths || '{}'); } catch { return {}; }
    })();
    let products = [];
    let loaded = false;
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const normalizeTitle = value => String(value || '').replace(/<br\s*\/?\s*>/gi, '').replace(/\s+/g, '').replace(/[（(]季節限定[）)]/g, '（季節限定）');
    const canonicalPath = value => {
      const path = String(value || '');
      return ({
        '/product-item/法式蝶蝨酥-1657': '/product-item/法式蝴蝶酥-1657',
        '/product-item/rose-salt-egg-yolk-gift': '/product-item/玫瑰鹽蛋黃酥禮盒',
      })[path.replace(/\/$/, '')] || path;
    };
    const detailPath = product => canonicalPath(productPathMap[product.id] || productPathMap[normalizeTitle(product.title)] || product.url || '/product-item/' + encodeURIComponent(product.id || '') + '/');
    const imagePath = value => {
      const image = String(value || '/images/icon-cake.webp');
      return image.startsWith('/images/') ? '/images/' + image.slice('/images/'.length) : image;
    };
    const productPrice = product => {
      const amount = Number(product.priceValue || String(product.price || '').replace(/[^0-9.]/g, '')) || 0;
      return amount > 0 ? 'NT$' + amount.toLocaleString('zh-TW') : '價格洽詢';
    };
    const render = () => {
      const query = input.value.trim().toLocaleLowerCase();
      if (!query) {
        results.innerHTML = '<p class="site-search-empty">輸入商品名稱開始搜尋。</p>';
        return;
      }
      const matches = products.filter(product => (String(product.title || '') + ' ' + String(product.cat || '')).toLocaleLowerCase().includes(query)).slice(0, 12);
      if (!matches.length) {
        results.innerHTML = '<p class="site-search-empty">找不到符合的商品，請換個關鍵字。</p>';
        return;
      }
      results.innerHTML = matches.map(product => {
        const title = escapeHtml(product.title || '商品');
        const href = escapeHtml(detailPath(product));
        return '<a class="site-search-result" href="' + href + '"><img src="' + escapeHtml(imagePath(product.img || product.image)) + '" alt="' + title + '" loading="lazy"><span><strong>' + title + '</strong><small>' + escapeHtml(productPrice(product)) + '</small></span></a>';
      }).join('');
    };
    const loadProducts = async () => {
      if (loaded) return;
      try {
        const allProducts = [];
        let page = 1;
        let totalPages = 1;
        do {
          const response = await fetch('/api/products?page=' + page + '&pageSize=100', { cache: 'no-store', headers: { Accept: 'application/json' } });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || '商品資料暫時無法載入。');
          allProducts.push(...(Array.isArray(data.products) ? data.products : []));
          totalPages = Math.max(1, Number(data.pagination?.totalPages || 1));
          page += 1;
        } while (page <= totalPages);
        products = allProducts.filter(product => product.published !== false);
        loaded = true;
      } catch (error) {
        results.innerHTML = '<p class="site-search-empty">' + escapeHtml(error.message || '商品資料暫時無法載入。') + '</p>';
      }
    };
    const close = () => {
      overlay.hidden = true;
      document.body.classList.remove('site-search-open');
    };
    const open = async () => {
      overlay.hidden = false;
      document.body.classList.add('site-search-open');
      input.focus();
      await loadProducts();
      render();
    };
    triggers.forEach(trigger => trigger.addEventListener('click', open));
    closeButton.addEventListener('click', close);
    form.addEventListener('submit', event => { event.preventDefault(); render(); });
    input.addEventListener('input', render);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !overlay.hidden) close(); });
  })();
