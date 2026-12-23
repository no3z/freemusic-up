// Run with node tools/check-store.cjs. Verifies the review schedule and weekly goal.
const assert = require('node:assert/strict');
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), key: i => [...mem.keys()][i], get length() { return mem.size; } };
(0, eval)(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'store.js'), 'utf8'));
const S = globalThis.Store;
const at = (y, m, d) => new Date(y, m - 1, d, 23, 30);
const now = at(2026, 12, 23); // a Wednesday
assert.equal(S.day(now), '2026-12-23');
assert.equal(S.plus(10, now), '2027-01-02');
assert.deepEqual(S.week(0, now).map(d => d.id).filter((_, i) => i % 6 === 0), ['2026-12-21', '2026-12-27']);
let s = S.rate('a', 'clean', 80, now); assert.equal(s.due, '2026-12-25'); assert.equal(s.bpm, 84);
s = S.rate('a', 'clean', 84, at(2026, 12, 25)); assert.equal(s.due, '2026-12-29');
s = S.rate('a', 'hard', 88, at(2026, 12, 29)); assert.equal(s.due, '2026-12-30'); assert.equal(s.bpm, 82);
assert.deepEqual(S.due(at(2026, 12, 29)), []); assert.deepEqual(S.due(at(2026, 12, 31)), ['a']);
// A second answer on the same day replaces the first, and a clean take stops at the top tempo.
s = S.rate('b', 'clean', 88, now, 90); assert.equal(s.bpm, 90); s = S.rate('b', 'clean', 90, now, 90); assert.equal(s.due, '2026-12-25'); assert.equal(s.bpm, 90);
s = S.rate('b', 'hard', 90, now, 90); assert.equal(s.due, '2026-12-24'); assert.equal(s.first, '2026-12-23');
S.forget('b'); assert.equal(S.learned('b'), false);
for (const d of [14, 15, 17, 19]) S.addMinutes(20, at(2026, 12, d));
assert.equal(S.weeksInARow(now), 1);
for (const d of [21, 22, 23]) S.addMinutes(10, at(2026, 12, d));
assert.equal(S.weeksInARow(now), 1);
S.addMinutes(10, at(2026, 12, 24)); assert.equal(S.weeksInARow(at(2026, 12, 24)), 2);
assert.equal(S.score('ear', 7), false); assert.equal(S.score('ear', 9), true); assert.equal(S.data.games.ear.best, 9);
const file = S.backup(); mem.clear(); S.restore(file); assert.equal(S.data.games.ear.best, 9);
assert.throws(() => S.restore('{"a":1}'));
console.log('practice log: schedule, weekly goal and backup checked');
