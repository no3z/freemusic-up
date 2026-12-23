// Home: today's pedalboard, the week, what comes next.
(() => {
'use strict';
const { h, toast } = UI;
const { UNITS, byId } = Lessons;
const $ = id => document.getElementById(id);

const fill = (id, ...nodes) => $(id).replaceChildren(...nodes.flat());

function pedal(b, i, done, current) {
  const state = done ? 'Done' : current ? 'Next' : '';
  return h('a.pedal', { href: 'practice.html#' + i, class: b.color + (done ? ' done' : '') + (current ? ' current' : ''), 'aria-label': `${b.name}: ${b.title}, ${b.minutes} minutes${state ? ', ' + state.toLowerCase() : ''}` },
    h('span.pedal-top', {}, h('i.knob', { style: `--turn:${-130 + Math.min(1, b.minutes / 12) * 260}deg` }), h('span.mins', {}, h('b', {}, b.minutes), ' min')),
    h('span.pedal-name', {}, b.name), h('span.pedal-title', {}, b.title),
    h('span.pedal-foot', {}, h('i.led'), h('i.switch')));
}
function board() {
  const length = Store.data.prefs.length;
  const s = Session.today(length);
  const next = s.blocks.findIndex((_, i) => !s.done.includes(i));
  $('board').replaceChildren(...s.blocks.map((b, i) => pedal(b, i, s.done.includes(i), i === next)));
  document.querySelectorAll('#length button').forEach(b => b.setAttribute('aria-pressed', String(+b.value === length)));
  const go = $('start');
  if (next < 0) {
    go.textContent = 'One more round'; go.href = 'practice.html#again';
    $('lead').textContent = 'Board complete. See you next time, or go again.';
  } else {
    go.textContent = s.done.length ? 'Carry on' : 'Start session'; go.href = 'practice.html#' + next;
    $('lead').textContent = s.done.length ? `${s.done.length} of ${s.blocks.length} pedals on. Next: ${s.blocks[next].title}.` : 'Step on each pedal from left to right. Everything you need is inside.';
  }
}
function week() {
  const days = Store.week();
  const n = Store.activeDays(days), min = Math.round(days.reduce((s, d) => s + d.minutes, 0)), row = Store.weeksInARow();
  $('week').replaceChildren(
    h('div.leds', {}, days.map((d, i) => h('span', { class: (d.minutes ? 'lit' : '') + (d.today ? ' today' : ''), title: d.minutes ? Math.round(d.minutes) + ' min' : '' }, h('i.led'), h('small', {}, 'MTWTFSS'[i])))),
    h('p', {}, h('b', {}, `${n} of ${Store.GOAL} days`), ` this week${min ? ` · ${min} min` : ''}`, row > 1 ? h('span.row', {}, ` · ${row} weeks in a row`) : ''));
}
function welcome() {
  const box = $('welcome');
  if (byId(Session.start()) && Session.mine(byId(Session.start())) || Object.keys(Store.data.skills).some(id => byId(id) && Session.mine(byId(id)))) { box.hidden = true; return; }
  box.hidden = false;
  const levels = Session.path() === 'bass' ? [['b-pulse', 'I am starting out', 'Start with Be the clock'], ['b-octave', 'I hold down songs with roots and fifths', 'Start with Octaves that dance'], ['b-lead', 'I want my lines to move', 'Start with The note before the change']] : [['motor', 'My chord changes are still slow', 'Start with Steady hands'], ['roots', 'I play songs with open chords', 'Start with The neck'], ['numbers', 'I use barre chords and a scale or two', 'Start with Why chords work'], ['b-pulse', 'I play bass', 'Start with Hold it down']];
  box.replaceChildren(h('h2', {}, 'Where are you now?'), h('div.levels', {}, levels.map(([id, t, sub]) => h('button', { type: 'button', onclick: () => {
    Session.begin(id); if (!Session.mine(byId(id))) { Site.play('bass'); return; }
    Session.today(Store.data.prefs.length, true); draw(); toast('Your board is ready');
  } }, h('b', {}, t), h('small', {}, sub)))));
}
function spark(log) {
  const v = log.map(l => l[1]).slice(-12), lo = Math.min(...v), hi = Math.max(...v);
  const pts = v.map((n, i) => `${(i / Math.max(1, v.length - 1)) * 76 + 2},${22 - (hi === lo ? 0.5 : (n - lo) / (hi - lo)) * 18}`).join(' ');
  return UI.s('svg', { viewBox: '0 0 80 26', class: 'spark', 'aria-hidden': 'true' }).appendChild(UI.s('polyline', { points: pts })).parentNode;
}
function panels() {
  const next = Session.nextLesson();
  const LESSONS = Session.lessons();
  const done = LESSONS.filter(l => Store.learned(l.id)).length;
  const u = next && UNITS.find(x => x.id === next.unit);
  fill('next', h('h2', {}, 'Your path'), h('div.track', { role: 'img', 'aria-label': `${done} of ${LESSONS.length} lessons learned` }, LESSONS.map(l => h('i', { class: UNITS.find(x => x.id === l.unit).color + (Store.learned(l.id) ? ' lit' : '') + (l === next ? ' here' : '') }))),
    next ? [h('p.big', {}, next.title), h('p', {}, next.why), h('a.button', { href: 'learn.html#' + next.id }, 'Open lesson')] : [h('p.big', {}, `You have been through all ${LESSONS.length} lessons`), h('p', {}, 'Reviews keep coming, and the songs are yours to write.'), h('a.button', { href: 'bridge.html' }, 'Open the Bridge lab')]);

  const what = id => { const x = byId(id) || Tricks.ofSkill(id); return x && Session.mine(x) ? x : null; };
  const skills = Object.entries(Store.data.skills).filter(([id]) => what(id));
  const due = Store.due().filter(what);
  fill('review', h('h2', {}, 'Keep it fresh'), skills.length
    ? h('ul.rows', {}, [...due.map(id => [id, Store.data.skills[id]]), ...skills.filter(([id]) => !due.includes(id)).sort((a, b) => (a[1].due < b[1].due ? -1 : 1))].slice(0, 5).map(([id, s]) => {
      const n = Store.daysUntil(id);
      return h('li', {}, h('a', { href: byId(id) ? 'learn.html#' + id : 'tricks.html#' + what(id).id }, what(id).title), s.log?.length > 1 ? spark(s.log) : '', h('small', {}, s.bpm ? s.bpm + ' BPM · ' : '', UI.when(n)));
    }))
    : h('p', {}, 'Every lesson and trick you play comes back for review: after a day or two at first, then further and further apart. Your tempo for each one is kept here.'));

  const songs = Store.data.songs.slice(0, 4);
  fill('songs', h('h2', {}, 'Your songs'), songs.length
    ? [h('ul.rows', {}, songs.map(s => h('li', {}, h('a', { href: 'bridge.html#song=' + s.id }, s.title), h('small', {}, Music.pretty(s.loop))))), h('a.button.quiet', { href: 'bridge.html' }, 'New bridge')]
    : [h('p.big', {}, h('span.mini-prog', {}, h('i', {}, 'Em'), h('i', {}, 'C'), h('i', {}, 'G'), h('i', {}, 'D'), ' → ?')), h('p', {}, 'Type the chords of your chorus and hear bridges that lead back to it.'), h('a.button', { href: 'bridge.html' }, 'Open the Bridge lab')]);
}
// What you are into decides the trick of the day and the suggestions.
let choosing = false;
function forYou() {
  const into = Store.interests(), inst = Session.path();
  const first = Session.trick(), more = [];
  for (let i = 1; more.length < 2 && i < 40; i++) { const t = Session.trick(i); if (t !== first && !more.includes(t)) more.push(t); }
  const names = into.map(Tricks.topicName);
  const change = fresh => { const s = Store.data.session; if (fresh && !s?.done.length) Session.today(Store.data.prefs.length, true); draw(); };
  fill('foryou',
    h('div.for-head', {}, h('h2', {}, into.length ? 'Because you like ' + names.slice(0, 2).join(' and ').toLowerCase().replace('r&b', 'R&B') + (names.length > 2 ? ' and more' : '') : 'Tricks for tonight'),
      h('button.quiet', { type: 'button', 'aria-expanded': String(choosing), onclick: () => { choosing = !choosing; forYou(); } }, choosing ? 'Done' : into.length ? 'Change' : 'Tell me what you like')),
    choosing ? h('div.chooser', {}, h('div.pills.topics', { role: 'group', 'aria-label': 'What you like' }, Tricks.TOPICS.filter(t => Tricks.TRICKS.some(x => x.inst === inst && x.topics.includes(t.id))).map(t => h('button', { type: 'button', 'aria-pressed': String(into.includes(t.id)), onclick: () => { Store.setInterests(into.includes(t.id) ? into.filter(x => x !== t.id) : [...into, t.id]); change(true); } }, t.name)))) : [],
    h('div.trick-grid', {}, [first, ...more].map(TrickCard)),
    h('p.for-foot', {}, into.length === 1 ? h('a.link', { href: 'library.html#topic=' + into[0] }, `Everything about ${names[0].toLowerCase()} →`) : h('a.link', { href: 'tricks.html' }, `All ${inst} tricks →`)));
}
$('ask').addEventListener('submit', e => { e.preventDefault(); location.href = 'library.html#' + new URLSearchParams({ q: $('find').value.trim() }); });
function draw() { welcome(); board(); week(); forYou(); panels(); }
document.querySelectorAll('#length button').forEach(b => b.addEventListener('click', () => {
  Store.data.prefs.length = +b.value; Store.save(); draw();
}));
draw();
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
