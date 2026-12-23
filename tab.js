// Playable tablature: reads the short notation in tricks-data.js, draws it and plays it.
//
// A tab is a list of tokens, "string/fret:steps", with "|" between bars. String 1 is the thinnest.
//   3/7b9:2     bend fret 7 until it sounds like fret 9    3/7B9r7   bend first, pick, release
//   3/5bq       quarter-tone curl                          3/5h7p5   hammer-on, pull-off
//   3/7s9       slide      1/t12p5h8   tap, pull, hammer   3/x       dead note     3/n12  harmonic
//   after the fret: ~ vibrato, m palm mute, ' short, T thumb slap, P pop
//   1/5+2/5     together   -:2         rest
// "grid" is the number of steps in a beat (2 eighths, 3 triplets, 4 sixteenths).
(root => {
'use strict';
const M = root.Music;
const TUNINGS = { guitar: M.TUNING, bass: M.BASS };
const HARMONIC = { 12: 12, 7: 19, 5: 24 };
const CURL = 0.4;

function parseNote(text, inst, shift) {
  const m = /^(\d)\/([xnt]?)(\d*)((?:[bBrhps](?:\d+|q))*)([~m'TP]*)$/.exec(text);
  if (!m) throw new Error('Bad note ' + text);
  const tuning = TUNINGS[inst], string = +m[1], open = tuning[tuning.length - string];
  if (open === undefined) throw new Error('No string ' + text);
  const kind = m[2], fret = m[3] === '' ? null : +m[3] + shift;
  if (fret === null && kind !== 'x') throw new Error('No fret ' + text);
  const ops = [...m[4].matchAll(/([bBrhps])(\d+|q)/g)].map(([, op, to]) => ({ op, to: to === 'q' ? fret + CURL : +to + shift }));
  const midi = kind === 'x' ? null : kind === 'n' ? open + HARMONIC[fret] : open + fret;
  return { string, fret, kind, ops, flags: m[5], midi };
}
function parse(trick, shift = 0) {
  const inst = trick.inst, bars = [], events = [];
  let start = 0;
  for (const text of trick.tab.split('|')) {
    const bar = [];
    for (const token of text.trim().split(/\s+/)) {
      const [body, steps] = token.split(':');
      const dur = Number(steps || 1);
      const e = { start, dur, notes: body === '-' ? [] : body.split('+').map(n => parseNote(n, inst, shift)) };
      e.index = events.length;
      bar.push(e); events.push(e);
      start += dur;
    }
    bars.push(bar);
  }
  return { bars, events, grid: trick.grid, steps: start, strings: TUNINGS[inst].length };
}
// All sounding pitches of a note, in order (used by the checks and the captions).
const pitches = n => (n.midi === null ? [] : [n.midi, ...n.ops.map(o => n.midi + o.to - n.fret)]);

// ---------- keys ----------
// Moves a trick to another key on the same strings; null when open strings pin it down.
const movable = t => !!t.tab && !!t.key && !/\/0|\/n/.test(t.tab);
function shiftFor(trick, tonic) {
  const frets = parse(trick).events.flatMap(e => e.notes.flatMap(n => (n.fret === null ? [] : [n.fret, ...n.ops.filter(o => !'bB'.includes(o.op)).map(o => o.to)])));
  const lo = Math.min(...frets), hi = Math.max(...frets);
  const up = M.mod(M.pc(tonic) - M.pc(trick.key[0]));
  return [up, up - 12].filter(s => lo + s >= 1 && hi + s <= 20).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? null;
}
const LETTER = n => M.LETTERS.indexOf(n[0]);
function moveBars(bars, from, to) {
  return bars.split(/\s+/).filter(Boolean).map(t => {
    const [name, beats] = t.split(':'), c = M.chord(name);
    const root = M.spell(to, M.mod(c.pc - M.pc(from)), (LETTER(c.root) - LETTER(from) + 7) % 7 + 1);
    return root + c.q + (beats ? ':' + beats : '');
  }).join(' ');
}

// ---------- sound ----------
// Pitch over time for one note: [[seconds, semitones] …]
function curve(n, length, inst) {
  if (!n.ops.length && !n.flags.includes('~')) return null;
  const pre = n.ops[0]?.op === 'B';
  const segs = n.ops.length + (pre ? 0 : 1), seg = length / segs;
  let level = pre ? n.ops[0].to - n.fret : 0, busy = 0;
  const pts = [[0, level]];
  (pre ? n.ops.slice(1) : n.ops).forEach(({ op, to }, k) => {
    const target = to - n.fret;
    let from, end;
    if (op === 'h' || op === 'p') { end = (k + 1) * seg; from = end - 0.006; }
    else if (op === 's') { end = (k + 1) * seg; from = end - Math.min(0.09, seg * 0.6); }
    else { from = k * seg + seg * 0.15; end = from + Math.min(0.3, seg * 0.65); }
    pts.push([from, level], [end, target]);
    level = target; busy = end;
  });
  if (n.flags.includes('~')) {
    const depth = inst === 'bass' ? 0.25 : 0.42, from = Math.max(busy, 0.02) + Math.min(0.14, length * 0.15);
    pts.push([from, level]);
    for (let t = from + 0.02; t < length; t += 0.02) pts.push([t, level + depth * (1 - Math.cos((t - from) * 2 * Math.PI * 5.4)) / 2]);
  }
  return pts;
}
function sound(e, when, stepTime, { inst, ring, dest, drive } = {}) {
  const S = root.Sound;
  S.ctx();
  const many = Math.sqrt(e.notes.length);
  e.notes.forEach((n, i) => {
    const at = when + (e.notes.length > 2 ? i * 0.009 : 0);
    if (n.kind === 'x') return S.dead(at, (inst === 'bass' ? 1.3 : 1) / many, dest);
    const full = e.dur * stepTime;
    let length = full * (ring ? 3 : 1);
    if (n.flags.includes('m')) length = Math.min(full, 0.16);
    if (n.flags.includes("'")) length = Math.min(full, 0.13);
    const slap = /[TP]/.test(n.flags);
    const tone = n.flags.includes('m') ? 1100 : n.kind === 'n' ? 3200 : inst === 'bass' ? (slap ? 5200 : 1700) : 5200;
    if (slap) S.dead(at, n.flags.includes('P') ? 1.6 : 1.1, dest);
    S.pluck(n.midi, at, { vel: (inst === 'bass' ? 1.25 : 0.85) / many, length: Math.max(0.09, length), tone, dest: n.kind === 'n' ? dest : drive || dest, curve: curve(n, full, inst) });
  });
}

// ---------- drawing ----------
const COUNTS = { 1: [''], 2: ['', '&'], 3: ['', '&', 'a'], 4: ['', 'e', '&', 'a'] };
const bendName = semis => (semis < 0.75 ? '¼' : semis === 1 ? '½' : semis === 2 ? 'full' : semis === 3 ? '1½' : String(semis / 2));
const PICKS = { D: '↓', U: '↑' };
function draw(tab, onpick, picks) {
  const { h, s } = root.UI;
  const gap = 16, top = 46, bottom = top + gap * (tab.strings - 1), height = bottom + 34;
  const groups = [];
  const nodes = tab.bars.map((bar, b) => {
    const unit = { 2: 32, 3: 27, 4: 22 }[tab.grid] || 40;
    // A token needs room for its numbers; bends add an arrow after the number.
    const need = e => Math.max(e.dur * unit, ...e.notes.map(n => 24 + n.ops.reduce((w, o) => w + ('bB'.includes(o.op) ? 20 : 25), 0)));
    const widths = bar.map(need), left = 14, width = left + widths.reduce((a, c) => a + c, 0) + 6;
    const fig = s('svg', { viewBox: `0 0 ${width} ${height}`, width, height, style: `flex: ${width} 1 ${width}px; max-width: min(100%, ${Math.round(width * 1.5)}px)`, class: 'tab-bar', role: 'group', 'aria-label': 'Bar ' + (b + 1) });
    for (let i = 0; i < tab.strings; i++) fig.append(s('line', { x1: 0, x2: width, y1: top + i * gap, y2: top + i * gap, class: 'string' }));
    fig.append(s('line', { x1: width - 1, x2: width - 1, y1: top, y2: bottom, class: 'barline' }));
    if (!b) fig.append(s('line', { x1: 1, x2: 1, y1: top, y2: bottom, class: 'barline' }));
    let x = left;
    bar.forEach((e, i) => {
      const g = s('g', { class: 'tok' + (e.notes.length ? '' : ' rest') });
      const cx = x + 10, step = e.start % (tab.grid * 4), beat = Math.floor(step / tab.grid) + 1, sub = step % tab.grid;
      if (e.notes.length) {
        g.append(s('rect', { x: x - 4, y: 4, width: widths[i], height: height - 6, rx: 7, class: 'hit' }));
        const label = (px, y, text, cls = 'num') => {
          const w = String(text).length * 8 + 4;
          g.append(s('rect', { x: px - w / 2, y: y - 8, width: w, height: 16, rx: 4, class: 'plate' }), s('text', { x: px, y: y + 5, class: cls }, text));
        };
        let above = '';
        for (const n of e.notes) {
          const y = top + (n.string - 1) * gap;
          let px = cx, now = n.fret;
          label(px, y, n.kind === 'x' ? '×' : n.kind === 'n' ? `‹${n.fret}›` : n.ops[0]?.op === 'B' ? `(${n.fret})` : n.fret);
          if (n.kind === 't') above = 'T';
          let bentX = null;
          n.ops.forEach(({ op, to }) => {
            if (op === 'b' || op === 'B') {
              const nx = px + (op === 'B' ? 0 : 17), tip = 24;
              const from = y - 9;
              g.append(s('path', { d: op === 'B' ? `M${nx} ${from}V${tip}` : `M${px + 8} ${y - 1}Q${nx} ${y - 1} ${nx} ${tip}`, class: 'bend' }), s('path', { d: `M${nx - 4} ${tip + 6}L${nx} ${tip - 1}L${nx + 4} ${tip + 6}Z`, class: 'tip' }), s('text', { x: nx, y: 15, class: 'over' }, bendName(to - now)));
              bentX = nx; px = op === 'B' ? px : nx - 4;
            } else if (op === 'r') {
              const nx = (bentX ?? px) + 19;
              g.append(s('path', { d: `M${bentX} 24Q${nx} 24 ${nx} ${y - 10}`, class: 'bend' }), s('path', { d: `M${nx - 4} ${y - 16}L${nx} ${y - 9}L${nx + 4} ${y - 16}Z`, class: 'tip' }));
              label(nx, y, `(${to})`); px = nx;
            } else {
              const nx = px + 25;
              if (op === 's') g.append(s('line', { x1: px + 9, x2: nx - 9, y1: y + (to > now ? 5 : -5), y2: y + (to > now ? -5 : 5), class: 'bend' }));
              else g.append(s('path', { d: `M${px + 2} ${y - 9}Q${(px + nx) / 2} ${y - 18} ${nx - 2} ${y - 9}`, class: 'bend' }), s('text', { x: (px + nx) / 2, y: y - 15, class: 'tiny' }, op));
              label(nx, y, to); px = nx;
            }
            now = op === 'b' || op === 'B' ? n.fret : to;
          });
          if (n.flags.includes('~')) { const vx = (bentX ?? px) + 11; const vy = bentX && n.ops.at(-1).op === 'b' ? 20 : y - 10; g.append(s('path', { d: `M${vx} ${vy}` + 'q3 -5 6 0t6 0'.repeat(e.dur * unit > 60 ? 2 : 1), class: 'bend' })); }
          const mark = { m: 'PM', T: 'T', P: 'P' }[n.flags.replace(/[~']/g, '')];
          if (mark) above = mark;
          if (n.flags.includes("'")) above = '•';
        }
        if (!above && picks) above = PICKS[picks[e.index % picks.length]] || picks[e.index % picks.length];
        if (above) g.append(s('text', { x: cx, y: 34, class: 'over' }, above));
        g.addEventListener('click', () => onpick(e));
      } else g.append(s('text', { x: cx, y: (top + bottom) / 2 + 5, class: 'restmark' }, '–'));
      const beatStart = Number.isInteger(sub) && sub === 0;
      g.append(s('text', { x: cx, y: height - 8, class: beatStart ? 'count strong' : 'count' }, beatStart ? beat : COUNTS[tab.grid]?.[sub] ?? ''));
      fig.append(g);
      groups.push(g);
      x += widths[i];
    });
    return fig;
  });
  const node = h('div.tab', { role: 'group', 'aria-label': 'Tablature' }, nodes);
  let on = -1;
  node.point = i => { if (i === on) return; groups[on]?.classList.remove('now'); groups[i]?.classList.add('now'); on = i; if (i >= 0) { const bar = groups[i].parentNode, r = bar.getBoundingClientRect(), w = node.getBoundingClientRect(); if (r.right > w.right + 2 || r.left < w.left - 2) node.scrollLeft += r.left - w.left; } };
  return node;
}

// ---------- a trick on the page ----------
const TONICS = { minor: ['A', 'Bb', 'B', 'C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#'], major: ['A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab'] };
// extra: more options for the player (a lesson adds its goal and remembers the tempo).
function view(trick, extra = {}) {
  const { h, player } = root.UI;
  const box = h('div.trick-play'), stack = h('div.tab-stack');
  if (!trick.tab) return { node: box, player: null };
  const opts = { turns: false, drive: trick.inst === 'guitar' && !!trick.drive, lick: true };
  let tab = parse(trick), shift = 0, sheet, neck, fx = null, fxBus = null;
  const per = () => 4 / tab.grid; // sixteenths in one step
  const loop = () => tab.steps * per();
  const out = dest => { if (!opts.drive) return null; if (fxBus !== dest) { fx = root.Sound.drive(dest); fxBus = dest; } return fx; };
  const say = h('p.turn', { role: 'status' });
  const status = mine => { const text = mine === null ? '' : mine ? 'Your turn: play it back' : opts.turns ? 'Listen' : ''; if (say.textContent !== text) say.textContent = text; say.classList.toggle('mine', !!mine); };
  const p = player({ bars: trick.bars || '', style: trick.style, bpm: trick.bpm, label: 'Play', parts: { bass: trick.inst !== 'bass', ...trick.parts }, ...extra,
    onStep: hit => {
      if (hit.counting || hit.bar < 0) return;
      const at = hit.bar * 16 + hit.step, mine = opts.turns && Math.floor(at / loop()) % 2 === 1;
      const pos = at % loop() / per();
      const e = tab.events.findLast(x => x.start <= pos + 0.01);
      point(e ? e.index : -1);
      status(opts.turns ? mine : null);
    } });
  p.band.length = tab.bars.length;
  const point = i => { sheet.point(i); neck?.point(i); };
  p.addEventListener('playing', e => { if (!e.detail) { point(-1); status(null); } });
  p.band.onTick = (step, t, sixteenth, bus) => {
    const round = Math.floor(step / loop());
    if (!opts.lick || (opts.turns && round % 2)) return;
    const pos = step % loop();
    for (const e of tab.events) {
      const at = e.start * per();
      if (e.notes.length && at >= pos - 1e-6 && at < pos + 1 - 1e-6) sound(e, t + (at - pos) * sixteenth, sixteenth * per(), { inst: trick.inst, ring: trick.ring, dest: bus, drive: out(bus) });
    }
  };
  const redraw = () => {
    tab = parse(trick, shift);
    const next = draw(tab, e => { if (!p.band.playing) neck?.point(e.index); sound(e, root.Sound.ctx().currentTime + 0.02, Math.max(0.2, 0.9 / e.dur), { inst: trick.inst, drive: opts.drive ? root.Sound.drive() : null }); }, trick.picks);
    sheet = next;
    sheet.hidden = trick.sheet === false;
    // The same phrase on the neck, note by note.
    const map = root.Guide?.tabNeck(tab, trick);
    neck = map;
    stack.replaceChildren(...[sheet, map?.node].filter(Boolean));
  };
  redraw();
  const toggle = (key, text) => h('button.toggle', { type: 'button', 'aria-pressed': String(opts[key]), onclick: e => { opts[key] = !opts[key]; e.currentTarget.setAttribute('aria-pressed', String(opts[key])); if (key !== 'drive') status(null); } }, text);
  const [tonic, mode] = trick.key || [];
  const keySelect = movable(trick) && h('label.inline', {}, 'Key ', h('select', { onchange: e => {
    shift = shiftFor(trick, e.target.value);
    redraw();
    if (trick.bars) p.setBars(moveBars(trick.bars, tonic, e.target.value));
  } }, TONICS[mode].filter(k => shiftFor(trick, k) !== null).map(k => h('option', { value: k, selected: k === tonic }, M.pretty(k) + (mode === 'minor' ? ' minor' : ' major')))));
  p.append(h('div.player-row.extras', {}, toggle('lick', trick.inst === 'bass' ? 'Bass line' : 'Guitar'), toggle('turns', 'Take turns'), trick.inst === 'guitar' && toggle('drive', 'Drive'), keySelect));
  box.append(stack, say, p);
  return { node: box, player: p };
}
// The same trick with the tempo you left it at, and the buttons that bring it back for review.
function practice(trick, done) {
  const { Store, Tricks, UI } = root;
  const id = Tricks.skill(trick);
  let bpm = Store.data.skills[id]?.bpm || trick.bpm;
  const v = view(trick, { bpm, target: bpm < trick.bpm ? trick.bpm + ' BPM' : null, onTempo: n => { bpm = n; } });
  const rating = UI.rating(id, () => bpm, (r, s) => {
    if (r !== 'ok') Store.markTrick(trick.id, 'done', r === 'clean');
    done(r, s);
  }, trick.bpm);
  return { ...v, rating };
}
root.Tab = { practice, TUNINGS, parse, pitches, movable, shiftFor, moveBars, curve, sound, draw, view };
})(typeof window === 'undefined' ? globalThis : window);
