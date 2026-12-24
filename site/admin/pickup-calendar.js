(() => {
  const form = document.querySelector('[data-closure-form]');
  const list = document.querySelector('[data-closure-list]');
  const status = document.querySelector('[data-status]');
  const monthHeading = document.querySelector('[data-month-heading]');
  const monthGrid = document.querySelector('[data-month-grid]');
  const previousButton = document.querySelector('[data-month-prev]');
  const closuresByDate = new Map();
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const today = new Date();
  const firstOfCurrentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let displayedMonth = new Date(firstOfCurrentMonth);

  async function api(method = 'GET', body) {
    const response = await fetch('/api/admin/pickup-closures', { method, credentials: 'include', headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '行事曆暫時無法使用。');
    return data;
  }

  function dateKey(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  function renderCalendar() {
    const year = displayedMonth.getFullYear();
    const month = displayedMonth.getMonth();
    monthHeading.textContent = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long' }).format(displayedMonth);
    previousButton.disabled = year === firstOfCurrentMonth.getFullYear() && month === firstOfCurrentMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    const header = weekdays.map(day => `<div class="pickup-calendar-weekday" role="columnheader">${day}</div>`).join('');
    const days = Array.from({ length: cellCount }, (_, index) => {
      const day = index - firstWeekday + 1;
      if (day < 1 || day > daysInMonth) return '<div class="pickup-calendar-day is-empty" role="gridcell" aria-hidden="true"></div>';
      const key = dateKey(year, month, day);
      const closure = closuresByDate.get(key);
      const isToday = key === dateKey(today.getFullYear(), today.getMonth(), today.getDate());
      const label = closure ? `${key}，休假${closure.reason ? `，${closure.reason}` : ''}` : key;
      return `<div class="pickup-calendar-day${isToday ? ' is-today' : ''}" role="gridcell" aria-label="${escapeHtml(label)}"><span class="pickup-calendar-day-number">${day}</span>${closure ? `<span class="pickup-calendar-closure" title="${escapeHtml(closure.reason || '休假')}">${escapeHtml(closure.reason || '休假')}</span>` : ''}</div>`;
    }).join('');
    monthGrid.innerHTML = header + days;
  }

  function renderList(closures) {
    list.innerHTML = closures.length
      ? closures.map(item => `<p class="border rounded p-3 d-flex justify-content-between align-items-center gap-3"><span>${escapeHtml(item.date)}　${escapeHtml(item.reason || '休假')}</span><button class="btn btn-sm btn-outline-danger flex-shrink-0" data-delete="${escapeHtml(item.date)}">移除</button></p>`).join('')
      : '<p class="text-secondary">目前沒有已設定的未來休假日。</p>';
  }

  async function load() {
    try {
      const data = await api();
      const closures = data.closures || [];
      closuresByDate.clear();
      closures.forEach(item => closuresByDate.set(item.date, item));
      renderList(closures);
      renderCalendar();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  previousButton.addEventListener('click', () => {
    if (previousButton.disabled) return;
    displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1);
    renderCalendar();
  });
  document.querySelector('[data-month-next]').addEventListener('click', () => {
    displayedMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1);
    renderCalendar();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    status.textContent = '';
    try {
      await api('POST', Object.fromEntries(new FormData(form)));
      status.textContent = '休假日期已同步到前台，並更新行事曆。';
      form.reset();
      await load();
    } catch (error) {
      status.textContent = error.message;
    }
  });
  list.addEventListener('click', async event => {
    const button = event.target.closest('[data-delete]');
    if (!button) return;
    status.textContent = '';
    try {
      await api('DELETE', { date: button.dataset.delete });
      status.textContent = '已移除休假日期並同步到前台。';
      await load();
    } catch (error) {
      status.textContent = error.message;
    }
  });

  renderCalendar();
  load();
})();
