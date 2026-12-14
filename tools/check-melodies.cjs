// Run with node tools/check-melodies.cjs. No browser or packages required.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const collections = [['picks', 3, 4], ['popTunes', 3, 4], ['folkTunes', null, 4]];
const data = ['picks', 'pop', 'folk'].map(name =>
  readFileSync(join(__dirname, '..', 'melody-' + name + '.js'), 'utf8')
).join(';\n');
const book = vm.runInNewContext(data + ';({picks, popTunes, folkTunes})');
const signatures = new Set();
const open = {e:64, B:59, G:55, D:50, A:45, E:40};
for (const [collection, tempo, index] of collections) {
  for (const row of book[collection]) {
    const name = row[0];
    const metre = collection === 'picks' ? row[8] || '4/4' : collection === 'folkTunes' ? row[3] : '4/4';
    const [num,den] = metre.split('/').map(Number);
    const slots = (collection === 'picks' ? 8 : 16) * num / den;
    const pattern = row[index].replaceAll('|','');
    const cells = pattern.match(/[eBGDAE]\d+|[-.]/g);
    assert.equal(cells.join(''),pattern,name);
    assert.equal(cells.length%slots,0,name);
    assert(!/(^-*|-)\./.test(pattern),name);
    if (tempo !== null) assert(row[tempo]>=40 && row[tempo]<=180,name);
    const pitches = cells.filter(s=>s.length>1).map(s=>open[s[0]]+Number(s.slice(1)));
    assert(pitches.length>=4 && pitches.every(n=>n>=40 && n<=76),name);
    const signature=pitches.map(n=>n-pitches[0]).join(',');
    assert(!signatures.has(signature),'Repeated pitch sequence: '+name);
    signatures.add(signature);
  }
  console.log(collection,book[collection].length);
}
console.log(signatures.size,'distinct pitch sequences, complete practice bars');
