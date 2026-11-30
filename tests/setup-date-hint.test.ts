import assert from "node:assert/strict";
import test from "node:test";
import { dateNeedingYear } from "../src/lib/setup-date-hint";

test("setup quotes a partial deadline without inventing a year", () => {
  assert.equal(
    dateNeedingYear(
      "Inspect conditioning system of data center until 30 december",
    ),
    "30 december",
  );
  assert.equal(dateNeedingYear("Inspect by December 30th"), "December 30th");
  assert.equal(dateNeedingYear("Ispezione entro il 30 dic."), "30 dic");
  assert.equal(
    dateNeedingYear("Inspect 2 March 2026 and sign off on 30 December"),
    "30 December",
  );
});

test("no year reminder for complete dates, missing dates or asset IDs", () => {
  for (const brief of [
    "Inspect on 30 December 2026",
    "Finish by Dec. 30, 2026",
    "Start on 2026 December 30",
    "Complete on 30-dicembre-2026",
    "Inspect on 2026-12-30",
    "Inspect the conditioning system",
    "Inspect 230 December units",
  ])
    assert.equal(dateNeedingYear(brief), undefined, brief);
});
