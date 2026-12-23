// Tuner, metronome trainer and backup.
(() => {
'use strict';
const { h, player, keys, toast, download } = UI;
const M = Music;
const $ = id => document.getElementById(id);
// ---------- metronome ----------
const p = player({ bars: '', style: 'click', bpm: 80, countIn: 0, label: 'Start' });
$('metro').append(p);
const seg = (id, items, apply) => { $(id).append(...items.map(([label, v], i) => h('button', { type: 'button', 'aria-pressed': String(i === 0), onclick: e => { $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); apply(v); } }, label))); };
seg('beats', [['Every beat', [0, 1, 2, 3]], ['2 and 4', [1, 3]], ['Only 1', [0]], ['Only 3', [2]]], v => { p.band.clickOn = v; });
seg('sub', [['No', 1], ['Eighths', 2], ['Triplets', 3], ['Sixteenths', 4]], v => { p.band.sub = v; });
seg('gaps', [['Off', null], ['3 bars on, 1 off', [3, 1]], ['2 on, 2 off', [2, 2]], ['1 on, 3 off', [1, 3]]], v => { p.band.gap = v; });
seg('ramp', [['Off', null], ['+2 every 4 bars', { every: 4, add: 2, max: 200 }], ['+5 every 8 bars', { every: 8, add: 5, max: 200 }]], v => { p.band.ramp = v; });
let taps = [];
$('tap').onclick = () => {
  const now = performance.now(); taps = taps.filter(t => now - t < 2500 * 3); if (taps.length && now - taps.at(-1) > 2000) taps = [];
  taps.push(now); if (taps.length > 6) taps.shift();
  if (taps.length > 2) p.setBpm(60000 / ((taps.at(-1) - taps[0]) / (taps.length - 1)));
};
keys(() => p);
// ---------- tuner ----------
const TUNINGS = {
  standard: ['Guitar, standard', 'E A D G B e', [40, 45, 50, 55, 59, 64]],
  half: ['Guitar, half step down', 'Eb Ab Db Gb Bb eb', [39, 44, 49, 54, 58, 63]],
  dropd: ['Guitar, drop D', 'D A D G B e', [38, 45, 50, 55, 59, 64]],
  dadgad: ['Guitar, DADGAD', 'D A D G A d', [38, 45, 50, 55, 57, 62]],
  openg: ['Guitar, open G', 'D G D G B d', [38, 43, 50, 55, 59, 62]],
  bass: ['Bass, 4 strings', 'E A D G', [28, 33, 38, 43]],
  bass5: ['Bass, 5 strings', 'B E A D G', [23, 28, 33, 38, 43]]
};
const TUNING_KEY = 'music-library-tuning';
const here = Object.keys(TUNINGS).filter(id => id.startsWith('bass') === (Site.inst === 'bass'));
let strings, tuning = here[0];
try { const saved = JSON.parse(localStorage.getItem(TUNING_KEY)); if (here.includes(saved)) tuning = saved; } catch { /* standard */ }
const flat = n => n.replace('b', '♭');
let stopMic = null, smooth = null, quiet = 0;
function setTuning(id) {
  tuning = id;
  const [, names, notes] = TUNINGS[id], all = names.split(' ');
  strings = notes.map((m, i) => [all[i], m]);
  $('strings').replaceChildren(...strings.map(([n, m], i) => h('button', { type: 'button', 'aria-label': `Hear string ${strings.length - i}, ${flat(n)}`, onclick: () => { Sound.ctx(); Sound.playNotes([m], 0, 2); } }, flat(n))));
  try { localStorage.setItem(TUNING_KEY, JSON.stringify(id)); } catch { /* not saved */ }
}
$('tuning').append(...here.map(id => h('option', { value: id, selected: id === tuning }, TUNINGS[id][0])));
$('tuning').onchange = e => { setTuning(e.target.value); if (stopMic) { stopTuner(); $('tune').click(); } };
setTuning(tuning);
function stopTuner() { stopMic?.(); stopMic = null; $('tune').textContent = 'Use the microphone'; $('tuner').classList.remove('live', 'good'); $('tunesay').textContent = 'Stopped.'; }
function heard(hz) {
  if (!hz) { if (++quiet > 12) { smooth = null; $('tuner').classList.remove('good'); } return; }
  quiet = 0;
  const midi = 69 + 12 * Math.log2(hz / 440);
  smooth = smooth === null || Math.abs(midi - smooth) > 0.8 ? midi : smooth * 0.7 + midi * 0.3;
  const near = strings.reduce((a, b) => (Math.abs(b[1] - smooth) < Math.abs(a[1] - smooth) ? b : a));
  const target = Math.abs(near[1] - smooth) < 3 ? near[1] : Math.round(smooth);
  const cents = Math.round((smooth - target) * 100);
  $('note').textContent = target === near[1] ? flat(near[0]).replace(/^[a-g]/, c => c.toUpperCase()) : M.pretty(M.SHARPS[M.mod(target)]);
  $('needle').style.setProperty('--c', Math.max(-50, Math.min(50, cents)));
  const good = Math.abs(cents) <= 4;
  $('tuner').classList.toggle('good', good);
  $('tunesay').textContent = good ? 'In tune' : cents < 0 ? `${-cents} cents flat: tighten` : `${cents} cents sharp: loosen`;
  [...$('strings').children].forEach((b, i) => b.classList.toggle('now', strings[i][1] === target));
}
$('tune').onclick = async () => {
  if (stopMic) return stopTuner();
  const low = strings[0][1] < 38;
  try { stopMic = await Sound.listen(heard, low ? { size: 8192, lowHz: 28, highHz: 330 } : { lowHz: 62 }); }
  catch { $('tunesay').textContent = 'No microphone access. Tune by ear with the string buttons.'; return; }
  smooth = null;
  $('tune').textContent = 'Stop'; $('tuner').classList.add('live'); $('tunesay').textContent = 'Play one string.';
};
addEventListener('pagehide', () => stopMic && stopTuner());
// ---------- backup ----------
$('export').onclick = () => download(`music-library-${Store.day()}.json`, Store.backup(), 'application/json');
$('import').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try { Store.restore(await file.text()); toast('Progress restored'); } catch { toast('That file is not a Music Library backup'); }
  e.target.value = '';
};
})();
