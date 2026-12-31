/**
 * ============================================================
 * feast-calendar.js
 * Created: 2026-09-16
 *
 * Shared feast calendar and AFTER-FEAST detection.
 *
 * Used by:
 *   - title-links.js
 *   - layout-fixes-and-links.js
 *
 * feast_day is also the feastId stored in titleLink.json.
 *
 * Example:
 *   Holy Cross feast_day = "14-09"
 *   Service date         = "17-09"
 *   AFTER_FEAST_ID       = "14-09"
 * ============================================================
 */

(function () {
  "use strict";

  const FEAST_CALENDAR = [
    {
      feast_name: "The Nativity of the Theotokos",
      pre_feast_start: "07-09",
      feast_day: "08-09",
      leave_taking: "12-09"
    },
    {
      feast_name: "The Elevation of the Holy Cross",
      pre_feast_start: "13-09",
      feast_day: "14-09",
      leave_taking: "21-09"
    },
    {
      feast_name: "The Entry of the Theotokos into the Temple",
      pre_feast_start: "20-11",
      feast_day: "21-11",
      leave_taking: "25-11"
    },
    {
      feast_name: "The Nativity of Christ (Christmas)",
      commonTitle: "Nativity of our Lord",
      canonTones: {2: "1st"},
      pre_feast_start: "20-12",
      feast_day: "25-12",
      leave_taking: "31-12"
    },
    {
      feast_name: "The Theophany of Our Lord (Epiphany)",
      pre_feast_start: "02-01",
      feast_day: "06-01",
      leave_taking: "14-01"
    },
    {
      feast_name: "The Meeting of Our Lord in the Temple",
      pre_feast_start: "01-02",
      feast_day: "02-02",
      leave_taking: "09-02"
    },
    {
      feast_name: "The Annunciation of the Theotokos",
      pre_feast_start: "24-03",
      feast_day: "25-03",
      leave_taking: "26-03"
    },
    {
      feast_name: "The Transfiguration of Our Lord",
      pre_feast_start: "05-08",
      feast_day: "06-08",
      leave_taking: "13-08"
    },
    {
      feast_name: "The Dormition of the Theotokos",
      pre_feast_start: "14-08",
      feast_day: "15-08",
      leave_taking: "23-08"
    }
  ];

  const VARIABLE_FEASTS = [
    // Both Sundays are filed with Theophany in January, including December dates.
    { feast_name: "Sunday before Theophany", feastId: "30-12_to_05-01", weekday: 0, folderMonth: 1,
      aliases: ["Sunday before the Theophany", "Sunday before Epiphany", "Sunday before the Epiphany", "Sunday before the Theophany of our Lord"] },
    { feast_name: "Sunday after Theophany", feastId: "07-01_to_13-01", weekday: 0,
      aliases: ["Sunday after the Theophany", "Sunday after Epiphany", "Sunday after the Epiphany", "Sunday after the Theophany of our Lord"] },
    { feast_name: "Forefeast of Theophany", feastId: "02-01_to_05-01", weekday: null,
      aliases: ["Forefeast of the Theophany", "Prefeast of Theophany", "Pre-feast of Theophany", "Forefeast of Epiphany"] },
    { feast_name: "Afterfeast of Theophany", feastId: "07-01_to_14-01", weekday: null,
      aliases: ["Afterfeast of the Theophany", "After-feast of Theophany", "After-feast of the Theophany", "Afterfeast of Epiphany"] },
    { feast_name: "Sunday after the Nativity of Christ", feastId: "26-12_to_31-12", weekday: 0,
      aliases: ["Sunday after Nativity", "Sunday after the Nativity", "Sun after Nativity", "SundayAfterNativity"] },
    { feast_name: "Afterfeast of the Nativity of Christ", feastId: "26-12_to_31-12", weekday: null,
      aliases: ["Afterfeast of the Nativity of our Lord", "After-feast of the Nativity", "Afterfeast of the Nativity", "After-feast of the Nativity of Christ"] },
    { feast_name: "Sunday of the Forefathers of Jesus", feastId: "11-12_to_17-12", weekday: 0, aliases: ["Sunday of the Forefathers", "Holy Forefathers", "Forefathers of Jesus", "Sunday of the Forefathers (Ancestors) of Christ"] },
    { feast_name: "Sunday before the Nativity", feastId: "18-12_to_24-12", weekday: 0,
      aliases: ["Sunday before Christmas", "Sunday before Nativity",
        "Sunday before the Nativity of Christ", "Sunday before the Nativity of Christ (The Genealogy)"] },
    { feast_name: "Forefeast of the Nativity of Christ", feastId: "26-11_to_24-12", weekday: null, aliases: ["Prefeast Nativity of Christ", "Preparation of Christ s Nativity"] }
  ];
  function permanentFeast(title, date, exact = false) {
    const normalize = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const text = normalize(title);
    const hits = VARIABLE_FEASTS.filter(r => {
      const aliases = [r.feast_name, ...(r.aliases || [])].map(normalize);
      return aliases.some(a => exact ? text === a : (' '+text+' ').includes(' '+a+' ')) &&
        (!date || rangeMatches(r.feastId, date, r.weekday, r.feast_name));
    });
    if (hits.length !== 1) return null;
    const r = hits[0], month = r.folderMonth ?? Number(r.feastId.slice(3,5));
    return {...r, month, folder: r.feastId + ' ' + r.feast_name};
  }
  function serviceFeastLabels(heading) {
    const labels = heading.replace(/^Sunday Tone \d+,\s*/i, "").split(/\s+[&·]\s+/).map(x => x.trim());
    // "Forefeast of" shares its object with the following Sunday title.
    return labels.map((label, i) => {
      if (/^Forefeast of$/i.test(label) &&
          permanentFeast(labels[i + 1], null, true)?.feast_name === "Sunday before the Nativity") {
        return "Forefeast of the Nativity of Christ";
      }
      return label;
    });
  }

  function rangeMatches(id, date, weekday, feast = "") {
    const legacy = String(id).match(/^(\d{2})-(\d{2})-(\d{2})$/);
    if (legacy) id = `${legacy[2]}-${legacy[1]}_to_${legacy[3]}-${legacy[1]}`;
    const m = String(id).match(/^(\d{2}-\d{2})_to_(\d{2}-\d{2})$/);
    if (!m) return false;
    const valid = x => { const [d,mo] = x.split('-').map(Number); return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(2024,mo,0)).getUTCDate(); };
    if (![m[1],m[2],date].every(x => typeof x === 'string' && valid(x))) return false;
    const a = dateValue(m[1]), b = dateValue(m[2]), c = dateValue(date);
    const rule = VARIABLE_FEASTS.find(r => r.feastId === id && r.feast_name.toLowerCase() === String(feast).toLowerCase());
    const required = rule ? rule.weekday : /\bsunday\b/i.test(feast) ? 0 : /\bsaturday\b/i.test(feast) ? 6 : null;
    return (required === null || weekday === required) && (a <= b ? c >= a && c <= b : c >= a || c <= b);
  }

  // Data este citita din directoarele Service_Texts, nu din numele HTML.
  // Suportam si vechile cai pentru paginile arhivate.
  function parseServiceDate(pathname) {
    const path = decodeURIComponent(String(pathname || (typeof window !== "undefined" ? window.location.pathname : "")));
    let match = path.match(/\/Service_Texts\/(\d{4})\/(\d{2})(?:%20|[ +][^/]*)?\/(\d{2})(?=\D|$)/i);
    if (!match) match = path.match(/\/variableDate\/(\d{4})\/(\d{2})\/(\d{2})(?=\D|$)/i);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return { year, month, day, weekday: date.getUTCDay() };
  }

  function detectServiceDate(pathname) {
    const date = parseServiceDate(pathname);
    if (date) return `${String(date.day).padStart(2, "0")}-${String(date.month).padStart(2, "0")}`;
    const path = String(pathname || (typeof window !== "undefined" ? window.location.pathname : ""));
    const old = path.match(/\/fixDate\/(\d{2})\/(\d{2})(?=\D|$)/i);
    return old ? `${old[2]}-${old[1]}` : "";
  }

  function isSunday(pathname) {
    return detectWeekday(pathname) === 0;
  }

  function dateValue(date) {
    const match =
      String(date || "").match(/^(\d{2})-(\d{2})$/);

    if (!match) return null;

    const day = Number(match[1]);
    const month = Number(match[2]);

    return month * 100 + day;
  }

  function detectAfterFeastId(serviceDate) {
    const current = dateValue(serviceDate);

    if (current === null) return "";

    for (const feast of FEAST_CALENDAR) {
      const feastDay = dateValue(feast.feast_day);
      const leaveTaking = dateValue(feast.leave_taking);

      if (
        feastDay !== null &&
        leaveTaking !== null &&
        current > feastDay &&
        current <= leaveTaking
      ) {
        return feast.feast_day;
      }
    }

    return "";
  }

  function detectFeastId(serviceDate) {

    const current = dateValue(serviceDate);

    if (current === null) return "";

    for (const feast of FEAST_CALENDAR) {

      const feastDay = dateValue(feast.feast_day);

      if (
        feastDay !== null &&
        current === feastDay
      ) {
        return feast.feast_day;
      }
    }

    return "";
  }

  /* 0 = Sunday, 1 = Monday, ... 6 = Saturday; null = unknown. */
  function detectWeekday(pathname) {
    const date = parseServiceDate(pathname);
    return date ? date.weekday : null;
  }

  function detectLiturgicalContexts(pathname) {
    const weekday = detectWeekday(pathname);
    const serviceDate = detectServiceDate(pathname);
    return {
      serviceDate,
      weekday,
      isSundayKnown: weekday !== null,
      isSunday: weekday === 0,
      // Nu ghicim glasul sau ciclul Eothina din data singura.
      tone: null,
      eothinaId: null,
      feastIds: [...new Set([serviceDate, weekday === 0 ? "resurrectional" : "", ...VARIABLE_FEASTS.filter(r => rangeMatches(r.feastId, serviceDate, weekday, r.feast_name)).map(r => r.feastId)].filter(Boolean))]
    };
  }

  /*
   * Public shared API.
   */
  const api = {
    variableFeasts: VARIABLE_FEASTS,
    rangeMatches,
    permanentFeast,
    serviceFeastLabels,
    calendar: FEAST_CALENDAR,
    detectServiceDate,
    detectAfterFeastId,
    detectFeastId,
    isSunday,
    detectWeekday,
    detectLiturgicalContexts
  };

  if (typeof window !== "undefined") window.FeastCalendar = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof globalThis !== "undefined") globalThis.FeastCalendar = api;
})();