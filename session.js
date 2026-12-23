// Builds today's practice session from what is due, what is next and how long you have.
(root => {
'use strict';
const { LESSONS, UNITS, WARMUPS, CREATE, byId } = root.Lessons;
const Store = root.Store, Tricks = root.Tricks, { TRICKS } = Tricks;
// Which path the daily board follows: 'guitar' or 'bass'.
const path = () => Store.data.prefs.path || (Store.data.prefs.inst === 'bass' ? 'bass' : 'guitar');
const lessons = (inst = path()) => LESSONS.filter(l => (l.inst || 'guitar') === inst);
// Where the visitor said they were, one answer for each instrument.
const start = () => Store.data.starts?.[path()] || Store.data.start;
const begin = id => { Store.data.starts = { ...Store.data.starts, [byId(id).inst || 'guitar']: id }; Store.save(); };
const mine = l => (l.inst || 'guitar') === path();
const color = id => UNITS.find(u => u.id === byId(id).unit).color;
const seed = () => Math.floor(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 12) / 864e5);
const pick = (list, offset = 0) => list[(seed() + offset) % list.length];
const nextLesson = () => {
  const list = lessons(), from = Math.max(0, list.findIndex(l => l.id === start()));
  const order = [...list.slice(from), ...list.slice(0, from)];
  return order.find(l => !Store.learned(l.id)) || null;
};
// What to review, in order: lessons that are due, tricks that are due, then lessons that could wait.
const reviews = () => {
  const here = id => byId(id) && mine(byId(id));
  const due = Store.due().filter(here);
  const rest = Object.keys(Store.data.skills).filter(id => here(id) && !due.includes(id)).sort((a, b) => (Store.data.skills[a].due < Store.data.skills[b].due ? -1 : 1));
  const lesson = id => ({ type: 'review', ref: id, name: 'Review', title: byId(id).title, color: color(id) });
  return [...due.map(lesson), ...Tricks.due().filter(mine).map(t => ({ type: 'trick', ref: t.id, name: 'Review', title: t.title, color: 'coral' })), ...rest.map(lesson)];
};
// Tricks already in the reviews come back on their own day, so they are not offered as new.
const known = t => { const s = Store.data.skills[Tricks.skill(t)], done = Store.data.tricks[t.id]?.done; return s ? s.first !== Store.day() : !!done && done !== Store.day(); };
// The trick of the day follows the visitor's interests and instrument; tricks they can already play come last.
function trick(offset = 0) {
  const into = Store.interests(), all = TRICKS.filter(t => t.tab && mine(t));
  const liked = all.filter(t => (!into.length || t.topics.some(k => into.includes(k))));
  const fresh = [liked, all].map(list => list.filter(t => !known(t))).find(list => list.length);
  return pick(fresh || all, offset);
}
function plan(length) {
  const next = nextLesson(), queue = reviews(), few = queue.length < 2;
  const dueTrick = queue.some(q => q.type === 'trick'), freshDay = seed() % 3 === 0;
  const warm = pick(WARMUPS.filter(mine)), create = pick(CREATE.filter(c => !c.inst || mine(c)));
  const game = pick(['ear', 'neck', 'pocket']), used = [];
  const GAME = { ear: ['Ear', 'Name the chord you hear'], neck: ['Neck', 'Find the notes'], pocket: ['Pocket', 'Tap in time'] };
  const block = {
    warm: m => ({ type: 'warm', ref: warm.id, name: 'Warm-up', title: warm.title, minutes: m, color: 'steel' }),
    learn: m => next && { type: 'learn', ref: next.id, name: 'New', title: next.title, minutes: m, color: color(next.id) },
    review: m => { const b = queue.shift(); if (b) used.push(b.ref); return b && { ...b, minutes: m }; },
    game: m => ({ type: 'game', ref: game, name: GAME[game][0], title: GAME[game][1], minutes: m, color: 'pink' }),
    // A trick that is due goes before a new one, but every third day is for something new.
    trick: m => {
      const back = freshDay ? null : queue.find(q => q.type === 'trick');
      if (back) return { ...back, minutes: m };
      let t = trick();
      for (let i = 1; used.includes(t.id) && i < TRICKS.length; i++) t = trick(i);
      return { type: 'trick', ref: t.id, name: known(t) ? 'Review' : 'Trick', title: t.title, minutes: m, color: 'coral' };
    },
    create: m => ({ type: 'create', ref: create.id, name: 'Create', title: create.title, minutes: m, color: 'violet' })
  };
  const wanted = {
    10: () => [block.warm(2), block.learn(6) || block.review(6), dueTrick || seed() % 2 ? block.trick(2) : block.game(2)],
    20: () => [block.warm(2), block.review(4), block.learn(7) || block.review(6), block.trick(4), seed() % 2 ? block.game(3) : block.create(3)],
    40: () => [block.warm(4), block.review(6), block.learn(9) || block.review(8), block.review(5), block.trick(7), few && block.game(4), block.create(9)]
  }[length]();
  const blocks = wanted.filter(Boolean);
  // Time that nothing is due for goes to the new lesson, then to creating.
  const spare = length - blocks.reduce((s, b) => s + b.minutes, 0);
  const main = blocks.find(b => b.type === 'learn') || blocks.find(b => b.type === 'review') || blocks.at(-1);
  if (spare > 0) { const half = blocks.at(-1).type === 'create' ? Math.floor(spare / 2) : 0; main.minutes += spare - half; blocks.at(-1).minutes += half; }
  return blocks;
}
function today(length = Store.data.prefs.length, fresh = false) {
  // Each instrument keeps its own board for the day.
  let s = Store.data.session;
  if (s && (s.inst || 'guitar') !== path()) { const other = Store.data.parked; Store.data.parked = s; Store.data.session = s = other || null; }
  if (!fresh && s && s.day === Store.day() && s.length === length) return s;
  Store.data.session = { day: Store.day(), inst: path(), length, blocks: plan(length), done: [] };
  Store.save();
  return Store.data.session;
}
root.Session = { path, start, begin, mine, lessons, today, plan, trick, nextLesson, reviews, color };
})(window);
