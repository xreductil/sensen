(() => {
  const request = async (path, body) => {
    const response = await fetch(path, {
      method: 'POST', credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || '操作失敗，請稍後再試。');
    return result;
  };

  const loginForm = document.querySelector('[data-account-login]');
  if (loginForm) {
    const link = document.createElement('p');
    link.className = 'account-auth-switch';
    link.innerHTML = '<a href="/customer/admin/security/">忘記密碼？</a>';
    loginForm.append(link);
  }

  const profile = document.querySelector('[data-profile-form]');
  if (profile) {
    const staffProfile = profile.hasAttribute('data-staff-settings');
    const email = profile.elements.namedItem('email');
    if (email) email.readOnly = true;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <form class="account-form" data-change-email-form>
        <h3>變更電子信箱</h3><p>確認信會寄到新信箱；完成後須重新登入。</p>
        <label>新電子信箱<input name="email" type="email" autocomplete="email" required></label>
        <label>目前密碼<input name="currentPassword" type="password" autocomplete="current-password" required></label>
        <label>員工驗證碼（客戶免填）<input name="totp" inputmode="numeric" autocomplete="one-time-code"></label>
        <button class="save-btn" type="submit">寄送確認信</button><p data-change-email-message role="status"></p>
      </form>
      <form class="account-form" data-change-password-form>
        <h3>更改密碼</h3>
        <label>目前密碼<input name="currentPassword" type="password" autocomplete="current-password" required></label>
        <label>新密碼（至少 ${staffProfile ? 12 : 15} 碼）<input name="password" type="password" autocomplete="new-password" minlength="${staffProfile ? 12 : 15}" maxlength="128" required></label>
        <label>員工驗證碼（客戶免填）<input name="totp" inputmode="numeric" autocomplete="one-time-code"></label>
        <button class="save-btn" type="submit">更新密碼</button><p data-change-password-message role="status"></p>
      </form>`;
    profile.after(wrapper);
    if (staffProfile) {
      wrapper.hidden = true;
      fetch('/api/me', { credentials: 'include' }).then(async response => {
        if (!response.ok) throw new Error('請先登入。');
        const result = await response.json();
        if (!['admin', 'viewer', 'support', 'content_manager', 'order_manager', 'marketing_manager'].includes(result.user?.role)) throw new Error('請使用員工帳號登入。');
        wrapper.hidden = false;
      }).catch(() => { location.href = '/admin/signin.html'; });
    }
    for (const [selector, path, status] of [
      ['[data-change-email-form]', '/api/auth/email-change/request', '[data-change-email-message]'],
      ['[data-change-password-form]', '/api/me', '[data-change-password-message]'],
    ]) {
      const form = wrapper.querySelector(selector);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const output = form.querySelector(status);
        const button = form.querySelector('button[type=submit]');
        button.disabled = true;
        output.textContent = '';
        try {
          const body = Object.fromEntries(new FormData(form));
          if (path === '/api/me') {
            await fetch('/api/me', { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
              .then(async response => { const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.error || '更新失敗。'); return result; });
            form.reset();
            output.textContent = '密碼已更新，其他裝置已登出。';
          } else {
            const result = await request(path, body);
            form.reset();
            output.textContent = result.message || '請查看新信箱。';
          }
        } catch (error) { output.textContent = error.message || '操作失敗。'; }
        finally { button.disabled = false; }
      });
    }
  }

  const page = document.querySelector('[data-security-page]');
  if (!page) return;
  const form = page.querySelector('form');
  const title = page.querySelector('h1, h2');
  const message = page.querySelector('[data-security-message]');
  const params = new URLSearchParams(location.search);
  const token = params.get('token') || '';
  const requestedAction = params.get('action') || (token ? 'reset_password' : 'request_reset');
  const staff = page.hasAttribute('data-staff-security');
  if (token) history.replaceState(null, '', location.pathname);
  const settings = {
    verify_email: ['驗證信箱並設定密碼', '/api/auth/verify-email', true],
    change_email: ['確認新信箱', '/api/auth/email-change/confirm', false],
    reset_password: ['重設密碼', '/api/auth/password-reset/confirm', true],
    request_reset: ['忘記密碼', '/api/auth/password-reset/request', false],
  };
  const action = Object.hasOwn(settings, requestedAction) ? requestedAction : 'request_reset';
  const selected = settings[action] || settings.request_reset;
  title.textContent = selected[0];
  if (staff) form.className = 'needs-validation mt-3';
  if (action === 'request_reset') {
    form.innerHTML = staff
      ? '<div class="mb-3"><label for="reset-email" class="form-label">帳號電子信箱</label><input id="reset-email" class="form-control" name="email" type="email" autocomplete="email" required></div><button class="btn btn-primary w-100" type="submit">寄送重設連結</button>'
      : '<label>帳號電子信箱<input name="email" type="email" autocomplete="email" required></label><button type="submit">寄送重設連結</button>';
  } else if (action === 'change_email') {
    form.innerHTML = '<p>確認後將更新帳號信箱，並登出所有裝置。</p><button type="submit">確認新信箱</button>';
  } else {
    const minimum = staff ? 12 : 15;
    form.innerHTML = staff
      ? `<div class="mb-3"><label for="reset-new-password" class="form-label">新密碼（至少 ${minimum} 碼）</label><input id="reset-new-password" class="form-control" name="password" type="password" minlength="${minimum}" maxlength="128" autocomplete="new-password" required></div><div class="mb-3"><label for="reset-confirm-password" class="form-label">再次輸入新密碼</label><input id="reset-confirm-password" class="form-control" name="confirmation" type="password" minlength="${minimum}" maxlength="128" autocomplete="new-password" required></div><button class="btn btn-primary w-100" type="submit">${selected[0]}</button>`
      : `<label>新密碼（至少 ${minimum} 碼）<input name="password" type="password" minlength="${minimum}" maxlength="128" autocomplete="new-password" required></label><label>再次輸入新密碼<input name="confirmation" type="password" minlength="${minimum}" maxlength="128" autocomplete="new-password" required></label><button type="submit">${selected[0]}</button>`;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    const data = Object.fromEntries(new FormData(form));
    if (selected[2] && data.password !== data.confirmation) { message.textContent = '兩次輸入的密碼不同。'; return; }
    button.disabled = true;
    message.textContent = '';
    try {
      const result = await request(selected[1], action === 'request_reset' ? { email: data.email } : { token, ...(selected[2] ? { password: data.password } : {}) });
      form.hidden = true;
      message.textContent = result.message || '操作已完成。';
    } catch (error) { message.textContent = error.message || '操作失敗。'; }
    finally { button.disabled = false; }
  });
})();
