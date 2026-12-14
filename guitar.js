// Guitar reference: fretboard, chord diagrams, pentatonic positions, chord
// calculator, harmonised scale, progressions, blues and circle of fifths.
// Everything is computed from music theory; nothing is copied from a book.

(() => {
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_SEMI = [0, 2, 4, 5, 7, 9, 11];
const DEGREE_SEMI = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 9: 14, 11: 17, 13: 21 };
const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SVGNS = 'http://www.w3.org/2000/svg';
const TUNING = [4, 9, 2, 7, 11, 4]; // low E to high E, as pitch classes

const pretty = name => name.replace(/bb/g, '𝄫').replace(/b/g, '♭').replace(/#/g, '♯');

function parseNote(name) {
  const letter = LETTERS.indexOf(name[0]);
  const acc = name.slice(1);
  const shift = acc === '#' ? 1 : acc === 'b' ? -1 : 0;
  return { letter, semi: (LETTER_SEMI[letter] + shift + 12) % 12 };
}

// Spell the note that sits `degree` (1..13, with accidentals in `semis`) above root.
function spell(root, semis, degree) {
  const r = parseNote(root);
  const letter = (r.letter + degree - 1) % 7;
  const target = (r.semi + semis) % 12;
  const diff = ((target - LETTER_SEMI[letter] + 18) % 12) - 6;
  return LETTERS[letter] + (diff > 0 ? '#'.repeat(diff) : 'b'.repeat(-diff));
}

function formulaTones(root, formula) {
  return formula.split(' ').map(token => {
    const m = /^(b{0,2}|#?)(\d+)$/.exec(token);
    const degree = Number(m[2]);
    const shift = m[1].startsWith('#') ? 1 : -m[1].length;
    return spell(root, DEGREE_SEMI[degree] + shift, degree);
  });
}

function el(tag, attrs = {}, text) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

function keySelect(select, value = 'A') {
  for (const key of KEYS) select.append(new Option(pretty(key), key));
  select.value = value;
}

// ---------- Fretboard with every note ----------
function drawFretboard(box, { naturalsOnly, highlight }) {
  const frets = 12, w = 860, h = 204, left = 34, top = 18, sg = 30;
  const fw = (w - left - 10) / (frets + 1);
  const root = svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'fretboard', role: 'img', 'aria-label': 'Guitar fretboard with note names, frets 0 to 12' });
  root.append(svg('rect', { x: left + fw, y: top, width: fw * frets, height: sg * 5, class: 'fb-wood' }));
  for (let f = 1; f <= frets; f++) {
    root.append(svg('line', { x1: left + fw * (f + 1), y1: top, x2: left + fw * (f + 1), y2: top + sg * 5, class: f === 0 ? 'fb-nut' : 'fb-fret' }));
    root.append(svg('text', { x: left + fw * (f + 0.5), y: h - 5, class: 'fb-num' }, f));
  }
  root.append(svg('line', { x1: left + fw, y1: top, x2: left + fw, y2: top + sg * 5, class: 'fb-nut' }));
  for (const f of [3, 5, 7, 9]) root.append(svg('circle', { cx: left + fw * (f + 0.5), cy: top + sg * 2.5, r: 5, class: 'fb-dot' }));
  for (const y of [1.5, 3.5]) root.append(svg('circle', { cx: left + fw * 12.5, cy: top + sg * y, r: 5, class: 'fb-dot' }));
  root.append(svg('text', { x: left + fw * 0.5, y: h - 5, class: 'fb-num' }, 'open'));
  ['e', 'B', 'G', 'D', 'A', 'E'].forEach((name, s) => {
    const y = top + sg * s;
    root.append(svg('line', { x1: left + fw * 0.5, y1: y, x2: w - 10, y2: y, class: 'fb-string', 'stroke-width': 1 + s * 0.35 }));
    root.append(svg('text', { x: 12, y: y + 4, class: 'fb-name' }, name));
    for (let f = 0; f <= frets; f++) {
      const pc = (TUNING[5 - s] + f) % 12;
      const name = SHARPS[pc];
      if (naturalsOnly && name.length > 1) continue;
      const on = highlight === pc;
      const g = svg('g', { class: 'fb-note' + (on ? ' on' : '') + (name.length > 1 ? ' acc' : '') });
      g.append(svg('circle', { cx: left + fw * (f + 0.5), cy: y, r: 11 }), svg('text', { x: left + fw * (f + 0.5), y: y + 4 }, name));
      root.append(g);
    }
  });
  box.replaceChildren(root);
}

function setupFretboard() {
  const box = document.getElementById('fretboard');
  if (!box) return;
  const naturals = document.getElementById('fb-naturals');
  const find = document.getElementById('fb-find');
  find.append(new Option('—', ''));
  SHARPS.forEach((n, i) => find.append(new Option(n, i)));
  const draw = () => drawFretboard(box, { naturalsOnly: naturals.checked, highlight: find.value === '' ? null : Number(find.value) });
  naturals.addEventListener('change', draw);
  find.addEventListener('change', draw);
  draw();
}

// ---------- Chord diagrams ----------
// shape: six tokens low E to high E: 'x' muted, '0' open, a number = fret
// (relative to base when base > 1). barre: [fret, fromString, toString] (strings 6..1).
function chordDiagram(name, shape, { base = 1, barre, label } = {}) {
  const w = 120, h = 150, left = 22, top = 30, sw = 15, fh = 22;
  const tokens = shape.split(/\s+|(?=.)/).filter(Boolean);
  const box = el('figure', { class: 'chord-fig' });
  const root = svg('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': `${name} chord: ${tokens.join(' ')}${base > 1 ? ' from fret ' + base : ''}` });
  root.append(svg('line', { x1: left, y1: top, x2: left + sw * 5, y2: top, class: base > 1 ? 'cd-fret' : 'cd-nut' }));
  for (let f = 1; f <= 5; f++) root.append(svg('line', { x1: left, y1: top + fh * f, x2: left + sw * 5, y2: top + fh * f, class: 'cd-fret' }));
  for (let s = 0; s < 6; s++) root.append(svg('line', { x1: left + sw * s, y1: top, x2: left + sw * s, y2: top + fh * 5, class: 'cd-string' }));
  if (base > 1) root.append(svg('text', { x: left + sw * 5 + 6, y: top + fh * 0.5 + 4, class: 'cd-base' }, base + 'fr'));
  if (barre) {
    const [f, from, to] = barre;
    root.append(svg('rect', { x: left + sw * (6 - from) - 6, y: top + fh * (f - 0.5) - 6, width: sw * (from - to) + 12, height: 12, rx: 6, class: 'cd-barre' }));
  }
  tokens.forEach((t, s) => {
    const x = left + sw * s;
    if (t === 'x') root.append(svg('text', { x, y: top - 8, class: 'cd-mute' }, '×'));
    else if (t === '0') root.append(svg('circle', { cx: x, cy: top - 12, r: 4.5, class: 'cd-open' }));
    else root.append(svg('circle', { cx: x, cy: top + fh * (Number(t) - 0.5), r: 6, class: 'cd-dot' }));
  });
  box.append(root, el('figcaption', {}, label || pretty(name)));
  return box;
}

