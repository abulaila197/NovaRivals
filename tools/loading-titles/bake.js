const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const m of ['free', 'league', 'tournament', 'race']) for (const lang of ['en', 'ar']) {
    const p = await b.newPage({ viewport: { width: 1400, height: 700 }, deviceScaleFactor: 1 });
    await p.addInitScript((l) => { localStorage.setItem('nr.lang', l); }, lang);
    await p.goto('http://localhost:8766/zz-title?m=' + m);
    await p.waitForTimeout(5000);
    await p.evaluate(() => { let e = document.getElementById('art'); while (e) { e.style.setProperty('background-color', 'transparent', 'important'); e = e.parentElement; } document.documentElement.style.background = 'transparent'; });
    await p.screenshot({ path: `/tmp/pv/ttl/${m}-${lang}.png`, omitBackground: true });
    await p.close();
  }
  await b.close();
})();
