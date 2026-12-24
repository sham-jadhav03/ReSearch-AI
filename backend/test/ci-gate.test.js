import test from "node:test";
import assert from "node:assert/strict";

test("Phase 2 rehearsal blocks image builds when a test fails", () => {
  assert.fail("Intentional CI gate check. Remove before merging.");
});
