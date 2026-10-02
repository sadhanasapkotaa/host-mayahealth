import {
  brandColors,
  fontFamilies,
  spacingScale,
  typography,
} from "@mayahealth/theme";
import { Platform } from "react-native";

export const colors = {
  background: brandColors.neutral,
  foreground: brandColors.ink,
  card: brandColors.white,
  cardForeground: brandColors.ink,
  primary: brandColors.primary,
  primaryForeground: brandColors.neutral,
  secondary: brandColors.goldSoft,
  accent: brandColors.accent,
  mutedForeground: brandColors.muted,
  border: brandColors.border,
  destructive: brandColors.danger,
  hero: brandColors.primary,
  heroSoft: brandColors.goldSoft,
  errorSurface: brandColors.dangerSoft,
  overlay: "rgba(28, 56, 100, 0.5)",
  white: brandColors.white,
  black: "#000000",
} as const;

export const spacing = {
  xs: spacingScale.one,
  sm: spacingScale.two,
  md: spacingScale.three,
  lg: spacingScale.four,
  xl: spacingScale.five,
  xxl: spacingScale.six,
  xxxl: spacingScale.seven,
  huge: spacingScale.eight,
  one: spacingScale.one,
  two: spacingScale.two,
  three: spacingScale.three,
  four: spacingScale.four,
  five: spacingScale.five,
  half: spacingScale.half,
} as const;

export const radius = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  card: 22,
  pill: 999,
} as const;

export const Colors = {
  light: {
    // Keep the pharmacist app's named palette available to mobile screens.
    navy: brandColors.primary,
    cream: brandColors.neutral,
    gold: brandColors.accent,
    accent: brandColors.accent,
    text: brandColors.ink,
    textOnNavy: brandColors.neutral,
    textOnAccent: brandColors.primary,
    surface: brandColors.white,
    border: brandColors.border,
    error: brandColors.danger,
    errorSoft: brandColors.dangerSoft,
    textSecondary: colors.mutedForeground,
    background: colors.background,
    backgroundSelected: colors.secondary,
    tint: colors.primary,
    tabIconDefault: colors.mutedForeground,
    tabIconSelected: colors.primary,
    backgroundElement: colors.card,
  },
  dark: {
    navy: brandColors.primary,
    cream: brandColors.neutral,
    gold: brandColors.accent,
    accent: brandColors.accent,
    textOnNavy: brandColors.neutral,
    textOnAccent: brandColors.primary,
    surface: brandColors.white,
    border: brandColors.border,
    error: brandColors.danger,
    errorSoft: brandColors.dangerSoft,
    text: colors.foreground,
    textSecondary: colors.mutedForeground,
    background: colors.background,
    backgroundSelected: colors.secondary,
    tint: colors.primary,
    tabIconDefault: colors.mutedForeground,
    tabIconSelected: colors.primary,
    backgroundElement: colors.card,
  },
} as const;

export const Spacing = spacing;
export const MaxContentWidth = 520;
export const Fonts = Platform.select({
  ios: {
    sans: fontFamilies.latin.regular,
    serif: fontFamilies.latin.semiBold,
    rounded: fontFamilies.latin.regular,
    mono: "ui-monospace",
  },
  default: {
    sans: fontFamilies.latin.regular,
    serif: fontFamilies.latin.semiBold,
    rounded: fontFamilies.latin.regular,
    mono: "monospace",
  },
  web: {
    sans: fontFamilies.latin.regular,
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

export type ThemeColor = keyof typeof Colors.light;
