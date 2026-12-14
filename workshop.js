// Workshops: chord chips, playable step sequencer, tabs,
// dominant finder, exercise checklist and table-of-contents highlight.

const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function rootOf(chord) {
  const m = /^([A-G])([#b]?)/.exec(chord);
  if (!m) return null;
  return (NOTES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
}
const isMinor = chord => /^[A-G][#b]?m(?!aj)/.test(chord);
const pretty = chord => chord.replace(/^([A-G])b/, '$1♭').replace(/^([A-G])#/, '$1♯').replace(/\/([A-G])b/, '/$1♭').replace(/\/([A-G])#/, '/$1♯');

function chip(text, cls = '') {
  const span = document.createElement('span');
  span.className = 'ch' + (cls ? ' ' + cls : '');
  span.textContent = pretty(text);
  return span;
}

// Progressions written as plain text become chord chips. When a progression
// returns home (last chord = tonic of the passage), the tonic is green and the
// dominant chords that lead into it are red.
function renderProgressions() {
  const homes = new Set(['C', 'Em', 'Fm']);
  for (const el of document.querySelectorAll('.prog')) {
    const text = el.textContent.trim();
    const arrows = text.includes('→');
    const chords = text.split(/\s+/).filter(token => token && token !== '→');
    const marks = chords.map(() => '');
    let home = null;
    if (el.matches('td') && el.nextElementSibling?.classList.contains('home')) {
      home = el.nextElementSibling.textContent.trim();
    } else if (arrows && !el.classList.contains('plain') && homes.has(chords.at(-1)) && !el.closest('#structure')) {
      home = chords.at(-1);
      marks[marks.length - 1] = 'home';
    }
    if (home) {
      const dominant = (rootOf(home) + 7) % 12;
      for (let i = chords.length - (marks.at(-1) === 'home' ? 2 : 1); i >= 0; i--) {
        if (rootOf(chords[i]) !== dominant || isMinor(chords[i])) break;
        marks[i] = 'dom';
      }
    }
    el.replaceChildren();
    chords.forEach((chord, i) => {
      if (i && arrows) {
        const arrow = document.createElement('span');
        arrow.className = 'ar';
        arrow.textContent = '→';
        arrow.setAttribute('aria-hidden', 'true');
        el.append(arrow);
      }
      el.append(chip(chord, marks[i]));
    });
    el.setAttribute('aria-label', chords.join(arrows ? ', then ' : ', '));
  }
}

// ---------- Step sequencer with a tiny Web Audio drum kit ----------
let audio = null;
let noise = null;
let playing = null;

function ctx() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return audio;
}

function envelope(time, peak, decay) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(peak, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);
  gain.connect(audio.destination);
  return gain;
}

function noiseHit(time, peak, decay, type, freq) {
  const src = audio.createBufferSource();
  src.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  src.connect(filter).connect(envelope(time, peak, decay));
  src.start(time);
  src.stop(time + decay + 0.05);
}

function tone(time, peak, decay, type, from, to) {
  const osc = audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, time);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, time + decay * 0.4);
  osc.connect(envelope(time, peak, decay));
  osc.start(time);
  osc.stop(time + decay + 0.05);
}

const KIT = {
  kick: (t, v) => tone(t, 0.9 * v, 0.35, 'sine', 150, 45),
  snare: (t, v) => { noiseHit(t, 0.5 * v, 0.18, 'highpass', 1200); tone(t, 0.3 * v, 0.1, 'triangle', 190); },
  hat: (t, v) => noiseHit(t, 0.22 * v, 0.05, 'highpass', 7000),
  open: (t, v) => noiseHit(t, 0.2 * v, 0.3, 'highpass', 6500),
  clap: (t, v) => { for (const d of [0, 0.011, 0.022]) noiseHit(t + d, 0.35 * v, d === 0.022 ? 0.16 : 0.02, 'bandpass', 1500); }
};
const VOICE = { kick: 'kick', snare: 'snare', ghost: 'snare', 'hi-hat': 'hat', open: 'open', clap: 'clap' };

function buildSequencer(figure) {
  const rows = figure.querySelector('pre').textContent.trim().split('\n').map(line => {
    const [label, ...rest] = line.trim().split(/\s+/);
    return { label, steps: rest.join('').slice(0, 16).split(''), voice: VOICE[label.toLowerCase()] };
  });
  const head = document.createElement('div');
  head.className = 'seq-head';
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'seq-play';
  play.textContent = '▶';
  play.setAttribute('aria-pressed', 'false');
  play.setAttribute('aria-label', 'Play ' + figure.dataset.title);
  const title = document.createElement('h4');
  title.textContent = figure.dataset.title;
  head.append(play, title);

  const grid = document.createElement('div');
  grid.className = 'seq-grid';
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', figure.dataset.title + ': ' + rows.map(r => r.label + ' ' + r.steps.join('')).join('; '));
  grid.append(document.createElement('span'));
  ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a'].forEach((b, i) => {
    const s = document.createElement('span');
    s.className = 'beat' + (i % 4 ? '' : ' down');
    s.textContent = b;
    grid.append(s);
  });
  const columns = Array.from({ length: 16 }, () => []);
  for (const row of rows) {
    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = row.label;
    grid.append(lbl);
    row.steps.forEach((step, i) => {
      const c = document.createElement('span');
      c.className = 'c' + (Math.floor(i / 4) % 2 ? ' q' : '') + (step === 'X' ? ' X' : step === 'x' ? ' x' : '');
      grid.append(c);
      columns[i].push(c);
    });
  }
  figure.replaceChildren(head, grid);
  play.addEventListener('click', () => toggle({ rows, columns, play }));
}

