/**
 * Modificări din 2027-01-27
 * - Uniformizează cratimele și liniile de pauză la compararea automeloanelor.
 * - Păstrează integral titlurile vechi de tipul „Plagal of First Tone. By Byzas”, inclusiv autorul.
 * - Citește glasul și automelonul din antete vechi, rânduri separate, paragrafe consecutive și text cu punct median.
 * - Verifică automelonul în metadatele fiecărei partituri și în cheile cu separatorul ||.
 * - Încarcă și validează titleAliases.json. La eroare permite revenirea la regulile din hymn-selection.js.
 * - Limitează echivalențele la slujba și momentul indicate. Verifică duminica și ordinea stihurilor când regula o cere.
 * - Refuză echivalențele ambigue și raportează în consolă titlurile cu glas fără link.
 */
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
  const line = paragraphText(next).replace(/\s+/g, ' ');
  const rubric = next.querySelector?.('i, em')?.textContent.trim().replace(/\s+/g, ' ');
  const tone = normalizeTone(rubric === line ? line.split('. ')[0] : line);
  return tone ? key + ' tone ' + tone : key;
}

// The caller supplies normalized titles. A section "*" applies within one service only.
export function compileAliases(data) {
  const rules = new Map();
  for (const [service, sections] of Object.entries(data)) {
    for (const [moment, entries] of Object.entries(sections)) {
      for (const [target, variants] of Object.entries(entries)) {
        if (!Array.isArray(variants)) throw new Error('Invalid aliases for ' + target);
        for (const variant of variants) {
          const rule = typeof variant === 'string' ? {title: variant} : variant;
          if (typeof rule?.title !== 'string' || !rule.title.trim() ||
              (rule.sunday !== undefined && typeof rule.sunday !== 'boolean') ||
              (rule.verses !== undefined && (!Array.isArray(rule.verses) ||
                !rule.verses.length || !rule.verses.every(v => typeof v === 'string' && v.trim())))) {
            throw new Error('Invalid rule for ' + target);
          }
          const id = [service, moment, rule.title].join('|');
          if (!rules.has(id)) rules.set(id, []);
          rules.get(id).push({...rule, target});
        }
      }
    }
  }
  return rules;
}

export async function loadTitleAliases() {
  try {
    const res = await fetch(new URL('../data/titleAliases.json', import.meta.url), {cache:'no-store'});
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return compileAliases(await res.json());
  } catch (error) {
    console.warn('titleAliases.json unavailable. Using previous title rules.', error);
    return null;
  }
}

function matchesVerses(verses, paragraphs, index) {
  let found = 0;
  for (let i = index + 1; i < Math.min(index + 19, paragraphs.length); i++) {
    const text = paragraphs[i].textContent.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (/^(?:doxasti[ck]on|theotokion|aposticha|stichera|praises|apolytikion)\b/.test(text)) break;
    if (!/^verse\b/.test(text)) continue;
    const expected = verses[found];
    const line = expected.startsWith('verse ') ? text : text.replace(/^verse (?:\d+ )?/, '');
    if (!(line + ' ').startsWith(expected + ' ')) return false;
    if (++found === verses.length) return true;
  }
  return false;
}

export function aliasForTitle(rules, title, service, moment, context, paragraphs, index) {
  const match = title.match(/^(.+) tone (one|two|three|four|five|six|seven|eight)$/);
  if (!match) return null;
  const targets = new Set();
  for (const section of [moment, '*']) {
    const id = [service, section, match[1]].join('|');
    for (const rule of rules.get(id) || []) {
      if (rule.sunday && !context?.isSunday) continue;
      if (rule.verses && !matchesVerses(rule.verses, paragraphs, index)) continue;
      targets.add(rule.target + ' tone ' + match[2]);
    }
  }
  if (targets.size > 1) console.warn('Ambiguous hymn title', service, moment, title);
  return targets.size === 1 ? [...targets][0] : null;
}

export function reportMissingTitle(keys, service, moment) {
  if (keys.length && / tone (one|two|three|four|five|six|seven|eight)$/.test(keys[0])) {
    console.debug('[Titlu fără link]', service, moment, keys[0]);
  }
}

