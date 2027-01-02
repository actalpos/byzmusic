/**
 * Modificări din 2027-01-27
 * - Verifică resursele HTML pentru ambele convenții bilingve și pentru documente monolingve.
 * - Testează extragerea titlului după glas, datele ISO și identificarea slujbelor din PDF.
 * - Acoperă stihirile LIHC, Doxastikonul Laudelor, cele două partituri ale canonului și intervalele de utilizare.
 * - Verifică normalizarea celor opt glasuri, limitele celulelor și separarea Vecerniei de Laude.
 * - Verifică aplicarea o singură dată a variantei locale „Gladsome Light”, fără schimbarea altor paragrafe.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { injectHtmlAssets } from '../scripts/service/html-assets.js';
import { extractTitle } from '../scripts/service/titles.js';
import music from '../scripts/analyze-music.cjs';
import { contextFromPath } from '../scripts/hymn-selection.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'byzmusic-service-'));
try {
  const html = path.join(dir, 'service.html');
  fs.writeFileSync(html, '<html><head></head><body>Test</body></html>');
  for (const [file, bilingual] of [
    ['Jan 03 Bilingual ORTHROS.rtf', true],
    ['Jan 03 ORTHROS.rtf', false],
    ['2027-01-03-Great-Vespers-English-Arabic.rtf', true],
  ]) {
    injectHtmlAssets(html, file);
    const result = fs.readFileSync(html, 'utf8');
    assert.equal(result.includes('layout-fixes-and-links.js'), bilingual);
    assert.equal(result.includes('layout-fixes.css'), bilingual);
    assert.equal(result.includes('monolingual.css'), !bilingual);
    assert.equal(result.match(/name="viewport"/g).length, 1);
    assert.ok(result.endsWith('<body>Test</body></html>'));
  }

  if (fs.existsSync('/usr/bin/textutil')) {
    const rtf = path.join(dir, '2027-01-03-Orthros-English-Arabic.rtf');
    fs.writeFileSync(rtf, String.raw`{\rtf1\ansi Orthros on Sunday, January 3, 2027\par Plagal Second Tone / Eothinon 9\par Sunday before Theophany}`);
    assert.equal(extractTitle(rtf), 'Sunday before Theophany');

    const vesp = path.join(dir, 'Jan 05 Bilingual Vesp LIT.rtf');
    fs.writeFileSync(vesp, String.raw`{\rtf1\ansi Vesperal Divine Liturgy of St. Basil the Great of January 06\par The Theophany of our Lord, God and Savior Jesus Christ\par (served on the evening prior)}`);
    assert.equal(extractTitle(vesp), 'The Theophany of our Lord, God and Savior Jesus Christ');
  }
} finally {
  fs.rmSync(dir, {recursive:true});
}

for (const [name, service] of [
  ['Great-Vespers', 'Vespers'],
  ['Orthros', 'Orthros'],
  ['Divine-Liturgy-Variables', 'DivineLiturgy'],
]) {
  const file = '2027-01-03-' + name;
  assert.equal(music.serviceType(file + '.pdf'), service);
  assert.deepEqual(music.serviceDate(file + '.pdf', service), {month:1, day:3});
  const ctx = contextFromPath('/Service_Texts/2027/01 January/03 Sunday/' + file + '-English-Arabic.html');
  assert.equal(ctx.feastId, '03-01');
  if (service !== 'DivineLiturgy') assert.equal(ctx.service, service);
}
assert.equal(music.serviceType('Jan 03 Bilingual READ.pdf'), 'DivineLiturgy');
assert.deepEqual(music.serviceDate('Jan 02 VESP.pdf', 'Vespers'), {month:1, day:3});
const heading = music.serviceHeading('Divine Liturgy Variables on Sunday, January 3, 2027\nPlagal Second Tone / Eothinon 9\nSunday before Theophany\nSunday morning, January 3, 2027');
assert.equal(heading.title, 'Sunday before Theophany');
assert.deepEqual(heading.feasts, [heading.title]);

const stichera = music.sectionFrom('stichera_on_lihc-0102-05-forefeast-sunb4.pdf', '');
assert.equal(stichera.section, 'LihcSticheras');
assert.equal(stichera.number, '01');
const praises = music.sectionFrom('Praises-Aposticha-Doxa-January-2-and-5.pdf', '');
assert.equal(praises.service, 'Orthros');
assert.equal(praises.number, '27');
assert.equal(music.sectionFrom('aposticha.pdf', '').service, 'Vespers');

const canonHeader = 'Theophany – January 6 First Canon Second Mode';
for (const [file, section] of [
  ['theophany-katavasia-canon_1-ode_9.pdf','KatavasiaOde9First'],
  ['theophany-katavasiae-canon_1-odes_1-8.pdf','KatavasiaeOdes1to8First'],
]) {
  const canon = music.forefeastCanon(file, canonHeader + ' (Sung January 2nd - 5th)');
  assert.equal(canon.section, section);
  assert.equal(canon.range.feastId, '02-01_to_05-01');
  assert.equal(music.forefeastCanon(file, canonHeader), null);
}
const orthros = {service:'Orthros', heading:'Sunday before Theophany · Forefeast of Theophany', date:{month:1,day:3}};
const score = {service:'Orthros',section:'Praises'};
const usage = 'January 2nd-4th, Sunday Before Theophany';
assert.equal(music.sundayScore(usage,score,[orthros]).title,orthros.heading);
assert.equal(music.sundayScore(usage,score,[orthros,orthros]),null);
assert.equal(music.sundayScore(usage,score,[{...orthros,date:{month:1,day:5}}]),null);

import { serviceTitleKey } from '../scripts/hymn-selection.js';
const titleIndex = JSON.parse(fs.readFileSync(new URL('../data/titleLink.json', import.meta.url)));
const lihc = 'lord i have cried';
const withTone = textContent => serviceTitleKey(lihc, [{nextElementSibling:{tagName:'P',textContent}}], 0);
assert.equal(withTone('Plagal\n  Second Tone'), 'lord i have cried tone six');
assert.equal(withTone('Second Tone'), 'lord i have cried tone two');
assert.equal(withTone('Plagal Second Tone. More text'), lihc);
assert.equal(serviceTitleKey(lihc, [{}], 0), lihc);
assert.equal(serviceTitleKey(lihc + ' tone one', [{}], 0), lihc + ' tone one');
assert.ok(titleIndex['O LORD I HAVE CRIED IN TONE SIX'].versions.some(v => v.name.includes('-pl2nd.pdf')));

import { normalizeTone, serviceTitleKeys } from '../scripts/hymn-selection.js';
const toneLines = ['First', 'Second', 'Third', 'Fourth', 'Plagal First', 'Plagal Second', 'Grave', 'Plagal Fourth'];
const numbers = ['one','two','three','four','five','six','seven','eight'];
const keysFor = (key, line, service, moment) => {
  const next = {tagName:'P',textContent:line};
  return serviceTitleKeys(key, [{nextElementSibling:next},next], 0, service, moment, {isSunday:true});
};
for (const [i, line] of toneLines.entries()) {
  const n = numbers[i];
  for (const form of [line, line + ' Tone', 'In Tone ' + n, 'Tone ' + (i+1)]) {
    assert.equal(normalizeTone(form), n);
    assert.equal(keysFor('god is the lord',form,'O','')[0], 'god is the lord tone ' + n);
  }
  for (const [service,moment] of [['O','PR'],['V','LIHC']]) {
    assert.ok(keysFor('resurrectional stichera',line+' Tone',service,moment).includes('for the resurrection tone ' + n));
  }
}
assert.deepEqual(keysFor('resurrectional stichera','Plagal Second Tone','O','KA'),
  ['resurrectional stichera tone six','resurrectional stichera']);
assert.deepEqual(keysFor('god is the lord tone one','Plagal Second Tone','O',''), ['god is the lord tone one']);
assert.equal(keysFor('god is the lord plagal second tone','','O','')[0], 'god is the lord tone six');
assert.equal(keysFor('resurrectional apolytikion','Tone 6','LV','APL')[0], 'resurrectional apolytikion tone six');
assert.equal(serviceTitleKey(lihc,[{nextElementSibling:{tagName:'TD',textContent:'Tone Six'}}],0),lihc);
assert.equal(keysFor('god is the lord','Tone 9','O','')[0], 'god is the lord');
assert.equal(keysFor('god is the lord','Second Tone · Eothinon 9','O','')[0], 'god is the lord');

import {applyGladsomeLightWording} from '../scripts/service/html-assets.js';
const original = 'for which cause all the world doth glorify Thee.';
const local = 'wherefore the world doth glorify Thee.';
const outside = '<p>Gladsome Light</p><p>' + original + '</p>';
const hymn = '<p><b>Choir:</b> Gladsome\nLight … <i>' + original + '</i></p>';
const expected = hymn.replace(original,local);
assert.equal(applyGladsomeLightWording(hymn + outside),expected + outside);
assert.equal(applyGladsomeLightWording(expected),expected);
assert.equal(applyGladsomeLightWording(hymn.replace('which cause','which\ncause')),expected);

import { applyGladsomeLightInDocument } from '../scripts/gladsome-light.js';
const fragments = ['Gladsome Light … For ', 'which', ' cause all the world doth glorify Thee.'];
const nodes = fragments.map(data => ({data}));
const paragraph = {
  get textContent() { return nodes.map(n => n.data).join(''); },
  ownerDocument: {createTreeWalker() {const it = nodes.values(); return {nextNode: () => it.next().value};}},
};
const root = {querySelectorAll: () => [paragraph]};
applyGladsomeLightInDocument(root);
applyGladsomeLightInDocument(root);
assert.deepEqual(nodes.map(n => n.data), ['Gladsome Light … Wherefore', '', ' the world doth glorify Thee.']);
assert.equal(applyGladsomeLightWording(hymn.replace('which cause', 'which&nbsp;cause')), expected);
assert.equal(applyGladsomeLightWording(hymn.replace('which', '<b>which</b>')), expected.replace('wherefore', 'wherefore<b></b>'));
