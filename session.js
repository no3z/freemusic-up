// Builds today's practice session from what is due, what is next and how long you have.
(root => {
'use strict';
const { LESSONS, UNITS, WARMUPS, CREATE, byId } = root.Lessons;
const Store = root.Store;
const color = id => UNITS.find(u => u.id === byId(id).unit).color;
const seed = () => Math.floor(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), 12) / 864e5);
const pick = (list, offset = 0) => list[(seed() + offset) % list.length];
const nextLesson = () => {
  const from = Math.max(0, LESSONS.findIndex(l => l.id === (Store.data.start || LESSONS[0].id)));
  const order = [...LESSONS.slice(from), ...LESSONS.slice(0, from)];
  return order.find(l => !Store.learned(l.id)) || null;
};
const reviews = () => {
  const due = Store.due().filter(byId);
  const rest = Object.keys(Store.data.skills).filter(id => byId(id) && !due.includes(id)).sort((a, b) => (Store.data.skills[a].due < Store.data.skills[b].due ? -1 : 1));
  return [...due, ...rest].map(byId);
};
function plan(length) {
  const next = nextLesson(), old = reviews();
  const warm = pick(WARMUPS), create = pick(CREATE);
  const game = pick(['ear', 'neck', 'pocket']);
  const GAME = { ear: ['Ear', 'Name the chord you hear'], neck: ['Neck', 'Find the notes'], pocket: ['Pocket', 'Tap in time'] };
  const block = {
    warm: m => ({ type: 'warm', ref: warm.id, name: 'Warm-up', title: warm.title, minutes: m, color: 'steel' }),
    learn: m => next && { type: 'learn', ref: next.id, name: 'New', title: next.title, minutes: m, color: color(next.id) },
    review: (m, i = 0) => old[i] && { type: 'review', ref: old[i].id, name: 'Review', title: old[i].title, minutes: m, color: color(old[i].id) },
    game: m => ({ type: 'game', ref: game, name: GAME[game][0], title: GAME[game][1], minutes: m, color: 'pink' }),
    create: m => ({ type: 'create', ref: create.id, name: 'Create', title: create.title, minutes: m, color: 'violet' })
  };
  const wanted = {
    10: [block.warm(2), block.learn(6) || block.review(6), block.game(2)],
    20: [block.warm(3), block.review(4), block.learn(7) || block.review(6, 1), block.game(2), block.create(4)],
    40: [block.warm(4), block.review(6), block.learn(10) || block.review(8, 2), block.review(6, 1), block.game(4), block.create(10)]
  }[length];
  const blocks = wanted.filter(Boolean);
  // Time that nothing is due for goes to the new lesson, then to creating.
  const spare = length - blocks.reduce((s, b) => s + b.minutes, 0);
  const main = blocks.find(b => b.type === 'learn') || blocks.find(b => b.type === 'review') || blocks.at(-1);
  if (spare > 0) { const half = blocks.at(-1).type === 'create' ? Math.floor(spare / 2) : 0; main.minutes += spare - half; blocks.at(-1).minutes += half; }
  return blocks;
}
function today(length = Store.data.prefs.length, fresh = false) {
  const s = Store.data.session;
  if (!fresh && s && s.day === Store.day() && s.length === length) return s;
  Store.data.session = { day: Store.day(), length, blocks: plan(length), done: [] };
  Store.save();
  return Store.data.session;
}
root.Session = { today, plan, nextLesson, reviews, color };
})(window);
