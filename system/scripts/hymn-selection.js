export { idiomelonTitle } from "./idiomela.js";
import "./feast-calendar.js";
// Version: 1.1
// Updated: 2026-11-13
// CHANGELOG:
// - Octoechos CommonOrthros/CommonVespers: fallback numai pentru tipul slujbei.
// - Pastreaza prioritatea zilei si prioritatea Menaion; fara fallback intre slujbe.
/** Shared, conservative selection of hymn PDF versions. ES module. */
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export function contextFromPath(pathname) {
  let path;
  try { path = decodeURIComponent(String(pathname || '')); } catch { return null; }
  const m = path.match(/\/Service_Texts\/(\d{4})\/(\d{2})(?:\s+[^/]+)?\/(\d{2})(?:\s+[^/]+)?\//i);
  if (!m) return null;
  const [year,month,day] = m.slice(1).map(Number);
  const d = new Date(Date.UTC(year,month-1,day));
  if (d.getUTCFullYear()!==year || d.getUTCMonth()!==month-1 || d.getUTCDate()!==day) return null;
  const filename = path.split('/').pop() || '';
  const service = /\bORTHROS\b/i.test(filename) ? 'Orthros'
    : /\bVESP(?:ERS)?\b/i.test(filename) ? 'Vespers' : '';
  return {year,month,day,weekday:DAYS[d.getUTCDay()],feastId:`${m[3]}-${m[2]}`,isSunday:d.getUTCDay()===0,service};
}
export function selectHymnVersions(versions, context, {afterFeastId='', afterFeast=false, resurrectionalApl=false}={}) {
  if (!Array.isArray(versions)) return [];
  const scoped = versions.filter(v => ['menaion','octoechos'].includes(String(v.periodId||'').toLowerCase()));
  const others = versions.filter(v => !['menaion','octoechos'].includes(String(v.periodId||'').toLowerCase()));
  const general = others.filter(v => !v.feastId && !v.periodId);
  if (!context) return general;
  const menaion = scoped.filter(v => v.periodId==='menaion' && (v.feastId===(afterFeast ? afterFeastId : context.feastId) || (!afterFeast && globalThis.FeastCalendar.rangeMatches(v.feastId, context.feastId, DAYS.indexOf(context.weekday), v.feast))));
  const octoechos = afterFeast ? [] : scoped.filter(v => v.periodId==='octoechos' && String(v.feastId||'').toLowerCase()===context.weekday.toLowerCase());
  if (!afterFeast && resurrectionalApl && !octoechos.length) {
    octoechos.push(...scoped.filter(v => v.periodId === "octoechos" && String(v.feastId || "").toLowerCase() === "sunday"));
  }
  const selected = context.isSunday ? (octoechos.length ? octoechos : menaion) : (menaion.length ? menaion : octoechos);
  if (selected.length) return afterFeast ? selected : [...selected, ...general];
  // Common is only a fallback, never a replacement for a matching day or Menaion.
  // No Common selection during after-feast or when the service is unknown.
  const commonId = context.service === 'Orthros' ? 'commonorthros'
    : context.service === 'Vespers' ? 'commonvespers' : '';
  if (!afterFeast && commonId) {
    const common = scoped.filter(v => v.periodId === 'octoechos' && String(v.feastId || '').toLowerCase() === commonId);
    if (common.length) return [...common, ...general];
  }
  // General scores remain eligible independently of contextual alternatives.
  if (afterFeast) return [];
  return general;
}
export function isEligibleSingle(item, context, options) {
  if (!item || !item.url) return false;
  if (!item.periodId && !item.feastId) return true;
  return selectHymnVersions([item],context,options).length>0;
}
export function fitPdfWidth(url) {
  if (!url) return url;
  return String(url).replace(/#.*$/, '') + '#view=FitH';
}

export function pdfFitWidthUrl(url) {
  if (!url) return url;

  const driveMatch = String(url).match(
    /drive\.google\.com\/file\/d\/([^/?#]+)/
  );

  if (driveMatch) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview#view=FitH`;
  }

  if (/\.pdf(?:[?#]|$)/i.test(url)) {
    return url.split("#")[0] + "#view=FitH";
  }

  return url;
}

// Only callers in the APL section may use this alias.
export function resurrectionalAplTitle(title, moment) {
  if (moment !== "APL") return "";
  const match = String(title).match(/^(?:apolytikion resurrectional |resurrectional )?theotokion tone (one|two|three|four|five|six|seven|eight)$/);
  return match ? `apolytikion resurrectional theotokion tone ${match[1]}` : "";
}

// Only the St Anthony score in the festal collection contains all three
// Sunday antiphons. Reuse it when the catalog has no dedicated entry.
export function addSundayAnabathmoi(catalog) {
  const key = "[O] ANABATHMOI FROM THE OCTOECHOS TONE FOUR";
  if (catalog[key]) return;
  const score = catalog["FESTAL ANABATHMOI IN TONE FOUR"]?.versions?.find(
    v => v.name === "07 Anabathmoi-4th-SA.pdf" && v.url
  );
  if (!score) return;
  catalog[key] = { type: "multi", versions: [{
    ...score, label: "St Anthony", description: key + " | St Anthony",
    periodId: "octoechos", feastId: "Sunday"
  }] };
}
