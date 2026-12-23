// The path: six units of four lessons, one lesson at a time.
(() => {
'use strict';
const { h, keys, toast } = UI;
const { UNITS, LESSONS, byId } = Lessons;
const map = document.getElementById('map'), main = document.getElementById('lesson');
let current, started = Date.now(), open;
const flush = () => { const m = Math.min(30, (Date.now() - started) / 60000); if (open && open.played) Store.addMinutes(m); started = Date.now(); if (open) open.played = false; };
function drawMap(active) {
  const next = Session.nextLesson();
  map.replaceChildren(...UNITS.map((u, i) => h('section.unit', { class: u.color }, h('h2', {}, h('span', {}, i + 1), u.name), h('p', {}, u.goal),
    h('ol', {}, LESSONS.filter(l => l.unit === u.id).map(l => h('li', {}, h('a', { href: '#' + l.id, class: (Store.learned(l.id) ? 'done' : '') + (l === next ? ' next' : ''), 'aria-current': l === active ? 'page' : null }, h('i.led'), h('span', {}, l.title), h('small', {}, Store.learned(l.id) ? 'learned' : l === next ? 'next' : l.min + ' min'))))))));
}
function show() {
  Sound.stop(); flush();
  const l = byId(location.hash.slice(1));
  document.body.classList.toggle('reading', !!l);
  drawMap(l);
  if (!l) { main.hidden = true; current = null; open = null; document.title = 'Learn | Music Library'; return; }
  document.title = l.title + ' | Learn';
  const u = UNITS.find(x => x.id === l.unit), i = LESSONS.indexOf(l), after = LESSONS[i + 1];
  const v = LessonView.view(l, { onPlayer: p => { current = p; } });
  current = v.player; open = { played: false };
  const heading = h('h1', { tabindex: '-1' }, l.title);
  const foot = h('div.lesson-foot');
  foot.append(LessonView.rating(l.id, () => v.bpm, (r, s) => {
    flush(); drawMap(l);
    toast(`Saved. Review ${Store.daysUntil(l.id) === 1 ? 'tomorrow' : 'in ' + Store.daysUntil(l.id) + ' days'}`);
    foot.replaceChildren(h('p.saved', {}, 'Saved', s.bpm && l.target ? ` · next time at ${s.bpm} BPM` : '', '. It will come back in your daily board.'), after ? h('a.button', { href: '#' + after.id }, 'Next: ' + after.title) : h('a.button', { href: 'index.html' }, 'Back to today'));
  }));
  main.hidden = false;
  main.className = 'lesson-page ' + u.color;
  main.replaceChildren(h('p.kicker', {}, h('a', { href: '#' }, 'All lessons'), ` · ${u.name} · ${l.min} min`), heading, v.node, foot);
  heading.focus({ preventScroll: true });
  scrollTo(0, 0);
}
main.addEventListener('playing', e => { if (e.detail && open) { if (!open.played) started = Date.now(); open.played = true; } });
addEventListener('hashchange', show);
addEventListener('pagehide', flush);
keys(() => current);
show();
})();