// Read line breaks without altering the displayed HTML or its formatting.
export function paragraphText(p) {
  if (!p.querySelector?.('br')) return p.textContent.trim();
  const copy = p.cloneNode(true);
  for (const br of copy.querySelectorAll('br')) br.replaceWith('\n');
  return copy.textContent.trim();
}

function melodyKey(text) {
  return String(text || '').toLowerCase().replace(/[–—]/g, '-').replace(/[“”",:;*]/g, '')
    .replace(/\s+/g, ' ').trim().replace(/\.$/, '').replace(/^(?:the|a|an|o)\s+/, '');
}

// The legacy notation uses (**...**). The newer heading places the model
// melody after a period following the tone, sometimes on a separate line.
export function parseHymnHeading(p, normalizeTitle) {
  const raw = paragraphText(p).replace(/\s+/g, ' ');
  const legacy = raw.match(/\(\s*\*\*(.*?)\*\*\s*\)/);
  const text = legacy ? raw.replace(legacy[0], '').trim() : raw;
  const inline = text.match(/^(.+?)(?:\s*·\s*|\s+)((?:plagal )?(?:first|second|third|fourth|grave) tone|(?:in )?tone (?:one|two|three|four|five|six|seven|eight|[1-8]))\.\s*(.+)$/i);
  // In older titles "Plagal of First Tone" must not be split before "First".
  if (inline && !/\bplagal of$/i.test(inline[1]) && normalizeTone(inline[2])) {
    return {key: normalizeTitle(inline[1]) + ' tone ' + normalizeTone(inline[2]),
      automelon: melodyKey(legacy?.[1] || inline[3])};
  }
  // An incipit after a middle dot can itself be followed by a line break and tone.
  const finalTone = text.match(/^(.+·.+?) ((?:plagal )?(?:first|second|third|fourth|grave) tone)$/i);
  if (finalTone && normalizeTone(finalTone[2])) {
    return {key: normalizeTitle(finalTone[1]) + ' tone ' + normalizeTone(finalTone[2]),
      automelon: melodyKey(legacy?.[1])};
  }
  const key = normalizeTitle(text);
  if (!key) return {key:'', automelon:''};
  let melody = legacy?.[1];
  const next = p.nextElementSibling;
  if (!melody && next?.tagName === 'P' && headingWithTone(key, {}) === key &&
      !/\btone (?:one|two|three|four|five|six|seven|eight)\b/.test(key)) {
    const line = paragraphText(next).replace(/\s+/g, ' ');
    const split = line.match(/^(.+?)\.\s+(.+)$/);
    const tone = split && normalizeTone(split[1]);
    if (tone) {
      melody = split[2];
      // Plain-text exports can omit italics. In that case supply the tone explicitly.
      if (headingWithTone(key, p) === key) {
        return {key: key + ' tone ' + tone, automelon: melodyKey(melody)};
      }
    }
  }
  return {key, automelon: melodyKey(melody)};
}

// Unify the generator's two representations before indexing the scores.
export function scoreEntry(rawKey, value) {
  const item = typeof value === 'string' ? {url:value, name:null} : value;
  const separator = rawKey.lastIndexOf('||');
  if (separator < 0) return {key:rawKey, item};
  const key = rawKey.slice(0, separator).trim();
  const automelon = rawKey.slice(separator + 2).trim();
  const tagged = version => ({...version, automelon:version.automelon || automelon});
  return {key, item:item.type === 'multi' ? {...item, versions:item.versions.map(tagged)} : tagged(item)};
}

// Apply after date/service filtering. Older entries may have no melody metadata.
export function matchAutomelon(item, requested) {
  if (!item) return null;
  const multiple = item.type === 'multi' && Array.isArray(item.versions);
  const versions = multiple ? item.versions : [item];
  const known = new Set(versions.map(v => melodyKey(v.automelon)).filter(Boolean));
  if (!known.size) return item;
  const wanted = melodyKey(requested);
  if (!wanted) return known.size === 1 ? item : null;
  const matches = versions.filter(v => melodyKey(v.automelon) === wanted);
  if (!matches.length) return null;
  return multiple ? {...item, versions:matches} : item;
}
