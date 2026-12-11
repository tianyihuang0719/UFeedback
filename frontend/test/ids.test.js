import assert from "node:assert/strict";
import test from "node:test";
import { isResourceId } from "../src/lib/ids.js";

test("route ids accept server ids and reject anything that could change the API path", () => {
  for (const id of ["6590b492-e689-4c02-8973-c23154f5b81e", "abc", "A1-b2"]) assert.equal(isResourceId(id), true, id);
  for (const id of ["", "..", "../admin/roles", "a/b", "a?b=1", "a#b", "a%2Fb", "a b", "x".repeat(65), undefined, null, 7])
    assert.equal(isResourceId(id), false, String(id));
});
