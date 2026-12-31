import '../scripts/feast-calendar.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { feastScript } from '../scripts/service/config.js';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'byzmusic-drive-'));
try {
  const env = {...process.env, HOME: home};
  assert.equal(execFileSync(process.execPath, ['-p', 'require("os").homedir()'], {env, encoding:'utf8'}).trim(), home);
  const drive = path.join(home, 'Library/CloudStorage/GoogleDrive-actalpos@gmail.com/My Drive');
  const roots = ['Byzantine Music/EnglishByzantineMusic', 'MyPrivateEnglishMusic']
    .map(name => path.join(drive, name));
  for (const root of roots) fs.mkdirSync(root, {recursive:true});

  const folders = {
    Nativity: '22-12_to_24-12 Royal Hours of the Nativity of our Lord',
    Theophany: '03-01_to_05-01 Royal Hours of the Theophany of our Lord',
  };
  for (const [feast, year, month, day] of [
    ['Theophany', 2025, '05 January', '03'],
    ['Theophany', 2030, '05 January', '04'],
    ['Theophany', 2027, '05 January', '05'],
    ['Nativity', 2022, '04 December', '23'],
    ['Nativity', 2027, '04 December', '24'],
    ['Nativity', 2023, '04 December', '22'],
  ]) {
    const file = path.join(home, `1 ${feast} Bilingual Royal HOURS.rtf`);
    fs.writeFileSync(file, '');
    const title = feast + ' Royal Hours';
    const args = [feastScript, file, '--title', title, '--year', String(year)];
    const run = (...extra) => execFileSync(process.execPath, [...args, ...extra], {env, encoding:'utf8'});
    const targets = roots.map(root => path.join(root, 'Menaion', month, folders[feast]));
    const before = targets.map(target => fs.existsSync(target));
    const preview = run();
    for (const target of targets) {
      assert.ok(preview.includes(target));
      assert.ok(!preview.includes('/' + day + ' ' + title));
    }
    assert.deepEqual(targets.map(target => fs.existsSync(target)), before);
    run('--apply');
    for (const target of targets) assert.ok(fs.statSync(target).isDirectory());
    assert.doesNotMatch(run('--apply'), /\[CREAT\]/);
  }
  const calendar = globalThis.FeastCalendar;
  const before = '30-12_to_05-01 Sunday before Theophany';
  const after = '07-01_to_13-01 Sunday after Theophany';
  for (const [folder, start, end, outside] of [
    [before, '30-12', '05-01', '29-12'], [after, '07-01', '13-01', '14-01'],
  ]) {
    const id = folder.split(' ')[0];
    for (const date of [start, end]) assert.ok(calendar.rangeMatches(id, date, 0, folder));
    assert.ok(!calendar.rangeMatches(id, start, 1, folder));
    assert.ok(!calendar.rangeMatches(id, outside, 0, folder));
    assert.ok(!calendar.rangeMatches(id, '06-01', 0, folder));
  }
  for (const [iso, title, folder] of [
    ['2029-12-30', 'Sunday before Epiphany', before],
    ['2027-01-03', 'Sunday before Theophany · Forefeast of Theophany', before],
    ['2027-01-10', 'Sunday after Theophany', after],
    ['2027-01-06', 'The Theophany of our Lord, God and Savior Jesus Christ', '06 Theophany of our Lord'],
  ]) {
    const file = path.join(home, iso + '-Orthros.rtf');
    fs.writeFileSync(file, '');
    const args = [feastScript, file, '--title', title, '--apply'];
    execFileSync(process.execPath, args, {env});
    for (const root of roots) {
      const january = path.join(root, 'Menaion', '05 January');
      assert.ok(fs.statSync(path.join(january, folder)).isDirectory());
      assert.ok(!fs.existsSync(path.join(january, iso.slice(-2) + ' ' + title)));
    }
  }
} finally {
  fs.rmSync(home, {recursive:true, force:true});
}
