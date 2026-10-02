import { fontFamilies } from "./fonts";

export { fontAssets, fontFamilies } from "./fonts";

export const brandColors = {
  primary: "#1C3864",
  neutral: "#F8F6EF",
  accent: "#DFA939",
  teal: "#147C7B",
  tealSoft: "#E4EFED",
  goldSoft: "#F3E5C5",
  dangerSoft: "#FBECEC",
  rust: "#C9622B",
  white: "#FFFFFF",
  ink: "#1C3864",
  muted: "#687589",
  border: "#DEDCCF",
  danger: "#B34B4B",
} as const;

export const spacingScale = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  seven: 32,
  eight: 40,
  nine: 64,
} as const;

export const typography = {
  h1: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 40,
    lineHeight: 48,
    fontWeight: "700" as const,
  },
  h2: {
    fontFamily: fontFamilies.latin.bold,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700" as const,
  },
  h3: {
    fontFamily: fontFamilies.latin.semiBold,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600" as const,
  },
  body: {
    fontFamily: fontFamilies.latin.regular,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  caption: {
    fontFamily: fontFamilies.latin.medium,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
  },
  devanagari: {
    h1: {
      fontFamily: fontFamilies.devanagari.bold,
      fontSize: 48,
      lineHeight: 60,
      fontWeight: "700" as const,
    },
    h2: {
      fontFamily: fontFamilies.devanagari.bold,
      fontSize: 30,
      lineHeight: 40,
      fontWeight: "700" as const,
    },
    h3: {
      fontFamily: fontFamilies.devanagari.bold,
      fontSize: 22,
      lineHeight: 32,
      fontWeight: "700" as const,
    },
    body: {
      fontFamily: fontFamilies.devanagari.regular,
      fontSize: 16,
      lineHeight: 28,
      fontWeight: "400" as const,
    },
    caption: {
      fontFamily: fontFamilies.devanagari.regular,
      fontSize: 12,
      lineHeight: 20,
      fontWeight: "400" as const,
    },
  },
} as const;

export const brandFontNames = fontFamilies;

import { Platform } from "react-native";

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
  tint: Palette.navy,
  tabIconDefault: withAlpha(Palette.cream, 0.7),
  tabIconSelected: Palette.gold,
  cardForeground: Palette.navy,
  primaryForeground: Palette.cream,
  secondary: brandColors.goldSoft,
  mutedForeground: brandColors.muted,
  destructive: brandColors.danger,
  hero: Palette.navy,
  heroSoft: brandColors.goldSoft,
  errorSurface: brandColors.dangerSoft,
  white: brandColors.white,
  black: "#000000",
} as const;

export const Colors = {
  light: LightTheme,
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
    sans: fontFamilies.latin.regular,
    devanagari: fontFamilies.devanagari.regular,
    serif: fontFamilies.latin.semiBold,
    rounded: fontFamilies.latin.regular,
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
  xs: spacingScale.one,
  sm: spacingScale.two,
  md: spacingScale.three,
  lg: spacingScale.four,
  xl: spacingScale.five,
  xxl: spacingScale.six,
  xxxl: spacingScale.seven,
  huge: spacingScale.eight,
} as const;

export const radius = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  card: 22,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
export const MaxMobileContentWidth = 520;
