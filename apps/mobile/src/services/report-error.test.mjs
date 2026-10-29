import { test } from "node:test";
import assert from "node:assert/strict";
import { reportError } from "./report-error.ts";

test("identifies extraction being switched off", () => {
  assert.equal(
    reportError({
      response: { status: 503, data: { message: "EXTRACTION_DISABLED" } },
    }),
    "web-records:upload_unavailable",
  );
});
test("handles a non-JSON gateway size error", () => {
  assert.equal(
    reportError({
      response: { status: 413, data: "Request Entity Too Large" },
    }),
    "web-records:server_file_limit",
  );
});
test("distinguishes unreadable text, timeout, connectivity and rate limits", () => {
  assert.equal(
    reportError({ response: { data: { message: "REPORT_NO_TEXT" } } }),
    "web-records:unreadable_report",
  );
  assert.equal(
    reportError({ code: "ECONNABORTED" }),
    "web-records:upload_timeout",
  );
  assert.equal(
    reportError({ code: "ERR_NETWORK" }),
    "web-records:upload_network",
  );
  assert.equal(
    reportError({ response: { status: 429 } }),
    "web-records:upload_limited",
  );
});
test("supports code-based errors and local size validation", () => {
  assert.equal(
    reportError({ response: { data: { code: "REPORT_TOO_MANY_PAGES" } } }),
    "web-records:too_many_pages",
  );
  assert.equal(
    reportError(new Error("web-records:report_too_large")),
    "web-records:report_too_large",
  );
});
test("does not display provider responses or report contents", () => {
  for (const error of [
    null,
    undefined,
    {},
    new Error("private text"),
    { response: { data: { message: ["private text"] } } },
  ]) {
    assert.equal(reportError(error), "web-records:report_failed");
  }
});
