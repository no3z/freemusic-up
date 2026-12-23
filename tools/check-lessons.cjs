// Run with node tools/check-lessons.cjs. Verifies that every lesson can be drawn, played and linked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const f of ['music.js', 'tab.js', 'lessons.js']) (0, eval)(file(f));
const { Music: M, Lessons: L, Tab } = globalThis;
const styles = new Set([...file('sound.js').matchAll(/^  (\w+): \{ label:/gm)].map(m => m[1]));
const urls = file('data.js');
assert.equal(new Set(L.LESSONS.map(l => l.id)).size, L.LESSONS.length);
const bars = text => text.split(/\s+/).filter(Boolean).map(t => { const [n, b] = t.split(':'); assert(M.chord(n), n); return +(b || 4); });
for (const l of L.LESSONS) {
  assert(L.UNITS.some(u => u.id === l.unit), l.id);
  for (const k of ['title', 'why', 'idea', 'use']) assert(l[k], l.id + ' ' + k);
  assert.equal(l.steps.length, 3, l.id);
  assert.equal(L.UNITS.find(u => u.id === l.unit).inst, l.inst, l.id);
  for (const s of l.steps) if (s.tab) {
    const tab = Tab.parse({ inst: l.inst || 'guitar', ...s });
    tab.bars.forEach((bar, i) => assert.equal(bar.reduce((n, e) => n + e.dur, 0), s.grid * 4, `${l.id} bar ${i + 1}: ${s.tab}`));
    if (s.bars) assert.equal(bars(s.bars).reduce((a, b) => a + b, 0), tab.bars.length * 4, l.id);
    if (process.argv.includes('--print')) console.log(l.id.padEnd(9), tab.bars.map(b => b.map(e => e.notes.map(n => (n.midi === null ? 'x' : M.SHARPS[M.mod(n.midi)])).join('+') || '-').join(' ')).join(' | '), `[${s.bars}]`);
    // The first note of every bar, if any, is the root of its chord.
    s.bars.split(' ').filter(Boolean).forEach((c, i) => { const n = tab.bars[i][0].notes[0]; if (n) assert.equal(M.mod(n.midi), M.chord(c).pc, `${l.id} root of ${c}`); });
  }
  if (l.see.neck?.bass) for (const [string, fret, text] of l.see.neck.notes) if (/^[A-G]/.test(text)) assert.equal(M.pretty(M.SHARPS[M.mod(M.BASS[string] + fret)]), text, l.id);
  for (const s of l.steps) { assert(styles.has(s.style), l.id + ' ' + s.style); assert.equal(bars(s.bars).reduce((a, b) => a + b, 0) % 4, 0, l.id); assert(s.bpm >= 40 && s.bpm <= 200); }
  if (l.target) assert(l.target >= l.steps[2].bpm || l.id === 'onedrop', l.id + ' target');
  assert(l.check.options[l.check.answer], l.id);
  for (const c of [...(l.see.chords || []), ...(l.see.jobs || [])]) assert(M.guitar(M.chord(c), l.see.near), c);
  for (const c of l.see.triads || []) assert(M.triad(M.chord(c), l.see.near), c);
  if (l.see.pattern) assert([8, 16].includes(l.see.pattern.length), l.id + ' pattern');
  for (const v of l.videos) assert(urls.includes(v), l.id + ' ' + v);
  if (l.link) { const [page, hash] = l.link[0].split('#'); assert(fs.existsSync(path.join(__dirname, '..', page)), page); if (hash && /^(guitar|theory|reggae|songwriting|melodies)/.test(page)) assert(file(page).includes(`id="${hash}"`), l.link[0]); }
}
for (const w of L.WARMUPS) if (!w.counter) { assert(styles.has(w.style)); bars(w.bars); }
// Facts the lessons state in words
const at = (string, fret) => M.SHARPS[M.mod(M.TUNING[string] + fret)];
assert.equal(at(1, 7), 'E'); assert.equal(at(2, 1), 'D#'); assert.equal(at(3, 7), 'D'); assert.equal(at(3, 9), 'E'); assert.equal(at(4, 5), 'E'); assert.equal(at(3, 5), 'C'); assert.equal(at(2, 7), 'A');
assert.equal(M.TUNING[1] + 7, M.TUNING[0] + 12);
for (const [c, third] of [['Am', 'C'], ['F', 'A'], ['C', 'E'], ['G', 'B']]) assert.equal(M.chord(c).tones[1], third);
assert.equal(M.guitar(M.chord('A'), 5).frets[0], 5); assert.equal(M.guitar(M.chord('D'), 5).frets[1], 5); assert.equal(M.guitar(M.chord('E'), 5).frets[1], 7);
assert.equal(M.guitar(M.chord('E9'), 6).frets[1], 7);
assert.equal(L.LESSONS.filter(l => l.inst === 'bass').length, 8);
assert(L.WARMUPS.some(w => w.inst === 'bass'));
assert.equal(M.mod(M.BASS[1] + 5), M.pc('D')); assert.equal(M.mod(M.BASS[1] + 2), M.pc('B'));
console.log(L.LESSONS.length, 'lessons checked');
