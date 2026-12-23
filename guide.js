// The moving picture of an exercise: a neck that shows which finger goes where, when to move and which
// notes come next, and a lane for the strumming hand. It follows the same clock as the band.
//
// An exercise brings: hold (chords, "Em:2 C:2@5" = name:beats@fret; by default its bars) and any of
//   strum  8 or 16 characters for one bar:
//          D U strum down, up    d u the same, cut short    m palm mute    x muted    P pick one string
//          X clap                . the hand moves and misses
//   mute   the fretting hand only touches the strings      grip 'triad' small shapes on strings 1–3
//   near   part of the neck, as a fret                     hit  [low, high] strings to strum, 0 = low E
//   solo   notes to improvise with: { tonic, scale, range, strings, notes, aim }
//   cue    one word for each bar                           key  shows the number of each chord
//   drums  shows the kick and the snare of the groove      tip, demo: false
(root => {
'use strict';
const M = root.Music, { pretty, mod } = M;
const FINGER = ['', 'Index', 'Middle', 'Ring', 'Pinky'];
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
const PENT = { minorPent: [[0, 1], [3, 3], [5, 4], [7, 5], [10, 7]], majorPent: [[0, 1], [2, 2], [4, 3], [7, 5], [9, 6]] };
const DEGREE = ['1', '♭9', '9', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'];
const calm = () => root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------- reading an exercise ----------
function parseHold(text, { near, grip, bass } = {}) {
  return String(text || '').split(/\s+/).filter(Boolean).map(token => {
    const [, name, beats, at] = /^([^:@]+)(?::(\d+))?(?:@(\d+))?$/.exec(token) || [];
    const chord = name && M.chord(name);
    if (!chord) throw new Error('Bad chord ' + token);
    return bar({ chord, beats: +(beats || 4) }, { near: at ? +at : near, grip, bass });
  });
}
// A bar plus the shape of its chord. pos[finger] = {fret, lo, hi}: the strings that finger covers.
function bar({ chord, beats }, { near, grip, bass } = {}) {
  if (bass) return { chord, beats, bass: M.bassShape(chord) };
  const shape = grip === 'triad' ? M.triad(chord, near ?? 5) : M.guitar(chord, near ?? 1);
  return { chord, beats, shape, pos: positions(shape) };
}
function positions(shape) {
  const pos = [];
  shape.fingers.forEach((n, i) => { if (n) { pos[n] ||= { fret: shape.frets[i], lo: i, hi: i }; pos[n].hi = i; } });
  return pos;
}
// Two shapes of one chord need the fret in their name.
const place = t => { const low = Math.min(...t.shape.frets.filter(n => n)); return t.shape.frets.includes(0) ? 'open' : 'fret ' + low; };
const same = (a, b) => a && b && a.fret === b.fret && a.lo === b.lo && a.hi === b.hi;
const stays = (a, b) => [1, 2, 3, 4].filter(n => same(a.pos[n], b.pos[n]));
// The strumming of a groove, written the way the lane reads it.
function groove(style, inst) {
  let s = inst === 'bass' ? style.bass : style.chords;
  if (!s) return '';
  if (s[0] === 'A') return 'PPPPPPPP';
  if ([...s].every((c, i) => i % 2 === 0 || c === '.')) s = [...s].filter((_, i) => i % 2 === 0).join('');
  // Down on the count, up in between: the hand never has to jump.
  return inst === 'bass' ? s : [...s].map((c, i) => (c === 'S' ? 'du'[i % 2] : 'DU'.includes(c) ? 'DU'[i % 2] : c)).join('');
}
// "1 & 2" for the strokes that sound.
const COUNT = { 8: ['', '&'], 16: ['', 'e', '&', 'a'] };
const count = (i, n) => { const per = n / 4, k = i % per; return k ? COUNT[n][k] : String(i / per + 1); };
const words = strum => [...strum].map((c, i) => (c === '.' ? '' : count(i, strum.length))).filter(Boolean).join(' ');

// One finger for each fret, when the whole phrase fits under the hand; otherwise null.
function handAt(tab) {
  if (tab.ring) return null;
  const frets = [], bends = [];
  for (const e of tab.events) for (const n of e.notes) {
    if (!n.fret || n.kind === 'n' || n.kind === 't') continue;
    frets.push(n.fret);
    // In a slide one finger does the travelling.
    if (n.ops.some(o => o.op === 's')) return null;
    for (const o of n.ops) if (o.op === 'b' || o.op === 'B') bends.push(n.fret); else if (o.to) frets.push(o.to);
  }
  if (!frets.length) return null;
  let low = Math.min(...frets);
  // Bends belong to the ring finger, with two more behind it.
  if (bends.length) low = Math.min(low, Math.min(...bends) - 2);
  const high = Math.max(...frets);
  return low > 0 && high > low && high - low <= 3 ? low : null;
}

// ---------- the neck ----------
function board({ from, to, tuning, label }) {
  const { h, s } = root.UI;
  const n = tuning.length, fw = 64, sg = 27, left = 46, top = 19, cols = to - from + 1;
  const w = left + cols * fw + 8, height = top + sg * (n - 1) + 36;
  const fig = s('svg', { viewBox: `0 0 ${w} ${height}`, role: 'img', 'aria-label': label });
  const x = f => (f ? left + (f - from + 0.5) * fw : 29), y = i => top + sg * (n - 1 - i);
  fig.append(s('rect', { x: left, y: top - 9, width: cols * fw, height: sg * (n - 1) + 18, rx: 4, class: 'g-wood' }));
  for (let f = from; f <= to; f++) {
    if ([3, 5, 7, 9, 15, 17, 19].includes(f)) fig.append(s('circle', { cx: x(f), cy: top + sg * (n - 1) / 2, r: 5, class: 'g-inlay' }));
    if (f === 12) for (const k of [-1, 1]) fig.append(s('circle', { cx: x(f), cy: top + sg * ((n - 1) / 2 + k), r: 5, class: 'g-inlay' }));
    fig.append(s('line', { x1: left + (f - from + 1) * fw, x2: left + (f - from + 1) * fw, y1: top - 9, y2: top + sg * (n - 1) + 9, class: 'g-fret' }), s('text', { x: x(f), y: height - 6, class: 'g-no' }, f));
  }
  fig.append(s('line', { x1: left, x2: left, y1: top - 9, y2: top + sg * (n - 1) + 9, class: from === 1 ? 'g-nut' : 'g-fret' }));
  const strings = tuning.map((_, i) => s('line', { x1: from === 1 ? 38 : left, x2: w - 8, y1: y(i), y2: y(i), class: 'g-string', 'stroke-width': (n === 4 ? 2 : 1) + (n - 1 - i) * 0.35 }));
  fig.append(...strings, ...tuning.map((_, i) => s('text', { x: 9, y: y(i) + 4, class: 'g-no' }, ['E', 'A', 'D', 'G', 'B', 'e'][i])));
  const layer = s('g'); fig.append(layer);
  const node = h('div.g-neck', { style: `--w:${Math.round(w * 1.75)}px; --min:${50 + cols * 44}px` }, fig);
  // Keeps the playing hand in view on a narrow screen.
  const show = f => { if (node.scrollWidth <= node.clientWidth + 2) return; const at = x(f) / w * node.scrollWidth, a = node.scrollLeft, b = a + node.clientWidth; if (at < a + 50 || at > b - 50) node.scrollTo({ left: at - node.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); };
  const flash = (list, ms = 380) => { if (!calm()) list.forEach((i, k) => strings[i].animate?.([{ stroke: '#ffc629', strokeWidth: 5 }, {}], { duration: ms, delay: k * 14 })); };
  return { node, fig, layer, x, y, strings, show, flash };
}
const span = list => {
  const frets = list.filter(Boolean), lo = Math.min(...frets), hi = Math.max(...frets);
  return frets.length ? { lo, hi } : { lo: 1, hi: 4 };
};
function range(list, open) {
  const { lo, hi } = span(list), from = open || lo <= 2 ? 1 : lo;
  return { from, to: Math.max(hi, from + 3 + (from > 1)) };
}

// The fretting hand on a chord. The four fingers are four objects that travel from shape to shape.
function hand(list, { hit, label }) {
  const { s } = root.UI;
  const b = board({ ...range(list.flatMap(t => t.shape.frets), list.some(t => t.shape.frets.includes(0))), tuning: M.TUNING, label });
  const make = cls => FINGER.slice(1).map((_, i) => {
    const g = s('g', { class: cls }), pill = s('rect', { x: -12.5, width: 25, rx: 12.5 }), text = s('text', { y: 5 }, i + 1);
    g.append(pill, text); b.layer.append(g);
    return { g, pill, text };
  });
  const ghosts = make('g-ghost'), fingers = make('g-finger');
  const marks = M.TUNING.map((_, i) => { const g = s('g'), ring = s('circle', { cx: 0, cy: 0, r: 13.5, class: 'g-root' }), text = s('text', { y: 5, class: 'g-label' }), end = s('text', { x: 29, y: b.y(i) + 5, class: 'g-end' }); g.append(ring, text); b.layer.append(g, end); return { g, ring, text, end }; });
  const lay = ({ g, pill, text }, p, n) => {
    g.classList.toggle('on', !!p);
    if (!p) return;
    const height = (p.hi - p.lo) * 27 + 25;
    pill.setAttribute('height', height); pill.setAttribute('y', -height / 2);
    g.style.transform = `translate(${b.x(p.fret)}px, ${(b.y(p.lo) + b.y(p.hi)) / 2}px)`;
    text.textContent = n;
  };
  return { ...b, set(t, next, ready) {
    const c = t.chord, kept = next ? stays(t, next) : [];
    fingers.forEach((f, i) => { lay(f, t.pos[i + 1], i + 1); f.g.classList.toggle('stay', ready && kept.includes(i + 1)); });
    ghosts.forEach((f, i) => lay(f, ready && next && !kept.includes(i + 1) ? next.pos[i + 1] : null, i + 1));
    t.shape.frets.forEach((fret, i) => {
      const m = marks[i], out = fret === null || (hit && (i < hit[0] || i > hit[1])), root = fret !== null && mod(M.TUNING[i] + fret) === c.pc;
      b.strings[i].classList.toggle('off', out);
      m.end.textContent = fret === null ? '×' : fret === 0 ? '○' : '';
      m.end.classList.toggle('root', root && fret === 0);
      m.g.style.transform = `translate(${b.x(fret || 1)}px, ${b.y(i)}px)`;
      m.g.setAttribute('class', fret ? 'on' : '');
      m.ring.classList.toggle('on', root);
      const tone = c.pcs.indexOf(mod(M.TUNING[i] + fret));
      m.text.textContent = fret ? pretty(c.tones[tone] || '') : '';
    });
    b.show(Math.max(1, ...t.shape.frets.filter(Boolean)));
  } };
}
// The flat hand that turns every string into a dry "chk".
function flat() {
  const { s } = root.UI, b = board({ from: 5, to: 9, tuning: M.TUNING, label: 'Fingers lying flat across all six strings' });
  b.layer.append(s('rect', { x: b.x(7) - 17, y: b.y(5) - 13, width: 34, height: 27 * 5 + 26, rx: 17, class: 'g-flat' }), ...[5, 4, 3, 2, 1, 0].map(i => s('text', { x: 29, y: b.y(i) + 5, class: 'g-end' }, '×')));
  return b;
}
// A set of labelled dots. cell(string, fret) → {cls, text} or null.
function dots(b, tuning, from, to) {
  const { s } = root.UI, all = [];
  for (let i = 0; i < tuning.length; i++) for (const f of [...(from === 1 ? [0] : []), ...Array.from({ length: to - from + 1 }, (_, k) => from + k)]) {
    const g = s('g', { class: 'g-dot', transform: `translate(${b.x(f)} ${b.y(i)})` });
    g.append(s('circle', { r: 12 }), s('text', { y: 4.5 })); b.layer.append(g);
    all.push({ g, i, f });
  }
  return fn => all.forEach(({ g, i, f }) => { const m = fn(i, f); g.setAttribute('class', 'g-dot' + (m ? ' on ' + (m.cls || '') : '')); if (m) g.lastChild.textContent = m.text ?? ''; });
}
// Notes to improvise with. The ones inside the chord that is sounding stand out.
function field(solo, tuning, label) {
  const degs = solo.notes ? null : PENT[solo.scale] || M.MODES[solo.scale].scale.map((st, i) => [st, i + 1]);
  const [lo, hi] = solo.range || span(solo.notes.map(n => n[1])) && Object.values(span(solo.notes.map(n => n[1])));
  const from = lo <= 1 ? 1 : lo - 1, to = Math.max(hi + (lo > 1), from + 4), home = M.pc(solo.tonic);
  const b = board({ from, to, tuning, label }), paint = dots(b, tuning, from, to);
  return { ...b, set(t) {
    const c = t?.chord;
    paint((i, f) => {
      const p = mod(tuning[i] + f);
      let text;
      if (solo.notes) text = solo.notes.find(n => n[0] === i && n[1] === f)?.[2];
      else {
        if (f < lo || f > hi || (solo.strings && (i < solo.strings[0] || i > solo.strings[1]))) return null;
        const d = degs.find(([st]) => st === mod(p - home));
        const tone = c ? c.pcs.indexOf(p) : -1;
        text = d ? M.spell(solo.tonic, d[0], d[1]) : tone === 1 ? c.tones[1] : null;
      }
      if (!text) return null;
      const tone = c ? c.pcs.indexOf(p) : p === home ? 0 : 1;
      return { cls: solo.aim !== undefined && c ? (tone === solo.aim ? 'aim' : 'soft') : tone === 0 ? 'root' : tone > 0 ? 'tone' : 'soft', text: pretty(text) };
    });
  } };
}
// The notes of one chord for the bass, numbered from the root.
function bassHand(list) {
  const { from, to } = range(list.flatMap(t => t.bass.notes.map(n => n.fret)), list.some(t => t.bass.notes.some(n => !n.fret)));
  const b = board({ from, to, tuning: M.BASS, label: 'Chord notes on the bass' }), paint = dots(b, M.BASS, from, to);
  const draw = (t, now) => paint((i, f) => {
    const n = t.bass.notes.find(x => x.string === i && x.fret === f);
    if (!n) return null;
    const step = n.midi - t.bass.notes[0].midi;
    return { cls: (step % 12 ? 'tone' : 'root') + (n === now ? ' now' : ''), text: step === 12 ? '8' : DEGREE[step % 12] };
  });
  return { ...b, set: t => { draw(t); b.show(t.bass.fret || 1); }, play(t, c) {
    const wants = { R: [0], 3: [3, 4, 5], 5: [6, 7, 8], 8: [12] }[c] || [], n = t.bass.notes.find(x => wants.includes(x.midi - t.bass.notes[0].midi));
    if (n) { draw(t, n); b.flash([n.string]); }
  } };
}

// ---------- the strumming hand ----------
const DOWN = 'Ddm', UP = 'Uu';
const swinging = strum => [...strum].some(c => (DOWN + UP + 'x').includes(c)) && [...strum].every((c, i) => !(i % 2 ? DOWN : UP).includes(c));
function lane(strum, style) {
  const { h, s } = root.UI, n = strum.length;
  // The faded swings only make sense when down falls on the count and up in between.
  const swings = swinging(strum);
  const cells = [...strum].map((c, i) => {
    const up = UP.includes(c) || (!DOWN.includes(c) && i % 2 === 1), kind = c === '.' ? (swings ? 'miss' : 'rest') : c === 'x' ? 'muted' : 'PX'.includes(c) ? 'pick' : 'R358'.includes(c) ? 'bass' : up ? 'up' : 'down';
    const cell = h('span.g-cell.' + kind + (i % (n / 4) ? '' : '.beat'));
    if (kind === 'pick' || kind === 'bass') cell.append(h('b', {}, c === 'X' ? '●' : c === 'P' ? '' : c));
    else if (kind !== 'rest') {
      const fig = s('svg', { viewBox: '0 0 24 46', 'aria-hidden': 'true' });
      const flip = up ? 'rotate(180 12 23)' : null, cut = 'dum'.includes(c);
      fig.append(s('path', { d: cut ? 'M12 20V36M5 30l7 8 7-8' : 'M12 6V38M4 30l8 9 8-9', transform: flip }));
      if (c === 'x') fig.append(s('path', { d: up ? 'M7 33l10 10M17 33L7 43' : 'M7 3l10 10M17 3L7 13', class: 'cross' }));
      cell.append(fig);
    }
    cell.append(h('i', {}, c === 'm' ? 'PM' : ''), h('small', {}, count(i, n)));
    return cell;
  });
  const drum = (name, list) => list && [...list].some(c => c === 'X') && h('div.g-drum', {}, h('small', {}, name), [...list].map(c => h('i', { class: c === 'X' ? 'on' : '' })));
  const node = h('div.g-lane', { role: 'img', 'aria-label': 'One bar: play on ' + words(strum), style: `--n:${n}` }, h('div.g-cells', {}, cells), style && [drum('Kick', style.kick), drum('Snare', style.snare || style.rim)]);
  let on = -1;
  return { node, cells, now(i) { if (i === on) return; cells[on]?.classList.remove('now'); cells[i]?.classList.add('now'); on = i; } };
}
function legend(strum, mute) {
  const has = c => [...strum].some(x => c.includes(x)), out = [];
  if (has('Ddm')) out.push(['↓', 'towards the floor, thick strings first']);
  if (has('Uu')) out.push(['↑', 'back up, thin strings first']);
  if (has('du') && !mute) out.push(['Short arrow', 'let go at once, so the chord stops']);
  if (has('x')) out.push(['×', mute ? 'a dry “chk”: the strings do not ring' : 'loosen the fingers without leaving the strings: a dry “chk”']);
  if (has('m')) out.push(['PM', 'palm mute: the side of the picking hand rests on the strings, next to the bridge']);
  if (has('P')) out.push(['Number', 'the string to pick; 1 is the thinnest']);
  if (has('R358')) out.push(['R 3 5 8', 'root, third, fifth and octave']);
  if (strum.includes('.') && swinging(strum)) out.push(['Faded', 'the hand still swings, but misses the strings']);
  return out;
}

// ---------- words ----------
const strs = (lo, hi) => (lo === hi ? `${ORD[6 - lo]} string` : `strings ${6 - lo} to ${6 - hi}`);
function describe(t, hit, verb) {
  const rows = [1, 2, 3, 4].map(n => { const p = t.pos[n]; return [n, FINGER[n], p ? `${p.lo === p.hi ? strs(p.lo, p.lo) : 'flat across ' + strs(p.lo, p.hi)}, fret ${p.fret}` : 'free']; });
  const { frets } = t.shape, rings = frets.map((f, i) => (f === null || (hit && (i < hit[0] || i > hit[1])) ? -1 : i)).filter(i => i >= 0);
  const holes = rings.length && rings.at(-1) - rings[0] + 1 > rings.length;
  const off = frets.map((f, i) => (f === null ? 6 - i : 0)).filter(Boolean);
  return { rows, play: rings.length === 6 ? `${verb} all six strings.` : `${verb} ${strs(rings[0], rings.at(-1))}.` + (holes ? ` A finger touches the ${off.filter(n => n < 6 - rings[0] && n > 6 - rings.at(-1)).map(n => ORD[n]).join(' and ')} so it stays quiet.` : '') };
}
function change(a, b) {
  if (a.chord.name === b.chord.name && a.shape.frets.join() === b.shape.frets.join()) return 'stay where you are';
  const keep = stays(a, b), move = [1, 2, 3, 4].filter(n => b.pos[n] && !keep.includes(n)), names = l => l.map(n => FINGER[n].toLowerCase()).join(' and ');
  const slide = [1, 2, 3, 4].every(n => !a.pos[n] === !b.pos[n] && (!a.pos[n] || (a.pos[n].lo === b.pos[n].lo && a.pos[n].hi === b.pos[n].hi)));
  if (slide) { const d = b.pos.find(Boolean).fret - a.pos.find(Boolean).fret; return `same shape, ${Math.abs(d)} ${Math.abs(d) === 1 ? 'fret' : 'frets'} ${d > 0 ? 'up' : 'down'}`; }
  if (keep.length) return `${names(keep)} ${keep.length > 1 ? 'stay' : 'stays'}` + (move.length && move.length < 3 ? `, ${names(move)} ${move.length > 1 ? 'move' : 'moves'}` : '');
  return 'lift all fingers together and land together';
}

// ---------- the whole picture ----------
const prefs = () => root.Store?.data.prefs || {};
const remember = (key, value) => { if (root.Store) { root.Store.data.prefs[key] = value; root.Store.save(); } };
function numbersOrNotes(node) {
  const { h } = root.UI, set = v => { node.classList.toggle('g-notes', v === 'notes'); box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.value === v))); };
  const box = h('div.g-seg', { role: 'group', 'aria-label': 'On the dots' }, [['fingers', 'Fingers'], ['notes', 'Notes']].map(([value, text]) => h('button', { type: 'button', value, onclick: () => { remember('dots', value); set(value); } }, text)));
  set(prefs().dots === 'notes' ? 'notes' : 'fingers');
  return box;
}
function view(ex) {
  const { h } = root.UI, bass = ex.inst === 'bass';
  const node = h('div.g');
  let list = [], neck = null, strip = null, strum = '', total = 0, shown = -1, wasReady = null, style = null;
  const name = h('b.g-chord'), num = h('span.g-num'), next = h('p.g-next'), cue = h('p.g-cue', { role: 'status' });
  const picks = h('div.g-picks'), rows = h('ul.g-rows'), top = h('div.g-top'), stage = h('div.g-stage'), foot = h('div.g-foot');
  const solo = ex.solo;
  const text = (t, i) => {
    // The next bar that is different.
    const after = list.map((_, k) => list[(i + 1 + k) % list.length]).find(x => key(x) !== key(t)), moved = !!after;
    name.textContent = title(t);
    num.textContent = ex.key ? M.roman(t.chord, ex.key) : '';
    if (solo) { const n = t.chord.tones[solo.aim]; next.replaceChildren(...(n ? ['Land on ', h('b', {}, pretty(n))] : []), ...(moved ? [n ? '. Then ' : 'Then ', pretty(after.chord.name)] : [])); return; }
    if (!t.shape) { next.replaceChildren(...(moved ? ['Next: ', h('b', {}, pretty(after.chord.name))] : [])); return; }
    next.replaceChildren(...(moved ? ['Next: ', h('b', {}, title(after)), ` · ${change(t, after)}`] : ['']));
    const d = describe(t, ex.hit, !ex.strum ? 'Play' : /^[P.]+$/.test(ex.strum) ? 'Pick' : 'Strum');
    rows.replaceChildren(...d.rows.map(([n, f, where]) => h('li', { class: where === 'free' ? 'free' : '' }, h('i', {}, n), h('span', {}, h('b', {}, f), ' ', where))), h('li.g-play', {}, h('span', {}, d.play)));
  };
  // What to paint for chord i; ready = the change is one beat away.
  const set = (i, ready = false) => {
    const t = list[i], after = list[(i + 1) % list.length];
    ready = ready && key(after) !== key(t);
    if (i === shown && ready === wasReady) return;
    if (i !== shown && t) { text(t, i); numbers(t); picks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.value === key(t)))); }
    shown = i; wasReady = ready;
    neck?.set?.(t, after, ready);
  };
  const title = t => pretty(t.chord.name) + (t.shape && list.some(x => x.chord.name === t.chord.name && key(x) !== key(t)) ? ' · ' + place(t) : '');
  const key = t => t.chord.name + (t.shape?.frets.join() || '');
  // Which string each "P" picks: up through the chord and back.
  const route = t => { const on = t?.shape ? t.shape.frets.map((f, i) => (f === null || (ex.hit && (i < ex.hit[0] || i > ex.hit[1])) ? -1 : i)).filter(i => i >= 0) : []; return [...on, ...on.slice(1, -1).reverse()]; };
  const picked = (t, i) => { const r = route(t); return r[[...strum.slice(0, i)].filter(c => c === 'P').length % r.length]; };
  const numbers = t => { if (strip && strum.includes('P')) strip.cells.forEach((c, i) => { if (strum[i] === 'P') c.querySelector('b').textContent = 6 - picked(t, i); }); };
  const setStrum = (value, st) => {
    strum = value || ''; style = st;
    strip = strum ? lane(strum, ex.drums && style) : null;
    foot.replaceChildren(...(strip ? [strip.node, h('p.g-legend', {}, legend(strum, ex.mute).map(([a, b]) => h('span', {}, h('b', {}, a), ' ' + b)))] : []), ...(ex.tip ? [h('p.g-tip', {}, ex.tip)] : []));
    if (list[shown]) numbers(list[shown]);
  };
  const setList = bars => {
    list = bars; total = list.reduce((n, t) => n + t.beats, 0) * 4; shown = -1; wasReady = null;
    neck = solo ? field(solo, bass ? M.BASS : M.TUNING, 'Notes to play with') : ex.mute ? flat() : !list.length ? null : bass ? bassHand(list) : hand(list, { hit: ex.hit, label: 'Where your fingers go' });
    const firsts = list.map((_, i) => i).filter(i => list.findIndex(t => key(t) === key(list[i])) === i);
    picks.replaceChildren(...(firsts.length > 1 && !solo ? firsts.map(i => h('button', { type: 'button', value: key(list[i]), title: 'Show and hear ' + pretty(list[i].chord.name), onclick: () => { if (root.Sound.active) return; set(i); root.Sound.playNotes(bass ? list[i].bass.notes.map(n => n.midi) : [notes(list[i])], 0.28); } }, title(list[i]))) : []));
    const chords = list.length > 0 && !ex.mute;
    top.replaceChildren(...[chords && h('div.g-name', {}, name, num), chords && next, ex.cue && cue].filter(Boolean));
    top.hidden = !top.children.length;
    const words = ex.mute ? h('ul.g-rows', {}, h('li.g-play', {}, h('span', {}, 'Lay your fingers flat across all six strings. Touch them, but do not press.'))) : !solo && !bass && list.length ? rows : null;
    stage.replaceChildren(...[neck && h('div', {}, neck.node, solo && h('p.g-legend', {}, solo.aim !== undefined ? h('span', {}, h('i.aim'), ' land here') : [h('span', {}, h('i.root'), ' root of the chord'), h('span', {}, h('i.tone'), ' chord note')], h('span', {}, h('i.soft'), ' on the way')), neck.set && !solo && !bass && h('div.g-tools', {}, picks, numbersOrNotes(node)), bass && h('div.g-tools', {}, picks)), words].filter(Boolean));
    stage.classList.toggle('one', !words); stage.hidden = !neck;
    if (list.length) set(0); else neck?.set?.(null);
  };
  const notes = t => t.shape.frets.map((f, i) => (f === null || (ex.hit && (i < ex.hit[0] || i > ex.hit[1])) ? null : M.TUNING[i] + f)).filter(n => n !== null);
  const locate = pos => { let at = 0; const i = list.findIndex(t => (at += t.beats * 4) > pos); return { i, left: at - pos }; };
  node.append(top, stage, foot);
  setList(ex.list); setStrum(ex.strum, ex.groove);
  if (ex.cue) cue.textContent = '';
  return {
    node, setList, setStrum,
    // Follows the band: called for every sixteenth that is heard.
    at(hit) {
      const pos = hit.counting ? 0 : hit.bar * 16 + hit.step;
      if (list.length) {
        const { i, left } = locate(pos % total);
        set(i, !hit.counting && list.length > 1 && left <= (list[i].beats > 1 ? 4 : 2));
      }
      if (ex.cue) { const word = hit.counting ? 'Get ready' : ex.cue[hit.bar % ex.cue.length]; if (cue.textContent !== word) { cue.textContent = word; cue.classList.toggle('rest', /^(rest|silent)/i.test(word)); } }
      if (!strip) return;
      if (hit.counting) return strip.now(-1);
      const per = 16 / strum.length, k = Math.floor(hit.step / per), c = strum[k], fresh = hit.step % per === 0;
      strip.now(k);
      if (!fresh || c === '.' || !neck) return;
      const t = list[shown];
      if (neck.play) neck.play(t, c);
      else if (c === 'P') neck.flash([picked(t, k)]);
      else if (c !== 'X' && !solo) { const on = ex.mute || !t ? [0, 1, 2, 3, 4, 5] : route(t).slice(0, new Set(route(t)).size); neck.flash(UP.includes(c) || (!DOWN.includes(c) && k % 2) ? [...on].reverse() : on, c === 'x' || 'dum'.includes(c) ? 160 : 380); }
    },
    stop() { strip?.now(-1); if (ex.cue) cue.textContent = ''; if (list.length) set(0); },
    // Plays the exercise as it is drawn.
    sound(step, t, sixteenth, bus) {
      const S = root.Sound, per = 16 / (strum.length || 16), at = step % 16;
      if (!strum || at % per) return;
      const k = at / per, c = strum[k], where = total ? locate(step % total) : { i: -1, left: 16 }, now = list[where.i];
      if (c === '.') return;
      if (c === 'X') return S.dead(t, 2.4, bus);
      if (c === 'x' || ex.mute || !now) return S.dead(t, c === 'x' ? 0.9 : 1.7, bus);
      let gap = 1; while (k + gap < strum.length && strum[k + gap] === '.') gap++;
      const ring = Math.min(gap * per, where.left) * sixteenth, up = UP.includes(c), short = 'du'.includes(c);
      if (c === 'P') { const i = picked(now, k); return S.pluck(M.TUNING[i] + now.shape.frets[i], t, { vel: 0.6, length: Math.min(where.left * sixteenth, 1.6), dest: bus }); }
      S.strum(notes(now), t, { up, vel: 0.62, spread: short ? 0.006 : 0.012, length: c === 'm' ? Math.min(0.16, ring) : short ? Math.min(0.13, ring) : Math.min(ring, 1.8), tone: c === 'm' ? 1100 : undefined, dest: bus });
    },
    get strum() { return strum; }
  };
}

