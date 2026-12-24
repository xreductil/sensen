(() => {
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const cssUrl = '/assets/pickup-date-calendar.css?v=20261225-colors-1';
  if (!document.querySelector('link[href*="pickup-date-calendar.css"]')) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = cssUrl;
    document.head.append(stylesheet);
  }

  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const parseDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? new Date(`${value}T00:00:00`) : null;

  function mount(input, closedDateValues, { minDate = input.min } = {}) {
    if (!input) return;
    if (input._sensenPickupCalendar) {
      input._sensenPickupCalendar.update(closedDateValues, minDate);
      return;
    }
    input.dataset.pickupCalendarMounted = 'true';
    let closedDates = new Set(closedDateValues || []);
    let minimum = parseDate(minDate) || new Date();
    let maximum = new Date(minimum);
    maximum.setDate(maximum.getDate() + 365);
    input.max = dateKey(maximum);
    const current = parseDate(input.value) || minimum;
    let month = new Date(current.getFullYear(), current.getMonth(), 1);

    const calendar = document.createElement('section');
    calendar.className = 'pickup-date-calendar';
    calendar.setAttribute('aria-label', '取貨日期月曆');
    const anchor = input.closest('.checkout-pickup-card') || input.closest('label') || input;
    anchor.insertAdjacentElement('afterend', calendar);

    const render = () => {
      const year = month.getFullYear();
      const monthIndex = month.getMonth();
      const firstWeekday = new Date(year, monthIndex, 1).getDay();
      const count = new Date(year, monthIndex + 1, 0).getDate();
      const cellCount = Math.ceil((firstWeekday + count) / 7) * 7;
      const monthStart = new Date(year, monthIndex, 1);
      const monthEnd = new Date(year, monthIndex + 1, 0);
      const earliestMonth = new Date(minimum.getFullYear(), minimum.getMonth(), 1);
      const latestMonth = new Date(maximum.getFullYear(), maximum.getMonth(), 1);
      const heading = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long' }).format(month);
      const selectedDate = input.value;
      const header = weekdays.map(day => `<span class="pickup-date-weekday" aria-hidden="true">${day}</span>`).join('');
      const days = Array.from({ length: cellCount }, (_, index) => {
        const number = index - firstWeekday + 1;
        if (number < 1 || number > count) return '<span class="pickup-date-empty" aria-hidden="true"></span>';
        const date = new Date(year, monthIndex, number);
        const key = dateKey(date);
        const closed = closedDates.has(key);
        const tooEarly = date < minimum;
        const tooLate = date > maximum;
        const disabled = closed || tooEarly || tooLate;
        const classes = ['pickup-date-day', closed ? 'is-closed' : '', key === selectedDate ? 'is-selected' : '', key === dateKey(new Date()) ? 'is-today' : ''].filter(Boolean).join(' ');
        const label = closed ? `${key}，店休，不能取貨` : `${key}${key === selectedDate ? '，目前選擇' : ''}`;
        return `<button class="${classes}" type="button" data-pickup-date="${key}" aria-label="${label}"${disabled ? ' disabled' : ''}${closed ? ' title="店休，不能取貨"' : ''}>${number}</button>`;
      }).join('');
      calendar.innerHTML = `<div class="pickup-date-calendar-head"><button type="button" class="pickup-date-month-button" data-pickup-prev aria-label="上一個月"${monthStart <= earliestMonth ? ' disabled' : ''}>‹</button><h3>${heading}</h3><button type="button" class="pickup-date-month-button" data-pickup-next aria-label="下一個月"${monthStart >= latestMonth ? ' disabled' : ''}>›</button></div><div class="pickup-date-grid" role="group" aria-label="${heading}">${header}${days}</div><p class="pickup-date-legend"><span class="pickup-date-legend-closed">休</span> 店休，不能取貨　<span class="pickup-date-legend-selected">　</span>目前選擇</p>`;
    };

    calendar.addEventListener('click', event => {
      const dayButton = event.target.closest('[data-pickup-date]');
      if (dayButton && !dayButton.disabled) {
        input.value = dayButton.dataset.pickupDate;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        render();
        return;
      }
      if (event.target.closest('[data-pickup-prev]') && month.getFullYear() * 12 + month.getMonth() > minimum.getFullYear() * 12 + minimum.getMonth()) {
        month = new Date(month.getFullYear(), month.getMonth() - 1, 1);
        render();
      } else if (event.target.closest('[data-pickup-next]') && month.getFullYear() * 12 + month.getMonth() < maximum.getFullYear() * 12 + maximum.getMonth()) {
        month = new Date(month.getFullYear(), month.getMonth() + 1, 1);
        render();
      }
    });
    input.addEventListener('change', render);
    input._sensenPickupCalendar = {
      update: (dates, newMinDate) => {
        closedDates = new Set(dates || []);
        minimum = parseDate(newMinDate) || minimum;
        maximum = new Date(minimum);
        maximum.setDate(maximum.getDate() + 365);
        input.max = dateKey(maximum);
        const visibleMonth = new Date(month.getFullYear(), month.getMonth(), 1);
        if (visibleMonth < new Date(minimum.getFullYear(), minimum.getMonth(), 1)) month = new Date(minimum.getFullYear(), minimum.getMonth(), 1);
        else if (visibleMonth > new Date(maximum.getFullYear(), maximum.getMonth(), 1)) month = new Date(maximum.getFullYear(), maximum.getMonth(), 1);
        render();
      },
      refresh: render
    };
    render();
  }

  window.SensenPickupCalendar = { mount, refresh: input => input?._sensenPickupCalendar?.refresh?.() };
})();
