/**
 * Modificări din 2027-01-27
 * - Verifică gruparea celor trei slujbe ISO în aceeași zi, datele imposibile și anii bisecți.
 * - Verifică trecerea în anul următor pentru vechiul format VESP din 31 decembrie.
 */
import assert from 'node:assert/strict';
import { buildLiturgicalDate, parseDateFromFilename, serviceType } from '../scripts/service/dates.js';

for (const [name, type] of [
  ['Divine-Liturgy-Variables', 'DIVINE LITURGY'],
  ['Great-Vespers', 'VESP'],
  ['Orthros', 'ORTHROS'],
]) {
  const filename = `2027-01-03-${name}-English-Arabic.rtf`;
  const parsed = parseDateFromFilename(filename);
  assert.equal(serviceType(filename), type);
  assert.equal(parsed.filenameYear, 2027);
  assert.deepEqual(buildLiturgicalDate({...parsed, year: parsed.filenameYear}),
    {year: 2027, month: '01', day: '03'});
}

assert.equal(parseDateFromFilename('2027-02-29-Orthros.rtf'), null);
assert.equal(parseDateFromFilename('2027-13-03-Orthros.rtf'), null);
assert.equal(parseDateFromFilename('2028-02-29-Orthros.rtf').day, 29);
const legacy = parseDateFromFilename('Dec 31 2026 VESP.rtf');
assert.deepEqual(buildLiturgicalDate({...legacy, year: legacy.filenameYear}),
  {year: 2027, month: '01', day: '01'});
