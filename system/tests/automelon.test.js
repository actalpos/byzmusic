/**
 * Modificări din 2027-01-27
 * - Verifică titlul cu autor din 22 decembrie și cratimele automeloanelor din 25–26 decembrie.
 * - Verifică titlul, glasul și automelonul pentru formatul nou și pentru (**...**).
 * - Testează cheile ||, variantele aceleiași melodii și refuzul alegerilor ambigue.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHymnHeading, matchAutomelon, scoreEntry, serviceTitleKey } from '../scripts/hymn-selection.js';

const normalize = s => s.trim().toLowerCase().replace(/^the /, '').replace(' in tone ', ' tone ');
const title = 'Stichera of the Forefeast';
const line = 'Fourth Tone. As one valiant';
function read(p) {
  const heading = parseHymnHeading(p, normalize);
  return [serviceTitleKey(heading.key, [p,p.nextElementSibling], 0), heading.automelon];
}
const expected = ['stichera of the forefeast tone four','as one valiant'];
const byzas = 'APOSTICHA DOXASTIKON Of the Saint. Plagal of First Tone. By Byzas';
assert.deepEqual(read({textContent:byzas}), [normalize(byzas), '']);
const christmas = {automelon:'JOSEPH WAS AMAZED-HARD CHROMATIC'};
for (const dash of ['-', '–', '—']) {
  const [, melody] = read({textContent:'Kathismata in Tone Four (**Joseph was amazed'+dash+'hard chromatic**)'});
  assert.equal(matchAutomelon(christmas, melody), christmas);
}
assert.equal(matchAutomelon(christmas, 'Joseph was amazed'), null);
assert.deepEqual(read({textContent:title+' in Tone Four (**As one valiant**)'}), expected);
assert.deepEqual(read({textContent:title+' · Fourth Tone. As one valiant.'}), expected);
assert.deepEqual(read({textContent:title, nextElementSibling:{tagName:'P', textContent:line}}),expected);
assert.deepEqual(read({textContent:title, nextElementSibling:{tagName:'P', textContent:line,
  querySelector:q=>q==='i, em' ? {textContent:line} : null}}),expected);
const withBreak = {
  textContent:title+line, querySelector:q=>q==='br',
  cloneNode() {
    const clone = {querySelectorAll:()=>[{replaceWith:separator=>{clone.textContent=title+separator+line;}}]};
    return clone;
  }
};
assert.deepEqual(read(withBreak),expected);
assert.equal(withBreak.textContent,title+line);
assert.deepEqual(read({textContent:'Resurrectional Troparion · After rising from the tomb\nPlagal Fourth Tone'}),
  ['resurrectional troparion · after rising from the tomb tone eight','']);
assert.deepEqual(read({textContent:title,nextElementSibling:{tagName:'TD',textContent:line}}),
  ['stichera of the forefeast','']);
const first = scoreEntry('Title || AS ONE VALIANT',{url:'a'});
const second = scoreEntry('Title || JOSEPH WAS AMAZED',{url:'b'});
assert.equal(first.key,'Title');
const multi = {type:'multi', versions:[first.item, second.item, {...first.item,url:'c'}]};
assert.deepEqual(matchAutomelon(multi, expected[1]).versions.map(v=>v.url),['a','c']);
assert.equal(matchAutomelon(multi,''),null);
assert.equal(matchAutomelon(multi,'other'),null);
assert.equal(matchAutomelon(second.item,expected[1]),null);
assert.deepEqual(matchAutomelon({url:'legacy'},'other'),{url:'legacy'});
const catalog = JSON.parse(readFileSync(new URL('../data/titleLink.json',import.meta.url)));
const fathers = catalog['[V] [LIHC] FOR THE HOLY FATHERS TONE SIX'];
assert.equal(matchAutomelon(fathers,'The Original Melody').versions[0].automelon,'ORIGINAL MELODY');
assert.equal(matchAutomelon(fathers,''),null);
console.log('PASS: automelon headings and score selection');
