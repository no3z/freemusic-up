// Bridge engine: turns "my chorus is Em C G D" into bridges that leave home,
// show something new and set up the return. Pure functions, no DOM.
(root => {
'use strict';
const M = root.Music;
const { mod, pretty } = M;

const MOODS = {
  lift: { label: 'Uplifting', hint: 'Opens up and makes the chorus feel bigger.' },
  sad: { label: 'Melancholy', hint: 'Softer, inward, leans on minor chords.' },
  dark: { label: 'Dark', hint: 'Borrowed chords from outside the key.' },
  dream: { label: 'Dreamy', hint: 'Major 7ths and 9ths that float.' },
  soul: { label: 'Soul / funk', hint: 'Sevenths moving in fourths.' },
  dub: { label: 'Reggae / dub', hint: 'Few changes, lots of room for the bass.' },
  bare: { label: 'Minimal', hint: 'One held colour, then the return.' }
};
// Three-chord bodies, as numerals against the major scale.
const BODIES = {
  minor: {
    lift: ['bVI bVII iv', 'bVI bIII bVII', 'bIII bVII bVI', 'iv bVI bVII', 'bVI bIII iv'],
    sad: ['iv bVI bIII', 'bVI v iv', 'bIII v iv', 'iv bIII bVI', 'iv i bVI'],
    dark: ['iv bII bVI', 'bVI bII iv', 'bII bVI iv', 'iv bII iv', 'bVI iv bII'],
    dream: ['bVImaj7 bIImaj7 iv9', 'bVImaj7 bIIImaj7 iv7', 'iv9 bVIIadd9 bIIImaj7', 'bVImaj9 v7 iv9', 'bIIImaj7 bVImaj7 iv9'],
    soul: ['iv7 bVII7 bIIImaj7', 'bVImaj7 v7 iv7', 'iv9 v7 bVImaj7', 'iv7 bVII9 bVImaj7', 'bIIImaj7 bVImaj7 iim7b5'],
    dub: ['iv iv bVI', 'bVI bVII iv', 'iv7 v7 iv7', 'bIII bVII iv', 'bVI bVI iv'],
    bare: ['bVImaj7 bVImaj7 bVImaj7', 'iv7 iv7 iv7', 'iv iv bVI', 'bIII bIII bVI']
  },
  dorian: {
    lift: ['bIII bVII IV', 'v bVII IV', 'bVII IV bIII', 'ii IV bVII'],
    sad: ['v bIII ii', 'v IV bIII', 'bVII v bIII', 'ii bIII v'],
    dark: ['v bVI iv', 'bVI bII v', 'ii bII bIII', 'bVI iv bII'],
    dream: ['v7 bIIImaj7 bVIImaj7', 'bIIImaj7 IV6 v7', 'ii7 IVadd9 bIIImaj7', 'bVIImaj7 bIIImaj7 ii7'],
    soul: ['ii7 v7 IV9', 'bIIImaj7 ii7 v7', 'v7 IV7 bIIImaj7', 'bVIImaj7 v7 IV9'],
    dub: ['v v IV', 'IV IV bIII', 'bVII IV v', 'bIII IV bIII'],
    bare: ['bIIImaj7 bIIImaj7 bIIImaj7', 'IV IV IV', 'v7 v7 bIIImaj7']
  },
  major: {
    lift: ['vi IV ii', 'IV vi ii', 'ii vi IV', 'IV iii vi', 'vi iii IV'],
    sad: ['vi iii ii', 'vi ii iv', 'iii vi iv', 'ii iv vi', 'iii IV iv'],
    dark: ['iv bVI bVII', 'bVI bIII iv', 'vi bVI iv', 'bVI bVII iv', 'bIII bVII iv'],
    dream: ['IVmaj7 iii7 vi9', 'bVImaj7 IVmaj7 ii9', 'iii7 vi7 IVmaj7', 'IVmaj9 vi9 bVImaj7', 'ii9 bVIIadd9 IVmaj7'],
    soul: ['IVmaj7 iii7 vi7', 'iii7 VI7 ii7', 'ii9 iii7 IVmaj7', 'vi7 II9 ii7', 'IVmaj7 iv6 iii7'],
    dub: ['vi vi IV', 'ii iii IV', 'IV iii ii', 'bVII IV vi', 'IV IV ii'],
    bare: ['IVmaj7 IVmaj7 IVmaj7', 'vi vi IV', 'ii7 ii7 ii7', 'iv iv iv']
  }
};
BODIES.mixolydian = Object.fromEntries(Object.entries(BODIES.major).map(([mood, list]) => [mood, [
  ...({ lift: ['bVII IV ii', 'v bVII IV'], sad: ['v vi IV'], dark: ['bIII bVII iv'], dream: ['bVIImaj7 IVmaj7 v7'], soul: ['v7 IVmaj7 ii7'], dub: ['bVII bVII IV'], bare: ['bVIIadd9 bVIIadd9 bVIIadd9'] }[mood]), ...list]]));

const ENDINGS = {
  pull: { label: 'Strong pull', hint: 'The dominant 7th: the classic “here it comes”.' },
  build: { label: 'Suspend, then pull', hint: 'Holds the tension one step longer.' },
  soft: { label: 'Soft landing', hint: 'Slides back without the big announcement.' },
  sly: { label: 'Slide from above', hint: 'Tritone substitute, a semitone over home.' },
  up: { label: 'Key change up', hint: 'The last chorus comes back a whole step higher.' }
};

const at = (root, semis, degree, q) => M.make(M.spell(root, semis, degree), q);
const same = (a, b) => a && b && a.pc === b.pc && M.isMinor(a) === M.isMinor(b);

function endingChords(type, land, long) {
  const r = land.root, minor = M.isMinor(land);
  const V7 = at(r, 7, 5, '7');
  if (type === 'pull') return long ? [at(r, 7, 5, ''), V7] : [V7];
  if (type === 'build') return [at(r, 7, 5, '7sus4'), V7];
  if (type === 'soft') {
    if (minor) return long ? [at(r, 8, 6, ''), at(r, 10, 7, '')] : [at(r, 10, 7, '')];
    return long ? [at(r, 5, 4, ''), at(r, 5, 4, 'm')] : [at(r, 5, 4, 'm')];
  }
  if (type === 'sly') { const b2 = at(r, 1, 2, '7'); return long ? [V7, b2] : [b2]; }
  const up = shift(land, 2);
  return long ? [V7, at(up.root, 7, 5, '7')] : [at(up.root, 7, 5, '7')];
}
function shift(c, n) {
  const flat = /b/.test(c.root) || c.root === 'F';
  const name = p => (flat ? M.FLATS : M.SHARPS)[mod(p + n)].replace('A#', 'Bb').replace('D#', M.isMinor(c) ? 'D#' : 'Eb').replace('G#', M.isMinor(c) ? 'G#' : 'Ab');
  return M.make(name(c.pc), c.q, c.bass ? name(c.bassPc) : null);
}
function recolour(c, key, colour) {
  if (colour === 'plain') return M.make(c.root, { maj7: '', maj9: '', add9: '', 6: '', 7: '', 9: '', m7: 'm', m9: 'm', m6: 'm', m7b5: 'dim' }[c.q] ?? c.q);
  if (colour === 'rich') {
    if (c.q === 'm') return M.make(c.root, 'm7');
    if (c.q === '') { const own = M.diatonic(key, true).find(d => d.pc === c.pc && !M.isMinor(d)); return M.make(c.root, own ? own.q : 'maj7'); }
  }
  return c;
}

function generate({ loop, key, mood = 'lift', bars = 8, ending = 'pull', colour = 'mood', landing }) {
  const land = landing || loop[0] || M.diatonic(key)[0];
  const tail = endingChords(ending, land, bars === 8);
  const inLoop = c => loop.some(l => same(l, c));
  const ideas = BODIES[key.mode][mood].map((body, order) => {
    const chords = body.split(' ').map(t => recolour(M.fromRoman(t, key), key, colour));
    const list = chords.map(c => ({ chord: c, beats: bars === 8 ? 8 : 4 }));
    // A two-chord ending shares the last bar in a 4-bar bridge.
    tail.forEach(c => list.push({ chord: c, beats: bars === 8 ? 4 : 4 / tail.length, tail: true }));
    let score = -order * 0.4;
    if (same(chords[0], land)) score -= 5; else score += 2;
    if (!inLoop(chords[0])) score += 3;
    if (same(chords[0], loop.at(-1))) score -= 3;
    score += 1.5 * new Set(chords.filter(c => !inLoop(c)).map(c => c.name)).size;
    if (chords[2].pc === tail[0].pc) score -= 4;
    if (chords.slice(1).some(c => same(c, land))) score -= 1.5;
    return { bars: list, score };
  });
  return ideas.sort((a, b) => b.score - a.score).map(i => finish(i.bars, { loop, key, ending, landing: land }));
}
// Works out where the song lands and the facts shown next to a bridge.
function finish(list, ctx) {
  const { loop, ending } = ctx;
  const landing = ending === 'up' ? shift(ctx.landing, 2) : ctx.landing;
  const fresh = [...new Map(list.map(b => b.chord).filter(c => !loop.some(l => same(l, c))).map(c => [c.pc + c.family, c])).values()];
  const last = list.at(-1).chord;
  return {
    bars: list, landing, fresh,
    awayStart: !same(list[0].chord, ctx.landing),
    leading: last.pcs.includes(mod(landing.pc - 1)) || last.pcs.includes(mod(landing.pc + 1)),
    dominant: mod(last.pc - landing.pc) === 7 && !M.isMinor(last),
    chorus: ending === 'up' ? loop.map(c => shift(c, 2)) : loop
  };
}

const shared = (a, b) => a.pcs.map((p, i) => (b.pcs.includes(p) ? a.tones[i] : null)).filter(Boolean);
const listNotes = notes => { const n = notes.map(pretty); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n.at(-1); };

function explain(list, i, ctx) {
  const { chord: c, tail } = list[i];
  const { key, landing } = ctx;
  const prev = i ? list[i - 1].chord : ctx.loop.at(-1);
  const next = i + 1 < list.length ? list[i + 1].chord : landing;
  const out = [];
  const step = mod(next.pc - c.pc);
  if (i === list.length - 1 || tail) {
    if (c.q === '7sus4') out.push(`The 4th (${pretty(c.tones[1])}) hangs where the 3rd should be, so the ear waits for it to drop.`);
    else if (mod(c.pc - landing.pc) === 7 && !M.isMinor(c)) out.push(`Dominant of ${pretty(landing.name)}. Its ${pretty(c.tones[1])} sits a semitone under ${pretty(landing.root)} and wants to rise into it.`);
    else if (mod(c.pc - landing.pc) === 1 && c.family === 'dom') out.push(`Sits a semitone above ${pretty(landing.root)}. It replaces the usual dominant: the two chords share their 3rd and 7th.`);
    else if (mod(c.pc - landing.pc) === 10) out.push(`One whole step below ${pretty(landing.root)}. It walks home instead of falling home.`);
    else if (mod(c.pc - landing.pc) === 5 && M.isMinor(c)) out.push(`The minor fourth chord: its ${pretty(c.tones[1])} slides down a semitone into ${pretty(landing.name)}.`);
    else if (c.family === 'dom' && step === 5) out.push(`Dominant 7th that falls a fifth into ${pretty(next.name)}.`);
    else out.push(`Lines up the return to ${pretty(landing.name)}.`);
  } else {
    if (i === 0) out.push(same(c, ctx.landing) ? 'Starts on the same chord as your chorus, so the contrast has to come from the arrangement.' : `Opens away from ${pretty(ctx.landing.name)}: the ear notices a new room.`);
    if (!M.inKey(c, key)) out.push(c.family === 'dom' && step === 5 ? `Borrowed dominant that leads to ${pretty(next.name)}.` : `Borrowed from outside ${M.keyName(key)}, so it adds colour.`);
    else if (M.job(c, key, next) === 'pull') out.push(`Already leaning towards ${pretty(next.name)}.`);
  }
  if (prev && !(prev.pc === c.pc && prev.q === c.q)) {
    const common = shared(c, prev);
    out.push(common.length ? `Keep ${listNotes(common)} from ${pretty(prev.name)} for a smooth change.` : `No notes in common with ${pretty(prev.name)}: a clear jump.`);
  } else if (prev) out.push('Same chord held: change the arrangement here, not the harmony.');
  return out.join(' ');
}

function swaps(list, i, ctx) {
  const { key, loop, landing } = ctx;
  const current = list[i].chord;
  const prev = i ? list[i - 1].chord : loop.at(-1);
  const next = i + 1 < list.length ? list[i + 1].chord : landing;
  const pool = [];
  const add = (c, why, bonus = 0) => { if (!pool.some(p => p.chord.name === c.name) && c.name !== current.name) pool.push({ chord: c, why, bonus }); };
  add(at(next.root, 7, 5, '7'), `Dominant of ${pretty(next.name)}`, 1.5);
  add(at(next.root, 1, 2, '7'), `Slides a semitone down to ${pretty(next.name)}`);
  M.diatonic(key).forEach(c => { if (c.family !== 'dim') add(c, 'In the key'); });
  M.diatonic(key, true).forEach(c => { if (c.family !== 'dim') add(c, 'In the key, with a 7th', -1); });
  const borrowed = M.minorish(key.mode) ? ['bIImaj7', 'IV', 'iv', 'bVI'] : ['iv', 'bVI', 'bVII', 'bIII'];
  borrowed.map(t => M.fromRoman(t, key)).filter(c => !M.inKey(c, key)).forEach(c => add(c, 'Borrowed colour', 0.6));
  add(at(next.root, 11, 7, 'dim7'), `Passing chord just under ${pretty(next.root)}`);
  for (const p of pool) {
    const link = (prev ? shared(p.chord, prev).length : 0) + shared(p.chord, next).length;
    p.score = p.bonus + link * 0.5 + (loop.some(l => same(l, p.chord)) ? 0 : 1) - (same(p.chord, next) || same(p.chord, prev) ? 2 : 0) - (same(p.chord, current) ? 0.5 : 0);
  }
  const ranked = pool.sort((a, b) => b.score - a.score);
  // Keep the list varied: at most one entry per root and family.
  const seen = new Set();
  return ranked.filter(p => { const id = p.chord.pc + p.chord.family; if (seen.has(id)) return false; seen.add(id); return true; }).slice(0, 8);
}

root.BridgeEngine = { MOODS, ENDINGS, BODIES, generate, finish, explain, swaps, shift, endingChords };
})(typeof window === 'undefined' ? globalThis : window);
