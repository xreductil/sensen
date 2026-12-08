(() => {
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const money = value => '$' + Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
  const parseDate = value => {
    const text = String(value || '').trim();
    if (!text) return null;
    const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(text)
      ? text.replace(' ', 'T') + 'Z'
      : text;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const normalizeTitle = value => String(value || '')
    .replace(/<br\s*\/?>(\s*)/gi, '')
    .replace(/[\s（）()\-]/g, '')
    .toLowerCase();
  const baseProductId = value => String(value || '').split('::', 1)[0];
  const productImage = value => {
    const source = String(value || '').trim();
    if (/^(?:https?:)?\/\//i.test(source) || source.startsWith('/images/')) return source;
    if (!source) return '/images/icon-cake.webp';
    const file = source.replace(/^\/?(?:assets\/)?images\//i, '').replace(/^\/+/, '');
    return '/images/' + file.split('/').map(part => encodeURIComponent(part)).join('/');
  };
  const api = async path => {
    const response = await fetch(path, { credentials: 'include', headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '報表資料載入失敗。');
    return data;
  };
  const loadAllProducts = async () => {
    const first = await api('/api/products?page=1&pageSize=100');
    const totalPages = Math.max(1, Number(first.pagination?.totalPages || 1));
    if (totalPages === 1) return first;
    const pages = await Promise.all(Array.from({ length: totalPages - 1 }, (_, index) => api(`/api/products?page=${index + 2}&pageSize=100`)));
    return { ...first, products: [first.products || [], ...pages.map(page => page.products || [])].flat() };
  };
  const activeOrders = orders => (Array.isArray(orders) ? orders : [])
    .filter(order => order.paymentStatus === 'paid' && String(order.status || '').toLowerCase() !== 'cancelled');
  const loadAllOrders = async () => {
    const orders = [];
    for (let page = 1; ; page += 1) {
      const result = await api(`/api/admin/orders?page=${page}&pageSize=100`);
      orders.push(...(result.orders || []));
      if (page >= Math.max(1, Number(result.pagination?.totalPages || 1))) return orders;
    }
  };
  const orderProducts = (orders, products) => {
    const productsById = new Map((products || []).map(product => [String(product.id), product]));
    const productsByTitle = new Map((products || []).map(product => [normalizeTitle(product.title), product]));
    const sold = new Map();
    (orders || []).forEach(order => (Array.isArray(order.items) ? order.items : []).forEach(item => {
      const product = productsById.get(baseProductId(item.productId || item.id))
        || productsByTitle.get(normalizeTitle(item.title));
      const key = product ? String(product.id) : normalizeTitle(item.title);
      if (!key) return;
      const current = sold.get(key) || {
        product: product || { id: key, title: item.title || '未命名商品', img: item.img || item.imageKey },
        qty: 0,
        revenue: 0
      };
      current.qty += Math.max(0, Number(item.qty || 0));
      current.revenue += Math.max(0, Number(item.qty || 0)) * Math.max(0, Number(item.priceValue || item.price || 0));
      sold.set(key, current);
    }));
    return [...sold.values()].sort((left, right) => right.qty - left.qty || right.revenue - left.revenue);
  };
  const yearSeries = (orders, year) => {
    const values = Array(12).fill(0);
    orders.forEach(order => {
      const date = parseDate(order.createdAt);
      if (!date || date.getFullYear() !== year) return;
      values[date.getMonth()] += Math.max(0, Number(order.total || 0));
    });
    return values.map(value => Number(value.toFixed(2)));
  };
  const renderSalesChart = (orders, showCurrentOnly) => {
    const chart = document.getElementById('salesOverviewChart');
    if (!chart) return;
    const currentYear = new Date().getFullYear();
    const current = yearSeries(orders, currentYear);
    const previous = yearSeries(orders, currentYear - 1);
    const visibleSeries = showCurrentOnly ? [current] : [current, previous];
    const max = Math.max(1, ...visibleSeries.flat());
    const currentTotal = current.reduce((sum, value) => sum + value, 0);
    const previousTotal = previous.reduce((sum, value) => sum + value, 0);
    const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    const chartWidth = 720;
    const baseline = 230;
    const plotTop = 18;
    const plotHeight = baseline - plotTop;
    const groupWidth = chartWidth / months.length;
    const barWidth = showCurrentOnly ? 22 : 17;
    const gridLines = [0, .25, .5, .75, 1].map(ratio => {
      const y = baseline - plotHeight * ratio;
      return `<line class="report-sales-grid-line" x1="0" y1="${y}" x2="${chartWidth}" y2="${y}"></line>`;
    }).join('');
    const bars = months.map((label, index) => {
      const center = groupWidth * index + groupWidth / 2;
      const currentHeight = current[index] ? Math.max(4, current[index] / max * plotHeight) : 2;
      const previousHeight = previous[index] ? Math.max(4, previous[index] / max * plotHeight) : 2;
      const currentX = showCurrentOnly ? center - barWidth / 2 : center - barWidth - 2;
      const currentTooltip = `${currentYear} 年 ${label} · ${money(current[index])}`;
      const previousTooltip = `${currentYear - 1} 年 ${label} · ${money(previous[index])}`;
      const previousBar = showCurrentOnly ? '' : `<rect class="report-sales-bar-previous" x="${center + 2}" y="${baseline - previousHeight}" width="${barWidth}" height="${previousHeight}" rx="3" tabindex="0" data-report-tooltip="${escapeHtml(previousTooltip)}"><title>${escapeHtml(previousTooltip)}</title></rect>`;
      return `<g><rect class="report-sales-bar-current" x="${currentX}" y="${baseline - currentHeight}" width="${barWidth}" height="${currentHeight}" rx="3" tabindex="0" data-report-tooltip="${escapeHtml(currentTooltip)}"><title>${escapeHtml(currentTooltip)}</title></rect>${previousBar}<text class="report-sales-axis-label" x="${center}" y="255" text-anchor="middle">${label}</text></g>`;
    }).join('');
    chart.innerHTML = `
      <div class="report-chart" role="group" aria-label="${currentYear} 年與 ${currentYear - 1} 年每月銷售比較圖">
        <div class="report-chart-head">
          <div><div class="report-chart-total">${money(currentTotal)}</div><small class="text-secondary">${currentYear} 年銷售總額</small></div>
          <div class="report-chart-legend">
            <span class="report-chart-legend-current">${currentYear} 年 ${money(currentTotal)}</span>
            ${showCurrentOnly ? '' : `<span class="report-chart-legend-previous">${currentYear - 1} 年 ${money(previousTotal)}</span>`}
          </div>
        </div>
        <div class="report-chart-hover-value" data-report-hover-value>將滑鼠移至柱狀圖查看數據</div>
        <div class="report-chart-scroll"><svg class="report-sales-svg" viewBox="0 0 ${chartWidth} 270" role="group" aria-label="銷售概況柱狀圖">${gridLines}${bars}</svg></div>
      </div>`;
    const hoverValue = chart.querySelector('[data-report-hover-value]');
    chart.querySelectorAll('[data-report-tooltip]').forEach(bar => {
      const show = () => { if (hoverValue) hoverValue.textContent = bar.dataset.reportTooltip || ''; };
      const reset = () => { if (hoverValue) hoverValue.textContent = '將滑鼠移至柱狀圖查看數據'; };
      bar.addEventListener('mouseenter', show);
      bar.addEventListener('focus', show);
      bar.addEventListener('mouseleave', reset);
      bar.addEventListener('blur', reset);
    });
  };
  const renderTopProducts = (orders, products) => {
    const list = document.querySelector('[data-report-list="reports-top-products"]');
    if (!list) return;
    const items = orderProducts(orders, products).slice(0, 5);
    list.className = 'report-product-list';
    list.innerHTML = items.length
      ? items.map((entry, index) => {
        const product = entry.product || {};
        const title = product.title || '未命名商品';
        const image = product.img || (Array.isArray(product.images) ? product.images[0] : '');
        return `<div class="report-product-row"><img class="report-product-image" src="${escapeHtml(productImage(image))}" alt="${escapeHtml(title)}" loading="lazy"><div class="report-product-copy"><p class="report-product-title"><strong>${escapeHtml(title)}</strong></p><div class="report-product-meta">第 ${index + 1} 名 · 已售 ${entry.qty} 件</div></div><div class="report-product-revenue"><strong>${money(entry.revenue)}</strong><div class="report-product-meta">銷售額</div></div></div>`;
      }).join('')
      : '<div class="list-group-item p-3 text-secondary">目前沒有有效訂單銷售資料。</div>';
  };
  const load = async showCurrentOnly => {
    const chart = document.getElementById('salesOverviewChart');
    const list = document.querySelector('[data-report-list="reports-top-products"]');
    const status = document.querySelector('[data-report-chart-status]');
    if (chart) chart.innerHTML = '<div class="report-state">正在載入銷售資料…</div>';
    if (list) list.innerHTML = '<div class="list-group-item p-3 text-secondary">正在載入熱銷商品…</div>';
    try {
      const [productsResponse, allOrders] = await Promise.all([loadAllProducts(), loadAllOrders()]);
      const products = productsResponse.products || [];
      const orders = activeOrders(allOrders);
      renderSalesChart(orders, showCurrentOnly);
      renderTopProducts(orders, products);
      if (status) status.textContent = `已同步 ${orders.length} 筆有效訂單`;
    } catch (error) {
      console.error(error);
      if (chart) chart.innerHTML = '<div class="report-state">報表資料暫時無法載入，請重新整理。</div>';
      if (list) list.innerHTML = '<div class="list-group-item p-3 text-danger">熱銷商品資料暫時無法載入。</div>';
      if (status) status.textContent = '資料同步失敗';
    }
  };
  const replaceButton = id => {
    const button = document.getElementById(id);
    if (!button || !button.parentNode) return null;
    const replacement = button.cloneNode(true);
    button.replaceWith(replacement);
    return replacement;
  };
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('[data-admin-page="reports"]')) return;
    let showCurrentOnly = false;
    const refresh = replaceButton('btn-random');
    const toggle = replaceButton('btn-update');
    refresh?.addEventListener('click', () => load(showCurrentOnly));
    toggle?.addEventListener('click', () => {
      showCurrentOnly = !showCurrentOnly;
      toggle.textContent = showCurrentOnly ? '顯示年度比較' : '只看今年';
      load(showCurrentOnly);
    });
    load(showCurrentOnly);
  });
})();
