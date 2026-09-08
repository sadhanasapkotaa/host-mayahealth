export const colors = {
  background: "#F6F9F6",
  foreground: "#18322D",

  card: "#FFFFFF",
  cardForeground: "#18322D",

  primary: "#117B68",
  primaryForeground: "#FFFFFF",

  secondary: "#E5F1EC",
  mutedForeground: "#71807C",

  border: "#D6E4DF",
  destructive: "#B34B4B",

  hero: "#C5ECDF",
  heroSoft: "#E0F1EB",

  white: "#FFFFFF",
  black: "#000000",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  one: 4,
  two: 8,
  three: 12,
  five: 20,
  four: 16,
  half: 2,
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
    text: colors.foreground,
    textSecondary: colors.mutedForeground,
    background: colors.background,
    backgroundSelected: colors.secondary,
    tint: colors.primary,
    tabIconDefault: colors.mutedForeground,
    tabIconSelected: colors.primary,
    backgroundElement: colors.card,
  },
  dark: {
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
export const Fonts = {
  sans: undefined,
  serif: "Georgia",
  rounded: undefined,
  mono: undefined,
} as const;
export type ThemeColor = keyof typeof Colors.light;
