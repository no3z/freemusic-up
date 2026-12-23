// Library search: one index over tricks, lessons, courses, chapters, tools and songs.
(root => {
'use strict';
const C = (page, id, title, topics, text) => ({ kind: 'read', url: `${page}.html#${id}`, title, topics: topics.split(' '), text, inst: page === 'guitar' ? 'guitar' : null });
const CHAPTERS = [
  C('guitar', 'route', 'The guitar route, level by level', 'neck chords', 'What to learn at each level from first sounds to improvising'),
  C('guitar', 'how', 'How to practise', 'speed groove', 'Eight habits that make practice count'),
  C('guitar', 'fretboard-ch', 'Notes on the fretboard', 'neck theory', 'Every note, octave shapes'),
  C('guitar', 'chords', 'Chord shapes', 'chords', 'Open chords and movable barre chords'),
  C('guitar', 'keys', 'Keys and progressions', 'chords theory blues songs', 'The chords of any key and the 12-bar blues'),
  C('guitar', 'pentatonic-ch', 'Pentatonic positions', 'pentatonic blues neck', 'Five boxes, blue note, which scale over which song'),
  C('guitar', 'build', 'Build any chord', 'chords theory', 'Formulas and a calculator, slash chords'),
  C('guitar', 'modes', 'Modes and scale choice', 'theory jazz', 'Dorian, Mixolydian and friends, and when to use them'),
  C('guitar', 'circle-ch', 'Circle of fifths', 'theory', 'Key signatures and neighbours'),
  C('guitar', 'transpose', 'Change key and capo', 'chords songs', 'Transpose the chords of a song'),
  C('guitar', 'improvise', 'Learning to improvise', 'pentatonic blues jazz', 'From copied licks to your own solo'),
  C('guitar', 'setup', 'Setup and gear basics', 'tone', 'Truss rod, intonation, strings, pickups, reading tab'),
  C('theory', 'degrees', 'The seven degrees', 'theory chords', 'What each chord of a key does'),
  C('theory', 'dominant', 'The dominant trick', 'theory songs', 'Lead anywhere with a 7th chord'),
  C('theory', 'minor', 'Writing in minor', 'theory songs', 'Minor keys, Dorian and the borrowed major V'),
  C('theory', 'ten-bridges', 'Ten bridge formulas', 'songs theory', 'Ready-made bridges by mood'),
  C('theory', 'next-chord', 'Which chord comes next', 'songs theory chords', 'Common tones and strong moves'),
  C('theory', 'inversions', 'Inversions', 'chords theory', 'Smooth bass lines with the same chords'),
  C('songwriting', 'structure', 'Song structure', 'songs', 'The energy map, verse, chorus and bridge'),
  C('songwriting', 'hook', 'Hooks that stick', 'songs', 'How to build a catchy melody'),
  C('songwriting', 'drums', 'Interesting drums', 'groove songs', 'Playable patterns, velocity, layers'),
  C('songwriting', 'breaks', 'Breaks and cuts', 'songs groove', 'Silence, stutters, record stops'),
  C('songwriting', 'bridge', 'Writing a good bridge', 'songs', 'Four kinds of bridge'),
  C('songwriting', 'acid', 'Acid melodies', 'songs groove', 'Slides, accents and a pattern over F minor'),
  C('songwriting', 'process', 'Writing from scratch', 'songs', 'From the first idea to a finished track'),
  C('songwriting', 'mixing', 'Mixing and mastering', 'tone songs', 'A starting chain and levels'),
  C('reggae', 'technique', 'Reggae technique', 'reggae groove', 'Skank, bubble, muting and the pocket'),
  C('reggae', 'atlas', 'Twelve riddims', 'reggae groove', 'One drop, rockers, steppers, ska, rocksteady and more, all playable'),
  C('reggae', 'groove-theory', 'Theory for groove', 'groove reggae theory', 'Syncopation and building a bass line'),
  C('reggae', 'funk', 'Funk and neo-soul feel', 'funk soul groove', 'Ghost notes, call and response, extensions'),
  C('reggae', 'dub', 'Dub mixing', 'reggae tone', 'Delay times, spring reverb, mutes'),
  C('reggae', 'jungle', 'Jungle and reggae', 'reggae groove', 'Edit your own break'),
  C('reggae', 'programme', 'Four-week reggae programme', 'reggae groove', 'Day by day, from timing to a finished version')
];
const T = (url, title, topics, text, inst = null) => ({ kind: 'tool', url, title, topics: topics.split(' '), text, inst });
const TOOLS = [
  T('bends.html', 'Bend lab', 'bends pentatonic ear blues', 'Every bend of the pentatonic, with a microphone check', 'guitar'),
  T('jam.html', 'Jam room', 'pentatonic groove blues funk reggae jazz', 'Backing track for any chords and the notes to play'),
  T('jam.html#record', 'Record yourself', 'groove tone ear', 'Record over the band, listen back with separate volumes and keep your takes'),
  T('bridge.html', 'Bridge lab', 'songs theory chords', 'Type your chorus, get a bridge'),
  T('games.html#ear', 'Ear game', 'ear chords', 'Name the chord you hear'),
  T('games.html#neck', 'Neck game', 'neck', 'Find the notes against the clock, on guitar or bass'),
  T('games.html#pocket', 'Pocket game', 'groove', 'How steady is your timing?'),
  T('tools.html', 'Metronome', 'groove speed', 'Click on 2 and 4, silent bars, automatic speed-up'),
  T('tools.html#tuner', 'Tuner', 'tone', 'Guitar and bass, drop D, DADGAD, open G'),
  T('melodies.html#lab', 'Motif lab', 'songs', 'Write two bars and hear the answer'),
  T('melodies.html#write', 'Write a melody', 'songs', 'From three notes to a chorus in six steps')
];
const UNIT = { time: ['groove'], neck: ['neck', 'chords'], harmony: ['theory', 'chords'], lead: ['pentatonic'], groove: ['groove'], write: ['songs'], hold: ['groove', 'neck'], move: ['groove'] };
const LESSON = { three: ['bends', 'blues'], minor: ['songs'], ghosts: ['funk'], skank: ['reggae'], onedrop: ['reggae'], funk: ['funk'], riffs: ['rock', 'metal'], targets: ['blues'], escape: ['neck'], question: ['blues'], 'b-octave': ['funk'], 'b-lead': ['theory'], 'b-walk': ['jazz', 'blues'], 'b-dub': ['reggae'], 'b-slap': ['slap', 'funk'] };
const STYLE = { Rock: ['rock'], 'Soul & funk': ['soul', 'funk'], Metal: ['metal'], Jazz: ['jazz'], Blues: ['blues'], Traditional: ['country'] };
// Topics of a course, from the words in its title and description.
const WORDS = [
  ['bends', /\bbend|vibrato|expressive/], ['pentatonic', /pentatonic|the box|\bbox\b|solo|lead for/], ['blues', /blues|mayer|hendrix/], ['rock', /\brock|hendrix|eric johnson|power chord/], ['metal', /metal|shred|prog |3:2|tapping/],
  ['funk', /funk|slap|ghost/], ['soul', /soul|r&b|gospel|motown|jamerson/], ['jazz', /jazz|fusion|walking|chord melody/], ['country', /country|bluegrass|chicken/], ['fingerstyle', /fingerstyle|travis|classical/], ['slap', /slap/],
  ['groove', /groove|strum|pocket|rhythm|ghost/], ['neck', /caged|fretboard|positions|triads|the notes in/], ['chords', /chord|triads|voicing/], ['speed', /speed|faster|picking|plucking|legato|shred/], ['theory', /theory|modes|sight reading|harmony/], ['songs', /songwrit|compos|write prog|how to write/], ['ear', /ear training/], ['tone', /tone/]
];
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/♭/g, 'b').replace(/♯/g, '#').replace(/&/g, 'and');
const courseId = c => (c.instrument + ' ' + c.title).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const slug = s => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
function build({ TRICKS, LESSONS, courses, picks }) {
  return [
    ...TRICKS.map(t => ({ kind: 'trick', url: 'tricks.html#' + t.id, title: t.title, text: t.why, more: t.how.join(' '), topics: t.topics, inst: t.inst, trick: t })),
    ...LESSONS.map(l => ({ kind: 'lesson', url: 'learn.html#' + l.id, title: l.title, text: l.why, more: l.idea.replace(/<[^>]+>/g, ''), topics: [...UNIT[l.unit], ...(LESSON[l.id] || [])], inst: l.inst || 'guitar' })),
    ...TOOLS, ...CHAPTERS,
    ...courses.map(c => { const words = (c.title + ' ' + c.description).toLowerCase(); return { kind: 'course', url: 'courses.html#course=' + courseId(c), title: c.title, text: c.description, more: c.links.map(l => l.title).join(' ') + ' ' + c.level, level: c.level, count: c.links.length, topics: WORDS.filter(([, re]) => re.test(words)).map(([k]) => k), inst: c.instrument.toLowerCase() }; }),
    ...picks.map(p => ({ kind: 'song', url: 'melodies.html#play/' + slug(p[0] + p[1]), title: p[0], text: p[1] + ' · ' + p[2], more: p[5], topics: STYLE[p[2]] || [], inst: null }))
  ].map(e => ({ ...e, t: plain(e.title), all: plain([e.title, e.text, e.more || '', e.inst || '', e.topics.join(' ')].join(' ')) }));
}
// Every word must appear; matches at the start of a title word come first.
function find(index, { q = '', topic = '', inst = 'all' }) {
  const words = plain(q).split(/[^a-z0-9#]+/).filter(w => w && !['and', 'the', 'a', 'to', 'of', 'how', 'in'].includes(w));
  const stem = w => (w.length > 4 ? w.replace(/(ing|es|s)$/, '') : w);
  const rx = words.map(w => new RegExp('(^|[^a-z0-9])' + stem(w).replace(/[#]/g, '\\$&')));
  return index.map((e, i) => {
    if (topic && !e.topics.includes(topic)) return null;
    if (inst !== 'all' && e.inst && e.inst !== inst) return null;
    if (!rx.every(r => r.test(e.all))) return null;
    return { e, score: rx.reduce((s, r) => s + (r.test(e.t) ? 10 : 1), 0) - i / 1e4 };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map(x => x.e);
}
root.Explore = { CHAPTERS, TOOLS, build, find, courseId };
if (!root.document) return;

const { h } = root.UI, { TOPICS } = root.Tricks;
const $ = id => document.getElementById(id);
const index = build({ TRICKS: root.Tricks.TRICKS, LESSONS: root.Lessons.LESSONS, courses, picks });
const GROUPS = [['trick', 'Tricks to play now', 6], ['lesson', 'Lessons', 6], ['tool', 'Tools and games', 6], ['read', 'Read about it', 6], ['course', 'Free video courses', 6], ['song', 'Songs with tab', 8]];
const mine = root.Site?.inst || 'all'; // the search starts with the visitor's instrument
let state = { q: '', topic: '', inst: mine }, open = new Set();
const row = e => h('a.hit', { href: e.url }, h('b', {}, e.title), h('small', {}, e.kind === 'course' ? `${e.inst[0].toUpperCase() + e.inst.slice(1)} · ${e.level} · ${e.count} videos` : e.text));
function draw() {
  const busy = !!(state.q.trim() || state.topic);
  $('shelves').hidden = busy; $('results').hidden = !busy;
  document.querySelectorAll('#inst button').forEach(b => b.setAttribute('aria-pressed', String(b.value === state.inst)));
  $('topics').replaceChildren(...TOPICS.map(t => h('button', { type: 'button', 'aria-pressed': String(state.topic === t.id), onclick: () => { state.topic = state.topic === t.id ? '' : t.id; open.clear(); keep(true); } }, t.name)));
  if (!busy) { $('count').textContent = 'Pick a topic or type anything.'; return; }
  const found = find(index, state);
  $('count').textContent = found.length ? `${found.length} ${found.length === 1 ? 'thing' : 'things'}${state.topic ? ' about ' + TOPICS.find(t => t.id === state.topic).name.toLowerCase() : ''}` : 'Nothing with those words.';
  $('results').replaceChildren(...GROUPS.map(([kind, name, few]) => {
    const list = found.filter(e => e.kind === kind);
    if (!list.length) return null;
    const all = open.has(kind), shown = all ? list : list.slice(0, few);
    return h('section.found', {}, h('h2', {}, name, ' ', h('small', {}, list.length)),
      kind === 'trick' ? h('div.trick-grid', {}, shown.map(e => root.TrickCard(e.trick))) : h('div.hits', {}, shown.map(row)),
      list.length > few && !all && h('button.quiet', { type: 'button', onclick: () => { open.add(kind); draw(); } }, `Show all ${list.length}`));
  }).filter(Boolean), h('p.also', {}, found.length ? '' : 'Try a shorter word or another instrument. ', state.q.trim() ? h('a.link', { href: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(state.q.trim() + ` ${state.inst === 'all' ? mine : state.inst} lesson`), target: '_blank', rel: 'noopener' }, `Look for “${state.q.trim()}” on YouTube →`) : ''));
}
function keep(push) {
  const p = new URLSearchParams(Object.entries(state).filter(([k, v]) => v && (k !== 'inst' || v !== mine)));
  history[push ? 'pushState' : 'replaceState'](null, '', String(p) ? '#' + p : location.pathname);
  draw();
}
function load() {
  const hash = location.hash.slice(1), p = new URLSearchParams(hash);
  state = { q: p.get('q') || '', topic: TOPICS.some(t => t.id === p.get('topic')) ? p.get('topic') : '', inst: ['all', 'guitar', 'bass', 'piano'].includes(p.get('inst')) ? p.get('inst') : mine };
  $('find').value = state.q;
  draw();
  if (hash === 'find') $('find').focus();
}
$('find').oninput = e => { state.q = e.target.value; open.clear(); keep(false); };
$('inst').addEventListener('click', e => { if (e.target.value) { state.inst = e.target.value; keep(true); } });
addEventListener('hashchange', load); addEventListener('popstate', load);
load();
})(typeof window === 'undefined' ? globalThis : window);