// Reads the fields of a lesson step, a warm-up or a jam.
function spec(st, inst = 'guitar') {
  const bass = inst === 'bass', text = st.hold ?? (st.mute ? '' : st.bars);
  const list = Array.isArray(text) ? text.map(b => bar(b, { ...st, bass })) : parseHold(text, { near: st.near, grip: st.grip, bass });
  const key = st.key && { tonic: st.key.replace('m', ''), mode: st.key.endsWith('m') ? 'minor' : 'major' };
  const groove = root.Sound?.STYLES[st.style];
  return { ...st, inst, list, key, groove };
}
const wants = st => !!(st.strum || st.solo || st.mute || st.hold);
// An exercise with its picture on top and the band below.
function exercise(st, { inst, styles, ...extra } = {}) {
  const { h, player } = root.UI, S = root.Sound;
  const v = view(spec(st, inst));
  // The guide guitar steps back when the band already plays the chords.
  const can = !!st.strum && inst !== 'bass' && !styles, quiet = st.demo === false || !(st.style === 'click' || st.parts?.chords === false);
  let demo = can && !quiet && prefs().demo !== false;
  const p = player({ ...st, bars: st.bars || '', parts: st.style === 'click' ? {} : st.parts || {}, styles, ...extra, onStep: hit => v.at(hit) });
  if (can) {
    p.band.onTick = (step, t, sixteenth, bus, swung) => { if (demo) v.sound(step, swung ?? t, sixteenth, bus); };
    p.append(h('div.player-row.extras', {}, h('button.toggle', { type: 'button', 'aria-pressed': String(demo), title: 'Hear the exercise played as it is drawn', onclick: e => { demo = !demo; if (!quiet) remember('demo', demo); e.currentTarget.setAttribute('aria-pressed', String(demo)); } }, st.strum.includes('X') ? 'Hear the rhythm' : 'Hear the guitar')));
  }
  p.addEventListener('playing', e => { if (!e.detail) v.stop(); });
  if (styles) p.addEventListener('change', e => { if (e.target.matches('select')) v.setStrum(groove(S.STYLES[e.target.value], inst), S.STYLES[e.target.value]); });
  return { node: h('div.guided', {}, v.node, p), player: p, view: v };
}

