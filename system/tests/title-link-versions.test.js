/**
 * BYZMUSIC — title-link-versions.test.js
 * Updated: 2026-12-19
 * CHANGELOG:
 * - 2026-12-19: Test duplicate detection, distinct automela and selection
 *   of Sunday and fixed-feast scores in both folder scan orders.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { contextFromPath, selectHymnVersions } from "../scripts/hymn-selection.js";

const ctx = vm.createContext({ Logger: { log() {} } });
vm.runInContext(readFileSync(new URL("../scripts/titleLink-generator.js", import.meta.url), "utf8"), ctx);
const key = "[O] TROPARIA AFTER PSALM 50 TONE TWO";
const sunday = "Octoechos / Sunday Orthros";
const raphael = "Menaion / 03 November / 07 St Raphael Of Brooklyn";

function scan(result, path, melody = "") {
  const file = {
    getDescription: () => "[O] FESTAL TROPARIA AFTER PSALM 50 IN TONE TWO" + melody + " | Karam",
    getName: () => path.split(" / ").pop() + ".pdf",
    getUrl: () => "https://example.test/" + encodeURIComponent(path)
  };
  const parts = path.split(" / ");
  const name = parts.pop();
  const files = [file];
  ctx.scanFolder({
    getId: () => "test", getName: () => name,
    getFiles: () => ({ hasNext: () => files.length > 0, next: () => files.pop() }),
    getFolders: () => ({ hasNext: () => false })
  }, result, [], "Byzantine Music / EnglishByzantineMusic / " + parts.join(" / "));
}

for (const order of [[sunday, raphael], [raphael, sunday]]) {
  const result = {};
  for (const path of [...order, ...order]) scan(result, path);
  const versions = result[key].versions;
  assert.equal(versions.length, 2);
  for (const [date, expected] of [["12 December/20", "Sunday"], ["11 November/07", "07-11"]]) {
    const context = contextFromPath("/Service_Texts/2026/" + date + " Service/ORTHROS.html");
    const selected = selectHymnVersions(versions, context);
    assert.equal(selected.length, 1);
    assert.equal(selected[0].feastId, expected);
  }
  scan(result, "Menaion / 03 November / 13 John Chrysostom");
  scan(result, sunday, " (**Another melody**)");
  assert.equal(versions.length, 4);
}
console.log("PASS: Sunday and fixed feasts, both scan orders, repeated entries and distinct automela");
