// The session player: one block at a time, with a timer that keeps your real minutes.
(() => {
'use strict';
const { h, keys, toast } = UI;
const { WARMUPS, CREATE, byId } = Lessons;
const root = document.getElementById('session');
let session = Session.today();
if (location.hash === '#again') { session = Session.today(session.length, true); history.replaceState(null, '', '#0'); }
let index, current, seconds = 0, unsaved = 0, paused = false, last = Date.now(), lock = null;

// Counts only while the page is visible and not paused.
function flush() { if (unsaved > 0) { Store.addMinutes(unsaved / 60); unsaved = 0; } }
setInterval(() => {
  const now = Date.now(), dt = Math.min(5, (now - last) / 1000); last = now;
  if (paused || index === undefined || (document.hidden && !Sound.active)) return;
  seconds += dt; unsaved += dt;
  if (unsaved > 20) flush();
  clock();
}, 1000);
addEventListener('pagehide', flush);
let rung = false;
function clock() {
  const total = session.blocks[index].minutes * 60, left = Math.max(0, total - seconds);
  const ring = document.getElementById('ring');
  if (!ring) return;
  ring.style.setProperty('--p', Math.min(1, seconds / total));
  ring.querySelector('b').textContent = left > 0 ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : 'Time';
  if (!left && !rung) { rung = true; if (!Sound.active) Sound.chime(); ring.classList.add('over'); }
}
async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });

function minuteCounter() {
  let count = 0, end = 0, timer;
  const best = Store.data.games.changes?.best;
  const num = h('b', {}, '0'), time = h('small', {}, '60 s'), info = h('p.caption', {}, best ? `Your best: ${best}` : 'Aim for 30 clean changes to start with.');
  const pad = h('button.tap-pad', { type: 'button', onclick: () => {
    if (!timer) {
      Sound.cue(true); end = Date.now() + 60000; count = 0; num.textContent = '0';
      timer = setInterval(() => {
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); time.textContent = left + ' s';
        if (!left) { clearInterval(timer); timer = null; Sound.chime(); const record = Store.score('changes', count); info.textContent = record ? `New best: ${count}!` : `${count} changes. Best: ${Store.data.games.changes.best}`; time.textContent = 'Tap to go again'; end = Date.now() + 1200; pad.disabled = true; setTimeout(() => { pad.disabled = false; }, 1200); }
      }, 200);
      return;
    }
    num.textContent = String(++count);
  } }, num, h('span', {}, 'Tap to start, then tap once per change'), time);
  return h('div', {}, pad, info);
}

const back = (id, s, tempo) => toast(`Back ${UI.when(Store.daysUntil(id))}${s.bpm && tempo ? ' at ' + s.bpm + ' BPM' : ''}`);
function content(b) {
  if (b.type === 'learn' || b.type === 'review') {
    const lesson = byId(b.ref);
    const v = LessonView.view(lesson, { compact: b.type === 'review', onPlayer: p => { current = p; } });
    current = v.player;
    return [v.node, UI.rating(b.ref, () => v.bpm, (r, s) => { back(b.ref, s, lesson.target); finish(); })];
  }
  if (b.type === 'warm') {
    const w = WARMUPS.find(x => x.id === b.ref);
    const list = h('ol.todo', {}, w.steps.map(t => h('li', {}, t)));
    if (w.counter) return [list, Guide.pair(), minuteCounter(), next()];
    const st = { ...w, parts: w.parts || { chords: false } }, g = w.tab ? Tab.view({ inst: w.inst || 'guitar', ...st }) : Guide.exercise(st);
    current = g.player;
    return [list, g.node, next()];
  }
  if (b.type === 'trick') {
    const t = Tricks.byId(b.ref), v = Tab.practice(t, (r, s) => { back(Tricks.skill(t), s, true); finish(); });
    current = v.player;
    return [h('p.do', {}, t.why), v.node, h('ul.how', {}, t.how.map(x => h('li', {}, x))),
      v.rating,
      h('div.actions', {}, h('button.quiet', { type: 'button', onclick: finish }, 'Skip it today'), h('a.link', { href: 'tricks.html#' + t.id }, 'More about this trick →'))];
  }
  if (b.type === 'game') { const box = h('div.game'); Games[b.ref](box); return [box, next()]; }
  const c = CREATE.find(x => x.id === b.ref);
  const where = c.page === 'bridge' ? ['bridge.html', 'Open the Bridge lab'] : ['jam.html', 'Open the Jam room'];
  const g = Guide.exercise({ bars: 'Am F C G', style: 'half', bpm: 84, strum: Guide.groove(Sound.STYLES.half, Session.path()), parts: { bass: Session.path() !== 'bass' } }, { inst: Session.path(), styles: Object.keys(Sound.STYLES).filter(k => k !== 'click') });
  current = g.player;
  return [h('p.do', {}, c.text), g.node, h('p', {}, h('a.link', { href: where[0], target: '_blank' }, where[1] + ' in a new tab →')), next()];
}
const next = () => h('div.rating', {}, h('button.primary', { type: 'button', onclick: finish }, session.blocks.every((_, i) => i === index || session.done.includes(i)) ? 'Finish session' : 'Done, next pedal'));

