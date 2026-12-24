(() => {
  const root = document.querySelector('[data-checkout-page]');
  if (!root) return;

  const money = value => '$' + Number(value || 0).toFixed(2);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const readableError = (error, fallback) => {
    const message = String(error?.message || '');
    if (!message || message === 'Failed to fetch' || message === 'Load failed' || message === '操作失敗。') return fallback;
    return message;
  };
  const api = async (path, options = {}) => {
    const response = await fetch(path, { ...options, credentials: 'include', headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '結帳服務暫時無法使用。');
    return data;
  };
  const loginUrl = () => '/customer/admin/?return=' + encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
  const requireLogin = async () => {
    const response = await fetch('/api/me', { credentials: 'include', headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (response.ok) return true;
    if (response.status === 401) { window.location.assign(loginUrl()); return false; }
    throw new Error(data.error || '目前無法確認會員登入狀態。');
  };
  const toIsoDate = date => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  const saved = key => localStorage.getItem(key) || '';
  const setMessage = (selector, text, error = false) => root.querySelectorAll(selector).forEach(element => { element.textContent = text || ''; element.className = 'checkout-form-message' + (text ? (error ? ' is-error' : ' is-success') : ''); });
  const fields = {
    name: root.querySelector('[data-checkout-name]'), email: root.querySelector('[data-checkout-email]'), phone: root.querySelector('[data-checkout-phone]'),
    shipping: root.querySelector('[data-checkout-shipping]'), delivery: root.querySelector('[data-checkout-delivery-fields]'), address: root.querySelector('[data-checkout-address]'), city: root.querySelector('[data-checkout-city]'), zip: root.querySelector('[data-checkout-zip]'),
    pickupFields: root.querySelector('[data-checkout-pickup-fields]'), pickupStore: root.querySelector('[data-checkout-pickup-store]'), pickupTime: root.querySelector('[data-checkout-pickup-time]'), pickup: root.querySelector('[data-checkout-pickup]'), pickupLabel: root.querySelector('[data-checkout-pickup-label]'), note: root.querySelector('[data-checkout-note]'), coupon: root.querySelector('[data-checkout-coupon]')
  };
  const applyCouponButton = root.querySelector('[data-checkout-apply-coupon]');
  const editStep = root.querySelector('[data-checkout-edit-step]');
  const reviewStep = root.querySelector('[data-checkout-review]');
  const reviewItems = root.querySelector('[data-checkout-review-items]');
  const reviewDetails = root.querySelector('[data-checkout-review-details]');
  const reviewSummary = root.querySelector('[data-checkout-review-summary]');
  const confirmButton = root.querySelector('[data-checkout-confirm]');
  const editButton = root.querySelector('[data-checkout-edit]');
  let currentItems = [];
  let quoteTimer;
  if (applyCouponButton) applyCouponButton.hidden = true;
  const save = () => {
    localStorage.setItem('sensen-cart-recipient', fields.name.value.trim());
    localStorage.setItem('sensen-cart-email', fields.email.value.trim());
    localStorage.setItem('sensen-cart-phone', fields.phone.value.trim());
    localStorage.setItem('sensen-cart-address', fields.address.value.trim());
    localStorage.setItem('sensen-cart-city', fields.city.value.trim());
    localStorage.setItem('sensen-cart-zip', fields.zip.value.trim());
    localStorage.setItem('sensen-cart-shipping', fields.shipping.value);
    localStorage.setItem('sensen-cart-coupon', fields.coupon.value.trim().toUpperCase());
    localStorage.setItem('sensen-cart-pickup', fields.pickup.value);
    localStorage.setItem('sensen-cart-pickup-store', fields.pickupStore.value);
    localStorage.setItem('sensen-cart-pickup-time', fields.pickupTime.value);
    localStorage.setItem('sensen-cart-note', fields.note.value.trim());
  };
  const renderItems = items => {
    root.querySelector('[data-checkout-items]').innerHTML = items.length ? items.map(item => '<div class="checkout-item"><span>' + escapeHtml(item.title || '商品') + ' × ' + Number(item.qty || 0) + '</span><span>' + escapeHtml(item.priceMode || '不指定') + ' ' + money(Number(item.priceValue || 0) * Number(item.qty || 0)) + '</span></div>').join('') : '<p>目前購物車是空的。</p>';
  };
  const renderQuote = data => {
    root.querySelector('[data-checkout-subtotal]').textContent = money(data.subtotal);
    root.querySelector('[data-checkout-shipping-fee]').textContent = money(data.shippingFee);
    root.querySelector('[data-checkout-discount-row]').hidden = !Number(data.discount);
    root.querySelector('[data-checkout-discount]').textContent = '-' + money(data.discount);
    root.querySelector('[data-checkout-total]').textContent = money(data.total);
  };
  const syncDateLabel = () => { fields.pickupLabel.textContent = fields.pickup.value || '請選擇日期'; save(); };
  const syncDeliveryFields = () => {
    const isPickup = fields.shipping.value === 'pickup';
    fields.delivery.hidden = isPickup;
    fields.address.disabled = isPickup;
    fields.address.placeholder = isPickup ? '宅配時填寫地址' : '請輸入地址';
    fields.address.setAttribute('aria-disabled', String(isPickup));
    fields.pickupFields.hidden = !isPickup;
    fields.pickupStore.disabled = !isPickup;
    fields.pickupTime.disabled = !isPickup;
    fields.pickupStore.required = isPickup;
    fields.pickupTime.required = isPickup;
    save();
  };
  let saveProfileTimer;
  const saveProfileToAccount = async () => {
    save();
    const name = fields.name.value.trim();
    const email = fields.email.value.trim().toLowerCase();
    const phone = fields.phone.value.trim();
    const hasValidEmail = /^\S+@\S+\.\S+$/.test(email);
    if (hasValidEmail && name) {
      await api('/api/me', { method: 'PUT', body: JSON.stringify({ name, email, phone }) }).catch(() => {});
    }
    const address = fields.address.value.trim();
    const city = fields.city.value.trim();
    const zip = fields.zip.value.trim();
    if (name || phone || address || city || zip) {
      await api('/api/address', { method: 'PUT', body: JSON.stringify({ fullName: name, phone, address, city, zip }) }).catch(() => {});
    }
  };
  const queueProfileSave = () => {
    save();
    clearTimeout(saveProfileTimer);
    saveProfileTimer = setTimeout(() => { saveProfileToAccount().catch(() => {}); }, 700);
  };
  const fillProfile = async () => {
    try {
      const data = await api('/api/me');
      const user = data.user || {};
      const address = data.address || {};
      fields.name.value = user.name || address.fullName || saved('sensen-cart-recipient');
      fields.email.value = user.email || saved('sensen-cart-email');
      fields.phone.value = user.phone || address.phone || saved('sensen-cart-phone');
      fields.address.value = address.address || saved('sensen-cart-address');
      fields.city.value = address.city || saved('sensen-cart-city');
      fields.zip.value = address.zip || saved('sensen-cart-zip');
    } catch (_) {
      fields.name.value = saved('sensen-cart-recipient');
      fields.email.value = saved('sensen-cart-email');
      fields.phone.value = saved('sensen-cart-phone');
      fields.address.value = saved('sensen-cart-address');
      fields.city.value = saved('sensen-cart-city');
      fields.zip.value = saved('sensen-cart-zip');
    }
    if (!fields.note.value) fields.note.value = saved('sensen-cart-note');
    save();
  };
  const quote = async () => {
    setMessage('[data-checkout-quote-message]', '');
    try {
      const data = await api('/api/cart/quote', { method: 'POST', body: JSON.stringify({ couponCode: fields.coupon.value.trim(), shippingMethod: fields.shipping.value }) });
      renderQuote(data); save();
      if (fields.coupon.value.trim()) setMessage('[data-checkout-quote-message]', Number(data.discount) ? '優惠碼已套用。' : '優惠碼有效，但目前沒有折扣。');
    } catch (error) { setMessage('[data-checkout-quote-message]', readableError(error, '訂單金額暫時無法更新，請稍後再試。'), true); }
  };
  const showReview = async () => {
    setMessage('[data-checkout-submit-message]', ''); setMessage('[data-checkout-submit-message-secondary]', '');
    setMessage('[data-checkout-review-message]', '');
    if (!fields.name.value.trim() || !fields.email.value.trim() || !fields.phone.value.trim()) { setMessage('[data-checkout-submit-message]', '請先填寫姓名、電子信箱與聯絡電話。', true); return; }
    if (!/^\S+@\S+\.\S+$/.test(fields.email.value.trim())) { setMessage('[data-checkout-submit-message]', '請輸入有效的電子信箱。', true); return; }
    if (!fields.pickup.value) { setMessage('[data-checkout-submit-message]', '請選擇取貨／配送日期。', true); return; }
    if (fields.pickup.min && fields.pickup.value < fields.pickup.min) { setMessage('[data-checkout-submit-message]', '取貨／配送日期需符合商品最早可取貨日期。', true); return; }
    if (fields.shipping.value === 'pickup' && (!fields.pickupStore.value || !fields.pickupTime.value)) { setMessage('[data-checkout-submit-message]', '請選擇取貨門市與取貨時間。', true); return; }
    if (fields.shipping.value !== 'pickup' && (!fields.address.value.trim() || !fields.city.value.trim() || !fields.zip.value.trim())) { setMessage('[data-checkout-submit-message]', '宅配訂單請填寫地址、縣市與郵遞區號。', true); return; }
    root.querySelectorAll('[data-checkout-submit]').forEach(item => { item.disabled = true; item.textContent = '正在整理訂單…'; });
    try {
      const cart = await api('/api/cart');
      currentItems = cart.items || [];
      if (!currentItems.length) throw new Error('購物車是空的，請返回購物車選購商品。');
      renderItems(currentItems);
      const quoteData = await api('/api/cart/quote', { method: 'POST', body: JSON.stringify({ couponCode: fields.coupon.value.trim(), shippingMethod: fields.shipping.value }) });
      renderQuote(quoteData);
      const itemRows = currentItems.map(item => '<div class="checkout-item"><span>' + escapeHtml(item.title || '商品') + ' × ' + Number(item.qty || 0) + '</span><span>' + escapeHtml(item.priceMode || '不指定') + ' ' + money(Number(item.priceValue || 0) * Number(item.qty || 0)) + '</span></div>').join('');
      reviewItems.innerHTML = itemRows;
      const shippingLabel = fields.shipping.selectedOptions?.[0]?.textContent || fields.shipping.value;
      const detailRows = [
        ['收件人', fields.name.value.trim()], ['電子信箱', fields.email.value.trim()], ['聯絡電話', fields.phone.value.trim()],
        ['物流方式', shippingLabel], ['取貨／配送日期', fields.pickup.value]
      ];
      if (fields.shipping.value === 'pickup') {
        detailRows.push(['取貨門市', fields.pickupStore.value], ['取貨時間', fields.pickupTime.value]);
      } else {
        detailRows.push(['收件地址', [fields.zip.value.trim(), fields.city.value.trim(), fields.address.value.trim()].filter(Boolean).join(' ')]);
      }
      if (fields.note.value.trim()) detailRows.push(['給店家的備註', fields.note.value.trim()]);
      reviewDetails.innerHTML = detailRows.map(([label, value]) => '<dt>' + escapeHtml(label) + '</dt><dd>' + escapeHtml(value) + '</dd>').join('');
      reviewSummary.innerHTML = '<div><span>商品小計</span><strong>' + money(quoteData.subtotal) + '</strong></div>' +
        '<div><span>運費</span><strong>' + money(quoteData.shippingFee) + '</strong></div>' +
        (Number(quoteData.discount) ? '<div><span>折扣</span><strong>-' + money(quoteData.discount) + '</strong></div>' : '') +
        '<div class="checkout-review-total"><span>應付金額</span><strong>' + money(quoteData.total) + '</strong></div>';
      setMessage('[data-checkout-quote-message]', '');
      reviewStep.hidden = false;
      editStep.hidden = true;
      reviewStep.focus();
      reviewStep.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      setMessage('[data-checkout-submit-message]', readableError(error, '訂單資料暫時無法整理，請稍後再試。'), true);
    } finally {
      root.querySelectorAll('[data-checkout-submit]').forEach(item => { item.disabled = false; item.textContent = '檢視並確認訂單'; });
    }
  };
  const editOrder = () => {
    reviewStep.hidden = true;
    editStep.hidden = false;
    editStep.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const confirmOrder = async () => {
    setMessage('[data-checkout-review-message]', '');
    confirmButton.disabled = true;
    editButton.disabled = true;
    confirmButton.textContent = '正在前往 LINE Pay…';
    let createdOrderId = '';
    try {
      await saveProfileToAccount().catch(() => {});
      const customerNote = [fields.shipping.value === 'pickup' ? '取貨門市：' + fields.pickupStore.value : '', fields.shipping.value === 'pickup' ? '取貨時間：' + fields.pickupTime.value : '', fields.note.value.trim()].filter(Boolean).join('\n');
      const data = await api('/api/checkout', { method: 'POST', body: JSON.stringify({ name: fields.name.value.trim(), email: fields.email.value.trim(), phone: fields.phone.value.trim(), fulfillmentDate: fields.pickup.value, couponCode: fields.coupon.value.trim(), shippingMethod: fields.shipping.value, shippingAddress: { fullName: fields.name.value.trim(), phone: fields.phone.value.trim(), address: fields.address?.value.trim() || '', city: fields.city?.value.trim() || '', zip: fields.zip?.value.trim() || '' }, customerNote }) });
      createdOrderId = String(data.order?.id || '');
      const payment = await api('/api/line-pay/request', { method: 'POST', body: JSON.stringify({ orderId: data.order?.id || '' }) });
      localStorage.removeItem('sensen-cart-coupon'); localStorage.removeItem('sensen-cart-pickup'); localStorage.removeItem('sensen-cart-shipping'); localStorage.removeItem('sensen-cart-recipient'); localStorage.removeItem('sensen-cart-email'); localStorage.removeItem('sensen-cart-phone'); localStorage.removeItem('sensen-cart-address'); localStorage.removeItem('sensen-cart-city'); localStorage.removeItem('sensen-cart-zip'); localStorage.removeItem('sensen-cart-note');
      window.location.assign(payment.paymentUrl);
    } catch (error) {
      if (createdOrderId) {
        window.location.assign('/orders/?order=' + encodeURIComponent(createdOrderId) + '&payment=failed');
        return;
      }
      setMessage('[data-checkout-review-message]', readableError(error, '訂單送出失敗，請確認資料後再試。'), true);
      confirmButton.disabled = false;
      editButton.disabled = false;
      confirmButton.textContent = '確認訂單並前往 LINE Pay';
    }
  };

  const showLoadError = error => {
    const message = readableError(error, '結帳資料暫時無法載入，請重新整理頁面後再試。');
    const items = root.querySelector('[data-checkout-items]');
    if (items) items.innerHTML = '<p class="checkout-form-message is-error">' + escapeHtml(message) + '</p><button type="button" class="checkout-retry" data-checkout-retry>重新載入結帳資料</button>';
    setMessage('[data-checkout-submit-message]', message, true);
    root.querySelectorAll('[data-checkout-submit]').forEach(button => { button.disabled = true; });
    root.querySelector('[data-checkout-retry]')?.addEventListener('click', () => window.location.reload());
  };

  const load = async () => {
    if (!await requireLogin()) return;
    const cart = await api('/api/cart');
    if (!cart.items?.length) { root.querySelector('[data-checkout-items]').innerHTML = '<p>目前購物車是空的，請先返回購物車選購商品。</p>'; root.querySelectorAll('[data-checkout-submit]').forEach(button => { button.disabled = true; }); return; }
    currentItems = cart.items;
    renderItems(currentItems);
    const method = saved('sensen-cart-shipping');
    fields.shipping.value = ['pickup', 'frozen'].includes(method) ? method : 'pickup';
    fields.coupon.value = saved('sensen-cart-coupon');
    fields.pickupStore.value = ['文龍店', '新富店', '澄和店', '博愛店'].includes(saved('sensen-cart-pickup-store')) ? saved('sensen-cart-pickup-store') : '';
    fields.pickupTime.value = saved('sensen-cart-pickup-time');
    const minDate = new Date(); minDate.setHours(0, 0, 0, 0); minDate.setDate(minDate.getDate() + Number(cart.leadDays || 5));
    fields.pickup.min = toIsoDate(minDate);
    const savedDate = saved('sensen-cart-pickup');
    fields.pickup.value = savedDate >= fields.pickup.min ? savedDate : fields.pickup.min;
    const closureEnd = new Date(minDate); closureEnd.setDate(closureEnd.getDate() + 365);
    const closureResponse = await api('/api/pickup-closures?from=' + fields.pickup.min + '&to=' + toIsoDate(closureEnd));
    const closedDates = new Set((closureResponse.closures || []).map(item => item.date));
    window.SensenPickupCalendar?.mount(fields.pickup, [...closedDates], { minDate: fields.pickup.min });
    const nextOpenDate = date => { let candidate = date; for (let day = 0; day < 366 && closedDates.has(candidate); day += 1) { const next = new Date(candidate + 'T00:00:00'); next.setDate(next.getDate() + 1); candidate = toIsoDate(next); } return candidate; };
    const nextDay = date => { const next = new Date(date + 'T00:00:00'); next.setDate(next.getDate() + 1); return toIsoDate(next); };
    fields.pickup.value = nextOpenDate(fields.pickup.value);
    fields.pickup.addEventListener('change', () => { if (fields.shipping.value === 'pickup' && closedDates.has(fields.pickup.value)) { fields.pickup.value = nextOpenDate(nextDay(fields.pickup.value)); window.SensenPickupCalendar?.refresh(fields.pickup); syncDateLabel(); setMessage('[data-checkout-quote-message]', '所選日期為店休，已移至下一個可取貨日。', true); } });
    fields.pickup.title = '依購物車內最長製作時間計算，最早可選 ' + fields.pickup.min + '；休假日會移至下一個可取貨日。';
    syncDateLabel(); syncDeliveryFields(); await fillProfile(); await quote();
  };
  fields.shipping.addEventListener('change', () => { syncDeliveryFields(); quote(); });
  [fields.name, fields.email, fields.phone, fields.address, fields.city, fields.zip].forEach(field => {
    field.addEventListener('input', queueProfileSave);
    field.addEventListener('blur', () => { saveProfileToAccount().catch(() => {}); });
  });
  fields.coupon.addEventListener('input', () => {
    setMessage('[data-checkout-quote-message]', '');
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(quote, 500);
  });
  root.querySelector('[data-checkout-apply-coupon]').addEventListener('click', quote);
  fields.pickup.addEventListener('change', syncDateLabel);
  root.querySelectorAll('[data-checkout-submit]').forEach(button => button.addEventListener('click', showReview));
  confirmButton.addEventListener('click', confirmOrder);
  editButton.addEventListener('click', editOrder);
  load().catch(showLoadError);
})();