const OPEN_CHORDS = {
  'Open major': [['C', 'x32010'], ['A', 'x02220'], ['G', '320003'], ['E', '022100'], ['D', 'xx0232']],
  'Open minor': [['Am', 'x02210'], ['Em', '022000'], ['Dm', 'xx0231']],
  'Open seventh': [['C7', 'x32310'], ['A7', 'x02020'], ['G7', '320001'], ['E7', '020100'], ['D7', 'xx0212'], ['B7', 'x21202']],
  'Open minor seventh': [['Am7', 'x02010'], ['Em7', '022030'], ['Dm7', 'xx0211']]
};
const MOVABLE = {
  'E shape (root on 6th string)': [
    ['Major', '133211', [1, 6, 1]], ['Minor', '133111', [1, 6, 1]], ['7', '131211', [1, 6, 1]], ['m7', '131111', [1, 6, 1]], ['Power chord', '133xxx']
  ],
  'A shape (root on 5th string)': [
    ['Major', 'x13331', [1, 5, 1]], ['Minor', 'x13321', [1, 5, 1]], ['7', 'x13131', [1, 5, 1]], ['m7', 'x13121', [1, 5, 1]], ['Power chord', 'x133xx']
  ]
};

function setupChords() {
  const open = document.getElementById('open-chords');
  if (open) for (const [group, chords] of Object.entries(OPEN_CHORDS)) {
    const section = el('div', { class: 'chord-group' });
    section.append(el('h4', {}, group));
    const row = el('div', { class: 'chord-row' });
    for (const [name, shape] of chords) row.append(chordDiagram(name, shape));
    section.append(row);
    open.append(section);
  }
  const movable = document.getElementById('movable-chords');
  if (movable) for (const [group, chords] of Object.entries(MOVABLE)) {
    const section = el('div', { class: 'chord-group' });
    section.append(el('h4', {}, group));
    const row = el('div', { class: 'chord-row' });
    for (const [name, shape, barre] of chords) row.append(chordDiagram(name, shape, { barre, label: name }));
    section.append(row);
    movable.append(section);
  }
}

