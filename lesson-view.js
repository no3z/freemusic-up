// Draws one lesson: idea, picture, three-stage exercise, check and use.
(root => {
'use strict';
const M = root.Music, UI = root.UI, Store = root.Store;
const { h, chordFig, neck, scaleMarks, pattern } = UI;
const { pretty } = M;
const PENT = [0, 3, 5, 7, 10];

function picture(see) {
  const out = [];
  let live = null;
  if (see.pattern) out.push(h('div.see-block', {}, see.patternLabel && h('p.caption', {}, see.patternLabel), pattern(see.pattern, see.patternLabel)));
  if (see.chords) out.push(h('div.chord-row', {}, see.chords.map(c => chordFig(c, { near: see.near }))));
  if (see.triads) out.push(h('div.chord-row', {}, see.triads.map(c => chordFig(c, { near: see.near, triad: true }))));
  if (see.triadPositions) out.push(h('div.chord-row', {}, see.nears.map(near => chordFig(see.triadPositions, { near, triad: true }))));
  if (see.key) {
    const key = see.key;
    const chords = see.jobs ? see.jobs.map(c => M.chord(c)) : M.diatonic(key);
    const after = see.after ? M.chord(see.after) : null;
    out.push(h('div.job-row', {}, chords.map((c, i) => {
      const job = see.jobs ? M.job(c, key, chords[i + 1] || after || chords[0]) : [0, 3, 4].includes(i) ? 'main' : 'plain';
      return h('button.job', { type: 'button', class: job, onclick: () => root.Sound.playChord(c), 'aria-label': 'Hear ' + pretty(c.name) }, h('small', {}, M.roman(c, key)), h('b', {}, pretty(c.name)), see.jobs && h('em', {}, { home: 'home', away: 'away', pull: 'pull' }[job]));
    }), after && h('span.job.home', {}, h('small', {}, M.roman(after, key)), h('b', {}, pretty(after.name)), h('em', {}, 'home'))));
  }
  if (see.neck) {
    const n = see.neck;
    const rootPc = n.tonic ? M.pc(n.tonic) : 0;
    let marks;
    if (n.marks === 'naturals') marks = (p, s) => (n.strings.includes(s) && M.SHARPS[p].length === 1 ? { cls: 'tone', text: M.SHARPS[p] } : null);
    else if (n.notes) marks = (p, s, f) => { const hit = n.notes.find(x => x[0] === s && x[1] === f); return hit && { cls: p === rootPc ? 'root' : 'tone', text: hit[2] }; };
    else {
      const steps = n.scale === 'minorPent' ? PENT : M.MODES[n.scale].scale;
      const names = n.scale === 'minorPent' ? [[0, 1], [3, 3], [5, 4], [7, 5], [10, 7]].map(([st, d]) => M.spell(n.tonic, st, d)) : M.scaleNotes({ tonic: n.tonic, mode: n.scale });
      marks = scaleMarks(rootPc, steps, names, null, n.range);
      if (n.live) live = c => scaleMarks(rootPc, steps, names, c, n.range);
    }
    const map = neck({ from: n.from, to: n.to, marks, tuning: n.bass ? M.BASS : M.TUNING });
    out.push(map);
    if (live) { const make = live; live = c => map.update(make(c)); out.push(h('p.caption', {}, 'Press play: the notes of the current chord light up.')); }
  }
  if (see.text) out.push(h('div.song-line', {}, see.text.map(t => { const [name, n] = t.split(' '); return h('span', { style: `--n:${n}`, class: name.toLowerCase() }, h('b', {}, name), h('small', {}, n)); })));
  return { nodes: out, live };
}

// compact: review mode, only the picture and the exercise.
function view(lesson, { compact = false, onPlayer } = {}) {
  const skill = Store.data.skills[lesson.id];
  const pic = picture(lesson.see);
  const holder = h('div.stage');
  const tabs = h('div.stages', { role: 'group', 'aria-label': 'Exercise stages' });
  let player;
  const state = { bpm: skill?.bpm || null };
  const show = i => {
    root.Sound.stop();
    const st = lesson.steps[i];
    const bpm = i === 2 && skill?.bpm ? skill.bpm : st.bpm;
    let lastIndex = -1, sheet;
    const goal = lesson.target && i === 2 ? lesson.target + ' BPM' : null, onTempo = n => { if (i === 2) state.bpm = n; };
    if (st.tab) { const t = root.Tab.view({ inst: lesson.inst || 'guitar', ...st, bpm }, { target: goal, onTempo }); player = t.player; sheet = t.node; }
    else player = UI.player({ ...st, bpm, parts: st.style === 'click' ? {} : st.parts || {}, target: goal, onTempo,
      onStep: (hit, bar) => { if (pic.live && bar && hit.index !== lastIndex) { lastIndex = hit.index; pic.live(bar.chord); } } });
    if (i === 2) state.bpm = bpm;
    holder.replaceChildren(h('p.do', {}, st.do), sheet || player);
    [...tabs.children].forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
    onPlayer?.(player);
  };
  ['1 · Isolate', '2 · Slow', '3 · In time'].forEach((t, i) => tabs.append(h('button', { type: 'button', onclick: () => show(i) }, t)));

  const check = () => {
    const why = h('p.why', { hidden: true, role: 'status' });
    const box = h('div.options', {}, lesson.check.options.map((o, i) => h('button', { type: 'button', onclick: e => {
      const good = i === lesson.check.answer;
      e.currentTarget.classList.add(good ? 'right' : 'wrong');
      why.hidden = false;
      why.textContent = good ? 'Yes. ' + lesson.check.why : 'Not quite. Try another one.';
      if (good) box.querySelectorAll('button').forEach(b => { b.disabled = true; });
    } }, o)));
    return h('section.lesson-part', {}, h('h3', {}, 'Check yourself'), h('p.question', {}, lesson.check.q), box, why);
  };
  const idea = h('p.idea', {}); idea.innerHTML = lesson.idea; // our own markup, bold only
  const node = h('div.lesson' + (compact ? '.compact' : ''), {},
    !compact && h('p.lesson-why', {}, lesson.why),
    h('section.lesson-part.two', {}, compact ? h('details', {}, h('summary', {}, 'Remind me of the idea'), idea) : h('div', {}, h('h3', {}, 'The idea'), idea), h('div.picture', {}, pic.nodes)),
    h('section.lesson-part.practice', {}, h('h3', {}, 'Play it'), tabs, holder),
    !compact && check(),
    !compact && h('section.lesson-part.use', {}, h('h3', {}, 'Use it today'), h('p', {}, lesson.use), lesson.link && h('a.link', { href: lesson.link[0] }, lesson.link[1] + ' →')),
    !compact && lesson.videos.length > 0 && h('section.lesson-part', {}, h('h3', {}, 'See someone else explain it'), h('ul.videos', {}, lesson.videos.map(u => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, videoTitle(u)))))));
  show(compact ? 2 : 0);
  return { node, get player() { return player; }, get bpm() { return lesson.target ? state.bpm : null; } };
}
const VIDEO = {};
function videoTitle(url) {
  if (!Object.keys(VIDEO).length && typeof courses !== 'undefined') for (const c of courses) for (const l of c.links) VIDEO[l.url] ||= l.title;
  return VIDEO[url] || 'Watch on YouTube';
}
// "How did it go?" buttons shared by the lesson page and the session.
function rating(id, getBpm, done) {
  const box = h('div.rating', { role: 'group', 'aria-label': 'How did it go?' }, h('p', {}, 'How did it go?'),
    [['hard', 'Still hard', 'again tomorrow, a bit slower'], ['ok', 'Getting there', 'again in 2 days'], ['clean', 'Clean', 'longer rest, a bit faster']].map(([r, t, sub]) =>
      h('button', { type: 'button', class: r, onclick: () => { const s = Store.rate(id, r, getBpm()); done?.(r, s); } }, h('b', {}, t), h('small', {}, sub))));
  return box;
}
root.LessonView = { view, picture, rating };
})(window);
