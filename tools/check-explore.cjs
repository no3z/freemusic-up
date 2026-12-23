// Run with node tools/check-explore.cjs. Verifies the search index and every link in it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const f of ['music.js', 'lessons.js', 'tab.js', 'tricks-data.js', 'explore.js']) (0, eval)(file(f));
(0, eval)(file('data.js').replace('const courses', 'globalThis.courses')); (0, eval)(file('melody-picks.js').replace('const picks', 'globalThis.picks'));
const { Explore: X, Tricks, Lessons } = globalThis;
const index = X.build({ TRICKS: Tricks.TRICKS, LESSONS: Lessons.LESSONS, courses, picks });
const topics = new Set(Tricks.TOPICS.map(t => t.id));
for (const e of index) {
  assert(e.title && e.text, e.url);
  for (const t of e.topics) assert(topics.has(t), e.url + ' ' + t);
  const [page, hash] = e.url.split('#');
  assert(fs.existsSync(path.join(__dirname, '..', page)), e.url);
  if (e.kind === 'read' || page === 'tools.html' && hash) assert(file(page).includes(`id="${hash}"`), e.url);
}
assert.equal(new Set(courses.map(X.courseId)).size, courses.length, 'course ids');
for (const t of topics) assert(X.find(index, { topic: t }).length >= 4, t);
const first = (q, more) => X.find(index, { q, ...more })[0];
for (const [q, kind] of [['bend', 'trick'], ['bends', 'trick'], ['slap', 'trick'], ['reggae', 'read'], ['barre chords', 'lesson'], ['tuner', 'tool'], ['Billie Jean', 'song'], ['walking bass', 'course'], ['pentatonic', 'read'], ['b7', null], ['capo', 'read']]) { const r = first(q); assert(r, q); if (kind) assert(X.find(index, { q }).some(e => e.kind === kind), q); }
assert(X.find(index, { q: 'groove', inst: 'bass' }).every(e => !e.inst || e.inst === 'bass'));
assert.equal(X.find(index, { q: 'xylophone' }).length, 0);
// The machine-translated words that used to be in the course list stay out.
assert(!/pentatonic snare|\bcapos\b|\bmast\b|[a-z] (para|ritmo|bajo|estilo|gratis|esenciales|pasos|niveles) /i.test(file('data.js')), 'mistranslation');
console.log(index.length, 'search entries checked');