// ---------- Pentatonic positions ----------
function pentatonicPositions(keySemi, blues) {
  const minor = [0, 3, 5, 7, 10].map(i => (keySemi + i) % 12);
  const scale = new Set(blues ? [...minor, (keySemi + 6) % 12] : minor);
  let rootFret = (keySemi - 4 + 12) % 12;
  if (rootFret < 3) rootFret += 12;
  const starts = [0, 3, 5, 7, 10].map(i => rootFret + i).map(f => (f > 15 ? f - 12 : f));
  return starts.map(start => {
    const strings = TUNING.map(open => {
      const notes = [];
      for (let f = Math.max(0, start - 1); notes.length < (blues ? 3 : 2) && f < start + 6; f++) {
        const pc = (open + f) % 12;
        if (!scale.has(pc)) continue;
        if (!blues || minor.includes(pc)) notes.push({ f, pc });
        else if (notes.length) notes.push({ f, pc, blue: true });
      }
      if (blues) {
        // keep the two pentatonic notes; a blue note is shown only between them
        const pent = notes.filter(n => !n.blue).slice(0, 2);
        const blue = notes.find(n => n.blue && n.f > pent[0].f && n.f < (pent[1]?.f ?? 99));
        return blue ? [...pent, blue] : pent;
      }
      return notes;
    });
    return { start, strings };
  });
}

function drawPosition(pos, keySemi, index) {
  const all = pos.strings.flat().map(n => n.f);
  const lo = Math.max(1, Math.min(...all.filter(f => f > 0), pos.start)), hi = Math.max(...all);
  const span = Math.max(4, hi - lo + 1);
  const w = 60 + span * 34, h = 160, left = 40, top = 22, sg = 22, fw = 34;
  const root = svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'pent', role: 'img', 'aria-label': `Position ${index + 1}, frets ${lo} to ${hi}` });
  for (let i = 0; i <= span; i++) root.append(svg('line', { x1: left + fw * i, y1: top, x2: left + fw * i, y2: top + sg * 5, class: lo === 1 && i === 0 ? 'cd-nut' : 'cd-fret' }));
  for (let i = 0; i < span; i++) root.append(svg('text', { x: left + fw * (i + 0.5), y: h - 10, class: 'fb-num' }, lo + i));
  ['e', 'B', 'G', 'D', 'A', 'E'].forEach((name, s) => {
    const y = top + sg * s;
    root.append(svg('line', { x1: left - 8, y1: y, x2: left + fw * span, y2: y, class: 'fb-string' }));
    root.append(svg('text', { x: 14, y: y + 4, class: 'fb-name' }, name));
    for (const n of pos.strings[5 - s]) {
      const x = n.f === 0 ? left - 16 : left + fw * (n.f - lo + 0.5);
      const g = svg('g', { class: 'pn' + (n.pc === keySemi ? ' root' : '') + (n.blue ? ' blue' : '') });
      g.append(svg('circle', { cx: x, cy: y, r: 9 }), svg('text', { x, y: y + 4 }, n.pc === keySemi ? 'R' : ''));
      root.append(g);
    }
  });
  const fig = el('figure', { class: 'pent-fig' });
  fig.append(root, el('figcaption', {}, `Position ${index + 1} · frets ${lo}–${hi}`));
  return fig;
}

function setupPentatonic() {
  const box = document.getElementById('pentatonic');
  if (!box) return;
  const key = document.getElementById('pent-key');
  const blues = document.getElementById('pent-blues');
  const note = document.getElementById('pent-note');
  keySelect(key, 'A');
  const draw = () => {
    const semi = parseNote(key.value).semi;
    box.replaceChildren(...pentatonicPositions(semi, blues.checked).map((p, i) => drawPosition(p, semi, i)));
    const rel = spell(key.value, 3, 3);
    note.textContent = `${pretty(key.value)} minor pentatonic: ${formulaTones(key.value, '1 b3 4 5 b7').map(pretty).join(' ')}` +
      (blues.checked ? ` + blue note ${pretty(spell(key.value, 6, 5))}` : '') +
      `. The same shapes are ${pretty(rel)} major pentatonic: start from ${pretty(rel)} instead of ${pretty(key.value)}.`;
  };
  key.addEventListener('change', draw);
  blues.addEventListener('change', draw);
  draw();
}

