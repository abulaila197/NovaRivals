/**
 * UI-thread check for worklets (Yazan 2026-12-13: two native crashes, likely a worklet calling a plain function).
 * Builds an entry file with the app's real Babel setup (babel-preset-expo + the worklets plugin, Android), then runs
 * its exported worklet the way the UI runtime does: from the worklet's own code string, in an empty context, with only
 * what its closure carries. A plain (non-worklet) function reached from there throws, like on a phone, and the check
 * names it. Usage: node tools/worklets/uicheck.js <entry.ts> <exportName> [args as JSON]
 */
const path = require('path');
const vm = require('vm');
const babel = require('@babel/core');
const ROOT = path.resolve(__dirname, '../..');
const esbuild = require(process.env.ESBUILD || 'esbuild');
const [entry, name, argsJson] = process.argv.slice(2);
const STUB = path.join(__dirname, 'stub.js');

const babelPlugin = {
  name: 'babel-worklets',
  setup(b) {
    b.onResolve({ filter: /^@\// }, (a) => ({ path: require.resolve(path.join(ROOT, 'src', a.path.slice(2)), { paths: [ROOT] }).replace(/\.js$/, ''), namespace: 'file' }));
    b.onResolve({ filter: /^(react|react-native|react-native-reanimated|react-native-worklets|@shopify\/react-native-skia|expo-.*|@react-native.*|react-native-.*)$/ }, () => ({ path: STUB }));
    b.onLoad({ filter: /\.(ts|tsx)$/ }, async (a) => {
      const r = await babel.transformFileAsync(a.path, { presets: ['babel-preset-expo'], caller: { name: 'metro', platform: 'android', isDev: false, bundler: 'metro' }, babelrc: false, configFile: false, filename: a.path });
      return { contents: r.code, loader: 'js', resolveDir: path.dirname(a.path) };
    });
  },
};

function resolveTs(p) { for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) { try { require('fs').statSync(p + ext).isFile(); return p + ext; } catch {} } return p; }

(async () => {
  const out = path.join(require('os').tmpdir(), 'uicheck-bundle.js');
  await esbuild.build({
    entryPoints: [path.resolve(entry)], bundle: true, platform: 'node', outfile: out, logLevel: 'error', format: 'cjs',
    loader: { '.webp': 'empty', '.png': 'empty', '.ttf': 'empty', '.wav': 'empty', '.jpg': 'empty' },
    plugins: [{ name: 'ts-resolve', setup(b) { b.onResolve({ filter: /^@\// }, (a) => ({ path: resolveTs(path.join(ROOT, 'src', a.path.slice(2))) })); } }, babelPlugin],
  });
  const mod = require(out);
  const fn = mod[name];
  if (!fn || !fn.__initData) throw new Error(`${name} is not a worklet`);
  // the UI runtime: an empty context with the language's own globals only
  const ctx = vm.createContext({ console, Math, Map, Set, Array, Object, Number, String, Boolean, Symbol, JSON, Error, TypeError, RangeError, Infinity, NaN, isNaN, isFinite, parseInt, parseFloat, Reflect, Float32Array, Float64Array, Int32Array, Uint8Array, Date });
  vm.runInContext('globalThis.global = globalThis;', ctx);
  const memo = new Map();
  const problems = new Set();
  const toUI = (v, where) => {
    if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return v;
    if (memo.has(v)) return memo.get(v);
    if (typeof v === 'function') {
      const cf = Object.keys(v).find((k) => k.endsWith('__classFactory'));
      if (cf) { const f = toUI(v[cf], where); const C = f(); memo.set(v, C); return C; }
      if (!v.__initData) {
        const label = `${where} -> ${v.name || 'anonymous'}`;
        const thrower = function () { problems.add(label); throw new Error(`plain function called on the UI thread: ${label}`); };
        memo.set(v, thrower);
        return thrower;
      }
      const self = { __closure: {} };
      const raw = vm.runInContext(`(${v.__initData.code})`, ctx);
      const w = function (...a) { return raw.apply(self, a); };
      self._recur = w;
      memo.set(v, w);
      const nm = (v.__initData.code.match(/^function (\w+)/) || [])[1] || 'worklet';
      for (const [k, c] of Object.entries(v.__closure || {})) self.__closure[k] = toUI(c, `${nm}.${k}`);
      return w;
    }
    if (Array.isArray(v)) { const a = []; memo.set(v, a); v.forEach((x, i) => { a[i] = toUI(x, where); }); return a; }
    if (v instanceof Map || v instanceof Set) return v;
    const o = {}; memo.set(v, o);
    for (const [k, x] of Object.entries(v)) o[k] = toUI(x, `${where}.${k}`);
    return o;
  };
  const ui = toUI(fn, name);
  const t0 = Date.now();
  try {
    const res = ui(...(argsJson ? JSON.parse(argsJson) : []));
    console.log('OK', JSON.stringify(res), `${Date.now() - t0} ms`);
  } catch (e) {
    console.log('FAIL', e.message);
    console.log(e.stack.split('\n').slice(0, 6).join('\n'));
    process.exitCode = 1;
  }
  if (problems.size) { console.log('plain functions reached:', [...problems].join('; ')); process.exitCode = 1; }
})();
