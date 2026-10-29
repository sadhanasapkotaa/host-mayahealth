import type { TextStyle } from "react-native";

export function hasDevanagari(value: unknown): boolean {
  if (typeof value === "string")
    return /[\u0900-\u097f\ua8e0-\ua8ff\u1cd0-\u1cff]/u.test(value);
  return Array.isArray(value) && value.some(hasDevanagari);
}

export function resolveDevanagariStyle(
  style: TextStyle | null | undefined,
  families: Record<"regular" | "medium" | "semiBold" | "bold", string>,
  platform: string,
  input = false,
  multiline = false,
): TextStyle {
  const family = style?.fontFamily?.toLowerCase() ?? "";
  const namedWeight = family.includes("semibold")
    ? 600
    : family.includes("bold")
      ? 700
      : family.includes("medium")
        ? 500
        : 400;
  const weight =
    style?.fontWeight === "bold"
      ? 700
      : style?.fontWeight === "normal"
        ? 400
        : Number(style?.fontWeight) || namedWeight;
  const face =
    weight >= 700
      ? "bold"
      : weight >= 600
        ? "semiBold"
        : weight >= 500
          ? "medium"
          : "regular";
  const size = style?.fontSize ?? 14;
  return {
    fontFamily: families[face],
    fontWeight: "normal",
    textTransform: "none",
    letterSpacing: 0,
    lineHeight:
      input && platform === "ios" && !multiline
        ? undefined
        : Math.max(style?.lineHeight ?? 0, Math.ceil(size * 1.5)),
    ...(platform === "android" ? { includeFontPadding: true } : {}),
  };
}

export function resolveLocalizedStyle(
  style: TextStyle | null | undefined,
  families: Record<"regular" | "medium" | "semiBold" | "bold", string>,
  platform: string,
  devanagari: boolean,
  input = false,
  multiline = false,
): TextStyle {
  const resolved = {
    ...style,
    ...(devanagari
      ? resolveDevanagariStyle(style, families, platform, input, multiline)
      : {}),
  };
  if (input && platform === "ios" && !multiline) delete resolved.lineHeight;
  return resolved;
}

export function textLayoutKey(
  style: TextStyle,
  platform: string,
): string | undefined {
  if (platform !== "ios") return undefined;
  return JSON.stringify([
    style.fontFamily ?? null,
    style.fontSize ?? null,
    style.fontWeight ?? null,
    style.lineHeight ?? null,
  ]);
}