// ---------- Chord calculator ----------
const CHORD_TYPES = [
  ['Major', '', '1 3 5'], ['Minor', 'm', '1 b3 5'], ['Dominant 7', '7', '1 3 5 b7'], ['Minor 7', 'm7', '1 b3 5 b7'],
  ['Major 7', 'maj7', '1 3 5 7'], ['Sus4', 'sus4', '1 4 5'], ['Sus2', 'sus2', '1 2 5'], ['Sixth', '6', '1 3 5 6'],
  ['Minor 6', 'm6', '1 b3 5 6'], ['Add9', 'add9', '1 3 5 9'], ['Ninth', '9', '1 3 5 b7 9'], ['Minor 9', 'm9', '1 b3 5 b7 9'],
  ['Major 9', 'maj9', '1 3 5 7 9'], ['6/9', '6/9', '1 3 5 6 9'], ['Half-diminished', 'm7b5', '1 b3 b5 b7'],
  ['Diminished', 'dim', '1 b3 b5'], ['Diminished 7', 'dim7', '1 b3 b5 bb7'], ['Augmented', 'aug', '1 3 #5'],
  ['7♭5', '7b5', '1 3 b5 b7'], ['7♯5', '7#5', '1 3 #5 b7'], ['Thirteenth', '13', '1 3 5 b7 9 13']
];

function setupChordCalc() {
  const body = document.getElementById('chord-calc');
  if (!body) return;
  const root = document.getElementById('calc-root');
  keySelect(root, 'C');
  const draw = () => body.replaceChildren(...CHORD_TYPES.map(([name, symbol, formula]) => {
    const tr = el('tr');
    tr.append(el('td', {}, name), el('td', { class: 'chord' }, pretty(root.value + symbol)), el('td', { class: 'formula' }, pretty(formula).replace(/ /g, ' – ')),
      el('td', {}, formulaTones(root.value, formula).map(pretty).join(' – ')));
    return tr;
  }));
  root.addEventListener('change', draw);
  draw();
}

// ---------- Harmonised scale, progressions and blues in a key ----------
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const TRIADS = ['', 'm', 'm', '', '', 'm', 'dim'];
const SEVENTHS = ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'];
const ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];

// A chord in a key: degree 1..7, chromatic shift, quality suffix, label.
const chordIn = (key, degree, quality, shift = 0) => pretty(spell(key, MAJOR_STEPS[degree - 1] + shift, degree) + quality);

const PROGRESSIONS = [
  ['I – IV – V', 'Rock, blues, folk: the backbone of thousands of songs.', [[1, ''], [4, ''], [5, '']]],
  ['I – V – vi – IV', 'The modern pop loop.', [[1, ''], [5, ''], [6, 'm'], [4, '']]],
  ['I – vi – ii – V', 'The "circle" or rhythm-changes turnaround.', [[1, ''], [6, 'm'], [2, 'm'], [5, '7']]],
  ['ii – V – I', 'The core cadence of jazz.', [[2, 'm7'], [5, '7'], [1, 'maj7']]],
  ['iii – vi – ii – V', 'iii replaces I to start further away.', [[3, 'm7'], [6, 'm7'], [2, 'm7'], [5, '7']]],
  ['iii – VI7 – ii – V', 'VI as a secondary dominant pulls harder into ii.', [[3, 'm7'], [6, '7'], [2, 'm7'], [5, '7']]],
  ['ii – ♭II7 – I', 'Tritone substitution: ♭II7 stands in for V7.', [[2, 'm7'], [2, '7', -1], [1, 'maj7']]],
  ['vi – IV – I – V', 'The same pop loop, started on the minor chord.', [[6, 'm'], [4, ''], [1, ''], [5, '']]]
];

