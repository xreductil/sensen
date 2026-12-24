(() => {
  const body = document.querySelector('[data-applications]');
  const status = document.querySelector('[data-status]');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function api(method = 'GET', payload) {
    const response = await fetch('/api/admin/staff-applications', { method, credentials: 'include', headers: { Accept: 'application/json', ...(payload ? { 'Content-Type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '無法讀取員工申請。');
    return data;
  }
  async function load() {
    try {
      const data = await api();
      body.innerHTML = (data.applications || []).map(item => `<tr><td>${esc(item.name)}</td><td>${esc(item.email)}</td><td>${esc(item.phone)}</td><td>${esc(item.createdAt)}</td><td>${item.status === 'pending' ? `<select aria-label="員工職務" data-role="${item.id}"><option value="viewer">檢視</option><option value="support">客服</option><option value="content_manager">內容管理</option><option value="order_manager">訂單管理</option><option value="marketing_manager">行銷管理</option></select> <button type="button" data-approve="${item.id}">核准</button> <button type="button" data-reject="${item.id}">拒絕</button>` : esc(item.status)}</td></tr>`).join('') || '<tr><td colspan="5">目前沒有申請</td></tr>';
    } catch (error) { status.textContent = error.message; }
  }
  body.addEventListener('click', async event => {
    const approve = event.target.closest('[data-approve]');
    const reject = event.target.closest('[data-reject]');
    if (!approve && !reject) return;
    const id = Number((approve || reject).dataset.approve || (approve || reject).dataset.reject);
    try {
      const result = await api('POST', { id, decision: approve ? 'approve' : 'reject', role: document.querySelector(`[data-role="${id}"]`)?.value });
      status.textContent = result.message || '申請已更新。';
      await load();
    } catch (error) { status.textContent = error.message; }
  });
  load();
})();
