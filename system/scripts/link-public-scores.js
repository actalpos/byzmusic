// Local demo only. Expose three individual files, never a whole Drive folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const read = name => JSON.parse(fs.readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const versions = Object.values(read('titleLink')).flatMap(item => item.versions || []);
const out = fileURLToPath(new URL('../../assets/local-scores/',import.meta.url));
fs.mkdirSync(out,{recursive:true});
const cloud = path.join(os.homedir(),'Library','CloudStorage');
const drives = fs.readdirSync(cloud).filter(name=>name.startsWith('GoogleDrive-'));
for(const {driveId, viewer} of read('inlineMusic')){
  if (viewer === 'drive') continue;
  if(!/^[\w-]+$/.test(driveId)) throw Error('Invalid Drive ID');
  const item = versions.find(v=>v.url?.includes('/d/'+driveId+'/'));
  const parts = item.path.split(' / ');
  const matches = drives.flatMap(d=>{
    const base = path.join(cloud,d,'My Drive','Byzantine Music','EnglishByzantineMusic','Menaion');
    const source = path.join(cloud,d,'My Drive',...parts,item.name);
    if(!source.startsWith(base+'/') || !source.endsWith('.pdf') || !fs.existsSync(source)) return [];
    const real = fs.realpathSync(source);
    return real.startsWith(fs.realpathSync(base)+'/') && fs.statSync(real).isFile() ? [real] : [];
  });
  if(matches.length!==1) throw Error('Expected one public source: '+item.name);
  const target = path.join(out,driveId+'.pdf');
  if(fs.lstatSync(target,{throwIfNoEntry:false})?.isSymbolicLink() && fs.readlinkSync(target)===matches[0]) continue;
  fs.symlinkSync(matches[0],target);
  console.log('Linked', item.name);
}
