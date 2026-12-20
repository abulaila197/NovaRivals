const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const g of ['sky-tower','moon-camp','meteor-slash','power-grid','star-links','crystal-rush','fuel-up','crew-route','jet-hop']) {
    const p = await b.newPage({ viewport: { width: 741, height: 741 }, deviceScaleFactor: 1 });
    await p.addInitScript(() => { localStorage.setItem('nr.lang', 'en'); });
    await p.goto('http://localhost:8766/zz-art?g=' + g);
    await p.waitForTimeout(5000);
    await p.evaluate(() => { let e = document.getElementById('art'); while (e) { e.style.setProperty('background-color', 'transparent', 'important'); e = e.parentElement; } document.documentElement.style.background = 'transparent'; });
    await p.screenshot({ path: `./out/${g}.png`, omitBackground: true, clip: { x: 0, y: 0, width: 741, height: 741 } });
    await p.close();
  }
  await b.close();
})();