function stop() {
  if (!playing) return;
  clearInterval(playing.timer);
  playing.timeouts.forEach(clearTimeout);
  playing.columns.flat().forEach(c => c.classList.remove('now'));
  playing.play.textContent = '▶';
  playing.play.setAttribute('aria-pressed', 'false');
  playing = null;
}

function toggle(seq) {
  const same = playing?.play === seq.play;
  stop();
  if (same) return;
  const ac = ctx();
  ac.resume();
  const sixteenth = 60 / 100 / 4;
  const state = { ...seq, step: 0, next: ac.currentTime + 0.05, timeouts: [] };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  state.timer = setInterval(() => {
    while (state.next < ac.currentTime + 0.12) {
      const i = state.step % 16;
      for (const row of state.rows) {
        const s = row.steps[i];
        if (row.voice && (s === 'X' || s === 'x')) KIT[row.voice](state.next, s === 'X' ? 1 : 0.4);
      }
      if (!reduced) {
        const delay = Math.max(0, (state.next - ac.currentTime) * 1000);
        state.timeouts.push(setTimeout(() => {
          state.columns.forEach((col, j) => col.forEach(c => c.classList.toggle('now', j === i)));
        }, delay));
        if (state.timeouts.length > 64) state.timeouts.splice(0, 32);
      }
      state.next += sixteenth;
      state.step++;
    }
  }, 25);
  seq.play.textContent = '■';
  seq.play.setAttribute('aria-pressed', 'true');
  playing = state;
}

// ---------- Tabs ----------
function setupTabs(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const select = tab => {
    stop();
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', e => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!move) return;
      const next = tabs[(i + move + tabs.length) % tabs.length];
      select(next);
      next.focus();
    });
  });
}

// ---------- Dominant finder ----------
function setupDominantFinder() {
  const select = document.getElementById('dom-target');
  if (!select) return;
  const out = document.querySelector('.dom-result');
  const rows = [...document.querySelectorAll('#dom-table tr')].map(tr => [...tr.cells].map(td => td.textContent.trim()));
  for (const [target] of rows) select.append(new Option(target.replace(' or ', ' / ')));
  const show = () => {
    const [target, dom, dom7] = rows[select.selectedIndex];
    const [major, minor] = target.split(' or ');
    const line = (from, to) => {
      const p = document.createElement('p');
      p.className = 'prog';
      p.append(chip(from, 'dom'), Object.assign(document.createElement('span'), { className: 'ar', textContent: '→' }), chip(to, 'home'));
      return p;
    };
    const lead = document.createElement('span');
    lead.textContent = `End the bridge on ${pretty(dom)} (or ${pretty(dom7)} for more tension):`;
    out.replaceChildren(lead, line(dom7, major), line(dom7, minor));
  };
  select.addEventListener('change', show);
  select.value = 'E / Em';
  show();
}

// ---------- Exercise checklist ----------
function setupChecklist(list) {
  const key = list.dataset.store;
  const boxes = [...list.querySelectorAll('input')];
  const count = list.nextElementSibling;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(key)) || []; } catch { /* storage unavailable */ }
  boxes.forEach((box, i) => { box.checked = !!saved[i]; });
  const update = () => {
    const done = boxes.filter(b => b.checked).length;
    count.textContent = done === boxes.length ? 'All constraints met!' : `${done} of ${boxes.length} constraints met`;
    try { localStorage.setItem(key, JSON.stringify(boxes.map(b => b.checked))); } catch { /* ignore */ }
  };
  list.addEventListener('change', update);
  update();
}

// ---------- Table of contents ----------
function setupToc() {
  const details = document.querySelector('.t-toc details');
  if (!details) return;
  const narrow = matchMedia('(max-width: 980px)');
  if (narrow.matches) details.open = false;
  const links = new Map([...details.querySelectorAll('a')].map(a => [a.getAttribute('href').slice(1), a]));
  details.addEventListener('click', e => { if (e.target.closest('a') && narrow.matches) details.open = false; });
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target);
    const first = [...links.keys()].map(id => document.getElementById(id)).find(el => visible.has(el));
    if (!first) return;
    links.forEach((a, id) => {
      const on = id === first.id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-15% 0px -60% 0px' });
  for (const id of links.keys()) {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  }
}

renderProgressions();
document.querySelectorAll('figure.seq').forEach(buildSequencer);
document.querySelectorAll('[data-tabs]').forEach(setupTabs);
setupDominantFinder();
document.querySelectorAll('.checklist').forEach(setupChecklist);
setupToc();
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
