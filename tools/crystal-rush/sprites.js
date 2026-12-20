// node tools/crystal-rush/sprites.js -> assets/images/crystal/*.webp (needs playwright + python3 PIL)
// NOTE (2026-12-06): the pieces (g*, nova, pod, pod-glass, crate*, ice*) now come from flow_bake.py (Flow art).
// Run this first, then python3 tools/crystal-rush/flow_bake.py, so the Flow pieces win.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'sprites.html'));
  await p.waitForFunction('window.READY');
  const out = await p.evaluate('window.OUT');
  await b.close();
  const tmp = fs.mkdtempSync('/tmp/crystal-');
  const dir = path.join(__dirname, '../../assets/images/crystal');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, url] of Object.entries(out)) fs.writeFileSync(path.join(tmp, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  execFileSync('python3', ['-c', `
import glob,os
from PIL import Image
for f in glob.glob(${JSON.stringify(tmp)}+'/*.png'):
    Image.open(f).save(os.path.join(${JSON.stringify(dir)}, os.path.basename(f)[:-4]+'.webp'),'WEBP',quality=88,method=6)
`]);
  console.log(Object.keys(out).length, 'sprites');
})();
