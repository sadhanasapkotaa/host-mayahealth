import { Platform } from "react-native";
import { fontFamilies, spacingScale, typography, brandFontNames } from "./tokens";
export * from "./tokens";
export { fontAssets } from "./fonts";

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



export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
export const MaxMobileContentWidth = 520;
