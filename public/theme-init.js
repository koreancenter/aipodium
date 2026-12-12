(function () {
  try {
    var palettes = {
      default: { main: '#0D0F14', surface: '#11141B', editor: '#151922', elevated: '#1A1F2B', accent: '#38BDF8', text: '#F8FAFC', muted: '#94A3B8' },
      spring: { main: '#100E13', surface: '#15121B', editor: '#1A1622', elevated: '#211C2B', accent: '#F48FB1', text: '#FAF6FA', muted: '#AA9EB8' },
      summer: { main: '#0A1015', surface: '#0E161D', editor: '#131E27', elevated: '#192632', accent: '#2DD4BF', text: '#F5FAFC', muted: '#91B0BD' },
      autumn: { main: '#120F0D', surface: '#181412', editor: '#1F1A17', elevated: '#27211D', accent: '#F5B041', text: '#FAF7F4', muted: '#B0A396' },
      winter: { main: '#0C0E14', surface: '#10141D', editor: '#151A25', elevated: '#1B2230', accent: '#7DD3FC', text: '#F8FAFC', muted: '#94A4BE' }
    };
    var raw = localStorage.getItem('aipodium_preferences');
    var pref = raw ? JSON.parse(raw) : null;
    var setting = (pref && pref.seasonTheme) ? pref.seasonTheme : 'default';
    var resolved = setting;
    if (setting === 'auto') {
      var month = new Date().getMonth() + 1;
      resolved = (month >= 3 && month <= 5) ? 'spring' : (month >= 6 && month <= 8) ? 'summer' : (month >= 9 && month <= 11) ? 'autumn' : 'winter';
    }
    if (!palettes[resolved]) resolved = 'default';
    var p = palettes[resolved];
    var root = document.documentElement;
    root.dataset.season = resolved;
    root.dataset.seasonSetting = setting;
    root.style.setProperty('--bg-main', p.main);
    root.style.setProperty('--bg-surface', p.surface);
    root.style.setProperty('--bg-editor', p.editor);
    root.style.setProperty('--bg-elevated', p.elevated);
    root.style.setProperty('--accent-primary', p.accent);
    root.style.setProperty('--text-main', p.text);
    root.style.setProperty('--text-muted', p.muted);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', p.main);
  } catch (error) {
    console.warn('Unable to initialize the saved theme:', error);
  }

  document.addEventListener('load', function (event) {
    var link = event.target;
    if (link instanceof HTMLLinkElement && link.hasAttribute('data-async-font')) {
      link.media = 'all';
    }
  }, true);
})();
