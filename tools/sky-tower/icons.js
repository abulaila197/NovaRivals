// node tools/sky-tower/icons.js -> assets/helpers/spring.webp, jetpack.webp (placeholders)
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + __dirname + '/icons.html'); await p.waitForFunction('window.READY');
  for (const [id, name] of [['a', 'spring'], ['b', 'jetpack']]) {
    const url = await p.evaluate((id) => document.getElementById(id).toDataURL('image/webp', 0.92), id);
    fs.writeFileSync(__dirname + `/../../assets/helpers/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
