// Jam room: a backing band and a neck that follows the chords.
(() => {
'use strict';
const { h, neck, scaleMarks, shapeFig, player, keys } = UI;
const M = Music;
const { pretty } = M;
const $ = id => document.getElementById(id);
const PRESETS = [
  ['Four-chord minor', 'Am F C G', 'pop', 84], ['Roots reggae', 'Am Am Dm Dm', 'onedrop', 74], ['Minor blues', 'Am7 Am7 Dm7 Am7 E7 Am7', 'shuffle', 88],
  ['12-bar blues', 'A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7', 'shuffle', 96], ['Funk vamp', 'E9 E9 A9 E9', 'funk', 92], ['Dorian groove', 'Em Em F#m F#m', 'bigbeat', 104],
  ['Steppers dub', 'Dm Dm Bb C', 'steppers', 124], ['Dreamy', 'Cmaj7 Am9 Fmaj7 G', 'ballad', 72], ['Soul turnaround', 'Dm7 G7 Cmaj7 A7', 'half', 78], ['Jazz ii–V–I', 'Dm7 G7 Cmaj7 Cmaj7', 'swing', 112]
];
const KEY = 'music-library-jam';
let state = { bars: 'Am F C G', style: 'pop', bpm: 84, show: 'pent', zone: 'all', inst: Site.inst };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
const q = new URLSearchParams(location.hash.slice(1)); if (q.get('chords')) state.bars = q.get('chords').slice(0, 160);
state.inst = Site.inst;
if (!Object.hasOwn(Sound.STYLES, state.style)) state.style = 'pop';
let list = [], key, play, map, last, guide;

const ZONES = { all: [0, 12], open: [0, 4], five: [4, 8], seven: [7, 11] };
function marks(c) {
  const root = M.pc(key.tonic), minor = M.minorish(key.mode);
  const range = ZONES[state.zone];
  if (state.show === 'tones') return scaleMarks(root, [], [], c, range);
  if (state.show === 'scale') return scaleMarks(root, M.MODES[key.mode].scale, M.scaleNotes(key), c, range);
  const degs = minor ? [[0, 1], [3, 3], [5, 4], [7, 5], [10, 7]] : [[0, 1], [2, 2], [4, 3], [7, 5], [9, 6]];
  return scaleMarks(root, degs.map(d => d[0]), degs.map(([s, d]) => M.spell(key.tonic, s, d)), c, range);
}
function follow(bar, hit) {
  if (bar === last) return;
  last = bar;
  const i = list.indexOf(bar), next = list[(i + 1) % list.length];
  map.update(marks(bar.chord));
  $('now').textContent = pretty(bar.chord.name); $('then').textContent = pretty(next.chord.name);
  $('third').textContent = bar.chord.tones[1] ? pretty(bar.chord.tones[1]) : '';
}
// How to play the groove: the hand on each chord and the strum, or the notes of the bass line.
const groove = () => Guide.groove(Sound.STYLES[state.style], state.inst);
const how = () => guide.setStrum(groove(), Sound.STYLES[state.style]);
function drawGuide() {
  guide = Guide.view(Guide.spec({ bars: list, style: state.style, strum: groove(), drums: true }, state.inst));
  $('hands').replaceChildren(guide.node);
}
function draw() {
  const { chords, bad } = M.parseList(state.bars);
  $('bad').hidden = !bad.length && chords.length > 0;
  $('bad').textContent = chords.length ? `I don’t know “${bad.join('”, “')}”.` : 'Type at least one chord.';
  if (!chords.length) return;
  list = chords.slice(0, 24).map(chord => ({ chord, beats: 4 }));
  key = M.detectKey(chords)[0];
  $('keysay').replaceChildren('Key: ', h('b', {}, M.keyName(key)), '. Solo with ', h('b', {}, `${pretty(key.tonic)} ${M.minorish(key.mode) ? 'minor' : 'major'} pentatonic`), '.');
  if (!play) {
    // On bass, the band leaves the bass line to you.
    play = player({ bars: list, style: state.style, bpm: state.bpm, parts: { bass: state.inst !== 'bass' }, styles: Object.keys(Sound.STYLES).filter(k => k !== 'click'), onTempo: n => { state.bpm = n; keep(); }, onStep: (hit, bar) => { if (bar) follow(bar, hit); guide.at(hit); } });
    play.addEventListener('change', e => { if (e.target.matches('select')) { state.style = e.target.value; how(); keep(); } });
    play.addEventListener('playing', e => { if (!e.detail) guide.stop(); });
    let began = 0;
    play.addEventListener('playing', e => { if (e.detail) began = Date.now(); else if (began) { Store.addMinutes((Date.now() - began) / 60000); began = 0; } });
    addEventListener('pagehide', () => Sound.stop());
    $('player').append(play);
    $('record').append(Takes.panel(play, () => ({ title: list.slice(0, 8).map(b => b.chord.name).join(' ') + (list.length > 8 ? ' …' : ''), bars: state.bars, style: play.band.style, bpm: play.band.bpm, inst: state.inst })));
  } else { play.setBars(list); play.setBpm(state.bpm); play.band.style = state.style; play.querySelector('select').value = state.style; }
  if (!map) {
    map = neck({ from: 0, to: 12, tuning: state.inst === 'bass' ? M.BASS : M.TUNING, label: 'Notes to play over the current chord' });
    $('neck').replaceChildren(map);
    if (state.inst === 'bass') $('shapes-title').textContent = 'Chord notes under your hand';
  }
  last = null; follow(list[0]);
  drawGuide();
  $('shapes').replaceChildren(...[...new Map(chords.map(c => [c.name, c])).values()].map(c => shapeFig(c)));
  $('tobridge').href = 'bridge.html#' + new URLSearchParams({ loop: chords.slice(0, 8).map(c => c.name).join(' '), bpm: state.bpm, style: state.style });
  for (const [id, k] of [['show', 'show'], ['zone', 'zone']]) document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute('aria-pressed', String(b.value === state[k])));
  keep();
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* not saved */ } };
$('presets').append(...PRESETS.map(([name, bars, style, bpm]) => h('button', { type: 'button', onclick: () => { Object.assign(state, { bars, style, bpm }); $('bars').value = bars; draw(); } }, name)));
for (const id of ['show', 'zone']) document.querySelectorAll(`#${id} button`).forEach(b => { b.onclick = () => { state[id] = b.value; draw(); }; });
$('bars').value = state.bars;
let typing; $('bars').oninput = e => { clearTimeout(typing); typing = setTimeout(() => { state.bars = e.target.value; draw(); }, 300); };
draw();
keys(() => play);
})();
