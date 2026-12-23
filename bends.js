// Bend lab: a pentatonic box, the useful bends of each note and a microphone check.
(() => {
'use strict';
const { h, s, neck } = UI;
const M = Music;
const { pretty } = M;
const $ = id => document.getElementById(id);
const DEG = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
// scale degree -> [semitones, how often you will use it (3 = all the time), what it does]
const BENDS = {
  minor: {
    0: [[2, 1, 'Up to the 9th. Sweet and a little unfinished; let it fall back to home.'], [3, 1, 'A step and a half up to the ♭3. Big and dramatic, for the top of a solo.']],
    3: [[0.4, 3, 'The blues curl: between minor and major. Your most useful nudge.'], [1, 2, 'Up to the major third. Lovely over a major or 7th chord; it clashes over a minor one.'], [2, 1, 'Up to the 4th. Tense; follow it with the ♭3 or the 1.']],
    5: [[2, 3, 'Up to the 5th. The classic bend: strong over almost every chord.'], [1, 2, 'Up to the ♭5, the blue note. Pass through it, do not stay.']],
    7: [[3, 2, 'Up to the ♭7. A cry; warm up first.'], [2, 2, 'Up to the 6th. A Dorian colour, great over funk and blues.'], [1, 1, 'Up to the ♭6. Dark, and it wants to fall back.']],
    10: [[2, 3, 'Up to home. The bend that ends the sentence.'], [1, 1, 'Up to the 7th. Very tense; go on to the 1.']]
  },
  major: {
    0: [[2, 2, 'Up to the 2nd. Open and light; come back home afterwards.']],
    2: [[2, 3, 'Up to the major 3rd. The sweet one: country, soul and ballads.'], [1, 2, 'Up to the ♭3. A bluesy shadow in a happy scale.']],
    4: [[1, 1, 'Up to the 4th. It hangs in the air; release it to the 3rd.'], [3, 1, 'A step and a half up to the 5th. Rare and singing.']],
    7: [[2, 3, 'Up to the 6th. Bright and vocal; it is everywhere in country and southern rock.'], [3, 1, 'Up to the ♭7. Turns the chord into a blues.']],
    9: [[3, 2, 'Up to home. Long and triumphant.'], [1, 2, 'Up to the ♭7. Bluesy over a 7th chord.'], [2, 1, 'Up to the 7th. Dreamy over a maj7 chord.']]
  }
};
const SIZE = n => (n < 0.75 ? '¼' : n === 1 ? '½' : n === 2 ? 'Full' : '1½');
const KEY = 'music-library-bends';
let state = { tonic: 'A', scale: 'minor', box: 0, string: 3, fret: 7, bend: 0 };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
if (!M.FLATS.includes(state.tonic) || !BENDS[state.scale] || !(state.box >= 0 && state.box < 5)) state = { tonic: 'A', scale: 'minor', box: 0, string: 3, fret: 7, bend: 0 };

const home = () => M.pc(state.tonic);
const degree = (string, fret) => M.mod(M.TUNING[string] + fret - home());
// The five boxes are the minor shapes; major uses those of its relative minor.
function box() {
  const minorRoot = state.scale === 'minor' ? home() : home() + 9, steps = [0, 3, 5, 7, 10];
  const inScale = (string, fret) => steps.includes(M.mod(M.TUNING[string] + fret - minorRoot));
  let start = M.mod(minorRoot + steps[state.box] - M.TUNING[0]);
  if (start < 2) start += 12;
  return M.TUNING.map((_, i) => { const out = []; for (let f = start - 1; out.length < 2; f++) if (inScale(i, f)) out.push(f); return out; });
}
const bends = () => BENDS[state.scale][degree(state.string, state.fret)] || [];
const chosen = () => bends()[Math.min(state.bend, bends().length - 1)];
// Same pitch on the next thinner string, to check by ear.
function twin(semis) {
  if (state.string === 5 || semis % 1) return null;
  const fret = M.TUNING[state.string] + state.fret + semis - M.TUNING[state.string + 1];
  return fret >= 0 ? { string: 5 - state.string, fret } : null;
}
const note = midi => pretty(M.FLATS[M.mod(midi)]);
function hear(semis, compare) {
  const ctx = Sound.ctx(), t = ctx.currentTime + 0.05, out = Sound.drive(), base = M.TUNING[state.string] + state.fret;
  const start = compare ? 0.9 : 0;
  if (compare) Sound.pluck(base + semis, t, { length: 0.75, dest: out });
  const e = Tab.parse({ inst: 'guitar', grid: 1, tab: `${6 - state.string}/${state.fret}${semis % 1 ? 'bq' : 'b' + (state.fret + semis)}~:1` }).events[0];
  Tab.sound(e, t + start, 1.7, { inst: 'guitar', drive: out });
}

let map;
function drawMap() {
  const frets = box(), b = chosen(), low = Math.min(...frets.flat());
  const high = Math.max(Math.max(...frets.flat()) + 1, state.fret + Math.ceil(b[0]));
  map = neck({ from: low, to: high, label: 'Pentatonic box. Choose a note to bend', onpick: ({ string, fret }) => { if (!frets[string].includes(fret)) return; Object.assign(state, { string, fret, bend: 0 }); draw(); hear(chosen()[0]); },
    marks: (p, string, fret) => {
      if (string === state.string && b && fret === state.fret + Math.ceil(b[0]) && !frets[string].includes(fret)) return { cls: 'good', text: b[0] < 1 ? '' : DEG[degree(string, fret)] };
      if (!frets[string].includes(fret)) return null;
      const d = degree(string, fret), top = Math.max(...BENDS[state.scale][d].map(x => x[1]));
      const here = string === state.string && fret === state.fret, land = b && string === state.string && fret === state.fret + b[0];
      return { cls: (land ? 'good' : d === 0 ? 'root' : top === 3 ? 'tone' : 'soft') + (here ? ' here' : ''), text: DEG[d] };
    } });
  $('map').replaceChildren(map);
}
function drawPick() {
  const base = M.TUNING[state.string] + state.fret, list = bends(), n = 6 - state.string, b = chosen(), t = twin(b[0]);
  $('picked').replaceChildren(
    h('h2', {}, `String ${n}, fret ${state.fret}: ${note(base)}, the ${DEG[degree(state.string, state.fret)]}`),
    h('div.bend-list', { role: 'group', 'aria-label': 'How far to bend' }, list.map(([semis, use, text], i) => h('button', { type: 'button', 'aria-pressed': String(i === Math.min(state.bend, list.length - 1)), onclick: () => { state.bend = i; draw(); hear(semis); } },
      h('b', {}, SIZE(semis)), h('span', {}, h('strong', {}, semis % 1 ? 'A curl, no exact note' : `${note(base)} → ${note(base + semis)}, the ${DEG[M.mod(degree(state.string, state.fret) + semis)]}`), h('small', {}, text)), h('em', {}, ['', 'now and then', 'often', 'all the time'][use])))),
    h('div.actions', {}, h('button.quiet', { type: 'button', onclick: () => hear(b[0]) }, 'Hear the bend'), !(b[0] % 1) && h('button.quiet', { type: 'button', onclick: () => hear(b[0], true) }, 'Target first, then the bend')),
    h('p.caption', {}, t && t.fret <= 22 ? `Check it by ear: string ${t.string}, fret ${t.fret} is the same note. ` : '', n >= 5 ? 'On this string pull down, towards the floor.' : n === 4 && b[0] >= 2 ? 'Heavy on this string. Use three fingers.' : ''));
  $('goal').textContent = b[0] % 1 ? `Goal: string ${n}, fret ${state.fret}, a quarter tone up. Anything between a nudge and half a step is fine.` : `Goal: string ${n}, fret ${state.fret}, from ${note(base)} up to ${note(base + b[0])}.`;
}

// ---------- microphone ----------
const W = innerWidth < 700 ? 360 : 760, H = 200;
let points = [], stop = null, held = 0, streak = 0, line, needSilence = false;
function drawTrace() {
  const semis = chosen()[0], top = Math.max(2, semis) + 0.8, y = v => H - 22 - (v + 0.4) / (top + 0.4) * (H - 34);
  const fig = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'trace', role: 'img', 'aria-label': 'Pitch of your bend over time' });
  const tol = semis < 1 ? 0.25 : 0.12;
  fig.append(s('rect', { x: 0, width: W, y: y(semis + tol), height: y(semis - tol) - y(semis + tol), class: 'zone' }));
  const base = M.TUNING[state.string] + state.fret;
  for (let k = 0; k <= Math.floor(top); k++) fig.append(s('line', { x1: 0, x2: W, y1: y(k), y2: y(k), class: k === semis ? 'aim' : '' }), s('text', { x: 8, y: y(k) - 5 }, note(base + k)));
  line = s('polyline', { points: '' }); fig.append(line);
  line.place = v => y(Math.max(-0.35, Math.min(top - 0.05, v)));
  $('trace').replaceChildren(fig);
}
function heard(midi, now) {
  const semis = chosen()[0], base = M.TUNING[state.string] + state.fret;
  if (midi === null) { if (++held > 14) needSilence = false; return; }
  held = 0;
  // The first harmonic can win for a moment: fold octaves back.
  let v = midi - base; if (v > 9) v -= 12; if (v < -9) v += 12;
  if (Math.abs(v) > 5) return;
  if (points.length && now - points.at(-1)[0] > 700) points = [];
  points.push([now, v]); points = points.filter(p => now - p[0] < 4000);
  line.setAttribute('points', points.map(([t, p]) => `${(W - (now - t) / 4000 * W).toFixed(1)},${line.place(p).toFixed(1)}`).join(' '));
  // Judge a pitch that has been held still, away from the starting note.
  const last = points.filter(p => now - p[0] < 320), vals = last.map(p => p[1]);
  if (needSilence || last.length < 6 || now - last[0][0] < 230) return;
  const lo = Math.min(...vals), hi = Math.max(...vals), mid = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (hi - lo > 0.22 || mid < Math.min(0.2, semis / 2)) return;
  needSilence = true;
  const cents = Math.round((mid - semis) * 100), good = semis < 1 ? mid >= 0.2 && mid <= 0.75 : Math.abs(cents) <= 12;
  streak = good ? streak + 1 : 0;
  if (good) Store.score('bend', streak);
  $('verdict').textContent = good ? (semis < 1 ? 'That is the curl.' : `In tune${Math.abs(cents) > 2 ? `, ${Math.abs(cents)} cents ${cents < 0 ? 'under' : 'over'}` : ', right on it'}.`) + (streak > 1 ? ` ${streak} in a row!` : ' Now do it again.') : cents < 0 ? `${-cents} cents short. Push a little further.` : `${cents} cents too far. Ease off.`;
  $('check').classList.toggle('good', good);
}
function off(text) { stop?.(); stop = null; $('listen').textContent = 'Use the microphone'; if (text) $('verdict').textContent = text; }
$('listen').onclick = async () => {
  if (stop) return off('Stopped.');
  points = []; streak = 0; needSilence = false;
  try { stop = await Sound.listen(hz => heard(hz && 69 + 12 * Math.log2(hz / 440), performance.now()), { size: 2048, lowHz: 75, highHz: 1300 }); } catch { off('No microphone access. Check by ear with “Target first, then the bend”.'); return; }
  $('listen').textContent = 'Stop'; $('verdict').textContent = 'Pick the note, bend it and hold it for a moment.';
};
addEventListener('pagehide', () => off());

