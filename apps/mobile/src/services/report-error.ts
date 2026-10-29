// Only translate known codes. Never display provider responses or report contents.
export function reportError(error: unknown): string {
  const failure = error as {
    message?: string;
    code?: string;
    response?: { status?: number; data?: { message?: string; code?: string } };
  } | null;
  const code =
    failure?.response?.data?.code ?? failure?.response?.data?.message;
  const mapped: Record<string, string> = {
    EXTRACTION_DISABLED: "web-records:upload_unavailable",
    LIMIT_STORE_UNAVAILABLE: "web-records:upload_unavailable",
    RATE_LIMITED: "web-records:upload_limited",
    EXTRACTION_IN_PROGRESS: "web-records:upload_limited",
    REPORT_TOO_MANY_PAGES: "web-records:too_many_pages",
    REPORT_FILE_TOO_LARGE: "web-records:report_too_large",
    REPORT_NO_TEXT: "web-records:unreadable_report",
    REPORT_INVALID_PDF: "web-records:invalid_report",
    REPORT_INVALID_IMAGE: "web-records:invalid_report",
    REPORT_UNSUPPORTED_TYPE: "web-records:invalid_report",
    REPORT_EXTRACTION_TIMEOUT: "web-records:upload_timeout",
    REPORT_EXTRACTION_FAILED: "web-records:reader_unavailable",
    REPORT_INCOMPLETE_EXTRACTION: "web-records:unreadable_report",
    REPORT_TEXT_TOO_LARGE: "web-records:too_much_text",
    REPORT_REQUEST_CONFLICT: "web-records:upload_conflict",
    SYNTHETIC_ONLY: "web-records:report_synthetic",
  };
  if (typeof code === "string" && mapped[code]) return mapped[code];
  if (failure?.response?.status === 413) return "web-records:server_file_limit";
  if (failure?.response?.status === 429) return "web-records:upload_limited";
  if (failure?.response?.status === 401) return "web-records:sign_in_again";
  if (failure?.response?.status === 404)
    return "web-records:upload_unavailable";
  if (failure?.code === "ECONNABORTED" || failure?.code === "ETIMEDOUT")
    return "web-records:upload_timeout";
  if (failure?.code === "ERR_NETWORK") return "web-records:upload_network";
  if (failure?.message === "web-records:report_too_large")
    return failure.message;
  return "web-records:report_failed";
}
