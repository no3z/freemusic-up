// Takes: record yourself over the band, listen back with separate volumes, keep or download.
// The band and the microphone are captured on the same clock in two tracks, so the timing can still be moved afterwards.
// Recordings live in IndexedDB in this browser and are never sent anywhere.
(root => {
'use strict';
const MAX = 300; // seconds
const HEADROOM = 0.7;

// ---------- samples (no DOM, checked by tools/check-takes.cjs) ----------
const toInt16 = (from, n, to, at) => { for (let i = 0; i < n; i++) to[at + i] = Math.max(-32768, Math.min(32767, Math.round(from[i] * 32767))); };
const level = fader => (fader / 70) ** 2; // 70 on the fader is as recorded
// The highest sample in each of n slices, starting at the first beat.
function shape(samples, start, n) {
  const out = new Array(n).fill(0), len = Math.max(0, samples.length - start);
  for (let c = 0; c < n; c++) for (let i = start + Math.floor(c * len / n), end = start + Math.floor((c + 1) * len / n); i < end; i++) { const v = Math.abs(samples[i]) / 32768; if (v > out[c]) out[c] = v; }
  return out;
}
// Microphones without automatic gain are quiet: lift the louder parts to a useful level.
function boostFor(peaks) {
  const loud = [...peaks].sort((a, b) => a - b)[Math.floor(peaks.length * 0.95)] || 0;
  return loud < 0.004 ? 1 : Math.min(12, Math.max(0.5, 0.5 / loud));
}
// A note heard on the beat reaches the recording `lag` milliseconds late, so the microphone is read that much later.
function mix(take, band, mic) {
  const n = band.length - take.start, shift = Math.round(take.lag / 1000 * take.rate), out = new Float32Array(Math.max(0, n));
  const a = level(take.bandVol), b = level(take.youVol) * take.boost;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    out[i] = (band[take.start + i] * a + (mic[take.start + i + shift] || 0) * b) / 32768 * HEADROOM;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0.97) for (let i = 0; i < n; i++) out[i] *= 0.97 / peak;
  return out;
}
function wav(samples, rate) {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2)), text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), true);
  return v.buffer;
}

