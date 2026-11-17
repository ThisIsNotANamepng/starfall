// Build site/ (gitignored): the game as a static site for GitHub Pages or any static host. Usage: npm run site
// Copies index.html, src/, story/, assets/ and only the three.js files the game imports (resolved recursively) into site/vendor/three/,
// then points the importmap at them. All URLs stay relative, so it works from a sub-path.
import fs from 'node:fs'; import path from 'node:path';
const out = 'site', T = 'node_modules/three';
fs.rmSync(out, { recursive: true, force: true });
const cp = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const d of ['src', 'story', 'assets']) for (const f of walk(d)) cp(f, path.join(out, f));

const seen = new Set(), todo = ['build/three.module.js'];
for (const f of walk('src')) for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"]three\/addons\/([^'"]+)['"]/g)) todo.push('examples/jsm/' + m[1]);
while (todo.length) {
  const rel = path.normalize(todo.pop()); if (seen.has(rel)) continue;
  if (!fs.existsSync(path.join(T, rel))) throw new Error('missing three file: ' + rel);
  seen.add(rel);
  for (const m of fs.readFileSync(path.join(T, rel), 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) todo.push(path.join(path.dirname(rel), m[1]));
}
for (const rel of seen) cp(path.join(T, rel), path.join(out, 'vendor/three', rel));
cp(path.join(T, 'LICENSE'), path.join(out, 'vendor/three/LICENSE'));

const html = fs.readFileSync('index.html', 'utf8').replaceAll('./node_modules/three/', './vendor/three/');
if (html.includes('node_modules')) throw new Error('site/index.html still references node_modules');
fs.writeFileSync(path.join(out, 'index.html'), html); fs.writeFileSync(path.join(out, '.nojekyll'), '');
const files = walk(out), mb = files.reduce((s, f) => s + fs.statSync(f).size, 0) / 1048576;
console.log(`site/: ${files.length} files, ${mb.toFixed(1)} MB; three files:\n  ${[...seen].sort().join('\n  ')}`);
