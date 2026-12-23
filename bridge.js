// Bridge lab: chorus in, bridge out. The theory lives in bridge-engine.js.
(() => {
'use strict';
const { h, shapeFig, player, keys, toast, download } = UI;
const M = Music, B = BridgeEngine;
const { pretty } = M;
const $ = id => document.getElementById(id);
const LAST = 'music-library-bridge-draft';
const defaults = { loop: 'Em C G D', key: '', mood: 'lift', ending: 'pull', bars: 8, colour: 'mood', idea: 0, edit: null, bpm: 92, style: 'pop', scene: 'half', title: '', id: null };
let state = { ...defaults };
const NUM = new Set(['bars', 'idea', 'bpm']);
function load() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get('song')) { const s = Store.data.songs.find(x => x.id === q.get('song')); if (s) return Object.assign(state, defaults, s); }
  if (q.get('loop')) { state = { ...defaults }; for (const [k, v] of q) if (Object.hasOwn(defaults, k) && k !== 'id') state[k] = NUM.has(k) ? +v || defaults[k] : v; return; }
  try { Object.assign(state, JSON.parse(localStorage.getItem(LAST))); } catch { /* first visit */ }
}
const valid = () => { // values can arrive from a shared link
  const has = Object.hasOwn;
  if (!has(B.MOODS, state.mood)) state.mood = 'lift';
  if (!has(B.ENDINGS, state.ending)) state.ending = 'pull';
  if (![4, 8].includes(state.bars)) state.bars = 8;
  if (!['plain', 'mood', 'rich'].includes(state.colour)) state.colour = 'mood';
  if (!has(Sound.STYLES, state.style)) state.style = 'pop';
  if (!has(SCENES, state.scene)) state.scene = 'half';
  state.bpm = Math.min(200, Math.max(40, state.bpm || 92));
  state.idea = Math.max(0, state.idea | 0);
};
const SCENES = {
  half: ['Half-time', { style: 'half' }, 'The drums feel half as fast while the tempo stays put.'],
  drop: ['Drums out, then in', { style: 'ballad', noDrums: true }, 'The first half has no drums; they return to push into the chorus.'],
  same: ['Same groove', {}, 'Only the chords change. Good when the contrast is already strong.'],
  dub: ['One drop', { style: 'onedrop' }, 'Offbeat chords and an empty beat 1.']
};
let ctx, idea, ideas, selected = 0, play, flat = [];

