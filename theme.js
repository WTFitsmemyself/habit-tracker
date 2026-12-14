(function(){
  function buildThemeCSS(theme){
    var css = [];
    ['light','dark'].forEach(function(mode){
      var p = theme[mode]; if (!p) return;
      var rules = [];
      ['bg','card','text','muted','blue','green','orange','red',
       'sep','fill','tabbar-bg'].forEach(function(k){
        if (p[k]) rules.push('--' + k + ':' + p[k] + ';');
      });
      if (p.gradColors && p.gradColors.length >= 2) {
        var stops = p.gradColors.map(function(c, i){
          return c + ' ' + Math.round(i * 100 / (p.gradColors.length - 1)) + '%';
        }).join(',');
        rules.push('--grad:linear-gradient(135deg,' + stops + ');');
      }
      if (rules.length) {
        css.push(':root' + (mode === 'dark' ? '[data-theme="dark"]' : '[data-theme="light"]') + '{' + rules.join('') + '}');
      }
    });
    return css.join('\n');
  }

  try{
    var m = JSON.parse(localStorage.getItem('ht:meta:v1') || '{}');
    var pref = m.theme || 'system';
    var resolved = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : pref;
    document.documentElement.setAttribute('data-theme', resolved);

    var preset = m.themePreset || 'default';
    if (preset === 'default') {
      if (typeof m.accentColor === 'string'
          && /^#[0-9A-Fa-f]{6}$/.test(m.accentColor)
          && m.accentColor.toLowerCase() !== '#007aff') {
        document.documentElement.style.setProperty('--blue', m.accentColor);
      }
    } else {
      var theme = null;
      if (preset === 'custom' && m.customTheme) theme = m.customTheme;
      else if (window.HABIT_THEMES && window.HABIT_THEMES[preset]) theme = window.HABIT_THEMES[preset];
      if (theme) {
        var style = document.createElement('style');
        style.id = 'theme-override';
        style.textContent = buildThemeCSS(theme);
        document.head.appendChild(style);
      }
    }
  } catch(e){}
})();