// Nova Rivals site: language (Arabic for Arabic browsers, ?lang=en|ar wins), store and social links.
var NR = (function () {
  var q = new URLSearchParams(location.search);
  var lang = q.get('lang') || ((navigator.language || '').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en');
  if (lang !== 'ar') lang = 'en';
  document.documentElement.lang = lang;
  document.body.dir = lang === 'ar' ? 'rtl' : 'ltr';
  var PLAY = 'https://play.google.com/store/apps/details?id=com.novagames.novarivals';
  // fill in the App Store link once the app has its App Store page; until then the iPhone button is hidden
  var APPSTORE = '';
  var SOCIAL = [
    ['https://www.youtube.com/@nova_verse4', '#E5362E', '<rect x="2" y="5" width="20" height="14" rx="4.5" fill="#fff"/><path d="M10 8.8 15.6 12 10 15.2z" fill="#E5362E"/>'],
    ['https://www.tiktok.com/@nova_verse9', '#1E1A1A', '<path d="M13.4 3h3c.3 2.1 1.7 3.6 3.8 3.8v3c-1.4 0-2.7-.4-3.8-1.1v6.4a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.1a2.5 2.5 0 1 0 1.7 2.4z" fill="#fff"/>'],
    ['https://www.instagram.com/nova_verse4', '#D6457A', '<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5.2" stroke="#fff" stroke-width="2.2" fill="none"/><circle cx="12" cy="12" r="4" stroke="#fff" stroke-width="2.2" fill="none"/><circle cx="17.2" cy="6.8" r="1.3" fill="#fff"/>'],
    ['https://www.facebook.com/share/19dfKYrn9e/', '#3A68C9', '<path d="M13.6 21v-7.2h2.5l.4-3h-2.9V9c0-.9.3-1.5 1.5-1.5h1.6V4.8c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H8.1v3h2.5V21z" fill="#fff"/>']
  ];
  function el(id) { return document.getElementById(id); }
  function text(map) { document.querySelectorAll('[data-t]').forEach(function (n) { var v = map[lang][n.getAttribute('data-t')]; if (v != null) n.textContent = v; }); }
  function socials(id) {
    var box = el(id); if (!box) return;
    box.innerHTML = SOCIAL.map(function (s) { return '<a href="' + s[0] + '" style="background:' + s[1] + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24">' + s[2] + '</svg></a>'; }).join('');
  }
  function stores() {
    var g = el('play'); if (g) g.href = PLAY;
    var a = el('appstore'); if (a) { if (APPSTORE) a.href = APPSTORE; else a.style.display = 'none'; }
  }
  function switcher() {
    var s = el('lang'); if (!s) return;
    var other = lang === 'ar' ? 'en' : 'ar';
    var u = new URLSearchParams(location.search); u.set('lang', other);
    s.href = location.pathname + '?' + u.toString();
    s.textContent = other === 'ar' ? 'عربي' : 'English';
  }
  // the games, in the app's order (Yazan 2026-12-03)
  var GAMES = [['moon-camp', 'Moon Camp', 'مخيم القمر'], ['meteor-slash', 'Meteor Slash', 'قطع النيازك'], ['power-grid', 'Power Grid', 'شبكة الطاقة'], ['sky-tower', 'Sky Tower', 'برج السحاب'], ['jet-hop', 'Jet Hop', 'قفزة النفّاث'], ['star-links', 'Star Links', 'رابط النجوم'], ['crystal-rush', 'Crystal Rush', 'عالم الكريستال'], ['fuel-up', 'Fuel Up', 'وقود الصاروخ'], ['crew-route', 'Crew Route', 'رحلة الطاقم']];
  function games(id) {
    var box = el(id); if (!box) return;
    box.innerHTML = GAMES.map(function (g) { return '<div class="game"><img src="/img/games/' + g[0] + '.webp" alt="" loading="lazy"><span>' + (lang === 'ar' ? g[2] : g[1]) + '</span></div>'; }).join('');
  }
  return { lang: lang, games: games, GAMES: GAMES, q: q, PLAY: PLAY, APPSTORE: APPSTORE, el: el, text: text, socials: socials, stores: stores, switcher: switcher };
})();