function read() {
  const { chords, bad } = M.parseList(state.loop);
  const guesses = M.detectKey(chords);
  let key = guesses[0];
  if (state.key) { const [tonic, mode] = state.key.split(' '); if (Object.hasOwn(M.MODES, mode) && M.tonics(mode).includes(tonic)) key = { tonic, mode }; else state.key = ''; }
  return { chords: chords.slice(0, 8), bad, guesses, key };
}
function compute() {
  const { chords, bad, guesses, key } = read();
  $('bad').hidden = !bad.length && chords.length > 0;
  $('bad').textContent = !chords.length ? 'Type at least one chord, for example Am F C G.' : `I don’t know “${bad.join('”, “')}”. Try names like F#m, Bb7, Dsus4 or C/E.`;
  $('loop').setAttribute('aria-invalid', String(!chords.length || bad.length > 0));
  if (!chords.length) return false;
  drawKey(key, guesses);
  ideas = B.generate({ loop: chords, key, mood: state.mood, ending: state.ending, bars: state.bars, colour: state.colour });
  const base = { loop: chords, key, ending: state.ending, landing: chords[0] };
  const edited = state.edit && UI.toBars(state.edit);
  if (edited?.length && edited.every(b => b.chord && b.beats > 0 && b.beats <= 16) && edited.length <= 16) idea = B.finish(edited, base);
  else { state.edit = null; idea = ideas[state.idea % ideas.length]; }
  ctx = { ...base, landing: idea.landing };
  selected = Math.min(selected, idea.bars.length - 1);
  return true;
}
function drawKey(key, guesses) {
  const sel = $('key');
  if (!sel.options.length) {
    sel.append(new Option('Work it out for me', ''));
    for (const mode of Object.keys(M.MODES)) sel.append(h('optgroup', { label: M.MODES[mode].label }, M.tonics(mode).map(t => new Option(`${pretty(t)} ${M.MODES[mode].label}`, `${t} ${mode}`))));
  }
  sel.value = state.key;
  const other = guesses.find(g => g.tonic + g.mode !== key.tonic + key.mode);
  $('keysay').replaceChildren(state.key ? 'You chose ' : 'Sounds like ', h('b', {}, M.keyName(key)), !state.key && other && guesses[0].score - other.score < 1.6 ? h('span', {}, ', or maybe ', h('button.textlink', { type: 'button', onclick: () => set({ key: `${other.tonic} ${other.mode}`, edit: null }) }, M.keyName(other)), '?') : '.');
}
const chosen = (box, value) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.value === String(value))));
function drawControls() {
  if ($('loop').value !== state.loop) $('loop').value = state.loop;
  chosen($('moods'), state.mood); chosen($('endings'), state.ending); chosen($('bars'), state.bars); chosen($('colour'), state.colour);
  $('moodhint').textContent = B.MOODS[state.mood].hint; $('endhint').textContent = B.ENDINGS[state.ending].hint;
  $('scene').value = state.scene; $('scenehint').textContent = SCENES[state.scene][2];
}
const jobOf = i => M.job(idea.bars[i].chord, ctx.key, idea.bars[i + 1]?.chord || idea.landing);
function drawTimeline() {
  const small = (c, cls) => h('span', { class: 'mini ' + cls }, pretty(c.name));
  $('timeline').replaceChildren(
    h('div.side', {}, h('small', {}, 'Chorus'), h('div', {}, ctx.loop.map(c => small(c, 'before')))),
    h('div.bridge-bars', { style: `--beats:${state.bars * 4}` }, idea.bars.map((b, i) => {
      const job = jobOf(i);
      return h('button.bar', { type: 'button', class: job + (i === selected ? ' selected' : ''), style: `--span:${b.beats}`, 'aria-pressed': String(i === selected), 'aria-label': `${pretty(b.chord.name)}, ${b.beats} beats, ${job}`, onclick: () => { selected = i; if (!Sound.active) Sound.playChord(b.chord); draw(true); } },
        h('small', {}, M.roman(b.chord, ctx.key)), h('b', {}, pretty(b.chord.name)), h('em', {}, `${b.beats / 4 >= 1 ? b.beats / 4 + (b.beats === 4 ? ' bar' : ' bars') : b.beats + ' beats'}`));
    })),
    h('div.side.back', {}, h('small', {}, state.ending === 'up' ? 'Chorus, up a step' : 'Chorus'), h('div', {}, idea.chorus.map((c, i) => small(c, i ? 'after' : 'after land')))));
}
function drawDetail() {
  const b = idea.bars[selected], before = selected ? idea.bars[selected - 1].chord : ctx.loop.at(-1);
  const options = B.swaps(idea.bars, selected, ctx);
  $('detail').replaceChildren(
    shapeFig(b.chord),
    h('div.detail-text', {}, h('h3', {}, `Why ${pretty(b.chord.name)}?`), h('p', {}, B.explain(idea.bars, selected, ctx)),
      h('p.notes', {}, 'Notes: ', b.chord.tones.map(t => h('span', { class: before.pcs.includes(M.pc(t)) ? 'kept' : '' }, pretty(t))), h('small', {}, ' underlined = kept from the chord before'))),
    h('div.swaps', {}, h('h3', {}, 'Swap it for'), h('div', {}, options.map(o => h('button', { type: 'button', onclick: () => {
      const list = idea.bars.map((x, i) => (i === selected ? { ...x, chord: o.chord } : x));
      set({ edit: encode(list) }); if (!Sound.active) Sound.playChord(o.chord);
    } }, h('b', {}, pretty(o.chord.name)), h('small', {}, o.why))))));
}
const encode = list => list.map(b => `${b.chord.name}:${b.beats}`).join(' ');
function drawChecks() {
  const n = idea.fresh.length;
  const item = (ok, text) => h('li', { class: ok ? 'ok' : 'hint' }, text);
  $('checks').replaceChildren(
    item(idea.awayStart, idea.awayStart ? `Opens on ${pretty(idea.bars[0].chord.name)}, not on your chorus chord` : 'Opens on the same chord as the chorus: change the drums or the register so it still feels new'),
    item(n > 0, n ? `Brings ${n === 1 ? 'a chord' : n + ' chords'} your chorus doesn’t use: ${idea.fresh.map(c => pretty(c.name)).join(', ')}` : 'Every chord is already in your chorus: the arrangement has to bring the contrast'),
    item(true, idea.dominant ? `Ends on the dominant of ${pretty(idea.landing.name)}: a strong return` : idea.leading ? `Slides into ${pretty(idea.landing.name)} by one semitone` : `Eases back into ${pretty(idea.landing.name)}: add a drum fill if you want more push`),
    item(true, state.bars === 8 ? 'Chords change faster in the last two bars, which builds tension without extra volume' : 'Four bars: short and direct'));
}
// Chorus, bridge, chorus: one continuous piece for the player.
function arrangement() {
  const scene = SCENES[state.scene][1];
  const half = state.bars * 2;
  let at = 0;
  const bridge = idea.bars.map((b, i) => { const early = at < half; at += b.beats; return { ...b, part: 'bridge', bar: i, ...(state.scene === 'drop' ? (early ? scene : { style: 'half' }) : scene) }; });
  const chorus = (list, part) => list.map((chord, bar) => ({ chord, beats: 4, part, bar }));
  return [...chorus(ctx.loop, 'before'), ...bridge, ...chorus(idea.chorus, 'after')];
}
function drawPlayer() {
  flat = arrangement();
  if (!play) {
    play = player({ bars: flat, style: state.style, bpm: state.bpm, strip: false, label: 'Play it', countIn: 0, styles: Object.keys(Sound.STYLES).filter(k => k !== 'click'),
      onTempo: n => { state.bpm = n; persist(); },
      onStep: (hit, bar) => { if (hit.left !== (bar?.beats || 0) * 4 && hit.step % 4) return; highlight(bar); } });
    play.addEventListener('playing', e => { if (!e.detail) highlight(null); });
    play.addEventListener('change', e => { if (e.target.matches('select')) { state.style = e.target.value; persist(); } });
    $('player').append(play);
  } else { play.setBars(flat); if (play.band.bpm !== state.bpm) play.setBpm(state.bpm); play.band.style = state.style; play.querySelector('select').value = state.style; }
}
function highlight(bar) {
  const mark = (list, part) => list.forEach((n, i) => n.classList.toggle('now', !!bar && bar.part === part && bar.bar === i));
  mark(document.querySelectorAll('#timeline .before'), 'before'); mark(document.querySelectorAll('#timeline .bar'), 'bridge'); mark(document.querySelectorAll('#timeline .after'), 'after');
}
function drawShapes() {
  if (Site.inst === 'bass') $('shapes-title').textContent = 'Play it on bass';
  const unique = [...new Map(idea.bars.map(b => [b.chord.name, b.chord])).values()];
  $('shapes').replaceChildren(...unique.map(c => shapeFig(c)));
}
function drawSongs() {
  const list = Store.data.songs;
  $('saved').hidden = !list.length;
  $('songlist').replaceChildren(...list.map(s => h('li', {}, h('button.textlink', { type: 'button', onclick: () => { selected = 0; set({ ...defaults, ...s }); scrollTo({ top: 0, behavior: 'smooth' }); } }, s.title), h('small', {}, `${pretty(s.loop)} · ${B.MOODS[s.mood]?.label || ''}`),
    h('button.textlink.remove', { type: 'button', 'aria-label': 'Delete ' + s.title, onclick: () => {
      Store.removeSong(s.id); if (state.id === s.id) state.id = null; drawSongs();
    } }, 'Delete'))));
}
function persist() { try { localStorage.setItem(LAST, JSON.stringify(state)); } catch { /* not saved */ } }
function draw(light) {
  if (!light) { drawControls(); if (!compute()) { Sound.stop(); $('result').classList.add('stale'); return; } }
  $('result').classList.remove('stale');
  drawTimeline(); drawDetail(); drawChecks(); drawShapes();
  if (!light) drawPlayer();
  $('ideano').textContent = state.edit ? 'Your version' : `Idea ${state.idea % ideas.length + 1} of ${ideas.length}`;
  $('title').value = state.title;
  persist();
}
function set(change) { Object.assign(state, change); draw(); }

