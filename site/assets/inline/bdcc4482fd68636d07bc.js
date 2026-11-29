(() => {
    const toggle = document.querySelector('.menu-toggle');
    const menu = document.querySelector('#site-menu');
    if (!toggle || !menu) return;
    const canonicalLinks = [
      ['關於森森', '/%e9%97%9c%e6%96%bc%e6%A3%ae%e6%A3%ae/'],
      ['最新消息', '/%e6%9c%80%e6%96%b0%e6%b6%88%e6%81%af/'],
      ['線上商城', '/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/'],
      ['酒會/茶會', '/%E8%8C%B6%E6%9C%83%E9%BB%9E%E5%BF%83-tea-party/'],
      ['頂家彌月專區', '/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e6%b3%a2%e5%a3%ab%e9%a0%93%e6%b4%be%e7%b3%bb%e5%88%97/'],
      ['常見問題', '/%e5%b8%b8%e8%a6%8b%e5%95%8f%e9%a1%8c/'],
      ['門市資訊', '/%e9%96%80%e5%b8%82%e8%b3%87%e8%a8%8a/'],
      ['連絡我們', '/contact/']
    ];
    menu.querySelectorAll('a').forEach((link, index) => {
      const item = canonicalLinks[index];
      if (!item) return;
      link.textContent = item[0];
      link.href = item[1];
      link.removeAttribute('target');
      link.removeAttribute('rel');
    });
    const setState = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '關閉主選單' : '開啟主選單');
      menu.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setState(!menu.classList.contains('is-open')));
    menu.addEventListener('click', event => { if (event.target.closest('a')) setState(false); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') setState(false); });
  })();
