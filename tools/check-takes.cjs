// Run with node tools/check-takes.cjs. Verifies the alignment, the levels and the WAV file of a recording.
const assert = require('node:assert/strict');
(0, eval)(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'takes.js'), 'utf8'));
const { mix, wav, shape, boostFor, toInt16 } = globalThis.Takes;
const rate = 48000, start = 4800, n = rate * 2;
const band = new Int16Array(n), mic = new Int16Array(n);
band[start + 24000] = 16000; mic[start + 24000 + 5760] = 16000; // played on the beat, heard 120 ms late
const take = { rate, start, lag: 120, boost: 1, youVol: 70, bandVol: 70 };
const top = a => a.reduce((m, x, i) => (Math.abs(x) > Math.abs(a[m]) ? i : m), 0);
let out = mix(take, band, mic);
assert.equal(out.length, n - start); assert.equal(top(out), 24000); assert(Math.abs(out[24000] - 2 * 16000 / 32768 * 0.7) < 1e-4);
assert.equal(out.filter(x => x).length, 1, 'both tracks land on the same sample');
out = mix({ ...take, bandVol: 0, lag: 0 }, band, mic); assert.equal(top(out), 24000 + 5760);
out = mix({ ...take, boost: 12, youVol: 100 }, band, mic); assert(Math.max(...out) <= 0.971, 'never clips');
const file = new DataView(wav(Float32Array.of(0, 0.5, -1, 2), 44100)), word = at => String.fromCharCode(...[0, 1, 2, 3].map(i => file.getUint8(at + i)));
assert.deepEqual([word(0), word(8), word(12), word(36)], ['RIFF', 'WAVE', 'fmt ', 'data']);
assert.deepEqual([file.byteLength, file.getUint32(4, true), file.getUint32(24, true), file.getUint32(40, true)], [52, 44, 44100, 8]);
assert.deepEqual([0, 2, 4, 6].map(i => file.getInt16(44 + i, true)), [0, 16384, -32767, 32767]);
const peaks = shape(mic, start, 10); assert.equal(peaks.findIndex(x => x), Math.floor((24000 + 5760) / ((n - start) / 10)));
assert.equal(boostFor(new Array(10).fill(0.05)), 10); assert.equal(boostFor(new Array(10).fill(0.001)), 1); assert.equal(boostFor(new Array(10).fill(1)), 0.5);
const i16 = new Int16Array(3); toInt16(Float32Array.of(-2, 0, 2), 3, i16, 0); assert.deepEqual([...i16], [-32768, 0, 32767]);
console.log('takes: alignment, levels and WAV checked');