const fill = (id, items, key) => $(id).append(...items.map(([v, label]) => h('button', { type: 'button', value: String(v), 'aria-pressed': 'false', onclick: () => { selected = 0; set({ [key]: v, idea: 0, edit: null }); } }, label)));
fill('moods', Object.entries(B.MOODS).map(([k, m]) => [k, m.label]), 'mood');
fill('endings', Object.entries(B.ENDINGS).map(([k, m]) => [k, m.label]), 'ending');
fill('bars', [[4, '4 bars'], [8, '8 bars']], 'bars');
fill('colour', [['plain', 'Plain'], ['mood', 'As the mood'], ['rich', 'With 7ths']], 'colour');
$('scene').append(...Object.entries(SCENES).map(([k, s]) => new Option(s[0], k)));
$('scene').onchange = e => set({ scene: e.target.value });
$('key').onchange = e => set({ key: e.target.value, idea: 0, edit: null });
let typing;
$('loop').oninput = e => { clearTimeout(typing); const v = e.target.value.slice(0, 120); typing = setTimeout(() => { selected = 0; set({ loop: v, key: '', idea: 0, edit: null }); }, 250); };
$('examples').append(...['Em C G D', 'Am F C G', 'C G Am F', 'Fm Fm C C', 'Em Em F#m F#m'].map(x => h('button', { type: 'button', onclick: () => { selected = 0; set({ loop: x, key: '', idea: 0, edit: null }); } }, pretty(x))));
$('another').onclick = () => { selected = 0; set({ idea: state.edit ? state.idea : (state.idea + 1) % ideas.length, edit: null }); };
$('title').oninput = e => { state.title = e.target.value; persist(); };
$('save').onclick = () => {
  const title = state.title.trim() || `${pretty(ctx.loop[0].name)} song, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  const saved = Store.saveSong({ ...state, title, edit: encode(idea.bars) });
  Object.assign(state, { id: saved.id, title }); persist(); drawSongs(); $('title').value = title;
  toast(Store.available ? 'Saved in your songs' : 'This browser is blocking storage, so it was not saved');
};
$('copy').onclick = async () => {
  const text = `Chorus: ${ctx.loop.map(c => c.name).join(' ')}\nBridge: ${idea.bars.map(b => b.chord.name + (b.beats === 4 ? '' : ` (${b.beats} beats)`)).join(' | ')}\nChorus: ${idea.chorus.map(c => c.name).join(' ')}\n${M.keyName(ctx.key).replace('♭', 'b').replace('♯', '#')}, ${state.bpm} BPM`;
  try { await navigator.clipboard.writeText(text); toast('Chords copied'); } catch { toast('Your browser did not allow copying'); }
};
$('share').onclick = async () => {
  const q = new URLSearchParams({ loop: state.loop, mood: state.mood, ending: state.ending, bars: state.bars, colour: state.colour, bpm: state.bpm, style: state.style, scene: state.scene, edit: encode(idea.bars), ...(state.key && { key: state.key }), ...(state.title && { title: state.title }) });
  try { await navigator.clipboard.writeText(location.href.split('#')[0] + '#' + q); toast('Link copied'); } catch { toast('Your browser did not allow copying'); }
};
$('midi').onclick = () => {
  const chords = [], bass = [];
  let at = 0, prev = null;
  for (const b of arrangement()) {
    prev = M.voiceLead(b.chord, prev);
    prev.forEach(n => chords.push({ note: n, start: at, length: b.beats * 0.98, velocity: 78 }));
    bass.push({ note: M.bassNote(b.chord), start: at, length: b.beats * 0.98, velocity: 92 });
    at += b.beats;
  }
  const name = (state.title || 'bridge').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bridge';
  download(name + '.mid', M.midi([chords, bass], state.bpm, ['Chords', 'Bass']), 'audio/midi');
};
addEventListener('hashchange', () => { selected = 0; load(); valid(); draw(); });
if (matchMedia('(max-width: 1000px)').matches) $('more').open = false;
load(); valid();
if (location.hash) history.replaceState(null, '', location.pathname);
drawSongs(); draw();
keys(() => play, { n: () => $('another').click() });
})();
