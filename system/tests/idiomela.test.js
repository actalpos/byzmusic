import assert from 'node:assert/strict';
import { readFileSync, globSync } from 'node:fs';
import { idiomelonTitle, contextFromPath, selectHymnVersions } from '../scripts/hymn-selection.js';
import { scoreIdiomelon } from '../scripts/idiomela.js';

const root = new URL('../../', import.meta.url);
const catalog = JSON.parse(readFileSync(new URL('system/data/titleLink.json', root)));
const key = 'DOXASTICON FOR THE FOREFEAST IN TONE TWO';
const versions = catalog[key].versions;
const score = versions.find(v => v.label === 'Creemens');
assert.equal(scoreIdiomelon(score.name, '2nd').feast, score.feast);
assert.equal(scoreIdiomelon(score.name, '4th'), null);
assert.equal(scoreIdiomelon('Other-2nd-ForefeastNativity.pdf', '2nd'), null);
for (const day of ['12', '20']) {
  const [file] = globSync('Service_Texts/2026/12 */'+day+' */*VESP.html', {cwd:root});
  const html = readFileSync(new URL(file, root), 'utf8');
  const paragraphs = [...html.matchAll(/<p\b[^>]*>(.*?)<\/p>/gs)].map(m => ({
    textContent: m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  }));
  const i = paragraphs.findIndex(p => /^DOXASTICON FOR THE FOREFEAST.*TONE TWO$/.test(p.textContent));
  assert.ok(i >= 0);
  const heading = paragraphs[i].textContent.toLowerCase().replace('in tone', 'tone');
  const title = idiomelonTitle(heading, paragraphs, i);
  assert.equal(title, key.toLowerCase().replace('in tone', 'tone'));
  assert.ok(selectHymnVersions(versions, contextFromPath('/'+file)).includes(score));
  assert.equal(idiomelonTitle(heading, [{}, {textContent:'A different hymn'}], 0), null);
}
assert.deepEqual(selectHymnVersions(versions, contextFromPath('/Service_Texts/2026/12 December/25 Nativity/a.html')), []);
