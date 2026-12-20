/**
 * Whole-app worklet check (Yazan 2026-12-13: two crashes closed the app; the likely cause is a worklet calling a plain
 * function, which throws on the UI thread and takes the app down). Reads every file in src, finds every worklet
 * (functions with 'worklet', Reanimated hook callbacks, gesture callbacks, scheduleOnUI / runOnUI targets, worklet
 * classes) and every function it calls by name. A call to a plain function (declared in the app without 'worklet'),
 * or a call made by a top-level worklet to something declared BELOW it in its file (its closure is taken when the
 * module runs, so that name is still empty), is reported with file and line.
 *
 * Usage: node tools/worklets/wkcheck.js [src dir]   (exit code 1 when something is found)
 */
const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOT = path.resolve(__dirname, '../..');
const SRC = path.resolve(process.argv[2] || path.join(ROOT, 'src'));
const HOOKS = new Set(['useAnimatedStyle', 'useAnimatedProps', 'useDerivedValue', 'useAnimatedReaction', 'useFrameCallback', 'useAnimatedScrollHandler', 'useAnimatedGestureHandler', 'runOnUI', 'scheduleOnUI', 'executeOnUIRuntimeSync', 'runOnUISync']);
const GESTURE = /^on(Begin|Start|Update|Change|End|Finalize|TouchesDown|TouchesMove|TouchesUp|TouchesCancelled)$/;
/** callbacks of these run on the UI thread when the animation ends */
const ANIM = new Set(['withTiming', 'withSpring', 'withDecay', 'withRepeat', 'withSequence', 'withDelay']);
/** functions the worklets runtime gives a worklet anyway, or that are worklets in the libraries */
const SAFE = new Set(['scheduleOnRN', 'runOnJS', 'interpolate', 'interpolateColor', 'withTiming', 'withSpring', 'withDecay', 'withRepeat', 'withSequence', 'withDelay', 'cancelAnimation', 'measure', 'scrollTo', 'Extrapolation', 'clamp', 'processColor']);

const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(f) && !/\.d\.ts$/.test(f)) files.push(p); } })(SRC);

const parsed = new Map();
function parse(file) {
  if (parsed.has(file)) return parsed.get(file);
  const code = fs.readFileSync(file, 'utf8');
  const ast = parser.parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx', 'classProperties'] });
  parsed.set(file, ast);
  return ast;
}
function resolveImport(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(ROOT, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) { const p = base + ext; if (fs.existsSync(p) && fs.statSync(p).isFile()) return p; }
  return null;
}
const hasDirective = (fn) => !!fn.body && fn.body.type === 'BlockStatement' && fn.body.directives.some((d) => d.value.value === 'worklet');
const isWorkletClass = (cls) => cls.body.body.some((m) => m.type === 'ClassProperty' && m.key.name === '__workletClass');

