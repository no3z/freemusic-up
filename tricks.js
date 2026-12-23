// Tricks: a filterable list and one trick at a time (#id). Filters live in the address (#topic=blues&inst=bass).
(() => {
'use strict';
const { h, keys, toast } = UI;
const { TOPICS, TRICKS, byId, topicName } = Tricks;
const $ = id => document.getElementById(id);
const LEVEL = ['', 'Easy', 'Medium', 'Stretch'];
let current, filter = { topic: '', inst: 'all', level: '0' }, began = 0;
const flush = () => { if (began) Store.addMinutes(Math.min(30, (Date.now() - began) / 60000)); began = 0; };
const address = f => { const q = new URLSearchParams(Object.entries(f).filter(([k, v]) => v && v !== 'all' && v !== '0')); return '#' + q; };
const matches = f => TRICKS.filter(t => (!f.topic || (f.topic === 'due' ? Tricks.due().includes(t) : f.topic === 'saved' ? Store.data.tricks[t.id]?.saved : t.topics.includes(f.topic))) && (f.inst === 'all' || t.inst === f.inst) && (f.level === '0' || t.level === +f.level));

function drawList() {
  const list = matches(filter);
  document.querySelectorAll('#inst button').forEach(b => b.setAttribute('aria-pressed', String(b.value === filter.inst)));
  document.querySelectorAll('#level button').forEach(b => b.setAttribute('aria-pressed', String(b.value === filter.level)));
  const pill = (id, name) => h('button', { type: 'button', 'aria-pressed': String(filter.topic === id), onclick: () => set({ topic: filter.topic === id ? '' : id }) }, name);
  const any = { ...filter, topic: '' };
  $('topics').replaceChildren(pill('', 'Everything'), ...(Tricks.due().length ? [pill('due', `Back today (${Tricks.due().length})`)] : []), ...(Object.values(Store.data.tricks).some(t => t.saved) ? [pill('saved', '★ Saved')] : []), ...TOPICS.filter(t => matches({ ...any, topic: t.id }).length).map(t => pill(t.id, t.name)));
  const done = list.filter(t => Store.data.tricks[t.id]?.done).length;
  $('count').textContent = `${list.length} ${list.length === 1 ? 'trick' : 'tricks'}${done ? ` · ${done} you can play` : ''}`;
  $('list').replaceChildren(...(list.length ? list.map(TrickCard) : [h('p', {}, 'Nothing here yet. Try another level or topic.')]));
}
function set(change) { const next = address({ ...filter, ...change }); if (next === '#') { history.pushState(null, '', location.pathname); route(); } else location.hash = next; }

function show(t) {
  const mark = Store.data.tricks[t.id] || {};
  const v = t.tab ? Tab.practice(t, (r, s) => { toast(`Back ${UI.when(Store.daysUntil(Tricks.skill(t)))} at ${s.bpm} BPM`); if (r === 'clean' && !current.band.playing) Sound.chime(); again(); }) : {};
  current = v.player;
  // When this trick is in the reviews, say when it returns and offer a way out.
  const plan = h('p.trick-plan', { role: 'status' });
  const again = () => {
    const id = Tricks.skill(t), s = Store.data.skills[id];
    plan.replaceChildren(...(s ? [`${Store.daysUntil(id) <= 0 ? 'Ready for review today' : 'Comes back ' + UI.when(Store.daysUntil(id))}, at ${s.bpm} BPM. `, h('button.quiet', { type: 'button', onclick: () => { Store.forget(id); again(); toast('It will not come back on its own'); } }, 'Stop reviewing')] : ['Your answer decides when this trick comes back on your board.']));
  };
  if (t.tab) again();
  const shown = matches(filter), list = shown.length > 1 && shown.includes(t) ? shown : TRICKS;
  const next = list[(list.indexOf(t) + 1) % list.length], before = list[(list.indexOf(t) - 1 + list.length) % list.length];
  const flag = (field, on, off) => h('button.quiet', { type: 'button', 'aria-pressed': String(!!mark[field]), onclick: e => {
    const now = !Store.data.tricks[t.id]?.[field];
    Store.markTrick(t.id, field, now);
    e.currentTarget.setAttribute('aria-pressed', String(now)); e.currentTarget.textContent = now ? on : off;
    if (now) { toast(field === 'done' ? 'Nice. One more in your hands' : 'Saved in your list'); if (field === 'done' && !current?.band.playing) Sound.chime(); }
  } }, mark[field] ? on : off);
  const heading = h('h1', { tabindex: '-1' }, t.title);
  $('trick').replaceChildren(
    h('p.kicker', {}, h('a', { href: address(filter) === '#' ? 'tricks.html' : address(filter) }, 'All tricks'), ` · ${t.inst === 'bass' ? 'Bass' : 'Guitar'} · ${LEVEL[t.level]}`),
    heading, h('p.lesson-why', {}, t.why),
    h('div.lesson', {},
      t.tab && h('section.lesson-part', {}, v.node,
        h('details.tab-help', {}, h('summary', {}, 'How to read this tab'), h('p', {}, 'Lines are strings, with the thinnest on top. Numbers are frets. An arrow is a bend: “full” sounds two frets higher, ½ one fret, ¼ a touch. (7) is a fret you hold while the string is bent. h hammer-on, p pull-off, a slanted line is a slide, a wave is vibrato, × a dead note, PM palm mute, ‹12› a harmonic. T means tap on guitar and thumb slap on bass; P is a pop. A dot means short. Tap any note to hear it.'))),
      h('section.lesson-part', {}, h('h3', {}, t.tab ? 'How to play it' : 'How to do it'), h('ul.how', {}, t.how.map(x => h('li', {}, x)))),
      h('section.lesson-part.use', {}, h('h3', {}, 'Now make it yours'), h('p', {}, t.twist), t.link && h('a.link', { href: t.link[0] }, t.link[1] + ' →'))),
    t.tab && h('div', {}, v.rating, plan),
    h('div.trick-foot', {}, !t.tab && flag('done', '✓ I can do it', 'I can do it'), flag('saved', '★ Saved', '☆ Save'), h('span.pills.examples', {}, t.topics.map(k => h('button', { type: 'button', onclick: () => { location.hash = 'topic=' + k; } }, topicName(k))))),
    h('nav.trick-nav', { 'aria-label': 'More tricks' }, h('a.button.quiet', { href: '#' + before.id }, '← ' + before.title), h('a.button', { href: '#' + next.id }, next.title + ' →')));
  document.title = t.title + ' | Tricks';
  heading.focus({ preventScroll: true });
}
function route() {
  Sound.stop(); flush();
  const hash = location.hash.slice(1), t = byId(hash);
  $('browse').hidden = !!t; $('trick').hidden = !t; current = null;
  if (t) show(t);
  else {
    const q = new URLSearchParams(hash);
    filter = { topic: q.get('topic') || '', inst: ['guitar', 'bass'].includes(q.get('inst')) ? q.get('inst') : 'all', level: ['1', '2', '3'].includes(q.get('level')) ? q.get('level') : '0' };
    document.title = 'Tricks | Music Library';
    $('trick').replaceChildren();
    drawList();
  }
  if (t || !hash) scrollTo(0, 0);
}
$('inst').addEventListener('click', e => e.target.value && set({ inst: e.target.value }));
$('level').addEventListener('click', e => e.target.value && set({ level: e.target.value }));
$('lucky').onclick = () => { const list = matches(filter), fresh = list.filter(t => !Store.data.tricks[t.id]?.done), from = fresh.length ? fresh : list.length ? list : TRICKS; location.hash = from[Math.floor(Math.random() * from.length)].id; };
$('trick').addEventListener('playing', e => { if (e.detail) began = Date.now(); else flush(); });
addEventListener('hashchange', route);
addEventListener('pagehide', () => { Sound.stop(); flush(); });
keys(() => current);
route();
})();
