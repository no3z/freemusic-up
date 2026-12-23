// Run with node tools/check-tricks.cjs. Verifies that every trick can be drawn, played and moved.
// Add --print to see the notes of each lick.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const f of ['music.js', 'tab.js', 'tricks-data.js']) (0, eval)(file(f));
const { Music: M, Tab, Tricks: T } = globalThis;
const styles = new Set([...file('sound.js').matchAll(/^  (\w+): \{ label:/gm)].map(m => m[1]));
const swung = new Set([...file('sound.js').matchAll(/^  (\w+): \{ label:.*swing8/gm)].map(m => m[1]));
const topics = new Set(T.TOPICS.map(t => t.id));
assert.equal(new Set(T.TRICKS.map(t => t.id)).size, T.TRICKS.length);
const PENT = { minor: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] };
let moved = 0;
for (const t of T.TRICKS) {
  assert(t.title && t.why && t.twist && t.how.length >= 2, t.id);
  assert([1, 2, 3].includes(t.level) && ['guitar', 'bass'].includes(t.inst), t.id);
  for (const k of t.topics) assert(topics.has(k), t.id + ' ' + k);
  if (t.link) { const [page, hash] = t.link[0].split('#'); assert(file(page)); if (hash && page === 'tricks.html') assert(T.byId(hash)); else if (hash) assert(file(page).includes(`id="${hash}"`), t.link[0]); }
  if (!t.tab) continue;
  assert(styles.has(t.style), t.id);
  const tab = Tab.parse(t);
  tab.bars.forEach((bar, i) => assert.equal(bar.reduce((s, e) => s + e.dur, 0), t.grid * 4, `${t.id} bar ${i + 1}`));
  // Swung grooves need triplets, or notes on the beat only.
  if (swung.has(t.style)) assert(t.grid === 3 || tab.events.every(e => e.start % t.grid === 0), t.id + ' swing');
  const beats = t.bars.split(/\s+/).filter(Boolean).map(x => { const [n, b] = x.split(':'); assert(M.chord(n), n); return +(b || 4); }).reduce((a, b) => a + b, 0);
  if (beats) assert.equal(beats, tab.bars.length * 4, t.id + ' backing');
  for (const e of tab.events) {
    assert.equal(new Set(e.notes.map(n => n.string)).size, e.notes.length, t.id);
    const pressed = e.notes.filter(n => n.fret && n.kind === '').map(n => n.fret);
    if (pressed.length > 1) assert(Math.max(...pressed) - Math.min(...pressed) <= 4, t.id + ' stretch');
    for (const n of e.notes) for (const o of n.ops) if ('bB'.includes(o.op)) assert(o.to > n.fret && o.to - n.fret <= 3, t.id + ' bend');
  }
  const notes = tab.events.flatMap(e => e.notes.flatMap(Tab.pitches));
  assert(notes.every(Number.isFinite), t.id);
  if (process.argv.includes('--print')) console.log(t.id.padEnd(18), (t.key || ['-']).join(' ').padEnd(8), tab.bars.map(bar => bar.map(e => e.notes.map(n => Tab.pitches(n).map(p => M.SHARPS[M.mod(Math.round(p))] + (p % 1 ? '+' : '')).join('>') || 'x').join('+') || '-').join(' ')).join(' | '), ' [' + t.bars + ']');
  // In every other key the lick keeps its intervals and its chords keep their quality.
  if (Tab.movable(t)) for (const tonic of M.FLATS) {
    const shift = Tab.shiftFor(t, tonic);
    if (shift === null) continue;
    assert.equal(M.mod(M.pc(t.key[0]) + shift), M.pc(tonic));
    Tab.parse(t, shift).events.forEach((e, i) => e.notes.forEach((n, k) => { const o = tab.events[i].notes[k]; if (o.midi !== null) assert.equal(n.midi, o.midi + shift, t.id); assert(n.fret === null || n.fret >= 1, t.id); }));
    const a = M.parseList(t.bars.replace(/:\d/g, '')).chords, c = M.parseList(Tab.moveBars(t.bars, t.key[0], tonic).replace(/:\d/g, '')).chords;
    a.forEach((x, i) => { assert.equal(c[i].q, x.q); assert.equal(M.mod(c[i].pc - x.pc), M.mod(shift), t.id + ' ' + tonic); });
    moved++;
  }
  // The pitch curve ends where the notation says.
  for (const e of tab.events) for (const n of e.notes) { const c = Tab.curve(n, 1, t.inst); if (c) { for (let i = 1; i < c.length; i++) assert(c[i][0] >= c[i - 1][0] - 1e-9, t.id + ' curve order'); if (n.ops.length && !n.flags.includes('~')) assert.equal(c.at(-1)[1], n.ops.at(-1).to - n.fret); } }
}
// Same notes that the text promises
const midi = (string, fret) => M.TUNING[6 - string] + fret, bass = (s, f) => Tab.TUNINGS.bass[4 - s] + f;
assert.equal(midi(3, 9), midi(2, 5)); assert.equal(midi(3, 14), midi(2, 10));
for (const f of [5, 8, 10, 13]) assert(PENT.minor.includes(M.mod(midi(2, f) - 9))); for (const f of [2, 5, 7, 9, 12, 14]) assert(PENT.minor.includes(M.mod(midi(3, f) - 9)));
assert.equal(bass(4, 0) + 24, bass(3, 0) + 19); assert.equal(bass(2, 0) + 24, bass(1, 0) + 19);
console.log(`${T.TRICKS.length} tricks checked (${T.TRICKS.filter(t => t.inst === 'bass').length} bass), ${moved} moves to other keys`);
