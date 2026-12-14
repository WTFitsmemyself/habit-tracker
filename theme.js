(function(){
  try{
    var m = JSON.parse(localStorage.getItem('ht:meta:v1') || '{}');
    var pref = m.theme || 'system';
    var resolved = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : pref;
    document.documentElement.setAttribute('data-theme', resolved);
    /* Only set --blue if the user explicitly chose a non-default accent.
       An empty / #007AFF accent falls through to CSS defaults:
         light: --blue #007AFF
         dark:  --blue #0A84FF
       That's what makes dark mode use the right blue. */
    if (typeof m.accentColor === 'string'
        && /^#[0-9A-Fa-f]{6}$/.test(m.accentColor)
        && m.accentColor.toLowerCase() !== '#007aff') {
      document.documentElement.style.setProperty('--blue', m.accentColor);
    }
  } catch(e){}
})();