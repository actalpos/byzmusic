// Aceeași formulare la conversie și la afișarea documentelor existente.
const ending = /\bfor\s+which\s+cause\s+all\b(?=\s+the\s+world\s+doth\s+glorify\s+Thee\b)/i;

function replacement(text) {
  const match = ending.exec(text);
  if (!match || !/\bGladsome\s+Light\b/i.test(text.slice(0, match.index))) return null;
  return {
    start: match.index,
    end: match.index + match[0].length,
    word: match[0].startsWith('F') ? 'Wherefore' : 'wherefore',
  };
}

// Modifică numai fragmentele de text vizate, chiar dacă există formatare între cuvinte.
function updateParts(parts, change = replacement(parts.join(''))) {
  if (!change) return;
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const next = offset + part.length;
    if (next > change.start && offset < change.end) {
      const prefix = offset <= change.start ? part.slice(0, change.start - offset) + change.word : '';
      parts[i] = prefix + part.slice(change.end - offset);
    }
    offset = next;
  }
}

export function applyGladsomeLightInDocument(root) {
  for (const p of root.querySelectorAll('p')) {
    if (!/gladsome/i.test(p.textContent)) continue;
    const walker = p.ownerDocument.createTreeWalker(p, 4); // NodeFilter.SHOW_TEXT
    const nodes = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node);
    const parts = nodes.map(node => node.data);
    updateParts(parts);
    nodes.forEach((node, i) => {
      if (node.data !== parts[i]) node.data = parts[i];
    });
  }
}

export function applyGladsomeLightWording(html) {
  return html.replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi, paragraph => {
    if (!/gladsome/i.test(paragraph)) return paragraph;
    const tokens = paragraph.split(/(<[^>]*>)/g);
    const parts = tokens.filter((_, i) => i % 2 === 0);
    // Păstrăm lungimea entităților pentru a conserva pozițiile în HTML.
    const normalized = parts.map(s => s.replace(/&nbsp;|&#160;/gi, m => ' '.repeat(m.length)));
    const change = replacement(normalized.join(''));
    if (!change) return paragraph;
    updateParts(parts, change);
    parts.forEach((s, i) => { tokens[i * 2] = s; });
    return tokens.join('');
  });
}
