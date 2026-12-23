// Shared building blocks: chord diagrams, neck maps and the practice player.
(root => {
'use strict';
const M = root.Music, S = root.Sound;
const { pretty } = M;
const NS = 'http://www.w3.org/2000/svg';

function h(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className += (node.className ? ' ' : '') + v;
    else if (k === 'style') node.style.cssText = v;
    else if (k in node && !['list', 'form'].includes(k) && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false));
  return node;
}
function s(tag, attrs = {}, ...kids) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, v);
  node.append(...kids.map(String));
  return node;
}

// ---------- chord diagram ----------
function chordFig(c, { near, triad, caption = true, play = true } = {}) {
  if (typeof c === 'string') c = M.chord(c);
  const shape = triad ? M.triad(c, near) : M.guitar(c, near);
  const used = shape.frets.filter(n => n);
  const base = used.length && Math.max(...used) > 4 ? Math.min(...used) : 1;
  const left = 20, top = 26, sw = 15, fh = 19;
  const fig = s('svg', { viewBox: '0 0 120 132', role: 'img', 'aria-label': `${c.name}: strings low to high ${shape.frets.map(n => n ?? 'x').join(' ')}` });
  for (let i = 0; i <= 5; i++) fig.append(s('line', { x1: left, x2: left + sw * 5, y1: top + fh * i, y2: top + fh * i, class: i === 0 && base === 1 ? 'nut' : 'fret' }));
  for (let i = 0; i < 6; i++) fig.append(s('line', { x1: left + sw * i, x2: left + sw * i, y1: top, y2: top + fh * 5, class: 'string' }));
  if (base > 1) fig.append(s('text', { x: left + sw * 5 + 15, y: top + fh / 2 + 4, class: 'base' }, base));
  // Barre: the lowest fret, when it covers both edges of the shape.
  const low = Math.min(...used), at = shape.frets.map((n, i) => (n === low ? i : -1)).filter(i => i >= 0);
  if (!shape.open && !triad && at.length > 1 && used.length > 4) fig.append(s('rect', { x: left + sw * at[0] - 6.5, y: top + fh * (low - base + 0.5) - 6.5, width: sw * (at.at(-1) - at[0]) + 13, height: 13, rx: 6.5, class: 'barre' }));
  shape.frets.forEach((n, i) => {
    const x = left + sw * i;
    if (n === null) fig.append(s('text', { x, y: top - 8, class: 'mute' }, '×'));
    else if (n === 0) fig.append(s('circle', { cx: x, cy: top - 11, r: 4, class: 'openstring' }));
    else {
      const y = top + fh * (n - base + 0.5), rootnote = M.mod(M.TUNING[i] + n) === c.pc;
      fig.append(s('circle', { cx: x, cy: y, r: 7, class: rootnote ? 'dot rootnote' : 'dot' }), s('text', { x, y: y + 3.4, class: rootnote ? 'deg on' : 'deg' }, shape.fingers[i]));
    }
  });
  const label = caption && h('span.chord-name', {}, pretty(c.name));
  if (!play) return h('span.chord-fig', {}, label, fig);
  return h('button.chord-fig', { type: 'button', title: 'Hear ' + pretty(c.name), 'aria-label': 'Hear ' + pretty(c.name), onclick: () => (triad ? S.playNotes([M.shapeNotes(shape)]) : S.playChord(c, { near })) }, label, fig);
}

