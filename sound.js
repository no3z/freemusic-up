// Sound engine: plucked strings, bass, drums, click and a looping backing band.
// Everything is synthesised with Web Audio; there are no samples to download.
(root => {
'use strict';
const M = root.Music;
let ac, out, master, noise;
const strings = new Map();

function ctx() {
  if (!ac) {
    ac = new (root.AudioContext || root.webkitAudioContext)();
    out = ac.createDynamicsCompressor();
    out.threshold.value = -14; out.ratio.value = 4;
    master = ac.createGain();
    master.gain.value = 0.9;
    out.connect(master).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

// Karplus–Strong string, rendered once per pitch.
function stringBuffer(midi) {
  if (strings.has(midi)) return strings.get(midi);
  const sr = ac.sampleRate, freq = 440 * 2 ** ((midi - 69) / 12);
  // Averaging each sample with the next one makes the loop half a sample shorter than n.
  const n = Math.round(sr / freq + 0.5);
  const len = Math.floor(sr * (midi < 50 ? 2.6 : 2));
  const buffer = ac.createBuffer(1, len, sr), data = buffer.getChannelData(0);
  const line = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) { last = last * 0.45 + (Math.random() * 2 - 1) * 0.55; line[i] = last; }
  const decay = midi < 50 ? 0.9975 : 0.996;
  for (let i = 0, p = 0; i < len; i++) {
    const q = p + 1 === n ? 0 : p + 1;
    data[i] = line[p];
    line[p] = (line[p] + line[q]) * 0.5 * decay;
    p = q;
  }
  const entry = { buffer, rate: freq / (sr / (n - 0.5)) };
  strings.set(midi, entry);
  return entry;
}

// curve: [[seconds, semitones] …] moves the pitch while the note rings (bends, slides, vibrato).
function pluck(midi, when, { vel = 0.8, length = 1.8, tone = 5200, dest, curve } = {}) {
  const { buffer, rate } = stringBuffer(midi);
  const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
  src.buffer = buffer; src.playbackRate.value = rate;
  curve?.forEach(([dt, semis], i) => src.playbackRate[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](rate * 2 ** (semis / 12), when + dt));
  filter.type = 'lowpass'; filter.frequency.value = tone;
  gain.gain.setValueAtTime(vel, when);
  gain.gain.setValueAtTime(vel, when + Math.max(0.02, length - 0.05));
  gain.gain.linearRampToValueAtTime(0, when + length);
  src.connect(filter).connect(gain).connect(dest || out);
  src.start(when); src.stop(when + length + 0.02);
}
function strum(notes, when, { up = false, vel = 0.5, length = 1.6, spread = 0.013, tone, dest } = {}) {
  const order = up ? [...notes].reverse().slice(0, 4) : notes;
  order.forEach((n, i) => pluck(n, when + i * spread, { vel: vel * (up ? 0.75 : 1) / Math.sqrt(notes.length / 3), length, tone, dest }));
}
function env(when, peak, decay, dest) {
  const g = ac.createGain();
  g.gain.setValueAtTime(peak, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + decay);
  g.connect(dest || out);
  return g;
}
function hiss(when, peak, decay, type, freq, dest) {
  const src = ac.createBufferSource(), filter = ac.createBiquadFilter();
  src.buffer = noise; filter.type = type; filter.frequency.value = freq;
  src.connect(filter).connect(env(when, peak, decay, dest));
  src.start(when, Math.random() * 0.5); src.stop(when + decay + 0.05);
}
function beep(when, peak, decay, type, from, to, dest) {
  const o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(from, when);
  if (to) o.frequency.exponentialRampToValueAtTime(to, when + decay * 0.4);
  o.connect(env(when, peak, decay, dest));
  o.start(when); o.stop(when + decay + 0.05);
}
const DRUMS = {
  kick: (t, v, d) => beep(t, 0.85 * v, 0.32, 'sine', 150, 46, d),
  snare: (t, v, d) => { hiss(t, 0.4 * v, 0.17, 'highpass', 1300, d); beep(t, 0.25 * v, 0.1, 'triangle', 190, 0, d); },
  hat: (t, v, d) => hiss(t, 0.13 * v, 0.045, 'highpass', 7500, d),
  open: (t, v, d) => hiss(t, 0.13 * v, 0.26, 'highpass', 6800, d),
  rim: (t, v, d) => { hiss(t, 0.3 * v, 0.03, 'bandpass', 2600, d); beep(t, 0.2 * v, 0.04, 'square', 820, 0, d); }
};
const click = (t, strong, d) => beep(t, strong ? 0.5 : 0.3, 0.05, 'triangle', strong ? 1760 : 1180, 0, d);

// 16 steps per 4/4 bar. chords: D down, U up, S short stab, x muted, A arpeggio.
// bass: R root, 5 fifth, 8 octave, 3 chord third.
const STYLES = {
  pop: { label: 'Pop strum', kick: 'X.......X.X.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', chords: 'D...D.U...U.D.U.', bass: 'R.....R.R.....5.' },
  ballad: { label: 'Slow and open', kick: 'X...............', rim: '........X.......', hat: 'x...x...x...x...', chords: 'A...............', bass: 'R...............' },
  half: { label: 'Half-time', kick: 'X.....x...X.....', snare: '........X.......', hat: 'x.x.x.x.x.x.x.x.', chords: 'D.........D.....', bass: 'R.....R...R.....' },
  bigbeat: { label: 'Big beat', kick: 'X..X....X.X....X', snare: '....X.......X...', hat: 'X.xxX.X.X.xxX.X.', open: '......X.......X.', chords: 'S..S......S.....', bass: 'R..R..8...R.5.8.' },
  four: { label: 'Four on the floor', kick: 'X...X...X...X...', snare: '....x.......x...', open: '..X...X...X...X.', hat: 'x.x.x.x.x.x.x.x.', chords: '..S...S...S...S.', bass: '..R...R...R...8.' },
  funk: { label: 'Funk 16ths', kick: 'X..x..X...X.....', snare: '....X..x.x..X...', hat: 'XxxxXxxxXxxxXxxx', chords: 'S.xSx.S.xxS.x.Sx', bass: 'R..R..8...R..58.', swing16: 0.1 },
  onedrop: { label: 'One drop', kick: '........X.......', rim: '........X.......', hat: 'x.x.x.x.x.x.x.x.', chords: '..S...S...S...S.', bass: 'R..R..5...8.5...' },
  rockers: { label: 'Rockers', kick: 'X.......X.......', rim: '........X.......', hat: 'x.x.x.x.x.x.x.x.', chords: '..S...S...S...S.', bass: 'R..R.5..R..R..5.' },
  steppers: { label: 'Steppers', kick: 'X...X...X...X...', rim: '........X.......', hat: 'x.x.x.x.x.x.x.x.', chords: '..S...S...S...S.', bass: 'R....5..R..R..8.' },
  shuffle: { label: 'Blues shuffle', kick: 'X.......X.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', chords: 'D...x.U.D...x.U.', bass: 'R...3...5...3...', swing8: true },
  swing: { label: 'Jazz swing', kick: 'x...x...x...x...', rim: '............x...', hat: 'X...x.x.X...x.x.', open: '....x.......x...', chords: '......S.....S...', bass: 'R...3...5...8...', swing8: true },
  click: { label: 'Click only' }
};

const lengthOf = bars => bars.reduce((s, b) => s + b.beats, 0);
let active = null;

// A looping band. options: bars [{chord, beats}], bpm, style, parts, clickOn (beats that click),
// sub (clicks per beat), gap [bars on, bars off], ramp {every, add, max}, countIn, once
class Band {
  constructor(options) {
    // An option that is present but undefined must not erase its default.
    const given = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined));
    Object.assign(this, { bpm: 80, style: 'pop', parts: {}, clickOn: [0, 1, 2, 3], sub: 1, countIn: 0 }, given);
    this.parts = { drums: true, bass: true, chords: true, click: false, ...options.parts };
  }
  get playing() { return active === this; }
  start() {
    active?.stop();
    ctx();
    active = this;
    this.bus = ac.createGain();
    this.bus.connect(out);
    this.step = -this.countIn * 16;
    this.next = ac.currentTime + 0.08;
    this.queue = [];
    this.prev = null;
    this.timer = setInterval(() => this.fill(), 25);
    const draw = () => {
      if (!this.playing) return;
      let hit;
      while (this.queue.length && this.queue[0].time <= ac.currentTime) hit = this.queue.shift();
      if (hit) this.onStep?.(hit);
      this.frame = requestAnimationFrame(draw);
    };
    this.fill();
    draw();
    this.onState?.(true);
    return this;
  }
  stop() {
    if (!this.playing) return;
    active = null;
    clearInterval(this.timer);
    cancelAnimationFrame(this.frame);
    const bus = this.bus;
    bus.gain.setTargetAtTime(0, ac.currentTime, 0.02);
    setTimeout(() => bus.disconnect(), 200);
    this.onState?.(false);
  }
  toggle() { this.playing ? this.stop() : this.start(); }
  setBars(bars) { this.bars = bars; }
  fill() {
    const ahead = document.hidden ? 1.6 : 0.14;
    while (this.playing && this.next < ac.currentTime + ahead) this.tick();
  }
  tick() {
    const bars = this.bars?.length ? this.bars : null;
    const total = bars ? lengthOf(bars) * 4 : (this.length || 1) * 16;
    if (this.once && this.step >= total) {
      if (!this.ending) { this.ending = true; setTimeout(() => { this.ending = false; this.stop(); this.onEnd?.(); }, Math.max(0, (this.next - ac.currentTime) * 1000)); }
      this.next += 0.2;
      return;
    }
    const sixteenth = 15 / this.bpm;
    const counting = this.step < 0;
    const pos = counting ? this.step + this.countIn * 16 : this.step % total;
    const i = ((pos % 16) + 16) % 16;
    let index = -1, chord = null, first = false, left = 0;
    if (bars && !counting) {
      let at = 0;
      index = bars.findIndex(b => (at += b.beats * 4) > pos);
      chord = bars[index].chord;
      left = at - pos;
      first = left === bars[index].beats * 4;
    }
    // A bar can bring its own groove (a half-time bridge) or drop the drums.
    const own = index >= 0 ? bars[index] : {};
    const style = STYLES[own.style || this.style] || STYLES.pop;
    let t = this.next;
    if (style.swing8 && i % 4 === 2) t += sixteenth * 0.66;
    if (style.swing16 && i % 2) t += sixteenth * style.swing16;
    const barNo = counting ? -1 : Math.floor(this.step / 16);
    const silent = this.gap && !counting && barNo % (this.gap[0] + this.gap[1]) >= this.gap[0];
    const d = this.bus, p = this.parts;
    if (counting) { if (i % 4 === 0) click(t, i === 0, d); }
    else {
      const beat = i >> 2;
      if (p.click && !silent) {
        if (i % 4 === 0 && this.clickOn.includes(beat)) click(t, beat === 0, d);
        else if (this.sub === 2 && i % 4 === 2) click(t, false, d);
        else if (this.sub === 4 && i % 4) click(t, false, d);
        if (this.sub === 3 && i % 4 === 0) for (const k of [1, 2]) click(t + sixteenth * 4 * k / 3, false, d);
      }
      if (p.drums && !own.noDrums && !silent) for (const voice in DRUMS) { const s = style[voice]?.[i]; if (s === 'X' || s === 'x') DRUMS[voice](t, s === 'X' ? 1 : 0.5, d); }
      if (chord) {
        if (first) this.prev = this.voicing = this.guitar ? M.shapeNotes(M.guitar(chord, this.near || 1)) : M.voiceLead(chord, this.prev);
        const s = style.chords?.[i];
        if (p.chords && !silent) {
          const v = this.voicing || M.voiceLead(chord);
          const ring = Math.min(left, 16) * sixteenth;
          if (s === 'D') strum(v, t, { length: Math.min(ring, sixteenth * 7), dest: d });
          // A bar that starts between strokes still announces its chord.
          else if (first && s !== 'S' && s !== 'A') strum(v, t, { vel: 0.4, length: Math.min(ring, sixteenth * 4), dest: d });
          else if (s === 'U') strum(v, t, { up: true, length: Math.min(ring, sixteenth * 3), dest: d });
          else if (s === 'S') strum(v, t, { length: Math.min(0.13, sixteenth * 1.5), spread: 0.006, vel: 0.55, dest: d });
          else if (s === 'x') hiss(t, 0.07, 0.03, 'bandpass', 1900, d);
          else if (s === 'A') [...v, ...v.slice(1, -1).reverse()].forEach((n, k) => { if (k * 2 < left) pluck(n, t + k * 2 * sixteenth, { vel: 0.42, length: Math.min(ring, 1.8), dest: d }); });
        }
        const b = style.bass?.[i];
        if (p.bass && !silent && b && (b !== '.' || first)) {
          const low = M.bassNote(chord);
          const third = low + (M.isMinor(chord) ? 3 : chord.family === 'sus' ? 5 : 4);
          const fifth = low + (chord.pcs.includes(M.mod(chord.pc + 6)) && !chord.pcs.includes(M.mod(chord.pc + 7)) ? 6 : 7);
          const note = first || b === 'R' || b === '.' ? low : b === '5' ? fifth : b === '3' ? third : low + 12;
          let len = 1; while (len < 7 && len < left && (style.bass[(i + len) % 16] || '.') === '.') len++;
          pluck(note, t, { vel: 1.1, length: len * sixteenth * 0.92, tone: 700, dest: d });
        }
      }
    }
    if (!counting) this.onTick?.(this.step, this.next, sixteenth, d, t);
    this.queue.push({ time: t, step: i, beat: i >> 2, index, bar: barNo, counting, silent, left });
    if (this.queue.length > 200) this.queue.splice(0, 100);
    this.next += sixteenth;
    this.step++;
    if (this.ramp && !counting && this.step % 16 === 0 && (this.step / 16) % this.ramp.every === 0 && this.bpm < this.ramp.max) {
      this.bpm = Math.min(this.ramp.max, this.bpm + this.ramp.add);
      this.onTempo?.(this.bpm);
    }
  }
}

function playChord(c, { arpeggio = false, near } = {}) {
  ctx();
  const notes = M.shapeNotes(M.guitar(c, near));
  strum(notes, ac.currentTime + 0.02, { length: 2, spread: arpeggio ? 0.16 : 0.018 });
}
function playNotes(notes, gap = 0.45, length = 1.2) {
  ctx();
  notes.forEach((n, i) => (Array.isArray(n) ? strum(n, ac.currentTime + 0.05 + i * gap, { length }) : pluck(n, ac.currentTime + 0.05 + i * gap, { length })));
}
// A driven lead tone: feed notes into the returned node.
function drive(dest) {
  ctx();
  const input = ac.createGain(), shaper = ac.createWaveShaper(), cab = ac.createBiquadFilter(), level = ac.createGain();
  input.gain.value = 5;
  shaper.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.6));
  shaper.oversample = '2x';
  cab.type = 'lowpass'; cab.frequency.value = 3400;
  level.gain.value = 0.3;
  input.connect(shaper).connect(cab).connect(level).connect(dest || out);
  return input;
}
const dead = (when, vel = 1, dest) => { ctx(); hiss(when, 0.2 * vel, 0.035, 'bandpass', 1500, dest); };
// The raw microphone: speech processing would eat the notes.
const mic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
// Follows the pitch at the microphone: calls back with Hz or null, returns a function that stops it.
async function listen(onPitch, { size = 4096, lowHz, highHz } = {}) {
  const stream = await mic();
  stop(); ctx();
  const an = ac.createAnalyser(), source = ac.createMediaStreamSource(stream), buf = new Float32Array(an.fftSize = size);
  source.connect(an);
  let raf, frame = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (frame++ % (size > 4096 ? 4 : size < 4096 ? 2 : 3)) return;
    an.getFloatTimeDomainData(buf);
    onPitch(M.pitchOf(buf, ac.sampleRate, lowHz, highHz));
  };
  loop();
  return () => { cancelAnimationFrame(raf); source.disconnect(); stream.getTracks().forEach(t => t.stop()); };
}
const cue = good => { ctx(); const t = ac.currentTime + 0.01; if (good) { beep(t, 0.16, 0.12, 'triangle', 880); beep(t + 0.08, 0.16, 0.2, 'triangle', 1320); } else beep(t, 0.2, 0.18, 'triangle', 200, 130); };
const chime = () => { ctx(); [76, 83, 88].forEach((n, i) => pluck(n, ac.currentTime + 0.02 + i * 0.12, { vel: 0.5 })); };
const stop = () => active?.stop();

root.Sound = { ctx, Band, STYLES, drive, dead, mic, master: () => { ctx(); return master; }, listen, pluck, strum, playChord, playNotes, cue, chime, stop, lengthOf, now: () => ac.currentTime, latency: () => (ac.outputLatency || 0) + (ac.baseLatency || 0), get active() { return active; } };
})(window);
