/**
 * Modificări din 2027-01-27
 * - Verifică regulile pentru Theotokion, Aposticha și Stichera după slujbă, zi și stihuri.
 * - Distinge glasul de incipitul introdus prin „·” și verifică echivalența Troparionului duminical.
 * - Compară dicționarul cu regulile anterioare și testează refuzul regulilor ambigue sau invalide.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileAliases} from '../scripts/title-matching.js';
import {serviceTitleKeys} from '../scripts/hymn-selection.js';

const aliases = JSON.parse(readFileSync(new URL('../data/titleAliases.json', import.meta.url)));
const rules = compileAliases(aliases);
const troparion = 'resurrectional troparion · after rising from the tomb';
const toneEight = {tagName:'P', textContent:'Plagal Fourth Tone'};
const split = [{nextElementSibling:toneEight}, toneEight];
assert.deepEqual(serviceTitleKeys(troparion, split, 0, 'O', 'PR', {isSunday:true}, rules),
  [troparion+' tone eight', 'troparion tone eight', troparion]);
assert.ok(!serviceTitleKeys(troparion, split, 0, 'O', 'PR', {isSunday:false}, rules).includes('troparion tone eight'));
assert.deepEqual(lookup('theotokion · plagal first tone','O','PR'), ['theotokion tone five']);
assert.deepEqual(lookup('theotokion·tone 5','O','PR'), ['theotokion tone five']);
assert.equal(lookup('title · unrelated words','O','PR')[0], 'title · unrelated words tone six');
function lookup(key, service, moment, isSunday=true, verses=[], dict=rules) {
  const tone = {tagName:'P', textContent:'Plagal Second Tone'};
  const paragraphs = [{textContent:key, nextElementSibling:tone}, tone,
    ...verses.map(textContent => ({textContent}))];
  return serviceTitleKeys(key, paragraphs, 0, service, moment, {isSunday}, dict);
}
const first='first theotokion of the tone';
const target='theotokion for the resurrection tone six';
assert.deepEqual(lookup(first,'V','LIHC'),[first+' tone six',target,first]);
assert.ok(!lookup(first,'V','AP').includes(target));
assert.ok(!lookup(first,'V','LIHC',false).includes(target));
const verses=['Verse. The Lord is King', 'Verse. For He established the world', 'Verse. Holiness becometh Thy house'];
const ap='aposticha for the resurrection tone six';
assert.ok(lookup('aposticha','V','AP',true,verses).includes(ap));
assert.ok(!lookup('aposticha','V','AP',false,verses).includes(ap));
assert.ok(!lookup('aposticha','V','AP',true,verses.slice(1)).includes(ap));
assert.ok(!lookup('aposticha for st. basil','V','AP',true,verses).includes(ap));
const stichera='for the resurrection tone six';
assert.ok(lookup('stichera','V','LIHC',true,['Verse 10.', 'Verse 9.']).includes(stichera));
assert.ok(!lookup('stichera','V','LIHC',true,['Verse 1.', 'Verse 2.']).includes(stichera));
assert.ok(lookup('stichera','O','PR',true,['Verse 1.', 'Verse 2.']).includes(stichera));
assert.ok(!lookup('stichera','O','PR',true,['Verse 10.', 'Verse 2.']).includes(stichera));
assert.ok(!lookup('stichera','O','PR').includes(stichera));
for (const args of [['resurrectional stichera','V','LIHC'],['praises','O','PR'],['evlogetaria','O','KA'],['hymns of ascent','O','KA']]) {
  assert.deepEqual(lookup(...args),lookup(...args,true,[],null));
}
const ambiguous=compileAliases({V:{LIHC:{one:[first],two:[first]}}});
assert.deepEqual(lookup(first,'V','LIHC',true,[],ambiguous),[first+' tone six',first]);
assert.throws(()=>compileAliases({V:{AP:{one:[{title:'aposticha',verses:[]}]}}}));
console.log('Title aliases OK');
