/**
 * Modificări din 2027-01-27
 * - Identifică rândurile separate de glas și Eothinon pentru extragerea titlurilor din RTF și PDF.
 * - Caută subtitlul după aceste rânduri și păstrează continuările marcate cu &.
 */
// Extras din convert-service.js v1.3.2.
import { execFileSync } from "node:child_process";

function clean(value) {

  return value

    .replace(/\u00a0/g, " ")

    .replace(/\s+/g, " ")

    .trim();

}



// ============================================================

// VALIDARE TITLU DIRECTOR

// ============================================================



function safeTitle(value) {

  const title = clean(value)

    .replace(/[\\/:*?"<>|]/g, "-")

    .replace(/[. ]+$/g, "");



  if (

    !title ||

    title === "." ||

    title === ".." ||

    title.length > 180

  ) {

    throw new Error("Titlu de director invalid: " + value);

  }



  return title;

}



// ============================================================

// COMPARĂ TITLURILE EXTRASE

// ============================================================



function comparable(value) {

  return clean(value)

    .toLowerCase()

    .replace(/[.,;:!?]/g, "")

    .replace(/\s+/g, " ");

}



// ============================================================

// EXTRAGE TITLUL DIN VESP SAU ORTHROS

// ============================================================



// v1.1.2: nu adăugăm Sunday fără glas; păstrăm subtitlul autentic.
function buildFeastTitle(heading, subtitle) {
  const sunday = /\bSunday\b/i.test(heading);
  const tone = heading.match(/\bTone\s+(\d+)\b/i);
  return sunday && tone ? `Sunday Tone ${tone[1]}, ${subtitle}` : subtitle;
}

// New headers sometimes put the tone and Eothinon on a separate line.
export function isToneLine(line) {
  return /^(?:(?:Plagal\s+)?(?:First|Second|Third|Fourth|Grave|1st|2nd|3rd|4th)\s+Tone\b|Tone\s+\d+\b|Eothinon\s+\d+\b)/i.test(line || "");
}

export const vesperalLiturgyHeading = /\bVesperal\s+Divine\s+Liturgy\s+of\b/i;

function extractTitle(rtfPath, date) {

  /*

   * Citește RTF cu textutil, fără Word.

   *

   * Exemplu:

   *   Great Vespers of November 9

   *   Nektarios of Aegina and Pentapolis, the Wonderworker

   *

   * Sau:

   *   Orthros on Sunday, November 8, 2026; Tone 6

   *   The Synaxis of the Archangels Michael, Gabriel & Raphael

   */



  const content = execFileSync(

    "/usr/bin/textutil",

    ["-convert", "txt", "-stdout", rtfPath],

    {

      encoding: "utf8",

      maxBuffer: 20 * 1024 * 1024,

    }

  );



  const lines = content

    .split(/\r?\n/)

    .map(clean)

    .filter(Boolean)

    .slice(0, 80);






  // ============================================================

  // IDENTIFICĂ ANTETUL SERVICIULUI

  //

  // Acceptă atât date calendaristice obișnuite, cât și

  // sărbători cu date multiple sau mobile.

  //

  // Exemplu:

  // Great Vespers of February 27, July 18 & First Saturday

  // in November

  // ============================================================



  const headingRegex =

    /\b(?:Vespers\s+of|Orthros\s+on)\b/i;



  const index = lines.findIndex((line) =>

    headingRegex.test(line) || vesperalLiturgyHeading.test(line)

  );



  if (index < 0) {

    throw new Error(

      "Antetul VESP/ORTHROS nu a fost identificat."

    );

  }



  const heading = lines[index];

  let next = index + 1;
  while (isToneLine(lines[next])) next++;
  let subtitle = lines[next++];
  // A subtitle ending in & continues on the next line.
  while (subtitle && /&\s*$/.test(subtitle) && next < lines.length) {
    const continuation = lines[next++];
    if (/^(Priest|Choir|Reader|People|Deacon):/i.test(continuation)) break;
    subtitle += " " + continuation;
  }



  if (!subtitle || subtitle.length > 180) {

    throw new Error(

      "Subtitlul sărbătorii nu a fost identificat sigur."

    );

  }



  return safeTitle(buildFeastTitle(heading, subtitle));

}




export { clean, safeTitle, comparable, extractTitle, buildFeastTitle };
