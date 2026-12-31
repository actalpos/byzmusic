/**
 * Modificări din 2027-01-27
 * - Recunoaște Great-Vespers și Divine-Liturgy în numele noi.
 * - Validează prefixul YYYY-MM-DD ca dată liturgică. Regula de trecere la ziua următoare rămâne pentru vechiul format VESP.
 */
// Data documentului și data liturgică sunt distincte.
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const ALIASES = {jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12};
export const monthFolder = (month) => `${String(month).padStart(2,'0')} ${MONTHS[Number(month)-1]}`;
export function serviceType(filename) {
  if (/\bGreat[- ]Vespers\b/i.test(filename)) return 'VESP';
  if (/\bDivine[- ]Liturgy\b/i.test(filename)) return 'DIVINE LITURGY';
  if (/\bRoyal\s+Hours\b/i.test(filename)) return 'ROYAL HOURS';
  for (const type of ['VIGIL','VESP','ORTHROS','LITIA','LITART','READ']) {
    if (new RegExp(`\\b${type}\\b`, 'i').test(filename)) return type;
  }
  return 'OTHER';
}
export function parseDateFromFilename(filename) {
  // YYYY-MM-DD is already the feast date, including for Great Vespers.
  const iso = filename.match(/^(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const parsed = {month:Number(iso[2]), day:Number(iso[3]), filenameYear:Number(iso[1]), filename, isFeastDate:true};
    return buildLiturgicalDate({...parsed, year:parsed.filenameYear}) ? parsed : null;
  }
  // The leading number is a sequence number, not a calendar day.
  const hours = filename.match(/^(?:\d+\s+)?(Nativity|Theophany)\b.*\bRoyal\s+Hours\b/i);
  if (hours) {
    const nativity = hours[1].toLowerCase() === 'nativity';
    return {
      month: nativity ? 12 : 1, day: nativity ? 24 : 5, filenameYear: null, filename,
      royalHoursFeast: nativity ? 'Nativity' : 'Theophany',
    };
  }
  const m = filename.match(/^([A-Za-z]+)\s+(\d{1,2})(?:\s+(\d{4}))?\b/);
  if (!m || !ALIASES[m[1].toLowerCase()]) return null;
  const month = ALIASES[m[1].toLowerCase()], day = Number(m[2]);
  const filenameYear = m[3] ? Number(m[3]) : null;
  if (day < 1 || day > 31) return null;
  if (filenameYear && !buildLiturgicalDate({month,day,year:filenameYear,filename})) return null;
  return {month,day,filenameYear,filename};
}
export function buildLiturgicalDate({month,day,year,filename,royalHoursFeast,isFeastDate}) {
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return null;
  const d = new Date(Date.UTC(year,month-1,day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month-1 || d.getUTCDate() !== day) return null;
  if (isFeastDate) return {year,month:String(month).padStart(2,'0'),day:String(day).padStart(2,'0')};
  // Royal Hours fall on the eve, or the preceding Friday for a weekend eve.
  if (royalHoursFeast) {
    const weekday = d.getUTCDay();
    if (weekday === 6) d.setUTCDate(day - 1);
    if (weekday === 0) d.setUTCDate(day - 2);
  } else if (month === 12 && day === 24 && serviceType(filename) === 'VIGIL') {
    d.setUTCDate(25);
  } else if (/\b(VESP|LITIA|LITART)\b/i.test(filename)) d.setUTCDate(d.getUTCDate()+1);
  return {year:d.getUTCFullYear(),month:String(d.getUTCMonth()+1).padStart(2,'0'),day:String(d.getUTCDate()).padStart(2,'0')};
}
