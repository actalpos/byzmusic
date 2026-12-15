// Identity shared by score naming and service headings. Titles are normalized
// by the linkers before lookup. The score itself has no fixed service slot.
const nativity = {
  incipit: "Behold the Time of Our Salvation",
  tone: "2nd",
  feast: "Forefeast of the Nativity of Christ",
  title: "doxasticon for the forefeast tone two",
  heading: /^doxasti[ck]on for the forefeast(?: of the nativity(?: of christ)?)? tone two$/
};
const words = text => text.toLowerCase().replace(/[^a-z]+/g, " ").trim();

export function idiomelonTitle(key, paragraphs, index) {
  if (!nativity.heading.test(key)) return key;
  // Skip bilingual parallels and the liturgical introduction, never a different hymn.
  for (let i = index + 1; i < Math.min(paragraphs.length, index + 9); i++) {
    const line = words(paragraphs[i].textContent);
    if (!line || /^(?:both now and ever and unto ages of ages amen|amen)$/.test(line)) continue;
    return (line + " ").startsWith(words(nativity.incipit) + " ") ? nativity.title : null;
  }
  return null;
}

export function scoreIdiomelon(source, tone) {
  if (tone !== nativity.tone) return null;
  const text = words(source);
  if (!/\bfore\s*feast (?:of (?:the )?)?nativity\b|\bforefeastnativity\b/.test(text)) return null;
  return text.replaceAll(" ", "").includes(words(nativity.incipit).replaceAll(" ", "")) ? nativity : null;
}
