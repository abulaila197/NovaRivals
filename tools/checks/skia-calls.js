#!/usr/bin/env node
/**
 * Guards against Skia calls that break only on phones (web checks can't see them). Run: node tools/checks/skia-calls.js
 * - saveLayer with bounds must go through saveLayerIn (engine/draw.ts): a plain {x, y, width, height} rectangle is
 *   freed inside React Native Skia before the layer is made (Dec 21: invisible one-use bars in Sky Tower).
 * - Picture.makeShader's tile rectangle has the same problem: it must be a real Skia.XYWHRect.
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..', 'src');
const bad = [];
const walk = (d) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(f) && !p.endsWith(path.join('engine', 'draw.ts'))) {
      fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
        if (/\.saveLayer\(\s*[^)]*,/.test(line)) bad.push(`${p}:${i + 1} saveLayer with bounds: use saveLayerIn`);
        if (/\.makeShader\([^)]*(xywh|\{\s*x:)/.test(line)) bad.push(`${p}:${i + 1} makeShader tile rect must be Skia.XYWHRect`);
      });
    }
  }
};
walk(root);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log('skia calls OK');
