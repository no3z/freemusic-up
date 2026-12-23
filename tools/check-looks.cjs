// Run with node tools/check-looks.cjs. Every style must be complete and readable, in light and in dark.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = file('looks.css'), shell = file('shell.css');
const ids = [...file('theme.js').match(/const LOOKS = (\[\[.*?\]\]);/)[1].matchAll(/\['(\w+)', '[A-Z]/g)].map(m => m[1]);
const vars = text => Object.fromEntries([...text.matchAll(/--([\w-]+): (#[0-9a-f]{3,6})\b/g)].map(m => [m[1], m[2].length === 4 ? '#' + [...m[2].slice(1)].map(c => c + c).join('') : m[2]]));
const block = (text, start) => { const at = text.indexOf(start); assert(at >= 0, start); return vars(text.slice(at, text.indexOf('}', at))); };
const lum = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const base = block(shell, ':root {'), night = block(shell, '[data-theme="dark"] {');
let pairs = 0;
for (const id of ids) {
  const day = { ...base, ...block(css, `\n[data-look="${id}"] {`) }, dark = { ...day, ...night, ...block(css, `[data-theme="dark"][data-look="${id}"] {`) };
  for (const [name, v] of [['light', day], ['dark', dark]]) {
    const need = (a, b, min) => { pairs++; const r = ratio(v[a], v[b]); assert(r >= min, `${id} ${name}: ${a} on ${b} is ${r.toFixed(2)}, needs ${min}`); };
    for (const back of ['bg', 'panel', 'sunk']) { need('fg', back, 7); need('soft', back, 4.5); need('link', back, 4.5); }
    for (const c of ['sun', 'coral', 'teal', 'blue', 'pink', 'violet', 'steel']) need('ink', c, 4.5);
  }
}
// A lost brace switches off every rule after it without a word.
for (const f of fs.readdirSync(path.join(__dirname, '..')).filter(f => f.endsWith('.css'))) {
  let depth = 0;
  for (const c of file(f).replace(/\/\*[\s\S]*?\*\//g, '')) { depth += c === '{' ? 1 : c === '}' ? -1 : 0; assert(depth >= 0 && depth < 4, f + ': braces'); }
  assert.equal(depth, 0, f + ': a brace is missing');
}
console.log(ids.length, 'styles,', pairs, 'colour pairs readable');
