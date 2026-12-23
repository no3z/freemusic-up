// Run with node tools/check-bridges.cjs [mode…]. Verifies every bridge the engine can build.
// To go faster, run one process per mode: major, minor, dorian, mixolydian.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
for (const f of ['music.js', 'bridge-engine.js']) (0, eval)(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const { Music: M, BridgeEngine: B } = globalThis;
let count = 0;
const known = new Set(); // shapes and spelling are checked once per chord
const modes = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(M.MODES);
for (const mode of modes) for (const tonic of M.tonics(mode)) {
  const key = { tonic, mode };
  const d = M.diatonic(key);
  for (const loop of [[d[0], d[5], d[2], d[6]].filter(c => c.family !== 'dim'), [d[3], d[0]], [d[0]]])
    for (const mood of Object.keys(B.MOODS)) for (const bars of [4, 8]) for (const ending of Object.keys(B.ENDINGS)) for (const colour of ['plain', 'mood', 'rich']) {
      const ideas = B.generate({ loop, key, mood, bars, ending, colour });
      assert(ideas.length >= 3);
      for (const idea of ideas) {
        assert.equal(idea.bars.reduce((s, b) => s + b.beats, 0), bars * 4);
        if (['pull', 'build', 'up'].includes(ending)) assert(idea.dominant, 'ending must be the dominant of the landing chord');
        if (['pull', 'build', 'up', 'sly'].includes(ending)) assert(idea.leading);
        idea.bars.forEach((b, i) => {
          if (!known.has(b.chord.name)) {
            assert(M.guitar(b.chord), b.chord.name);
            assert.equal(M.chord(b.chord.name)?.name, b.chord.name, 'round trip');
            known.add(b.chord.name);
          }
          assert(!/undefined|NaN/.test(B.explain(idea.bars, i, { loop, key, landing: idea.landing })));
        });
        count++;
      }
      assert(B.swaps(ideas[0].bars, 1, { loop, key, landing: ideas[0].landing }).length >= 5);
    }
}
// The formulas on the theory page come out of the engine.
const names = i => i.bars.map(b => b.chord.name).join(' ');
const from = (loop, opts) => { const l = M.parseList(loop).chords; const key = M.detectKey(l)[0]; return B.generate({ loop: l, key, ...opts }).map(names); };
assert(from('Em C G D', { mood: 'lift', bars: 4, ending: 'pull', colour: 'plain' }).includes('C D Am B7'));
assert(from('Fm Fm C C', { mood: 'lift', bars: 4, ending: 'pull', colour: 'plain' }).includes('Db Ab Bbm C7'));
assert(from('C G Am F', { mood: 'lift', bars: 4, ending: 'pull', colour: 'plain' }).includes('Am F Dm G7'));
assert.equal(B.shift(M.chord('Em'), 2).name, 'F#m');
console.log('bridge engine:', modes.join(', '), count, 'bridges checked');
if (process.env.SHOW) for (const l of ['Em C G D', 'Fm Fm C C', 'Em Em F#m F#m', 'C G Am F']) for (const mood of ['lift', 'dark', 'soul']) console.log(l, mood, from(l, { mood, bars: 8, ending: 'build' }).slice(0, 2));
