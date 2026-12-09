import assert from "node:assert/strict";
import test from "node:test";
import { reportWithLatestEdit } from "../src/lib/reports.js";

const listed = {
  description: "Original description",
  rating: 2,
  createdAt: "2026-12-01T08:00:00.000Z",
  status: "open",
  locationName: "Library",
};
const saved = {
  description: "Saved edit",
  rating: 4,
  updatedAt: "2026-12-01T08:01:00.000Z",
};

test("a confirmed edit is available while the report list refreshes", () => {
  assert.equal(reportWithLatestEdit(listed, null), listed);
  const expected = {
    ...listed,
    description: saved.description,
    rating: saved.rating,
    updatedAt: saved.updatedAt,
  };
  assert.deepEqual(reportWithLatestEdit(listed, saved), expected);
  const sameTime = { ...listed, updatedAt: saved.updatedAt };
  assert.deepEqual(reportWithLatestEdit(sameTime, saved), expected);
});

test("a newer report from the server supersedes an earlier local save", () => {
  const newer = {
    ...listed,
    description: "Later edit",
    rating: 5,
    updatedAt: "2026-12-01T08:02:00.000Z",
  };
  assert.equal(reportWithLatestEdit(newer, saved), newer);
});