function draw() {
  const frets = box();
  if (!frets[state.string].includes(state.fret)) { state.string = 3; state.fret = frets[3].find(f => BENDS[state.scale][degree(3, f)][0][1] === 3) ?? frets[3][0]; state.bend = 0; }
  $('tonic').value = state.tonic;
  document.querySelectorAll('#scale button').forEach(b => b.setAttribute('aria-pressed', String(b.value === state.scale)));
  document.querySelectorAll('#boxes button').forEach(b => b.setAttribute('aria-pressed', String(+b.value === state.box)));
  drawMap(); drawPick(); drawTrace(); points = [];
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not saved */ }
}
$('tonic').append(...M.FLATS.map(k => h('option', { value: k }, pretty(k))));
$('tonic').onchange = e => { state.tonic = e.target.value; draw(); };
$('scale').addEventListener('click', e => { if (e.target.value) { state.scale = e.target.value; state.bend = 0; draw(); } });
$('boxes').append(...[0, 1, 2, 3, 4].map(i => h('button', { type: 'button', value: String(i) }, 'Box ' + (i + 1))));
$('boxes').addEventListener('click', e => { if (e.target.value) { state.box = +e.target.value; draw(); } });
$('more').append(...Tricks.TRICKS.filter(t => t.inst === 'guitar' && t.topics.includes('bends')).map(TrickCard));
draw();
})();
