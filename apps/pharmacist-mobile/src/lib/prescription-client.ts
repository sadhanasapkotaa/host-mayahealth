import { fetch as expoFetch } from "expo/fetch";
import { randomUUID } from "expo-crypto";
import { resolveApiBaseUrl } from "@mayahealth/api";
import { extractionSchema, drugSchema } from "@mayahealth/types/prescription";
import type {
  ExtractionEvent,
  ExtractionResult,
} from "@mayahealth/types/prescription";
import { apiClient } from "./api-client";
import { Platform } from "react-native";
import { File } from "expo-file-system";

function extractionMessage(code: string) {
  const messages: Record<string, string> = {
    SYNTHETIC_ONLY:
      "pharmacist-prescription-client:use_a_synthetic_sample_real_patient_prescriptions_are_not_allowed_dab209",
    EXTRACTION_DISABLED:
      "pharmacist-prescription-client:prescription_reading_is_unavailable_enter_the_medication_manually_ee6992",
    RATE_LIMITED:
      "pharmacist-prescription-client:the_reading_limit_was_reached_try_later_or_enter_the_prescription_fa2b60",
    EXTRACTION_IN_PROGRESS:
      "pharmacist-prescription-client:a_prescription_is_already_being_read_wait_for_it_to_finish_33ffab",
    JPEG_REQUIRED: "pharmacist-prescription-client:use_a_jpeg_prescription_image_c9e32c",
    INVALID_IMAGE:
      "pharmacist-prescription-client:the_image_could_not_be_opened_scan_a_clearer_prescription_photo_b43d4c",
    MODEL_TIMEOUT: "pharmacist-prescription-client:reading_took_too_long_review_manually_or_scan_again_414da9",
    INCOMPLETE_OUTPUT: "pharmacist-prescription-client:reading_did_not_finish_review_manually_or_scan_again_fc7c73",
  };
  return (
    messages[code] ?? "pharmacist-prescription-client:could_not_finish_reading_review_manually_or_try_again_59c841"
  );
}

export async function streamPrescription(
  uri: string,
  sampleKind: "synthetic" | "patient",
  signal: AbortSignal,
  onEvent: (event: ExtractionEvent) => void,
) {
  const tokens = await apiClient.getStoredTokens();
  if (!tokens) throw new Error("pharmacist-prescription-client:sign_in_before_scanning_92b2ff");
  const token = await apiClient.silentRefresh(tokens.refreshToken);
  if (!token) throw new Error("pharmacist-prescription-client:sign_in_again_before_scanning_2b51d1");
  const form = new FormData();
  if (Platform.OS === "web")
    form.append("file", await (await fetch(uri)).blob(), "prescription.jpg");
  else
    form.append("file", new File(uri) as unknown as Blob, "prescription.jpg");
  form.append("clientRequestId", randomUUID());
  form.append("sampleKind", sampleKind);
  const base = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL);
  const streamEnabled =
    process.env.EXPO_PUBLIC_PRESCRIPTION_STREAMING !== "false";
  const response = await expoFetch(`${base}/health/prescriptions/extract`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: streamEnabled ? "text/event-stream" : "application/json",
    },
    body: form,
    signal,
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    throw new Error(extractionMessage(error.code ?? error.message ?? ""));
  }
  if (response.headers.get("content-type")?.includes("application/json")) {
    const envelope = (await response.json()) as {
      v: number;
      requestId: string;
      result: ExtractionResult;
    };
    extractionSchema.parse(envelope.result.extraction);
    let seq = 1;
    onEvent({
      v: 1,
      requestId: envelope.requestId,
      seq: seq++,
      type: "accepted",
      model: envelope.result.model,
      catalogVersion: envelope.result.catalogVersion,
    });
    for (const line of envelope.result.lines) {
      drugSchema.parse(line.raw);
      onEvent({
        v: 1,
        requestId: envelope.requestId,
        seq: seq++,
        type: "line",
        line,
      });
    }
    onEvent({
      v: 1,
      requestId: envelope.requestId,
      seq,
      type: "complete",
      result: envelope.result,
    });
    return;
  }
  if (!response.body)
    throw new Error(
      "pharmacist-prescription-client:streaming_is_unavailable_enter_the_prescription_manually_51d271",
    );
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "",
    requestId = "",
    sequence = 0,
    complete = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      if (pending.length > 128_000)
        throw new Error("pharmacist-prescription-client:invalid_extraction_stream_30a33d");
      let boundary;
      while ((boundary = pending.indexOf("\n\n")) >= 0) {
        const packet = pending.slice(0, boundary);
        pending = pending.slice(boundary + 2);
        const payload = packet
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart())
          .join("\n");
        if (!payload) continue;
        const event = JSON.parse(payload) as ExtractionEvent;
        if (
          event.v !== 1 ||
          !Number.isInteger(event.seq) ||
          typeof event.requestId !== "string"
        )
          throw new Error("pharmacist-prescription-client:invalid_extraction_stream_30a33d");
        if (!requestId) {
          if (event.type !== "accepted")
            throw new Error("pharmacist-prescription-client:invalid_extraction_stream_30a33d");
          requestId = event.requestId;
        }
        if (event.requestId !== requestId || event.seq <= sequence) continue;
        sequence = event.seq;
        if (event.type === "line") drugSchema.parse(event.line.raw);
        if (event.type === "complete") {
          extractionSchema.parse(event.result.extraction);
          complete = true;
        }
        onEvent(event);
        if (event.type === "error")
          throw new Error(extractionMessage(event.code));
      }
    }
    if (!complete)
      throw new Error("pharmacist-prescription-client:reading_did_not_finish_review_manually_or_retry_3fc227");
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export type { ExtractionResult };
