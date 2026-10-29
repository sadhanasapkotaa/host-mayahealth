import { test } from "node:test";
import assert from "node:assert/strict";
import { reportTitle } from "./report-title.ts";

test("decodes spaces and Unicode in stored document names", () => {
  assert.equal(
    reportTitle("Blood%20test%20report.pdf"),
    "Blood test report.pdf",
  );
  assert.equal(
    reportTitle(encodeURIComponent("रिपोर्ट २०२६.pdf")),
    "रिपोर्ट २०२६.pdf",
  );
});
test("preserves ordinary names, malformed escapes, and literal plus signs", () => {
  for (const name of [
    "Blood test.pdf",
    "100% complete.pdf",
    "test%ZZ.pdf",
    "A+B.pdf",
  ])
    assert.equal(reportTitle(name), name);
  assert.equal(reportTitle("test%2520.pdf"), "test%20.pdf");
});
