(() => {
  const form = document.querySelector('[data-staff-application]');
  const message = document.querySelector('[data-message]');
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    event.stopPropagation();
    if (!form.checkValidity()) { form.classList.add('was-validated'); return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const response = await fetch('/api/staff-applications', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || '申請暫時無法送出。');
      message.textContent = data.message || '申請已送出，待管理員審核。';
      form.reset();
    } catch (error) { message.textContent = error.message || '申請暫時無法送出。'; }
    finally { button.disabled = false; }
  });
})();