// The notes of a chord on four strings, from the root up to its octave, inside one hand position.
const DEGREE = ['1', '♭9', '9', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'];
function bassFig(c) {
  if (typeof c === 'string') c = M.chord(c);
  const { string, fret, from, notes } = M.bassShape(c);
  const left = 34, top = 26, sw = 18, fh = 19;
  const fig = s('svg', { viewBox: '0 0 120 132', role: 'img', 'aria-label': `${c.name} on bass, root on the ${string ? 'A' : 'E'} string, fret ${fret}` });
  for (let i = 0; i <= 5; i++) fig.append(s('line', { x1: left, x2: left + sw * 3, y1: top + fh * i, y2: top + fh * i, class: i === 0 && from === 1 ? 'nut' : 'fret' }));
  for (let i = 0; i < 4; i++) fig.append(s('line', { x1: left + sw * i, x2: left + sw * i, y1: top, y2: top + fh * 5, class: 'string' }));
  if (from > 1) fig.append(s('text', { x: left + sw * 3 + 17, y: top + fh / 2 + 4, class: 'base' }, from));
  for (const n of notes) {
    const x = left + sw * n.string, y = n.fret ? top + fh * (n.fret - from + 0.5) : top - 11, step = M.mod(n.midi - notes[0].midi);
    fig.append(s('circle', { cx: x, cy: y, r: 7.5, class: step ? 'dot' : 'dot rootnote' }), s('text', { x, y: y + 3.2, class: step ? 'deg' : 'deg on' }, DEGREE[step]));
  }
  return h('button.chord-fig', { type: 'button', title: 'Hear ' + pretty(c.name), 'aria-label': 'Hear the notes of ' + pretty(c.name), onclick: () => S.playNotes(notes.map(n => n.midi), 0.28, 0.9) }, h('span.chord-name', {}, pretty(c.name)), fig);
}
// The picture of a chord for the instrument the visitor plays.
const shapeFig = c => (root.Site?.inst === 'bass' ? bassFig(c) : chordFig(c));

// ---------- neck map ----------
// marks(pc, string, fret) -> {cls, text} | null. Strings: 0 = low E. Pass tuning: Music.BASS for a bass.
function neck({ from = 0, to = 12, marks, onpick, tuning = M.TUNING, label = tuning === M.BASS ? 'Bass neck' : 'Guitar neck' }) {
  const last = tuning.length - 1;
  const cols = to - from + 1, fw = 58, sg = 27, left = 30, top = 14;
  const w = left + cols * fw + 6, height = top + sg * last + 34;
  const fig = s('svg', { viewBox: `0 0 ${w} ${height}`, role: onpick ? 'group' : 'img', 'aria-label': label, class: 'neck' });
  const fx = f => left + (f - from) * fw;
  const woodFrom = from === 0 ? 1 : from;
  fig.append(s('rect', { x: fx(woodFrom), y: top - 7, width: fx(to) + fw - fx(woodFrom), height: sg * last + 14, rx: 4, class: 'wood' }));
  for (let f = woodFrom; f <= to; f++) {
    if ([3, 5, 7, 9, 15, 17].includes(f)) fig.append(s('circle', { cx: fx(f) + fw / 2, cy: top + sg * last / 2, r: 5, class: 'inlay' }));
    if (f === 12) for (const y of [last / 2 - 1, last / 2 + 1]) fig.append(s('circle', { cx: fx(f) + fw / 2, cy: top + sg * y, r: 5, class: 'inlay' }));
    fig.append(s('line', { x1: fx(f) + fw, x2: fx(f) + fw, y1: top - 7, y2: top + sg * last + 7, class: 'fret' }));
    fig.append(s('text', { x: fx(f) + fw / 2, y: height - 6, class: 'fretno' }, f));
  }
  fig.append(s('line', { x1: fx(woodFrom), x2: fx(woodFrom), y1: top - 7, y2: top + sg * last + 7, class: from <= 1 ? 'nut' : 'fret' }));
  const groups = [];
  for (let i = last; i >= 0; i--) {
    const y = top + sg * (last - i);
    fig.append(s('line', { x1: from === 0 ? fx(1) - fw * 0.5 : fx(from), x2: fx(to) + fw, y1: y, y2: y, class: 'string', 'stroke-width': (tuning === M.BASS ? 2 : 1) + (last - i) * 0.35 }));
    fig.append(s('text', { x: 10, y: y + 4, class: 'stringname' }, ['E', 'A', 'D', 'G', 'B', 'e'][i]));
    for (let f = from; f <= to; f++) {
      const g = s('g', { class: 'note' });
      const x = fx(f) + fw / 2;
      if (onpick) g.append(s('rect', { x: fx(f), y: y - sg / 2, width: fw, height: sg, class: 'hit' }));
      g.append(s('circle', { cx: x, cy: y, r: 11 }), s('text', { x, y: y + 4 }));
      if (onpick) {
        g.setAttribute('role', 'button'); g.setAttribute('tabindex', '-1');
        g.setAttribute('aria-label', `String ${last + 1 - i}, fret ${f}`);
        g.addEventListener('click', () => onpick({ string: i, fret: f, midi: tuning[i] + f, g }));
      }
      g.data = { pc: M.mod(tuning[i] + f), string: i, fret: f };
      groups.push(g); fig.append(g);
    }
  }
  const wrap = h('div.neck-wrap', { tabindex: '0', role: 'region', 'aria-label': label }, fig);
  wrap.update = fn => groups.forEach(g => {
    const m = fn(g.data.pc, g.data.string, g.data.fret);
    g.setAttribute('class', 'note' + (m ? ' on ' + (m.cls || '') : ''));
    g.lastChild.textContent = m ? m.text ?? '' : '';
  });
  if (marks) wrap.update(marks);
  return wrap;
}
// Marks for a scale; chord tones of `c` stand out, its root most of all.
const scaleMarks = (rootPc, steps, names, c, range) => (p, string, fret) => {
  if (range && (fret < range[0] || fret > range[1])) return null;
  const k = steps.indexOf(M.mod(p - rootPc));
  const tone = c ? c.pcs.indexOf(p) : -1;
  if (k < 0 && tone < 0) return null;
  const text = tone >= 0 ? pretty(c.tones[tone]) : pretty(names[k]);
  return { cls: c ? (tone === 0 ? 'root' : tone > 0 ? 'tone' : 'soft') : k === 0 ? 'root' : 'tone', text };
};

// ---------- strumming / step pattern ----------
function pattern(steps, label = 'Strumming pattern') {
  const names = { D: '↓', U: '↑', x: '×', S: '▪', A: '↓', X: '●' };
  const count = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a'];
  const step = steps.length === 8 ? 2 : 1;
  return h('div.pattern', { role: 'img', 'aria-label': label + ': ' + [...steps].map((c, i) => (c === '.' ? '' : count[i * step] + ' ' + { D: 'down', U: 'up', x: 'mute', S: 'stab', X: 'hit' }[c])).filter(Boolean).join(', '), style: `--n:${steps.length}` },
    [...steps].map((c, i) => h('div.pat-cell' + (c === '.' ? '' : '.' + { D: 'down', U: 'up', x: 'mute', S: 'stab', A: 'down', X: 'down' }[c]) + (i * step % 4 ? '' : '.beat'), {}, h('b', {}, names[c] || ''), h('small', {}, count[i * step]))));
}

const toBars = (text, beats = 4) => String(text).split(/\s+/).filter(Boolean).map(t => { const [name, b] = t.split(':'); return { chord: M.chord(name), beats: Number(b) || beats }; });

// ---------- practice player ----------
function player({ bars, style = 'pop', bpm = 80, target, guitar = false, near, parts = {}, clickOn, sub, gap, ramp, styles, countIn = 1, strip = true, onStep, onTempo, label = 'Play' }) {
  let list = typeof bars === 'string' ? toBars(bars) : bars || [];
  const only = style === 'click';
  const band = new S.Band({ bars: list, bpm, style, guitar, near, countIn, clickOn, sub, gap, ramp, parts: { click: only, ...parts } });
  const play = h('button.stomp', { type: 'button', 'aria-pressed': 'false', onclick: () => band.toggle() }, h('i.led'), h('span', {}, label));
  const value = h('output', {}, bpm);
  const range = h('input', { type: 'range', min: '40', max: '200', value: String(bpm), 'aria-label': 'Tempo', oninput: e => setBpm(+e.target.value) });
  const setBpm = n => { band.bpm = Math.min(200, Math.max(40, Math.round(n))); value.textContent = band.bpm; range.value = band.bpm; onTempo?.(band.bpm); };
  band.onTempo = n => setBpm(n);
  const beats = [0, 1, 2, 3].map(() => h('i'));
  const chips = h('div.chips-row');
  const drawStrip = () => { chips.replaceChildren(...(strip ? list.map(b => h('div.chip', { style: `--beats:${b.beats}` }, h('b', {}, pretty(b.chord.name)), h('i'))) : [])); };
  drawStrip();
  const toggles = only ? [] : [['drums', 'Drums'], ['bass', 'Bass'], ['chords', 'Chords'], ['click', 'Click']].filter(([k]) => list.length || k === 'drums' || k === 'click').map(([k, text]) =>
    h('button.toggle', { type: 'button', 'aria-pressed': String(!!band.parts[k]), onclick: e => { band.parts[k] = !band.parts[k]; e.currentTarget.setAttribute('aria-pressed', String(band.parts[k])); } }, text));
  const styleSelect = styles && h('label.inline', {}, 'Groove ', h('select', { onchange: e => { band.style = e.target.value; } }, styles.map(k => h('option', { value: k, selected: k === style }, S.STYLES[k].label))));
  band.onState = on => {
    play.setAttribute('aria-pressed', String(on));
    play.lastChild.textContent = on ? 'Stop' : label;
    if (!on) { [...chips.children].forEach(c => c.classList.remove('now')); beats.forEach(b => b.classList.remove('on')); }
    el.dispatchEvent(new CustomEvent('playing', { detail: on, bubbles: true }));
  };
  let shown = -2;
  band.onStep = hit => {
    beats.forEach((b, i) => b.classList.toggle('on', i === hit.beat && hit.step % 4 < 2));
    el.classList.toggle('silent', !!hit.silent);
    if (hit.counting) play.lastChild.textContent = String(hit.beat + 1);
    else if (play.lastChild.textContent !== 'Stop') play.lastChild.textContent = 'Stop';
    if (hit.index !== shown) { shown = hit.index; [...chips.children].forEach((c, i) => c.classList.toggle('now', i === shown)); }
    const chip = chips.children[hit.index];
    if (chip) chip.style.setProperty('--left', 1 - hit.left / (list[hit.index].beats * 4));
    onStep?.(hit, list[hit.index]);
  };
  const el = h('div.player', {},
    chips,
    h('div.player-row', {}, play, h('div.beats', { 'aria-hidden': 'true' }, beats),
      h('div.tempo', {}, h('button', { type: 'button', 'aria-label': 'Slower by 4', onclick: () => setBpm(band.bpm - 4) }, '−'), h('span', {}, value, h('small', {}, 'BPM')), h('button', { type: 'button', 'aria-label': 'Faster by 4', onclick: () => setBpm(band.bpm + 4) }, '+'), range),
      target && h('span.target', {}, 'Goal ', h('b', {}, target))),
    (toggles.length || styleSelect) && h('div.player-row.extras', {}, toggles, styleSelect));
  Object.assign(el, { band, setBpm, setBars: next => { list = typeof next === 'string' ? toBars(next) : next; band.setBars(list); shown = -2; drawStrip(); } });
  return el;
}

// Space plays, arrows change tempo, unless the visitor is typing.
function keys(getPlayer, extra = {}) {
  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input,select,textarea,dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
    const p = getPlayer();
    if (e.code === 'Space' && p && !e.target.closest?.('button,a,summary')) { e.preventDefault(); p.band.toggle(); }
    else if (e.key === 'ArrowUp' && p?.band.playing) { e.preventDefault(); p.setBpm(p.band.bpm + 2); }
    else if (e.key === 'ArrowDown' && p?.band.playing) { e.preventDefault(); p.setBpm(p.band.bpm - 2); }
    else extra[e.key]?.(e);
  });
}
// "How did it go?" buttons shared by lessons, tricks and the session.
function rating(id, getBpm, done, top) {
  return h('div.rating', { role: 'group', 'aria-label': 'How did it go?' }, h('p', {}, 'How did it go?'),
    [['hard', 'Still hard', 'again tomorrow, a bit slower'], ['ok', 'Getting there', 'again in a few days'], ['clean', 'Clean', top ? 'a longer rest' : 'longer rest, a bit faster']].map(([r, t, sub]) =>
      h('button', { type: 'button', class: r, onclick: () => { const s = root.Store.rate(id, r, getBpm(), new Date(), top); done?.(r, s); } }, h('b', {}, t), h('small', {}, sub))));
}
const when = n => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
let toastTimer;
function toast(text) {
  let box = document.querySelector('.toast');
  if (!box) document.body.append(box = h('div.toast', { role: 'status' }));
  box.textContent = text; box.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
}
function download(name, bytes, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
root.UI = { h, s, chordFig, bassFig, shapeFig, neck, scaleMarks, pattern, toBars, player, keys, rating, when, toast, download };
})(window);
