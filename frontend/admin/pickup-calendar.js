(() => {
  const form = document.querySelector('[data-closure-form]');
  const list = document.querySelector('[data-closure-list]');
  const status = document.querySelector('[data-status]');
  async function api(method = 'GET', body) {
    const response = await fetch('/api/admin/pickup-closures', { method, credentials: 'include', headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '行事曆暫時無法使用。');
    return data;
  }
  async function load() {
    try { const data = await api(); list.innerHTML = (data.closures || []).map(x => `<p class="border rounded p-3 d-flex justify-content-between"><span>${x.date}　${String(x.reason || '')}</span><button class="btn btn-sm btn-outline-danger" data-delete="${x.date}">移除</button></p>`).join('') || '<p>目前沒有休假日。</p>'; }
    catch (e) { status.textContent = e.message; }
  }
  form.addEventListener('submit', async event => { event.preventDefault(); try { await api('POST', Object.fromEntries(new FormData(form))); status.textContent = '休假日期已同步到前台。'; form.reset(); await load(); } catch (e) { status.textContent = e.message; } });
  list.addEventListener('click', async event => { const button = event.target.closest('[data-delete]'); if (!button) return; try { await api('DELETE', { date: button.dataset.delete }); await load(); } catch (e) { status.textContent = e.message; } });
  load();
})();