function finish() {
  Sound.stop(); flush();
  if (!session.done.includes(index)) session.done.push(index);
  Store.save();
  const i = session.blocks.findIndex((_, k) => !session.done.includes(k));
  if (i < 0) summary(); else { location.hash = i; }
}
function open(i) {
  Sound.stop(); flush();
  index = i; seconds = 0; rung = false; current = null; paused = false;
  const b = session.blocks[i];
  document.title = b.title + ' | Practice';
  const heading = h('h1', { tabindex: '-1' }, b.title);
  root.className = 'wrap session ' + b.color;
  root.replaceChildren(
    h('nav.chain', { 'aria-label': 'Session' }, session.blocks.map((x, k) => h('a', { href: '#' + k, class: x.color + (session.done.includes(k) ? ' done' : ''), 'aria-current': k === i ? 'step' : null }, h('i.led'), h('span', {}, x.name))), h('a.leave', { href: 'index.html' }, 'Leave')),
    h('div.session-head', {}, h('div', {}, h('p.kicker', {}, b.name), heading),
      h('button.ring', { id: 'ring', type: 'button', title: 'Pause the timer', 'aria-label': 'Pause or resume the timer', onclick: e => { paused = !paused; e.currentTarget.classList.toggle('paused', paused); } }, h('b', {}, b.minutes + ':00'))),
    h('div.session-body', {}, content(b)));
  clock();
  heading.focus({ preventScroll: true }); scrollTo(0, 0);
}
function summary() {
  index = undefined;
  const days = Store.week(), n = Store.activeDays(days), left = Store.GOAL - n;
  const nextUp = Session.nextLesson();
  const mins = Math.round(Store.data.days[Store.day()] || 0);
  root.className = 'wrap session';
  Sound.chime();
  root.replaceChildren(h('div.summary', {},
    h('div.chain.all', { 'aria-hidden': 'true' }, session.blocks.map(b => h('span', { class: b.color + ' done' }, h('i.led')))),
    h('h1', { tabindex: '-1' }, 'Board complete'),
    h('p.big', {}, `${mins < 1 ? 'Less than a minute' : mins + (mins === 1 ? ' minute' : ' minutes')} today. `, left > 0 ? `${left} more ${left === 1 ? 'day' : 'days'} to reach your week.` : 'Your week is complete.'),
    nextUp && h('p', {}, 'Next time: ', h('b', {}, nextUp.title), '.'),
    h('p', {}, h('a.link', { href: 'jam.html#record' }, 'Record one minute'), ' of whatever sounded best today. In a month you will be glad you did.'),
    h('div.actions', {}, h('a.button', { href: 'index.html' }, 'Back to today'), h('a.button.quiet', { href: 'jam.html' }, 'Keep jamming'))));
  root.querySelector('h1').focus();
}
function route() {
  const i = parseInt(location.hash.slice(1), 10);
  const first = session.blocks.findIndex((_, k) => !session.done.includes(k));
  if (session.blocks[i]) open(i); else if (first < 0) summary(); else open(first);
}
addEventListener('hashchange', route);
keys(() => current);
awake();
route();
})();
