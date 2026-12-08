(() => {
  const root = document.querySelector('[data-orders-page]');
  if (!root) return;
  const query = new URLSearchParams(window.location.search);
  const requestedOrderId = query.get('order') || '';
  const paymentResult = query.get('payment') || '';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const readableError = error => {
    if (error?.status === 401) return '請先登入會員中心查看訂單。';
    const message = String(error?.message || '');
    if (!message || message === 'Failed to fetch' || message === 'Load failed' || message === '操作失敗。') return '訂單資料暫時無法載入，請重新整理頁面後再試。';
    return message;
  };
  const labels = { created: '訂單已建立', pending: '待付款', pending_payment: '待付款', processing: '準備中', shipped: '配送中', ready_for_pickup: '可取貨', completed: '已完成', picked_up: '已取貨', cancelled: '已取消' };
  const parseOrderDate = value => { const text = String(value || '').trim(); if (!text) return null; const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(text) ? text.replace(' ', 'T') + 'Z' : text; const date = new Date(normalized); return Number.isNaN(date.getTime()) ? null : date; };
  const formatOrderDate = value => { const date = parseOrderDate(value); return date ? new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(date) : ''; };
  const formatFulfillmentDate = value => value ? String(value).slice(0, 10) : '';
  const render = order => {
    const status = String(order.status || 'created').toLowerCase();
    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    const timeline = history.length ? '<ol class="order-timeline">' + history.map(event => '<li class="' + (event.status === status ? 'is-current' : '') + '"><b>' + escapeHtml(labels[event.status] || event.status || '更新') + '</b><small>' + escapeHtml(formatOrderDate(event.at)) + '</small></li>').join('') + '</ol>' : '';
    const tracking = order.trackingNumber ? '<p class="order-tracking">貨運單號：<strong>' + escapeHtml(order.trackingNumber) + '</strong></p>' : '<p class="order-tracking">貨運單號：尚未提供</p>';
    const retry = order.paymentStatus !== 'paid' && ['created', 'pending', 'pending_payment'].includes(status)
      ? '<button type="button" class="button" data-retry-payment="' + escapeHtml(order.id) + '">重新前往 LINE Pay 付款</button>' : '';
    return '<article class="order-detail-card"><div class="order-detail-head"><div><b>#' + escapeHtml(order.id) + '</b><small>' + escapeHtml(order.shippingLabel || '門市自取') + ' · 取貨／配送：' + escapeHtml(formatFulfillmentDate(order.fulfillmentDate)) + '</small><small>下單時間：' + escapeHtml(formatOrderDate(order.createdAt) || '未提供') + '</small></div><strong>$' + Number(order.total || 0).toFixed(2) + '</strong></div><p class="order-status-line">目前狀態：<span class="status">' + escapeHtml(labels[status] || order.status || '已建立') + '</span> · 付款：' + (order.paymentStatus === 'paid' ? '已付款' : '待付款') + '</p>' + tracking + timeline + retry + '</article>';
  };
  const renderConfirmation = order => {
    const heading = root.closest('.store-page-card')?.querySelector('h1');
    if (heading) heading.textContent = '訂單確認';
    const paymentNotice = paymentResult === 'success'
      ? '<p class="order-payment-success">LINE Pay 付款成功，訂單已進入處理流程。</p>'
      : paymentResult === 'cancelled'
        ? '<p class="order-payment-cancelled">LINE Pay 付款已取消，訂單已取消並歸還庫存；如需購買請重新下單。</p>'
        : paymentResult === 'failed'
          ? '<p class="order-payment-error">付款尚未完成，可按下方按鈕重新前往付款；若已扣款，請先聯絡店家確認。</p>'
          : '';
    root.innerHTML = '<div class="order-confirmation-message"><p class="eyebrow">ORDER CONFIRMATION</p><h2>訂單已建立</h2><p>感謝您的訂購，以下是本次訂單資訊。</p>' + paymentNotice + '<p>訂單編號：<strong>#' + escapeHtml(order.id) + '</strong></p></div>' + render(order);
  };
  const load = async () => {
    const orders = [];
    for (let page = 1; ; page += 1) {
      const response = await fetch(`/api/orders?page=${page}&pageSize=100`, { credentials: 'include' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.error || '訂單資料暫時無法載入。');
        error.status = response.status;
        throw error;
      }
      orders.push(...(data.orders || []));
      if (page >= Math.max(1, Number(data.pagination?.totalPages || 1))) break;
    }
    orders.sort((left, right) => (parseOrderDate(right.createdAt)?.getTime() || 0) - (parseOrderDate(left.createdAt)?.getTime() || 0));
    const confirmedOrder = requestedOrderId ? orders.find(order => String(order.id) === requestedOrderId) : null;
    if (requestedOrderId && confirmedOrder) renderConfirmation(confirmedOrder);
    else if (requestedOrderId) root.innerHTML = '<p class="account-error">找不到這筆訂單，請至會員中心查看。</p>';
    else root.innerHTML = orders.length ? orders.map(render).join('') : '<p>目前沒有訂單。</p>';
  };
  const showError = error => {
    root.innerHTML = '<p class="account-error">' + escapeHtml(readableError(error)) + '</p><button type="button" class="button orders-retry" data-orders-retry>重新載入訂單</button>';
    root.querySelector('[data-orders-retry]')?.addEventListener('click', () => { root.innerHTML = '<p>正在讀取訂單資料…</p>'; load().catch(showError); });
  };
  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-retry-payment]');
    if (!button) return;
    button.disabled = true;
    button.textContent = '正在連線 LINE Pay…';
    try {
      const response = await fetch('/api/line-pay/request', {
        method: 'POST', credentials: 'include',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: button.dataset.retryPayment })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '付款服務暫時無法使用。');
      window.location.assign(data.paymentUrl);
    } catch (error) {
      button.disabled = false;
      button.textContent = '重新前往 LINE Pay 付款';
      const message = document.createElement('p');
      message.className = 'account-error';
      message.textContent = readableError(error);
      button.after(message);
    }
  });
  load().catch(showError);
})();
