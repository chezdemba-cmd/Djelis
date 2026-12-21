const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const posix = path.posix;

function imports(file, text) {
  if (file.endsWith('.dart')) {
    const directives = text.match(/^\s*(?:import|export|part)\s+[^;]+;/gm) || [];
    return directives.flatMap(line =>
      Array.from(line.matchAll(/['"]([^'"]+\.dart)['"]/g), match => match[1]));
  }
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const specs = [];
  function visit(node) {
    const spec = node.moduleSpecifier ??
      (ts.isCallExpression(node) && ['require', 'import'].includes(node.expression.getText(source))
        ? node.arguments[0] : null);
    if (spec && ts.isStringLiteralLike(spec)) specs.push(spec.text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return specs;
}

function check(root, mobile) {
  const graph = new Map();
  const errors = [];
  const files = fs.readdirSync(root, { recursive: true }).map(name => name.replaceAll('\\', '/'));
  const owner = file => mobile ? /^features\/([^/]+)\//.exec(file)?.[1] : /^([^/]+)\//.exec(file)?.[1];
  for (const file of files) {
    if (!file.endsWith(mobile ? '.dart' : '.ts') || file.endsWith('.spec.ts')) continue;
    const from = owner(file);
    for (const spec of imports(file, fs.readFileSync(path.join(root, file), 'utf8'))) {
      let target;
      if (spec.startsWith('.')) target = posix.join(posix.dirname(file), spec);
      else if (mobile && spec.startsWith('package:djelis_mobile/')) target = posix.normalize(spec.slice('package:djelis_mobile/'.length));
      else if (!mobile && spec.startsWith('src/')) target = posix.normalize(spec.slice(4));
      else continue;
      if (!mobile) target = target.replace(/\.ts$/, '');
      const to = owner(target);
      if (from && from === to) continue;
      const reject = () => errors.push(file + ' -> ' + spec);
      if (target.startsWith('../')) { reject(); continue; }
      if (mobile) {
        if (file.startsWith('core/') && !target.startsWith('core/')) reject();
        else if (from && !to && !target.startsWith('core/')) reject();
        else if (to && target !== 'features/' + to + '/' + to + '.dart') reject();
      } else if (to && ![to + '/' + to + '.module', 'auth/access', 'catalog/public', 'notifications/public'].includes(target)) {
        if (from || to !== 'common') reject();
      }
      if (from && to) {
        if (!graph.has(from)) graph.set(from, new Set());
        graph.get(from).add(to);
      }
    }
  }
  const done = new Set();
  function visit(name, stack) {
    if (stack.includes(name)) { errors.push([...stack, name].join(' -> ')); return; }
    if (done.has(name)) return;
    for (const next of graph.get(name) || []) visit(next, [...stack, name]);
    done.add(name);
  }
  for (const name of graph.keys()) visit(name, []);
  return errors;
}

module.exports = check;
