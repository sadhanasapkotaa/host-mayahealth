import type { ExtractionResult } from "@mayahealth/types/prescription";

export { newClientId as newExtractionId } from "./client-id";

export type MemberExtractionResponse = {
  v: 1;
  requestId: string;
  result: ExtractionResult;
};

export async function preparePrescriptionImage(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("web-medications:unsupported_image");
  }
  if (file.size > 20 * 1024 * 1024)
    throw new Error("web-medications:image_too_large");
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("web-medications:invalid_image"));
      image.src = url;
    });
    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 12_000_000
    ) {
      throw new Error("web-medications:image_too_large");
    }
    const canvas = document.createElement("canvas");
    const ratio = Math.min(
      1,
      2000 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("web-medications:invalid_image");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.65, 0.45]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= 2 * 1024 * 1024)
        return new File([blob], "prescription.jpg", { type: "image/jpeg" });
    }
    throw new Error("web-medications:image_too_large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function extractionDrafts(result: ExtractionResult) {
  return result.lines.map(({ normalized: drug, flags }) => ({
    name: drug.n ?? "",
    dosage: drug.s ?? undefined,
    form: drug.f ?? undefined,
    frequency: drug.fr ?? undefined,
    dose: drug.d ?? undefined,
    duration: drug.du ?? undefined,
    quantity:
      /^\d+$/.test(drug.q ?? "") &&
      Number.isSafeInteger(Number(drug.q)) &&
      Number(drug.q) > 0
        ? Number(drug.q)
        : undefined,
    prescriber: result.extraction.doctor ?? undefined,
    needsReview: flags.length > 0 || !drug.n,
  }));
}

export function extractionError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const mapped: Record<string, string> = {
    EXTRACTION_DISABLED: "web-medications:extraction_disabled",
    RATE_LIMITED: "web-medications:extraction_limited",
    EXTRACTION_IN_PROGRESS: "web-medications:extraction_limited",
    JPEG_REQUIRED: "web-medications:unsupported_image",
    INVALID_IMAGE: "web-medications:invalid_image",
    MODEL_TIMEOUT: "web-medications:extraction_timeout",
    PROVIDER_UNAVAILABLE: "web-medications:provider_unavailable",
    MODEL_UNAVAILABLE: "web-medications:provider_unavailable",
    SYNTHETIC_ONLY: "web-medications:synthetic_required",
  };
  if (
    message.startsWith("web-medications:") ||
    message.startsWith("web-client:") ||
    message.startsWith("common:")
  )
    return message;
  return mapped[message] ?? "web-medications:extraction_failed";
}
