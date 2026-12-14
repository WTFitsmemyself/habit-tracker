(function(){
  try{
    var m = JSON.parse(localStorage.getItem('ht:meta:v1') || '{}');
    var pref = m.theme || 'system';
    var resolved = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : pref;
    document.documentElement.setAttribute('data-theme', resolved);
    var accent = (typeof m.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(m.accentColor)) ? m.accentColor : '#007AFF';
    document.documentElement.style.setProperty('--blue', accent);
  } catch(e){}
})();