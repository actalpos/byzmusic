// Version: 1.0
// Updated: 2027-01-27
// - Actualizează rezultatele așteptate pentru intervale la formatul documentat DD-MM_to_DD-MM.
// - Compară descrierile copiate cu formatul vechi, inclusiv pentru HTML, automelon, autor și titluri alternative @@.
// - Verifică cele opt glasuri, separatorul „·” și păstrarea incipitului.
// CHANGELOG: test feastId fixed/range, invalid, nested Arabic paths and @@ aliases.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../scripts/titleLink-generator.js'), 'utf8');
const ctx = vm.createContext({ Logger: { log() {} } });
vm.runInContext(source, ctx);
function check(p, id, feast) {
  const actual = ctx.extractFeastFromPath(p);
  assert.equal(actual.feastId, id, p);
  if (feast !== undefined) assert.equal(actual.feast, feast, p);
}
check('Byzantine Music / EnglishByzantineMusic / Menaion / 02 October / 11-17 Sunday of the Holy Fathers', '11-10_to_17-10', 'Sunday of the Holy Fathers');
check('MyPrivateEnglishMusic / Menaion / 11 July / 13-19 Sunday of the Holy Fathers', '13-07_to_19-07');
check('Byzantine Music / ArabicByzantineMusic / Menaion / 01 September / 14 Exaltation of the Holy Cross / Vespers', '14-09');
check('Byzantine Music / EnglishByzantineMusic / Menaion / 06 February / 02 Presentation of our Lord', '02-02');
check('Menaion / 02 October / 17-11 Invalid', '');
check('Menaion / 02 October / 32 Invalid', '');
check('Menaion / 02 October / 11-32 Invalid', '');
assert.equal(ctx.detectPeriodFromPath('Byzantine Music / EnglishByzantineMusic / Penticostarion / 12 Sunday of Pentecost'), 'penticostarion');
// @@: doua titluri pentru acelasi PDF, fara a dubla PDF-ul in Drive.
const pdf = {
 getDescription: () => '[O] TITLE A @@ TITLE B | Brief',
 getUrl: () => 'https://example.test/file.pdf',
 getName: () => 'example.pdf'
};
const empty = { hasNext: () => false };
let seen = false;
const folder = {
 getId: () => 'test-id', getName: () => '11-17 Sunday of the Holy Fathers',
 getFiles: () => ({ hasNext: () => !seen, next: () => { seen = true; return pdf; } }),
 getFolders: () => empty
};
const result = {}, entries = [];
ctx.scanFolder(folder, result, entries, 'Byzantine Music / EnglishByzantineMusic / Menaion / 02 October');
assert.equal(entries.length, 2);
assert.equal(result['[O] TITLE A'].versions[0].feastId, '11-10_to_17-10');
assert.equal(result['[O] TITLE B'].versions[0].feastId, '11-10_to_17-10');
assert.equal(result['[O] TITLE A'].versions[0].url, result['[O] TITLE B'].versions[0].url);
console.log('PASS: 10 verificari Menaion / Penticostarion / @@');

function scanDescription(description) {
  seen = false;
  pdf.getDescription = () => description;
  const entries = [];
  ctx.scanFolder(folder, {}, entries, 'Menaion / 02 October');
  return entries.map(({title, automelon, version}) => ({title, automelon, version}));
}
const copied = '[V][LIHC] Stichera of the Forefeast\nFourth Tone. As one valiant | El Massih';
const legacy = '[V][LIHC] Stichera of the Forefeast in Tone Four (**As one valiant**) | El Massih';
assert.deepEqual(scanDescription(copied), scanDescription(legacy));
assert.deepEqual(scanDescription(copied), [{
  title:'[V][LIHC] STICHERA OF THE FOREFEAST TONE FOUR', automelon:'AS ONE VALIANT', version:'El Massih'
}]);
assert.deepEqual(scanDescription('<b>[V][LIHC] Stichera of the Forefeast</b><br><i>Fourth&nbsp;Tone. As one valiant</i> | El Massih'),scanDescription(legacy));
assert.equal(scanDescription('[O][PR] The Theotokion · Plagal First Tone')[0].title,'[O][PR] THEOTOKION TONE FIVE');
assert.equal(scanDescription('[V][LIHC] First Theotokion of the Tone\nPlagal Second Tone')[0].title,'[V][LIHC] FIRST THEOTOKION OF THE TONE TONE SIX');
assert.equal(scanDescription('[O] Resurrectional Troparion · After rising from the tomb\nPlagal Fourth Tone')[0].title,'[O] RESURRECTIONAL TROPARION · AFTER RISING FROM THE TOMB TONE EIGHT');
assert.deepEqual(scanDescription('[O] Title A\nSecond Tone @@ Title B\nSecond Tone | Brief').map(e=>e.title),['[O] TITLE A TONE TWO','[O] TITLE B TONE TWO']);
const tones = ['First','Second','Third','Fourth','Plagal First','Plagal Second','Grave','Plagal Fourth'];
const words = ['ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT'];
tones.forEach((tone,i) => assert.equal(scanDescription('Title\r\n'+tone+' Tone')[0].title,'TITLE IN TONE '+words[i]));
console.log('PASS: copied headings, tones, automelon and legacy descriptions');
