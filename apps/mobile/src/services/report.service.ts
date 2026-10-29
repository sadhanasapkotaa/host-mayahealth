import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import { api } from "@/lib/api/client";
import type { HealthRecord } from "@/types/auth";

export async function chooseReport() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/pdf", "image/jpeg", "image/png"],
    multiple: false,
    copyToCacheDirectory: true,
    base64: false,
  });
  return result.canceled ? null : result.assets[0];
}

export async function uploadReport(
  asset: DocumentPicker.DocumentPickerAsset,
  requestId: string,
) {
  if (asset.size && asset.size > 10 * 1024 * 1024)
    throw new Error("web-records:report_too_large");
  const form = new FormData();
  if (Platform.OS === "web") {
    if (!asset.file) throw new Error("web-records:report_failed");
    form.append("file", asset.file, asset.name);
  } else {
    const extension = asset.name.split(".").pop()?.toLowerCase();
    const inferredType =
      extension === "pdf"
        ? "application/pdf"
        : extension === "png"
          ? "image/png"
          : ["jpg", "jpeg"].includes(extension ?? "")
            ? "image/jpeg"
            : "application/octet-stream";
    form.append("file", {
      uri: asset.uri,
      name: asset.name,
      type: ["application/pdf", "image/jpeg", "image/png"].includes(
        asset.mimeType ?? "",
      )
        ? asset.mimeType
        : inferredType,
    } as unknown as Blob);
  }
  form.append("clientRequestId", requestId);
  form.append("sampleKind", "synthetic");
  const response = await api.post<HealthRecord>(
    "/health/reports/extract",
    form,
    {
      // The browser must add its own multipart boundary. Native Axios needs
      // multipart explicitly because this client defaults to application/json.
      headers: {
        "Content-Type":
          Platform.OS === "web" ? undefined : "multipart/form-data",
      },
      timeout: 90_000,
    },
  );
  return response.data;
}

export async function discardReport(asset: DocumentPicker.DocumentPickerAsset) {
  if (
    Platform.OS !== "web" &&
    FileSystem.cacheDirectory &&
    asset.uri.startsWith(FileSystem.cacheDirectory)
  ) {
    await FileSystem.deleteAsync(asset.uri, { idempotent: true }).catch(
      () => undefined,
    );
  }
}
