import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";
import * as Crypto from "expo-crypto";
import { api } from "@/lib/api/client";
import type { ExtractionResult } from "@mayahealth/types/prescription";
export async function choosePrescription(camera: boolean) {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
    throw new Error("common:permission");
  const result = camera
    ? await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 1,
      })
    : await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.fileSize && asset.fileSize > 20 * 1024 * 1024)
    throw new Error("web-medications:image_too_large");
  return asset;
}
export async function extractPrescription(
  asset: ImagePicker.ImagePickerAsset,
  signal: AbortSignal,
) {
  const ratio = Math.min(1, 2000 / Math.max(asset.width, asset.height));
  const actions =
    ratio < 1
      ? [
          {
            resize: {
              width: Math.round(asset.width * ratio),
              height: Math.round(asset.height * ratio),
            },
          },
        ]
      : [];
  let image: ImageManipulator.ImageResult | null = null;
  for (const compress of [0.85, 0.65, 0.45]) {
    const candidate = await ImageManipulator.manipulateAsync(
      asset.uri,
      actions,
      { compress, format: ImageManipulator.SaveFormat.JPEG },
    );
    const info = await FileSystem.getInfoAsync(candidate.uri);
    if (info.exists && info.size <= 2 * 1024 * 1024) {
      image = candidate;
      break;
    }
    await FileSystem.deleteAsync(candidate.uri, { idempotent: true });
  }
  if (!image) throw new Error("web-medications:image_too_large");
  try {
    const form = new FormData();
    form.append("file", {
      uri: image.uri,
      name: "prescription.jpg",
      type: "image/jpeg",
    } as unknown as Blob);
    form.append("clientRequestId", Crypto.randomUUID());
    form.append("sampleKind", "synthetic");
    const response = await api.post<{
      v: 1;
      requestId: string;
      result: ExtractionResult;
    }>("/health/member-prescriptions/extract", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 30000,
      signal,
    });
    return response.data.result;
  } finally {
    await FileSystem.deleteAsync(image.uri, { idempotent: true }).catch(
      () => {},
    );
  }
}

export function prescriptionError(error: unknown): string {
  const response = (
    error as { response?: { data?: { message?: string } }; code?: string }
  )?.response;
  const message = response?.data?.message;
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
    (error as { code?: string })?.code === "ECONNABORTED" ||
    (error as { code?: string })?.code === "ERR_CANCELED"
  )
    return "web-medications:extraction_timeout";
  if (typeof message === "string" && mapped[message]) return mapped[message];
  if (
    error instanceof Error &&
    (error.message.startsWith("common:") ||
      error.message.startsWith("web-medications:"))
  )
    return error.message;
  return "common:extraction_failed";
}
