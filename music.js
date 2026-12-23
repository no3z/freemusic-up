// Music core: notes, chords, keys, guitar shapes and MIDI export.
// Pure functions, no DOM. Checked by tools/check-music.cjs.
(root => {
'use strict';
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TUNING = [40, 45, 50, 55, 59, 64]; // low E to high E, MIDI
const BASS = [28, 33, 38, 43]; // four-string bass, low E to G
const mod = n => ((n % 12) + 12) % 12;
const pretty = s => String(s).replace(/([A-G])b/g, '$1♭').replace(/([A-G])#/g, '$1♯').replace(/7b5/, '7♭5');

const pc = name => mod(LETTER_PC[LETTERS.indexOf(name[0])] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0));

// Name the note `semis` above root as scale step `degree`; awkward spellings
// (Cb, E#, double accidentals) fall back to the everyday name.
function spell(rootName, semis, degree) {
  const target = mod(pc(rootName) + semis);
  const letter = (LETTERS.indexOf(rootName[0]) + degree - 1) % 7;
  const diff = mod(target - LETTER_PC[letter] + 6) - 6;
  const name = LETTERS[letter] + (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff));
  if (Math.abs(diff) > 1 || ['Cb', 'Fb', 'E#', 'B#'].includes(name)) return (diff > 0 ? SHARPS : FLATS)[target];
  return name;
}

// quality -> [semitones, scale degrees, family, spoken name]
const QUALITIES = {
  '': [[0, 4, 7], [1, 3, 5], 'maj', 'major'],
  m: [[0, 3, 7], [1, 3, 5], 'min', 'minor'],
  7: [[0, 4, 7, 10], [1, 3, 5, 7], 'dom', 'dominant 7th'],
  maj7: [[0, 4, 7, 11], [1, 3, 5, 7], 'maj', 'major 7th'],
  m7: [[0, 3, 7, 10], [1, 3, 5, 7], 'min', 'minor 7th'],
  6: [[0, 4, 7, 9], [1, 3, 5, 6], 'maj', '6th'],
  m6: [[0, 3, 7, 9], [1, 3, 5, 6], 'min', 'minor 6th'],
  9: [[0, 4, 7, 10, 14], [1, 3, 5, 7, 2], 'dom', '9th'],
  maj9: [[0, 4, 7, 11, 14], [1, 3, 5, 7, 2], 'maj', 'major 9th'],
  m9: [[0, 3, 7, 10, 14], [1, 3, 5, 7, 2], 'min', 'minor 9th'],
  add9: [[0, 4, 7, 14], [1, 3, 5, 2], 'maj', 'added 9th'],
  13: [[0, 4, 7, 10, 14, 21], [1, 3, 5, 7, 2, 6], 'dom', '13th'],
  sus2: [[0, 2, 7], [1, 2, 5], 'sus', 'suspended 2nd'],
  sus4: [[0, 5, 7], [1, 4, 5], 'sus', 'suspended 4th'],
  '7sus4': [[0, 5, 7, 10], [1, 4, 5, 7], 'sus', '7th suspended 4th'],
  '9sus4': [[0, 5, 7, 10, 14], [1, 4, 5, 7, 2], 'sus', '9th suspended 4th'],
  dim: [[0, 3, 6], [1, 3, 5], 'dim', 'diminished'],
  dim7: [[0, 3, 6, 9], [1, 3, 5, 7], 'dim', 'diminished 7th'],
  m7b5: [[0, 3, 6, 10], [1, 3, 5, 7], 'dim', 'half-diminished'],
  aug: [[0, 4, 8], [1, 3, 5], 'aug', 'augmented'],
  5: [[0, 7], [1, 5], 'power', 'power chord']
};
const ALIASES = { maj: '', M: '', major: '', min: 'm', '-': 'm', minor: 'm', M7: 'maj7', Maj7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', min7: 'm7', '-7': 'm7', M9: 'maj9', min9: 'm9', sus: 'sus4', '7sus': '7sus4', '9sus': '9sus4', '°': 'dim', o: 'dim', '°7': 'dim7', o7: 'dim7', 'ø': 'm7b5', 'ø7': 'm7b5', 'm7-5': 'm7b5', '+': 'aug', add2: 'add9', 2: 'sus2', 4: 'sus4' };

function chord(text) {
  const clean = String(text).trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  const m = /^([A-Ga-g])([#b]?)([^/]*?)(?:\/([A-Ga-g][#b]?))?$/.exec(clean);
  if (!m) return null;
  // A lower-case b chord ("bm") reads as B minor.
  let q = m[3];
  if (Object.hasOwn(ALIASES, q)) q = ALIASES[q];
  if (!Object.hasOwn(QUALITIES, q)) return null;
  const rootName = m[1].toUpperCase() + m[2];
  const bass = m[4] ? m[4][0].toUpperCase() + m[4].slice(1) : null;
  return make(rootName, q, bass);
}
function make(rootName, q, bass = null) {
  if (bass === rootName) bass = null;
  const [semis, degs, family, spoken] = QUALITIES[q];
  return {
    root: rootName, pc: pc(rootName), q, family, spoken, bass, bassPc: pc(bass || rootName),
    name: rootName + q + (bass ? '/' + bass : ''),
    pcs: semis.map(s => mod(pc(rootName) + s)),
    tones: semis.map((s, i) => spell(rootName, s, degs[i]))
  };
}
const isMinor = c => c.family === 'min' || c.family === 'dim';

// "Em C | G D" or "Em, C, G, D" -> chords plus the tokens that were not understood
function parseList(text) {
  const chords = [], bad = [];
  for (const token of String(text).split(/[\s,|→>–—]+|(?<=\S)-(?=[A-G])/).filter(Boolean)) {
    const c = chord(token);
    if (c) chords.push(c); else bad.push(token);
  }
  return { chords, bad };
}

// ---------- keys ----------
const MODES = {
  major: { label: 'major', scale: [0, 2, 4, 5, 7, 9, 11], triads: ['', 'm', 'm', '', '', 'm', 'dim'], sevenths: ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'] },
  minor: { label: 'minor', scale: [0, 2, 3, 5, 7, 8, 10], triads: ['m', 'dim', '', 'm', 'm', '', ''], sevenths: ['m7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7', '7'] },
  dorian: { label: 'Dorian', scale: [0, 2, 3, 5, 7, 9, 10], triads: ['m', 'm', '', '', 'm', 'dim', ''], sevenths: ['m7', 'm7', 'maj7', '7', 'm7', 'm7b5', 'maj7'] },
  mixolydian: { label: 'Mixolydian', scale: [0, 2, 4, 5, 7, 9, 10], triads: ['', 'm', 'dim', '', 'm', 'm', ''], sevenths: ['7', 'm7', 'm7b5', 'maj7', 'm7', 'm7', 'maj7'] }
};
const MAJOR_TONICS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MINOR_TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const minorish = mode => mode === 'minor' || mode === 'dorian';
const tonics = mode => (minorish(mode) ? MINOR_TONICS : MAJOR_TONICS);
const keyName = key => `${pretty(key.tonic)} ${MODES[key.mode].label}`;
const scaleNotes = key => MODES[key.mode].scale.map((s, i) => spell(key.tonic, s, i + 1));
const diatonic = (key, sevenths = false) => MODES[key.mode][sevenths ? 'sevenths' : 'triads'].map((q, i) => make(scaleNotes(key)[i], q));

// Roman numerals are written against the major scale internally: "bVI", "iv", "V7".
const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
function fromRoman(token, key) {
  const m = /^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(token);
  if (!m) throw new Error('Bad numeral ' + token);
  const degree = ROMANS.indexOf(m[2].toUpperCase()) + 1;
  const semis = MODES.major.scale[degree - 1] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0);
  let q = m[3];
  if (m[2] === m[2].toLowerCase() && !/^(dim|m7b5)/.test(q)) q = 'm' + q;
  return make(spell(key.tonic, semis, degree), q);
}
const OFFSET_ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
function roman(c, key) {
  const offset = mod(c.pc - pc(key.tonic));
  let r = OFFSET_ROMAN[offset];
  // In minor keys III, VI and VII already mean the lowered notes.
  if (r[0] === '♭' && offset !== 1 && MODES[key.mode].scale.includes(offset)) r = r.slice(1);
  if (isMinor(c)) r = r.toLowerCase();
  const suffix = { m: '', dim: '°', dim7: '°7', m7b5: 'ø7', aug: '+' }[c.q] ?? c.q.replace(/^m(?!aj)/, '');
  return r + suffix;
}
const inKey = (c, key) => c.pcs.every(p => MODES[key.mode].scale.includes(mod(p - pc(key.tonic))));

// The job a chord does: home (rest), away (movement) or pull (wants to resolve).
function job(c, key, next) {
  const o = mod(c.pc - pc(key.tonic));
  if (c.family === 'dom' && next && [5, 11].includes(mod(next.pc - c.pc))) return 'pull';
  if (c.family === 'dim') return o === 2 ? 'away' : 'pull';
  if (o === 7) return isMinor(c) ? 'away' : 'pull';
  if (o === 1 && c.family === 'dom') return 'pull';
  if (o === 0 && c.family !== 'dom') return 'home';
  if (minorish(key.mode) ? o === 3 : o === 9 || o === 4) return isMinor(c) || o === 3 ? 'home' : 'away';
  return 'away';
}

function detectKey(chords) {
  if (!chords.length) return [];
  const out = [];
  for (const mode of Object.keys(MODES)) for (const tonic of tonics(mode)) {
    const key = { tonic, mode };
    const t = pc(tonic), scale = MODES[mode].scale;
    let score = mode === 'major' || mode === 'minor' ? 0.6 : 0;
    for (const c of chords) {
      const inside = c.pcs.filter(p => scale.includes(mod(p - t))).length / c.pcs.length;
      const triadIn = c.pcs.slice(0, 3).every(p => scale.includes(mod(p - t)));
      if (triadIn) score += 2 * inside;
      else if (mode === 'minor' && mod(c.pc - t) === 7 && !isMinor(c)) score += 1.9;
      else if ((mode === 'major' || mode === 'mixolydian') && c.family === 'dom') score += 1.1;
      else score -= 1.5;
      if (mod(c.pc - t) === 0 && isMinor(c) === minorish(mode)) score += 0.5;
    }
    const agrees = c => mod(c.pc - t) === 0 && isMinor(c) === minorish(mode);
    if (agrees(chords[0])) score += 1.5;
    if (agrees(chords.at(-1))) score += 0.5;
    // A dominant 7th that resolves down a fifth names its key.
    chords.forEach((c, i) => {
      const next = chords[(i + 1) % chords.length];
      if (c.family === 'dom' && next !== c && next.family !== 'dom' && mod(c.pc - t) === 7 && agrees(next)) score += 2;
    });
    if (mod(chords.at(-1).pc - t) === 7 && !isMinor(chords.at(-1))) score += 0.6;
    out.push({ ...key, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---------- voicings ----------
// Close-position upper voices that move as little as possible from `prev`.
function voiceLead(c, prev) {
  const pcs = (c.pcs.length > 4 ? c.pcs.filter((_, i) => i !== 0 && i !== 2) : c.pcs).map(mod);
  const options = [];
  for (let low = 52; low <= 66; low++) {
    if (!pcs.includes(mod(low))) continue;
    const notes = [low];
    for (let n = low + 1; notes.length < pcs.length && n < low + 13; n++) if (pcs.includes(mod(n))) notes.push(n);
    if (notes.length === pcs.length) options.push(notes);
  }
  const centre = v => Math.abs(v.reduce((a, b) => a + b, 0) / v.length - 63);
  const cost = v => !prev ? centre(v) : v.reduce((sum, n) => sum + Math.min(...prev.map(p => Math.abs(p - n))), 0) + prev.reduce((sum, p) => sum + Math.min(...v.map(n => Math.abs(p - n))), 0) + centre(v) * 0.15;
  return options.sort((a, b) => cost(a) - cost(b))[0];
}
const bassNote = c => { let n = 36 + c.bassPc; if (n < 40) n += 12; return n > 50 ? n - 12 : n; };

const X = null;
const f = s => [...s].map(ch => (ch === 'x' ? X : parseInt(ch, 36)));
const OPEN = {
  E5: '022xxx', C: 'x32010', A: 'x02220', G: '320003', E: '022100', D: 'xx0232', Am: 'x02210', Em: '022000', Dm: 'xx0231',
  C7: 'x32310', A7: 'x02020', G7: '320001', E7: '020100', D7: 'xx0212', B7: 'x21202', Am7: 'x02010', Em7: '022030', Dm7: 'xx0211',
  Cmaj7: 'x32000', Fmaj7: 'xx3210', Gmaj7: '320002', Dmaj7: 'xx0222', Amaj7: 'x02120', Emaj7: '021100', Bm7: 'x20202',
  Asus4: 'x02230', Esus4: '022200', Dsus4: 'xx0233', Asus2: 'x02200', Dsus2: 'xx0230', E7sus4: '020200', A7sus4: 'x02030', D7sus4: 'xx0213',
  Cadd9: 'x32030', Am6: 'x02212', 'D/F#': '2x0232', 'C/E': '032010', 'G/B': 'x20033', 'Am/G': '3x2210', 'C/G': '332010', 'F/A': 'x03211', 'Am/C': 'x32210', 'D/A': 'x00232'
};
// Which finger holds each string of the open shapes: 1 index, 2 middle, 3 ring, 4 pinky, 0 none.
const OPEN_FINGERS = {
  E5: '012000', C: '032010', A: '001230', G: '210003', E: '023100', D: '000132', Am: '002310', Em: '012000', Dm: '000231',
  C7: '032410', A7: '002030', G7: '320001', E7: '020100', D7: '000213', B7: '021304', Am7: '002010', Em7: '012030', Dm7: '000211',
  Cmaj7: '032000', Fmaj7: '003210', Gmaj7: '320001', Dmaj7: '000123', Amaj7: '002130', Emaj7: '031200', Bm7: '010203',
  Asus4: '001230', Esus4: '023400', Dsus4: '000134', Asus2: '001200', Dsus2: '000130', E7sus4: '020300', A7sus4: '002030', D7sus4: '000213',
  Cadd9: '032040', Am6: '002314', 'D/F#': '100243', 'C/E': '032010', 'G/B': '010034', 'Am/G': '402310', 'C/G': '342010', 'F/A': '003211', 'Am/C': '042310', 'D/A': '000132'
};
// Movable shapes, written with the root at fret 1: frets, fingers, string of the root, fret of the root if not 1.
const MOVABLE = {
  '': [['133211', '134211', 0], ['x13331', '012341', 1]], m: [['133111', '134111', 0], ['x13321', '013421', 1]], 7: [['131211', '131211', 0], ['x13131', '013141', 1]], m7: [['131111', '131111', 0], ['x13121', '013121', 1]],
  maj7: [['x13231', '013241', 1], ['1x221x', '103420', 0]], sus4: [['133311', '123411', 0], ['x13341', '012341', 1]], '7sus4': [['131311', '131411', 0], ['x13141', '013141', 1]], sus2: [['x13311', '013411', 1]],
  6: [['x13333', '013333', 1]], m6: [['x13323', '013324', 1]], 9: [['x21222', '021333', 1, 2]], maj9: [['x3243x', '021430', 1, 3]], m9: [['x3133x', '021340', 1, 3]], add9: [['x1353x', '012430', 1]],
  '9sus4': [['x11111', '011111', 1]], 13: [['1x1233', '101234', 0]], dim: [['x1232x', '012430', 1]], dim7: [['xx1212', '001324', 2]], m7b5: [['x1212x', '013240', 1]], aug: [['x3211x', '032110', 1, 3]], 5: [['133xxx', '134000', 0], ['x133xx', '013400', 1]]
};

function guitar(c, near = 1) {
  const key = Object.keys(OPEN).find(name => { const o = chord(name); return o.pc === c.pc && o.q === c.q && o.bassPc === c.bassPc; });
  if (key && near <= 3) return { frets: f(OPEN[key]), fingers: f(OPEN_FINGERS[key]), open: true };
  const shapes = (MOVABLE[c.q] || []).map(([shape, fingers, string, rootAt = 1]) => {
    let shift = mod(c.pc - TUNING[string]) - rootAt;
    const base = f(shape);
    while (Math.min(...base.filter(n => n !== null)) + shift < 1) shift += 12;
    return { frets: base.map(n => (n === null ? null : n + shift)), fingers: f(fingers), open: false, at: rootAt + shift };
  });
  const pick = shapes.sort((a, b) => Math.abs(a.at - near) - Math.abs(b.at - near))[0];
  return pick || null;
}
// Fingers for a small grip: one flat finger where neighbours share the lowest fret, otherwise in order of fret.
function grip(frets) {
  const held = frets.map((n, i) => [n, i]).filter(([n]) => n).sort((a, b) => a[0] - b[0] || a[1] - b[1]), out = frets.map(() => 0);
  if (!held.length) return out;
  const low = held[0][0], flat = held.filter(([n]) => n === low);
  const bar = flat.length > 1 && !frets.includes(0) && flat.at(-1)[1] - flat[0][1] === flat.length - 1;
  let last = 0;
  for (const [n, i] of held) out[i] = last = bar && n === low ? 1 : Math.max(last + 1, n - low + 1);
  return out;
}
// Chord notes for a bass: the root on the E or A string and everything up to its octave in five frets.
function bassShape(c) {
  const low = mod(c.pc - 4), string = low <= 7 ? 0 : 1, fret = string ? mod(c.pc - 9) : low;
  const from = Math.max(1, fret - 1), top = BASS[string] + fret + 12, notes = [];
  for (let s = string; s < 4; s++) for (let f = fret === 0 || from === 1 ? 0 : from; f < from + 5; f++) {
    const midi = BASS[s] + f;
    if (midi >= BASS[string] + fret && midi <= top && c.pcs.includes(mod(midi)) && !notes.some(n => n.midi === midi)) notes.push({ string: s, fret: f, midi });
  }
  return { string, fret, from, notes: notes.sort((a, b) => a.midi - b.midi) };
}
const shapeNotes = shape => shape.frets.map((n, s) => (n === null ? null : TUNING[s] + n)).filter(n => n !== null);

// Compact three-note grips on strings 1–3.
function triad(c, near = 5) {
  const want = c.pcs.slice(0, 3);
  let best = null;
  for (let a = 0; a <= 14; a++) for (let b = Math.max(0, a - 3); b <= a + 3; b++) for (let d = Math.max(0, a - 3); d <= a + 3; d++) {
    const frets = [a, b, d];
    if (Math.max(...frets) - Math.min(...frets) > 3) continue;
    const pcs = [55 + a, 59 + b, 64 + d].map(mod);
    if (new Set(pcs).size !== 3 || !pcs.every(p => want.includes(p))) continue;
    const cost = Math.abs((a + b + d) / 3 - near);
    if (!best || cost < best.cost) best = { frets: [X, X, X, a, b, d], fingers: grip([X, X, X, a, b, d]), cost, open: false, rootString: 3 + pcs.indexOf(c.pc) };
  }
  return best;
}

// ---------- tuner ----------
// Normalised autocorrelation with the first strong peak; returns Hz or null.
function pitchOf(buf, rate, lowHz = 65, highHz = 500) {
  let rms = 0;
  for (const v of buf) rms += v * v;
  if (Math.sqrt(rms / buf.length) < 0.006) return null;
  const lo = Math.floor(rate / highHz), hi = Math.min(Math.floor(rate / lowHz), buf.length >> 1);
  const n = buf.length - hi, r = new Float32Array(hi + 2);
  for (let lag = lo - 1; lag <= hi; lag++) {
    let ac = 0, e = 0;
    for (let i = 0; i < n; i++) { ac += buf[i] * buf[i + lag]; e += buf[i] ** 2 + buf[i + lag] ** 2; }
    r[lag] = e ? 2 * ac / e : 0;
  }
  let max = 0;
  for (let lag = lo; lag < hi; lag++) if (r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) max = Math.max(max, r[lag]);
  if (max < 0.8) return null;
  for (let lag = lo; lag < hi; lag++) if (r[lag] > max * 0.93 && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) {
    const [a, b, c] = [r[lag - 1], r[lag], r[lag + 1]];
    return rate / (lag + (a - c) / (2 * (a - 2 * b + c)));
  }
  return null;
}

// ---------- MIDI file ----------
// tracks: [[{note, start, length, velocity}] …] with times in beats.
function midi(tracks, bpm, names = []) {
  const TPQ = 480;
  const bytes = [];
  const str = s => [...s].map(ch => ch.charCodeAt(0) & 127);
  const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
  const vlq = n => { const out = [n & 127]; while (n >>= 7) out.unshift(n & 127 | 128); return out; };
  bytes.push(...str('MThd'), ...u32(6), 0, 1, 0, tracks.length, TPQ >> 8, TPQ & 255);
  tracks.forEach((notes, i) => {
    const name = str(names[i] || 'Track ' + (i + 1));
    const events = [];
    for (const n of notes) {
      events.push([Math.round(n.start * TPQ), 1, [0x90 | i, n.note, n.velocity || 90]]);
      events.push([Math.round((n.start + n.length) * TPQ), 0, [0x80 | i, n.note, 0]]);
    }
    events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const body = [0, 0xff, 3, ...vlq(name.length), ...name];
    if (i === 0) { const us = Math.round(60e6 / bpm); body.push(0, 0xff, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255); }
    let last = 0;
    for (const [t, , data] of events) { body.push(...vlq(t - last), ...data); last = t; }
    body.push(0, 0xff, 0x2f, 0);
    bytes.push(...str('MTrk'), ...u32(body.length), ...body);
  });
  return new Uint8Array(bytes);
}

root.Music = { bassShape, LETTERS, FLATS, SHARPS, TUNING, BASS, QUALITIES, MODES, OPEN, mod, pretty, pc, spell, chord, make, parseList, isMinor, tonics, minorish, keyName, scaleNotes, diatonic, fromRoman, roman, inKey, job, detectKey, voiceLead, bassNote, guitar, triad, shapeNotes, pitchOf, midi };
})(typeof window === 'undefined' ? globalThis : window);
