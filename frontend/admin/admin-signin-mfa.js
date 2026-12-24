(() => {
  const form = document.querySelector('[data-admin-signin-form]');
  if (!form) return;

  const api = async (path, options = {}) => {
    const response = await fetch(path, {
      ...options,
      credentials: 'include',
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  };

  const email = document.getElementById('email');
  const password = document.getElementById('password');
  const code = document.querySelector('[data-admin-mfa-code]');
  const panel = document.querySelector('[data-admin-mfa-panel]');
  const setup = document.querySelector('[data-admin-mfa-setup]');
  const account = document.querySelector('[data-admin-mfa-account]');
  const secret = document.querySelector('[data-admin-mfa-secret]');
  const qrWrap = document.querySelector('[data-admin-mfa-qr-wrap]');
  const qr = document.querySelector('[data-admin-mfa-qr]');
  const refresh = document.querySelector('[data-admin-mfa-refresh]');
  const submit = document.querySelector('[data-admin-signin-submit]');
  const addDevice = document.querySelector('[data-admin-mfa-add-device]');
  const copy = document.querySelector('[data-admin-mfa-copy]');
  const error = document.createElement('p');
  error.className = 'text-danger small mt-3';
  error.setAttribute('data-auth-error', '');
  form.appendChild(error);

  const state = { phase: 'password', login: '', password: '', setupToken: '' };

  const showError = (message = '') => { error.textContent = message; };
  const renderQr = (uri) => {
    if (!uri || !window.qrcode || !qr || !qrWrap) return;
    try {
      const generator = window.qrcode(0, 'M');
      generator.addData(uri, 'Byte');
      generator.make();
      qr.innerHTML = generator.createSvgTag({ cellSize: 5, margin: 4, scalable: true });
      qrWrap.hidden = false;
    } catch {
      qr.innerHTML = '';
      qrWrap.hidden = true;
    }
  };
  const showMfa = (data) => {
    state.phase = 'mfa';
    submit.disabled = false;
    panel.hidden = false;
    code.required = true;
    if (data.mfaSetupRequired) {
      if (addDevice) addDevice.hidden = true;
      state.setupToken = data.mfaSetupToken || state.setupToken;
      setup.hidden = false;
      account.textContent = data.account || state.login;
      secret.textContent = data.secret || '';
      renderQr(data.otpauthUri);
      submit.textContent = '完成設定並登入';
    } else {
      if (addDevice) addDevice.hidden = false;
      state.setupToken = '';
      setup.hidden = true;
      if (qrWrap) qrWrap.hidden = true;
      submit.textContent = '驗證並登入';
    }
    code.focus();
  };

  addDevice?.addEventListener('click', async () => {
    if (!/^\d{6}$/.test(String(code.value || '').trim())) {
      showError('請先輸入目前 Authenticator 顯示的 6 位數驗證碼。');
      code.focus();
      return;
    }
    addDevice.disabled = true;
    showError('');
    try {
      const { response, data } = await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({ login: state.login, password: state.password, totp: code.value.trim(), showMfaQr: true }),
      });
      if (!response.ok || !data.mfaQrAvailable) throw new Error(data.error || '無法取得 Authenticator 設定 QR Code。');
      setup.hidden = false;
      setup.querySelector('h2').textContent = '新增另一台手機';
      setup.querySelector('p').textContent = '請在要新增的手機上使用 Microsoft Authenticator 掃描同一個 QR Code。這會共用目前帳號的驗證金鑰。';
      account.textContent = data.account || state.login;
      secret.textContent = data.secret || '';
      renderQr(data.otpauthUri);
      submit.textContent = '完成並登入';
    } catch (requestError) {
      showError(requestError instanceof Error ? requestError.message : '無法取得 QR Code，請稍後再試。');
    } finally { addDevice.disabled = false; }
  });

  copy?.addEventListener('click', async () => {
    if (!secret?.textContent) return;
    try {
      await navigator.clipboard.writeText(secret.textContent);
      copy.textContent = '已複製';
      window.setTimeout(() => { copy.textContent = '複製'; }, 1500);
    } catch {
      showError('無法自動複製，請手動選取設定金鑰。');
    }
  });

  refresh?.addEventListener('click', async () => {
    if (state.phase !== 'mfa' || !state.password) return;
    refresh.disabled = true;
    showError('');
    try {
      const { response, data } = await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({ login: state.login, password: state.password, refreshMfaSetup: true }),
      });
      if (data.mfaSetupRequired) {
        showMfa(data);
        return;
      }
      throw new Error(data.error || (response.ok ? '無法重新產生 QR Code。' : '帳號或密碼錯誤。'));
    } catch (requestError) {
      showError(requestError instanceof Error ? requestError.message : '無法重新產生 QR Code，請稍後再試。');
    } finally {
      refresh.disabled = false;
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (state.phase === 'password' && !form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    if (state.phase === 'mfa' && !/^\d{6}$/.test(String(code.value || '').trim())) {
      showError('請輸入 6 位數 Microsoft Authenticator 驗證碼。');
      code.focus();
      return;
    }

    if (state.phase === 'password') {
      state.login = email.value.trim();
      state.password = password.value;
    }
    submit.disabled = true;
    showError('');
    try {
      const body = { login: state.login, password: state.password };
      if (state.phase === 'mfa') {
        body.totp = code.value.trim();
        if (state.setupToken) body.mfaSetupToken = state.setupToken;
      }
      const { response, data } = await api('/api/login', { method: 'POST', body: JSON.stringify(body) });
      if (data.mfaSetupRequired || data.mfaRequired) {
        showMfa(data);
        if (!response.ok && data.error) showError(data.error);
        return;
      }
      if (!response.ok) throw new Error(data.error || '帳號或密碼錯誤。');

      const admin = await api('/api/admin/summary');
      if (!admin.response.ok) {
        await api('/api/logout', { method: 'POST' });
        throw new Error(admin.data.error === '需要管理員權限。' ? '此帳號不是管理員。' : (admin.data.error || '無法確認管理員權限。'));
      }
      window.location.href = 'index.html';
    } catch (requestError) {
      showError(requestError instanceof Error ? requestError.message : '登入服務暫時無法使用，請稍後再試。');
      submit.disabled = false;
    }
  });
})();
