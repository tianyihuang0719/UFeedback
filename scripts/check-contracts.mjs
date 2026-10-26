import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CATEGORIES,
  DEPARTMENTS,
  STATUSES,
  URGENCIES,
} from "../backend/src/errors.js";

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const contract = read("../shared/contracts.json");
assert.deepEqual(
  contract.categories,
  CATEGORIES,
  "Category contract changed without updating the backend.",
);
assert.deepEqual(
  contract.departments,
  DEPARTMENTS,
  "Department contract changed without updating the backend.",
);
assert.deepEqual(
  contract.statuses,
  STATUSES,
  "Status contract changed without updating the backend.",
);
assert.deepEqual(
  contract.urgencies,
  URGENCIES,
  "Urgency contract changed without updating the backend.",
);
const cases = read("../backend/fixtures/ai/reports.json");
const ids = new Set();
for (const value of cases) {
  assert.equal(typeof value.id, "string");
  assert.ok(!ids.has(value.id), `Duplicate fixture: ${value.id}`);
  ids.add(value.id);
  assert.ok(CATEGORIES.includes(value.category));
  assert.ok(CATEGORIES.includes(value.expectedCategory));
  assert.ok(URGENCIES.includes(value.expectedUrgency));
  assert.equal(typeof value.expectedNeedsReview, "boolean");
  assert.ok(
    Number.isInteger(value.rating) &&
      value.rating >= contract.rating.min &&
      value.rating <= contract.rating.max,
  );
  assert.ok(
    typeof value.description === "string" &&
      value.description.length >= 5 &&
      value.description.length <= 4000,
  );
}
console.log(
  `PASS: shared enums and ${cases.length} AI fixture records. Model performance is not evaluated by this check.`,
);
