/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import "@/global.css";

import { Platform } from "react-native";

export const Palette = {
  terracotta: "#DD6E42",
  sand: "#E8DAB2",
  slate: "#4F6D7A",
  softBlue: "#C0D6DF",
  offWhite: "#EAEAEA",
} as const;

export const StatusColors = {
  success: "#2E7D32",
  warning: "#ED6C02",
  error: "#D32F2F",
  info: "#1976D2",
} as const;

function withAlpha(hex: string, alpha: number) {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

const LightTheme = {
  // Semantic tokens: use these in app UI instead of raw hex values.
  text: Palette.slate,
  textPrimary: Palette.slate,
  textSecondary: withAlpha(Palette.slate, 0.78),
  textOnAccent: Palette.offWhite,
  background: Palette.offWhite,
  surface: "#FFFFFF",
  backgroundElement: Palette.offWhite,
  surfaceMuted: Palette.softBlue,
  card: Palette.softBlue,
  cardSubtle: withAlpha(Palette.softBlue, 0.62),
  backgroundSelected: withAlpha(Palette.slate, 0.12),
  header: Palette.slate,
  accent: Palette.terracotta,
  accentSoft: withAlpha(Palette.terracotta, 0.14),
  secondaryAccent: Palette.sand,
  border: withAlpha(Palette.slate, 0.18),
  tabBar: Palette.slate,
  tabBarActive: Palette.terracotta,
  tabBarInactive: withAlpha(Palette.offWhite, 0.7),
  success: StatusColors.success,
  successSoft: withAlpha(StatusColors.success, 0.12),
  warning: StatusColors.warning,
  warningSoft: withAlpha(StatusColors.warning, 0.14),
  error: StatusColors.error,
  errorSoft: withAlpha(StatusColors.error, 0.12),
  info: StatusColors.info,
  infoSoft: withAlpha(StatusColors.info, 0.12),
} as const;

export const Colors = {
  light: LightTheme,
  // Dark mode is intentionally mapped to the light theme until it is designed.
  dark: LightTheme,
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
