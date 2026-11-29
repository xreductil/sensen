(() => {
    const toggle = document.querySelector(".menu-toggle");
    const menu = document.querySelector("#site-menu");
    if (!toggle || !menu) return;
    const resetSubmenus = () => {
      menu.querySelectorAll(".menu-item.is-submenu-open").forEach(item => item.classList.remove("is-submenu-open"));
      menu.querySelectorAll(".menu-item > a[aria-expanded]").forEach(link => link.setAttribute("aria-expanded", "false"));
    };
    const setMenuState = isOpen => {
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "關閉主選單" : "開啟主選單");
      menu.classList.toggle("is-open", isOpen);
      if (!isOpen) resetSubmenus();
    };
    toggle.addEventListener("click", () => setMenuState(!menu.classList.contains("is-open")));
    const openSubmenu = (menuItem) => {
      menu.querySelectorAll(".menu-item.is-submenu-open").forEach(item => {
        item.classList.remove("is-submenu-open");
        const parentLink = item.querySelector(".menu-item > a[aria-expanded]");
        if (parentLink) parentLink.setAttribute("aria-expanded", "false");
      });
      menuItem.classList.add("is-submenu-open");
      const parentLink = menuItem.querySelector(":scope > a[aria-expanded]");
      if (parentLink) parentLink.setAttribute("aria-expanded", "true");
    };
    menu.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      const menuItem = link && link.closest(".menu-item");
      const hasSubmenu = menuItem && menuItem.querySelector(".submenu");
      if (link && hasSubmenu && !menuItem.classList.contains("is-submenu-open")) {
        event.preventDefault();
        openSubmenu(menuItem);
        return;
      }
      if (link) {
        setMenuState(false);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.classList.contains("is-open")) {
        setMenuState(false);
        toggle.focus();
      }
    });
  })();
