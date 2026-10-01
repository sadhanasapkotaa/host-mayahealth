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
