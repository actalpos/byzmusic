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