function setupKeyTools() {
  const key = document.getElementById('key-select');
  if (!key) return;
  keySelect(key, 'G');
  const scale = document.getElementById('harmonised');
  const progs = document.getElementById('progressions');
  const blues = document.getElementById('blues-grid');
  const minorKey = document.getElementById('minor-key');
  const draw = () => {
    const k = key.value;
    scale.replaceChildren(...ROMAN.map((roman, i) => {
      const cell = el('div', { class: 'h-cell' + (i === 0 || i === 3 || i === 4 ? ' main' : '') });
      cell.append(el('b', {}, roman), el('span', { class: 'chord' }, chordIn(k, i + 1, TRIADS[i])), el('small', {}, chordIn(k, i + 1, SEVENTHS[i])));
      return cell;
    }));
    minorKey.textContent = `Relative minor: ${chordIn(k, 6, 'm')}. Its chords are the same seven, starting from vi.`;
    progs.replaceChildren(...PROGRESSIONS.map(([name, text, chords]) => {
      const card = el('article', { class: 'prog-card' });
      const row = el('p', { class: 'prog' });
      chords.forEach(([d, q, shift], i) => {
        if (i) row.append(el('span', { class: 'ar', 'aria-hidden': 'true' }, '→'));
        row.append(el('span', { class: 'ch' + (d === 1 && !shift ? ' home' : d === 5 ? ' dom' : '') }, chordIn(k, d, q, shift)));
      });
      card.append(el('h4', {}, name), row, el('p', {}, text));
      return card;
    }));
    const bars = [1, 4, 1, 1, 4, 4, 1, 1, 5, 4, 1, 5];
    blues.replaceChildren(...bars.map((d, i) => {
      const bar = el('div', { class: 'bar-cell d' + d });
      bar.append(el('small', {}, i + 1), el('b', {}, chordIn(k, d, '7')));
      return bar;
    }));
  };
  key.addEventListener('change', draw);
  draw();
}

// ---------- Circle of fifths ----------
function setupCircle() {
  const box = document.getElementById('circle');
  if (!box) return;
  const majors = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
  const minors = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm'];
  const sig = ['—', '1♯', '2♯', '3♯', '4♯', '5♯', '6♯ / 6♭', '5♭', '4♭', '3♭', '2♭', '1♭'];
  const size = 360, c = size / 2;
  const root = svg('svg', { viewBox: `0 0 ${size} ${size}`, class: 'circle5', role: 'img', 'aria-label': 'Circle of fifths: ' + majors.map((m, i) => `${m} / ${minors[i]}`).join(', ') });
  root.append(svg('circle', { cx: c, cy: c, r: 172, class: 'c-outer' }), svg('circle', { cx: c, cy: c, r: 112, class: 'c-inner' }), svg('circle', { cx: c, cy: c, r: 62, class: 'c-core' }));
  majors.forEach((m, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const at = r => [c + r * Math.cos(a), c + r * Math.sin(a)];
    const [x1, y1] = at(144), [x2, y2] = at(88), [x3, y3] = at(162);
    root.append(svg('text', { x: x1, y: y1 + 6, class: 'c-major' }, pretty(m)));
    root.append(svg('text', { x: x2, y: y2 + 5, class: 'c-minor' }, pretty(minors[i])));
    root.append(svg('text', { x: x3, y: y3 + 3, class: 'c-sig' }, sig[i]));
  });
  root.append(svg('text', { x: c, y: c - 4, class: 'c-label' }, 'clockwise'), svg('text', { x: c, y: c + 14, class: 'c-label' }, 'up a fifth'));
  box.replaceChildren(root);
}

// ---------- Transposer ----------
function setupTransposer() {
  const input = document.getElementById('tr-input');
  if (!input) return;
  const steps = document.getElementById('tr-steps');
  const out = document.getElementById('tr-out');
  const capo = document.getElementById('tr-capo');
  for (let i = -6; i <= 6; i++) steps.append(new Option((i > 0 ? '+' : '') + i + (Math.abs(i) === 1 ? ' semitone' : ' semitones'), i));
  steps.value = '2';
  const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const move = (note, n, flats) => {
    const p = parseNote(note);
    return (flats ? FLAT_NAMES : SHARP_NAMES)[(p.semi + n + 120) % 12];
  };
  const draw = () => {
    const n = Number(steps.value);
    const flats = n < 0;
    const result = input.value.replace(/\b([A-G])([#b]?)(?![a-z]{2})/g, (_, l, a) => move(l + a, n, flats));
    out.textContent = pretty(result);
    capo.textContent = n < 0 ? `Going down: tune down ${-n} semitone${n === -1 ? '' : 's'}, or play these shapes as written.` :
      n > 0 ? `Shortcut: put a capo on fret ${n} and keep playing the original shapes.` : 'Same key.';
  };
  input.addEventListener('input', draw);
  steps.addEventListener('change', draw);
  draw();
}

setupFretboard();
setupChords();
setupPentatonic();
setupChordCalc();
setupKeyTools();
setupCircle();
setupTransposer();
})();
