// Metro config: Expo's default, with Sentry's debug ids so crash reports point at the real lines of code
// (source maps are uploaded during EAS builds with the SENTRY_AUTH_TOKEN secret).
const fs = require('fs');
const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname);

// Libraries, the app's root and the start-up files run each piece of code when something first uses it, not all ~2,800
// files at the start (Dec 22, Yazan's START report: 0.76 s of black while every game, its levels and every library ran
// before NOVA could draw). React Native's own default; Expo leaves it off. `import './x'` lines (no name) still run at
// once, in order: a file that must run early is imported that way (index.js).
// The rest of the app's own files (games, menus...) run whole, with everything they import, once first asked for: the
// games are run ahead under the loading page (start/warmGames), so no part of one is left for the moment it opens.
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : /\.[jt]sx?$/.test(e.name) ? [p] : [];
});
const src = path.join(__dirname, 'src');
const lazy = [path.join(src, 'app') + path.sep, path.join(src, 'features', 'start') + path.sep];
const whole = Object.fromEntries(walk(src).filter((f) => !lazy.some((d) => f.startsWith(d))).map((f) => [f, true]));
const base = config.transformer.getTransformOptions;
config.transformer.getTransformOptions = async (...args) => {
  const o = await base(...args);
  return { ...o, transform: { ...o.transform, inlineRequires: { blockList: whole } } };
};

module.exports = config;