/** what a name declared at the top of a module is: 'worklet', 'plain' (a function that is not one), 'class-w', or 'value' */
const exportCache = new Map();
function kindOfDecl(node) {
  if (!node) return 'value';
  if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') return hasDirective(node) ? 'worklet' : 'plain';
  if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') return isWorkletClass(node) ? 'class-w' : 'class';
  if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression') return kindOfDecl(node.expression);
  return 'value';
}
function exportedKind(file, name, depth = 0) {
  const key = file + '#' + name;
  if (exportCache.has(key)) return exportCache.get(key);
  exportCache.set(key, 'value');
  let res = 'value';
  const ast = parse(file);
  for (const st of ast.program.body) {
    if (st.type === 'ExportNamedDeclaration' && st.declaration) {
      const d = st.declaration;
      if ((d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && d.id?.name === name) res = kindOfDecl(d);
      if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id.name === name) res = kindOfDecl(v.init);
    }
    if (st.type === 'ExportNamedDeclaration' && !st.declaration && st.source && depth < 5) {
      for (const s of st.specifiers) if (s.exported.name === name) { const f = resolveImport(file, st.source.value); if (f) res = exportedKind(f, s.local.name, depth + 1); }
    }
    if (st.type === 'ExportNamedDeclaration' && !st.declaration && !st.source) {
      for (const s of st.specifiers) if (s.exported.name === name) res = localKind(ast, file, s.local.name, depth);
    }
  }
  exportCache.set(key, res);
  return res;
}
function exportedInit(file, name) {
  const ast = parse(file);
  for (const st of ast.program.body) {
    const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
    if (d && d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id.name === name) return v.init;
  }
  return null;
}
function localKind(ast, file, name, depth) {
  for (const st of ast.program.body) {
    if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id?.name === name) return kindOfDecl(st);
    if (st.type === 'VariableDeclaration') for (const v of st.declarations) if (v.id.name === name) return kindOfDecl(v.init);
    if (st.type === 'ImportDeclaration' && depth < 5) for (const s of st.specifiers) if (s.local.name === name && s.type === 'ImportSpecifier') { const f = resolveImport(file, st.source.value); return f ? exportedKind(f, s.imported.name, depth + 1) : 'lib'; }
  }
  return 'value';
}

