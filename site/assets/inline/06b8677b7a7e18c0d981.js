if (window.location.pathname.endsWith('/admin/signin')) {
      window.history.replaceState(null, '', `${window.location.pathname}.html${window.location.search}${window.location.hash}`);
    }
