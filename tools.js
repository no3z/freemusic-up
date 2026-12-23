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
const STRINGS = [['E', 40], ['A', 45], ['D', 50], ['G', 55], ['B', 59], ['e', 64]];
$('strings').append(...STRINGS.map(([n, m], i) => h('button', { type: 'button', 'aria-label': `Hear string ${6 - i}, ${n}`, onclick: () => { Sound.ctx(); Sound.playNotes([m], 0, 2); } }, n)));
let stream, raf, smooth = null, quiet = 0;
function stopTuner() { stream?.getTracks().forEach(t => t.stop()); stream = null; cancelAnimationFrame(raf); $('tune').textContent = 'Use the microphone'; $('tuner').classList.remove('live', 'good'); $('tunesay').textContent = 'Stopped.'; }
$('tune').onclick = async () => {
  if (stream) return stopTuner();
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  catch { $('tunesay').textContent = 'No microphone access. Tune by ear with the string buttons.'; return; }
  Sound.stop();
  const ac = Sound.ctx(), an = ac.createAnalyser(); an.fftSize = 4096;
  ac.createMediaStreamSource(stream).connect(an);
  const buf = new Float32Array(an.fftSize);
  $('tune').textContent = 'Stop'; $('tuner').classList.add('live'); $('tunesay').textContent = 'Play one string.';
  let frame = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (frame++ % 4) return;
    an.getFloatTimeDomainData(buf);
    const hz = M.pitchOf(buf, ac.sampleRate);
    if (!hz) { if (++quiet > 12) { smooth = null; $('tuner').classList.remove('good'); } return; }
    quiet = 0;
    const midi = 69 + 12 * Math.log2(hz / 440);
    smooth = smooth === null || Math.abs(midi - smooth) > 0.8 ? midi : smooth * 0.7 + midi * 0.3;
    const near = STRINGS.reduce((a, b) => (Math.abs(b[1] - smooth) < Math.abs(a[1] - smooth) ? b : a));
    const target = Math.abs(near[1] - smooth) < 3 ? near[1] : Math.round(smooth);
    const cents = Math.round((smooth - target) * 100);
    $('note').textContent = M.pretty(M.SHARPS[M.mod(target)]);
    $('needle').style.setProperty('--c', Math.max(-50, Math.min(50, cents)));
    const good = Math.abs(cents) <= 4;
    $('tuner').classList.toggle('good', good);
    $('tunesay').textContent = good ? 'In tune' : cents < 0 ? `${-cents} cents flat: tighten` : `${cents} cents sharp: loosen`;
    [...$('strings').children].forEach((b, i) => b.classList.toggle('now', STRINGS[i][1] === target));
  };
  loop();
};
addEventListener('pagehide', () => stream && stopTuner());
// ---------- backup ----------
$('export').onclick = () => download(`music-library-${Store.day()}.json`, Store.backup(), 'application/json');
$('import').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try { Store.restore(await file.text()); toast('Progress restored'); } catch { toast('That file is not a Music Library backup'); }
  e.target.value = '';
};
})();
