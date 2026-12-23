// Run with node tools/check-guide.cjs. Verifies the moving pictures: fingers a hand can really hold, and complete exercises.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const f of ['music.js', 'tab.js', 'tricks-data.js', 'lessons.js', 'guide.js']) (0, eval)(file(f));
const { Music: M, Lessons: L, Guide: G, Tab, Tricks } = globalThis;
const STYLES = (0, eval)('(' + /const STYLES = (\{[\s\S]*?\n\});/.exec(file('sound.js'))[1] + ')');

// Each finger holds one fret, a lower finger is never above a higher one, and the four of them stay within reach.
let shapes = 0;
function holdable(shape, name) {
  const at = {};
  shape.frets.forEach((fret, i) => {
    const n = shape.fingers[i];
    assert.equal(!!fret, !!n, `${name}: string ${6 - i} ${fret} has finger ${n}`);
    if (n) { assert(n <= 4 && (at[n] ??= fret) === fret, `${name}: finger ${n} on two frets`); }
  });
  const used = Object.keys(at).map(Number).sort();
  used.forEach((n, i) => { if (i) assert(at[n] >= at[used[i - 1]], `${name}: finger ${n} crosses under`); });
  // A flat finger covers its strings: nothing in between may be open or pressed lower.
  G.positions(shape).forEach((p, n) => { for (let i = p.lo; i <= p.hi; i++) assert(shape.frets[i] !== 0 && !(shape.frets[i] < p.fret && shape.frets[i] !== null), `${name}: finger ${n} covers string ${6 - i}`); });
  shapes++;
}
for (const root of M.FLATS) for (const q of Object.keys(M.QUALITIES)) for (const near of [1, 5, 9]) holdable(M.guitar(M.make(root, q), near), root + q + '@' + near);
for (const name of Object.keys(M.OPEN)) holdable(M.guitar(M.chord(name)), name);
for (const root of M.FLATS) for (const q of ['', 'm', 'dim']) for (const near of [1, 5, 6, 9]) holdable(M.triad(M.make(root, q), near), root + q + ' triad@' + near);

let n = 0;
const PATTERN = /^[DUdumxPX.]+$/;
function exercise(st, name) {
  n++;
  if (st.tab) return assert(st.grid, name + ' grid');
  assert(G.wants(st), name + ' has nothing to look at');
  if (st.strum) assert([8, 16].includes(st.strum.length) && PATTERN.test(st.strum) && G.words(st.strum), name + ' strum');
  const beats = t => t.reduce((a, b) => a + b.beats, 0), list = G.parseHold(st.hold ?? st.bars, st);
  if (st.hold && st.bars) assert.equal(beats(list), beats(G.parseHold(st.bars)), name + ' hold');
  assert(!list.length || beats(list) % 4 === 0 || 4 % beats(list) === 0, name + ' beats');
  if (st.cue && list.length > 1) assert.equal(beats(list) / 4 % st.cue.length, 0, name + ' cue');
  for (const [s, f, text] of st.solo?.notes || []) assert.equal(M.SHARPS[M.mod(M.TUNING[s] + f)], text, name);
}
for (const l of L.LESSONS) l.steps.forEach((s, i) => exercise(s, l.id + ' ' + (i + 1)));
for (const w of L.WARMUPS) if (!w.counter) exercise(w, w.id);
for (const [id, s] of Object.entries(STYLES)) if (id !== 'click') for (const inst of ['guitar', 'bass']) { const g = G.groove(s, inst); assert([8, 16].includes(g.length) && (inst === 'bass' ? /^[R358.]+$/ : PATTERN).test(g), id + ' ' + inst + ' ' + g); }
// Suggested fingers for tabs; --print lists them next to what the text of the trick says.
let hands = 0;
for (const t of Tricks.TRICKS.filter(t => t.tab)) {
  const at = G.handAt({ ...Tab.parse(t), ring: t.ring });
  if (at) hands++;
  if (process.argv.includes('--print')) console.log(t.id.padEnd(18), at ?? '-', t.tab, '\n   ', t.how.filter(x => /finger|index|middle|ring|pinky|thumb/i.test(x)).join(' / '));
}
console.log(`${shapes} hand shapes, ${n} exercises, fingers for ${hands} tricks checked`);
