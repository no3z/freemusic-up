// Run with node tools/check-music.cjs. Verifies chords, keys, guitar shapes and MIDI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = f => (0, eval)(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
load('music.js');
const M = globalThis.Music;
const key = (tonic, mode) => ({ tonic, mode });

// Every guitar shape contains only chord tones and has the right bass note.
let shapes = 0;
const mustHave = { '': [0, 4, 7], m: [0, 3, 7] };
for (const q of Object.keys(M.QUALITIES)) for (const root of M.FLATS) for (const near of [1, 5, 9]) {
  const c = M.make(root, q);
  const shape = M.guitar(c, near);
  assert(shape, c.name + ' has no shape');
  const notes = M.shapeNotes(shape);
  // 13 chords usually include the 9th, sus9 grips the 11th: both are listed in the formula.
  for (const n of notes) assert(c.pcs.includes(M.mod(n)), `${c.name} ${shape.frets} plays ${M.SHARPS[M.mod(n)]}`);
  assert.equal(M.mod(notes[0]), c.pc, c.name + ' bass ' + shape.frets);
  const heard = new Set(notes.map(M.mod));
  for (const p of c.pcs) if (M.mod(p - c.pc) !== 7) assert(heard.has(p), `${c.name} ${shape.frets} misses ${M.SHARPS[p]}`);
  const used = shape.frets.filter(n => n);
  assert(!used.length || Math.max(...used) - Math.min(...used) <= 4, c.name + ' stretch');
  shapes++;
}
for (const [name, s] of Object.entries(M.OPEN)) {
  const c = M.chord(name), notes = M.shapeNotes({ frets: [...s].map(ch => (ch === 'x' ? null : +ch)) });
  assert(notes.slice(1).every(n => c.pcs.includes(M.mod(n))), name);
  assert.equal(M.mod(notes[0]), c.bassPc, name + ' bass');
}
for (const root of M.FLATS) for (const q of ['', 'm', 'dim', 'aug']) assert(M.triad(M.make(root, q)), root + q + ' triad');

// Spelling and parsing
assert.deepEqual(M.chord('Dbmaj9').tones, ['Db', 'F', 'Ab', 'C', 'Eb']);
assert.deepEqual(M.chord('B7').tones, ['B', 'D#', 'F#', 'A']);
assert.deepEqual(M.chord('C9').tones, ['C', 'E', 'G', 'Bb', 'D']);
assert.equal(M.chord('hello'), null);
assert.equal(M.chord('Cconstructor'), null);
assert.deepEqual(M.parseList('Em - C | G, D/F# wat').chords.map(c => c.name), ['Em', 'C', 'G', 'D/F#']);
assert.deepEqual(M.parseList('Em C wat').bad, ['wat']);
assert.deepEqual(M.diatonic(key('F', 'minor')).map(c => c.name), ['Fm', 'Gdim', 'Ab', 'Bbm', 'Cm', 'Db', 'Eb']);
assert.deepEqual(M.diatonic(key('E', 'dorian')).map(c => c.name), ['Em', 'F#m', 'G', 'A', 'Bm', 'C#dim', 'D']);
assert.deepEqual(M.diatonic(key('D', 'major'), true).map(c => c.name), ['Dmaj7', 'Em7', 'F#m7', 'Gmaj7', 'A7', 'Bm7', 'C#m7b5']);

// Key detection on real loops
for (const [loop, expected] of [
  ['C G Am F', 'C major'], ['Am F C G', 'A minor'], ['Em C G D', 'E minor'], ['Fm Fm C C', 'F minor'], ['Em Em F#m F#m', 'E dorian'],
  ['G D Em C', 'G major'], ['Dm Bb F C', 'D minor'], ['E A B7', 'E major'], ['Am Dm E7', 'A minor'], ['D C G D', 'D mixolydian'], ['Am7 D7', 'A dorian'],
  ['Dm7 G7 Cmaj7', 'C major'], ['A7 D7 E7', 'A major'], ['Cm Ab Eb Bb', 'C minor'], ['F#m D A E', 'F# minor']
]) {
  const k = M.detectKey(M.parseList(loop).chords)[0];
  assert.equal(`${k.tonic} ${k.mode}`, expected, loop);
}

// Numerals and jobs
const Em = key('E', 'minor');
assert.deepEqual(['C', 'G', 'Am', 'B7', 'Em', 'F', 'F#dim'].map(n => M.roman(M.chord(n), Em)), ['VI', 'III', 'iv', 'V7', 'i', '♭II', 'ii°']);
assert.equal(M.roman(M.chord('Bb'), key('C', 'major')), '♭VII');
assert.equal(M.fromRoman('bVI', Em).name, 'C');
assert.equal(M.fromRoman('V7sus4', Em).name, 'B7sus4');
assert.equal(M.fromRoman('ivm7'.replace('ivm7', 'iv7'), Em).name, 'Am7');
assert.equal(M.job(M.chord('B7'), Em), 'pull');
assert.equal(M.job(M.chord('Em'), Em), 'home');
assert.equal(M.job(M.chord('C'), Em), 'away');

// Voice leading keeps every chord tone and moves smoothly
let prev = null;
for (const name of ['C', 'Am', 'F', 'G', 'C']) {
  const c = M.chord(name), v = M.voiceLead(c, prev);
  assert.deepEqual([...new Set(v.map(M.mod))].sort(), [...c.pcs].sort(), name);
  if (prev) assert(v.every(n => Math.min(...prev.map(p => Math.abs(p - n))) <= 2), name + ' jumps');
  prev = v;
}
// Tuner: every open string, in tune and 20 cents flat, with strong harmonics
for (const midi of M.TUNING) for (const cents of [0, -20]) for (const rate of [44100, 48000]) {
  const hz = 440 * 2 ** ((midi - 69 + cents / 100) / 12);
  const buf = Float32Array.from({ length: 4096 }, (_, i) => [0.3, 0.5, 0.35, 0.2].reduce((v, a, k) => v + 0.3 * a * Math.sin(2 * Math.PI * hz * (k + 1) * i / rate + k), 0));
  assert(Math.abs(1200 * Math.log2(M.pitchOf(buf, rate) / hz)) < 2, 'tuner ' + midi);
}
assert.equal(M.pitchOf(new Float32Array(4096), 44100), null);
const file = M.midi([[{ note: 60, start: 0, length: 1 }]], 120, ['Chords']);
assert.equal(String.fromCharCode(...file.slice(0, 4)), 'MThd');
// Bass shapes: root first, every chord note present, nothing foreign, all inside one hand.
for (const root of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const type of ['', 'm', '7', 'm7', 'maj7', 'm7b5', 'dim7', 'sus4', 'aug']) {
  const c = globalThis.Music.chord(root + type), b = globalThis.Music.bassShape(c), pcs = b.notes.map(n => n.midi % 12);
  if (pcs[0] !== c.pc || !c.pcs.every(p => pcs.includes(p)) || !pcs.every(p => c.pcs.includes(p))) throw new Error('bass shape ' + root + type);
  const frets = b.notes.map(n => n.fret).filter(Boolean);
  if (Math.max(...frets) > b.from + 4 || Math.min(...frets) < b.from || new Set(b.notes.map(n => n.midi)).size !== b.notes.length) throw new Error('bass hand ' + root + type);
}
console.log('music core:', shapes, 'shapes checked');
