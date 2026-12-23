// Three short games: ear (chord functions), neck (find notes) and pocket (tap in time).
(root => {
'use strict';
const { h, neck: neckMap } = root.UI;
const M = root.Music, S = root.Sound, Store = root.Store;
const any = list => list[Math.floor(Math.random() * list.length)];
const best = (game, unit = '') => { const g = Store.data.games[game]; return g ? `Best ${g.best}${unit}` : 'Not played yet'; };
const levels = (names, current, onpick) => h('div.seg.small', { role: 'group', 'aria-label': 'Level' }, names.map((n, i) => h('button', { type: 'button', 'aria-pressed': String(i === current), onclick: () => onpick(i) }, n)));

const EAR = [
  { name: 'Major or minor', set: ['I', 'i'], labels: { I: 'Major', i: 'Minor' }, alone: true },
  { name: 'I IV V', set: ['I', 'IV', 'V'] },
  { name: '+ vi', set: ['I', 'IV', 'V', 'vi'] },
  { name: 'Whole key', set: ['I', 'ii', 'iii', 'IV', 'V', 'vi'] },
  { name: 'Borrowed', set: ['I', 'IV', 'iv', 'V', 'bVI', 'bVII'] }
];
function ear(box) {
  const ROUND = 10;
  let level = Store.data.games.ear?.level || 0, n = 0, right = 0, answer, key, first = true, voicing;
  const start = () => { n = 0; right = 0; ask(); };
  const sayRoman = r => r.replace('b', '♭');
  const playIt = () => {
    const home = M.fromRoman('I', key), c = M.fromRoman(answer, key);
    const v = M.voiceLead(home), low = x => M.bassNote(x);
    voicing = [low(c), ...M.voiceLead(c, v)];
    S.playNotes(EAR[level].alone ? [voicing] : [[low(home), ...v], voicing], 1.1, 1.3);
  };
  function ask() {
    const L = EAR[level];
    key = { tonic: any(['C', 'D', 'E', 'F', 'G', 'A', 'Bb']), mode: 'major' }; answer = any(L.set); first = true;
    const say = h('p.say', { role: 'status' }, L.alone ? 'Is this chord major or minor?' : 'First you hear home (I). What is the second chord?');
    const options = h('div.answers', {}, L.set.map(r => h('button', { type: 'button', onclick: e => {
      const good = r === answer;
      S.cue(good);
      if (!good) { first = false; e.currentTarget.classList.add('wrong'); e.currentTarget.disabled = true; say.textContent = 'Not that one. Listen again.'; setTimeout(playIt, 450); return; }
      if (first) right++;
      n++;
      e.currentTarget.classList.add('right'); options.querySelectorAll('button').forEach(b => { b.disabled = true; });
      say.textContent = `Yes: ${M.pretty(M.fromRoman(answer, key).name)}${L.alone ? '' : ` in ${M.pretty(key.tonic)}`}.`;
      setTimeout(() => (n < ROUND ? (ask(), playIt()) : end()), 950);
    } }, L.labels?.[r] || sayRoman(r))));
    box.replaceChildren(levels(EAR.map(l => l.name), level, i => { level = i; start(); }), h('div.dots', { 'aria-label': `${n} of ${ROUND}` }, Array.from({ length: ROUND }, (_, i) => h('i', { class: i < n ? 'on' : '' }))),
      h('button.stomp', { type: 'button', onclick: playIt }, h('i.led'), h('span', {}, 'Listen')), say, options);
  }
  function end() {
    const up = right >= 8 && level < EAR.length - 1;
    Store.score('ear', right, { level: up ? level + 1 : level });
    S.chime();
    box.replaceChildren(h('p.score', {}, h('b', {}, `${right}/10`), ' at the first try'), h('p', {}, up ? `You are ready for “${EAR[level + 1].name}”.` : right >= 8 ? 'You hear all of them. Try naming the chords of a real song.' : 'Eight or more opens the next level. Sing the root of each chord: it helps.'),
      h('div.actions', {}, h('button.primary', { type: 'button', onclick: () => { if (up) level++; start(); playIt(); } }, up ? 'Next level' : 'Play again')));
  }
  start();
}

const NECK = [{ name: 'Strings 5 and 6', strings: [0, 1] }, { name: 'Strings 3 and 4', strings: [2, 3] }, { name: 'Whole neck', strings: [0, 1, 2, 3, 4, 5] }, { name: 'With ♯ and ♭', strings: [0, 1, 2, 3, 4, 5], all: true }];
const BASS_NECK = [{ name: 'Strings 3 and 4', strings: [0, 1] }, { name: 'Strings 1 and 2', strings: [2, 3] }, { name: 'Whole neck', strings: [0, 1, 2, 3] }, { name: 'With ♯ and ♭', strings: [0, 1, 2, 3], all: true }];
function neckGame(box, inst = Store.data.prefs.inst === 'bass' ? 'bass' : 'guitar') {
  const isBass = inst === 'bass', LEVELS = isBass ? BASS_NECK : NECK, game = isBass ? 'neckbass' : 'neck', count = isBass ? 4 : 6;
  let level = Store.data.games[game]?.level || 0, hits = 0, timer, endAt, target;
  const prompt = h('p.prompt', { role: 'status' }), info = h('p.say'), time = h('span.clock', {}, '60');
  const map = neckMap({ from: 0, to: 12, tuning: isBass ? M.BASS : M.TUNING, label: 'Tap the note on the neck', onpick: ({ string, midi, g }) => {
    if (!timer) return;
    const good = string === target.string && M.mod(midi) === target.pc;
    S.cue(good);
    g.classList.add('on', good ? 'good' : 'bad'); g.lastChild.textContent = target.sharp || !M.SHARPS[M.mod(midi)].includes('#') ? M.pretty(M.SHARPS[M.mod(midi)]) : M.pretty(M.FLATS[M.mod(midi)]);
    setTimeout(() => { g.classList.remove('on', 'good', 'bad'); g.lastChild.textContent = ''; }, 550);
    if (good) { hits++; next(); }
  } });
  const next = () => {
    const L = LEVELS[level], old = target;
    do { const pc = any(L.all ? [...Array(12).keys()] : [0, 2, 4, 5, 7, 9, 11]); target = { pc, string: any(L.strings), sharp: Math.random() < 0.5 }; } while (old && old.pc === target.pc);
    prompt.replaceChildren('Find ', h('b', {}, M.pretty((target.sharp ? M.SHARPS : M.FLATS)[target.pc])), ` on string ${count - target.string}`, h('small', {}, [isBass ? ' (E)' : ' (low E)', ' (A)', ' (D)', ' (G)', ' (B)', ' (high e)'][target.string]));
    info.textContent = `${hits} found`;
  };
  const go = h('button.primary', { type: 'button', onclick: () => {
    hits = 0; target = null; endAt = Date.now() + 60000; go.hidden = true; clearInterval(timer); S.ctx(); next();
    timer = setInterval(() => { if (!box.isConnected) return clearInterval(timer); const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); time.textContent = left; if (!left) finish(); }, 200);
  } }, 'Start: 60 seconds');
  const finish = () => {
    clearInterval(timer); timer = null; S.chime();
    const up = hits >= 20 && level < LEVELS.length - 1, record = Store.score(game, hits, { level: up ? level + 1 : level });
    prompt.replaceChildren(h('b', {}, hits), ' notes in a minute');
    info.textContent = (record ? 'New best! ' : best(game) + '. ') + (up ? `Level up: ${LEVELS[level + 1].name}.` : hits < 20 ? 'Twenty opens the next level.' : '');
    if (up) { level++; drawLevels(); }
    go.textContent = 'Play again'; go.hidden = false; time.textContent = '60';
  };
  const lv = h('div'); const drawLevels = () => lv.replaceChildren(levels(LEVELS.map(l => l.name), level, i => { if (timer) return; level = i; drawLevels(); }));
  drawLevels();
  prompt.textContent = 'Tap the note you are asked for.'; info.textContent = best(game);
  const who = levels(['Guitar', 'Bass'], isBass ? 1 : 0, i => { if (!timer) neckGame(box, i ? 'bass' : 'guitar'); });
  who.setAttribute('aria-label', 'Instrument');
  box.replaceChildren(who, lv, h('div.neck-head', {}, prompt, time), map, h('div.neck-foot', {}, info, go));
}

function pocket(box) {
  const BPMS = [70, 90, 110];
  let bpm = 90, band, t0, taps = [];
  const say = h('p.say', { role: 'status' }), res = h('div.pocket-lane', { 'aria-hidden': 'true' });
  const tempo = h('div'); const drawTempo = () => tempo.replaceChildren(levels(BPMS.map(b => b + ' BPM'), BPMS.indexOf(bpm), i => { if (band?.playing) return; bpm = BPMS[i]; drawTempo(); }));
  const pad = h('button.tap-pad', { type: 'button' }, h('b', {}, 'Tap'), h('span', {}, 'or press T'));
  const tap = e => {
    e?.preventDefault?.();
    if (!band?.playing) return begin();
    if (t0 === undefined) return;
    const beat = 60 / bpm, t = S.now() - S.latency() - t0, k = Math.round(t / beat);
    if (k < 0 || k > 15) return;
    const off = (t - k * beat) * 1000;
    if (Math.abs(off) > 250 || taps.some(x => x.k === k)) return;
    taps.push({ k, off });
    res.append(h('i', { class: Math.abs(off) < 25 ? 'good' : '', style: `left:${(k + 0.5) / 16 * 100}%;top:${50 + Math.max(-45, Math.min(45, off / 2))}%` }));
  };
  function begin() {
    taps = []; t0 = undefined; res.replaceChildren(h('span', {}, 'early'), h('span', {}, 'late'));
    band = new S.Band({ style: 'click', bpm, parts: { click: true, drums: false }, countIn: 1, length: 4, once: true, gap: [2, 2] });
    band.onStep = hit => { if (!hit.counting && t0 === undefined) t0 = hit.time - (hit.bar * 16 + hit.step) * 15 / bpm; say.textContent = hit.counting ? 'Listen to the count…' : hit.silent ? 'The click is gone. Keep going!' : 'Tap with the click'; };
    band.onEnd = finish;
    band.start();
  }
  function finish() {
    if (taps.length < 10) { say.textContent = `Only ${taps.length} of 16 beats landed. Tap once per beat and try again.`; return; }
    const mean = taps.reduce((s, x) => s + x.off, 0) / taps.length;
    const sd = Math.round(Math.sqrt(taps.reduce((s, x) => s + (x.off - mean) ** 2, 0) / taps.length));
    const avg = f => { const v = taps.filter(f); return v.length ? v.reduce((s, x) => s + x.off, 0) / v.length : 0; };
    const drift = avg(x => x.k >= 12) - avg(x => x.k < 8);
    const record = Store.score('pocket', sd, { lower: true });
    say.textContent = `Steady to ±${sd} ms${record ? ', your best yet' : ''}. ${Math.abs(drift) < 20 ? 'You held the tempo without the click.' : drift < 0 ? 'You sped up when the click stopped.' : 'You slowed down when the click stopped.'}`;
  }
  pad.addEventListener('pointerdown', tap);
  pad.addEventListener('click', e => { if (e.detail === 0) tap(); }); // keyboard activation
  const key = e => { if (!box.isConnected) return document.removeEventListener('keydown', key); if (e.key.toLowerCase() === 't' && !e.repeat && !e.target.closest('input,select,textarea')) tap(e); };
  document.addEventListener('keydown', key);
  drawTempo();
  say.textContent = `Four clicks to count in, eight beats with the click, eight without. ${Store.data.games.pocket ? 'Best: ±' + Store.data.games.pocket.best + ' ms.' : ''}`;
  res.append(h('span', {}, 'early'), h('span', {}, 'late'));
  box.replaceChildren(tempo, pad, res, say);
}
root.Games = { ear, neck: neckGame, pocket };
})(window);