const problems = [];
const maybes = [];
let worklets = 0;
for (const file of files) {
  const ast = parse(file);
  const rel = path.relative(ROOT, file);
  /** is this function a worklet (by directive, by where it is passed, or as a worklet class method)? */
  const isWorklet = (p) => {
    const n = p.node;
    if (hasDirective(n)) return true;
    const par = p.parentPath;
    if (par.isClassMethod() || par.isClassPrivateMethod()) return false;
    if (p.parentPath.isClassMethod?.()) return false;
    if (par.isCallExpression() && par.node.arguments.includes(n)) {
      const c = par.node.callee;
      const nm = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && c.property.type === 'Identifier' ? c.property.name : '';
      if (HOOKS.has(nm)) return true;
      if (c.type === 'MemberExpression' && GESTURE.test(nm)) return true;
      if (ANIM.has(nm) && par.node.arguments.indexOf(n) >= 1 && nm !== 'withRepeat' && nm !== 'withSequence') return true;
    }
    // methods of a worklet class
    const cls = p.findParent((q) => q.isClassDeclaration() || q.isClassExpression());
    if (cls && isWorkletClass(cls.node) && (p.parentPath.isClassBody() || p.isClassMethod())) return true;
    return false;
  };
  traverse(ast, {
    'FunctionDeclaration|FunctionExpression|ArrowFunctionExpression|ClassMethod'(p) {
      if (!isWorklet(p)) return;
      // nested inside another worklet: its parent covers it
      if (p.findParent((q) => (q.isFunction() || q.isClassMethod()) && q !== p && isWorklet(q))) return;
      worklets++;
      const top = p.parentPath.isProgram() || (p.parentPath.isVariableDeclarator() && p.parentPath.parentPath.parentPath.isProgram()) || (p.parentPath.isExportNamedDeclaration());
      const myStart = (p.isFunctionDeclaration() ? p.node : p.parentPath.isVariableDeclarator() ? p.parentPath.parentPath.node : p.node).start;
      const cls = p.findParent((q) => q.isClassDeclaration() || q.isClassExpression());
      const clsTop = cls && (cls.parentPath.isProgram() || cls.parentPath.isExportNamedDeclaration()) ? cls.node.start : null;
      p.traverse({
        CallExpression(c) {
          const callee = c.node.callee;
          // obj.fn() where obj is an object written in the app (module level): is fn a worklet?
          if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.property.type === 'Identifier' && !callee.computed) {
            const b = c.scope.getBinding(callee.object.name);
            if (!b || b.path.findParent((q) => q === p)) return;
            let init = null;
            const bp = b.path;
            if (bp.isImportSpecifier()) { const f = resolveImport(file, bp.parentPath.node.source.value); if (f) init = exportedInit(f, bp.node.imported.name); }
            else if (bp.isVariableDeclarator() && b.scope.block.type === 'Program') init = bp.node.init;
            while (init && (init.type === 'TSAsExpression' || init.type === 'TSSatisfiesExpression')) init = init.expression;
            if (init && init.type === 'ObjectExpression') {
              const prop = init.properties.find((q) => (q.type === 'ObjectProperty' || q.type === 'ObjectMethod') && q.key && (q.key.name === callee.property.name || q.key.value === callee.property.name));
              if (prop) {
                const k = prop.type === 'ObjectMethod' ? (hasDirective(prop) ? 'worklet' : 'plain') : kindOfDecl(prop.value);
                if (k === 'plain') problems.push(`${rel}:${c.node.loc.start.line} worklet calls plain function ${callee.object.name}.${callee.property.name}()`);
              }
            }
            return;
          }
          if (callee.type !== 'Identifier') return;
          const name = callee.name;
          if (SAFE.has(name)) return;
          const b = c.scope.getBinding(name);
          if (!b) return; // a global (Math etc are members; plain globals like parseInt are fine)
          // declared inside this worklet: part of its code
          if (b.path.findParent((q) => q === p) || b.path === p) return;
          let kind;
          const bp = b.path;
          if (bp.isImportSpecifier()) {
            const src = bp.parentPath.node.source.value;
            const f = resolveImport(file, src);
            kind = f ? exportedKind(f, bp.node.imported.name) : 'lib';
          } else if (bp.isImportDefaultSpecifier() || bp.isImportNamespaceSpecifier()) kind = 'lib';
          else if (bp.isFunctionDeclaration() || bp.isClassDeclaration()) kind = kindOfDecl(bp.node);
          else if (bp.isVariableDeclarator()) kind = kindOfDecl(bp.node.init);
          else kind = b.kind === 'param' ? 'param' : 'value';
          const line = c.node.loc.start.line;
          // a function handed in from outside (a prop, a parameter, a hook result): fine only if it is a worklet itself
          if ((kind === 'param' || (kind === 'value' && b.scope.block.type !== 'Program')) && process.env.MAYBE) maybes.push(`${rel}:${line} worklet calls ${name}() handed in from outside (check it is a worklet)`);
          if (kind === 'plain') problems.push(`${rel}:${line} worklet calls plain function ${name}()`);
          // a module-level worklet takes its closure when the module runs: the name must be declared above it
          const at = clsTop ?? (top ? myStart : null);
          if (at !== null && b.scope.block.type === 'Program' && !bp.isImportSpecifier() && !bp.isImportDefaultSpecifier() && !bp.isImportNamespaceSpecifier()) {
            const declStart = (bp.isVariableDeclarator() ? bp.parentPath.node : bp.node).start;
            if (declStart > at && kind !== 'value') problems.push(`${rel}:${line} module-level worklet uses ${name}() declared below it`);
          }
        },
        NewExpression(c) {
          const callee = c.node.callee;
          if (callee.type !== 'Identifier') return;
          const b = c.scope.getBinding(callee.name);
          if (!b || b.path.findParent((q) => q === p)) return;
          const bp = b.path;
          let kind = 'value';
          if (bp.isImportSpecifier()) { const f = resolveImport(file, bp.parentPath.node.source.value); kind = f ? exportedKind(f, bp.node.imported.name) : 'lib'; }
          else if (bp.isClassDeclaration()) kind = kindOfDecl(bp.node);
          if (kind === 'class') problems.push(`${rel}:${c.node.loc.start.line} worklet makes a plain class new ${callee.name}()`);
        },
      });
    },
  });
}
const uniq = [...new Set(problems)];
console.log(`${files.length} files, ${worklets} worklets checked`);
for (const p of uniq) console.log('  ' + p);
for (const p of [...new Set(maybes)]) console.log('  ? ' + p);
console.log(uniq.length ? `${uniq.length} problem(s)` : 'OK: no worklet calls a plain function');
process.exit(uniq.length ? 1 : 0);
