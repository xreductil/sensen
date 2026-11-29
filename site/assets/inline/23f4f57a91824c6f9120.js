(() => {
        const select = document.getElementById('productCategory');
        if (!select) return;
        const addButton = document.getElementById('add-product-category');
        const escapeHtml = value => String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
        addButton?.addEventListener('click', () => {
          const name = window.prompt('請輸入新的商品分類');
          const categoryName = String(name || '').trim();
          if (!categoryName) return;
          const existing = [...select.options].find(option => option.value === categoryName);
          if (existing) {
            select.value = categoryName;
            return;
          }
          select.add(new Option(categoryName, categoryName));
          select.value = categoryName;
        });
        const loadCategories = async () => {
          try {
            const response = await fetch('/api/admin/categories', { credentials: 'include', headers: { Accept: 'application/json' } });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !Array.isArray(data.categories) || !data.categories.length) return;
            const current = select.value;
            const categories = [...new Set([...select.options].map(option => option.value).filter(Boolean).concat(data.categories.map(category => category.name).filter(Boolean)))];
            select.innerHTML = '<option value="">選擇商品分類</option>' + categories.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
            select.value = current;
          } catch (error) {
            console.warn('無法載入森森商品分類，使用預設分類。', error);
          }
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadCategories); else loadCategories();
      })();
