(() => {
  const initializeMenus = () => {
    document.querySelectorAll('.menu-toggle').forEach(toggle => {
      const menuId = toggle.getAttribute('aria-controls');
      const menu = menuId ? document.getElementById(menuId) : null;
      if (!menu || toggle.dataset.menuInitialized === 'true') return;
      toggle.dataset.menuInitialized = 'true';

      const resetSubmenus = () => {
        menu.querySelectorAll('.menu-item.is-submenu-open').forEach(item => item.classList.remove('is-submenu-open'));
        menu.querySelectorAll('.menu-item > a[aria-expanded]').forEach(link => link.setAttribute('aria-expanded', 'false'));
      };
      const setMenuState = isOpen => {
        toggle.setAttribute('aria-expanded', String(isOpen));
        toggle.setAttribute('aria-label', isOpen ? '關閉主選單' : '開啟主選單');
        menu.classList.toggle('is-open', isOpen);
        if (!isOpen) resetSubmenus();
      };
      const openSubmenu = menuItem => {
        menu.querySelectorAll('.menu-item.is-submenu-open').forEach(item => {
          item.classList.remove('is-submenu-open');
          const parentLink = item.querySelector(':scope > a[aria-expanded]');
          if (parentLink) parentLink.setAttribute('aria-expanded', 'false');
        });
        menuItem.classList.add('is-submenu-open');
        menuItem.querySelector(':scope > a[aria-expanded]')?.setAttribute('aria-expanded', 'true');
      };

      toggle.addEventListener('click', () => setMenuState(toggle.getAttribute('aria-expanded') !== 'true'));
      menu.addEventListener('click', event => {
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (!link || !menu.contains(link)) return;
        const menuItem = link.closest('.menu-item');
        const hasSubmenu = menuItem?.querySelector(':scope > .submenu');
        if (hasSubmenu && !menuItem.classList.contains('is-submenu-open')) {
          event.preventDefault();
          openSubmenu(menuItem);
          return;
        }
        setMenuState(false);
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
          setMenuState(false);
          toggle.focus();
        }
      });
      document.addEventListener('click', event => {
        if (toggle.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target) && !toggle.contains(event.target)) {
          setMenuState(false);
        }
      });
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeMenus, { once: true });
  else initializeMenus();
})();
