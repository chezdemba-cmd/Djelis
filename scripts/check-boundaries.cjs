const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '../web-app/src');
const errors = [];
const graph = new Map();
const entries = new Set(['index.js', 'data.js']);
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : /\.[cm]?[jt]sx?$/.test(full) ? [full] : [];
  });
}
function relative(file) { return path.relative(root, file).replaceAll('\\', '/'); }
function domain(file) { return /^modules\/([^/]+)\//.exec(relative(file))?.[1]; }
for (const file of walk(root)) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
  function inspect(node) {
    let spec;
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) spec = node.moduleSpecifier;
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require')) {
      spec = node.arguments[0];
      if (!spec || !ts.isStringLiteralLike(spec)) errors.push(`${relative(file)}: import dynamique non litteral interdit (frontiere non verifiable)`);
    }
    if (spec && ts.isStringLiteralLike(spec)) {
      const value = spec.text;
      if (value.startsWith('.') || value.startsWith('@/')) {
        const base = value.startsWith('@/') ? path.join(root, value.slice(2)) : path.resolve(path.dirname(file), value);
        const target = [base, base + '.js', base + '.jsx', base + '.ts', base + '.tsx', path.join(base, 'index.js')].find(p => fs.existsSync(p) && fs.statSync(p).isFile());
        if (!target) errors.push(`${relative(file)}: import introuvable ${value}`);
        else {
          const from = domain(file), to = domain(target), dest = relative(target);
          if (to && from !== to) {
            if (relative(file).startsWith('shared/')) errors.push(`${relative(file)}: shared depend du module ${to}`);
            const entry = dest.split('/').slice(2).join('/');
            if (!entries.has(entry)) errors.push(`${relative(file)}: import interne interdit ${value}`);
            if (from) { if (!graph.has(from)) graph.set(from, new Set()); graph.get(from).add(to); }
          }
          if ((from || relative(file).startsWith('shared/')) && dest.startsWith('app/')) errors.push(`${relative(file)}: dependance vers la composition app interdite`);
        }
      }
    }
    ts.forEachChild(node, inspect);
  }
  inspect(source);
}
function visit(name, chain = []) {
  if (chain.includes(name)) { errors.push(`Cycle de modules: ${[...chain, name].join(' -> ')}`); return; }
  for (const next of graph.get(name) || []) visit(next, [...chain, name]);
}
for (const name of graph.keys()) visit(name);
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log('Frontieres web: OK (imports statiques, reexports, import(), require(), cycles).');
