import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL(file, import.meta.url),'utf8');
const catalog = JSON.parse(read('../data/titleLink.json'));
const generator = vm.createContext({Logger:{log(){}}});
vm.runInContext(read('../scripts/titleLink-generator.js'), generator);
const regenerated = {}, entries = [];
const versions = item => item.versions || [item];
const aliases = Object.keys(catalog).filter(k => k.startsWith('[GC]') && k.includes('PLAIN READING'));
for (const key of aliases) {
  for (const v of versions(catalog[key])) {
    let pending = true;
    const file = {getDescription:()=>v.description, getUrl:()=>v.url, getName:()=>v.name};
    generator.scanFolder({
      getId:()=> 'fixture', getName:()=>v.path,
      getFiles:()=>({hasNext:()=>pending, next:()=>{pending=false; return file;}}),
      getFolders:()=>({hasNext:()=>false})
    },regenerated,entries);
  }
}
generator.resolveCollisions(regenerated, entries);
const urls = key => versions(regenerated[key]).map(v => v.url);
for (const key of aliases) {
  assert.deepEqual([...urls(key)].sort(),versions(catalog[key]).map(v=>v.url).sort());
}
const more = aliases.filter(k=>k.startsWith('[GC] MORE VERSES'));
assert.equal(more.length,2);
assert.notEqual(urls(more[0])[0],urls(more[1])[0]);
