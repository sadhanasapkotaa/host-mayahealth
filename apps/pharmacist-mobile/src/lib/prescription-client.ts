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
      "Use a synthetic sample. Real patient prescriptions are not allowed in this demo.",
    EXTRACTION_DISABLED:
      "Prescription reading is unavailable. Enter the medication manually.",
    RATE_LIMITED:
      "The reading limit was reached. Try later or enter the prescription manually.",
    EXTRACTION_IN_PROGRESS:
      "A prescription is already being read. Wait for it to finish.",
    JPEG_REQUIRED: "Use a JPEG prescription image.",
    INVALID_IMAGE:
      "The image could not be opened. Scan a clearer prescription photo.",
    MODEL_TIMEOUT: "Reading took too long. Review manually or scan again.",
    INCOMPLETE_OUTPUT: "Reading did not finish. Review manually or scan again.",
  };
  return (
    messages[code] ?? "Could not finish reading. Review manually or try again."
  );
}

export async function streamPrescription(
  uri: string,
  sampleKind: "synthetic" | "patient",
  signal: AbortSignal,
  onEvent: (event: ExtractionEvent) => void,
) {
  const tokens = await apiClient.getStoredTokens();
  if (!tokens) throw new Error("Sign in before scanning.");
  const token = await apiClient.silentRefresh(tokens.refreshToken);
  if (!token) throw new Error("Sign in again before scanning.");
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
      "Streaming is unavailable. Enter the prescription manually.",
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
        throw new Error("Invalid extraction stream.");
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
          throw new Error("Invalid extraction stream.");
        if (!requestId) {
          if (event.type !== "accepted")
            throw new Error("Invalid extraction stream.");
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
      throw new Error("Reading did not finish. Review manually or retry.");
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export type { ExtractionResult };
