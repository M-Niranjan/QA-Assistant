(function () {
  try {
    var raw = window.localStorage.getItem('hardwareiq-preferences');
    var parsed = raw ? JSON.parse(raw) : null;
    var state = parsed && parsed.state ? parsed.state : parsed;
    var theme = state && state.theme ? state.theme : 'dark';
    var accent = state && state.accentColor ? state.accentColor : 'theme';
    var resolved = theme;
    if (theme === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    var isLight = resolved === 'light';
    var root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(isLight ? 'light' : 'dark');
    root.setAttribute('data-theme', isLight ? 'pearl' : 'obsidian');
    root.setAttribute('data-accent', accent);
    root.style.colorScheme = isLight ? 'light' : 'dark';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isLight ? '#FFFFFF' : '#0A0A0A');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
    document.documentElement.setAttribute('data-theme', 'obsidian');
  }
})();
