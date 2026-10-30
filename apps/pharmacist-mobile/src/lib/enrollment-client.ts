import { ApiResponseError } from "@mayahealth/api";
import { apiClient } from "./api-client";
import { enrollmentStore } from "./enrollment-store";
import type { EnrollmentOtpRequest } from "@mayahealth/types/pharmacist";
import type { OtpRequestResponse } from "@mayahealth/types/customer";

export function enrollmentError(cause: unknown): string {
  let message = "";
  if (cause instanceof ApiResponseError) {
    try {
      const body = JSON.parse(cause.body);
      const detail = Array.isArray(body.message)
        ? body.message[0]
        : body.message;
      message = typeof detail === "string" ? detail : "";
      if (typeof body.retryAfter === "number")
        enrollmentStore.setState({
          resendAt: Date.now() + body.retryAfter * 1000,
        });
    } catch {
      /* Use the localized fallback for non-JSON responses. */
    }
    if (cause.status === 429) return "common:otp_rate_limit";
    if (cause.status === 409)
      return "pharmacist-lookup:enrollment_existing_member";
    if (cause.status === 503) return "common:otp_unavailable";
  }
  if (message?.includes("Invalid or expired code"))
    return "common:otp_invalid_code";
  if (message?.includes("verification expired")) return "common:otp_expired";
  if (message?.includes("Nepal mobile")) return "common:otp_invalid_phone";
  return "common:otp_connection_error";
}

let sending = false;
export async function sendEnrollmentCode() {
  const flow = enrollmentStore.getState();
  if (sending || !flow.requestId || flow.resendAt > Date.now()) return false;
  sending = true;
  enrollmentStore.setState({
    proof: null,
    proofExpiresAt: 0,
    codeExpiresAt: 0,
    resendAt: Date.now() + 60_000,
  });
  try {
    const payload: EnrollmentOtpRequest = {
      phone: flow.phone,
      requestId: flow.requestId,
      consentAccepted: true,
    };
    const result = await apiClient.request<OtpRequestResponse>(
      "/members/enrollment/otp/request",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    if (enrollmentStore.getState().requestId !== flow.requestId) return false;
    enrollmentStore.setState({
      codeExpiresAt: Date.now() + result.expiresIn * 1000,
      resendAt: Date.now() + result.retryAfter * 1000,
    });
    return true;
  } finally {
    sending = false;
  }
}
