/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import "@/global.css";

import { Platform } from "react-native";
import {
  brandColors,
  brandFontNames,
  fontFamilies,
  spacingScale,
  typography,
} from "@mayahealth/theme";

export const Palette = {
  gold: brandColors.accent,
  navy: brandColors.primary,
  blue: brandColors.primary,

  rust: brandColors.rust,
  teal: brandColors.teal,
  cream: brandColors.neutral,
  offWhite: brandColors.neutral,

  terracotta: brandColors.rust,
  sand: brandColors.accent,
  slate: brandColors.primary,
  softBlue: brandColors.teal,
} as const;

export const StatusColors = {
  success: brandColors.teal,
  warning: brandColors.accent,
  error: brandColors.danger,
  info: brandColors.primary,
} as const;

export function withAlpha(hex: string, alpha: number) {
  const value = hex.replace("#", "");
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

const LightTheme = {
  primary: Palette.navy,
  gold: Palette.gold,
  navy: Palette.navy,
  blue: Palette.navy,
  rust: Palette.rust,
  teal: Palette.teal,
  cream: Palette.cream,

  text: Palette.navy,
  textPrimary: Palette.navy,
  textSecondary: withAlpha(Palette.navy, 0.72),
  textMuted: withAlpha(Palette.navy, 0.48),
  textOnAccent: Palette.navy,
  textOnGold: Palette.navy,
  textOnNavy: Palette.cream,
  textOnTeal: brandColors.white,
  textOnRust: brandColors.white,

  background: Palette.cream,
  backgroundElement: withAlpha(Palette.navy, 0.06),
  overlay: withAlpha(Palette.navy, 0.45),
  surface: brandColors.white,
  surfaceMuted: brandColors.goldSoft,
  card: brandColors.white,
  cardSubtle: withAlpha(Palette.cream, 0.95),
  backgroundSelected: withAlpha(Palette.gold, 0.2),

  header: Palette.navy,

  accent: Palette.gold,
  accentSoft: brandColors.goldSoft,
  accentGold: Palette.gold,
  accentRust: Palette.rust,
  accentTeal: Palette.teal,
  secondaryAccent: Palette.rust,

  border: withAlpha(Palette.navy, 0.14),
  borderSubtle: withAlpha(Palette.navy, 0.08),

  tabBar: Palette.navy,
  tabBarActive: Palette.gold,
  tabBarInactive: withAlpha(Palette.cream, 0.7),

  success: StatusColors.success,
  successSoft: withAlpha(StatusColors.success, 0.12),
  warning: StatusColors.warning,
  warningSoft: withAlpha(StatusColors.warning, 0.15),
  error: StatusColors.error,
  errorSoft: brandColors.dangerSoft,
  info: StatusColors.info,
  infoSoft: withAlpha(StatusColors.info, 0.12),
} as const;

export const Colors = {
  light: LightTheme,
  // Dark mode is intentionally mapped to the light theme until it is designed.
  dark: LightTheme,
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const BrandFontNames = {
  latin: {
    ...brandFontNames.latin,
  },
  devanagari: {
    ...brandFontNames.devanagari,
  },
} as const;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: fontFamilies.latin.regular,
    devanagari: fontFamilies.devanagari.regular,
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: fontFamilies.latin.semiBold,
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: fontFamilies.latin.regular,
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: fontFamilies.latin.regular,
    devanagari: fontFamilies.devanagari.regular,
    serif: fontFamilies.latin.semiBold,
    rounded: fontFamilies.latin.regular,
    mono: "monospace",
  },
  web: {
    sans: fontFamilies.latin.regular,
    devanagari: fontFamilies.devanagari.regular,
    serif: fontFamilies.latin.semiBold,
    rounded: fontFamilies.latin.regular,
    mono: "var(--font-mono)",
  },
});

export const Typography = {
  latin: {
    h1: typography.h1,
    h2: typography.h2,
    h3: typography.h3,
    body: typography.body,
    caption: typography.caption,
  },
  devanagari: {
    ...typography.devanagari,
  },
} as const;

export const Spacing = {
  half: spacingScale.half,
  one: spacingScale.one,
  two: spacingScale.two,
  three: spacingScale.four,
  four: spacingScale.six,
  five: spacingScale.seven,
  six: spacingScale.nine,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