// ---------- single notes ----------
// The neck for a tab: every note of the phrase, the one that sounds and the one that comes next.
// events: [{notes: [{string (1 = thinnest), fret, ops}]}]; group(i): the events to keep bright with event i.
function path(events, { tuning, finger, label = 'The notes on the neck', group, text } = {}) {
  const { h } = root.UI, n = tuning.length, cell = x => [n - x.string, x.fret];
  const places = new Map();
  for (const e of events) for (const x of e.notes) {
    if (x.fret === null) continue;
    const [i, f] = cell(x);
    places.set(i + '/' + f, x);
    for (const o of x.ops || []) if (!'bB'.includes(o.op) && Number.isInteger(o.to)) places.set(i + '/' + o.to, x);
  }
  if (!places.size) return null;
  const frets = [...places.keys()].map(k => +k.split('/')[1]), { from, to } = range(frets, frets.includes(0));
  const b = board({ from, to, tuning, label }), paint = dots(b, tuning, from, to);
  const node = h('div.g.g-path', {}, b.node);
  const label2 = (i, f) => { const note = pretty(M.FLATS[mod(tuning[i] + f)]); return text ? text(tuning[i] + f) : M.SHARPS[mod(tuning[i] + f)].length > 1 ? pretty(M.SHARPS[mod(tuning[i] + f)]) : note; };
  const arrow = root.UI.s('path', { class: 'g-arrow' }), word = root.UI.s('text', { class: 'g-word' });
  b.layer.append(arrow, word);
  let on = -2;
  // Draws event k. Fingers and notes share the dots: the switch only changes the text.
  function point(k) {
    if (k === on) return;
    on = k;
    const e = events[k], after = events.slice(k + 1).find(x => x.notes.some(y => y.fret !== null)) || events.find(x => x.notes.some(y => y.fret !== null));
    const has = (ev, i, f) => ev?.notes.some(x => x.fret !== null && n - x.string === i && x.fret === f), slides = (i, f) => e?.notes.some(x => n - x.string === i && (x.ops || []).some(o => !'bB'.includes(o.op) && o.to === f));
    const near = group ? new Set(group(Math.max(0, k)).flatMap(ev => ev.notes.filter(x => x.fret !== null).map(x => cell(x).join('/')))) : null;
    const notes = prefs().dots === 'notes' || !finger;
    paint((i, f) => {
      const id = i + '/' + f;
      if (!places.has(id)) return null;
      const cls = k >= 0 && has(e, i, f) ? 'now' : k >= 0 && slides(i, f) ? 'then' : k >= 0 && has(after, i, f) ? 'then' : near && !near.has(id) ? 'dim' : 'tone';
      return { cls, text: notes || !f ? label2(i, f) : finger(i, f) };
    });
    arrow.setAttribute('d', ''); word.textContent = '';
    const x = k >= 0 && e?.notes.find(y => y.fret !== null);
    if (!x) { if (k < 0) b.node.scrollLeft = 0; return; }
    const [i, f] = cell(x), move = (x.ops || [])[0], cx = b.x(f), cy = b.y(i);
    if (move && 'bB'.includes(move.op)) {
      // On the neck a bend pushes the string sideways: thin strings towards the thick ones, thick ones the other way.
      const dir = i >= n - 3 ? 1 : -1, d = move.to - x.fret;
      arrow.setAttribute('d', `M${cx + 19} ${cy}v${dir * 22}m-5 ${dir * -7}l5 ${dir * 8}l5 ${dir * -8}`);
      word.textContent = d < 0.75 ? 'a touch' : d === 1 ? 'like 1 fret up' : `like ${d} frets up`;
      word.setAttribute('x', cx + 28); word.setAttribute('y', cy + dir * 13 + 4);
    } else if (move && Number.isInteger(move.to)) {
      const tx = b.x(move.to), s = Math.sign(tx - cx) || 1;
      arrow.setAttribute('d', `M${cx + s * 14} ${cy}H${tx - s * 15}m${-s * 7} -5l${s * 8} 5l${-s * 8} 5`);
    }
    b.show(f || 1);
    b.flash(e.notes.map(y => n - y.string));
  }
  point(-1);
  if (finger) node.append(h('div.g-tools', {}, h('span.g-hint', {}, 'Bright: play it now. Outlined: it comes next.'), (() => { const seg = numbersOrNotes(node); seg.addEventListener('click', () => { const k = on; on = -2; point(k); }); return seg; })()));
  else node.append(h('div.g-tools', {}, h('span.g-hint', {}, 'Bright: play it now. Outlined: it comes next.')));
  return { node, point, refresh() { const k = on; on = -2; point(k); } };
}
// The same for a parsed tab (tab.js).
function tabNeck(tab, trick) {
  const at = trick.finger ? null : handAt({ ...tab, ring: trick.ring });
  const finger = trick.finger ? () => trick.finger : at ? (_, f) => (f < at || f > at + 3 ? '' : f - at + 1) : null;
  return path(tab.events, { tuning: root.Tab.TUNINGS[trick.inst], finger });
}

// Two chords side by side for the one-minute changes: how to get from one to the other.
function pair(first = 'Em', second = 'C') {
  const { h } = root.UI, names = ['Em', 'E', 'Am', 'A', 'Dm', 'D', 'C', 'G', 'F', 'Bm', 'B7', 'E7', 'A7'];
  const v = view(spec({ hold: `${first} ${second}` }));
  const pick = [first, second], select = k => h('select', { 'aria-label': k ? 'Second chord' : 'First chord', onchange: e => { pick[k] = e.target.value; v.setList(parseHold(pick.join(' '))); } }, names.map(n => h('option', { value: n, selected: n === pick[k] }, n)));
  return h('div.guided', {}, h('div.player-row', {}, h('span.inline', {}, 'From ', select(0), ' to ', select(1))), v.node);
}
root.Guide = { parseHold, positions, groove, handAt, spec, wants, view, exercise, path, tabNeck, pair, words };
})(typeof window === 'undefined' ? globalThis : window);
