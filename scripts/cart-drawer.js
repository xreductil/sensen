(() => {
  const drawer = document.querySelector('#sensen-cart-drawer');
  const overlay = document.querySelector('#sensen-cart-overlay');
  const triggers = [...document.querySelectorAll('.cart-trigger, [data-checkout-cart-trigger]')];
  if (!drawer || !overlay || !triggers.length) return;
  const isCheckoutPage = /^\/checkout\/?$/i.test(window.location.pathname);
  const shouldOpenFromQuery = new URLSearchParams(window.location.search).get('cart') === 'open';
  const itemsEl = drawer.querySelector('[data-cart-items]');
  const messageEl = drawer.querySelector('[data-cart-message]');
  const optionsEl = drawer.querySelector('[data-cart-options]');
  const priceLinesEl = drawer.querySelector('[data-cart-price-lines]');
  const couponInput = drawer.querySelector('[data-cart-coupon]');
  const pickupInput = drawer.querySelector('[data-cart-pickup]');
  const dateHintEl = drawer.querySelector('[data-cart-date-hint]');
  const quoteMessageEl = drawer.querySelector('[data-cart-quote-message]');
  const subtotalEl = drawer.querySelector('[data-cart-subtotal]');
  const discountRowEl = drawer.querySelector('[data-cart-discount-row]');
  const discountEl = drawer.querySelector('[data-cart-discount]');
  const totalEl = drawer.querySelector('[data-cart-total]');
  const checkoutLink = drawer.querySelector('a[href="/checkout/"]');
  const applyCouponButton = drawer.querySelector('[data-cart-apply-coupon]');
  let quoteTimer;
  let closedPickupDates = new Set();
  if (applyCouponButton) applyCouponButton.hidden = true;
  const money = (value) => `$${Number(value || 0).toFixed(2)}`;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const readableError = (error, fallback) => {
    const message = String(error?.message || '');
    if (!message || message === 'Failed to fetch' || message === 'Load failed' || message === '操作失敗。') return fallback;
    return message;
  };
  const toIsoDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const nextCalendarDate = (date) => { const next = new Date(`${date}T00:00:00`); next.setDate(next.getDate() + 1); return toIsoDate(next); };
  const nextOpenPickupDate = (date) => {
    let candidate = date;
    for (let day = 0; day < 366 && closedPickupDates.has(candidate); day += 1) candidate = nextCalendarDate(candidate);
    return candidate;
  };
  const updatePickupDateHint = (message = '') => {
    dateHintEl.textContent = message || `最早可取貨日期：${pickupInput.min}；休假日不能取貨，選到休假日會移至下一個可取貨日。`;
  };
  const saveFields = () => {
    localStorage.setItem('sensen-cart-coupon', couponInput.value.trim().toUpperCase());
    localStorage.setItem('sensen-cart-pickup', pickupInput.value);
  };
  const showQuoteMessage = (text, error = false) => {
    quoteMessageEl.textContent = text || '';
    quoteMessageEl.className = text ? (error ? 'sensen-cart-quote-message cart-form-error' : 'sensen-cart-quote-message cart-form-success') : 'sensen-cart-quote-message';
  };
  const requireLoginForCheckout = async () => {
    const response = await fetch('/api/me', { credentials: 'include', headers: { Accept: 'application/json' } });
    if (response.ok) return true;
    if (response.status === 401) {
      window.location.assign('/customer/admin/?return=' + encodeURIComponent('/checkout/'));
      return false;
    }
    return true;
  };
  const applyQuote = async (cart) => {
    showQuoteMessage('');
    try {
      const response = await fetch('/api/cart/quote', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ couponCode: couponInput.value.trim() })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '優惠碼套用失敗。');
      subtotalEl.textContent = money(data.subtotal);
      discountRowEl.hidden = !Number(data.discount);
      discountEl.textContent = `-${money(data.discount)}`;
      totalEl.textContent = money(data.total);
      if (couponInput.value.trim()) showQuoteMessage('優惠碼已套用。');
      saveFields();
    } catch (error) {
      discountRowEl.hidden = true;
      totalEl.textContent = money(cart.total);
      showQuoteMessage(readableError(error, '優惠碼暫時無法驗證，請稍後再試。'), true);
    }
  };
  async function loadCart() {
    try {
      const response = await fetch('/api/cart', { credentials: 'include' });
      if (!response.ok) throw new Error('購物車服務暫時無法使用。');
      const cart = await response.json();
      const products = cart.items || [];
      const count = products.reduce((sum, item) => sum + Number(item.qty || 0), 0);
      triggers.forEach((trigger) => trigger.querySelector('.cart-count')?.replaceChildren(String(count)));
      messageEl.hidden = products.length > 0;
      messageEl.textContent = products.length ? '' : '目前購物車是空的。';
      optionsEl.hidden = !products.length;
      priceLinesEl.hidden = !products.length;
      subtotalEl.textContent = money(cart.subtotal ?? cart.total);
      discountRowEl.hidden = true;
      totalEl.textContent = money(cart.total);
      couponInput.value = localStorage.getItem('sensen-cart-coupon') || '';
      const minDate = new Date();
      minDate.setHours(0, 0, 0, 0);
      minDate.setDate(minDate.getDate() + Number(cart.leadDays || 5));
      pickupInput.min = toIsoDate(minDate);
      const savedPickup = localStorage.getItem('sensen-cart-pickup') || '';
      pickupInput.value = savedPickup >= pickupInput.min ? savedPickup : pickupInput.min;
      const maxDate = new Date(minDate);
      maxDate.setDate(maxDate.getDate() + 365);
      const closureResponse = await fetch(`/api/pickup-closures?from=${pickupInput.min}&to=${toIsoDate(maxDate)}`, { headers: { Accept: 'application/json' } });
      if (!closureResponse.ok) throw new Error('休假日期暫時無法載入，請稍後再試。');
      closedPickupDates = new Set(((await closureResponse.json()).closures || []).map(item => item.date));
      pickupInput.value = nextOpenPickupDate(pickupInput.value);
      window.SensenPickupCalendar?.mount(pickupInput, [...closedPickupDates], { minDate: pickupInput.min });
      updatePickupDateHint();
      saveFields();
      itemsEl.innerHTML = products.map((item) => `<article class="sensen-cart-item"><img src="${escapeHtml(item.img || '')}" alt=""><div><h3>${escapeHtml(item.title || '商品')}</h3><small>${escapeHtml(item.cat || '')} · ${escapeHtml(item.priceMode || '不指定')} ${money(item.priceValue)} · 製作時間 ${Number(item.day || 5)} 天 · 庫存 ${Math.max(0, Number(item.quantity || 0))} 件</small><div class="sensen-cart-qty"><button type="button" data-cart-id="${escapeHtml(item.id)}" data-cart-qty="${Number(item.qty) - 1}" aria-label="減少數量">−</button><b>${Number(item.qty)}</b><button type="button" data-cart-id="${escapeHtml(item.id)}" data-cart-qty="${Number(item.qty) + 1}" aria-label="增加數量"${Number(item.qty) >= Number(item.quantity || 0) ? ' disabled' : ''}>＋</button><button type="button" class="sensen-cart-remove" data-cart-remove="${escapeHtml(item.id)}" aria-label="移除商品" title="移除商品"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h8l1-13M10 11v5m4-5v5"></path></svg><span class="site-sr-only">移除商品</span></button></div></div><strong>${money(Number(item.priceValue || 0) * Number(item.qty || 0))}</strong></article>`).join('');
      if (products.length && couponInput.value.trim()) await applyQuote(cart);
    } catch (error) {
      messageEl.hidden = false;
      messageEl.textContent = readableError(error, '購物車暫時無法載入，請重新整理頁面後再試。');
      itemsEl.innerHTML = '';
      optionsEl.hidden = true;
      priceLinesEl.hidden = true;
      totalEl.textContent = '$0.00';
      triggers.forEach((trigger) => trigger.querySelector('.cart-count')?.replaceChildren('0'));
    }
  }
  const toggle = (open) => { drawer.classList.toggle('is-open', open); overlay.classList.toggle('is-open', open); overlay.hidden = !open; drawer.setAttribute('aria-hidden', String(!open)); triggers.forEach((trigger) => trigger.setAttribute('aria-expanded', String(open))); document.body.classList.toggle('cart-drawer-open', open); if (open) loadCart(); };
  triggers.forEach((trigger) => trigger.addEventListener('click', () => {
    if (isCheckoutPage && trigger.matches('[data-checkout-cart-trigger]')) {
      window.location.assign('/產品介紹/?cart=open');
      return;
    }
    toggle(!drawer.classList.contains('is-open'));
  }));
  drawer.querySelector('.sensen-cart-close').addEventListener('click', () => toggle(false));
  overlay.addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') toggle(false); });
  checkoutLink?.addEventListener('click', async (event) => {
    event.preventDefault();
    checkoutLink.setAttribute('aria-busy', 'true');
    try {
      if (await requireLoginForCheckout()) window.location.assign('/checkout/');
    } catch (error) {
      messageEl.hidden = false;
      messageEl.textContent = readableError(error, '目前無法確認會員登入狀態，請稍後再試。');
    }
  });
  drawer.querySelector('[data-cart-apply-coupon]').addEventListener('click', async () => {
    try {
      const response = await fetch('/api/cart', { credentials: 'include' });
      if (!response.ok) throw new Error('購物車暫時無法載入，請稍後再試。');
      await applyQuote(await response.json());
    } catch (error) {
      showQuoteMessage(readableError(error, '優惠碼暫時無法驗證，請稍後再試。'), true);
    }
  });
  couponInput.addEventListener('input', () => {
    showQuoteMessage('');
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(async () => {
      try {
        const response = await fetch('/api/cart', { credentials: 'include' });
        if (!response.ok) throw new Error('購物車暫時無法載入，請稍後再試。');
        await applyQuote(await response.json());
      } catch (error) {
        showQuoteMessage(readableError(error, '優惠碼暫時無法驗證，請稍後再試。'), true);
      }
    }, 500);
  });
  couponInput.addEventListener('change', saveFields);
  pickupInput.addEventListener('change', () => {
    if (closedPickupDates.has(pickupInput.value)) {
      pickupInput.value = nextOpenPickupDate(nextCalendarDate(pickupInput.value));
      window.SensenPickupCalendar?.refresh(pickupInput);
      updatePickupDateHint('所選日期為店休，已移至下一個可取貨日。');
    } else updatePickupDateHint();
    saveFields();
  });
  itemsEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-cart-id], [data-cart-remove]');
    if (!button) return;
    button.disabled = true;
    try {
      const isRemove = button.hasAttribute('data-cart-remove');
      const response = await fetch('/api/cart/item', { method: isRemove ? 'DELETE' : 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isRemove ? { productId: button.dataset.cartRemove } : { productId: button.dataset.cartId, qty: Number(button.dataset.cartQty) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '購物車內容更新失敗，請稍後再試。');
      await loadCart();
    } catch (error) {
      messageEl.hidden = false;
      messageEl.textContent = readableError(error, '購物車內容更新失敗，請稍後再試。');
      button.disabled = false;
    }
  });
  if (shouldOpenFromQuery) {
    window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
    toggle(true);
  }
})();