// ---------- storage: `takes` holds the descriptions, `audio` the sound ----------
let opening;
const open = () => (opening ||= new Promise((ok, no) => {
  const r = indexedDB.open('music-library-takes', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('takes', { keyPath: 'id' }); r.result.createObjectStore('audio', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
async function db(mode, work) {
  const base = await open();
  return new Promise((ok, no) => {
    const tx = base.transaction(['takes', 'audio'], mode), req = work(tx.objectStore('takes'), tx.objectStore('audio'));
    tx.oncomplete = () => ok(req?.result); tx.onerror = tx.onabort = () => no(tx.error);
  });
}
const Disk = {
  list: () => db('readonly', t => t.getAll()),
  audio: id => db('readonly', (t, a) => a.get(id)),
  add: (take, audio) => db('readwrite', (t, a) => { t.put(take); a.put({ id: take.id, ...audio }); }),
  change: take => db('readwrite', t => { t.put(take); }),
  remove: id => db('readwrite', (t, a) => { t.delete(id); a.delete(id); })
};

// ---------- recording ----------
let loaded;
// Starts the band and records until it stops. onLevel gets the peak of each slice of the microphone.
async function capture(band, onLevel) {
  const Sound = root.Sound, ac = Sound.ctx();
  if (!ac.audioWorklet) throw new Error('old');
  const stream = await Sound.mic();
  try { await (loaded ||= ac.audioWorklet.addModule('take-worklet.js')); } catch (e) { loaded = null; stream.getTracks().forEach(t => t.stop()); throw e; }
  const mono = { channelCount: 1, channelCountMode: 'explicit' };
  const merge = new ChannelMergerNode(ac, { numberOfInputs: 2 }), a = new GainNode(ac, mono), b = new GainNode(ac, mono), mute = new GainNode(ac, { gain: 0 });
  const node = new AudioWorkletNode(ac, 'take', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
  const source = ac.createMediaStreamSource(stream), tap = Sound.master();
  tap.connect(a).connect(merge, 0, 0); source.connect(b).connect(merge, 0, 1); merge.connect(node).connect(mute).connect(ac.destination);
  const chunks = [];
  let first = null, downbeat = null, finished;
  const done = new Promise(ok => { finished = ok; });
  node.port.onmessage = ({ data }) => {
    if (data.done) return finished();
    first ??= data.from;
    const c = { band: new Int16Array(data.n), mic: new Int16Array(data.n) };
    toInt16(data.band, data.n, c.band, 0); toInt16(data.mic, data.n, c.mic, 0); chunks.push(c);
    onLevel?.(data.mic.reduce((m, x) => Math.max(m, Math.abs(x)), 0));
  };
  const tick = band.onTick;
  band.onTick = (step, t, ...rest) => { if (step === 0) downbeat ??= Math.round(t * ac.sampleRate); tick?.(step, t, ...rest); };
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  band.start();
  return async () => {
    band.onTick = tick;
    await new Promise(ok => setTimeout(ok, 450)); // the last note is still on its way
    const late = (Sound.latency() + (stream.getAudioTracks()[0]?.getSettings().latency || 0.01)) * 1000;
    node.port.postMessage('stop');
    await Promise.race([done, new Promise(ok => setTimeout(ok, 1500))]);
    tap.disconnect(a); source.disconnect(); node.disconnect(); mute.disconnect();
    stream.getTracks().forEach(t => t.stop()); lock?.release();
    const n = chunks.reduce((s, c) => s + c.band.length, 0), start = downbeat === null ? n : Math.max(0, downbeat - first);
    if (n - start < ac.sampleRate) return null; // stopped during the count-in
    const audio = { band: new Int16Array(n), mic: new Int16Array(n) };
    let at = 0;
    for (const c of chunks) { audio.band.set(c.band, at); audio.mic.set(c.mic, at); at += c.band.length; }
    return { audio, rate: ac.sampleRate, start, late: Math.round(late) };
  };
}

// ---------- listening ----------
// Plays a take with live volumes. Only one plays at a time.
class Deck {
  constructor(take, audio) {
    const ac = root.Sound.ctx(), buffer = x => { const b = ac.createBuffer(1, x.length, take.rate), d = b.getChannelData(0); for (let i = 0; i < x.length; i++) d[i] = x[i] / 32768; return b; };
    Object.assign(this, { take, audio, ac, band: buffer(audio.band), mic: buffer(audio.mic), pos: 0, playing: false });
    this.length = (audio.band.length - take.start) / take.rate;
  }
  get now() { return this.playing ? Math.min(this.length, Math.max(0, this.pos + this.ac.currentTime - this.began)) : this.pos; }
  volumes() {
    if (!this.playing) return;
    this.a.gain.setTargetAtTime(level(this.take.bandVol), this.ac.currentTime, 0.015);
    this.b.gain.setTargetAtTime(level(this.take.youVol) * this.take.boost, this.ac.currentTime, 0.015);
  }
  play() {
    const ac = root.Sound.ctx(), t = this.take;
    root.Sound.stop();
    if (this.pos >= this.length - 0.05) this.pos = 0;
    this.out = new GainNode(ac, { gain: HEADROOM });
    const guard = new DynamicsCompressorNode(ac, { threshold: -3, ratio: 12, attack: 0.002 });
    this.a = new GainNode(ac, { gain: level(t.bandVol) }); this.b = new GainNode(ac, { gain: level(t.youVol) * t.boost });
    this.began = ac.currentTime + 0.06;
    this.nodes = [[this.band, this.a, 0], [this.mic, this.b, t.lag / 1000]].map(([buffer, gain, late]) => {
      const src = new AudioBufferSourceNode(ac, { buffer });
      src.connect(gain).connect(this.out);
      src.start(this.began, t.start / t.rate + this.pos + late);
      return src;
    });
    this.out.connect(guard).connect(ac.destination);
    this.playing = true;
    const watch = () => { if (!this.playing) return; if (this.now >= this.length) { this.stop(); this.pos = 0; } this.onTime?.(); this.frame = requestAnimationFrame(watch); };
    this.frame = requestAnimationFrame(watch);
    this.onState?.(true);
  }
  stop() {
    if (!this.playing) return;
    this.pos = this.now; this.playing = false;
    cancelAnimationFrame(this.frame);
    this.nodes.forEach(n => n.stop()); this.out.disconnect();
    this.onState?.(false);
  }
  toggle() { this.playing ? this.stop() : this.play(); }
  seek(pos) { const on = this.playing; this.stop(); this.pos = Math.max(0, Math.min(this.length, pos)); if (on) this.play(); this.onTime?.(); }
}

// ---------- on the page ----------
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const LAG = 'music-library-takes-lag'; // how far your timing correction is from the browser's own estimate, in ms
const correction = () => { const n = Number(localStorage.getItem(LAG)); return Number.isFinite(n) ? n : 0; };

// player: the band on this page. about(): { title, bars, style, bpm, inst } of what is being played.
function panel(player, about) {
  const { h, s, toast, download } = root.UI, { band } = player;
  let state = 'idle', finish, limit, takes = [], deck = null, heard = 0, seen = 0;
  const unsaved = new Map(); // sound of the takes that this browser would not store

  const say = h('p.take-say', { role: 'status' }), meter = h('i'), box = h('div.meter', { hidden: true, 'aria-hidden': 'true' }, meter);
  const text = h('span', {}, 'Record a take');
  const button = h('button.stomp.rec', { type: 'button', 'aria-pressed': 'false', onclick: () => { if (state === 'idle') record(); else if (state === 'on') band.stop(); } }, h('i.led'), text);
  const stage = h('div', {}), shelf = h('div', {});
  const idle = () => { state = 'idle'; button.disabled = false; button.setAttribute('aria-pressed', 'false'); text.textContent = takes.length ? 'Record another' : 'Record a take'; box.hidden = true; };
  const tip = 'Use headphones, so the microphone hears only you. One bar of count-in, then play.';

  async function record() {
    state = 'asking'; button.disabled = true; deck?.stop(); root.Sound.stop();
    say.textContent = 'Allow the microphone and get ready.';
    heard = seen = 0;
    const info = about();
    let end;
    try {
      end = await capture(band, peak => {
        if (state !== 'on') return;
        seen++; heard = Math.max(heard, peak);
        meter.style.setProperty('--v', Math.min(1, Math.sqrt(peak)));
        box.classList.toggle('hot', peak > 0.97);
        if (seen === 120 && heard < 0.004) say.textContent = 'I can’t hear you. Is the right microphone chosen?';
        else if (heard >= 0.004 && say.textContent.startsWith('I can’t')) say.textContent = 'Recording.';
      });
    } catch (e) {
      idle();
      say.textContent = e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it in the address bar and try again.' : e.name === 'NotFoundError' ? 'No microphone found.' : e.message === 'old' ? 'This browser cannot record in time with the band. Try an up-to-date one.' : 'The microphone could not start. Is another app using it?';
      return;
    }
    if (!band.playing) { await end(); idle(); say.textContent = tip; return; }
    state = 'on'; button.disabled = false; button.setAttribute('aria-pressed', 'true'); text.textContent = 'Stop and listen'; box.hidden = false;
    say.textContent = 'Recording.';
    limit = setTimeout(() => band.stop(), MAX * 1000);
    finish = async () => {
      state = 'saving'; clearTimeout(limit); button.disabled = true; text.textContent = 'One moment'; box.hidden = true;
      const got = await end();
      if (!got) { idle(); say.textContent = 'Stopped before the first bar, so there is nothing to keep.'; return; }
      const peaks = shape(got.audio.mic, got.start, 240);
      const take = { ...info, id: Date.now().toString(36), made: new Date().toISOString(), rate: got.rate, start: got.start, late: got.late, lag: Math.max(0, Math.min(500, got.late + correction())), length: (got.audio.band.length - got.start) / got.rate, peaks: peaks.map(p => Math.round(p * 1000) / 1000), boost: boostFor(peaks), youVol: 70, bandVol: 60 };
      try { await Disk.add(take, got.audio); } catch { unsaved.set(take.id, got.audio); }
      takes.unshift(take);
      idle(); await load(take);
      say.textContent = unsaved.has(take.id) ? 'This browser would not store it. Download it before you leave.' : heard < 0.004 ? 'I heard almost nothing. Check which microphone is chosen.' : heard > 0.99 ? 'Got it, but it was too loud for the microphone. Step back a little next time.' : 'Got it. Listen before you judge it.';
    };
  }
  player.addEventListener('playing', e => { if (e.detail) deck?.stop(); else if (state === 'on') finish(); });

  async function load(take) {
    deck?.stop(); deck = null;
    let audio;
    try { audio = unsaved.get(take.id) || await Disk.audio(take.id); } catch { /* below */ }
    if (!audio) { toast('This take could not be opened'); return; }
    const d = deck = new Deck(take, audio);
    const keep = () => { if (!unsaved.has(take.id)) Disk.change(take).catch(() => {}); };
    const time = h('output', {}, clock(0)), play = h('button.stomp', { type: 'button', 'aria-pressed': 'false', onclick: () => d.toggle() }, h('i.led'), h('span', {}, 'Listen'));
    const n = take.peaks.length, top = Math.max(0.02, ...take.peaks);
    const wave = s('svg', { viewBox: `0 0 ${n} 60`, preserveAspectRatio: 'none', class: 'wave', 'aria-hidden': 'true' });
    wave.append(s('path', { d: take.peaks.map((p, i) => { const y = Math.max(0.6, p / top * 28); return `M${i + 0.5} ${30 - y}V${30 + y}`; }).join('') }));
    const seek = h('input', { type: 'range', min: '0', max: String(take.length), step: '0.1', value: '0', 'aria-label': 'Position in the take', oninput: e => d.seek(+e.target.value) });
    d.onTime = () => { const at = d.now; time.textContent = clock(at); seek.value = at; frame.style.setProperty('--at', at / take.length); };
    d.onState = on => { play.setAttribute('aria-pressed', String(on)); play.lastChild.textContent = on ? 'Stop' : 'Listen'; d.onTime(); };
    const frame = h('div.wave-frame', {}, wave, seek);
    const fader = (name, field) => h('label.fader', {}, name, h('input', { type: 'range', min: '0', max: '100', value: String(take[field]), oninput: e => { take[field] = +e.target.value; d.volumes(); }, onchange: keep }));
    const ms = h('output', {}, take.lag + ' ms');
    const nudge = by => { take.lag = Math.max(0, Math.min(500, take.lag + by)); ms.textContent = take.lag + ' ms'; localStorage.setItem(LAG, String(take.lag - take.late)); keep(); if (d.playing) d.seek(d.now); };
    stage.replaceChildren(h('div.take', {},
      h('p.take-title', {}, h('b', {}, root.Music.pretty(take.title)), h('small', {}, `${take.bpm} BPM · ${clock(take.length)}`)),
      frame,
      h('div.player-row', {}, play, h('span.take-time', {}, time, ' / ', clock(take.length)), fader('You', 'youVol'), fader('Band', 'bandVol')),
      h('details', {}, h('summary', {}, 'Do you sound late or early?'),
        h('p.caption', {}, 'Every device adds a small delay, and Bluetooth headphones add a lot. Move your track until it sits where you played it. The next takes will remember it.'),
        h('div.player-row', {}, h('span.take-time', {}, ms), h('div.actions', {}, h('button.quiet', { type: 'button', onclick: () => nudge(-10) }, 'I sound early'), h('button.quiet', { type: 'button', onclick: () => nudge(10) }, 'I sound late')))),
      h('div.actions', {}, h('button.quiet', { type: 'button', onclick: () => download(`${take.title.replace(/#/g, 'sharp').replace(/[^\w]+/g, '-')}-${root.Store.day(new Date(take.made))}.wav`, wav(mix(take, audio.band, audio.mic), take.rate), 'audio/wav') }, 'Download'), remove(take))));
    list();
  }
  function remove(take) {
    let sure = false;
    const b = h('button.quiet', { type: 'button', onclick: async () => {
      if (!sure) { sure = true; b.textContent = 'Delete for good?'; setTimeout(() => { sure = false; b.textContent = 'Delete'; }, 4000); return; }
      try { if (!unsaved.delete(take.id)) await Disk.remove(take.id); } catch { toast('It could not be deleted'); return; }
      deck?.stop(); deck = null; takes = takes.filter(t => t !== take); stage.replaceChildren(); list(); idle(); say.textContent = tip;
      button.focus();
    } }, 'Delete');
    return b;
  }
  function list() {
    const mb = takes.reduce((n, t) => n + (t.length + t.start / t.rate) * t.rate * 4, 0) / 1e6;
    shelf.replaceChildren(...(takes.length ? [h('h3', {}, 'Your takes'),
      h('ul.rows.takes', {}, takes.map(t => h('li', {}, h('button.textlink', { type: 'button', 'aria-pressed': String(deck?.take === t), onclick: async () => { await load(t); if (deck?.take === t) deck.play(); } }, root.Music.pretty(t.title)), h('small', {}, `${new Date(t.made).toLocaleDateString('en', { day: 'numeric', month: 'short' })} · ${t.bpm} BPM · ${clock(t.length)}`)))),
      unsaved.size ? h('p.caption', {}, 'Takes that were not stored disappear when you close this page.') : h('p.caption', {}, `${mb < 1 ? 'Less than 1' : Math.round(mb)} MB in this browser. They are not part of the progress backup, so download the ones you love.`)] : []));
  }
  say.textContent = tip;
  Disk.list().then(all => { takes = [...takes, ...all.filter(t => !takes.some(x => x.id === t.id))].sort((a, b) => (a.made < b.made ? 1 : -1)); list(); if (state === 'idle') idle(); }).catch(() => {});
  addEventListener('pagehide', () => deck?.stop());
  return h('div.takes-panel', {}, h('div.player-row', {}, button, box, say), stage, shelf);
}
root.Takes = { panel, capture, Deck, toInt16, shape, boostFor, mix, wav };
})(typeof window === 'undefined' ? globalThis : window);
