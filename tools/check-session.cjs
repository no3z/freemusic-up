// Run with node tools/check-session.cjs. Plays months of daily boards and checks that lessons and tricks come and come back.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const Real = Date;
let clock = new Real(2026, 11, 23, 18).getTime();
globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } };
for (const f of ['music', 'store', 'tab', 'tricks-data', 'lessons', 'session']) (0, eval)(fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8'));
const { Store, Session, Tricks, Lessons } = globalThis;
const DAYS = 150;
for (const inst of ['guitar', 'bass']) for (const length of [10, 20, 40]) {
  mem.clear(); Store.restore('{"app":"music-library","data":{}}');
  Object.assign(Store.data.prefs, { inst, path: inst, length });
  let fresh = 0, back = 0, waiting = 0;
  for (let i = 0; i < DAYS; i++) {
    const s = Session.today(length, true), refs = s.blocks.map(b => b.type + b.ref), at = `${inst} ${length} day ${i}`;
    assert.equal(s.blocks.reduce((n, b) => n + b.minutes, 0), length, at);
    assert.equal(new Set(refs).size, refs.length, at + ' repeats ' + refs);
    const due = Tricks.due(), tricks = s.blocks.filter(b => b.type === 'trick');
    // The trick that has waited longest may be left out on the day for new ones, not twice in a row.
    waiting = due.length && !tricks.some(b => b.ref === due[0].id) ? waiting + 1 : 0;
    assert(waiting < 2, at + ' forgets ' + due[0]?.id);
    const other = Session.trick();
    for (const b of s.blocks) {
      if (b.type === 'learn' || b.type === 'review') { assert(Lessons.byId(b.ref)); Store.rate(b.ref, 'clean', 80); }
      if (b.type === 'trick') {
        const t = Tricks.byId(b.ref), known = Store.learned(Tricks.skill(t));
        assert.equal(b.name, known ? 'Review' : 'Trick', at); assert.equal(t.inst, inst);
        if (known) back++; else fresh++;
        const r = ['clean', 'ok', 'clean', 'hard'][(i + t.id.length) % 4];
        Store.rate(Tricks.skill(t), r, t.bpm, new Date(), t.bpm);
        if (r !== 'ok') Store.markTrick(t.id, 'done', r === 'clean');
      }
    }
    assert.equal(Session.trick(), other, at + ': the trick of the day changed after playing');
    clock += 864e5;
  }
  assert(fresh >= 8 && back > fresh, `${inst} ${length}: ${fresh} new, ${back} back`);
  if (process.argv.includes('--print')) console.log(`${inst}, ${length} min, ${DAYS} days: ${fresh} new tricks, ${back} reviews`);
}
console.log('daily boards: minutes, repeats and returning tricks checked');
