import { aliasForTitle } from "./title-matching.js";
export { loadTitleAliases, reportMissingTitle } from "./title-matching.js";
import { idiomelonTitle } from "./idiomela.js";
export { idiomelonTitle };
import "./feast-calendar.js";
// Version: 1.1
// Updated: 2026-11-13
// CHANGELOG:
// - Octoechos CommonOrthros/CommonVespers: fallback numai pentru tipul slujbei.
// - Pastreaza prioritatea zilei si prioritatea Menaion; fara fallback intre slujbe.
/** Shared, conservative selection of hymn PDF versions. ES module. */
const toneNames = new Map([
  ['first', 'one'], ['second', 'two'], ['third', 'three'], ['fourth', 'four'],
  ['plagal first', 'five'], ['plagal second', 'six'], ['grave', 'seven'],
  ['plagal third', 'seven'], ['plagal fourth', 'eight'],
]);
const toneWords = ['one','two','three','four','five','six','seven','eight'];

export function normalizeTone(text) {
  const line = String(text || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
  const numbered = line.match(/^(?:in )?tone (one|two|three|four|five|six|seven|eight|[1-8])$/);
  if (numbered) return toneWords[Number(numbered[1])-1] || numbered[1];
  return toneNames.get(line.replace(/ tone$/, '')) || '';
}

// A title may end with a tone, or be followed by a separate tone paragraph.
// nextElementSibling never crosses a cell or table row.
export function headingWithTone(key, paragraph) {
  // The middle dot can introduce either a tone or the opening words of a hymn.
  const dot = key.lastIndexOf('·');
  if (dot > 0) {
    const tone = normalizeTone(key.slice(dot + 1));
    if (tone) return key.slice(0, dot).trimEnd() + ' tone ' + tone;
  }
  const inline = dot < 0 && key.match(/^(.+?) (?:in )?(tone (?:one|two|three|four|five|six|seven|eight|[1-8])|(?:plagal )?(?:first|second|third|fourth|grave) tone|plagal (?:first|second|third|fourth))$/);
  if (inline) return inline[1] + ' tone ' + normalizeTone(inline[2]);
  if (/\btone\s+(?:one|two|three|four|five|six|seven|eight|[1-8])\b/.test(key)) return key;
  const next = paragraph.nextElementSibling;
  if (next?.tagName !== 'P') return key;
  // An italic rubric can include the model melody after the tone.
  const line = next.textContent.trim().replace(/\s+/g, ' ');
  const rubric = next.querySelector?.('i, em')?.textContent.trim().replace(/\s+/g, ' ');
  const tone = normalizeTone(rubric === line ? line.split('. ')[0] : line);
  return tone ? key + ' tone ' + tone : key;
}

export function serviceTitleKey(key, paragraphs, index) {
  const title = headingWithTone(key, paragraphs[index]);
  const skipTone = title !== key && title.startsWith(key + ' tone ') &&
    paragraphs[index+1] === paragraphs[index].nextElementSibling;
  return idiomelonTitle(title, paragraphs, skipTone ? index+1 : index);
}

// Aliases are scoped to the service and section. Never exchange Vespers and Praises.
export function serviceTitleKeys(key, paragraphs, index, service, moment, context, rules = null) {
  const title = serviceTitleKey(key, paragraphs, index);
  if (!title) return [];
  const keys = [title];
  const m = title.match(/^(.+) tone (one|two|three|four|five|six|seven|eight)$/);
  if (rules) {
    const alias = aliasForTitle(rules, title, service, moment, context, paragraphs, index);
    if (alias && alias !== title) keys.push(alias);
  } else if (m) {
    // Compatibility fallback during the dictionary trial.
    const add = alias => keys.push(alias + ' tone ' + m[2]);
    if (m[1] === 'resurrectional stichera' &&
        ((service === 'V' && moment === 'LIHC') || (service === 'O' && moment === 'PR'))) {
      add('for the resurrection');
    }
    if (service === 'O' && moment === 'PR' && m[1] === 'praises') add('ainoi ( praises )');
    if (service === 'O' && context?.isSunday) {
      if (m[1] === 'hymns of ascent') add('anabathmoi from the octoechos');
      if (m[1] === 'evlogetaria') add('evlogetaria ( benedictions )');
    }
  }
  // Keep existing untuned entries available when no toned key matches.
  if (title.startsWith(key + ' tone ')) keys.push(key);
  return keys;
}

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
