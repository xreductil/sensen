if (window.location.pathname.endsWith('/admin/signup')) {
      window.history.replaceState(null, '', `${window.location.pathname}.html${window.location.search}${window.location.hash}`);
    }
